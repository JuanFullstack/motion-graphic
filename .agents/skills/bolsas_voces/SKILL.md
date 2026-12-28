---
name: "bolsas_voces"
description: "Guía operativa de las bolsas de cuota TTS separadas en 2 categorías (Bolsas Viejas 3.1/2.5/Live y Bolsas Nuevas 3.8 con 2,150 voces / 116 en español) en Motion Graphy Studio (CLI, project.json, API y Studio UI)."
---

# Bolsas de Voces — Gestión de Cuotas y Voces 3.8 en Motion Graphy

El sistema TTS de Google AI Studio separa **cada modelo en su propia bolsa de cuota** (RPM, TPM y RPD independientes por modelo y por proyecto) dentro de **2 categorías aisladas** para que la producción común no queme la cuota de voces especiales `3.8`, y viceversa.

> **Preferencia por defecto del estudio:** Primera opción siempre **`es-419-advisor-3`** (*Authoritative Advisor 3*, masculina grave/gruesa, `es-419` Argentina, 44 años, tono seguro y claro) en bolsa **`nuevas-auto`** (`gemini-3.8-flash-tts` → `gemini-3.8-flash-lite-tts` vía `POST /v1beta/interactions` con `annotations: [{ type: "speech_metadata", style }]`; también se puede fijar `3.8-flash` o `3.8-lite`). Solo cuando se trabaje con modelos **`3.1` (`3.1-flash` / `viejas-auto`)**, usar **`Charon`** como voz principal.

---

## 1. Mapa de Categorías y Bolsas

### Categoría 1: `viejas` — Bolsas Viejas (30 voces clásicas · Uso común)
Usan `:generateContent` (o Live WebSocket) y aceptan las **30 voces clásicas** (`Charon`, `Kore`, `Aoede`, `Puck`, `Fenrir`, `Zephyr`, etc.). Nunca tocan las cuotas `3.8`.

| ID de Bolsa | Modelo | Velocidad / Rol | Cuándo usarla |
| :--- | :--- | :--- | :--- |
| **`3.1-flash`** *(default)* | `gemini-3.1-flash-tts-preview` | Rápida · Principal | **Videos comunes y producción diaria** |
| **`2.5-flash`** | `gemini-2.5-flash-preview-tts` | Lenta (>25s) · Respaldo | Cuando `3.1-flash` agotó su RPD diario |
| **`live-2.5`** | `gemini-2.5-flash-native-audio-latest` | WebSocket · Emergencia | Respaldo final cuando REST viejo está agotado |
| **`viejas-auto`** | `3.1-flash` → `2.5-flash` → `live-2.5` | Cascada cerrada | Lotes largos con voces clásicas |

> `gemini-2.5-pro-preview-tts` devuelve `limit: 0` en plan gratuito y está excluido.

### Categoría 2: `nuevas` — Bolsas Nuevas 3.8 (2,150 voces · 116 en español · Casos especiales)
Usan **`POST /v1beta/interactions`** con `annotations: [{ type: "speech_metadata", style }]` para dirigir actuación, tono y pausas sin que el locutor lea el `style` en voz alta. Soportan las **30 voces clásicas + 116 voces en español** (53 Argentina `es-419`, 33 México `es-419`, 22 España `es-ES`, 8 Latam/EE.UU.). Nunca bajan a `3.1`/`2.5`.

| ID de Bolsa | Modelo | Velocidad / Rol | Cuándo usarla |
| :--- | :--- | :--- | :--- |
| **`3.8-flash`** | `gemini-3.8-flash-tts` | Rápida · Máxima calidad | **Casos especiales**, acentos reales (`es-419-*`), personajes y locución pro |
| **`3.8-lite`** | `gemini-3.8-flash-lite-tts` | Rápida · Cuota aparte | **Segunda bolsa 3.8 independiente** para no agotar `3.8-flash` |
| **`nuevas-auto`** | `3.8-flash` → `3.8-lite` | Cascada cerrada 3.8 | Proyectos especiales largos que necesitan respaldo dentro de 3.8 |

---

## 2. Cómo Usarlo en Motion Graphy

