---
name: motion-graphics-studio
description: Estrategia Maestra Orquestadora del Estudio Local de Motion Graphics (Windows CPU). Define exactamente cómo y en qué orden combinar narracion_tts, faster-whisper (timestamps por palabra), google-flow-hybrid (imágenes + chroma key), lemo-opuscar, motion-design (LottieFiles), hyperframes, pixelfx y earshot sin errores de sincronización.
---

# Estrategia Maestra — Antigravity Motion Graphics Studio

Esta es la **guía orquestadora obligatoria** para producir cualquier video en `d:\1\MOTION GRAPHY`. Cualquier IA (incluyendo modelos económicos) debe seguir **este orden exacto** y activar cada habilidad en la fase correspondiente.

> **RESOLUCIÓN Y FPS OBLIGATORIOS POR DEFECTO (`720p @ 24fps`):**
> * **Horizontal 16:9:** **`1280×720` (`720p`) @ `24 fps`** (OBLIGATORIO por defecto en `project.json`, `index.html`, `compositions/*.html` y `optimize_assets.py`).
> * **Vertical 9:16:** **`720×1280` (`720p` vertical) @ `24 fps`**.
> * **PROHIBIDO generar en `1920×1080` / `30fps` salvo que el usuario lo pida explícitamente** (720p @ 24fps ahorra ~60% de recursos, evita sobrecalentar la CPU y acelera x3 la vista previa y el render).

---

## 0. Entorno Local Verificado (Windows PowerShell 5.1 · 100% CPU)

- **Shell:** PowerShell 5.1 → usar `;` (nunca `&&` ni `||`).
- **Node / HyperFrames:** invocar siempre `npm.cmd` y `npx.cmd` (`hyperframes 0.10.20`).
- **FFmpeg / ffprobe (OBLIGATORIO en `$env:PATH` antes de `hyperframes`, `earshot` o `remove_greenscreen.py`):**
  ```powershell
  $ffBin = "C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin"
  $env:PATH = "$ffBin;$env:PATH"
  ```
- **Python `.venv`:** `.venv\Scripts\python.exe` (incluye `earshot 1.0.0`, `faster-whisper`, `rembg`, `pillow`, `soundfile`, `numpy`, `scipy`).

---

## 0.5 Arsenal Visual Instalado (Usar según el tipo de escena)

| Herramienta | Tipo | Cuándo usarla |
| :--- | :--- | :--- |
| **`rembg`** (`scripts/remove_bg_ai.py`) | Python CPU | Recortar cualquier foto o imagen de Google Flow **sin fondo verde** a PNG transparente. |
| **`remove_greenscreen.py`** (FFmpeg) | Python CPU | Recorte ultra limpio con *despill* de props/personajes generados en fondo verde `#00FF00`. |
| **`roughjs`** (`node_modules/roughjs`) | JS / SVG / Canvas | Estilo pizarra/sketch dibujado a mano: flechas, círculos, subrayados y diagramas trazados en vivo. |
| **`lucide`** (`node_modules/lucide`) | JS / SVG | +1.500 íconos vectoriales nítidos de interfaz y arquitectura. |
| **`three`** (`node_modules/three`) | WebGL 3D | Objetos 3D, servidores/routers rotando, cámaras orbitales y tarjetas con profundidad real. |
| **`echarts`** (`node_modules/echarts`) | JS / Canvas / SVG | Gráficos estadísticos, barras, curvas, comparativas y mapas de red animados. |
| **`katex`** (`node_modules/katex`) | CSS / JS | Fórmulas matemáticas con calidad tipográfica de libro (Cálculo, Física, Redes). |
| **`shiki`** (`node_modules/shiki`) | JS / HTML | Bloques de código (PowerShell, Python, Bash, JS) con resaltado de sintaxis de editor profesional. |

---

## 1. Mapa de Habilidades (Cuándo usar cada una)

