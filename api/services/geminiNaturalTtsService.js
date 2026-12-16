const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { loadGeminiKeyPool } = require('./geminiKeyPool');

const NATURAL_VOICES = [
    { id: 'Charon', name: 'Charon (Masculina Serena y Profunda ★)', gender: 'Male' },
    { id: 'Aoede', name: 'Aoede (Femenina Cálida Natural)', gender: 'Female' },
    { id: 'Kore', name: 'Kore (Femenina Clara y Docente)', gender: 'Female' },
    { id: 'Zephyr', name: 'Zephyr (Femenina Suave)', gender: 'Female' },
    { id: 'Puck', name: 'Puck (Masculina Cercana y Dinámica)', gender: 'Male' },
    { id: 'Fenrir', name: 'Fenrir (Masculina Enérgica)', gender: 'Male' }
];

// Las 30 voces clásicas aceptadas tanto en Bolsas Viejas (3.1/2.5) como en Bolsas Nuevas (3.8)
const CLASSIC_VOICE_NAMES = [
    'Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Aoede', 'Autonoe',
    'Callirrhoe', 'Charon', 'Despina', 'Enceladus', 'Erinome', 'Fenrir', 'Gacrux',
    'Iapetus', 'Kore', 'Laomedeia', 'Leda', 'Orus', 'Puck', 'Pulcherrima',
    'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat', 'Umbriel',
    'Vindemiatrix', 'Zephyr', 'Zubenelgenubi'
];
const CLASSIC_VOICE_MAP = new Map(CLASSIC_VOICE_NAMES.map(v => [v.toLowerCase(), v]));

const DEFAULT_ACTING_STYLE =
    'Lee en español neutro latinoamericano con voz cálida, serena y natural de docente universitario, con pausas humanas en cada punto y énfasis claro en las ideas clave';

const ACTING_STYLE_PRESETS = [
    {
        id: 'docente_neutro',
        label: 'Docente neutro cálido y pausado ★',
        instruction: DEFAULT_ACTING_STYLE
    },
    {
        id: 'dinamica_clara',
        label: 'Explicación dinámica en español neutro',
        instruction:
            'Lee en español neutro latinoamericano con energía amable, ritmo fluido y cercanía, explicando de forma clara y atrapante como en una clase particular'
    },
    {
        id: 'publicidad_energetica',
        label: 'Publicidad / Comercial enérgico (Fenrir/Puck)',
        instruction:
            'Lee en español neutro latinoamericano como locutor comercial de alto impacto: ritmo ágil, energía alta, sonrisa vocal y énfasis vendedor en beneficios y ofertas'
    },
    {
        id: 'narrador_documental',
        label: 'Locución motion graphics / documental (neutro)',
        instruction:
            'Lee en español neutro latinoamericano con dicción limpia de locutor audiovisual, ritmo firme pero respirable, pausas claras entre escenas y énfasis elegante en los conceptos clave'
    },
    {
        id: 'repaso_examen',
        label: 'Repaso firme de examen (neutro)',
        instruction:
            'Lee en español neutro latinoamericano con tono firme, enfocado y pausado, destacando reglas clave y trampas como en un repaso previo a examen'
    },
    {
        id: 'calma_profunda',
        label: 'Muy calmo y lento (neutro)',
        instruction:
            'Lee en español neutro latinoamericano despacio, muy calmo y relajado, dejando respirar cada oración para facilitar la comprensión profunda'
    }
];

const DEFAULT_TTS_BUCKET = '3.1-flash';

/**
 * Bolsas de cuota separadas por modelo individual y agrupadas en 2 categorías:
 *  - "viejas": modelos clásicos (30 voces clásicas · uso común)
 *  - "nuevas": modelos 3.8 (+2,150 voces / 116 ES · speech_metadata vía /v1beta/interactions · casos especiales)
 * Nota: gemini-2.5-pro-preview-tts tiene limit: 0 en Free Tier, por eso no se incluye.
 */
const TTS_BUCKET_CATEGORIES = [
    {
        id: 'viejas',
        label: 'Bolsas Viejas (Clásicas · Uso común)',
        description: '30 voces clásicas. Cuotas independientes por modelo; no tocan las bolsas 3.8.'
    },
    {
        id: 'nuevas',
        label: 'Bolsas Nuevas 3.8 (+116 voces ES · Especiales)',
        description: '2,150 voces (53 AR, 33 MX, 22 ES) + estilo estructurado por speech_metadata.'
    }
];

const TTS_BUCKETS = {
    '3.1-flash': {
        id: '3.1-flash',
        category: 'viejas',
        label: '3.1 Flash TTS (Principal común ★)',
        shortLabel: '3.1 Flash',
        supportsExtendedVoices: false,
        legacyCacheHash: true,
        models: [
            { name: 'gemini-3.1-flash-tts-preview', api: 'generateContent', supportsStylePrompt: true }
        ]
    },
    '2.5-flash': {
        id: '2.5-flash',
        category: 'viejas',
        label: '2.5 Flash TTS (Respaldo viejo · Lenta)',
        shortLabel: '2.5 Flash',
        supportsExtendedVoices: false,
        legacyCacheHash: false,
        models: [
            { name: 'gemini-2.5-flash-preview-tts', api: 'generateContent', supportsStylePrompt: true }
        ]
    },
    'live-2.5': {
        id: 'live-2.5',
        category: 'viejas',
        label: 'Live 2.5 Native Audio (WebSocket · Emergencia)',
        shortLabel: 'Live 2.5',
        supportsExtendedVoices: false,
        legacyCacheHash: false,
        models: [
            { name: 'gemini-2.5-flash-native-audio-latest', api: 'live', supportsStylePrompt: true },
            { name: 'gemini-2.5-flash-native-audio-preview-12-2025', api: 'live', supportsStylePrompt: true }
        ]
    },
    'viejas-auto': {
        id: 'viejas-auto',
        category: 'viejas',
        label: 'Auto Viejas (3.1 → 2.5 → Live 2.5)',
        shortLabel: 'Auto Viejas',
        supportsExtendedVoices: false,
        legacyCacheHash: true,
        models: [
            { name: 'gemini-3.1-flash-tts-preview', api: 'generateContent', supportsStylePrompt: true },
            { name: 'gemini-2.5-flash-preview-tts', api: 'generateContent', supportsStylePrompt: true },
            { name: 'gemini-2.5-flash-native-audio-latest', api: 'live', supportsStylePrompt: true },
            { name: 'gemini-2.5-flash-native-audio-preview-12-2025', api: 'live', supportsStylePrompt: true }
        ]
    },
    '3.8-flash': {
        id: '3.8-flash',
        category: 'nuevas',
        label: '3.8 Flash TTS (Máxima calidad · +116 voces ES ★)',
        shortLabel: '3.8 Flash',
        supportsExtendedVoices: true,
        legacyCacheHash: false,
        models: [
            { name: 'gemini-3.8-flash-tts', api: 'interactions', supportsStylePrompt: true }
        ]
    },
    '3.8-lite': {
        id: '3.8-lite',
        category: 'nuevas',
        label: '3.8 Flash-Lite TTS (Bolsa 3.8 aparte · Rápida)',
        shortLabel: '3.8 Lite',
        supportsExtendedVoices: true,
        legacyCacheHash: false,
        models: [
            { name: 'gemini-3.8-flash-lite-tts', api: 'interactions', supportsStylePrompt: true }
        ]
    },
    'nuevas-auto': {
        id: 'nuevas-auto',
        category: 'nuevas',
        label: 'Auto Nuevas 3.8 (3.8 Flash → 3.8 Lite)',
        shortLabel: 'Auto 3.8',
        supportsExtendedVoices: true,
        legacyCacheHash: false,
        models: [
            { name: 'gemini-3.8-flash-tts', api: 'interactions', supportsStylePrompt: true },
            { name: 'gemini-3.8-flash-lite-tts', api: 'interactions', supportsStylePrompt: true }
        ]
    }
};

