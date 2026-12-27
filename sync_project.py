"""Synchronisation, contrôle de cohérence et assemblage NanoBench <-> Studio 1.7.2."""

import argparse
import importlib.util
import json
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FIXED_ZIP_TIME = (2026, 12, 24, 12, 0, 0)


def _load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _fr(value, decimals=2):
    return f"{value:.{decimals}f}".replace(".", ",")


def _parse_js_profile_block(config_text, key):
    match = re.search(rf"\b{key}\s*:\s*\{{([^}}]+)\}}", config_text)
    if not match:
        raise ValueError(f"Profil '{key}' introuvable dans Studio-1.7.2/src/config.js")
    block = match.group(1)
    result = {}
    for field in ("vram", "cap", "speed", "ttft", "price", "first", "full"):
        m = re.search(rf"\b{field}\s*:\s*([0-9]+(?:\.[0-9]+)?)", block)
        if m:
            result[field] = float(m.group(1))
    return result


def check_studio_alignment(root=ROOT):
    """Vérifie que toutes les constantes benchmark de Studio correspondent à NanoBench/mesures.json."""
    root = Path(root)
    nb_dir = root / "NanoBench"
    st_dir = root / "Studio-1.7.2"
    build_report = _load_module("nanobench_build_report", nb_dir / "build_report.py")

    mesures = json.loads((nb_dir / "mesures.json").read_text(encoding="utf-8"))
    questions = json.loads((nb_dir / "questions_UTF8.json").read_text(encoding="utf-8"))
    gpu_map = build_report.validate_mesures(mesures, questions)
    a100 = gpu_map["A100"]
    l4 = gpu_map["L4"]

    errors = []

    # 1. Studio config.js (profils A100 et L4)
    config_text = (st_dir / "src/config.js").read_text(encoding="utf-8")
    for js_key, ref, label in (("a", a100, "A100"), ("l", l4, "L4")):
        prof = _parse_js_profile_block(config_text, js_key)
        expected = {
            "speed": round(ref["tg"], 2),
            "ttft": round(ref["ttft"], 3),
            "first": round(ref["visible"], 3),
            "full": round(ref["elapsed"], 3),
            "vram": round(ref["vram"], 2),
            "price": round(ref["rate"], 2),
        }
        for field, want in expected.items():
            got = prof.get(field)
            if got is None or abs(got - want) > 1e-6:
                errors.append(f"config.js profiles.{js_key}.{field} ({label}) = {got}, attendu {want}")

    # 2. Studio planning.js (tarifs A100 / L4)
    planning_text = (st_dir / "src/planning.js").read_text(encoding="utf-8")
    m_rates = re.search(r"const\s+rates\s*=\s*\{([^}]+)\}", planning_text)
    if not m_rates:
        errors.append("planning.js : constante rates introuvable")
    else:
        for gpu_name, ref in (("A100", a100), ("L4", l4)):
            m_val = re.search(rf"\b{gpu_name}\s*:\s*([0-9]+(?:\.[0-9]+)?)", m_rates.group(1))
            if not m_val or abs(float(m_val.group(1)) - ref["rate"]) > 1e-6:
                errors.append(f"planning.js rates.{gpu_name} incohérent avec mesures.json ({ref['rate']})")

    # 3. Studio data.js (10 questions UTF-8 + mesures A100)
    data_text = (st_dir / "src/data.js").read_text(encoding="utf-8")
    records = json.loads(data_text.split("=", 1)[1].strip().rstrip(";"))
    if len(records) != len(mesures["a100"]):
        errors.append(f"data.js contient {len(records)} entrées au lieu de {len(mesures['a100'])}")
    else:
        for rec, m_row in zip(records, mesures["a100"]):
            theme = m_row["theme"]
            if rec[0] != theme:
                errors.append(f"data.js thème {rec[0]!r} != {theme!r}")
            if rec[1] != questions.get(theme):
                errors.append(f"data.js question pour {theme!r} diverge de questions_UTF8.json")
            for idx, field, tol in (
                (3, "tg_s", 0.001),
                (4, "ttft_s", 0.0005),
                (5, "visible", 0.0005),
                (6, "elapsed_s", 0.0005),
                (7, "generated", 0),
                (8, "response", 0),
            ):
                if abs(rec[idx] - m_row[field]) > tol:
                    errors.append(f"data.js[{theme}].{field} = {rec[idx]}, attendu {m_row[field]}")

    # 4. Studio dialogs.js (tableau comparatif + ratio + budgets L4)
    dialogs_text = (st_dir / "src/dialogs.js").read_text(encoding="utf-8")
    ratio_fr = _fr(a100["tg"] / l4["tg"], 2)
    l4_cost_fr = _fr(l4["credits_Mdecode"], 2)
    a100_cost_fr = _fr(a100["credits_Mdecode"], 2)
    expected_dialog_snippets = [
        f'["Décodage", "{_fr(l4["tg"], 2)} tok/s", "{_fr(a100["tg"], 2)} tok/s"]',
        f'["Premier token", "{_fr(l4["ttft"], 3)} s", "{_fr(a100["ttft"], 3)} s"]',
        f'["Premier texte", "{_fr(l4["visible"], 3)} s", "{_fr(a100["visible"], 3)} s"]',
        f'["Réponse complète", "{_fr(l4["elapsed"], 3)} s", "{_fr(a100["elapsed"], 3)} s"]',
        f'["VRAM", "{_fr(l4["vram"], 2)} Gio", "{_fr(a100["vram"], 2)} Gio"]',
        f'["Tarif observé", "{_fr(l4["rate"], 2)} cr/h", "{_fr(a100["rate"], 2)} cr/h"]',
        f'["Million de tokens¹", "{l4_cost_fr} cr", "{a100_cost_fr} cr"]',
        f"{ratio_fr} fois celui de la L4",
    ]
    for snippet in expected_dialog_snippets:
        if snippet not in dialogs_text:
            errors.append(f"dialogs.js ne contient pas la valeur synchronisée : {snippet}")

    for l4_row in mesures["l4"]:
        budget_token = '"Illimité"' if l4_row["budget"] == "Libre" else str(l4_row["budget"])
        expected_row = (
            f'[{budget_token}, "{_fr(l4_row["tg"], 2)}", '
            f'"{_fr(l4_row["visible"], 2)} s", "{_fr(l4_row["elapsed"], 2)} s",'
        )
        if expected_row not in dialogs_text:
            errors.append(f"dialogs.js ligne L4 budget {l4_row['budget']} désynchronisée : {expected_row}")

    # 5. Studio simulation.js (synthèse textuelle A100 vs L4)
    sim_text = (st_dir / "src/simulation.js").read_text(encoding="utf-8")
    for snippet in (
        f"{_fr(a100['tg'], 2)} tokens/s",
        f"{_fr(l4['tg'], 2)} pour la L4",
        f"{ratio_fr} fois son débit",
        f"{a100_cost_fr} crédits sur A100",
        f"{l4_cost_fr} sur L4",
    ):
        if snippet not in sim_text:
            errors.append(f"simulation.js ne contient pas la valeur synchronisée : {snippet}")

    # 6. Manifeste original-1.7.1.json
    manifest = json.loads((st_dir / "original-1.7.1.json").read_text(encoding="utf-8"))
    for rel, sha in manifest.items():
        if Path(rel).parent.as_posix() not in ("src", "tests", "dist"):
            errors.append(f"original-1.7.1.json chemin hors périmètre : {rel}")
        if not re.fullmatch(r"[0-9a-f]{64}", str(sha)):
            errors.append(f"original-1.7.1.json empreinte invalide pour {rel}")
        if not (st_dir / rel).is_file():
            errors.append(f"original-1.7.1.json fichier cible absent : {rel}")

    return errors


