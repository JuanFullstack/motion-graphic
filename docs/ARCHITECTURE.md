# Arquitectura de Motion Graphy Studio

Este documento define las fronteras arquitectónicas del proyecto, las reglas anti-clases/archivos "Modo Dios" y la integración oficial con el workspace hermano **`D:\1\AUDIO STUDIO`**.

---

## 1. Frontera Oficial: Motion Graphy vs. Audio Studio

> **Regla de oro:** **NO reconstruir un DAW ni un mezclador espacial completo dentro de `MOTION GRAPHY`.** Toda producción, edición fina y masterización de audio vive en **`D:\1\AUDIO STUDIO`**.

| Aspecto | `D:\1\MOTION GRAPHY` (Puerto `3100`) | `D:\1\AUDIO STUDIO` (Puerto `3200`) |
| :--- | :--- | :--- |
| **Rol principal** | Composición visual, Motion Graphics (HyperFrames/GSAP/Three.js) y Edición de Video NLE (cortes, zoom, blur, color, keyframes, transiciones, render GPU). | Producción, edición y masterización de audio al milisegundo (`pedalboard`, audio espacial 3D, meditaciones, audiodramas, spots). |
| **Herramientas clave** | HyperFrames, FFmpeg GPU (`h264_amf`), `remove_greenscreen.py`, `remove_bg_ai.py`, Whisper sync. | `scripts/voice_chain.py`, `scripts/space_fx.py`, `scripts/direct_sound.py`, `scripts/fit_duration.py`, `scripts/assemble_timeline.py` (`-16 LUFS`). |
| **Rutas de intercambio** | Importa por lectura/copia hacia `projects/<slug>/assets/` vía puente `/api/nle/audio-studio/*`. | Expone masters en `D:\1\AUDIO STUDIO\stories\<story>\*.wav|.mp3` y biblioteca local en `D:\1\AUDIO STUDIO\assets\beds\` y `assets\sfx\`. |
| **Alcance de audio en el NLE** | Solo controles de montaje de video: waveforms, trim/split de pista, volumen, mute/solo, fade in/out, ducking rápido voz/música y botón *"Abrir en Audio Studio"*. | EQ tonal, compresión multibanda, limitador broadcast, paneo 3D dinámico, oclusión/reverb por sala, pacing de silencios y biblioteca Foley `earshot`. |

---

## 2. Reglas Anti-Modo-Dios (Modularidad Obligatoria)

Para evitar que vuelvan a crecer archivos monolíticos difíciles de mantener:
1. **Límite de tamaño:** Cada módulo `.js`, `.css` o `.py` nuevo o refactorizado debe apuntar a **< 300 líneas** (máximo razonable ~350) y **una sola responsabilidad clara**.
2. **Backend por dominio (`api/`):**
   * `api/routes/index.js` monta routers separados: `tts.routes.js`, `projects.routes.js`, `scripts.routes.js`, `render.routes.js`, `nle.routes.js`.
   * `api/services/tts/` concentra la lógica TTS en módulos pequeños (`voiceCatalog.js`, `audioCodec.js`, `cacheStore.js`, `geminiHttpTransport.js`, `geminiLiveTransport.js`, `orchestrator.js`), manteniendo `api/services/geminiNaturalTtsService.js` como fachada de compatibilidad.
   * `api/services/projectStoreService.js` centraliza lectura/escritura segura de proyectos en `projects/<slug>/`.
   * `api/services/nle/` aloja el motor del editor multipista (`nleStore.js`, `mediaService.js`, `audioStudioBridge.js`, `renderCompiler.js`).
3. **Frontend modular sin dependencias pesadas (`studio/public/`):**
   * Studio actual (`/`): esqueleto `index.html` + `css/{tokens,layout,modals}.css` + ES Modules en `js/{state,api,projectsPanel,stagePlayer,audioSfxEngine,voiceControls,scriptModal,promptBuilder,main}.js`.
   * Editor NLE (`/editor`): carpeta aislada `studio/public/editor/` con sus propios módulos (`state.js`, `api.js`, `mediaBin.js`, `audioBridgePanel.js`, `viewport.js`, `gizmo.js`, `timeline.js`, `inspector.js`, `effects.js`, `transitions.js`, `main.js`).
4. **Núcleo Python GPU compartido (`scripts/lib/ffmpeg_gpu.py`):** Centraliza detección de FFmpeg/ffprobe, codificación `h264_amf` y límites de CPU para todos los renderizadores.

---

## 3. Verificación Continua

Antes y después de cada refactor o nueva característica, ejecutar:
```powershell
node scripts/smoke_studio.js
```
Este smoke test levanta el servidor en un puerto temporal (`3199`), verifica todos los endpoints REST y estáticos críticos, y confirma cero regresiones.