const TTS_BUCKET_ALIASES = {
    '3.1': '3.1-flash',
    'standard': '3.1-flash',
    'comun': '3.1-flash',
    'viejas': 'viejas-auto',
    '2.5': '2.5-flash',
    'live': 'live-2.5',
    '3.8': '3.8-flash',
    'especial': '3.8-flash',
    'v38': '3.8-flash',
    'nuevas': 'nuevas-auto',
    'lite': '3.8-lite'
};

const LIVE_MAX_SEGMENT_CHARS = 760;

const MAX_SUBCHUNK_CHARS = 720;
const SUBCHUNK_TIMEOUT_MS = 35000;
const MP3_BITRATE_KBPS = 48;
const VOICES_CATALOG_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const cooldownMap = new Map(); // pairKey -> { until, isDaily, reason, updatedAt }
const bucketStatsMap = new Map(); // modelName -> { okCount, err429RpmCount, err429RpdCount, errOtherCount, lastUsedAt, lastKeyId }
const inFlightSynthMap = new Map();
let rotationCursor = 0;

function normalizeVoiceId(voice) {
    const raw = String(voice || '').trim();
    if (!raw) return 'Charon';
    const classic = CLASSIC_VOICE_MAP.get(raw.toLowerCase());
    if (classic) return classic;
    if (/^[a-zA-Z0-9_-]{2,80}$/.test(raw)) return raw;
    return 'Charon';
}

function isClassicVoice(voice) {
    const norm = normalizeVoiceId(voice);
    return CLASSIC_VOICE_MAP.has(norm.toLowerCase());
}

function isExtended38Voice(voice) {
    return !isClassicVoice(voice);
}

function resolveTtsBucket(requestedBucket, voice) {
    const normVoice = normalizeVoiceId(voice);
    const rawKey = String(requestedBucket || '').trim().toLowerCase();
    const mappedId = TTS_BUCKET_ALIASES[rawKey] || rawKey || DEFAULT_TTS_BUCKET;
    let spec = TTS_BUCKETS[mappedId] || TTS_BUCKETS[DEFAULT_TTS_BUCKET];
    let autoUpgraded = false;
    let upgradeReason = null;

    if (isExtended38Voice(normVoice) && !spec.supportsExtendedVoices) {
        spec = TTS_BUCKETS['nuevas-auto'];
        autoUpgraded = true;
        upgradeReason = `La voz "${normVoice}" es exclusiva de Gemini 3.8; redirigida a "${spec.id}" para evitar error 400 en modelos viejos.`;
    }

    return {
        spec,
        bucketId: spec.id,
        category: spec.category,
        safeVoice: normVoice,
        autoUpgraded,
        upgradeReason
    };
}

function recordBucketStat(modelName, field, keyId) {
    const cur = bucketStatsMap.get(modelName) || {
        okCount: 0,
        err429RpmCount: 0,
        err429RpdCount: 0,
        errOtherCount: 0,
        lastUsedAt: null,
        lastKeyId: null
    };
    if (field === 'ok') {
        cur.okCount += 1;
        cur.lastUsedAt = new Date().toISOString();
        cur.lastKeyId = keyId || cur.lastKeyId;
    } else if (field === '429_rpm') {
        cur.err429RpmCount += 1;
    } else if (field === '429_rpd') {
        cur.err429RpdCount += 1;
    } else if (field === 'other') {
        cur.errOtherCount += 1;
    }
    bucketStatsMap.set(modelName, cur);
}

function getBucketQuotaStatus() {
    const pool = loadGeminiKeyPool();
    const now = Date.now();
    const buckets = Object.values(TTS_BUCKETS).map(spec => {
        const modelsStatus = spec.models.map(m => {
            let readyKeys = 0;
            let cooldownRpmKeys = 0;
            let cooldownRpdKeys = 0;
            const keyStates = pool.map(k => {
                const pairKey = `${m.api}:${m.name}::${k.id}`;
                const cd = cooldownMap.get(pairKey);
                if (cd && cd.until > now) {
                    if (cd.isDaily) cooldownRpdKeys += 1;
                    else cooldownRpmKeys += 1;
                    return {
                        keyId: k.id,
                        state: cd.isDaily ? 'rpd_cooldown' : 'rpm_cooldown',
                        remainingSec: Math.ceil((cd.until - now) / 1000)
                    };
                }
                readyKeys += 1;
                return { keyId: k.id, state: 'ready', remainingSec: 0 };
            });
            const stats = bucketStatsMap.get(m.name) || {
                okCount: 0,
                err429RpmCount: 0,
                err429RpdCount: 0,
                errOtherCount: 0,
                lastUsedAt: null,
                lastKeyId: null
            };
            return {
                model: m.name,
                api: m.api,
                readyKeys,
                cooldownRpmKeys,
                cooldownRpdKeys,
                totalKeys: pool.length,
                stats,
                keyStates
            };
        });
        const totalReady = modelsStatus.reduce((acc, ms) => acc + ms.readyKeys, 0);
        const totalOk = modelsStatus.reduce((acc, ms) => acc + ms.stats.okCount, 0);
        return {
            id: spec.id,
            category: spec.category,
            label: spec.label,
            shortLabel: spec.shortLabel,
            supportsExtendedVoices: spec.supportsExtendedVoices,
            totalKeys: pool.length,
            hasReadyCapacity: totalReady > 0,
            sessionOkCount: totalOk,
            models: modelsStatus
        };
    });

    return {
        defaultBucket: DEFAULT_TTS_BUCKET,
        totalPoolKeys: pool.length,
        categories: TTS_BUCKET_CATEGORIES,
        buckets
    };
}

