---
name: consultor-cloud-bridge
description: "Conecta MOTION GRAPHY (local o mediante un chatbot en la nube) con la versión desplegada de CONSULTOR (https://consultormaster.vercel.app) para localizar, leer y transformar cualquier materia, unidad completa, subpestaña específica (como Examen, TP o Teoría) o archivo .md puntual en un proyecto de video listo para producir, sin depender de archivos locales."
---

# Consultor Cloud Bridge — Del Contenido en la Nube de CONSULTOR a Video en MOTION GRAPHY

Esta habilidad enseña a cualquier agente o **chatbot en la nube** (sin acceso al disco local `d:\1\CONSULTOR`) a navegar la **versión desplegada en producción de CONSULTOR**, resolver correctamente sus pestañas `<tabs>` y subdocumentos en `extras/`, extraer el contenido real y convertirlo en un proyecto de video en `MOTION GRAPHY`.

> **REGLA DE ORO (CLOUD-FIRST):** Cuando trabajes desde un chatbot en la nube (Gemini Web, Gems, ChatGPT, Claude u otro entorno remoto), **no busques ni asumas rutas locales** (`d:\1\CONSULTOR\content\...`). Obtené el 100% del contenido a través de la API HTTPS desplegada en `https://consultormaster.vercel.app`.

---

## 1. Endpoints Reales en Producción (Verificados, Sin Autenticación)

El backend serverless desplegado en Vercel actúa como proxy de solo lectura hacia Directus Cloud. **No se requiere token ni contraseña** para estos endpoints:

| Paso | Endpoint HTTPS en la Nube | Qué devuelve | Peso / Uso recomendado |
| :---: | :--- | :--- | :--- |
| **1** | `GET https://consultormaster.vercel.app/api/projects` | Lista todas las materias (`slug`, `nombre`, `descripcion`). | Muy liviano. Punto de entrada obligatorio. |
| **2** | `GET https://consultormaster.vercel.app/api/units?project=<slug>` | Lista los grupos/contenedores de la materia (normalmente `Todas_Unidades`). | Muy liviano. Opcional para validar el grupo. |
| **3** | `GET https://consultormaster.vercel.app/api/tree?project=<slug>` | **Índice maestro** de todos los `.md` de la materia (`id`, `slug`, `titulo`, `unidad_id`, `metadatos_json.relPath`), **incluidos los archivos dentro de `extras/`**. | Liviano. Usarlo siempre para descubrir qué existe. |
| **4** | `GET https://consultormaster.vercel.app/api/document-content?project=<slug>&id=<uuid>` | **Recomendado.** Devuelve un único documento completo (`data.contenido_md`, `data.titulo`, `data.slug`). Inmune a errores de tildes o codificación de rutas. | Exacto y liviano. Preferir `id` sobre `file`. |
| **5** | `GET https://consultormaster.vercel.app/api/document-content?project=<slug>&file=<relPath>` | Igual que el anterior, buscando por ruta relativa exacta (ej. `Unidad%203/Examen.md`). | Alternativa directa cuando ya conocés la ruta exacta. |
| **6** | `GET https://consultormaster.vercel.app/api/ai-optimized-content?project=<slug>&file=<relPath>` | Comprueba si existe una versión compacta `.ai.md` (CCE). | Opcional para ahorro de tokens. |
| **7** | `GET https://consultormaster.vercel.app/api/images-metadata` | Mapa JSON global de imágenes embebidas por `file_key` y `sec_key`. | Pesado (~1 MB). Consultar **solo** si necesitás URLs de capturas existentes (`/api/proxy-image?...`, anteponer `https://consultormaster.vercel.app`). |

### Advertencias Críticas para Chatbots en la Nube (Trampas Reales)

