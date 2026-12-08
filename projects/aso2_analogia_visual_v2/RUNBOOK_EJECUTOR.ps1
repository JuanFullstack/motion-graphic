# Runbook PowerShell 5.1 — Proyecto aso2_analogia_visual_v2
# 1. Guardar las 48 imágenes generadas con Google Flow en projects/aso2_analogia_visual_v2/assets/beats/
#    siguiendo los nombres exactos de MAPA_ASSETS_GOOGLE_FLOW.md (s01_b1.jpg ... s16_b3.jpg)

$PY = "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe"

# 2. Generar audios TTS naturales con Charon (Audio-First)
node scripts/pregenerate_natural_audios.js --tts projects/aso2_analogia_visual_v2/script.tts --voice Charon --tail 0.45

# 3. Transcribir timestamps exactos palabra por palabra (genera word_timestamps_guia.txt)
& $PY scripts/transcribe_word_timestamps.py projects/aso2_analogia_visual_v2/timeline.json

# 4. Generar SFX locales con Earshot (leer peak_s en assets/sfx/manifest.json)
& "d:\1\MOTION GRAPHY\.venv\Scripts\earshot.exe" make --spec projects/aso2_analogia_visual_v2/sfx_spec.json -o projects/aso2_analogia_visual_v2/assets/sfx --format wav

# 5. PAUSA DE EDICIÓN (IA local):
#    - Reemplazar cada /* @SYNC: "palabra" */ en compositions/scene_01..16.html con word_timestamps_guia.txt (+0.2s en scene_01).
#    - Actualizar data-start y data-duration de escenas, voces y total en index.html desde timeline.json.
#    - Ajustar data-start de SFX en index.html a (t_palabra_global - peak_s).

# 6. QA estructural, capturas de verificación y render final 1080p @ 30fps
npx.cmd hyperframes check -c projects/aso2_analogia_visual_v2/index.html; `
npx.cmd hyperframes snapshot -c projects/aso2_analogia_visual_v2/index.html; `
npx.cmd hyperframes render -c projects/aso2_analogia_visual_v2/index.html -o renders/aso2_analogia_visual_v2.mp4 --fps 30 --quality looks
