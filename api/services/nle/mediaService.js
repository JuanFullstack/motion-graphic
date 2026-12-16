const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { ROOT_DIR, PROJECTS_DIR } = require('../timelineSyncService');
const { sanitizeSlug } = require('./nleStore');

const FFMPEG_WINGET = 'C:\\Users\\Juan\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin\\ffmpeg.exe';
const FFPROBE_WINGET = FFMPEG_WINGET.replace(/ffmpeg\.exe$/i, 'ffprobe.exe');

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const AUDIO_EXTS = new Set(['.wav', '.mp3', '.ogg', '.m4a', '.aac', '.flac']);

function resolveBinary(winGetPath, fallbackName) {
    if (process.platform === 'win32' && fs.existsSync(winGetPath)) return winGetPath;
    return fallbackName;
}

function getFfmpegBin() {
    return resolveBinary(FFMPEG_WINGET, 'ffmpeg');
}

function getFfprobeBin() {
    return resolveBinary(FFPROBE_WINGET, 'ffprobe');
}

function execBin(bin, args, opts = {}) {
    return new Promise((resolve, reject) => {
        execFile(bin, args, { maxBuffer: 1024 * 1024 * 16, ...opts }, (err, stdout, stderr) => {
            if (err) {
                const e = new Error(stderr || err.message);
                e.stderr = stderr;
                return reject(e);
            }
            resolve({ stdout, stderr });
        });
    });
}

function classifyMediaExt(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (VIDEO_EXTS.has(ext)) return 'video';
    if (IMAGE_EXTS.has(ext)) return 'image';
    if (AUDIO_EXTS.has(ext)) return 'audio';
    return null;
}

async function probeMediaFile(absPath) {
    const type = classifyMediaExt(absPath);
    if (!type || !fs.existsSync(absPath)) return null;
    if (type === 'image') {
        return { type: 'image', durationSec: 5, width: 1280, height: 720, hasAudio: false };
    }
    try {
        const { stdout } = await execBin(getFfprobeBin(), [
            '-v', 'error',
            '-show_entries', 'format=duration:stream=codec_type,width,height,r_frame_rate',
            '-of', 'json',
            absPath
        ]);
        const data = JSON.parse(stdout || '{}');
        const streams = Array.isArray(data.streams) ? data.streams : [];
        const vStream = streams.find(s => s.codec_type === 'video');
        const aStream = streams.find(s => s.codec_type === 'audio');
        const durationSec = Math.max(0.1, Number(data?.format?.duration) || (type === 'video' ? 5 : 3));
        return {
            type,
            durationSec: Number(durationSec.toFixed(3)),
            width: Number(vStream?.width) || 0,
            height: Number(vStream?.height) || 0,
            hasAudio: Boolean(aStream)
        };
    } catch {
        return { type, durationSec: 5, width: 0, height: 0, hasAudio: type === 'audio' };
    }
}

async function generateWaveformPeaks(absPath, outJsonPath, bucketCount = 120) {
    if (fs.existsSync(outJsonPath)) {
        try { return JSON.parse(fs.readFileSync(outJsonPath, 'utf8')); } catch {}
    }
    fs.mkdirSync(path.dirname(outJsonPath), { recursive: true });
    return new Promise(resolve => {
        const proc = execFile(
            getFfmpegBin(),
            ['-v', 'error', '-i', absPath, '-ac', '1', '-ar', '4000', '-f', 's16le', 'pipe:1'],
            { encoding: 'buffer', maxBuffer: 1024 * 1024 * 64 },
            (err, stdout) => {
                if (err || !stdout || stdout.length < 4) {
                    return resolve({ peaks: [] });
                }
                const sampleCount = Math.floor(stdout.length / 2);
                const step = Math.max(1, Math.floor(sampleCount / bucketCount));
                const peaks = [];
                for (let i = 0; i < bucketCount; i++) {
                    const start = i * step;
                    if (start >= sampleCount) break;
                    const end = Math.min(sampleCount, start + step);
                    let maxVal = 0;
                    for (let s = start; s < end; s += Math.max(1, Math.floor(step / 32))) {
                        const v = Math.abs(stdout.readInt16LE(s * 2)) / 32768;
                        if (v > maxVal) maxVal = v;
                    }
                    peaks.push(Number(maxVal.toFixed(3)));
                }
                const payload = { peaks };
                try { fs.writeFileSync(outJsonPath, JSON.stringify(payload)); } catch {}
                resolve(payload);
            }
        );
        proc.on('error', () => resolve({ peaks: [] }));
    });
}

async function ensureVideoProxy(absPath, proxyAbsPath) {
    if (fs.existsSync(proxyAbsPath)) return true;
    fs.mkdirSync(path.dirname(proxyAbsPath), { recursive: true });
    try {
        await execBin(getFfmpegBin(), [
            '-y', '-v', 'error', '-threads', '4',
            '-i', absPath,
            '-vf', 'scale=-2:540',
            '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-g', '12',
            '-c:a', 'aac', '-b:a', '96k',
            '-movflags', '+faststart',
            proxyAbsPath
        ]);
        return fs.existsSync(proxyAbsPath);
    } catch {
        return false;
    }
}

