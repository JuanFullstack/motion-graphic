export async function fetchProjectsList() {
  const res = await fetch('/api/projects');
  if (!res.ok) throw new Error('Error cargando proyectos');
  return res.json();
}

export async function createNewNleProject(payload) {
  const res = await fetch('/api/nle/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error creando proyecto');
  return data;
}

export async function fetchNleProject(slug) {
  const res = await fetch(`/api/nle/projects/${encodeURIComponent(slug)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error cargando nle.json');
  return data;
}

export async function saveNleProjectApi(slug, nle) {
  const res = await fetch(`/api/nle/projects/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(nle)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error guardando nle.json');
  return data;
}

export async function fetchProjectMedia(slug) {
  const res = await fetch(`/api/nle/projects/${encodeURIComponent(slug)}/media`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error cargando media');
  return data;
}

export async function uploadProjectMedia(slug, file) {
  const res = await fetch(`/api/nle/projects/${encodeURIComponent(slug)}/upload?filename=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error subiendo archivo');
  return data;
}

export async function buildMediaProxy(slug, relPath) {
  const res = await fetch(`/api/nle/projects/${encodeURIComponent(slug)}/proxy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ relPath })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error generando proxy');
  return data;
}

export async function fetchAudioStudioCatalog() {
  const res = await fetch('/api/nle/audio-studio/catalog');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error consultando Audio Studio');
  return data;
}

export async function importAudioFromStudio(slug, relPath) {
  const res = await fetch(`/api/nle/projects/${encodeURIComponent(slug)}/import-audio-studio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ relPath })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error importando desde Audio Studio');
  return data;
}

export async function runNleExport(slug, payload) {
  const res = await fetch(`/api/nle/projects/${encodeURIComponent(slug)}/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error en exportación');
  return data;
}

export async function runNleAiAction(slug, action, payload) {
  const res = await fetch(`/api/nle/projects/${encodeURIComponent(slug)}/ai/${encodeURIComponent(action)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Error en acción IA (${action})`);
  return data;
}
