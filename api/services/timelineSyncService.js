const fs = require('fs');
const path = require('path');
const { getSharedTts } = require('../lib/loadSharedTts');
const {
    DEFAULT_ACTING_STYLE,
    DEFAULT_TTS_BUCKET,
    resolveTtsBucket,
    resolveNaturalAudioCacheDir,
    buildNaturalSlotKeys,
    getOrGenerateNaturalTts,
    getNaturalCacheStatus
} = require('./geminiNaturalTtsService');

const ROOT_DIR = path.resolve(__dirname, '../..');
const SCRIPTS_TTS_DIR = path.join(ROOT_DIR, 'scripts_tts');
const PROJECTS_DIR = path.join(ROOT_DIR, 'projects');
const RENDERS_DIR = path.join(ROOT_DIR, 'renders');

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function findProjectThumbnailUrl(projectDir, slug) {
    const isImg = f => /\.(png|jpe?g|webp)$/i.test(f);
    const snapDir = path.join(projectDir, 'snapshots');
    if (fs.existsSync(snapDir)) {
        const files = fs.readdirSync(snapDir).filter(isImg).sort();
        const frame0 = files.find(f => /^frame-00/i.test(f));
        const anyFrame = files.find(f => !/contact-sheet/i.test(f));
        const pick = frame0 || anyFrame || files[0];
        if (pick) return `/projects/${slug}/snapshots/${encodeURIComponent(pick)}`;
    }
    const bgDir = path.join(projectDir, 'assets', 'bg');
    if (fs.existsSync(bgDir)) {
        const bgs = fs.readdirSync(bgDir).filter(isImg).sort();
        if (bgs[0]) return `/projects/${slug}/assets/bg/${encodeURIComponent(bgs[0])}`;
    }
    const assetsDir = path.join(projectDir, 'assets');
    if (fs.existsSync(assetsDir)) {
        const direct = fs.readdirSync(assetsDir).filter(isImg).sort();
        if (direct[0]) return `/projects/${slug}/assets/${encodeURIComponent(direct[0])}`;
    }
    return null;
}

function getProjectMeta(slug) {
    const projectDir = path.join(PROJECTS_DIR, slug);
    const metaPath = path.join(projectDir, 'project.json');
    if (!fs.existsSync(metaPath)) return null;
    try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        const renderFile = meta.renderPath || `renders/${slug}.mp4`;
        const absRender = path.join(ROOT_DIR, renderFile);
        const renderExists = fs.existsSync(absRender) && fs.statSync(absRender).size > 1024;
        const timelinePath = path.join(projectDir, 'timeline.json');
        let timeline = null;
        if (fs.existsSync(timelinePath)) {
            try { timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8')); } catch {}
        }
        return {
            ...meta,
            slug: meta.slug || slug,
            width: Number(meta.width) || 1920,
            height: Number(meta.height) || 1080,
            fps: Number(meta.fps) || 30,
            voice: meta.voice || 'Charon',
            ttsBucket: meta.ttsBucket || meta.bucket || DEFAULT_TTS_BUCKET,
            compositionPath: meta.compositionPath || `projects/${slug}/index.html`,
            ttsPath: meta.ttsPath || `projects/${slug}/script.tts`,
            renderPath: renderFile,
            renderUrl: `/${renderFile.replace(/\\/g, '/')}`,
            renderExists,
            thumbnailUrl: findProjectThumbnailUrl(projectDir, meta.slug || slug),
            totalDurationSec: timeline?.totalDurationSec || meta.durationSec || 0,
            sectionsCount: timeline?.scenes?.length || meta.sectionsCount || 0
        };
    } catch {
        return null;
    }
}

function listProjects() {
    if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });
    const entries = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true });
    const projects = [];
    for (const ent of entries) {
        if (!ent.isDirectory()) continue;
        const meta = getProjectMeta(ent.name);
        if (meta) projects.push(meta);
    }
    projects.sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.title.localeCompare(b.title, 'es'));
    const categories = Array.from(new Set(projects.map(p => p.category).filter(Boolean)));
    return { projects, categories };
}

/**
 * Construye (y opcionalmente pre-genera) el timeline audiovisual 1:1 desde un archivo .tts.
 */
