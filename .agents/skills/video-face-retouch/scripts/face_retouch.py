#!/usr/bin/env python3
"""
video-face-retouch: Natural Lightroom-style video retouching pipeline.

Features:
- Edge-preserving frequency separation (cv2.ximgproc.guidedFilter) to tame
  harsh highlights and specular skin glare while keeping pores/beard/hair crisp.
- Gentle uniform exposure & warm midtone balance harmonious across face, ears, neck.
- Natural eye preservation (no harsh synthetic iris patch; globally smoothed
  Savitzky-Golay landmarks prevent flicker or jumps).
- Surgical CIE Lab teeth whitening toward warm natural ivory + normalized
  internal subtle blur (zero bleed onto lips/gums/inter-tooth gaps).
- 2-pass parallel processing with bit-exact original audio copy.
"""
import argparse
import json
import multiprocessing as mp_proc
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import cv2
import numpy as np
from scipy.signal import savgol_filter

MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
    "face_landmarker/float16/1/face_landmarker.task"
)
DEFAULT_MODEL_CACHE = Path.home() / ".cache" / "video-face-retouch" / "face_landmarker.task"

INNER_LIPS = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]
LEFT_EYE = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7]
RIGHT_EYE = [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382]
FACE_OVAL = [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
    378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
    162, 21, 54, 103, 67, 109,
]
DILATE_KERNEL = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))

_detector = None
_mp_mod = None
_det_size = (640, 640)
_frame_size = (1280, 1280)


def ensure_model(model_arg: str | None) -> str:
    if model_arg:
        p = Path(model_arg)
        if not p.is_file():
            raise FileNotFoundError(f"Model file not found: {p}")
        return str(p)
    if DEFAULT_MODEL_CACHE.is_file():
        return str(DEFAULT_MODEL_CACHE)
    DEFAULT_MODEL_CACHE.parent.mkdir(parents=True, exist_ok=True)
    print(f"Downloading MediaPipe face_landmarker.task to {DEFAULT_MODEL_CACHE} ...", flush=True)
    urllib.request.urlretrieve(MODEL_URL, DEFAULT_MODEL_CACHE)
    return str(DEFAULT_MODEL_CACHE)


def probe_video(path: str) -> dict:
    cmd = [
        "ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", path
    ]
    out = subprocess.check_output(cmd, text=True)
    data = json.loads(out)
    vstream = next((s for s in data["streams"] if s.get("codec_type") == "video"), None)
    if vstream is None:
        raise RuntimeError(f"No video stream found in {path}")
    astream = next((s for s in data["streams"] if s.get("codec_type") == "audio"), None)
    avg_fps = vstream.get("avg_frame_rate") or vstream.get("r_frame_rate") or "30/1"
    if avg_fps == "0/0":
        avg_fps = vstream.get("r_frame_rate") or "30/1"
    num, den = (int(x) for x in avg_fps.split("/"))
    return {
        "width": int(vstream["width"]),
        "height": int(vstream["height"]),
        "avg_fps": avg_fps,
        "fps_float": num / max(den, 1),
        "nb_frames": int(vstream.get("nb_frames") or 0),
        "duration": float(vstream.get("duration") or data["format"].get("duration") or 0.0),
        "has_audio": astream is not None,
        "color_range": vstream.get("color_range") or "tv",
        "color_space": vstream.get("color_space") or "bt709",
        "color_transfer": vstream.get("color_transfer") or "bt709",
        "color_primaries": vstream.get("color_primaries") or "bt709",
    }


def compute_detect_dims(width: int, height: int, max_side: int = 640) -> tuple[int, int]:
    scale = min(1.0, max_side / max(width, height))
    dw = max(64, int(round(width * scale / 2)) * 2)
    dh = max(64, int(round(height * scale / 2)) * 2)
    return dw, dh


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def roi_bbox(points: np.ndarray, h: int, w: int, pad: int = 18) -> tuple[int, int, int, int]:
    x1 = max(0, int(np.floor(points[:, 0].min())) - pad)
    y1 = max(0, int(np.floor(points[:, 1].min())) - pad)
    x2 = min(w, int(np.ceil(points[:, 0].max())) + pad)
    y2 = min(h, int(np.ceil(points[:, 1].max())) + pad)
    return x1, y1, x2, y2


