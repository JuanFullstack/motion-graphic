import { state, el } from './state.js';

export function getIframeAudioCues() {
  try {
    const doc = el.compFrame.contentWindow?.document;
    if (!doc) return [];
    const nodes = Array.from(doc.querySelectorAll('audio.clip, audio[src]'));
    const cues = [];
    nodes.forEach((node, idx) => {
      const rawSrc = node.getAttribute('src') || '';
      const id = node.getAttribute('id') || '';
      if (!rawSrc || /^voice-/i.test(id) || /(^|\/)voice[_-]/i.test(rawSrc)) return;
      let url = rawSrc;
      try { url = new URL(rawSrc, doc.baseURI).href; } catch {}
      const start = Math.max(0, Number(node.getAttribute('data-start') || 0));
      const rawDur = Number(node.getAttribute('data-duration') || 0);
      const dur = rawDur > 0 ? rawDur : 10;
      const volAttr = node.getAttribute('data-volume');
      const volume = Math.min(1, Math.max(0, volAttr === null ? 0.5 : Number(volAttr)));
      cues.push({ key: `${idx}|${id}|${rawSrc}|${start}`, url, start, dur, volume });
    });
    return cues;
  } catch {
    return [];
  }
}

export function preloadIframeSfx() {
  getIframeAudioCues().forEach(cue => {
    if (!state.sfxPreloadCache.has(cue.url)) {
      const pre = new Audio(cue.url);
      pre.preload = 'auto';
      state.sfxPreloadCache.set(cue.url, pre);
    }
  });
}

export function stopAndClearSfx(clearFired = true) {
  for (const item of state.activeSfx) {
    try { item.audio.pause(); item.audio.src = ''; } catch {}
  }
  state.activeSfx = [];
  if (clearFired) state.sfxFiredKeys.clear();
}

export function pauseActiveSfx() {
  for (const item of state.activeSfx) {
    try { item.audio.pause(); } catch {}
  }
}

export function resumeActiveSfx() {
  for (const item of state.activeSfx) {
    try {
      item.audio.playbackRate = state.speed;
      if (!item.audio.ended) item.audio.play().catch(() => {});
    } catch {}
  }
}

export function skipSfxBefore(sec) {
  state.sfxFiredKeys.clear();
  getIframeAudioCues().forEach(cue => {
    const isLongBedAtPos = cue.dur > 2.5 && sec >= cue.start && sec < cue.start + cue.dur - 0.15;
    if (cue.start < sec - 0.08 && !isLongBedAtPos) {
      state.sfxFiredKeys.add(cue.key);
    }
  });
}

export function syncSfxAtTime(prevSec, sec) {
  const remaining = [];
  for (const item of state.activeSfx) {
    if (sec >= item.endSec || item.audio.ended) {
      try { item.audio.pause(); item.audio.src = ''; } catch {}
    } else {
      remaining.push(item);
    }
  }
  state.activeSfx = remaining;

  for (const cue of getIframeAudioCues()) {
    if (state.sfxFiredKeys.has(cue.key)) continue;
    const endSec = cue.start + cue.dur;
    const isLongBedAtPos = cue.dur > 2.5 && sec >= cue.start && sec < endSec - 0.15;
    const crossed = sec >= cue.start && sec < endSec && prevSec <= cue.start + 0.12;
    if (crossed || isLongBedAtPos) {
      state.sfxFiredKeys.add(cue.key);
      const sfx = new Audio(cue.url);
      sfx.volume = cue.volume;
      sfx.playbackRate = state.speed;
      const offset = Math.max(0, sec - cue.start);
      if (offset > 0.1) {
        const seekOffset = () => {
          if (Number.isFinite(sfx.duration) && offset < sfx.duration - 0.05) {
            sfx.currentTime = offset;
          }
        };
        if (sfx.readyState >= 1) seekOffset();
        else sfx.addEventListener('loadedmetadata', seekOffset, { once: true });
      }
      state.activeSfx.push({ audio: sfx, endSec });
      sfx.play().catch(() => {});
    }
  }
}
