import { Shared, state, el, isOverlayMode, getSceneTimingList, getTotalDurationSec } from './state.js';

let onSelectSectionCb = () => {};

export function registerSectionSelectHandler(fn) {
  onSelectSectionCb = fn;
}

export function getSanitizedTexts() {
  return state.sections.map(s => Shared.sanitizeAndPhoneticizeTts(s.text) || s.text.trim());
}

export function getLockedTimelineAudioUrl(idx) {
  const sc = state.timeline?.scenes?.[idx];
  if (!sc) return null;
  if (state.timeline?.voice && state.voice !== state.timeline.voice) return null;
  const tlBucket = state.timeline?.ttsBucket || '3.1-flash';
  if (state.ttsBucket !== tlBucket) return null;
  return sc.resolvedAudioUrl || null;
}

export function updatePlayButtonLabel() {
  const pos = `${state.currentIdx + 1}/${Math.max(1, state.sections.length)}`;
  const topClass = `btn ${state.isPaused ? 'btn-pause' : 'btn-play'}`;
  el.btnPlay.className = topClass;
  el.btnTransportPlay.className = topClass;

  if (state.isSynthesizing) {
    el.btnPlay.textContent = `⏳ Cargando ${pos}...`;
    el.btnTransportPlay.textContent = `⏳ Cargando...`;
  } else if (state.isPlaying && !state.isPaused) {
    el.btnPlay.textContent = `❚❚ Pausar ${pos}`;
    el.btnTransportPlay.textContent = `❚❚ Pausar`;
  } else if (state.isPaused) {
    el.btnPlay.textContent = `▶ Seguir ${pos}`;
    el.btnTransportPlay.textContent = `▶ Seguir`;
  } else {
    el.btnPlay.textContent = isOverlayMode() ? '▶ Video + Overlays' : '▶ Voz Natural';
    el.btnTransportPlay.textContent = '▶ Reproducir';
  }
  const active = state.isPlaying || state.isPaused || state.isSynthesizing;
  el.btnStop.style.display = active ? 'inline-flex' : 'none';
  el.btnTransportStop.disabled = !active && state.currentTimeSec === 0;
}

