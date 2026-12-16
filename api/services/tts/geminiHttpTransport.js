const { extractPcm16AndRate } = require('./audioCodec');

function parseGemini429Cooldown(json, apiMsg) {
    const rawStr = `${apiMsg || ''} ${JSON.stringify(json?.error?.details || [])}`;
    const isDailyText = /PerDay|GenerateRequestsPerDay/i.test(rawStr);
    const isPerMinuteText = /PerMinute|RequestsPerMinute|RPM/i.test(rawStr);

    let retryMs = 0;
    const retryMatch = rawStr.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i)
        || rawStr.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
    if (retryMatch) {
        retryMs = Math.ceil(Number(retryMatch[1]) * 1000);
    }

    if (retryMs > 120000 || (isDailyText && !isPerMinuteText && retryMs === 0)) {
        return { cooldownMs: 60 * 60 * 1000, isDaily: true };
    }
    const waitMs = retryMs > 0
        ? Math.min(Math.max(retryMs + 2000, 10000), 122000)
        : 62000;
    return { cooldownMs: waitMs, isDaily: false };
}

async function callGeminiInteractionsTts({ modelName, subText, safeVoice, cleanStyle, apiKey, timeoutMs }) {
    const content = { type: 'text', text: subText };
    if (cleanStyle) {
        content.annotations = [{ type: 'speech_metadata', style: cleanStyle }];
    }
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs);

    try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            signal: ctrl.signal,
            body: JSON.stringify({
                model: modelName,
                input: [{ type: 'user_input', content: [content] }],
                response_format: { type: 'audio', mime_type: 'audio/wav' },
                generation_config: { speech_config: [{ voice: safeVoice }] },
                store: false
            })
        });

        const json = await res.json().catch(() => null);
        if (!res.ok) {
            return { ok: false, status: res.status, json, apiMsg: json?.error?.message || `HTTP ${res.status}` };
        }
        if (json?.status !== 'completed') {
            return { ok: false, status: res.status, json, apiMsg: `${modelName} no completó (${json?.status || 'sin estado'})` };
        }
        const audioParts = (json?.steps || [])
            .filter(step => step.type === 'model_output')
            .flatMap(step => step.content || [])
            .filter(part => part.type === 'audio' && part.data);
        if (!audioParts.length) {
            return { ok: false, status: res.status, json, apiMsg: `${modelName} no devolvió bloque de audio` };
        }
        const rawBuf = Buffer.from(audioParts[0].data, 'base64');
        if (rawBuf.length < 64) {
            return { ok: false, status: res.status, json, apiMsg: 'Audio devuelto demasiado corto' };
        }
        const { pcm, sampleRate } = extractPcm16AndRate(rawBuf, audioParts[0].mime_type || 'audio/wav');
        return { ok: true, pcm, sampleRate, styleApplied: Boolean(cleanStyle) };
    } catch (err) {
        return {
            ok: false, status: 0, json: null,
            apiMsg: timedOut
                ? `Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) en ${modelName}`
                : (err?.message || String(err))
        };
    } finally {
        clearTimeout(timer);
    }
}

async function callGeminiGenerateContentTts({ modelSpec, subText, safeVoice, cleanStyle, apiKey, timeoutMs }) {
    const payloadText = modelSpec.supportsStylePrompt && cleanStyle
        ? `${cleanStyle.replace(/[:.\s]+$/, '')}:\n\n${subText}`
        : subText;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelSpec.name}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs);

    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ctrl.signal,
            body: JSON.stringify({
                contents: [{ parts: [{ text: payloadText }] }],
                generationConfig: {
                    responseModalities: ['AUDIO'],
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: safeVoice } }
                    }
                }
            })
        });

        const json = await res.json().catch(() => null);
        if (!res.ok) {
            return { ok: false, status: res.status, json, apiMsg: json?.error?.message || `HTTP ${res.status}` };
        }

        const parts = json?.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find(p => p?.inlineData?.data);
        const b64 = audioPart?.inlineData?.data;
        if (!b64) {
            return { ok: false, status: res.status, json, apiMsg: `${modelSpec.name} no devolvió audio` };
        }

        const rawBuf = Buffer.from(b64, 'base64');
        if (rawBuf.length < 64) {
            return { ok: false, status: res.status, json, apiMsg: 'Audio devuelto demasiado corto' };
        }

        const { pcm, sampleRate } = extractPcm16AndRate(rawBuf, audioPart?.inlineData?.mimeType);
        return { ok: true, pcm, sampleRate, styleApplied: Boolean(modelSpec.supportsStylePrompt && cleanStyle) };
    } catch (err) {
        return {
            ok: false, status: 0, json: null,
            apiMsg: timedOut
                ? `Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) en ${modelSpec.name}`
                : (err?.message || String(err))
        };
    } finally {
        clearTimeout(timer);
    }
}

module.exports = {
    parseGemini429Cooldown,
    callGeminiInteractionsTts,
    callGeminiGenerateContentTts
};
