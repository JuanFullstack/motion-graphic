/**
 * Fachada de compatibilidad hacia atrás para el subsistema TTS modular (`api/services/tts/*`).
 * Mantiene el 100% de las exportaciones esperadas por rutas, CLI y timelineSyncService.
 */
const voiceCatalog = require('./tts/voiceCatalog');
const audioCodec = require('./tts/audioCodec');
const cacheStore = require('./tts/cacheStore');
const orchestrator = require('./tts/orchestrator');

function getExtendedVoicesCatalog(opts = {}) {
    return voiceCatalog.getExtendedVoicesCatalog({
        ...opts,
        cacheDir: opts.cacheDir || cacheStore.resolveNaturalAudioCacheDir()
    });
}

module.exports = {
    NATURAL_VOICES: voiceCatalog.NATURAL_VOICES,
    CLASSIC_VOICE_NAMES: voiceCatalog.CLASSIC_VOICE_NAMES,
    DEFAULT_ACTING_STYLE: voiceCatalog.DEFAULT_ACTING_STYLE,
    ACTING_STYLE_PRESETS: voiceCatalog.ACTING_STYLE_PRESETS,
    DEFAULT_TTS_BUCKET: voiceCatalog.DEFAULT_TTS_BUCKET,
    TTS_BUCKET_CATEGORIES: voiceCatalog.TTS_BUCKET_CATEGORIES,
    TTS_BUCKETS: voiceCatalog.TTS_BUCKETS,
    normalizeVoiceId: voiceCatalog.normalizeVoiceId,
    isClassicVoice: voiceCatalog.isClassicVoice,
    isExtended38Voice: voiceCatalog.isExtended38Voice,
    resolveTtsBucket: voiceCatalog.resolveTtsBucket,
    getBucketQuotaStatus: voiceCatalog.getBucketQuotaStatus,
    getExtendedVoicesCatalog,
    resolveNaturalAudioCacheDir: cacheStore.resolveNaturalAudioCacheDir,
    buildNaturalSlotKeys: cacheStore.buildNaturalSlotKeys,
    getOrGenerateNaturalTts: orchestrator.getOrGenerateNaturalTts,
    getNaturalCacheStatus: cacheStore.getNaturalCacheStatus,
    purgeNaturalDocCache: cacheStore.purgeNaturalDocCache,
    wrapPcm16ToWavBuffer: audioCodec.wrapPcm16ToWavBuffer
};
