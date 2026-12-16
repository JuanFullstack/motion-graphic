import {
  editorState, setStatus, addClipFromMedia, addTextClip,
  addAdjustmentClip, getSelectedClip, pushUndoSnapshot, notify
} from './state.js';
import {
  uploadProjectMedia, fetchProjectMedia, buildMediaProxy,
  fetchAudioStudioCatalog, importAudioFromStudio
} from './api.js';

let previewAudio = null;

export const EFFECT_PRESETS = [
  { id: 'cinematic_blur', label: 'Gaussian Blur Suave', desc: 'Blur 8px ideal para fondos o enfoque', patch: { blur: 8 } },
  { id: 'motion_whip', label: 'Motion Blur Dinámico', desc: 'Desenfoque direccional de movimiento', patch: { motionBlur: 10 } },
  { id: 'vivid_grade', label: 'Color Cinematográfico', desc: 'Contraste +18%, saturación +20%, viñeta', patch: { contrast: 118, saturate: 120, vignette: 35 } },
  { id: 'bw_noir', label: 'Blanco y Negro Noir', desc: 'Desaturado con alto contraste', patch: { saturate: 0, contrast: 135, vignette: 45 } },
  { id: 'warm_sunset', label: 'Tono Cálido Editorial', desc: 'Brillo suave + tono cálido', patch: { brightness: 106, hueRotate: -12, saturate: 118 } },
  { id: 'glow_bloom', label: 'Glow / Resplandor', desc: 'Halo luminoso suave sobre highlights', patch: { glow: 14, brightness: 108 } },
  { id: 'glitch_fx', label: 'Glitch Digital', desc: 'Desplazamiento RGB y distorsión', patch: { glitch: 50, contrast: 115 } },
  { id: 'cam_shake', label: 'Camera Shake', desc: 'Temblor sutil de cámara en mano', patch: { shake: 8 } },
  { id: 'censor_mosaic', label: 'Censura / Blur Fuerte', desc: 'Desenfoque fuerte 22px', patch: { blur: 22 } }
];

export const TRANSITION_PRESETS = [
  { id: 'crossfade', label: 'Cross Dissolve', desc: 'Fundido suave de opacidad' },
  { id: 'dip_black', label: 'Dip to Black', desc: 'Fundido pasando por negro' },
  { id: 'zoom_blur', label: 'Zoom Blur (AE)', desc: 'Zoom rápido con desenfoque' },
  { id: 'whip_pan', label: 'Whip Pan', desc: 'Barrido lateral con motion blur' },
  { id: 'slide_up', label: 'Slide Up', desc: 'Entrada vertical suave' },
  { id: 'wipe_left', label: 'Wipe Izquierda', desc: 'Cortina lineal limpia' },
  { id: 'glitch', label: 'Glitch Cut', desc: 'Corte digital con sacudida' }
];

function stopPreviewAudio() {
  if (previewAudio) {
    previewAudio.pause();
    previewAudio.src = '';
    previewAudio = null;
  }
}

function togglePreviewUrl(url) {
  if (previewAudio && previewAudio.dataset.url === url && !previewAudio.paused) {
    stopPreviewAudio();
    return;
  }
  stopPreviewAudio();
  previewAudio = new Audio(url);
  previewAudio.dataset.url = url;
  previewAudio.play().catch(() => {});
}

export async function refreshMediaAndAudioBridge() {
  if (!editorState.slug) return;
  try {
    const [mediaRes, asCatalog] = await Promise.all([
      fetchProjectMedia(editorState.slug),
      fetchAudioStudioCatalog().catch(() => null)
    ]);
    editorState.media = mediaRes.media || [];
    editorState.studioSfx = mediaRes.studioSfx || [];
    editorState.audioStudio = asCatalog;
    renderLeftPanel();
  } catch (err) {
    setStatus(`Error cargando media: ${err.message}`);
  }
}

export function renderLeftPanel() {
  const container = document.getElementById('leftPanelBody');
  if (!container) return;
  const tab = editorState.activeLeftTab;
  container.innerHTML = '';

  if (tab === 'media') renderMediaTab(container);
  else if (tab === 'audio') renderAudioStudioTab(container);
  else if (tab === 'fx') renderEffectsTab(container);
  else if (tab === 'trans') renderTransitionsTab(container);
}

