#!/usr/bin/env node
/**
 * Sincronizador determinista de escenas (compositions/scene_XX.html + index.html)
 * a partir de timeline.json + word_timestamps.json (faster-whisper).
 *
 * Evita los 3 errores clasicos de desincronizacion:
 *  1) Beat 1 (#top-pill / #cap-1) entra al instante (0.20s), nunca 6s tarde.
 *  2) Beat 2 y Beat 3 ignoran el titulo hablado al inicio de la escena (t < minSearchSec).
 *  3) Reconoce equivalencias espanol <-> digitos y fonetica Whisper (uno/1, cuarenta/40, apdeit/update...).
 *
 * Uso:
 *   node scripts/sync_beats_from_whisper.js --project aso2_analogia_visual_v2
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');

const SYNONYMS = {
  uno: ['uno', '1', 'capa1'],
  dos: ['dos', '2', 'capa2'],
  tres: ['tres', '3', 'capa3'],
  cuatro: ['cuatro', '4'],
  cinco: ['cinco', '5'],
  diez: ['diez', '10'],
  treinta: ['treinta', '30'],
  cuarenta: ['cuarenta', '40', '42'],
  cincuenta: ['cincuenta', '50'],
  apdeit: ['apdeit', 'update', 'gpupdate', 'actualizar', 'reparto'],
  almacen: ['almacen', 'central', 'store', 'plantillas'],
  enforced: ['enforced', 'inforced', 'enforzado', 'forzado', 'inderogable', 'rompe'],
  sucesos: ['sucesos', 'visor', 'eventos', '4624', '4771'],
  secure: ['secure', 'securestring', 'cifrada', 'cifrado', 'newaduser'],
  identidad: ['identidad', 'igdlp', 'cadena', 'estrategia']
};

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function getCandidateKeys(word) {
  const k = norm(word);
  const set = new Set([k]);
  if (SYNONYMS[k]) SYNONYMS[k].forEach(x => set.add(norm(x)));
  return Array.from(set).filter(Boolean);
}

function findWordSec(words, targetWord, minSec, maxSec) {
  const keys = getCandidateKeys(targetWord);
  for (const w of words) {
    if (w.start < minSec || w.start > maxSec) continue;
    for (const k of keys) {
      if (w.key === k || (k.length >= 4 && w.key.includes(k))) {
        return w.start;
      }
    }
  }
  return null;
}

function findPhraseSec(words, targetPhrase, minSec, maxSec) {
  const tokens = String(targetPhrase || '').trim().split(/\s+/).map(norm).filter(Boolean);
  if (!tokens.length) return null;
  if (tokens.length === 1) return findWordSec(words, tokens[0], minSec, maxSec);

  const tokenCandidates = tokens.map(t => getCandidateKeys(t));
  const matchToken = (wKey, cands) => cands.some(k => wKey === k || (k.length >= 4 && wKey.includes(k)));

  // 1) Coincidencia de frase contigua o con 1 palabra intermedia (por articulos/muletillas de Whisper)
  for (let i = 0; i < words.length; i++) {
    const w0 = words[i];
    if (w0.start < minSec || w0.start > maxSec) continue;
    if (!matchToken(w0.key, tokenCandidates[0])) continue;
    let cursor = i;
    let ok = true;
    for (let j = 1; j < tokenCandidates.length; j++) {
      let foundNext = -1;
      for (let look = cursor + 1; look <= Math.min(words.length - 1, cursor + 3); look++) {
        if (matchToken(words[look].key, tokenCandidates[j])) {
          foundNext = look;
          break;
        }
      }
      if (foundNext === -1) { ok = false; break; }
      cursor = foundNext;
    }
    if (ok) return w0.start;
  }

  // 2) Fallback: buscar la palabra mas larga/distintiva de la frase dentro de la ventana
  const distinct = [...tokens].sort((a, b) => b.length - a.length)[0];
  return findWordSec(words, distinct, minSec, maxSec);
}

function parseArgs(argv) {
  let project = '';
  for (let i = 0; i < argv.length; i++) {
    if ((argv[i] === '--project' || argv[i] === '--slug') && argv[i + 1]) project = argv[++i];
    else if (!argv[i].startsWith('--') && !project) project = argv[i];
  }
  if (!project) throw new Error('Uso: node scripts/sync_beats_from_whisper.js --project <slug>');
  return { project };
}

function main() {
  const { project } = parseArgs(process.argv.slice(2));
  const projDir = path.join(ROOT_DIR, 'projects', project);
  const tlPath = path.join(projDir, 'timeline.json');
  const wtPath = path.join(projDir, 'word_timestamps.json');
  if (!fs.existsSync(tlPath)) throw new Error(`Falta ${tlPath}`);
  if (!fs.existsSync(wtPath)) throw new Error(`Falta ${wtPath}`);

  const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8').replace(/^\uFEFF/, ''));
  const wt = JSON.parse(fs.readFileSync(wtPath, 'utf8').replace(/^\uFEFF/, ''));

  const sfxManPath = path.join(projDir, 'assets', 'sfx', 'manifest.json');
  const sfxPeak = {};
  if (fs.existsSync(sfxManPath)) {
    try {
      const m = JSON.parse(fs.readFileSync(sfxManPath, 'utf8'));
      (m.sounds || m.items || []).forEach(it => {
        const k = path.basename(it.file || it.path || it.name || '');
        if (k) sfxPeak[k] = Number(it.peak_s || 0.2);
      });
    } catch {}
  }
  const peakCut = sfxPeak['scene_cut.wav'] ?? 0.21;
  const peakLock = sfxPeak['lock_hit.wav'] ?? 0.30;
  const peakOk = sfxPeak['check_ok.wav'] ?? 0.10;

  const sfxHighlights = {};

  for (let i = 0; i < tl.scenes.length; i++) {
    const sc = tl.scenes[i];
    const wScene = (wt.scenes || []).find(x => x.id === sc.id) || (wt.scenes || [])[i] || { phrases: [] };
    const audioOffset = i === 0 ? Number(sc.startSec || 0.2) : 0;
    const sceneDur = Number((i === 0 ? sc.endSec : sc.sceneDurationSec).toFixed(2));

    const words = [];
    (wScene.phrases || []).forEach(ph => {
      (ph.words || []).forEach(w => {
        words.push({
          raw: w.word,
          key: norm(w.word),
          start: Number((Number(w.start) + audioOffset).toFixed(2))
        });
      });
    });

    const compPath = path.join(projDir, 'compositions', `${sc.id}.html`);
    if (!fs.existsSync(compPath)) {
      console.warn(`  [SKIP] No existe ${compPath}`);
      continue;
    }
    let html = fs.readFileSync(compPath, 'utf8');

    // Actualizar data-duration en #root y const dur = ...;
    html = html.replace(/data-duration="[\d.]+"/, `data-duration="${sceneDur.toFixed(2)}"`);
    html = html.replace(/parseFloat\(root\.dataset\.duration\s*\|\|\s*"[\d.]+"\)/, `parseFloat(root.dataset.duration || "${sceneDur.toFixed(2)}")`);
    html = html.replace(/(const\s+dur\s*=\s*)[\d.]+(\s*;)/, `$1${sceneDur.toFixed(2)}$2`);

    const isLegacy3Beat = /q\("#cap-1"\)/.test(html) && /q\("#beat-2"\)/.test(html);

    if (isLegacy3Beat) {
      // Extraer palabras objetivo por beat (#top-pill/#cap-1 = beat 1, #beat-2 = beat 2, #beat-3 = beat 3)
      const mB1 = html.match(/q\("#cap-1"\)[^\n]*\/\*\s*@SYNC:\s*"([^"]+)"\s*\*\//);
      const mB2 = html.match(/q\("#beat-2"\)[^\n]*\/\*\s*@SYNC:\s*"([^"]+)"\s*\*\//);
      const mB3 = html.match(/q\("#beat-3"\)[^\n]*\/\*\s*@SYNC:\s*"([^"]+)"\s*\*\//);

      const w1 = mB1 ? mB1[1] : null;
      const w2 = mB2 ? mB2[1] : null;
      const w3 = mB3 ? mB3[1] : null;

      // Beat 1 siempre visible rapido al iniciar la escena (0.20s) para evitar pantalla vacia
      const t1 = Number((audioOffset > 0 ? audioOffset : 0.15).toFixed(2));

      // Beat 2: buscar DESPUES del titulo hablado (minimo max(8s, 18% de escena) hasta 68%)
      const minB2 = Math.max(8.0, sceneDur * 0.18);
      const maxB2 = sceneDur * 0.68;
      let t2 = w2 ? findPhraseSec(words, w2, minB2, maxB2) : null;
      let b2Fb = false;
      if (t2 === null) {
        t2 = Number((sceneDur * 0.34).toFixed(2));
        b2Fb = true;
      }

      // Beat 3: buscar DESPUES de Beat 2 + 8s (o 45% de escena) hasta sceneDur - 4s
      const minB3 = Math.max(t2 + 8.0, sceneDur * 0.45);
      const maxB3 = sceneDur - 4.0;
      let t3 = w3 ? findPhraseSec(words, w3, minB3, maxB3) : null;
      let b3Fb = false;
      if (t3 === null) {
        t3 = Number(Math.max(t2 + 8.0, sceneDur * 0.67).toFixed(2));
        b3Fb = true;
      }

      const beatMap = {};
      if (w1) beatMap[w1] = t1;
      if (w2) beatMap[w2] = t2;
      if (w3) beatMap[w3] = t3;

      html = html.replace(/\/\*\s*@SYNC:\s*"([^"]+)"\s*\*\/\s*([\d.]+)/g, (_full, w, oldNum) => {
        const val = beatMap[w] !== undefined ? beatMap[w] : Number(oldNum);
        return `/* @SYNC: "${w}" */ ${val.toFixed(2)}`;
      });

      const d1 = Math.max(2, Number((t2 + 0.6).toFixed(2)));
      const d2 = Math.max(2, Number((t3 - t2 + 0.6).toFixed(2)));
      const d3 = Math.max(2, Number((sceneDur - t3 + 0.2).toFixed(2)));
      html = html.replace(/(q\("#img-1"\)[\s\S]*?duration:\s*)[\d.]+/, `$1${d1.toFixed(2)}`);
      html = html.replace(/(q\("#img-2"\)[\s\S]*?duration:\s*)[\d.]+/, `$1${d2.toFixed(2)}`);
      html = html.replace(/(q\("#img-3"\)[\s\S]*?duration:\s*)[\d.]+/, `$1${d3.toFixed(2)}`);

      if (i === 7) sfxHighlights.s08 = Number((sc.startSec + t3 - peakLock).toFixed(2));
      if (i === 13) sfxHighlights.s14 = Number((sc.startSec + t2 - peakLock).toFixed(2));
      if (i === 15) sfxHighlights.s16 = Number((sc.startSec + t2 - peakOk).toFixed(2));

      console.log(
        `S${String(i + 1).padStart(2, '0')} (${sceneDur.toFixed(1)}s): ` +
        `B1=${t1}s | B2(${w2 || '-'})=${t2}s${b2Fb ? '*' : ''} | B3(${w3 || '-'})=${t3}s${b3Fb ? '*' : ''}`
      );
    } else {
      // Modo generico / Infografias Multi-Zona (N marcas /* @SYNC: "frase" */ en orden cronologico)
      const matches = Array.from(html.matchAll(/\/\*\s*@SYNC:\s*"([^"]+)"\s*\*\/\s*([\d.]+)/g));
      const totalMarks = matches.length;
      let cursorSec = Math.max(3.0, audioOffset + 2.5);
      const resolved = [];

      matches.forEach((m, idx) => {
        const phrase = m[1];
        const remaining = totalMarks - idx - 1;
        const maxSec = Math.max(cursorSec + 1.0, sceneDur - 3.2 - remaining * 2.0);
        let found = findPhraseSec(words, phrase, cursorSec, maxSec);
        let fb = false;
        if (found === null) {
          // Reintentar con ventana un poco mas amplia desde cursorSec - 1.0 hasta sceneDur - 2.5
          found = findPhraseSec(words, phrase, Math.max(2.0, cursorSec - 1.0), Math.max(cursorSec + 1.0, sceneDur - 2.5));
        }
        if (found === null) {
          const frac = (idx + 1) / (totalMarks + 1);
          found = Number(Math.max(cursorSec + 1.5, sceneDur * frac).toFixed(2));
          fb = true;
        }
        found = Number(Math.min(sceneDur - 2.8, Math.max(cursorSec, found)).toFixed(2));
        resolved.push({ phrase, t: found, fb });
        cursorSec = Number((found + 1.8).toFixed(2));
      });

      let rIdx = 0;
      html = html.replace(/\/\*\s*@SYNC:\s*"([^"]+)"\s*\*\/\s*([\d.]+)/g, (_full, w, oldNum) => {
        const item = resolved[rIdx++];
        const val = item ? item.t : Number(oldNum);
        return `/* @SYNC: "${w}" */ ${val.toFixed(2)}`;
      });

      const summary = resolved.map((r, idx) => `Z${idx + 1}(${r.phrase})=${r.t}s${r.fb ? '*' : ''}`).join(' | ');
      console.log(`S${String(i + 1).padStart(2, '0')} (${sceneDur.toFixed(1)}s): ${summary}`);
    }

    fs.writeFileSync(compPath, html, 'utf8');
  }

  // Actualizar index.html
  const indexPath = path.join(projDir, 'index.html');
  if (fs.existsSync(indexPath)) {
    let idxHtml = fs.readFileSync(indexPath, 'utf8');
    const totalDurStr = Number(tl.totalDurationSec).toFixed(2);
    idxHtml = idxHtml.replace(/(id="root"[^>]*data-duration=")[\d.]+(")/, `$1${totalDurStr}$2`);
    idxHtml = idxHtml.replace(/parseFloat\(root\.dataset\.duration\s*\|\|\s*"[\d.]+"\)/, `parseFloat(root.dataset.duration || "${totalDurStr}")`);

    tl.scenes.forEach((sc, i) => {
      const cStart = i === 0 ? 0 : sc.startSec;
      const cDur = i === 0 ? sc.endSec : sc.sceneDurationSec;
      const re = new RegExp(`(data-composition-id="${sc.id}"[^>]*data-start=")([\\d.]+)("[^>]*data-duration=")([\\d.]+)(")`);
      idxHtml = idxHtml.replace(re, `$1${cStart.toFixed(2)}$3${cDur.toFixed(2)}$5`);
    });

    const audioLines = tl.scenes.map((sc, i) => {
      const n = String(i + 1).padStart(2, '0');
      return `      <audio id="voice-${n}" class="clip" preload="none" src="assets/voice/voice_${n}.wav" data-start="${sc.startSec.toFixed(2)}" data-duration="${sc.audioDurationSec.toFixed(2)}" data-volume="1" data-track-index="2"></audio>`;
    }).join('\n');
    idxHtml = idxHtml.replace(/<!-- TTS_AUDIO_TRACKS_START -->[\s\S]*?<!-- TTS_AUDIO_TRACKS_END -->/,
      `<!-- TTS_AUDIO_TRACKS_START -->\n${audioLines}\n      <!-- TTS_AUDIO_TRACKS_END -->`);

    const tlCompact = {
      docSlug: project,
      fps: Number(tl.fps || 30),
      totalDuration: tl.totalDurationSec,
      totalDurationSec: tl.totalDurationSec,
      scenes: tl.scenes.map(sc => ({
        id: sc.id,
        title: sc.title,
        startSec: sc.startSec,
        endSec: sc.endSec,
        audioDurationSec: sc.audioDurationSec,
        sceneDurationSec: sc.sceneDurationSec
      }))
    };
    idxHtml = idxHtml.replace(/<!-- TTS_TIMELINE_DATA_START -->[\s\S]*?<!-- TTS_TIMELINE_DATA_END -->/,
      `<!-- TTS_TIMELINE_DATA_START -->\n    <script id="tts-timeline-data">\n      window.__TTS_TIMELINE__ = ${JSON.stringify(tlCompact)};\n    </script>\n    <!-- TTS_TIMELINE_DATA_END -->`);

    if (fs.existsSync(path.join(projDir, 'assets', 'sfx', 'scene_cut.wav'))) {
      const sfxLines = [];
      if (fs.existsSync(path.join(projDir, 'assets', 'sfx', 'focus_pop.wav'))) {
        sfxLines.push(`      <audio id="sfx-open" class="clip" preload="none" src="assets/sfx/focus_pop.wav" data-start="0.10" data-duration="0.34" data-volume="0.34" data-track-index="3"></audio>`);
      }
      for (let i = 1; i < tl.scenes.length; i++) {
        const sc = tl.scenes[i];
        const n = String(i + 1).padStart(2, '0');
        const cutT = Math.max(0, sc.startSec - 0.24).toFixed(2);
        sfxLines.push(`      <audio id="sfx-cut-${n}" class="clip" preload="none" src="assets/sfx/scene_cut.wav" data-start="${cutT}" data-duration="0.39" data-volume="0.36" data-track-index="3"></audio>`);
        if (i === 7 && sfxHighlights.s08) {
          sfxLines.push(`      <audio id="sfx-lock-08" class="clip" preload="none" src="assets/sfx/lock_hit.wav" data-start="${sfxHighlights.s08.toFixed(2)}" data-duration="0.72" data-volume="0.42" data-track-index="3"></audio>`);
        }
        if (i === 13 && sfxHighlights.s14) {
          sfxLines.push(`      <audio id="sfx-lock-14" class="clip" preload="none" src="assets/sfx/lock_hit.wav" data-start="${sfxHighlights.s14.toFixed(2)}" data-duration="0.72" data-volume="0.42" data-track-index="3"></audio>`);
        }
        if (i === 15 && sfxHighlights.s16) {
          sfxLines.push(`      <audio id="sfx-ok-16" class="clip" preload="none" src="assets/sfx/check_ok.wav" data-start="${sfxHighlights.s16.toFixed(2)}" data-duration="0.35" data-volume="0.40" data-track-index="3"></audio>`);
        }
      }
      if (fs.existsSync(path.join(projDir, 'assets', 'sfx', 'check_ok.wav')) && !sfxHighlights.s16) {
        const endSfxT = Math.max(0, Number(tl.totalDurationSec) - 1.5).toFixed(2);
        sfxLines.push(`      <audio id="sfx-end" class="clip" preload="none" src="assets/sfx/check_ok.wav" data-start="${endSfxT}" data-duration="0.38" data-volume="0.40" data-track-index="3"></audio>`);
      }
      idxHtml = idxHtml.replace(/<!-- (?:PISTA 3: SFX EARSHOT|EARSHOT SFX DE TRANSICI[ÓO]N Y FOCO)[\s\S]*?<\/div>/,
        `<!-- EARSHOT SFX DE TRANSICIÓN Y FOCO (Track 3) -->\n${sfxLines.join('\n')}\n    </div>`);
    }

    fs.writeFileSync(indexPath, idxHtml, 'utf8');
  }

  console.log(`\n✅ Sincronizacion exacta completada para ${project} (${tl.scenes.length} escenas, ${tl.totalDurationSec}s).`);
}

main();
