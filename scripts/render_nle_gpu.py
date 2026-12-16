#!/usr/bin/env python3
"""
Compilador NLE -> FFmpeg filter_complex acelerado por GPU (h264_amf / WebM Alpha).
Lee projects/<slug>/nle.json y renderiza usando los archivos originales en maxima calidad.
"""
import argparse
import json
import math
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "scripts"))
from lib.ffmpeg_gpu import find_ffmpeg, build_video_encode_args, run_ffmpeg_low_priority  # noqa: E402

FONT_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"


def parse_hex_color(hex_str: str, default="0x050811"):
    s = str(hex_str or "").strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) != 6:
        return default
    return f"0x{s}"


def hex_to_rgb(hex_str: str, default=(248, 250, 252)):
    s = str(hex_str or "").strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) != 6:
        return default
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def render_text_clip_png(clip: dict, width: int, height: int, out_path: Path):
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    font_size = max(16, int(clip.get("fontSize") or 56))
    try:
        font = ImageFont.truetype(FONT_BOLD, font_size)
    except Exception:
        font = ImageFont.load_default()

    text = str(clip.get("text") or clip.get("name") or "")
    rgb = hex_to_rgb(clip.get("textColor") or "#f8fafc")
    bbox = draw.multiline_textbbox((0, 0), text, font=font, align="center")
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    x = (width - tw) // 2
    y = (height - th) // 2

    bg_raw = str(clip.get("bgColor") or "transparent").strip().lower()
    if bg_raw and bg_raw != "transparent":
        pad_x, pad_y = 26, 14
        draw.rounded_rectangle(
            [x - pad_x, y - pad_y, x + tw + pad_x, y + th + pad_y],
            radius=14,
            fill=(15, 23, 42, 210),
        )

    draw.multiline_text((x + 2, y + 3), text, font=font, fill=(0, 0, 0, 170), align="center")
    draw.multiline_text((x, y), text, font=font, fill=(*rgb, 255), align="center")
    img.save(out_path)


def resolve_preset_dims(nle: dict, preset: str):
    w = int(nle.get("width") or 1280)
    h = int(nle.get("height") or 720)
    portrait = h > w
    if preset == "1080p":
        return (1080, 1920) if portrait else (1920, 1080)
    if preset == "4k":
        return (2160, 3840) if portrait else (3840, 2160)
    if preset == "720p":
        return (720, 1280) if portrait else (1280, 720)
    return (w, h)


def build_keyframe_expr(kfs: list, prop: str, fallback: float, scale_factor: float = 1.0) -> str:
    if not kfs:
        return f"{fallback * scale_factor:.3f}"
    pts = sorted(kfs, key=lambda k: float(k.get("t", 0)))
    if len(pts) == 1:
        return f"{float(pts[0].get('v', fallback)) * scale_factor:.3f}"
    a, b = pts[0], pts[-1]
    t0, t1 = float(a.get("t", 0)), max(float(a.get("t", 0)) + 0.01, float(b.get("t", 1)))
    v0 = float(a.get("v", fallback)) * scale_factor
    v1 = float(b.get("v", fallback)) * scale_factor
    return f"if(lt(t,{t0:.3f}),{v0:.3f},if(gt(t,{t1:.3f}),{v1:.3f},{v0:.3f}+({v1 - v0:.3f})*((t-{t0:.3f})/{t1 - t0:.3f})))"


