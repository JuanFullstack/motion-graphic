---
name: math-explainer
description: Habilidad de producción de videos explicativos de resolución de problemas matemáticos en HyperFrames. Combina KaTeX, ECharts, Rough.js, Three.js y Manim (vía remotion-to-hyperframes) con sincronización palabra a palabra (narracion_tts + faster-whisper) para explicar cálculo, álgebra, probabilidad, optimización y demostraciones paso a paso.
---

# Math Explainer — Videos de Resolución Matemática en HyperFrames

Usa esta habilidad junto con `motion-graphics-studio`, `creacion-conectores`, `narracion_tts` y `hyperframes` para producir videos explicativos de **resolución de problemas matemáticos** con contexto sólido, rigor visual y sincronización exacta por palabra.

---

## 1. Arquitectura Visual por Tipo de Problema

| Tema matemático | Librería principal del estudio | Patrón visual recomendado |
| :--- | :--- | :--- |
| **Álgebra, ecuaciones, matrices, límites, integrales** | `katex` (`node_modules/katex`) + GSAP | Pasos apilados o reemplazo limpio con resaltado cromático del término que se despeja o simplifica. |
| **Tachado, subrayado y anotaciones de pizarra** | `roughjs` (`node_modules/roughjs`) | Círculos, flechas curvas y tachados dibujados en SVG sincronizados al momento en que el narrador cancela o sustituye un término. |
| **Funciones, derivadas, áreas bajo la curva, estadística** | `echarts` (`node_modules/echarts`) o SVG determinista | Curvas suaves, rectas tangentes animadas, sombreado progresivo de integrales y puntos críticos destacados. |
| **Geometría 3D, vectores, superficies y gradientes** | `three` (`node_modules/three`) | Ejes 3D, planos tangentes y vectores rotando con cámara orbital determinista (sin `requestAnimationFrame` libre). |
| **Demostraciones geométricas complejas (estilo 3Blue1Brown)** | **Manim** + `remotion-to-hyperframes` | Renderizar escenas Manim externas y montarlas/sincronizarlas dentro de `compositions/scene_XX.html`. |
| **Resúmenes de propiedades, formularios, árboles de casos, mapas conceptuales** | **Google Flow (`google-flow-hybrid` Modo 1: Infografía Editorial)** | **Ahorro de tokens:** generar la infografía editorial pastel (prompt en inglés + texto visible en español) y recorrerla con pan/zoom, *spotlight* y anotaciones `roughjs` en HyperFrames en lugar de codificar bloques estáticos. **Prohibido pedir fondos genéricos decorativos.** |

---

## 2. Reglas de Guion, Contexto y Locución Matemática (`creacion-conectores` + `narracion_tts`)

1. **Voz recomendada:** `Charon` o `Kore` (tono claro, docente y pausado).
2. **Contexto y Conectores Obligatorios (`creacion-conectores`):** Nunca saltar directo a despejar sin contexto. Arrancar explicando el problema físico o práctico, presentar la **fórmula simbólica genérica ANTES del reemplazo numérico**, rescatar cada variable la primera vez que aparece y unir cada paso con conectores causales (*"El punto de partida..." → "Sin embargo..." → "Por eso, la idea clave es..." → "Así obtenemos..."*).
3. **Si usa infografía o imagen de Flow (Imagen → Análisis → `.tts`):** analizar primero la imagen generada antes de redactar el `.tts`, explicar qué se ve en la lámina completa y marcar progresivamente cada bloque o fórmula con zoom/*spotlight*/`roughjs` mientras se habla.
4. **Cero símbolos crudos en `.tts`:** Nunca escribas `x^2 + 3x = 0`, `∫`, `∑`, `≥`, `α` ni `dx` en el archivo `.tts`. Escríbelo en español hablado natural:
   - Mal: `"Calculamos ∂f/∂x = 2x + y para x=3."`
   - Bien: `"Calculamos la derivada parcial de efe respecto a equis, que resulta dos equis más ye, y evaluamos en equis igual a tres."`
5. **Ritmo por paso lógico:** Cada transformación algebraica importante debe corresponder a una cláusula de 10–15 palabras y llevar su marcador `/* @SYNC: "palabra" */` para `scripts/sync_beats_from_whisper.js`.

---

## 3. Reglas Técnicas en HyperFrames (Determinismo Obligatorio)

1. **Contrato de `<template>`:** Toda escena empieza con `<template>` y `#root` (`data-width="1280"`, `data-height="720"`, `24fps` por defecto; `1920x1080` solo si se pide explícitamente), prefijando todo el CSS con `#root `.
2. **KaTeX sin parpadeos:** Renderiza las expresiones con `katex.render(...)` al inicializar la escena (antes de armar el timeline de GSAP) para que el DOM ya tenga sus dimensiones finales.
3. **Transiciones entre pasos de una ecuación:**
   - Usa `gsap.set(...)` fuera del timeline para ocultar pasos futuros.
   - Usa `tl.fromTo(pasoAnterior, { opacity: 1, y: 0 }, { opacity: 0.28, y: -64, duration: 0.45, immediateRender: false }, tSync)` para conservar contexto visual sin tapar el paso nuevo.
4. **Prohibido en escenas:** `Math.random()`, `Date.now()`, `setTimeout`, `requestAnimationFrame`, `repeat: -1`, `tl.from(...)` o leer `getTotalLength()` dentro de `onUpdate`. Precalcula longitudes SVG antes del timeline.
5. **Trazabilidad cromática estándar (`creacion-conectores`):**
   - **Azul (`#2563eb`):** Datos de entrada explícitos o estado actual conocido.
   - **Celeste (`#0ea5e9`):** Parámetros de control, cotas o paso (`h`).
   - **Rojo (`#dc2626`):** Variable en cálculo activo o término que muta en este paso.
   - **Verde (`#16a34a`):** Resultado final o estabilizado del paso + `earshot` sfx sutil de confirmación (`ducked` a `0.32–0.50`).

---

## 4. Checklist de Escena Matemática

- [ ] Enunciado del problema visible y legible (mínimo 28 px equivalente en 1080p).
- [ ] Cada paso matemático tiene un cambio visual claro (color, flecha `roughjs` o gráfica sincronizada).
- [ ] La gráfica o visualización acompaña a la ecuación (layout 2 columnas: izquierda cálculo, derecha interpretación geométrica).
- [ ] Audio `.tts` libre de notación simbólica cruda y validado con `faster-whisper` (`transcribe_word_timestamps.py`).
