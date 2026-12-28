---
name: "narracion_tts"
description: "Reglas estrictas de redaccion .tts y fonetica espanola para locuciones en Motion Graphy (HyperFrames): integracion obligatoria con creacion-conectores (contexto siempre, conectores causales, cero premisas fantasma), analisis previo de imagen/infografia antes de crear el .tts, cero saludos, titulos naturales, clausulas de 10-15 palabras, regla de 3 casos para siglas y guiado visual sincronizado."
---

# Reglas de Narracion `.tts` para Motion Graphy (Voz Dinámica por Género + HyperFrames)

Todo guion `.tts` en `scripts_tts/` o `projects/<slug>/script.tts` esta disenado **exclusivamente para el oido** y se sincroniza 1:1 con las escenas de HyperFrames mediante `<!-- SCENE:id_escena -->` y encabezados `### Titulo natural`.

## 0. Selección Obligatoria de Voz, Estilo y Tono según Tipo de Video
**PROHIBIDO** usar el tono lento de docente universitario (`Charon` + `docente_neutro`) para todo por defecto. Elegí voz, ritmo y redacción según el formato:
* **Publicidad / Reels comerciales (`9:16`, `15–22s`):** Voz **`Fenrir`** (enérgica) o **`Puck`** (dinámica y cercana), con estilo comercial ágil y persuasivo. Redacción directa de venta (gancho fuerte, beneficio concreto, cierre con llamado a la acción), **sin** frases escolares tipo *"Observá cómo..."*.
* **Motion Graphics / Showcase / Producto Tech:** Voz **`Puck`** o **`Fenrir`** con ritmo moderno, fluido y entusiasta.
* **Facultad / Clases / Ciencia / Redes (1ª opción por defecto `3.8`):** Voz **`es-419-advisor-3`** (*Authoritative Advisor 3*, masculina grave/gruesa, 44 años, `es-419` Argentina, tono seguro y claro) con `ttsBucket: "nuevas-auto"` (`gemini-3.8-flash-tts` → `gemini-3.8-flash-lite-tts`, `POST /v1beta/interactions` con `annotations: [{ type: "speech_metadata", style }]`). **Solo cuando se usen los otros modelos `3.1` (`3.1-flash` / `viejas-auto`), usar `Charon`** (o `Kore`).

## 1. Principios de Oro (Integración Obligatoria con `creacion-conectores`)
> **REGLA OBLIGATORIA:** **TODA narración `.tts`** del estudio (use o no infografías) debe aplicar la habilidad [creacion-conectores](../creacion-conectores/SKILL.md): la información **siempre** debe tener contexto directo, conectores lógicos causales y cero datos sueltos.

1. **Cero saludos e introducciones meta:** Prohibido empezar con `"Hola"`, `"Bienvenidos"` o `"En este video veremos..."`. Entrar directo al problema o a lo que muestra la escena/imagen.
2. **Titulos naturales al oido:** `parseTtsSections` incluye el titulo `### ...` al inicio de la locucion. Prohibido rotulos roboticos (`### Escena 01: Introduccion`). Usar frases habladas naturales (`### Por que fallan los videos rigidos`).
3. **Contexto obligatorio y cero premisas fantasma (`creacion-conectores`):** Asumir cero conocimiento previo. Rescatar cada sigla o término técnico la primera vez que aparece en 1 línea clara, apoyar conceptos abstractos con una analogía cotidiana breve, y encuadrar contrapartes antes de profundizar.
4. **Prosa conectada con cadena causal continua:** Nunca enumerar datos desconectados. Seguir siempre el hilo: `Puente de origen / Problema central -> Contexto de lo que vemos -> Definición Base -> Analogía / Ejemplo -> Obstáculo -> Solución -> Puente a la Siguiente Escena`.
5. **OBLIGATORIO si hay imagen o infografía (Orden Imagen → Análisis → `.tts`):**
   - **Nunca escribir el `.tts` antes de analizar la imagen real generada.**
   - Antes de detallar cualquier bloque o dato de una infografía, dar una **explicación contextual de lo que se ve en la imagen completa** (qué problema representa y cómo está organizada).
   - Al recorrer una imagen con muchas partes, guiar verbalmente cada cambio de zona marcada (`"En el bloque superior izquierdo vemos..."`, `"Ahora pasemos al bloque dos a la derecha..."`) en sincronía 1:1 con el marcado visual de HyperFrames.
6. **Anclaje previo a tablas, diagramas o ecuaciones:** Antes de leer valores o filas, explicar en 1–2 cláusulas qué compara la tabla/gráfico y qué columna o elemento define la conclusión.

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
* **Paralelismo multi-clave automático:** `pregenerate_natural_audios.js` (y los botones del Studio `http://localhost:3100/`) genera las pistas faltantes **en paralelo** usando automáticamente hasta 1 worker por cada API key disponible (máx. 12), con bloqueo exclusivo en vuelo por clave (`api/services/tts/keyLease.js`) para evitar colisiones RPM. Al finalizar, ensambla `projects/<slug>/timeline.json` e `index.html` estrictamente en orden `0..N-1`.
* Podés controlar la concurrencia con `--concurrency N` (ej. `--concurrency 1` para secuencial) y elegir bolsa de cuota con `--bucket` (`bolsas_voces`: `3.1-flash`, `3.8-flash`, `3.8-lite`, `nuevas-auto`).
* `pregenerate_natural_audios.js` lee automáticamente `projects/<slug>/project.json` (`slug`, `voice`, `ttsBucket`, `style`, `fps`), guarda la caché MD5 en `audio_cache/`, escribe `projects/<slug>/timeline.json` y copia `assets/voice/voice_01..NN.wav`. Así `http://localhost:3100/` detecta **100% caché** y reproduce exactamente el mismo audio que se transcribió y se renderiza (cero desincronización).
* Para renderizado final seguro (sin sobrecalentar CPU): usar `scripts/render_fast_gpu.py --project <slug> --all --encoder h264_amf` en videos con `assets/beats/`, o `npx.cmd hyperframes render projects/<slug> --workers 1 --fps 24 --quality standard -o renders/<slug>.mp4` en composiciones interactivas complejas.
