---
name: notebook-doodle-2d
description: Producción 100% 2D estilo Notebook Doodle Editorial / Sketchnote prolijo en cuaderno cuadriculado (cero 3D/WebGL, ultra rápido en CPU). Combina hoja con espiral, monigotes y mini robots SVG articulados, tarjetas y utilería vectorial de marcador limpio sin temblor ni distorsión de texto (cero line boil sobre texto, esquinas redondeadas, sombras editoriales suaves y patrones hatch ordenados), sellos con rebote, escape híbrido mix-blend-mode multiply, creación completa de voz TTS neuronal (Google AI Studio) + subtítulos Whisper + SFX earshot, delegación a chatbots externos con lectura de arquitectura en GitHub y entrega en paquete .rar/.zip + preprocesado local en 1 comando.
---

# Notebook Doodle 2D — Animación Editorial en Cuaderno (Prolija · Cero 3D · Ultra Rápida)

Usa esta habilidad cuando el usuario pida videos explicativos, Reels/TikTok/Shorts (`720×1280` 9:16) o clases horizontales (`1280×720` 16:9) con estética de **cuaderno cuadriculado prolijo y editorial**: espiral metálico, línea roja de margen, monigotes expresivos, mini robots, tarjetas limpias con bordes de marcador redondeados y sombras suaves, sellos con rebote (`GRATIS`, `PRO`, `REGLA DE ORO`), libros/manuales, cofres, candados, flechas auto-dibujables y destellos, **sin usar Three.js ni WebGL** y **sin filtros que deformen ni hagan temblar el texto**.

---

## 0. Estética Editorial Prolija (OBLIGATORIA — Anti-Temblor y Anti-Garabato)

1. **PROHIBIDO hacer temblar el texto, los números o los puntos:** `boilScale: 0` es obligatorio por defecto. **NUNCA** apliques `feTurbulence` / `feDisplacementMap` (`boilFilterId`) sobre el `<svg>` principal ni sobre textos o diagramas; la vida viene del movimiento de personajes, aparición fluida, flechas auto-dibujables, sellos con rebote y cámara 2D, no de deformar letras.
2. **Trazo vectorial de marcador limpio > garabatos chuecos de `rough.js`:** para tarjetas, tablas, monitores, routers, paneles y badges usar siempre `DoodleLib.drawCard(...)` o `<rect rx="10..16">` con trazo limpio (`2.6px–3.6px`), sombra editorial suave (`rgba(15, 23, 42, 0.11)`) y relleno diagonal ordenado con `hatch: "blue" | "orange" | "green" | "red" | "yellow"` (o `<pattern>` con ID único por escena). **PROHIBIDO** usar `rc.rectangle(..., { roughness: 1.3 })` con doble línea superpuesta en tarjetas/tablas.
3. **Patrones SVG con ID único por escena:** si creás `<pattern>` o `<defs>` en `custom_props.js`, generá siempre un prefijo único por SVG (`let patSeq = 0; const pfx = "p" + (++patSeq) + "-";`) para que una escena oculta no secuestre el `url(#...)` de otra escena.
4. **Tipografía 100% nítida y bundled en HyperFrames:** usar exclusivamente `"Nunito"`, `"Inter"`, `"Archivo Black"` y `"Space Mono"` (con `<link>` a Google Fonts en `index.html`). **PROHIBIDO** `"Comic Sans MS"`, `"Segoe Print"` o `"Bradley Hand"` (generan error `font_family_without_font_face` en `hyperframes check`).
5. **Subtítulos despejados en 16:9 y 9:16:** en `1280×720`, mantener todo el contenido gráfico por encima de `y = 585px` (los subtítulos sticker viven abajo en `bottom: 16px`, `font-size: 27px`). En `720×1280`, respetar `left >= 82px`, `right <= 615px`, `bottom <= 1020px`.

---

## 1. Arquitectura Modular 2D (Cero Clases Modo Dios · Ahorro ~70% de Tokens)

El motor 2D vive una sola vez en `shared/notebook-doodle/` y el preprocesador lo inyecta automáticamente. La IA (local o chatbot externo) solo crea lo específico del tema:

