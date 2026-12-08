const path = require('path');
const vm = require('vm');
const esbuild = require('esbuild');

let cachedModule = null;

/**
 * Compila y carga shared/tts/index.ts en memoria usando esbuild.
 * Garantiza 100% de coincidencia de hash entre backend Node, CLI y frontend Studio.
 */
function getSharedTts() {
    if (cachedModule) return cachedModule;
    const entryPath = path.resolve(__dirname, '../../shared/tts/index.ts');
    const result = esbuild.buildSync({
        entryPoints: [entryPath],
        bundle: true,
        platform: 'node',
        format: 'cjs',
        target: 'node22',
        write: false
    });
    const code = result.outputFiles[0].text;
    const mod = { exports: {} };
    const fn = new vm.Script(
        `(function(exports, require, module, __filename, __dirname) {\n${code}\n})`
    ).runInThisContext();
    fn(mod.exports, require, mod, entryPath, path.dirname(entryPath));
    cachedModule = mod.exports;
    return cachedModule;
}

function getSharedTtsBrowserBundle() {
    const entryPath = path.resolve(__dirname, '../../shared/tts/index.ts');
    const result = esbuild.buildSync({
        entryPoints: [entryPath],
        bundle: true,
        platform: 'browser',
        format: 'iife',
        globalName: 'MotionGraphyTts',
        target: 'es2020',
        write: false
    });
    return result.outputFiles[0].text;
}

module.exports = { getSharedTts, getSharedTtsBrowserBundle };
