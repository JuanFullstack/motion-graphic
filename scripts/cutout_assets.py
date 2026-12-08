#!/usr/bin/env python3
"""
Extrae PNGs transparentes de alta calidad (border flood-fill + anti-alias + despill)
desde assets generados con Google Flow sobre fondo negro (#000000) o croma verde (#00FF00).
"""
import os
from collections import deque
import numpy as np
from PIL import Image


def flood_fill_black(img: Image.Image, thresh: int = 26, feather_hi: int = 48) -> Image.Image:
    rgba = np.array(img.convert("RGBA"), dtype=np.uint8)
    rgb = rgba[:, :, :3].astype(np.int16)
    h, w = rgb.shape[:2]
    maxc = rgb.max(axis=2)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if maxc[0, x] <= thresh:
            visited[0, x] = True
            q.append((0, x))
        if maxc[h - 1, x] <= thresh:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if maxc[y, 0] <= thresh and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if maxc[y, w - 1] <= thresh and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                if maxc[ny, nx] <= thresh:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    alpha = np.full((h, w), 255, dtype=np.uint8)
    alpha[visited] = 0

    # Suavizar 2px alrededor del borde exterior
    border_ring = np.zeros((h, w), dtype=bool)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-2, 0), (2, 0), (0, -2), (0, 2)):
        shifted = np.roll(np.roll(visited, dy, axis=0), dx, axis=1)
        border_ring |= (~visited) & shifted

    edge_vals = np.clip((maxc[border_ring] - 12) * 255.0 / max(1, feather_hi - 12), 0, 255).astype(np.uint8)
    alpha[border_ring] = edge_vals
    rgba[:, :, 3] = alpha

    out = Image.fromarray(rgba, "RGBA")
    bbox = out.getbbox()
    return out.crop(bbox) if bbox else out


def flood_fill_green(img: Image.Image) -> Image.Image:
    rgba = np.array(img.convert("RGBA"), dtype=np.uint8)
    rgb = rgba[:, :, :3].astype(np.int16)
    h, w = rgb.shape[:2]

    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    green_dom = g - np.maximum(r, b)
    is_bg = (green_dom > 34) & (g > 95)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        for y in (0, h - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                if is_bg[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    # Eliminar tambien bolsones internos atrapados de verde croma puro (ej. hueco entre brazo y torso)
    pure_chroma = (green_dom > 52) & (g > 135)
    visited |= pure_chroma

    alpha = np.full((h, w), 255, dtype=np.uint8)
    alpha[visited] = 0

    # Suavizado + despill en anillo de 2px
    ring = np.zeros((h, w), dtype=bool)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
        shifted = np.roll(np.roll(visited, dy, axis=0), dx, axis=1)
        ring |= (~visited) & shifted

    # Reducir verde residual en el contorno y atenuar alpha donde domina el verde
    ring_dom = np.clip(green_dom[ring], 0, 80)
    alpha[ring] = np.clip(255 - ring_dom * 2.5, 40, 255).astype(np.uint8)

    # Despill suave en todo borde donde G supera max(R,B)
    spill_mask = ring & (g > np.maximum(r, b))
    rgba[:, :, 1][spill_mask] = np.maximum(r, b)[spill_mask].astype(np.uint8)
    rgba[:, :, 3] = alpha

    return Image.fromarray(rgba, "RGBA")


def main():
    src_dir = r"D:\1\MOTION GRAPHY\Recursos provisorios\Imagenes solicitadas"
    out_dir = r"D:\1\MOTION GRAPHY\projects\motion_showcase_3d\assets"
    os.makedirs(out_dir, exist_ok=True)

    # 1. Esfera 3D cian/cromo
    sphere = flood_fill_black(Image.open(os.path.join(src_dir, "Cyan_and_chrome_3D_sphere_764df369.jpg")), thresh=22, feather_hi=46)
    sphere.save(os.path.join(out_dir, "sphere.png"))

    # 2. Router 3D empresarial
    router = flood_fill_black(Image.open(os.path.join(src_dir, "Network_router_isolated_on_black_32d8f842.jpg")), thresh=18, feather_hi=38)
    router.save(os.path.join(out_dir, "router_3d.png"))

    # 3. Texto 3D dorado 40% OFF
    badge = flood_fill_black(Image.open(os.path.join(src_dir, "Golden_forty_percent_off_badge_5eacb5e0.jpg")), thresh=18, feather_hi=40)
    badge.save(os.path.join(out_dir, "badge_40_3d.png"))

    # 4. Secuencia de 4 poses del Robot Mascota (cuadrantes 2x2)
    sheet = Image.open(os.path.join(src_dir, "Tech_character_mascot_in_poses_d792edcd.jpg"))
    w, h = sheet.size
    hw, hh = w // 2, h // 2
    quads = {
        "bot_idle.png": (0, 0, hw, hh),
        "bot_point.png": (hw, 0, w, hh),
        "bot_think.png": (0, hh, hw, h),
        "bot_celebrate.png": (hw, hh, w, h),
    }
    for fname, box in quads.items():
        pose = flood_fill_green(sheet.crop(box))
        pose.save(os.path.join(out_dir, fname))

    print("Cutouts generados:", sorted(os.listdir(out_dir)))


if __name__ == "__main__":
    main()