async function buildProjectTimeline({
    docSlug,
    rawText,
    voice = 'Charon',
    style = DEFAULT_ACTING_STYLE,
    bucket = DEFAULT_TTS_BUCKET,
    fps = 30,
    tailPauseSec = 0.45,
    introPadSec = 0.2,
    generateMissing = false,
    delayMs = 600,
    syncCompositionPath = null,
    onProgress = null
}) {
    const { normalizeDocSlug, buildNarratorSteps } = getSharedTts();
    const normSlug = normalizeDocSlug(docSlug || 'demo');
    const cleanStyle = String(style || DEFAULT_ACTING_STYLE).trim();
    const resolvedBucket = resolveTtsBucket(bucket, voice);
    const effVoice = resolvedBucket.safeVoice;
    const effBucket = resolvedBucket.bucketId;
    const safeFps = Math.max(1, Math.min(120, Number(fps) || 30));
    const safeTailPause = Math.max(0, Number(tailPauseSec) || 0);
    const safeIntroPad = Math.max(0, Number(introPadSec) || 0);

    const steps = buildNarratorSteps(rawText || '', true);
    if (!steps.length) {
        throw new Error('El guion .tts no contiene secciones narrables validas');
    }

    const texts = steps.map(s => s.phoneticText);
    const status = await getNaturalCacheStatus({
        docSlug: normSlug,
        voice: effVoice,
        style: cleanStyle,
        bucket: effBucket,
        texts
    });

    const cachedSet = new Set(status.cachedIndices || []);
    const sceneResults = [];
    let cursorSec = safeIntroPad;
    const cacheDir = resolveNaturalAudioCacheDir();

    for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const isCached = cachedSet.has(i);
        let audioInfo = null;

        if (isCached || generateMissing) {
            let attempts = 0;
            while (attempts < 4) {
                attempts += 1;
                try {
                    audioInfo = await getOrGenerateNaturalTts({
                        text: step.phoneticText,
                        voice: effVoice,
                        style: cleanStyle,
                        bucket: effBucket,
                        docSlug: normSlug,
                        sectionIndex: i,
                        maxSubChunkChars: 1100,
                        subChunkTimeoutMs: 45000
                    });
                    if (typeof onProgress === 'function') {
                        onProgress({ index: i, total: steps.length, step, audioInfo });
                    }
                    if (!isCached && delayMs > 0 && i < steps.length - 1) {
                        await sleep(delayMs);
                    }
                    break;
                } catch (err) {
                    if (err?.isRpmLimit && attempts < 4) {
                        const waitMs = Math.min(Math.max((err.retryAfterMs || 35000) + 2500, 10000), 125000);
                        await sleep(waitMs);
                        continue;
                    }
                    throw err;
                }
            }
        }

        const slotMeta = buildNaturalSlotKeys({
            docSlug: normSlug,
            sectionIndex: i,
            voice: effVoice,
            style: cleanStyle,
            bucket: effBucket,
            text: step.phoneticText
        });

        const estimatedSec = Math.max(2.5, Number((step.phoneticText.length / 14.5).toFixed(2)));
        const audioDurationMs = audioInfo?.durationMs || (isCached ? status.durationsMs?.[i] : 0) || 0;
        const audioDurationSec = audioDurationMs > 0
            ? Number((audioDurationMs / 1000).toFixed(3))
            : estimatedSec;

        const sceneDurationSec = Number((audioDurationSec + safeTailPause).toFixed(3));
        const startSec = Number(cursorSec.toFixed(3));
        const endSec = Number((startSec + sceneDurationSec).toFixed(3));
        const startFrame = Math.round(startSec * safeFps);
        const durationFrames = Math.ceil(sceneDurationSec * safeFps);

        const preferredFile = audioInfo?.wavFileName && fs.existsSync(path.join(cacheDir, audioInfo.wavFileName))
            ? audioInfo.wavFileName
            : (audioInfo?.fileName || slotMeta.fileName);
        const mp3File = slotMeta.fileName;
        const wavFile = slotMeta.wavFileName;

        sceneResults.push({
            index: i,
            id: step.sceneAnchor || `scene_${String(i + 1).padStart(2, '0')}`,
            sceneAnchor: step.sceneAnchor || null,
            title: step.title,
            phoneticText: step.phoneticText,
            rawText: step.rawText,
            charCount: step.phoneticText.length,
            cached: Boolean(audioInfo),
            estimated: !audioInfo,
            contentHash: slotMeta.contentHash,
            usedModel: audioInfo?.usedModel || null,
            usedBucket: audioInfo?.usedBucket || effBucket,
            usedCategory: audioInfo?.usedCategory || resolvedBucket.category,
            audioDurationMs: audioDurationMs || Math.round(audioDurationSec * 1000),
            audioDurationSec,
            sceneDurationSec,
            startSec,
            endSec,
            startTimeMs: Math.round(startSec * 1000),
            durationMs: Math.round(sceneDurationSec * 1000),
            startFrame,
            durationFrames,
            audioRelPath: `audio_cache/${preferredFile}`,
            mp3RelPath: `audio_cache/${mp3File}`,
            wavRelPath: `audio_cache/${wavFile}`,
            audioUrl: `/audio_cache/${mp3File}`
        });

        cursorSec = endSec;
    }

    const totalDurationSec = Number(Math.max(cursorSec, 1).toFixed(3));
    const timeline = {
        docSlug: normSlug,
        voice: effVoice,
        ttsBucket: effBucket,
        ttsCategory: resolvedBucket.category,
        style: cleanStyle,
        fps: safeFps,
        introPadSec: safeIntroPad,
        tailPauseSec: safeTailPause,
        totalDurationSec,
        totalDurationMs: Math.round(totalDurationSec * 1000),
        totalFrames: Math.ceil(totalDurationSec * safeFps),
        allCached: sceneResults.every(s => s.cached),
        updatedAt: new Date().toISOString(),
        scenes: sceneResults
    };

    const projectOutDir = path.join(PROJECTS_DIR, normSlug);
    if (!fs.existsSync(projectOutDir)) fs.mkdirSync(projectOutDir, { recursive: true });
    fs.writeFileSync(path.join(projectOutDir, 'timeline.json'), JSON.stringify(timeline, null, 2));

    if (syncCompositionPath) {
        syncTimelineIntoCompositionHtml(syncCompositionPath, timeline);
    }

    return timeline;
}

