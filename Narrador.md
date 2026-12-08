# Blueprint Técnico Completo: Sistema de Narración `.tts` con Google AI Studio (Voz `Charon`) para Clonar y Adaptar a Hyperframe + Exportación de Video

> **Propósito de este documento:** Servir como especificación técnica y guía de exploración directa para la IA encargada del proyecto **`D:\1\MOTION GRAPHY`**, de modo que pueda inspeccionar el código fuente original en **`D:\1\CONSULTOR`**, clonar íntegramente su arquitectura de lectura `.tts` con las APIs de **Google AI Studio** (con **Charon** como voz protagonista), replicar las **reglas estrictas de redacción del narrador**, reproducir el **selector de secciones y sistema de caché por hash**, y adaptar la salida de audio para **sincronizar escenas en Hyperframe y exportar videos**.

---

## 1. Mapa de Archivos en `D:\1\CONSULTOR` (Dónde Explorar Cada Parte)

Para inspeccionar la implementación real antes de escribir código en `D:\1\MOTION GRAPHY`, explorá estos archivos exactos en `D:\1\CONSULTOR`:

### 1.1 Backend (Node.js / Express + Google AI Studio)
| Qué hace | Archivo en `D:\1\CONSULTOR` | Símbolos / Funciones clave |
| :--- | :--- | :--- |
| **Pool unificado de API keys de Google AI Studio** | `D:\1\CONSULTOR\api\services\geminiKeyPool.js` | `loadConsultorGeminiKeyPool()` |
| **Motor TTS Natural (5 escalones + Charon + caché MP3/WAV por hash)** | `D:\1\CONSULTOR\api\services\geminiNaturalTtsService.js` | `NATURAL_VOICES`, `DEFAULT_ACTING_STYLE`, `ACTING_STYLE_PRESETS`, `NATURAL_TTS_MODELS`, `LIVE_TTS_MODELS`, `getOrGenerateNaturalTts`, `getNaturalCacheStatus`, `purgeNaturalDocCache`, `encodePcm16ToMp3Buffer`, `wrapPcm16ToWavBuffer` |
| **Rutas HTTP del motor TTS** | `D:\1\CONSULTOR\api\routes\tts.routes.js` | `GET /api/tts/natural/voices`, `POST /api/tts/natural`, `GET/POST /api/tts/natural/status`, `DELETE /api/tts/natural/cache`, `POST /api/tts` (Edge fallback) |
| **Resolución estricta de archivos `.tts`** | `D:\1\CONSULTOR\api\routes\content.routes.js` (líneas 469–576) | `GET /api/specific-tts`, `resolveStrictDocRelPath` |
| **Resolución de `.tts` por ancla/imagen** | `D:\1\CONSULTOR\api\routes\media.routes.js` (líneas 21–100) | `resolveLocalImageTts` |
| **Respaldo Edge-TTS (Microsoft)** | `D:\1\CONSULTOR\api\services\edgeTtsService.js` | `generateEdgeTtsAudio` |
| **Dependencias Node** | `D:\1\CONSULTOR\package.json` | `@breezystack/lamejs`, `@google/generative-ai`, `express`, `cors`, `node-edge-tts`, `wavefile` (y `ws` para Live API en Node) |

### 1.2 Frontend / Parsers / Reglas Fonéticas / Selector de Secciones
| Qué hace | Archivo en `D:\1\CONSULTOR` | Símbolos / Funciones clave |
| :--- | :--- | :--- |
| **Normalizador de slug por ruta** | `D:\1\CONSULTOR\app\src\lib\ttsUtils.ts` | `normalizeDocSlug` |
| **Sanitizador base (LaTeX, unidades, Markdown)** | `D:\1\CONSULTOR\app\src\lib\tts.ts` | `sanitizeTtsText`, `getBestBrowserSpanishVoice` |
| **Reglas fonéticas completas y pasos atómicos** | `D:\1\CONSULTOR\app\src\lib\ttsPhoneticRules.ts` | `sanitizeAndPhoneticizeTts`, `enforceBreathableCadence`, `buildConsultorNarratorSteps`, `splitSpeechTextIntoChunks`, `formatPointSpokenNumber` |
| **Parser de secciones de documento (`.tts` y `.md`)** | `D:\1\CONSULTOR\app\src\lib\ttsSectionParser.ts` | `parseTtsSections`, `formatSectionTitleForSelect`, `cleanSectionTitle`, `sanitizeLatexInTitle`, `findParentHeading` |
| **Parser de fragmentos para recursos visuales (`Zona`/`Viñeta`/`###`)** | `D:\1\CONSULTOR\app\src\lib\imageNarratorParser.ts` | `parseImageNarratorFragments` |
| **Catálogo de voces y presets de actuación** | `D:\1\CONSULTOR\app\src\lib\ttsVoices.ts` | `GOOGLE_NATURAL_VOICES`, `DEFAULT_GOOGLE_ACTING_STYLE`, `GOOGLE_ACTING_STYLE_PRESETS`, `stripGoogleVoicePrefix` |
| **Hook reproductor + petición al backend + caché** | `D:\1\CONSULTOR\app\src\hooks\useTtsEngine.ts` | `useTtsEngine`, `fetchAudioBlobUrl`, `checkDirectusCacheStatus`, `purgeDirectusCache`, `stopAudio` |
| **Orquestador del reproductor de documentos** | `D:\1\CONSULTOR\app\src\components\modals\TTSModal.tsx` | Carga de `.tts`, auto-match de sección, `playSection` con prefetch `index + 1`, `handlePreloadAllSections`, `handleSelectSection` |
| **Barra flotante con Selector de Secciones moderno** | `D:\1\CONSULTOR\app\src\components\modals\tts\TtsNaturalBar.tsx` | Dropdown de secciones (`01/NN • Título`, badge `✓ caché` / `○ sin caché`, preview), popover de voz/estilo/velocidad |
| **Vista completa clásica con `<select>` jerárquico** | `D:\1\CONSULTOR\app\src\components\modals\tts\TtsFullView.tsx` | `<select>` con `formatSectionTitleForSelect` |
| **Visor de imágenes con selector por fragmentos** | `D:\1\CONSULTOR\app\src\components\ImageViewerModal.tsx` (líneas 416–1060 y 1656–1900) | `getStableImageSlotSlug`, `speakImageTts`, `handlePreloadImageTts`, `showFragmentsDropdown` |
| **Cola de pre-generación en segundo plano** | `D:\1\CONSULTOR\app\src\lib\ttsQueue.ts` | `TtsQueueManager` |