def init_detect_worker(model_path: str, det_w: int, det_h: int, full_w: int, full_h: int):
    global _detector, _mp_mod, _det_size, _frame_size
    os.environ["TF_CPP_MIN_LOG_LEVEL"] = "3"
    os.environ["GLOG_minloglevel"] = "3"
    import mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision

    _mp_mod = mp
    _det_size = (det_w, det_h)
    _frame_size = (full_w, full_h)
    options = vision.FaceLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=model_path),
        num_faces=1,
        min_face_detection_confidence=0.35,
        min_face_presence_confidence=0.35,
    )
    _detector = vision.FaceLandmarker.create_from_options(options)


def detect_one(small_bytes: bytes):
    dw, dh = _det_size
    fw, fh = _frame_size
    small_rgb = np.frombuffer(small_bytes, dtype=np.uint8).reshape((dh, dw, 3))
    res = _detector.detect(_mp_mod.Image(image_format=_mp_mod.ImageFormat.SRGB, data=small_rgb))
    if res.face_landmarks:
        return np.array([(lm.x * fw, lm.y * fh) for lm in res.face_landmarks[0]], dtype=np.float32)
    return None


def smooth_landmarks(raw_lms: list, window: int = 7, polyorder: int = 2) -> list:
    n = len(raw_lms)
    valid_idx = [i for i, p in enumerate(raw_lms) if p is not None]
    if not valid_idx:
        return [None] * n
    num_pts = raw_lms[valid_idx[0]].shape[0]
    arr = np.zeros((n, num_pts, 2), dtype=np.float32)
    for i in valid_idx:
        arr[i] = raw_lms[i]
    if len(valid_idx) < n:
        vi = np.array(valid_idx, dtype=np.float32)
        all_i = np.arange(n, dtype=np.float32)
        for p in range(num_pts):
            for c in range(2):
                arr[:, p, c] = np.interp(all_i, vi, arr[valid_idx, p, c])
    if n >= window and window >= 3 and window % 2 == 1:
        arr = savgol_filter(arr, window_length=window, polyorder=polyorder, axis=0).astype(np.float32)
    return [arr[i] for i in range(n)]


