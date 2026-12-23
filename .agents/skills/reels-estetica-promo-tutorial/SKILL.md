---
name: reels-estetica-promo-tutorial
description: Producción de Reels verticales 9:16 (720×1280 @ 24fps) con videos reales de estética, spa o servicios en HyperFrames 0.10.58+. Cubre dos formatos probados: (1) Pauta publicitaria de 15 segundos exactos a 128 BPM con cortes al beat, texto cinético, zoom punches, transiciones vivas, SFX earshot y DROP musical clavado en 7.50s; y (2) Mini tutorial narrado paso a paso con voz femenina cálida (Aoede + faster-whisper), clips en ritmo natural/slow-mo, subtítulos seguros para Reels, stickers/momentos especiales (ej. mate), pills de ingredientes palabra por palabra y mezcla musical Flow Music con EQ vocal y sidechaincompress.
---

# Habilidad: Reels de Estética y Servicios (Pauta 15s + Mini Tutorial)

Guía replicable en `d:\1\MOTION GRAPHY` basada en los proyectos validados:
- **Pauta 15s:** `projects/florence_beauty_glow_promo_15s/` → `renders/florence_beauty_glow_promo_15s.mp4`
- **Mini Tutorial:** `projects/florence_beauty_tutorial_916/` → `renders/florence_beauty_tutorial_916.mp4`

> **Resolución y motor por defecto:** **`720×1280` (vertical 9:16) @ `24 fps`**, render seguro **`--workers 1 --fps 24 --quality standard`**. Requiere **FFmpeg** en `$env:PATH` y **HyperFrames `>= 0.10.58`**.

---

## 0. Fase Compartida Obligatoria (Antes de Editar Cualquier Formato)

### 0.1 Auditoría real de los clips (prohibido adivinar)
1. Inspeccionar metadata con `ffprobe` (resolución, duración, fps, audio, rotación).
   *Nota:* videos de WhatsApp suelen venir a `120 fps`, sin audio, algunos en `464×832` (vertical) y otros en `832×464` (horizontal grabados de costado).
2. Generar **contact sheets** (`PIL` + `ffmpeg`, 2 cuadros por clip: `25%` y `70%`) e **inspeccionarlos visualmente** para:
   - Identificar exactamente qué tratamiento, herramienta o producto se ve en cada clip.
   - Leer etiquetas reales en cuadros de alta calidad (ej. `Dermaglós`, `EXO ACTIVE`, `L'Oréal UV Defender FPS 50+`) y **no inventar** claims ni confundir herramientas (ej. jamás llamar *Dermapen* a un clip de láser carbón).
   - Verificar orientación **antes** de transcodificar:
     - Clips grabados de lado (`832×464` con rostro acostado horizontal) → probar `transpose=1` (90° CW) vs `transpose=2` (90° CCW) en contact sheet.
     - Clips POV invertidos (desde arriba de la cabeza sin texto de marca) → aplicar `hflip,vflip` (180°) para dejar el rostro derecho.
     - **Clips de productos con texto legible (`EXO ACTIVE`, `UV Defender`, etc.) → NO rotar.**

### 0.2 Pre-transcode seguro a `720×1280 @ 24fps` (optimizado para HyperFrames)
Nunca meter 15–20 videos `120 fps` crudos en Chrome/HyperFrames. Pre-recortar y graduar cada clip con FFmpeg:
```powershell
$vf = "${rot}setpts=${pts}*PTS,scale=720:1280:force_original_aspect_ratio=increase:flags=lanczos,crop=720:1280,eq=contrast=1.08:saturation=1.14:brightness=0.02,unsharp=5:5:0.45:5:5:0.0,fps=24,format=yuv420p"
ffmpeg -y -v error -ss $ss -t $dur -i $inFile -an -vf $vf -c:v libx264 -preset fast -crf 19 -g 12 -bf 0 -movflags +faststart -threads 4 $out
```
- Usar `-g 12 -bf 0` para seeking instantáneo cuadro a cuadro en HyperFrames.
- Usar **siempre** `data-duration <= duración_real_del_clip_recortado` (dejar margen extra de `+0.25s` a `+0.50s` para transiciones superpuestas sin congelar el último frame).

