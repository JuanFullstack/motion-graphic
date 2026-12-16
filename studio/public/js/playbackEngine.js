import {
  Shared, state, el, setStatus, isOverlayMode,
  getSceneTimingList, getTotalDurationSec, findSceneIndexAtTime
} from './state.js';
import { stopAndClearSfx, pauseActiveSfx, resumeActiveSfx, skipSfxBefore } from './sfxEngine.js';
import { seekVisualOnly, setViewMode } from './stagePlayer.js';
import { refreshBucketHealthHint } from './voiceControls.js';
import {
  getLockedTimelineAudioUrl, updatePlayButtonLabel,
  renderSectionsUI, renderTimelineStrip, refreshCacheStatus
} from './sectionsUi.js';

export function stopPlayback(resetTime = true) {
  state.playToken += 1;
  if (state.rafId) cancelAnimationFrame(state.rafId);
  state.rafId = null;
  stopAndClearSfx(true);
  if (state.audioEl) {
    state.audioEl.pause();
    state.audioEl.src = '';
    state.audioEl = null;
  }
  try {
    const vid = el.compFrame.contentWindow?.document?.querySelector('video');
    if (vid) vid.pause();
  } catch {}
  state.isPlaying = false;
  state.isPaused = false;
  state.isSynthesizing = false;
  if (resetTime) {
    state.currentIdx = 0;
    seekVisualOnly(0);
    renderSectionsUI();
    renderTimelineStrip();
  } else {
    updatePlayButtonLabel();
  }
}

export async function fetchSectionAudioUrl(idx) {
  const sec = state.sections[idx];
  if (!sec) return null;
  const lockedUrl = getLockedTimelineAudioUrl(idx);
  if (lockedUrl) {
    const durSec = Number(state.timeline?.scenes?.[idx]?.audioDurationSec || 0);
    if (durSec > 0) state.durationsMs[idx] = Math.round(durSec * 1000);
    setStatus(`Escena ${idx + 1}: AUDIO LOCAL (${state.voice}, ${durSec.toFixed(2)}s)`);
    return lockedUrl;
  }
  const cleanText = Shared.sanitizeAndPhoneticizeTts(sec.text) || sec.text.trim();
  const key = `${state.docSlug}__${state.ttsBucket}__${state.voice}__${state.actingStyle}__${idx}__${cleanText.length}`;
  if (state.audioCache.has(key)) return state.audioCache.get(key);

  const res = await fetch('/api/tts/natural', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: cleanText, voice: state.voice, style: state.actingStyle,
      bucket: state.ttsBucket, docSlug: state.docSlug, sectionIndex: idx
    })
  });
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    throw new Error(errJson.details || errJson.error || 'Error TTS');
  }
  const model = res.headers.get('X-TTS-Model') || state.voice;
  const usedBucket = res.headers.get('X-TTS-Bucket') || state.ttsBucket;
  const hit = res.headers.get('X-TTS-Cache') || 'MISS';
  const durMs = Number(res.headers.get('X-TTS-Duration-Ms') || '0');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  state.audioCache.set(key, url);
  if (durMs > 0) state.durationsMs[idx] = durMs;
  setStatus(`Escena ${idx + 1}: ${hit} [${usedBucket} · ${model}] (${(durMs / 1000).toFixed(2)}s)`);
  refreshCacheStatus();
  refreshBucketHealthHint();
  return url;
}

export function playOverlayVideoFrom(startSec) {
  const token = ++state.playToken;
  if (state.rafId) cancelAnimationFrame(state.rafId);
  const vid = el.compFrame.contentWindow?.document?.querySelector('video');
  if (!vid) {
    setStatus('No se encontró <video> en la composición.');
    return;
  }
  vid.muted = false;
  vid.playbackRate = state.speed;
  vid.currentTime = startSec;
  state.isPlaying = true;
  state.isPaused = false;
  updatePlayButtonLabel();

  const tick = () => {
    if (token !== state.playToken || state.isPaused) return;
    const t = vid.currentTime || 0;
    const newIdx = findSceneIndexAtTime(t);
    if (newIdx !== state.currentIdx) {
      state.currentIdx = newIdx;
      renderSectionsUI();
      renderTimelineStrip();
    }
    seekVisualOnly(t);
    if (!vid.ended && !vid.paused) state.rafId = requestAnimationFrame(tick);
    else if (vid.ended) {
      stopPlayback(false);
      setStatus('Reproducción de video finalizada.');
    }
  };

  vid.play().then(() => { state.rafId = requestAnimationFrame(tick); })
    .catch(err => setStatus(`Error reproduciendo video: ${err.message}`));
}