def apply_retouch(bgr_u8: np.ndarray, pts: np.ndarray | None, cfg: dict) -> np.ndarray:
    h, w = bgr_u8.shape[:2]
    rgb_f = cv2.cvtColor(bgr_u8, cv2.COLOR_BGR2RGB).astype(np.float32) * (1.0 / 255.0)
    lab = cv2.cvtColor(rgb_f, cv2.COLOR_RGB2Lab)
    L = lab[:, :, 0]
    a = lab[:, :, 1]
    b = lab[:, :, 2]

    orig_L = L.copy()
    orig_a = a.copy()
    orig_b = b.copy()

    # 1. Edge-preserving frequency separation (Lightroom Highlights + Texture)
    Ln = L * 0.01
    L_base = cv2.ximgproc.guidedFilter(guide=Ln, src=Ln, radius=cfg["guide_radius"], eps=0.012)
    L_detail = Ln - L_base

    # Gentle uniform exposure pull (face, ears, neck, hair move together)
    L_base_exp = L_base * cfg["exposure"] - 0.002 * smoothstep(0.10, 0.45, L_base)

    # Global blown highlights & white wall recovery ONLY (L* > 70)
    hl_global = smoothstep(0.70, 0.96, L_base)
    L_base_out = L_base_exp - hl_global * cfg["highlights"]

    # Gentle global midtone warmth
    mid_mask = smoothstep(0.18, 0.35, L_base) * (1.0 - 0.55 * smoothstep(0.86, 1.0, L_base))
    b_out = b + mid_mask * cfg["warmth_global"]
    a_out = a.copy()

    detail_gain = np.full((h, w), cfg["texture"], dtype=np.float32)

    if pts is not None:
        # 2. Face specular glare recovery + harmonious warmth (eyes excluded)
        fx1, fy1, fx2, fy2 = roi_bbox(pts[FACE_OVAL], h, w, pad=max(24, int(round(min(w, h) * 0.043))))
        fw, fh = fx2 - fx1, fy2 - fy1
        if fw > 20 and fh > 20:
            sw, sh = max(2, fw // 2), max(2, fh // 2)
            sx, sy = sw / fw, sh / fh
            fmask_s = np.zeros((sh, sw), dtype=np.float32)
            cv2.fillPoly(fmask_s, [np.round((pts[FACE_OVAL] - [fx1, fy1]) * [sx, sy]).astype(np.int32)], 1.0)
            fmask_s = cv2.GaussianBlur(fmask_s, (0, 0), sigmaX=12.0, sigmaY=12.0)

            excl_s = np.zeros((sh, sw), dtype=np.float32)
            for idx in (LEFT_EYE, RIGHT_EYE, INNER_LIPS):
                cv2.fillPoly(excl_s, [np.round((pts[idx] - [fx1, fy1]) * [sx, sy]).astype(np.int32)], 1.0)
            excl_s = cv2.GaussianBlur(excl_s, (0, 0), sigmaX=4.0, sigmaY=4.0)
            skin_roi = cv2.resize(np.clip(fmask_s * (1.0 - excl_s), 0.0, 1.0), (fw, fh), interpolation=cv2.INTER_LINEAR)

            Lb_f = L_base[fy1:fy2, fx1:fx2]
            Lb_out_f = L_base_out[fy1:fy2, fx1:fx2]
            a_f = a_out[fy1:fy2, fx1:fx2]
            b_f = b_out[fy1:fy2, fx1:fx2]
            oa_f = orig_a[fy1:fy2, fx1:fx2]
            ob_f = orig_b[fy1:fy2, fx1:fx2]

            chroma_f = np.sqrt(oa_f * oa_f + ob_f * ob_f)
            glare_boost = 1.0 + 0.40 * (1.0 - smoothstep(15.0, 26.0, chroma_f))
            shine = np.clip(skin_roi * smoothstep(0.67, 0.85, Lb_f) * glare_boost, 0.0, 1.20)
            Lb_out_f -= shine * cfg["glare"]

            hot_red = np.clip(skin_roi * smoothstep(0.60, 0.78, Lb_f), 0.0, 1.0) * smoothstep(13.5, 22.0, oa_f)
            a_f -= hot_red * cfg["redness_calm"]

            face_mid = skin_roi * smoothstep(0.28, 0.48, Lb_f) * (1.0 - 0.35 * smoothstep(0.85, 1.0, Lb_f))
            b_f += face_mid * cfg["warmth_face"]
            a_f += face_mid * (cfg["warmth_face"] * 0.25)

            detail_gain[fy1:fy2, fx1:fx2] = cfg["texture"] + np.clip(shine, 0.0, 1.0) * 0.06

        # Eyes: follow gentle exposure drop cleanly (no synthetic iris patch, no jumps)
        for eye_idx in (LEFT_EYE, RIGHT_EYE):
            ex1, ey1, ex2, ey2 = roi_bbox(pts[eye_idx], h, w, pad=12)
            ew, eh = ex2 - ex1, ey2 - ey1
            if ew > 4 and eh > 4:
                em = np.zeros((eh, ew), dtype=np.float32)
                cv2.fillPoly(em, [np.round(pts[eye_idx] - [ex1, ey1]).astype(np.int32)], 1.0)
                em = cv2.GaussianBlur(em, (0, 0), sigmaX=3.2, sigmaY=3.2)
                Lb_out_e = L_base_out[ey1:ey2, ex1:ex2]
                Lb_exp_e = L_base_exp[ey1:ey2, ex1:ex2]
                Lb_out_e[:] = Lb_out_e * (1.0 - em) + Lb_exp_e * em
                dg_e = detail_gain[ey1:ey2, ex1:ex2]
                dg_e[:] = dg_e * (1.0 - em) + (cfg["texture"] + 0.05) * em

    L_out = np.clip((L_base_out + L_detail * detail_gain) * 100.0, 0.0, 100.0)

    # 3. Surgical teeth whitening + normalized subtle blur strictly inside teeth mask
    if pts is not None and not cfg["no_teeth"]:
        mp_pts = pts[INNER_LIPS]
        mx1, my1, mx2, my2 = roi_bbox(mp_pts, h, w, pad=16)
        mw, mh = mx2 - mx1, my2 - my1
        if mw > 6 and mh > 4:
            mm_raw = np.zeros((mh, mw), dtype=np.uint8)
            cv2.fillPoly(mm_raw, [np.round(mp_pts - [mx1, my1]).astype(np.int32)], 255)
            # Scale minimum mouth area relative to frame resolution (450 px @ 1280px)
            min_area = max(40, int(round(450 * ((min(w, h) / 1280.0) ** 2))))
            if int((mm_raw > 0).sum()) > min_area:
                mm_dil = cv2.dilate(mm_raw, DILATE_KERNEL, iterations=1).astype(np.float32) * (1.0 / 255.0)
                mm_soft = cv2.GaussianBlur(mm_dil, (0, 0), sigmaX=1.4, sigmaY=1.4)

                oL_m = orig_L[my1:my2, mx1:mx2]
                oa_m = orig_a[my1:my2, mx1:mx2]
                ob_m = orig_b[my1:my2, mx1:mx2]

                t_L = smoothstep(42.0, 62.0, oL_m)
                t_a = 1.0 - smoothstep(7.2, 12.8, oa_m)
                t_b = smoothstep(2.0, 8.5, ob_m)
                tm = np.clip(cv2.GaussianBlur(mm_soft * t_L * t_a * t_b, (0, 0), sigmaX=1.2, sigmaY=1.2), 0.0, 1.0)

                L_m = L_out[my1:my2, mx1:mx2]
                a_m = a_out[my1:my2, mx1:mx2]
                b_m = b_out[my1:my2, mx1:mx2]

                keep_y = cfg["teeth_yellow_keep"]
                target_b = np.where(b_m > 5.0, 5.0 + (b_m - 5.0) * keep_y, b_m)
                target_a = a_m * 0.50 + 0.8
                lift = (1.0 - smoothstep(66.0, 92.0, L_m)) * cfg["teeth_lift"] + 0.6
                target_L = np.clip(L_m + lift, 0.0, 93.0)

                L_w = L_m * (1.0 - tm) + target_L * tm
                a_w = a_m * (1.0 - tm) + target_a * tm
                b_w = b_m * (1.0 - tm) + target_b * tm

                sigma = cfg["teeth_blur_sigma"]
                mix = cfg["teeth_blur_mix"]
                if sigma > 0.0 and mix > 0.0:
                    w_blur = cv2.GaussianBlur(tm, (0, 0), sigmaX=sigma, sigmaY=sigma)
                    denom = np.maximum(w_blur, 1e-4)
                    L_sm = cv2.GaussianBlur(L_w * tm, (0, 0), sigmaX=sigma, sigmaY=sigma) / denom
                    a_sm = cv2.GaussianBlur(a_w * tm, (0, 0), sigmaX=sigma, sigmaY=sigma) / denom
                    b_sm = cv2.GaussianBlur(b_w * tm, (0, 0), sigmaX=sigma, sigmaY=sigma) / denom
                    inner_tm = smoothstep(0.32, 0.82, tm) * mix
                    L_w = L_w * (1.0 - inner_tm) + L_sm * inner_tm
                    a_w = a_w * (1.0 - inner_tm) + a_sm * inner_tm
                    b_w = b_w * (1.0 - inner_tm) + b_sm * inner_tm

                L_m[:] = L_w
                a_m[:] = a_w
                b_m[:] = b_w

    np.clip(L_out, 0.0, 100.0, out=L_out)
    np.clip(a_out, -127.0, 127.0, out=a_out)
    np.clip(b_out, -127.0, 127.0, out=b_out)
    out_lab = np.stack([L_out, a_out, b_out], axis=-1)
    out_rgb_f = np.clip(cv2.cvtColor(out_lab, cv2.COLOR_Lab2RGB), 0.0, 1.0)
    return cv2.cvtColor((out_rgb_f * 255.0 + 0.5).astype(np.uint8), cv2.COLOR_RGB2BGR)


def render_worker(args):
    raw_bytes, pts, w, h, cfg = args
    bgr_u8 = np.frombuffer(raw_bytes, dtype=np.uint8).reshape((h, w, 3))
    return apply_retouch(bgr_u8, pts, cfg).tobytes()


def run_preview(args, info: dict, model_path: str, cfg: dict):
    out_dir = Path(args.out_dir or (Path(args.input).parent / "retouch_preview"))
    out_dir.mkdir(parents=True, exist_ok=True)
    times = [float(t.strip()) for t in args.times.split(",") if t.strip()]
    import mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision

    detector = vision.FaceLandmarker.create_from_options(
        vision.FaceLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=model_path),
            num_faces=1,
        )
    )
    w, h = info["width"], info["height"]
    fbytes = w * h * 3

    for t in times:
        raw = subprocess.check_output([
            "ffmpeg", "-v", "error", "-ss", str(t), "-i", args.input,
            "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"
        ])
        if len(raw) < fbytes:
            print(f"Skipping t={t}s (no frame)", flush=True)
            continue
        frame = np.frombuffer(raw[:fbytes], dtype=np.uint8).reshape((h, w, 3))
        small = cv2.cvtColor(cv2.resize(frame, compute_detect_dims(w, h), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
        res = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=small))
        pts = np.array([(lm.x * w, lm.y * h) for lm in res.face_landmarks[0]], dtype=np.float32) if res.face_landmarks else None
        out = apply_retouch(frame, pts, cfg)

        # Save side-by-side preview (max width 1280)
        s = min(1.0, 640.0 / w)
        sw, sh = int(round(w * s)), int(round(h * s))
        sbs = np.hstack([cv2.resize(frame, (sw, sh)), cv2.resize(out, (sw, sh))])
        cv2.putText(sbs, "ANTES", (14, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 4, cv2.LINE_AA)
        cv2.putText(sbs, "ANTES", (14, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2, cv2.LINE_AA)
        cv2.putText(sbs, "DESPUES", (sw + 14, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 4, cv2.LINE_AA)
        cv2.putText(sbs, "DESPUES", (sw + 14, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2, cv2.LINE_AA)
        cv2.imwrite(str(out_dir / f"sbs_{t:g}s.png"), sbs)

        if pts is not None:
            cx, cy = pts[INNER_LIPS].mean(axis=0)
            pad = max(80, int(round(min(w, h) * 0.095)))
            x1, y1 = max(0, int(cx - pad)), max(0, int(cy - pad * 0.75))
            x2, y2 = min(w, int(cx + pad)), min(h, int(cy + pad * 0.75))
            cv2.imwrite(str(out_dir / f"mouth_{t:g}s.png"), np.hstack([frame[y1:y2, x1:x2], out[y1:y2, x1:x2]]))
            e_pts = np.vstack([pts[LEFT_EYE], pts[RIGHT_EYE]])
            ex1 = max(0, int(e_pts[:, 0].min() - 50))
            ex2 = min(w, int(e_pts[:, 0].max() + 50))
            ey1 = max(0, int(e_pts[:, 1].min() - 120))
            ey2 = min(h, int(e_pts[:, 1].max() + 100))
            cv2.imwrite(str(out_dir / f"detail_{t:g}s.png"), np.hstack([frame[ey1:ey2, ex1:ex2], out[ey1:ey2, ex1:ex2]]))
        print(f"Saved preview for t={t:g}s (face={'OK' if pts is not None else 'NONE'})", flush=True)


def run_clip(args, info: dict, model_path: str, cfg: dict):
    w, h = info["width"], info["height"]
    fbytes = w * h * 3
    dw, dh = compute_detect_dims(w, h)
    output_path = args.output or str(Path(args.input).with_name(f"{Path(args.input).stem}_clip_retocado.mp4"))

    t0 = time.time()
    dec = subprocess.Popen([
        "ffmpeg", "-v", "error", "-ss", str(args.start), "-t", str(args.duration),
        "-i", args.input, "-f", "rawvideo", "-pix_fmt", "bgr24", "-"
    ], stdout=subprocess.PIPE)
    frames = []
    while True:
        buf = dec.stdout.read(fbytes)
        if len(buf) < fbytes:
            break
        frames.append(np.frombuffer(buf, dtype=np.uint8).reshape((h, w, 3)).copy())
    dec.wait()

    import mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision
    detector = vision.FaceLandmarker.create_from_options(
        vision.FaceLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=model_path),
            num_faces=1,
        )
    )
    raw_lms = []
    for f in frames:
        small = cv2.cvtColor(cv2.resize(f, (dw, dh), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB)
        res = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=small))
        raw_lms.append(np.array([(lm.x * w, lm.y * h) for lm in res.face_landmarks[0]], dtype=np.float32) if res.face_landmarks else None)
    smooth_lms = smooth_landmarks(raw_lms)
    det_ok = sum(p is not None for p in raw_lms)
    print(f"Clip tracked: {det_ok}/{len(frames)} faces", flush=True)

    enc_cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-r", info["avg_fps"], "-i", "-",
    ]
    if info["has_audio"]:
        enc_cmd += ["-ss", str(args.start), "-t", str(args.duration), "-i", args.input, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-shortest"]
    enc_cmd += [
        "-c:v", "libx264", "-preset", "medium", "-crf", str(args.crf), "-pix_fmt", "yuv420p",
        "-color_primaries", info["color_primaries"], "-color_trc", info["color_transfer"],
        "-colorspace", info["color_space"], "-color_range", info["color_range"],
        "-movflags", "+faststart", output_path
    ]
    enc = subprocess.Popen(enc_cmd, stdin=subprocess.PIPE)

    enc_sbs = None
    sw, sh = 0, 0
    if args.sbs_output:
        sc = min(1.0, 640.0 / w)
        sw = max(2, int(round(w * sc / 2)) * 2)
        sh = max(2, int(round(h * sc / 2)) * 2)
        sbs_cmd = [
            "ffmpeg", "-y", "-v", "error",
            "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{sw*2}x{sh}", "-r", info["avg_fps"], "-i", "-",
        ]
        if info["has_audio"]:
            sbs_cmd += ["-ss", str(args.start), "-t", str(args.duration), "-i", args.input, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "192k", "-shortest"]
        sbs_cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", str(args.crf + 2), "-pix_fmt", "yuv420p", "-movflags", "+faststart", args.sbs_output]
        enc_sbs = subprocess.Popen(sbs_cmd, stdin=subprocess.PIPE)

    for i, (f, pts) in enumerate(zip(frames, smooth_lms)):
        out = apply_retouch(f, pts, cfg)
        enc.stdin.write(out.tobytes())
        if enc_sbs is not None:
            sbs = np.hstack([cv2.resize(f, (sw, sh)), cv2.resize(out, (sw, sh))])
            cv2.putText(sbs, "ANTES", (14, 36), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 4, cv2.LINE_AA)
            cv2.putText(sbs, "ANTES", (14, 36), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2, cv2.LINE_AA)
            cv2.putText(sbs, "DESPUES", (sw + 14, 36), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 4, cv2.LINE_AA)
            cv2.putText(sbs, "DESPUES", (sw + 14, 36), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2, cv2.LINE_AA)
            enc_sbs.stdin.write(sbs.tobytes())

    enc.stdin.close()
    enc.wait()
    if enc_sbs is not None:
        enc_sbs.stdin.close()
        enc_sbs.wait()
    print(f"Clip DONE in {time.time()-t0:.1f}s -> {output_path}", flush=True)


def stream_bytes_gen(proc, chunk_size: int):
    while True:
        buf = proc.stdout.read(chunk_size)
        if len(buf) < chunk_size:
            break
        yield buf


def full_arg_gen(proc, fbytes: int, smooth_lms: list, w: int, h: int, cfg: dict):
    idx = 0
    n_lms = len(smooth_lms)
    while True:
        buf = proc.stdout.read(fbytes)
        if len(buf) < fbytes:
            break
        pts = smooth_lms[idx] if idx < n_lms else smooth_lms[-1]
        yield (buf, pts, w, h, cfg)
        idx += 1


def run_full(args, info: dict, model_path: str, cfg: dict):
    w, h = info["width"], info["height"]
    fbytes = w * h * 3
    dw, dh = compute_detect_dims(w, h)
    output_path = args.output or str(Path(args.input).with_name(f"{Path(args.input).stem}_retocado.mp4"))

    t0 = time.time()
    print(f"=== PASS 1: Tracking landmarks ({w}x{h} @ {info['avg_fps']}, detect {dw}x{dh}, {args.workers} workers) ===", flush=True)
    dec1 = subprocess.Popen([
        "ffmpeg", "-v", "error", "-i", args.input,
        "-fps_mode", "passthrough", "-vf", f"scale={dw}:{dh}",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-"
    ], stdout=subprocess.PIPE, bufsize=dw * dh * 3 * 4)

    raw_lms = []
    det_ok = 0
    with mp_proc.Pool(processes=args.workers, initializer=init_detect_worker, initargs=(model_path, dw, dh, w, h)) as pool:
        for res in pool.imap(detect_one, stream_bytes_gen(dec1, dw * dh * 3), chunksize=8):
            raw_lms.append(res)
            if res is not None:
                det_ok += 1
            if len(raw_lms) % 600 == 0:
                print(f"  Tracked {len(raw_lms)} frames ({time.time()-t0:.1f}s, face {det_ok}/{len(raw_lms)})", flush=True)
    dec1.wait()
    n = len(raw_lms)
    print(f"PASS 1 DONE: {det_ok}/{n} faces ({100.0*det_ok/max(n,1):.2f}%) in {time.time()-t0:.1f}s", flush=True)

    smooth_lms = smooth_landmarks(raw_lms, window=7, polyorder=2)
    if args.save_landmarks:
        valid = [p for p in smooth_lms if p is not None]
        if valid:
            np.save(args.save_landmarks, np.stack(valid, axis=0))

    t1 = time.time()
    print(f"=== PASS 2: Rendering full video -> {output_path} ===", flush=True)
    dec2 = subprocess.Popen([
        "ffmpeg", "-v", "error", "-i", args.input,
        "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"
    ], stdout=subprocess.PIPE, bufsize=fbytes * 4)

    enc_cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-r", info["avg_fps"], "-i", "-",
    ]
    if info["has_audio"]:
        enc_cmd += ["-i", args.input, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "copy"]
    enc_cmd += [
        "-c:v", "libx264", "-preset", "medium", "-crf", str(args.crf), "-pix_fmt", "yuv420p",
        "-color_primaries", info["color_primaries"], "-color_trc", info["color_transfer"],
        "-colorspace", info["color_space"], "-color_range", info["color_range"],
        "-movflags", "+faststart", output_path
    ]
    enc = subprocess.Popen(enc_cmd, stdin=subprocess.PIPE, bufsize=fbytes * 4)

    count = 0
    try:
        with mp_proc.Pool(processes=args.workers) as pool:
            for out_bytes in pool.imap(render_worker, full_arg_gen(dec2, fbytes, smooth_lms, w, h, cfg), chunksize=4):
                enc.stdin.write(out_bytes)
                count += 1
                if count % 400 == 0:
                    elapsed = time.time() - t1
                    fps = count / elapsed
                    eta = (n - count) / fps if fps > 0 else 0
                    print(f"  Rendered {count:4d}/{n} ({fps:5.1f} fps, elapsed {elapsed:5.1f}s, ETA {eta:5.1f}s)", flush=True)
    finally:
        if enc.stdin:
            enc.stdin.close()
        dec2.wait()
        enc.wait()

    if dec2.returncode != 0:
        raise RuntimeError(f"Decoder failed with code {dec2.returncode}")
    if enc.returncode != 0:
        raise RuntimeError(f"Encoder failed with code {enc.returncode}")
    size_mb = os.path.getsize(output_path) / (1024 * 1024)
    print(f"ALL DONE: {count} frames in {time.time()-t0:.1f}s total. Saved: {output_path} ({size_mb:.1f} MB)", flush=True)


