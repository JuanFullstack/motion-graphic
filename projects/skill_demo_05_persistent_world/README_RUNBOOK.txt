===========================================================================
MOTION GRAPHY STUDIO · RUNBOOK POWERSHELL 5.1
Proyecto: 05 · skill_demo_05_persistent_world (persistent-world-storytelling)
===========================================================================

1. DESCOMPRIMIR EN LA RAÍZ DEL ESTUDIO
   Descomprimí este archivo directamente en:
   d:\1\MOTION GRAPHY\
   Verificá que quede creada la carpeta:
   d:\1\MOTION GRAPHY\projects\skill_demo_05_persistent_world\

2. ABRIR POWERSHELL 5.1 EN LA RAÍZ DEL ESTUDIO
   Set-Location "d:\1\MOTION GRAPHY"

3. PRE-GENERAR LOCUCIÓN TTS (VOZ PUCK) Y SINCRONIZAR DURACIONES
   node scripts/pregenerate_natural_audios.js --tts projects/skill_demo_05_persistent_world/script.tts --sync

4. TRANSCRIBIR TIMESTAMPS PALABRA POR PALABRA (FASTER-WHISPER)
   & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/skill_demo_05_persistent_world/timeline.json

5. SINCRONIZAR MARCAS /* @SYNC: "palabra" */ EN ESCENAS E INDEX.HTML
   node scripts/sync_beats_from_whisper.js --project skill_demo_05_persistent_world

6. SINTETIZAR SFX EN CPU CON EARSHOT
   if (Test-Path ".\tools\earshot.exe") {
     .\tools\earshot.exe --spec projects/skill_demo_05_persistent_world/sfx_spec.json
   } elseif (Get-Command earshot.exe -ErrorAction SilentlyContinue) {
     earshot.exe --spec projects/skill_demo_05_persistent_world/sfx_spec.json
   }

7. VERIFICAR COMPOSICIÓN HYPERFRAMES Y TOMAR SNAPSHOTS DE QA
   npx.cmd hyperframes check projects/skill_demo_05_persistent_world
   npx.cmd hyperframes snapshot projects/skill_demo_05_persistent_world --at 0,9,18,32,46,60,74

8. PREVISUALIZAR EN CANVAS VIVO
   Abrí http://localhost:3100/ y seleccioná "05 · Persistent World Storytelling".

9. RENDER FINAL A MP4 (720p @ 24fps, 1 WORKER PARA CUIDAR CPU)
   npx.cmd hyperframes render projects/skill_demo_05_persistent_world --workers 1 --fps 24 --quality standard -o renders/skill_demo_05_persistent_world.mp4
