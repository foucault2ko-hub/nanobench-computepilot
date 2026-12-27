"""Assemblage déterministe du rapport NanoBench et des CSV depuis mesures.json."""

import argparse
import base64
import hashlib
import json
import math
import re
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent
A100_COLUMNS = (
    "theme",
    "generated",
    "response",
    "reason",
    "prompt_n",
    "visible",
    "ttft_s",
    "elapsed_s",
    "tg_s",
    "pp_s",
    "vram_peak_gib",
)
L4_COLUMNS = ("budget", "tg", "visible", "elapsed")
MOJIBAKE = ("├", "ÔÇ", "\ufffd")


def check(valid, note):
    if not valid:
        raise ValueError(note)


def _clean_text(text, label):
    check(isinstance(text, str) and text.strip(), f"texte manquant : {label}")
    check(not any(bad in text for bad in MOJIBAKE), f"encodage UTF-8 altéré : {label}")


def _pos(value, label):
    check(
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
        and value > 0,
        f"valeur numérique invalide : {label}",
    )


def validate_mesures(data, questions=None):
    """Vérifie la cohérence interne de mesures.json (et optionnellement questions_UTF8.json)."""
    check(isinstance(data, dict), "structure JSON racine invalide")
    for key in ("gpu", "a100", "l4"):
        check(isinstance(data.get(key), list) and data[key], f"section absente ou vide : {key}")

    gpu_map = {}
    for entry in data["gpu"]:
        check(isinstance(entry, dict), "entrée GPU invalide")
        name = entry.get("gpu")
        _clean_text(name, "gpu.gpu")
        check(name not in gpu_map, f"GPU dupliqué : {name}")
        for field in ("tg", "rate", "credits_Mdecode", "ttft", "visible", "elapsed", "vram"):
            _pos(entry.get(field), f"gpu[{name}].{field}")
        check(
            entry["ttft"] < entry["visible"] < entry["elapsed"],
            f"ordre des latences invalide pour {name}",
        )
        expected_cost = (1_000_000.0 / (entry["tg"] * 3600.0)) * entry["rate"]
        check(
            abs(entry["credits_Mdecode"] - expected_cost) < 1e-4,
            f"credits_Mdecode incohérent pour {name} : {entry['credits_Mdecode']} != {expected_cost}",
        )
        gpu_map[name] = entry

    check("A100" in gpu_map and "L4" in gpu_map, "profils A100 et L4 requis")

    a100_rows = data["a100"]
    check(len(a100_rows) == 10, f"10 mesures A100 attendues, {len(a100_rows)} trouvées")
    themes = []
    for row in a100_rows:
        check(isinstance(row, dict), "ligne A100 invalide")
        _clean_text(row.get("theme"), "a100.theme")
        themes.append(row["theme"])
        for field in A100_COLUMNS[1:]:
            if field == "reason":
                val = row.get(field)
                check(
                    isinstance(val, (int, float))
                    and not isinstance(val, bool)
                    and math.isfinite(val)
                    and val >= 0,
                    f"valeur reason invalide : {row['theme']}",
                )
            else:
                _pos(row.get(field), f"a100[{row['theme']}].{field}")
        check(
            row["ttft_s"] < row["visible"] < row["elapsed_s"],
            f"latences A100 invalides : {row['theme']}",
        )
        check(
            row["generated"] > row["response"] > 0,
            f"tokens A100 invalides : {row['theme']}",
        )

    a100_summary = gpu_map["A100"]
    check(abs(round(median(r["tg_s"] for r in a100_rows), 2) - a100_summary["tg"]) <= 0.01, "médiane tg A100")
    check(abs(round(median(r["ttft_s"] for r in a100_rows), 3) - a100_summary["ttft"]) <= 0.001, "médiane ttft A100")
    check(abs(round(median(r["visible"] for r in a100_rows), 3) - a100_summary["visible"]) <= 0.001, "médiane visible A100")
    check(abs(round(median(r["elapsed_s"] for r in a100_rows), 3) - a100_summary["elapsed"]) <= 0.001, "médiane elapsed A100")
    check(abs(round(median(r["vram_peak_gib"] for r in a100_rows), 2) - a100_summary["vram"]) <= 0.01, "médiane vram A100")

    l4_rows = data["l4"]
    budgets = {}
    for row in l4_rows:
        check(isinstance(row, dict), "ligne L4 invalide")
        _clean_text(row.get("budget"), "l4.budget")
        for field in L4_COLUMNS[1:]:
            _pos(row.get(field), f"l4[{row['budget']}].{field}")
        check(row["visible"] < row["elapsed"], f"latences L4 invalides : {row['budget']}")
        budgets[row["budget"]] = row

    check("32" in budgets, "budget L4 32 manquant")
    l4_summary = gpu_map["L4"]
    b32 = budgets["32"]
    for field in ("tg", "visible", "elapsed"):
        check(abs(b32[field] - l4_summary[field]) < 1e-6, f"incohérence L4 budget 32 sur {field}")

    if questions is not None:
        check(isinstance(questions, dict), "questions_UTF8.json invalide")
        check(list(questions.keys()) == themes, "thèmes questions_UTF8.json != thèmes mesures.json")
        for theme, prompt in questions.items():
            _clean_text(theme, "questions.theme")
            _clean_text(prompt, f"questions[{theme}]")

    return gpu_map


