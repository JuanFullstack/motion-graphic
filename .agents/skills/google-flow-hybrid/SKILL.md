---
name: google-flow-hybrid
description: Flujo híbrido de producción combinando imágenes ilimitadas de Google Flow (entornos reales, ilustraciones editoriales y props/personajes en fondo verde chroma key #00FF00 recortados a PNG transparente) con interfaces nítidas y animaciones en HyperFrames.
---

# Flujo Híbrido: Google Flow + Chroma Key + HyperFrames

El usuario cuenta con **Google Flow con generación ilimitada de imágenes**. Esta habilidad define **cuándo y cómo** combinar recursos visuales generados en Google Flow con animación programable en HyperFrames.

> **REGLA CRÍTICA — CERO IMÁGENES GENÉRICAS (APORTE DE VALOR OBLIGATORIO):**
> 1. **Toda imagen debe aportar valor real y ser 100% comprensible en 1 segundo.** Si la imagen es puro adorno o el espectador no entiende al instante qué significa sin leer un párrafo, **NO sirve y NO debe generarse**.
> 2. **PROHIBIDO absolutamente el "clipart genérico de IA":** nada de maquetas isométricas oscuras con neblina sci-fi, nada de íconos 3D brillantes/dorados estilo videojuego o steampunk (candados dorados, escudos genéricos, pirámides, mazos, cofres, engranajes flotantes) ni metáforas abstractas vacías.
> 3. **Estilo obligatorio:** **fotografía realista nítida y cotidiana** o **ilustración editorial/técnica limpia y moderna** (colores claros/bien iluminados, siluetas obvias, anatomía o mecánica clara del concepto).
> 4. **Código antes que relleno:** Si un diagrama en HTML/SVG, `echarts`, `roughjs` o ícono `lucide` explica el concepto con más claridad que una imagen IA, preferí el diagrama programado y usá Flow solo donde sume comprensión tangible o storytelling real.

## 1. Matriz de Decisión: ¿Qué va en Google Flow y qué va en Código?

| Tipo de recurso | Motor ideal | Por qué |
| :--- | :--- | :--- |
| **Entornos reales / oficinas / salas de servidores / paisajes / storytelling ilustrado** | **Google Flow (`16:9`, sin texto)** | Aporta atmósfera, luz, profundidad y realismo que el CSS plano no logra. |
| **Personajes, mascotas, objetos 3D, cajas, servidores, íconos físicos para animar** | **Google Flow en FONDO VERDE (`#00FF00`) → `scripts/remove_greenscreen.py`** | Permite recortarlos a PNG con transparencia limpia y animarlos con física LottieFiles (`x`, `y`, `scale`, `rotation`, sombras) sobre cualquier fondo. |
| **Interfaces con texto exacto (`Windows Server`, `PowerShell`, `CMD`, tablas, código, fórmulas, KPIs, etiquetas `#PK-408`)** | **HyperFrames (HTML/CSS/SVG nativo)** | Garantiza 100% nitidez vectorial, cero letras deformadas, zoom sin pixelar e interacción animada real (cursor, clics, tipeo). |

> **Regla Híbrida de Oro:** Nunca pidas texto legible dentro de Google Flow. Pedí siempre `no text, no letters, no numbers, no watermark` y superponé títulos, etiquetas y UI desde HyperFrames.

---

## 2. Dos Tipos de Prompts para Google Flow

Entregá siempre los prompts en un archivo `.txt` dentro de:
`D:\1\MOTION GRAPHY\Recursos provisorios\Promt imagenes\<tema>_google_flow.txt`
**REGLA ESTRICTA DE FORMATO DEL `.txt`:** el archivo `.txt` debe contener **EXCLUSIVAMENTE los prompts limpios listos para copiar y pegar en Google Flow** (separados por línea en blanco, sin encabezados largos, sin explicaciones técnicas ni instrucciones para el usuario; cualquier explicación o nombre de archivo sugerido se envía únicamente por el chat).
**LÍMITE POR TANDA (MÁX. 24 EN FLOW):** Google Flow solo procesa hasta **24 imágenes por tanda**. Si el video requiere más de 24 prompts, dividí obligatoriamente los prompts en tandas numeradas de máximo 24 (`<tema>_tanda_01.txt`, `<tema>_tanda_02.txt`, etc., 1–24, 25–48...).

### Tipo A — Escenas / Fondos Completos (`16:9` o `9:16`)
- **Regla de Storytelling Publicitario (CRÍTICA):** en anuncios de tratamientos, servicios o productos, **NO usar solo renders abstractos**. Estructurar siempre la secuencia narrativa en imágenes concretas que el cliente reconozca:
  1. **Problema real (`ANTES`)**: mostrar claramente el dolor/necesidad del cliente.
  2. **Solución / Aplicación (`DURANTE`)**: mostrar el tratamiento o producto actuando de forma tangible.
  3. **Resultado (`DESPUÉS`)**: mismo encuadre/sujeto que el `ANTES` para animar una cortina/slider real **Antes → Después** en HyperFrames.
- Repetí el mismo **Style Anchor** (paleta, iluminación, sujeto y encuadre) al inicio de cada prompt para mantener coherencia visual entre escenas.
- Dejá **espacio negativo despejado** (`uncluttered upper-left area for typography overlay`) donde HyperFrames montará títulos o tarjetas.
- Para animaciones "antes → después" (ej. caja abierta → caja sellada), usá el prefijo `Exact same straight-on front view and fixed camera position...`.

### Tipo B — Props / Personajes en Fondo Verde (Chroma Key `#00FF00`)
Usá obligatoriamente este bloque técnico en el prompt para garantizar un recorte limpio sin halos:
```text
Isolated single subject centered with generous margin on a completely flat, solid bright chroma key green background (#00FF00), uniform shadowless studio lighting on the background, crisp sharp silhouette edges, zero green color spill on the subject, no green elements on the subject itself, no cast shadow on the backdrop, 16:9 composition, no text, no watermark.
```
> **Cuidado:** Si el objeto en sí es verde (ej. una planta o un escudo verde), usá **fondo azul puro (`#0000FF`)** y pasá `--color 0x0000FF` al script de recorte.

---

## 3. Recorte Automático a PNG Transparente (2 Métodos Locales en CPU)

### Método A — Chroma Key con fondo verde (`scripts/remove_greenscreen.py`)
Ideal cuando generaste el prop en Google Flow con fondo `#00FF00` (bordes ultra limpios + `despill=green`):
```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" "d:\1\MOTION GRAPHY\scripts\remove_greenscreen.py" `
  "d:\1\MOTION GRAPHY\Recursos provisorios\Imagenes solicitadas\mi_objeto_verde.jpg" `
  "d:\1\MOTION GRAPHY\projects\<slug>\assets\props\mi_objeto.png"
```
Parámetros ajustables: `--similarity 0.26` (`0.30` si queda halo verde, `0.20` si come borde), `--blend 0.08`, `--color 0x00FF00` (o `0x0000FF` para fondo azul).

### Método B — Recorte IA sin fondo verde (`scripts/remove_bg_ai.py` con `rembg`)
Ideal para fotos reales o imágenes de Google Flow **sin fondo verde** o cuando el sujeto tiene colores verdes (plantas, ropa, escudos):
```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" "d:\1\MOTION GRAPHY\scripts\remove_bg_ai.py" `
  "d:\1\MOTION GRAPHY\Recursos provisorios\Imagenes solicitadas\mi_foto.jpg" `
  "d:\1\MOTION GRAPHY\projects\<slug>\assets\props\mi_objeto.png"
```

---

## 4. Cómo Animar Recursos de Google Flow en HyperFrames

1. **Fondos `16:9`:** aplicar movimiento sutil determinista (`tl.fromTo(img, { scale: 1.0, x: 0 }, { scale: 1.07, x: -18, duration: sceneDur, ease: "none" }, 0)`) para que nunca se vean como una diapositiva muerta.
2. **Props recortados PNG (con alpha):**
   - Agregar `filter: drop-shadow(0 22px 28px rgba(0,0,0,0.45))` en CSS para integrarlos a la escena.
   - Animar entrada con física LottieFiles (`back.out(1.4)` / `expo.out`), rebote o flotación suave determinista (sin `repeat: -1`), sincronizada exactamente al segundo de `word_timestamps.json`.
3. **Capas híbridas:** Fondo real de Google Flow (`z-index: 1`) + Viñeta/contraste sutil (`z-index: 2`) + Prop recortado animado (`z-index: 3`) + UI/etiquetas vectoriales de HyperFrames (`z-index: 4`).