1. **No llames directamente a Directus (`http://168.75.92.8:8055/items/...`):** Sin credenciales devuelve **`403 Forbidden`**. Usá siempre `https://consultormaster.vercel.app/api/...`.
2. **No descargues `/api/documents?project=<slug>` salvo necesidad extrema:** Devuelve todos los Markdown juntos en un solo JSON (por ejemplo, **~6.2 MB** en `comunicaciones_2`), lo cual satura la ventana de contexto y las herramientas web. Usá siempre `/api/tree` + `/api/document-content` uno por uno.
3. **No asumas que `/public/...`, `/api/public/...` o `/api/specific-tts` están desplegados:** Aunque `api/routes/public.routes.js` existe en el código fuente local de CONSULTOR, en la versión desplegada en Vercel (verificado el `2026-12-23`) devuelven **`404`**. Apoyate siempre en los endpoints `/api/projects`, `/api/tree` y `/api/document-content` listados arriba. Si en el futuro el usuario confirma que desplegó `/public`, podrás usar también `/public/<slug>/unit/<unidad>` como acceso Markdown directo.
4. **Trampa de rutas relativas en `<tab>` y `<accordion>`:** Dentro de un archivo como `Unidad 3/Examen.md`, las pestañas se declaran relativas a la unidad (`src="extras/examenes/ejercicio_8_...md"`). Si consultás `file=extras/examenes/...` **sin** anteponer `Unidad 3/`, el servidor devuelve **`404`**. **Solución obligatoria:** anteponer siempre la carpeta de la unidad (`Unidad 3/` + `src`) o, mejor aún, buscar ese nombre dentro de `/api/tree` y pedirlo por `&id=<uuid>`.

---

## 2. Materias Activas en Producción

Al consultar `/api/projects` en la nube, las materias disponibles (y sus habilidades sugeridas en `MOTION GRAPHY`) son:

| Slug en CONSULTOR | Nombre | Habilidad de Especialidad en `MOTION GRAPHY` | Voz sugerida (1ª opción `3.8` / respaldo `3.1`) |
| :--- | :--- | :--- | :--- |
| `comunicaciones_2` | Comunicaciones 2 | `network-motion` + `google-flow-hybrid` | **`es-419-advisor-3`** (`nuevas-auto`) · *3.1:* `Charon` |
| `metodos_2` | Métodos Numéricos 2 | `math-explainer` + `google-flow-hybrid` | **`es-419-advisor-3`** (`nuevas-auto`) · *3.1:* `Charon` |
| `base_de_datos_2` | Base de Datos 2 | `db-explainer` + `google-flow-hybrid` | **`es-419-advisor-3`** (`nuevas-auto`) · *3.1:* `Charon` |
| `aso_2` | Arquitectura y Sistemas Operativos 2 | `google-flow-hybrid` + `motion-graphics-studio` (o `notebook-doodle-2d` / `diorama-3d-toon`) | **`es-419-advisor-3`** (`nuevas-auto`) · *3.1:* `Charon` |
| `proyecto_final` | Proyecto Final | `motion-graphics-studio` + `google-flow-hybrid` | **`es-419-advisor-3`** (`nuevas-auto`) · *3.1:* `Charon` |

*(Si el usuario nombra una materia nueva, listá `/api/projects` primero para obtener su `slug` real sin adivinar).*

---

## 3. Cómo Entender la Estructura Interna de CONSULTOR desde `/api/tree`

En `/api/tree?project=<slug>`, cada elemento de `data` representa un archivo `.md` real:

```json
{
  "id": "ea4514e2-6c6d-46f2-8b62-d8fe7909687a",
  "slug": "unidad_3_examen",
  "titulo": "Unidad 3/Examen.md",
  "unidad_id": "Todas_Unidades",
  "metadatos_json": {
    "relPath": "Unidad 3/Examen.md"
  }
}
```

### Anatomía estándar de una Unidad

Al filtrar `titulo` (o `metadatos_json.relPath`) por el prefijo `"Unidad X/"`, encontrarás dos capas:

