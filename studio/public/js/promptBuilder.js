import { state, el } from './state.js';

const REPO_URL = 'https://github.com/JuanFullstack/motion-graphic';
const RAW_BASE = 'https://raw.githubusercontent.com/JuanFullstack/motion-graphic/main';

export const STUDIO_SKILLS = [
  { id: 'motion-graphics-studio', name: '★ motion-graphics-studio (Habilidad Principal)', desc: 'Orquestador maestro obligatorio: orden exacto de fases, audio-first, sync por palabra y QA.', url: `${RAW_BASE}/.agents/skills/motion-graphics-studio/SKILL.md`, primary: true, checked: true },
  { id: 'creacion-conectores', name: 'creacion-conectores (Contexto Obligatorio)', desc: 'OBLIGATORIA en toda narración: contexto directo, cero premisas fantasma, conectores causales y anclaje previo a tablas/imágenes.', url: `${RAW_BASE}/.agents/skills/creacion-conectores/SKILL.md`, checked: true },
  { id: 'narracion_tts', name: 'narracion_tts', desc: 'Guiones .tts en español, cláusulas 10–15 palabras, fonética y voz según público (siempre con creacion-conectores).', url: `${RAW_BASE}/.agents/skills/narracion_tts/SKILL.md`, checked: true },
  { id: 'hyperframes', name: 'hyperframes + registry + cli', desc: 'Contrato <template>, #root scoped CSS, ~450 bloques listos y check/snapshot/render.', url: `${RAW_BASE}/.agents/skills/hyperframes/SKILL.md (y hyperframes-registry/SKILL.md)`, checked: true },
  { id: 'google-flow-hybrid', name: 'google-flow-hybrid', desc: 'Prioridad a infografías editoriales (ahorro de tokens); prohibidos fondos genéricos; narrativa/chroma solo si aplica.', url: `${RAW_BASE}/.agents/skills/google-flow-hybrid/SKILL.md`, checked: true },
  { id: 'math-explainer', name: 'math-explainer (Matemática paso a paso)', desc: 'Resolución paso a paso con KaTeX, ECharts, Rough.js, Three.js, Manim e infografías interactivas.', url: `${RAW_BASE}/.agents/skills/math-explainer/SKILL.md`, checked: false },
  { id: 'network-motion', name: 'network-motion (Redes e Infraestructura)', desc: 'Topologías, paquetes, protocolos (TCP/IP, DNS, HTTP, TLS), CLI Shiki e infografías de red.', url: `${RAW_BASE}/.agents/skills/network-motion/SKILL.md`, checked: false },
  { id: 'db-explainer', name: 'db-explainer (Posgrado en Bases de Datos)', desc: 'Álgebra relacional, B+ Trees, EXPLAIN, ACID/MVCC/2PL, grafos, sistemas distribuidos e infografías.', url: `${RAW_BASE}/.agents/skills/db-explainer/SKILL.md`, checked: false },
  { id: 'motion-design', name: 'motion-design + lemo-opuscar + pixelfx', desc: 'Curvas de física LottieFiles, 100 estilos de arte y shaders visuales.', url: `${RAW_BASE}/.agents/skills/motion-design/SKILL.md | github.com/lemomo-ai/lemo-opuscar | github.com/patch-gg/pixelfx`, checked: true },
  { id: 'earshot', name: 'earshot (SFX locales CPU)', desc: 'Diseño de efectos sonoros (.wav) nivelados y clavados a palabras clave.', url: `${RAW_BASE}/.agents/skills/earshot/SKILL.md`, checked: true },
  { id: 'video-to-presentation', name: 'video-to-presentation', desc: 'Exportar a Web Deck GSAP portátil (.html + .zip) o PowerPoint (.pptx).', url: `${RAW_BASE}/.agents/skills/video-to-presentation/SKILL.md`, checked: false },
  { id: 'style-sampling', name: 'style-sampling / reverse-any-video', desc: 'Replicar o muestrear un estilo audiovisual específico frame a frame.', url: `${RAW_BASE}/.agents/skills/style-sampling/SKILL.md`, checked: false },
  { id: 'real-sound', name: 'real-sound', desc: 'Soundtracks y foley con grabaciones reales licenciadas, mezcla y mastering.', url: `${RAW_BASE}/.agents/skills/real-sound/SKILL.md`, checked: false }
];

