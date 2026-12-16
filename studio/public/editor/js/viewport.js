import { editorState, notify, recomputeTotalDuration } from './state.js';
import { getClipTransformAt, getClipEffectsAt, computeTransitionState } from './keyframes.js';

const mediaElements = new Map(); // clipId -> HTMLVideoElement | HTMLAudioElement | HTMLImageElement
let rafId = null;
let lastFrameTs = 0;

export function formatTimecode(sec, fps = 24) {
  const s = Math.max(0, Number(sec) || 0);
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  const ff = Math.floor((s % 1) * fps);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
}

export function sizeViewportFrame() {
  const stage = document.getElementById('viewportStage');
  const frame = document.getElementById('compFrame');
  if (!stage || !frame || !editorState.nle) return;
  const compW = Number(editorState.nle.width) || 1280;
  const compH = Number(editorState.nle.height) || 720;
  const availW = Math.max(120, stage.clientWidth - 16);
  const availH = Math.max(120, stage.clientHeight - 16);
  const scale = Math.min(availW / compW, availH / compH);
  frame.style.width = `${Math.round(compW * scale)}px`;
  frame.style.height = `${Math.round(compH * scale)}px`;
  frame.dataset.scale = String(scale);
  frame.dataset.compW = String(compW);
  frame.dataset.compH = String(compH);
}

function getOrCreateMediaEl(clip) {
  const wantedSrc = (clip.type === 'video' && editorState.useProxies && clip.proxyUrl) ? clip.proxyUrl : clip.src;
  const existing = mediaElements.get(clip.id);
  if (existing && existing.dataset.src === wantedSrc) return existing;

  if (existing) {
    try { existing.pause?.(); existing.src = ''; } catch {}
  }

  let node;
  if (clip.type === 'video') {
    node = document.createElement('video');
    node.playsInline = true;
    node.preload = 'auto';
    node.src = wantedSrc;
  } else if (clip.type === 'audio') {
    node = document.createElement('audio');
    node.preload = 'auto';
    node.src = wantedSrc;
  } else {
    node = document.createElement('img');
    node.src = wantedSrc;
  }
  node.dataset.src = wantedSrc;
  mediaElements.set(clip.id, node);
  return node;
}

function buildFilterString(fx, extraBlur = 0) {
  const totalBlur = Math.max(0, (fx.blur || 0) + (fx.motionBlur || 0) * 0.6 + extraBlur);
  const parts = [];
  if (totalBlur > 0.1) parts.push(`blur(${totalBlur.toFixed(1)}px)`);
  if (fx.brightness !== 100) parts.push(`brightness(${fx.brightness}%)`);
  if (fx.contrast !== 100) parts.push(`contrast(${fx.contrast}%)`);
  if (fx.saturate !== 100) parts.push(`saturate(${fx.saturate}%)`);
  if (fx.hueRotate) parts.push(`hue-rotate(${fx.hueRotate}deg)`);
  if (fx.glow > 0) parts.push(`drop-shadow(0 0 ${fx.glow}px rgba(255,255,255,0.7))`);
  return parts.join(' ');
}

function computeAudioGain(clip, track, localT, isVoiceSpeaking) {
  if (track.muted) return 0;
  let vol = Math.max(0, Math.min(2, Number(clip.volume ?? 1) * Number(track.volume ?? 1)));
  if (clip.fadeInSec > 0 && localT < clip.fadeInSec) {
    vol *= Math.max(0, localT / clip.fadeInSec);
  }
  const rem = clip.durationSec - localT;
  if (clip.fadeOutSec > 0 && rem < clip.fadeOutSec) {
    vol *= Math.max(0, rem / clip.fadeOutSec);
  }
  if (track.ducking && isVoiceSpeaking) vol *= 0.25;
  return Math.max(0, Math.min(1, vol));
}