* **Documentos principales visibles en el Sidebar (NO contienen `extras/` en su ruta):**
  * `Programa.md` — Vista panorámica (suele enlazar a `extras/conector_global.md` y `extras/conectores.md`).
  * `Teoria.md` — Fundamentos teóricos (modularizados en `extras/teoria/`).
  * `TP.md` o `Practica.md` — Trabajos prácticos y guías de resolución (`extras/tps/` o `extras/practica/`).
  * `Examen.md` — Índice de ejercicios de parciales e integrales (`extras/examenes/`).
  * `Criterio.md` — Prioridades docentes, patrones típicos y trampas de examen (`extras/criterio/`).
  * `Formulas.md`, `Dudas.md`, `Quizzes.md`, `Pizarra.md`, `Promt Img.md` (cuando existan en la unidad).
* **Subdocumentos reales dentro de `extras/` (invisibles en el Sidebar, referenciados por `<tabs>` y `<accordion>`):**
  * Contienen el texto detallado de cada ejercicio, guía o subtema.
  * El archivo principal (ej. `Examen.md`) muchas veces **solo contiene etiquetas `<tabs><tab label="..." src="extras/..." /></tabs>`**. Si el chatbot no resuelve esas referencias `src`, se quedará sin el contenido real del video.

> **Nota sobre campos heredados:** En algunas materias pueden aparecer registros de PDFs o subdocumentos con `titulo` corto sin `.md` (ej. `pdf_teoria` con `slug: "unidad 3_extras_pdf_teoria"`). Para documentos de texto Markdown, filtrá por `.md` o por la coincidencia exacta de `relPath`.

---

## 4. Procedimientos Exactos según lo que Pida el Usuario

### Caso A — Desarrollar una Unidad Completa (ej. *"Hacé un video de Comunicaciones 2, Unidad 3"*)

1. **Identificar materia:** `GET /api/projects` -> confirmar `slug` (ej. `comunicaciones_2`).
2. **Obtener árbol:** `GET /api/tree?project=comunicaciones_2`.
3. **Filtrar por la unidad:** seleccionar todos los items cuyo `titulo` o `metadatos_json.relPath` comience con `Unidad 3/` (comparando sin distinguir mayúsculas ni guiones).
4. **Priorizar lectura en orden pedagógico (sin bajar los 600 archivos):**
   * Primero `Programa.md` y sus subdocumentos `extras/conector_global.md` y `extras/conectores.md` (dan el mapa completo de la unidad).
   * Luego `Criterio.md` (para priorizar lo que realmente evalúa la cátedra y sus trampas).
   * Luego `Teoria.md` (y cada `<tab src="extras/...">` relevante).
   * Finalmente, si el pedido incluye práctica/examen, `TP.md`/`Practica.md` y `Examen.md` con sus subdocumentos.
5. **Expandir referencias internas:** por cada `<tab>` o `<accordion>`, resolver `extras/...` anteponiendo `Unidad 3/` o buscando por `id` en `/api/tree`, y descargar su contenido con `GET /api/document-content?project=<slug>&id=<uuid>`.
6. **Planificar video educativo largo (sin límite fijo de duración):** dividir en todas las escenas necesarias (`scene_01` .. `scene_NN`) respetando `creacion-conectores` sin recortar ni resumir contenido clave.

### Caso B — Desarrollar una Subpestaña / Área Específica (ej. *"Hacé un video de Examen de la Unidad 3 de Comunicaciones 2"* o solo una pestaña interna como `"2025"`)

1. **Obtener árbol:** `GET /api/tree?project=<slug>`.
2. **Localizar el documento contenedor:** buscar `Unidad 3/Examen.md` (también contemplar alias `TP.md` / `Practica.md`, `Teoria.md`, `Programa.md`, `Criterio.md`, `Dudas.md`, `Formulas.md`, `Pizarra.md`).
3. **Descargar el contenedor:**
   ```text
   GET https://consultormaster.vercel.app/api/document-content?project=comunicaciones_2&file=Unidad%203/Examen.md
   ```
   *(Ejemplo real: `Unidad 3/Examen.md` devuelve etiquetas `<tab label="2025" src="extras/examenes/ejercicio_8_multiplexaci_n_estad_stica_stdm_.md"></tab>`, `<tab label="TDM Sync" src="extras/examenes/ejercicio_7_...md"></tab>`, etc.).*
