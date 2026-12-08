---
name: motion-graphics-studio
description: Estrategia Maestra Orquestadora del Estudio Local de Motion Graphics (Windows CPU). Define exactamente cómo y en qué orden combinar narracion_tts, faster-whisper (timestamps por palabra), google-flow-hybrid (imágenes + chroma key), lemo-opuscar, motion-design (LottieFiles), hyperframes, pixelfx y earshot sin errores de sincronización.
---

# Estrategia Maestra — Antigravity Motion Graphics Studio

Esta es la **guía orquestadora obligatoria** para producir cualquier video en `d:\1\MOTION GRAPHY`. Cualquier IA (incluyendo modelos económicos) debe seguir **este orden exacto** y activar cada habilidad en la fase correspondiente.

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
| **1** | `narracion_tts` | `.agents/skills/narracion_tts/SKILL.md` | Redactar `.tts` en español (cláusulas 10–15 palabras, fonética limpia, voz según género: `Fenrir`/`Puck` comercial/tech, `Charon`/`Kore` clases/facultad) y sintetizar con `scripts/pregenerate_natural_audios.js`. |
| **2** | **Sync por Palabra (`faster-whisper`)** | `scripts/transcribe_word_timestamps.py` | **OBLIGATORIO.** Transcribir cada WAV con timestamps **por palabra** (`word_timestamps.json` + `word_timestamps_guia.txt`). **PROHIBIDO estimar tiempos a ojo o usar solo silencios RMS.** |
| **3** | `google-flow-hybrid` | `.agents/skills/google-flow-hybrid/SKILL.md` | Decidir qué escenas usan fondos reales/ilustrados o props con **fondo verde (`#00FF00`)** de Google Flow (recortados con `scripts/remove_greenscreen.py`) y qué escenas usan UI/código vectorial puro. |
| **4** | `lemo-opuscar` + `motion-design` | `skills/lemo-opuscar/` + `.agents/skills/motion-design/SKILL.md` | Definir dirección de arte (100 estilos en `lemo-opuscar/styles`), paleta, tipografía y curvas de física LottieFiles (`expo.out`, `back.out`, 3 capas de movimiento). |
| **5** | `hyperframes` + `hyperframes-registry` + `pixelfx` | `.agents/skills/hyperframes/` + `skills/pixelfx/` | Construir sub-composiciones (`compositions/scene_XX.html`) + `index.html` (con fallback `Canvas Vivo` para `localhost:3100`) + `project.json`. |
| **6** | `earshot` | `.agents/skills/earshot/SKILL.md` | Generar SFX locales en CPU (`earshot make --spec ... --format wav`) y colocarlos exactamente en `t_palabra - peak_s` con volumen ducked (`0.32–0.50` bajo voz). |
| **7** | **QA Visual + Render** | `hyperframes-cli` | Correr `npx.cmd hyperframes check`, capturar `snapshot`, inspeccionar `contact-sheet.jpg`, corregir cualquier fallo y renderizar `renders/<slug>.mp4`. |
| **8** | `video-to-presentation` | `.agents/skills/video-to-presentation/SKILL.md` | Transformar el proyecto en **Web Deck GSAP portátil** (`presentacion.html` + `.zip` sin Node) o **Google Slides / PowerPoint (`.pptx`)** sin narrador. |

---

## 2. Regla Anti-Desincronización (CRÍTICA)

Nunca coloques animaciones ni SFX adivinando segundos. Seguí siempre estos 3 pasos:
1. Sintetizar el audio de las escenas:
   ```powershell
   node scripts/pregenerate_natural_audios.js --tts scripts_tts/<slug>.tts --voice Charon --tail 0.45
   ```
2. Ejecutar el transcriptor local por palabra (`faster-whisper` en CPU):
   ```powershell
   & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/<slug>/timeline.json
   ```
3. Leer `projects/<slug>/word_timestamps_guia.txt` (y `word_timestamps.json` para palabras puntuales). Cada entrada visual de GSAP (`tl.fromTo(..., t)`) y cada SFX (`data-start="t - peak_s"`) **debe tomar el segundo exacto `start` de la palabra disparadora** (sumando `0.2s` solo en Escena 1 si `voice_01.wav` arranca en `data-start="0.2"`).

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