export function renderViewportFrame() {
  const nle = editorState.nle;
  const layersEl = document.getElementById('compLayers');
  const tcEl = document.getElementById('timecodeLabel');
  const frameEl = document.getElementById('compFrame');
  if (!nle || !layersEl || !frameEl) return;

  const t = editorState.currentTimeSec;
  const fps = Number(nle.fps) || 24;
  if (tcEl) tcEl.textContent = `${formatTimecode(t, fps)} / ${formatTimecode(nle.durationSec, fps)}`;

  const scale = Number(frameEl.dataset.scale) || 0.5;
  frameEl.style.background = nle.background || '#050811';

  const trackMap = new Map(nle.tracks.map((tr, idx) => [tr.id, { tr, idx }]));
  const activeClips = nle.clips.filter(c => t >= c.startSec && t < c.startSec + c.durationSec);
  const voiceTrackIds = new Set(nle.tracks.filter(tr => tr.id === 'trk_a1').map(tr => tr.id));
  const isVoiceSpeaking = activeClips.some(c => voiceTrackIds.has(c.trackId));

  // Pause inactive audio/video elements
  const activeIds = new Set(activeClips.map(c => c.id));
  for (const [cid, node] of mediaElements.entries()) {
    if (!activeIds.has(cid) && (node.tagName === 'VIDEO' || node.tagName === 'AUDIO')) {
      if (!node.paused) node.pause();
    }
  }

  // Sort tracks bottom-to-top (last track in list is bottom layer, top track in list is foreground)
  const visualClips = activeClips
    .filter(c => c.type !== 'audio')
    .filter(c => trackMap.get(c.trackId)?.tr?.visible !== false)
    .sort((a, b) => (trackMap.get(b.trackId)?.idx ?? 0) - (trackMap.get(a.trackId)?.idx ?? 0));

  // Combine global Adjustment Layer filters
  let adjFilter = '';
  let adjVignette = 0;
  for (const c of visualClips) {
    if (c.type === 'adjustment') {
      const fx = getClipEffectsAt(c, t - c.startSec);
      adjFilter += ' ' + buildFilterString(fx);
      adjVignette = Math.max(adjVignette, fx.vignette || 0);
    }
  }

  layersEl.innerHTML = '';
  layersEl.style.filter = adjFilter.trim();

  for (const clip of visualClips) {
    if (clip.type === 'adjustment') continue;
    const localT = t - clip.startSec;
    const tr = getClipTransformAt(clip, localT);
    const fx = getClipEffectsAt(clip, localT);
    const trans = computeTransitionState(clip, localT);

    const shakeX = fx.shake ? Math.sin(t * 47) * fx.shake : 0;
    const shakeY = fx.shake ? Math.cos(t * 53) * fx.shake : 0;
    const glitchDx = fx.glitch ? (Math.sin(t * 95) > 0.72 ? (fx.glitch * 0.4) : 0) : 0;

    const layer = document.createElement('div');
    layer.className = 'comp-layer';
    layer.dataset.clipId = clip.id;
    layer.style.opacity = String(Math.max(0, Math.min(1, tr.opacity * trans.opacityMul)));
    layer.style.transformOrigin = `${tr.anchorX}% ${tr.anchorY}%`;
    const tx = (tr.x + trans.dx + shakeX + glitchDx) * scale;
    const ty = (tr.y + trans.dy + shakeY) * scale;
    layer.style.transform = `translate(${tx}px, ${ty}px) scale(${tr.scale * trans.scaleMul}) rotate(${tr.rotation}deg)`;
    layer.style.filter = buildFilterString(fx, trans.extraBlur);
    layer.style.mixBlendMode = fx.blendMode || 'normal';

    if (trans.clipPath) {
      layer.style.clipPath = trans.clipPath;
    } else if (fx.maskShape === 'circle') {
      layer.style.clipPath = 'circle(42% at 50% 50%)';
    } else if (fx.maskShape === 'rounded') {
      layer.style.clipPath = 'inset(6% round 28px)';
    } else if (tr.cropTop || tr.cropRight || tr.cropBottom || tr.cropLeft) {
      layer.style.clipPath = `inset(${tr.cropTop}% ${tr.cropRight}% ${tr.cropBottom}% ${tr.cropLeft}%)`;
    }

    if (clip.type === 'text') {
      const box = document.createElement('div');
      box.className = 'comp-text-box';
      box.style.fontSize = `${Math.max(10, Math.round((clip.fontSize || 56) * scale))}px`;
      box.style.color = clip.textColor || '#f8fafc';
      const inner = document.createElement('span');
      inner.style.cssText = `padding:${Math.round(10 * scale)}px ${Math.round(18 * scale)}px; border-radius:${Math.round(10 * scale)}px; background:${clip.bgColor || 'transparent'};`;
      inner.textContent = clip.text || '';
      box.appendChild(inner);
      layer.appendChild(box);
    } else {
      const mediaNode = getOrCreateMediaEl(clip);
      if (clip.type === 'video') {
        const speed = Math.max(0.1, Number(clip.speed) || 1);
        const srcTime = clip.freezeFrame
          ? (Number(clip.trimInSec) || 0)
          : ((Number(clip.trimInSec) || 0) + localT * speed);
        const trackObj = trackMap.get(clip.trackId)?.tr || {};
        mediaNode.volume = computeAudioGain(clip, trackObj, localT, isVoiceSpeaking);
        mediaNode.playbackRate = Math.max(0.25, Math.min(4, speed));
        if (Math.abs((mediaNode.currentTime || 0) - srcTime) > (editorState.isPlaying ? 0.25 : 0.04)) {
          try { mediaNode.currentTime = Math.max(0, srcTime); } catch {}
        }
        if (editorState.isPlaying && !clip.freezeFrame) {
          if (mediaNode.paused) mediaNode.play().catch(() => {});
        } else if (!mediaNode.paused) {
          mediaNode.pause();
        }
      }
      layer.appendChild(mediaNode);
    }
    layersEl.appendChild(layer);
  }

  if (adjVignette > 0) {
    const vig = document.createElement('div');
    vig.style.cssText = `position:absolute; inset:0; pointer-events:none; background:radial-gradient(circle, transparent 48%, rgba(0,0,0,${Math.min(0.9, adjVignette / 100)}) 100%);`;
    layersEl.appendChild(vig);
  }

  // Sync active audio clips
  for (const clip of activeClips.filter(c => c.type === 'audio')) {
    const trackObj = trackMap.get(clip.trackId)?.tr || {};
    const audio = getOrCreateMediaEl(clip);
    const localT = t - clip.startSec;
    const speed = Math.max(0.25, Math.min(4, Number(clip.speed) || 1));
    const srcTime = (Number(clip.trimInSec) || 0) + localT * speed;
    audio.volume = computeAudioGain(clip, trackObj, localT, isVoiceSpeaking);
    audio.playbackRate = speed;
    if (editorState.isPlaying && !trackObj.muted) {
      if (Math.abs((audio.currentTime || 0) - srcTime) > 0.22) {
        try { audio.currentTime = Math.max(0, srcTime); } catch {}
      }
      if (audio.paused) audio.play().catch(() => {});
    } else if (!audio.paused) {
      audio.pause();
    }
  }
}

