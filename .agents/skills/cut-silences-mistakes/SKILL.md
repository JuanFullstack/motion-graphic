---
name: cut-silences-mistakes
description: Corta silencios/aire muerto y detecta errores hablados (tartamudeos, repeticiones, tomas fallidas) desde grabaciones reales de video/cámara usando transcripciones palabra a palabra y FFmpeg. Adaptado de nateherkai/hyperframes-student-kit (MIT). Usar cuando haya que editar metraje grabado real (talking-head, tutoriales grabados, Reels/Shorts) antes de pasarlo a HyperFrames.
---

# Cut Silences & Spoken Mistakes (Edición de metraje real por transcripción)

Pipeline en 2 pasos seguros para limpiar videos grabados a cámara usando un JSON de transcripción palabra a palabra (`{ words: [{ text, start, end }] }`, compatible con `scripts/transcribe_word_timestamps.py` de este estudio o ElevenLabs Scribe) + FFmpeg. Adaptado de `nateherkai/hyperframes-student-kit` (MIT).

> **Prerrequisito en Windows:** asegurá `ffmpeg` y `ffprobe` en `$env:PATH` antes de usar `--apply`.

---

## Paso 1 · Cortar silencios (`cut-silences.mjs`)

Elimina aire muerto al inicio/final y recorta pausas largas entre palabras dejando una respiración natural (`--gap 0.55` por defecto), **sin** tocar palabras habladas.

```powershell
# 1) Planificar solamente (genera EDL + transcript re-sincronizado, no toca el video):
node .agents\skills\cut-silences-mistakes\scripts\cut-silences.mjs ruta\transcript.json --out-dir projects/<slug>/assets

# 2) Generar el video recortado con FFmpeg (--apply):
node .agents\skills\cut-silences-mistakes\scripts\cut-silences.mjs ruta\transcript.json --video ruta\raw.mp4 --out-dir projects/<slug>/assets --output projects/<slug>/assets/silenced.mp4 --apply
```

Genera `<stem>.silence-edl.json`, `<stem>.silence-transcript.json` (con los tiempos recalculados) y `<stem>.silence-decisions.md`.

---

## Paso 2 · Detectar y recortar errores hablados (`find-cut-candidates.mjs` + `apply-cuts.mjs`)

Siempre con **revisión humana/agente antes de renderizar**, porque una repetición enfática ("nunca, nunca") se parece mecánicamente a un error:

```powershell
# 1) Detectar candidatos (tartamudeos, retomas duplicadas, arranques en falso):
node .agents\skills\cut-silences-mistakes\scripts\find-cut-candidates.mjs projects/<slug>/assets/transcript.silence-transcript.json --out-dir projects/<slug>/assets
```

Revisá el archivo `<stem>.cut-candidates.md` generado y creá `approved_cuts.json` únicamente con los rangos que realmente querés eliminar:

```json
{
  "cuts": [
    { "start": 12.40, "end": 15.10, "reason": "retake de la frase inicial" }
  ]
}
```

```powershell
# 2) Aplicar únicamente los cortes aprobados:
node .agents\skills\cut-silences-mistakes\scripts\apply-cuts.mjs projects/<slug>/assets/transcript.silence-transcript.json --cuts projects/<slug>/assets/approved_cuts.json --video projects/<slug>/assets/silenced.mp4 --output projects/<slug>/assets/clean_take.mp4 --out-dir projects/<slug>/assets --apply
```

El resultado (`clean_take.mp4` + `*.mistakes-transcript.json`) queda listo para montarse en HyperFrames con subtítulos exactos.
