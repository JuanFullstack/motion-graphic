const express = require('express');
const fs = require('fs');
const path = require('path');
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
    getProjectMeta,
    buildProjectTimeline
} = require('../services/timelineSyncService');

const router = express.Router();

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
        const compPath = projMeta?.compositionPath ? path.join(ROOT_DIR, projMeta.compositionPath) : path.join(ROOT_DIR, 'index.html');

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

module.exports = router;
