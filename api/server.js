const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const apiRoutes = require('./routes');
const { getSharedTtsBrowserBundle } = require('./lib/loadSharedTts');
const { resolveNaturalAudioCacheDir } = require('./services/geminiNaturalTtsService');
const { loadGeminiKeyPool } = require('./services/geminiKeyPool');

const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3100);

const app = express();
app.use(cors());
app.use(express.json({ limit: '4mb' }));

// Bundle compartido de parsers y reglas foneticas (misma fuente que backend/CLI)
app.get('/assets/tts-shared.js', (_req, res) => {
    try {
        const js = getSharedTtsBrowserBundle();
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(js);
    } catch (err) {
        res.status(500).send(`console.error("Failed to bundle tts-shared:", ${JSON.stringify(err.message)});`);
    }
});

// Rutas API modulares (TTS, proyectos, scripts, render y futuro NLE)
app.use(apiRoutes);

// Salud del servidor y keys disponibles (sin exponer secretos)
app.get('/api/health', (_req, res) => {
    const pool = loadGeminiKeyPool();
    res.json({
        ok: true,
        keysAvailable: pool.length,
        keysMasked: pool.map(k => k.label),
        cacheDir: resolveNaturalAudioCacheDir()
    });
});

// Archivos estaticos de audio, renders, composicion HyperFrames y Studio UI
app.use('/audio_cache', express.static(resolveNaturalAudioCacheDir()));
app.use('/renders', express.static(path.join(ROOT_DIR, 'renders')));
app.use('/projects', express.static(path.join(ROOT_DIR, 'projects')));
app.use('/compositions', express.static(path.join(ROOT_DIR, 'compositions')));
app.use('/assets', express.static(path.join(ROOT_DIR, 'assets')));
app.use('/sounds', express.static(path.join(ROOT_DIR, 'sounds')));

// Composicion principal HyperFrames para embeber en el Studio
app.get('/composition', (_req, res) => {
    res.sendFile(path.join(ROOT_DIR, 'index.html'));
});
app.use('/composition/audio_cache', express.static(resolveNaturalAudioCacheDir()));
app.use('/composition/compositions', express.static(path.join(ROOT_DIR, 'compositions')));
app.use('/composition/assets', express.static(path.join(ROOT_DIR, 'assets')));

// Studio UI principal
const studioDir = path.join(ROOT_DIR, 'studio', 'public');
if (!fs.existsSync(studioDir)) fs.mkdirSync(studioDir, { recursive: true });
app.use('/', express.static(studioDir));

app.listen(PORT, () => {
    const pool = loadGeminiKeyPool();
    console.log(`\n🎬 Motion Graphy Studio corriendo en http://localhost:${PORT}`);
    console.log(`🎙️  Voz protagonista: Charon (Google AI Studio · ${pool.length} claves detectadas)`);
    console.log(`📁 Caché local: ${resolveNaturalAudioCacheDir()}\n`);
});
