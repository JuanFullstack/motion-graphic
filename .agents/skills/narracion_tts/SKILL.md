---
name: "narracion_tts"
description: "Reglas estrictas de redaccion .tts y fonetica espanola para locuciones con voz Charon en Motion Graphy (HyperFrames): cero saludos, titulos naturales, clausulas de 10-15 palabras, regla de 3 casos para siglas y guiado visual sincronizado."
---

# Reglas de Narracion `.tts` para Motion Graphy (Voz Dinámica por Género + HyperFrames)

Todo guion `.tts` en `scripts_tts/` o `projects/<slug>/script.tts` esta disenado **exclusivamente para el oido** y se sincroniza 1:1 con las escenas de HyperFrames mediante `<!-- SCENE:id_escena -->` y encabezados `### Titulo natural`.

## 0. Selección Obligatoria de Voz, Estilo y Tono según Tipo de Video
**PROHIBIDO** usar el tono lento de docente universitario (`Charon` + `docente_neutro`) para todo por defecto. Elegí voz, ritmo y redacción según el formato:
* **Publicidad / Reels comerciales (`9:16`, `15–22s`):** Voz **`Fenrir`** (enérgica) o **`Puck`** (dinámica y cercana), con estilo comercial ágil y persuasivo. Redacción directa de venta (gancho fuerte, beneficio concreto, cierre con llamado a la acción), **sin** frases escolares tipo *"Observá cómo..."*.
* **Motion Graphics / Showcase / Producto Tech:** Voz **`Puck`** o **`Fenrir`** con ritmo moderno, fluido y entusiasta.
* **Facultad / Clases / Ciencia / Redes:** Voz **`Charon`** o **`Kore`** con tono claro, cercano y didáctico.

## 1. Principios de Oro
1. **Cero saludos e introducciones meta:** Prohibido empezar con `"Hola"`, `"Bienvenidos"` o `"En este video veremos..."`. Entrar directo al problema o escena.
2. **Titulos naturales al oido:** `parseTtsSections` incluye el titulo `### ...` al inicio de la locucion. Prohibido rotulos roboticos (`### Escena 01: Introduccion`). Usar frases habladas naturales (`### Por que fallan los videos rigidos`).
3. **Cero conocimiento previo asumido:** Si aparece un termino tecnico o variable, explicarlo dentro de su flujo (que es, quien lo dispara, que efecto produce) con una **analogia cotidiana o ejemplo numerico concreto**.
4. **Cadena continua:** `Contexto / Problema -> Concepto Base -> Analogia / Ejemplo -> Mecanismo en Pantalla -> Puente a la Siguiente Escena`.
5. **Guiado visual 1:1 con HyperFrames:** Dirigir la mirada a lo que aparece o se anima en pantalla (`"Fijate en el bloque azul de la izquierda"`, `"Observa como la linea dorada conecta..."`).

## 2. Cadencia Anti-Metralleta y Tamano de Secciones
* **Clausulas respirables de 10 a 15 palabras:** Nunca superar 15 palabras sin coma (`,`) o punto seguido (`.`). Partir ideas encadenadas en oraciones cortas cerradas con punto.
* **Longitud por seccion (`### ...`):** Para explicaciones largas, mantener entre **1.200 y 2.200 caracteres** (tope **2.500 caracteres**); para escenas cortas de motion graphics, mantener oraciones completas y fluidas (evitando micro-pistas de 2 oraciones telegraficas). Si una escena crece mucho, dividir en `### ...` consecutivos.

## 3. Fonetica 100% en Espanol
* **Cero Markdown, emojis, LaTeX crudo, barras `/` o parentesis en el cuerpo.**
* **Numeros clave en palabras** (`16` -> `dieciseis`, `30` fps -> `treinta cuadros por segundo`).
* **Protocolo de 3 casos para siglas:**
  * **Caso 1 (Consonanticas / impronunciables):** Deletrear cada letra como palabra real espanola (`HTML` -> `hache te eme ele`, `CSS` -> `ce ese ese`, `SVG` -> `ese ve ge`, `FPS` -> `efe pe ese`, `GPU` -> `ge pe u`, `API` -> `a pe i`, `MP4` -> `eme pe cuatro`). Prohibido dejar siglas en mayusculas o usar guiones (`ce-pe-u`).
  * **Caso 2 (Hibridas):** `GPON` -> `gi pon`, `EPON` -> `e pon`, `DSLAM` -> `de eslam`.
  * **Caso 3 (Acronimos vocalicos pronunciables):** Dejar como palabra corrida (`pixel`, `codec`, `pon`, `docsis`).

## 4. Pre-generacion, Precarga y Sincronizacion Audio-Driven (Scripts Oficiales)
Al crear o editar cualquier `projects/<slug>/script.tts`, ejecutar SIEMPRE en este orden exacto:
```powershell
node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --sync
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/<slug>/timeline.json
node scripts/sync_beats_from_whisper.js --project <slug>
```
* `pregenerate_natural_audios.js` lee automáticamente `projects/<slug>/project.json` (`slug`, `voice`, `style`, `fps`), guarda la caché MD5 en `audio_cache/`, escribe `projects/<slug>/timeline.json` y copia `assets/voice/voice_01..NN.wav`. Así `http://localhost:3100/` detecta **100% caché** y reproduce exactamente el mismo audio que se transcribió y se renderiza (cero desincronización).
* Para renderizado final seguro (sin sobrecalentar CPU): usar `scripts/render_fast_gpu.py --project <slug> --all --encoder h264_amf` en videos con `assets/beats/`, o `npx.cmd hyperframes render projects/<slug> --workers 1 --fps 24 --quality standard -o renders/<slug>.mp4` en composiciones interactivas complejas.
