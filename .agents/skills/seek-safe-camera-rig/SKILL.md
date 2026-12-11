---
name: seek-safe-camera-rig
description: Seek-safe Camera Rig y reglas de dirección de cámara para HyperFrames (2D pan/zoom y 3D sin texto borroso). Extraído de huashu-design. Usar cuando una escena o infografía necesite encuadres dinámicos, push-in, pull-out, pan o rotación 3D manteniendo el HUD/subtítulos fijos y deterministas.
---

# Seek-Safe Camera Rig (HyperFrames)

Patrón liviano y determinista para separar **movimiento de cámara** del **movimiento de elementos**, evitando que ambos peleen por el mismo `transform` y evitando texto borroso en 3D.

---

## 1. Estructura DOM obligatoria (`#viewport → #camera → #world → #hud`)

Configuración por defecto del estudio: **`1280×720` (`720p`) @ `24 fps`** (o `720×1280` en vertical 9:16). Usar `W / 2` y `H / 2` en lugar de valores fijos.

```html
<template>
  <div id="root" data-composition-id="scene_01" data-width="1280" data-height="720" data-duration="12">
    <div id="viewport">
      <div id="camera">
        <div id="world">
          <!-- Aquí van la infografía, tarjetas y elementos animados -->
        </div>
      </div>
      <div id="hud">
        <!-- Zócalos, subtítulos y marcas fijas: hermanos de #camera, nunca se deforman -->
      </div>
    </div>
  </div>
</template>
```

```css
#root #viewport {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
#root #camera {
  position: absolute;
  inset: 0;
  perspective-origin: 50% 50%;
}
#root #world {
  position: absolute;
  inset: 0;
  transform-origin: 0 0;
}
#root #hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
```

---

## 2. Proxy `cam` + `applyCam()` / `applyCam3d()` (100% Seek-Safe)

La cámara es un objeto plano cuyos valores se animan en la `timeline` pausada; cada `onUpdate` recalcula el estado DOM completo desde cero (funciona al hacer *scrub* hacia adelante o atrás).

```js
const W = 1280, H = 720;
const CX = W / 2, CY = H / 2;

const cam = { cx: CX, cy: CY, zoom: 1, rotX: 0, rotY: 0, rotZ: 0, persp: 1200 };
// En sub-composiciones HyperFrames, usar document.querySelector con IDs únicos por escena (ej. #s2-camera, #s2-world)
const camEl = document.querySelector("#camera");
const world = document.querySelector("#world");

// Modo 2D (zoom + pan sobre infografías o UI plana)
function applyCam() {
  world.style.transform =
    `translate(${CX - cam.cx * cam.zoom}px, ${CY - cam.cy * cam.zoom}px) scale(${cam.zoom})`;
}

// Modo 3D (rotX / rotY / rotZ): usa CSS `zoom` en lugar de `scale`
// para que Chromium rasterice el texto nítido al tamaño real y no borroso.
function applyCam3d() {
  camEl.style.perspective = `${cam.persp * cam.zoom}px`;
  world.style.zoom = cam.zoom;
  world.style.transformOrigin = `${cam.cx}px ${cam.cy}px`;
  world.style.transform =
    `translate(${CX / cam.zoom - cam.cx}px, ${CY / cam.zoom - cam.cy}px)` +
    ` rotateY(${cam.rotY}deg) rotateX(${cam.rotX}deg) rotateZ(${cam.rotZ}deg)`;
}
```

> **Regla crítica:** nunca apliques `will-change: transform` en `#world` si la cámara escala texto o UI (genera textura borrosa al hacer zoom).

---

## 3. Duración logarítmica de zoom (`zoomDur`)

Una duración fija hace que un zoom de `1x → 1.3x` se sienta lento y uno de `1x → 2.3x` se sienta brusco. Usá escala logarítmica para mantener velocidad visual constante (`1x → 2x` ≈ `0.55 s`):

```js
function zoomDur(z1, z2) {
  return gsap.utils.clamp(0.30, 0.94, 0.55 * Math.abs(Math.log(z2 / z1)) / Math.LN2);
}
```

Ejemplo en timeline de HyperFrames:

```js
tl.to(cam, {
  cx: 420,
  cy: 260,
  zoom: 1.65,
  duration: zoomDur(1, 1.65),
  ease: "power3.inOut",
  onUpdate: applyCam,
}, 2.40);
```

---

## 4. Presupuesto anti-mareo y reglas de dirección

1. **Intervalo mínimo entre movimientos:** ≥ `2.6–3.0 s` entre cambios de plano (≤ `4–5` movimientos en cualquier ventana de 15 s).
2. **Zoom mínimo útil:** ≥ `1.25x` (debajo de eso parece temblor accidental, excepto el micro-empuje inicial `1.06x → 1.0x`).
3. **Zoom máximo seguro:** ≤ `2.3x` (salvo SVG vectorial o infografía de muy alta resolución).
4. **Move on pause:** no muevas la cámara en mitad de una frase larga o durante un *scroll* de pantalla; iniciá el *push-in* ~`0.15 s` antes del concepto clave o en pausas entre cláusulas (`word_timestamps.json`).
5. **Zoom vs. Dolly:** contenido plano (UI, infografías, tablas) → `applyCam()` (2D zoom). Escenas con capas frente/medio/fondo → `applyCam3d()` o `translateZ`.
6. **Cierre limpio:** terminá con un *pull-out* de ~`0.55 s` y al menos `0.8 s` de reposo final sin movimiento.
