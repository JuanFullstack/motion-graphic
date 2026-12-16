import {
  state, el, setStatus, isOverlayMode,
  getSceneTimingList, findSceneIndexAtTime
} from './state.js';
import { stopAndClearSfx } from './sfxEngine.js';
import { initStagePlayer, registerStopPlayback, seekVisualOnly, toggleFullscreen } from './stagePlayer.js';
import { initVoiceControls, refreshBucketHealthHint } from './voiceControls.js';
import {
  registerSectionSelectHandler, parseCurrentSections,
  refreshCacheStatus, renderSectionsUI, renderTimelineStrip, updatePlayButtonLabel
} from './sectionsUi.js';
import { stopPlayback, playSection, selectAndPlaySection, togglePlayPause } from './playbackEngine.js';
import { initProjectsPanel, loadProjects } from './projectsPanel.js';
import { initPromptBuilder } from './promptBuilder.js';

registerStopPlayback(stopPlayback);
registerSectionSelectHandler(selectAndPlaySection);

// Controles principales de transporte
el.btnPlay.onclick = togglePlayPause;
el.btnTransportPlay.onclick = togglePlayPause;
el.btnStop.onclick = () => stopPlayback(true);
el.btnTransportStop.onclick = () => stopPlayback(true);

// Popovers
el.btnSections.onclick = e => {
  e.stopPropagation();
  el.stylePopover.classList.remove('open');
  el.sectionsPopover.classList.toggle('open');
};
el.btnStylePopover.onclick = e => {
  e.stopPropagation();
  el.sectionsPopover.classList.remove('open');
  el.stylePopover.classList.toggle('open');
  if (el.stylePopover.classList.contains('open')) refreshBucketHealthHint();
};
document.addEventListener('click', e => {
  if (!el.sectionsPopover.contains(e.target) && e.target !== el.btnSections) el.sectionsPopover.classList.remove('open');
  if (!el.stylePopover.contains(e.target) && e.target !== el.btnStylePopover) el.stylePopover.classList.remove('open');
});