### 1.3 CLI de Pre-Generación Masiva y Reglas de Redacción (Skills)
| Qué hace | Archivo en `D:\1\CONSULTOR` |
| :--- | :--- |
| **Script CLI de análisis y pre-descarga ordenada** | `D:\1\CONSULTOR\scripts\pregenerate_natural_audios.js` |
| **Reglas actuales de narración `.tts`** | `D:\1\CONSULTOR\.agents\skills\narracion_tts\SKILL.md` |
| **Manual extendido de narración (cadencia, anti-metralleta, 3 casos de siglas)** | `D:\1\CONSULTOR\.agent\habilidades\06_Otros\NARRACION_TTS.md` |
| **Reglas de narrador visual + guiado espacial (`Sección 5`)** | `D:\1\CONSULTOR\.agents\skills\pizarras_flow\SKILL.md` (líneas 342–362) |
| **Cadena lógica sin relleno ni conocimiento previo** | `D:\1\CONSULTOR\.agents\skills\creacion_conectores\SKILL.md` |
| **Flujo de caché ordenado y verificación por hash** | `D:\1\CONSULTOR\.agents\skills\cache\SKILL.md` |
| **Ejemplos reales de archivos `.tts`** | `D:\1\CONSULTOR\content_narrador\comunicaciones_2\Todas_Unidades\Unidad 9\extras\pizarra\u9-pizarra-11.tts` y `D:\1\CONSULTOR\content_narrador\aso_2\Todas_Unidades\Introduccion\Programa.tts` |

---

## 2. Cómo Funciona el Sistema de Voz con Google AI Studio (`Charon` Protagonista)

### 2.1 Pool de API Keys y Rotación (`geminiKeyPool.js`)
`loadConsultorGeminiKeyPool()` recolecta automáticamente todas las claves disponibles sin duplicados (`Set`) en este orden de prioridad:
1. **Variables de entorno del proceso:** `GEMINI_API_KEY`, `GEMINI_API_KEY_1`, `GEMINI_API_KEY_2`, `GEMINI_API_KEY_3031`, `ia_Estudio_omegax3031`, `ia_Estudio_esteticanp01`, `ia_Estudio_esteticanp03`, `ia_Estudio_sigma4041`, `VITE_GEMINI_API_KEY`, y cualquier variable que cumpla `/^(?:VITE_)?(?:GEMINI_API_KEY|IA_ESTUDIO)(?:_[A-Za-z0-9_]+)?$/i`.
2. **Bóveda local en Windows (clave para reutilizar las mismas keys en `MOTION GRAPHY`):**
   * `C:/Users/Juan/.antigravity/keys.json` (archivo JSON `{ "nombre_clave": "AIza..." }`).
   * También busca `.antigravity/keys.json` en la raíz del proyecto.
3. **Archivos `.env.local` / `.env.vercel.local`** (parsea líneas `KEY=VALUE`).
4. **Clave personalizada opcional desde la petición (`extraKey` / `customKey`):** se antepone al pool si viene desde el cliente.

Cada petición avanza un cursor global (`rotationCursor`) para repartir la carga entre todas las claves (round-robin).

### 2.2 Configuración de Voz Protagonista (`Charon`) y Dirección Actoral
* **Voz predeterminada obligatoria:** `Charon` (`Charon (Masculina Serena y Profunda ★)`).
* **Voces secundarias disponibles en `NATURAL_VOICES`:** `Aoede`, `Kore`, `Zephyr`, `Puck`, `Fenrir`.
* **Instrucción de actuación por defecto (`DEFAULT_ACTING_STYLE`):**
  > `Lee en español neutro latinoamericano con voz cálida, serena y natural de docente universitario, con pausas humanas en cada punto y énfasis claro en las ideas clave`
* **Presets adicionales (`ACTING_STYLE_PRESETS`):**
  * `docente_neutro`: el predeterminado arriba indicado.
  * `dinamica_clara`: *"Lee en español neutro latinoamericano con energía amable, ritmo fluido y cercanía, explicando de forma clara y atrapante como en una clase particular"*
  * `repaso_examen`: *"Lee en español neutro latinoamericano con tono firme, enfocado y pausado, destacando reglas clave y trampas como en un repaso previo a examen"*
  * `calma_profunda`: *"Lee en español neutro latinoamericano despacio, muy calmo y relajado, dejando respirar cada oración para facilitar la comprensión profunda"*
* **Nota importante para Hyperframe:** el estilo actoral forma parte del hash de caché. Para narración de motion graphics podés mantener `docente_neutro` o crear presets orientados a locución audiovisual (ej. ritmo narrativo documental, explicativo dinámico), sabiendo que cualquier cambio en el string de estilo regenera limpiamente los audios afectados.

