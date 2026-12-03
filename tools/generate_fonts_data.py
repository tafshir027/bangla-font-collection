#!/usr/bin/env python3
"""
fonts/ ফোল্ডারের সব .ttf স্ক্যান করে js/fonts-data.js তৈরি করে।
নতুন ফন্ট যোগ করলে প্রজেক্টের রুট ফোল্ডার থেকে চালান:

    pip install fonttools
    python3 tools/generate_fonts_data.py
"""
import json, os, re, sys
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT_DIR = os.path.join(ROOT, "fonts")
OUT = os.path.join(ROOT, "js", "fonts-data.js")

# বানান-ভুল বা অসামঞ্জস্যপূর্ণ ফ্যামিলি নাম ঠিক করার জন্য (ঐচ্ছিক)
FAMILY_FIX = {"Li Alinur Prottyoee": "Li Alinur Prottoyoee"}


def family_name(filename):
    base = re.sub(r"\.ttf$", "", filename, flags=re.I).replace("_", " ")
    base = re.sub(r"[-_ ]?(Regular|Italic)$", "", base, flags=re.I)
    base = re.sub(r"\s*(Unicode|ANSI ?V?[12]?|ANS V1)\s*(V[12])?\s*$", "", base, flags=re.I).strip()
    base = re.sub(r"([a-z])([A-Z])", r"\1 \2", base)
    return FAMILY_FIX.get(base, base)


def main():
    fonts = []
    for f in sorted(os.listdir(FONT_DIR)):
        if not f.lower().endswith(".ttf"):
            continue
        path = os.path.join(FONT_DIR, f)
        font = TTFont(path, lazy=True)
        cmap = font.getBestCmap() or {}
        bengali = sum(1 for c in cmap if 0x0980 <= c <= 0x09FF)
        font.close()
        low = f.lower()
        if bengali > 20:
            enc = "Unicode"
        elif "v2" in low:
            enc = "ANSI V2"
        else:
            enc = "ANSI V1"
        fonts.append({
            "file": f,
            "family": family_name(f),
            "enc": enc,
            "italic": "italic" in low,
            "size": os.path.getsize(path),
        })
    fonts.sort(key=lambda x: (x["family"].lower(), x["enc"], x["italic"]))
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write("// স্বয়ংক্রিয়ভাবে তৈরি — tools/generate_fonts_data.py\n")
        fh.write("window.FONTS = " + json.dumps(fonts, ensure_ascii=False, indent=1) + ";\n")
    fams = {x["family"] for x in fonts}
    print(f"{len(fonts)}টি ফন্ট ফাইল, {len(fams)}টি ফ্যামিলি -> {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    sys.exit(main())
