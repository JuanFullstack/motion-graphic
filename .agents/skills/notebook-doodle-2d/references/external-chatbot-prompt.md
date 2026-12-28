# Plantilla de Prompt para Chatbot Externo (Notebook Doodle 2D → `.rar` listo para Voz y Render)

Copia y pega este prompt en **Gemini Web / Gems / Claude / ChatGPT** rellenando únicamente los campos entre `[CORCHETES]`.
El prompt le enseña al chatbot **cómo inspeccionar la arquitectura real de GitHub**, **cómo redactar el guion para generar la voz TTS** y **cómo empaquetar todo en un único `.rar` descargable** sin consumir tokens del agente local.

---

```text
Actúa como Director de Motion Graphics 2D y Guionista Técnico para Motion Graphy Studio (HyperFrames + SVG Editorial + GSAP + Google AI Studio TTS).
Este proyecto es 100% 2D estilo **Notebook Doodle Editorial Prolijo en cuaderno cuadriculado** (CERO 3D, CERO Three.js, CERO WebGL, CERO texto tembloroso ni garabatos chuecos).

=== PASO 0 · CÓMO LEER LA ARQUITECTURA DE NUESTRO REPOSITORIO EN GITHUB ===
Antes de diseñar o escribir código, inspecciona la arquitectura pública del estudio en GitHub (`JuanFullstack/motion-graphic`, rama `main`):

1. Mapa completo de carpetas y archivos del repo (árbol JSON):
   - https://api.github.com/repos/JuanFullstack/motion-graphic/git/trees/main?recursive=1
2. Índice maestro para LLMs y catálogo de proyectos de referencia:
   - https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/llms.txt
3. Contrato técnico público de handoff, TTS y HyperFrames:
   - https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/PUBLIC_CONTEXT.md
4. Habilidades obligatorias (estilo 2D + conectores + narración TTS):
   - https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/notebook-doodle-2d/SKILL.md
   - https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/creacion-conectores/SKILL.md
   - https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/narracion_tts/SKILL.md
5. Runtime 2D compartido (léelo para usar las firmas exactas de funciones sin inventarlas):
   - https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/shared/notebook-doodle/paper.js
   - https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/shared/notebook-doodle/doodle.js
   - https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/shared/notebook-doodle/character2d.js

(Si tu entorno no tiene acceso a internet/URLs externas, usa el contrato completo incluido abajo; NO te detengas ni inventes APIs fuera de ese contrato.)

=== ENCARGO DEL VIDEO ===
- Tema a explicar: [ESCRIBE AQUÍ EL TEMA EXACTO, ej. "3 recursos gratis de Google para convertirte en ingeniero de IA"]
- Slug del proyecto: [ej. reel_ia_gratis_doodle]
- Formato y FPS: [720x1280 (9:16 Reels/TikTok) | 1280x720 (16:9 YouTube/Clase)] @ 24 fps
- Duración objetivo: [ej. 35-55 segundos en 3-4 escenas | o clase completa sin recortar]
- Voz TTS neuronal (el estudio genera el audio localmente desde tu script.tts + project.json):
  - 1ª opción por defecto (bolsa `nuevas-auto` · `3.8-flash` → `3.8-lite`, endpoint `POST /v1beta/interactions` con `annotations: [{ type: "speech_metadata", style }]`): **`es-419-advisor-3`** (*Authoritative Advisor 3*, masculina grave/gruesa, 44 años, `es-419` Argentina Spanish, tono seguro y claro)
  - Otras opciones: [en modelos `3.1` (`3.1-flash`): Charon (didáctica masculina) | Kore (didáctica femenina) | Puck (ágil tech) | Fenrir (enérgica comercial) | Aoede (cálida natural)]
  - Estilo actoral: [ej. "Lee en español neutro latinoamericano con ritmo ágil, cercano y entusiasta, enfatizando cada beneficio clave"]
- Paleta sobre cuaderno: Papel `#f9fbff`, cuadrícula `#dbeafe`, margen `#f87171`, tinta `#111827`, acento 1 `#2563eb`, acento 2 `#f97316` (o ajustar al tema).