4. **Parsear cada `<tab>` y `<accordion>`:**
   * Si el usuario pidió **toda la subpestaña Examen**, resolver **todos** los `src` listados.
   * Si el usuario pidió **una pestaña específica** (ej. *"el ejercicio 2025"* o *"TDM Sync"*), resolver únicamente el `src` cuyo `label` coincida.
5. **Resolver cada `src` correctamente (dos opciones seguras):**
   * **Opción 1 (Recomendada — por UUID):** buscar `<unidad>/<src>` en `data` de `/api/tree` y pedir `GET /api/document-content?project=<slug>&id=<uuid>`.
   * **Opción 2 (Por ruta completa):** anteponer siempre el directorio de la unidad y codificar espacios/acentos:
     ```text
     GET https://consultormaster.vercel.app/api/document-content?project=comunicaciones_2&file=Unidad%203/extras/examenes/ejercicio_8_multiplexaci_n_estad_stica_stdm_.md
     ```
6. **Enriquecimiento opcional recomendado:** si el video es de `Examen` o `TP`, consultar también `Unidad X/Criterio.md` para destacar en pantalla qué trampa típica evalúa el docente.

### Caso C — Desarrollar un Archivo `.md` Específico (ej. *"Hacé un video de `Unidad 3/extras/criterio/01_guia_global_prioridades.md`"*)

1. **Obtener árbol:** `GET /api/tree?project=<slug>` (si el usuario no indicó la materia, consultar `/api/projects` y buscar por coincidencia en los slugs probables).
2. **Encontrar coincidencia:** comparar `titulo`, `metadatos_json.relPath` y `slug` contra la ruta o palabras clave dadas por el usuario.
3. **Descargar por `id`:**
   ```text
   GET https://consultormaster.vercel.app/api/document-content?project=<slug>&id=<uuid>
   ```
4. **Revisar subenlaces:** si el `.md` descargado contiene `<tab src="...">` o `<accordion src="...">`, resolverlos usando el directorio padre del propio `.md` (y si un `src` ya apunta a `extras/` dentro de la misma unidad, normalizar `<unidad>/extras/...`).
5. **Limpiar metadatos antes de redactar el guion:** ignorar comentarios HTML `<!-- MEDIA:... -->` y etiquetas estructurales (`<tabs>`, `</tabs>`, `<details>`, `<summary>`) al transformar el texto en narración.

---

## 5. Snippets Listos para Usar (Cloud / Scripts / Agentes)

### A. Solo Navegador Web o Herramienta de Lectura URL (Sin Código)

1. Abrí `https://consultormaster.vercel.app/api/projects` para confirmar el `slug`.
2. Abrí `https://consultormaster.vercel.app/api/tree?project=comunicaciones_2` y ubicá el `id` o `titulo` exacto.
3. Abrí `https://consultormaster.vercel.app/api/document-content?project=comunicaciones_2&id=<uuid>`.
4. Si el `contenido_md` incluye `<tab src="extras/...">`, buscá `<Unidad>/<src>` en el paso 2 y abrí su `id` con el paso 3.

### B. JavaScript (`fetch`)

