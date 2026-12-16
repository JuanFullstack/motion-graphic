const express = require('express');
const fs = require('fs');
const path = require('path');
const {
    ROOT_DIR,
    PROJECTS_DIR,
    getProjectMeta,
    listProjects
} = require('../services/timelineSyncService');

const router = express.Router();

// GET /api/projects - Lista categorizada de todos los proyectos de video
router.get('/api/projects', (_req, res) => {
    return res.json(listProjects());
});

// GET /api/projects/:slug - Detalle completo del proyecto, su .tts y timeline
router.get('/api/projects/:slug', (req, res) => {
    const slug = String(req.params.slug || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const meta = getProjectMeta(slug);
    if (!meta) {
        return res.status(404).json({ error: `Proyecto no encontrado: ${slug}` });
    }
    const projectDir = path.join(PROJECTS_DIR, slug);
    const ttsFullPath = meta.ttsPath ? path.join(ROOT_DIR, meta.ttsPath) : path.join(projectDir, 'script.tts');
    const rawText = fs.existsSync(ttsFullPath) ? fs.readFileSync(ttsFullPath, 'utf8') : '';
    const timelinePath = path.join(projectDir, 'timeline.json');
    let timeline = null;
    if (fs.existsSync(timelinePath)) {
        try {
            timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
            if (Array.isArray(timeline?.scenes)) {
                timeline.scenes = timeline.scenes.map((sc, i) => {
                    const n = String(i + 1).padStart(2, '0');
                    const candidates = [
                        { rel: `projects/${slug}/assets/voice/voice_${n}.wav`, url: `/projects/${slug}/assets/voice/voice_${n}.wav` },
                        sc.audioUrl ? { rel: String(sc.audioUrl).replace(/^\/+/, ''), url: sc.audioUrl } : null,
                        sc.wavRelPath ? { rel: String(sc.wavRelPath), url: `/${String(sc.wavRelPath).replace(/\\/g, '/')}` } : null
                    ].filter(Boolean);
                    const found = candidates.find(c => fs.existsSync(path.join(ROOT_DIR, c.rel)));
                    return { ...sc, resolvedAudioUrl: found ? found.url : null };
                });
                timeline.allResolvedLocal = timeline.scenes.length > 0 && timeline.scenes.every(sc => Boolean(sc.resolvedAudioUrl));
            }
        } catch {}
    }
    return res.json({
        project: meta,
        rawText,
        timeline
    });
});

// PUT /api/projects/:slug/script - Guarda cambios del guion .tts del proyecto
router.put('/api/projects/:slug/script', (req, res) => {
    const slug = String(req.params.slug || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const meta = getProjectMeta(slug);
    const { rawText } = req.body || {};
    if (typeof rawText !== 'string') {
        return res.status(400).json({ error: 'rawText debe ser string' });
    }
    const targetPath = meta?.ttsPath
        ? path.join(ROOT_DIR, meta.ttsPath)
        : path.join(PROJECTS_DIR, slug, 'script.tts');
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, rawText, 'utf8');
    return res.json({ ok: true, slug });
});

// DELETE /api/projects/:slug - Elimina un proyecto y su render MP4 si existe
router.delete('/api/projects/:slug', (req, res) => {
    const slug = String(req.params.slug || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!slug) return res.status(400).json({ error: 'slug inválido' });
    const projectDir = path.join(PROJECTS_DIR, slug);
    if (!fs.existsSync(projectDir)) {
        return res.status(404).json({ error: `Proyecto no encontrado: ${slug}` });
    }
    fs.rmSync(projectDir, { recursive: true, force: true });
    const renderMp4 = path.join(ROOT_DIR, 'renders', `${slug}.mp4`);
    if (fs.existsSync(renderMp4)) {
        fs.rmSync(renderMp4, { force: true });
    }
    return res.json({ ok: true, slug });
});

module.exports = router;
