const express = require('express');
const fs = require('fs');
const path = require('path');
const { PROJECTS_DIR } = require('../services/timelineSyncService');
const {
    sanitizeSlug,
    loadNleProject,
    saveNleProject,
    createBlankNleProject
} = require('../services/nle/nleStore');
const {
    listProjectMedia,
    saveUploadedMedia,
    ensureVideoProxy,
    generateWaveformPeaks
} = require('../services/nle/mediaService');
const {
    safeResolveAudioStudioPath,
    getAudioStudioCatalog,
    importFromAudioStudio
} = require('../services/nle/audioStudioBridge');
const { exportNleProject } = require('../services/nle/renderCompiler');
const { executeNleAiAction } = require('../services/nle/aiActionsService');

const router = express.Router();

// POST /api/nle/projects - Crea un proyecto NLE en blanco
router.post('/api/nle/projects', (req, res) => {
    try {
        const result = createBlankNleProject(req.body || {});
        return res.json({ ok: true, ...result });
    } catch (err) {
        return res.status(400).json({ error: err?.message || String(err) });
    }
});

// GET /api/nle/projects/:slug - Carga el timeline NLE multipista del proyecto
router.get('/api/nle/projects/:slug', (req, res) => {
    try {
        const data = loadNleProject(req.params.slug);
        return res.json(data);
    } catch (err) {
        return res.status(404).json({ error: err?.message || String(err) });
    }
});

// PUT /api/nle/projects/:slug - Guarda nle.json
router.put('/api/nle/projects/:slug', (req, res) => {
    try {
        const saved = saveNleProject(req.params.slug, req.body || {});
        return res.json({ ok: true, nle: saved });
    } catch (err) {
        return res.status(400).json({ error: err?.message || String(err) });
    }
});

// GET /api/nle/projects/:slug/media - Lista videos, imágenes, audios y SFX
router.get('/api/nle/projects/:slug/media', async (req, res) => {
    try {
        const data = await listProjectMedia(req.params.slug);
        return res.json(data);
    } catch (err) {
        return res.status(500).json({ error: err?.message || String(err) });
    }
});

// POST /api/nle/projects/:slug/upload?filename=clip.mp4 - Sube media binaria y crea proxy/waveform
router.post(
    '/api/nle/projects/:slug/upload',
    express.raw({ type: '*/*', limit: '500mb' }),
    async (req, res) => {
        try {
            const filename = req.query.filename || req.headers['x-filename'] || 'media.mp4';
            if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
                return res.status(400).json({ error: 'Archivo vacío' });
            }
            const item = await saveUploadedMedia(req.params.slug, String(filename), req.body);
            return res.json({ ok: true, item });
        } catch (err) {
            return res.status(400).json({ error: err?.message || String(err) });
        }
    }
);

// POST /api/nle/projects/:slug/proxy - Genera proxy/waveform bajo demanda para un asset existente
router.post('/api/nle/projects/:slug/proxy', async (req, res) => {
    try {
        const slug = sanitizeSlug(req.params.slug);
        const relPath = String(req.body?.relPath || '').replace(/^\/+/, '');
        const absPath = path.resolve(PROJECTS_DIR, '..', relPath);
        if (!fs.existsSync(absPath)) {
            return res.status(404).json({ error: 'Asset no encontrado' });
        }
        const safeKey = relPath.replace(/^projects\/[^/]+\/assets\//, '').replace(/[^a-zA-Z0-9._-]+/g, '_');
        const proxiesDir = path.join(PROJECTS_DIR, slug, 'assets', '.proxies');
        const isVideo = /\.(mp4|mov|webm|mkv|avi)$/i.test(absPath);
        let proxyUrl = null;
        if (isVideo) {
            const ok = await ensureVideoProxy(absPath, path.join(proxiesDir, `${safeKey}.proxy.mp4`));
            if (ok) proxyUrl = `/projects/${slug}/assets/.proxies/${safeKey}.proxy.mp4`;
        }
        await generateWaveformPeaks(absPath, path.join(proxiesDir, `${safeKey}.peaks.json`));
        const peaksUrl = `/projects/${slug}/assets/.proxies/${safeKey}.peaks.json`;
        return res.json({ ok: true, proxyUrl, peaksUrl });
    } catch (err) {
        return res.status(500).json({ error: err?.message || String(err) });
    }
});

// GET /api/nle/audio-studio/catalog - Puente de solo lectura hacia D:\1\AUDIO STUDIO
router.get('/api/nle/audio-studio/catalog', async (_req, res) => {
    try {
        const catalog = await getAudioStudioCatalog();
        return res.json(catalog);
    } catch (err) {
        return res.status(500).json({ error: err?.message || String(err) });
    }
});

// GET /api/nle/audio-studio/stream?rel=... - Preview de audio desde D:\1\AUDIO STUDIO
router.get('/api/nle/audio-studio/stream', (req, res) => {
    try {
        const abs = safeResolveAudioStudioPath(req.query?.rel);
        return res.sendFile(abs);
    } catch (err) {
        return res.status(404).json({ error: err?.message || 'No encontrado' });
    }
});

// POST /api/nle/projects/:slug/import-audio-studio - Copia un master/bed/SFX de Audio Studio al proyecto
router.post('/api/nle/projects/:slug/import-audio-studio', async (req, res) => {
    try {
        const rel = req.body?.relPath;
        if (!rel) return res.status(400).json({ error: 'relPath requerido' });
        const item = await importFromAudioStudio(req.params.slug, rel);
        return res.json({ ok: true, item });
    } catch (err) {
        return res.status(400).json({ error: err?.message || String(err) });
    }
});

// POST /api/nle/projects/:slug/export - Compila nle.json a MP4/WebM con FFmpeg GPU
router.post('/api/nle/projects/:slug/export', async (req, res) => {
    try {
        const result = await exportNleProject(req.params.slug, req.body || {});
        return res.json(result);
    } catch (err) {
        console.error('[nle/export error]', err);
        return res.status(500).json({ error: err?.message || String(err) });
    }
});

// POST /api/nle/projects/:slug/ai/:action - Acciones IA 1-clic (remove-bg, chroma-key, cut-silences, auto-subtitles)
router.post('/api/nle/projects/:slug/ai/:action', async (req, res) => {
    try {
        const result = await executeNleAiAction(req.params.slug, req.params.action, req.body || {});
        return res.json(result);
    } catch (err) {
        console.error('[nle/ai error]', err);
        return res.status(500).json({ error: err?.message || String(err) });
    }
});

module.exports = router;