```text
shared/notebook-doodle/              # Reutilizado en todos los proyectos (NO reescribir)
├── rough.min.js                     # Rough.js 4.6.6 UMD local (excluido por StaticGuard)
├── paper.js                         # PaperLib: cuaderno cuadriculado, espiral, margen, line boil 6fps, cámara 2D
├── doodle.js                        # DoodleLib: Rough.js determinista (seed entero), cajas, sellos, libros, cofres, candados, flechas, multiply ink
├── character2d.js                   # Char2DLib: monigotes (casco/corona/birrete/lentes) + mini robot articulados
└── captions_overlay.html            # Subtítulos sticker 2D sincronizados (auto-adaptable a 9:16 y 16:9)

projects/<slug>/                     # Lo único que crea la IA (local o chatbot externo)
├── project.json                     # Metadatos (720x1280 9:16 o 1280x720 16:9 @ 24fps + voz TTS y estilo)
├── hyperframes.json                 # Config estándar
├── script.tts                       # Guion narrado con creacion-conectores + narracion_tts (fonética española)
├── sfx_spec.json                    # (Opcional) Recetas earshot (trazo marcador, golpe sello, pop, destello)
├── index.html                       # Orquestador + cargador secuencial Canvas Vivo (localhost:3100)
├── compositions/
│   ├── lib/
│   │   └── custom_props.js          # (Opcional) Props 2D extra específicos del tema
│   └── scene_01..NN.html            # Escenas 2D cortas (~70-130 líneas c/u) con /* @SYNC: "palabra" */
├── assets/
│   └── ink/                         # (Opcional) Ilustraciones tinta negra sobre blanco (Google Flow)
└── README_RUNBOOK.txt               # Comandos exactos PowerShell 5.1 para voz, QA, Canvas Vivo y render
```

---

## 2. API Lista para Usar (`PaperLib`, `DoodleLib`, `Char2DLib`)

Cada escena `compositions/scene_XX.html` carga en orden:
```html
<script src="assets/vendor/rough.min.js"></script>
<script src="compositions/lib/paper.js"></script>
<script src="compositions/lib/doodle.js"></script>
<script src="compositions/lib/character2d.js"></script>
```

### `window.PaperLib` (`compositions/lib/paper.js`)
- `mountNotebookPaper(rootEl, { width, height, gridSize, paperColor, gridColor, marginColor, spiral: true, boilScale: 0 })` → devuelve `{ bgLayer, filterId, turbEl }`. Mantener `boilScale: 0` para máxima nitidez.
- `applyCamera2D(stageEl, keyframes, t)` → cámara 2D seek-safe `{ t, x, y, scale, rot }`. Mantener títulos fijos y subtítulos fuera de `stageEl`.
- `getSafeBox(width, height)` → devuelve el área segura sin espiral, sin botones de Reels/TikTok a la derecha y sin pisar subtítulos abajo.

### `window.DoodleLib` (`compositions/lib/doodle.js`)
- `createStageSvg(stageEl, width, height, {})` → crea el `<svg>` nítido (sin filtro de distorsión).
- **Todas las primitivas aceptan firma posicional u objeto `{ x, y, ... }`** y son 100% limpias/prolijas por defecto:
  - `drawCard(svg, { x, y, w, h, rx: 12, fill, stroke, strokeWidth: 3, shadow: true, dash, hatch: "blue"|"orange"|"green"|"red"|"yellow" })` (tarjeta editorial limpia; preferida para paneles, tablas y badges)
  - `drawBox(svg, ...)` / `drawCircle(svg, ...)` (trazo vectorial limpio por defecto; solo usa Rough.js si se pasa `rough: true`)
  - `drawArrow(svg, { x1, y1, x2, y2, color, strokeWidth, curve, headSize })`
  - `drawStamp(svg, { x, y, text: "GRATIS", color, rot, fontSize })` (doble borde limpio auto-ajustado al largo del texto + sombra suave)
  - `drawSparkles(svg, { x, y, r, color })` o `drawSparkles(svg, [{ x, y, size, dot }], color)`
  - `drawHighlight(svg, { x, y, w, h, color })` (resaltador redondeado limpio)
  - `drawBadgeCheck(svg, { x, y, r, color })`
  - `drawOpenBook(svg, x, y, w, h, { title, accent })`
  - `drawChest(svg, x, y, w, h, { label, accent, labelColor })`
  - `drawPadlock(svg, x, y, { color, open, scale })`
  - `drawSpeechBubble(svg, { x, y, w, h, text: "Línea 1\nLínea 2", stroke, fill, tail: "bottom-left" | "bottom-right" })`
  - `ensureHatchPatterns(svg)` → devuelve prefijo único de patrones diagonales limpios (`blue`, `orange`, `green`, `red`, `yellow`) sin colisión entre escenas.
