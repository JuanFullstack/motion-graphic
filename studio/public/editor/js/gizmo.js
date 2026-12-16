import { editorState, getSelectedClip, pushUndoSnapshot, notify } from './state.js';
import { getClipTransformAt } from './keyframes.js';

export function renderGizmo() {
  const overlay = document.getElementById('gizmoOverlay');
  const frameEl = document.getElementById('compFrame');
  if (!overlay || !frameEl) return;
  overlay.innerHTML = '';

  const clip = getSelectedClip();
  if (!clip || clip.type === 'audio' || clip.type === 'adjustment') return;
  const t = editorState.currentTimeSec;
  if (t < clip.startSec || t >= clip.startSec + clip.durationSec) return;

  const compW = Number(frameEl.dataset.compW) || 1280;
  const compH = Number(frameEl.dataset.compH) || 720;
  const scale = Number(frameEl.dataset.scale) || 0.5;
  const tr = getClipTransformAt(clip, t - clip.startSec);

  const w = compW * scale * tr.scale;
  const h = compH * scale * tr.scale;
  const cx = (compW / 2 + tr.x) * scale;
  const cy = (compH / 2 + tr.y) * scale;

  const box = document.createElement('div');
  box.className = 'gizmo-box';
  box.style.width = `${w}px`;
  box.style.height = `${h}px`;
  box.style.left = `${cx - w / 2}px`;
  box.style.top = `${cy - h / 2}px`;
  box.style.transform = `rotate(${tr.rotation}deg)`;

  ['nw', 'ne', 'sw', 'se'].forEach(corner => {
    const hnd = document.createElement('div');
    hnd.className = `gizmo-handle ${corner}`;
    hnd.dataset.corner = corner;
    box.appendChild(hnd);
  });

  const anchor = document.createElement('div');
  anchor.className = 'gizmo-anchor';
  anchor.style.left = `${tr.anchorX}%`;
  anchor.style.top = `${tr.anchorY}%`;
  box.appendChild(anchor);

  box.onmousedown = e => {
    e.stopPropagation();
    const corner = e.target?.dataset?.corner || null;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = Number(clip.transform?.x) || 0;
    const origY = Number(clip.transform?.y) || 0;
    const origScale = Number(clip.transform?.scale ?? 1);
    let pushed = false;

    const onMove = ev => {
      if (!pushed) { pushUndoSnapshot(); pushed = true; }
      clip.transform = clip.transform || {};
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      if (!corner) {
        clip.transform.x = Math.round(origX + dx);
        clip.transform.y = Math.round(origY + dy);
      } else {
        const dir = (corner === 'se' || corner === 'ne') ? 1 : -1;
        const delta = (dx * dir) / Math.max(200, compW);
        clip.transform.scale = Number(Math.max(0.1, Math.min(5, origScale + delta * 2)).toFixed(2));
      }
      notify('inspector');
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  overlay.appendChild(box);
}
