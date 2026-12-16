import { saveNleProjectApi } from './api.js';

export const editorState = {
  projects: [],
  slug: '',
  projectMeta: null,
  nle: null,
  media: [],
  studioSfx: [],
  audioStudio: null,
  peaksCache: new Map(),
  selectedClipId: null,
  activeLeftTab: 'media',
  currentTimeSec: 0,
  isPlaying: false,
  pxPerSec: 56,
  snapEnabled: true,
  useProxies: true,
  undoStack: [],
  redoStack: [],
  dirty: false,
  saveTimer: null
};

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify(reason = 'update') {
  for (const fn of listeners) fn(reason);
}

export function setStatus(msg) {
  const node = document.getElementById('statusText');
  if (node) node.textContent = msg;
}

export function pushUndoSnapshot() {
  if (!editorState.nle) return;
  editorState.undoStack.push(JSON.stringify(editorState.nle));
  if (editorState.undoStack.length > 50) editorState.undoStack.shift();
  editorState.redoStack = [];
  editorState.dirty = true;
  scheduleAutoSave();
}

export function undo() {
  if (!editorState.undoStack.length) return;
  editorState.redoStack.push(JSON.stringify(editorState.nle));
  editorState.nle = JSON.parse(editorState.undoStack.pop());
  editorState.dirty = true;
  notify('history');
  scheduleAutoSave();
}

export function redo() {
  if (!editorState.redoStack.length) return;
  editorState.undoStack.push(JSON.stringify(editorState.nle));
  editorState.nle = JSON.parse(editorState.redoStack.pop());
  editorState.dirty = true;
  notify('history');
  scheduleAutoSave();
}

export function scheduleAutoSave() {
  clearTimeout(editorState.saveTimer);
  editorState.saveTimer = setTimeout(() => {
    saveNow(true);
  }, 1500);
}

export async function saveNow(silent = false) {
  if (!editorState.slug || !editorState.nle) return;
  clearTimeout(editorState.saveTimer);
  try {
    recomputeTotalDuration();
    await saveNleProjectApi(editorState.slug, editorState.nle);
    editorState.dirty = false;
    if (!silent) setStatus(`Proyecto guardado (${editorState.slug}/nle.json).`);
  } catch (err) {
    setStatus(`Error guardando: ${err.message}`);
  }
}

export function getSelectedClip() {
  if (!editorState.nle || !editorState.selectedClipId) return null;
  return editorState.nle.clips.find(c => c.id === editorState.selectedClipId) || null;
}

export function selectClip(clipId) {
  editorState.selectedClipId = clipId;
  notify('selection');
}

export function recomputeTotalDuration() {
  if (!editorState.nle) return 20;
  let maxEnd = 10;
  for (const c of editorState.nle.clips) {
    maxEnd = Math.max(maxEnd, (Number(c.startSec) || 0) + (Number(c.durationSec) || 0));
  }
  editorState.nle.durationSec = Number(Math.max(maxEnd + 2, 10).toFixed(2));
  return editorState.nle.durationSec;
}

export function snapTime(rawSec, excludeClipId = null) {
  if (!editorState.snapEnabled || !editorState.nle) return Math.max(0, rawSec);
  const threshold = Math.max(0.08, 10 / editorState.pxPerSec);
  const candidates = [0, editorState.currentTimeSec];
  for (const c of editorState.nle.clips) {
    if (c.id === excludeClipId) continue;
    candidates.push(c.startSec, c.startSec + c.durationSec);
  }
  let best = rawSec;
  let bestDist = threshold;
  for (const cand of candidates) {
    const d = Math.abs(rawSec - cand);
    if (d < bestDist) {
      bestDist = d;
      best = cand;
    }
  }
  return Math.max(0, Number(best.toFixed(3)));
}

export function addClipFromMedia(item, trackIdOverride = null) {
  if (!editorState.nle) return null;
  pushUndoSnapshot();
  const trackType = item.type === 'audio' ? 'audio' : 'video';
  const track = trackIdOverride
    ? editorState.nle.tracks.find(t => t.id === trackIdOverride)
    : editorState.nle.tracks.find(t => t.type === trackType && !t.locked);
  const targetTrackId = track?.id || editorState.nle.tracks[0].id;
  const dur = Math.max(0.5, Number(item.durationSec) || 5);
  const clip = {
    id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    trackId: targetTrackId,
    type: item.type,
    name: item.name,
    src: item.url,
    proxyUrl: item.proxyUrl || null,
    peaksUrl: item.peaksUrl || null,
    relPath: item.relPath,
    startSec: Number(editorState.currentTimeSec.toFixed(3)),
    durationSec: dur,
    sourceDurationSec: dur,
    trimInSec: 0,
    speed: 1,
    reverse: false,
    freezeFrame: false,
    volume: 1,
    fadeInSec: 0,
    fadeOutSec: 0,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, anchorX: 50, anchorY: 50, cropTop: 0, cropRight: 0, cropBottom: 0, cropLeft: 0 },
    effects: { blur: 0, motionBlur: 0, brightness: 100, contrast: 100, saturate: 100, hueRotate: 0, vignette: 0, glow: 0, shake: 0, glitch: 0, pixelate: 0, blendMode: 'normal', maskShape: 'none', maskFeather: 0 },
    keyframes: {},
    transitionIn: { type: 'none', durationSec: 0.45 },
    transitionOut: { type: 'none', durationSec: 0.45 }
  };
  editorState.nle.clips.push(clip);
  recomputeTotalDuration();
  editorState.selectedClipId = clip.id;
  notify('clips');
  return clip;
}

