const fs = require('fs');
const path = require('path');
const { ROOT_DIR, PROJECTS_DIR, getProjectMeta } = require('../timelineSyncService');

function sanitizeSlug(raw) {
    return String(raw || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function getNleFilePath(slug) {
    return path.join(PROJECTS_DIR, sanitizeSlug(slug), 'nle.json');
}

function createDefaultNleDocument(slug, meta = {}) {
    const width = Number(meta.width) || 1280;
    const height = Number(meta.height) || 720;
    const fps = Number(meta.fps) || 24;
    return {
        version: 1,
        slug,
        title: meta.title || slug,
        width,
        height,
        fps,
        background: '#050811',
        durationSec: Number(meta.durationSec) || 20,
        tracks: [
            { id: 'trk_adj', name: 'Ajuste / Color', type: 'adjustment', muted: false, locked: false, visible: true },
            { id: 'trk_txt', name: 'Textos / Títulos', type: 'text', muted: false, locked: false, visible: true },
            { id: 'trk_v2', name: 'Video 2 / Overlay', type: 'video', muted: false, locked: false, visible: true },
            { id: 'trk_v1', name: 'Video 1 (Base)', type: 'video', muted: false, locked: false, visible: true },
            { id: 'trk_a1', name: 'Audio 1 (Voz)', type: 'audio', muted: false, locked: false, visible: true, volume: 1.0 },
            { id: 'trk_a2', name: 'Audio 2 (Música / SFX)', type: 'audio', muted: false, locked: false, visible: true, volume: 0.75, ducking: false }
        ],
        clips: [],
        updatedAt: new Date().toISOString()
    };
}

function loadNleProject(rawSlug) {
    const slug = sanitizeSlug(rawSlug);
    if (!slug) throw new Error('slug inválido');
    const projDir = path.join(PROJECTS_DIR, slug);
    if (!fs.existsSync(projDir)) {
        throw new Error(`Proyecto no encontrado: ${slug}`);
    }
    const meta = getProjectMeta(slug) || { slug, title: slug, width: 1280, height: 720, fps: 24 };
    const nlePath = getNleFilePath(slug);
    if (fs.existsSync(nlePath)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(nlePath, 'utf8'));
            if (parsed && Array.isArray(parsed.tracks) && Array.isArray(parsed.clips)) {
                return { project: meta, nle: parsed, isNew: false };
            }
        } catch {}
    }

    const doc = createDefaultNleDocument(slug, meta);
    // Auto-seed existing voice clips from timeline.json if available
    const tlPath = path.join(projDir, 'timeline.json');
    if (fs.existsSync(tlPath)) {
        try {
            const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
            if (Array.isArray(tl?.scenes)) {
                let maxEnd = 10;
                tl.scenes.forEach((sc, idx) => {
                    const n = String(idx + 1).padStart(2, '0');
                    const relVoice = `projects/${slug}/assets/voice/voice_${n}.wav`;
                    if (fs.existsSync(path.join(ROOT_DIR, relVoice))) {
                        const startSec = Number(sc.startSec) || 0;
                        const durSec = Number(sc.audioDurationSec || sc.sceneDurationSec) || 4;
                        doc.clips.push({
                            id: `clip_voice_${n}`,
                            trackId: 'trk_a1',
                            type: 'audio',
                            name: sc.title || `Voz ${n}`,
                            src: `/${relVoice}`,
                            relPath: relVoice,
                            startSec,
                            durationSec: durSec,
                            sourceDurationSec: durSec,
                            trimInSec: 0,
                            speed: 1,
                            volume: 1,
                            fadeInSec: 0.05,
                            fadeOutSec: 0.08
                        });
                        maxEnd = Math.max(maxEnd, startSec + durSec + 1);
                    }
                });
                doc.durationSec = Math.max(doc.durationSec, Number(tl.totalDurationSec) || maxEnd);
            }
        } catch {}
    }
    return { project: meta, nle: doc, isNew: true };
}

function saveNleProject(rawSlug, nlePayload) {
    const slug = sanitizeSlug(rawSlug);
    if (!slug) throw new Error('slug inválido');
    const projDir = path.join(PROJECTS_DIR, slug);
    if (!fs.existsSync(projDir)) fs.mkdirSync(projDir, { recursive: true });
    const clean = {
        ...nlePayload,
        version: 1,
        slug,
        updatedAt: new Date().toISOString()
    };
    const nlePath = getNleFilePath(slug);
    fs.writeFileSync(nlePath, JSON.stringify(clean, null, 2), 'utf8');
    return clean;
}

function createBlankNleProject({ slug, title, width = 1280, height = 720, fps = 24 }) {
    const safeSlug = sanitizeSlug(slug || title || `video_${Date.now()}`);
    if (!safeSlug) throw new Error('Nombre de proyecto inválido');
    const projDir = path.join(PROJECTS_DIR, safeSlug);
    fs.mkdirSync(path.join(projDir, 'assets'), { recursive: true });

    const projectJsonPath = path.join(projDir, 'project.json');
    if (!fs.existsSync(projectJsonPath)) {
        const meta = {
            slug: safeSlug,
            title: String(title || safeSlug).trim(),
            category: 'Editor NLE · Video',
            description: 'Proyecto creado en Motion Graphy NLE Editor.',
            width: Number(width) || 1280,
            height: Number(height) || 720,
            fps: Number(fps) || 24,
            mode: 'nle',
            renderPath: `renders/${safeSlug}.mp4`
        };
        fs.writeFileSync(projectJsonPath, JSON.stringify(meta, null, 2), 'utf8');
    }

    const doc = createDefaultNleDocument(safeSlug, { title: title || safeSlug, width, height, fps });
    saveNleProject(safeSlug, doc);
    return { slug: safeSlug, nle: doc };
}

module.exports = {
    sanitizeSlug,
    createDefaultNleDocument,
    loadNleProject,
    saveNleProject,
    createBlankNleProject
};