def _fmt_csv_cell(value):
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return str(value).replace(".", ",")
    return str(value)


def render_csv(rows, columns):
    """Sérialise une table au format CSV français (BOM UTF-8, point-virgule, virgule décimale)."""
    lines = [";".join(columns)]
    for row in rows:
        lines.append(";".join(_fmt_csv_cell(row[col]) for col in columns))
    return ("\ufeff" + "\r\n".join(lines) + "\r\n").encode("utf-8")


def assemble_report(root=ROOT):
    """Construit le HTML autonome avec CSP SHA-256 stricte et retourne (html_bytes, a100_csv, l4_csv)."""
    root = Path(root)
    mesures = json.loads((root / "mesures.json").read_text(encoding="utf-8"))
    q_path = root / "questions_UTF8.json"
    questions = json.loads(q_path.read_text(encoding="utf-8")) if q_path.is_file() else None
    validate_mesures(mesures, questions)

    template = (root / "template.html").read_text(encoding="utf-8")
    check(template.count("@@DATA_JSON") == 1, "marqueur @@DATA_JSON unique requis dans template.html")
    check("script-src 'unsafe-inline'" in template, "directive CSP script-src attendue dans template.html")

    payload = (
        json.dumps(mesures, ensure_ascii=False)
        .replace("</", "<\\/")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )
    html = template.replace("@@DATA_JSON", payload)

    check(html.count("<script>") == 1 and html.count("</script>") == 1, "bloc script unique requis")
    head_and_body, rest = html.split("<script>", 1)
    script_body, _ = rest.split("</script>", 1)
    check(
        not re.search(r"<(?:script|link|img)[^>]+(?:src|href)=", head_and_body, re.I),
        "dépendance externe interdite dans NanoBench",
    )
    check(
        not re.search(r"\bon[a-z]+\s*=", head_and_body, re.I),
        "gestionnaire d'événement inline interdit avec CSP SHA-256",
    )
    check("connect-src 'none'" in head_and_body, "CSP connect-src 'none' requise")

    digest = base64.b64encode(hashlib.sha256(script_body.encode("utf-8")).digest()).decode("ascii")
    html = html.replace("script-src 'unsafe-inline'", f"script-src 'sha256-{digest}'", 1)
    check("script-src 'unsafe-inline'" not in html, "unsafe-inline ne doit plus figurer dans script-src")

    return (
        html.encode("utf-8"),
        render_csv(mesures["a100"], A100_COLUMNS),
        render_csv(mesures["l4"], L4_COLUMNS),
    )


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Vérifie les fichiers sans les réécrire.")
    parser.add_argument("--copy-to", type=Path, help="Copie supplémentaire du HTML assemblé.")
    args = parser.parse_args(argv)

    html_bytes, a100_csv, l4_csv = assemble_report(ROOT)
    targets = [
        (ROOT / "NanoBench.html", html_bytes),
        (ROOT / "A100.csv", a100_csv),
        (ROOT / "L4.csv", l4_csv),
    ]
    if args.copy_to:
        targets.append((args.copy_to, html_bytes))

    if args.check:
        mismatches = [
            str(path)
            for path, expected in targets
            if not path.is_file() or path.read_bytes() != expected
        ]
        if mismatches:
            raise SystemExit("Fichiers NanoBench désynchronisés : " + ", ".join(mismatches))
        print("NanoBench vérifié : HTML (CSP SHA-256) et CSV synchronisés avec mesures.json.")
        return 0

    for path, content in targets:
        path.write_bytes(content)
    print("NanoBench assemblé : HTML (CSP SHA-256) et CSV mis à jour.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
