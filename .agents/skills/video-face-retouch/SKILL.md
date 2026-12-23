---
name: video-face-retouch
description: Retoque facial y de iluminación natural tipo Lightroom para videos reales (talking-head, selfies, Reels/Shorts). Corrige exceso de luz y reflejos especulares en frente/nariz/mejillas mediante filtro guiado (separación base/detalle sin perder poros ni barba), equilibra calidez en tonos medios, mantiene el color real de los ojos sin parches ni saltos (suavizado temporal global Savitzky-Golay en 2 pasadas) y blanquea dientes amarillos con desenfoque sutil normalizado estrictamente dentro de la máscara dental. Usar cuando el usuario pida equilibrar luz/reflejos, mejorar piel/calidez, preservar ojos o blanquear dientes en un video MP4/MOV.
---

# Video Face Retouch (Retoque natural tipo Lightroom para videos reales)

Pipeline reproducible en **2 pasadas** con separación base/detalle (`cv2.ximgproc.guidedFilter`), seguimiento facial `MediaPipe FaceLandmarker` suavizado globalmente en el tiempo (`scipy.signal.savgol_filter`), blanqueamiento dental marfil natural en CIE Lab con desenfoque sutil normalizado y copia bit-a-bit del audio original con FFmpeg.

> **Prerrequisito en Windows:** `ffmpeg` y `ffprobe` en `$env:PATH`. Para no romper el `.venv` principal del estudio, usar un entorno virtual aislado con `mediapipe`, `opencv-contrib-python-headless` (obligatorio para `cv2.ximgproc.guidedFilter`) y `scipy`.

---

## Instalación única del entorno aislado

Si no existe todavía el venv para retoque facial:

```powershell
python -m venv "$env:USERPROFILE\.venv-face-retouch"
& "$env:USERPROFILE\.venv-face-retouch\Scripts\python.exe" -m pip install --upgrade pip -q
& "$env:USERPROFILE\.venv-face-retouch\Scripts\python.exe" -m pip install mediapipe opencv-contrib-python-headless scipy -q
```

El script descarga y cachea automáticamente `face_landmarker.task` (~3.8 MB) en `%USERPROFILE%\.cache\video-face-retouch\` la primera vez (o podés pasarle `--model ruta\face_landmarker.task`).

---

## Flujo recomendado (siempre validar antes del render completo)

### Paso 1 · Muestras rápidas Antes / Después (`--mode preview`)

Genera comparaciones lado a lado y recortes con zoom de textura (frente/ojos) y dientes en unos segundos:

```powershell
& "$env:USERPROFILE\.venv-face-retouch\Scripts\python.exe" .agents\skills\video-face-retouch\scripts\face_retouch.py `
  --input "ruta\video.mp4" `
  --mode preview `
  --times 5,40,50,90 `
  --out-dir "ruta\preview"
```

### Paso 2 · Clip corto en movimiento (`--mode clip`)

Antes de procesar varios minutos, generá un clip de 6–10 segundos (limpio + comparativo `ANTES | DESPUÉS` con audio) para verificar estabilidad temporal en ojos y dientes en movimiento:

```powershell
& "$env:USERPROFILE\.venv-face-retouch\Scripts\python.exe" .agents\skills\video-face-retouch\scripts\face_retouch.py `
  --input "ruta\video.mp4" `
  --mode clip --start 37 --duration 8 `
  --output "ruta\prueba_8s.mp4" `
  --sbs-output "ruta\prueba_antes_despues_8s.mp4"