| Orden | Habilidad / Herramienta | Ubicación | Rol exacto |
| :---: | :--- | :--- | :--- |
| **1** | `creacion-conectores` + `narracion_tts` | `.agents/skills/creacion-conectores/SKILL.md` + `.agents/skills/narracion_tts/SKILL.md` | **OBLIGATORIO EN TODA NARRACIÓN:** estructurar siempre con contexto directo, conectores causales, cero premisas fantasma, rescate de términos huérfanos y analogías breves; redactar `.tts` en español (cláusulas 10–15 palabras, fonética limpia) y sintetizar con `scripts/pregenerate_natural_audios.js`. **Si hay infografía/imagen de Flow, analizar primero la imagen real antes de escribir el `.tts`.** |
| **2** | **Sync por Palabra (`faster-whisper`)** | `scripts/transcribe_word_timestamps.py` | **OBLIGATORIO.** Transcribir cada WAV con timestamps **por palabra** (`word_timestamps.json` + `word_timestamps_guia.txt`). **PROHIBIDO estimar tiempos a ojo o usar solo silencios RMS.** |
| **3** | `google-flow-hybrid` | `.agents/skills/google-flow-hybrid/SKILL.md` | **Uso inteligente de Flow (ahorro de tokens):** **PROHIBIDAS las imágenes genéricas de fondo.** Priorizar **Infografías Editoriales** (instrucciones en inglés + todo texto visible en español, tema claro pastel) para interactuar con ellas en HyperFrames (pan/zoom, *spotlight*, `roughjs`/paquetes encima) en lugar de programar bloques estáticos a mano. Pedir ilustraciones de escena/fondo **solo** si el usuario solicita narrativa/historia o caso muy específico, y props en chroma (`#00FF00`) cuando aporten valor real. |
| **4** | `lemo-opuscar` + `motion-design` | `skills/lemo-opuscar/` + `.agents/skills/motion-design/SKILL.md` | Definir dirección de arte (100 estilos en `lemo-opuscar/styles`), paleta, tipografía y curvas de física LottieFiles (`expo.out`, `back.out`, 3 capas de movimiento). |
| **5** | `hyperframes` + `hyperframes-registry` + `pixelfx` | `.agents/skills/hyperframes/` + `skills/pixelfx/` | Construir sub-composiciones (`compositions/scene_XX.html`) + `index.html` (con fallback `Canvas Vivo` para `localhost:3100`) + `project.json`. |
| **6** | `earshot` | `.agents/skills/earshot/SKILL.md` | Generar SFX locales en CPU (`earshot make --spec ... --format wav`) y colocarlos exactamente en `t_palabra - peak_s` con volumen ducked (`0.32–0.50` bajo voz). |
| **7** | **QA Visual + Render** | `hyperframes-cli` | Correr `npx.cmd hyperframes check`, capturar `snapshot`, inspeccionar `contact-sheet.jpg`, corregir cualquier fallo y renderizar `renders/<slug>.mp4`. |
| **8** | `video-to-presentation` | `.agents/skills/video-to-presentation/SKILL.md` | Transformar el proyecto en **Web Deck GSAP portátil** (`presentacion.html` + `.zip` sin Node) o **Google Slides / PowerPoint (`.pptx`)** sin narrador. |
| **Especialidad** | `math-explainer` / `network-motion` / `db-explainer` / `diorama-3d-toon` / `notebook-doodle-2d` / `reels-estetica-promo-tutorial` | `.agents/skills/<skill>/SKILL.md` | Activar según temática (Matemáticas, Redes, Posgrado en BD, Diorama 3D Toon con `shared/diorama-toon/`, **Notebook Doodle 2D** con `shared/notebook-doodle/` o **Reels de Estética/Servicios** — pauta 15s a 128 BPM y mini tutorial narrado `Aoede` + `faster-whisper` + `sidechaincompress`) para elegir patrones visuales deterministas. |

---

## 2. Regla Anti-Desincronización y Scripts Obligatorios (CRÍTICA)

Nunca coloques animaciones ni SFX adivinando segundos, y **usá SIEMPRE los scripts oficiales del estudio** para evitar fallos de caché (`0/N`), desincronización en `localhost:3100` o sobrecalentamiento de CPU:

1. **Optimizar imágenes de Flow a 720p antes de previsualizar o renderizar** (evita `ERR_INSUFFICIENT_RESOURCES`):
   ```powershell
   & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/optimize_assets.py --project <slug> --width 1280 --height 720
   ```
2. **Precarga y síntesis de audio en paralelo multi-clave (lee `project.json` automáticamente — slug, voz, `ttsBucket` y estilo exactos — usa hasta 1 worker por API key disponible sin colisiones RPM, guarda `projects/<slug>/timeline.json` en orden exacto `0..N-1` y copia `assets/voice/voice_01..NN.wav`):**
   ```powershell
   node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --sync
   ```
   *(Opcional: `--bucket 3.8-flash` según `bolsas_voces` o `--concurrency N` para ajustar/forzar workers; por defecto es automático por claves disponibles).*
