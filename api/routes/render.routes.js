const express = require('express');
const fs = require('fs');
const path = require('path');
const {
    DEFAULT_ACTING_STYLE,
    DEFAULT_TTS_BUCKET
} = require('../services/geminiNaturalTtsService');
const {
    ROOT_DIR,
    SCRIPTS_TTS_DIR,
    PROJECTS_DIR,
    getProjectMeta,
    buildProjectTimeline
} = require('../services/timelineSyncService');
const { runCommandAsync } = require('../lib/runCommand');

const router = express.Router();

// POST /api/video/render
router.post('/api/video/render', async (req, res) => {
    try {
        const {
            docSlug = 'demo',
            projectSlug,
            rawText,
            scriptFile,
            voice = 'Charon',
            style = DEFAULT_ACTING_STYLE,
            bucket,
            ttsBucket,
            fps = 30,
            quality = 'looks',
            outputName
        } = req.body || {};

        const targetSlug = projectSlug || docSlug;
        const projMeta = getProjectMeta(targetSlug);
        const compRel = projMeta?.compositionPath || 'index.html';
        const compAbs = path.join(ROOT_DIR, compRel);

        let textContent = rawText;
        let resolvedSlug = targetSlug;
        if (!textContent && projMeta?.mode !== 'video_overlay' && projMeta?.ttsPath) {
            const pTts = path.join(ROOT_DIR, projMeta.ttsPath);
            if (fs.existsSync(pTts)) textContent = fs.readFileSync(pTts, 'utf8');
        }
        if (!textContent && scriptFile) {
            const safeName = path.basename(String(scriptFile));
            const targetPath = path.join(SCRIPTS_TTS_DIR, safeName);
            if (fs.existsSync(targetPath)) {
                textContent = fs.readFileSync(targetPath, 'utf8');
                resolvedSlug = safeName;
            }
        }

        let timeline = null;
        if (textContent && projMeta?.mode !== 'video_overlay') {
            timeline = await buildProjectTimeline({
                docSlug: resolvedSlug,
                rawText: String(textContent),
                voice: voice || projMeta?.voice || 'Charon',
                style,
                bucket: bucket || ttsBucket || projMeta?.ttsBucket || DEFAULT_TTS_BUCKET,
                fps: Number(fps || projMeta?.fps) || 30,
                tailPauseSec: projMeta?.tailPauseSec ?? 0.45,
                introPadSec: projMeta?.introPadSec ?? 0.2,
                generateMissing: true,
                syncCompositionPath: compAbs
            });
        }

        const rendersDir = path.join(ROOT_DIR, 'renders');
        if (!fs.existsSync(rendersDir)) fs.mkdirSync(rendersDir, { recursive: true });

        const outSlug = (outputName || projMeta?.slug || timeline?.docSlug || 'output').replace(/[^a-zA-Z0-9_-]/g, '_');
        const outFile = `${outSlug}.mp4`;
        const outRel = `renders/${outFile}`;
        const beatsDir = path.join(PROJECTS_DIR, outSlug, 'assets', 'beats');
        const venvPy = path.join(ROOT_DIR, '.venv', 'Scripts', 'python.exe');

        if (fs.existsSync(beatsDir) && fs.existsSync(venvPy)) {
            await runCommandAsync(venvPy, [
                path.join('scripts', 'render_fast_gpu.py'),
                '--project', outSlug,
                '--all',
                '--width', '1280',
                '--height', '720',
                '--fps', '24',
                '--threads', '4',
                '--encoder', 'h264_amf'
            ], ROOT_DIR);
        } else {
            const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
            const projDirRel = path.join('projects', outSlug);
            await runCommandAsync(npxCmd, [
                'hyperframes',
                'render',
                projDirRel,
                '--fps', String(fps || projMeta?.fps || 24),
                '--quality', String(quality || 'standard'),
                '--workers', '1',
                '-o', outRel
            ], ROOT_DIR);
        }

        return res.json({
            ok: true,
            outputRel: outRel,
            outputUrl: `/${outRel}`,
            timeline
        });
    } catch (err) {
        console.error('[video/render error]', err);
        return res.status(500).json({ error: err?.message || String(err) });
    }
});

module.exports = router;
