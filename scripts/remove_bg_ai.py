#!/usr/bin/env python3
r"""
Recorte de fondo por IA (rembg, 100% local en CPU) sin necesidad de fondo verde.
Ideal para fotos, personajes u objetos de Google Flow que contienen colores verdes.

Uso:
  .venv\Scripts\python.exe scripts/remove_bg_ai.py input.jpg output.png
  .venv\Scripts\python.exe scripts/remove_bg_ai.py input.jpg output.png --model isnet-general-use
"""
import argparse
import os
from rembg import new_session, remove


def main():
    parser = argparse.ArgumentParser(description="Eliminar fondo con IA (rembg CPU) a PNG transparente.")
    parser.add_argument("input", help="Ruta de imagen de entrada (JPG/PNG/WEBP)")
    parser.add_argument("output", help="Ruta de salida PNG con transparencia alpha")
    parser.add_argument("--model", default="u2net", help="Modelo rembg: u2net (default), isnet-general-use, birefnet-general")
    args = parser.parse_args()

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    with open(args.input, "rb") as f:
        src_bytes = f.read()

    session = new_session(args.model)
    out_bytes = remove(src_bytes, session=session)
    with open(args.output, "wb") as f:
        f.write(out_bytes)

    print(f"OK PNG transparente (IA {args.model}) generado: {args.output}")


if __name__ == "__main__":
    main()