function renderMediaTab(container) {
  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap;';
  actions.innerHTML = `
    <button id="btnTriggerUpload" class="btn btn-primary" style="flex:1; justify-content:center;">⬆ Subir Video / Imagen / Audio</button>
    <button id="btnReloadMedia" class="btn" title="Recargar carpeta assets">↻</button>
  `;
  container.appendChild(actions);
  actions.querySelector('#btnTriggerUpload').onclick = () => document.getElementById('fileUploadInput').click();
  actions.querySelector('#btnReloadMedia').onclick = () => refreshMediaAndAudioBridge();

  const quick = document.createElement('div');
  quick.style.cssText = 'display:grid; grid-template-columns:1fr 1fr; gap:5px;';
  quick.innerHTML = `
    <button class="btn" data-q="title">+ Título</button>
    <button class="btn" data-q="lower">+ Zócalo</button>
  `;
  quick.querySelector('[data-q="title"]').onclick = () => addTextClip('title');
  quick.querySelector('[data-q="lower"]').onclick = () => addTextClip('lower_third');
  container.appendChild(quick);

  if (!editorState.media.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'padding:14px 8px; text-align:center; font-size:11px; color:var(--muted); border:1px dashed var(--border); border-radius:9px;';
    empty.textContent = 'Subí tus videos (.mp4/.mov), imágenes o audios para empezar a editar.';
    container.appendChild(empty);
  }

  for (const item of editorState.media) {
    const row = document.createElement('div');
    row.className = 'media-item';
    row.innerHTML = `
      <span class="media-badge ${item.type}">${item.type.slice(0, 3)}</span>
      <div class="media-meta">
        <div class="media-name" title="${item.relPath}">${item.name}</div>
        <div class="media-sub">${Number(item.durationSec || 0).toFixed(1)}s ${item.proxyUrl ? '· ⚡Proxy' : ''} ${item.peaksUrl ? '· ∿Wave' : ''}</div>
      </div>
      ${item.type === 'video' && !item.proxyUrl ? `<button class="btn" data-act="proxy" style="padding:3px 6px;" title="Generar proxy 540p">⚡</button>` : ''}
      <button class="btn btn-emerald" data-act="add" style="padding:3px 8px;">+</button>
    `;
    row.querySelector('[data-act="add"]').onclick = () => {
      addClipFromMedia(item);
      setStatus(`Agregado al timeline: ${item.name}`);
    };
    const proxyBtn = row.querySelector('[data-act="proxy"]');
    if (proxyBtn) {
      proxyBtn.onclick = async () => {
        proxyBtn.disabled = true;
        setStatus(`Generando proxy rápido para ${item.name}...`);
        try {
          await buildMediaProxy(editorState.slug, item.relPath);
          await refreshMediaAndAudioBridge();
          setStatus(`Proxy listo: ${item.name}`);
        } catch (err) {
          setStatus(`Error generando proxy: ${err.message}`);
        }
      };
    }
    container.appendChild(row);
  }

  if (editorState.studioSfx.length) {
    const hdr = document.createElement('div');
    hdr.style.cssText = 'font-size:10px; font-weight:800; color:#6ee7b7; text-transform:uppercase; margin-top:6px;';
    hdr.textContent = `SFX del Estudio (${editorState.studioSfx.length})`;
    container.appendChild(hdr);
    for (const sfx of editorState.studioSfx) {
      const row = document.createElement('div');
      row.className = 'media-item';
      row.innerHTML = `
        <span class="media-badge audio">sfx</span>
        <div class="media-meta"><div class="media-name">${sfx.name}</div></div>
        <button class="btn" data-act="play" style="padding:3px 6px;">▶</button>
        <button class="btn btn-emerald" data-act="add" style="padding:3px 8px;">+</button>
      `;
      row.querySelector('[data-act="play"]').onclick = () => togglePreviewUrl(sfx.url);
      row.querySelector('[data-act="add"]').onclick = () => addClipFromMedia(sfx, 'trk_a2');
      container.appendChild(row);
    }
  }
}

function renderAudioStudioTab(container) {
  const as = editorState.audioStudio;
  const card = document.createElement('div');
  card.className = 'field-group';
  card.innerHTML = `
    <div class="field-group-title">
      <span>D:\\1\\AUDIO STUDIO</span>
      <span style="color:${as?.online ? '#34d399' : '#fbbf24'};">${as?.online ? '● Online :3200' : '○ Offline'}</span>
    </div>
    <div style="font-size:11px; color:var(--muted); line-height:1.4;">
      Para EQ, compresión, audio espacial 3D o mastering (-16 LUFS), editá en <strong>AUDIO STUDIO</strong> e importá el master acá en 1 clic.
    </div>
    <a class="btn btn-primary" href="${as?.studioUrl || 'http://localhost:3200/player/'}" target="_blank" style="justify-content:center;">🎧 Abrir Audio Studio (:3200)</a>
  `;
  container.appendChild(card);

  if (!as?.available) {
    const msg = document.createElement('div');
    msg.style.cssText = 'font-size:11px; color:#fda4af;';
    msg.textContent = 'No se detectó la carpeta D:\\1\\AUDIO STUDIO en disco.';
    container.appendChild(msg);
    return;
  }

  const sections = [
    { label: `Masters y Locuciones (${as.masters.length})`, items: as.masters, track: 'trk_a1' },
    { label: `Camas / Música (${as.beds.length})`, items: as.beds, track: 'trk_a2' },
    { label: `Biblioteca SFX (${as.sfx.length})`, items: as.sfx, track: 'trk_a2' }
  ];

  for (const sec of sections) {
    if (!sec.items.length) continue;
    const h = document.createElement('div');
    h.style.cssText = 'font-size:10px; font-weight:800; color:#7dd3fc; text-transform:uppercase; margin-top:4px;';
    h.textContent = sec.label;
    container.appendChild(h);

    for (const item of sec.items.slice(0, 40)) {
      const row = document.createElement('div');
      row.className = 'media-item';
      row.innerHTML = `
        <span class="media-badge audio">${item.category}</span>
        <div class="media-meta">
          <div class="media-name" title="${item.relPath}">${item.name}</div>
          <div class="media-sub">${item.folder} · ${(item.sizeBytes / 1024).toFixed(0)} KB</div>
        </div>
        <button class="btn" data-act="play" style="padding:3px 6px;">▶</button>
        <button class="btn btn-emerald" data-act="imp" style="padding:3px 7px;" title="Importar al proyecto y agregar al timeline">⬇+</button>
      `;
      row.querySelector('[data-act="play"]').onclick = () => togglePreviewUrl(item.streamUrl);
      row.querySelector('[data-act="imp"]').onclick = async e => {
        const btn = e.currentTarget;
        btn.disabled = true;
        setStatus(`Importando ${item.name} desde AUDIO STUDIO...`);
        try {
          const res = await importAudioFromStudio(editorState.slug, item.relPath);
          addClipFromMedia(res.item, sec.track);
          await refreshMediaAndAudioBridge();
          setStatus(`Importado desde AUDIO STUDIO: ${item.name}`);
        } catch (err) {
          setStatus(`Error importando audio: ${err.message}`);
        } finally {
          btn.disabled = false;
        }
      };
      container.appendChild(row);
    }
  }
}

