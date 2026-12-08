# HANDOFF — Video Proyecto Final ASOII (FACET — UNT)

> **Contexto rápido para continuar en un chat nuevo:** Este proyecto es un video didáctico de estudio sobre el Trabajo Final de Cátedra de **Administración de Sistemas Operativos II (ASOII)** — *Juan Francisco Cano & Adrián Flores* (FACET, UNT): **"Implementación de Políticas de Cuenta de Usuarios y Personalización de Escritorios usando GPO y Unidades Organizativas"** en Windows Server 2012 R2 + Active Directory + Windows 8 + PowerShell.

---

## 1. Estado Actual del Proyecto
Ya existe una **versión completa renderizada de 13 escenas (`13m 03s` · `1920×1080` · `30 fps`)** cubriendo el 100% del informe técnico:
- **Carpeta del proyecto:** `d:\1\MOTION GRAPHY\projects\estudio_aso2_clase_completa\`
- **Video renderizado actual:** `d:\1\MOTION GRAPHY\renders\estudio_aso2_clase_completa.mp4` (`33.9 MB`)
- **Guion `.tts` (13 escenas):** `d:\1\MOTION GRAPHY\projects\estudio_aso2_clase_completa\script.tts` (copia en `scripts_tts/estudio_aso2_clase_completa.tts`)
- **Composición raíz:** `projects/estudio_aso2_clase_completa/index.html` (incluye fallback de **Canvas Vivo** para `localhost:3100`)
- **Metadatos dashboard (`localhost:3100`):** `projects/estudio_aso2_clase_completa/project.json`
- **13 Escenas (`compositions/`):**
  1. `scene_01_problema_ad.html` — El problema (50 PCs aisladas) + Active Directory (`versionGui`, `192.168.1.10`, `aasoCANOJUAN.com`)
  2. `scene_02_ou_vs_grupos.html` — `dsa.msc` (`EmpresaNOA`: Administración, Ventas, Tecnología) + OU vs. Grupos (`GG_Ventas`, `GG_IT_Users`, `cgomez`)
  3. `scene_03_gpc_gpt.html` — Almacenamiento dual **GPC** (`ntds.dit`, `CN=Policies,CN=System`, GUID, DACL) + **GPT** (`SYSVOL`, `GPT.INI`, `.admx`, `GptTmpl.inf`)
  4. `scene_04_regla_lsdou.html` — Regla **LSDOU**, ejemplo de conflicto (Dominio azul vs. OU Ventas naranja) + Startup vs. Logon
  5. `scene_05_politica_contrasenas.html` — `Default Domain Policy` (`Kerberos` + `PDC Emulator`, 10 chars, complejidad, 42 días + ejemplo `ventas2026 ❌` vs `V3nt@s#2026 ✅`)
  6. `scene_06_bloqueo_cuentas.html` — `Account Lockout Policy` (3 fallos → 30 min + mensaje literal de bloqueo al 4.º intento)
  7. `scene_07_fondo_unc.html` — `GPO_Ventas_Desktop`: Fondo institucional UNC `\\versionGui\Recursos\fondo_institucional.jpg` (Fill) vs. ruta local `C:\`
  8. `scene_08_bloqueo_panel.html` — `Prohibit access to Control Panel and PC settings` (`control.exe` y PC Settings bloqueados)
  9. `scene_09_redireccion_carpetas.html` — Redirección de `Documentos` hacia `\\versionGui\OficinaXCarpetasPersonales\%username%\Documents` (ejemplo PC-1 → falla → PC-2)
  10. `scene_10_excepcion_deny.html` — Filtrado de seguridad (`Delegation → Advanced → GG_IT_Users → Deny Apply Group Policy`, regla `DENY > ALLOW`)
  11. `scene_11_powershell.html` — Consola azul de PowerShell con los 4 cmdlets reales (`New-ADOrganizationalUnit -ProtectedFromAccidentalDeletion $false`, `New-ADGroup`, `New-ADUser` con `"a.01234567"`, `Add-ADGroupMember`)
  12. `scene_12_validacion_cliente.html` — Validación en `windows8` (`192.168.1.30`): `gpupdate /force`, `gpresult /r`, `rsop.msc`, cartel de restricción de `control.exe` y acceso libre de `tuser`
  13. `scene_13_recomendaciones_resumen.html` — **Tabla 1** (matriz de 5 pruebas), 2 recomendaciones (**Central Store** en `SYSVOL\Policies\PolicyDefinitions` y evitar fragmentación de GPOs) + 6 pilares de examen + créditos cátedra (Ortega & Jaimovich, Módulos 3 y 6)
- **Audios ya sintetizados (`Charon`):** `projects/estudio_aso2_clase_completa/assets/voice/voice_01.wav` .. `voice_13.wav` (también en `audio_cache/`)
- **SFX locales (`Earshot`):** `projects/estudio_aso2_clase_completa/assets/sfx/` (`scene_cut.wav`, `ui_click.wav`, `key_tick.wav`, `card_pop.wav`, `lock_hit.wav`, `check_ok.wav`)
- **Documento fuente (Google Doc):** `https://docs.google.com/document/d/1WYc1xTmYgTBHbvWtNJ5QETqUq091hNxd6Tcm_Z4wafs/edit?usp=sharing`

---

## 2. Qué Quedó Pendiente / Mejoras a Aplicar en el Nuevo Chat
1. **Sincronización exacta por palabra (causa conocida):**
   - La versión actual se sincronizó con silencios RMS y varias animaciones salían **adelantadas**.
   - **Solución ya instalada y probada:** correr `faster-whisper` local en CPU sobre el proyecto:
     ```powershell
     & "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/estudio_aso2_clase_completa/timeline.json
     ```
     Eso genera `word_timestamps.json` y `word_timestamps_guia.txt` con el segundo exacto de cada palabra para ajustar `tl.fromTo(...)` y los SFX sin desfases.
2. **Integración híbrida con Google Flow (imágenes / fondos reales / props en fondo verde):**
   - El usuario tiene **Google Flow con imágenes ilimitadas** y quiere sumar entornos reales y props recortados donde aporten valor visual.
   - Ver skill `.agents/skills/google-flow-hybrid/SKILL.md`:
     - Prompts en `D:\1\MOTION GRAPHY\Recursos provisorios\Promt imagenes\`
     - Descargas en `D:\1\MOTION GRAPHY\Recursos provisorios\Imagenes solicitadas\`
     - Recorte de fondo verde (`#00FF00`): `.venv\Scripts\python.exe scripts/remove_greenscreen.py input.jpg output.png`
     - Recorte IA sin fondo verde (`rembg`): `.venv\Scripts\python.exe scripts/remove_bg_ai.py input.jpg output.png`

---

## 3. Reglas del Estudio Local (Obligatorias para el Nuevo Chat)
- Leer primero la Estrategia Maestra: `.agents/skills/motion-graphics-studio/SKILL.md`.
- **Windows PowerShell 5.1:** usar `;` (nunca `&&`), usar `npm.cmd` y `npx.cmd`.
- **FFmpeg en PATH antes de `hyperframes` o `earshot`:**
  ```powershell
  $ffBin = "C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin"
  $env:PATH = "$ffBin;$env:PATH"
  ```
- **Arsenal visual ya instalado en `node_modules`:** `roughjs`, `lucide`, `three`, `echarts`, `katex`, `shiki` (más `hyperframes`, `motion-design`, `lemo-opuscar`, `pixelfx`, `earshot`).
- Mantener el fallback de **Canvas Vivo** en `index.html` para que el proyecto siga funcionando tanto en `localhost:3100` como en `hyperframes render` y la app de escritorio.
