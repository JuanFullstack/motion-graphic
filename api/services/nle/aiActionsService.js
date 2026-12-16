const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { ROOT_DIR, PROJECTS_DIR } = require('../timelineSyncService');
const { runCommandAsync } = require('../../lib/runCommand');
const { sanitizeSlug } = require('./nleStore');
const { getFfmpegBin, probeMediaFile } = require('./mediaService');

function resolvePythonBin() {
    const venvPy = path.join(ROOT_DIR, '.venv', 'Scripts', 'python.exe');
    return fs.existsSync(venvPy) ? venvPy : 'python';
}

function resolveProjectFile(relPath) {
    const clean = String(relPath || '').replace(/^\/+/, '').replace(/\.\./g, '');
    const abs = path.resolve(ROOT_DIR, clean);
    if (!abs.toLowerCase().startsWith(ROOT_DIR.toLowerCase()) || !fs.existsSync(abs)) {
        throw new Error(`Archivo no encontrado: ${relPath}`);
    }
    return abs;
}

async function runRemoveBg(slug, relPath) {
    const inAbs = resolveProjectFile(relPath);
    const outName = `${path.basename(inAbs, path.extname(inAbs))}_nobg.png`;
    const outDir = path.join(PROJECTS_DIR, slug, 'assets', 'images');
    fs.mkdirSync(outDir, { recursive: true });
    const outAbs = path.join(outDir, outName);
    await runCommandAsync(resolvePythonBin(), [path.join('scripts', 'remove_bg_ai.py'), inAbs, outAbs], ROOT_DIR);
    const newRel = `projects/${slug}/assets/images/${outName}`;
    return { ok: true, newRelPath: newRel, newClipSrc: `/${newRel}`, message: `Fondo eliminado con IA: ${outName}` };
}

async function runChromaKey(slug, relPath) {
    const inAbs = resolveProjectFile(relPath);
    const outName = `${path.basename(inAbs, path.extname(inAbs))}_chroma.png`;
    const outDir = path.join(PROJECTS_DIR, slug, 'assets', 'images');
    fs.mkdirSync(outDir, { recursive: true });
    const outAbs = path.join(outDir, outName);
    await runCommandAsync(resolvePythonBin(), [path.join('scripts', 'remove_greenscreen.py'), inAbs, outAbs], ROOT_DIR);
    const newRel = `projects/${slug}/assets/images/${outName}`;
    return { ok: true, newRelPath: newRel, newClipSrc: `/${newRel}`, message: `Chroma Key aplicado: ${outName}` };
}

async function runCutSilences(relPath) {
    const inAbs = resolveProjectFile(relPath);
    const probe = await probeMediaFile(inAbs);
    const totalDur = Number(probe?.durationSec) || 10;

    const stderr = await new Promise((resolve, reject) => {
        execFile(
            getFfmpegBin(),
            ['-i', inAbs, '-af', 'silencedetect=noise=-32dB:d=0.45', '-f', 'null', '-'],
            { maxBuffer: 1024 * 1024 * 16 },
            (err, _out, errStr) => {
                if (err && !errStr) return reject(err);
                resolve(errStr || '');
            }
        );
    });

    const silences = [];
    let curStart = null;
    for (const line of stderr.split(/\r?\n/)) {
        const ms = line.match(/silence_start:\s*([\d.]+)/);
        if (ms) curStart = Number(ms[1]);
        const me = line.match(/silence_end:\s*([\d.]+)/);
        if (me && curStart !== null) {
            silences.push({ start: curStart, end: Number(me[1]) });
            curStart = null;
        }
    }
    if (curStart !== null) silences.push({ start: curStart, end: totalDur });

    const keepSegments = [];
    let cursor = 0;
    const pad = 0.08;
    for (const s of silences) {
        const segEnd = Math.min(totalDur, s.start + pad);
        if (segEnd - cursor > 0.18) {
            keepSegments.push({ start: Number(cursor.toFixed(3)), end: Number(segEnd.toFixed(3)) });
        }
        cursor = Math.max(cursor, s.end - pad);
    }
    if (totalDur - cursor > 0.18) {
        keepSegments.push({ start: Number(cursor.toFixed(3)), end: Number(totalDur.toFixed(3)) });
    }

    return {
        ok: true,
        silencesFound: silences.length,
        keepSegments,
        message: silences.length
            ? `Se eliminaron ${silences.length} silencios → ${keepSegments.length} cortes limpios en el timeline.`
            : 'No se detectaron silencios largos (>0.45s).'
    };
}

async function runAutoSubtitles(relPath, clipStartSec = 0) {
    const inAbs = resolveProjectFile(relPath);
    const pyScript = `
import json, sys
from faster_whisper import WhisperModel
model = WhisperModel("small", device="cpu", compute_type="int8")
segs, _ = model.transcribe(sys.argv[1], language="es", word_timestamps=False)
out = [{"start": round(s.start, 3), "end": round(s.end, 3), "text": s.text.strip()} for s in segs if s.text.strip()]
print(json.dumps(out, ensure_ascii=False))
`.trim();

    const { stdout } = await runCommandAsync(resolvePythonBin(), ['-c', pyScript, inAbs], ROOT_DIR);
    const lines = String(stdout || '').trim().split(/\r?\n/);
    const segments = JSON.parse(lines[lines.length - 1] || '[]');
    const baseOffset = Number(clipStartSec) || 0;

    const subtitleClips = segments.map((s, i) => ({
        id: `sub_${Date.now()}_${i}`,
        trackId: 'trk_txt',
        type: 'text',
        name: `Sub ${i + 1}`,
        text: s.text,
        fontSize: 34,
        textColor: '#ffffff',
        bgColor: 'rgba(15, 23, 42, 0.82)',
        startSec: Number((baseOffset + s.start).toFixed(3)),
        durationSec: Math.max(0.4, Number((s.end - s.start).toFixed(3))),
        transform: { x: 0, y: 245, scale: 1, rotation: 0, opacity: 1, anchorX: 50, anchorY: 50 },
        effects: { blur: 0, brightness: 100, contrast: 100, saturate: 100, blendMode: 'normal' },
        keyframes: {},
        transitionIn: { type: 'crossfade', durationSec: 0.12 },
        transitionOut: { type: 'crossfade', durationSec: 0.12 }
    }));

    return {
        ok: true,
        subtitleClips,
        message: `Whisper generó ${subtitleClips.length} subtítulos editables en la pista de Texto.`
    };
}

async function executeNleAiAction(rawSlug, action, payload = {}) {
    const slug = sanitizeSlug(rawSlug);
    if (!slug) throw new Error('slug inválido');
    if (action === 'remove-bg') return runRemoveBg(slug, payload.relPath);
    if (action === 'chroma-key') return runChromaKey(slug, payload.relPath);
    if (action === 'cut-silences') return runCutSilences(payload.relPath);
    if (action === 'auto-subtitles') return runAutoSubtitles(payload.relPath, payload.startSec);
    throw new Error(`Acción IA desconocida: ${action}`);
}

module.exports = { executeNleAiAction };
