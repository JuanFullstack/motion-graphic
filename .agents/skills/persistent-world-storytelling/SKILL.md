---
name: persistent-world-storytelling
description: Arquitectura narrativa de "Un Mundo Persistente" con 3 altitudes de cámara (Mundo / Región / Detalle) y zonas seguras 9:16 para Reels/Shorts (720×1280 @ 24fps). Adaptado de nateherkai/hyperframes-student-kit (video-storytelling & short-form-edit). Usar en explicaciones largas o videos verticales donde cortar gráficos cada 4 segundos desorienta al espectador.
---

# Persistent World Storytelling & Vertical Safe Zones

En videos explicativos largos o verticales, **reemplazar el gráfico cada pocos segundos obliga al espectador a reorientarse desde cero**. Esta técnica organiza todo el video dentro de **un único espacio visual continuo** por el que viaja la cámara (`seek-safe-camera-rig`). Adaptado de `nateherkai/hyperframes-student-kit` (MIT).

---

## 1. Principio del Mundo Persistente

1. **Un solo lienzo lógico:** todo lo que el espectador ya vio permanece en su lugar dentro de `#world`. Lo nuevo se agrega o se conecta alrededor, nunca se resetea el universo.
2. **Gramática espacial fija:** definí una regla de dirección desde el minuto 0 y respetala todo el video (ejemplo: *izquierda → derecha* = flujo del proceso; *arriba* = capa usuario; *abajo* = infraestructura/base de datos). Si la rompés una vez, que sea intencional (ej. mostrar un rollback o error que vuelve hacia atrás).
3. **La cámara es el corte:** en lugar de *crossfades* o cortes de escena cada 4 s, usá `applyCam()` (`seek-safe-camera-rig`) para viajar entre **3 altitudes**:

| Altitud | Qué muestra | Cuándo usarla |
| :--- | :--- | :--- |
| **Mundo (0.5x – 1.0x)** | El sistema o mapa completo | Inicio (contexto), transiciones entre bloques y cierre (*payoff*) |
| **Región (1.25x – 1.5x)** | Un subsistema de 2–4 nodos | Explicar cómo interactúan dos piezas cercanas |
| **Detalle (1.7x – 2.2x)** | Un nodo, fórmula o UI puntual | Enfatizar un dato exacto o regla clave |

> **Regla de navegación:** movete siempre entre altitudes adyacentes (*Mundo ↔ Región ↔ Detalle*), evitando saltos bruscos de *Detalle* a otro *Detalle* lejano sin pasar antes por *Región* o *Mundo*.

---

## 2. Regla de Spotlight & Open Loops

- Cuando hacés foco en una zona, bajá la opacidad/contraste de las zonas vecinas (`opacity: 0.25`) en lugar de borrarlas: el cerebro sigue sabiendo *dónde está* dentro del mapa global.
- **Open Loop espacial:** mostrá al inicio un nodo o casilla vacía/bloqueada en el mapa general y regresá a completarlo al final como cierre.

---

## 3. Formato Vertical 9:16 (`720×1280 @ 24fps`) — Reels / YouTube Shorts

- **Gancho visual obligatorio en `≤ 1.8 s`:** el primer segundo ya debe plantear la tensión o mostrar la pieza clave en movimiento (prohibido arrancar con intro de logo).
- **Zonas seguras de UI de plataforma (NO tapar con subtítulos ni títulos clave):**
  - **Margen superior:** dejar `≥ 130 px` libres (barra de estado / "Siguiendo").
  - **Margen inferior:** dejar `≥ 260 px` libres (descripción, usuario y barra de audio de Reels/TikTok/Shorts).
  - **Borde derecho:** dejar `≥ 110 px` libres en el tercio inferior (botones de Like/Comentarios/Compartir).
  - **Zona óptima de subtítulos y foco:** franja central-media entre `y = 220 px` y `y = 940 px` (sobre alto `1280 px`).
