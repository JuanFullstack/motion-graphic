import { Shared, state, el } from './state.js';

export function isBucketNueva(bucketId) {
  const list = Shared.GOOGLE_TTS_BUCKETS || [];
  const found = list.find(b => b.id === bucketId);
  return Boolean(found && found.category === 'nuevas');
}

export function isClassicVoiceId(voiceId) {
  const all30 = Shared.GOOGLE_CLASSIC_30_VOICES || ['Charon', 'Aoede', 'Kore', 'Zephyr', 'Puck', 'Fenrir'];
  return all30.some(v => v.toLowerCase() === String(voiceId || '').toLowerCase());
}

export function updateVoiceChipLabel() {
  const found = (Shared.GOOGLE_TTS_BUCKETS || []).find(b => b.id === state.ttsBucket);
  const tag = found ? found.shortLabel : state.ttsBucket;
  el.voiceChip.textContent = `${state.voice} · ${tag}`;
}

export async function ensureExtendedVoicesEsLoaded() {
  if (Array.isArray(state.extendedVoicesEs)) return state.extendedVoicesEs;
  try {
    const res = await fetch('/api/tts/natural/voices/38?lang=es');
    if (res.ok) {
      const data = await res.json();
      state.extendedVoicesEs = Array.isArray(data.voices) ? data.voices : [];
      return state.extendedVoicesEs;
    }
  } catch {}
  state.extendedVoicesEs = [];
  return state.extendedVoicesEs;
}

export async function refreshBucketHealthHint() {
  if (!el.bucketHealthHint) return;
  try {
    const res = await fetch('/api/tts/natural/buckets');
    if (!res.ok) return;
    const data = await res.json();
    const b = (data.buckets || []).find(x => x.id === state.ttsBucket);
    if (!b) return;
    const catTag = b.category === 'nuevas' ? 'NUEVAS 3.8' : 'VIEJAS';
    const parts = (b.models || []).map(m => {
      const shortM = m.model.replace(/^gemini-/, '').replace(/-preview$/, '');
      const cdTxt = m.cooldownRpdKeys ? ` · ${m.cooldownRpdKeys} RPD` : (m.cooldownRpmKeys ? ` · ${m.cooldownRpmKeys} RPM` : '');
      return `${shortM}: ${m.readyKeys}/${m.totalKeys} keys${cdTxt}`;
    });
    el.bucketHealthHint.textContent = `[${catTag}] ${parts.join(' | ')} (sesión: ${b.sessionOkCount || 0} ok)`;
  } catch {}
}

export async function renderVoiceSelectOptions() {
  const nueva = isBucketNueva(state.ttsBucket);
  const featuredIds = new Set(Shared.GOOGLE_NATURAL_VOICES.map(v => v.id));
  const otherClassics = (Shared.GOOGLE_CLASSIC_30_VOICES || []).filter(v => !featuredIds.has(v));
  const groups = [];

  groups.push(
    `<optgroup label="Voces Clásicas Destacadas (6)">` +
    Shared.GOOGLE_NATURAL_VOICES.map(v => `<option value="${v.id}">${v.name}</option>`).join('') +
    `</optgroup>`
  );

  if (nueva) {
    const esList = await ensureExtendedVoicesEsLoaded();
    if (esList.length > 0) {
      const ar = esList.filter(v => /argentin/i.test(v.accent || ''));
      const mx = esList.filter(v => /mexic/i.test(v.accent || ''));
      const sp = esList.filter(v => /castilian|spain/i.test(v.accent || '') || /^es-es$/i.test(v.languageCode || ''));
      const otherEs = esList.filter(v => !ar.includes(v) && !mx.includes(v) && !sp.includes(v));
      const fmtOpt = v => {
        const g = v.gender === 'female' ? 'F' : (v.gender === 'male' ? 'M' : 'N');
        return `<option value="${v.id}">${v.id} · ${v.name} [${g}] (${v.accent || v.languageCode})</option>`;
      };
      if (ar.length) groups.push(`<optgroup label="3.8 Español Argentina (${ar.length})">${ar.map(fmtOpt).join('')}</optgroup>`);
      if (mx.length) groups.push(`<optgroup label="3.8 Español México (${mx.length})">${mx.map(fmtOpt).join('')}</optgroup>`);
      if (sp.length) groups.push(`<optgroup label="3.8 Español España (${sp.length})">${sp.map(fmtOpt).join('')}</optgroup>`);
      if (otherEs.length) groups.push(`<optgroup label="3.8 Español Latam / Otros (${otherEs.length})">${otherEs.map(fmtOpt).join('')}</optgroup>`);
    }
  } else if (!isClassicVoiceId(state.voice)) {
    state.voice = 'Charon';
  }

  if (otherClassics.length) {
    groups.push(
      `<optgroup label="Otras Voces Clásicas (${otherClassics.length})">` +
      otherClassics.map(v => `<option value="${v}">${v} (Clásica)</option>`).join('') +
      `</optgroup>`
    );
  }

  el.voiceSelect.innerHTML = groups.join('');
  if (!Array.from(el.voiceSelect.options).some(o => o.value === state.voice)) {
    const opt = document.createElement('option');
    opt.value = state.voice;
    opt.textContent = `${state.voice} (Personalizada 3.8)`;
    el.voiceSelect.appendChild(opt);
  }
  el.voiceSelect.value = state.voice;
  updateVoiceChipLabel();
}

