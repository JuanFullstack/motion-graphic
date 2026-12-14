---
name: diorama-3d-toon
description: Producción optimizada de videos explicativos en Diorama 3D estilo maqueta/toon (Three.js cel-shaded con contornos negros, muñequitos expresivos, corte transversal de edificios/escenarios, voz TTS + subtítulos grandes sincronizados con Whisper y SFX earshot) en HyperFrames + Canvas Vivo, con delegación de la parte pesada a chatbots externos vía paquete .rar/.zip y preprocesado local automatizado sin saturar la CPU.
---

# Diorama 3D Toon — Maquetas y Personajes 3D en HyperFrames

Usa esta habilidad cuando el usuario pida videos explicativos con **muñequitos 3D con contorno negro**, **sombreado toon (dibujo animado)**, **maquetas circulares low-poly**, cámara que viaja de afuera hacia adentro (edificio/corte transversal → detalle → alejamiento) y **subtítulos grandes palabra por palabra**.

---

## 1. Arquitectura Modular (Cero Clases Modo Dios)

Para ahorrar **~70% de tokens** y evitar errores repetitivos, el núcleo 3D vive una sola vez en `shared/diorama-toon/` y cada proyecto solo escribe lo específico del tema:

```text
shared/diorama-toon/                 # Reutilizado en todos los proyectos (NO reescribir)
├── three.min.js                     # Three.js r187 IIFE local (excluido por StaticGuard)
├── toon.js                          # ToonLib: gradientMap 3 tonos, contorno BackSide, base maqueta
├── character.js                     # CharLib: muñequitos articulados + expresiones en canvas
├── camera_path.js                   # CamLib: smoothstep, evalCamera, setupSceneRenderer (PCFShadowMap)
└── captions_overlay.html            # Subtítulos grandes blancos con borde negro y palabra activa amarilla

projects/<slug>/                     # Lo único que crea la IA (local o chatbot externo)
├── project.json                     # Metadatos (1280x720 o 720x1280 @ 24fps, voz Charon/Puck/Kore)
├── hyperframes.json                 # Config estándar
├── script.tts                       # Guion con creacion-conectores + narracion_tts (fonética española)
├── sfx_spec.json                    # (Opcional) Recetas earshot para SFX sincronizados
├── index.html                       # Orquestador + cargador secuencial de Canvas Vivo (localhost:3100)
├── compositions/
│   ├── lib/
│   │   ├── props.js                 # Utilería específica del tema (edificio, router, máquina, sobre...)
│   │   └── world.js                 # Función buildWorld(scene) que arma el escenario persistente
│   └── scene_01..NN.html            # Coreografía corta (~70-120 líneas c/u) + keyframes de cámara
└── README_RUNBOOK.txt               # Comandos exactos PowerShell 5.1 para preprocesar y ver
```

---

## 2. Reglas Técnicas Críticas (Anti-Errores de Producción)

1. **Exclusión de `StaticGuard`:** `three.min.js` debe vivir en `assets/vendor/three.min.js` (el sufijo `.min.js` hace que HyperFrames lo excluya del análisis de `Math.random()` / `requestAnimationFrame`).
2. **Sombras sin warnings (Three.js r187):** usar `THREE.PCFShadowMap` (nunca `THREE.PCFSoftShadowMap`, eliminado en r187).
3. **Tiempo local estricto en subcomposiciones:** **PROHIBIDO** escuchar `window.addEventListener("hf-seek")` dentro de una subcomposición (`hf-seek` emite tiempo global y pisa el tiempo local). Conducir `renderAt(tl.time())` únicamente desde el `onUpdate` del timeline GSAP registrado en `window.__timelines[compId] = tl`.
4. **Estados ocultos iniciales:** usar `gsap.set(el, { autoAlpha: 0 })` **fuera** del timeline (nunca `tl.set(..., 0)`).
5. **Canvas Full-Bleed:** poner `data-layout-allow-overflow` en `<div id="gl_stage" data-layout-allow-overflow>` para evitar avisos de borde en `hyperframes check`.
6. **Sincronía exacta con Whisper (`/* @SYNC */`):** usar marcas `const T_EVENTO = /* @SYNC: "palabra" */ 12.0;` en las escenas para que `sync_beats_from_whisper.js` reemplace automáticamente el segundo real tras generar la voz.
7. **Sin `preload="none"` en `<audio>`** de `index.html` y con el cargador secuencial `loadScriptSeq` dentro de `if (!window.__hyperframes)` para que **Canvas Vivo** (`http://localhost:3100/`) cargue los `<script src>` en orden sin `requestAnimationFrame`.

---

## 3. Optimización de Realización y Protección de CPU (OBLIGATORIA)

1. **Delegar la parte pesada creativa a un chatbot externo (`.rar`):** usar la plantilla de [references/external-chatbot-prompt.md](references/external-chatbot-prompt.md) para que un chat externo (Gemini Web / Claude / ChatGPT) genere guion + `props.js` + `world.js` + escenas + `index.html` en un único `<slug>.rar` descargable, sin consumir tokens del agente local.
2. **4 escenas combinadas por defecto (en lugar de 8–10):** reduce a la mitad el código, las instancias de `WebGLRenderer` y el consumo de RAM/CPU manteniendo el viaje completo de cámara (`Afuera → Corte → Detalle → Regla final`).
3. **Ver en vivo SIN renderizar primero:** revisar todo el video con audio y subtítulos en **Canvas Vivo** (`node api/server.js` → `http://localhost:3100/`) o con `npx.cmd hyperframes snapshot --at ...` antes de gastar CPU en un MP4.
4. **Regla estricta de render seguro (PROHIBIDO saturar la CPU al 100%):**
   - Resolución por defecto: `1280×720` (16:9) o `720×1280` (9:16) @ **`24 fps`**.
   - **NUNCA** usar `--workers auto`, `--workers 4` ni `--workers 6` en videos Three.js/WebGL.
   - Usar **siempre** `--workers 1 --fps 24 --quality standard`.
   - Si el video supera **90 segundos**, dividir en tramos de 45–60s con `--start` / `--end` o usar `HF_SEGMENTED_CAPTURE=true` + `--resume`, y unir al final con FFmpeg (`-c copy`).

---

## 4. Preprocesado Local en 1 Comando (Tras descomprimir el `.rar`)

Una vez descomprimido `<slug>.rar` en `d:\1\MOTION GRAPHY\`:

```powershell
# 1. Preprocesado completo (inyecta shared/diorama-toon + TTS + Whisper + captions_data.js + @SYNC + earshot SFX)
node scripts/prepare_diorama_project.js --project <slug> --run-all

# 2. QA técnico y snapshots rápidos (bajo consumo CPU)
npx.cmd hyperframes check projects/<slug> --json
npx.cmd hyperframes snapshot projects/<slug> --at 4,35,75,115 --json

# 3. Ver en vivo SIN renderizar (http://localhost:3100/ -> Canvas Vivo)
node api/server.js

# 4. (Solo cuando esté aprobado) Render seguro sin saturar CPU (--workers 1 obligatorio)
npx.cmd hyperframes render projects/<slug> --workers 1 --fps 24 --quality standard -o renders/<slug>.mp4
```

## 5. Proyecto de Referencia Verificado

- `projects/skill_demo_27_arp_diorama/` — 4 escenas 3D toon explicando el protocolo ARP en routers entre 2 subredes (`check --json`: 0 errores, 0 warnings; voz `Charon` + subtítulos Whisper + pad `earshot` + Canvas Vivo).