def compile_and_render(slug: str, preset: str, threads: int = 4):
    proj_dir = ROOT_DIR / "projects" / slug
    nle_path = proj_dir / "nle.json"
    if not nle_path.exists():
        raise FileNotFoundError(f"No existe {nle_path}")

    nle = json.loads(nle_path.read_text(encoding="utf-8-sig"))
    out_w, out_h = resolve_preset_dims(nle, preset)
    fps = int(nle.get("fps") or 24)
    duration = max(1.0, float(nle.get("durationSec") or 10.0))
    scale_x = out_w / max(1, float(nle.get("width") or 1280))
    scale_y = out_h / max(1, float(nle.get("height") or 720))

    tracks = nle.get("tracks") or []
    track_map = {tr["id"]: (tr, idx) for idx, tr in enumerate(tracks)}
    clips = nle.get("clips") or []

    visual_clips = [
        c for c in clips
        if c.get("type") in ("video", "image", "text")
        and track_map.get(c.get("trackId"), ({}, 0))[0].get("visible", True) is not False
    ]
    visual_clips.sort(key=lambda c: track_map.get(c.get("trackId"), ({}, 0))[1], reverse=True)

    adj_clips = [
        c for c in clips
        if c.get("type") == "adjustment"
        and track_map.get(c.get("trackId"), ({}, 0))[0].get("visible", True) is not False
    ]

    audio_clips = [
        c for c in clips
        if c.get("type") == "audio"
        and not track_map.get(c.get("trackId"), ({}, 0))[0].get("muted", False)
    ]

    ffmpeg_bin = find_ffmpeg()
    renders_dir = ROOT_DIR / "renders"
    renders_dir.mkdir(parents=True, exist_ok=True)
    ext = "webm" if preset == "alpha" else "mp4"
    out_file = renders_dir / f"{slug}_nle.{ext}"

    with tempfile.TemporaryDirectory(prefix="mgs_nle_") as tmp:
        tmp_dir = Path(tmp)
        inputs = []
        filter_parts = []

        # Base canvas
        if preset == "alpha":
            bg_src = f"color=c=black@0.0:s={out_w}x{out_h}:r={fps}:d={duration:.3f},format=rgba"
        else:
            bg_hex = parse_hex_color(nle.get("background") or "#050811")
            bg_src = f"color=c={bg_hex}:s={out_w}x{out_h}:r={fps}:d={duration:.3f},format=rgba"
        filter_parts.append(f"{bg_src}[base0]")
        cur_v = "base0"

        input_idx = 0
        audio_labels = []

        for idx, clip in enumerate(visual_clips):
            ctype = clip.get("type")
            start_s = max(0.0, float(clip.get("startSec") or 0))
            dur_s = max(0.1, float(clip.get("durationSec") or 4))
            trim_in = max(0.0, float(clip.get("trimInSec") or 0))
            speed = max(0.25, min(4.0, float(clip.get("speed") or 1.0)))

            if ctype == "text":
                png_path = tmp_dir / f"txt_{idx}.png"
                render_text_clip_png(clip, out_w, out_h, png_path)
                inputs += ["-loop", "1", "-t", f"{dur_s:.3f}", "-i", str(png_path)]
            elif ctype == "image":
                rel = str(clip.get("relPath") or clip.get("src") or "").lstrip("/")
                abs_p = ROOT_DIR / rel
                if not abs_p.exists():
                    continue
                inputs += ["-loop", "1", "-t", f"{dur_s:.3f}", "-i", str(abs_p)]
            else:
                rel = str(clip.get("relPath") or clip.get("src") or "").lstrip("/")
                abs_p = ROOT_DIR / rel
                if not abs_p.exists():
                    continue
                inputs += ["-ss", f"{trim_in:.3f}", "-t", f"{dur_s * speed:.3f}", "-i", str(abs_p)]

            tr = clip.get("transform") or {}
            fx = clip.get("effects") or {}
            kfs = clip.get("keyframes") or {}

            sc_val = max(0.1, min(4.0, float(tr.get("scale", 1.0))))
            rot_deg = float(tr.get("rotation", 0.0))
            op_val = max(0.0, min(1.0, float(tr.get("opacity", 1.0))))
            blur_px = max(0.0, float(fx.get("blur", 0)) + float(fx.get("motionBlur", 0)) * 0.5)
            bright = (float(fx.get("brightness", 100)) - 100.0) / 100.0
            contr = float(fx.get("contrast", 100)) / 100.0
            sat = float(fx.get("saturate", 100)) / 100.0

            chain = [f"[{input_idx}:v]"]
            ops = []
            if ctype == "video":
                if clip.get("freezeFrame"):
                    ops.append(f"trim=end_frame=1,loop=-1:size=1,trim=duration={dur_s:.3f},setpts=PTS-STARTPTS")
                else:
                    if clip.get("reverse"):
                        ops.append("reverse")
                    ops.append(f"setpts=(PTS-STARTPTS)/{speed:.4f}")
            ops.append(f"fps={fps}")
            scaled_w = max(8, int(round(out_w * sc_val)) // 2 * 2)
            scaled_h = max(8, int(round(out_h * sc_val)) // 2 * 2)
            ops.append(f"scale={scaled_w}:{scaled_h}:force_original_aspect_ratio=decrease")
            ops.append("format=rgba")

            if blur_px > 0.2:
                ops.append(f"gblur=sigma={min(40.0, blur_px):.2f}")
            if abs(bright) > 0.01 or abs(contr - 1.0) > 0.01 or abs(sat - 1.0) > 0.01:
                ops.append(f"eq=brightness={bright:.3f}:contrast={contr:.3f}:saturation={sat:.3f}")
            if abs(rot_deg) > 0.1:
                rad = rot_deg * math.pi / 180.0
                ops.append(f"rotate={rad:.4f}:c=none:ow=rotw({rad:.4f}):oh=roth({rad:.4f})")
            if op_val < 0.99:
                ops.append(f"colorchannelmixer=aa={op_val:.3f}")

            t_in = clip.get("transitionIn") or {}
            if t_in.get("type") and t_in.get("type") != "none":
                td = min(dur_s * 0.5, max(0.08, float(t_in.get("durationSec") or 0.45)))
                ops.append(f"fade=t=in:st=0:d={td:.3f}:alpha=1")
            t_out = clip.get("transitionOut") or {}
            if t_out.get("type") and t_out.get("type") != "none":
                td = min(dur_s * 0.5, max(0.08, float(t_out.get("durationSec") or 0.45)))
                ops.append(f"fade=t=out:st={max(0.0, dur_s - td):.3f}:d={td:.3f}:alpha=1")

            ops.append(f"setpts=PTS+{start_s:.3f}/TB")
            v_lbl = f"vclip{idx}"
            filter_parts.append("".join(chain) + ",".join(ops) + f"[{v_lbl}]")

            x_expr = build_keyframe_expr(kfs.get("x") or [], "x", float(tr.get("x", 0)), scale_x)
            y_expr = build_keyframe_expr(kfs.get("y") or [], "y", float(tr.get("y", 0)), scale_y)
            next_v = f"comp{idx}"
            filter_parts.append(
                f"[{cur_v}][{v_lbl}]overlay="
                f"x='(W-w)/2+{x_expr}':y='(H-h)/2+{y_expr}':"
                f"enable='between(t,{start_s:.3f},{start_s + dur_s:.3f})':shortest=0[{next_v}]"
            )
            cur_v = next_v
            input_idx += 1

        # Apply Adjustment Layers globally
        for a_idx, adj in enumerate(adj_clips):
            fx = adj.get("effects") or {}
            s_a = max(0.0, float(adj.get("startSec") or 0))
            e_a = s_a + max(0.1, float(adj.get("durationSec") or 4))
            en = f"enable='between(t,{s_a:.3f},{e_a:.3f})'"
            adj_ops = []
            if float(fx.get("blur", 0)) > 0.2:
                adj_ops.append(f"gblur=sigma={min(40.0, float(fx['blur'])):.2f}:{en}")
            br = (float(fx.get("brightness", 100)) - 100.0) / 100.0
            co = float(fx.get("contrast", 100)) / 100.0
            sa = float(fx.get("saturate", 100)) / 100.0
            if abs(br) > 0.01 or abs(co - 1.0) > 0.01 or abs(sa - 1.0) > 0.01:
                adj_ops.append(f"eq=brightness={br:.3f}:contrast={co:.3f}:saturation={sa:.3f}:{en}")
            if float(fx.get("vignette", 0)) > 5:
                adj_ops.append(f"vignette=PI/4:{en}")
            if adj_ops:
                nxt = f"adj{a_idx}"
                filter_parts.append(f"[{cur_v}]" + ",".join(adj_ops) + f"[{nxt}]")
                cur_v = nxt

        # Audio tracks
        for a_i, clip in enumerate(audio_clips):
            rel = str(clip.get("relPath") or clip.get("src") or "").lstrip("/")
            abs_p = ROOT_DIR / rel
            if not abs_p.exists():
                continue
            start_s = max(0.0, float(clip.get("startSec") or 0))
            dur_s = max(0.1, float(clip.get("durationSec") or 4))
            trim_in = max(0.0, float(clip.get("trimInSec") or 0))
            speed = max(0.5, min(2.0, float(clip.get("speed") or 1.0)))
            tr_obj = track_map.get(clip.get("trackId"), ({}, 0))[0]
            vol = max(0.0, min(2.0, float(clip.get("volume", 1.0)) * float(tr_obj.get("volume", 1.0))))
            if tr_obj.get("ducking"):
                vol *= 0.45

            inputs += ["-ss", f"{trim_in:.3f}", "-t", f"{dur_s * speed:.3f}", "-i", str(abs_p)]
            a_ops = [f"atempo={speed:.3f}", f"volume={vol:.3f}"]
            fi = float(clip.get("fadeInSec") or 0)
            fo = float(clip.get("fadeOutSec") or 0)
            if fi > 0.02:
                a_ops.append(f"afade=t=in:st=0:d={min(dur_s * 0.5, fi):.3f}")
            if fo > 0.02:
                a_ops.append(f"afade=t=out:st={max(0.0, dur_s - fo):.3f}:d={min(dur_s * 0.5, fo):.3f}")
            delay_ms = int(round(start_s * 1000))
            a_ops.append(f"adelay={delay_ms}|{delay_ms}")
            a_lbl = f"aclip{a_i}"
            filter_parts.append(f"[{input_idx}:a]" + ",".join(a_ops) + f"[{a_lbl}]")
            audio_labels.append(f"[{a_lbl}]")
            input_idx += 1

        if audio_labels:
            filter_parts.append(
                "".join(audio_labels)
                + f"amix=inputs={len(audio_labels)}:duration=longest:normalize=0,apad=whole_dur={duration:.3f},atrim=0:{duration:.3f}[aout]"
            )
            audio_map = ["-map", "[aout]"]
        else:
            filter_parts.append(f"anullsrc=channel_layout=stereo:sample_rate=44100,atrim=0:{duration:.3f}[aout]")
            audio_map = ["-map", "[aout]"]

        fc_text = ";".join(filter_parts)
        if len(fc_text) > 24000:
            fc_file = tmp_dir / "filter_complex.txt"
            fc_file.write_text(fc_text, encoding="utf-8")
            fc_args = ["-/filter_complex", str(fc_file)]
        else:
            fc_args = ["-filter_complex", fc_text]

        enc_args = build_video_encode_args(ffmpeg_bin, preset=preset, threads=threads)
        cmd = [
            ffmpeg_bin, "-y", "-v", "error", "-threads", str(threads),
            *inputs,
            *fc_args,
            "-map", f"[{cur_v}]",
            *audio_map,
            "-t", f"{duration:.3f}",
            *enc_args,
            str(out_file),
        ]
        run_ffmpeg_low_priority(cmd, cwd=str(ROOT_DIR))

    return {
        "ok": True,
        "outputRel": f"renders/{out_file.name}",
        "outputUrl": f"/renders/{out_file.name}",
        "width": out_w,
        "height": out_h,
        "fps": fps,
        "durationSec": duration,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--project", required=True)
    parser.add_argument("--preset", default="720p", choices=["720p", "1080p", "4k", "alpha"])
    parser.add_argument("--threads", type=int, default=4)
    args = parser.parse_args()
    res = compile_and_render(args.project, args.preset, args.threads)
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