async function getExtendedVoicesCatalog({ forceRefresh = false, lang = 'es' } = {}) {
    const cacheDir = resolveNaturalAudioCacheDir();
    const catalogPath = path.join(cacheDir, 'voices_38_catalog.json');
    let allVoices = null;
    let source = 'disk';

    if (!forceRefresh && fs.existsSync(catalogPath)) {
        try {
            const stat = fs.statSync(catalogPath);
            if (Date.now() - stat.mtimeMs < VOICES_CATALOG_TTL_MS) {
                const parsed = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
                if (Array.isArray(parsed?.voices) && parsed.voices.length > 0) {
                    allVoices = parsed.voices;
                }
            }
        } catch {}
    }

    if (!allVoices) {
        const pool = loadGeminiKeyPool();
        if (pool.length > 0) {
            try {
                const fetched = [];
                let pageToken = '';
                let page = 0;
                do {
                    const url = `https://generativelanguage.googleapis.com/v1beta/voices?page_size=200${pageToken ? `&page_token=${encodeURIComponent(pageToken)}` : ''}`;
                    const res = await fetch(url, {
                        headers: { 'x-goog-api-key': pool[0].key },
                        signal: AbortSignal.timeout(15000)
                    });
                    if (!res.ok) break;
                    const json = await res.json();
                    if (Array.isArray(json.voices)) fetched.push(...json.voices);
                    pageToken = json.next_page_token || json.nextPageToken || '';
                    page += 1;
                } while (pageToken && page < 20);

                if (fetched.length > 0) {
                    allVoices = fetched.map(v => ({
                        id: v.id,
                        name: v.display_name || v.id,
                        languageCode: v.language_code || '',
                        regionCode: v.region_code || '',
                        accent: v.accent || '',
                        gender: v.gender || '',
                        pitch: v.pitch || '',
                        persona: v.persona || '',
                        description: v.description || '',
                        isClassic: CLASSIC_VOICE_MAP.has(String(v.id || '').toLowerCase())
                    }));
                    source = 'api';
                    try {
                        fs.writeFileSync(catalogPath, JSON.stringify({
                            updatedAt: new Date().toISOString(),
                            totalCount: allVoices.length,
                            voices: allVoices
                        }, null, 2));
                    } catch {}
                }
            } catch {}
        }
    }

    if (!allVoices) {
        source = 'fallback';
        allVoices = CLASSIC_VOICE_NAMES.map(name => ({
            id: name,
            name,
            languageCode: 'en-US',
            regionCode: 'US',
            accent: 'Classic Studio',
            gender: '',
            pitch: '',
            persona: 'Classic',
            description: 'Voz clásica Gemini',
            isClassic: true
        }));
    }

    const langFilter = String(lang || 'es').trim().toLowerCase();
    const filtered = langFilter === 'all'
        ? allVoices
        : allVoices.filter(v =>
            String(v.languageCode || '').toLowerCase().startsWith(langFilter) ||
            (langFilter === 'es' && /spanish|español/i.test(v.accent || ''))
        );

    return {
        source,
        totalCatalogVoices: allVoices.length,
        filteredCount: filtered.length,
        classicVoices: NATURAL_VOICES,
        classicAll30: CLASSIC_VOICE_NAMES,
        voices: filtered
    };
}

