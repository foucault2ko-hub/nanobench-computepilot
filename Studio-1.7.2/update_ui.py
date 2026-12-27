"""Mise à jour des fichiers de l’interface V1.7 fournie, sans accès aux journaux."""

import hashlib
import json
import os
import shutil
import tempfile
from pathlib import Path

from assemble import assemble

ROOT = Path(__file__).resolve().parent
TARGET = Path.home() / "projets-colab/compute-pilot-studio-v1.7"


def replace(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(data)
    try:
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)


def update(dest):
    manifest = json.loads((ROOT / "original-1.7.1.json").read_text())
    changes = {}
    if dest.is_symlink() or not (dest / "gateway.py").is_file():
        raise SystemExit("Installation V1.7 introuvable.")
    for name, old in manifest.items():
        path = dest / name
        if (Path(name).parent.as_posix() not in ("src", "tests", "dist")
                or path.is_symlink() or path.parent.is_symlink()):
            raise SystemExit("Chemin de mise à jour invalide.")
        current = path.read_bytes() if path.exists() else None
        new = (ROOT / name).read_bytes()
        if current == new:
            continue
        if (hashlib.sha256(current).hexdigest() if current is not None else None) != old:
            raise SystemExit(f"Fichier local différent, mise à jour annulée : {name}")
        changes[name] = new
    if not changes:
        print("Interface déjà à jour.")
        return
    for preview, filename in ((False, "index"), (True, "preview")):
        if (ROOT / f"dist/{filename}.html").read_bytes() != assemble(preview).encode():
            raise SystemExit("Reconstruction HTML incohérente.")
    backup = Path(tempfile.mkdtemp(dir=dest, prefix="sauvegarde-1.7-"))
    for name in changes:
        if (dest / name).exists():
            (backup / name).parent.mkdir(exist_ok=True)
            shutil.copy2(dest / name, backup / name)
    applied = []
    try:
        for name in sorted(changes, key=lambda x: x == "dist/index.html"):
            replace(dest / name, changes[name])
            applied.append(name)
    except BaseException:
        for name in reversed(applied):
            if (backup / name).exists():
                replace(dest / name, (backup / name).read_bytes())
            else:
                (dest / name).unlink(missing_ok=True)
        raise
    print("Interface V1.7.2 installée. Sauvegarde dans", backup)


if __name__ == "__main__":
    update(TARGET)
