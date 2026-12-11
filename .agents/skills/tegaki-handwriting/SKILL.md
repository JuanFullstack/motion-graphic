---
name: tegaki-handwriting
description: Animación de escritura a mano trazo por trazo desde cualquier fuente real usando Tegaki (gkurt/tegaki). Usar cuando el video necesite títulos caligráficos, firmas, notas manuscritas o anotaciones que se escriben solas sobre el lienzo o infografía en HyperFrames.
---

# Tegaki Handwriting (Escritura a mano desde fuentes reales)

Genera SVGs vectoriales que se escriben trazo por trazo usando **HarfBuzz WASM** (respeta ligaduras, tildes, ñ, RTL y trazos reales sin dibujar paths a mano). Adaptado de `gkurt/tegaki` (MIT).

---

## 1. Generación rápida por CLI (sin tocar `package.json`)

Ejecutar desde PowerShell en la carpeta del proyecto (`projects/<slug>/assets/`):

```powershell
npx.cmd tegaki "Arquitectura de Red" --font caveat --mode once -o projects/<slug>/assets/titulo_mano.svg --size 96 --color "#1E293B"
```

### Opciones útiles del CLI
- `--font`: fuentes integradas listas para usar:
  - Latin cursiva/manuscrita: `caveat`, `tangerine`, `italianno`, `parisienne`
  - Single-line plotter (trazo fino real de lapicera): `hershey-script`, `ems-allure`
  - Otros scripts: `klee-one` (JP), `lxgw-wenkai` (CN), `nanum-pen-script` (KR), `amiri` (AR), `suez-one` (HE), `tillana` (Devanagari), `atma` (Bengali)
- `--mode`:
  - **`once`** (recomendado para HyperFrames si usás animación CSS finita; **NUNCA** uses `loop` porque `infinite` rompe el chequeo determinista).
  - **`static`** (ideal si querés animar cada trazo desde GSAP para clavarlo exacto a `word_timestamps.json`).
- `--stagger 80%`: solapamiento entre letras (más bajo = más continuo; más alto = letra por letra).
- `--stroke-easing ease-in-out-cubic`
- `--plugins '[["glow", {"radius": 0.12, "color": "#38bdf8"}], "taper"]'`

---

## 2. Integración Seek-Safe en HyperFrames (`<template>`)

### Opción A — Control total por GSAP (recomendada para sincronizar con voz)
1. Generá el SVG con `--mode static` (o tomá los `<path>` generados y quitá las reglas `@keyframes` infinitas del `<style>` interno).
2. Incrustá el SVG inline dentro de `compositions/scene_XX.html` y animá sus trazos con `strokeDasharray` / `strokeDashoffset` en `window.__timelines["scene_XX"]`:

```js
// Al construir la timeline (fuera de onUpdate):
const strokes = [...root.querySelectorAll("#handwriting-svg path")];
strokes.forEach((p) => {
  const len = p.getTotalLength();
  gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
});

// Sincronizado con el timestamp exacto de la palabra hablada:
tl.to(strokes, {
  strokeDashoffset: 0,
  duration: 0.35,
  stagger: 0.06,
  ease: "power2.out",
}, t_palabra);
```

### Opción B — SVG directo con `--mode once` y `data-start`
Si colocás el SVG con `@keyframes` finitos (`1 forwards`, nunca `infinite`) dentro de un contenedor `.clip` con `data-start` y `data-duration`, HyperFrames sincroniza el tiempo de la animación CSS automáticamente con el clip.

> **Importante (verificado en pruebas reales):**
> - Revisá que el SVG no contenga `infinite` en `<style>`. Si dice `infinite`, reemplazalo por `1 forwards` o pasá a la Opción A con GSAP.
> - Si insertás más de un SVG de Tegaki en la misma escena, renombrá `id="tk-clip"` y `url(#tk-clip)` a un ID único por bloque (`tk-clip-1`, `tk-clip-2`).
> - En `caveat`, caracteres como la `ñ` pueden quedar omitidos si la fuente de trazos no incluye ese glifo (revisá el warning de consola de `tegaki`).
> - En scripts dentro de `<template>` de HyperFrames, usá `document.querySelector(...)` (nunca `document.currentScript.closest("#root")`).
