export const Shared = window.MotionGraphyTts;

export const state = {
  projects: [],
  categories: [],
  selectedSection: 'projects',
  selectedCategory: 'Todas',
  searchQuery: '',
  activeProject: null,
  docSlug: '',
  rawText: '',
  sections: [],
  currentIdx: 0,
  voice: 'Charon',
  ttsBucket: Shared.DEFAULT_GOOGLE_TTS_BUCKET || '3.1-flash',
  extendedVoicesEs: null,
  actingStyle: Shared.DEFAULT_GOOGLE_ACTING_STYLE,
  speed: 1.0,
  cachedIndices: [],
  durationsMs: {},
  timeline: null,
  viewMode: 'canvas',
  isPlaying: false,
  isPaused: false,
  isSynthesizing: false,
  currentTimeSec: 0,
  audioEl: null,
  audioCache: new Map(),
  activeSfx: [],
  sfxFiredKeys: new Set(),
  sfxPreloadCache: new Map(),
  lastPlaybackSec: 0,
  playToken: 0,
  rafId: null,
  scrubResumeTimer: null
};

const byId = id => document.getElementById(id);

export const el = {
  btnPlay: byId('btnPlay'),
  btnStop: byId('btnStop'),
  btnTransportPlay: byId('btnTransportPlay'),
  btnTransportStop: byId('btnTransportStop'),
  btnSections: byId('btnSections'),
  secBtnLabel: byId('secBtnLabel'),
  sectionsPopover: byId('sectionsPopover'),
  cachePill: byId('cachePill'),
  btnPreload: byId('btnPreload'),
  btnPurge: byId('btnPurge'),
  btnStylePopover: byId('btnStylePopover'),
  stylePopover: byId('stylePopover'),
  voiceChip: byId('voiceChip'),
  bucketSelect: byId('bucketSelect'),
  bucketHealthHint: byId('bucketHealthHint'),
  voiceSelect: byId('voiceSelect'),
  presetSelect: byId('presetSelect'),
  actingStyleInput: byId('actingStyleInput'),
  btnSync: byId('btnSync'),
  btnRender: byId('btnRender'),
  categoryPills: byId('categoryPills'),
  sectionTabs: byId('sectionTabs'),
  projectsTabCount: byId('projectsTabCount'),
  skillsTabCount: byId('skillsTabCount'),
  projectList: byId('projectList'),
  projectSearch: byId('projectSearch'),
  projectCountPill: byId('projectCountPill'),
  btnOpenGallery: byId('btnOpenGallery'),
  btnCloseGallery: byId('btnCloseGallery'),
  galleryModal: byId('galleryModal'),
  galleryGrid: byId('galleryGrid'),
  btnPromptBuilder: byId('btnPromptBuilder'),
  promptModal: byId('promptModal'),
  btnClosePrompt: byId('btnClosePrompt'),
  pbRequest: byId('pbRequest'),
  pbMode: byId('pbMode'),
  pbRefProject: byId('pbRefProject'),
  pbAspect: byId('pbAspect'),
  pbDuration: byId('pbDuration'),
  pbVoice: byId('pbVoice'),
  pbSkillsGrid: byId('pbSkillsGrid'),
  pbValueImages: byId('pbValueImages'),
  pbCheapExecutor: byId('pbCheapExecutor'),
  pbPackRar: byId('pbPackRar'),
  pbOutput: byId('pbOutput'),
  pbStats: byId('pbStats'),
  btnCopyPrompt: byId('btnCopyPrompt'),
  btnClearPrompt: byId('btnClearPrompt'),
  btnRefreshProjects: byId('btnRefreshProjects'),
  workspace: byId('workspace'),
  btnToggleSidebar: byId('btnToggleSidebar'),
  btnCollapseSidebar: byId('btnCollapseSidebar'),
  stageCard: byId('stageCard'),
  btnFullscreen: byId('btnFullscreen'),
  btnOpenScript: byId('btnOpenScript'),
  scriptModal: byId('scriptModal'),
  btnCloseScript: byId('btnCloseScript'),
  stageTitle: byId('stageTitle'),
  stageDims: byId('stageDims'),
  tabCanvas: byId('tabCanvas'),
  tabMp4: byId('tabMp4'),
  compFrame: byId('compFrame'),
  stageViewport: byId('stageViewport'),
  mp4Player: byId('mp4Player'),
  scrubberRow: byId('scrubberRow'),
  scrubber: byId('scrubber'),
  timeLabel: byId('timeLabel'),
  timelineStrip: byId('timelineStrip'),
  statusLog: byId('statusLog'),
  renderLink: byId('renderLink'),
  editorTitle: byId('editorTitle'),
  ttsEditor: byId('ttsEditor'),
  editorHint: byId('editorHint'),
  btnSaveScript: byId('btnSaveScript')
};

export function setStatus(msg) {
  el.statusLog.firstElementChild.textContent = msg;
}

export function isOverlayMode() {
  return state.activeProject?.mode === 'video_overlay';
}

export function getSceneTimingList() {
  const scenes = state.timeline?.scenes;
  if (Array.isArray(scenes) && scenes.length > 0) {
    return scenes.map((sc, i) => ({
      index: i,
      title: sc.title || state.sections[i]?.title || `Escena ${i + 1}`,
      startSec: Number(sc.startSec) || 0,
      endSec: Number(sc.endSec) || ((Number(sc.startSec) || 0) + (Number(sc.sceneDurationSec) || 6)),
      audioDurationSec: Number(sc.audioDurationSec) || Number(sc.sceneDurationSec) || 6,
      sceneDurationSec: Number(sc.sceneDurationSec) || 6
    }));
  }
  let cursor = 0.2;
  return state.sections.map((s, i) => {
    const audioDur = state.durationsMs[i] ? state.durationsMs[i] / 1000 : 8;
    const sceneDur = audioDur + 0.45;
    const start = cursor;
    const end = start + sceneDur;
    cursor = end;
    return { index: i, title: s.title, startSec: start, endSec: end, audioDurationSec: audioDur, sceneDurationSec: sceneDur };
  });
}

export function getTotalDurationSec() {
  const list = getSceneTimingList();
  if (state.timeline?.totalDurationSec) return Number(state.timeline.totalDurationSec);
  if (!list.length) return Number(state.activeProject?.durationSec) || 18;
  return Number(list[list.length - 1].endSec) || 18;
}

export function findSceneIndexAtTime(tSec) {
  const list = getSceneTimingList();
  for (let i = 0; i < list.length; i++) {
    if (tSec < list[i].endSec - 0.02 || i === list.length - 1) return i;
  }
  return 0;
}