```javascript
const BASE = 'https://consultormaster.vercel.app';

async function getConsultorDocByPathOrId(project, unit, target) {
  const treeRes = await fetch(`${BASE}/api/tree?project=${encodeURIComponent(project)}`);
  const { data: tree } = await treeRes.json();

  // Resolver por coincidencia exacta de relPath/titulo o subcadena
  const norm = (s) => String(s || '').replace(/\\/g, '/').toLowerCase();
  const fullTarget = target.includes('/') ? target : `${unit}/${target}`;
  const docMeta = tree.find((d) => norm(d.metadatos_json?.relPath || d.titulo) === norm(fullTarget))
               || tree.find((d) => norm(d.titulo).includes(norm(target)));

  if (!docMeta) throw new Error(`No encontrado: ${fullTarget}`);

  const docRes = await fetch(`${BASE}/api/document-content?project=${encodeURIComponent(project)}&id=${encodeURIComponent(docMeta.id)}`);
  const { data: doc } = await docRes.json();

  // Extraer referencias <tab> y <accordion> relativas a la carpeta del documento
  const parentDir = (docMeta.metadatos_json?.relPath || docMeta.titulo).split('/').slice(0, -1).join('/');
  const refs = [];
  const regex = /<(?:tab|accordion)\s+[^>]*?src=["']([^"']+\.md)["'][^>]*?>/gi;
  let m;
  while ((m = regex.exec(doc.contenido_md || '')) !== null) {
    const label = (m[0].match(/label=["']([^"']+)["']/i) || [])[1] || m[1];
    const rel = m[1].startsWith('/') ? m[1].slice(1) : `${parentDir}/${m[1]}`;
    const childMeta = tree.find((d) => norm(d.metadatos_json?.relPath || d.titulo) === norm(rel));
    refs.push({ label, rel, id: childMeta?.id || null });
  }

  return { doc, refs };
}
```

### C. PowerShell (Windows)

```powershell
$base = "https://consultormaster.vercel.app"
$project = "comunicaciones_2"
$tree = (Invoke-RestMethod "$base/api/tree?project=$project").data
$target = $tree | Where-Object { $_.titulo -eq "Unidad 3/Examen.md" } | Select-Object -First 1
$doc = (Invoke-RestMethod "$base/api/document-content?project=$project&id=$($target.id)").data
$doc.contenido_md
```

---

## 6. Paso Siguiente: Transformar el Contenido en Video dentro de `MOTION GRAPHY`

Una vez descargado el Markdown desde la nube (y resueltas todas sus subpestañas), aplicá el pipeline estándar de `MOTION GRAPHY` sin saltarte pasos:

1. **Limpieza y transformación de Papel a Narrador (`creacion-conectores`):**
   * Los documentos de `CONSULTOR` están redactados **para lectura en papel** (encabezados `##`..`#####`, etiquetas en negrita como `**La física de partida:**`, tablas compactas, listas y fórmulas LaTeX). **Prohibido leerlos literalmente en voz alta.**
   * Eliminá comentarios `<!-- MEDIA:... -->` y etiquetas HTML de UI (`<tabs>`, `<accordion>`, `<details>`).
   * Convertí obligatoriamente toda la estructura usando la adaptación para narrador de `creacion-conectores` (`.agents/skills/creacion-conectores/SKILL.md`, también disponible en `https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main/.agents/skills/creacion-conectores/SKILL.md`): encabezados a escenas con puente hablado, etiquetas de ficha a conectores causales invisibles (`"Pero acá aparece un problema..."`, `"Por eso, el truco es..."`), listas a prosa continua con eslabones causa-efecto sin saltos ciegos, tablas anunciadas y resaltadas por `/* @SYNC */` en lugar de leer fila por fila, y rescate oral inmediato de cada sigla.
   * Conservá intacta toda la lógica matemática, variables, unidades, condiciones de contorno y trampas de examen (cero premisas fantasma: no digas `"como vimos antes"` si no se narró en una escena previa).
   * Seleccioná la habilidad de especialidad según la tabla de la Sección 2 (`network-motion`, `math-explainer`, `db-explainer`, etc.).
