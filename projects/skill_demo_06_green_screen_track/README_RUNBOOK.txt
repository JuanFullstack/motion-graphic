========================================================================
MOTION GRAPHY STUDIO — RUNBOOK DE PRODUCCION (PowerShell 5.1)
Proyecto: 06 · Green Screen UI Track (Perspectiva matrix3d) (skill_demo_06_green_screen_track)
Habilidad: green-screen-ui-track | 1280x720 @ 24 fps | Voz: Puck
========================================================================

1. PREPARAR ENTORNO (FFmpeg en PATH — PowerShell 5.1 usa ';', nunca '&&')
   cd "d:\1\MOTION GRAPHY"
   $ffBin = "C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin"
   $env:PATH = "$ffBin;$env:PATH"

2. SINTETIZAR AUDIO NATURAL (Puck) + SINCRONIZAR timeline.json Y voice_01..03.wav
   node scripts/pregenerate_natural_audios.js --tts projects/skill_demo_06_green_screen_track/script.tts --sync

3. TRANSCRIBIR TIMESTAMPS EXACTOS PALABRA POR PALABRA (faster-whisper en CPU)
   & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/skill_demo_06_green_screen_track/timeline.json

4. SINCRONIZAR MARCAS /* @SYNC: "..." */ EN LAS 3 ESCENAS E index.html
   node scripts/sync_beats_from_whisper.js --project skill_demo_06_green_screen_track

5. GENERAR EFECTOS EN CPU CON EARSHOT (sfx_spec.json -> assets/sfx/*.wav)
   & "d:\1\MOTION GRAPHY\.venv\Scripts\earshot.exe" make --spec projects/skill_demo_06_green_screen_track/sfx_spec.json -o projects/skill_demo_06_green_screen_track/assets/sfx --format wav

6. QA TECNICO Y VISUAL (HyperFrames Check + Snapshot)
   npx.cmd hyperframes check projects/skill_demo_06_green_screen_track
   npx.cmd hyperframes snapshot projects/skill_demo_06_green_screen_track

7. RENDER FINAL A MP4 (720p @ 24 fps, seguro para CPU con --workers 1)
   npx.cmd hyperframes render projects/skill_demo_06_green_screen_track -o renders/skill_demo_06_green_screen_track.mp4 --fps 24 --quality standard --workers 1