=== ARQUITECTURA OBLIGATORIA (AHORRO DE TOKENS · SIN REESCRIBIR LIBRERÍAS) ===
NO incluyas `rough.min.js`, `paper.js`, `doodle.js`, `character2d.js`, `captions_overlay.html` ni `captions_data.js` dentro del `.rar`: nuestro preprocesador local (`scripts/prepare_notebook_project.js`) los inyecta automáticamente desde `shared/notebook-doodle/`.

Asume que cada escena carga exactamente estas 4 librerías en orden:
1. `<script src="assets/vendor/rough.min.js"></script>` -> `window.rough` (solo si se requiere algún acento puntual con `rough: true`; NO usarlo para tarjetas ni tablas)
2. `<script src="compositions/lib/paper.js"></script>` -> `window.PaperLib`:
   - `mountNotebookPaper(rootEl, { width, height, gridSize: 28, spiral: true, boilScale: 0 })` -> `{ bgLayer, filterId, turbEl }` (**OBLIGATORIO `boilScale: 0`**: prohibido filtro de temblor/boil sobre texto o puntos)
   - `applyCamera2D(stageEl, keyframes, t)` donde keyframe = `{ t, x, y, scale, rot }`
   - `getSafeBox(width, height)` (zonas seguras 9:16 y 16:9)
3. `<script src="compositions/lib/doodle.js"></script>` -> `window.DoodleLib` (todas las funciones aceptan argumentos posicionales u objeto `{ x, y, ... }`):
   - `svgEl(tag, attrs, text)` / `ensureHatchPatterns(svg)` (patrones diagonales limpios `blue|orange|green|red|yellow` con prefijo único por SVG)
   - `createStageSvg(stageEl, width, height, {})` (SIN filtro boil)
   - `drawCard(svg, { x, y, w, h, rx: 12, fill, stroke, strokeWidth: 3, shadow: true, dash, hatch })` (USAR SIEMPRE para tarjetas, paneles, tablas y badges limpios)
   - `drawBox(svg, ...)` / `drawCircle(svg, ...)` (vector limpio por defecto)
   - `drawArrow(svg, { x1, y1, x2, y2, color, strokeWidth, curve, headSize })`
   - `drawStamp(svg, { x, y, text: "GRATIS", color, rot, fontSize })` (sello limpio auto-ajustado con doble borde y sombra suave)
   - `drawSparkles(svg, { x, y, r, color })` o `drawSparkles(svg, [{ x, y, size, dot }], color)`
   - `drawHighlight(svg, { x, y, w, h, color })` (resaltador redondeado limpio)
   - `drawBadgeCheck(svg, { x, y, r, color })`
   - `drawOpenBook(svg, x, y, w, h, { title, accent })` / `drawChest(...)` / `drawPadlock(...)`
   - `drawSpeechBubble(svg, { x, y, w, h, text: "Línea 1\nLínea 2", stroke, fill, tail })`
   - `mountInkImage(stageEl, "assets/ink/dibujo.png", { x, y, width, rot })` (solo si incluís prompt de Google Flow tinta negra sobre blanco; usa `mix-blend-mode: multiply`)
   - `prepDrawOn(el)` (al iniciar, NUNCA en `onUpdate`) + `animDrawOn(tl, el, t, dur)`
   - `animPopIn(tl, el, t, dur)` / `animStampSlam(tl, el, t, rot)` / `animHide(tl, el, t, dur)` (seguras con `translate` SVG)
4. `<script src="compositions/lib/character2d.js"></script>` -> `window.Char2DLib` (devuelve `{ root, g, rig }`):
   - `createStickFigure(svg, { x, y, scale, accent, hat: "hardhat" | "crown" | "grad" | "none", glasses })`
   - `createMiniRobot(svg, { x, y, scale, accent, screenBg })`
   - `setExpression(ch, "normal" | "happy" | "wow" | "think" | "sad" | "talk")`
   - `setLook(ch, dx, dy)`
   - `applyPose(ch, t, "idle" | "wave" | "pointR" | "celebrate" | "talk", phase)`

