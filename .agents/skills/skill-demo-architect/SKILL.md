---
name: skill-demo-architect
description: Estándar obligatorio para diseñar, construir y validar demos de habilidades y herramientas instaladas en Motion Graphy Studio (skill_demo_XX). Exige demostración visual real en vivo (80% de pantalla/tiempo usando las librerías reales como roughjs, katex, echarts, shiki, three, lucide, earshot, faster-whisper, rembg, python-pptx, lemo-opuscar, pixelfx), cero tarjetas PowerPoint, reglas estrictas de script.tts, HyperFrames + Canvas Vivo y entrega de a 1 demo por turno.
---

# Skill Demo Architect — Demostraciones Reales en Vivo (Motion Graphy Studio)

Usa esta habilidad cada vez que el usuario pida crear, rehacer o continuar una demo de habilidad o herramienta (`skill_demo_XX` / `tool_demo_XX`), o cuando pida generar el prompt estándar para una IA externa (ej. Gemini Work).

---

## REGLA NÚMERO 1 (EXCLUYENTE): DEMOSTRACIÓN REAL EN VIVO, NO EXPLICACIÓN EN TARJETAS

- **PROHIBIDO** hacer videos de diapositivas o tarjetas de texto que solo "cuentan" qué hace la habilidad.
- **El 80% de la pantalla y del tiempo debe mostrar la habilidad y sus herramientas instaladas FUNCIONANDO EN VIVO:**
  - **Movimiento / física (`product-launch-motion`):** botón mutando sin cortes a panel completo, cursor real haciendo click/drag con estela, resortes estirándose y odómetros girando.
  - **Cámara (`persistent-world-storytelling`):** un único mapa gigante continuo y la cámara viajando entre 3 altitudes (`Mundo → Región → Detalle`) con spotlight, más una vista real en `9:16` con sus zonas seguras marcadas.
  - **Audio (`sound-from-motion` / `audio-reactive-beats`):** objetos de distintos tamaños/posiciones disparando ondas, paneo estéreo izquierda/derecha en vivo y barras FFT latiendo cuadro a cuadro con el BPM.
  - **Código / diagrama / matemática (`math-explainer`, `network-motion`, `db-explainer`):** ecuación `katex` despejándose con colores, gráficas `echarts` animadas, trazos `roughjs` dibujándose a mano alzada en vivo, paquetes viajando por nodos `lucide`, árbol B+ dividiéndose o código `shiki` resaltando línea por línea.
  - **Herramientas instaladas obligatorias:** usar realmente las librerías de `package.json` (`roughjs`, `katex`, `echarts`, `shiki`, `three`, `lucide`) y herramientas de `.venv` / `scripts/` (`earshot`, `faster-whisper`, `rembg`, `python-pptx`, `lemo-opuscar`, `pixelfx`) cuando correspondan a la demo.
- La voz explica **lo que está ocurriendo en pantalla en ese instante exacto**, no teoría suelta. Si una escena parece una presentación de PowerPoint con cajas de texto, está mal y hay que rehacerla como demo visual viva.

---

## 1. Referencias del Proyecto

Antes de diseñar una demo, consultar:
- Contexto técnico: `PUBLIC_CONTEXT.md`
- Catálogo: `llms.txt`
- Orquestador: `.agents/skills/motion-graphics-studio/SKILL.md`
- Contexto y conectores: `.agents/skills/creacion-conectores/SKILL.md`
- Reglas `.tts`: `.agents/skills/narracion_tts/SKILL.md`
- Habilidad específica a demostrar: `.agents/skills/<SKILL_ID>/SKILL.md`
- Referencia de estructura y arranque desde `t=0`: `projects/skill_demo_01_camera_rig/` (`project.json`, `index.html`, `compositions/`).

---

## 2. Ritmo de Trabajo y Lista de Demos (`04` a `24`)

Construir **de a 1 habilidad por respuesta** (para mantener máxima calidad visual) cuando el usuario pida avanzar o diga *"seguí con la siguiente"*. No repetir `01`, `02` y `03` salvo que el usuario pida explícitamente rehacerlas.