1. **[Guion + Voz]** Crear `.tts` fluido y coherente según `narracion_tts` (nunca telegráfico; elegir voz acorde al público: `Aoede`/`Zephyr` estética/lifestyle, `Fenrir`/`Puck` tech/comercial, `Charon`/`Kore` facultad/clases) → sintetizar con `pregenerate_natural_audios.js`.
2. **[Sync Exacto]** Correr `scripts/transcribe_word_timestamps.py` → revisar `word_timestamps_guia.txt` y `word_timestamps.json`.
3. **[Recursos Híbridos — Cero Imágenes Genéricas]** Seguir `google-flow-hybrid`:
   - Estructurar siempre imágenes **narrativas y concretas** (*Problema real → Solución/Aplicación → Resultado / Antes y Después*, o entornos específicos del tema; nunca stock genérico ni solo renders abstractos).
   - El `.txt` en `Recursos provisorios/Promt imagenes/` debe contener **únicamente los prompts limpios para copiar y pegar en Google Flow** (toda explicación al usuario va por chat).
   - Para props con zonas blancas/grises o detalles finos (incluso sobre fondo verde), preferir `scripts/remove_bg_ai.py` (`rembg`) + `ffmpeg -vf despill=green` (o `remove_greenscreen.py` con `--similarity 0.12`).
4. **[Audio SFX]** Generar kit nivelado en CPU con `.venv\Scripts\earshot.exe make --spec ... --format wav`.
5. **[Escenas + Index]** Construir `compositions/*.html` clavadas a `word_timestamps.json` + `index.html` (con fallback `Canvas Vivo`) + `project.json`.
6. **[QA Visual + Render]** `npx.cmd hyperframes check` → `npx.cmd hyperframes snapshot` → inspeccionar `contact-sheet.jpg` (verificar que no haya texto cortado, que recortes sean limpios, que no haya props superpuestos en etapas intermedias y que sliders *Antes/Después* tengan `ANTES` a la izquierda y `DESPUÉS` a la derecha) → `npx.cmd hyperframes render -o renders/<slug>.mp4`.

---

## 5. Lecciones de Oro de Producción (Chroma, GSAP y Composición)

1. **Props aislados en Chroma (`#00FF00`) > Fondos rígidos con sujetos:** Nunca dependas de un fondo donde el texto o las tarjetas terminen tapando al sujeto importante. Usá los fondos solo como atmósfera oscurecida, y generá **props aislados en fondo verde `#00FF00`** (o azul `#0000FF` si el objeto es verde, recortando con `ffmpeg colorkey=0x0000FF` + `despill=blue` para no teñir el objeto) para posicionarlos y animarlos libremente en su propia zona despejada.
2. **Respaldo visual por cada ítem clave:** En enumeraciones (focos de riesgo, medidas de seguridad, etapas de ingeniería), mostrale al espectador el **prop recortado exacto** de cada ítem al momento en que la voz lo nombra, en lugar de dejar texto solo o marcadores genéricos sobre el fondo.
3. **Sincronía 1:1 entre Fórmulas, Matrices y Rankings:** Si hay una matriz (`5×5`) y un ranking de barras, iluminá cada celda de la matriz exactamente cuando entra su barra correspondiente y explicá la fórmula (`R = P × C`) con sus escalas.
4. **GSAP `immediateRender: false` obligatorio al ocultar props:** Cuando un prop reemplaza a otro (`tl.fromTo(prev, { opacity: 1 }, { opacity: 0 }, t)`), agregá **siempre `immediateRender: false`**. Sin eso, GSAP aplica `opacity: 1` desde `t = 0` y se superponen dos props en pantalla.
5. **Contrato estricto de `<template>` y aislamiento CSS:** Cada `compositions/scene_XX.html` debe empezar directo con `<template>` (sin `<!doctype html>`/`<body>`), incluir `data-composition-id`, `data-width="1920"` y `data-height="1080"` en `#root`, **prefijar sus reglas CSS con `#root `** (para que `.safe` o `.heading` de una escena no pise a otra), animar `x`/`y` en lugar de `left`/`top`, y nunca usar `transition:` CSS.