function walkAssets(dir, baseDir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.')) continue; // skip .proxies
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walkAssets(full, baseDir, out);
        } else {
            const type = classifyMediaExt(full);
            if (!type) continue;
            const relInside = path.relative(baseDir, full).replace(/\\/g, '/');
            out.push({ absPath: full, relInside, name: entry.name, type, size: fs.statSync(full).size });
        }
    }
    return out;
}

async function listProjectMedia(rawSlug) {
    const slug = sanitizeSlug(rawSlug);
    const assetsDir = path.join(PROJECTS_DIR, slug, 'assets');
    const proxiesDir = path.join(assetsDir, '.proxies');
    const files = walkAssets(assetsDir, assetsDir);

    const items = [];
    for (const f of files) {
        const relPath = `projects/${slug}/assets/${f.relInside}`;
        const safeKey = f.relInside.replace(/[^a-zA-Z0-9._-]+/g, '_');
        const proxyName = `${safeKey}.proxy.mp4`;
        const peaksName = `${safeKey}.peaks.json`;
        const hasProxy = fs.existsSync(path.join(proxiesDir, proxyName));
        const hasPeaks = fs.existsSync(path.join(proxiesDir, peaksName));
        const metaPath = path.join(proxiesDir, `${safeKey}.meta.json`);
        let probe = null;
        if (fs.existsSync(metaPath)) {
            try { probe = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch {}
        }
        if (!probe) {
            probe = await probeMediaFile(f.absPath);
            try {
                fs.mkdirSync(proxiesDir, { recursive: true });
                fs.writeFileSync(metaPath, JSON.stringify(probe));
            } catch {}
        }
        items.push({
            id: safeKey,
            name: f.name,
            relPath,
            url: `/${relPath}`,
            proxyUrl: hasProxy ? `/projects/${slug}/assets/.proxies/${proxyName}` : null,
            peaksUrl: hasPeaks ? `/projects/${slug}/assets/.proxies/${peaksName}` : null,
            type: f.type,
            size: f.size,
            durationSec: probe?.durationSec || 5,
            width: probe?.width || 0,
            height: probe?.height || 0,
            hasAudio: Boolean(probe?.hasAudio)
        });
    }

    // Also expose studio built-in SFX from sounds/
    const soundsDir = path.join(ROOT_DIR, 'sounds');
    const studioSfx = [];
    if (fs.existsSync(soundsDir)) {
        for (const f of fs.readdirSync(soundsDir)) {
            if (!AUDIO_EXTS.has(path.extname(f).toLowerCase())) continue;
            studioSfx.push({
                id: `studio_sfx_${f}`,
                name: f,
                relPath: `sounds/${f}`,
                url: `/sounds/${f}`,
                type: 'audio',
                source: 'studio_sfx',
                durationSec: 1.5
            });
        }
    }

    return { slug, media: items, studioSfx };
}

async function saveUploadedMedia(rawSlug, filename, buffer) {
    const slug = sanitizeSlug(rawSlug);
    const cleanName = path.basename(String(filename || 'media.bin')).replace(/[^a-zA-Z0-9._-]+/g, '_');
    const type = classifyMediaExt(cleanName);
    if (!type) throw new Error(`Formato no soportado: ${cleanName}`);

    const subDir = type === 'video' ? 'video' : (type === 'audio' ? 'audio' : 'images');
    const targetDir = path.join(PROJECTS_DIR, slug, 'assets', subDir);
    fs.mkdirSync(targetDir, { recursive: true });
    const absPath = path.join(targetDir, cleanName);
    fs.writeFileSync(absPath, buffer);

    const relInside = `${subDir}/${cleanName}`;
    const safeKey = relInside.replace(/[^a-zA-Z0-9._-]+/g, '_');
    const proxiesDir = path.join(PROJECTS_DIR, slug, 'assets', '.proxies');
    const probe = await probeMediaFile(absPath);

    let proxyUrl = null;
    let peaksUrl = null;
    if (type === 'video') {
        const ok = await ensureVideoProxy(absPath, path.join(proxiesDir, `${safeKey}.proxy.mp4`));
        if (ok) proxyUrl = `/projects/${slug}/assets/.proxies/${safeKey}.proxy.mp4`;
    }
    if (type === 'audio' || (type === 'video' && probe?.hasAudio)) {
        await generateWaveformPeaks(absPath, path.join(proxiesDir, `${safeKey}.peaks.json`));
        peaksUrl = `/projects/${slug}/assets/.proxies/${safeKey}.peaks.json`;
    }
    try {
        fs.mkdirSync(proxiesDir, { recursive: true });
        fs.writeFileSync(path.join(proxiesDir, `${safeKey}.meta.json`), JSON.stringify(probe));
    } catch {}

    return {
        id: safeKey,
        name: cleanName,
        relPath: `projects/${slug}/assets/${relInside}`,
        url: `/projects/${slug}/assets/${relInside}`,
        proxyUrl,
        peaksUrl,
        type,
        size: buffer.length,
        durationSec: probe?.durationSec || 5,
        width: probe?.width || 0,
        height: probe?.height || 0,
        hasAudio: Boolean(probe?.hasAudio)
    };
}

module.exports = {
    getFfmpegBin,
    getFfprobeBin,
    execBin,
    classifyMediaExt,
    probeMediaFile,
    generateWaveformPeaks,
    ensureVideoProxy,
    listProjectMedia,
    saveUploadedMedia
};