### 0.3 Contrato HyperFrames `0.10.58+` (cero errores de lint)
- Envolver cada `<video class="clip">` dentro de un **`<div class="vwrap" data-layout-allow-overflow>` sin `data-start` ni `data-duration`**; animar `scale`, `x`, `y`, `rotation`, `clip-path` en `.vwrap` (nunca en el `<video>`).
- Todo `<video>` lleva: `id`, `class="clip"`, `data-hf-media-start-basis="local"`, `data-start`, `data-duration`, `data-media-start`, `data-track-index` alternado (`1`/`2` para clips que se solapan), `muted playsinline`.
- `z-index` creciente monótonamente por cada corte para que las transiciones entrantes revelen siempre **encima** de la saliente.
- En `compositions/*.html`: todo dentro de `<template>`, CSS prefijado con `#root `, `gsap.set(...)` fuera del timeline para ocultos iniciales, y **`tl.fromTo(...)` con `immediateRender: false`** en tweens secundarios.
- **No** usar `backdrop-filter`/filtros CSS sobre videos para etalonaje (el color se aplica en FFmpeg).

### 0.4 Zona segura vertical 9:16 (Reels / TikTok / Shorts)
- Top header (`brand-pill` + `step-chip`): `top: 108px` (`left/right: 48px`).
- Subtítulos y textos inferiores: **`bottom >= 244px`** (ideal `244–320px`), barra de progreso en `bottom: 214–244px`.
- Tamaño mínimo de texto legible en celular: **`>= 19–20 px`**.
- Al mostrar frascos/productos (`EXO ACTIVE`, `UV Defender`) o la sonrisa final, **desplazar `.vwrap` hacia arriba (`y: -48` a `-86`) con `scale >= 1.14–1.18`** para que la etiqueta y la sonrisa queden 100% despejadas y sin borde negro inferior. (Regla: `1280 * (scale - 1) / 2 >= |y|`).

---

## 1. Formato A — Pauta Publicitaria de 15 Segundos (128 BPM · Alto Impacto)

**Cuándo usarla:** anuncios pagados, Reels virales, promos directas con mucha energía y **sin voz en off**, usando **todos** los clips disponibles en cortes rítmicos.

### 1.1 Grilla matemática exacta (128 BPM)
- `1 beat = 60 / 128 = 0.46875 s`.
- **`32 beats (8 compases) = 15.000 s exactos`**.
- Cortar y disparar textos, flashes y SFX en múltiplos exactos del beat (o medio beat `0.234 s` para montajes de aceleración):

| Compás | Tiempo (s) | Rol | Recursos y efectos |
| :---: | :---: | :--- | :--- |
| **1** | `0.000–1.875` | **Hook explosivo** | 3 cortes (`1.0 / 0.5 / 0.5`): láser/luz llamativa + flash color + adelanto del resultado final (`¿LISTA PARA brillar?` / `GLOW REAL`). |
| **2** | `1.875–3.750` | **Paso 01 · Limpieza** | 4 clips de 1 beat (iris circle wipe → slide blade → bounce pop → diagonal wipe). |
| **3** | `3.750–5.625` | **Paso 02 · Activos/Gel** | Máscara/gel + frasco + guiño de relax/autenticidad (ej. mate bajo LED azul). |
| **4** | `5.625–7.500` | **Paso 03 · LED + Tensión** | Luz LED roja hero + push-in creciente + **`rise_build.wav` (1.50 s)** de `6.00 → 7.50s` preparando el DROP. |
| **5** | `7.500–9.375` | **Paso 04 · DROP!** | Impacto blanco (`opacity: 0.95`), `pulse-ring`, micro-shake (`±14px`), crash zoom-out (`1.42 → 1.05`) + `title_hit.wav` + `glitch_fx.wav`. |
| **6** | `9.375–11.250` | **Paso 05 · Triplete rápido** | Herramienta de precisión en **medios beats** (`0.47 / 0.23 / 0.23 / 0.94`) + cierre iris vertical. |
| **7** | `11.250–13.359` | **Paso 06 · Activos + Cierre** | Ampolla (`EXO ACTIVE`, flash violeta) + flip protector solar (`FPS 50+`) + masaje final dorado. |
| **8** | `13.359–15.000` | **Resultado Glow + CTA** | Destello oro-blanco, pull-back suave (`1.28 → 1.18`), estrella SVG elástica + lockup de marca + botón `RESERVÁ TU TURNO` con barrido *shine*. |

### 1.2 Arsenal visual & SFX (`assets/sfx/`)
- **Paleta editorial estética:** base `#0D0A0B`, oro champagne `#F3C87B`, rojo LED `#FF3355`, azul láser `#4AC8FF`, violeta exosomas `#9B6EFF`, marfil `#FFF9F2`.
- **Tipografías:** `Archivo Black` (impacto) + `Playfair Display` *italic* (contraste lujo) + `Space Mono` (numeración `01 / 06`).
- **SFX `earshot` sincronizados:** `title_hit.wav` (`0.02`, `5.60`, `7.48`), `whoosh_cut.wav`, `card_thump.wav`, `ui_tick.wav` (triplete rápido), `rise_build.wav` (`6.00`, `1.50s`), `glitch_fx.wav` (`7.52`, `11.24`), `shine_accent.wav`, `logo_payoff.wav` (`13.34`).