### A. Por línea de comandos (`scripts/pregenerate_natural_audios.js`)
```powershell
# Ver todas las bolsas y modelos disponibles
node scripts/pregenerate_natural_audios.js --list-buckets

# Caso común (bolsa vieja 3.1 por defecto)
node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --bucket 3.1-flash --sync

# Caso especial con voz argentina en bolsa 3.8 Flash
node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --bucket 3.8-flash --voice es-419-advisor-10 --sync

# Usar la segunda bolsa 3.8 independiente (3.8 Lite)
node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --bucket 3.8-lite --voice es-419-assistant-11 --sync

# Controlar paralelismo multi-clave (por defecto es automático = 1 worker por clave lista; pasar --concurrency 1 para forzar secuencial)
node scripts/pregenerate_natural_audios.js --tts projects/<slug>/script.tts --concurrency 4 --sync
```

### B. Fijo por proyecto (`projects/<slug>/project.json`)
Agregá `"ttsBucket"` y `"voice"` en `project.json` para que Studio, CLI, sync y render usen esa bolsa automáticamente:
```json
{
  "slug": "mi_proyecto_especial",
  "voice": "es-419-advisor-10",
  "ttsBucket": "3.8-flash"
}
```
Si omitís `ttsBucket`, el proyecto usa `"3.1-flash"`.

### C. En la interfaz web (`studio/public/index.html`)
1. Abrí el botón **🎭 Voz / Estilo** en la barra superior.
2. En **Bolsa de Cuota (Viejas vs Nuevas 3.8)** elegí la bolsa deseada (debajo ves cuántas API keys están listas en vivo y cuáles están en cooldown RPM/RPD).
3. Al elegir cualquier bolsa **Nuevas 3.8**, el selector **Voz Google Natural** carga automáticamente las **116 voces en español** agrupadas por país + las 30 clásicas.

### D. Endpoints API (`api/routes/tts.routes.js`)
* `GET /api/tts/natural/buckets`: estado en vivo de keys listas, cooldown RPM/RPD y éxitos de sesión por bolsa.
* `GET /api/tts/natural/voices/38?lang=es`: catálogo 3.8 (cacheado 7 días en `audio_cache/voices_38_catalog.json`; pasar `&refresh=1` para refrescar desde la API).
* `POST /api/tts/natural`, `POST /api/tts/natural/status`, `DELETE /api/tts/natural/cache`, `POST /api/tts/natural/project-timeline` y `POST /api/video/render` aceptan `bucket` (o `ttsBucket`). Las respuestas de audio devuelven headers `X-TTS-Bucket`, `X-TTS-Category` y `X-TTS-Model`.

---

## 3. Reglas Automáticas Anti-Errores y Caché

1. **Auto-protección de voces extendidas:** Si elegís una voz exclusiva `3.8` (ej. `es-419-advisor-10`) teniendo seleccionada una bolsa vieja (`3.1-flash`, `2.5-flash`, `viejas-auto`), `resolveTtsBucket()` en `api/services/geminiNaturalTtsService.js` la redirige automáticamente a `nuevas-auto` para evitar el error `400 INVALID_ARGUMENT`.
2. **Al volver a Bolsas Viejas en el Studio:** Si tenías una voz extendida y cambiás a una bolsa de `viejas`, la UI vuelve automáticamente a `Charon`.
3. **Caché aislado en `audio_cache/` sin romper audios previos:**
   * `3.1-flash` y `viejas-auto` con voces clásicas conservan el formato de hash histórico (100% compatible con todo lo ya cacheado).
   * El resto de bolsas (`2.5-flash`, `live-2.5`, `3.8-flash`, `3.8-lite`, `nuevas-auto`) etiquetan sus archivos con `__b<bolsa>__` (ej. `__b38flash__`), permitiendo comparar la misma frase en `Charon` entre `3.1` y `3.8` sin colisiones.
4. **Cooldowns separados por `(api:modelo::key)`:** Un `429` por RPM enfría solo esa combinación ~65 s y rota a las demás keys de la misma bolsa; un `429` diario (RPD) marca esa combinación por 60 min para no reintentarla en vano.
5. **Generación en paralelo multi-clave (`keyLease` + `buildProjectTimeline`):** Tanto CLI (`pregenerate_natural_audios.js`, `sync_timeline.js`) como API/Studio generan las pistas faltantes en paralelo usando automáticamente hasta 1 worker por cada API key disponible (máx. 12). `api/services/tts/keyLease.js` garantiza exclusividad en vuelo (1 request activo por clave a la vez) para evitar colisiones RPM, y al finalizar arma el `timeline.json` estrictamente en orden `0..N-1`. Podés sobrescribirlo con `--concurrency N` (o `concurrency` en el body de la API).