// Acciones de caché, sincronización y render
async function syncProjectTimeline(btn, startMsg, okPrefix) {
  btn.disabled = true;
  setStatus(startMsg);
  try {
    const res = await fetch('/api/tts/natural/project-timeline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectSlug: state.activeProject?.slug,
        docSlug: state.docSlug,
        rawText: state.rawText,
        voice: state.voice,
        style: state.actingStyle,
        bucket: state.ttsBucket,
        generateMissing: true,
        syncComposition: true
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Error en sincronización');
    state.timeline = data;
    el.compFrame.contentWindow.location.reload();
    await refreshCacheStatus();
    refreshBucketHealthHint();
    setStatus(`${okPrefix} [${data.ttsBucket || state.ttsBucket}]: ${data.scenes.length} escenas (${data.totalDurationSec}s).`);
  } catch (err) {
    setStatus(`Error: ${err.message}`);
  } finally {
    btn.disabled = false;
  }
}

el.btnPreload.onclick = () => {
  if (!isOverlayMode()) syncProjectTimeline(el.btnPreload, 'Pre-generando audios faltantes...', 'Caché completo');
};
el.btnPurge.onclick = async () => {
  stopPlayback(true);
  state.audioCache.clear();
  await fetch(`/api/tts/natural/cache?docSlug=${encodeURIComponent(state.docSlug)}&voice=${encodeURIComponent(state.voice)}&bucket=${encodeURIComponent(state.ttsBucket)}`, { method: 'DELETE' });
  await refreshCacheStatus();
  setStatus(`Caché de este guion (${state.ttsBucket}) eliminado.`);
};
el.btnSync.onclick = () => {
  if (isOverlayMode()) {
    el.compFrame.contentWindow.location.reload();
    setStatus('Composición de video overlay recargada.');
    return;
  }
  syncProjectTimeline(el.btnSync, 'Sincronizando timeline de HyperFrames con duraciones reales...', 'Timeline sincronizado');
};

el.btnRender.onclick = async () => {
  el.btnRender.disabled = true;
  el.renderLink.style.display = 'none';
  setStatus(`Renderizando ${state.activeProject?.slug || state.docSlug}.mp4 con HyperFrames + FFmpeg...`);
  try {
    const res = await fetch('/api/video/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectSlug: state.activeProject?.slug,
        docSlug: state.docSlug,
        rawText: isOverlayMode() ? undefined : state.rawText,
        voice: state.voice,
        style: state.actingStyle,
        bucket: state.ttsBucket,
        fps: state.activeProject?.fps || 30,
        quality: 'looks'
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Error al renderizar');
    if (data.timeline) state.timeline = data.timeline;
    el.renderLink.href = data.outputUrl;
    el.renderLink.textContent = `⬇ Abrir ${data.outputRel}`;
    el.renderLink.style.display = 'inline';
    await loadProjects(false);
    setStatus(`✅ Video exportado: ${data.outputRel}`);
  } catch (err) {
    setStatus(`Error en render MP4: ${err.message}`);
  } finally {
    el.btnRender.disabled = false;
  }
};

// Scrubber
el.scrubber.oninput = () => {
  const targetSec = Number(el.scrubber.value) || 0;
  const idx = findSceneIndexAtTime(targetSec);
  const sc = getSceneTimingList()[idx] || { startSec: 0 };
  const offset = Math.max(0, targetSec - sc.startSec);
  const wasPlaying = state.isPlaying && !state.isPaused;
  state.currentIdx = idx;
  seekVisualOnly(targetSec);
  renderSectionsUI();
  renderTimelineStrip();

  if (wasPlaying) {
    if (state.rafId) cancelAnimationFrame(state.rafId);
    stopAndClearSfx(true);
    if (state.audioEl) state.audioEl.pause();
    clearTimeout(state.scrubResumeTimer);
    state.scrubResumeTimer = setTimeout(() => playSection(idx, offset), 90);
  } else {
    stopAndClearSfx(true);
    if (state.audioEl) { state.audioEl.pause(); state.audioEl.src = ''; state.audioEl = null; }
    state.isPlaying = false;
    state.isPaused = false;
    updatePlayButtonLabel();
  }
};

// Editor modal de guion .tts
el.ttsEditor.oninput = () => {
  if (isOverlayMode()) return;
  state.rawText = el.ttsEditor.value;
  parseCurrentSections();
  refreshCacheStatus();
};
el.btnSaveScript.onclick = async () => {
  if (!state.activeProject) return;
  const origLabel = '💾 Guardar';
  el.btnSaveScript.disabled = true;
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(state.activeProject.slug)}/script`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawText: state.rawText })
    });
    if (!res.ok) throw new Error('Error al guardar');
    setStatus(`Guion de ${state.activeProject.slug} guardado.`);
    el.btnSaveScript.textContent = '✓ Guardado';
    setTimeout(() => { el.btnSaveScript.textContent = origLabel; }, 1600);
  } catch (err) {
    setStatus(`Error guardando guion: ${err.message}`);
    el.btnSaveScript.textContent = '⚠ Error';
    setTimeout(() => { el.btnSaveScript.textContent = origLabel; }, 1800);
  } finally {
    if (!isOverlayMode()) el.btnSaveScript.disabled = false;
  }
};
el.btnOpenScript.onclick = () => { el.scriptModal.classList.add('open'); setTimeout(() => el.ttsEditor.focus(), 30); };
el.btnCloseScript.onclick = () => el.scriptModal.classList.remove('open');
el.scriptModal.onclick = e => { if (e.target === el.scriptModal) el.scriptModal.classList.remove('open'); };

// Atajos de teclado globales
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    el.scriptModal.classList.remove('open');
    el.galleryModal.classList.remove('open');
    el.promptModal.classList.remove('open');
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && el.scriptModal.classList.contains('open')) {
    e.preventDefault();
    if (!el.btnSaveScript.disabled) el.btnSaveScript.click();
    return;
  }
  const tag = (e.target && e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
  if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    toggleFullscreen();
  }
});

// Arranque
initStagePlayer();
initProjectsPanel();
initPromptBuilder();
initVoiceControls(refreshCacheStatus);
loadProjects(true);
