"""Tests d'intégration de synchronisation NanoBench <-> Studio 1.7.2."""

import shutil
import tempfile
import unittest
from pathlib import Path

import sync_project

ROOT = Path(__file__).resolve().parent


def _copy_project(dst):
    shutil.copytree(ROOT / "NanoBench", dst / "NanoBench", ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
    shutil.copytree(ROOT / "Studio-1.7.2", dst / "Studio-1.7.2", ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
    for name in (
        "NanoBench-GPU.html",
        "ComputePilot-Studio-1.7.2-Apercu.html",
        "NanoBench-Mesures-et-Protocole.zip",
        "ComputePilot-Studio-1.7.2-MAJ.zip",
    ):
        src = ROOT / name
        if src.is_file():
            shutil.copy2(src, dst / name)


class TestSyncProject(unittest.TestCase):
    def test_projet_courant_est_synchronise_incluant_zips(self):
        errors = sync_project.check_all(ROOT, check_zips=True)
        self.assertEqual(errors, [])

    def test_detecte_derive_chiffres_dans_studio(self):
        with tempfile.TemporaryDirectory() as tmp:
            dst = Path(tmp)
            _copy_project(dst)

            dialogs = dst / "Studio-1.7.2/src/dialogs.js"
            dialogs.write_text(
                dialogs.read_text(encoding="utf-8").replace("57,72 cr", "57,71 cr"),
                encoding="utf-8",
            )
            errors = sync_project.check_studio_alignment(dst)
            self.assertTrue(any("dialogs.js" in err and "57,72 cr" in err for err in errors))

            sim = dst / "Studio-1.7.2/src/simulation.js"
            sim.write_text(
                sim.read_text(encoding="utf-8").replace("5,43 fois", "5,42 fois"),
                encoding="utf-8",
            )
            errors = sync_project.check_studio_alignment(dst)
            self.assertTrue(any("simulation.js" in err and "5,43 fois" in err for err in errors))

    def test_build_et_pack_produisent_un_etat_valide(self):
        with tempfile.TemporaryDirectory() as tmp:
            dst = Path(tmp)
            _copy_project(dst)
            (dst / "NanoBench-GPU.html").unlink(missing_ok=True)
            (dst / "ComputePilot-Studio-1.7.2-Apercu.html").unlink(missing_ok=True)
            (dst / "NanoBench-Mesures-et-Protocole.zip").unlink(missing_ok=True)
            (dst / "ComputePilot-Studio-1.7.2-MAJ.zip").unlink(missing_ok=True)

            sync_project.build_all(dst, pack=True)
            self.assertEqual(sync_project.check_all(dst, check_zips=True), [])


if __name__ == "__main__":
    unittest.main()