- **Escape Híbrido 2D (para dibujos complejos que no conviene codificar en SVG):**
  - `mountInkImage(stageEl, "assets/ink/objeto.png", { x, y, width, rot })` → usa `mix-blend-mode: multiply` para que el fondo blanco de una imagen de tinta negra desaparezca automáticamente sobre la cuadrícula del cuaderno (sin recorte ni chroma).
- **Animaciones GSAP seek-safe (`immediateRender: false` y respetando `.nb-anim-inner` para no pisar `translate` SVG):**
  - `prepDrawOn(groupEl)` (llamar UNA sola vez al inicializar, nunca en `onUpdate`) + `animDrawOn(tl, groupEl, t, dur)`
  - `animPopIn(tl, el, t, dur)`
  - `animStampSlam(tl, el, t, finalRot)`
  - `animHide(tl, el, t, dur)`

### `window.Char2DLib` (`compositions/lib/character2d.js`)
- `createStickFigure(svg, { x, y, scale, accent, hat: "hardhat" | "crown" | "grad" | "none", glasses: false })`
- `createMiniRobot(svg, { x, y, scale, accent: "#2563eb", screenBg: "#bfdbfe" })`
- `setExpression(charObj, "normal" | "happy" | "wow" | "think" | "sad" | "talk")`
- `setLook(charObj, dx, dy)` (pupilas mirando al objeto activo en pantalla)
- `applyPose(charObj, t, "idle" | "wave" | "pointR" | "celebrate" | "talk", phase)` → animación continua 100% determinista desde `t`.

---

## 3. Creación de Voz TTS + Subtítulos Whisper + SFX (Integrado en la Habilidad)

Esta habilidad **incluye todo el flujo de creación de voz neuronal en español** (Google AI Studio TTS con caché MD5 en `audio_cache/`), sincronización palabra por palabra (`faster-whisper`) y diseño sonoro (`earshot`).

### 3.1 Selección de Voz y Estilo Actoral (`project.json`)
Elegí la voz según el género del video:

| Género | Formato | Voz recomendada | `style` sugerido |
| :--- | :---: | :---: | :--- |
| **Reels / TikTok / Tech ágil** | `720×1280` | **`Puck`** o **`Fenrir`** | `"Lee en español neutro latinoamericano con ritmo ágil, cercano, entusiasta y directo, marcando con energía cada beneficio clave"` |
| **Explicativo / Tutorial / Facultad** | `1280×720` o `720×1280` | **`Charon`** o **`Kore`** | `"Lee en español neutro latinoamericano como divulgador claro y didáctico, con pausas breves entre cada cambio visual y énfasis natural"` |
| **Lifestyle / Estética / Historias** | `720×1280` | **`Aoede`** o **`Zephyr`** | `"Lee en español neutro latinoamericano con voz cálida, natural y cercana, sonriendo al enfatizar los puntos clave"` |

