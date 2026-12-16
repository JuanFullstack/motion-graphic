const fs = require('fs');
const { execFileSync } = require('child_process');

const MP3_BITRATE_KBPS = 48;
let cachedMp3EncoderCtor = null;

function parsePcmSampleRate(mimeType) {
    if (mimeType) {
        const match = String(mimeType).match(/rate=(\d+)/i);
        if (match) {
            const parsed = Number(match[1]);
            if (parsed >= 8000 && parsed <= 96000) return parsed;
        }
    }
    return 24000;
}

function isWavBuffer(buf, mimeType) {
    if (mimeType && String(mimeType).toLowerCase().includes('wav')) return true;
    return (
        buf.length >= 12 &&
        buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
        buf[8] === 0x57 && buf[9] === 0x41 && buf[10] === 0x56 && buf[11] === 0x45
    );
}

function extractPcm16AndRate(buf, mimeType) {
    if (!isWavBuffer(buf, mimeType)) {
        const evenLen = buf.length - (buf.length % 2);
        return {
            pcm: buf.subarray(0, evenLen),
            sampleRate: parsePcmSampleRate(mimeType)
        };
    }

    let sampleRate = 24000;
    let offset = 12;
    while (offset + 8 <= buf.length) {
        const chunkId = buf.toString('ascii', offset, offset + 4);
        const chunkSize = buf.readUInt32LE(offset + 4);
        const dataStart = offset + 8;

        if (chunkId === 'fmt ' && dataStart + 8 <= buf.length) {
            const sr = buf.readUInt32LE(dataStart + 4);
            if (sr >= 8000 && sr <= 96000) sampleRate = sr;
        } else if (chunkId === 'data') {
            const end = Math.min(buf.length, dataStart + chunkSize);
            const raw = buf.subarray(dataStart, end);
            const evenLen = raw.length - (raw.length % 2);
            return { pcm: raw.subarray(0, evenLen), sampleRate };
        }

        offset = dataStart + chunkSize + (chunkSize % 2);
    }

    const fallback = buf.length > 44 ? buf.subarray(44) : buf;
    return {
        pcm: fallback.subarray(0, fallback.length - (fallback.length % 2)),
        sampleRate
    };
}

function wrapPcm16ToWavBuffer(pcmBuf, sampleRate = 24000) {
    const pcmLen = pcmBuf.length - (pcmBuf.length % 2);
    const header = Buffer.alloc(44);
    header.write('RIFF', 0, 'ascii');
    header.writeUInt32LE(36 + pcmLen, 4);
    header.write('WAVE', 8, 'ascii');
    header.write('fmt ', 12, 'ascii');
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(sampleRate * 2, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write('data', 36, 'ascii');
    header.writeUInt32LE(pcmLen, 40);
    return Buffer.concat([header, pcmBuf.subarray(0, pcmLen)]);
}

async function encodePcm16ToMp3Buffer(pcmBuf, sampleRate = 24000, kbps = MP3_BITRATE_KBPS) {
    if (!cachedMp3EncoderCtor) {
        const lame = await import('@breezystack/lamejs');
        cachedMp3EncoderCtor = lame.Mp3Encoder || lame.default?.Mp3Encoder;
    }
    if (!cachedMp3EncoderCtor) {
        throw new Error('Mp3Encoder no disponible');
    }

    const sampleCount = Math.floor(pcmBuf.length / 2);
    const samples = new Int16Array(pcmBuf.buffer, pcmBuf.byteOffset, sampleCount);
    const encoder = new cachedMp3EncoderCtor(1, sampleRate, kbps);
    const frameSize = 1152;
    const mp3Parts = [];

    for (let i = 0; i < samples.length; i += frameSize) {
        const chunk = samples.subarray(i, Math.min(i + frameSize, samples.length));
        const encoded = encoder.encodeBuffer(chunk);
        if (encoded && encoded.length > 0) {
            mp3Parts.push(Buffer.from(encoded));
        }
    }
    const flushed = encoder.flush();
    if (flushed && flushed.length > 0) {
        mp3Parts.push(Buffer.from(flushed));
    }

    return Buffer.concat(mp3Parts);
}

function probeAudioDurationMs(filePath) {
    if (!filePath || !fs.existsSync(filePath)) return null;

    if (filePath.endsWith('.wav')) {
        try {
            const buf = fs.readFileSync(filePath);
            const { pcm, sampleRate } = extractPcm16AndRate(buf, 'audio/wav');
            if (pcm.length > 0 && sampleRate > 0) {
                return Math.round((pcm.length / (sampleRate * 2)) * 1000);
            }
        } catch {}
    }

    try {
        const out = execFileSync(
            'ffprobe',
            ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
            { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
        ).trim();
        const sec = Number(out);
        if (Number.isFinite(sec) && sec > 0) {
            return Math.round(sec * 1000);
        }
    } catch {}

    return null;
}

module.exports = {
    MP3_BITRATE_KBPS,
    parsePcmSampleRate,
    isWavBuffer,
    extractPcm16AndRate,
    wrapPcm16ToWavBuffer,
    encodePcm16ToMp3Buffer,
    probeAudioDurationMs
};
