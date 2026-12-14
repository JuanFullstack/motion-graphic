#!/usr/bin/env node
/**
 * Preprocesador local para proyectos Diorama 3D Toon (skill: diorama-3d-toon).
 * Uso:
 *   node scripts/prepare_diorama_project.js --project <slug> [--run-all]
 *
 * Qué hace sin saturar la CPU:
 *   1. Copia desde shared/diorama-toon/ las librerías base (three.min.js, toon.js,
 *      character.js, camera_path.js, captions_overlay.html) para que el chatbot
 *      externo no tenga que generarlas ni gastar tokens.
 *   2. Si existe word_timestamps.json + timeline.json, genera compositions/lib/captions_data.js
 *      agrupando subtítulos de 3-4 palabras estilo maqueta/referencia y actualiza la duración
 *      de captions_overlay.html.
 *   3. Con --run-all ejecuta en orden: TTS -> Whisper -> captions_data -> @SYNC -> earshot SFX.
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const SHARED_DIR = path.join(ROOT, "shared", "diorama-toon");

function parseArgs(argv) {
  const opts = { project: "", runAll: false, wordsPerCue: 4 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if ((a === "--project" || a === "-p") && argv[i + 1]) opts.project = argv[++i];
    else if (a === "--run-all") opts.runAll = true;
    else if (a === "--words" && argv[i + 1]) opts.wordsPerCue = Math.max(1, Number(argv[++i]) || 4);
    else if (!a.startsWith("-") && !opts.project) opts.project = a;
  }
  return opts;
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function installSharedRuntime(projDir) {
  const vendorDir = path.join(projDir, "assets", "vendor");
  const libDir = path.join(projDir, "compositions", "lib");
  const compDir = path.join(projDir, "compositions");
  ensureDir(vendorDir);
  ensureDir(libDir);
  ensureDir(compDir);

  fs.copyFileSync(path.join(SHARED_DIR, "three.min.js"), path.join(vendorDir, "three.min.js"));
  for (const file of ["toon.js", "character.js", "camera_path.js"]) {
    fs.copyFileSync(path.join(SHARED_DIR, file), path.join(libDir, file));
  }
  const captionsDst = path.join(compDir, "captions_overlay.html");
  if (!fs.existsSync(captionsDst)) {
    fs.copyFileSync(path.join(SHARED_DIR, "captions_overlay.html"), captionsDst);
  }
  console.log("[1/2] Runtime compartido copiado desde shared/diorama-toon/");
}

function buildCaptionsData(projDir, wordsPerCue) {
  const wtPath = path.join(projDir, "word_timestamps.json");
  const tlPath = path.join(projDir, "timeline.json");
  if (!fs.existsSync(wtPath) || !fs.existsSync(tlPath)) {
    console.log("[2/2] Omitido captions_data.js (falta word_timestamps.json o timeline.json).");
    return;
  }

  const wt = JSON.parse(fs.readFileSync(wtPath, "utf8"));
  const tl = JSON.parse(fs.readFileSync(tlPath, "utf8"));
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

  // Ajustar duración real en captions_overlay.html
  const totalDur = Number(tl.totalDurationSec || 60).toFixed(2);
  const capHtmlPath = path.join(projDir, "compositions", "captions_overlay.html");
  if (fs.existsSync(capHtmlPath)) {
    let html = fs.readFileSync(capHtmlPath, "utf8");
    html = html.replace(/data-duration="[^"]+"/g, `data-duration="${totalDur}"`);
    html = html.replace(/const DUR = [0-9.]+;/g, `const DUR = ${totalDur};`);
    fs.writeFileSync(capHtmlPath, html, "utf8");
  }
  console.log(`[2/2] captions_data.js generado (${cues.length} bloques · dur=${totalDur}s)`);
}

function runStep(cmd, args) {
  console.log(`> ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.project) {
    console.error("Uso: node scripts/prepare_diorama_project.js --project <slug> [--run-all]");
    process.exit(1);
  }
  const projDir = path.join(ROOT, "projects", opts.project);
  if (!fs.existsSync(projDir)) {
    console.error(`No existe el proyecto: ${projDir}`);
    process.exit(1);
  }

  installSharedRuntime(projDir);

  if (opts.runAll) {
    const py = path.join(ROOT, ".venv", "Scripts", "python.exe");
    const earshot = path.join(ROOT, ".venv", "Scripts", "earshot.exe");
    const ttsPath = path.join("projects", opts.project, "script.tts");
    const tlPath = path.join("projects", opts.project, "timeline.json");
    const sfxSpec = path.join(projDir, "sfx_spec.json");

    if (fs.existsSync(path.join(ROOT, ttsPath))) {
      runStep("node", ["scripts/pregenerate_natural_audios.js", "--tts", ttsPath, "--sync"]);
      runStep(py, ["scripts/transcribe_word_timestamps.py", tlPath]);
      buildCaptionsData(projDir, opts.wordsPerCue);
      runStep("node", ["scripts/sync_beats_from_whisper.js", "--project", opts.project]);
    }
    if (fs.existsSync(sfxSpec) && fs.existsSync(earshot)) {
      const sfxOut = path.join("projects", opts.project, "assets", "sfx");
      ensureDir(path.join(ROOT, sfxOut));
      runStep(earshot, ["make", "--spec", sfxSpec, "-o", sfxOut, "--format", "wav"]);
    }
  } else {
    buildCaptionsData(projDir, opts.wordsPerCue);
  }
}

main();
