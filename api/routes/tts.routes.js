const express = require('express');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const {
    NATURAL_VOICES,
    DEFAULT_ACTING_STYLE,
    ACTING_STYLE_PRESETS,
    DEFAULT_TTS_BUCKET,
    TTS_BUCKET_CATEGORIES,
    TTS_BUCKETS,
    getBucketQuotaStatus,
    getExtendedVoicesCatalog,
    getOrGenerateNaturalTts,
    getNaturalCacheStatus,
    purgeNaturalDocCache
} = require('../services/geminiNaturalTtsService');
const {
    ROOT_DIR,
    SCRIPTS_TTS_DIR,
    PROJECTS_DIR,
    getProjectMeta,
    listProjects,
    buildProjectTimeline,
    listAvailableTtsScripts
} = require('../services/timelineSyncService');
const { getSharedTts } = require('../lib/loadSharedTts');

const router = express.Router();

function runCommandAsync(cmd, args, cwd) {
    return new Promise((resolve, reject) => {
        execFile(cmd, args, { cwd, maxBuffer: 1024 * 1024 * 10, shell: process.platform === 'win32' }, (err, stdout, stderr) => {
            if (err) {
                const error = new Error(stderr || stdout || err.message);
                error.stdout = stdout;
                error.stderr = stderr;
                return reject(error);
            }
            resolve({ stdout, stderr });
        });
    });
}

// GET /api/tts/natural/voices
router.get('/api/tts/natural/voices', (_req, res) => {
    res.json({
        voices: NATURAL_VOICES,
        defaultVoice: 'Charon',
        defaultStyle: DEFAULT_ACTING_STYLE,
        presets: ACTING_STYLE_PRESETS,
        defaultBucket: DEFAULT_TTS_BUCKET,
        bucketCategories: TTS_BUCKET_CATEGORIES,
        buckets: Object.values(TTS_BUCKETS).map(b => ({
            id: b.id,
            category: b.category,
            label: b.label,
            shortLabel: b.shortLabel,
            supportsExtendedVoices: b.supportsExtendedVoices
        }))
    });
});

// GET /api/tts/natural/voices/38 - Catálogo extendido 3.8 (cacheado 7 días en disco)
router.get('/api/tts/natural/voices/38', async (req, res) => {
    try {
        const lang = String(req.query?.lang || 'es');
        const refresh = req.query?.refresh === '1' || req.query?.refresh === 'true';
        const catalog = await getExtendedVoicesCatalog({ forceRefresh: refresh, lang });
        return res.json(catalog);
    } catch (err) {
        return res.status(500).json({ error: err?.message || String(err) });
    }
});

// GET /api/tts/natural/buckets - Estado en vivo de cada bolsa y sus keys (RPM/RPD)
router.get('/api/tts/natural/buckets', (_req, res) => {
    return res.json(getBucketQuotaStatus());
});

// POST /api/tts/natural
router.post('/api/tts/natural', async (req, res) => {
    const {
        text,
        voice = 'Charon',
        style = DEFAULT_ACTING_STYLE,
        bucket,
        ttsBucket,
        docSlug = 'doc',
        sectionIndex = 0,
        forceRegenerate = false,
        customKey
    } = req.body || {};

    if (!text || !String(text).trim()) {
        return res.status(400).json({ error: 'Text parameter is required' });
    }

    try {
        const result = await getOrGenerateNaturalTts({
            text: String(text),
            voice: String(voice || 'Charon'),
            style: String(style || DEFAULT_ACTING_STYLE),
            bucket: bucket || ttsBucket || DEFAULT_TTS_BUCKET,
            docSlug: String(docSlug || 'doc'),
            sectionIndex,
            forceRegenerate: Boolean(forceRegenerate),
            extraKey: customKey
        });

        res.setHeader('Content-Type', result.contentType || 'audio/mpeg');
        res.setHeader('Content-Length', result.size);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-TTS-Cache', result.cacheHit ? 'HIT' : 'MISS');
        res.setHeader('X-TTS-Source', result.cacheSource || 'local');
        res.setHeader('X-TTS-Model', result.usedModel);
        res.setHeader('X-TTS-Bucket', result.usedBucket || DEFAULT_TTS_BUCKET);
        res.setHeader('X-TTS-Category', result.usedCategory || 'viejas');
        res.setHeader('X-TTS-Bucket-AutoUpgraded', result.bucketAutoUpgraded ? '1' : '0');
        res.setHeader('X-TTS-Key', result.usedKeyId);
        res.setHeader('X-TTS-Style-Applied', result.styleApplied ? '1' : '0');
        res.setHeader('X-TTS-Pruned', String(result.prunedOld));
        res.setHeader('X-TTS-Hash', result.contentHash);
        res.setHeader('X-TTS-Duration-Ms', String(result.durationMs || 0));
        res.setHeader('X-TTS-Duration-Sec', String(result.durationSec || 0));
        if (result.wavFileName) {
            res.setHeader('X-TTS-Wav-File', result.wavFileName);
        }

        const stream = fs.createReadStream(result.filePath);
        stream.on('error', err => {
            console.error('[tts.routes /natural stream error]', err);
            if (!res.headersSent) {
                res.status(500).json({ error: 'Failed to stream natural audio' });
            }
        });
        return stream.pipe(res);
    } catch (err) {
        console.error('[tts.routes /natural error]', err?.message || err);
        return res.status(502).json({
            error: 'Natural Google TTS failed',
            details: err?.message || String(err)
        });
    }
});