/**
 * Inyecta de forma determinista el timeline y las pistas <audio> en el HTML de HyperFrames
 * calculando la ruta relativa correcta hacia audio_cache/ desde cualquier subcarpeta.
 */
function syncTimelineIntoCompositionHtml(htmlPath, timeline) {
    const absPath = path.isAbsolute(htmlPath) ? htmlPath : path.resolve(ROOT_DIR, htmlPath);
    if (!fs.existsSync(absPath)) return false;

    const htmlDir = path.dirname(absPath);
    let html = fs.readFileSync(absPath, 'utf8');

    html = html.replace(
        /(<div[^>]*\bid=["']root["'][^>]*\bdata-duration=["'])[^"']*(["'])/i,
        `$1${timeline.totalDurationSec}$2`
    );

    const audioLines = timeline.scenes
        .filter(sc => fs.existsSync(path.join(ROOT_DIR, sc.audioRelPath)))
        .map(sc => {
            const absAudio = path.join(ROOT_DIR, sc.audioRelPath);
            let relAudio = path.relative(htmlDir, absAudio).replace(/\\/g, '/');
            if (!relAudio.startsWith('.')) relAudio = './' + relAudio;
            return `      <audio id="tts-audio-${sc.index}" src="${relAudio}" data-start="${sc.startSec}" data-duration="${sc.audioDurationSec}" data-volume="1" data-track-index="1" preload="auto"></audio>`;
        });

    const audioBlock = [
        '<!-- TTS_AUDIO_TRACKS_START -->',
        ...audioLines,
        '      <!-- TTS_AUDIO_TRACKS_END -->'
    ].join('\n');

    if (/<!--\s*TTS_AUDIO_TRACKS_START\s*-->[\s\S]*?<!--\s*TTS_AUDIO_TRACKS_END\s*-->/i.test(html)) {
        html = html.replace(
            /<!--\s*TTS_AUDIO_TRACKS_START\s*-->[\s\S]*?<!--\s*TTS_AUDIO_TRACKS_END\s*-->/i,
            audioBlock
        );
    }

    const safeTimelineJson = JSON.stringify({
        docSlug: timeline.docSlug,
        fps: timeline.fps,
        totalDurationSec: timeline.totalDurationSec,
        scenes: timeline.scenes.map(s => ({
            index: s.index,
            id: s.id,
            sceneAnchor: s.sceneAnchor,
            title: s.title,
            startSec: s.startSec,
            endSec: s.endSec,
            audioDurationSec: s.audioDurationSec,
            sceneDurationSec: s.sceneDurationSec
        }))
    });

    const dataBlock = `<!-- TTS_TIMELINE_DATA_START -->\n    <script id="tts-timeline-data">\n      window.__TTS_TIMELINE__ = ${safeTimelineJson};\n    </script>\n    <!-- TTS_TIMELINE_DATA_END -->`;

    if (/<!--\s*TTS_TIMELINE_DATA_START\s*-->[\s\S]*?<!--\s*TTS_TIMELINE_DATA_END\s*-->/i.test(html)) {
        html = html.replace(
            /<!--\s*TTS_TIMELINE_DATA_START\s*-->[\s\S]*?<!--\s*TTS_TIMELINE_DATA_END\s*-->/i,
            dataBlock
        );
    }

    fs.writeFileSync(absPath, html, 'utf8');
    return true;
}

function listAvailableTtsScripts() {
    if (!fs.existsSync(SCRIPTS_TTS_DIR)) {
        fs.mkdirSync(SCRIPTS_TTS_DIR, { recursive: true });
    }
    const { normalizeDocSlug, parseTtsSections } = getSharedTts();
    const files = fs.readdirSync(SCRIPTS_TTS_DIR)
        .filter(f => f.toLowerCase().endsWith('.tts'))
        .sort();

    return files.map(file => {
        const fullPath = path.join(SCRIPTS_TTS_DIR, file);
        const rawText = fs.readFileSync(fullPath, 'utf8');
        const sections = parseTtsSections(rawText, false);
        const docSlug = normalizeDocSlug(file);
        return {
            file,
            docSlug,
            path: `scripts_tts/${file}`,
            sectionsCount: sections.length,
            charCount: rawText.length
        };
    });
}

module.exports = {
    ROOT_DIR,
    SCRIPTS_TTS_DIR,
    PROJECTS_DIR,
    RENDERS_DIR,
    getProjectMeta,
    listProjects,
    buildProjectTimeline,
    syncTimelineIntoCompositionHtml,
    listAvailableTtsScripts
};
