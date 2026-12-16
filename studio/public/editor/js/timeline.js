import {
  editorState, selectClip, snapTime, pushUndoSnapshot,
  recomputeTotalDuration, notify
} from './state.js';
import { setPlayheadTime } from './viewport.js';

async function loadPeaks(peaksUrl) {
  if (!peaksUrl) return [];
  if (editorState.peaksCache.has(peaksUrl)) return editorState.peaksCache.get(peaksUrl);
  try {
    const res = await fetch(peaksUrl);
    if (!res.ok) return [];
    const data = await res.json();
    const peaks = Array.isArray(data?.peaks) ? data.peaks : [];
    editorState.peaksCache.set(peaksUrl, peaks);
    return peaks;
  } catch {
    return [];
  }
}

function drawWaveformCanvas(canvas, peaks) {
  if (!peaks || !peaks.length) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width = Math.max(40, Math.round(canvas.clientWidth || 120));
  const h = canvas.height = 32;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#6ee7b7';
  const barW = w / peaks.length;
  for (let i = 0; i < peaks.length; i++) {
    const amp = Math.max(0.06, peaks[i]);
    const bh = amp * (h - 4);
    ctx.fillRect(i * barW, (h - bh) / 2, Math.max(1, barW - 0.8), bh);
  }
}

export function updatePlayheadPosition() {
  const ph = document.getElementById('tlPlayhead');
  if (!ph) return;
  ph.style.left = `${editorState.currentTimeSec * editorState.pxPerSec}px`;
}

export function renderTimeline() {
  const nle = editorState.nle;
  const headersEl = document.getElementById('tlHeaders');
  const rulerEl = document.getElementById('tlRuler');
  const tracksEl = document.getElementById('tlTracks');
  if (!nle || !headersEl || !rulerEl || !tracksEl) return;

  const px = editorState.pxPerSec;
  const totalSec = Math.max(20, recomputeTotalDuration() + 6);
  const totalWidth = Math.round(totalSec * px);

  // Ruler
  rulerEl.style.width = `${totalWidth}px`;
  rulerEl.innerHTML = '';
  const stepSec = px < 30 ? 5 : (px < 70 ? 2 : 1);
  for (let s = 0; s <= totalSec; s += stepSec) {
    const tick = document.createElement('div');
    tick.style.cssText = `position:absolute; left:${s * px}px; top:0; bottom:0; border-left:1px solid rgba(148,163,184,0.28); padding-left:3px; font-size:9.5px; font-family:monospace; color:#94a3b8; pointer-events:none;`;
    tick.textContent = `${s}s`;
    rulerEl.appendChild(tick);
  }

  // Track headers + lanes
  headersEl.innerHTML = '';
  tracksEl.style.width = `${totalWidth}px`;
  tracksEl.innerHTML = '';

  for (const tr of nle.tracks) {
    const h = document.createElement('div');
    h.className = 'tl-track-head';
    h.innerHTML = `
      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${tr.name}</span>
      <div style="display:flex; gap:3px;">
        ${tr.type === 'audio' ? `<button class="kf-btn ${tr.ducking ? 'active' : ''}" data-act="duck" title="Auto-Ducking respecto a Audio 1 (Voz)">D</button>` : ''}
        <button class="kf-btn ${tr.muted ? 'active' : ''}" data-act="mute" title="${tr.type === 'audio' ? 'Silenciar' : 'Ocultar'}">${tr.type === 'audio' ? 'M' : '👁'}</button>
        <button class="kf-btn ${tr.locked ? 'active' : ''}" data-act="lock" title="Bloquear pista">🔒</button>
      </div>
    `;
    h.querySelector('[data-act="mute"]').onclick = () => {
      pushUndoSnapshot();
      if (tr.type === 'audio') tr.muted = !tr.muted;
      else tr.visible = tr.visible === false ? true : false;
      notify('tracks');
    };
    h.querySelector('[data-act="lock"]').onclick = () => {
      pushUndoSnapshot();
      tr.locked = !tr.locked;
      notify('tracks');
    };
    const duckBtn = h.querySelector('[data-act="duck"]');
    if (duckBtn) {
      duckBtn.onclick = () => {
        pushUndoSnapshot();
        tr.ducking = !tr.ducking;
        notify('tracks');
      };
    }
    headersEl.appendChild(h);

    const lane = document.createElement('div');
    lane.className = 'tl-track-lane';
    lane.dataset.trackId = tr.id;

    const laneClips = nle.clips.filter(c => c.trackId === tr.id);
    for (const clip of laneClips) {
      const node = document.createElement('div');
      node.className = `tl-clip type-${clip.type} ${clip.id === editorState.selectedClipId ? 'selected' : ''}`;
      node.style.left = `${clip.startSec * px}px`;
      node.style.width = `${Math.max(18, clip.durationSec * px)}px`;
      node.dataset.clipId = clip.id;

      if (clip.peaksUrl) {
        const cvs = document.createElement('canvas');
        cvs.className = 'wf-canvas';
        node.appendChild(cvs);
        loadPeaks(clip.peaksUrl).then(peaks => drawWaveformCanvas(cvs, peaks));
      }

      const lbl = document.createElement('span');
      lbl.className = 'tl-clip-label';
      lbl.textContent = clip.name || clip.text || clip.type;
      node.appendChild(lbl);

      // Keyframe diamond indicators
      const allKfTimes = new Set();
      Object.values(clip.keyframes || {}).forEach(arr => (arr || []).forEach(k => allKfTimes.add(k.t)));
      for (const kt of allKfTimes) {
        const dot = document.createElement('span');
        dot.className = 'tl-kf-dot';
        dot.style.left = `${kt * px}px`;
        node.appendChild(dot);
      }

      // Transition badges
      if (clip.transitionIn?.type && clip.transitionIn.type !== 'none') {
        const b = document.createElement('span');
        b.className = 'tl-trans-badge';
        b.style.left = '2px';
        b.textContent = 'IN';
        node.appendChild(b);
      }
      if (clip.transitionOut?.type && clip.transitionOut.type !== 'none') {
        const b = document.createElement('span');
        b.className = 'tl-trans-badge';
        b.style.right = '2px';
        b.textContent = 'OUT';
        node.appendChild(b);
      }

      const leftH = document.createElement('div');
      leftH.className = 'tl-trim left';
      const rightH = document.createElement('div');
      rightH.className = 'tl-trim right';
      node.append(leftH, rightH);

      wireClipPointerEvents(node, leftH, rightH, clip, tr);
      lane.appendChild(node);
    }

    tracksEl.appendChild(lane);
  }
  updatePlayheadPosition();
}

