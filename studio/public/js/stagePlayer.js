import { state, el, setStatus, getTotalDurationSec } from './state.js';
import { syncSfxAtTime } from './sfxEngine.js';

let stopPlaybackCb = () => {};

export function registerStopPlayback(fn) {
  stopPlaybackCb = fn;
}

export function scaleIframe() {
  const w = el.stageViewport.clientWidth;
  const h = el.stageViewport.clientHeight;
  if (!w || !h) return;
  const compW = Number(state.activeProject?.width) || 1920;
  const compH = Number(state.activeProject?.height) || 1080;
  const ratio = Math.min(w / compW, h / compH);
  const scaledW = compW * ratio;
  const scaledH = compH * ratio;
  el.compFrame.style.width = `${compW}px`;
  el.compFrame.style.height = `${compH}px`;
  el.compFrame.style.left = `${(w - scaledW) / 2}px`;
  el.compFrame.style.top = `${(h - scaledH) / 2}px`;
  el.compFrame.style.transform = `scale(${ratio})`;
}

export function seekVisualOnly(sec) {
  const total = getTotalDurationSec();
  const prevSec = state.lastPlaybackSec;
  const t = Math.max(0, Math.min(Number(sec) || 0, total));
  state.currentTimeSec = t;
  state.lastPlaybackSec = t;
  el.scrubber.max = String(total.toFixed(2));
  el.scrubber.value = String(t);
  el.timeLabel.textContent = `${t.toFixed(2)}s / ${total.toFixed(2)}s`;
  try {
    const doc = el.compFrame.contentWindow;
    const tl = doc?.__timelines?.main;
    if (tl) tl.seek(t);
    const vid = doc?.document?.querySelector('video');
    if (vid && Math.abs(vid.currentTime - t) > 0.12) {
      vid.currentTime = Math.min(t, vid.duration || t);
    }
  } catch {}
  if (state.isPlaying && !state.isPaused) {
    syncSfxAtTime(prevSec, t);
  }
}

export function setViewMode(mode) {
  state.viewMode = mode;
  el.tabCanvas.classList.toggle('active', mode === 'canvas');
  el.tabMp4.classList.toggle('active', mode === 'mp4');
  if (mode === 'mp4' && state.activeProject?.renderExists) {
    stopPlaybackCb(false);
    el.stageViewport.style.display = 'none';
    el.scrubberRow.style.display = 'none';
    el.mp4Player.style.display = 'block';
    el.mp4Player.src = `${state.activeProject.renderUrl}?t=${Date.now()}`;
  } else {
    el.mp4Player.pause();
    el.mp4Player.style.display = 'none';
    el.stageViewport.style.display = 'block';
    el.scrubberRow.style.display = 'flex';
    scaleIframe();
  }
}

export function isStageFullscreen() {
  return document.fullscreenElement === el.stageCard || document.webkitFullscreenElement === el.stageCard;
}

export function updateFullscreenButton() {
  const fs = isStageFullscreen();
  el.btnFullscreen.textContent = fs ? '✕ Salir pantalla completa' : '⛶ Pantalla completa';
  el.btnFullscreen.title = fs
    ? 'Salir de pantalla completa (Esc / F)'
    : 'Ver video en pantalla completa (tecla F)';
  requestAnimationFrame(scaleIframe);
  setTimeout(scaleIframe, 80);
}

export async function toggleFullscreen() {
  try {
    if (isStageFullscreen()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else {
      if (el.stageCard.requestFullscreen) await el.stageCard.requestFullscreen();
      else if (el.stageCard.webkitRequestFullscreen) el.stageCard.webkitRequestFullscreen();
    }
  } catch (err) {
    setStatus(`No se pudo cambiar a pantalla completa: ${err.message}`);
  }
}

export function initStagePlayer() {
  window.addEventListener('resize', scaleIframe);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => scaleIframe()).observe(el.stageViewport);
  }
  el.compFrame.addEventListener('load', () => {
    scaleIframe();
    seekVisualOnly(state.currentTimeSec);
  });
  el.tabCanvas.onclick = () => setViewMode('canvas');
  el.tabMp4.onclick = () => {
    if (!state.activeProject?.renderExists) {
      setStatus('Este proyecto aún no tiene MP4 exportado. Tocá "🎬 Renderizar MP4".');
      return;
    }
    setViewMode('mp4');
  };
  el.btnFullscreen.onclick = toggleFullscreen;
  document.addEventListener('fullscreenchange', updateFullscreenButton);
  document.addEventListener('webkitfullscreenchange', updateFullscreenButton);
}
