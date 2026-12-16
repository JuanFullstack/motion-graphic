#!/usr/bin/env node
/**
 * Smoke Test automatizado para Motion Graphy Studio.
 * Levanta una instancia efimera de api/server.js en el puerto 3199
 * y verifica todos los endpoints criticos sin tocar el puerto 3100.
 */
const { spawn } = require('child_process');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const TEST_PORT = Number(process.env.SMOKE_PORT || 3199);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}

async function waitForServer(timeoutMs = 10000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(`${BASE_URL}/api/health`);
            if (res.ok) return true;
        } catch {}
        await sleep(250);
    }
    throw new Error(`El servidor de prueba no respondio en ${timeoutMs}ms`);
}

async function checkEndpoint(label, urlPath, validator) {
    const res = await fetch(`${BASE_URL}${urlPath}`);
    if (!res.ok) {
        throw new Error(`${label} (${urlPath}) devolvio HTTP ${res.status}`);
    }
    const contentType = res.headers.get('content-type') || '';
    const body = contentType.includes('application/json') ? await res.json() : await res.text();
    if (validator) validator(body, res);
    console.log(`  [OK] ${label} -> ${urlPath}`);
    return body;
}

async function main() {
    console.log(`\nIniciando Smoke Test en ${BASE_URL}...`);
    const child = spawn(process.execPath, [path.join(ROOT_DIR, 'api', 'server.js')], {
        cwd: ROOT_DIR,
        env: { ...process.env, PORT: String(TEST_PORT) },
        stdio: ['ignore', 'pipe', 'pipe']
    });

    let stderrBuf = '';
    child.stderr.on('data', d => { stderrBuf += d.toString(); });

    try {
        await waitForServer(12000);

        await checkEndpoint('Health', '/api/health', data => {
            if (!data?.ok) throw new Error('health.ok !== true');
        });

        const voices = await checkEndpoint('Voces TTS', '/api/tts/natural/voices', data => {
            if (!Array.isArray(data?.voices) || data.voices.length === 0) {
                throw new Error('Lista de voces vacia');
            }
        });

        await checkEndpoint('Buckets TTS', '/api/tts/natural/buckets', data => {
            if (!data || typeof data !== 'object') throw new Error('Buckets invalidos');
        });

        await checkEndpoint('Bundle tts-shared.js', '/assets/tts-shared.js', txt => {
            if (!txt || txt.length < 200) throw new Error('tts-shared.js demasiado corto');
        });

        const projList = await checkEndpoint('Listado de proyectos', '/api/projects', data => {
            if (!data || !Array.isArray(data.projects)) {
                throw new Error('Formato inesperado en /api/projects');
            }
        });

        if (projList.projects.length > 0) {
            const firstSlug = projList.projects[0].slug;
            await checkEndpoint(`Detalle proyecto (${firstSlug})`, `/api/projects/${encodeURIComponent(firstSlug)}`, data => {
                if (!data?.project?.slug) throw new Error('Falta project.slug');
            });
        }

        await checkEndpoint('Scripts TTS', '/api/scripts', data => {
            if (!Array.isArray(data?.scripts)) throw new Error('Falta array scripts');
        });

        await checkEndpoint('Studio UI HTML', '/', html => {
            if (!String(html).includes('Motion Graphy Studio')) {
                throw new Error('HTML raiz no contiene titulo esperado');
            }
        });

        await checkEndpoint('Editor NLE UI HTML', '/editor/', html => {
            if (!String(html).includes('MOTION GRAPHY NLE')) {
                throw new Error('HTML /editor/ no contiene titulo esperado');
            }
        });

        const asCat = await checkEndpoint('Puente Audio Studio', '/api/nle/audio-studio/catalog', data => {
            if (typeof data?.available !== 'boolean') throw new Error('Catalogo Audio Studio invalido');
        });

        if (projList.projects.length > 0) {
            const firstSlug = projList.projects[0].slug;
            await checkEndpoint(`NLE Proyecto (${firstSlug})`, `/api/nle/projects/${encodeURIComponent(firstSlug)}`, data => {
                if (!Array.isArray(data?.nle?.tracks)) throw new Error('Falta nle.tracks');
            });
            await checkEndpoint(`NLE Media (${firstSlug})`, `/api/nle/projects/${encodeURIComponent(firstSlug)}/media`, data => {
                if (!Array.isArray(data?.media)) throw new Error('Falta array media');
            });
        }
        console.log(`  [INFO] D:\\1\\AUDIO STUDIO detectado=${asCat.available} (masters=${asCat.masters?.length || 0}, beds=${asCat.beds?.length || 0}, sfx=${asCat.sfx?.length || 0})`);

        // Verificar carga directa de fachada geminiNaturalTtsService sin romper imports CLI
        const facade = require(path.join(ROOT_DIR, 'api', 'services', 'geminiNaturalTtsService.js'));
        const requiredExports = [
            'NATURAL_VOICES',
            'DEFAULT_ACTING_STYLE',
            'DEFAULT_TTS_BUCKET',
            'resolveNaturalAudioCacheDir',
            'getOrGenerateNaturalTts',
            'getNaturalCacheStatus',
            'purgeNaturalDocCache',
            'getBucketQuotaStatus',
            'getExtendedVoicesCatalog'
        ];
        for (const key of requiredExports) {
            if (facade[key] === undefined) {
                throw new Error(`Export faltante en geminiNaturalTtsService: ${key}`);
            }
        }
        console.log(`  [OK] Fachada geminiNaturalTtsService (${requiredExports.length} exports verificados)`);

        console.log(`\nSmoke Test COMPLETADO (${voices.voices.length} voces, ${projList.projects.length} proyectos).\n`);
    } finally {
        child.kill('SIGTERM');
        await sleep(300);
        if (!child.killed) child.kill('SIGKILL');
        if (stderrBuf.trim()) {
            console.error('stderr del servidor:', stderrBuf.trim());
        }
    }
}

main().catch(err => {
    console.error('\n[FAIL] Smoke Test fallo:', err.message);
    process.exit(1);
});