function populatePromptProjectSelect() {
  const currentVal = el.pbRefProject.value;
  el.pbRefProject.innerHTML = `<option value="">(Ninguno · Diseño nuevo)</option>` +
    state.projects.map(p => `<option value="${p.slug}">${p.slug} — ${p.title}</option>`).join('');
  if (currentVal && state.projects.some(p => p.slug === currentVal)) {
    el.pbRefProject.value = currentVal;
  } else if (state.activeProject?.slug) {
    el.pbRefProject.value = state.activeProject.slug;
  }
}

export function buildExternalPrompt() {
  const userReq = (el.pbRequest.value || '').trim() || '[ESCRIBÍ ACÁ TU PEDIDO ESPECÍFICO DE VIDEO O CORRECCIÓN]';
  const mode = el.pbMode.value;
  const refSlug = el.pbRefProject.value;
  const refProj = state.projects.find(p => p.slug === refSlug) || null;
  const aspect = el.pbAspect.value;
  const dur = el.pbDuration.value;
  const voicePref = el.pbVoice.value;
  const valueImages = el.pbValueImages.checked;
  const cheapExec = el.pbCheapExecutor.checked;
  const packRar = el.pbPackRar ? el.pbPackRar.checked : true;
  const isUnlimited = dur.startsWith('SIN LÍMITE') || dur.startsWith('Clase');

  const selectedSkills = STUDIO_SKILLS.filter(sk => {
    if (sk.primary) return true;
    const cb = el.pbSkillsGrid.querySelector(`input[data-skill-id="${sk.id}"]`);
    return cb ? cb.checked : false;
  });

  const modeLabelMap = {
    new: 'Crear un proyecto de video nuevo desde cero',
    clone: 'Crear un video nuevo clonando/inspirado en la estética y arquitectura de un proyecto existente',
    fix: 'Corregir / mejorar escenas o guion de un proyecto existente',
    deck: 'Crear el video completo y dejar listo el plan para exportarlo a Web Deck / PPTX interactivo'
  };

  const lines = [
    'Actuá como Arquitecto Senior de Motion Graphics para el estudio local **Motion Graphy Studio**.',
    '',
    '## 1. PEDIDO ESPECÍFICO DEL USUARIO',
    `- **Objetivo:** ${modeLabelMap[mode] || mode}`,
    `- **Formato y Resolución:** ${aspect}`,
    `- **Duración:** ${dur}${isUnlimited ? ' — PROHIBIDO recortar, resumir o achicar el tema por un tope de segundos; usá todas las escenas y minutos necesarios (5, 15, 30+ min si hace falta) para cubrir el 100% del contenido pedido.' : ''}`,
    `- **Voz y Estilo:** ${voicePref}`,
    '- **Detalle solicitado:**',
    userReq,
    '',
    '## 2. REPOSITORIO PÚBLICO Y CONTEXTO OBLIGATORIO',
    'Leé primero estas URLs públicas antes de escribir código:',
    `- **Repositorio:** ${REPO_URL}`,
    `- **Contrato Técnico Público:** ${RAW_BASE}/PUBLIC_CONTEXT.md`,
    `- **Catálogo Actualizado de Proyectos (llms.txt):** ${RAW_BASE}/llms.txt`,
    ''
  ];

  if (refProj) {
    lines.push(
      `## 3. PROYECTO DE REFERENCIA (${refProj.slug})`,
      `Revisá este proyecto real como base (${refProj.title}):`,
      `- \`project.json\`: ${RAW_BASE}/projects/${refProj.slug}/project.json`,
      `- \`script.tts\`: ${RAW_BASE}/projects/${refProj.slug}/script.tts`,
      `- \`index.html\`: ${RAW_BASE}/projects/${refProj.slug}/index.html`,
      `- Carpeta de escenas/código en GitHub: ${REPO_URL}/tree/main/projects/${refProj.slug}`,
      ''
    );
  }

  lines.push(
    `## ${refProj ? '4' : '3'}. HABILIDAD PRINCIPAL Y HABILIDADES DISPONIBLES`,
    'Debés respetar **obligatoriamente** el pipeline de la habilidad principal y apoyarte en las habilidades seleccionadas:',
    ...selectedSkills.map(sk => `- **${sk.name}:** ${sk.desc} → ${sk.url}`),
    '- **Arsenal JS/Python ya instalado localmente (úsalos antes que improvisar):** `three`, `echarts`, `katex`, `roughjs`, `shiki`, `lucide`, `faster-whisper` (`scripts/transcribe_word_timestamps.py`), `rembg` (`scripts/remove_bg_ai.py`), `FFmpeg` (`scripts/remove_greenscreen.py`), `earshot` (`.venv\\Scripts\\earshot.exe`).',
    ''
  );

  const secNum = refProj ? 5 : 4;
  lines.push(
    `## ${secNum}. REGLAS CRÍTICAS DE DISEÑO Y SINCRONIZACIÓN`,
    '1. **Audio-First y Sync por Palabra:** Nunca inventes segundos fijos a ojo ni uses solo silencios RMS. La animación debe dispararse según las palabras del audio.',
    '2. **Reglas GSAP / HyperFrames (ESTÁNDAR `720p @ 24fps`):** Usá **`1280×720` @ `24 fps`** (o `720×1280` vertical) por defecto en `project.json`, `index.html` y `compositions/scene_XX.html` — **PROHIBIDO usar `1920×1080` salvo que el usuario lo pida explícitamente**. Cada escena empieza con `<template>`, CSS prefijado con `#root `, `gsap.set(...)` inicial, `tl.fromTo(...)` (nunca `tl.from`), `immediateRender: false` al ocultar props, texto legible `>= 20px` (en 720p), y bloque fallback de `Canvas Vivo` en `index.html`.',
    '3. **Guion `.tts` + Contexto y Conectores OBLIGATORIOS (`creacion-conectores` + `narracion_tts`):** Aplicá `creacion-conectores` en **TODA narración** (use o no infografías). La información SIEMPRE debe tener contexto: cero conocimientos previos asumidos, rescate inmediato de términos huérfanos, analogías cotidianas breves, prosa fluida con conectores causales (sin datos sueltos), anclaje previo antes de leer tablas/gráficos, sin saludos, títulos naturales (`### ...`), cláusulas de 10–15 palabras, cero Markdown/LaTeX crudo y siglas 100% fonéticas en español.'
  );

  if (valueImages) {
    lines.push(
      '4. **REGLA ESTRICTA DE GOOGLE FLOW (PROHIBIDOS FONDOS GENÉRICOS · INFOGRAFÍAS EDITORIALES · ORDEN IMAGEN → ANÁLISIS → `.tts` → MARCADO):**',
      '   - **PROHIBIDO pedir imágenes genéricas de fondo** (fondos decorativos, oficinas borrosas, salas de servidores vacías, maquetas oscuras sci-fi, clipart 3D brillante/dorado). Solo pedí fondos o ilustraciones de escena en casos muy específicos o cuando el usuario pida explícitamente una **narrativa/historia** con escenas ilustradas para animar.',
      '   - **USÁ FLOW DE FORMA INTELIGENTE PARA AHORRAR TOKENS:** Generar imágenes en Flow es gratis, mientras que maquetar bloques de información estáticos en HTML consume muchos tokens. Priorizá pedir **infografías editoriales modulares de nivel premium** en Flow para que HyperFrames **interactúe sobre ellas** y reservá código puro (`katex`, `echarts`, `shiki`, SVG) solo para lo que realmente deba mutar paso a paso en vivo.',
      '   - **ORDEN OBLIGATORIO CUANDO SE CREA UNA INFOGRAFÍA / IMAGEN (NUNCA CREAR `.tts` A CIEGAS):** Primero entregá/generá la imagen de Flow → **analizá visualmente la imagen real** → definí la **Estrategia de Marcado Progresivo por Zonas** → **recién ahí redactá el `.tts`** (dando primero una explicación contextual de qué se ve en la imagen completa antes de bajar al detalle) → y luego el resto (`compositions/scene_XX.html`, `index.html`, runbook).',
      '   - **ESTRATEGIA DE MARCADO PARA IMÁGENES COMPLEJAS:** Mapeá cada bloque de la infografía real (`x%, y%, w%, h%`, zoom, pan) y programá triple señalización sincronizada a `/* @SYNC: "palabra" */`: plano general inicial, cámara pan/zoom + *spotlight* (con regla anti-recorte si `rw > 1650` o `rh > 920`) y marcador vivo `roughjs`.',
      '   - **IDIOMA Y ESTILO DE PROMPTS DE INFOGRAFÍAS EN FLOW:** Instrucciones en INGLÉS, exigiendo que **TODO el texto visible esté estrictamente en ESPAÑOL correcto con tildes y ñ**.'
    );
  } else {
    lines.push('4. **Google Flow Híbrido (Orden Imagen → Análisis → `.tts`):** Prohibidos fondos genéricos. Priorizá infografías editoriales (prompt en inglés + texto visible en español).');
  }

  lines.push('', `## ${secNum + 1}. FORMATO DE ENTREGA ESPERADO`);
  if (packRar) {
    lines.push(
      '**REGLA OBLIGATORIA DE ENTREGA — ARCHIVO `.RAR` (PROHIBIDO PEGAR CÓDIGO EN EL CHAT):**',
      '- Empaquetá **TODOS** los archivos terminados dentro de **un único archivo descargable `<slug>.rar`** (o `<slug>.zip` si no hay `rar`) con la estructura exacta: `projects/<slug>/{project.json, script.tts, index.html, compositions/scene_XX.html}`, `Recursos provisorios/Promt imagenes/<slug>_google_flow.txt` (tandas de máx. 24 prompts).'
    );
    if (cheapExec) {
      lines.push('- Incluí `README_RUNBOOK.txt` con `sfx_spec.json` y comandos PowerShell literales paso a paso (`optimize_assets.py` → `pregenerate_natural_audios.js` → `transcribe_word_timestamps.py` → `sync_beats_from_whisper.js` → `render_fast_gpu.py --encoder h264_amf`).');
    }
  } else {
    lines.push('Entregame los archivos listos (`project.json`, `script.tts`, prompts en tandas de máx. 24, `compositions/scene_XX.html`, `index.html`) listos para sintetizar audio y renderizar.');
  }

  const finalText = lines.join('\n');
  el.pbOutput.value = finalText;
  el.pbStats.textContent = `${finalText.length} chars · ~${Math.ceil(finalText.length / 4)} tokens`;
}

