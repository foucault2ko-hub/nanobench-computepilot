"""Microbenchmark de llama-server déjà chargé, sur la boucle locale uniquement.

Exemple : python nano_bench.py --profil L4-hybride-6t --port 18763 --run
Sans --run, seul le plan est affiché. Aucune allocation ni installation.
"""
import argparse
import hashlib
import http.client
import json
import math
import random
import statistics
import time
from pathlib import Path


def api(port, route, payload=None):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=180)
    try:
        body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode()
        conn.request("GET" if body is None else "POST", route, body,
                     {"Content-Type": "application/json; charset=utf-8"})
        response = conn.getresponse()
        if response.status != 200:
            raise RuntimeError(f"{route} a renvoyé HTTP {response.status}")
        return json.loads(response.read())
    finally:
        conn.close()


def measure(call, ids):
    start = time.perf_counter()
    result = call("/completion", dict(prompt=ids, n_predict=128, temperature=0,
                  seed=42, stream=False, cache_prompt=False, ignore_eos=True,
                  return_tokens=True))
    seconds = time.perf_counter() - start
    timings = result["timings"]
    if result.get("truncated") or timings["predicted_n"] != 128:
        raise ValueError("Génération incomplète ou contexte tronqué")
    if timings["prompt_n"] != len(ids) or result.get("cache_n", 0):
        raise ValueError("Entrée réutilisée ou longueur différente. Vérifier le cache et le BOS.")
    metrics = {k: timings[k] for k in ("prompt_n","prompt_ms","prompt_per_second",
               "predicted_n","predicted_ms","predicted_per_second")}
    if any(not math.isfinite(v) or v <= 0 for v in metrics.values()):
        raise ValueError("Mesure manquante ou invalide")
    metrics["elapsed_s"] = seconds
    metrics["input_sha256"] = hashlib.sha256(json.dumps(ids).encode()).hexdigest()
    return metrics


def run(call, profile, folder):
    props = call("/props")
    model = Path(props.get("model_path") or props.get("model_alias") or "inconnu").name
    if "nano" not in model.lower() or "95b" not in model.lower():
        raise ValueError("Le serveur ne confirme pas le modèle Nano 95B.")
    corpus = " ".join(f"Observation {i} : la durée de calcul dépend de la mémoire et du débit."
                      for i in range(160))
    tokens = call("/tokenize", {"content":corpus,"add_special":True})["tokens"]
    if len(tokens) < 1536 or not all(type(t) is int for t in tokens):
        raise ValueError("Tokenisation inattendue")
    order = [64,512,1536]
    random.Random(42).shuffle(order)
    folder.mkdir(exist_ok=True, parents=True)
    output = folder / f"nano-{time.time_ns()}.jsonl"
    rows = []
    with output.open("x", encoding="utf-8") as file:
        for i in range(10):
            n = 64 if not i else order[((i-1)%3+(i-1)//3)%3]
            row = dict(profile=profile, model=model, warmup=i==0, sequence=i,
                       **measure(call, tokens[:n]))
            file.write(json.dumps(row,ensure_ascii=False)+"\n")
            file.flush()
            if i:
                rows.append(row)
    for n in sorted(order):
        subset = [r for r in rows if r["prompt_n"]==n]
        print(n, "tokens en entrée", {k:round(statistics.median(r[k] for r in subset),3)
              for k in ("prompt_ms","prompt_per_second","predicted_per_second","elapsed_s")})
    return output


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--profil",required=True)
    p.add_argument("--port",type=int,default=18763)
    p.add_argument("--run",action="store_true")
    args = p.parse_args()
    if not 0 < args.port < 65536:
        p.error("Port incorrect")
    print("1 chauffe et 9 mesures, 64/512/1536 tokens en entrée, 128 générés, cache désactivé.")
    if args.run:
        print(run(lambda *a: api(args.port,*a),args.profil,Path("mesures-nano")))
    else:
        print("Plan uniquement. Ajouter --run pour interroger llama-server sur cette machine.")
