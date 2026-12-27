"""Tests unitaires du générateur NanoBench (CSP SHA-256, invariants et CSV)."""

import base64
import copy
import hashlib
import json
import re
import shutil
import tempfile
import unittest
from pathlib import Path

import build_report

ROOT = Path(__file__).resolve().parent


class TestBuildReport(unittest.TestCase):
    def test_mesures_actuelles_valides_et_deterministes(self):
        html1, a1, l1 = build_report.assemble_report(ROOT)
        html2, a2, l2 = build_report.assemble_report(ROOT)
        self.assertEqual(html1, html2)
        self.assertEqual(a1, a2)
        self.assertEqual(l1, l2)
        self.assertTrue(a1.startswith(b"\xef\xbb\xbf"))
        self.assertTrue(l1.startswith(b"\xef\xbb\xbf"))

    def test_csp_sha256_stricte_correspond_au_script(self):
        html_bytes, _, _ = build_report.assemble_report(ROOT)
        html = html_bytes.decode("utf-8")
        self.assertNotIn("script-src 'unsafe-inline'", html)
        self.assertIn("connect-src 'none'", html)
        self.assertEqual(html.count("<script>"), 1)
        self.assertEqual(html.count("</script>"), 1)

        m = re.search(r"script-src 'sha256-([^']+)'", html)
        self.assertIsNotNone(m)
        script_body = html.split("<script>", 1)[1].split("</script>", 1)[0]
        expected = base64.b64encode(hashlib.sha256(script_body.encode("utf-8")).digest()).decode("ascii")
        self.assertEqual(m.group(1), expected)

    def test_echappement_fermeture_script_dans_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            dst = Path(tmp)
            shutil.copy2(ROOT / "template.html", dst / "template.html")
            data = json.loads((ROOT / "mesures.json").read_text(encoding="utf-8"))
            questions = json.loads((ROOT / "questions_UTF8.json").read_text(encoding="utf-8"))
            old_theme = data["a100"][0]["theme"]
            new_theme = "test</script>ok"
            data["a100"][0]["theme"] = new_theme
            new_questions = {(new_theme if k == old_theme else k): v for k, v in questions.items()}
            (dst / "mesures.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            (dst / "questions_UTF8.json").write_text(json.dumps(new_questions, ensure_ascii=False), encoding="utf-8")

            html_bytes, _, _ = build_report.assemble_report(dst)
            html = html_bytes.decode("utf-8")
            self.assertEqual(html.count("</script>"), 1)
            self.assertIn(r"test<\/script>ok", html)

    def test_rejet_formule_cout_ou_mojibake_ou_latences(self):
        base = json.loads((ROOT / "mesures.json").read_text(encoding="utf-8"))
        questions = json.loads((ROOT / "questions_UTF8.json").read_text(encoding="utf-8"))

        bad_cost = copy.deepcopy(base)
        bad_cost["gpu"][0]["credits_Mdecode"] = 99.99
        with self.assertRaisesRegex(ValueError, "credits_Mdecode"):
            build_report.validate_mesures(bad_cost, questions)

        bad_utf8 = copy.deepcopy(base)
        bad_utf8["a100"][0]["theme"] = "math├matiques"
        with self.assertRaisesRegex(ValueError, "UTF-8"):
            build_report.validate_mesures(bad_utf8)

        bad_lat = copy.deepcopy(base)
        bad_lat["gpu"][1]["ttft"] = 2.0
        with self.assertRaisesRegex(ValueError, "latences"):
            build_report.validate_mesures(bad_lat, questions)

        bad_q = dict(questions)
        bad_q.pop("HPC")
        with self.assertRaisesRegex(ValueError, "thèmes"):
            build_report.validate_mesures(base, bad_q)


if __name__ == "__main__":
    unittest.main()
