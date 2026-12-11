#!/usr/bin/env python3
"""
Renderizador Rapido por GPU AMD (h264_amf) para Escenas de Infografias Multi-Zona (ZONES)
de Motion Graphy Studio.

Replica fielmente las escenas compositions/scene_XX.html (camara pan/zoom power3.inOut,
mascara spotlight con recorte redondeado, borde luminoso, subrayado sketch cuadratico,
HUD badge superior izquierdo y pill de escena inferior derecho + voz + SFX earshot)
con cache de frames estaticos para renderizar videos largos (10-30 min) en ~1-2 minutos
manteniendo la CPU fria (BelowNormal + -threads 4).
"""

import argparse
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

ROOT_DIR = Path(__file__).resolve().parent.parent
FFMPEG_DEFAULT = Path(
    r"C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
)
FONT_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_REG = r"C:\Windows\Fonts\segoeui.ttf"


def find_ffmpeg() -> str:
    if FFMPEG_DEFAULT.exists():
        return str(FFMPEG_DEFAULT)
    found = shutil.which("ffmpeg")
    if found:
        return found
    raise FileNotFoundError("No se encontro ffmpeg.exe en PATH ni en WinGet.")


def hex_to_rgb(hex_str: str):
    s = hex_str.strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) != 6:
        return (56, 189, 248)
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def ease_power3_inout(p: float) -> float:
    p = max(0.0, min(1.0, p))
    if p < 0.5:
        return 4.0 * p * p * p
    return 1.0 - pow(-2.0 * p + 2.0, 3) / 2.0


def ease_power2_out(p: float) -> float:
    p = max(0.0, min(1.0, p))
    return 1.0 - (1.0 - p) * (1.0 - p)


def ease_expo_out(p: float) -> float:
    p = max(0.0, min(1.0, p))
    return 1.0 if p >= 1.0 else 1.0 - pow(2.0, -10.0 * p)


def ease_back_out(p: float, s: float = 1.4) -> float:
    p = max(0.0, min(1.0, p))
    c3 = s + 1.0
    return 1.0 + c3 * pow(p - 1.0, 3) + s * pow(p - 1.0, 2)


def lerp(a: float, b: float, p: float) -> float:
    return a + (b - a) * p


def parse_infographic_scene(scene_html_path: Path, scene_dur: float):
    raw = scene_html_path.read_text(encoding="utf-8")
    m_img = re.search(r'class="board-img"[^>]*src="([^"]+)"', raw)
    if not m_img:
        m_img = re.search(r'<img[^>]*src="([^"]+)"', raw)
    img_rel = m_img.group(1) if m_img else ""

    m_pill = re.search(r'class="scene-pill"[^>]*>([^<]+)<', raw)
    pill_text = m_pill.group(1).strip() if m_pill else ""

    zones = []
    # Match each object literal inside const ZONES = [ ... ]
    m_arr = re.search(r"const\s+ZONES\s*=\s*\[([\s\S]*?)\];", raw)
    if not m_arr:
        raise ValueError(f"No se encontro const ZONES en {scene_html_path}")
    for obj_m in re.finditer(r"\{([^}]+)\}", m_arr.group(1)):
        body = obj_m.group(1)
        def get_str(key, default=""):
            mm = re.search(rf'\b{key}\s*:\s*"([^"]*)"', body)
            return mm.group(1) if mm else default
        def get_num(key, default=0.0):
            mm = re.search(rf'\b{key}\s*:\s*(?:/\*[^*]*\*/\s*)?(-?[\d.]+)', body)
            return float(mm.group(1)) if mm else default
        z_obj = {
            "id": get_str("id", f"z{len(zones)+1}"),
            "label": get_str("label", ""),
            "rx": get_num("rx", 0.0),
            "ry": get_num("ry", 0.0),
            "rw": get_num("rw", 1920.0),
            "rh": get_num("rh", 1080.0),
            "zoom": get_num("zoom", 1.0),
            "panX": get_num("panX", 0.0),
            "panY": get_num("panY", 0.0),
            "color": get_str("color", "#2563eb"),
            "t": get_num("t", 5.0),
            "also_rx": get_num("also_rx", 0.0),
            "also_ry": get_num("also_ry", 0.0),
            "also_rw": get_num("also_rw", 0.0),
            "also_rh": get_num("also_rh", 0.0),
        }
        # Safe Fit Clamp: SOLO actua si la zona proyectada se sale de 1920x1080 (nunca toca zonas que ya entran bien)
        rx, ry, rw, rh = z_obj["rx"], z_obj["ry"], z_obj["rw"], z_obj["rh"]
        zv, px, py = z_obj["zoom"], z_obj["panX"], z_obj["panY"]
        sl = 960.0 + px + (rx - 960.0) * zv
        sr = 960.0 + px + (rx + rw - 960.0) * zv
        st = 540.0 + py + (ry - 540.0) * zv
        sb = 540.0 + py + (ry + rh - 540.0) * zv
        if sl < 0.0 or sr > 1920.0 or st < 0.0 or sb > 1080.0:
            max_z = min(zv, 1880.0 / max(1.0, rw), 1040.0 / max(1.0, rh))
            zv = max(1.0, round(max_z, 3))
            if zv <= 1.01:
                zv, px, py = 1.0, 0.0, 0.0
            else:
                # Re-centrar y limitar pan para que el bloque quede 100% dentro de pantalla
                cx = rx + rw * 0.5
                cy = ry + rh * 0.5
                px = (960.0 - cx) * zv
                py = (540.0 - cy) * zv
                max_px = 960.0 * (zv - 1.0)
                max_py = 540.0 * (zv - 1.0)
                px = max(-max_px, min(max_px, px))
                py = max(-max_py, min(max_py, py))
            z_obj["zoom"], z_obj["panX"], z_obj["panY"] = zv, round(px, 1), round(py, 1)
        zones.append(z_obj)

    return {
        "img_rel": img_rel,
        "pill_text": pill_text,
        "zones": zones,
        "dur": scene_dur,
    }


