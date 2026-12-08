"""Finish Cycles entrance plates for display. Run once after render_entrances.py (Pillow)."""
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

ASSETS = Path(__file__).resolve().parents[2] / "public" / "assets"


def finish(name):
    path = ASSETS / ("entrance-" + name + ".webp")
    with Image.open(path) as source:
        rgb = source.convert("RGB")
    # Suppress isolated path-tracing speckles before resampling, keeping mesh edges sharp.
    clean = rgb.filter(ImageFilter.MedianFilter(3))
    clean = Image.blend(clean, rgb, .14)
    clean.thumbnail((1056, 1056), Image.Resampling.LANCZOS)
    clean = ImageEnhance.Contrast(clean).enhance(1.07)
    if name == "gym-dusk":
        clean = ImageEnhance.Brightness(clean).enhance(.73)
    clean.save(path, "WEBP", quality=85, method=6)


if __name__ == "__main__":
    for scene in ("gym-dusk", "gym-lit", "velvet"):
        finish(scene)
