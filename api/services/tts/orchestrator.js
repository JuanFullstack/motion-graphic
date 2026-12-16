const fs = require('fs');
const path = require('path');
const { loadGeminiKeyPool } = require('../geminiKeyPool');
const { cooldownMap, resolveTtsBucket, recordBucketStat } = require('./voiceCatalog');
const { MP3_BITRATE_KBPS, wrapPcm16ToWavBuffer, encodePcm16ToMp3Buffer } = require('./audioCodec');
const {
    MAX_SUBCHUNK_CHARS,
    resolveNaturalAudioCacheDir,
    splitTextIntoSubChunks,
    pruneStaleSlotFiles,
    buildNaturalSlotKeys,
    readCachedMeta,
    writeAudioFileSafeWindows
} = require('./cacheStore');
const {
    parseGemini429Cooldown,
    callGeminiInteractionsTts,
    callGeminiGenerateContentTts
} = require('./geminiHttpTransport');
const { synthesizeSubChunkViaGeminiLive } = require('./geminiLiveTransport');

const SUBCHUNK_TIMEOUT_MS = 35000;
const inFlightSynthMap = new Map();
let rotationCursor = 0;

async function synthesizeSingleSubChunk({ subText, safeVoice, cleanStyle, pool, bucketSpec, timeoutMs = SUBCHUNK_TIMEOUT_MS }) {
    const now = Date.now();
    const offset = rotationCursor % pool.length;
    rotationCursor = (rotationCursor + 1) % pool.length;
    const rotatedKeys = pool.map((_, idx) => pool[(offset + idx) % pool.length]);

    const restModels = bucketSpec.models.filter(m => m.api !== 'live');
    const liveModels = bucketSpec.models.filter(m => m.api === 'live').map(m => m.name);

    let lastError = `No se pudo sintetizar audio en la bolsa "${bucketSpec.id}"`;
    let shortestRpmWaitMs = Infinity;
    let sawNonDaily429 = false;

    for (const modelSpec of restModels) {
        for (const keyEntry of rotatedKeys) {
            const pairKey = `${modelSpec.api}:${modelSpec.name}::${keyEntry.id}`;
            const cd = cooldownMap.get(pairKey);
            if (cd && cd.until > now) {
                const rem = cd.until - now;
                if (!cd.isDaily && rem <= 125000) {
                    sawNonDaily429 = true;
                    shortestRpmWaitMs = Math.min(shortestRpmWaitMs, rem);
                }
                lastError = cd.isDaily
                    ? `Cuota diaria (RPD) agotada en bolsa "${bucketSpec.id}" (${modelSpec.name})`
                    : `Límite por minuto (RPM) en enfriamiento en bolsa "${bucketSpec.id}" (${modelSpec.name})`;
                continue;
            }

            const callOut = modelSpec.api === 'interactions'
                ? await callGeminiInteractionsTts({ modelName: modelSpec.name, subText, safeVoice, cleanStyle, apiKey: keyEntry.key, timeoutMs })
                : await callGeminiGenerateContentTts({ modelSpec, subText, safeVoice, cleanStyle, apiKey: keyEntry.key, timeoutMs });

            if (callOut.ok) {
                recordBucketStat(modelSpec.name, 'ok', keyEntry.id);
                return {
                    pcm: callOut.pcm,
                    sampleRate: callOut.sampleRate,
                    usedModel: modelSpec.name,
                    usedKeyId: keyEntry.id,
                    usedBucket: bucketSpec.id,
                    usedCategory: bucketSpec.category,
                    styleApplied: callOut.styleApplied
                };
            }

            if (callOut.status === 429) {
                const { cooldownMs, isDaily } = parseGemini429Cooldown(callOut.json, callOut.apiMsg);
                cooldownMap.set(pairKey, { until: Date.now() + cooldownMs, isDaily, reason: callOut.apiMsg, updatedAt: Date.now() });
                recordBucketStat(modelSpec.name, isDaily ? '429_rpd' : '429_rpm', keyEntry.id);
                if (!isDaily) {
                    sawNonDaily429 = true;
                    shortestRpmWaitMs = Math.min(shortestRpmWaitMs, cooldownMs);
                    lastError = `Límite por minuto (RPM) alcanzado en bolsa "${bucketSpec.id}" (${modelSpec.name})`;
                } else {
                    lastError = `Cuota diaria (RPD) alcanzada en bolsa "${bucketSpec.id}" (${modelSpec.name})`;
                }
            } else {
                recordBucketStat(modelSpec.name, 'other', keyEntry.id);
                lastError = `[${bucketSpec.id} · ${modelSpec.name}] ${callOut.apiMsg}`;
            }
        }
    }

    if (liveModels.length > 0) {
        try {
            const liveRes = await synthesizeSubChunkViaGeminiLive({
                subText, safeVoice, cleanStyle, rotatedKeys, liveModelNames: liveModels, bucketSpec, timeoutMs: Math.max(timeoutMs, 45000)
            });
            if (liveRes) return liveRes;
        } catch (liveErr) {
            lastError = liveErr?.message || lastError;
        }
    }

    const finalErr = new Error(lastError);
    if (sawNonDaily429 && Number.isFinite(shortestRpmWaitMs) && shortestRpmWaitMs <= 125000) {
        finalErr.isRpmLimit = true;
        finalErr.retryAfterMs = Math.max(5000, Math.ceil(shortestRpmWaitMs));
    }
    throw finalErr;
}