### 1.3 Prompt listo para pedir música (128 BPM · 15 s)
```text
High-energy upbeat luxury beauty commercial soundtrack, 128 BPM, exact 15 seconds, modern stylish house meets glossy pop-electronic, punchy tight kick drum, crisp claps, driving funky bassline, shimmering plucked synths, airy sparkling risers and subtle glassy chime accents. Dynamic structure: explosive hook impact at 0:00, bouncy energetic groove building from 0:01.8 to 0:05.9, tense filter sweep riser from 0:06.0 to 0:07.4, BIG euphoric crisp bass drop at 0:07.5, rapid crisp hi-hat energy from 0:09.3 to 0:11.2, bright glamorous lift at 0:11.2, and a clean radiant chord resolve + sparkle tail from 0:13.3 to 0:15.0. Confident, radiant, viral Instagram Reel vibe, clean modern master, instrumental only, no vocals.
```

### 1.4 Mezcla exacta del DROP al milisegundo (cuando el usuario trae la música)
1. Medir BPM real y encontrar el salto exacto de energía (rms cada `5 ms` tras el respiro previo al drop) con Python/numpy.
2. Calcular **`startOff = t_drop - 7.500`** para recortar `15.000 s` exactos y que el DROP musical golpee sobre el flash de `7.500 s`.
3. Generar `assets/music/<track>_15s.wav` (`48 kHz` estéreo, `afade in 0.06s`, `afade out 14.30–15.00s`, `alimiter=limit=0.92`) y registrarlo en `index.html` (`Track 4`).
4. Muxear **sin re-codificar video** (`-c:v copy`):
```powershell
ffmpeg -y -v error -i base_sfx.mp4 -i assets/music/track_15s.wav `
  -filter_complex "[0:a]volume=0.58[sfx];[1:a]volume=0.92[mus];[mus][sfx]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.94[aout]" `
  -map 0:v:0 -map "[aout]" -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -t 15.0 -movflags +faststart out.mp4
```
Target de loudness: **`-14.5` a `-12.5 LUFS`**.

---

## 2. Formato B — Mini Tutorial Narrado Paso a Paso (Voz Femenina + Flow Music)

**Cuándo usarla:** explicar un protocolo real de forma cercana, confiable y educativa (`~45–80 s`), combinando voz femenina cálida, subtítulos legibles y clips largos que coincidan literalmente con lo que se dice.

### 2.1 Redacción `.tts` (reglas `creacion-conectores` + `narracion_tts`)
- **Una sola escena continua** (`<!-- SCENE:scene_01_tutorial -->`) para evitar cambios de tono entre párrafos.
- **Voz:** `Aoede` en bolsa `3.1-flash` (`project.json`: `"ttsBucket": "3.1-flash"`, `"voice": "Aoede"`), con estilo rioplatense/neutro cercano: *"Lee en español rioplatense natural de Argentina, con voz femenina cálida, cercana, simpática y ágil de tutorial real de estética en gabinete..."*
- **Cero saludos** ("Hola", "Bienvenidos"). Abrir directo con el título natural (`### Cómo hacer este tratamiento facial paso a paso`).
- **Cláusulas de 10–15 palabras** unidas por conectores causales (`Lo primero que hago siempre...`, `Segundo...`, `Después...`, `Luego...`, `Y mientras esperamos...`, `De ahí...`, `Y al último, pero clave...`).
- **Rescatar términos técnicos** en 1 línea clara (`cabina LED`, `descongestión`, `exosomas`).
- **Corregir nombres dictados por audio** según las etiquetas reales vistas en el video (ej. *"Derma Lost"* → `Dermaglós`).
- **Incluir momentos humanos locales** si existen en los clips (ej. *"Y mientras esperamos que la luz haga efecto, nos tomamos unos buenos mates para relajar un rato."*).