3. **Transcribir timestamps exactos palabra por palabra (`faster-whisper` en CPU):**
   ```powershell
   & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/<slug>/timeline.json
   ```
4. **Sincronizar automáticamente escenas (`/* @SYNC: "palabra" */`), `index.html` y pistas de audio/SFX:**
   ```powershell
   node scripts/sync_beats_from_whisper.js --project <slug>
   ```
   *(Ignora el título hablado al buscar Beat 2/3, traduce números hablados a dígitos y activa `preload="none"` en `<audio>`).*
5. **Renderizado Seguro por GPU AMD (PROHIBIDO saturar CPU al 99% / 95°C):**
   - **Videos de ilustraciones + zócalos + voz (proyectos con `assets/beats/`):** usar **OBLIGATORIAMENTE** el motor rápido por **GPU AMD (`h264_amf`, Radeon RX 5700)** en `720p @ 24fps` con caché por escena y tope `-threads 4` (prioridad `BelowNormal`, ~10× más rápido que tiempo real, cero Chrome):
     ```powershell
     & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/render_fast_gpu.py --project <slug> --all --width 1280 --height 720 --fps 24 --threads 4 --encoder h264_amf
     ```
     *(Podés probar primero 1 sola escena con `--scene 1`).*
   - **Videos de código interactivo complejo (Three.js / ECharts / SVG animados que requieren HyperFrames/Chrome):** **NUNCA** usar `--workers auto` ni `4/6` en videos largos; usar siempre `--workers 1 --fps 24 --quality standard` y, si supera 3 minutos, fraccionar con `--start` / `--end` o `HF_SEGMENTED_CAPTURE=true --resume`.

---

## 3. Reglas Técnicas de HyperFrames + `localhost:3100`

1. Todo proyecto nuevo va en `projects/<slug>/` con:
   - `index.html` (montando `compositions/scene_XX.html`, `assets/voice/voice_XX.wav`, `assets/sfx/*.wav`, **más el bloque fallback de `Canvas Vivo`** copiado de `projects/estudio_aso2_demo_piloto/index.html`).
   - `project.json` (para aparecer automáticamente en la Biblioteca de Videos de `localhost:3100` con **Canvas Vivo** y **MP4 Exportado**).
   - `script.tts`, `timeline.json`, `hyperframes.json`.
2. Dentro de cada escena (`<template>`):
   - Usar `gsap.set(...)` fuera de la timeline para estados ocultos iniciales (nunca `tl.set(..., 0)`).
   - Usar siempre `tl.fromTo(...)` (nunca `tl.from(...)`).
   - Prohibido `Math.random()`, `Date.now()`, `setTimeout`, `requestAnimationFrame`, `repeat: -1`, o lecturas DOM (`getTotalLength`) dentro de `onUpdate`.
   - Usar fuentes bundled (`Archivo Black`, `Inter`, `Space Mono`, `Montserrat`, `Outfit`, `Playfair Display`) + `<link>` de Google Fonts en `index.html` para `Canvas Vivo`.

---

## 4. Pipeline Rápido de Producción (Checklist)

> **REGLA DE ORDEN CUANDO HAY INFOGRAFÍA O IMAGEN DE FLOW:**
> **Primero** generar/obtener la imagen → **Segundo** analizar visualmente la imagen real y definir el **Mapa de Zonas y Estrategia de Marcado** (qué parte se señala en cada momento) → **Tercero** redactar el `.tts` dando primero contexto de lo que se ve en la imagen completa y aplicando `creacion-conectores` → **Cuarto** sintetizar audio, sacar `word_timestamps.json` y construir escenas/render.

1. **[Flow + Análisis Visual (si usa infografía/imagen)]** Seguir `google-flow-hybrid`:
   - **PROHIBIDAS las imágenes genéricas de fondo.** Priorizar **infografías editoriales modulares** (prompts en inglés, todo texto visible en español, paleta clara pastel) para ahorrar tokens. Solicitar ilustraciones narrativas/de fondo **únicamente** cuando el usuario pida una historia/narrativa (*Antes → Durante → Después*) o un caso muy específico.
   - El `.txt` en `Recursos provisorios/Promt imagenes/` debe contener **únicamente los prompts limpios para copiar y pegar en Google Flow** (toda explicación al usuario va por chat).
   - **Una vez generada la imagen:** analizarla visualmente antes de crear el audio y definir la **estrategia de marcado por zonas** (panorama general + zoom/spotlight/marcas `roughjs` bloque por bloque) si la imagen tiene múltiples partes.
   - Para props con zonas blancas/grises o detalles finos (incluso sobre fondo verde), preferir `scripts/remove_bg_ai.py` (`rembg`) + `ffmpeg -vf despill=green` (o `remove_greenscreen.py` con `--similarity 0.12`).
