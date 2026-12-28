# Motion Graphy Studio — Contexto Técnico Público para Asistentes Externos

> **Propósito de este documento:** Permitir que cualquier chat externo (por ejemplo, **Gemini Web / Gems**, ChatGPT o Claude) entienda al 100% la arquitectura de `MOTION GRAPHY` y entregue el proyecto **listo para copiar, sintetizar audio y renderizar a MP4** con consumo mínimo de tokens en el agente local.
> **Nota de seguridad:** Este archivo no contiene claves de API ni rutas privadas. El agente local se encarga de la síntesis TTS, recorte PNG de assets y renderizado final con HyperFrames + FFmpeg.
> **Referencia de Audio Avanzado (`D:\1\AUDIO STUDIO`):** Para edición avanzada de audio (mastering `-16 LUFS`, cadenas `pedalboard`, audio espacial 3D, meditaciones, ajuste musical por compás o biblioteca maestra `assets/beds/` y `assets/sfx/`), utilizar el workspace dedicado **`D:\1\AUDIO STUDIO`** (`http://localhost:3200/player/`). En `MOTION GRAPHY` se mantiene solo la edición de audio necesaria para el montaje de video y el puente de importación desde `AUDIO STUDIO` (ver `docs/ARCHITECTURE.md`).

---

## 1. Arquitectura de Carpetas por Proyecto

Cada video vive en su propia carpeta dentro de `projects/<slug>/`:

```text
MOTION GRAPHY/
├── projects/
│   └── <slug>/
│       ├── project.json       # Metadatos, resolucion, voz y estilo actoral
│       ├── script.tts         # Guion narrado en fonetica espanola estricta
│       ├── index.html         # Composicion HyperFrames + GSAP determinista
│       ├── timeline.json      # Generado automaticamente tras sintetizar audio
│       └── assets/            # Imagenes PNG/JPG o clips de video locales (./assets/...)
├── audio_cache/               # Cache local MD5 (.mp3, .wav, .meta.json)
└── renders/                   # Videos exportados (<slug>.mp4)
```

---

## 2. Contrato de `project.json`

```json
{
  "slug": "mi_proyecto",
  "order": 1,
  "title": "Título visible en el Studio",
  "category": "Facultad · Redes | Facultad · Matemática | Publicidad · Producto | Publicidad · Antes y Después | Motion Graphics · 3D & Sprites | Video Overlays",
  "description": "Resumen corto de 1 línea.",
  "width": 1280,
  "height": 720,
  "fps": 24,
  "voice": "es-419-advisor-3",
  "ttsBucket": "nuevas-auto",
  "style": "Instrucción actoral en español neutro latinoamericano",
  "mode": "tts",
  "introPadSec": 0.08,
  "tailPauseSec": 0.25,
  "compositionPath": "projects/mi_proyecto/index.html",
  "ttsPath": "projects/mi_proyecto/script.tts",
  "renderPath": "renders/mi_proyecto.mp4"
}
```

### Selección Obligatoria de Voz y Estilo según Tipo de Video
* **Primera opción por defecto (Bolsas Nuevas `3.8`):**
  * `voice`: **`es-419-advisor-3`** (*Authoritative Advisor 3*, masculina grave/gruesa, 44 años, `es-419` Argentina Spanish, tono seguro y claro).
  * `ttsBucket`: **`nuevas-auto`** (cascada `gemini-3.8-flash-tts` → `gemini-3.8-flash-lite-tts` en cuota aparte; o fija en `3.8-flash` / `3.8-lite`). Endpoint: `POST /v1beta/interactions` con `annotations: [{ type: "speech_metadata", style }]`.
* **Respaldo en modelos `3.1` (`ttsBucket: "3.1-flash"` / `"viejas-auto"`):**
  * **Facultad / Redes / Matemática (`1280×720` @ `24 fps`):**
    * `voice`: **`Charon`** (serena/clara) o **`Kore`** (femenina docente clara).
    * `style`: `"Lee en español neutro latinoamericano con ritmo claro y didáctico, marcando cada concepto clave con énfasis natural"`
* **Publicidad / Reels (`720×1280`, `15–24s`):**
  * `voice`: **`Fenrir`** (masculina enérgica) o **`Puck`** (dinámica).
  * `style`: `"Lee en español neutro latinoamericano como locutor comercial de alto impacto: ritmo ágil, energía alta, tono vendedor y sin pausas largas"`
* **Motion Graphics 3D / Tech Showcase (`1280×720` o `720×1280`):**
  * `voice`: **`Puck`**.
  * `style`: `"Lee en español neutro latinoamericano como locutor de tecnología moderno: ritmo ágil, vibrante, entusiasta y directo"`

---