- **04.** `product-launch-motion` (`skill_demo_04_product_launch`) — Demo viva "one shape never cut", resorte cerrado seek-safe, estiramiento edge-split, cursor con estela y odómetro.
- **05.** `persistent-world-storytelling` (`skill_demo_05_persistent_world`) — Demo viva viajando por 1 mapa continuo (Mundo / Región / Detalle) + zonas seguras `9:16` Reels/Shorts.
- **06.** `green-screen-ui-track` (`skill_demo_06_green_screen_track`) — Demo viva de pantalla verde `#00FF00` trackeada con proyección CSS `matrix3d` en dispositivo en movimiento.
- **07.** `sound-from-motion` (`skill_demo_07_sound_from_motion`) — Demo con `sound-sheet.mjs` y `sound-family.mjs` mostrando en vivo cómo tamaño, posición X/Y y easing generan pitch, paneo y contacto.
- **08.** `audio-reactive-beats` (`skill_demo_08_audio_beats`) — Demo con `extract-audio-data.py` y `beatgrid.mjs` animando barras FFT y cortes exactos al ritmo del BPM.
- **09.** `variety-audit` (`skill_demo_09_variety_audit`) — Demo comparativa en pantalla partida: video monótono vs video auditado aplicando distintas transiciones narrativas en vivo.
- **10.** `cut-silences-mistakes` (`skill_demo_10_cut_silences`) — Simulación visual viva de una forma de onda y subtítulos recortando silencios y tartamudeos en tiempo real.
- **11.** `motion-qa-checklist` (`skill_demo_11_motion_qa`) — Demo visual corrigiendo fallos amateur en vivo, llenado `75-88%`, `loop_check.py` y vista ajedrezada con canal alfa transparente.
- **12.** `math-explainer` (`skill_demo_12_math_explainer`) — Ecuación `katex` con colores por variable + gráfica `echarts` + trazos `roughjs` resolviéndose en vivo.
- **13.** `network-motion` (`skill_demo_13_network_motion`) — Topología viva con `lucide`, viaje de paquete, secuencia TCP/DNS y terminal `shiki` ejecutándose.
- **14.** `db-explainer` (`skill_demo_14_db_explainer`) — Árbol B+ dividiéndose / `EXPLAIN ANALYZE` / transacción ACID-MVCC animada en vivo.
- **15.** `google-flow-hybrid` (`skill_demo_15_flow_hybrid`) — Recorrido vivo con cámara, máscara spotlight y marcas `roughjs` sobre infografía + props `#00FF00` (si necesita imagen de Flow, entregar primero los prompts limpios para Flow).
- **16.** `video-to-presentation` (`skill_demo_16_video_to_pres`) — Demo mostrando la transformación de escenas a Web Deck GSAP interactivo y `.pptx` al clic.
- **17.** `slideshow` (`skill_demo_17_slideshow`) — Demo viva de presentación navegable con hotspots y notas de orador.
- **18.** `lemo-opuscar` (`skill_demo_18_lemo_opuscar`) — Transformación visual en vivo mostrando varios de sus 99 estilos cinematográficos sobre una misma escena.
- **19.** `pixelfx` (`skill_demo_19_pixelfx`) — Partículas, energía, clima y efectos estilizados corriendo en pantalla en tiempo real.
- **20.** `hyperframes-registry` (`skill_demo_20_registry`) — Ensamble en vivo de bloques/componentes listos (~450) de títulos, captions, shaders y gráficos.
- **21.** `reverse-any-video` + `style-sampling` (`skill_demo_21_reverse_style`) — Demo visual de reconstrucción cuadro por cuadro desde un video de referencia.
- **22.** `remotion-to-hyperframes` + `figma` (`skill_demo_22_port_figma`) — Demo visual portando código externo o frames de Figma a timeline GSAP.
- **23.** `earshot` + `real-sound` (`skill_demo_23_earshot_realsound`) — Demo mostrando síntesis de SFX en CPU y mezcla/nivelación sobre hitos visuales.
- **24.** `creacion-conectores` + `narracion_tts` (`skill_demo_24_narracion`) — Demo lado a lado de guion roto vs guion conectado sincronizado palabra por palabra con Whisper.

---

## 3. Reglas Técnicas Obligatorias

1. **`project.json`:**
   - `"section": "skills"`, `"isSkillDemo": true`, `"order": 104` en adelante (según número de demo), `"width": 1280`, `"height": 720`, `"fps": 24`, `"voice": "Puck"`.
2. **Guion `script.tts` (mínimo 1 minuto real, ~1.050 a 1.400 caracteres en 3 escenas):**
   - Cero saludos. Abrir DIRECTO con `"Esta habilidad es ideal para..."` y describir exactamente la demostración viva que el espectador está viendo en pantalla (`creacion-conectores` + `narracion_tts`).
   - Fonética 100% español: sin `/`, números en palabras y siglas deletreadas (`ce ese ese`, `ese ve ge`, `efe efe te`, `be pe eme`).
3. **HyperFrames + Canvas Vivo (`localhost:3100`):**
   - En `compositions/*.html`: empezar con `<template>`, `<script>` FUERA de `<div id="root">` (hijo directo de `<template>`), `document.querySelector(...)` con IDs únicos por escena (NUNCA `document.currentScript.closest("#root")`), CSS prefijado con `#root `, tipografía `>= 19px` (contraste `>= 4.5:1`), `immediateRender: false` en `fromTo` posteriores a `t=0`, título y acción visual visibles desde `t=0` en `scene_01`, y marcas `/* @SYNC: "palabra" */`.
   - En `index.html`: incluir fallback de `Canvas Vivo` removiendo `scriptEl.remove()` antes de `host.appendChild(innerRoot)` y SIN `preload="none"` en `<audio>`.

---

## 4. Pipeline de Ejecución Local y Entrega

- **En local (Antigravity):** escribir los archivos en `projects/<slug>/`, ejecutar en PowerShell 5.1:
  1. `node scripts/pregenerate_natural_audios.js --project <slug> --sync`
  2. `.venv\Scripts\python.exe scripts/transcribe_word_timestamps.py --project <slug>`
  3. `node scripts/sync_beats_from_whisper.js --project <slug>`
  4. SFX con `earshot` si aplica
  5. `npx hyperframes check` / `hyperframes snapshot`
- **Si se genera prompt/entrega para IA externa (ej. Gemini Work):** exigir entrega en único `<slug>.zip` (o `.rar`) listo para descomprimir en `d:\1\MOTION GRAPHY\` con `project.json`, `script.tts`, `index.html`, `compositions/scene_01..03.html` y `README_RUNBOOK.txt`.