function resolveNaturalAudioCacheDir() {
    const projectAudioDir = path.resolve(__dirname, '../../audio_cache');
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

function parsePcmSampleRate(mimeType) {
    if (mimeType) {
        const match = String(mimeType).match(/rate=(\d+)/i);
        if (match) {
            const parsed = Number(match[1]);
            if (parsed >= 8000 && parsed <= 96000) return parsed;
        }
    }
    return 24000;
}

function isWavBuffer(buf, mimeType) {
    if (mimeType && String(mimeType).toLowerCase().includes('wav')) return true;
    return (
        buf.length >= 12 &&
        buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
        buf[8] === 0x57 && buf[9] === 0x41 && buf[10] === 0x56 && buf[11] === 0x45
    );
}

function extractPcm16AndRate(buf, mimeType) {
    if (!isWavBuffer(buf, mimeType)) {
        const evenLen = buf.length - (buf.length % 2);
        return {
            pcm: buf.subarray(0, evenLen),
            sampleRate: parsePcmSampleRate(mimeType)
        };
    }

    let sampleRate = 24000;
    let offset = 12;
    while (offset + 8 <= buf.length) {
        const chunkId = buf.toString('ascii', offset, offset + 4);
        const chunkSize = buf.readUInt32LE(offset + 4);
        const dataStart = offset + 8;

        if (chunkId === 'fmt ' && dataStart + 8 <= buf.length) {
            const sr = buf.readUInt32LE(dataStart + 4);
            if (sr >= 8000 && sr <= 96000) sampleRate = sr;
        } else if (chunkId === 'data') {
            const end = Math.min(buf.length, dataStart + chunkSize);
            const raw = buf.subarray(dataStart, end);
            const evenLen = raw.length - (raw.length % 2);
            return { pcm: raw.subarray(0, evenLen), sampleRate };
        }

        offset = dataStart + chunkSize + (chunkSize % 2);
    }

    const fallback = buf.length > 44 ? buf.subarray(44) : buf;
    return {
        pcm: fallback.subarray(0, fallback.length - (fallback.length % 2)),
        sampleRate
    };
}

function wrapPcm16ToWavBuffer(pcmBuf, sampleRate = 24000) {
    const pcmLen = pcmBuf.length - (pcmBuf.length % 2);
    const header = Buffer.alloc(44);
    header.write('RIFF', 0, 'ascii');
    header.writeUInt32LE(36 + pcmLen, 4);
    header.write('WAVE', 8, 'ascii');
    header.write('fmt ', 12, 'ascii');
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(sampleRate * 2, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write('data', 36, 'ascii');
    header.writeUInt32LE(pcmLen, 40);
    return Buffer.concat([header, pcmBuf.subarray(0, pcmLen)]);
}

let cachedMp3EncoderCtor = null;
async function encodePcm16ToMp3Buffer(pcmBuf, sampleRate = 24000, kbps = MP3_BITRATE_KBPS) {
    if (!cachedMp3EncoderCtor) {
        const lame = await import('@breezystack/lamejs');
        cachedMp3EncoderCtor = lame.Mp3Encoder || lame.default?.Mp3Encoder;
    }
    if (!cachedMp3EncoderCtor) {
        throw new Error('Mp3Encoder no disponible');
    }

    const sampleCount = Math.floor(pcmBuf.length / 2);
    const samples = new Int16Array(pcmBuf.buffer, pcmBuf.byteOffset, sampleCount);
    const encoder = new cachedMp3EncoderCtor(1, sampleRate, kbps);
    const frameSize = 1152;
    const mp3Parts = [];

    for (let i = 0; i < samples.length; i += frameSize) {
        const chunk = samples.subarray(i, Math.min(i + frameSize, samples.length));
        const encoded = encoder.encodeBuffer(chunk);
        if (encoded && encoded.length > 0) {
            mp3Parts.push(Buffer.from(encoded));
        }
    }
    const flushed = encoder.flush();
    if (flushed && flushed.length > 0) {
        mp3Parts.push(Buffer.from(flushed));
    }

    return Buffer.concat(mp3Parts);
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
                if (acc) {
                    chunks.push(acc.trim());
                    acc = '';
                }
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
            if (current) {
                chunks.push(current.trim());
                current = '';
            }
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
        const files = fs.readdirSync(cacheDir);
        for (const f of files) {
            if (
                f.startsWith(`${slotPrefix}__`) &&
                !f.startsWith(`${keepBaseName}.`) &&
                (f.endsWith('.mp3') || f.endsWith('.wav') || f.endsWith('.meta.json'))
            ) {
                try {
                    fs.unlinkSync(path.join(cacheDir, f));
                    removed += 1;
                } catch {}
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

    // Compatibilidad 100% hacia atrás para bolsas viejas 3.1/viejas-auto con voces clásicas
    const useLegacySlot = bucketSpec.legacyCacheHash && isClassicVoice(safeVoice);
    const bucketTag = bucketSpec.id.replace(/[^a-z0-9]+/gi, '');
    const slotPrefix = useLegacySlot
        ? `${normDoc}__s${secStr}__${voiceSlug}`
        : `${normDoc}__s${secStr}__${voiceSlug}__b${bucketTag}`;
    const hashInput = useLegacySlot
        ? `${safeVoice}||${cleanStyle}||${cleanText}`
        : `${bucketSpec.id}||${safeVoice}||${cleanStyle}||${cleanText}`;

    const contentHash = crypto
        .createHash('md5')
        .update(hashInput)
        .digest('hex')
        .slice(0, 12);
    const baseName = `${slotPrefix}__${contentHash}`;
    const mp3FileName = `${baseName}.mp3`;
    const wavFileName = `${baseName}.wav`;
    const metaFileName = `${baseName}.meta.json`;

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
        fileName: mp3FileName,
        wavFileName,
        metaFileName
    };
}

function probeAudioDurationMs(filePath) {
    if (!filePath || !fs.existsSync(filePath)) return null;

    if (filePath.endsWith('.wav')) {
        try {
            const buf = fs.readFileSync(filePath);
            const { pcm, sampleRate } = extractPcm16AndRate(buf, 'audio/wav');
            if (pcm.length > 0 && sampleRate > 0) {
                return Math.round((pcm.length / (sampleRate * 2)) * 1000);
            }
        } catch {}
    }

    try {
        const out = execFileSync(
            'ffprobe',
            ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
            { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
        ).trim();
        const sec = Number(out);
        if (Number.isFinite(sec) && sec > 0) {
            return Math.round(sec * 1000);
        }
    } catch {}

    return null;
}

function readCachedMeta(metaPath, fallbackAudioPath) {
    if (metaPath && fs.existsSync(metaPath)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
            if (Number.isFinite(parsed?.durationMs) && parsed.durationMs > 0) {
                return parsed;
            }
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

function parseGemini429Cooldown(json, apiMsg) {
    const rawStr = `${apiMsg || ''} ${JSON.stringify(json?.error?.details || [])}`;
    const isDailyText = /PerDay|GenerateRequestsPerDay/i.test(rawStr);
    const isPerMinuteText = /PerMinute|RequestsPerMinute|RPM/i.test(rawStr);

    let retryMs = 0;
    const retryMatch = rawStr.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i)
        || rawStr.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
    if (retryMatch) {
        retryMs = Math.ceil(Number(retryMatch[1]) * 1000);
    }

    if (retryMs > 120000 || (isDailyText && !isPerMinuteText && retryMs === 0)) {
        return { cooldownMs: 60 * 60 * 1000, isDaily: true };
    }
    const waitMs = retryMs > 0
        ? Math.min(Math.max(retryMs + 2000, 10000), 122000)
        : 62000;
    return { cooldownMs: waitMs, isDaily: false };
}

async function callGeminiInteractionsTts({ modelName, subText, safeVoice, cleanStyle, apiKey, timeoutMs }) {
    const content = { type: 'text', text: subText };
    if (cleanStyle) {
        content.annotations = [{ type: 'speech_metadata', style: cleanStyle }];
    }
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        ctrl.abort();
    }, timeoutMs);

    try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey
            },
            signal: ctrl.signal,
            body: JSON.stringify({
                model: modelName,
                input: [{ type: 'user_input', content: [content] }],
                response_format: { type: 'audio', mime_type: 'audio/wav' },
                generation_config: { speech_config: [{ voice: safeVoice }] },
                store: false
            })
        });

        const json = await res.json().catch(() => null);
        if (!res.ok) {
            return { ok: false, status: res.status, json, apiMsg: json?.error?.message || `HTTP ${res.status}` };
        }
        if (json?.status !== 'completed') {
            return { ok: false, status: res.status, json, apiMsg: `${modelName} no completó (${json?.status || 'sin estado'})` };
        }
        const audioParts = (json?.steps || [])
            .filter(step => step.type === 'model_output')
            .flatMap(step => step.content || [])
            .filter(part => part.type === 'audio' && part.data);
        if (!audioParts.length) {
            return { ok: false, status: res.status, json, apiMsg: `${modelName} no devolvió bloque de audio` };
        }
        const rawBuf = Buffer.from(audioParts[0].data, 'base64');
        if (rawBuf.length < 64) {
            return { ok: false, status: res.status, json, apiMsg: 'Audio devuelto demasiado corto' };
        }
        const { pcm, sampleRate } = extractPcm16AndRate(rawBuf, audioParts[0].mime_type || 'audio/wav');
        return { ok: true, pcm, sampleRate, styleApplied: Boolean(cleanStyle) };
    } catch (err) {
        return {
            ok: false,
            status: 0,
            json: null,
            apiMsg: timedOut
                ? `Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) en ${modelName}`
                : (err?.message || String(err))
        };
    } finally {
        clearTimeout(timer);
    }
}

