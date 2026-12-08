#!/usr/bin/env python3
"""
Renderizador Rapido por GPU AMD (h264_amf) y Bajo Uso de CPU para Motion Graphy Studio.
Disenado para videos largos (10-30+ min) basados en ilustraciones + zocalos + voz + SFX
sin abrir Chrome/SwiftShader y manteniendo la CPU fria (BelowNormal + -threads 4).

Uso:
  python scripts/render_fast_gpu.py --project aso2_analogia_visual_v2 --scene 1
  python scripts/render_fast_gpu.py --project aso2_analogia_visual_v2 --all
"""

import argparse
import hashlib
import html as html_lib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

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


def hex_to_rgba(hex_str: str, alpha: int = 255):
    s = hex_str.strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) != 6:
        return (56, 189, 248, alpha)
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), alpha)


def norm_word(w: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", str(w or "").lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]", "", s)


def parse_scene_html(scene_html_path: Path, scene_dur: float, w_scene: dict | None, audio_offset: float):
    raw = scene_html_path.read_text(encoding="utf-8")

    # Accent color from .top-pill border or .caption-bar border-left
    m_acc = re.search(r"\.caption-bar[\s\S]*?border-left:\s*[\d]+px\s+solid\s+(#[0-9a-fA-F]{3,6})", raw)
    if not m_acc:
        m_acc = re.search(r"\.top-pill[\s\S]*?color:\s*(#[0-9a-fA-F]{3,6})", raw)
    accent = m_acc.group(1) if m_acc else "#38bdf8"

    m_pill = re.search(r'id="top-pill"[^>]*>([\s\S]*?)</div>', raw)
    top_pill = html_lib.unescape(re.sub(r"<[^>]+>", "", m_pill.group(1)).strip()) if m_pill else ""

    beats = []
    for idx in (1, 2, 3):
        m_img = re.search(rf'id="img-{idx}"[^>]*src="([^"]+)"', raw)
        img_rel = m_img.group(1) if m_img else ""

        m_cap = re.search(rf'id="cap-{idx}"[^>]*>([\s\S]*?)</div>', raw)
        title, sub = "", ""
        if m_cap:
            block = m_cap.group(1)
            mt = re.search(r'class="cap-title"[^>]*>([\s\S]*?)</p>', block)
            ms = re.search(r'class="cap-sub"[^>]*>([\s\S]*?)</p>', block)
            if mt:
                title = html_lib.unescape(re.sub(r"<[^>]+>", "", mt.group(1)).strip())
            if ms:
                sub = html_lib.unescape(re.sub(r"<[^>]+>", "", ms.group(1)).strip())
        beats.append({"index": idx, "img_rel": img_rel, "title": title, "sub": sub})

    # Extract Beat 2 & Beat 3 transition times from #beat-2 / #beat-3 tweens
    def extract_beat_time(beat_num: int, fallback: float) -> float:
        pat = rf'q\("#beat-{beat_num}"\)[^\n]*/\*\s*@SYNC:\s*"([^"]+)"\s*\*/\s*([\d.]+)'
        m = re.search(pat, raw)
        if not m:
            return fallback
        word, t_val = m.group(1), float(m.group(2))
        # Guard: if Beat 2 matched inside the spoken scene title (< 8s), look for a later match in word_timestamps
        if beat_num == 2 and t_val < 8.0 and w_scene:
            target = norm_word(word)
            for ph in w_scene.get("phrases", []):
                for w in ph.get("words", []):
                    st = float(w.get("start", 0.0)) + audio_offset
                    wk = norm_word(w.get("word", ""))
                    if st >= 10.0 and (wk == target or (len(target) >= 4 and target in wk)):
                        return round(st, 2)
            return round(scene_dur * 0.33, 2)
        return t_val

    t2 = extract_beat_time(2, round(scene_dur * 0.33, 2))
    t3 = extract_beat_time(3, round(scene_dur * 0.66, 2))
    # Ensure safe spacing
    t2 = max(4.0, min(t2, scene_dur - 8.0))
    t3 = max(t2 + 4.0, min(t3, scene_dur - 4.0))

    return {
        "accent": accent,
        "top_pill": top_pill.upper(),
        "beats": beats,
        "t2": round(t2, 2),
        "t3": round(t3, 2),
    }


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    if not text:
        return []
    words = text.split()
    lines = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip()
        bbox = draw.textbbox((0, 0), cand, font=font)
        if (bbox[2] - bbox[0]) <= max_w or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def render_overlay_png(out_path: Path, width: int, height: int, accent_hex: str, top_pill: str, title: str, sub: str):
    scale = width / 1920.0
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")

    # 1. Bottom smooth dark gradient
    grad_h = int(310 * scale)
    y0 = height - grad_h
    for dy in range(grad_h):
        p = dy / max(1, grad_h - 1)
        alpha = int(235 * (p ** 1.35))
        draw.line([(0, y0 + dy), (width, y0 + dy)], fill=(9, 13, 22, alpha))

    acc_rgb = hex_to_rgba(accent_hex, 255)
    font_pill = ImageFont.truetype(FONT_BOLD, max(14, int(26 * scale)))
    font_title = ImageFont.truetype(FONT_BOLD, max(18, int(36 * scale)))
    font_sub = ImageFont.truetype(FONT_REG, max(14, int(28 * scale)))

    # 2. Top pill
    if top_pill:
        px = int(56 * scale)
        py = int(40 * scale)
        pad_x = int(24 * scale)
        pad_y = int(10 * scale)
        tb = draw.textbbox((0, 0), top_pill, font=font_pill)
        tw, th = tb[2] - tb[0], tb[3] - tb[1]
        rect = [px, py, px + tw + pad_x * 2, py + th + pad_y * 2]
        draw.rounded_rectangle(
            rect,
            radius=int((rect[3] - rect[1]) / 2),
            fill=(9, 13, 22, 208),
            outline=acc_rgb,
            width=max(1, int(2 * scale)),
        )
        draw.text((px + pad_x - tb[0], py + pad_y - tb[1]), top_pill, font=font_pill, fill=acc_rgb)

    # 3. Bottom caption bar
    margin_x = int(56 * scale)
    bottom_margin = int(38 * scale)
    pad_l = int(34 * scale)
    pad_r = int(28 * scale)
    pad_v = int(20 * scale)
    max_text_w = width - (margin_x * 2) - pad_l - pad_r

    title_lines = wrap_text(draw, title, font_title, max_text_w)[:2]
    sub_lines = wrap_text(draw, sub, font_sub, max_text_w)[:2]

    lh_title = int(44 * scale)
    lh_sub = int(36 * scale)
    gap_ts = int(8 * scale) if (title_lines and sub_lines) else 0
    box_h = pad_v * 2 + len(title_lines) * lh_title + gap_ts + len(sub_lines) * lh_sub
    box_y1 = height - bottom_margin
    box_y0 = box_y1 - box_h
    radius = int(18 * scale)

    draw.rounded_rectangle(
        [margin_x, box_y0, width - margin_x, box_y1],
        radius=radius,
        fill=(9, 13, 22, 222),
        outline=(148, 163, 184, 50),
        width=1,
    )
    # Left accent bar
    bar_w = max(5, int(10 * scale))
    draw.rounded_rectangle(
        [margin_x, box_y0, margin_x + bar_w, box_y1],
        radius=max(3, int(6 * scale)),
        fill=acc_rgb,
    )

    cy = box_y0 + pad_v
    tx = margin_x + pad_l
    for line in title_lines:
        draw.text((tx, cy), line, font=font_title, fill=(255, 255, 255, 255))
        cy += lh_title
    cy += gap_ts
    for line in sub_lines:
        draw.text((tx, cy), line, font=font_sub, fill=(203, 213, 225, 255))
        cy += lh_sub

    img.save(out_path, "PNG", optimize=True)


