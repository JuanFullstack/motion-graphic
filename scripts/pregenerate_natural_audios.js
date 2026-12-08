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
        const docSlug = normalizeDocSlug(path.basename(filePath));
        const rawText = fs.readFileSync(filePath, 'utf8');
        const steps = buildNarratorSteps(rawText, true);
        const texts = steps.map(s => s.phoneticText);

        const status = await getNaturalCacheStatus({
            docSlug,
            voice: opts.voice,
            style: opts.style,
            texts
        });

        console.log(`\n==================================================================`);
        console.log(`🎙️  ${rel} (${opts.voice} · ${status.cachedCount}/${status.totalRequired} en caché)`);
        console.log(`==================================================================`);
        steps.forEach((st, idx) => {
            const hit = (status.cachedIndices || []).includes(idx);
            const dur = status.durationsMs?.[idx] ? ` · ${(status.durationsMs[idx] / 1000).toFixed(2)}s` : '';
            console.log(`  [${String(idx + 1).padStart(2, '0')}/${String(steps.length).padStart(2, '0')}] ${hit ? '✅ caché' : '⏳ falta'} — ${st.title} (${st.phoneticText.length} car.${dur})`);
        });

        if (opts.analyzeOnly) continue;

        const timeline = await buildProjectTimeline({
            docSlug,
            rawText,
            voice: opts.voice,
            style: opts.style,
            fps: opts.fps,
            tailPauseSec: opts.tailPauseSec,
            generateMissing: true,
            delayMs: opts.delayMs,
            syncCompositionPath: opts.sync ? path.join(ROOT_DIR, 'index.html') : null,
            onProgress: ({ index, total, step, audioInfo }) => {
                const tag = audioInfo.cacheHit ? 'CACHE' : `NEW (${audioInfo.usedModel})`;
                console.log(`  🔊 [${index + 1}/${total}] ${step.title} -> ${(audioInfo.durationMs / 1000).toFixed(2)}s [${tag}]`);
            }
        });

        console.log(`\n🏁 Timeline listo: ${timeline.totalDurationSec}s (${timeline.totalFrames} frames @ ${timeline.fps}fps)`);
        console.log(`📄 Guardado: projects/${timeline.docSlug}/timeline.json`);
    }
}

main().catch(err => {
    console.error('❌ Error fatal:', err?.message || err);
    process.exit(1);
});
