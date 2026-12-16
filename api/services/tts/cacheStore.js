const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { DEFAULT_ACTING_STYLE, isClassicVoice, resolveTtsBucket } = require('./voiceCatalog');
const { probeAudioDurationMs } = require('./audioCodec');

const MAX_SUBCHUNK_CHARS = 720;

function resolveNaturalAudioCacheDir() {
    const projectAudioDir = path.resolve(__dirname, '../../../audio_cache');
    try {
        if (!fs.existsSync(projectAudioDir)) {
            fs.mkdirSync(projectAudioDir, { recursive: true });
        }
        fs.accessSync(projectAudioDir, fs.constants.W_OK);
        return projectAudioDir;
    } catch {
        const tmpDir = path.join(os.tmpdir(), 'motion_graphy_natural_tts_cache');
        if (!fs.existsSync(tmpDir)) {
            fs.mkdirSync(tmpDir, { recursive: true });
        }
        return tmpDir;
    }
}

function sanitizeSlug(input, fallback = 'doc') {
    if (!input) return fallback;
    const cleaned = String(input)
        .trim()
        .replace(/^scripts_tts[/\\]/i, '')
        .replace(/^content_narrador[/\\]/i, '')
        .replace(/^content[/\\]/i, '')
        .replace(/\.[^/.]+$/, '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[/\\]+/g, '_')
        .replace(/[^a-z0-9_-]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
    if (!cleaned) return fallback;
    if (cleaned.length <= 72) return cleaned;
    const tailHash = crypto.createHash('md5').update(cleaned).digest('hex').slice(0, 8);
    return `${cleaned.slice(0, 60)}_${tailHash}`;
}

function splitTextIntoSubChunks(text, maxChars = MAX_SUBCHUNK_CHARS) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= maxChars) return [clean];

    const sentences = clean.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g)?.map(s => s.trim()).filter(Boolean) || [clean];
    const chunks = [];
    let current = '';

    const pushLongSentence = sentence => {
        const clauses = sentence.match(/[^,;:]+[,;:]?(?:\s+|$)/g)?.map(c => c.trim()).filter(Boolean) || [sentence];
        let acc = '';
        for (const clause of clauses) {
            if (clause.length > maxChars) {
                if (acc) { chunks.push(acc.trim()); acc = ''; }
                const words = clause.split(/\s+/);
                let line = '';
                for (const w of words) {
                    if (line && line.length + 1 + w.length > maxChars) {
                        chunks.push(line.trim());
                        line = w;
                    } else {
                        line = line ? `${line} ${w}` : w;
                    }
                }
                if (line) chunks.push(line.trim());
            } else if (acc && acc.length + 1 + clause.length > maxChars) {
                chunks.push(acc.trim());
                acc = clause;
            } else {
                acc = acc ? `${acc} ${clause}` : clause;
            }
        }
        if (acc) chunks.push(acc.trim());
    };

    for (const sentence of sentences) {
        if (sentence.length > maxChars) {
            if (current) { chunks.push(current.trim()); current = ''; }
            pushLongSentence(sentence);
        } else if (current && current.length + 1 + sentence.length > maxChars) {
            chunks.push(current.trim());
            current = sentence;
        } else {
            current = current ? `${current} ${sentence}` : sentence;
        }
    }
    if (current) chunks.push(current.trim());

    if (chunks.length >= 2 && chunks[chunks.length - 1].length < 55 && chunks[chunks.length - 2].length <= maxChars + 60) {
        const tail = chunks.pop();
        chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${tail}`;
    }

    return chunks;
}

function pruneStaleSlotFiles(cacheDir, slotPrefix, keepBaseName) {
    let removed = 0;
    try {
        for (const f of fs.readdirSync(cacheDir)) {
            if (
                f.startsWith(`${slotPrefix}__`) &&
                !f.startsWith(`${keepBaseName}.`) &&
                (f.endsWith('.mp3') || f.endsWith('.wav') || f.endsWith('.meta.json'))
            ) {
                try { fs.unlinkSync(path.join(cacheDir, f)); removed += 1; } catch {}
            }
        }
    } catch {}
    return removed;
}

function buildNaturalSlotKeys({ docSlug, sectionIndex, voice, style, text, bucket }) {
    const resolved = resolveTtsBucket(bucket, voice);
    const safeVoice = resolved.safeVoice;
    const bucketSpec = resolved.spec;
    const normDoc = sanitizeSlug(docSlug, 'doc');
    const secStr = sectionIndex !== undefined && sectionIndex !== null && sectionIndex !== ''
        ? String(sectionIndex).replace(/[^a-zA-Z0-9_-]/g, '')
        : '0';
    const cleanStyle = String(style || DEFAULT_ACTING_STYLE).replace(/\s+/g, ' ').trim();
    const cleanText = String(text || '').trim();
    const voiceSlug = safeVoice.toLowerCase().replace(/[^a-z0-9_-]/g, '_');

    const useLegacySlot = bucketSpec.legacyCacheHash && isClassicVoice(safeVoice);
    const bucketTag = bucketSpec.id.replace(/[^a-z0-9]+/gi, '');
    const slotPrefix = useLegacySlot
        ? `${normDoc}__s${secStr}__${voiceSlug}`
        : `${normDoc}__s${secStr}__${voiceSlug}__b${bucketTag}`;
    const hashInput = useLegacySlot
        ? `${safeVoice}||${cleanStyle}||${cleanText}`
        : `${bucketSpec.id}||${safeVoice}||${cleanStyle}||${cleanText}`;

    const contentHash = crypto.createHash('md5').update(hashInput).digest('hex').slice(0, 12);
    const baseName = `${slotPrefix}__${contentHash}`;

    return {
        safeVoice,
        bucketId: bucketSpec.id,
        bucketCategory: bucketSpec.category,
        bucketAutoUpgraded: resolved.autoUpgraded,
        bucketUpgradeReason: resolved.upgradeReason,
        normDoc,
        secStr,
        cleanStyle,
        cleanText,
        slotPrefix,
        contentHash,
        baseName,
        fileName: `${baseName}.mp3`,
        wavFileName: `${baseName}.wav`,
        metaFileName: `${baseName}.meta.json`
    };
}

function readCachedMeta(metaPath, fallbackAudioPath) {
    if (metaPath && fs.existsSync(metaPath)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
            if (Number.isFinite(parsed?.durationMs) && parsed.durationMs > 0) return parsed;
        } catch {}
    }
    const probedMs = probeAudioDurationMs(fallbackAudioPath);
    if (probedMs && probedMs > 0) {
        const meta = {
            durationMs: probedMs,
            durationSec: Number((probedMs / 1000).toFixed(3)),
            sampleRate: 24000,
            probed: true
        };
        if (metaPath) {
            try { fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2)); } catch {}
        }
        return meta;
    }
    return { durationMs: 0, durationSec: 0, sampleRate: 24000 };
}

async function writeAudioFileSafeWindows(finalPath, audioBuffer, forceRegenerate = false) {
    if (!forceRegenerate && fs.existsSync(finalPath)) {
        try { if (fs.statSync(finalPath).size > 64) return; } catch {}
    }
    const tmpWritePath = `${finalPath}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
    try {
        fs.writeFileSync(tmpWritePath, audioBuffer);
        for (let attempt = 0; attempt < 3; attempt++) {
            try {
                fs.renameSync(tmpWritePath, finalPath);
                return;
            } catch (err) {
                const code = err?.code || '';
                if (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES') throw err;
                if (!forceRegenerate && fs.existsSync(finalPath)) {
                    try { if (fs.statSync(finalPath).size > 64) return; } catch {}
                }
                await new Promise(r => setTimeout(r, 150 * (attempt + 1)));
            }
        }
        fs.writeFileSync(finalPath, audioBuffer);
    } finally {
        try { if (fs.existsSync(tmpWritePath)) fs.unlinkSync(tmpWritePath); } catch {}
    }
}

async function getNaturalCacheStatus({ docSlug, voice, style, bucket, totalSections = 1, texts }) {
    const cacheDir = resolveNaturalAudioCacheDir();
    const resolved = resolveTtsBucket(bucket, voice);
    const safeVoice = resolved.safeVoice;
    const normDoc = sanitizeSlug(docSlug, 'doc');
    const prefix = `${normDoc}__s`;
    const voiceTag = `__${safeVoice.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}__`;

    const fileSet = new Set();
    try {
        if (fs.existsSync(cacheDir)) {
            for (const f of fs.readdirSync(cacheDir)) {
                if (f.startsWith(prefix) && f.includes(voiceTag) && (f.endsWith('.mp3') || f.endsWith('.wav'))) {
                    fileSet.add(f);
                }
            }
        }
    } catch {}

    if (Array.isArray(texts) && texts.length > 0) {
        const cachedIndices = [];
        const durationsMs = {};
        for (let i = 0; i < texts.length; i++) {
            const rawText = String(texts[i] || '').trim();
            if (!rawText) continue;
            const meta = buildNaturalSlotKeys({ docSlug, sectionIndex: i, voice: safeVoice, style, bucket: resolved.bucketId, text: rawText });
            const hasMp3 = fileSet.has(meta.fileName);
            const hasWav = fileSet.has(meta.wavFileName);
            if (hasMp3 || hasWav) {
                cachedIndices.push(i);
                const audioPath = path.join(cacheDir, hasWav ? meta.wavFileName : meta.fileName);
                const info = readCachedMeta(path.join(cacheDir, meta.metaFileName), audioPath);
                durationsMs[i] = info.durationMs || 0;
            }
        }
        return {
            isCached: cachedIndices.length >= texts.length,
            hasAnyCache: cachedIndices.length > 0,
            cachedCount: cachedIndices.length,
            totalRequired: texts.length,
            cachedIndices,
            durationsMs,
            bucket: resolved.bucketId,
            bucketCategory: resolved.category
        };
    }

    const reqTotal = Math.max(1, Number(totalSections) || 1);
    const uniqueSlots = new Set(Array.from(fileSet).map(f => f.replace(/\.(mp3|wav)$/i, '')));
    return {
        isCached: uniqueSlots.size >= reqTotal,
        hasAnyCache: uniqueSlots.size > 0,
        cachedCount: Math.min(uniqueSlots.size, reqTotal),
        totalRequired: reqTotal,
        cachedIndices: [],
        durationsMs: {},
        bucket: resolved.bucketId,
        bucketCategory: resolved.category
    };
}

function purgeNaturalDocCache({ docSlug, voice, sectionIndex, bucket }) {
    const cacheDir = resolveNaturalAudioCacheDir();
    const normDoc = sanitizeSlug(docSlug, 'doc');
    const voiceFilter = voice ? `__${String(voice).toLowerCase().replace(/[^a-z0-9_-]/g, '_')}__` : null;
    let bucketMode = 'all';
    let bucketFilter = null;
    if (bucket) {
        const resolved = resolveTtsBucket(bucket, voice || 'Charon');
        if (resolved.spec.legacyCacheHash && (!voice || isClassicVoice(voice))) {
            bucketMode = 'legacy';
        } else {
            bucketMode = 'tagged';
            bucketFilter = `__b${resolved.spec.id.replace(/[^a-z0-9]+/gi, '')}__`;
        }
    }
    const secFilter = sectionIndex !== undefined && sectionIndex !== null && sectionIndex !== ''
        ? `${normDoc}__s${String(sectionIndex).replace(/[^a-zA-Z0-9_-]/g, '')}__`
        : `${normDoc}__s`;

    let deleted = 0;
    try {
        if (fs.existsSync(cacheDir)) {
            for (const f of fs.readdirSync(cacheDir)) {
                const matchesBucket = bucketMode === 'all'
                    || (bucketMode === 'legacy' && !/__b[a-z0-9]+__/i.test(f))
                    || (bucketMode === 'tagged' && f.includes(bucketFilter));
                if (
                    f.startsWith(secFilter) &&
                    (f.endsWith('.mp3') || f.endsWith('.wav') || f.endsWith('.meta.json')) &&
                    (!voiceFilter || f.includes(voiceFilter)) &&
                    matchesBucket
                ) {
                    try { fs.unlinkSync(path.join(cacheDir, f)); deleted += 1; } catch {}
                }
            }
        }
    } catch {}
    return deleted;
}

module.exports = {
    MAX_SUBCHUNK_CHARS,
    resolveNaturalAudioCacheDir,
    sanitizeSlug,
    splitTextIntoSubChunks,
    pruneStaleSlotFiles,
    buildNaturalSlotKeys,
    readCachedMeta,
    writeAudioFileSafeWindows,
    getNaturalCacheStatus,
    purgeNaturalDocCache
};