### 2.2 Pipeline obligatorio de audio y sincronía exacta
```powershell
# 1. Sintetizar voz + timeline.json + assets/voice/voice_01.wav
node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --sync

# 2. Transcribir timestamps EXACTOS por palabra (faster-whisper CPU)
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/<slug>/timeline.json
```
- **Regla de oro de tiempos:** `video_t = whisper_t + introPadSec` (ej. `+0.25 s`).
- Usar `word_timestamps.json` para clavar:
  - Cambios de clip al inicio de cada oración.
  - Subtítulos frase por frase (`.sub-box` con `<span class="hi">` resaltando la palabra clave en oro `#FFE2A1`).
  - **Stickers / momentos especiales** en la palabra exacta (ej. `UNOS BUENOS MATES` + vapor SVG animado al decir *mates*, `top: 392px` para no pisar el encabezado superior).
  - **Pills de ingredientes** en cascada palabra por palabra al costado del frasco (`✦ Exosomas`, `✦ Vitaminas`, `✦ Hidratantes`, `✦ Antioxidantes`).

### 2.3 Ritmo de clips para tutorial (sin loops congelados)
- Cortar clips más largos (`4–10 s`) desde los videos originales; usar slow-mo suave (`setpts` `0.48×–0.68×`) únicamente en tomas clave cortas (ej. clip de mate `3.6s → 6.13s`, ampolla `4.1s → 8.46s`, sonrisa final `3.55s → 6.83s`).
- **Encabezados compactos arriba** (`top: 170px`, debajo de `top-meta`) para dejar despejados el rostro y los productos en el centro.
- **SFX sutiles siempre por debajo de la voz:** `volume: 0.24–0.38`.

### 2.4 Prompt listo para pedir música en **Flow Music** (tutorial ~75 s)
Adaptar la duración en segundos al `totalDurationSec` real de `timeline.json`:
```text
Warm modern skincare tutorial background music, cozy luxury spa meets light upbeat chill house, 108 BPM, [DURACIÓN] seconds, instrumental only, no vocals. Soft pulsing electric piano chords, airy warm synth pads, gentle rounded bassline, light crisp shaker and subtle soft finger snaps. Relaxed, friendly, clean, and glowing daytime beauty clinic vibe — spacious mid-range left open so a female voiceover sits clearly on top. Playful lighthearted warmth around [TIEMPO_MOMENTO_MATE], gentle shimmering lift at [TIEMPO_ACTIVO_ESTRELLA], and a bright smooth comforting outro chord fade in the last 5 seconds. Polished commercial mix, steady pleasant groove, never overpowering.
```

### 2.5 Mezcla profesional bajo voz femenina (EQ vocal + `sidechaincompress`)
Cuando el usuario entrega el `.mp3`/`.m4a` de Flow Music:
```powershell
# 1. Convertir a WAV 48kHz estéreo ajustado a la duración exacta del video ($dur)
ffmpeg -y -v error -i $mp3 -vn -ar 48000 -ac 2 `
  -af "afade=t=in:st=0:d=0.15,apad=whole_dur=$dur,afade=t=out:st=$($dur-1.15):d=1.15" `
  -c:a pcm_s16le assets/music/bg_music.wav

# 2. Mezcla con hueco vocal (-2.8 dB @ 1.5 kHz) + sidechaincompress disparado por voz+SFX
ffmpeg -y -v error -i base_voice_sfx.mp4 -i assets/music/bg_music.wav `
  -filter_complex "[0:a]asplit=2[vox_main][vox_sc];[1:a]equalizer=f=1500:t=q:w=1.2:g=-2.8,volume=0.30[mus_raw];[mus_raw][vox_sc]sidechaincompress=threshold=0.025:ratio=3.5:attack=40:release=380:makeup=1[mus_duck];[vox_main][mus_duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.94[aout]" `
  -map 0:v:0 -map "[aout]" -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -t $dur -movflags +faststart out.mp4
```
Target de loudness: **`-18.0` a `-16.0 LUFS`**, **`LRA <= 3.5 LU`**, voz siempre cristalina encima de la música.

---

## 3. QA Visual y Render Final (Ambos Formatos)

1. `npx.cmd hyperframes lint` → exigir **`0 error(s)`**.
2. `npx.cmd hyperframes snapshot --at <tiempos_clave>` → inspeccionar `contact-sheet*.jpg` verificando:
   - Ningún texto ni sparkle pisa ojos, boca ni etiquetas reales de productos.
   - Todo texto y subtítulo queda arriba de la zona UI de Reels/TikTok (`bottom >= 244 px`).
   - Ningún frame tiene franja negra por exceso de `y` sobre `scale`.
3. Render seguro en CPU:
   ```powershell
   npx.cmd hyperframes render -o "d:\1\MOTION GRAPHY\renders\<slug>.mp4" --fps 24 --quality standard --workers 1
   ```
4. Verificar MP4 final con `ffprobe` (`h264`, `720×1280`, `24/1 fps`, `aac 48000 Hz stereo`, duración exacta) y extraer 3–4 cuadros decodificados del `.mp4` para revisión visual final antes de entregar.