// GET /api/tts/natural/status
router.get('/api/tts/natural/status', async (req, res) => {
    const { docSlug, voice = 'Charon', bucket, ttsBucket, totalSections = 1 } = req.query || {};
    if (!docSlug) {
        return res.json({ isCached: false, hasAnyCache: false, cachedCount: 0, totalRequired: 1, cachedIndices: [], durationsMs: {} });
    }
    const status = await getNaturalCacheStatus({
        docSlug: String(docSlug),
        voice: String(voice),
        bucket: bucket || ttsBucket || DEFAULT_TTS_BUCKET,
        totalSections: Number(totalSections) || 1
    });
    return res.json(status);
});

// POST /api/tts/natural/status
router.post('/api/tts/natural/status', async (req, res) => {
    const { docSlug, voice = 'Charon', style = DEFAULT_ACTING_STYLE, bucket, ttsBucket, texts = [] } = req.body || {};
    if (!docSlug) {
        return res.json({ isCached: false, hasAnyCache: false, cachedCount: 0, totalRequired: 1, cachedIndices: [], durationsMs: {} });
    }
    const status = await getNaturalCacheStatus({
        docSlug: String(docSlug),
        voice: String(voice),
        style: String(style || DEFAULT_ACTING_STYLE),
        bucket: bucket || ttsBucket || DEFAULT_TTS_BUCKET,
        texts: Array.isArray(texts) ? texts : []
    });
    return res.json(status);
});

// DELETE /api/tts/natural/cache
router.delete('/api/tts/natural/cache', (req, res) => {
    const payload = { ...(req.query || {}), ...(req.body || {}) };
    const { docSlug, voice, sectionIndex, bucket, ttsBucket } = payload;
    if (!docSlug) return res.status(400).json({ error: 'docSlug is required' });
    const deleted = purgeNaturalDocCache({ docSlug, voice, sectionIndex, bucket: bucket || ttsBucket });
    return res.json({ success: true, deleted });
});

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

// POST /api/tts/natural/project-timeline
router.post('/api/tts/natural/project-timeline', async (req, res) => {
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
            tailPauseSec = 0.45,
            introPadSec = 0.2,
            generateMissing = false,
            syncComposition = true
        } = req.body || {};

        const targetSlug = projectSlug || docSlug;
        const projMeta = getProjectMeta(targetSlug);
        let textContent = rawText;
        let resolvedSlug = targetSlug;
        let compPath = projMeta?.compositionPath ? path.join(ROOT_DIR, projMeta.compositionPath) : path.join(ROOT_DIR, 'index.html');

        if (!textContent && projMeta?.ttsPath) {
            const pTts = path.join(ROOT_DIR, projMeta.ttsPath);
            if (fs.existsSync(pTts)) textContent = fs.readFileSync(pTts, 'utf8');
        }

        if (!textContent && scriptFile) {
            const safeName = path.basename(String(scriptFile));
            const targetPath = path.join(SCRIPTS_TTS_DIR, safeName);
            if (!fs.existsSync(targetPath)) {
                return res.status(404).json({ error: `No existe el guion ${safeName}` });
            }
            textContent = fs.readFileSync(targetPath, 'utf8');
            resolvedSlug = safeName;
        }

        if (!textContent || !String(textContent).trim()) {
            return res.status(400).json({ error: 'rawText o scriptFile es requerido' });
        }

        const timeline = await buildProjectTimeline({
            docSlug: resolvedSlug,
            rawText: String(textContent),
            voice: String(voice || projMeta?.voice || 'Charon'),
            style: String(style || DEFAULT_ACTING_STYLE),
            bucket: bucket || ttsBucket || projMeta?.ttsBucket || DEFAULT_TTS_BUCKET,
            fps: Number(fps || projMeta?.fps) || 30,
            tailPauseSec: tailPauseSec !== undefined ? Number(tailPauseSec) : (projMeta?.tailPauseSec ?? 0.45),
            introPadSec: introPadSec !== undefined ? Number(introPadSec) : (projMeta?.introPadSec ?? 0.2),
            generateMissing: Boolean(generateMissing),
            syncCompositionPath: syncComposition ? compPath : null
        });

        return res.json(timeline);
    } catch (err) {
        console.error('[tts.routes /project-timeline error]', err);
        return res.status(500).json({ error: err?.message || String(err) });
    }
});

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
            // Motor Rapido por GPU AMD (h264_amf, 720p @ 24fps, techo 4 hilos CPU, cero Chrome)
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