async function synthesizeWithGeminiRotation({
    cleanText, safeVoice, cleanStyle, bucket, extraKey,
    maxSubChunkChars = MAX_SUBCHUNK_CHARS, subChunkTimeoutMs = SUBCHUNK_TIMEOUT_MS
}) {
    const resolved = resolveTtsBucket(bucket, safeVoice);
    const bucketSpec = resolved.spec;
    const pool = loadGeminiKeyPool();
    if (extraKey && String(extraKey).trim() && !pool.some(k => k.key === String(extraKey).trim())) {
        pool.unshift({ id: 'REQUEST_CUSTOM_KEY', label: 'Clave Personal', masked: '•••', key: String(extraKey).trim() });
    }
    if (!pool.length) {
        throw new Error('No hay claves de Google AI Studio disponibles en el servidor');
    }

    const subChunks = splitTextIntoSubChunks(cleanText, maxSubChunkChars);
    if (!subChunks.length) throw new Error('Texto vacío tras normalizar');

    const results = new Array(subChunks.length);
    const concurrency = maxSubChunkChars > 1000 ? 1 : Math.min(2, subChunks.length);
    let cursor = 0;

    async function worker() {
        while (cursor < subChunks.length) {
            const idx = cursor++;
            results[idx] = await synthesizeSingleSubChunk({
                subText: subChunks[idx], safeVoice: resolved.safeVoice, cleanStyle, pool, bucketSpec, timeoutMs: subChunkTimeoutMs
            });
        }
    }
    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    const sampleRate = results[0].sampleRate || 24000;
    const silenceBuf = Buffer.alloc(Math.floor(sampleRate * 0.14) * 2);
    const pcmParts = [];
    for (let i = 0; i < results.length; i++) {
        pcmParts.push(results[i].pcm);
        if (i < results.length - 1) pcmParts.push(silenceBuf);
    }

    const mergedPcm = Buffer.concat(pcmParts);
    const durationMs = Math.round((mergedPcm.length / (sampleRate * 2)) * 1000);
    const durationSec = Number((durationMs / 1000).toFixed(3));
    const wavBuffer = wrapPcm16ToWavBuffer(mergedPcm, sampleRate);

    let audioBuffer;
    let ext = 'mp3';
    let contentType = 'audio/mpeg';
    try {
        audioBuffer = await encodePcm16ToMp3Buffer(mergedPcm, sampleRate, MP3_BITRATE_KBPS);
    } catch (encErr) {
        console.warn('[tts/orchestrator] Fallback a WAV al codificar MP3:', encErr?.message);
        audioBuffer = wavBuffer;
        ext = 'wav';
        contentType = 'audio/wav';
    }

    return {
        audioBuffer, wavBuffer, ext, contentType, sampleRate, durationMs, durationSec,
        subChunkCount: subChunks.length, usedModel: results[0].usedModel, usedKeyId: results[0].usedKeyId,
        usedBucket: results[0].usedBucket || bucketSpec.id, usedCategory: results[0].usedCategory || bucketSpec.category,
        bucketAutoUpgraded: resolved.autoUpgraded, styleApplied: results.some(r => r.styleApplied)
    };
}