export async function playSection(idx, offsetInSceneSec = 0) {
  if (state.viewMode === 'mp4') setViewMode('canvas');
  if (isOverlayMode()) {
    const sc = getSceneTimingList()[idx] || { startSec: 0 };
    state.currentIdx = idx;
    renderSectionsUI();
    renderTimelineStrip();
    playOverlayVideoFrom(sc.startSec + offsetInSceneSec);
    return;
  }

  const token = ++state.playToken;
  if (state.rafId) cancelAnimationFrame(state.rafId);
  stopAndClearSfx(true);
  if (state.audioEl) {
    state.audioEl.pause();
    state.audioEl.src = '';
    state.audioEl = null;
  }

  const sc = getSceneTimingList()[idx] || { startSec: 0, endSec: 10, audioDurationSec: 10, sceneDurationSec: 10 };
  const clampedOffset = Math.max(0, Math.min(Number(offsetInSceneSec) || 0, sc.sceneDurationSec));

  state.currentIdx = idx;
  state.isSynthesizing = true;
  state.isPaused = false;
  skipSfxBefore(sc.startSec + clampedOffset);
  state.lastPlaybackSec = sc.startSec + clampedOffset;
  renderSectionsUI();
  renderTimelineStrip();
  seekVisualOnly(sc.startSec + clampedOffset);

  try {
    const url = await fetchSectionAudioUrl(idx);
    if (token !== state.playToken || !url) return;

    const audio = new Audio(url);
    audio.playbackRate = state.speed;
    state.audioEl = audio;
    state.isSynthesizing = false;
    state.isPlaying = true;
    updatePlayButtonLabel();

    if (idx + 1 < state.sections.length) fetchSectionAudioUrl(idx + 1).catch(() => {});

    const syncAudioPosition = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const targetAudioTime = Math.min(clampedOffset, Math.max(0, audio.duration - 0.05));
      if (targetAudioTime > 0.05) audio.currentTime = targetAudioTime;
    };
    if (audio.readyState >= 1) syncAudioPosition();
    else audio.addEventListener('loadedmetadata', syncAudioPosition, { once: true });

    let tailTimerStart = null;
    const syncVisualTick = () => {
      if (token !== state.playToken || !state.audioEl || state.isPaused) return;
      if (!audio.ended && !audio.paused) {
        seekVisualOnly(sc.startSec + audio.currentTime);
        state.rafId = requestAnimationFrame(syncVisualTick);
      } else if (audio.ended) {
        if (tailTimerStart === null) tailTimerStart = performance.now();
        const audioDur = Number.isFinite(audio.duration) ? audio.duration : sc.audioDurationSec;
        const pos = sc.startSec + audioDur + ((performance.now() - tailTimerStart) / 1000) * state.speed;
        if (pos < sc.endSec) {
          seekVisualOnly(pos);
          state.rafId = requestAnimationFrame(syncVisualTick);
        } else if (idx + 1 < state.sections.length) {
          playSection(idx + 1, 0);
        } else {
          seekVisualOnly(sc.endSec);
          stopPlayback(false);
          setStatus('Reproducción completa finalizada.');
        }
      }
    };

    audio.onended = () => {
      if (token !== state.playToken) return;
      if (tailTimerStart === null) tailTimerStart = performance.now();
    };

    await audio.play();
    state.rafId = requestAnimationFrame(syncVisualTick);
  } catch (err) {
    state.isSynthesizing = false;
    state.isPlaying = false;
    updatePlayButtonLabel();
    setStatus(`Error al sintetizar: ${err.message}`);
  }
}

export function selectAndPlaySection(idx) {
  stopPlayback(false);
  playSection(idx, 0);
}

export function togglePlayPause() {
  if (state.isSynthesizing) return;

  if (isOverlayMode()) {
    const vid = el.compFrame.contentWindow?.document?.querySelector('video');
    if (state.isPlaying && !state.isPaused && vid) {
      vid.pause();
      state.isPaused = true;
      if (state.rafId) cancelAnimationFrame(state.rafId);
      updatePlayButtonLabel();
    } else if (state.isPaused && vid) {
      playOverlayVideoFrom(vid.currentTime || state.currentTimeSec);
    } else {
      const total = getTotalDurationSec();
      playOverlayVideoFrom(state.currentTimeSec >= total - 0.1 ? 0 : state.currentTimeSec);
    }
    return;
  }

  if (state.isPlaying && !state.isPaused && state.audioEl) {
    state.audioEl.pause();
    pauseActiveSfx();
    state.isPaused = true;
    if (state.rafId) cancelAnimationFrame(state.rafId);
    updatePlayButtonLabel();
    return;
  }

  if (state.isPaused && state.audioEl) {
    state.isPaused = false;
    state.audioEl.playbackRate = state.speed;
    state.audioEl.play();
    resumeActiveSfx();
    updatePlayButtonLabel();
    const sc = getSceneTimingList()[state.currentIdx] || { startSec: 0, endSec: 10, audioDurationSec: 10 };
    const token = state.playToken;
    let tailTimerStart = null;
    const resumeTick = () => {
      if (token !== state.playToken || state.isPaused || !state.audioEl) return;
      if (!state.audioEl.ended && !state.audioEl.paused) {
        seekVisualOnly(sc.startSec + state.audioEl.currentTime);
        state.rafId = requestAnimationFrame(resumeTick);
      } else if (state.audioEl.ended) {
        if (tailTimerStart === null) tailTimerStart = performance.now();
        const audioDur = Number.isFinite(state.audioEl.duration) ? state.audioEl.duration : sc.audioDurationSec;
        const pos = sc.startSec + audioDur + ((performance.now() - tailTimerStart) / 1000) * state.speed;
        if (pos < sc.endSec) {
          seekVisualOnly(pos);
          state.rafId = requestAnimationFrame(resumeTick);
        } else if (state.currentIdx + 1 < state.sections.length) {
          playSection(state.currentIdx + 1, 0);
        } else {
          seekVisualOnly(sc.endSec);
          stopPlayback(false);
        }
      }
    };
    state.rafId = requestAnimationFrame(resumeTick);
    return;
  }

  const total = getTotalDurationSec();
  const startAt = state.currentTimeSec >= total - 0.1 ? 0 : state.currentTimeSec;
  const idx = findSceneIndexAtTime(startAt);
  const sc = getSceneTimingList()[idx] || { startSec: 0 };
  playSection(idx, Math.max(0, startAt - sc.startSec));
}