export function initPromptBuilder() {
  el.pbSkillsGrid.innerHTML = '';
  STUDIO_SKILLS.forEach(sk => {
    const lbl = document.createElement('label');
    lbl.className = `skill-chip ${sk.primary ? 'primary' : ''}`;
    lbl.innerHTML = `
      <input type="checkbox" data-skill-id="${sk.id}" ${sk.checked ? 'checked' : ''} ${sk.primary ? 'disabled' : ''} />
      <div><strong>${sk.name}</strong><span>${sk.desc}</span></div>
    `;
    lbl.querySelector('input').addEventListener('change', buildExternalPrompt);
    el.pbSkillsGrid.appendChild(lbl);
  });

  el.btnPromptBuilder.onclick = () => {
    populatePromptProjectSelect();
    el.promptModal.classList.add('open');
    buildExternalPrompt();
  };
  el.btnClosePrompt.onclick = () => el.promptModal.classList.remove('open');
  el.promptModal.onclick = e => { if (e.target === el.promptModal) el.promptModal.classList.remove('open'); };

  [el.pbRequest, el.pbMode, el.pbRefProject, el.pbAspect, el.pbDuration, el.pbVoice, el.pbValueImages, el.pbCheapExecutor, el.pbPackRar].forEach(ctrl => {
    if (!ctrl) return;
    ctrl.addEventListener('input', buildExternalPrompt);
    ctrl.addEventListener('change', buildExternalPrompt);
  });
  el.pbMode.addEventListener('change', () => {
    const deckCb = el.pbSkillsGrid.querySelector('input[data-skill-id="video-to-presentation"]');
    if (deckCb) { deckCb.checked = el.pbMode.value === 'deck'; buildExternalPrompt(); }
  });
  el.btnClearPrompt.onclick = () => { el.pbRequest.value = ''; buildExternalPrompt(); el.pbRequest.focus(); };
  el.btnCopyPrompt.onclick = async () => {
    try {
      await navigator.clipboard.writeText(el.pbOutput.value);
      el.btnCopyPrompt.textContent = '✓ ¡Copiado!';
      setTimeout(() => { el.btnCopyPrompt.textContent = '📋 Copiar Prompt Completo'; }, 1800);
    } catch {
      el.pbOutput.select();
      document.execCommand('copy');
      el.btnCopyPrompt.textContent = '✓ Copiado';
      setTimeout(() => { el.btnCopyPrompt.textContent = '📋 Copiar Prompt Completo'; }, 1800);
    }
  };
}
