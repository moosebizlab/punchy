#!/usr/bin/env python3
"""Generate Punchy's real, self-hosted Open Graph / icon assets.

Reproducible: `python3 scripts/gen-brand-assets.py` writes into public/.
Uses the same tokens as globals.css (--cream, --pink, --ink). No invented metrics.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public"
OUT.mkdir(exist_ok=True)

CREAM = "#FFF9F2"
PINK = "#FF3D7F"
PINK_DEEP = "#D91F61"
INK = "#1B1B1F"
LINE = "#E9E4DE"

BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def font(path, size):
    return ImageFont.truetype(path, size)


def og_image():
    w, h = 1200, 630
    im = Image.new("RGB", (w, h), CREAM)
    d = ImageDraw.Draw(im)
    # A quiet ruled frame, not a gradient.
    d.rectangle((48, 48, w - 48, h - 48), outline=LINE, width=2)
    d.rectangle((48, 48, 96, h - 48), fill=PINK)
    d.text((150, 132), "Punchy.", font=font(BOLD, 108), fill=INK)
    d.text((155, 268), "Tarjetas de lealtad", font=font(BOLD, 54), fill=INK)
    d.text((155, 336), "para negocios locales.", font=font(BOLD, 54), fill=INK)
    d.text((155, 432), "Sin app. Sin complicaciones.", font=font(REG, 34), fill="#5A5A66")
    # Ten stamp marks: the product's actual reward device.
    for i in range(10):
        x0 = 155 + i * 62
        d.ellipse((x0, 510, x0 + 42, 552), outline=PINK_DEEP, width=4)
        if i < 7:
            d.ellipse((x0 + 9, 519, x0 + 33, 543), fill=PINK)
    d.text((900, 522), "por kormexAI", font=font(REG, 26), fill="#5A5A66")
    im.save(OUT / "og-image.png", optimize=True)


def app_icon():
    for size, name in ((180, "apple-icon.png"), (512, "icon.png")):
        im = Image.new("RGB", (size, size), CREAM)
        d = ImageDraw.Draw(im)
        pad = int(size * 0.06)
        d.rounded_rectangle((pad, pad, size - pad, size - pad), radius=int(size * 0.22), fill=PINK)
        d.text((size * 0.19, size * 0.24), "P", font=font(BOLD, int(size * 0.58)), fill=INK)
        im.save(OUT / name, optimize=True)


if __name__ == "__main__":
    og_image()
    app_icon()
    for p in sorted(OUT.iterdir()):
        print(f"{p.name}: {p.stat().st_size} bytes")
