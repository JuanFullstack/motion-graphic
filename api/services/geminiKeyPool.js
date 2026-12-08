const fs = require('fs');
const path = require('path');

/**
 * Carga el pool unificado de API keys de Google AI Studio (env, vault local de Windows y .env.local).
 * Comparte la boveda C:/Users/Juan/.antigravity/keys.json usada en CONSULTOR.
 */
function loadGeminiKeyPool() {
    const pool = [];
    const seen = new Set();

    // 1. Variables de entorno del proceso
    const priorityEnvNames = [
        'GEMINI_API_KEY',
        'GEMINI_API_KEY_1',
        'GEMINI_API_KEY_2',
        'GEMINI_API_KEY_3031',
        'ia_Estudio_omegax3031',
        'ia_Estudio_esteticanp01',
        'ia_Estudio_esteticanp03',
        'ia_Estudio_sigma4041',
        'VITE_GEMINI_API_KEY'
    ];
    const keyNameRegex = /^(?:VITE_)?(?:GEMINI_API_KEY|IA_ESTUDIO)(?:_[A-Za-z0-9_]+)?$/i;
    const dynamicEnvNames = Object.keys(process.env)
        .filter(name => keyNameRegex.test(name))
        .sort();
    const allEnvNames = Array.from(new Set([...priorityEnvNames, ...dynamicEnvNames]));

    for (const envName of allEnvNames) {
        const clean = String(process.env[envName] || '').trim();
        if (clean && clean !== 'PLACEHOLDER_API_KEY' && !seen.has(clean)) {
            seen.add(clean);
            const masked = clean.length > 12 ? `${clean.slice(0, 6)}•••${clean.slice(-4)}` : '•••';
            pool.push({
                id: envName,
                label: `Google AI Studio (${envName} • ${masked})`,
                masked,
                key: clean
            });
        }
    }

    // 2. Boveda local en Windows (reutiliza las keys ya configuradas para CONSULTOR)
    const vaultCandidates = [
        'C:/Users/Juan/.antigravity/keys.json',
        path.resolve(__dirname, '../../.antigravity/keys.json'),
        path.resolve(process.cwd(), '.antigravity/keys.json')
    ];

    for (const vaultPath of vaultCandidates) {
        try {
            if (fs.existsSync(vaultPath)) {
                const raw = JSON.parse(fs.readFileSync(vaultPath, 'utf8'));
                Object.entries(raw).forEach(([k, val], idx) => {
                    const clean = String(val || '').trim();
                    if (clean && clean !== 'PLACEHOLDER_API_KEY' && !seen.has(clean)) {
                        seen.add(clean);
                        const masked = clean.length > 12 ? `${clean.slice(0, 6)}•••${clean.slice(-4)}` : '•••';
                        pool.push({
                            id: k,
                            label: `Google AI Studio #${idx + 1} (${k} • ${masked})`,
                            masked,
                            key: clean
                        });
                    }
                });
            }
        } catch {}
    }

    // 3. Archivos .env.local opcionales
    const envFiles = [
        path.resolve(__dirname, '../../.env.local'),
        path.resolve(__dirname, '../../.env.vercel.local'),
        path.resolve(process.cwd(), '.env.local'),
        path.resolve(process.cwd(), '.env.vercel.local')
    ];

    for (const envPath of envFiles) {
        try {
            if (fs.existsSync(envPath)) {
                const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
                for (const line of lines) {
                    const m = line.match(/^\s*((?:VITE_)?(?:GEMINI_API_KEY|IA_ESTUDIO)(?:_[A-Za-z0-9_]+)?)\s*=\s*["']?([^"'\s#]+)["']?/i);
                    if (m && m[2] && m[2] !== 'PLACEHOLDER_API_KEY' && m[2] !== '[SENSITIVE]' && m[2].length >= 20 && !seen.has(m[2])) {
                        const envKeyName = m[1].trim();
                        const clean = m[2].trim();
                        seen.add(clean);
                        const masked = clean.length > 12 ? `${clean.slice(0, 6)}•••${clean.slice(-4)}` : '•••';
                        pool.push({
                            id: envKeyName || `ENV_${pool.length + 1}`,
                            label: `Env (${envKeyName} • ${masked})`,
                            masked,
                            key: clean
                        });
                    }
                }
            }
        } catch {}
    }

    return pool;
}

module.exports = { loadGeminiKeyPool };
