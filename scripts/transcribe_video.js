#!/usr/bin/env node
/**
 * Transcribe el audio de un video/audio con marcas de tiempo exactas usando Gemini Multimodal (keys.json)
 * y extrae frames de muestra para detectar zonas seguras (sin tapar al personaje).
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadGeminiKeyPool } = require('../api/services/geminiKeyPool');

async function main() {
    const inputPath = process.argv[2];
    const outJsonPath = process.argv[3] || 'scratch/transcript.json';
    if (!inputPath || !fs.existsSync(inputPath)) {
        throw new Error('Uso: node scripts/transcribe_video.js <video_or_audio> [out.json]');
    }

    const tmpMp3 = path.join('scratch', `tmp_transcribe_${Date.now()}.mp3`);
    fs.mkdirSync(path.dirname(outJsonPath), { recursive: true });
    execFileSync('ffmpeg', ['-y', '-i', inputPath, '-vn', '-acodec', 'libmp3lame', '-q:a', '4', tmpMp3], {
        stdio: 'ignore'
    });

    const b64 = fs.readFileSync(tmpMp3).toString('base64');
    try { fs.unlinkSync(tmpMp3); } catch {}

    const pool = loadGeminiKeyPool();
    const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-2.5-pro'];
    const errors = [];
    for (const model of models) {
        for (const k of pool) {
            const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(k.key)}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{
                            parts: [
                                { inlineData: { mimeType: 'audio/mpeg', data: b64 } },
                                {
                                    text: 'Transcribe literalmente todo lo que se dice en este audio en español, devolviendo UNICAMENTE un JSON valido con este formato: {"fullText": "...", "segments": [{"startSec": 0.0, "endSec": 2.5, "text": "...", "keyPhrases": ["..."]}]}. Se muy preciso con los segundos de inicio y fin de cada frase.'
                                }
                            ]
                        }],
                        generationConfig: { responseMimeType: 'application/json' }
                    })
                }
            );
            const json = await res.json().catch(() => null);
            const txt = json?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (txt) {
                fs.writeFileSync(outJsonPath, txt, 'utf8');
                console.log(txt);
                return;
            }
            errors.push(`${model}/${k.id}: ${json?.error?.message || res.status}`);
            if (res.status !== 429) break;
        }
    }
    throw new Error('Ninguna clave devolvio transcripcion:\n' + errors.slice(0, 6).join('\n'));
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
