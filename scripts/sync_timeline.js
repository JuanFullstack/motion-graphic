#!/usr/bin/env node
/**
 * Sincroniza un archivo .tts con el timeline de HyperFrames (index.html)
 * generando los audios faltantes con Charon si se pasa --generate.
 *
 * Uso:
 *   node scripts/sync_timeline.js --tts projects/redes_fibra_optica/script.tts --composition projects/redes_fibra_optica/index.html --generate
 */

const fs = require('fs');
const path = require('path');
const { ROOT_DIR, buildProjectTimeline } = require('../api/services/timelineSyncService');
const { DEFAULT_ACTING_STYLE } = require('../api/services/geminiNaturalTtsService');

function parseArgs(argv) {
    const out = {
        tts: 'scripts_tts/demo_hyperframes.tts',
        composition: 'index.html',
        slug: '',
        voice: 'Charon',
        style: DEFAULT_ACTING_STYLE,
        fps: 30,
        tail: 0.45,
        generate: false
    };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--tts' && argv[i + 1]) out.tts = argv[++i];
        else if (a === '--composition' && argv[i + 1]) out.composition = argv[++i];
        else if (a === '--slug' && argv[i + 1]) out.slug = argv[++i];
        else if (a === '--voice' && argv[i + 1]) out.voice = argv[++i];
        else if (a === '--fps' && argv[i + 1]) out.fps = Number(argv[++i]) || 30;
        else if (a === '--tail' && argv[i + 1]) out.tail = Number(argv[++i]) || 0.45;
        else if (a === '--generate') out.generate = true;
    }
    return out;
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const ttsPath = path.isAbsolute(args.tts) ? args.tts : path.resolve(ROOT_DIR, args.tts);
    if (!fs.existsSync(ttsPath)) {
        throw new Error(`No existe ${ttsPath}`);
    }
    const baseName = path.basename(ttsPath, path.extname(ttsPath));
    const resolvedSlug = args.slug || (baseName.toLowerCase() === 'script' ? path.basename(path.dirname(ttsPath)) : path.basename(ttsPath));

    let projMeta = null;
    const projJsonPath = path.join(path.dirname(ttsPath), 'project.json');
    if (fs.existsSync(projJsonPath)) {
        try { projMeta = JSON.parse(fs.readFileSync(projJsonPath, 'utf8')); } catch {}
    }

    const rawText = fs.readFileSync(ttsPath, 'utf8');
    const timeline = await buildProjectTimeline({
        docSlug: resolvedSlug,
        rawText,
        voice: args.voice !== 'Charon' ? args.voice : (projMeta?.voice || args.voice),
        style: projMeta?.style || args.style,
        fps: projMeta?.fps || args.fps,
        tailPauseSec: projMeta?.tailPauseSec ?? args.tail,
        introPadSec: projMeta?.introPadSec ?? 0.1,
        generateMissing: args.generate,
        syncCompositionPath: path.resolve(ROOT_DIR, args.composition),
        onProgress: ({ index, total, step, audioInfo }) => {
            console.log(`  [${resolvedSlug} ${index + 1}/${total}] ${step.title} -> ${audioInfo.durationSec}s (${audioInfo.usedModel})`);
        }
    });

    console.log(`✅ Sincronizado ${args.composition} (${resolvedSlug}): ${timeline.scenes.length} escenas, ${timeline.totalDurationSec}s totales.`);
}

main().catch(err => {
    console.error('❌ Error en sync_timeline:', err?.message || err);
    process.exit(1);
});
