const express = require('express');
const fs = require('fs');
const path = require('path');
const {
    ROOT_DIR,
    SCRIPTS_TTS_DIR,
    listAvailableTtsScripts
} = require('../services/timelineSyncService');
const { getSharedTts } = require('../lib/loadSharedTts');

const router = express.Router();

// GET /api/scripts
router.get('/api/scripts', (_req, res) => {
    return res.json({ scripts: listAvailableTtsScripts() });
});

// GET /api/scripts/:slug
router.get('/api/scripts/:slug', (req, res) => {
    const { normalizeDocSlug } = getSharedTts();
    const targetSlug = normalizeDocSlug(req.params.slug);
    const scripts = listAvailableTtsScripts();
    const found = scripts.find(s => s.docSlug === targetSlug || s.file === req.params.slug);
    if (!found) {
        return res.status(404).json({ error: 'Guion .tts no encontrado' });
    }
    const rawText = fs.readFileSync(path.join(ROOT_DIR, found.path), 'utf8');
    return res.json({ ...found, rawText });
});

// PUT /api/scripts/:slug
router.put('/api/scripts/:slug', (req, res) => {
    const { normalizeDocSlug } = getSharedTts();
    const { rawText } = req.body || {};
    if (typeof rawText !== 'string') {
        return res.status(400).json({ error: 'rawText debe ser string' });
    }
    if (!fs.existsSync(SCRIPTS_TTS_DIR)) fs.mkdirSync(SCRIPTS_TTS_DIR, { recursive: true });
    const safeSlug = normalizeDocSlug(req.params.slug);
    const fileName = `${safeSlug}.tts`;
    fs.writeFileSync(path.join(SCRIPTS_TTS_DIR, fileName), rawText, 'utf8');
    return res.json({ ok: true, file: fileName, docSlug: safeSlug });
});

module.exports = router;