## 3. Reglas Estrictas del Guion `script.tts` (Integración Obligatoria con `creacion-conectores`)

> **REGLA OBLIGATORIA EN TODA NARRACIÓN:** Todo guion `.tts` (con o sin infografías) debe aplicar la habilidad `.agents/skills/creacion-conectores/SKILL.md`: **la información SIEMPRE debe tener contexto**, asumir cero conocimientos previos, rescatar términos técnicos al instante, usar analogías breves, unir cada idea y escena con **conectores causales fluidos** (nunca datos sueltos ni premisas fantasma) y anclar siempre tablas/diagramas antes de leerlos.
> **SI HAY IMAGEN O INFOGRAFÍA DE FLOW:** **Primero se analiza la imagen real generada**, luego se explica en contexto qué se ve en la lámina completa y **recién después** se redacta el `.tts` y el resto del proyecto.

Cada escena del video lleva su ancla `<!-- SCENE:scene_01 -->` y un encabezado `### Título natural` (el parser incluye el título al comienzo de la locución de esa escena).

1. **Sin saludos ni introducciones meta** (`¡Hola!`, `Bienvenidos`, `En este video veremos...`).
2. **Títulos naturales al oído:** Prohibido numeración robótica (`### Escena 1:`). Usar frases habladas reales (`### Cómo viaja el paquete entre routers`).
3. **Cláusulas respirables de 10–15 palabras:** Nunca encadenar oraciones largas sin coma (`,`) o punto seguido (`.`).
4. **Cero Markdown, emojis, símbolos o LaTeX crudo en el texto** (`*`, `` ` ``, `#` en el cuerpo, `$`, `/`, `=`, `->`, `%`).
5. **Números y siglas en fonética 100% española (Protocolo de 3 casos):**
   * **Caso 1 (Consonánticas / impronunciables):** Deletrear cada letra como palabra española real (sin guiones ni mayúsculas):
     * `HTML` -> `hache te eme ele` | `CSS` -> `ce ese ese` | `SVG` -> `ese ve ge`
     * `TCP` -> `te ce pe` | `UDP` -> `u de pe` | `IP` -> `i pe` | `DNS` -> `de ene ese`
     * `HTTP` -> `hache te te pe` | `NAT` -> `ene a te` | `TTL` -> `te te ele`
     * `FPS` -> `efe pe ese` | `MP4` -> `eme pe cuatro` | `3D` -> `tres de`
   * **Caso 2 (Híbridas):** `GPON` -> `gi pon`, `DSLAM` -> `de eslam`.
   * **Caso 3 (Acrónimos pronunciables):** Dejar como palabra corrida (`pixel`, `codec`, `pon`).
6. **Duración según género (NO recortar contenido educativo):**
   * **Publicidad / Reels comerciales breves:** **15 a 24 segundos totales** (~70–95 caracteres por escena en 3 escenas), salvo que el usuario pida otra duración.
   * **Explicativos / Facultad / Clases / Documentales:** **SIN LÍMITE FIJO DE DURACIÓN.** Pueden durar 2, 10, 15, 30 minutos o más, divididos en todas las escenas necesarias (por ejemplo 10, 15 o 25+ escenas en `compositions/scene_XX.html`) para cubrir el **100% del tema sin resumir ni recortar**. Mantener ritmo visual activo dentro de cada escena, sin pantallas estáticas largas.

---

## 4. Contrato Técnico de `index.html` (HyperFrames + GSAP)

Para que el video pase `hyperframes lint`, sincronice audio-driven timing automáticamente y anime sin errores:

### 4.1 Reglas Obligatorias del HTML/CSS/JS
1. **Viewport y `#root` (ESTÁNDAR OBLIGATORIO `720p @ 24fps` — PROHIBIDO `1080p` salvo pedido explícito):**
   * Horizontal 16:9: `width: 1280px; height: 720px;`
   * Vertical 9:16: `width: 720px; height: 1280px;`
   * Root obligatorio: `<div id="root" data-composition-id="main" data-start="0" data-duration="24" data-width="1280" data-height="720">`
2. **Escenas timed:**
   * Cada escena es `<section id="scene_01" class="clip scene" data-start="0" data-duration="8" data-track-index="0">`.
   * En el script JS, **actualizar SIEMPRE** `data-start` y `data-duration` de cada `#scene_0N` leyendo `window.__TTS_TIMELINE__.scenes` (si no se actualizan en el DOM, el runtime de HyperFrames oculta las escenas con los tiempos viejos).
3. **Marcadores obligatorios de sincronización (NO borrar):**
   * Dentro de `#root` al final:
     ```html
     <!-- TTS_AUDIO_TRACKS_START -->
     <!-- TTS_AUDIO_TRACKS_END -->
     ```
   * Antes del script principal de GSAP:
     ```html
     <!-- TTS_TIMELINE_DATA_START -->
     <script id="tts-timeline-data">
       window.__TTS_TIMELINE__ = { docSlug: "mi_proyecto", fps: 30, totalDurationSec: 24, scenes: [...] };
     </script>
     <!-- TTS_TIMELINE_DATA_END -->
     ```
4. **GSAP Determinista:**
   * `const tl = gsap.timeline({ paused: true });`
   * Registrar al final: `window.__timelines = window.__timelines || {}; window.__timelines["main"] = tl; tl.seek(0);`
   * **Prohibido** `Date.now()`, `Math.random()`, `fetch()`, `requestAnimationFrame` o timelines hijos pausados.
5. **Tipografía y Contraste:**
   * Todo texto legible debe medir **al menos `20px`** en `720p` (equivalente a `28px` en 1080p) para evitar alertas de legibilidad móvil.
   * **No depender de fuentes externas de CDN** (ej. evitar CSS remoto de KaTeX cuyas fuentes `.woff2` den 404 en local). Para matemática, usar HTML semántico (`<i>f</i>(<i>x</i>)`, `<sup>2</sup>`, `<sub>x</sub>`) + SVG, animando cada término `<span class="term">` **progresivamente en sincronía con la narración** (nunca mostrar ecuaciones completas estáticas desde `t=0`).
6. **Uso Inteligente de Google Flow (PROHIBIDOS FONDOS GENÉRICOS · PRIORIDAD A INFOGRAFÍAS EDITORIALES):**
   * **PROHIBIDO pedir imágenes genéricas de fondo:** nada de fondos decorativos de relleno, oficinas borrosas, salas de servidores vacías, maquetas isométricas oscuras con neblina sci-fi ni íconos 3D dorados/brillantes. Solo se piden ilustraciones de escena/fondo en casos muy específicos o cuando el usuario solicita explícitamente una **narrativa / historia** para animar (*Antes → Durante → Después*).
   * **Prioridad a Infografías Editoriales Interactivas (ahorro de tokens):** generar imágenes en Flow es gratis, mientras que programar bloques de información estáticos en HTML/CSS consume muchos tokens. Para contenido técnico/académico (Redes, Matemáticas, Posgrado en BD, Sistemas Operativos), priorizá pedir **infografías editoriales modulares** (cuadrícula limpia, degradados sutiles, tema claro colores pasteles, íconos elegantes, diagramas en capas, visualizaciones de datos) para que HyperFrames **interactúe sobre ellas**.
   * **Orden obligatorio con Infografías/Imágenes (`Imagen → Análisis → Estrategia de Marcado → .tts → Resto`):** nunca redactes el `.tts` antes de ver y analizar la imagen real generada. Primero explicá en contexto qué se ve en la imagen completa; si la imagen es muy completa con muchas partes, mapeá cada bloque y creá una **estrategia de marcado progresivo** (plano general → cámara pan/zoom + máscara *spotlight* + recuadros luminosos/círculos/flechas `roughjs` sincronizados a `/* @SYNC: "palabra" */`) para marcar en pantalla exactamente la parte de la que se está hablando.
   * **Idioma obligatorio del prompt de infografía:** instrucciones de diseño y composición en **INGLÉS**, pero exigiendo que **TODO el texto visible, títulos, tablas y etiquetas esté estrictamente en ESPAÑOL (con tildes y `ñ`)**.
   * **Props en Chroma Key (`#00FF00` / `#0000FF`):** solo cuando un objeto o personaje concreto necesite recortarse a PNG transparente (`./assets/*.png`) para animarse libremente.

### 4.2 Plantilla Mínima Válida de `index.html`

```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1280, height=720" />
    <title>Mi Proyecto</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.12.7/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1280px; height: 720px; overflow: hidden; background: #030712; color: #f8fafc; font-family: "Segoe UI", system-ui, sans-serif; }
      #root { position: relative; width: 1280px; height: 720px; overflow: hidden; }
      .scene { position: absolute; inset: 0; opacity: 0; visibility: hidden; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="24" data-width="1280" data-height="720">
      <section id="scene_01" class="clip scene" data-start="0" data-duration="8" data-track-index="0">...</section>
      <section id="scene_02" class="clip scene" data-start="8" data-duration="8" data-track-index="0">...</section>
      <section id="scene_03" class="clip scene" data-start="16" data-duration="8" data-track-index="0">...</section>
      <!-- TTS_AUDIO_TRACKS_START -->
      <!-- TTS_AUDIO_TRACKS_END -->
    </div>
    <!-- TTS_TIMELINE_DATA_START -->
    <script id="tts-timeline-data">
      window.__TTS_TIMELINE__ = {
        docSlug: "mi_proyecto",
        fps: 30,
        totalDurationSec: 24,
        scenes: [
          { index: 0, id: "scene_01", startSec: 0, endSec: 8, sceneDurationSec: 8 },
          { index: 1, id: "scene_02", startSec: 8, endSec: 16, sceneDurationSec: 8 },
          { index: 2, id: "scene_03", startSec: 16, endSec: 24, sceneDurationSec: 8 }
        ]
      };
    </script>
    <!-- TTS_TIMELINE_DATA_END -->
    <script>
      (function () {
        const data = window.__TTS_TIMELINE__;
        const totalDur = Math.max(1, Number(data.totalDurationSec) || 24);
        document.getElementById("root").setAttribute("data-duration", String(totalDur));
        const tl = gsap.timeline({ paused: true });
        (data.scenes || []).forEach((sc, idx) => {
          const el = document.getElementById("scene_0" + (idx + 1));
          if (!el) return;
          el.setAttribute("data-start", String(sc.startSec));
          el.setAttribute("data-duration", String(sc.sceneDurationSec));
          tl.set(el, { visibility: "visible" }, sc.startSec);
          tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.25 }, sc.startSec);
          // Animaciones proporcionales a sc.sceneDurationSec (beats de 0.3s-1.5s, nunca pantalla estatica)
          if (idx < data.scenes.length - 1) {
            tl.to(el, { opacity: 0, duration: 0.22 }, sc.endSec - 0.22);
            tl.set(el, { visibility: "hidden" }, sc.endSec);
          }
        });
        window.__timelines = window.__timelines || {};
        window.__timelines["main"] = tl;
        tl.seek(0);
      })();
    </script>
  </body>
</html>
```

---

## 5. Formato de Entrega Esperado del Chat Externo (Archivo `.RAR` — NO Volcar Código en el Chat)

> **REGLA OBLIGATORIA DE ENTREGA:** **PROHIBIDO** responder volcando todo el código (`index.html`, `scene_XX.html`, `script.tts`, `project.json`, prompts) en texto plano dentro del chat. Empaquetá **TODOS** los archivos terminados dentro de un **único archivo descargable `<slug>.rar`** (o `<slug>.zip` únicamente si tu entorno no tiene el binario `rar`, avisando brevemente) y en el chat escribí solo un resumen ultracorto (máximo 5 líneas) + el enlace de descarga.

Estructura exacta dentro de `<slug>.rar` (lista para descomprimir en la raíz del estudio):
1. **`Recursos provisorios/Promt imagenes/<slug>_google_flow.txt`**: Prompts limpios listos para copiar y pegar en Google Flow (instrucciones en inglés + todo texto visible en español para infografías). **Límite de Flow:** si superan 24 imágenes, dividir obligatoriamente en archivos de hasta 24 prompts (`_tanda_01.txt`, `_tanda_02.txt`, etc.).
2. **`projects/<slug>/project.json`**: Completo.
3. **`projects/<slug>/script.tts`**: Validado con fonética española y duración acorde al género.
4. **`projects/<slug>/index.html` + `projects/<slug>/compositions/scene_01.html ... scene_NN.html`**: Completos, autocontenidos, con marcas `/* @SYNC: "palabra" */ 0.0` y los marcadores `TTS_AUDIO_TRACKS` y `TTS_TIMELINE_DATA`.
5. **`README_RUNBOOK.txt`**: Especificación `earshot` (`sfx_spec.json`) y comandos PowerShell literales paso a paso.

Con esos archivos entregados, el flujo local ejecuta los **scripts oficiales de precarga, sincronización y render GPU** (protegiendo la CPU):
```powershell
# 1. Optimizar imágenes de Flow a 720p (si hay assets/beats o assets/bg)
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/optimize_assets.py --project <slug> --width 1280 --height 720
# 2. Precargar audios TTS (respeta slug/voice/style de project.json y genera assets/voice/voice_XX.wav)
node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --sync
# 3. Transcribir timestamps exactos palabra por palabra + sincronizar @SYNC en escenas e index.html
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/<slug>/timeline.json
node scripts/sync_beats_from_whisper.js --project <slug>
# 4. Renderizado GPU AMD (h264_amf, 720p @ 24fps, -threads 4, caché por escena) para videos con assets/beats/
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/render_fast_gpu.py --project <slug> --all --width 1280 --height 720 --fps 24 --threads 4 --encoder h264_amf
# (Alternativa solo para escenas con código interactivo complejo: npx.cmd hyperframes render projects/<slug> -o renders/<slug>.mp4 --fps 24 --quality standard --workers 1)
```