### 3.2 Reglas Obligatorias del Guion `script.tts`
Aplicar siempre `creacion-conectores` + `narracion_tts`:
1. Cada escena lleva su ancla exacta: `<!-- SCENE:scene_01_gancho -->` seguida de un título natural al oído (`### Cómo empezar gratis en inteligencia artificial`).
2. **Cero saludos** (`Hola`, `Bienvenidos`) y cero frases meta (`En este video veremos`).
3. **Contexto y conectores causales obligatorios:** definir cada término nuevo en 1 línea + analogía breve + unir ideas con conectores (`por eso`, `en consecuencia`, `ahora bien`).
4. **Fonética 100% española:** números en palabras (`veinticuatro`, `cien`), sin `/`, sin símbolos ni markdown, siglas deletreadas (`i a`, `a pe i`, `ese ve ge`, `te ce pe`, `i pe`).
5. **Cláusulas respirables de 10–15 palabras** separadas por comas y puntos.

### 3.3 Comandos para Crear la Voz (Solo Voz o Pipeline Completo)
```powershell
# A) Preprocesado + CREACIÓN DE VOZ + Whisper + subtítulos + @SYNC + SFX (todo en 1 comando)
node scripts/prepare_notebook_project.js --project <slug> --run-all

# B) Cambiar de voz al vuelo y regenerar audios + sync
node scripts/prepare_notebook_project.js --project <slug> --voice Puck --run-all

# C) Crear/regenerar SOLO la voz y sincronizar timestamps (sin tocar SFX)
node scripts/prepare_notebook_project.js --project <slug> --voice-only
```

---

## 4. Delegación a Chatbots Externos (Arquitectura GitHub + Entrega en `.rar`)

Para ahorrar tokens del agente local, podés delegar el guion, `project.json`, `sfx_spec.json`, `index.html` y todas las escenas 2D a un chatbot externo (**Gemini Web / Gems / Claude / ChatGPT**) usando la plantilla lista para copiar en:
- [references/external-chatbot-prompt.md](references/external-chatbot-prompt.md)

### Cómo instruir al chatbot externo para leer la arquitectura de GitHub
El prompt ya incluye las URLs exactas del repositorio público **`JuanFullstack/motion-graphic`** para que el chatbot entienda el estudio completo antes de escribir una sola línea:
1. **Mapa completo del repositorio (árbol de carpetas en JSON):**
   `https://api.github.com/repos/JuanFullstack/motion-graphic/git/trees/main?recursive=1`
2. **Índice para LLMs y catálogo de proyectos vivos:**
   `https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/llms.txt`
3. **Contrato público de handoff, TTS y HyperFrames:**
   `https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/PUBLIC_CONTEXT.md`
4. **Reglas de esta habilidad + narración + conectores:**
   - `https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/notebook-doodle-2d/SKILL.md`
   - `https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/creacion-conectores/SKILL.md`
   - `https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/narracion_tts/SKILL.md`
5. **Código real del runtime 2D (para conocer firmas exactas sin inventar funciones):**
   - `https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/shared/notebook-doodle/paper.js`
   - `https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/shared/notebook-doodle/doodle.js`
   - `https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/shared/notebook-doodle/character2d.js`
6. **Plan B sin navegación web:** si el chatbot no puede abrir URLs externas, adjuntar `PUBLIC_CONTEXT.md` + este `SKILL.md` (o usar el contrato inline incluido en `external-chatbot-prompt.md`).

