import { Shared, state, el, setStatus, isOverlayMode } from './state.js';
import { preloadIframeSfx } from './sfxEngine.js';
import { scaleIframe, seekVisualOnly, setViewMode } from './stagePlayer.js';
import { isClassicVoiceId, renderVoiceSelectOptions, refreshBucketHealthHint } from './voiceControls.js';
import { parseCurrentSections, refreshCacheStatus } from './sectionsUi.js';
import { stopPlayback } from './playbackEngine.js';

const SIDEBAR_STORAGE_KEY = 'mgs_sidebar_collapsed';

export function formatDurationShort(sec) {
  const s = Math.round(Number(sec) || 0);
  if (!s) return '0s';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${String(r).padStart(2, '0')}s`;
}

export function isSkillDemoProject(p) {
  return p?.section === 'skills' || Boolean(p?.isSkillDemo);
}

export function getSectionProjects() {
  return state.projects.filter(p =>
    state.selectedSection === 'skills' ? isSkillDemoProject(p) : !isSkillDemoProject(p)
  );
}

export function getFilteredProjects() {
  const q = (state.searchQuery || '').trim().toLowerCase();
  return getSectionProjects().filter(p => {
    const matchCat = state.selectedCategory === 'Todas' || p.category === state.selectedCategory;
    if (!matchCat) return false;
    if (!q) return true;
    return (p.title || '').toLowerCase().includes(q)
      || (p.slug || '').toLowerCase().includes(q)
      || (p.category || '').toLowerCase().includes(q);
  });
}

export async function deleteProjectBySlug(slug, title) {
  if (!confirm(`¿Eliminar "${title || slug}" y su MP4 exportado? Esta acción no se puede deshacer.`)) return;
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(slug)}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo eliminar');
    if (state.activeProject?.slug === slug) state.activeProject = null;
    await loadProjects(true);
    setStatus(`Proyecto eliminado: ${slug}`);
  } catch (err) {
    setStatus(`Error al eliminar: ${err.message}`);
  }
}

export function renderGallery() {
  const filtered = getFilteredProjects();
  el.galleryGrid.innerHTML = '';
  filtered.forEach(p => {
    const isActive = state.activeProject?.slug === p.slug;
    const aspect = p.height > p.width ? '9:16' : '16:9';
    const card = document.createElement('div');
    card.className = `gallery-card ${isActive ? 'active' : ''}`;
    card.innerHTML = `
      <div class="gallery-thumb">
        ${p.thumbnailUrl ? `<img src="${p.thumbnailUrl}" alt="" loading="lazy" />` : `<span>🎬</span>`}
        <span class="thumb-aspect" style="top:8px; right:8px; bottom:auto; font-size:10px; padding:2px 6px;">${aspect}</span>
      </div>
      <div class="gallery-body">
        <div class="gallery-cat">${p.category || 'General'}</div>
        <div class="gallery-title">${p.title}</div>
        <div class="gallery-foot">
          <span class="status-badge ${p.renderExists ? 'mp4' : 'draft'}"><span class="status-dot"></span>${p.renderExists ? 'MP4 Listo' : 'Canvas Vivo'} · ${formatDurationShort(p.totalDurationSec)}</span>
          <button class="btn btn-danger" style="padding:3px 7px; font-size:11px;" title="Eliminar">🗑</button>
        </div>
      </div>
    `;
    card.onclick = () => {
      el.galleryModal.classList.remove('open');
      selectProject(p.slug);
    };
    card.querySelector('.btn-danger').onclick = e => {
      e.stopPropagation();
      deleteProjectBySlug(p.slug, p.title);
    };
    el.galleryGrid.appendChild(card);
  });
}

export function renderSidebar() {
  const realCount = state.projects.filter(p => !isSkillDemoProject(p)).length;
  const skillCount = state.projects.filter(isSkillDemoProject).length;
  if (el.projectsTabCount) el.projectsTabCount.textContent = String(realCount);
  if (el.skillsTabCount) el.skillsTabCount.textContent = String(skillCount);
  if (el.sectionTabs) {
    el.sectionTabs.querySelectorAll('.section-tab').forEach(btn => {
      const active = btn.dataset.section === state.selectedSection;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  const sectionProjects = getSectionProjects();
  const sectionCats = Array.from(new Set(sectionProjects.map(p => p.category).filter(Boolean)));
  if (state.selectedCategory !== 'Todas' && !sectionCats.includes(state.selectedCategory)) {
    state.selectedCategory = 'Todas';
  }
  const cats = ['Todas', ...sectionCats];
  el.categoryPills.innerHTML = '';
  cats.forEach(cat => {
    const b = document.createElement('button');
    b.className = `cat-pill ${state.selectedCategory === cat ? 'active' : ''}`;
    b.textContent = cat;
    b.onclick = () => { state.selectedCategory = cat; renderSidebar(); };
    el.categoryPills.appendChild(b);
  });

  const filtered = getFilteredProjects();
  el.projectCountPill.textContent = String(filtered.length);
  el.projectList.innerHTML = '';

  if (!filtered.length) {
    el.projectList.innerHTML = `<div style="padding:18px 8px; text-align:center; font-size:12px; color:var(--muted);">No hay proyectos que coincidan.</div>`;
  }

  filtered.forEach(p => {
    const isActive = state.activeProject?.slug === p.slug;
    const aspect = p.height > p.width ? '9:16' : '16:9';
    const item = document.createElement('div');
    item.className = `project-item ${isActive ? 'active' : ''}`;
    item.title = p.description || p.title;
    item.innerHTML = `
      <div class="proj-thumb">
        ${p.thumbnailUrl ? `<img src="${p.thumbnailUrl}" alt="" loading="lazy" />` : `<span>🎬</span>`}
        <span class="thumb-aspect">${aspect}</span>
      </div>
      <div class="proj-info">
        <div class="proj-title">${p.title}</div>
        <div class="proj-sub">
          <span class="status-badge ${p.renderExists ? 'mp4' : 'draft'}"><span class="status-dot"></span>${p.renderExists ? 'MP4' : 'Vivo'}</span>
          ${p.totalDurationSec ? `<span>· ${formatDurationShort(p.totalDurationSec)}</span>` : ''}
          ${p.sectionsCount ? `<span>· ${p.sectionsCount} esc</span>` : ''}
        </div>
      </div>
      <button class="btn-del-proj" title="Eliminar proyecto">🗑</button>
    `;
    item.onclick = () => selectProject(p.slug);
    item.querySelector('.btn-del-proj').onclick = e => {
      e.stopPropagation();
      deleteProjectBySlug(p.slug, p.title);
    };
    el.projectList.appendChild(item);
  });

  if (el.galleryModal.classList.contains('open')) renderGallery();
}

export async function selectProject(slug) {
  stopPlayback(true);
  state.audioCache.clear();
  const res = await fetch(`/api/projects/${encodeURIComponent(slug)}`);
  const data = await res.json();
  if (!res.ok) {
    setStatus(data.error || 'No se pudo cargar el proyecto');
    return;
  }

  const p = data.project;
  state.activeProject = p;
  const nleBtn = document.getElementById('btnOpenNle');
  if (nleBtn) nleBtn.href = `/editor/?project=${encodeURIComponent(p.slug)}`;
  state.docSlug = p.slug;
  state.voice = p.voice || 'Charon';
  state.ttsBucket = p.ttsBucket || (!isClassicVoiceId(state.voice) ? 'nuevas-auto' : (Shared.DEFAULT_GOOGLE_TTS_BUCKET || '3.1-flash'));
  state.actingStyle = p.style || Shared.DEFAULT_GOOGLE_ACTING_STYLE;
  if (el.bucketSelect) el.bucketSelect.value = state.ttsBucket;
  await renderVoiceSelectOptions();
  el.actingStyleInput.value = state.actingStyle;
  refreshBucketHealthHint();

  state.timeline = data.timeline || null;
  state.rawText = data.rawText || '';

  el.stageTitle.textContent = p.title;
  el.stageDims.textContent = `${p.width}×${p.height} · ${p.height > p.width ? '9:16' : '16:9'}`;
  el.stageViewport.classList.toggle('portrait', p.height > p.width);

  if (isOverlayMode()) {
    el.editorTitle.textContent = 'Transcripción y Marcas de Tiempo';
    el.ttsEditor.value = JSON.stringify(state.timeline?.scenes || [], null, 2);
    el.ttsEditor.readOnly = true;
    el.btnSaveScript.disabled = true;
    el.editorHint.textContent = 'Proyecto de overlay sobre video real. Los textos se ubican en las zonas seguras superior e inferior sin tapar a las personas.';
  } else {
    el.editorTitle.textContent = `Guion .tts (${p.voice || 'Charon'})`;
    el.ttsEditor.value = state.rawText;
    el.ttsEditor.readOnly = false;
    el.btnSaveScript.disabled = false;
    el.editorHint.textContent = 'Cada encabezado ### Título natural crea una escena sincronizada 1:1 con HyperFrames.';
  }

  if (p.renderExists) {
    el.renderLink.href = p.renderUrl;
    el.renderLink.textContent = `⬇ ${p.renderPath}`;
    el.renderLink.style.display = 'inline';
  } else {
    el.renderLink.style.display = 'none';
  }

  state.sfxPreloadCache.clear();
  const compUrl = p.compositionPath === 'index.html' ? '/composition' : `/${p.compositionPath}`;
  el.compFrame.onload = preloadIframeSfx;
  el.compFrame.src = `${compUrl}?t=${Date.now()}`;
  setViewMode('canvas');

  renderSidebar();
  parseCurrentSections();
  await refreshCacheStatus();
  seekVisualOnly(0);
  setStatus(`Proyecto cargado: ${p.title}`);
}

export async function loadProjects(autoSelectFirst = true) {
  const res = await fetch('/api/projects');
  const data = await res.json();
  state.projects = data.projects || [];
  state.categories = data.categories || [];
  renderSidebar();
  const sectionProjects = getSectionProjects();
  if (autoSelectFirst && !state.activeProject) {
    const first = sectionProjects[0] || state.projects[0];
    if (first) await selectProject(first.slug);
  }
}

export function setSidebarCollapsed(collapsed) {
  el.workspace.classList.toggle('sidebar-collapsed', collapsed);
  el.btnToggleSidebar.classList.toggle('is-hidden', collapsed);
  el.btnToggleSidebar.textContent = collapsed ? '☰ Videos' : '☰';
  el.btnToggleSidebar.title = collapsed ? 'Mostrar menú lateral de videos' : 'Ocultar menú lateral de videos';
  try { localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0'); } catch {}
  requestAnimationFrame(scaleIframe);
}

export function initProjectsPanel() {
  if (el.sectionTabs) {
    el.sectionTabs.querySelectorAll('.section-tab').forEach(btn => {
      btn.onclick = () => {
        const next = btn.dataset.section || 'projects';
        if (state.selectedSection === next) return;
        state.selectedSection = next;
        state.selectedCategory = 'Todas';
        renderSidebar();
      };
    });
  }
  el.btnRefreshProjects.onclick = () => loadProjects(false);
  el.projectSearch.oninput = () => { state.searchQuery = el.projectSearch.value || ''; renderSidebar(); };
  el.btnOpenGallery.onclick = () => { el.galleryModal.classList.add('open'); renderGallery(); };
  el.btnCloseGallery.onclick = () => el.galleryModal.classList.remove('open');
  el.galleryModal.onclick = e => { if (e.target === el.galleryModal) el.galleryModal.classList.remove('open'); };
  el.btnToggleSidebar.onclick = () => setSidebarCollapsed(!el.workspace.classList.contains('sidebar-collapsed'));
  el.btnCollapseSidebar.onclick = () => setSidebarCollapsed(true);
  try { if (localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1') setSidebarCollapsed(true); } catch {}
}
