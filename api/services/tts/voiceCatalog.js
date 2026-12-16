const fs = require('fs');
const path = require('path');
const { loadGeminiKeyPool } = require('../geminiKeyPool');

const NATURAL_VOICES = [
    { id: 'Charon', name: 'Charon (Masculina Serena y Profunda ★)', gender: 'Male' },
    { id: 'Aoede', name: 'Aoede (Femenina Cálida Natural)', gender: 'Female' },
    { id: 'Kore', name: 'Kore (Femenina Clara y Docente)', gender: 'Female' },
    { id: 'Zephyr', name: 'Zephyr (Femenina Suave)', gender: 'Female' },
    { id: 'Puck', name: 'Puck (Masculina Cercana y Dinámica)', gender: 'Male' },
    { id: 'Fenrir', name: 'Fenrir (Masculina Enérgica)', gender: 'Male' }
];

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

const VOICES_CATALOG_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const cooldownMap = new Map();
const bucketStatsMap = new Map();

function normalizeVoiceId(voice) {
    const raw = String(voice || '').trim();
    if (!raw) return 'Charon';
    const classic = CLASSIC_VOICE_MAP.get(raw.toLowerCase());
    if (classic) return classic;
    if (/^[a-zA-Z0-9_-]{2,80}$/.test(raw)) return raw;
    return 'Charon';
}

function isClassicVoice(voice) {
    return CLASSIC_VOICE_MAP.has(normalizeVoiceId(voice).toLowerCase());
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

    return { spec, bucketId: spec.id, category: spec.category, safeVoice: normVoice, autoUpgraded, upgradeReason };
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
    } else if (field === '429_rpm') cur.err429RpmCount += 1;
    else if (field === '429_rpd') cur.err429RpdCount += 1;
    else if (field === 'other') cur.errOtherCount += 1;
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
                const cd = cooldownMap.get(`${m.api}:${m.name}::${k.id}`);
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
                okCount: 0, err429RpmCount: 0, err429RpdCount: 0, errOtherCount: 0, lastUsedAt: null, lastKeyId: null
            };
            return {
                model: m.name, api: m.api, readyKeys, cooldownRpmKeys, cooldownRpdKeys,
                totalKeys: pool.length, stats, keyStates
            };
        });
        const totalReady = modelsStatus.reduce((acc, ms) => acc + ms.readyKeys, 0);
        const totalOk = modelsStatus.reduce((acc, ms) => acc + ms.stats.okCount, 0);
        return {
            id: spec.id, category: spec.category, label: spec.label, shortLabel: spec.shortLabel,
            supportsExtendedVoices: spec.supportsExtendedVoices, totalKeys: pool.length,
            hasReadyCapacity: totalReady > 0, sessionOkCount: totalOk, models: modelsStatus
        };
    });
    return { defaultBucket: DEFAULT_TTS_BUCKET, totalPoolKeys: pool.length, categories: TTS_BUCKET_CATEGORIES, buckets };
}

async function getExtendedVoicesCatalog({ forceRefresh = false, lang = 'es', cacheDir } = {}) {
    const resolvedDir = cacheDir || path.resolve(__dirname, '../../../audio_cache');
    const catalogPath = path.join(resolvedDir, 'voices_38_catalog.json');
    let allVoices = null;
    let source = 'disk';

    if (!forceRefresh && fs.existsSync(catalogPath)) {
        try {
            if (Date.now() - fs.statSync(catalogPath).mtimeMs < VOICES_CATALOG_TTL_MS) {
                const parsed = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
                if (Array.isArray(parsed?.voices) && parsed.voices.length > 0) allVoices = parsed.voices;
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
                    const res = await fetch(url, { headers: { 'x-goog-api-key': pool[0].key }, signal: AbortSignal.timeout(15000) });
                    if (!res.ok) break;
                    const json = await res.json();
                    if (Array.isArray(json.voices)) fetched.push(...json.voices);
                    pageToken = json.next_page_token || json.nextPageToken || '';
                    page += 1;
                } while (pageToken && page < 20);

                if (fetched.length > 0) {
                    allVoices = fetched.map(v => ({
                        id: v.id, name: v.display_name || v.id, languageCode: v.language_code || '',
                        regionCode: v.region_code || '', accent: v.accent || '', gender: v.gender || '',
                        pitch: v.pitch || '', persona: v.persona || '', description: v.description || '',
                        isClassic: CLASSIC_VOICE_MAP.has(String(v.id || '').toLowerCase())
                    }));
                    source = 'api';
                    try {
                        fs.writeFileSync(catalogPath, JSON.stringify({ updatedAt: new Date().toISOString(), totalCount: allVoices.length, voices: allVoices }, null, 2));
                    } catch {}
                }
            } catch {}
        }
    }

    if (!allVoices) {
        source = 'fallback';
        allVoices = CLASSIC_VOICE_NAMES.map(name => ({
            id: name, name, languageCode: 'en-US', regionCode: 'US', accent: 'Classic Studio',
            gender: '', pitch: '', persona: 'Classic', description: 'Voz clásica Gemini', isClassic: true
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
        source, totalCatalogVoices: allVoices.length, filteredCount: filtered.length,
        classicVoices: NATURAL_VOICES, classicAll30: CLASSIC_VOICE_NAMES, voices: filtered
    };
}

module.exports = {
    NATURAL_VOICES, CLASSIC_VOICE_NAMES, DEFAULT_ACTING_STYLE, ACTING_STYLE_PRESETS,
    DEFAULT_TTS_BUCKET, TTS_BUCKET_CATEGORIES, TTS_BUCKETS,
    cooldownMap, bucketStatsMap,
    normalizeVoiceId, isClassicVoice, isExtended38Voice, resolveTtsBucket,
    recordBucketStat, getBucketQuotaStatus, getExtendedVoicesCatalog
};
