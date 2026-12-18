"""Builds the single-file app index.html from src/.

Usage:  python build.py
"""
import base64
import pathlib

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src"
JS_ORDER = ["i18n.js", "quiz.js", "core.js", "m_home.js", "m_hierarchy.js",
            "m_cell.js", "m_org.js", "m_ddr.js", "main.js"]
IMAGES = {"pyramid": "pyramid.png", "dram_cell": "dram_cell.png",
          "dimm": "dimm.png", "bank": "bank.png"}


def main():
    html = (SRC / "index.template.html").read_text(encoding="utf-8")
    css = (SRC / "styles.css").read_text(encoding="utf-8")
    imgs = ",\n".join(
        f'  {k}: "data:image/png;base64,{base64.b64encode((SRC / "img" / v).read_bytes()).decode()}"'
        for k, v in IMAGES.items())
    js = "const IMAGES = {\n" + imgs + "\n};\n"
    for name in JS_ORDER:
        js += f"\n/* ===== {name} ===== */\n" + (SRC / name).read_text(encoding="utf-8")
    out = html.replace("/*__CSS__*/", css).replace("/*__JS__*/", js)
    (ROOT / "index.html").write_text(out, encoding="utf-8")
    print(f"index.html written ({len(out) // 1024} KB)")


if __name__ == "__main__":
    main()
