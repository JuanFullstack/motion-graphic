const fs = require('fs');
const path = require('path');
const { PROJECTS_DIR } = require('../timelineSyncService');
const { sanitizeSlug } = require('./nleStore');
const { probeMediaFile, generateWaveformPeaks } = require('./mediaService');

const AUDIO_STUDIO_DIR = process.env.AUDIO_STUDIO_DIR || 'D:\\1\\AUDIO STUDIO';
const AUDIO_STUDIO_URL = process.env.AUDIO_STUDIO_URL || 'http://localhost:3200/player/';
const AUDIO_EXTS = new Set(['.wav', '.mp3', '.ogg', '.m4a', '.flac']);

function safeResolveAudioStudioPath(relPath) {
    const cleanRel = String(relPath || '').replace(/^[/\\]+/, '').replace(/\.\./g, '');
    const full = path.resolve(AUDIO_STUDIO_DIR, cleanRel);
    const rootNorm = path.resolve(AUDIO_STUDIO_DIR);
    if (!full.toLowerCase().startsWith(rootNorm.toLowerCase())) {
        throw new Error('Ruta fuera de AUDIO STUDIO');
    }
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
        throw new Error('Archivo no encontrado en AUDIO STUDIO');
    }
    return full;
}

function scanAudioDir(dir, category, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === '_smoke_test') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            scanAudioDir(full, category, out);
        } else if (AUDIO_EXTS.has(path.extname(entry.name).toLowerCase())) {
            const rel = path.relative(AUDIO_STUDIO_DIR, full).replace(/\\/g, '/');
            const stat = fs.statSync(full);
            out.push({
                name: entry.name,
                category,
                folder: path.basename(path.dirname(full)),
                relPath: rel,
                sizeBytes: stat.size,
                streamUrl: `/api/nle/audio-studio/stream?rel=${encodeURIComponent(rel)}`
            });
        }
    }
    return out;
}

async function checkAudioStudioOnline() {
    try {
        const res = await fetch('http://127.0.0.1:3200/', { signal: AbortSignal.timeout(800) });
        return res.ok || res.status === 302 || res.status === 301;
    } catch {
        return false;
    }
}

async function getAudioStudioCatalog() {
    const exists = fs.existsSync(AUDIO_STUDIO_DIR);
    const online = await checkAudioStudioOnline();
    if (!exists) {
        return {
            available: false,
            online,
            studioDir: AUDIO_STUDIO_DIR,
            studioUrl: AUDIO_STUDIO_URL,
            masters: [],
            beds: [],
            sfx: []
        };
    }

    const masters = scanAudioDir(path.join(AUDIO_STUDIO_DIR, 'stories'), 'master')
        .sort((a, b) => a.relPath.localeCompare(b.relPath));
    const beds = scanAudioDir(path.join(AUDIO_STUDIO_DIR, 'assets', 'beds'), 'bed')
        .sort((a, b) => a.name.localeCompare(b.name));
    const sfx = scanAudioDir(path.join(AUDIO_STUDIO_DIR, 'assets', 'sfx'), 'sfx')
        .sort((a, b) => a.name.localeCompare(b.name));

    return {
        available: true,
        online,
        studioDir: AUDIO_STUDIO_DIR,
        studioUrl: AUDIO_STUDIO_URL,
        masters,
        beds,
        sfx
    };
}

async function importFromAudioStudio(rawSlug, relPath) {
    const slug = sanitizeSlug(rawSlug);
    const srcAbs = safeResolveAudioStudioPath(relPath);
    const baseName = path.basename(srcAbs).replace(/[^a-zA-Z0-9._-]+/g, '_');
    const destDir = path.join(PROJECTS_DIR, slug, 'assets', 'audio_studio');
    fs.mkdirSync(destDir, { recursive: true });
    const destAbs = path.join(destDir, baseName);
    fs.copyFileSync(srcAbs, destAbs);

    const relInside = `audio_studio/${baseName}`;
    const safeKey = relInside.replace(/[^a-zA-Z0-9._-]+/g, '_');
    const proxiesDir = path.join(PROJECTS_DIR, slug, 'assets', '.proxies');
    const probe = await probeMediaFile(destAbs);
    await generateWaveformPeaks(destAbs, path.join(proxiesDir, `${safeKey}.peaks.json`));

    return {
        id: safeKey,
        name: baseName,
        relPath: `projects/${slug}/assets/${relInside}`,
        url: `/projects/${slug}/assets/${relInside}`,
        peaksUrl: `/projects/${slug}/assets/.proxies/${safeKey}.peaks.json`,
        type: 'audio',
        source: 'audio_studio',
        durationSec: probe?.durationSec || 5,
        hasAudio: true
    };
}

module.exports = {
    AUDIO_STUDIO_DIR,
    AUDIO_STUDIO_URL,
    safeResolveAudioStudioPath,
    getAudioStudioCatalog,
    importFromAudioStudio
};
