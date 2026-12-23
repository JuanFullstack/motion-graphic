"""Helper reutilizable para anotar capturas REALES de pgAdmin 4 con flechas y
circulos rojos numerados (sin limite de 3 pasos).

Uso por CLI:
    python annotate_step.py input.png output.png '[[[0.06,0.16],[0.20,0.16],"1"], ...]'
"""
import json
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFont

DEFAULT_FONTS = [
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\calibrib.ttf",
]


def _load_font(size: int) -> ImageFont.FreeTypeFont:
    for fp in DEFAULT_FONTS:
        if os.path.exists(fp):
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default()


def draw_arrow_badge(draw: ImageDraw.ImageDraw, w: int, h: int, badge_xy_n, target_xy_n, label: str):
    bx, by = int(badge_xy_n[0] * w), int(badge_xy_n[1] * h)
    tx, ty = int(target_xy_n[0] * w), int(target_xy_n[1] * h)
    r = max(18, int(min(w, h) * 0.022))

    dx, dy = tx - bx, ty - by
    dist = math.hypot(dx, dy) or 1.0
    ux, uy = dx / dist, dy / dist
    sx, sy = bx + ux * (r + 2), by + uy * (r + 2)

    # Halo blanco + trazo rojo nitido
    draw.line([(sx, sy), (tx, ty)], fill=(255, 255, 255, 235), width=8)
    draw.line([(sx, sy), (tx, ty)], fill=(239, 68, 68, 255), width=4)

    # Punta de flecha
    ah, aw = 14, 8
    px, py = -uy, ux
    draw.polygon(
        [(tx, ty), (tx - ux * ah + px * aw, ty - uy * ah + py * aw), (tx - ux * ah - px * aw, ty - uy * ah - py * aw)],
        fill=(239, 68, 68, 255),
        outline=(255, 255, 255, 255),
    )

    # Circulo numerado con borde blanco
    draw.ellipse([bx - r - 2, by - r - 2, bx + r + 2, by + r + 2], fill=(255, 255, 255, 255))
    draw.ellipse([bx - r, by - r, bx + r, by + r], fill=(220, 38, 38, 255))

    font_scale = 1.12 if len(label) == 1 else 0.90
    font = _load_font(int(r * font_scale))
    bbox = draw.textbbox((0, 0), label, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text((bx - tw / 2 - bbox[0], by - th / 2 - bbox[1]), label, fill=(255, 255, 255, 255), font=font)


def annotate_image(src: str, dst: str, arrows: list):
    img = Image.open(src).convert("RGBA")
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    w, h = img.size
    for badge_xy, target_xy, label in arrows:
        draw_arrow_badge(draw, w, h, badge_xy, target_xy, str(label))
    out = Image.alpha_composite(img, overlay).convert("RGB")
    os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True)
    out.save(dst, "PNG")
    return w, h


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print("Uso: python annotate_step.py <input.png> <output.png> '<json_arrows>'")
        sys.exit(1)
    src_arg, dst_arg, arrows_json = sys.argv[1], sys.argv[2], sys.argv[3]
    dims = annotate_image(src_arg, dst_arg, json.loads(arrows_json))
    print(f"OK {dst_arg} ({dims[0]}x{dims[1]})")