async function getOrGenerateNaturalTts({
    text, voice, style, bucket, docSlug, sectionIndex,
    forceRegenerate = false, extraKey, maxSubChunkChars, subChunkTimeoutMs
}) {
    const meta = buildNaturalSlotKeys({ docSlug, sectionIndex, voice, style, text, bucket });
    if (!meta.cleanText) throw new Error('Texto vacío para narrar');

    const cacheDir = resolveNaturalAudioCacheDir();
    const mp3Path = path.join(cacheDir, meta.fileName);
    const wavPath = path.join(cacheDir, meta.wavFileName);
    const metaPath = path.join(cacheDir, meta.metaFileName);

    const buildHitResult = (candidatePath, cType) => {
        const stat = fs.statSync(candidatePath);
        const cachedMeta = readCachedMeta(metaPath, fs.existsSync(wavPath) ? wavPath : candidatePath);
        return {
            filePath: candidatePath,
            mp3Path: fs.existsSync(mp3Path) ? mp3Path : null,
            wavPath: fs.existsSync(wavPath) ? wavPath : null,
            fileName: path.basename(candidatePath),
            wavFileName: fs.existsSync(wavPath) ? meta.wavFileName : null,
            size: stat.size,
            contentType: cType,
            durationMs: cachedMeta.durationMs || 0,
            durationSec: cachedMeta.durationSec || 0,
            sampleRate: cachedMeta.sampleRate || 24000,
            cacheHit: true,
            cacheSource: 'local',
            prunedOld: 0,
            usedModel: cachedMeta.usedModel || 'cache-local',
            usedKeyId: 'cache',
            usedBucket: cachedMeta.usedBucket || meta.bucketId,
            usedCategory: cachedMeta.usedCategory || meta.bucketCategory,
            bucketAutoUpgraded: meta.bucketAutoUpgraded,
            styleApplied: true,
            contentHash: meta.contentHash
        };
    };

    const tryCacheHit = () => {
        for (const [candidatePath, cType] of [[mp3Path, 'audio/mpeg'], [wavPath, 'audio/wav']]) {
            if (fs.existsSync(candidatePath)) {
                try { if (fs.statSync(candidatePath).size > 64) return buildHitResult(candidatePath, cType); } catch {}
            }
        }
        return null;
    };

    if (!forceRegenerate) {
        const hit = tryCacheHit();
        if (hit) return hit;
    }

    const flightKey = `${cacheDir}::${meta.fileName}`;
    if (!forceRegenerate && inFlightSynthMap.has(flightKey)) {
        return await inFlightSynthMap.get(flightKey);
    }

    const workPromise = (async () => {
        if (!forceRegenerate) {
            const hit = tryCacheHit();
            if (hit) return hit;
        }

        const synth = await synthesizeWithGeminiRotation({
            cleanText: meta.cleanText, safeVoice: meta.safeVoice, cleanStyle: meta.cleanStyle,
            bucket: meta.bucketId, extraKey,
            maxSubChunkChars: maxSubChunkChars || MAX_SUBCHUNK_CHARS,
            subChunkTimeoutMs: subChunkTimeoutMs || SUBCHUNK_TIMEOUT_MS
        });

        const finalFileName = synth.ext === 'wav' ? meta.wavFileName : meta.fileName;
        const finalPath = path.join(cacheDir, finalFileName);
        const prunedOld = pruneStaleSlotFiles(cacheDir, meta.slotPrefix, meta.baseName);

        await writeAudioFileSafeWindows(finalPath, synth.audioBuffer, forceRegenerate);
        if (synth.wavBuffer) {
            await writeAudioFileSafeWindows(wavPath, synth.wavBuffer, forceRegenerate);
        }

        const metaPayload = {
            docSlug: meta.normDoc, sectionIndex: Number(meta.secStr) || 0, voice: meta.safeVoice,
            bucket: meta.bucketId, usedBucket: synth.usedBucket || meta.bucketId,
            usedCategory: synth.usedCategory || meta.bucketCategory, contentHash: meta.contentHash,
            durationMs: synth.durationMs, durationSec: synth.durationSec, sampleRate: synth.sampleRate,
            usedModel: synth.usedModel, usedKeyId: synth.usedKeyId, styleApplied: synth.styleApplied,
            charCount: meta.cleanText.length, mp3FileName: synth.ext === 'mp3' ? meta.fileName : null,
            wavFileName: meta.wavFileName, updatedAt: new Date().toISOString()
        };
        try { fs.writeFileSync(metaPath, JSON.stringify(metaPayload, null, 2)); } catch {}

        return {
            filePath: finalPath, mp3Path: synth.ext === 'mp3' ? finalPath : null, wavPath,
            fileName: finalFileName, wavFileName: meta.wavFileName, size: synth.audioBuffer.length,
            contentType: synth.contentType, durationMs: synth.durationMs, durationSec: synth.durationSec,
            sampleRate: synth.sampleRate, cacheHit: false, cacheSource: 'generated', prunedOld,
            usedModel: synth.usedModel, usedKeyId: synth.usedKeyId,
            usedBucket: synth.usedBucket || meta.bucketId, usedCategory: synth.usedCategory || meta.bucketCategory,
            bucketAutoUpgraded: meta.bucketAutoUpgraded, styleApplied: synth.styleApplied,
            subChunkCount: synth.subChunkCount, contentHash: meta.contentHash
        };
    })();

    inFlightSynthMap.set(flightKey, workPromise);
    try {
        return await workPromise;
    } finally {
        if (inFlightSynthMap.get(flightKey) === workPromise) inFlightSynthMap.delete(flightKey);
    }
}

module.exports = {
    SUBCHUNK_TIMEOUT_MS,
    synthesizeSingleSubChunk,
    synthesizeWithGeminiRotation,
    getOrGenerateNaturalTts
};