def evaluate_scene_state(t: float, zones: list, dur: float):
    """Calcula el estado exacto de camara, spotlight, frame, sketch y badge en el instante t."""
    t_end = max(zones[-1]["t"] + 3.0, dur - 2.6)
    z0_t = zones[0]["t"]

    # Pill fade in (0.15 -> 0.60)
    if t < 0.15:
        pill_op, pill_y = 0.0, 18.0
    elif t < 0.60:
        p = ease_expo_out((t - 0.15) / 0.45)
        pill_op, pill_y = p, lerp(18.0, 0.0, p)
    else:
        pill_op, pill_y = 1.0, 0.0

    # Stage pan/zoom
    scale, pan_x, pan_y = 1.0, 0.0, 0.0
    if t < z0_t:
        d0 = max(1.5, z0_t - 0.3)
        p0 = max(0.0, min(1.0, t / d0))
        scale = lerp(1.0, 1.022, p0)
    else:
        prev_z, prev_x, prev_y = 1.022, 0.0, 0.0
        for z in zones:
            zt = z["t"]
            if t < zt:
                break
            elif t < zt + 0.85:
                p = ease_power3_inout((t - zt) / 0.85)
                scale = lerp(prev_z, z["zoom"], p)
                pan_x = lerp(prev_x, z["panX"], p)
                pan_y = lerp(prev_y, z["panY"], p)
                break
            else:
                scale, pan_x, pan_y = z["zoom"], z["panX"], z["panY"]
                prev_z, prev_x, prev_y = scale, pan_x, pan_y
        if t >= t_end:
            p = ease_power3_inout((t - t_end) / 0.95)
            scale = lerp(prev_z, 1.0, p)
            pan_x = lerp(prev_x, 0.0, p)
            pan_y = lerp(prev_y, 0.0, p)

    # Active zone index
    active_idx = -1
    for i, z in enumerate(zones):
        if t >= z["t"]:
            active_idx = i

    if active_idx == -1:
        return {
            "scale": scale, "panX": pan_x, "panY": pan_y,
            "dim_op": 0.0, "cutout": (0, 0, 1920, 1080),
            "frame_op": 0.0, "sketch_op": 0.0, "sketch_p": 0.0,
            "badge_op": 0.0, "badge_y": 48.0, "badge_scale": 1.0,
            "label": "", "color": "#2563eb",
            "pill_op": pill_op, "pill_y": pill_y,
        }

    cur = zones[active_idx]
    prev_cut = (0.0, 0.0, 1920.0, 1080.0) if active_idx == 0 else (
        zones[active_idx - 1]["rx"], zones[active_idx - 1]["ry"],
        zones[active_idx - 1]["rw"], zones[active_idx - 1]["rh"]
    )
    dt = t - cur["t"]

    # Cutout rect interpolation (0.65s power3.inOut)
    pc = ease_power3_inout(dt / 0.65)
    cutout = (
        lerp(prev_cut[0], cur["rx"], pc),
        lerp(prev_cut[1], cur["ry"], pc),
        lerp(prev_cut[2], cur["rw"], pc),
        lerp(prev_cut[3], cur["rh"], pc),
    )

    # Dim opacity
    if t < z0_t + 0.55:
        dim_op = ease_power2_out((t - z0_t) / 0.55)
    elif t < t_end:
        dim_op = 1.0
    else:
        dim_op = max(0.0, 1.0 - (t - t_end) / 0.65)

    # Frame opacity
    if t >= t_end:
        frame_op = max(0.0, 1.0 - (t - t_end) / 0.45)
    elif dt < 0.15:
        frame_op = 0.0
    elif dt < 0.60:
        frame_op = ease_expo_out((dt - 0.15) / 0.45)
    else:
        frame_op = 1.0

    # Sketch progress
    if t >= t_end:
        sketch_op = max(0.0, 0.95 * (1.0 - (t - t_end) / 0.45))
        sketch_p = 1.0
    elif dt < 0.25:
        sketch_op, sketch_p = 0.0, 0.0
    elif dt < 1.00:
        ps = ease_power2_out((dt - 0.25) / 0.75)
        sketch_op, sketch_p = 0.95 * ps, ps
    else:
        sketch_op, sketch_p = 0.95, 1.0

    # Badge
    if t >= t_end:
        badge_op = max(0.0, 1.0 - (t - t_end) / 0.45)
        badge_y, badge_scale = 48.0, 1.0
    elif dt < 0.08:
        badge_op, badge_y, badge_scale = 0.0, 62.0, 0.94
    elif dt < 0.53:
        pb = ease_back_out((dt - 0.08) / 0.45, 1.4)
        badge_op = min(1.0, (dt - 0.08) / 0.25)
        badge_y = lerp(62.0, 48.0, pb)
        badge_scale = lerp(0.94, 1.0, pb)
    else:
        badge_op, badge_y, badge_scale = 1.0, 48.0, 1.0

    return {
        "scale": scale, "panX": pan_x, "panY": pan_y,
        "dim_op": dim_op, "cutout": cutout,
        "frame_op": frame_op, "frame_rect": (cur["rx"], cur["ry"], cur["rw"], cur["rh"]),
        "also_rect": (cur["also_rx"], cur["also_ry"], cur["also_rw"], cur["also_rh"]) if cur.get("also_rw", 0) > 0 else None,
        "sketch_op": sketch_op, "sketch_p": sketch_p,
        "badge_op": badge_op, "badge_y": badge_y, "badge_scale": badge_scale,
        "label": cur["label"], "color": cur["color"],
        "pill_op": pill_op, "pill_y": pill_y,
    }