function wireClipPointerEvents(node, leftH, rightH, clip, track) {
  node.onmousedown = e => {
    e.stopPropagation();
    selectClip(clip.id);
    if (track.locked) return;

    const mode = e.target === leftH ? 'trimL' : (e.target === rightH ? 'trimR' : 'move');
    const startX = e.clientX;
    const origStart = clip.startSec;
    const origDur = clip.durationSec;
    const origTrimIn = Number(clip.trimInSec) || 0;
    let pushed = false;

    const onMove = ev => {
      const dxSec = (ev.clientX - startX) / editorState.pxPerSec;
      if (!pushed && Math.abs(ev.clientX - startX) > 2) {
        pushUndoSnapshot();
        pushed = true;
      }
      if (mode === 'move') {
        clip.startSec = snapTime(Math.max(0, origStart + dxSec), clip.id);
        // Allow vertical move across compatible tracks
        const elUnder = document.elementFromPoint(ev.clientX, ev.clientY);
        const lane = elUnder?.closest?.('.tl-track-lane');
        if (lane && lane.dataset.trackId !== clip.trackId) {
          const targetTrack = editorState.nle.tracks.find(t => t.id === lane.dataset.trackId);
          const compat = targetTrack && !targetTrack.locked && (
            (clip.type === 'audio' && targetTrack.type === 'audio') ||
            (clip.type !== 'audio' && targetTrack.type !== 'audio')
          );
          if (compat) clip.trackId = targetTrack.id;
        }
      } else if (mode === 'trimR') {
        const endSec = snapTime(origStart + Math.max(0.2, origDur + dxSec), clip.id);
        clip.durationSec = Math.max(0.2, Number((endSec - origStart).toFixed(3)));
      } else if (mode === 'trimL') {
        const clampedDx = Math.min(origDur - 0.2, Math.max(-origStart, dxSec));
        const newStart = snapTime(origStart + clampedDx, clip.id);
        const delta = newStart - origStart;
        clip.startSec = Math.max(0, Number(newStart.toFixed(3)));
        clip.durationSec = Math.max(0.2, Number((origDur - delta).toFixed(3)));
        clip.trimInSec = Math.max(0, Number((origTrimIn + delta * (clip.speed || 1)).toFixed(3)));
      }
      notify('clips');
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (pushed) {
        recomputeTotalDuration();
        notify('clips');
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };
}

export function initTimelineInteractions() {
  const scroll = document.getElementById('tlScroll');
  const headers = document.getElementById('tlHeaders');
  const ruler = document.getElementById('tlRuler');
  const zoomInput = document.getElementById('tlZoom');
  const zoomLbl = document.getElementById('tlZoomLabel');

  scroll.addEventListener('scroll', () => { headers.scrollTop = scroll.scrollTop; });

  const scrubFromEvent = e => {
    const rect = scroll.getBoundingClientRect();
    const x = (e.clientX - rect.left) + scroll.scrollLeft;
    setPlayheadTime(Math.max(0, x / editorState.pxPerSec));
  };

  ruler.onmousedown = e => {
    scrubFromEvent(e);
    const onMove = ev => scrubFromEvent(ev);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  zoomInput.oninput = () => {
    editorState.pxPerSec = Number(zoomInput.value) || 56;
    zoomLbl.textContent = `${editorState.pxPerSec} px/s`;
    renderTimeline();
  };
}
