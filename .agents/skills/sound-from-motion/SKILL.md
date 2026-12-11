---
name: sound-from-motion
description: Deriva propiedades acústicas (tono, decaimiento, paneo estéreo, brillo y momento exacto de ataque) directamente desde la geometría (x, y, w, h) y el easing de cada animación en HyperFrames. Incluye scripts/sound-sheet.mjs (AgentsORG/design-engineering, MIT) para sintetizar un stem estéreo determinista desde cues.json. Usar en promos UI/SaaS sin voz o para sincronizar SFX geométricos sin adivinar tiempos.
---

# Sound From Motion (Audio derivado del movimiento)

En lugar de elegir sonidos genéricos al azar, cada cue acústico se calcula matemáticamente desde el tamaño, la posición y la curva de movimiento del elemento en el canvas (`1280×720 @ 24 fps` por defecto). Adaptado de `AgentsORG/design-engineering` (MIT).

---

## 1. Reglas de mapeo Geometría → Sonido

| Propiedad visual | Propiedad sonora | Fórmula / Criterio |
| :--- | :--- | :--- |
| **Tamaño** ($\sqrt{w \cdot h}$) | Frecuencia y decaimiento | Elemento chico (60 px) → agudo y corto (~5 kHz, 165 ms). Elemento grande (460 px) → grave y largo (~1.1 kHz, 600 ms). |
| **Posición $X$** | Paneo estéreo | `pan = clamp((x / W - 0.5) * 1.4, -0.7, 0.7)` (nunca 100% izquierda/derecha). |
| **Posición $Y$** | Brillo del ataque | Más arriba en pantalla = ataque más brillante. |
| **Easing del tween** | Cuadro de contacto (`t`) | En entradas desaceleradas (`power3.out`), el impacto ocurre al **~85% de la duración** (`t_inicio + 0.85 * dur`), nunca en el cuadro 0. |
| **Whoosh / Aire** | Pico (`apex`) | `apex` = fracción donde el objeto va más rápido (`1.0` en salida acelerada, `0.5` en `inOut`, `~0.15` en entrada desacelerada). |
| **Tolerancia ITU-R BT.1359** | Sincronía | El audio **nunca** debe adelantarse al contacto visual; objetivo: `0` a `+30 ms` después del cuadro de contacto. |

---

## 2. Formato de `cues.json` y render del stem

Creá `projects/<slug>/audio_cues.json`:

```json
{
  "canvas": { "w": 1280, "h": 720 },
  "fps": 24,
  "duration": 12,
  "bed": {
    "root": 43.1,
    "level": -22,
    "pad": -31,
    "in": 0,
    "out": 11.6,
    "gainPoints": [[0, -9], [2.9, -2], [5.9, 0]],
    "dropouts": [{ "t": 6.95, "dur": 0.6, "keep": "pad" }]
  },
  "cues": [
    { "id": "s1-title", "kind": "thud",  "t": 0.90, "x": 640, "y": 320, "w": 860, "h": 96 },
    { "id": "s1-chip",  "kind": "click", "t": 2.34, "x": 980, "y": 210, "w": 120, "h": 44 },
    { "id": "s1-type",  "kind": "type",  "t": 2.80, "n": 10, "every": 0.11, "jitter": 0.35, "x": 640, "y": 420, "w": 300, "h": 40 }
  ]
}
```

> **Tip:** si el video ya tiene locución (`voice_XX.wav`), **omití `"bed"`** en `cues.json` y dejá solo los SFX puntuales (`click`, `pop`, `whoosh`, `riser`, `impact`) para no competir con la voz.

### Ejecutar el generador determinista (Node puro, cero dependencias):

```powershell
node .agents/skills/sound-from-motion/scripts/sound-sheet.mjs projects/<slug>/audio_cues.json --out projects/<slug>/assets/sfx/stem_motion.wav --peak -1.5 --report
```

- `--report` imprime cada *onset* en segundos y cuadros, frecuencia, duración y paneo para auditar contra tu timeline.
- Montá el archivo único `assets/sfx/stem_motion.wav` en `index.html` con `data-start="0"` e `id="sfx-stem"` para mantener sincronía exacta de 1 solo clip.

---

## 3. Generar una familia coherente de 6 SFX UI (`sound-family.mjs`)

Si necesitás los 6 sonidos base (`tick`, `tap`, `send`, `receive`, `error`, `success`) compartiendo un mismo material acústico sin depender de internet ni API keys (modo `synth` offline):

```powershell
node .agents\skills\sound-from-motion\scripts\sound-family.mjs .agents\skills\sound-from-motion\scripts\sound-family.example.json --out projects/<slug>/assets/sfx --provider synth
```

---

## 4. Cuándo usar `sound-from-motion` vs. `earshot` / `real-sound`
- **UI motion / SaaS / diagramas sin voz:** usá `sound-from-motion` (`sound-sheet.mjs` o `sound-family.mjs`) para derivar clics, *thuds*, *whooshes* y cama subarmónica exacta.
- **Foley orgánico / videos narrados con `faster-whisper`:** usá `earshot` o `real-sound` y anclá con `sync_beats_from_whisper.js`.
