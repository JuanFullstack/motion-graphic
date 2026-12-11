---
name: animated-diagrams
description: Diagramas técnicos 2D auto-dibujables (arquitecturas cloud, flowcharts, diagramas de secuencia y flujo de datos) en SVG semántico para HyperFrames. Incluye scripts/svg_prep.py (normalizador Graphviz/Mermaid → node-*/edge-*) y references/gsap-svg-techniques.md (DrawSVG, MotionPath, flujo punteado). Adaptado de omkamal/animated-diagrams-skill (Apache-2.0).
---

# Animated Diagrams (Diagramas SVG que se dibujan solos)

Flujo modular para convertir descripciones, Mermaid, Graphviz o PNG/SVG existentes en diagramas técnicos animados deterministas sobre HyperFrames (`1280×720 @ 24 fps`). Adaptado de `omkamal/animated-diagrams-skill` (Apache-2.0).

---

## 1. Normalizar SVG desde Mermaid o Graphviz (`svg_prep.py`)

Si ya tenés un diagrama `.svg` generado por Graphviz (`dot -Tsvg`) o Mermaid (`mmdc` con `htmlLabels: false`), normalizalo para darle IDs estables `node-<nombre>` y `edge-<origen>-<destino>`:

```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\animated-diagrams\scripts\svg_prep.py --from mermaid raw.svg -o projects/<slug>/assets/diagram.svg
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\animated-diagrams\scripts\svg_prep.py --report projects/<slug>/assets/diagram.svg
```

Modos soportados por `svg_prep.py` (Python stdlib puro, sin dependencias):
- `--from graphviz`
- `--from mermaid`
- `--from mermaid-seq` (diagramas de secuencia: genera `msg-NN`, `act-NN`, `.lifeline`)
- `--wrap-camera` (envuelve el contenido en `<g id="camera">`)
- `--report` (lista todos los IDs animables detectados)

---

## 2. Reglas de oro en SVG + GSAP (HyperFrames)

1. **Puntas de flecha separadas (nunca `marker-end`):** en animaciones *draw-on*, `marker-end` aparece completo desde el frame 0. Dibujá cada punta como un triángulo `.edge-head` aparte y revelalo justo cuando la arista termina de trazarse.
2. **Trazado de aristas (`DrawSVG` o fallback `strokeDashoffset`):**
   - Con GSAP `DrawSVGPlugin` (ver `references/gsap-svg-techniques.md`): `tl.from(".edge", { drawSVG: "0%", duration: 0.6, stagger: 0.12 })`.
   - **Sin plugin externo (100% offline/nativo):** medí `const len = path.getTotalLength()` **una sola vez al construir la timeline** (nunca en `onUpdate`) y animá `strokeDashoffset` de `len` a `0`.
3. **Líneas de flujo punteadas (`edge--flow`):** no uses `DrawSVG` sobre líneas punteadas (sobrescribe `stroke-dasharray`); animá `strokeDashoffset` por un múltiplo exacto del período del dash (ej. `dasharray: 4 10` → `-14 * 8`).
4. **Pulsos de datos por ruta:** usá `MotionPathPlugin` (`motionPath: { path: "#edge-a-b", align: "#edge-a-b", alignOrigin: [0.5, 0.5] }`) con `repeat` finito (nunca `repeat: -1`), o `path.getPointAtLength(p * len)` dentro de un proxy GSAP en `onUpdate`.
5. **Iconos oficiales de arquitectura:** combiná `lucide` local o descargá SVGs de `Iconify` (`logos:`, `devicon:`, `fa6-solid:`, `noto:`) en tiempo de autoría con `fetch_clipart.mjs` (nunca `fetch` en render):
   ```powershell
   node .agents\skills\animated-diagrams\scripts\fetch_clipart.mjs --search "database" --prefixes lucide,devicon
   node .agents\skills\animated-diagrams\scripts\fetch_clipart.mjs --project projects/<slug> devicon:postgresql lucide:server
   ```
6. **Code walkthroughs SVG (`code_to_svg.py`):** convierte código Python en líneas SVG semánticas (`#line-N`, `#code-hl`) listas para resaltar y recorrer con cámara vertical:
   ```powershell
   & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\animated-diagrams\scripts\code_to_svg.py ruta\archivo.py -o projects/<slug>/assets/code.svg
   ```
7. **Sincronía desde subtítulos (`srt_to_cues.py`):** convierte `.srt`/`.vtt` en tabla de cues `start`/`end`:
   ```powershell
   & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\animated-diagrams\scripts\srt_to_cues.py ruta\locucion.srt --json projects/<slug>/cues.json
   ```

---

## 3. Coreografía en 5 actos + Cámara sobre diagramas grandes

1. **Establecer:** fondo limpio + título / contexto inicial.
2. **Construir (`node-*`):** entrada escalonada de nodos principales (`scale: 0.92 → 1`, `autoAlpha: 0 → 1`, `expo.out`).
3. **Conectar (`edge-*` + `.edge-head`):** trazado de aristas en el sentido causal del flujo + aparición de puntas de flecha.
4. **Fluir / Enfocar:** pulsos recorriendo rutas activas + pan/zoom (`seek-safe-camera-rig`) si el diagrama supera la pantalla. Revisá `references/camera-large-flows.md` para los **6 patrones de cámara** (*guided tour*, *follow-cam*, *vertical scroll*, *conveyor*, *pulse-zoom*, *reveal-pan*).
5. **Resolver:** regreso a plano general con al menos `0.8–1.0 s` de lectura final.

Consultá `references/gsap-svg-techniques.md` para los snippets exactos de `DrawSVGPlugin`, `MotionPathPlugin`, `MorphSVGPlugin` y zoom por `getBBox()`.