export function addTextClip(preset = 'title') {
  if (!editorState.nle) return null;
  pushUndoSnapshot();
  const track = editorState.nle.tracks.find(t => t.type === 'text') || editorState.nle.tracks[0];
  const isSub = preset === 'lower_third';
  const clip = {
    id: `txt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    trackId: track.id,
    type: 'text',
    name: isSub ? 'Zócalo / Lower Third' : 'Título Principal',
    text: isSub ? 'Subtítulo destacado\nTexto de apoyo claro' : 'TÍTULO DE IMPACTO',
    fontSize: isSub ? 34 : 64,
    textColor: '#f8fafc',
    bgColor: isSub ? 'rgba(15, 23, 42, 0.82)' : 'transparent',
    startSec: Number(editorState.currentTimeSec.toFixed(3)),
    durationSec: 4,
    transform: { x: 0, y: isSub ? 220 : 0, scale: 1, rotation: 0, opacity: 1, anchorX: 50, anchorY: 50 },
    effects: { blur: 0, brightness: 100, contrast: 100, saturate: 100, blendMode: 'normal' },
    keyframes: {},
    transitionIn: { type: 'slide_up', durationSec: 0.35 },
    transitionOut: { type: 'crossfade', durationSec: 0.3 }
  };
  editorState.nle.clips.push(clip);
  recomputeTotalDuration();
  editorState.selectedClipId = clip.id;
  notify('clips');
  return clip;
}

export function addAdjustmentClip() {
  if (!editorState.nle) return null;
  pushUndoSnapshot();
  const track = editorState.nle.tracks.find(t => t.type === 'adjustment') || editorState.nle.tracks[0];
  const clip = {
    id: `adj_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    trackId: track.id,
    type: 'adjustment',
    name: 'Capa de Ajuste (Color/Blur)',
    startSec: Number(editorState.currentTimeSec.toFixed(3)),
    durationSec: 5,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, anchorX: 50, anchorY: 50 },
    effects: { blur: 0, brightness: 105, contrast: 112, saturate: 115, hueRotate: 0, vignette: 25, blendMode: 'normal' },
    keyframes: {},
    transitionIn: { type: 'none', durationSec: 0.3 },
    transitionOut: { type: 'none', durationSec: 0.3 }
  };
  editorState.nle.clips.push(clip);
  recomputeTotalDuration();
  editorState.selectedClipId = clip.id;
  notify('clips');
  return clip;
}

export function splitSelectedClipAtPlayhead() {
  const clip = getSelectedClip();
  if (!clip) return false;
  const t = editorState.currentTimeSec;
  if (t <= clip.startSec + 0.08 || t >= clip.startSec + clip.durationSec - 0.08) {
    setStatus('Colocá el cabezal dentro del clip seleccionado para cortarlo.');
    return false;
  }
  pushUndoSnapshot();
  const leftDur = Number((t - clip.startSec).toFixed(3));
  const rightDur = Number((clip.durationSec - leftDur).toFixed(3));
  const speed = Number(clip.speed) || 1;
  const rightClip = JSON.parse(JSON.stringify(clip));
  rightClip.id = `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  rightClip.startSec = Number(t.toFixed(3));
  rightClip.durationSec = rightDur;
  rightClip.trimInSec = Number(((Number(clip.trimInSec) || 0) + leftDur * speed).toFixed(3));
  rightClip.transitionIn = { type: 'none', durationSec: 0.3 };

  clip.durationSec = leftDur;
  clip.transitionOut = { type: 'none', durationSec: 0.3 };
  editorState.nle.clips.push(rightClip);
  editorState.selectedClipId = rightClip.id;
  setStatus(`Clip dividido en ${t.toFixed(2)}s.`);
  notify('clips');
  return true;
}

export function deleteSelectedClip(ripple = false) {
  const clip = getSelectedClip();
  if (!clip || !editorState.nle) return;
  pushUndoSnapshot();
  const delStart = clip.startSec;
  const delDur = clip.durationSec;
  const delTrack = clip.trackId;
  editorState.nle.clips = editorState.nle.clips.filter(c => c.id !== clip.id);
  if (ripple) {
    for (const c of editorState.nle.clips) {
      if (c.trackId === delTrack && c.startSec >= delStart) {
        c.startSec = Math.max(0, Number((c.startSec - delDur).toFixed(3)));
      }
    }
  }
  editorState.selectedClipId = null;
  recomputeTotalDuration();
  setStatus(ripple ? 'Clip eliminado con Ripple Delete.' : 'Clip eliminado.');
  notify('clips');
}
