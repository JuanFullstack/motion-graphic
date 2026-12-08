#!/usr/bin/env python3
r"""
Transcriptor local en CPU con timestamps EXACTOS POR PALABRA (faster-whisper).
Elimina desfases y animaciones adelantadas: devuelve el segundo exacto de cada palabra.

Uso:
  .venv\Scripts\python.exe scripts/transcribe_word_timestamps.py projects/<slug>/timeline.json
  .venv\Scripts\python.exe scripts/transcribe_word_timestamps.py assets/voice.mp3
  .venv\Scripts\python.exe scripts/transcribe_word_timestamps.py projects/<slug>/timeline.json --model small
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import numpy as np
import soundfile as sf
import soxr
from faster_whisper import WhisperModel

WINGET_FFMPEG = (
    r"C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages"
    r"\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe"
    r"\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
)


def load_audio_16k_mono(audio_path: str) -> np.ndarray:
    ext = os.path.splitext(audio_path)[1].lower()
    if ext in (".wav", ".flac", ".ogg"):
        y, sr = sf.read(audio_path, dtype="float32")
        if y.ndim > 1:
            y = y.mean(axis=1)
        if sr != 16000:
            y = soxr.resample(y, sr, 16000).astype(np.float32)
        return y
    ffmpeg = shutil.which("ffmpeg") or WINGET_FFMPEG
    cmd = [ffmpeg, "-i", audio_path, "-f", "f32le", "-acodec", "pcm_f32le", "-ac", "1", "-ar", "16000", "pipe:1"]
    res = subprocess.run(cmd, capture_output=True, check=True)
    return np.frombuffer(res.stdout, dtype=np.float32)


def transcribe_file(model: WhisperModel, audio_path: str, language: str = "es"):
    audio_np = load_audio_16k_mono(audio_path)
    segments, info = model.transcribe(
        audio_np,
        language=language,
        word_timestamps=True,
        vad_filter=True,
        beam_size=5,
    )
    words = []
    phrases = []
    for seg in segments:
        seg_words = []
        if seg.words:
            for w in seg.words:
                item = {
                    "word": w.word.strip(),
                    "start": round(float(w.start), 2),
                    "end": round(float(w.end), 2),
                }
                words.append(item)
                seg_words.append(item)
        phrases.append(
            {
                "start": round(float(seg.start), 2),
                "end": round(float(seg.end), 2),
                "text": seg.text.strip(),
                "words": seg_words,
            }
        )
    return {
        "duration": round(float(info.duration), 2),
        "phrases": phrases,
        "words": words,
    }


def main():
    parser = argparse.ArgumentParser(description="Timestamps exactos por palabra con faster-whisper (CPU).")
    parser.add_argument("target", help="Ruta a timeline.json o a un archivo de audio (.wav/.mp3)")
    parser.add_argument("--model", default="base", help="Modelo Whisper: tiny, base (default), small")
    parser.add_argument("--lang", default="es", help="Idioma (default: es)")
    args = parser.parse_args()

    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    target_abs = args.target if os.path.isabs(args.target) else os.path.join(root_dir, args.target)

    print(f"Cargando faster-whisper ({args.model}, CPU int8)...")
    model = WhisperModel(args.model, device="cpu", compute_type="int8")

    if target_abs.lower().endswith(".json"):
        with open(target_abs, "r", encoding="utf-8") as f:
            tl = json.load(f)
        out = {"model": args.model, "scenes": []}
        txt_lines = []
        for sc in tl.get("scenes", []):
            wav_abs = os.path.join(root_dir, sc["wavRelPath"])
            print(f"Transcribiendo {sc['id']} ({sc['wavRelPath']})...")
            res = transcribe_file(model, wav_abs, language=args.lang)
            out["scenes"].append(
                {
                    "id": sc["id"],
                    "startSec": sc["startSec"],
                    "sceneDurationSec": sc["sceneDurationSec"],
                    "audioDurationSec": sc["audioDurationSec"],
                    "phrases": res["phrases"],
                    "words": res["words"],
                }
            )
            txt_lines.append(f"=== {sc['id']} (dur={sc['audioDurationSec']}s) ===")
            for ph in res["phrases"]:
                txt_lines.append(f"  [{ph['start']:6.2f}s -> {ph['end']:6.2f}s] {ph['text']}")
            txt_lines.append("")

        out_dir = os.path.dirname(target_abs)
        out_json = os.path.join(out_dir, "word_timestamps.json")
        out_txt = os.path.join(out_dir, "word_timestamps_guia.txt")
        with open(out_json, "w", encoding="utf-8") as f:
            json.dump(out, f, indent=2, ensure_ascii=False)
        with open(out_txt, "w", encoding="utf-8") as f:
            f.write("\n".join(txt_lines))
        print(f"OK -> {out_json}")
        print(f"GUIA -> {out_txt}")
    else:
        print(f"Transcribiendo audio único: {target_abs}...")
        res = transcribe_file(model, target_abs, language=args.lang)
        out_json = os.path.splitext(target_abs)[0] + "_word_timestamps.json"
        with open(out_json, "w", encoding="utf-8") as f:
            json.dump(res, f, indent=2, ensure_ascii=False)
        for ph in res["phrases"]:
            print(f"  [{ph['start']:6.2f}s -> {ph['end']:6.2f}s] {ph['text']}")
        print(f"OK -> {out_json}")


if __name__ == "__main__":
    main()
