#!/usr/bin/env node
/**
 * MOTION GRAPHY - Pre-generador Ordenado de Audios Naturales (Charon · Google AI Studio)
 *
 * Uso:
 *   node scripts/pregenerate_natural_audios.js --tts scripts_tts/demo_hyperframes.tts
 *   node scripts/pregenerate_natural_audios.js --tts scripts_tts/demo_hyperframes.tts --analyze-only
 *   node scripts/pregenerate_natural_audios.js --tts scripts_tts/demo_hyperframes.tts --sync
 */

const fs = require('fs');
const path = require('path');
const {
    DEFAULT_ACTING_STYLE,
    getNaturalCacheStatus
} = require('../api/services/geminiNaturalTtsService');
const {
    ROOT_DIR,
    SCRIPTS_TTS_DIR,
    buildProjectTimeline
} = require('../api/services/timelineSyncService');
const { getSharedTts } = require('../api/lib/loadSharedTts');

function parseCliArgs(argv) {
    const args = {
        target: '',
        voice: 'Charon',
        style: DEFAULT_ACTING_STYLE,
        fps: 30,
        tailPauseSec: 0.45,
        analyzeOnly: false,
        sync: false,
        delayMs: 700
    };
    for (let i = 0; i < argv.length; i++) {
        const tok = argv[i];
        if ((tok === '--tts' || tok === '--path') && argv[i + 1]) args.target = argv[++i];
        else if (tok === '--voice' && argv[i + 1]) args.voice = argv[++i];
        else if (tok === '--style' && argv[i + 1]) args.style = argv[++i];
        else if (tok === '--fps' && argv[i + 1]) args.fps = Number(argv[++i]) || 30;
        else if (tok === '--tail' && argv[i + 1]) args.tailPauseSec = Number(argv[++i]) || 0.45;
        else if (tok === '--delay' && argv[i + 1]) args.delayMs = Math.max(0, Number(argv[++i]) || 0);
        else if (tok === '--analyze-only' || tok === '--dry-run') args.analyzeOnly = true;
        else if (tok === '--sync') args.sync = true;
        else if (!tok.startsWith('--') && !args.target) args.target = tok;
    }
    return args;
}

function collectTtsFiles(target) {
    if (!target) {
        if (!fs.existsSync(SCRIPTS_TTS_DIR)) return [];
        return fs.readdirSync(SCRIPTS_TTS_DIR)
            .filter(f => f.toLowerCase().endsWith('.tts'))
            .sort()
            .map(f => path.join(SCRIPTS_TTS_DIR, f));
    }
    const abs = path.isAbsolute(target) ? target : path.resolve(ROOT_DIR, target);
    if (!fs.existsSync(abs)) {
        throw new Error(`No existe la ruta: ${abs}`);
    }
    if (fs.statSync(abs).isDirectory()) {
        return fs.readdirSync(abs)
            .filter(f => f.toLowerCase().endsWith('.tts'))
            .sort()
            .map(f => path.join(abs, f));
    }
    return [abs];
}

