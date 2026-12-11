---
name: audio-reactive-beats
description: Extracción determinista de energía RMS y 16 bandas FFT por cuadro desde audio o video (extract-audio-data.py) y cálculo exacto de grillas de cortes por BPM (beatgrid.mjs) para animaciones audio-reactivas seek-safe en HyperFrames.
---

# Audio-Reactive & Beat Grid (Determinista para HyperFrames)

En HyperFrames está prohibido depender de `Web Audio API` en vivo porque el render avanza cuadro a cuadro (*seek*). Esta skill precalcula la energía musical por cuadro en un JSON estático y genera tablas exactas de cortes por BPM.

> **Prerrequisito:** `ffmpeg` en `$env:PATH` y `.venv\Scripts\python.exe` (incluye `numpy`).

---

## 1. Extraer energía y bandas FFT por cuadro (`extract-audio-data.py`)

Convierte cualquier `.mp3`, `.wav` o `.mp4` en un JSON con `rms` y `bands` normalizados `[0..1]` para exactamente **`--fps 24`** (el estándar del estudio):

```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\audio-reactive-beats\scripts\extract-audio-data.py projects/<slug>/assets/audio/bgm.mp3 --fps 24 --bands 16 -o projects/<slug>/assets/audio/audio-data.json
```

### Uso determinista en HyperFrames (`hf-seek` o proxy GSAP)

```js
// Pegar o cargar el JSON de frames generado (nunca fetch externo en render si podés inlinearlo)
window.addEventListener("hf-seek", (e) => {
  const frameIdx = Math.min(AUDIO_FRAMES.length - 1, Math.floor(e.detail.time * 24));
  const f = AUDIO_FRAMES[frameIdx];
  const bass = f.bands[0] * 0.6 + f.bands[1] * 0.4; // graves para pulso sutil
  heroEl.style.transform = `scale(${1 + bass * 0.08})`;
});
```

---

## 2. Grilla de cortes por BPM (`beatgrid.mjs`)

Calcula segundos y números de cuadro exactos por capítulo sin acumular errores de redondeo:

```powershell
node .agents\skills\audio-reactive-beats\scripts\beatgrid.mjs --bpm 124 --fps 24 --length 15 --chapters "01 Hook:4, 02 Problema:8, 03 Solucion:8, 04 Flurry:4, 05 Cierre:rest"
```

- Pegá la tabla resultante en tu `STORYBOARD.md`.
- En capítulos llamados `Flurry*`, lista cortes cada beat y luego cada medio beat para acelerar el ritmo antes del cierre.