async function callGeminiGenerateContentTts({ modelSpec, subText, safeVoice, cleanStyle, apiKey, timeoutMs }) {
    const payloadText = modelSpec.supportsStylePrompt && cleanStyle
        ? `${cleanStyle.replace(/[:.\s]+$/, '')}:\n\n${subText}`
        : subText;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelSpec.name}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        ctrl.abort();
    }, timeoutMs);

    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ctrl.signal,
            body: JSON.stringify({
                contents: [{ parts: [{ text: payloadText }] }],
                generationConfig: {
                    responseModalities: ['AUDIO'],
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: { voiceName: safeVoice }
                        }
                    }
                }
            })
        });

        const json = await res.json().catch(() => null);
        if (!res.ok) {
            return { ok: false, status: res.status, json, apiMsg: json?.error?.message || `HTTP ${res.status}` };
        }

        const parts = json?.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find(p => p?.inlineData?.data);
        const b64 = audioPart?.inlineData?.data;
        if (!b64) {
            return { ok: false, status: res.status, json, apiMsg: `${modelSpec.name} no devolvió audio` };
        }

        const rawBuf = Buffer.from(b64, 'base64');
        if (rawBuf.length < 64) {
            return { ok: false, status: res.status, json, apiMsg: 'Audio devuelto demasiado corto' };
        }

        const { pcm, sampleRate } = extractPcm16AndRate(rawBuf, audioPart?.inlineData?.mimeType);
        return {
            ok: true,
            pcm,
            sampleRate,
            styleApplied: Boolean(modelSpec.supportsStylePrompt && cleanStyle)
        };
    } catch (err) {
        return {
            ok: false,
            status: 0,
            json: null,
            apiMsg: timedOut
                ? `Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) en ${modelSpec.name}`
                : (err?.message || String(err))
        };
    } finally {
        clearTimeout(timer);
    }
}

async function synthesizeSingleSubChunk({ subText, safeVoice, cleanStyle, pool, bucketSpec, timeoutMs = SUBCHUNK_TIMEOUT_MS }) {
    const now = Date.now();
    const offset = rotationCursor % pool.length;
    rotationCursor = (rotationCursor + 1) % pool.length;
    const rotatedKeys = pool.map((_, idx) => pool[(offset + idx) % pool.length]);

    const restModels = bucketSpec.models.filter(m => m.api !== 'live');
    const liveModels = bucketSpec.models.filter(m => m.api === 'live').map(m => m.name);

    let lastError = `No se pudo sintetizar audio en la bolsa "${bucketSpec.id}"`;
    let shortestRpmWaitMs = Infinity;
    let sawNonDaily429 = false;

    for (const modelSpec of restModels) {
        for (let i = 0; i < rotatedKeys.length; i++) {
            const keyEntry = rotatedKeys[i];
            const pairKey = `${modelSpec.api}:${modelSpec.name}::${keyEntry.id}`;
            const cd = cooldownMap.get(pairKey);
            if (cd && cd.until > now) {
                const rem = cd.until - now;
                if (!cd.isDaily && rem <= 125000) {
                    sawNonDaily429 = true;
                    shortestRpmWaitMs = Math.min(shortestRpmWaitMs, rem);
                }
                lastError = cd.isDaily
                    ? `Cuota diaria (RPD) agotada en bolsa "${bucketSpec.id}" (${modelSpec.name})`
                    : `Límite por minuto (RPM) en enfriamiento en bolsa "${bucketSpec.id}" (${modelSpec.name})`;
                continue;
            }

            const callOut = modelSpec.api === 'interactions'
                ? await callGeminiInteractionsTts({
                    modelName: modelSpec.name,
                    subText,
                    safeVoice,
                    cleanStyle,
                    apiKey: keyEntry.key,
                    timeoutMs
                })
                : await callGeminiGenerateContentTts({
                    modelSpec,
                    subText,
                    safeVoice,
                    cleanStyle,
                    apiKey: keyEntry.key,
                    timeoutMs
                });

            if (callOut.ok) {
                recordBucketStat(modelSpec.name, 'ok', keyEntry.id);
                return {
                    pcm: callOut.pcm,
                    sampleRate: callOut.sampleRate,
                    usedModel: modelSpec.name,
                    usedKeyId: keyEntry.id,
                    usedBucket: bucketSpec.id,
                    usedCategory: bucketSpec.category,
                    styleApplied: callOut.styleApplied
                };
            }

            if (callOut.status === 429) {
                const { cooldownMs, isDaily } = parseGemini429Cooldown(callOut.json, callOut.apiMsg);
                cooldownMap.set(pairKey, {
                    until: Date.now() + cooldownMs,
                    isDaily,
                    reason: callOut.apiMsg,
                    updatedAt: Date.now()
                });
                recordBucketStat(modelSpec.name, isDaily ? '429_rpd' : '429_rpm', keyEntry.id);
                if (!isDaily) {
                    sawNonDaily429 = true;
                    shortestRpmWaitMs = Math.min(shortestRpmWaitMs, cooldownMs);
                    lastError = `Límite por minuto (RPM) alcanzado en bolsa "${bucketSpec.id}" (${modelSpec.name})`;
                } else {
                    lastError = `Cuota diaria (RPD) alcanzada en bolsa "${bucketSpec.id}" (${modelSpec.name})`;
                }
            } else {
                recordBucketStat(modelSpec.name, 'other', keyEntry.id);
                lastError = `[${bucketSpec.id} · ${modelSpec.name}] ${callOut.apiMsg}`;
            }
        }
    }

    if (liveModels.length > 0) {
        try {
            const liveRes = await synthesizeSubChunkViaGeminiLive({
                subText,
                safeVoice,
                cleanStyle,
                rotatedKeys,
                liveModelNames: liveModels,
                bucketSpec,
                timeoutMs: Math.max(timeoutMs, 45000)
            });
            if (liveRes) return liveRes;
        } catch (liveErr) {
            lastError = liveErr?.message || lastError;
        }
    }

    const finalErr = new Error(lastError);
    if (sawNonDaily429 && Number.isFinite(shortestRpmWaitMs) && shortestRpmWaitMs <= 125000) {
        finalErr.isRpmLimit = true;
        finalErr.retryAfterMs = Math.max(5000, Math.ceil(shortestRpmWaitMs));
    }
    throw finalErr;
}

function getWebSocketImpl() {
    try {
        return { Ctor: require('ws'), isNodeWs: true };
    } catch {
        if (typeof globalThis.WebSocket === 'function') {
            return { Ctor: globalThis.WebSocket, isNodeWs: false };
        }
        return null;
    }
}