def prepare_pan_image(src_img: Path, dst_img: Path, pan_w: int, pan_h: int):
    with Image.open(src_img) as im:
        im = im.convert("RGB")
        # Cover resize to (pan_w, pan_h)
        sw, sh = im.size
        scale = max(pan_w / sw, pan_h / sh)
        nw, nh = int(round(sw * scale)), int(round(sh * scale))
        im = im.resize((nw, nh), Image.Resampling.LANCZOS)
        left = max(0, (nw - pan_w) // 2)
        top = max(0, (nh - pan_h) // 2)
        im = im.crop((left, top, left + pan_w, top + pan_h))
        im.save(dst_img, "JPEG", quality=90, optimize=True)


def run_ffmpeg_low_cpu(cmd: list[str]):
    creationflags = 0x00004000 if os.name == "nt" else 0  # BELOW_NORMAL_PRIORITY_CLASS
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, creationflags=creationflags)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg fallo ({proc.returncode}):\n{proc.stderr[-1500:]}")


def render_single_scene(
    ffmpeg_exe: str,
    proj_dir: Path,
    chunks_dir: Path,
    sc: dict,
    scene_idx: int,
    w_scene: dict | None,
    width: int,
    height: int,
    fps: int,
    threads: int,
    encoder: str,
    force: bool,
):
    n_str = f"{scene_idx + 1:02d}"
    scene_id = sc["id"]
    audio_offset = float(sc["startSec"]) if scene_idx == 0 else 0.0
    scene_dur = round(float(sc["endSec"]) if scene_idx == 0 else float(sc["sceneDurationSec"]), 2)

    comp_path = proj_dir / "compositions" / f"{scene_id}.html"
    voice_path = proj_dir / "assets" / "voice" / f"voice_{n_str}.wav"
    if not comp_path.exists():
        raise FileNotFoundError(f"Falta {comp_path}")
    if not voice_path.exists():
        raise FileNotFoundError(f"Falta {voice_path}")

    info = parse_scene_html(comp_path, scene_dur, w_scene, audio_offset)

    # Cache hash check
    sig = hashlib.md5(
        json.dumps(
            {
                "id": scene_id,
                "dur": scene_dur,
                "w": width,
                "h": height,
                "fps": fps,
                "enc": encoder,
                "info": info,
                "voice_sz": voice_path.stat().st_size,
            },
            sort_keys=True,
        ).encode("utf-8")
    ).hexdigest()[:12]

    out_mp4 = chunks_dir / f"scene_{n_str}_{scene_id}.mp4"
    sig_file = chunks_dir / f"scene_{n_str}_{scene_id}.sig"
    if not force and out_mp4.exists() and sig_file.exists() and sig_file.read_text().strip() == sig:
        print(f"  [CACHE HIT] Escena {n_str} ({scene_dur:.2f}s) -> {out_mp4.name}")
        return out_mp4

    work_dir = chunks_dir / f"_tmp_{n_str}"
    work_dir.mkdir(parents=True, exist_ok=True)

    fade = 0.45
    t2, t3 = info["t2"], info["t3"]
    d1 = round(t2 + fade, 3)
    d2 = round((t3 - t2) + fade, 3)
    d3 = round(max(1.5, scene_dur - t3), 3)
    durs = [d1, d2, d3]

    # Pre-scale beat images 5% oversized for ultra-lightweight linear pan (zero zoompan CPU load)
    pan_w = int(round(width * 1.05))
    pan_h = int(round(height * 1.05))
    if pan_w % 2:
        pan_w += 1
    if pan_h % 2:
        pan_h += 1
    dx = pan_w - width
    dy = (pan_h - height) // 2

    pan_imgs = []
    ov_imgs = []
    for b_idx, beat in enumerate(info["beats"]):
        src_img = proj_dir / beat["img_rel"]
        p_img = work_dir / f"pan_{b_idx+1}.jpg"
        o_img = work_dir / f"ov_{b_idx+1}.png"
        prepare_pan_image(src_img, p_img, pan_w, pan_h)
        render_overlay_png(o_img, width, height, info["accent"], info["top_pill"], beat["title"], beat["sub"])
        pan_imgs.append(p_img)
        ov_imgs.append(o_img)

    # Filtergraph: 3 smoothly panned clips + static crisp UI overlays + 2 xfade transitions
    # Direction alternates: left->right, right->left, left->right
    x_exprs = [
        f"'{dx}*t/{d1:.3f}'",
        f"'{dx}*(1-t/{d2:.3f})'",
        f"'{dx}*t/{d3:.3f}'",
    ]
    filter_parts = []
    for bi in range(3):
        img_in = bi * 2
        ov_in = bi * 2 + 1
        filter_parts.append(
            f"[{img_in}:v]crop={width}:{height}:x={x_exprs[bi]}:y={dy},format=rgba[bg{bi}];"
            f"[bg{bi}][{ov_in}:v]overlay=0:0:shortest=1,format=yuv420p,setsar=1[v{bi}]"
        )

    off1 = round(t2, 3)
    off2 = round(t3, 3)
    filter_parts.append(f"[v0][v1]xfade=transition=fade:duration={fade}:offset={off1}[v01]")
    filter_parts.append(f"[v01][v2]xfade=transition=fade:duration={fade}:offset={off2},trim=duration={scene_dur:.3f},setpts=PTS-STARTPTS[vout]")

    # Audio track (input index 6)
    delay_ms = int(round(audio_offset * 1000))
    if delay_ms > 0:
        filter_parts.append(f"[6:a]adelay={delay_ms}|{delay_ms},apad,atrim=duration={scene_dur:.3f}[aout]")
    else:
        filter_parts.append(f"[6:a]apad,atrim=duration={scene_dur:.3f}[aout]")

    filter_complex = ";".join(filter_parts)

    cmd = [
        ffmpeg_exe,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-threads",
        str(threads),
        "-filter_threads",
        str(threads),
        "-filter_complex_threads",
        str(threads),
    ]
    for bi in range(3):
        cmd += ["-loop", "1", "-framerate", str(fps), "-t", f"{durs[bi]:.3f}", "-i", str(pan_imgs[bi])]
        cmd += ["-loop", "1", "-framerate", str(fps), "-t", f"{durs[bi]:.3f}", "-i", str(ov_imgs[bi])]
    cmd += ["-i", str(voice_path)]

    cmd += [
        "-filter_complex",
        filter_complex,
        "-map",
        "[vout]",
        "-map",
        "[aout]",
        "-r",
        str(fps),
    ]

    if encoder == "h264_amf":
        cmd += ["-c:v", "h264_amf", "-quality", "balanced", "-rc", "cqp", "-qp_i", "20", "-qp_p", "22", "-pix_fmt", "yuv420p"]
    else:
        cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p"]

    cmd += ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", str(out_mp4)]

    t0 = time.time()
    print(f"  [GPU {encoder}] Escena {n_str} ({scene_dur:.1f}s @ {width}x{height} {fps}fps | beats: 0 / {t2}s / {t3}s)...")
    run_ffmpeg_low_cpu(cmd)
    elapsed = time.time() - t0
    sz_mb = out_mp4.stat().st_size / (1024 * 1024)
    sig_file.write_text(sig, encoding="utf-8")
    shutil.rmtree(work_dir, ignore_errors=True)
    print(f"  [OK] Escena {n_str} lista en {elapsed:.1f}s ({sz_mb:.1f} MB) -> {out_mp4.name}")
    return out_mp4


def main():
    ap = argparse.ArgumentParser(description="Renderizador modular rapido con GPU AMD (h264_amf) y CPU fria")
    ap.add_argument("--project", required=True, help="Slug del proyecto dentro de projects/")
    ap.add_argument("--scene", type=int, default=0, help="Numero de escena unica a renderizar (1..N) para prueba")
    ap.add_argument("--all", action="store_true", help="Renderizar todas las escenas faltantes y unir el MP4 final")
    ap.add_argument("--width", type=int, default=1280)
    ap.add_argument("--height", type=int, default=720)
    ap.add_argument("--fps", type=int, default=24)
    ap.add_argument("--threads", type=int, default=4, help="Techo de hilos CPU para filtros (default: 4)")
    ap.add_argument("--encoder", default="h264_amf", choices=["h264_amf", "libx264"])
    ap.add_argument("--cooldown", type=int, default=3, help="Pausa de enfriamiento en segundos entre escenas")
    ap.add_argument("--force", action="store_true", help="Ignorar cache de escenas y re-renderizar")
    args = ap.parse_args()

    if not args.scene and not args.all:
        ap.error("Indica --scene <N> para probar 1 escena o --all para renderizar todo.")

    ffmpeg_exe = find_ffmpeg()
    proj_dir = ROOT_DIR / "projects" / args.project
    tl_path = proj_dir / "timeline.json"
    wt_path = proj_dir / "word_timestamps.json"

    tl = json.loads(tl_path.read_text(encoding="utf-8-sig"))
    wt = json.loads(wt_path.read_text(encoding="utf-8-sig")) if wt_path.exists() else {"scenes": []}
    wt_map = {s["id"]: s for s in wt.get("scenes", [])}

    chunks_dir = ROOT_DIR / "renders" / "chunks" / args.project
    chunks_dir.mkdir(parents=True, exist_ok=True)

    scenes = tl.get("scenes", [])
    if args.scene:
        idx = args.scene - 1
        if idx < 0 or idx >= len(scenes):
            raise ValueError(f"Escena {args.scene} fuera de rango (1..{len(scenes)})")
        sc = scenes[idx]
        out = render_single_scene(
            ffmpeg_exe, proj_dir, chunks_dir, sc, idx, wt_map.get(sc["id"]),
            args.width, args.height, args.fps, args.threads, args.encoder, args.force
        )
        print(f"\nPRUEBA COMPLETADA: {out}")
        return

    # Render all scenes with cache + cooldown + instant concat
    chunk_files = []
    t_all = time.time()
    for idx, sc in enumerate(scenes):
        out = render_single_scene(
            ffmpeg_exe, proj_dir, chunks_dir, sc, idx, wt_map.get(sc["id"]),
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
    run_ffmpeg_low_cpu([
        ffmpeg_exe, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-c", "copy", "-movflags", "+faststart", str(final_mp4),
    ])
    total_el = time.time() - t_all
    final_mb = final_mp4.stat().st_size / (1024 * 1024)
    print(f"RENDER FINAL COMPLETADO en {total_el:.1f}s ({final_mb:.1f} MB) -> {final_mp4}")


if __name__ == "__main__":
    main()
