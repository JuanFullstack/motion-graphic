---
name: product-launch-motion
description: Gramática de motion para promos SaaS y product launches estilo Linear / Dribbble en HyperFrames: continuidad de una sola forma (one shape, never cut), resortes cerrados seek-safe, estiramiento leading/trailing, cursor con física real y cross-blur swaps. Adaptado de AbubakrChan/product-launch-motion.
---

# Product Launch Motion (One Shape, Never Cut)

Patrones avanzados para demos de software y videos de lanzamiento sin cortes duros, 100% compatibles con el *seek* determinista de HyperFrames (`1280×720 @ 24 fps`). Adaptado de `AbubakrChan/product-launch-motion` (MIT).

---

## 1. Principios de dirección

1. **Una sola forma, sin cortes duros:** en lugar de cortar entre tarjetas distintas, un único contenedor muta posición, ancho, alto, `border-radius` y color mientras su contenido interior hace un intercambio rápido con *cross-blur*.
2. **El cursor provoca cada cambio:** el cursor no "flota" decorativamente; viaja, inclina su ángulo con la velocidad, presiona (`scale` + onda breve), arrastra controles (*direct manipulation*) y dispara la siguiente mutación de la UI.
3. **Resorte cerrado (100% Seek-Safe):** **prohibido** usar librerías con estado acumulado (`react-spring`). Usá la respuesta escalón analítica en función pura de `t`.

---

## 2. Resortes cerrados y `Track` determinista

Podés usar este helper liviano (~15 líneas) dentro de `hf-seek` o combinado con un proxy GSAP:

```js
// Respuesta escalón de resorte amortiguado (0 → 1) — función pura de tau = t - t_evento
function stepR(tau, { w = 24, z = 0.85 } = {}) {
  if (tau <= 0) return 0;
  if (z >= 1) {
    const x = w * tau;
    return 1 - Math.exp(-x) * (1 + x);
  }
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * tau) * (Math.cos(wd * tau) + (z * w / wd) * Math.sin(wd * tau));
}

class SpringTrack {
  constructor(v0) { this.v0 = v0; this.cur = v0; this.ev = []; }
  to(t, v, sp) {
    if (v !== this.cur) { this.ev.push([t, v - this.cur, sp]); this.cur = v; }
    return this;
  }
  at(t) {
    let v = this.v0;
    for (const [ti, d, sp] of this.ev) v += d * stepR(t - ti, sp);
    return v;
  }
}
```

### Guía de amortiguamiento (`z`)
- `z = 1.0`: cámara, texto y paneles serios (cero rebote).
- `z = 0.72–0.90`: tarjetas UI y controles con mínimo *overshoot* elegante.
- *Anticipación de llegada:* un resorte arranca en su evento; si el impacto visual debe coincidir con un beat `T`, dispará `.to(T - 0.25, ...)` según la rigidez `w`.

---

## 3. Estiramiento *Edge-Split* (Toggles, Pills, Tabs)

Para que un indicador de pestaña o *knob* de toggle se estire naturalmente al viajar, animá su borde izquierdo y derecho con **resortes de distinta rigidez**:

```js
// El borde delantero corre rápido (w=34), el trasero lo sigue (w=19) → estiramiento orgánico
const leftEdge  = new SpringTrack(4).to(tClick, 44, { w: 19, z: 0.9 });
const rightEdge = new SpringTrack(44).to(tClick, 84, { w: 34, z: 0.9 });
// En renderAt(t): el.style.left = `${L}px`; el.style.width = `${R - L}px`;
```

---

## 4. Intercambio de contenido con Cross-Blur (`vis`)

El texto anterior sale rápido y antes que entre el nuevo para que nunca se superpongan:

```js
function vis(t, tin, tout, dOut = 0.12) {
  const e = stepR(t - tin, { w: 26, z: 1 });
  const x = tout == null ? 0 : Math.min(1, Math.max(0, (t - tout) / dOut));
  const xo = x * x;
  return {
    opacity: e * (1 - xo),
    blur: (1 - e) * 10 + xo * 10,
    dy: (1 - e) * 16 - xo * 10,
  };
}
```

---

## 5. Física de Cursor + Estela determinista

- **Inclinación dinámica:** `lean = clamp(-vx * 0.0045, -14, 14)` grados (derivada finita usando `x(t) - x(t - 0.01)`).
- **Click físico:** `pressScale = 1 - 0.16 * Math.exp(-Math.pow((t - tClick) / 0.045, 2))` (el sonido de click va en `tClick`, nunca antes).
- **Estela en `<canvas>`:** muestrear la posición pura del cursor en `t - k * 0.009` (`k = 0..20`). Al ser función pura de `t`, es 100% *seek-safe*.
- **Motion Blur nativo de HyperFrames:** en lugar de renderizar subframes externos, activá `data-motion-blur="on"` en `#root` cuando la escena tenga movimientos rápidos y validá con `npx.cmd hyperframes check`.
- **Odómetro de dígitos:** encerrar cada dígito en su columna con `clip-path: inset(0 -40px)` (recorte vertical únicamente) para evitar saltos horizontales con fuentes proporcionales.
