#!/usr/bin/env python3
"""
Optimiza imagenes crudas de Google Flow (beats/ y bg/) a resolucion objetivo (1920x1080 o 1280x720)
para evitar ERR_INSUFFICIENT_RESOURCES y consumo excesivo de RAM en Canvas Vivo y renders.

Uso:
  python scripts/optimize_assets.py --project aso2_analogia_visual_v2 --width 1920 --height 1080
"""

import argparse
from pathlib import Path
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", required=True)
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=1080)
    ap.add_argument("--quality", type=int, default=88)
    args = ap.parse_args()

    assets_dir = ROOT_DIR / "projects" / args.project / "assets"
    targets = []
    for sub in ("beats", "bg"):
        d = assets_dir / sub
        if d.exists():
            targets += sorted(list(d.glob("*.jpg")) + list(d.glob("*.jpeg")))

    if not targets:
        print(f"No se encontraron JPGs en {assets_dir}/beats ni /bg.")
        return

    before = sum(p.stat().st_size for p in targets)
    for p in targets:
        with Image.open(p) as im:
            im = im.convert("RGB")
            if im.width > args.width or im.height > args.height:
                im.thumbnail((args.width, args.height), Image.Resampling.LANCZOS)
            im.save(p, "JPEG", quality=args.quality, optimize=True)
    after = sum(p.stat().st_size for p in targets)
    print(f"OK {len(targets)} imagenes optimizadas: {before/1e6:.1f} MB -> {after/1e6:.1f} MB")


if __name__ == "__main__":
    main()
