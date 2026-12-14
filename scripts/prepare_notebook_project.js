#!/usr/bin/env node
/**
 * Preprocesador local para proyectos Notebook Doodle 2D (skill: notebook-doodle-2d).
 *
 * Uso:
 *   node scripts/prepare_notebook_project.js --project <slug> [--run-all] [--voice Puck] [--words 3]
 *
 * Qué hace en 1 comando sin saturar la CPU (100% 2D · cero 3D):
 *   1. Inyecta desde shared/notebook-doodle/ las librerías base:
 *      - assets/vendor/rough.min.js
 *      - compositions/lib/paper.js (cuaderno cuadriculado, espiral, line boil, cámara 2D)
 *      - compositions/lib/doodle.js (Rough.js determinista, sellos, libros, cofres, flechas, multiply ink)
 *      - compositions/lib/character2d.js (monigotes y mini robots SVG articulados)
 *      - compositions/captions_overlay.html (auto-ajustado a 720x1280 vertical o 1280x720 horizontal)
 *   2. (Opcional) Permite sobreescribir voz/estilo en project.json con --voice / --style.
 *   3. Con --run-all ejecuta el pipeline completo de voz y sincronización:
 *      TTS (Google AI Studio) -> Whisper word_timestamps -> captions_data.js -> @SYNC -> earshot SFX.
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const SHARED_DIR = path.join(ROOT, "shared", "notebook-doodle");
const WINGET_FFMPEG_BIN =
  "C:\\Users\\Juan\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin";

function parseArgs(argv) {
  const opts = {
    project: "",
    runAll: false,
    voiceOnly: false,
    voice: "",
    style: "",
    wordsPerCue: 0
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if ((a === "--project" || a === "-p") && argv[i + 1]) opts.project = argv[++i];
    else if (a === "--run-all") opts.runAll = true;
    else if (a === "--voice-only") opts.voiceOnly = true;
    else if (a === "--voice" && argv[i + 1]) opts.voice = argv[++i];
    else if (a === "--style" && argv[i + 1]) opts.style = argv[++i];
    else if (a === "--words" && argv[i + 1]) opts.wordsPerCue = Math.max(1, Number(argv[++i]) || 0);
    else if (!a.startsWith("-") && !opts.project) opts.project = a;
  }
  return opts;
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function buildExecEnv() {
  const env = Object.assign({}, process.env);
  if (fs.existsSync(WINGET_FFMPEG_BIN) && !(env.PATH || "").includes(WINGET_FFMPEG_BIN)) {
    env.PATH = `${WINGET_FFMPEG_BIN};${env.PATH || ""}`;
  }
  return env;
}

function readProjectMeta(projDir) {
  const metaPath = path.join(projDir, "project.json");
  if (!fs.existsSync(metaPath)) return { width: 720, height: 1280, fps: 24, voice: "Puck" };
  return JSON.parse(fs.readFileSync(metaPath, "utf8").replace(/^\uFEFF/, ""));
}

function maybeUpdateVoice(projDir, opts) {
  if (!opts.voice && !opts.style) return;
  const metaPath = path.join(projDir, "project.json");
  if (!fs.existsSync(metaPath)) return;
  const meta = readProjectMeta(projDir);
  if (opts.voice) meta.voice = opts.voice;
  if (opts.style) meta.style = opts.style;
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n", "utf8");
  console.log(`[TTS] Voz actualizada en project.json -> voice=${meta.voice}`);
}

function patchCaptionsHtmlDimensions(capHtmlPath, width, height, totalDur) {
  if (!fs.existsSync(capHtmlPath)) return;
  let html = fs.readFileSync(capHtmlPath, "utf8");
  html = html
    .replace(/width:\s*\d+px;/, `width: ${width}px;`)
    .replace(/height:\s*\d+px;/, `height: ${height}px;`)
    .replace(/data-width="[^"]+"/g, `data-width="${width}"`)
    .replace(/data-height="[^"]+"/g, `data-height="${height}"`);
  if (totalDur) {
    html = html
      .replace(/data-duration="[^"]+"/g, `data-duration="${totalDur}"`)
      .replace(/const DUR = [0-9.]+;/g, `const DUR = ${totalDur};`);
  }
  fs.writeFileSync(capHtmlPath, html, "utf8");
}

function installSharedRuntime(projDir, meta) {
  const vendorDir = path.join(projDir, "assets", "vendor");
  const libDir = path.join(projDir, "compositions", "lib");
  const compDir = path.join(projDir, "compositions");
  ensureDir(vendorDir);
  ensureDir(libDir);
  ensureDir(compDir);

  fs.copyFileSync(path.join(SHARED_DIR, "rough.min.js"), path.join(vendorDir, "rough.min.js"));
  for (const file of ["paper.js", "doodle.js", "character2d.js"]) {
    fs.copyFileSync(path.join(SHARED_DIR, file), path.join(libDir, file));
  }

  const captionsDst = path.join(compDir, "captions_overlay.html");
  if (!fs.existsSync(captionsDst)) {
    fs.copyFileSync(path.join(SHARED_DIR, "captions_overlay.html"), captionsDst);
  }
  patchCaptionsHtmlDimensions(captionsDst, Number(meta.width) || 720, Number(meta.height) || 1280, null);
  console.log(`[1/3] Runtime 2D compartido copiado desde shared/notebook-doodle/ (${meta.width}x${meta.height})`);
}

function buildCaptionsData(projDir, meta, explicitWordsPerCue) {
  const wtPath = path.join(projDir, "word_timestamps.json");
  const tlPath = path.join(projDir, "timeline.json");
  if (!fs.existsSync(wtPath) || !fs.existsSync(tlPath)) {
    console.log("[2/3] Omitido captions_data.js (falta word_timestamps.json o timeline.json).");
    return null;
  }

  const isVertical = (Number(meta.height) || 1280) > (Number(meta.width) || 720);
  const wordsPerCue = explicitWordsPerCue || (isVertical ? 3 : 4);
  const wt = JSON.parse(fs.readFileSync(wtPath, "utf8").replace(/^\uFEFF/, ""));
  const tl = JSON.parse(fs.readFileSync(tlPath, "utf8").replace(/^\uFEFF/, ""));
  const cues = [];

  (wt.scenes || []).forEach((scene, idx) => {
    const tlScene = (tl.scenes || [])[idx];
    const sceneStart = tlScene ? Number(tlScene.startSec || 0) : 0;
    (scene.phrases || []).forEach((phrase) => {
      const words = phrase.words || [];
      for (let i = 0; i < words.length; i += wordsPerCue) {
        const chunk = words.slice(i, i + wordsPerCue);
        if (!chunk.length) continue;
        cues.push({
          start: Number((sceneStart + chunk[0].start).toFixed(2)),
          end: Number((sceneStart + chunk[chunk.length - 1].end + 0.08).toFixed(2)),
          words: chunk.map((w) => ({
            text: String(w.word || "").trim().toUpperCase(),
            start: Number((sceneStart + w.start).toFixed(2)),
            end: Number((sceneStart + w.end).toFixed(2))
          }))
        });
      }
    });
  });

  const outPath = path.join(projDir, "compositions", "lib", "captions_data.js");
  fs.writeFileSync(outPath, "window.CAPTIONS_DATA = " + JSON.stringify(cues) + ";\n", "utf8");

  const totalDur = Number(tl.totalDurationSec || 60).toFixed(2);
  const capHtmlPath = path.join(projDir, "compositions", "captions_overlay.html");
  patchCaptionsHtmlDimensions(capHtmlPath, Number(meta.width) || 720, Number(meta.height) || 1280, totalDur);
  console.log(`[2/3] captions_data.js generado (${cues.length} bloques · ${wordsPerCue} palabras/bloque · dur=${totalDur}s)`);
  return totalDur;
}

function finalizeIndexHtml(projDir, totalDur) {
  const idxPath = path.join(projDir, "index.html");
  if (!fs.existsSync(idxPath)) return;
  let html = fs.readFileSync(idxPath, "utf8");
  // Quitar preload="none" para que Canvas Vivo reproduzca audio al instante
  html = html.replace(/\s+preload="none"/g, "");
  if (totalDur) {
    html = html.replace(
      /(id="captions_overlay"[\s\S]*?data-duration=")[^"]+(")/,
      `$1${totalDur}$2`
    );
    html = html.replace(
      /(id="bg-ambient"[\s\S]*?data-duration=")[^"]+(")/,
      `$1${totalDur}$2`
    );
  }
  fs.writeFileSync(idxPath, html, "utf8");
  console.log("[3/3] index.html sincronizado (Canvas Vivo audio-ready).");
}

function runStep(cmd, args, env) {
  console.log(`> ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, { cwd: ROOT, stdio: "inherit", env });
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.project) {
    console.error(
      "Uso: node scripts/prepare_notebook_project.js --project <slug> [--run-all | --voice-only] [--voice Puck] [--words 3]"
    );
    process.exit(1);
  }
  const projDir = path.join(ROOT, "projects", opts.project);
  if (!fs.existsSync(projDir)) {
    console.error(`No existe el proyecto: ${projDir}`);
    process.exit(1);
  }

  maybeUpdateVoice(projDir, opts);
  const meta = readProjectMeta(projDir);
  installSharedRuntime(projDir, meta);

  const env = buildExecEnv();
  const py = path.join(ROOT, ".venv", "Scripts", "python.exe");
  const earshot = path.join(ROOT, ".venv", "Scripts", "earshot.exe");
  const ttsRel = path.join("projects", opts.project, "script.tts");
  const tlRel = path.join("projects", opts.project, "timeline.json");
  const sfxSpec = path.join(projDir, "sfx_spec.json");

  if (opts.runAll || opts.voiceOnly) {
    if (fs.existsSync(path.join(ROOT, ttsRel))) {
      runStep("node", ["scripts/pregenerate_natural_audios.js", "--tts", ttsRel, "--sync"], env);
      runStep(py, ["scripts/transcribe_word_timestamps.py", tlRel], env);
      const totalDur = buildCaptionsData(projDir, meta, opts.wordsPerCue);
      runStep("node", ["scripts/sync_beats_from_whisper.js", "--project", opts.project], env);
      finalizeIndexHtml(projDir, totalDur);
    } else {
      console.warn(`[WARN] No se encontró ${ttsRel}; omitiendo síntesis de voz.`);
    }

    if (opts.runAll && fs.existsSync(sfxSpec) && fs.existsSync(earshot)) {
      const sfxOut = path.join("projects", opts.project, "assets", "sfx");
      ensureDir(path.join(ROOT, sfxOut));
      runStep(earshot, ["make", "--spec", sfxSpec, "-o", sfxOut, "--format", "wav"], env);
    }
  } else {
    const totalDur = buildCaptionsData(projDir, meta, opts.wordsPerCue);
    finalizeIndexHtml(projDir, totalDur);
  }
}

main();