### 2.3 Cascada Automática de 5 Escalones (4 Modelos REST + 5.º Escalón Live API WebSocket)
En `geminiNaturalTtsService.js`, cada sub-fragmento (`subChunk`) intenta sintetizarse recorriendo la cascada de modelos × claves rotadas:

#### Escalones 1 a 4 — Gemini TTS REST (`generateContent`)
Se recorre `NATURAL_TTS_MODELS` en orden:
1. `gemini-3.1-flash-tts-preview` (`supportsStylePrompt: true`)
2. `gemini-2.5-flash-preview-tts` (`supportsStylePrompt: true`)
3. `gemini-3.8-flash-tts` (`supportsStylePrompt: false`)
4. `gemini-3.8-flash-lite-tts` (`supportsStylePrompt: false`)

* **Endpoint REST:**
  `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={apiKey}`
* **Payload:**
  ```json
  {
    "contents": [{ "parts": [{ "text": "PAYLOAD_TEXT" }] }],
    "generationConfig": {
      "responseModalities": ["AUDIO"],
      "speechConfig": {
        "voiceConfig": {
          "prebuiltVoiceConfig": { "voiceName": "Charon" }
        }
      }
    }
  }
  ```
* **Regla `supportsStylePrompt`:**
  * Si es `true`: `PAYLOAD_TEXT = "${cleanStyle}:\n\n${subText}"` (el modelo aplica la dirección actoral sin leerla en voz alta).
  * Si es `false`: `PAYLOAD_TEXT = subText` (solo texto limpio, porque si no leería la instrucción en voz alta).
* **Respuesta:** `json.candidates[0].content.parts` contiene `inlineData.data` (Base64) e `inlineData.mimeType` (ej. `audio/L16;rate=24000` o `audio/wav`).
* **Gestión inteligente de errores `429` (`parseGemini429Cooldown`):**
  * Se guarda cooldown por par `${modelSpec.name}::${keyEntry.id}` en `cooldownUntilMap`.
  * Si detecta `PerMinute` / `RPM` o `retryDelay <= 120s`, bloquea ese par entre `10s` y `122s` (respeta `retryDelay + 2s`) y pasa a la siguiente clave/modelo. Si todas las combinaciones están en pausa RPM, lanza un error con `err.isRpmLimit = true` y `err.retryAfterMs` para que el pre-generador espere automáticamente y retome.
  * Si detecta `PerDay` o `retryDelay > 120s`, pone cooldown de 10 minutos para ese par y salta al siguiente escalón.

#### Escalón 5 — Respaldo Automático por Gemini Live API (WebSocket)
Si los 4 modelos REST fallaron o agotaron cuota, entra automáticamente `synthesizeSubChunkViaGeminiLive()` usando `LIVE_TTS_MODELS`:
1. `gemini-2.5-flash-native-audio-latest`
2. `gemini-2.5-flash-native-audio-preview-12-2025`

