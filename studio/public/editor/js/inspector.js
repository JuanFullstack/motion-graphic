import { editorState, getSelectedClip, pushUndoSnapshot, notify, setStatus } from './state.js';
import { EASING_CURVES } from './keyframes.js';
import { runNleAiAction } from './api.js';
import { TRANSITION_PRESETS, refreshMediaAndAudioBridge } from './mediaBin.js';

function toggleKeyframe(clip, prop, val, ease = 'easeOut') {
  pushUndoSnapshot();
  clip.keyframes = clip.keyframes || {};
  const list = clip.keyframes[prop] || [];
  const localT = Number(Math.max(0, Math.min(clip.durationSec, editorState.currentTimeSec - clip.startSec)).toFixed(2));
  const idx = list.findIndex(k => Math.abs(k.t - localT) < 0.08);
  if (idx >= 0) {
    list.splice(idx, 1);
    setStatus(`Keyframe eliminado (${prop} @ ${localT}s).`);
  } else {
    list.push({ t: localT, v: Number(val), ease });
    list.sort((a, b) => a.t - b.t);
    setStatus(`Keyframe agregado (${prop}=${val} @ ${localT}s · ${ease}).`);
  }
  clip.keyframes[prop] = list;
  notify('clips');
}

function hasKeyframeHere(clip, prop) {
  const list = clip.keyframes?.[prop] || [];
  const localT = editorState.currentTimeSec - clip.startSec;
  return list.some(k => Math.abs(k.t - localT) < 0.08);
}

function buildRangeRow(clip, label, prop, targetObj, min, max, step, keyframeable = true) {
  const row = document.createElement('div');
  row.className = 'prop-row';
  const curVal = Number(targetObj[prop] ?? 0);
  const activeKf = keyframeable && hasKeyframeHere(clip, prop);
  row.innerHTML = `
    <span style="color:var(--muted);">${label}</span>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${curVal}" />
    <input type="number" step="${step}" value="${curVal}" style="padding:3px 4px; width:100%;" />
    ${keyframeable ? `<button class="kf-btn ${activeKf ? 'active' : ''}" title="Agregar/quitar Keyframe en el cabezal">◆</button>` : '<span></span>'}
  `;
  const rng = row.querySelector('input[type="range"]');
  const num = row.querySelector('input[type="number"]');
  const applyVal = v => {
    const n = Number(v);
    targetObj[prop] = n;
    rng.value = String(n);
    num.value = String(n);
    // If property already has keyframes and playhead sits near one, update that keyframe
    if (keyframeable && Array.isArray(clip.keyframes?.[prop]) && clip.keyframes[prop].length > 0) {
      const localT = Number(Math.max(0, Math.min(clip.durationSec, editorState.currentTimeSec - clip.startSec)).toFixed(2));
      const existing = clip.keyframes[prop].find(k => Math.abs(k.t - localT) < 0.08);
      if (existing) existing.v = n;
    }
    notify('inspector');
  };
  rng.onmousedown = () => pushUndoSnapshot();
  rng.oninput = () => applyVal(rng.value);
  num.onchange = () => { pushUndoSnapshot(); applyVal(num.value); };
  if (keyframeable) {
    row.querySelector('.kf-btn').onclick = () => {
      const easeSel = document.getElementById('kfEaseSelect');
      toggleKeyframe(clip, prop, Number(num.value), easeSel?.value || 'easeOut');
    };
  }
  return row;
}

