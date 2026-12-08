---
name: video-to-presentation
description: Convierte cualquier proyecto de video HyperFrames (projects/<slug>/) en presentaciones interactivas sin narrador para exponer en vivo y compartir: (1) Web Deck Interactivo GSAP portátil (presentacion.html + .zip doble clic sin Node ni servidor, manteniendo transiciones animadas tweenTo al clic) y (2) Archivo PowerPoint/Google Slides (.pptx) con animaciones OOXML al clic, tablas editables y props PNG grandes.
---

# Video → Presentación (Web Deck GSAP + Google Slides `.pptx`)

Esta habilidad define cómo transformar cualquier video producido en `d:\1\MOTION GRAPHY\projects\<slug>\` en una presentación interactiva **sin locución** para que un equipo exponga en vivo.

---

## 1. Elegir el Formato Según el Uso

| Formato | Cuándo usarlo | Ventaja clave | Limitación |
| :--- | :--- | :--- | :--- |
| **Web Deck GSAP (`presentacion.html` + `.zip`)** | Cuando quieren **mantener 100% las transiciones y animaciones exactas del video** (sliders Antes/Después, trazados SVG, rebotes `back.out`, Matriz iluminada paso a paso) y compartirlo por WhatsApp/Drive. | **Doble clic (`file://`) sin Node, sin Python, sin servidor.** Escalado `1920×1080` automático, notas (`N`) y pantalla completa (`F`). | No es editable desde Google Slides. |
| **Google Slides / PowerPoint (`.pptx`)** | Cuando el grupo necesita **editar textos/orden en la nube (Google Slides)** o presentar desde PowerPoint clásico. | Editable 100%, tablas nativas, props PNG transparentes, animaciones de entrada al clic y notas del orador. | Google Slides simplifica animaciones avanzadas de GSAP (ej. `clip-path` slider) a *Desvanecer / Aparecer*. |

> **Nota sobre `hyperframes present`:** La navegación de `hyperframes present` hace *seek* instantáneo (salta en seco al timestamp del fragmento sin reproducir la animación intermedia) y requiere servidor Node local. Para presentaciones portátiles con transiciones animadas fluidas al clic, usar siempre el **Web Deck GSAP (`tweenTo`)**.

---

## 2. Reglas de Oro del Web Deck GSAP (`presentacion.html`)

Ubicación estándar: `projects/<slug>_webdeck/presentacion.html` (+ copia comprimida en `renders/<slug>_webdeck.zip`).

1. **100% Autocontenido para `file://` (cero `fetch()`):**
   - Copiar solo `assets/bg/` y `assets/props/` (sin `.wav` pesados) + `assets/vendor/gsap.min.js` local.
   - Embeber el HTML, CSS y JS de todas las diapositivas **dentro de `presentacion.html`** (nunca usar `fetch("compositions/...")`, porque Chrome/Edge lo bloquean por CORS al abrir por doble clic).
2. **Aislamiento Estricto de CSS (CRÍTICO):**
   - Al juntar varias escenas en un mismo HTML, prefijar **cada selector CSS** de cada escena con su ID (`#scene_02_problema .safe { ... }`). Si una escena define `.safe { text-align: center; }` sin prefijo, rompe el layout de las demás.
3. **Estado Inicial Visible desde `t = 0`:**
   - En un video, el título puede aparecer a los `0.3s`. En una presentación al clic, **al entrar a la diapositiva el título, subtítulo y marco base DEBEN estar visibles en `t = 0`** (quitar `gsap.set(..., { opacity: 0 })` y `tl.fromTo(..., { opacity: 0 }, ...)` de encabezados y contenedores base).
4. **Avance Animado con `tl.tweenTo(...)`:**
   - Cada clic / `→` / `Espacio` avanza al siguiente *stop* ejecutando `tl.tweenTo(toT, { duration: Math.max(0.45, Math.min(1.1, (toT - fromT) * 0.35)), ease: "power2.out" })` y se detiene esperando al orador.
   - Si el usuario vuelve a hacer clic mientras una transición está corriendo, completar `activeTween.progress(1)` antes de iniciar la siguiente.
   - Incluir HUD discreto: `Slide X/N · Paso Y/Z`, botones `←` / `→`, botón **Notas (`N`)** y **Pantalla completa (`F`)**.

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
