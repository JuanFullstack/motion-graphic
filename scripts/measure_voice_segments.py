#!/usr/bin/env python3
"""
Medidor automático de timestamps exactos por oración en archivos WAV.
Uso:
  .venv\Scripts\python.exe scripts/measure_voice_segments.py projects/estudio_aso2_clase_completa/timeline.json
"""
import json
import os
import sys
import numpy as np
import soundfile as sf


def detect_segments(wav_path: str, min_gap_sec: float = 0.28, dt: float = 0.05):
    y, sr = sf.read(wav_path)
    if y.ndim > 1:
        y = y.mean(axis=1)
    win = max(1, int(sr * dt))
    rms = np.sqrt(np.convolve(y ** 2, np.ones(win) / win, mode="same"))
    peak = float(np.max(rms)) if len(rms) else 0.0
    thr = 0.015 * peak
    step = max(1, int(sr * dt))
    silent = (rms < thr)[::step]

    segs = []
    in_speech = False
    for i, is_sil in enumerate(silent):
        t = i * dt
        if not is_sil and not in_speech:
            if segs and (t - segs[-1][1]) < min_gap_sec:
                in_speech = True
            else:
                segs.append([t, t])
                in_speech = True
        elif is_sil and in_speech:
            segs[-1][1] = t
            in_speech = False
    if in_speech and segs:
        segs[-1][1] = len(silent) * dt
    return segs


def main():
    if len(sys.argv) < 2:
        print("Uso: python scripts/measure_voice_segments.py <ruta_timeline.json>")
        sys.exit(1)

    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    tl_path = sys.argv[1]
    if not os.path.isabs(tl_path):
        tl_path = os.path.join(root_dir, tl_path)

    with open(tl_path, "r", encoding="utf-8") as f:
        tl = json.load(f)

    out_report = {"scenes": []}
    for sc in tl.get("scenes", []):
        wav_abs = os.path.join(root_dir, sc["wavRelPath"])
        segs = detect_segments(wav_abs)
        print(
            f"\n=== {sc['id']} | start={sc['startSec']}s | audioDur={sc['audioDurationSec']}s "
            f"| sceneDur={sc['sceneDurationSec']}s | wav={sc['wavRelPath']} ==="
        )
        sc_segs = []
        for idx, (a, b) in enumerate(segs, 1):
            print(f"  {idx:02d}: {a:5.2f}s -> {b:5.2f}s (dur {b - a:.2f}s)")
            sc_segs.append({"index": idx, "start": round(a, 2), "end": round(b, 2), "dur": round(b - a, 2)})
        out_report["scenes"].append(
            {
                "id": sc["id"],
                "startSec": sc["startSec"],
                "audioDurationSec": sc["audioDurationSec"],
                "sceneDurationSec": sc["sceneDurationSec"],
                "wavRelPath": sc["wavRelPath"],
                "segments": sc_segs,
            }
        )

    out_json = os.path.join(os.path.dirname(tl_path), "voice_timestamps.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(out_report, f, indent=2, ensure_ascii=False)
    print(f"\nGuardado reporte exacto en: {out_json}")


if __name__ == "__main__":
    main()
