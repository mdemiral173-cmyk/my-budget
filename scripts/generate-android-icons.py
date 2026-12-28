#!/usr/bin/env python3
import os
import sys
from PIL import Image, ImageDraw

if len(sys.argv) < 2:
    print("Usage: generate-android-icons.py <source-square-image>")
    sys.exit(1)

src_path = sys.argv[1]
res_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "android", "app", "src", "main", "res")

im = Image.open(src_path).convert("RGBA")

# Standard legacy & round launcher icon sizes
LEGACY_SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

# Adaptive foreground sizes (108dp canvas; inner 72dp safe zone keeps full illustration cleanly visible)
ADAPTIVE_SIZES = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}

for folder, size in LEGACY_SIZES.items():
    out_dir = os.path.join(res_dir, folder)
    os.makedirs(out_dir, exist_ok=True)

    # Full-bleed square icon
    square = im.resize((size, size), Image.Resampling.LANCZOS)
    square.save(os.path.join(out_dir, "ic_launcher.png"), "PNG", optimize=True)

    # Circular masked round icon
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    round_im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    round_im.paste(square, (0, 0), mask)
    round_im.save(os.path.join(out_dir, "ic_launcher_round.png"), "PNG", optimize=True)

for folder, size in ADAPTIVE_SIZES.items():
    out_dir = os.path.join(res_dir, folder)
    os.makedirs(out_dir, exist_ok=True)
    # Place artwork at 78% of 108dp canvas centered on #0F171A so both One UI squircle & HyperOS rounded icons look edge-to-edge without clipping faces
    canvas = Image.new("RGBA", (size, size), (15, 23, 26, 255))
    inner = int(round(size * 0.78))
    resized = im.resize((inner, inner), Image.Resampling.LANCZOS)
    offset = (size - inner) // 2
    canvas.paste(resized, (offset, offset), resized)
    canvas.save(os.path.join(out_dir, "ic_launcher_foreground.png"), "PNG", optimize=True)

# Clean dark #0F171A splash drawables with centered icon
SPLASH_TARGETS = [
    ("drawable", (480, 800)),
    ("drawable-port-mdpi", (320, 480)),
    ("drawable-port-hdpi", (480, 800)),
    ("drawable-port-xhdpi", (720, 1280)),
    ("drawable-port-xxhdpi", (960, 1600)),
    ("drawable-port-xxxhdpi", (1280, 1920)),
    ("drawable-land-mdpi", (480, 320)),
    ("drawable-land-hdpi", (800, 480)),
    ("drawable-land-xhdpi", (1280, 720)),
    ("drawable-land-xxhdpi", (1600, 960)),
    ("drawable-land-xxxhdpi", (1920, 1280)),
]

for folder, (w, h) in SPLASH_TARGETS:
    out_dir = os.path.join(res_dir, folder)
    if not os.path.isdir(out_dir):
        continue
    splash = Image.new("RGBA", (w, h), (15, 23, 26, 255))
    logo_size = int(min(w, h) * 0.34)
    logo = im.resize((logo_size, logo_size), Image.Resampling.LANCZOS)
    radius = int(logo_size * 0.22)
    mask = Image.new("L", (logo_size, logo_size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, logo_size - 1, logo_size - 1), radius=radius, fill=255)
    splash.paste(logo, ((w - logo_size) // 2, (h - logo_size) // 2), mask)
    splash.convert("RGB").save(os.path.join(out_dir, "splash.png"), "PNG", optimize=True)

print(f"Generated Android icons & splash from {src_path}")