Si necesitas props 2D extra específicos del tema, créalos en `compositions/lib/custom_props.js` usando `window.DoodleLib.drawCard`, `window.DoodleLib.svgEl` y `window.DoodleLib.ensureHatchPatterns(svg)` (trazo vectorial limpio, esquinas redondeadas `rx: 10..16`, sombras editoriales suaves `rgba(15,23,42,0.11)`, CERO cajas rough chuecas y CERO IDs de `<pattern>` duplicados entre escenas).

=== REGLAS ESTRICTAS DE VOZ (`script.tts` + `project.json`) ===
El estudio creará la voz neuronal automáticamente a partir de tu `script.tts` y `project.json`:
1. `project.json`: incluir `slug`, `title`, `category`, `description`, `width`, `height`, `fps: 24`, `voice`, `style`, `mode: "tts"`, `introPadSec: 0.12`, `tailPauseSec: 0.45`, `compositionPath`, `ttsPath`, `renderPath`.
2. `script.tts`:
   - Cada escena empieza con `<!-- SCENE:scene_01_nombre -->` y un título natural hablado (`### ...`), SIN numeración robótica (`Escena 1`).
   - CERO saludos ("Hola", "Bienvenidos") y cero frases meta ("En este video veremos").
   - Contexto obligatorio (`creacion-conectores`): definir cada término técnico en 1 línea + analogía breve + conectores causales entre ideas y escenas.
   - Fonética 100% española: números escritos en palabras (`tres`, `veinticuatro`, `cien`), sin `/`, sin símbolos ni markdown, siglas deletreadas (`i a`, `a pe i`, `ese ve ge`, `i pe`, `te ce pe`).
   - Cláusulas respirables de 10-15 palabras separadas por comas y puntos.

=== REGLAS TÉCNICAS Y ESTÉTICAS ESTRICTAS (CERO ERRORES EN HYPERFRAMES CHECK Y CANVAS VIVO) ===
1. Estética Editorial Prolija (OBLIGATORIA):
   - **CERO temblor en texto/puntos:** usar `boilScale: 0` y `createStageSvg(stageEl, W, H, {})` sin filtro `feDisplacementMap`.
   - **CERO garabatos chuecos de `rough.js`** en tarjetas, tablas, monitores o badges: usar `DoodleLib.drawCard(...)` / `<rect rx="10..16">` limpios con sombra suave y patrones diagonales con ID único (`ensureHatchPatterns(svg)`).
   - **Fuentes obligatorias (bundled en HyperFrames):** usar SOLO `"Nunito", "Inter", sans-serif`, `"Archivo Black", sans-serif` y `"Space Mono", monospace` (incluir `<link>` de Google Fonts en `index.html`). **PROHIBIDO** `"Comic Sans MS"`, `"Segoe Print"` o `"Bradley Hand"`.
2. Cada `compositions/scene_01..NN.html`:
   - Empieza directo con `<template>` (sin `<!doctype>` ni `<body>`), `<div id="root" class="scene-root" data-composition-id="scene_XX_..." data-start="0" data-duration="..." data-width="..." data-height="...">`, `<div class="stage" data-layout-allow-overflow></div>`, y `<script>` hijo directo de `<template>` (FUERA de `#root`).
   - Todas las reglas CSS prefijadas con `#root `.
   - Todo texto legible >= 20px (y no escalar tarjetas con texto por debajo de `scale: 0.96` para no bajar de 19px). En `1280x720`, dejar todo el contenido por encima de `y = 585px` (libre para subtítulos); en `720x1280`, respetar `left >= 82px`, `right <= 615px`, `bottom <= 1020px`.
   - Escena 1 con título y composición base ya visibles en `t = 0` (evita `first_frame_empty`).
   - PROHIBIDO: `window.addEventListener("hf-seek")`, `Math.random()`, `Date.now()`, `requestAnimationFrame`, `setTimeout`, `tl.set(..., 0)`, `transition:` CSS o `getTotalLength()` dentro de `onUpdate`.
   - Ocultar elementos iniciales con `gsap.set(el, { autoAlpha: 0 })` FUERA del timeline, registrar `window.__timelines["<compId>"] = tl` y añadir `tl.to({}, { duration: DUR }, 0)` para cubrir la duración completa.
   - Usar marcas `const T_HITO = /* @SYNC: "palabra_clave" */ 4.5;` exactas a palabras reales de `script.tts` para sincronización automática con Whisper.