2. **[Guion con Contexto + Conectores + Voz]** Aplicar **siempre** `creacion-conectores` + `narracion_tts` en **toda narración** (con o sin infografía): dar contexto de lo que se ve en pantalla, conectar cada bloque con conectores causales, cero premisas fantasma, elegir voz acorde al público (`Aoede`/`Zephyr` estética/lifestyle, `Fenrir`/`Puck` tech/comercial, `Charon`/`Kore` facultad/clases) → sintetizar con `pregenerate_natural_audios.js`.
3. **[Sync Exacto]** Correr `scripts/transcribe_word_timestamps.py` → revisar `word_timestamps_guia.txt` y `word_timestamps.json`.
4. **[Audio SFX]** Generar kit nivelado en CPU con `.venv\Scripts\earshot.exe make --spec ... --format wav`.
5. **[Escenas con Marcado Activo + Index]** Construir `compositions/*.html` clavadas a `word_timestamps.json` (aplicando pan/zoom, máscara *spotlight* y marcas `roughjs`/glow sobre la parte exacta que se va hablando en las infografías) + `index.html` (con fallback `Canvas Vivo`) + `project.json`.
6. **[QA Visual + Render GPU Seguro]** `npx.cmd hyperframes check projects/<slug>` → `npx.cmd hyperframes snapshot projects/<slug>` → inspeccionar `contact-sheet.jpg` → **Render:** si el proyecto usa `assets/beats/`, renderizar con `scripts/render_fast_gpu.py --project <slug> --all --width 1280 --height 720 --fps 24 --threads 4 --encoder h264_amf`; solo si requiere Chrome/SVG complejo, usar `npx.cmd hyperframes render projects/<slug> -o renders/<slug>.mp4 --fps 24 --quality standard --workers 1`.

---

## 5. Lecciones de Oro de Producción (Chroma, GSAP y Composición)

1. **Infografías Editoriales + Lienzo Limpio + Props en Chroma (`#00FF00`) > Fondos genéricos:** **PROHIBIDO** pedir fondos genéricos de relleno en Flow. Para bloques técnicos/académicos, pedí **infografías editoriales modulares** (prompt en inglés + texto visible en español, tema claro pastel) e interactuá sobre ellas con cámara, *spotlight* y `roughjs` para ahorrar tokens. Si necesitás animar sujetos libres, usá lienzo CSS limpio (o ilustración narrativa **solo** si el usuario pide una historia) + **props aislados en fondo verde `#00FF00`** (o azul `#0000FF` si el objeto es verde, recortando con `ffmpeg colorkey=0x0000FF` + `despill=blue`).
2. **Respaldo visual por cada ítem clave:** En enumeraciones (focos de riesgo, medidas de seguridad, etapas de ingeniería), mostrale al espectador el **prop recortado exacto** de cada ítem al momento en que la voz lo nombra, en lugar de dejar texto solo o marcadores genéricos sobre el fondo.
3. **Sincronía 1:1 entre Fórmulas, Matrices y Rankings:** Si hay una matriz (`5×5`) y un ranking de barras, iluminá cada celda de la matriz exactamente cuando entra su barra correspondiente y explicá la fórmula (`R = P × C`) con sus escalas.
4. **GSAP `immediateRender: false` obligatorio al ocultar props:** Cuando un prop reemplaza a otro (`tl.fromTo(prev, { opacity: 1 }, { opacity: 0 }, t)`), agregá **siempre `immediateRender: false`**. Sin eso, GSAP aplica `opacity: 1` desde `t = 0` y se superponen dos props en pantalla.
5. **Contrato estricto de `<template>` y aislamiento CSS:** Cada `compositions/scene_XX.html` debe empezar directo con `<template>` (sin `<!doctype html>`/`<body>`), incluir `data-composition-id`, `data-width="1280"` y `data-height="720"` en `#root` (o `720`×`1280` en vertical 9:16; nunca `1920×1080` salvo pedido explícito), **prefijar sus reglas CSS con `#root `** (para que `.safe` o `.heading` de una escena no pise a otra), animar `x`/`y` en lugar de `left`/`top`, y nunca usar `transition:` CSS.
