---
name: video-to-presentation
description: Convierte cualquier proyecto de video HyperFrames (projects/<slug>/) en presentaciones interactivas sin narrador para exponer en vivo y compartir: (1) Web Deck Interactivo GSAP portátil (index.html + presentacion.html + .zip doble clic sin Node ni servidor y listo para Netlify Drop, con HUD refinado de una línea, selector rápido de diapositivas, reinicio aislado, modo Fullscreen limpio con flechas transparentes y modales centrados) y (2) Archivo PowerPoint/Google Slides (.pptx) con animaciones OOXML al clic, tablas editables y props PNG grandes.
---

# Video → Presentación (Web Deck GSAP + Google Slides `.pptx`)

Esta habilidad define cómo transformar cualquier video producido en `d:\1\MOTION GRAPHY\projects\<slug>\` en una presentación interactiva **sin locución** para que un equipo exponga en vivo.

---

## 1. Elegir el Formato Según el Uso

| Formato | Cuándo usarlo | Ventaja clave | Limitación |
| :--- | :--- | :--- | :--- |
| **Web Deck GSAP (`index.html` + `presentacion.html` + `.zip`)** | Cuando quieren **mantener 100% las transiciones y animaciones exactas del video** (zoom/pan sobre infografías, modales de capturas reales, trazados SVG, rebotes `back.out`) y compartirlo por WhatsApp/Drive o subirlo a **Netlify Drop**. | **Doble clic (`file://`) o deploy en Netlify sin Node ni servidor.** Escalado `1920×1080` automático, HUD refinado de una línea, selector rápido (`1..N`), reinicio (`R`) y pantalla completa limpia (`F`). | No es editable desde Google Slides. |
| **Google Slides / PowerPoint (`.pptx`)** | Cuando el grupo necesita **editar textos/orden en la nube (Google Slides)** o presentar desde PowerPoint clásico. | Editable 100%, tablas nativas, props PNG transparentes, animaciones de entrada al clic y notas del orador. | Google Slides simplifica animaciones avanzadas de GSAP (ej. `clip-path` slider) a *Desvanecer / Aparecer*. |

> **Nota sobre `hyperframes present`:** La navegación de `hyperframes present` hace *seek* instantáneo (salta en seco al timestamp del fragmento sin reproducir la animación intermedia) y requiere servidor Node local. Para presentaciones portátiles con transiciones animadas fluidas al clic, usar siempre el **Web Deck GSAP (`tweenTo`)**.

---

## 2. Reglas de Oro del Web Deck GSAP (`index.html` + `presentacion.html`)

Ubicación estándar: `projects/<slug>_webdeck/` con **`index.html` y `presentacion.html` idénticos en la raíz** (+ copia comprimida en `renders/<slug>_webdeck.zip`).

1. **100% Autocontenido y Listo para Netlify Drop (OBLIGATORIO):**
   - Escribir **siempre `index.html` además de `presentacion.html`** en la raíz del directorio y del `.zip`. Sin `index.html`, Netlify Drop / Vercel / GitHub Pages devuelven `404 Page not found`.
   - Copiar solo los assets necesarios (`assets/infografias/`, `assets/extra/`, `assets/bg/`, `assets/props/` sin `.wav` pesados) + `assets/vendor/gsap.min.js` local.
   - Embeber HTML, CSS y JS dentro del HTML (cero `fetch()` para que funcione por doble clic `file://` sin bloqueos CORS).
2. **Aislamiento Estricto de CSS y Escalado Seguro (CRÍTICO):**
   - `.stage-1080` dentro de `.deck-viewport` (`display: flex`) **DEBE llevar `flex-shrink: 0`** y `transform-origin: center center` para que el escalado `scale(Math.min(vw/1920, vh/1080))` nunca desplace ni corte el escenario.
   - Al juntar varias escenas en un mismo HTML, prefijar **cada selector CSS** de cada escena con su ID (`#scene_02_problema .safe { ... }`).
3. **Estado Inicial Visible desde `t = 0`:**
   - Al entrar a cualquier diapositiva, el panorama / título / contenido base **DEBEN estar visibles en `t = 0`** (sin pantallas en blanco esperando el primer clic).
4. **Avance Animado con `tl.tweenTo(...)`:**
   - Cada clic / `→` / `Espacio` avanza al siguiente *stop* ejecutando `tl.tweenTo(toT, { duration: Math.max(0.45, Math.min(0.95, Math.abs(toT - fromT) * 0.42)), ease: "power2.out" })` y se detiene esperando al orador.
   - Si el usuario vuelve a hacer clic mientras una transición corre, completar `activeTween.progress(1)` antes de iniciar la siguiente.
