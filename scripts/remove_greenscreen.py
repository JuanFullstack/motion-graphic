#!/usr/bin/env python3
"""
Recorte profesional de fondo verde (Chroma Key + despill) para props/personajes de Google Flow.
Convierte JPG/PNG con fondo verde (#00FF00) en PNG con fondo transparente (alpha limpio) usando FFmpeg.

Uso:
  .venv\Scripts\python.exe scripts/remove_greenscreen.py input.jpg output.png
  .venv\Scripts\python.exe scripts/remove_greenscreen.py input.jpg output.png --color 0x00FF00 --similarity 0.28 --blend 0.08
"""
import argparse
import os
import shutil
import subprocess
import sys

WINGET_FFMPEG = (
    r"C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages"
    r"\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe"
    r"\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
)


def find_ffmpeg() -> str:
    found = shutil.which("ffmpeg")
    if found:
        return found
    if os.path.exists(WINGET_FFMPEG):
        return WINGET_FFMPEG
    raise FileNotFoundError("No se encontró ffmpeg. Agregá WinGet FFmpeg al PATH.")


def main():
    parser = argparse.ArgumentParser(description="Chroma key + despill verde a PNG transparente (FFmpeg).")
    parser.add_argument("input", help="Imagen de entrada con fondo verde (JPG/PNG)")
    parser.add_argument("output", help="PNG de salida con canal alfa transparente")
    parser.add_argument("--color", default="0x00FF00", help="Color clave hex (default: 0x00FF00)")
    parser.add_argument("--similarity", type=float, default=0.12, help="Tolerancia de color 0.01-0.5 (default: 0.12)")
    parser.add_argument("--blend", type=float, default=0.04, help="Suavizado de borde 0.0-0.3 (default: 0.04)")
    args = parser.parse_args()

    ffmpeg = find_ffmpeg()
    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)

    # chromakey en espacio YUV + despill para eliminar halos verdes en los bordes
    vf = f"format=rgba,chromakey={args.color}:{args.similarity}:{args.blend},despill=green"
    cmd = [ffmpeg, "-y", "-i", args.input, "-vf", vf, "-frames:v", "1", args.output]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print("Error ejecutando FFmpeg:", res.stderr, file=sys.stderr)
        sys.exit(res.returncode)
    print(f"OK PNG transparente generado: {args.output}")


if __name__ == "__main__":
    main()
