const fs = require('fs');
const path = require('path');
const { ROOT_DIR } = require('../timelineSyncService');
const { runCommandAsync } = require('../../lib/runCommand');
const { sanitizeSlug } = require('./nleStore');

async function exportNleProject(rawSlug, { preset = '720p', threads = 4 } = {}) {
    const slug = sanitizeSlug(rawSlug);
    if (!slug) throw new Error('slug inválido');
    const venvPy = path.join(ROOT_DIR, '.venv', 'Scripts', 'python.exe');
    const pyBin = fs.existsSync(venvPy) ? venvPy : 'python';

    const { stdout } = await runCommandAsync(
        pyBin,
        [
            path.join('scripts', 'render_nle_gpu.py'),
            '--project', slug,
            '--preset', String(preset || '720p'),
            '--threads', String(Number(threads) || 4)
        ],
        ROOT_DIR
    );

    const lastLine = String(stdout || '').trim().split(/\r?\n/).pop() || '{}';
    try {
        return JSON.parse(lastLine);
    } catch {
        const ext = preset === 'alpha' ? 'webm' : 'mp4';
        return { ok: true, outputRel: `renders/${slug}_nle.${ext}`, outputUrl: `/renders/${slug}_nle.${ext}` };
    }
}

module.exports = { exportNleProject };