* **Endpoint WebSocket:**
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key={apiKey}`
* **Segmentación Live:** `LIVE_MAX_SEGMENT_CHARS = 760`.
* **Setup inicial:**
  * `model: "models/" + liveModel`
  * `responseModalities: ["AUDIO"]`, `temperature: 0.1`, `prebuiltVoiceConfig: { voiceName: safeVoice }` (`Charon`)
  * `systemInstruction`: ordena ser locutor profesional con el `styleLine` obligatorio y **leer en voz alta de forma 100% literal el texto encerrado entre `<LEER>` y `</LEER>`**, palabra por palabra, sin saludos, sin comentar ni omitir oraciones.
* **Turn del cliente:** envía `clientContent` con `turnComplete: true` y el texto dentro de `<LEER>\n${segText}\n</LEER>`.
* **Validación:** acumula chunks Base64 de `serverContent.modelTurn.parts`, concatena PCM16 a 24 kHz y verifica longitud mínima (`minExpectedBytes = Math.max(12000, Math.min(segText.length * 40, 120000))`) para evitar cortes silenciosos.

### 2.4 Sub-Chunking, Ensamblado PCM16, Pausa entre Tramos y Compresión MP3/WAV
1. **División en sub-chunks (`splitTextIntoSubChunks`):**
   * Límite REST API por defecto: `MAX_SUBCHUNK_CHARS = 720` (en CLI batch puede subir a `1100`).
   * Corta respetando límites naturales: primero oraciones (`[.!?]`), si una oración excede el límite corta por cláusulas (`[,;:]`), y en último caso por palabras. Si el último tramo queda `< 55` caracteres, lo fusiona con el anterior.
   * Por qué importa: evita que el timbre de `Charon` se degrade ("voz ronca") o se corte en monólogos largos.
2. **Concurrencia controlada:** `concurrency = maxSubChunkChars > 1000 ? 1 : Math.min(2, subChunks.length)`.
3. **Normalización y unión PCM16:**
   * `extractPcm16AndRate(buf, mimeType)` detecta si la respuesta trae cabecera `RIFF/WAVE` o PCM crudo (`24000 Hz` por defecto, 16-bit mono little-endian).
   * Entre cada sub-chunk inserta **140 ms de silencio** (`Buffer.alloc(Math.floor(sampleRate * 0.14) * 2)`).
4. **Codificación final:**
   * Comprime el PCM concatenado a **MP3 mono 24 kHz @ 48 kbps** usando `@breezystack/lamejs` (`encodePcm16ToMp3Buffer`), logrando archivos ~10× más livianos que WAV.
   * Si el encoder MP3 fallara, cae automáticamente a **WAV PCM16** mediante `wrapPcm16ToWavBuffer(mergedPcm, sampleRate)`.
   * **Nota para Hyperframe / Video:** como el motor ya produce el buffer `mergedPcm` sin pérdida antes de pasarlo a MP3, en `MOTION GRAPHY` podés guardar **MP3** (para preview rápido en navegador) y opcionalmente **WAV 24kHz/48kHz** (si Hyperframe/FFmpeg prefiere audio sin compresión al renderizar video).

### 2.5 Sistema de Caché por Hash MD5 Auto-Invalidante y Escritura Segura en Windows
Cada sección tiene una identidad determinista calculada en `buildNaturalSlotKeys`:
* `normDoc`: slug de ruta normalizado (`sanitizeSlug(docSlug)` — máx 72 chars con sufijo md5 si es largo).
* `slotPrefix`: `${normDoc}__s${sectionIndex}__${voice.toLowerCase()}` (ej: `escena_intro__s0__charon`).
* `contentHash`: primeros 12 hex del MD5 de `"${safeVoice}||${cleanStyle}||${cleanText}"`.
* **Nombre final de archivo:** `${slotPrefix}__${contentHash}.mp3` (guardado en `content_audios/`).
* **Auto-invalidación limpia (`pruneStaleSlotFiles`):** cuando cambiás una palabra del `.tts` o el estilo, cambia `contentHash`; al regenerar esa sección, borra los `.mp3`/`.wav` anteriores del mismo `slotPrefix` y conserva intactas todas las demás secciones que no cambiaron.
* **Deduplicación en vuelo (`inFlightSynthMap`):** si reproducción y precarga piden la misma sección a la vez, comparten la misma `Promise`.
* **Escritura segura en Windows (`writeAudioFileSafeWindows`):** escribe a `.tmp`, reintenta `renameSync` hasta 3 veces ante bloqueos `EPERM`/`EBUSY`/`EACCES` del reproductor HTML5 y hace fallback controlado si el archivo ya está válido en disco.

---

## 3. Reglas Estrictas del Narrador (Cómo Debe Redactarse Todo `.tts`)

Estas reglas provienen de `.agents/skills/narracion_tts/SKILL.md`, `.agent/habilidades/06_Otros/NARRACION_TTS.md`, `.agents/skills/pizarras_flow/SKILL.md` (Sección 5) y `.agents/skills/creacion_conectores/SKILL.md`. **El narrador de `MOTION GRAPHY` debe cumplirlas al 100% tanto al redactar el `.tts` como en el sanitizador de runtime (`sanitizeAndPhoneticizeTts`).**

### 3.1 Principio Fundamental
Todo texto en `.tts` es **exclusivamente para el oído** y debe poder ser leído literalmente por el motor TTS sin símbolos, sintaxis Markdown, LaTeX crudo, código literal, dígitos sueltos ni siglas en inglés.
* **Regla de validación:** Quien escuche únicamente el audio debe comprender exactamente qué ocurre, por qué ocurre, qué se ve en pantalla/escena y cómo conecta cada paso, sin necesidad de descifrar notación visual.

### 3.2 Cero Saludos, Cero Rótulos Robóticos y Cadena Lógica Continua
1. **Prohibido saludar o hacer introducciones meta:** Nunca arrancar con `"¡Hola!"`, `"Bienvenidos"`, `"En este video veremos..."`. Entrar directo al contexto, problema o escena.
2. **Títulos naturales al oído:** El reproductor/parser usa los encabezados `### ...` en el selector de secciones (y puede leerlos si forman parte del flujo). Por eso están **prohibidos** títulos estilo índice robótico con dos puntos o numeración artificial (`### Imagen cero uno: Glosario...`, `### 1. Introducción:`). Usar títulos hablados naturales (`### Cómo llegan los datos al destino correcto`).
3. **Cero conocimiento previo asumido + Variables dentro del flujo:**
   * Prohibido mencionar un término técnico, variable o mecanismo por primera vez asumiendo que el oyente ya lo conoce.
   * Si aparece un concepto o parámetro, **explicarlo en movimiento dentro de su flujo de trabajo** (qué es, quién lo envía o dispara, qué lo lee, qué pasa si cambia o falla) acompañado de **una analogía cotidiana o ejemplo numérico concreto**.
4. **Cadena continua de razonamiento (`creacion_conectores`):**
   $$\text{Contexto / Problema} \longrightarrow \text{Concepto Base} \longrightarrow \text{Analogía / Ejemplo Concreto} \longrightarrow \text{Mecanismo / Consecuencia} \longrightarrow \text{Síntesis y Puente}$$
   Enlazar las transiciones con conectores causales suaves (`Por eso`, `Sin embargo`, `Para evitarlo`, `De este modo`, `El siguiente paso es...`).

### 3.3 Cadencia "Anti-Metralleta" y Tamaño Sano por Sección
Los sintetizadores neuronales regulan respiración, pausas y entonación según comas y puntos:
1. **Cláusulas respirables de 10 a 15 palabras:** Ninguna cláusula debe superar 15 palabras sin una coma (`,`) o punto seguido (`.`). Si una oración encadena dos o tres ideas con `"y"`, `"que"` o `"donde"`, partirla en oraciones cortas cerradas con punto seguido (`.`).
   * ❌ Mal (31 palabras corridas): *"En esta escena analizamos la arquitectura completa de los nodos que sincronizan la memoria compartida y evitan colisiones durante el procesamiento paralelo en tiempo real."*
   * ✅ Bien: *"En esta escena analizamos cómo se coordinan los nodos. Cada nodo comparte memoria sin pisar el trabajo del otro. Así evitamos colisiones cuando el sistema procesa en paralelo."*