export function renderSectionsUI() {
  const total = state.sections.length || 1;
  const idx = Math.max(0, Math.min(state.currentIdx, total - 1));
  const active = state.sections[idx];
  const titleClean = active ? Shared.sanitizeLatexInTitle(active.title) : 'Sin secciones';
  el.secBtnLabel.textContent = `${String(idx + 1).padStart(2, '0')}/${String(total).padStart(2, '0')} • ${titleClean}`;

  if (isOverlayMode()) {
    el.cachePill.style.display = 'inline-flex';
    el.cachePill.textContent = '🎥 Audio Original';
    el.btnPreload.style.display = 'none';
    el.btnPurge.style.display = 'none';
  } else {
    el.btnPurge.style.display = 'inline-flex';
    const cachedCount = state.cachedIndices.length;
    if (cachedCount >= state.sections.length && state.sections.length > 0) {
      el.cachePill.style.display = 'inline-flex';
      el.cachePill.textContent = `✓ Caché (${cachedCount}/${total})`;
      el.btnPreload.style.display = 'none';
    } else {
      el.cachePill.style.display = 'none';
      el.btnPreload.style.display = 'inline-flex';
      el.btnPreload.textContent = cachedCount > 0
        ? `⚡ Completar (${cachedCount}/${total})`
        : `⚡ Pre-cargar (0/${total})`;
    }
  }

  el.sectionsPopover.innerHTML = `
    <div style="display:flex;justify-content:space-between;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,0.2);font-size:11px;font-weight:700;color:#fbbf24;">
      <span>Escenas (${state.sections.length})</span>
      <button id="btnCloseSectionsPopover" style="background:none;border:0;color:#94a3b8;cursor:pointer;">✕</button>
    </div>
  `;
  el.sectionsPopover.querySelector('#btnCloseSectionsPopover')?.addEventListener('click', () => {
    el.sectionsPopover.classList.remove('open');
  });

  state.sections.forEach((sec, i) => {
    const hit = isOverlayMode() || state.cachedIndices.includes(i);
    const durMs = state.durationsMs[i];
    const durStr = durMs ? ` · ${(durMs / 1000).toFixed(1)}s` : '';
    const preview = sec.text.replace(/^#{1,6}\s+/gm, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim().slice(0, 90);
    const item = document.createElement('button');
    item.className = `sec-item ${i === idx ? 'active' : ''}`;
    item.innerHTML = `
      <div class="sec-item-top">
        <span style="display:flex;align-items:center;gap:8px;min-width:0;">
          <span class="sec-num">${String(i + 1).padStart(2, '0')}</span>
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${Shared.sanitizeLatexInTitle(sec.title)}</span>
        </span>
        <span class="badge-cache ${hit ? 'badge-hit' : 'badge-miss'}">${isOverlayMode() ? '🎥 clip' : (hit ? '✓ caché' + durStr : '○ sin caché')}</span>
      </div>
      <div class="sec-preview">${preview}</div>
    `;
    item.onclick = () => {
      el.sectionsPopover.classList.remove('open');
      onSelectSectionCb(i);
    };
    el.sectionsPopover.appendChild(item);
  });

  updatePlayButtonLabel();
}

export function renderTimelineStrip() {
  const items = getSceneTimingList();
  const totalDur = getTotalDurationSec();
  el.scrubber.max = String(totalDur.toFixed(2));
  el.timeLabel.textContent = `${state.currentTimeSec.toFixed(2)}s / ${totalDur.toFixed(2)}s`;
  el.timelineStrip.innerHTML = '';

  items.forEach((sc, i) => {
    const pct = Math.max(12, ((Number(sc.sceneDurationSec) || 6) / totalDur) * 100);
    const block = document.createElement('button');
    block.className = `tl-block ${i === state.currentIdx ? 'active' : ''}`;
    block.style.flex = `${pct} 1 0`;
    block.innerHTML = `<span>${String(i + 1).padStart(2, '0')}. ${Shared.sanitizeLatexInTitle(sc.title)}</span><span>${Number(sc.sceneDurationSec).toFixed(1)}s</span>`;
    block.onclick = () => onSelectSectionCb(i);
    el.timelineStrip.appendChild(block);
  });
}

export function parseCurrentSections() {
  if (isOverlayMode()) {
    const scenes = state.timeline?.scenes || [];
    state.sections = scenes.map((sc, i) => ({
      id: i,
      title: sc.title || `Segmento ${i + 1}`,
      text: sc.text || sc.title || ''
    }));
  } else {
    state.sections = Shared.parseTtsSections(state.rawText, false);
  }
  if (state.currentIdx >= state.sections.length) state.currentIdx = 0;
  renderSectionsUI();
  renderTimelineStrip();
}

export async function refreshCacheStatus() {
  if (isOverlayMode() || !state.sections.length) {
    state.cachedIndices = state.sections.map((_, i) => i);
    renderSectionsUI();
    renderTimelineStrip();
    return;
  }
  const tlScenes = state.timeline?.scenes || [];
  const tlBucket = state.timeline?.ttsBucket || '3.1-flash';
  if (
    state.timeline?.allResolvedLocal &&
    tlScenes.length === state.sections.length &&
    (!state.timeline?.voice || state.timeline.voice === state.voice) &&
    state.ttsBucket === tlBucket
  ) {
    state.cachedIndices = tlScenes.map((_, i) => i);
    state.durationsMs = {};
    tlScenes.forEach((sc, i) => {
      if (sc.audioDurationMs) state.durationsMs[i] = Number(sc.audioDurationMs);
    });
    renderSectionsUI();
    renderTimelineStrip();
    return;
  }
  const texts = getSanitizedTexts();
  try {
    const res = await fetch('/api/tts/natural/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        docSlug: state.docSlug,
        voice: state.voice,
        style: state.actingStyle,
        bucket: state.ttsBucket,
        texts
      })
    });
    const data = await res.json();
    state.cachedIndices = data.cachedIndices || [];
    state.durationsMs = data.durationsMs || {};
  } catch {
    state.cachedIndices = [];
    state.durationsMs = {};
  }
  renderSectionsUI();
  renderTimelineStrip();
}