def parse_args():
    p = argparse.ArgumentParser(description="Lightroom-style face & lighting video retouching.")
    p.add_argument("--input", required=True, help="Input video path (MP4/MOV).")
    p.add_argument("--mode", choices=["preview", "clip", "full"], default="preview")
    p.add_argument("--output", help="Output video path (clip/full).")
    p.add_argument("--sbs-output", help="Optional side-by-side Before/After clip path (clip mode).")
    p.add_argument("--out-dir", help="Output directory for preview PNGs.")
    p.add_argument("--times", default="5,40,50", help="Comma-separated seconds for preview mode.")
    p.add_argument("--start", type=float, default=0.0, help="Start time (s) for clip mode.")
    p.add_argument("--duration", type=float, default=8.0, help="Duration (s) for clip mode.")
    p.add_argument("--model", help="Path to face_landmarker.task (auto-downloaded if omitted).")
    p.add_argument("--save-landmarks", help="Optional .npy path to cache smoothed landmarks.")
    p.add_argument("--workers", type=int, default=8)
    p.add_argument("--crf", type=int, default=17)

    # Lightroom-style defaults (verified v4 calibration)
    p.add_argument("--exposure", type=float, default=0.955, help="Gentle base luminance multiplier (~ -0.15 EV).")
    p.add_argument("--highlights", type=float, default=0.085, help="Global highlights/whites recovery (L* > 70).")
    p.add_argument("--glare", type=float, default=0.072, help="Face specular glare recovery (L* > 67).")
    p.add_argument("--warmth-global", type=float, default=1.15, help="Global midtone b* warmth shift.")
    p.add_argument("--warmth-face", type=float, default=1.0, help="Subtle extra face midtone b* warmth shift.")
    p.add_argument("--redness-calm", type=float, default=1.8, help="Hotspot pinkness reduction (a*).")
    p.add_argument("--texture", type=float, default=1.05, help="Guided-filter detail layer gain.")
    p.add_argument("--guide-radius", type=int, default=18, help="Guided filter radius in pixels.")
    p.add_argument("--teeth-lift", type=float, default=4.5, help="Subtle teeth brightness lift (L*).")
    p.add_argument("--teeth-yellow-keep", type=float, default=0.34, help="Residual yellow fraction above b*=5.")
    p.add_argument("--teeth-blur-sigma", type=float, default=1.50, help="Normalized teeth blur sigma.")
    p.add_argument("--teeth-blur-mix", type=float, default=0.58, help="Normalized teeth blur blend (0-1).")
    p.add_argument("--no-teeth", action="store_true", help="Disable teeth whitening/smoothing.")
    return p.parse_args()


def main():
    args = parse_args()
    if not hasattr(cv2, "ximgproc") or not hasattr(cv2.ximgproc, "guidedFilter"):
        print("ERROR: opencv-contrib-python-headless is required for cv2.ximgproc.guidedFilter", file=sys.stderr)
        sys.exit(2)
    info = probe_video(args.input)
    model_path = ensure_model(args.model)
    cfg = {
        "exposure": args.exposure,
        "highlights": args.highlights,
        "glare": args.glare,
        "warmth_global": args.warmth_global,
        "warmth_face": args.warmth_face,
        "redness_calm": args.redness_calm,
        "texture": args.texture,
        "guide_radius": args.guide_radius,
        "teeth_lift": args.teeth_lift,
        "teeth_yellow_keep": args.teeth_yellow_keep,
        "teeth_blur_sigma": args.teeth_blur_sigma,
        "teeth_blur_mix": args.teeth_blur_mix,
        "no_teeth": args.no_teeth,
    }
    if args.mode == "preview":
        run_preview(args, info, model_path, cfg)
    elif args.mode == "clip":
        run_clip(args, info, model_path, cfg)
    else:
        run_full(args, info, model_path, cfg)


if __name__ == "__main__":
    main()