export function initVoiceControls(onVoiceChange) {
  const categories = Shared.GOOGLE_TTS_BUCKET_CATEGORIES || [];
  const buckets = Shared.GOOGLE_TTS_BUCKETS || [];
  if (el.bucketSelect) {
    el.bucketSelect.innerHTML = categories.map(cat => {
      const opts = buckets
        .filter(b => b.category === cat.id)
        .map(b => `<option value="${b.id}">${b.label}</option>`)
        .join('');
      return `<optgroup label="${cat.label}">${opts}</optgroup>`;
    }).join('');
    el.bucketSelect.value = state.ttsBucket;
    el.bucketSelect.onchange = async () => {
      state.ttsBucket = el.bucketSelect.value;
      await renderVoiceSelectOptions();
      state.audioCache.clear();
      onVoiceChange?.();
      refreshBucketHealthHint();
    };
  }
  renderVoiceSelectOptions();
  el.presetSelect.innerHTML = Shared.GOOGLE_ACTING_STYLE_PRESETS.map(p =>
    `<option value="${p.id}">${p.label}</option>`
  ).join('') + '<option value="custom">Personalizado...</option>';
  el.actingStyleInput.value = state.actingStyle;
  refreshBucketHealthHint();

  el.voiceSelect.onchange = () => {
    state.voice = el.voiceSelect.value;
    if (!isClassicVoiceId(state.voice) && !isBucketNueva(state.ttsBucket)) {
      state.ttsBucket = 'nuevas-auto';
      if (el.bucketSelect) el.bucketSelect.value = state.ttsBucket;
    }
    updateVoiceChipLabel();
    state.audioCache.clear();
    onVoiceChange?.();
    refreshBucketHealthHint();
  };

  el.presetSelect.onchange = () => {
    const found = Shared.GOOGLE_ACTING_STYLE_PRESETS.find(p => p.id === el.presetSelect.value);
    if (found) {
      state.actingStyle = found.instruction;
      el.actingStyleInput.value = found.instruction;
      state.audioCache.clear();
      onVoiceChange?.();
    }
  };

  el.actingStyleInput.onchange = () => {
    state.actingStyle = el.actingStyleInput.value.trim() || Shared.DEFAULT_GOOGLE_ACTING_STYLE;
    state.audioCache.clear();
    onVoiceChange?.();
  };

  document.querySelectorAll('.speed-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.speed = Number(btn.dataset.speed) || 1.0;
      if (state.audioEl) state.audioEl.playbackRate = state.speed;
      state.activeSfx.forEach(item => { try { item.audio.playbackRate = state.speed; } catch {} });
    };
  });
}