export function renderInspector() {
  const body = document.getElementById('inspectorBody');
  const badge = document.getElementById('inspectorClipType');
  if (!body) return;
  const clip = getSelectedClip();
  body.innerHTML = '';

  if (!clip) {
    if (badge) badge.textContent = 'Sin selección';
    body.innerHTML = `<div style="font-size:11.5px; color:var(--muted); padding:14px 4px; line-height:1.5;">Seleccioná cualquier clip del timeline para ajustar Zoom, Posición, Keyframes, Blur, Color, Transiciones o Herramientas IA.</div>`;
    return;
  }

  if (badge) badge.textContent = clip.type.toUpperCase();
  clip.transform = clip.transform || { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, anchorX: 50, anchorY: 50 };
  clip.effects = clip.effects || { blur: 0, motionBlur: 0, brightness: 100, contrast: 100, saturate: 100, hueRotate: 0, vignette: 0, glow: 0, shake: 0, glitch: 0, blendMode: 'normal', maskShape: 'none' };

  // Text editor block
  if (clip.type === 'text') {
    const grp = document.createElement('div');
    grp.className = 'field-group';
    grp.innerHTML = `
      <div class="field-group-title"><span>Texto y Estilo</span></div>
      <textarea id="insTextVal" rows="2">${clip.text || ''}</textarea>
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:5px;">
        <input id="insFontSize" type="number" value="${clip.fontSize || 56}" min="12" max="180" title="Tamaño" />
        <input id="insTextColor" type="color" value="${clip.textColor || '#f8fafc'}" style="height:28px; width:100%;" title="Color texto" />
        <input id="insBgColor" type="text" value="${clip.bgColor || 'transparent'}" placeholder="Fondo CSS" />
      </div>
    `;
    grp.querySelector('#insTextVal').oninput = e => { clip.text = e.target.value; notify('inspector'); };
    grp.querySelector('#insFontSize').onchange = e => { pushUndoSnapshot(); clip.fontSize = Number(e.target.value) || 48; notify('inspector'); };
    grp.querySelector('#insTextColor').oninput = e => { clip.textColor = e.target.value; notify('inspector'); };
    grp.querySelector('#insBgColor').onchange = e => { pushUndoSnapshot(); clip.bgColor = e.target.value; notify('inspector'); };
    body.appendChild(grp);
  }

  // Transform & Keyframes (visual clips)
  if (clip.type !== 'audio' && clip.type !== 'adjustment') {
    const grp = document.createElement('div');
    grp.className = 'field-group';
    grp.innerHTML = `
      <div class="field-group-title">
        <span>Transformación + Keyframes</span>
        <select id="kfEaseSelect" style="width:92px; padding:2px 4px; font-size:10px;">
          ${Object.keys(EASING_CURVES).map(k => `<option value="${k}">${k}</option>`).join('')}
        </select>
      </div>
    `;
    grp.append(
      buildRangeRow(clip, 'Pos X', 'x', clip.transform, -960, 960, 1),
      buildRangeRow(clip, 'Pos Y', 'y', clip.transform, -540, 540, 1),
      buildRangeRow(clip, 'Zoom', 'scale', clip.transform, 0.1, 4, 0.02),
      buildRangeRow(clip, 'Rotación', 'rotation', clip.transform, -180, 180, 1),
      buildRangeRow(clip, 'Opacidad', 'opacity', clip.transform, 0, 1, 0.02),
      buildRangeRow(clip, 'Anchor X%', 'anchorX', clip.transform, 0, 100, 1, false),
      buildRangeRow(clip, 'Anchor Y%', 'anchorY', clip.transform, 0, 100, 1, false)
    );
    body.appendChild(grp);
  }

  // Speed & Timing (video/audio)
  if (clip.type === 'video' || clip.type === 'audio') {
    const grp = document.createElement('div');
    grp.className = 'field-group';
    grp.innerHTML = `<div class="field-group-title"><span>Tiempo y Audio del Clip</span></div>`;
    grp.append(
      buildRangeRow(clip, 'Velocidad', 'speed', clip, 0.25, 4, 0.05, false),
      buildRangeRow(clip, 'Volumen', 'volume', clip, 0, 2, 0.05, false),
      buildRangeRow(clip, 'Fade In s', 'fadeInSec', clip, 0, 5, 0.05, false),
      buildRangeRow(clip, 'Fade Out s', 'fadeOutSec', clip, 0, 5, 0.05, false)
    );
    if (clip.type === 'video') {
      const checks = document.createElement('div');
      checks.style.cssText = 'display:flex; gap:10px; font-size:11px; margin-top:2px;';
      checks.innerHTML = `
        <label><input type="checkbox" id="chkFreeze" ${clip.freezeFrame ? 'checked' : ''} /> Freeze Frame</label>
        <label><input type="checkbox" id="chkReverse" ${clip.reverse ? 'checked' : ''} /> Reversa (Export)</label>
      `;
      checks.querySelector('#chkFreeze').onchange = e => { pushUndoSnapshot(); clip.freezeFrame = e.target.checked; notify('inspector'); };
      checks.querySelector('#chkReverse').onchange = e => { pushUndoSnapshot(); clip.reverse = e.target.checked; notify('inspector'); };
      grp.appendChild(checks);
    }
    body.appendChild(grp);
  }

  // Blur, Color, Effects, Blend & Mask
  if (clip.type !== 'audio') {
    const grp = document.createElement('div');
    grp.className = 'field-group';
    grp.innerHTML = `<div class="field-group-title"><span>Blur, Color y Efectos</span></div>`;
    grp.append(
      buildRangeRow(clip, 'Blur px', 'blur', clip.effects, 0, 40, 0.5),
      buildRangeRow(clip, 'Mot. Blur', 'motionBlur', clip.effects, 0, 30, 0.5, false),
      buildRangeRow(clip, 'Brillo %', 'brightness', clip.effects, 20, 200, 1, false),
      buildRangeRow(clip, 'Contraste', 'contrast', clip.effects, 20, 220, 1, false),
      buildRangeRow(clip, 'Saturación', 'saturate', clip.effects, 0, 220, 1, false),
      buildRangeRow(clip, 'Viñeta %', 'vignette', clip.effects, 0, 100, 1, false),
      buildRangeRow(clip, 'Glow', 'glow', clip.effects, 0, 30, 1, false),
      buildRangeRow(clip, 'Shake', 'shake', clip.effects, 0, 25, 0.5, false),
      buildRangeRow(clip, 'Glitch', 'glitch', clip.effects, 0, 100, 2, false)
    );
    const selects = document.createElement('div');
    selects.style.cssText = 'display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:4px;';
    selects.innerHTML = `
      <select id="selBlend" title="Blend Mode">
        ${['normal', 'multiply', 'screen', 'overlay', 'lighten', 'darken'].map(m => `<option value="${m}" ${clip.effects.blendMode === m ? 'selected' : ''}>Blend: ${m}</option>`).join('')}
      </select>
      <select id="selMask" title="Máscara">
        ${[['none', 'Sin máscara'], ['rounded', 'Rect. redondeado'], ['circle', 'Círculo']].map(([v, l]) => `<option value="${v}" ${clip.effects.maskShape === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
    `;
    selects.querySelector('#selBlend').onchange = e => { pushUndoSnapshot(); clip.effects.blendMode = e.target.value; notify('inspector'); };
    selects.querySelector('#selMask').onchange = e => { pushUndoSnapshot(); clip.effects.maskShape = e.target.value; notify('inspector'); };
    grp.appendChild(selects);
    body.appendChild(grp);

    // Transitions selector
    const tGrp = document.createElement('div');
    tGrp.className = 'field-group';
    const opts = `<option value="none">Ninguna</option>` + TRANSITION_PRESETS.map(p => `<option value="${p.id}">${p.label}</option>`).join('');
    tGrp.innerHTML = `
      <div class="field-group-title"><span>Transiciones del Clip</span></div>
      <div style="display:grid; grid-template-columns:1fr 62px; gap:5px;">
        <select id="selTransIn">${opts}</select>
        <input id="durTransIn" type="number" step="0.05" min="0.1" max="3" value="${clip.transitionIn?.durationSec || 0.45}" />
      </div>
      <div style="display:grid; grid-template-columns:1fr 62px; gap:5px;">
        <select id="selTransOut">${opts}</select>
        <input id="durTransOut" type="number" step="0.05" min="0.1" max="3" value="${clip.transitionOut?.durationSec || 0.45}" />
      </div>
    `;
    const sIn = tGrp.querySelector('#selTransIn');
    const sOut = tGrp.querySelector('#selTransOut');
    sIn.value = clip.transitionIn?.type || 'none';
    sOut.value = clip.transitionOut?.type || 'none';
    const syncTrans = () => {
      pushUndoSnapshot();
      clip.transitionIn = { type: sIn.value, durationSec: Number(tGrp.querySelector('#durTransIn').value) || 0.45 };
      clip.transitionOut = { type: sOut.value, durationSec: Number(tGrp.querySelector('#durTransOut').value) || 0.45 };
      notify('clips');
    };
    sIn.onchange = syncTrans;
    sOut.onchange = syncTrans;
    tGrp.querySelector('#durTransIn').onchange = syncTrans;
    tGrp.querySelector('#durTransOut').onchange = syncTrans;
    body.appendChild(tGrp);
  }

  // AI Actions (Fase 5 backend endpoints)
  if (clip.relPath && (clip.type === 'video' || clip.type === 'image' || clip.type === 'audio')) {
    const aiGrp = document.createElement('div');
    aiGrp.className = 'field-group';
    aiGrp.innerHTML = `<div class="field-group-title"><span>Herramientas IA (1 Clic)</span></div>`;
    const btns = document.createElement('div');
    btns.style.cssText = 'display:flex; flex-direction:column; gap:5px;';
    if (clip.type === 'image') {
      btns.innerHTML += `<button class="btn btn-violet" data-ai="remove-bg">🪄 Quitar Fondo IA (rembg)</button>`;
      btns.innerHTML += `<button class="btn" data-ai="chroma-key">🟢 Chroma Key Verde</button>`;
    }
    if (clip.type === 'video' || clip.type === 'audio') {
      btns.innerHTML += `<button class="btn btn-violet" data-ai="auto-subtitles">💬 Auto-Subtítulos (Whisper)</button>`;
      btns.innerHTML += `<button class="btn" data-ai="cut-silences">✂️ Detectar y Cortar Silencios</button>`;
    }
    btns.querySelectorAll('button').forEach(b => {
      b.onclick = async () => {
        const action = b.dataset.ai;
        b.disabled = true;
        setStatus(`Ejecutando IA (${action}) sobre ${clip.name}...`);
        try {
          const res = await runNleAiAction(editorState.slug, action, { clipId: clip.id, relPath: clip.relPath, startSec: clip.startSec });
          if (res.newClipSrc) {
            pushUndoSnapshot();
            clip.src = res.newClipSrc;
            clip.relPath = res.newRelPath || clip.relPath;
            await refreshMediaAndAudioBridge();
            notify('clips');
          } else if (Array.isArray(res.subtitleClips) && res.subtitleClips.length) {
            pushUndoSnapshot();
            editorState.nle.clips.push(...res.subtitleClips);
            notify('clips');
          } else if (Array.isArray(res.keepSegments) && res.keepSegments.length) {
            pushUndoSnapshot();
            applyKeepSegmentsToClip(clip, res.keepSegments);
            notify('clips');
          }
          setStatus(res.message || `Acción IA "${action}" completada.`);
        } catch (err) {
          setStatus(`Error IA (${action}): ${err.message}`);
        } finally {
          b.disabled = false;
        }
      };
    });
    aiGrp.appendChild(btns);
    body.appendChild(aiGrp);
  }
}

function applyKeepSegmentsToClip(origClip, segments) {
  let cursor = origClip.startSec;
  const newClips = segments.map((seg, i) => {
    const dur = Math.max(0.15, Number((seg.end - seg.start).toFixed(3)));
    const clone = JSON.parse(JSON.stringify(origClip));
    clone.id = `${origClip.id}_seg${i}`;
    clone.startSec = Number(cursor.toFixed(3));
    clone.trimInSec = Number(((Number(origClip.trimInSec) || 0) + seg.start).toFixed(3));
    clone.durationSec = dur;
    cursor += dur;
    return clone;
  });
  editorState.nle.clips = editorState.nle.clips.filter(c => c.id !== origClip.id);
  editorState.nle.clips.push(...newClips);
}