5. **Estética Obligatoria de la Barra Inferior (`.presenter-hud`):**
   - **Una sola línea compacta y moderna** (`padding: 6px 10px`, `border-radius: 14px`, glassmorphism `backdrop-filter: blur(14px) saturate(140%)`, `height: 32px` uniforme en todos los botones, `white-space: nowrap`, **íconos SVG limpios — prohibidos los emojis** y prohibido que el texto de un botón se parta en 2–3 líneas).
   - **SIN botón de Notas** en la barra (mantenerla despejada para proyectar).
   - **Orden exacto de controles de izquierda a derecha (para evitar errores al exponer):**
     1. **Extremo izquierdo — Reiniciar diapositiva (`↺`, tecla `R`)**: vuelve al Paso 0 de la diapositiva actual. **NUNCA colocarlo pegado a Full** para evitar clics accidentales.
     2. **Selector rápido de diapositiva (`⊞ 1 / N ^`)**: abre un menú popover compacto hacia arriba con todas las láminas numeradas y sus títulos para saltar en 1 clic (también habilitar teclas numéricas `1`..`N`).
     3. **Separador vertical sutil** (`1px`).
     4. **Centro — Navegación y estado**: botón `‹` (Anterior), indicador truncable con `text-overflow: ellipsis` (`Paso X/Y · Etiqueta`), y botón primario azul `Siguiente ›`.
     5. **Separador vertical sutil** (`1px`).
     6. **Extremo derecho — `Full` (`F`)**: ícono SVG de expandir + texto `Full`, bien aislado de Reiniciar.
6. **Modo Pantalla Completa Limpio (`body.is-fullscreen`) — OBLIGATORIO:**
   - Escuchar `fullscreenchange` y `webkitfullscreenchange` para sincronizar `body.classList.toggle("is-fullscreen", isFs)` y recalcular `fitStage()`.
   - En `body.is-fullscreen`:
     - **Ocultar por completo `.presenter-hud`** (`display: none`) y quitar `border-radius` del escenario y `padding-bottom` de los modales.
     - **Esquina superior derecha (`.fs-exit-btn`)**: apenas un ícono compacto y translúcido (`34×34px`, `opacity: 0.34`, `:hover` `0.92`) con flechas hacia adentro para salir de pantalla completa.
     - **Borde inferior (`.fs-nav`)**: dos flechas transparentes muy sutiles (`‹` y `›`, `bottom: 4px`, `background: transparent`, `opacity: 0.38` con ligero `drop-shadow` para verse sobre fondos claros u oscuros, `:hover` `0.92`), suficientemente visibles para hacer clic **sin tapar absolutamente nada de la imagen**.
7. **Modales Limpios de Capturas Reales (Flexbox + GSAP):**
   - Cuando un paso deba mostrar una captura real ampliada (ej. error de Windows, consola, escritorio):
     - Centrar `.capture-modal` mediante **Flexbox** (`position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding-bottom: 64px;` en modo normal y `padding-bottom: 0;` en fullscreen).
     - **Sin relleno extra**: mostrar únicamente la captura centrada (`.capture-modal-img` con borde de color de acento y sombra), sin barras de título ni párrafos arriba/abajo que la achiquen o corten.
     - **Nunca mezclar** CSS `transform: translate(-50%, -50%)` con GSAP `scale`: GSAP anima solo `opacity` en `.capture-modal` y `scale` (`0.92 → 1`) en `.capture-modal-img`.
     - Soportar modales consecutivos (ej. captura completa seguida de zoom directo a un cartel de error usando `wide: true`) y cierre automático suave al avanzar al siguiente paso.

---

## 3. Reglas de Oro para Google Slides / PowerPoint (`.pptx`)

Generar con `.venv\Scripts\python.exe` + `python-pptx` hacia `renders/<slug>_google_slides.pptx` (`13.333 × 7.5 in`, `16:9`).

1. **Una diapositiva por Foco cuando hay Props Visuales:**
   - **PROHIBIDO** apilar 5 tarjetas y 5 imágenes chicas en una sola diapositiva de PowerPoint. Si una sección tiene varios ítems con imagen propia (ej. *5 Focos Críticos*), dividirla en **5 diapositivas dedicadas** (tarjeta explicativa a la izquierda + indicador `1..5` + **prop PNG gigante `~5 in` a la derecha**).
2. **Tablas y Sliders Adaptados:**
   - Matrices y rankings complejos van como **tablas nativas editables** (`add_table`) con colores semánticos.
   - Comparativas *Antes / Después* van lado a lado (`ANTES` a la izquierda, `DESPUÉS` a la derecha) con píldoras de color contrastadas.
3. **Animaciones al Clic Compatibles con Google Slides (`p:timing`):**
   - Inyectar el bloque estándar OOXML `<p:timing>` con `nodeType="clickEffect"` (`presetID="10"`, *Fade*) para que cada grupo aparezca de a uno al hacer clic tanto en PowerPoint como al subirlo a Google Slides.
4. **Notas del Orador:**
   - Cargar siempre `slide.notes_slide.notes_text_frame.text` con el resumen clave que debe decir el expositor en esa diapositiva.
