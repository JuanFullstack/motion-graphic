---
name: variety-audit
description: Auditoría anti-repetición para storyboards (variety_audit.py), Tone Matrix (references/tone-matrix.md) y analizador de ritmo por cortes de videos de referencia (breakdown.py). Adaptado de tugrawork-creator/saas-motion-kit (MIT). Usar antes de construir escenas para evitar que dos videos seguidos repitan las mismas entradas, easings, duraciones o transiciones.
---

# Variety Audit & Reference Breakdown

Mantiene la variedad creativa entre escenas y entre proyectos, sin imponer una arquitectura pesada. Adaptado de `tugrawork-creator/saas-motion-kit` (MIT).

---

## 1. Formato del Ledger en `STORYBOARD.md`

Agregá una tabla Markdown con la columna `transition_out` en el `STORYBOARD.md` de tu proyecto (por ejemplo `projects/<slug>/STORYBOARD.md`):

```markdown
- accent: #FF5A1F

| # | start | dur | tone | entrance | ease | dir | transition_out | new_component | notes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.0 | 2.4 | urgent | blur-words | expo.out | up | whip-pan | metric-stave | |
| 2 | 2.4 | 3.8 | trustworthy | mask-wipe | power3.out | left | carry-word | — | |
| 3 | 6.2 | 1.9 | bold | scale-slam | power4.out | center | iris-click | — | surprise |
```

> Si una repetición es intencional como motivo visual de la pieza, prefijala con `motif:` (ej. `motif:blur-words`) para que el auditor no la marque como error.

---

## 2. Ejecutar la auditoría (`variety_audit.py`)

```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\variety-audit\scripts\variety_audit.py projects/<slug>/STORYBOARD.md --history .hyperframes/motion-ledger.json
```

Para registrar el video una vez aprobado y evitar repetir recursos en los siguientes 3–5 proyectos:

```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\variety-audit\scripts\variety_audit.py projects/<slug>/STORYBOARD.md --history .hyperframes/motion-ledger.json --append "<slug>"
```

Qué detecta automáticamente:
- Transiciones, entradas, *easings* o direcciones repetidas en exceso.
- Planos con duraciones todas iguales (ritmo monótono).
- Falta de momento sorpresa o abuso del color acento.
- Incoherencias con la **Tone Matrix** (`references/tone-matrix.md`, ej. usar `back`/`elastic` en tono *calm* o *premium*).

---

## 3. Descomponer un video de referencia (`breakdown.py`)

Analiza cortes duros con FFmpeg, calcula cortes cada 10 s y genera un *contact sheet* (`sheet.jpg`) + borrador de `breakdown.md` acreditando al creador:

```powershell
# Asegurar FFmpeg en PATH antes de correrlo
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\variety-audit\scripts\breakdown.py ruta/referencia.mp4 --id 01 --creator "@autor" --title "Nombre" --out scratch/ref_01
```

*(Nota: solo se toma la gramática rítmica y estructura de planos; nunca copiar assets, música ni logos ajenos).*

---

## 4. Referencias de variedad incluidas

- **`references/tone-matrix.md`**: tabla tono → velocidad, *easings*, cámara, color, tipografía, transiciones y sonido.
- **`references/transition-atlas.md`**: catálogo de **24 transiciones narrativas** (Match Cut, Object/Type/Cursor Carry, Push-Through, Whip Pan, Focal Iris, Text Mask, etc.) con reglas de cuándo usarlas y qué evitar.
- **`references/component-forge.md`**: receta en 15 minutos para inventar al menos 1 componente propio por video en lugar de reciclar tarjetas genéricas.