function renderEffectsTab(container) {
  const hint = document.createElement('div');
  hint.style.cssText = 'font-size:11px; color:var(--muted);';
  hint.textContent = 'Seleccioná un clip o creá una Capa de Ajuste para aplicar presets de Blur, Color y FX.';
  container.appendChild(hint);

  const btnAdj = document.createElement('button');
  btnAdj.className = 'btn btn-violet';
  btnAdj.style.justifyContent = 'center';
  btnAdj.textContent = '+ Nueva Capa de Ajuste';
  btnAdj.onclick = () => addAdjustmentClip();
  container.appendChild(btnAdj);

  for (const fx of EFFECT_PRESETS) {
    const row = document.createElement('div');
    row.className = 'media-item';
    row.innerHTML = `
      <div class="media-meta">
        <div class="media-name">${fx.label}</div>
        <div class="media-sub">${fx.desc}</div>
      </div>
      <button class="btn btn-primary" style="padding:3px 8px;">Aplicar</button>
    `;
    row.querySelector('button').onclick = () => {
      const clip = getSelectedClip();
      if (!clip || clip.type === 'audio') {
        setStatus('Seleccioná primero un clip visual o Capa de Ajuste.');
        return;
      }
      pushUndoSnapshot();
      clip.effects = { ...(clip.effects || {}), ...fx.patch };
      setStatus(`Efecto "${fx.label}" aplicado a ${clip.name}.`);
      notify('inspector');
    };
    container.appendChild(row);
  }
}

function renderTransitionsTab(container) {
  const hint = document.createElement('div');
  hint.style.cssText = 'font-size:11px; color:var(--muted);';
  hint.textContent = 'Elegí si aplicar la transición al inicio (IN) o final (OUT) del clip seleccionado.';
  container.appendChild(hint);

  for (const tr of TRANSITION_PRESETS) {
    const row = document.createElement('div');
    row.className = 'media-item';
    row.innerHTML = `
      <div class="media-meta">
        <div class="media-name">${tr.label}</div>
        <div class="media-sub">${tr.desc}</div>
      </div>
      <button class="btn" data-side="in" style="padding:3px 6px;">IN</button>
      <button class="btn" data-side="out" style="padding:3px 6px;">OUT</button>
    `;
    row.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        const clip = getSelectedClip();
        if (!clip || clip.type === 'audio') {
          setStatus('Seleccioná un clip visual o texto para agregar transición.');
          return;
        }
        pushUndoSnapshot();
        const key = btn.dataset.side === 'in' ? 'transitionIn' : 'transitionOut';
        clip[key] = { type: tr.id, durationSec: 0.45 };
        setStatus(`Transición ${tr.label} (${btn.dataset.side.toUpperCase()}) aplicada.`);
        notify('clips');
      };
    });
    container.appendChild(row);
  }
}

export function initMediaUploadHandler() {
  const input = document.getElementById('fileUploadInput');
  input.onchange = async () => {
    const files = Array.from(input.files || []);
    input.value = '';
    if (!files.length || !editorState.slug) return;
    for (const f of files) {
      setStatus(`Subiendo ${f.name} y generando proxy/waveform...`);
      try {
        const res = await uploadProjectMedia(editorState.slug, f);
        setStatus(`Listo: ${res.item.name}`);
      } catch (err) {
        setStatus(`Error subiendo ${f.name}: ${err.message}`);
      }
    }
    await refreshMediaAndAudioBridge();
  };
}
