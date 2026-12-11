---
name: green-screen-ui-track
description: Tracking cuadro a cuadro de pantallas verdes (#00FF00) en grabaciones reales o generadas (screen_track.py) para fijar interfaces HTML/UI reales con perspectiva CSS matrix3d dentro de HyperFrames. Adaptado de tugrawork-creator/saas-motion-kit (MIT).
---

# Green Screen UI Track (Incrustar UI HTML real en video)

Permite tomar un clip de video donde aparece una laptop, celular o monitor mostrando pantalla verde `#00FF00` (cámara fija o con leve deriva natural) y calcular sus 4 esquinas por cuadro para proyectar encima una UI HTML viva con perspectiva exacta. Adaptado de `tugrawork-creator/saas-motion-kit` (MIT).

> **Prerrequisitos:** `ffmpeg` / `ffprobe` en `$env:PATH` y `.venv\Scripts\python.exe` (incluye `numpy`).

---

## 1. Extraer esquinas por cuadro (`screen_track.py`)

```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\green-screen-ui-track\scripts\screen_track.py projects/<slug>/assets/footage/laptop_verde.mp4 projects/<slug>/assets/footage/screen_track.js --var SCREEN_TRACK
```

Genera `screen_track.js` con el formato:
```js
window.SCREEN_TRACK = {
  w: 1280,
  h: 720,
  fps: 24,
  frames: [[x0, y0, x1, y1, x2, y2, x3, y3], ...] // TL, TR, BR, BL suavizados 5 frames
};
```

---

## 2. Montar la UI sobre el video en HyperFrames (`<template>`)

1. Cargá `screen_track.js` con `<script src="assets/footage/screen_track.js"></script>` dentro de la composición (o root).
2. Colocá el `<video muted>` de fondo y un `<div id="ui-overlay">` encima con `transform-origin: 0 0`.
3. En `hf-seek` (o `onUpdate` de un tween maestro que recorra `0 → duration`), calculá el homografía/CSS `matrix3d(...)` desde el rectángulo original `(0,0)-(W,H)` hacia los 4 puntos `[x0,y0 ... x3,y3]` del frame `Math.round(t * fps)`.

> **Nota de calidad:** grabá o generá el plano con la pantalla en verde plano `#00FF00` sin reflejos fuertes y con el sujeto sin cruzar por delante de la pantalla (si una mano cruza por delante, aplicá primero una máscara o recorte *matte* arriba del overlay).