### Contrato de Entrega del Chatbot Externo (`.rar`)
- **PROHIBIDO** volcar el código de los archivos en texto plano dentro del chat.
- Debe entregar **un único archivo descargable `<slug>.rar`** (o `<slug>.zip` solo si su entorno no tiene `rar`, avisándolo) con estructura `projects/<slug>/...` lista para descomprimir en `d:\1\MOTION GRAPHY\`.

---

## 5. Reglas Técnicas Críticas (Cero Errores en `hyperframes check` y Canvas Vivo)

1. **Exclusión de `StaticGuard`:** `rough.min.js` va en `assets/vendor/rough.min.js` (el sufijo `.min.js` evita falsos positivos). Todo código propio en `compositions/` debe ser 100% determinista (**PROHIBIDO** `Math.random()`, `Date.now()`, `requestAnimationFrame`, `setTimeout`, `repeat: -1`).
2. **Tiempo local estricto:** **PROHIBIDO** escuchar `window.addEventListener("hf-seek")` en subcomposiciones. Conducir `renderAt(tl.time())` únicamente desde `onUpdate` del timeline `tl` registrado en `window.__timelines[compId] = tl`.
3. **Estados ocultos iniciales:** usar `gsap.set(el, { autoAlpha: 0 })` **fuera** del timeline (nunca `tl.set(..., 0)`) y `immediateRender: false` en todo `tl.fromTo(...)` que oculte o reemplace elementos.
4. **Lectura DOM fuera de `onUpdate`:** llamar `DoodleLib.prepDrawOn(el)` una sola vez al inicializar la escena, nunca `getTotalLength()` dentro de `onUpdate`.
5. **Aislamiento CSS y metadatos de escena:** cada escena empieza directo con `<template>`, prefija todas sus reglas con `#root ` e incluye `data-composition-id`, `data-start="0"`, `data-duration`, `data-width` y `data-height` en `#root` (y `<div class="stage" data-layout-allow-overflow>`).
6. **Zonas seguras y `frame 0` con contenido:** en `720×1280` respetar `PaperLib.getSafeBox(720, 1280)`; en `1280×720` mantener todo arriba de `y = 585px`. Mostrar el título/encuadre principal ya visible en `t = 0` de la escena 1 (evita `first_frame_empty`) y extender `tl.to({}, { duration: DUR }, 0)` para cubrir la duración completa de la escena.
7. **Sin `preload="none"` en `<audio>`**, `sfx_spec.json` con `{ "sounds": [...] }` (SIN clave `"format"` dentro del JSON) y cargador secuencial `loadScriptSeq` en `index.html` con Google Fonts (`Archivo Black`, `Inter`, `Nunito`, `Space Mono`).
8. **Sincronía exacta (`/* @SYNC */`):** declarar `const T_SELLO = /* @SYNC: "gratis" */ 4.2;` para que `prepare_notebook_project.js` reemplace automáticamente el segundo real desde Whisper.

---

## 6. Runbook Local Completo (PowerShell 5.1 · CPU Protegida)

Tras descomprimir `<slug>.rar` en `d:\1\MOTION GRAPHY\` (o crear el proyecto localmente):

```powershell
# 0. Asegurar FFmpeg en PATH
$ffBin = "C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin"
$env:PATH = "$ffBin;$env:PATH"

# 1. Preprocesado completo: inyecta runtime 2D + crea voz TTS + Whisper + captions + @SYNC + earshot SFX
node scripts/prepare_notebook_project.js --project <slug> --run-all

# 2. QA técnico y snapshots de verificación (rápido, sin renderizar MP4)
npx.cmd hyperframes check projects/<slug> --json
npx.cmd hyperframes snapshot projects/<slug> --at 2,8,15,22 --json

# 3. Ver en vivo SIN renderizar (http://localhost:3100/ -> Canvas Vivo)
node api/server.js

# 4. Render final seguro (24 fps, sin saturar CPU; 2D SVG renderiza mucho más rápido que 3D)
npx.cmd hyperframes render projects/<slug> --workers 1 --fps 24 --quality standard -o renders/<slug>.mp4
```

---

## 7. Paleta y Kit SFX Recomendado (`sfx_spec.json`)

- **Paleta recomendada (alto contraste editorial sobre papel):**
  - Papel: `#f9fbff` · Cuadrícula: `#dbeafe` · Margen: `#f87171`
  - Tinta principal: `#111827` (contorno `3.5px–5px`)
  - Acento 1 (eléctrico): `#2563eb` (sellos, destellos, subtítulo activo, candado)
  - Acento 2 (cálido): `#f97316` o `#facc15` (casco, resaltador, alerta)
- **Receta base `sfx_spec.json` (generada en CPU por `earshot`):**
  - `stamp_hit`: golpe seco de sello sobre papel (`card_thump` / `impact` suave, volumen `0.45`)
  - `pop_in`: burbuja/pop corto para aparición de personaje u objeto (`ui_tick` / `pop`, volumen `0.42`)
  - `sparkle_chime`: brillo corto al marcar tilde o logro (`shine_accent`, volumen `0.38`)
  - `page_whoosh`: transición suave entre escenas (`whoosh_cut`, volumen `0.36`)
