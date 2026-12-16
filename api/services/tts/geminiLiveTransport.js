const { cooldownMap, recordBucketStat } = require('./voiceCatalog');
const { splitTextIntoSubChunks } = require('./cacheStore');

const LIVE_MAX_SEGMENT_CHARS = 760;

function getWebSocketImpl() {
    try {
        return { Ctor: require('ws'), isNodeWs: true };
    } catch {
        if (typeof globalThis.WebSocket === 'function') {
            return { Ctor: globalThis.WebSocket, isNodeWs: false };
        }
        return null;
    }
}

function synthesizeSingleSegmentViaLiveWs({ segText, safeVoice, cleanStyle, modelName, apiKey, timeoutMs = 45000 }) {
    const wsImpl = getWebSocketImpl();
    if (!wsImpl) {
        return Promise.reject(new Error('WebSocket no disponible en este runtime'));
    }

    const url = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(apiKey)}`;
    const styleLine = cleanStyle
        ? `Estilo vocal obligatorio: ${cleanStyle}.`
        : 'Estilo vocal obligatorio: español neutro latinoamericano, sereno y claro.';

    return new Promise((resolve, reject) => {
        let settled = false;
        let setupDone = false;
        const pcmChunks = [];
        const ws = new wsImpl.Ctor(url);

        const finish = (err, val) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            try { ws.close(); } catch {}
            if (err) reject(err);
            else resolve(val);
        };

        const timer = setTimeout(() => {
            finish(new Error(`Timeout Live API (${Math.round(timeoutMs / 1000)}s) en ${modelName}`));
        }, timeoutMs);

        const onOpen = () => {
            ws.send(JSON.stringify({
                setup: {
                    model: `models/${modelName}`,
                    generationConfig: {
                        responseModalities: ['AUDIO'],
                        temperature: 0.1,
                        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: safeVoice } } }
                    },
                    systemInstruction: {
                        parts: [{
                            text: `Eres un locutor profesional. ${styleLine} Tu ÚNICA tarea es leer EN VOZ ALTA Y DE FORMA 100% LITERAL el texto encerrado entre <LEER> y </LEER>, palabra por palabra, sin saludos, sin introducciones, sin comentarios adicionales, sin resumir y sin omitir ninguna oración.`
                        }]
                    }
                }
            }));
        };

        const handleJsonText = rawStr => {
            let msg;
            try { msg = JSON.parse(rawStr); } catch { return; }

            if (msg.setupComplete && !setupDone) {
                setupDone = true;
                ws.send(JSON.stringify({
                    clientContent: {
                        turns: [{ role: 'user', parts: [{ text: `Lee literalmente palabra por palabra sin agregar nada:\n<LEER>\n${segText}\n</LEER>` }] }],
                        turnComplete: true
                    }
                }));
                return;
            }

            if (msg.serverContent?.modelTurn?.parts) {
                for (const p of msg.serverContent.modelTurn.parts) {
                    if (p?.inlineData?.data) pcmChunks.push(Buffer.from(p.inlineData.data, 'base64'));
                }
            }

            if (msg.serverContent?.turnComplete) {
                const pcm = Buffer.concat(pcmChunks);
                const minExpectedBytes = Math.max(12000, Math.min(segText.length * 40, 120000));
                if (pcm.length < minExpectedBytes) {
                    finish(new Error(`Audio Live demasiado corto (${pcm.length} bytes) en ${modelName}`));
                    return;
                }
                const evenLen = pcm.length - (pcm.length % 2);
                finish(null, { pcm: pcm.subarray(0, evenLen), sampleRate: 24000 });
            }
        };

        const onMessage = async rawData => {
            try {
                const payload = wsImpl.isNodeWs ? rawData : rawData?.data;
                if (typeof payload === 'string') handleJsonText(payload);
                else if (Buffer.isBuffer(payload)) handleJsonText(payload.toString('utf8'));
                else if (payload instanceof ArrayBuffer) handleJsonText(Buffer.from(payload).toString('utf8'));
                else if (payload && typeof payload.text === 'function') handleJsonText(await payload.text());
            } catch {}
        };

        const onError = err => finish(new Error(`Error WS Live (${modelName}): ${err?.message || 'connection error'}`));
        const onClose = (code, reason) => {
            if (!settled) {
                const reasonText = Buffer.isBuffer(reason) ? reason.toString('utf8') : String(reason || '');
                finish(new Error(`Live WS cerrado (${code}) ${reasonText}`.trim()));
            }
        };

        if (wsImpl.isNodeWs) {
            ws.on('open', onOpen);
            ws.on('message', onMessage);
            ws.on('error', onError);
            ws.on('close', onClose);
        } else {
            ws.addEventListener('open', onOpen);
            ws.addEventListener('message', onMessage);
            ws.addEventListener('error', onError);
            ws.addEventListener('close', ev => onClose(ev?.code, ev?.reason));
        }
    });
}

async function synthesizeSubChunkViaGeminiLive({ subText, safeVoice, cleanStyle, rotatedKeys, liveModelNames, bucketSpec, timeoutMs = 45000 }) {
    const segments = splitTextIntoSubChunks(subText, LIVE_MAX_SEGMENT_CHARS);
    if (!segments.length) return null;

    const modelsToTry = Array.isArray(liveModelNames) && liveModelNames.length > 0
        ? liveModelNames
        : ['gemini-2.5-flash-native-audio-latest', 'gemini-2.5-flash-native-audio-preview-12-2025'];

    const pcmParts = [];
    const silenceBuf = Buffer.alloc(Math.floor(24000 * 0.14) * 2);
    let lastUsedModel = '';
    let lastUsedKeyId = '';

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
        const segText = segments[sIdx];
        let segResult = null;
        let segErr = 'No se pudo sintetizar con Gemini Live API';
        const now = Date.now();

        for (const liveModel of modelsToTry) {
            for (const keyEntry of rotatedKeys) {
                const pairKey = `live:${liveModel}::${keyEntry.id}`;
                const cd = cooldownMap.get(pairKey);
                if (cd && cd.until > now) continue;

                try {
                    segResult = await synthesizeSingleSegmentViaLiveWs({
                        segText, safeVoice, cleanStyle, modelName: liveModel, apiKey: keyEntry.key, timeoutMs
                    });
                    lastUsedModel = `live:${liveModel}`;
                    lastUsedKeyId = keyEntry.id;
                    recordBucketStat(liveModel, 'ok', keyEntry.id);
                    break;
                } catch (err) {
                    segErr = err?.message || String(err);
                    if (/429|quota|exhausted|1011|1008|resource/i.test(segErr)) {
                        cooldownMap.set(pairKey, { until: Date.now() + 2 * 60 * 1000, isDaily: false, reason: segErr, updatedAt: Date.now() });
                        recordBucketStat(liveModel, '429_rpm', keyEntry.id);
                    } else {
                        recordBucketStat(liveModel, 'other', keyEntry.id);
                    }
                }
            }
            if (segResult) break;
        }

        if (!segResult) throw new Error(segErr);
        pcmParts.push(segResult.pcm);
        if (sIdx < segments.length - 1) pcmParts.push(silenceBuf);
    }

    return {
        pcm: Buffer.concat(pcmParts),
        sampleRate: 24000,
        usedModel: lastUsedModel,
        usedKeyId: lastUsedKeyId,
        usedBucket: bucketSpec?.id || 'live-2.5',
        usedCategory: bucketSpec?.category || 'viejas',
        styleApplied: true
    };
}

module.exports = {
    LIVE_MAX_SEGMENT_CHARS,
    synthesizeSingleSegmentViaLiveWs,
    synthesizeSubChunkViaGeminiLive
};