2. **Longitud ideal por sección (`### ...`):**
   * Ideal: **1.200 a 2.200 caracteres** por sección (máximo **2.500 caracteres**, ~1 a 1,5 minutos por pista; y para **motion graphics / escenas de video**, puede ajustarse a la duración objetivo de cada escena manteniendo el tope de 2.500 caracteres por bloque para preservar timbre y caché granular).
   * **Prohibido recortar contenido** si hace falta desarrollar más: dividir en sub-secciones consecutivas claras (`### Zona 02A: ...`, `### Zona 02B: ...` o `### Escena 02A: ...`, `### Escena 02B: ...`).
   * **Prohibido fragmentar en micro-pistas de 2 oraciones:** corta el hilo narrativo y vuelve robótico el audio.

### 3.4 Reglas Fonéticas 100% en Español (Redacción + `ttsPhoneticRules.ts` + `tts.ts`)
1. **Cero sintaxis Markdown ni emojis ni símbolos:** Nada de `#` dentro del cuerpo, `*`, `**`, `_`, `` ` ``, `>`, `|`, `$`, `$$`, `→`, `==`, `!=`, barras `/` ni paréntesis crudos.
2. **Fórmulas matemáticas y LaTeX verbalizados:**
   * `a + b = c` → `a más b es igual a c`
   * `c^2` / `x^3` / `x^n` → `c al cuadrado` / `equis al cubo` / `equis elevado a la ene`
   * `\frac{A}{B}` → `A sobre B`
   * `\sqrt{16}` → `raíz cuadrada de dieciséis`
   * `x_0` → `equis sub cero`
   * `\le`, `\ge`, `\neq`, `\approx` → `menor o igual que`, `mayor o igual que`, `diferente de`, `aproximadamente igual a`
   * `\alpha, \beta, \theta, \lambda, \Omega` → `alfa`, `beta`, `tita`, `lamda`, `ohmios`
3. **Números, unidades, IPs y código en palabras:**
   * Números clave en palabras en el `.tts` (`16` → `dieciséis`, `169.254` → `ciento sesenta y nueve punto doscientos cincuenta y cuatro`, `24` fps → `veinticuatro cuadros por segundo`).
   * Unidades expandidas: `dBm` → `decibeles milivatios`, `dB` → `decibeles`, `kHz` → `kilohertz`, `MHz` → `megahertz`, `GHz` → `gigahertz`, `Mbps` → `megabits por segundo`, `Gbps` → `gigabits por segundo`.
   * Extensiones y comandos: `.mp4` → `punto eme pe cuatro`, `10.0.0.0/16` → `diez punto cero punto cero punto cero barra dieciséis`, `if (x > 10)` → `si equis es mayor que diez`.
   * Incisos `b)` / `(b)` → `be` (para que no lo lea como consonante aislada muda o en inglés).
4. **Protocolo Estricto de 3 Casos para Siglas y Acrónimos:**
   * **Caso 1 — Siglas consonánticas o impronunciables como palabra española:** Escribir el nombre completo de cada letra como palabra española real (**PROHIBIDO** dejar `TCP`, `DNS`, `FPS`, `GPU`, `CPU`, `RGB`, `API`, `JSON`, `HTML`, `CSS`, `SVG`, `CLI`, `MP4` en mayúsculas, **PROHIBIDO** separar con letras sueltas `c p u` o guiones `ce-pe-u`):
     * `CPU` → `ce pe u` | `GPU` → `ge pe u` | `FPS` → `efe pe ese`
     * `RGB` → `erre ge be` | `RGBA` → `erre ge be a` | `SVG` → `ese ve ge`
     * `HTML` → `hache te eme ele` | `CSS` → `ce ese ese` | `JS` → `jota ese`
     * `JSON` → `jota son` o `jeison` (en español claro) | `API` → `a pe i` (o `api` si prefieres Caso 3 vocálico)
     * `TCP` → `te ce pe` | `UDP` → `u de pe` | `IP` → `i pe` | `DNS` → `de ene ese`
     * `RAM` → `erre a eme` | `SSD` → `ese ese de` | `NVMe` → `ene ve eme e`
   * **Caso 2 — Siglas híbridas (consonante inicial + núcleo pronunciable):** `GPON` → `gi pon`, `EPON` → `e pon`, `DSLAM` → `de eslam`.
   * **Caso 3 — Acrónimos vocálicos pronunciables en español:** Se dejan como palabra corrida pronunciable (`docsis`, `pon`, `cuam`, `pots`, `codec`, `pixel`).
5. **Guiado Espacial / Visual Activo (cuando la narración acompaña gráficos o escenas animadas):**
   * En `CONSULTOR` (`pizarras_flow`), el narrador guía la vista usando ubicación + color + elemento visible (`"Ubicate en el marcador azul uno, arriba a la izquierda"`, `"Mirá el recuadro resaltado en amarillo"`).
   * En **`MOTION GRAPHY` (Hyperframe)**, adaptá este principio para **dirigir la atención hacia lo que aparece o se anima en pantalla en cada escena** (*"Fijate en el bloque azul de la izquierda que entra primero..."*, *"Observá cómo la línea roja conecta..."*), y mantené **sincronía 1:1** entre lo que dice Charon y los elementos visuales de la escena.

---

## 4. Cómo Funciona el Selector de Secciones (Parsing, UI, Caché por Sección y Reproducción)

En `CONSULTOR` hay **dos parsers complementarios** (y un unificador) para segmentar cualquier `.tts` o `.md` en secciones navegables, más una UI dedicada con estado de caché por cada sección individual.

### 4.1 Parser Principal de Documentos `.tts` y `.md` (`ttsSectionParser.ts`)
Función: `parseTtsSections(rawText, cleanMd = false): SectionText[]`
Cada `SectionText` tiene `{ id: number, title: string, text: string, level?: number, mediaAnchor?: string }`.

**Cómo detecta los cortes de sección (en una pasada línea por línea):**
1. Ignora bloques de código ```` ``` ... ``` ```` para no cortar por `#` de comentarios de código.
2. Captura anclas inmutables `<!-- MEDIA:id -->` como `pendingAnchor` y las asocia a la siguiente sección (`mediaAnchor`).
3. Abre una nueva sección cuando encuentra cualquiera de estos disparadores:
   * Encabezados Markdown `^(#{1,6})\s+(.*)` → `level = headingMatch[1].length` (ej. `##` = 2, `###` = 3, `####` = 4).
   * Títulos en negrita pura en línea propia `^\s*\*\*(.+?)\*\*\s*$` → `level = 4`.
   * Líneas narradas que comienzan con `Parte uno/dos/.../N`, `Punto cero uno/.../N` (`level = 2` / `3`) o `Momento de reflexión y repaso` (`level = 2`).
