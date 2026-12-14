# Plantilla de Prompt para Chatbot Externo (Diorama 3D Toon → `.rar` listo para Preprocesado)

Copia y pega este prompt en **Gemini Web / Gems / Claude / ChatGPT** (adjuntando opcionalmente `PUBLIC_CONTEXT.md` si el chatbot no lee URLs), rellenando únicamente los campos entre `[CORCHETES]`.

---

```text
Actúa como Director Técnico de Motion Graphics 3D para Motion Graphy Studio (HyperFrames + Three.js Toon + GSAP).
Lee primero el contexto público y reglas del estudio:
- https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/PUBLIC_CONTEXT.md
- https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/diorama-3d-toon/SKILL.md
- https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/creacion-conectores/SKILL.md
- https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/narracion_tts/SKILL.md

=== ENCARGO DEL VIDEO ===
- Tema a explicar: [ESCRIBE AQUÍ EL TEMA EXACTO, ej. "Cómo funciona DNS recursivo desde la casa hasta los servidores raíz"]
- Slug del proyecto: [ej. demo_dns_diorama]
- Formato: [1280x720 (16:9) | 720x1280 (9:16)] @ 24 fps
- Voz TTS: [Charon (didáctica masculina) | Kore (didáctica femenina) | Puck (ágil tech) | Fenrir (enérgica)]
- Cantidad de escenas: 4 escenas combinadas (Mundo exterior → Corte transversal → Detalle acción clave → Entrega y Regla de oro).

=== ARQUITECTURA OBLIGATORIA (SIN CLASES MODO DIOS · AHORRO DE TOKENS) ===
NO escribas ni incluyas `three.min.js`, `toon.js`, `character.js`, `camera_path.js`, `captions_overlay.html` ni `captions_data.js`: nuestro preprocesador local (`scripts/prepare_diorama_project.js`) los inyecta automáticamente desde `shared/diorama-toon/`.

Asume que cada escena carga exactamente estas librerías globales disponibles:
1. `window.THREE` (`assets/vendor/three.min.js`)
2. `window.ToonLib` (`compositions/lib/toon.js`):
   - `makeToonMaterial(colorHex)`
   - `addOutline(mesh, scaleFactor, outlineColor)`
   - `makeOutlinedMesh(geometry, colorHex, outlineScale, castShadow)`
   - `createDioramaBase(radius)`
3. `window.CharLib` (`compositions/lib/character.js`):
   - `createToonCharacter({ shirtColor, hairColor })` -> devuelve `THREE.Group` con `userData.rig = { torso, head, armL, armR, legL, legR }`
   - `setExpression(charGroup, "normal" | "blink" | "happy" | "wow" | "shout")`
4. `window.CamLib` (`compositions/lib/camera_path.js`):
   - `smoothstep(edge0, edge1, x)`, `lerp(a, b, alpha)`
   - `evalCamera(camera, keyframes, t)` donde cada keyframe es `{ t, pos: [x,y,z], look: [x,y,z] }`
   - `setupSceneRenderer(container, ({ scene, camera, renderer }) => { ... })`

=== REGLAS TÉCNICAS ESTRICTAS (CERO ERRORES EN HYPERFRAMES CHECK) ===
1. `script.tts`:
   - Cero saludos ("Hola", "Bienvenidos").
   - Títulos naturales al oído (`### ...`) con ancla `<!-- SCENE:scene_01_... -->`.
   - Contexto obligatorio (`creacion-conectores`): definir términos nuevos en 1 línea + analogía breve + conectores causales.
   - Fonética 100% española: números en palabras, sin `/`, sin símbolos ni markdown, siglas deletreadas (`i pe`, `a erre pe`, `de ene ese`, `te ce pe`).
   - Cláusulas respirables de 10-15 palabras.
2. Escenas `compositions/scene_01..04.html`:
   - Empiezan con `<template>`, `<script>` hijo directo de `<template>` (FUERA de `#root`).
   - `<div id="gl_stage" data-layout-allow-overflow></div>` para evitar warnings de canvas.
   - PROHIBIDO usar `window.addEventListener("hf-seek")`, `requestAnimationFrame`, `Math.random()`, `Date.now()`, `THREE.PCFSoftShadowMap` o `tl.set(..., 0)`.
   - Usar `gsap.set(...)` fuera del timeline para elementos ocultos iniciales y conducir `renderAt(tl.time())` dentro del `onUpdate` del timeline `tl` registrado en `window.__timelines["<compId>"] = tl`.
   - Colocar marcas `const T_HITO = /* @SYNC: "palabra_clave" */ 12.0;` para sincronizar animaciones con Whisper en local.
   - Todo texto HUD >= 20px y contraste WCAG AA >= 4.5:1.
3. `index.html`:
   - Monta las 4 escenas + `<div id="captions_overlay" class="clip" data-composition-id="captions_overlay" data-composition-src="compositions/captions_overlay.html" ... data-track-kind="captions">`.
   - Incluye marcadores `<!-- TTS_AUDIO_TRACKS_START --> ... <!-- TTS_AUDIO_TRACKS_END -->`, `<audio id="bg-ambient" ...>`, pistas SFX con `id` único (SIN `preload="none"`).
   - Incluye el cargador secuencial de `Canvas Vivo` (`if (!window.__hyperframes)` cargando `<script src>` en orden sin `requestAnimationFrame`).

=== FORMATO DE ENTREGA OBLIGATORIO (ARCHIVO .RAR — NO VOLCAR CÓDIGO EN EL CHAT) ===
PROHIBIDO pegar el código de los archivos en el chat.
Empaqueta TODOS los archivos dentro de un ÚNICO archivo descargable `<slug>.rar` (o `<slug>.zip` solo si tu entorno no tiene el binario `rar`, avisándolo) con esta estructura exacta lista para descomprimir en `d:\1\MOTION GRAPHY\`:

projects/<slug>/
├── project.json
├── hyperframes.json
├── script.tts
├── sfx_spec.json
├── index.html
├── README_RUNBOOK.txt
└── compositions/
    ├── lib/
    │   ├── props.js           # Utilería 3D específica del tema (sin clases modo dios)
    │   └── world.js           # window.DioramaWorld = { buildWorld(scene), applyIdleLife(char, t, phase) }
    ├── scene_01_<nombre>.html
    ├── scene_02_<nombre>.html
    ├── scene_03_<nombre>.html
    └── scene_04_<nombre>.html

En `README_RUNBOOK.txt`, incluye exactamente estos comandos PowerShell 5.1 (protegiendo la CPU con `--workers 1`):
1. `node scripts/prepare_diorama_project.js --project <slug> --run-all`
2. `npx.cmd hyperframes check projects/<slug> --json`
3. `npx.cmd hyperframes snapshot projects/<slug> --at 4,35,75,115 --json`
4. Ver en vivo sin renderizar: `node api/server.js` -> `http://localhost:3100/` (Canvas Vivo)
5. Render final seguro (PROHIBIDO usar --workers auto/4/6): `npx.cmd hyperframes render projects/<slug> --workers 1 --fps 24 --quality standard -o renders/<slug>.mp4`

En tu respuesta del chat escribe solo un resumen de máximo 5 líneas + el enlace de descarga del `.rar`.
```