export function setPlayheadTime(sec) {
  const maxDur = editorState.nle ? recomputeTotalDuration() : 20;
  editorState.currentTimeSec = Math.max(0, Math.min(maxDur, Number(sec) || 0));
  renderViewportFrame();
  notify('time');
}

export function pausePlayback() {
  editorState.isPlaying = false;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
  for (const node of mediaElements.values()) {
    if (node.tagName === 'VIDEO' || node.tagName === 'AUDIO') {
      try { node.pause(); } catch {}
    }
  }
  const btn = document.getElementById('btnPlayPause');
  if (btn) btn.textContent = '▶ Play';
  notify('playback');
}

export function togglePlayback() {
  if (editorState.isPlaying) {
    pausePlayback();
    return;
  }
  editorState.isPlaying = true;
  lastFrameTs = performance.now();
  const btn = document.getElementById('btnPlayPause');
  if (btn) btn.textContent = '❚❚ Pausa';
  const tick = now => {
    if (!editorState.isPlaying) return;
    const dt = Math.min(0.1, (now - lastFrameTs) / 1000);
    lastFrameTs = now;
    const nextT = editorState.currentTimeSec + dt;
    const maxDur = editorState.nle?.durationSec || 20;
    if (nextT >= maxDur) {
      setPlayheadTime(0);
      pausePlayback();
      return;
    }
    editorState.currentTimeSec = nextT;
    renderViewportFrame();
    notify('time');
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

export function initViewportResize() {
  window.addEventListener('resize', () => {
    sizeViewportFrame();
    renderViewportFrame();
    notify('resize');
  });
}
