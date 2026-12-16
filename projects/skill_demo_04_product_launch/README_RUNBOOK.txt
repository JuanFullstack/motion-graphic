========================================================================
MOTION GRAPHY STUDIO — RUNBOOK DE PRODUCCION (PowerShell 5.1)
Proyecto: 04 · skill_demo_04_product_launch (Habilidad: product-launch-motion)
Resolucion: 1280x720 @ 24 fps | Voz: Puck | Duracion estimada: ~73s
========================================================================

0. DESCOMPRIMIR EN LA RAIZ DEL ESTUDIO
   Extraer el .zip directamente en: d:\1\MOTION GRAPHY\
   Verificar que queden creados:
   - projects\skill_demo_04_product_launch\project.json
   - projects\skill_demo_04_product_launch\script.tts
   - projects\skill_demo_04_product_launch\index.html
   - projects\skill_demo_04_product_launch\sfx_spec.json
   - projects\skill_demo_04_product_launch\compositions\scene_01_one_shape.html
   - projects\skill_demo_04_product_launch\compositions\scene_02_springs_edge.html
   - projects\skill_demo_04_product_launch\compositions\scene_03_cursor_odometer.html

1. PREPARAR ENTORNO (FFmpeg en PATH — PowerShell 5.1 usa ';', nunca '&&')
   cd "d:\1\MOTION GRAPHY"
   $ffBin = "C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin"
   $env:PATH = "$ffBin;$env:PATH"

2. SINTETIZAR AUDIO NATURAL (Puck) + SINCRONIZAR timeline.json Y voice_01..03.wav
   node scripts/pregenerate_natural_audios.js --tts projects/skill_demo_04_product_launch/script.tts --sync

3. TRANSCRIBIR TIMESTAMPS EXACTOS PALABRA POR PALABRA (faster-whisper en CPU)
   & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/skill_demo_04_product_launch/timeline.json

4. SINCRONIZAR MARCAS /* @SYNC: "..." */ EN LAS 3 ESCENAS E index.html
   node scripts/sync_beats_from_whisper.js --project skill_demo_04_product_launch

5. GENERAR EFECTOS UI/MOTION EN CPU CON EARSHOT (sfx_spec.json -> assets/sfx/*.wav)
   & "d:\1\MOTION GRAPHY\.venv\Scripts\earshot.exe" make --spec projects/skill_demo_04_product_launch/sfx_spec.json -o projects/skill_demo_04_product_launch/assets/sfx --format wav

6. QA TECNICO Y VISUAL (HyperFrames Check + Snapshot)
   npx.cmd hyperframes check projects/skill_demo_04_product_launch
   npx.cmd hyperframes snapshot projects/skill_demo_04_product_launch

   (Opcional: previsualizar en vivo en http://localhost:3100/ usando Canvas Vivo)

7. RENDER FINAL A MP4 (720p @ 24 fps, seguro para CPU con --workers 1)
   npx.cmd hyperframes render projects/skill_demo_04_product_launch -o renders/skill_demo_04_product_launch.mp4 --fps 24 --quality standard --workers 1