4. **Detalle clave en `parseTtsSections`:** cuando encuentra un encabezado `#...`, guarda `[currentTitle + '.']` como primera línea de `currentLines` (por eso los títulos en `.tts` deben sonar naturales al oído y NO llevar numeraciones artificiales robóticas!).
5. Si no encontró ningún encabezado, devuelve un único elemento `{ id: 0, title: 'Documento Completo', text: rawText.trim(), level: 1 }`.

**Helpers de presentación en el selector:**
* `sanitizeLatexInTitle(title)`: quita `$...$`, convierte `\frac{a}{b}` a `a/b`, símbolos `\times`, `\le`, etc.
* `cleanSectionTitle(title)`: quita guiones y prefijos numéricos `1. `, `2) ` del inicio.
* `formatSectionTitleForSelect(sec, allSections)`: calcula `minLevel` del documento y aplica sangría visual para `<select>`: nivel base sin prefijo, subnivel `+1` con `--- Título`, subnivel `+2` con `---- Título`.

### 4.2 Parser de Fragmentos Visuales (`imageNarratorParser.ts`)
Función: `parseImageNarratorFragments(rawText): ImageNarratorFragment[]`
Cada fragmento tiene `{ id: number, title: string, text: string, preview: string }`.
* **Disparadores reconocidos por regex:** `Zona ...`, `Bloque ...`, `Punto ...`, `Viñeta ...`, `Pregunta ...`, `Fase N`, `Paso N`, `Arquitectura N`, `Tecnología N`, `En síntesis` / `Conclusión` / `Regla de decisión`, o encabezados `##` / `###`.
* **Texto previo al primer disparador (`> 30` chars):** se convierte automáticamente en el fragmento `id: 0` titulado `"Vista Global y Contexto"`.
* **Fallback si no hay títulos:** agrupa párrafos dobles (`\n\n`) en bloques de ~350 caracteres (`Parte 01: ...`).
* **Auto-subdivisión por tamaño (`MAX_FRAGMENT_CHARS = 2600`):** si un fragmento supera 2.600 caracteres, lo divide automáticamente por párrafos y titula `(1/N)`, `(2/N)`.
* **Nota:** En `scripts/pregenerate_natural_audios.js`, si el archivo `.tts` corresponde a un recurso visual con `<!-- MEDIA:... -->`, usa `parseImageNarratorFragments`; si corresponde a un documento completo (o `.tts` directo), usa `parseTtsSections`. En `MOTION GRAPHY` lo ideal es unificar en un **solo parser de escenas/secciones** (por ejemplo usando `### Escena 01: ...` o `### ...` con `parseTtsSections` + el límite de 2.500/2.600 chars) para que el CLI, el reproductor y el exportador de video siempre coincidan 100% en los índices `0..N-1`!

### 4.3 Normalización de Pasos Atómicos (`ttsPhoneticRules.ts`)
* `buildConsultorNarratorSteps(rawText, isTtsFile)`: si `isTtsFile = true`, toma directamente cada sección de `parseTtsSections` y le aplica `sanitizeAndPhoneticizeTts(blk.text)`. Si es un `.md` normal (`isTtsFile = false`), subdivide listas raíz en hitos atómicos (`splitSectionIntoAtomicBlocks`) y antepone `Punto cero uno: ...`.

### 4.4 Cómo Funciona la UI del Selector de Secciones (`TtsNaturalBar.tsx` + `TTSModal.tsx` + `TtsFullView.tsx`)
1. **Indicador activo compacto en barra (`TtsNaturalBar.tsx`):**
   * Botón siempre visible mostrando punto de estado (verde pulsante si reproduce, ámbar si está en pausa, ícono de lista si está detenido) + etiqueta `01/08 • Título limpio`.
2. **Dropdown desplegable de secciones (`showSectionsDropdown`):**
   * Cabecera: `Secciones a leer (N)` + botón cerrar.
   * Lista scrolleable con un botón por cada sección `(sec, idx)`:
     * Número `01`, `02`... (resaltado en esmeralda si `safeIdx === idx`).
     * Título sanitizado (`sanitizeLatexInTitle(sec.title)`).
     * **Badge de caché individual por sección:** consulta `cachedSectionIndices.includes(idx)` para mostrar `✓ caché` (verde) o `○ sin caché` (gris).
     * **Preview de 1 línea:** primeros 90 caracteres limpios sin `#` ni comentarios HTML.
     * Icono `<Volume2 />` animado en la sección actualmente sonando.