async function main() {
    const opts = parseCliArgs(process.argv.slice(2));
    const files = collectTtsFiles(opts.target);
    if (!files.length) {
        console.log('No se encontraron archivos .tts en scripts_tts/.');
        return;
    }

    const { normalizeDocSlug, buildNarratorSteps } = getSharedTts();

    for (const filePath of files) {
        const rel = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
        const baseNoExt = path.basename(filePath, path.extname(filePath));
        const parentDir = path.dirname(filePath);
        const projJsonPath = path.join(parentDir, 'project.json');
        let projMeta = null;
        if (fs.existsSync(projJsonPath)) {
            try { projMeta = JSON.parse(fs.readFileSync(projJsonPath, 'utf8')); } catch {}
        }

        const rawSlug = projMeta?.slug
            || (baseNoExt.toLowerCase() === 'script' ? path.basename(parentDir) : path.basename(filePath));
        const docSlug = normalizeDocSlug(rawSlug);
        const effVoice = (opts.voice !== 'Charon' || !projMeta?.voice) ? opts.voice : projMeta.voice;
        const effStyle = (opts.style !== DEFAULT_ACTING_STYLE || !projMeta?.style) ? opts.style : projMeta.style;
        const effFps = projMeta?.fps || opts.fps;
        const effTail = projMeta?.tailPauseSec !== undefined ? Number(projMeta.tailPauseSec) : opts.tailPauseSec;
        const effIntro = projMeta?.introPadSec !== undefined ? Number(projMeta.introPadSec) : 0.2;

        const rawText = fs.readFileSync(filePath, 'utf8');
        const steps = buildNarratorSteps(rawText, true);
        const texts = steps.map(s => s.phoneticText);

        const status = await getNaturalCacheStatus({
            docSlug,
            voice: effVoice,
            style: effStyle,
            texts
        });

        console.log(`\n==================================================================`);
        console.log(`🎙️  ${rel} [slug=${docSlug}] (${effVoice} · ${status.cachedCount}/${status.totalRequired} en caché)`);
        console.log(`==================================================================`);
        steps.forEach((st, idx) => {
            const hit = (status.cachedIndices || []).includes(idx);
            const dur = status.durationsMs?.[idx] ? ` · ${(status.durationsMs[idx] / 1000).toFixed(2)}s` : '';
            console.log(`  [${String(idx + 1).padStart(2, '0')}/${String(steps.length).padStart(2, '0')}] ${hit ? '✅ caché' : '⏳ falta'} — ${st.title} (${st.phoneticText.length} car.${dur})`);
        });

        if (opts.analyzeOnly) continue;

        const targetCompPath = projMeta?.compositionPath
            ? path.join(ROOT_DIR, projMeta.compositionPath)
            : (fs.existsSync(path.join(parentDir, 'index.html')) ? path.join(parentDir, 'index.html') : path.join(ROOT_DIR, 'index.html'));

        const timeline = await buildProjectTimeline({
            docSlug,
            rawText,
            voice: effVoice,
            style: effStyle,
            fps: effFps,
            tailPauseSec: effTail,
            introPadSec: effIntro,
            generateMissing: true,
            delayMs: opts.delayMs,
            syncCompositionPath: opts.sync ? targetCompPath : null,
            onProgress: ({ index, total, step, audioInfo }) => {
                const tag = audioInfo.cacheHit ? 'CACHE' : `NEW (${audioInfo.usedModel})`;
                console.log(`  🔊 [${index + 1}/${total}] ${step.title} -> ${(audioInfo.durationMs / 1000).toFixed(2)}s [${tag}]`);
            }
        });

        // Copiar WAVs definitivos a projects/<slug>/assets/voice/voice_XX.wav
        const voiceOutDir = path.join(ROOT_DIR, 'projects', timeline.docSlug, 'assets', 'voice');
        fs.mkdirSync(voiceOutDir, { recursive: true });
        for (const sc of timeline.scenes || []) {
            if (!sc.wavRelPath) continue;
            const srcWav = path.join(ROOT_DIR, sc.wavRelPath);
            if (fs.existsSync(srcWav)) {
                const n = String(sc.index + 1).padStart(2, '0');
                fs.copyFileSync(srcWav, path.join(voiceOutDir, `voice_${n}.wav`));
            }
        }

        console.log(`\n🏁 Timeline listo: ${timeline.totalDurationSec}s (${timeline.totalFrames} frames @ ${timeline.fps}fps)`);
        console.log(`📄 Guardado: projects/${timeline.docSlug}/timeline.json + assets/voice/voice_01..${String((timeline.scenes || []).length).padStart(2, '0')}.wav`);
    }
}

main().catch(err => {
    console.error('❌ Error fatal:', err?.message || err);
    process.exit(1);
});
