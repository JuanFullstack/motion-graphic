import {
  editorState, subscribe, notify, setStatus, undo, redo, saveNow,
  addTextClip, addAdjustmentClip, splitSelectedClipAtPlayhead, deleteSelectedClip
} from './state.js';
import { fetchProjectsList, createNewNleProject, fetchNleProject, runNleExport } from './api.js';
import { refreshMediaAndAudioBridge, renderLeftPanel, initMediaUploadHandler } from './mediaBin.js';
import { sizeViewportFrame, renderViewportFrame, setPlayheadTime, pausePlayback, togglePlayback, initViewportResize } from './viewport.js';
import { renderTimeline, updatePlayheadPosition, initTimelineInteractions } from './timeline.js';
import { renderGizmo } from './gizmo.js';
import { renderInspector } from './inspector.js';

function updateUndoButtons() {
  document.getElementById('btnUndo').disabled = editorState.undoStack.length === 0;
  document.getElementById('btnRedo').disabled = editorState.redoStack.length === 0;
}

async function openProject(slug) {
  pausePlayback();
  setStatus(`Cargando ${slug}...`);
  try {
    const data = await fetchNleProject(slug);
    editorState.slug = slug;
    editorState.projectMeta = data.project;
    editorState.nle = data.nle;
    editorState.selectedClipId = null;
    editorState.currentTimeSec = 0;
    editorState.undoStack = [];
    editorState.redoStack = [];
    document.getElementById('projectSelect').value = slug;
    document.getElementById('viewportInfo').textContent = `${data.nle.width}×${data.nle.height} · ${data.nle.fps}fps`;
    const url = new URL(window.location.href);
    url.searchParams.set('project', slug);
    window.history.replaceState({}, '', url.toString());

    sizeViewportFrame();
    await refreshMediaAndAudioBridge();
    notify('project');
    setStatus(`Proyecto NLE listo: ${data.nle.title || slug}`);
  } catch (err) {
    setStatus(`Error abriendo proyecto: ${err.message}`);
  }
}

async function initProjectSelector() {
  const sel = document.getElementById('projectSelect');
  const data = await fetchProjectsList();
  editorState.projects = data.projects || [];
  sel.innerHTML = editorState.projects
    .map(p => `<option value="${p.slug}">${p.title} (${p.slug})</option>`)
    .join('');

  sel.onchange = () => { if (sel.value) openProject(sel.value); };

  const urlSlug = new URLSearchParams(window.location.search).get('project');
  const initialSlug = (urlSlug && editorState.projects.some(p => p.slug === urlSlug))
    ? urlSlug
    : editorState.projects[0]?.slug;
  if (initialSlug) await openProject(initialSlug);
}

function wireToolbarAndShortcuts() {
  document.getElementById('btnNewProject').onclick = async () => {
    const title = prompt('Nombre del nuevo proyecto de video NLE:', 'Mi Video Editado');
    if (!title) return;
    const isVert = confirm('¿Formato Vertical 9:16 (720×1280) para Reels/Shorts?\nCancelar = Horizontal 16:9 (1280×720)');
    try {
      const created = await createNewNleProject({
        title,
        width: isVert ? 720 : 1280,
        height: isVert ? 1280 : 720,
        fps: 24
      });
      await initProjectSelector();
      await openProject(created.slug);
    } catch (err) {
      setStatus(`Error creando proyecto: ${err.message}`);
    }
  };

  document.getElementById('btnUndo').onclick = undo;
  document.getElementById('btnRedo').onclick = redo;
  document.getElementById('btnSaveNle').onclick = () => saveNow(false);
  document.getElementById('btnPlayPause').onclick = togglePlayback;
  document.getElementById('btnStart').onclick = () => { pausePlayback(); setPlayheadTime(0); };
  document.getElementById('btnPrevFrame').onclick = () => {
    pausePlayback();
    setPlayheadTime(editorState.currentTimeSec - 1 / (editorState.nle?.fps || 24));
  };
  document.getElementById('btnNextFrame').onclick = () => {
    pausePlayback();
    setPlayheadTime(editorState.currentTimeSec + 1 / (editorState.nle?.fps || 24));
  };

  document.getElementById('btnAddTextQuick').onclick = () => addTextClip('title');
  document.getElementById('btnAddAdjQuick').onclick = () => addAdjustmentClip();
  document.getElementById('btnSplit').onclick = splitSelectedClipAtPlayhead;
  document.getElementById('btnDeleteClip').onclick = () => deleteSelectedClip(false);
  document.getElementById('btnRippleDelete').onclick = () => deleteSelectedClip(true);

  const snapBtn = document.getElementById('btnSnapToggle');
  snapBtn.onclick = () => {
    editorState.snapEnabled = !editorState.snapEnabled;
    snapBtn.classList.toggle('active', editorState.snapEnabled);
  };
  document.getElementById('chkUseProxies').onchange = e => {
    editorState.useProxies = e.target.checked;
    renderViewportFrame();
  };

  document.getElementById('leftTabs').querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      editorState.activeLeftTab = btn.dataset.tab;
      document.getElementById('leftTabs').querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderLeftPanel();
    };
  });

  document.getElementById('btnExportNle').onclick = async e => {
    if (!editorState.slug || !editorState.nle) return;
    const btn = e.currentTarget;
    const link = document.getElementById('exportDownloadLink');
    const preset = document.getElementById('exportPreset').value;
    btn.disabled = true;
    link.style.display = 'none';
    setStatus(`Guardando y compilando exportación (${preset}) en GPU...`);
    try {
      await saveNow(true);
      const res = await runNleExport(editorState.slug, { preset });
      link.href = `${res.outputUrl}?t=${Date.now()}`;
      link.textContent = `⬇ ${res.outputRel}`;
      link.style.display = 'inline';
      setStatus(`✅ Exportado: ${res.outputRel}`);
    } catch (err) {
      setStatus(`Error exportando: ${err.message}`);
    } finally {
      btn.disabled = false;
    }
  };

  document.addEventListener('keydown', e => {
    const tag = (e.target?.tagName || '').toLowerCase();
    const editing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(false); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); splitSelectedClipAtPlayhead(); return; }
    if (editing) return;

    if (e.code === 'Space') { e.preventDefault(); togglePlayback(); }
    else if (e.key.toLowerCase() === 'c') { e.preventDefault(); splitSelectedClipAtPlayhead(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelectedClip(e.shiftKey); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); pausePlayback(); setPlayheadTime(editorState.currentTimeSec - 1 / (editorState.nle?.fps || 24)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); pausePlayback(); setPlayheadTime(editorState.currentTimeSec + 1 / (editorState.nle?.fps || 24)); }
  });
}

subscribe(reason => {
  updateUndoButtons();
  if (reason === 'time') {
    updatePlayheadPosition();
    renderGizmo();
    return;
  }
  if (reason === 'inspector') {
    renderViewportFrame();
    renderGizmo();
    return;
  }
  renderViewportFrame();
  renderGizmo();
  renderTimeline();
  renderInspector();
});

initMediaUploadHandler();
initViewportResize();
initTimelineInteractions();
wireToolbarAndShortcuts();
initProjectSelector();
