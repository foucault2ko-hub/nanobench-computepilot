"""Assemblage déterministe et autonome, sans dépendance de construction."""

import base64
import hashlib
import json
import re
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
VENDOR = ROOT / "vendor"
CONNECTED = (SRC / "campaigns.js").is_file()


def read(name):
    return (SRC / name).read_text(encoding="utf-8")


def check(valid, note):
    if not valid:
        raise ValueError(note)


def font(match):
    raw = (VENDOR / match[1]).read_bytes()
    check(raw.startswith(b"wOF2"), "police invalide")
    return (
        "src:url(data:font/woff2;base64,"
        + base64.b64encode(raw).decode()
        + ') format("woff2")'
    )


def assemble(preview=False):
    data = json.loads(read("data.js").split("=", 1)[1].strip().rstrip(";"))
    check(len(data) == 10 and round(median(x[3] for x in data), 2) == 71.28, "corpus")
    check(all(x[4] < x[5] < x[6] and x[7] > x[8] > 0 for x in data), "mesures")
    check(all("├" not in x[1] and "ÔÇ" not in x[1] for x in data), "UTF-8")
    page = read("page.html")
    css = re.sub(
        r"src:url\(fonts/([\w-]+\.woff2)\)[^}]+",
        font,
        (VENDOR / "katex.min.css").read_text(),
    )
    check("url(fonts/" not in css, "dépendance externe")
    modules = [
        "config",
        "math",
        "ui",
        "session",
        "telemetry",
        "drawers",
        "render",
        "simulation",
        "conversations",
        "dialogs",
    ]
    if CONNECTED:
        modules.extend(["observations", "planning", "monitor", "campaigns"])
    modules.append("app")
    js = "\n;\n".join(
        re.sub(
            r"^export (?=function |const )", "", read(name + ".js"), flags=re.MULTILINE
        )
        for name in modules
    )
    js = js.replace("/*PREVIEW_DATA*/null", read("preview.js") if preview else "null")
    lib = (VENDOR / "katex.min.js").read_text()
    license = (VENDOR / "LICENSE").read_text()
    for name, value in [
        (
            "fonts.css",
            read("fonts.css") + "\n/*KaTeX 0.16.27\n" + license + "*/\n" + css,
        ),
        ("styles.css", read("styles.css") + read("monitor.css")),
        ("data.js", lib + ";\n" + read("data.js")),
        ("app.js", js),
    ]:
        check(page.count("@@" + name) == 1, name)
        page = page.replace("@@" + name, value)
    check(
        not re.search(
            r"<(?:script|link|img)[^>]+(?:src|href)=", page.split("<script>")[0]
        ),
        "lien externe",
    )
    script = page.split("<script>", 1)[1].split("</script>", 1)[0]
    check(page.count("</script>") == 1, "script imbriqué")
    key = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
    page = page.replace("script-src 'unsafe-inline'", f"script-src 'sha256-{key}'")
    if preview:
        check("connect-src 'none'" in page, "aperçu hors ligne")
    elif CONNECTED:
        page = page.replace("connect-src 'none'", "connect-src 'self'")
    else:
        check("connect-src 'none'" in page and "fetch(" not in js, "mode hors ligne")
    return page


if __name__ == "__main__":
    import sys
    (ROOT / "dist").mkdir(exist_ok=True)
    (ROOT / "dist/index.html").write_bytes(assemble().encode())
    if "--preview" in sys.argv:
        (ROOT / "dist/preview.html").write_bytes(assemble(preview=True).encode())