```

### Paso 3 · Render completo en 2 pasadas (`--mode full`)

- **Pasada 1:** Extrae los 478 landmarks faciales a `640px` en paralelo, interpola huecos breves y aplica suavizado global `Savitzky-Golay` (`window=7, polyorder=2`) sobre toda la línea de tiempo (cero saltos entre bloques).
- **Pasada 2:** Aplica separación base/detalle (`guidedFilter`), recuperación de reflejos/blancos, calidez equilibrada, protección natural de ojos y blanqueamiento dental con blur sutil normalizado; codifica H.264 High (`bt709`, `yuv420p`, `+faststart`) y copia el audio original sin recodificar (`-c:a copy`).

```powershell
& "$env:USERPROFILE\.venv-face-retouch\Scripts\python.exe" .agents\skills\video-face-retouch\scripts\face_retouch.py `
  --input "ruta\video.mp4" `
  --mode full `
  --output "ruta\video_retocado.mp4"
```

---

## Parámetros "tipo Lightroom" (valores calibrados v4 por defecto)

| Flag | Default | Efecto |
|---|---|---|
| `--exposure` | `0.955` | Multiplicador suave en `L_base` (~`-0.15 EV`). Baja un poco la luz global de forma pareja (rostro, orejas, cuello, fondo juntos). |
| `--highlights` | `0.085` | Recuperación global de blancos/altas luces **solo** por encima de `L* 70` (paredes quemadas, picos). |
| `--glare` | `0.072` | Ataque a brillos especulares en frente, nariz y mejillas (`L* > 67`, reforzado en zonas de baja saturación). |
| `--warmth-global` | `1.15` | Calidez sutil en tonos medios globales (`b*`) para mantener armonía rostro/orejas/cuello. |
| `--warmth-face` | `1.0` | Calidez extra muy suave solo dentro del óvalo facial (`b*`). |
| `--redness-calm` | `1.8` | Calma leve de enrojecimiento en picos de brillo (punta de nariz/frente). |
| `--texture` | `1.05` | Ganancia de la capa `L_detail` (conserva poros, barba, pestañas y cejas; sin ruido exagerado). |
| `--teeth-blur-sigma` | `1.50` | Radio del desenfoque sutil normalizado estrictamente dentro de la máscara dental. |
| `--teeth-blur-mix` | `0.58` | Mezcla (`0`–`1`) del desenfoque sutil dental (mantiene bordes y espacios oscuros entre piezas). |
| `--teeth-lift` | `4.5` | Levantamiento suave de luminosidad en dientes (marfil natural, nunca blanco tiza/azulado). |
| `--teeth-yellow-keep` | `0.34` | Fracción residual de amarillo sobre `b* > 5.0` (`0.34` = marfil natural realista). |
| `--no-teeth` | `false` | Desactiva el módulo dental si solo se necesita corregir luz/reflejos/calidez. |
| `--workers` | `8` | Procesos en paralelo para CPU multinúcleo. |
| `--crf` | `17` | Calidad libx264 (16–18 recomendado para retoque limpio). |

---

## Reglas aprendidas (para no repetir errores)

1. **Nunca oscurecer sumando varias restas en tonos medios:** si `hl_global` y `shine` empiezan demasiado bajo (`L* < 60`), se solapan sobre las mejillas y generan un efecto "máscara bronceada/oscura" respecto de orejas y cuello. Mantené el umbral de recuperación de reflejos alto (`L* 67–70`).
2. **Nunca usar un parche de chroma/luminancia agresivo en el iris:** si el rostro mantiene exposición equilibrada y calidez sutil, el color natural de los ojos se conserva solo. Para evitar cualquier salto, solo protegé el ojo de la resta extra de reflejos usando landmarks suavizados en el tiempo con `Savitzky-Golay`.
3. **Siempre aplicar frecuencia separada (`guidedFilter`) al bajar reflejos:** bajar `L` directo aplasta la textura de la piel y barba.
4. **Desenfoque dental siempre por convolución normalizada (`blur(I * mask) / blur(mask)`):** así suaviza imperfecciones del esmalte sin contaminar labios, encías ni espacios oscuros entre piezas.
5. **No sobrescribir el video original** y verificar siempre el MP4 final con `ffprobe` (duración/cuadros/audio) y `ffmpeg -v error -i <output> -f null -`.