2. **Estándar técnico obligatorio (`PUBLIC_CONTEXT.md` + `motion-graphics-studio`):**
   * Resolución por defecto: **`1280×720` (`720p`) @ `24 fps`** (o `720×1280` solo si piden vertical 9:16).
   * Voz educativa (1ª opción por defecto `3.8`): **`es-419-advisor-3`** (*Authoritative Advisor 3*, masculina grave/gruesa, `es-419` Argentina) con `ttsBucket: "nuevas-auto"` (`gemini-3.8-flash-tts` → `gemini-3.8-flash-lite-tts`, endpoint `POST /v1beta/interactions` con `annotations: [{ type: "speech_metadata", style }]`). Solo en modelos `3.1` (`3.1-flash` / `viejas-auto`), usar **`Charon`** (o `Kore`).
   * Duración: **sin límite fijo** para contenido académico/examen/unidad; dividí en todas las escenas necesarias para no recortar ni resumir el tema.
3. **Prioridad visual (`google-flow-hybrid`):**
   * Prohibidas las imágenes genéricas de fondo.
   * Priorizá **infografías editoriales modulares** (prompt en inglés + todo texto visible en español, paleta clara pastel) para interactuar con ellas en HyperFrames (`zoom`, *spotlight*, `roughjs`) y ahorrar tokens.
   * **Orden obligatorio si hay infografías:** `Prompts Flow → Imagen real generada → Análisis visual por zonas → Estrategia de marcado → Guion script.tts → Audio/Escenas`.
4. **Guion `script.tts` (`narracion_tts`):**
   * Cláusulas respirables de 10–15 palabras, cero saludos meta, cero Markdown/LaTeX crudo, siglas en fonética española (`TDM` -> `te de eme`, `DWDM` -> `de doble ve de eme`, `STDM` -> `ese te de eme`, `TCP` -> `te ce pe`).
   * Contexto antes del detalle y conectores causales fluidos entre escenas.
5. **Formato de entrega desde un Chatbot en la Nube:**
   * Empaquetá todos los archivos del proyecto (`projects/<slug>/project.json`, `script.tts`, `index.html`, `compositions/scene_XX.html` si aplica, y archivo `.txt` de prompts de Google Flow si corresponde) en un **único archivo descargable `<slug>.rar`** (o `<slug>.zip` si el entorno no posee `rar`).
   * En el chat dejá solo un resumen corto indicando qué documentos exactos de CONSULTOR se leyeron desde la nube (rutas + IDs) y el enlace al paquete descargable.
   * **No** vuelques el código completo en texto plano dentro del chat.
6. **Nota si corres en modo LOCAL (`d:\1\MOTION GRAPHY`):**
   * A pesar de que exista `d:\1\CONSULTOR` en el mismo disco, **si el usuario pide trabajar desde la nube**, usá los endpoints HTTPS de este documento. Una vez generado el proyecto en `projects/<slug>/`, ejecutá la cadena oficial:
     1. `node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --sync`
     2. `& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/<slug>/timeline.json`
     3. `node scripts/sync_beats_from_whisper.js --project <slug>`
     4. QA con `npx.cmd hyperframes check projects/<slug>` y render seguro (`scripts/render_fast_gpu.py` o `npx.cmd hyperframes render --workers 1 --fps 24 --quality standard`).

---

## 7. Checklist Rápido antes de Producir el Video

- [ ] Confirmé el `slug` real de la materia en `https://consultormaster.vercel.app/api/projects`.
- [ ] Consulté `/api/tree?project=<slug>` (y NO el volcado pesado `/api/documents`).
- [ ] Descargué el contenido real usando `/api/document-content?project=<slug>&id=<uuid>` (sin asumir rutas locales ni llamar a Directus con `403`).
- [ ] Resolví todas las pestañas `<tab src="extras/...">` y `<accordion src="...">` solicitadas anteponiendo la carpeta de la unidad o buscando por `id`.
- [ ] Eliminé anclas `<!-- MEDIA:... -->` y etiquetas HTML de contenedor al armar `script.tts`.
- [ ] Apliqué `creacion-conectores`, `narracion_tts` y la habilidad de especialidad correspondiente de `MOTION GRAPHY`.