3. **Verificación exacta de caché por sección (`useTtsEngine.ts` → `POST /api/tts/natural/status`):**
   * Envía `{ docSlug, voice, style, texts: sanitizedTexts }` al backend.
   * El backend calcula `buildNaturalSlotKeys` para cada índice `0..N-1`, verifica si existe `${normDoc}__s${i}__${voice}__${contentHash}.mp3` en `content_audios/` y responde `{ isCached, hasAnyCache, cachedCount, totalRequired, cachedIndices }`.
   * Así, si editás solo la sección 3 de 10, la UI muestra inmediatamente `9/10` en caché (`⚡ Completar (9/10)`) y solo la sección 3 aparece como `○ sin caché`!
4. **Salto, reproducción continua y prefetch (`TTSModal.tsx`):**
   * Al hacer clic en cualquier sección del selector (`onSelectSection(idx)`): detiene el audio actual (incrementando `playTokenRef` y abortando peticiones previas), actualiza `currentSectionIdx = idx` y llama a `playSection(idx)`.
   * Mientras suena la sección `idx`, dispara en segundo plano `fetchAudioBlobUrl(sections[idx + 1].text, idx + 1, ...)` para que la transición al terminar (`audio.onended -> playSection(idx + 1)`) sea instantánea sin pausas de red.
   * Botón **Pre-cargar / Completar (`handlePreloadAllSections`)**: recorre `0..N-1`, saltea `cachedSectionIndices`, sintetiza solo los faltantes y refresca `checkDirectusCacheStatus` tras cada sección para actualizar el progreso en vivo (`⏳ 3/10...`).
   * Botón **Eliminar caché (`handlePurgeCache`)**: llama `DELETE /api/tts/natural/cache?docSlug=...&voice=...` y limpia los `blob:` URLs de memoria.

---

## 5. Arquitectura Recomendada para `D:\1\MOTION GRAPHY` (Hyperframe + `.tts` + Exportación de Video)

Tu proyecto en `D:\1\MOTION GRAPHY` usará **Hyperframe** para componer y exportar videos, manejando el audio mediante guiones `.tts` convertidos a audio real con **Charon (Google AI Studio)**. Para que todo encaje sin fricciones, esta es la arquitectura exacta a implementar al clonar el sistema de `CONSULTOR`:

### 5.1 Flujo Unificado: Guion `.tts` → Secciones/Escenas → Audio `Charon` → Timeline Hyperframe → Exportación MP4

```text
[1. Guion narrador .tts]
   (### Escena 01: Título natural al oído ...)
          │
          ▼  parseTtsSections() + sanitizeAndPhoneticizeTts()
[2. Lista de Escenas / Secciones (0..N-1)]
   - Selector de Secciones UI (saltar, escuchar escena, ver estado de caché)
   - Hash MD5 por escena: md5("Charon||style||cleanText")
          │
          ▼  geminiNaturalTtsService (5 escalones + Pool de keys C:/Users/Juan/.antigravity/keys.json)
[3. Audios cacheados en disco local]
   - audio_cache/<proyecto>__s0__charon__<hash>.mp3  (preview rápido en navegador)
   - audio_cache/<proyecto>__s0__charon__<hash>.wav  (PCM 24kHz/48kHz sin pérdida para muxing de video)
   - Metadata exacta por escena: durationMs / durationSeconds / frames (@fps)
          │
          ▼  Sincronización con Hyperframe
[4. Composición y Exportación de Video]
   - Cada escena Hyperframe toma la duración real del audio (audioDurationSec + padding)
   - Pre-generación previa obligatoria de todas las escenas faltantes antes de exportar
   - Exportador concatena/posiciona las pistas de audio de cada escena en el timeline exacto y renderiza el video final (MP4)
```

### 5.2 Regla de Oro de Sincronía para Videos con Hyperframe (Mapeo 1:1 Sección `.tts` ↔ Escena)
1. **Cada encabezado `### ...` del `.tts` representa una Escena o Bloque Temporal de Hyperframe:**
   * Ejemplo de estructura en `proyecto.tts`:
     ```text
     ### Qué problema resuelve la arquitectura en capas
     Cuando un sistema mezcla toda la lógica en un solo archivo, cualquier cambio mínimo rompe el resto. ...

     ### Cómo viajan los datos entre el cliente y el servidor
     Observá el bloque azul de la izquierda. Desde allí sale la petición inicial...
     ```
   * También podés asociar metadatos de escena en comentario HTML justo arriba del `###` (el parser actual ya soporta `<!-- MEDIA:... -->` y los limpia antes de sintetizar audio; podés extenderlo o usar `<!-- SCENE:scene_01 -->` / `<!-- HYPERFRAME:intro -->` para vincular cada sección `.tts` a su componente/escena en Hyperframe sin que el TTS lo lea jamás).
2. **Duración impulsada por el audio ("Audio-Driven Timing"):**
   * En motion graphics narrados, **nunca fijes a ciegas la duración de una escena** antes de sintetizar la voz de `Charon`.
   * Al generar el audio en el backend (`geminiNaturalTtsService`), calculá y devolvé la duración real en milisegundos/segundos directamente desde el tamaño del buffer PCM16 antes de comprimir (`durationSec = mergedPcm.length / (sampleRate * 2)` — exacto al milisegundo porque es PCM mono 16-bit = 2 bytes por muestra a 24.000 Hz!).
   * Guardá un pequeño manifiesto JSON junto al caché (ej. `<slotPrefix>__<hash>.meta.json` con `{ durationMs, durationSec, sampleRate, voice, model, charCount }`) o devolvé `X-TTS-Duration-Ms` en los headers de `/api/tts/natural` y en `/api/tts/natural/status`.
   * Así Hyperframe calcula automáticamente `sceneFrames = Math.ceil((durationSec + tailPauseSec) * fps)` y las animaciones nunca se cortan antes de que Charon termine la frase!