function synthesizeSingleSegmentViaLiveWs({ segText, safeVoice, cleanStyle, modelName, apiKey, timeoutMs = 45000 }) {
    const wsImpl = getWebSocketImpl();
    if (!wsImpl) {
        return Promise.reject(new Error('WebSocket no disponible en este runtime'));
    }

    const url = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(apiKey)}`;
    const styleLine = cleanStyle
        ? `Estilo vocal obligatorio: ${cleanStyle}.`
        : 'Estilo vocal obligatorio: español neutro latinoamericano, sereno y claro.';

    return new Promise((resolve, reject) => {
        let settled = false;
        let setupDone = false;
        const pcmChunks = [];
        const ws = new wsImpl.Ctor(url);

        const finish = (err, val) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            try { ws.close(); } catch {}
            if (err) reject(err);
            else resolve(val);
        };

        const timer = setTimeout(() => {
            finish(new Error(`Timeout Live API (${Math.round(timeoutMs / 1000)}s) en ${modelName}`));
        }, timeoutMs);

        const onOpen = () => {
            const setupPayload = {
                setup: {
                    model: `models/${modelName}`,
                    generationConfig: {
                        responseModalities: ['AUDIO'],
                        temperature: 0.1,
                        speechConfig: {
                            voiceConfig: {
                                prebuiltVoiceConfig: { voiceName: safeVoice }
                            }
                        }
                    },
                    systemInstruction: {
                        parts: [{
                            text: `Eres un locutor profesional. ${styleLine} Tu ÚNICA tarea es leer EN VOZ ALTA Y DE FORMA 100% LITERAL el texto encerrado entre <LEER> y </LEER>, palabra por palabra, sin saludos, sin introducciones, sin comentarios adicionales, sin resumir y sin omitir ninguna oración.`
                        }]
                    }
                }
            };
            ws.send(JSON.stringify(setupPayload));
        };

        const handleJsonText = (rawStr) => {
            let msg;
            try { msg = JSON.parse(rawStr); } catch { return; }

            if (msg.setupComplete && !setupDone) {
                setupDone = true;
                ws.send(JSON.stringify({
                    clientContent: {
                        turns: [{
                            role: 'user',
                            parts: [{
                                text: `Lee literalmente palabra por palabra sin agregar nada:\n<LEER>\n${segText}\n</LEER>`
                            }]
                        }],
                        turnComplete: true
                    }
                }));
                return;
            }

            if (msg.serverContent?.modelTurn?.parts) {
                for (const p of msg.serverContent.modelTurn.parts) {
                    if (p?.inlineData?.data) {
                        pcmChunks.push(Buffer.from(p.inlineData.data, 'base64'));
                    }
                }
            }

            if (msg.serverContent?.turnComplete) {
                const pcm = Buffer.concat(pcmChunks);
                const minExpectedBytes = Math.max(12000, Math.min(segText.length * 40, 120000));
                if (pcm.length < minExpectedBytes) {
                    finish(new Error(`Audio Live demasiado corto (${pcm.length} bytes) en ${modelName}`));
                    return;
                }
                const evenLen = pcm.length - (pcm.length % 2);
                finish(null, { pcm: pcm.subarray(0, evenLen), sampleRate: 24000 });
            }
        };

        const onMessage = async (rawData) => {
            try {
                const payload = wsImpl.isNodeWs ? rawData : rawData?.data;
                if (typeof payload === 'string') {
                    handleJsonText(payload);
                } else if (Buffer.isBuffer(payload)) {
                    handleJsonText(payload.toString('utf8'));
                } else if (payload instanceof ArrayBuffer) {
                    handleJsonText(Buffer.from(payload).toString('utf8'));
                } else if (payload && typeof payload.text === 'function') {
                    handleJsonText(await payload.text());
                }
            } catch {}
        };

        const onError = (err) => {
            finish(new Error(`Error WS Live (${modelName}): ${err?.message || 'connection error'}`));
        };

        const onClose = (code, reason) => {
            if (!settled) {
                const reasonText = Buffer.isBuffer(reason) ? reason.toString('utf8') : String(reason || '');
                finish(new Error(`Live WS cerrado (${code}) ${reasonText}`.trim()));
            }
        };

        if (wsImpl.isNodeWs) {
            ws.on('open', onOpen);
            ws.on('message', onMessage);
            ws.on('error', onError);
            ws.on('close', onClose);
        } else {
            ws.addEventListener('open', onOpen);
            ws.addEventListener('message', onMessage);
            ws.addEventListener('error', onError);
            ws.addEventListener('close', (ev) => onClose(ev?.code, ev?.reason));
        }
    });
}

async function synthesizeSubChunkViaGeminiLive({ subText, safeVoice, cleanStyle, rotatedKeys, liveModelNames, bucketSpec, timeoutMs = 45000 }) {
    const segments = splitTextIntoSubChunks(subText, LIVE_MAX_SEGMENT_CHARS);
    if (!segments.length) return null;

    const modelsToTry = Array.isArray(liveModelNames) && liveModelNames.length > 0
        ? liveModelNames
        : ['gemini-2.5-flash-native-audio-latest', 'gemini-2.5-flash-native-audio-preview-12-2025'];

    const pcmParts = [];
    const silenceBuf = Buffer.alloc(Math.floor(24000 * 0.14) * 2);
    let lastUsedModel = '';
    let lastUsedKeyId = '';

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
        const segText = segments[sIdx];
        let segResult = null;
        let segErr = 'No se pudo sintetizar con Gemini Live API';
        const now = Date.now();

        for (const liveModel of modelsToTry) {
            for (const keyEntry of rotatedKeys) {
                const pairKey = `live:${liveModel}::${keyEntry.id}`;
                const cd = cooldownMap.get(pairKey);
                if (cd && cd.until > now) continue;

                try {
                    const out = await synthesizeSingleSegmentViaLiveWs({
                        segText,
                        safeVoice,
                        cleanStyle,
                        modelName: liveModel,
                        apiKey: keyEntry.key,
                        timeoutMs
                    });
                    segResult = out;
                    lastUsedModel = `live:${liveModel}`;
                    lastUsedKeyId = keyEntry.id;
                    recordBucketStat(liveModel, 'ok', keyEntry.id);
                    break;
                } catch (err) {
                    segErr = err?.message || String(err);
                    if (/429|quota|exhausted|1011|1008|resource/i.test(segErr)) {
                        cooldownMap.set(pairKey, {
                            until: Date.now() + 2 * 60 * 1000,
                            isDaily: false,
                            reason: segErr,
                            updatedAt: Date.now()
                        });
                        recordBucketStat(liveModel, '429_rpm', keyEntry.id);
                    } else {
                        recordBucketStat(liveModel, 'other', keyEntry.id);
                    }
                }
            }
            if (segResult) break;
        }

        if (!segResult) {
            throw new Error(segErr);
        }

        pcmParts.push(segResult.pcm);
        if (sIdx < segments.length - 1) {
            pcmParts.push(silenceBuf);
        }
    }

    return {
        pcm: Buffer.concat(pcmParts),
        sampleRate: 24000,
        usedModel: lastUsedModel,
        usedKeyId: lastUsedKeyId,
        usedBucket: bucketSpec?.id || 'live-2.5',
        usedCategory: bucketSpec?.category || 'viejas',
        styleApplied: true
    };
}

async function synthesizeWithGeminiRotation({
    cleanText,
    safeVoice,
    cleanStyle,
    bucket,
    extraKey,
    maxSubChunkChars = MAX_SUBCHUNK_CHARS,
    subChunkTimeoutMs = SUBCHUNK_TIMEOUT_MS
}) {
    const resolved = resolveTtsBucket(bucket, safeVoice);
    const bucketSpec = resolved.spec;
    const pool = loadGeminiKeyPool();
    if (extraKey && String(extraKey).trim() && !pool.some(k => k.key === String(extraKey).trim())) {
        pool.unshift({ id: 'REQUEST_CUSTOM_KEY', label: 'Clave Personal', masked: '•••', key: String(extraKey).trim() });
    }
    if (!pool.length) {
        throw new Error('No hay claves de Google AI Studio disponibles en el servidor');
    }

    const subChunks = splitTextIntoSubChunks(cleanText, maxSubChunkChars);
    if (!subChunks.length) {
        throw new Error('Texto vacío tras normalizar');
    }

    const results = new Array(subChunks.length);
    const concurrency = maxSubChunkChars > 1000 ? 1 : Math.min(2, subChunks.length);
    let cursor = 0;

    async function worker() {
        while (cursor < subChunks.length) {
            const idx = cursor++;
            results[idx] = await synthesizeSingleSubChunk({
                subText: subChunks[idx],
                safeVoice: resolved.safeVoice,
                cleanStyle,
                pool,
                bucketSpec,
                timeoutMs: subChunkTimeoutMs
            });
        }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    const sampleRate = results[0].sampleRate || 24000;
    const silenceSamples = Math.floor(sampleRate * 0.14);
    const silenceBuf = Buffer.alloc(silenceSamples * 2);

    const pcmParts = [];
    for (let i = 0; i < results.length; i++) {
        pcmParts.push(results[i].pcm);
        if (i < results.length - 1) {
            pcmParts.push(silenceBuf);
        }
    }

    const mergedPcm = Buffer.concat(pcmParts);
    const durationMs = Math.round((mergedPcm.length / (sampleRate * 2)) * 1000);
    const durationSec = Number((durationMs / 1000).toFixed(3));
    const wavBuffer = wrapPcm16ToWavBuffer(mergedPcm, sampleRate);

    let audioBuffer;
    let ext = 'mp3';
    let contentType = 'audio/mpeg';
    try {
        audioBuffer = await encodePcm16ToMp3Buffer(mergedPcm, sampleRate, MP3_BITRATE_KBPS);
    } catch (encErr) {
        console.warn('[geminiNaturalTtsService] Fallback a WAV al codificar MP3:', encErr?.message);
        audioBuffer = wavBuffer;
        ext = 'wav';
        contentType = 'audio/wav';
    }

    return {
        audioBuffer,
        wavBuffer,
        ext,
        contentType,
        sampleRate,
        durationMs,
        durationSec,
        subChunkCount: subChunks.length,
        usedModel: results[0].usedModel,
        usedKeyId: results[0].usedKeyId,
        usedBucket: results[0].usedBucket || bucketSpec.id,
        usedCategory: results[0].usedCategory || bucketSpec.category,
        bucketAutoUpgraded: resolved.autoUpgraded,
        styleApplied: results.some(r => r.styleApplied)
    };
}

async function writeAudioFileSafeWindows(finalPath, audioBuffer, forceRegenerate = false) {
    if (!forceRegenerate && fs.existsSync(finalPath)) {
        try {
            if (fs.statSync(finalPath).size > 64) return;
        } catch {}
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
                if (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES') {
                    throw err;
                }
                if (!forceRegenerate && fs.existsSync(finalPath)) {
                    try {
                        if (fs.statSync(finalPath).size > 64) return;
                    } catch {}
                }
                await new Promise(r => setTimeout(r, 150 * (attempt + 1)));
            }
        }
        fs.writeFileSync(finalPath, audioBuffer);
    } finally {
        try {
            if (fs.existsSync(tmpWritePath)) fs.unlinkSync(tmpWritePath);
        } catch {}
    }
}

/**
 * Caché 100% local en disco (`audio_cache/`) por hash MD5 auto-invalidante.
 * Guarda MP3 (preview rápido en navegador), WAV PCM16 sin pérdida (HyperFrames / FFmpeg)
 * y `.meta.json` con duración exacta en ms.
 */
async function getOrGenerateNaturalTts({
    text,
    voice,
    style,
    bucket,
    docSlug,
    sectionIndex,
    forceRegenerate = false,
    extraKey,
    maxSubChunkChars,
    subChunkTimeoutMs
}) {
    const meta = buildNaturalSlotKeys({ docSlug, sectionIndex, voice, style, text, bucket });
    if (!meta.cleanText) {
        throw new Error('Texto vacío para narrar');
    }

    const cacheDir = resolveNaturalAudioCacheDir();
    const mp3Path = path.join(cacheDir, meta.fileName);
    const wavPath = path.join(cacheDir, meta.wavFileName);
    const metaPath = path.join(cacheDir, meta.metaFileName);

    const buildHitResult = (candidatePath, cType) => {
        const stat = fs.statSync(candidatePath);
        const cachedMeta = readCachedMeta(metaPath, fs.existsSync(wavPath) ? wavPath : candidatePath);
        return {
            filePath: candidatePath,
            mp3Path: fs.existsSync(mp3Path) ? mp3Path : null,
            wavPath: fs.existsSync(wavPath) ? wavPath : null,
            fileName: path.basename(candidatePath),
            wavFileName: fs.existsSync(wavPath) ? meta.wavFileName : null,
            size: stat.size,
            contentType: cType,
            durationMs: cachedMeta.durationMs || 0,
            durationSec: cachedMeta.durationSec || 0,
            sampleRate: cachedMeta.sampleRate || 24000,
            cacheHit: true,
            cacheSource: 'local',
            prunedOld: 0,
            usedModel: cachedMeta.usedModel || 'cache-local',
            usedKeyId: 'cache',
            usedBucket: cachedMeta.usedBucket || meta.bucketId,
            usedCategory: cachedMeta.usedCategory || meta.bucketCategory,
            bucketAutoUpgraded: meta.bucketAutoUpgraded,
            styleApplied: true,
            contentHash: meta.contentHash
        };
    };

    if (!forceRegenerate) {
        for (const [candidatePath, cType] of [[mp3Path, 'audio/mpeg'], [wavPath, 'audio/wav']]) {
            if (fs.existsSync(candidatePath)) {
                try {
                    if (fs.statSync(candidatePath).size > 64) {
                        return buildHitResult(candidatePath, cType);
                    }
                } catch {}
            }
        }
    }

    const flightKey = `${cacheDir}::${meta.fileName}`;
    if (!forceRegenerate && inFlightSynthMap.has(flightKey)) {
        return await inFlightSynthMap.get(flightKey);
    }

    const workPromise = (async () => {
        if (!forceRegenerate) {
            for (const [candidatePath, cType] of [[mp3Path, 'audio/mpeg'], [wavPath, 'audio/wav']]) {
                if (fs.existsSync(candidatePath)) {
                    try {
                        if (fs.statSync(candidatePath).size > 64) {
                            return buildHitResult(candidatePath, cType);
                        }
                    } catch {}
                }
            }
        }

        const synth = await synthesizeWithGeminiRotation({
            cleanText: meta.cleanText,
            safeVoice: meta.safeVoice,
            cleanStyle: meta.cleanStyle,
            bucket: meta.bucketId,
            extraKey,
            maxSubChunkChars: maxSubChunkChars || MAX_SUBCHUNK_CHARS,
            subChunkTimeoutMs: subChunkTimeoutMs || SUBCHUNK_TIMEOUT_MS
        });

        const finalFileName = synth.ext === 'wav' ? meta.wavFileName : meta.fileName;
        const finalPath = path.join(cacheDir, finalFileName);
        const prunedOld = pruneStaleSlotFiles(cacheDir, meta.slotPrefix, meta.baseName);

        await writeAudioFileSafeWindows(finalPath, synth.audioBuffer, forceRegenerate);
        if (synth.wavBuffer) {
            await writeAudioFileSafeWindows(wavPath, synth.wavBuffer, forceRegenerate);
        }

        const metaPayload = {
            docSlug: meta.normDoc,
            sectionIndex: Number(meta.secStr) || 0,
            voice: meta.safeVoice,
            bucket: meta.bucketId,
            usedBucket: synth.usedBucket || meta.bucketId,
            usedCategory: synth.usedCategory || meta.bucketCategory,
            contentHash: meta.contentHash,
            durationMs: synth.durationMs,
            durationSec: synth.durationSec,
            sampleRate: synth.sampleRate,
            usedModel: synth.usedModel,
            usedKeyId: synth.usedKeyId,
            styleApplied: synth.styleApplied,
            charCount: meta.cleanText.length,
            mp3FileName: synth.ext === 'mp3' ? meta.fileName : null,
            wavFileName: meta.wavFileName,
            updatedAt: new Date().toISOString()
        };
        try {
            fs.writeFileSync(metaPath, JSON.stringify(metaPayload, null, 2));
        } catch {}

        return {
            filePath: finalPath,
            mp3Path: synth.ext === 'mp3' ? finalPath : null,
            wavPath,
            fileName: finalFileName,
            wavFileName: meta.wavFileName,
            size: synth.audioBuffer.length,
            contentType: synth.contentType,
            durationMs: synth.durationMs,
            durationSec: synth.durationSec,
            sampleRate: synth.sampleRate,
            cacheHit: false,
            cacheSource: 'generated',
            prunedOld,
            usedModel: synth.usedModel,
            usedKeyId: synth.usedKeyId,
            usedBucket: synth.usedBucket || meta.bucketId,
            usedCategory: synth.usedCategory || meta.bucketCategory,
            bucketAutoUpgraded: meta.bucketAutoUpgraded,
            styleApplied: synth.styleApplied,
            subChunkCount: synth.subChunkCount,
            contentHash: meta.contentHash
        };
    })();

    inFlightSynthMap.set(flightKey, workPromise);
    try {
        return await workPromise;
    } finally {
        if (inFlightSynthMap.get(flightKey) === workPromise) {
            inFlightSynthMap.delete(flightKey);
        }
    }
}

async function getNaturalCacheStatus({ docSlug, voice, style, bucket, totalSections = 1, texts }) {
    const cacheDir = resolveNaturalAudioCacheDir();
    const resolved = resolveTtsBucket(bucket, voice);
    const safeVoice = resolved.safeVoice;
    const normDoc = sanitizeSlug(docSlug, 'doc');
    const prefix = `${normDoc}__s`;
    const voiceSlug = safeVoice.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const voiceTag = `__${voiceSlug}__`;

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
            const meta = buildNaturalSlotKeys({
                docSlug,
                sectionIndex: i,
                voice: safeVoice,
                style,
                bucket: resolved.bucketId,
                text: rawText
            });
            const hasMp3 = fileSet.has(meta.fileName);
            const hasWav = fileSet.has(meta.wavFileName);
            if (hasMp3 || hasWav) {
                cachedIndices.push(i);
                const audioPath = path.join(cacheDir, hasWav ? meta.wavFileName : meta.fileName);
                const metaPath = path.join(cacheDir, meta.metaFileName);
                const info = readCachedMeta(metaPath, audioPath);
                durationsMs[i] = info.durationMs || 0;
            }
        }
        const cachedCount = cachedIndices.length;
        const totalRequired = texts.length;
        return {
            isCached: cachedCount >= totalRequired,
            hasAnyCache: cachedCount > 0,
            cachedCount,
            totalRequired,
            cachedIndices,
            durationsMs,
            bucket: resolved.bucketId,
            bucketCategory: resolved.category
        };
    }

    const reqTotal = Math.max(1, Number(totalSections) || 1);
    const uniqueSlots = new Set(Array.from(fileSet).map(f => f.replace(/\.(mp3|wav)$/i, '')));
    const cachedCount = Math.min(uniqueSlots.size, reqTotal);
    return {
        isCached: uniqueSlots.size >= reqTotal,
        hasAnyCache: uniqueSlots.size > 0,
        cachedCount,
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
            const files = fs.readdirSync(cacheDir);
            for (const f of files) {
                const matchesBucket = bucketMode === 'all'
                    || (bucketMode === 'legacy' && !/__b[a-z0-9]+__/i.test(f))
                    || (bucketMode === 'tagged' && f.includes(bucketFilter));
                if (
                    f.startsWith(secFilter) &&
                    (f.endsWith('.mp3') || f.endsWith('.wav') || f.endsWith('.meta.json')) &&
                    (!voiceFilter || f.includes(voiceFilter)) &&
                    matchesBucket
                ) {
                    try {
                        fs.unlinkSync(path.join(cacheDir, f));
                        deleted += 1;
                    } catch {}
                }
            }
        }
    } catch {}
    return deleted;
}

module.exports = {
    NATURAL_VOICES,
    CLASSIC_VOICE_NAMES,
    DEFAULT_ACTING_STYLE,
    ACTING_STYLE_PRESETS,
    DEFAULT_TTS_BUCKET,
    TTS_BUCKET_CATEGORIES,
    TTS_BUCKETS,
    normalizeVoiceId,
    isClassicVoice,
    isExtended38Voice,
    resolveTtsBucket,
    getBucketQuotaStatus,
    getExtendedVoicesCatalog,
    resolveNaturalAudioCacheDir,
    buildNaturalSlotKeys,
    getOrGenerateNaturalTts,
    getNaturalCacheStatus,
    purgeNaturalDocCache,
    wrapPcm16ToWavBuffer
};