def state_key(st: dict) -> tuple:
    return (
        round(st["scale"], 4), round(st["panX"], 1), round(st["panY"], 1),
        round(st["dim_op"], 3),
        tuple(round(v, 1) for v in st["cutout"]),
        round(st["frame_op"], 3), round(st["sketch_op"], 3), round(st["sketch_p"], 3),
        round(st["badge_op"], 3), round(st["badge_y"], 1), round(st["badge_scale"], 3),
        st["label"], st["color"],
        round(st["pill_op"], 3), round(st["pill_y"], 1),
    )


def load_font(path: str, size: int):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def render_frame_rgb(
    base_board: Image.Image,
    st: dict,
    out_w: int,
    out_h: int,
    pill_text: str,
    font_badge,
    font_pill,
) -> bytes:
    src_w, src_h = base_board.size
    rx_s = src_w / 1920.0
    ry_s = src_h / 1080.0
    sx_out = out_w / 1920.0
    sy_out = out_h / 1080.0

    sc = max(0.1, st["scale"])
    # 1) Muestreo directo desde la imagen nativa (p.ej. 2K 2720x1530) hacia (out_w, out_h)
    if abs(sc - 1.0) < 0.002 and abs(st["panX"]) < 0.5 and abs(st["panY"]) < 0.5:
        canvas = base_board if (src_w == out_w and src_h == out_h) else base_board.resize((out_w, out_h), Image.Resampling.LANCZOS)
    else:
        a = src_w / (out_w * sc)
        c = rx_s * (960.0 - (960.0 + st["panX"]) / sc)
        e = src_h / (out_h * sc)
        f = ry_s * (540.0 - (540.0 + st["panY"]) / sc)
        canvas = base_board.transform(
            (out_w, out_h),
            Image.Transform.AFFINE,
            (a, 0.0, c, 0.0, e, f),
            resample=Image.Resampling.BICUBIC,
            fillcolor=(244, 247, 251),
        )
    if out_w < 1920:
        canvas = ImageEnhance.Sharpness(canvas).enhance(1.16)

    # Proyeccion exacta de coordenadas logicas 1920x1080 -> pantalla (out_w, out_h)
    def proj_rect(rect):
        bx, by, bw, bh = rect
        x1 = (960.0 + st["panX"] + (bx - 960.0) * sc) * sx_out
        y1 = (540.0 + st["panY"] + (by - 540.0) * sc) * sy_out
        return [x1, y1, x1 + bw * sc * sx_out, y1 + bh * sc * sy_out]

    # 2) Spotlight, marcos luminosos, sketch y HUD vectoriales directos a (out_w, out_h)
    need_overlay = (
        st["dim_op"] > 0.005 or st["frame_op"] > 0.005 or st["sketch_op"] > 0.005
        or st["badge_op"] > 0.01 or (st["pill_op"] > 0.01 and bool(pill_text))
    )
    if need_overlay:
        hud = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
        if st["dim_op"] > 0.005:
            dim_alpha = int(round(0.56 * 255 * st["dim_op"]))
            mask_img = Image.new("L", (out_w, out_h), dim_alpha)
            md = ImageDraw.Draw(mask_img)
            rad_c = max(6, int(round(22 * sc * sx_out)))
            md.rounded_rectangle(proj_rect(st["cutout"]), radius=rad_c, fill=0)
            if st.get("also_rect"):
                rad_a = max(6, int(round(18 * sc * sx_out)))
                md.rounded_rectangle(proj_rect(st["also_rect"]), radius=rad_a, fill=0)
            dim_layer = Image.new("RGBA", (out_w, out_h), (15, 23, 42, 255))
            dim_layer.putalpha(mask_img)
            hud = Image.alpha_composite(hud, dim_layer)

        hd = ImageDraw.Draw(hud)
        r, g, b = hex_to_rgb(st["color"])
        if st["frame_op"] > 0.005 and "frame_rect" in st:
            fa = int(round(255 * st["frame_op"]))
            rad_f = max(6, int(round(22 * sc * sx_out)))
            fw_px = max(2, int(round(6 * sx_out)))
            hd.rounded_rectangle(proj_rect(st["frame_rect"]), radius=rad_f, outline=(r, g, b, fa), width=fw_px)
            if st.get("also_rect"):
                rad_a = max(6, int(round(18 * sc * sx_out)))
                hd.rounded_rectangle(proj_rect(st["also_rect"]), radius=rad_a, outline=(r, g, b, fa), width=max(2, fw_px - 1))

        if st["sketch_op"] > 0.005 and st["sketch_p"] > 0.01 and "frame_rect" in st:
            fx, fy, fw, fh = st["frame_rect"]
            sa = int(round(255 * st["sketch_op"]))
            line_y = fy + fh + 12
            x0, x2 = fx + 18, fx + fw - 18
            xm, ym = fx + fw * 0.5, line_y + 8
            steps = 20
            max_t = st["sketch_p"]
            pts = []
            for k in range(steps + 1):
                u = (k / steps) * max_t
                qx = (1 - u) ** 2 * x0 + 2 * (1 - u) * u * xm + u ** 2 * x2
                qy = (1 - u) ** 2 * line_y + 2 * (1 - u) * u * ym + u ** 2 * line_y
                px_s = (960.0 + st["panX"] + (qx - 960.0) * sc) * sx_out
                py_s = (540.0 + st["panY"] + (qy - 540.0) * sc) * sy_out
                pts.append((px_s, py_s))
            if len(pts) >= 2:
                hd.line(pts, fill=(r, g, b, sa), width=max(2, int(round(5 * sx_out))), joint="curve")

        if st["badge_op"] > 0.01 and st["label"]:
            ba = int(round(255 * st["badge_op"]))
            bx = int(round(80 * sx_out))
            by = int(round(st["badge_y"] * sy_out))
            pad_x = int(round(26 * sx_out))
            pad_y = int(round(12 * sy_out))
            bbox = hd.textbbox((0, 0), st["label"], font=font_badge)
            tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
            bw = tw + pad_x * 2
            bh = th + pad_y * 2 + int(round(4 * sy_out))
            hd.rounded_rectangle([bx + 3, by + 6, bx + bw + 3, by + bh + 6], radius=bh // 2, fill=(15, 23, 42, int(ba * 0.28)))
            hd.rounded_rectangle([bx, by, bx + bw, by + bh], radius=bh // 2, fill=(15, 23, 42, ba), outline=(r, g, b, ba), width=max(2, int(round(3 * sx_out))))
            hd.text((bx + pad_x, by + pad_y - bbox[1]), st["label"], font=font_badge, fill=(255, 255, 255, ba))

        if st["pill_op"] > 0.01 and pill_text:
            pa = int(round(255 * st["pill_op"]))
            pad_x = int(round(22 * sx_out))
            pad_y = int(round(10 * sy_out))
            bbox = hd.textbbox((0, 0), pill_text, font=font_pill)
            tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
            pw = tw + pad_x * 2
            ph = th + pad_y * 2 + int(round(4 * sy_out))
            px = out_w - int(round(42 * sx_out)) - pw
            py = out_h - int(round(30 * sy_out)) - ph + int(round(st["pill_y"] * sy_out))
            hd.rounded_rectangle([px, py, px + pw, py + ph], radius=ph // 2, fill=(15, 23, 42, int(round(0.86 * pa))))
            hd.text((px + pad_x, py + pad_y - bbox[1]), pill_text, font=font_pill, fill=(248, 250, 252, pa))

        canvas = Image.alpha_composite(canvas.convert("RGBA"), hud).convert("RGB")

    return canvas.tobytes()


def render_single_scene(
    ffmpeg_exe: str,
    proj_dir: Path,
    chunks_dir: Path,
    sc: dict,
    idx: int,
    total_scenes: int,
    width: int,
    height: int,
    fps: int,
    threads: int,
    encoder: str,
    force: bool,
) -> Path:
    n_str = f"{idx + 1:02d}"
    out_mp4 = chunks_dir / f"scene_{n_str}.mp4"
    sig_file = chunks_dir / f"scene_{n_str}.sig"

    scene_html = proj_dir / "compositions" / f"{sc['id']}.html"
    voice_path = proj_dir / "assets" / "voice" / f"voice_{n_str}.wav"
    sfx_cut = proj_dir / "assets" / "sfx" / "scene_cut.wav"
    sfx_pop = proj_dir / "assets" / "sfx" / "focus_pop.wav"
    sfx_ok = proj_dir / "assets" / "sfx" / "check_ok.wav"

    audio_offset = float(sc.get("startSec", 0.08)) if idx == 0 else 0.0
    scene_dur = float(sc["endSec"]) if idx == 0 else float(sc["sceneDurationSec"])
    info = parse_infographic_scene(scene_html, scene_dur)
    img_path = (proj_dir / info["img_rel"]).resolve()

    sig_payload = json.dumps({
        "scene": sc["id"], "dur": round(scene_dur, 3), "w": width, "h": height, "fps": fps,
        "enc": encoder, "html_mt": scene_html.stat().st_mtime,
        "voice_mt": voice_path.stat().st_mtime if voice_path.exists() else 0,
        "img_mt": img_path.stat().st_mtime if img_path.exists() else 0,
    }, sort_keys=True)
    sig = hashlib.md5(sig_payload.encode()).hexdigest()
    if not force and out_mp4.exists() and sig_file.exists() and sig_file.read_text().strip() == sig:
        sz_mb = out_mp4.stat().st_size / (1024 * 1024)
        print(f"  [CACHE] Escena {n_str} sin cambios ({sz_mb:.1f} MB) -> {out_mp4.name}")
        return out_mp4

    base_board = Image.open(img_path).convert("RGB")
    if base_board.width < 1920 or base_board.height < 1080:
        base_board = base_board.resize((1920, 1080), Image.Resampling.LANCZOS)

    font_badge = load_font(FONT_BOLD, max(16, int(round(28 * width / 1920.0))))
    font_pill = load_font(FONT_BOLD, max(16, int(round(28 * width / 1920.0))))

    # Build FFmpeg command with piped rawvideo + audio mix (voice + SFX)
    cmd = [
        ffmpeg_exe, "-y", "-hide_banner", "-loglevel", "error",
        "-threads", str(threads),
        "-f", "rawvideo", "-vcodec", "rawvideo",
        "-pix_fmt", "rgb24", "-s", f"{width}x{height}", "-r", str(fps),
        "-i", "pipe:0",
        "-i", str(voice_path),
    ]

    extra_sfx = []
    # Scene open pop on scene 1, scene_cut on scenes 2..N, check_ok on last scene
    if idx == 0 and sfx_pop.exists():
        extra_sfx.append((sfx_pop, 0.10, 0.34))
    if idx > 0 and sfx_cut.exists():
        extra_sfx.append((sfx_cut, 0.0, 0.36))
    # Subtle focus_pop at each zone transition (ducked cleanly under voice)
    if sfx_pop.exists():
        for z in info["zones"]:
            if 0.4 < z["t"] < scene_dur - 1.0:
                extra_sfx.append((sfx_pop, max(0.0, z["t"] - 0.05), 0.28))
    if idx == total_scenes - 1 and sfx_ok.exists():
        extra_sfx.append((sfx_ok, max(0.0, scene_dur - 1.6), 0.40))

    # Deduplicate audio file inputs by path for clean FFmpeg graph
    uniq_paths = []
    path_to_idx = {}
    for p, _, _ in extra_sfx:
        ps = str(p)
        if ps not in path_to_idx:
            path_to_idx[ps] = 2 + len(uniq_paths)
            uniq_paths.append(ps)
            cmd += ["-i", ps]

    filter_parts = []
    delay_ms = int(round(audio_offset * 1000))
    if delay_ms > 0:
        filter_parts.append(f"[1:a]adelay={delay_ms}|{delay_ms},apad,atrim=duration={scene_dur:.3f}[v_aud]")
    else:
        filter_parts.append(f"[1:a]apad,atrim=duration={scene_dur:.3f}[v_aud]")

    mix_labels = ["[v_aud]"]
    if extra_sfx:
        # Split each unique sfx input by use count
        use_counts = {}
        for p, _, _ in extra_sfx:
            ps = str(p)
            use_counts[ps] = use_counts.get(ps, 0) + 1
        split_cursors = {}
        for ps, cnt in use_counts.items():
            inp_i = path_to_idx[ps]
            if cnt > 1:
                outs = "".join(f"[sp_{inp_i}_{k}]" for k in range(cnt))
                filter_parts.append(f"[{inp_i}:a]asplit={cnt}{outs}")
            split_cursors[ps] = 0

        for k, (p, st_t, vol) in enumerate(extra_sfx):
            ps = str(p)
            inp_i = path_to_idx[ps]
            src_lbl = f"[{inp_i}:a]" if use_counts[ps] == 1 else f"[sp_{inp_i}_{split_cursors[ps]}]"
            split_cursors[ps] += 1
            d_ms = int(round(st_t * 1000))
            lbl = f"[sx_{k}]"
            filter_parts.append(f"{src_lbl}volume={vol:.2f},adelay={d_ms}|{d_ms},apad,atrim=duration={scene_dur:.3f}{lbl}")
            mix_labels.append(lbl)

        filter_parts.append(
            f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0,alimiter=limit=0.95[aout]"
        )
    else:
        filter_parts.append("[v_aud]anull[aout]")

    cmd += [
        "-filter_complex", ";".join(filter_parts),
        "-map", "0:v", "-map", "[aout]",
    ]
    if encoder == "h264_amf":
        cmd += ["-c:v", "h264_amf", "-quality", "quality", "-rc", "cqp", "-qp_i", "15", "-qp_p", "17", "-pix_fmt", "yuv420p"]
    else:
        cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p"]
    cmd += ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", str(out_mp4)]

    total_frames = max(1, int(round(scene_dur * fps)))
    t0 = time.time()
    print(f"  [GPU {encoder}] Escena {n_str} ({scene_dur:.1f}s · {total_frames}f @ {width}x{height} {fps}fps · {len(info['zones'])} zonas)...")

    creationflags = 0x00004000 if os.name == "nt" else 0  # BELOW_NORMAL_PRIORITY_CLASS
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE, creationflags=creationflags)

    last_key = None
    last_bytes = None
    rendered_unique = 0
    try:
        for fi in range(total_frames):
            t_sec = fi / fps
            st = evaluate_scene_state(t_sec, info["zones"], scene_dur)
            k = state_key(st)
            if k != last_key:
                last_bytes = render_frame_rgb(
                    base_board, st, width, height, info["pill_text"], font_badge, font_pill
                )
                last_key = k
                rendered_unique += 1
            proc.stdin.write(last_bytes)
        proc.stdin.close()
    except BrokenPipeError:
        pass

    _, stderr_bytes = proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg fallo en escena {n_str}: {stderr_bytes.decode('utf-8', 'ignore')}")

    elapsed = time.time() - t0
    sz_mb = out_mp4.stat().st_size / (1024 * 1024)
    sig_file.write_text(sig, encoding="utf-8")
    print(f"  [OK] Escena {n_str} lista en {elapsed:.1f}s ({rendered_unique}f unicos / {total_frames}f · {sz_mb:.1f} MB)")
    return out_mp4


def main():
    ap = argparse.ArgumentParser(description="Renderizador GPU AMD para Infografias Multi-Zona")
    ap.add_argument("--project", required=True)
    ap.add_argument("--scene", type=int, default=0)
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--width", type=int, default=1280)
    ap.add_argument("--height", type=int, default=720)
    ap.add_argument("--fps", type=int, default=24)
    ap.add_argument("--threads", type=int, default=4)
    ap.add_argument("--encoder", default="h264_amf", choices=["h264_amf", "libx264"])
    ap.add_argument("--cooldown", type=int, default=2)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    if not args.scene and not args.all:
        ap.error("Indica --scene <N> o --all.")

    ffmpeg_exe = find_ffmpeg()
    proj_dir = ROOT_DIR / "projects" / args.project
    tl = json.loads((proj_dir / "timeline.json").read_text(encoding="utf-8-sig"))
    chunks_dir = ROOT_DIR / "renders" / "chunks" / args.project
    chunks_dir.mkdir(parents=True, exist_ok=True)
    scenes = tl.get("scenes", [])

    if args.scene:
        idx = args.scene - 1
        out = render_single_scene(
            ffmpeg_exe, proj_dir, chunks_dir, scenes[idx], idx, len(scenes),
            args.width, args.height, args.fps, args.threads, args.encoder, args.force
        )
        print(f"\nPRUEBA COMPLETADA: {out}")
        return

    chunk_files = []
    t_all = time.time()
    for idx, sc in enumerate(scenes):
        out = render_single_scene(
            ffmpeg_exe, proj_dir, chunks_dir, sc, idx, len(scenes),
            args.width, args.height, args.fps, args.threads, args.encoder, args.force
        )
        chunk_files.append(out)
        if args.cooldown > 0 and idx < len(scenes) - 1:
            time.sleep(args.cooldown)

    concat_txt = chunks_dir / "concat_list.txt"
    concat_txt.write_text(
        "\n".join(f"file '{str(p).replace(chr(92), '/')}'" for p in chunk_files),
        encoding="utf-8",
    )
    final_mp4 = ROOT_DIR / "renders" / f"{args.project}.mp4"
    print(f"\nUniendo {len(chunk_files)} escenas con FFmpeg concat (-c copy)...")
    creationflags = 0x00004000 if os.name == "nt" else 0
    res = subprocess.run(
        [
            ffmpeg_exe, "-y", "-hide_banner", "-loglevel", "error",
            "-f", "concat", "-safe", "0", "-i", str(concat_txt),
            "-c", "copy", "-movflags", "+faststart", str(final_mp4),
        ],
        creationflags=creationflags,
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg concat fallo: {res.stderr}")
    total_el = time.time() - t_all
    final_mb = final_mp4.stat().st_size / (1024 * 1024)
    print(f"RENDER FINAL COMPLETADO en {total_el:.1f}s ({final_mb:.1f} MB) -> {final_mp4}")


if __name__ == "__main__":
    main()