### 5.3 Adaptaciones Clave Respecto a `CONSULTOR` (Qué Clonar Tal Cual vs. Qué Adaptar)

| Componente | ¿Clonar igual o adaptar? | Detalle concreto para `D:\1\MOTION GRAPHY` |
| :--- | :--- | :--- |
| **`geminiKeyPool.js`** | **Clonar casi igual** | Mantener la lectura de `C:/Users/Juan/.antigravity/keys.json` y `.env.local` para compartir inmediatamente tus claves de Google AI Studio ya configuradas. |
| **`geminiNaturalTtsService.js`** | **Clonar + mejorar retorno** | Clonar íntegro: `Charon` por defecto, `DEFAULT_ACTING_STYLE`, cascada de 4 modelos REST + 5.º escalón Live API WebSocket, `cooldownUntilMap`, `splitTextIntoSubChunks`, `140ms` de silencio, `@breezystack/lamejs`, escritura atómica en Windows. **Agregado recomendado:** devolver `durationMs` exacto desde `mergedPcm.length` y soportar guardar también `.wav` (ya existe `wrapPcm16ToWavBuffer`) o convertir/remuestrear si el pipeline de exportación de Hyperframe/FFmpeg lo requiere. |
| **Rutas `tts.routes.js`** | **Clonar + endpoint batch/timeline** | Clonar `/api/tts/natural/voices`, `/api/tts/natural`, `/api/tts/natural/status` (GET y POST con `texts[]`) y `DELETE /api/tts/natural/cache`. **Agregado recomendado:** un endpoint `POST /api/tts/natural/project-timeline` (o reutilizar el CLI `pregenerate_natural_audios.js` como módulo importable) que reciba las secciones de un guion `.tts`, sintetice solo las faltantes respetando hash/caché, y devuelva el array completo `{ index, title, sceneAnchor, audioUrl, filePath, durationMs, cacheHit }[]` listo para alimentar el timeline de Hyperframe y el renderizador de video. |
| **Parsers (`ttsSectionParser.ts`, `ttsPhoneticRules.ts`, `tts.ts`, `ttsUtils.ts`)** | **Clonar íntegros** | Usar el mismo `parseTtsSections` + `sanitizeAndPhoneticizeTts` en backend y frontend (vía bundling o JS compartido) para garantizar **100% de coincidencia de hash** entre preview, selector de secciones y exportación final de video. |
| **Selector de Secciones (`TtsNaturalBar.tsx`, `TtsFullView.tsx`)** | **Clonar + vincular al scrubber de Hyperframe** | Mantener el dropdown de secciones (`01/NN • Título`, badge `✓ caché` / `○ sin caché`, preview, botones `Pre-cargar` / `Completar (x/N)` y `Eliminar caché`). **Adaptación UX:** al hacer clic en una sección del selector en `MOTION GRAPHY`, además de reproducir el audio de `Charon`, posicioná el playhead/escena de Hyperframe en el tiempo de inicio acumulado de esa sección! |
| **Directus / Edge-TTS / WebSpeech** | **Opcional** | En `CONSULTOR` existe Directus Cloud porque el visor corre en Vercel. En `MOTION GRAPHY` (entorno local de creación y export de video), podés omitir toda la capa de Directus y dejar el caché 100% en disco local (ej. `audio_cache/`), manteniendo opcionalmente el fallback Edge-TTS (`edgeTtsService.js`) si querés respaldo offline cuando se agoten todas las cuotas de Google. |
| **Exportación de Video (Hyperframe)** | **Nuevo en `MOTION GRAPHY`** | Antes de iniciar el export de video: (1) ejecutar verificación de caché de todas las escenas del `.tts`; (2) si falta alguna pista, pre-generar las faltantes con la cola ordenada (`delay` + auto-retry RPM); (3) pasar las rutas absolutas locales de `.mp3`/`.wav` y sus `startTimeMs` / `durationMs` al renderizador de Hyperframe / FFmpeg para mezclar el audio de `Charon` en el video final exportado. |

---

## 6. Resumen Operativo de Verificación para la IA de `D:\1\MOTION GRAPHY`

Cuando empieces a implementar en `D:\1\MOTION GRAPHY`, seguí este orden:
1. **Leer primero los 4 archivos núcleo en `D:\1\CONSULTOR`:**
   * `api/services/geminiKeyPool.js`
   * `api/services/geminiNaturalTtsService.js`
   * `app/src/lib/ttsSectionParser.ts`
   * `app/src/lib/ttsPhoneticRules.ts`
2. **Verificar dependencias Node:** `@breezystack/lamejs`, `ws` (si no está en Node global o para Live API WebSocket en Node) y `express`.
3. **Configurar `Charon` como protagonista:** voz por defecto `'Charon'`, `DEFAULT_ACTING_STYLE` en español neutro latinoamericano, y compartir el vault `C:/Users/Juan/.antigravity/keys.json`.
4. **Implementar la regla de hash único:** asegurar que `sanitizeAndPhoneticizeTts(section.text)` corra exactamente igual antes de calcular `md5("${voice}||${style}||${cleanText}")`, tanto al consultar estado como al sintetizar para preview y al exportar el video final.
5. **Integrar las reglas de redacción del narrador en las instrucciones/skills de `MOTION GRAPHY`:** sin saludos, títulos naturales al oído, 100% fonética española (regla de 3 casos para siglas, cero LaTeX/Markdown/dígitos crudos), cláusulas respirables de 10–15 palabras cerradas con punto, secciones de 1.200–2.200 caracteres (máx. 2.500), analogías cotidianas y guiado visual alineado con las animaciones de Hyperframe.
