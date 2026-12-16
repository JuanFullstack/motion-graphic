====================================================================
MOTION GRAPHY STUDIO — RUNBOOK POWERSHELL 5.1
Proyecto: arp_routers_doodle_2d (1280x720 @ 24fps · Notebook Doodle 2D)
====================================================================

Descomprimir este archivo en la raíz del estudio:
  d:\1\MOTION GRAPHY\

Verificar que exista la carpeta:
  d:\1\MOTION GRAPHY\projects\arp_routers_doodle_2d\

Luego ejecutar en PowerShell 5.1 desde d:\1\MOTION GRAPHY\:

1. Preprocesado + creación de voz TTS (Charon) + Whisper + subtítulos + @SYNC + earshot SFX:
   node scripts/prepare_notebook_project.js --project arp_routers_doodle_2d --run-all

2. QA técnico y snapshots:
   npx.cmd hyperframes check projects/arp_routers_doodle_2d --json
   npx.cmd hyperframes snapshot projects/arp_routers_doodle_2d --at 5,35,70,105 --json

3. Ver en vivo sin renderizar (http://localhost:3100/ -> Canvas Vivo):
   node api/server.js

4. Render final seguro sin saturar CPU:
   npx.cmd hyperframes render projects/arp_routers_doodle_2d --workers 1 --fps 24 --quality standard -o renders/arp_routers_doodle_2d.mp4
