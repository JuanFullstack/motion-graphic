---
name: google-flow-hybrid
description: Flujo híbrido inteligente combinando Google Flow (prioridad a infografías editoriales complejas para interactuar con ellas desde HyperFrames y ahorrar tokens; prohibidas las imágenes genéricas de fondo; orden obligatorio Imagen → Análisis visual + Estrategia de marcado por zonas → Guion .tts con contexto y conectores → Audio/Escenas; narrativa y chroma #00FF00 solo si aplica).
---

# Flujo Híbrido Inteligente: Google Flow + HyperFrames

El usuario cuenta con **Google Flow con generación ilimitada de imágenes**. Generar una imagen en Flow **no cuesta tokens**, mientras que maquetar a mano decenas de tarjetas, cajas de información y diagramas estáticos en HTML/CSS consume muchos tokens.

Esta habilidad define cómo **usar Google Flow de forma inteligente** para lograr calidad editorial máxima, ahorrar tokens y aportar valor real en cada plano.

---

> ## REGLA CRÍTICA — PROHIBIDAS LAS IMÁGENES GENÉRICAS DE FONDO
>
> 1. **PROHIBIDO pedir imágenes genéricas de fondo en Google Flow** (fondos decorativos, oficinas borrosas, salas de servidores genéricas, fondos oscuros con neblina sci-fi, ondas abstractas, stock de relleno o íconos 3D dorados/brillantes).
> 2. **Solo se piden fondos o escenas completas en casos muy específicos:**
>    - Cuando el usuario pide explícitamente una **narrativa / historia** que requiere ilustraciones secuenciales para animar (por ejemplo, storytelling o *ANTES / DURANTE / DESPUÉS*).
>    - Cuando un entorno real concreto es indispensable para comprender la escena.
> 3. **Si no hay historia/narrativa, NO pidas fondos decorativos:** usá un lienzo limpio en CSS (tema claro/pastel o neutro) o directamente una **Infografía Editorial de Google Flow** como tablero principal interactivo.
> 4. **Aporte de valor real obligatorio:** toda imagen solicitada a Flow debe **explicar, sintetizar o ahorrar trabajo pesado de maquetación** (infografías ricas, diagramas en capas, props concretos).

---

## 1. Matriz de Decisión Inteligente (Ahorro de Tokens + Calidad Editorial)

| Necesidad del video | Motor prioritario | Cómo se integra en HyperFrames |
| :--- | :--- | :--- |
| **Bloques de información, arquitecturas, resúmenes, comparativas, diagramas en capas, flujos completos (Redes, BD, Matemáticas, clases)** | **Google Flow — Modo 1: Infografía Editorial (`16:9` o póster modular)** | **PRIORITARIO.** Flow dibuja toda la infografía premium (grilla, íconos, diagramas, tablas, texto en español). HyperFrames **interactúa sobre ella** con cámara (pan/zoom), máscara *spotlight*, flechas/círculos `roughjs`, puntero o paquetes animados encima. **Ahorra miles de tokens de bloques HTML.** |
| **Transformación viva cuadro a cuadro** (ecuación que se despeja línea a línea con `katex`, split animado de B+ Tree, tipeo CLI con `shiki`, gráfica de datos viva con `echarts`) | **HyperFrames (Código nativo) o híbrido sobre infografía** | Solo programar los elementos que **deben mutar dinámicamente** paso a paso o superponerse como capa interactiva sobre la infografía de Flow. |
| **Narrativa / Historia solicitada por el usuario** (anuncios, casos de uso con personajes, *Antes → Durante → Después*) | **Google Flow — Modo 2: Ilustraciones narrativas concretas (`16:9`, sin texto)** | Escenas concretas con coherencia de personaje/encuadre (*Style Anchor*) + movimiento de cámara determinista. |
| **Objetos / personajes aislados para animar libremente** | **Google Flow — Modo 3: Prop en Chroma Key (`#00FF00` / `#0000FF`)** | Recortado con `scripts/remove_greenscreen.py` o `scripts/remove_bg_ai.py` a PNG transparente y animado con física GSAP. |

---

## 2. Reglas de Entrega de Prompts para Google Flow

- Entregá siempre los prompts en un archivo `.txt` dentro de:
  `D:\1\MOTION GRAPHY\Recursos provisorios\Promt imagenes\<tema>_google_flow.txt`
- **FORMATO ESTRICTO DEL `.txt`:** debe contener **EXCLUSIVAMENTE los prompts limpios listos para copiar y pegar en Google Flow** (separados por línea en blanco, sin explicaciones ni nombres de archivo adentro; cualquier guía para el usuario va únicamente por chat).
- **LÍMITE POR TANDA (MÁX. 24):** si se requieren más de 24 prompts, dividir en `<tema>_tanda_01.txt`, `<tema>_tanda_02.txt`, etc.
- **IDIOMA OBLIGATORIO DE LOS PROMPTS:**
  - **Instrucciones de diseño, composición y estilo siempre en INGLÉS** (Google Flow responde con mayor precisión visual).
  - **Todo el texto visible dentro de las infografías estrictamente en ESPAÑOL** (con tildes y `ñ` correctas).

---

## 3. Los 3 Modos de Prompts en Google Flow

### Modo 1 (PRIORITARIO) — Infografía Editorial Interactiva (Instrucciones en inglés + Texto visible en español)

Usá esta base probada para transformar temas complejos (Redes, Matemáticas, Posgrado en Bases de Datos, Sistemas Operativos, etc.) en tableros editoriales claros con los que HyperFrames interactúa:

```text
Create a deeply researched, editorial-style infographic that transforms [COMPLEX TOPIC IN ENGLISH] into a crystal-clear, easy-to-understand visual explanation. Use a premium visual design: a clean modular grid layout with generous spacing between cards, subtle gradients, a refined light pastel color palette (soft off-white canvas with harmonious pastel blue, mint, warm amber, lavender, and soft coral accents), elegant crisp icons, data visualizations, layered diagrams, flow arrows, and clear typographic hierarchy. Represent the entire problem visually with charts, schematic diagrams, and structured panels tailored to the content. Aspect ratio: 16:9 widescreen composition [or tall 2:3 editorial poster when doing a continuous camera tour across numbered modules], high resolution, sharp vector-like clarity, no watermark. CRITICAL LANGUAGE RULE: ALL visible text, titles, section headers, diagram labels, tables, code snippets, and annotations MUST be written strictly in natural Spanish with correct spelling and accents (tildes and ñ). Include the following clearly separated modular blocks in Spanish:
1. "[Título del Bloque 1 en español]": [descripción visual exacta de los diagramas, flechas, íconos y etiquetas en español]
2. "[Título del Bloque 2 en español]": [descripción visual exacta...]
3. "[Título del Bloque 3 en español]": [descripción visual exacta...]
```

> **Consejo clave de composición para interactuar con HyperFrames:**
> - Pedí siempre **paneles numerados y bien separados (`generous whitespace/margins between cards`)** para que HyperFrames pueda hacer zoom a cada bloque individual, oscurecer el resto con un *spotlight* limpio o rodear zonas clave con `roughjs` sin cortar bloques vecinos.
> - Si el video tiene muchas secciones, preferí **1 infografía `16:9` de alta densidad por bloque temático** (o 1 póster maestro modular para un recorrido de cámara continuo) en lugar de pedir imágenes decorativas vacías.

### Modo 2 (SOLO NARRATIVA / HISTORIA O CASO MUY ESPECÍFICO) — Ilustraciones Narrativas (`16:9`, sin texto)

Usar **únicamente** cuando el usuario pida una narrativa/historia o un caso práctico con escenas reales (ej. *Problema real ANTES → Solución DURANTE → Resultado DESPUÉS*):
- Repetí el mismo **Style Anchor** (paleta, luz, sujeto y encuadre) en cada escena.
- Agregá siempre `no text, no letters, no numbers, no watermark` y dejá espacio negativo despejado si HyperFrames superpondrá subtítulos o zócalos.

### Modo 3 — Props / Personajes en Fondo Verde (Chroma Key `#00FF00`)

Solo cuando necesites un objeto físico o personaje recortado para animar sobre una escena:
```text
Isolated single subject centered with generous margin on a completely flat, solid bright chroma key green background (#00FF00), uniform shadowless studio lighting on the background, crisp sharp silhouette edges, zero green color spill on the subject, no green elements on the subject itself, no cast shadow on the backdrop, 16:9 composition, no text, no watermark.
```
> Si el objeto en sí es verde, usá **fondo azul puro (`#0000FF`)** y pasá `--color 0x0000FF` al script de recorte.

---

## 4. Orden Obligatorio con Infografías/Imágenes y Estrategia de Marcado Multi-Zona

> **REGLA DE ORDEN CRÍTICA (IMAGEN → ANÁLISIS → `.tts` → RESTO):**
> Cuando una escena o video utiliza una **infografía o imagen generada en Google Flow**, **PROHIBIDO escribir el `.tts` y generar el audio antes de analizar la imagen real**.
>
> El orden obligatorio es:
> 1. **Generar/recibir la imagen real de Google Flow.**
> 2. **Analizar visualmente la imagen completa** (inspeccionar cada bloque, título visible, diagrama, tabla, flecha y dato exacto que apareció en la imagen).
> 3. **Diseñar la Estrategia de Marcado por Zonas** (si la imagen es muy completa con muchas partes, mapear cada sección con su bounding box aproximado `x%, y%, w%, h%` y definir el orden lógico de recorrido).
> 4. **Redactar el guion `.tts` aplicando `creacion-conectores` + `narracion_tts`:**
>    - **Primero dar contexto de lo que se ve en la imagen completa** (plano general: qué problema resuelve, qué partes tiene y cómo se lee).
>    - Luego recorrer zona por zona usando conectores causales claros y refiriéndose exactamente a lo que realmente está dibujado en la imagen.
> 5. **Sintetizar audio → `faster-whisper` (`word_timestamps.json`) → programar el marcado sincronizado en HyperFrames → `earshot` → render.**

### Estrategia de Marcado Activo para Infografías Complejas (Muchas Partes)

En lugar de dejar la infografía quieta o mostrar todo a la vez sin guía, HyperFrames convierte la imagen en un **recorrido guiado donde SIEMPRE se marca visualmente la parte exacta de la que se está hablando**, clavado a `/* @SYNC: "palabra" */`:

1. **Fase 0 — Panorama General con Contexto (`scale: 1`):**
   - Mostrar la infografía completa durante los primeros segundos mientras el narrador presenta el tema global y cómo está dividida la lámina (sin zoom todavía, opcionalmente encendiendo breves pulsos suaves sobre los grandes bloques mientras los anticipa).
2. **Mapa de Zonas (`ZONES`):**
   - Definir al inicio del script un objeto declarativo con cada zona de la infografía (`{ id: 'bloque_1', x, y, w, h, zoom, panX, panY, color }`) correspondiente a los bloques reales observados en el análisis visual.
3. **Triple Señalización Sincronizada en la Parte Activa:**
   - **Cámara Pan & Zoom suave (con Safe Fit obligatorio):** `tl.fromTo(board, { scale: prevZoom, x: prevX, y: prevY }, { scale: z.zoom, x: z.panX, y: z.panY, duration: 0.85, ease: "power3.inOut", immediateRender: false }, tSync)`. **REGLA ANTI-RECORTE:** si una zona abarca casi todo el ancho (`rw > 1650 px`) o alto (`rh > 920 px`), usar **`zoom: 1.0, panX: 0, panY: 0`** (o asegurar `zoom <= min(1880/rw, 1040/rh)`) para destacar con *spotlight* y borde luminoso **sin cortar jamás los bordes del texto**.
   - **Máscara Spotlight (Foco Selectivo):** capa oscura semitransparente (`rgba(15, 23, 42, 0.58)`) con SVG `<mask>` o recorte animado que **ilumina al 100% únicamente la zona activa** y atenúa el resto de la infografía para eliminar ruido visual.
   - **Marcador Vivo sobre el Sub-elemento Hablado:**
     - Recuadro luminoso con borde animado o badge numerado pulsante sobre el bloque activo.
     - Anotaciones `roughjs` (círculo, subrayado o flecha trazada en vivo) sobre una cifra, comando, fila de tabla o nodo puntual dentro del bloque mientras la voz lo nombra.
     - En infografías de redes/BD: paquetes SVG o puntero láser (`agent-cursor`) recorriendo las flechas reales de la imagen.
4. **Cierre — Zoom Out Integrador:**
   - Al terminar el último bloque (o en conclusiones), volver suavemente al plano general (`scale: 1`) destacando las conexiones entre todos los módulos.
5. **Audio SFX (`earshot`):**
   - *Whoosh* sutil en cada desplazamiento de cámara entre zonas y *tick/pop* suave al encender el marcador o subrayado (`0.32–0.50` bajo voz).

---

## 5. Recorte Automático de Props a PNG Transparente (Cuando aplique Modo 3)

### Método A — Chroma Key (`scripts/remove_greenscreen.py`)
```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" "d:\1\MOTION GRAPHY\scripts\remove_greenscreen.py" `
  "d:\1\MOTION GRAPHY\Recursos provisorios\Imagenes solicitadas\mi_objeto_verde.jpg" `
  "d:\1\MOTION GRAPHY\projects\<slug>\assets\props\mi_objeto.png"
```
Parámetros ajustables: `--similarity 0.26` (`0.30` si queda halo, `0.20` si come borde), `--blend 0.08`, `--color 0x00FF00` (o `0x0000FF` para fondo azul).

### Método B — Recorte IA sin fondo verde (`scripts/remove_bg_ai.py` con `rembg`)
```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" "d:\1\MOTION GRAPHY\scripts\remove_bg_ai.py" `
  "d:\1\MOTION GRAPHY\Recursos provisorios\Imagenes solicitadas\mi_objeto.jpg" `
  "d:\1\MOTION GRAPHY\projects\<slug>\assets\props\mi_objeto.png"
```
