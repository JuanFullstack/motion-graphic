#!/usr/bin/env python3
"""
Utilidades compartidas de FFmpeg + GPU AMD (h264_amf) con proteccion de CPU
para todos los renderizadores de Motion Graphy Studio.
"""
import os
import shutil
import subprocess
from pathlib import Path

FFMPEG_WINGET = Path(
    r"C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
)


def find_ffmpeg() -> str:
    if FFMPEG_WINGET.exists():
        return str(FFMPEG_WINGET)
    found = shutil.which("ffmpeg")
    if found:
        return found
    raise FileNotFoundError("No se encontro ffmpeg.exe en PATH ni en WinGet.")


def find_ffprobe() -> str:
    probe_wg = FFMPEG_WINGET.with_name("ffprobe.exe")
    if probe_wg.exists():
        return str(probe_wg)
    found = shutil.which("ffprobe")
    if found:
        return found
    raise FileNotFoundError("No se encontro ffprobe.exe en PATH ni en WinGet.")


def has_encoder(ffmpeg_bin: str, encoder_name: str) -> bool:
    try:
        out = subprocess.check_output(
            [ffmpeg_bin, "-hide_banner", "-encoders"],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=8,
        )
        return encoder_name in out
    except Exception:
        return False


def build_video_encode_args(ffmpeg_bin: str, preset: str = "720p", threads: int = 4):
    if preset == "alpha":
        return [
            "-c:v", "libvpx-vp9",
            "-pix_fmt", "yuva420p",
            "-b:v", "0",
            "-crf", "26",
            "-threads", str(threads),
            "-c:a", "libopus",
            "-b:a", "128k",
        ]

    use_amf = has_encoder(ffmpeg_bin, "h264_amf")
    if use_amf:
        return [
            "-c:v", "h264_amf",
            "-quality", "balanced",
            "-rc", "cqp",
            "-qp_i", "20",
            "-qp_p", "22",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "160k",
            "-movflags", "+faststart",
        ]

    return [
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "20",
        "-pix_fmt", "yuv420p",
        "-threads", str(threads),
        "-c:a", "aac",
        "-b:a", "160k",
        "-movflags", "+faststart",
    ]


def run_ffmpeg_low_priority(cmd, cwd=None):
    creationflags = 0
    if os.name == "nt":
        creationflags = getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0x00004000)
    proc = subprocess.run(
        cmd,
        cwd=cwd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        creationflags=creationflags,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr[-1800:] if proc.stderr else f"FFmpeg exited {proc.returncode}")
    return proc