def _write_deterministic_zip(zip_path, entries):
    """Écrit une archive zip déterministe à partir de couples (arcname, bytes)."""
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for arcname, payload in sorted(entries, key=lambda item: item[0]):
            info = zipfile.ZipInfo(arcname, date_time=FIXED_ZIP_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            zf.writestr(info, payload)


def _expected_nanobench_zip_entries(root):
    nb_dir = root / "NanoBench"
    include = [
        ("NanoBench/NanoBench-GPU.html", nb_dir / "NanoBench.html"),
        ("NanoBench/README.md", nb_dir / "README.md"),
        ("NanoBench/mesures.json", nb_dir / "mesures.json"),
        ("NanoBench/A100.csv", nb_dir / "A100.csv"),
        ("NanoBench/L4.csv", nb_dir / "L4.csv"),
        ("NanoBench/profil_A100.json", nb_dir / "profil_A100.json"),
        ("NanoBench/questions_UTF8.json", nb_dir / "questions_UTF8.json"),
        ("NanoBench/nano_bench.py", nb_dir / "nano_bench.py"),
        ("NanoBench/template.html", nb_dir / "template.html"),
        ("NanoBench/build_report.py", nb_dir / "build_report.py"),
    ]
    test_file = nb_dir / "test_build_report.py"
    if test_file.is_file():
        include.append(("NanoBench/test_build_report.py", test_file))
    return [(arc, path.read_bytes()) for arc, path in include]


def _expected_studio_zip_entries(root):
    st_dir = root / "Studio-1.7.2"
    entries = []
    for path in sorted(st_dir.rglob("*")):
        if not path.is_file():
            continue
        if "__pycache__" in path.parts or path.suffix == ".pyc":
            continue
        arcname = "Studio-1.7.2/" + path.relative_to(st_dir).as_posix()
        entries.append((arcname, path.read_bytes()))
    return entries


def _check_zip(zip_path, expected_entries):
    if not zip_path.is_file():
        return [f"archive absente : {zip_path.name}"]
    errors = []
    expected_map = dict(expected_entries)
    with zipfile.ZipFile(zip_path, "r") as zf:
        actual_names = [n for n in zf.namelist() if not n.endswith("/")]
        if set(actual_names) != set(expected_map):
            missing = sorted(set(expected_map) - set(actual_names))
            extra = sorted(set(actual_names) - set(expected_map))
            errors.append(f"{zip_path.name} entrées divergentes (manquantes={missing}, en trop={extra})")
            return errors
        for name, want in expected_map.items():
            if zf.read(name) != want:
                errors.append(f"{zip_path.name}:{name} désynchronisé")
    return errors


def build_all(root=ROOT, pack=False):
    root = Path(root)
    errors = check_studio_alignment(root)
    if errors:
        raise ValueError("Alignement Studio/NanoBench invalide :\n- " + "\n- ".join(errors))

    build_report = _load_module("nanobench_build_report", root / "NanoBench/build_report.py")
    nb_html, a100_csv, l4_csv = build_report.assemble_report(root / "NanoBench")
    (root / "NanoBench/NanoBench.html").write_bytes(nb_html)
    (root / "NanoBench/A100.csv").write_bytes(a100_csv)
    (root / "NanoBench/L4.csv").write_bytes(l4_csv)
    (root / "NanoBench-GPU.html").write_bytes(nb_html)

    studio_assemble = _load_module("studio_assemble", root / "Studio-1.7.2/assemble.py")
    idx_html = studio_assemble.assemble(preview=False).encode("utf-8")
    prv_html = studio_assemble.assemble(preview=True).encode("utf-8")
    (root / "Studio-1.7.2/dist/index.html").write_bytes(idx_html)
    (root / "Studio-1.7.2/dist/preview.html").write_bytes(prv_html)
    (root / "ComputePilot-Studio-1.7.2-Apercu.html").write_bytes(prv_html)

    if pack:
        _write_deterministic_zip(
            root / "NanoBench-Mesures-et-Protocole.zip",
            _expected_nanobench_zip_entries(root),
        )
        _write_deterministic_zip(
            root / "ComputePilot-Studio-1.7.2-MAJ.zip",
            _expected_studio_zip_entries(root),
        )


def check_all(root=ROOT, check_zips=False):
    root = Path(root)
    errors = check_studio_alignment(root)

    build_report = _load_module("nanobench_build_report", root / "NanoBench/build_report.py")
    nb_html, a100_csv, l4_csv = build_report.assemble_report(root / "NanoBench")
    for path, expected in (
        (root / "NanoBench/NanoBench.html", nb_html),
        (root / "NanoBench/A100.csv", a100_csv),
        (root / "NanoBench/L4.csv", l4_csv),
        (root / "NanoBench-GPU.html", nb_html),
    ):
        if not path.is_file() or path.read_bytes() != expected:
            errors.append(f"artefact NanoBench désynchronisé : {path.relative_to(root).as_posix()}")

    studio_assemble = _load_module("studio_assemble", root / "Studio-1.7.2/assemble.py")
    idx_html = studio_assemble.assemble(preview=False).encode("utf-8")
    prv_html = studio_assemble.assemble(preview=True).encode("utf-8")
    for path, expected in (
        (root / "Studio-1.7.2/dist/index.html", idx_html),
        (root / "Studio-1.7.2/dist/preview.html", prv_html),
        (root / "ComputePilot-Studio-1.7.2-Apercu.html", prv_html),
    ):
        if not path.is_file() or path.read_bytes() != expected:
            errors.append(f"artefact Studio désynchronisé : {path.relative_to(root).as_posix()}")

    if check_zips:
        errors.extend(_check_zip(root / "NanoBench-Mesures-et-Protocole.zip", _expected_nanobench_zip_entries(root)))
        errors.extend(_check_zip(root / "ComputePilot-Studio-1.7.2-MAJ.zip", _expected_studio_zip_entries(root)))

    return errors


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--check", action="store_true", help="Vérifie la cohérence sans modifier de fichier.")
    group.add_argument("--build", action="store_true", help="Reconstruit NanoBench et Studio depuis mesures.json.")
    parser.add_argument("--pack", action="store_true", help="Avec --build : regénère les archives ZIP. Avec --check : vérifie aussi les ZIP.")
    args = parser.parse_args(argv)

    if args.build:
        build_all(ROOT, pack=args.pack)
        msg = "Reconstruction NanoBench + Studio terminée"
        if args.pack:
            msg += " (archives ZIP incluses)"
        print(msg + ".")
        return 0

    errors = check_all(ROOT, check_zips=args.pack)
    if errors:
        raise SystemExit("Écarts détectés :\n- " + "\n- ".join(errors))
    print("Synchronisation NanoBench <-> Studio vérifiée : aucune divergence.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