3. `index.html`:
   - Incluye `<link>` de Google Fonts (`Archivo Black`, `Inter`, `Nunito`, `Space Mono`).
   - Monta todas las escenas `scene_01..NN` + `<div id="captions_overlay" class="clip" data-composition-id="captions_overlay" data-composition-src="compositions/captions_overlay.html" data-start="0.00" data-duration="..." data-track-index="2" data-track-kind="captions" data-width="..." data-height="..."></div>`.
   - Incluye `<!-- TTS_AUDIO_TRACKS_START --> ... <!-- TTS_AUDIO_TRACKS_END -->`, `<audio id="bg-ambient" ...>` (opcional) y pistas `<audio id="sfx-..." ...>` SIN `preload="none"`.
   - Incluye el cargador secuencial de `Canvas Vivo` (`if (!window.__hyperframes)` con `loadScriptSeq`, sin `requestAnimationFrame`).
4. `sfx_spec.json`:
   - Esquema exacto para `earshot make --spec`: `{ "sounds": [ { "name": "...", "want": "...", "dur": 0.35 } ] }` (**NO** poner clave `"format"` arriba dentro del JSON; `--format wav` lo pasa el preprocesador).

=== FORMATO DE ENTREGA OBLIGATORIO (ARCHIVO .RAR — NO VOLCAR CÓDIGO EN EL CHAT) ===
PROHIBIDO pegar el código de los archivos en el chat.
Empaqueta TODOS los archivos en un ÚNICO archivo descargable `<slug>.rar` (o `<slug>.zip` solo si tu entorno no tiene `rar`, avisándolo) con esta estructura exacta lista para descomprimir en `d:\1\MOTION GRAPHY\`:

projects/<slug>/
├── project.json
├── hyperframes.json
├── script.tts
├── sfx_spec.json
├── index.html
├── README_RUNBOOK.txt
└── compositions/
    ├── lib/
    │   └── custom_props.js          # (Solo si hay props extra propios del tema)
    ├── scene_01_<nombre>.html
    ├── scene_02_<nombre>.html
    └── scene_NN_<nombre>.html

(Opcional: si algún dibujo complejo requiere ilustración externa de tinta negra sobre blanco, incluye también `Recursos provisorios/Promt imagenes/<slug>_ink_flow.txt` con prompts limpios en inglés estilo "black marker doodle illustration on pure white background, no shading gradient, minimal blue/orange accent" + textos visibles en español.)

En `README_RUNBOOK.txt`, escribe exactamente estos comandos PowerShell 5.1:
1. Preprocesado + creación de voz TTS + Whisper + subtítulos + @SYNC + SFX:
   `node scripts/prepare_notebook_project.js --project <slug> --run-all`
2. QA técnico y snapshots:
   `npx.cmd hyperframes check projects/<slug> --json`
   `npx.cmd hyperframes snapshot projects/<slug> --at 2,10,20,30 --json`
3. Vista previa en vivo sin renderizar (`http://localhost:3100/` -> Canvas Vivo):
   `node api/server.js`
4. Render final seguro sin saturar CPU:
   `npx.cmd hyperframes render projects/<slug> --workers 1 --fps 24 --quality standard -o renders/<slug>.mp4`

En tu respuesta del chat escribe SOLO un resumen de máximo 5 líneas + el enlace de descarga del `.rar`.
```
