#!/usr/bin/env node
// @ts-check
/**
 * Renderizador reutilizable «Estudio Cobalto» (1080p MP4, 30 fps) para entregas visuales.
 * Sin dependencias externas: usa Node.js 22+, chrome-headless-shell (o Chrome) y FFmpeg/ffprobe.
 *
 * - Para flujos de UI reales, acepta escenas con `clip` (grabación real en vivo) o `media` (captura real).
 * - Para resúmenes o entregas sin UI, usa los assets privados en `~/.development-system/private/video-template/`
 *   (`host.jpg`, `build.jpg`, `review.jpg`, `win.jpg`) si existen en este Mac, o una tarjeta limpia Estudio Cobalto.
 * - Nunca sube archivos ni modifica repositorios. Todo archivo temporal se limpia al terminar.
 *
 * Uso:
 *   node render-estudio-cobalto.mjs storyboard.json [--output out.mp4] [--audio voz.mp3] [--receipt voz.recibo.json] [--assets-dir dir] [--force]
 */

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  constants,
  copyFileSync,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const MAX_JSON_BYTES = 1024 * 1024;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_SCENES = 24;
const ALLOWED_IMAGE_EXTS = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
]);
const ALLOWED_CLIP_EXTS = new Set(['.mp4', '.mov', '.webm']);
const POSE_RE = /^[a-z0-9_-]{1,32}$/;

/** @param {unknown} value */
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** @param {string} filePath @param {number} maxBytes */
function readRegularFile(filePath, maxBytes) {
  const abs = resolve(filePath);
  const st = lstatSync(abs);
  if (!st.isFile() || st.isSymbolicLink()) {
    throw new Error(`El archivo debe ser regular y sin enlaces simbólicos: ${abs}`);
  }
  if (st.size <= 0 || st.size > maxBytes) {
    throw new Error(`Tamaño fuera de rango (${st.size} bytes) en ${abs}`);
  }
  return readFileSync(abs);
}

/** @param {string} filePath @param {{ requireOwned?: boolean }} [opts] */
function loadImageDataUri(filePath, opts = {}) {
  const abs = resolve(filePath);
  const ext = extname(abs).toLowerCase();
  const mime = ALLOWED_IMAGE_EXTS.get(ext);
  if (!mime) {
    throw new Error(`Formato de imagen no soportado (${ext}): ${abs}`);
  }
  const st = lstatSync(abs);
  if (!st.isFile() || st.isSymbolicLink()) {
    throw new Error(`Imagen inválida o enlace simbólico rechazado: ${abs}`);
  }
  if (opts.requireOwned && typeof process.getuid === 'function' && st.uid !== process.getuid()) {
    throw new Error(`Asset privado con propietario distinto al usuario actual: ${abs}`);
  }
  if (st.size <= 0 || st.size > MAX_IMAGE_BYTES) {
    throw new Error(`Imagen demasiado grande o vacía (${st.size} bytes): ${abs}`);
  }
  const bytes = readFileSync(abs);
  return `data:${mime};base64,${bytes.toString('base64')}`;
}

function findBrowserBinary() {
  const candidates = [];
  if (process.env.DS_CHROME_BIN) candidates.push(process.env.DS_CHROME_BIN);

  const t3ToolsRoot = join(homedir(), '.t3', 'tools', 'chrome-headless-shell');
  if (existsSync(t3ToolsRoot)) {
    for (const arch of ['mac-arm64', 'mac-x64', 'linux64']) {
      const archDir = join(t3ToolsRoot, arch);
      if (!existsSync(archDir)) continue;
      const versions = readdirSync(archDir).sort().reverse();
      for (const ver of versions) {
        candidates.push(join(archDir, ver, 'chrome-headless-shell'));
      }
    }
  }

  candidates.push(
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  );

  for (const candidate of candidates) {
    try {
      const st = lstatSync(candidate);
      if (st.isFile() || st.isSymbolicLink()) return candidate;
    } catch {
      // continue
    }
  }
  throw new Error('No se encontró chrome-headless-shell ni Google Chrome. Define DS_CHROME_BIN.');
}

/** @param {string} bin */
function requireCommand(bin) {
  try {
    execFileSync(bin, ['-version'], { stdio: 'ignore' });
  } catch {
    throw new Error(`Falta el binario requerido en PATH: ${bin}`);
  }
}

/** @param {string} mediaPath */
function probeDuration(mediaPath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mediaPath],
    { encoding: 'utf8' },
  ).trim();
  const value = Number.parseFloat(out);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`ffprobe devolvió duración inválida para ${mediaPath}: ${out}`);
  }
  return value;
}

/** @param {string} mediaPath */
function probeStreams(mediaPath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate,duration', '-show_entries', 'format=duration', '-of', 'json', mediaPath],
    { encoding: 'utf8' },
  );
  return JSON.parse(out);
}

/**
 * @param {string} assetsDir
 * @param {string | undefined} poseName
 */
function resolvePrivatePose(assetsDir, poseName) {
  const name = poseName || 'host';
  if (!POSE_RE.test(name)) {
    throw new Error(`Nombre de pose inválido: ${name}`);
  }
  if (!assetsDir || !existsSync(assetsDir)) return null;
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
    const candidate = join(assetsDir, `${name}${ext}`);
    if (existsSync(candidate)) {
      return loadImageDataUri(candidate, { requireOwned: true });
    }
  }
  return null;
}

/**
 * @param {{
 *   project: string;
 *   scene: Record<string, any>;
 *   sceneIndex: number;
 *   totalScenes: number;
 *   stage: 0 | 1;
 *   progressPct: number;
 *   poseDataUri: string | null;
 *   mediaDataUri: string | null;
 * }} ctx
 */
function buildSceneHtml(ctx) {
  const { project, scene, sceneIndex, totalScenes, stage, progressPct, poseDataUri, mediaDataUri } = ctx;
  const isEmerald = scene.tone === 'emerald' || scene.tone === 'ok';
  const tag = scene.tag || `${String(sceneIndex + 1).padStart(2, '0')} / ${String(totalScenes).padStart(2, '0')}`;
  const titleLines = String(scene.title || '').split('\n').map(escapeHtml).join('<br/>');

  const stepsHtml = Array.from({ length: totalScenes }, (_, idx) => {
    if (idx < sceneIndex) return '<b class="done"></b>';
    if (idx === sceneIndex) return `<b class="${isEmerald ? 'ok' : 'on'}"></b>`;
    return '<b></b>';
  }).join('');

  let bodyBlocks = '';

  if (scene.compare && typeof scene.compare === 'object') {
    bodyBlocks += `
      <div class="compare">
        <div class="box">
          <b>${escapeHtml(scene.compare.beforeLabel || 'Antes')}</b>
          <span>${escapeHtml(scene.compare.before || '')}</span>
        </div>
        <div class="arr">→</div>
        <div class="box after ${isEmerald ? 'ok' : ''}">
          <b>${escapeHtml(scene.compare.afterLabel || 'Ahora')}</b>
          <span>${escapeHtml(scene.compare.after || '')}</span>
        </div>
      </div>`;
  }

  if (Array.isArray(scene.tiles) && scene.tiles.length > 0) {
    const tilesHtml = scene.tiles.slice(0, 3).map((tile) => {
      const cls = tile.tone === 'emerald' || tile.tone === 'ok' ? 'ok' : tile.tone === 'cobalt' || tile.tone === 'bl' ? 'bl' : '';
      return `
        <div class="tile ${cls}">
          <div class="k">${escapeHtml(tile.label || '')}</div>
          <div class="n">${escapeHtml(tile.value || '')}</div>
          <div class="s">${escapeHtml(tile.sub || '')}</div>
        </div>`;
    }).join('');
    bodyBlocks += `<div class="bento cols-${Math.min(3, scene.tiles.length)}">${tilesHtml}</div>`;
  }

  if (Array.isArray(scene.bullets) && scene.bullets.length > 0) {
    const items = scene.bullets.slice(0, 4).map((b) => `<li><span class="chk ${isEmerald ? 'ok' : ''}">✓</span><span>${escapeHtml(b)}</span></li>`).join('');
    bodyBlocks += `<ul class="bullets">${items}</ul>`;
  }

  if (Array.isArray(scene.pills) && scene.pills.length > 0) {
    const pillsHtml = scene.pills.slice(0, 4).map((pill, i) => {
      const text = typeof pill === 'string' ? pill : String(pill?.text || '');
      const tone = typeof pill === 'object' && pill?.tone ? pill.tone : (i % 2 === 0 ? 'emerald' : 'cobalt');
      return `<span class="pill ${tone === 'cobalt' || tone === 'bl' ? 'bl' : ''}">${escapeHtml(text)}</span>`;
    }).join('');
    bodyBlocks += `<div class="deltas">${pillsHtml}</div>`;
  }

  let rightPanel = '';
  if (mediaDataUri) {
    const caption = scene.mediaCaption ? `<div class="media-cap">${escapeHtml(scene.mediaCaption)}</div>` : '';
    rightPanel = `
      <div class="media-card ${isEmerald ? 'win' : ''}">
        <div class="media-chrome"><i></i><i></i><i></i><span>${escapeHtml(scene.mediaLabel || project)}</span></div>
        <div class="media-wrap"><img src="${mediaDataUri}" alt="" /></div>
        ${caption}
      </div>`;
  } else if (poseDataUri) {
    const liftPx = stage === 1 ? -10 : 0;
    const scale = stage === 1 ? 1.02 : 1.0;
    rightPanel = `
      <div class="trio-card ${isEmerald ? 'win' : ''}">
        <img src="${poseDataUri}" alt="" style="transform: translateY(${liftPx}px) scale(${scale});" />
      </div>`;
  } else {
    rightPanel = `
      <div class="fallback-card ${isEmerald ? 'win' : ''}">
        <div class="fallback-badge">${escapeHtml(tag)}</div>
        <div class="fallback-mark">${isEmerald ? '✓' : '→'}</div>
        <div class="fallback-proj">${escapeHtml(project)}</div>
      </div>`;
  }

  const lead = String(scene.subtitleLead || scene.subtitle || '').trim();
  const tail = String(scene.subtitleTail || '').trim();
  let subtitleHtml = '';
  if (lead || tail) {
    if (stage === 0) {
      subtitleHtml = `<strong>${escapeHtml(lead)}</strong>${tail ? ` <em>${escapeHtml(tail)}</em>` : ''}`;
    } else {
      subtitleHtml = `<strong>${escapeHtml(lead)}${tail ? ` ${escapeHtml(tail)}` : ''}</strong>`;
    }
  } else {
    subtitleHtml = `<strong>${escapeHtml(project)}</strong> <em>· ${escapeHtml(tag)}</em>`;
  }

  const barHeights = stage === 0
    ? [38, 86, 54, 96, 44, 74]
    : [76, 46, 94, 52, 88, 40];
  const waveBars = barHeights.map((h) => `<i style="height:${h}%"></i>`).join('');
  const clampedPct = Math.max(4, Math.min(100, Math.round(progressPct)));

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    overflow: hidden;
    background: #FFFFFF;
    color: #0F172A;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .frame {
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 58px 80px 56px;
    background: #FFFFFF;
  }
  .frame::before {
    content: "";
    position: absolute;
    inset: 0;
    background:
      radial-gradient(circle at 84% 26%, rgba(37,99,235,0.09) 0%, transparent 46%),
      radial-gradient(circle at 12% 88%, rgba(16,185,129,0.08) 0%, transparent 42%);
    pointer-events: none;
  }
  .frame > * { position: relative; z-index: 1; }

  .top { display: flex; justify-content: space-between; align-items: center; gap: 24px; }
  .top-l { display: flex; align-items: center; gap: 20px; }
  .chip {
    display: inline-flex; align-items: center; gap: 12px;
    background: #EFF6FF; color: #1D4ED8; border: 2px solid #BFDBFE;
    padding: 10px 24px; border-radius: 999px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 22px; font-weight: 700; letter-spacing: 0.02em;
  }
  .chip .dot { width: 14px; height: 14px; border-radius: 50%; background: #2563EB; }
  .chip.ok { background: #ECFDF5; color: #047857; border-color: #A7F3D0; }
  .chip.ok .dot { background: #10B981; }
  .proj { font-size: 26px; font-weight: 600; color: #475569; }
  .steps { display: flex; gap: 12px; align-items: center; }
  .steps b { width: 38px; height: 9px; border-radius: 99px; background: #E2E8F0; }
  .steps b.done { background: #93C5FD; }
  .steps b.on { width: 68px; background: #2563EB; }
  .steps b.ok { width: 68px; background: #10B981; }

  .mid {
    display: grid;
    grid-template-columns: 1.24fr 0.96fr;
    gap: 54px;
    align-items: center;
    margin: auto 0;
  }
  .content { display: flex; flex-direction: column; gap: 28px; }
  h1 {
    font-size: 64px;
    font-weight: 800;
    letter-spacing: -0.032em;
    line-height: 1.08;
    color: #0F172A;
  }

  .compare { display: grid; grid-template-columns: 1fr auto 1fr; align-items: stretch; gap: 18px; }
  .box {
    background: #F8FAFC; border: 2.5px solid #E2E8F0; border-radius: 22px;
    padding: 24px 26px; font-size: 26px; line-height: 1.35; color: #334155;
  }
  .box.after {
    background: #EFF6FF; border-color: #2563EB; color: #0F172A;
    box-shadow: 0 12px 28px rgba(37,99,235,0.11);
  }
  .box.after.ok {
    background: #ECFDF5; border-color: #10B981;
    box-shadow: 0 12px 28px rgba(16,185,129,0.12);
  }
  .box b {
    display: block; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 19px; text-transform: uppercase; letter-spacing: 0.06em;
    margin-bottom: 10px; color: #64748B;
  }
  .box.after b { color: #2563EB; }
  .box.after.ok b { color: #047857; }
  .arr { display: grid; place-items: center; font-weight: 800; color: #2563EB; font-size: 38px; }

  .bento { display: grid; gap: 18px; }
  .bento.cols-1 { grid-template-columns: 1fr; }
  .bento.cols-2 { grid-template-columns: repeat(2, 1fr); }
  .bento.cols-3 { grid-template-columns: repeat(3, 1fr); }
  .tile {
    background: #F8FAFC; border: 2.5px solid #E2E8F0; border-radius: 22px; padding: 22px 24px;
  }
  .tile.ok { background: #ECFDF5; border-color: #34D399; }
  .tile.bl { background: #EFF6FF; border-color: #60A5FA; }
  .tile .k {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 18px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B;
  }
  .tile.ok .k { color: #047857; }
  .tile.bl .k { color: #1D4ED8; }
  .tile .n { font-size: 46px; font-weight: 800; font-variant-numeric: tabular-nums; margin-top: 8px; color: #0F172A; }
  .tile .s { font-size: 22px; color: #475569; margin-top: 6px; }

  .bullets { list-style: none; display: flex; flex-direction: column; gap: 16px; }
  .bullets li { display: flex; align-items: flex-start; gap: 16px; font-size: 28px; line-height: 1.32; color: #1E293B; }
  .bullets .chk {
    width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0; margin-top: 2px;
    display: grid; place-items: center; font-weight: 800; font-size: 20px;
    background: #EFF6FF; color: #2563EB; border: 2px solid #BFDBFE;
  }
  .bullets .chk.ok { background: #ECFDF5; color: #047857; border-color: #A7F3D0; }

  .deltas { display: flex; flex-wrap: wrap; gap: 14px; }
  .pill {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 21px; font-weight: 700; padding: 10px 20px; border-radius: 14px;
    background: #ECFDF5; color: #047857; border: 2px solid #A7F3D0;
  }
  .pill.bl { background: #EFF6FF; color: #1D4ED8; border-color: #BFDBFE; }

  .trio-card {
    width: 100%;
    height: 670px;
    border-radius: 40px;
    background: #FFFFFF;
    border: 3px solid #E2E8F0;
    box-shadow: 0 24px 60px rgba(37,99,235,0.11);
    display: grid;
    place-items: center;
    overflow: hidden;
    padding: 16px;
  }
  .trio-card.win {
    border-color: #A7F3D0;
    box-shadow: 0 24px 60px rgba(16,185,129,0.15);
  }
  .trio-card img { width: 100%; height: 100%; object-fit: contain; }

  .media-card {
    width: 100%;
    height: 670px;
    border-radius: 28px;
    background: #F8FAFC;
    border: 3px solid #CBD5E1;
    box-shadow: 0 24px 60px rgba(15,23,42,0.14);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .media-card.win { border-color: #34D399; }
  .media-chrome {
    height: 46px; background: #0F172A; color: #CBD5E1; padding: 0 20px;
    display: flex; align-items: center; gap: 10px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 17px;
  }
  .media-chrome i { width: 12px; height: 12px; border-radius: 50%; background: #475569; display: inline-block; }
  .media-chrome span { margin-left: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .media-wrap { flex: 1; background: #FFFFFF; display: grid; place-items: center; overflow: hidden; padding: 12px; }
  .media-wrap img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 10px; }
  .media-cap { padding: 12px 20px; background: #F1F5F9; color: #334155; font-size: 20px; font-weight: 600; border-top: 1px solid #E2E8F0; }

  .fallback-card {
    width: 100%; height: 670px; border-radius: 40px;
    background: linear-gradient(145deg, #EFF6FF 0%, #FFFFFF 100%);
    border: 3px solid #BFDBFE;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px;
  }
  .fallback-card.win { background: linear-gradient(145deg, #ECFDF5 0%, #FFFFFF 100%); border-color: #A7F3D0; }
  .fallback-badge { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 22px; font-weight: 700; color: #1D4ED8; }
  .fallback-card.win .fallback-badge { color: #047857; }
  .fallback-mark {
    width: 160px; height: 160px; border-radius: 44px; background: #2563EB; color: #FFFFFF;
    display: grid; place-items: center; font-size: 84px; font-weight: 800;
    box-shadow: 0 20px 44px rgba(37,99,235,0.28);
  }
  .fallback-card.win .fallback-mark { background: #10B981; box-shadow: 0 20px 44px rgba(16,185,129,0.28); }
  .fallback-proj { font-size: 28px; font-weight: 700; color: #334155; }

  .foot {
    display: flex; align-items: center; gap: 28px;
    background: #0F172A; color: #F8FAFC;
    border-radius: 24px; padding: 22px 34px;
    box-shadow: 0 14px 32px rgba(15,23,42,0.22);
  }
  .wave { display: flex; align-items: center; gap: 6px; height: 42px; flex-shrink: 0; }
  .wave i { display: block; width: 7px; border-radius: 99px; background: #60A5FA; }
  .wave.ok i { background: #34D399; }
  .subt { font-size: 29px; line-height: 1.32; flex: 1; }
  .subt strong { color: #FFFFFF; font-weight: 700; }
  .subt em { font-style: normal; color: #94A3B8; }
  .scrubber { width: 150px; height: 10px; background: rgba(255,255,255,0.2); border-radius: 99px; overflow: hidden; flex-shrink: 0; }
  .scrubber b { display: block; height: 100%; width: ${clampedPct}%; background: ${isEmerald ? '#34D399' : '#60A5FA'}; border-radius: 99px; }
</style>
</head>
<body>
  <div class="frame">
    <div class="top">
      <div class="top-l">
        <span class="chip ${isEmerald ? 'ok' : ''}"><span class="dot"></span>${escapeHtml(tag)}</span>
        <span class="proj">${escapeHtml(project)}</span>
      </div>
      <div class="steps">${stepsHtml}</div>
    </div>
    <div class="mid">
      <div class="content">
        <h1>${titleLines}</h1>
        ${bodyBlocks}
      </div>
      ${rightPanel}
    </div>
    <div class="foot">
      <div class="wave ${isEmerald ? 'ok' : ''}">${waveBars}</div>
      <div class="subt">${subtitleHtml}</div>
      <div class="scrubber"><b></b></div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * @param {string} browserBin
 * @param {string} htmlPath
 * @param {string} pngPath
 */
function screenshotHtml(browserBin, htmlPath, pngPath) {
  execFileSync(
    browserBin,
    [
      '--headless',
      '--disable-gpu',
      '--no-first-run',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-sync',
      '--metrics-recording-only',
      '--hide-scrollbars',
      `--window-size=${WIDTH},${HEIGHT}`,
      '--force-device-scale-factor=1',
      '--virtual-time-budget=250',
      `--screenshot=${pngPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: 'pipe', timeout: 30000 },
  );
  if (!existsSync(pngPath) || lstatSync(pngPath).size <= 0) {
    throw new Error(`No se generó el fotograma PNG: ${pngPath}`);
  }
}

/** @param {string[]} argv */
function parseArgs(argv) {
  /** @type {{ storyboard?: string; output?: string; audio?: string; receipt?: string; assetsDir?: string; force: boolean }} */
  const opts = { force: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--force') {
      opts.force = true;
    } else if (arg === '--output' || arg === '-o') {
      opts.output = argv[++i];
    } else if (arg === '--audio' || arg === '-a') {
      opts.audio = argv[++i];
    } else if (arg === '--receipt' || arg === '-r') {
      opts.receipt = argv[++i];
    } else if (arg === '--assets-dir') {
      opts.assetsDir = argv[++i];
    } else if (!arg.startsWith('-') && !opts.storyboard) {
      opts.storyboard = arg;
    } else {
      throw new Error(`Argumento desconocido: ${arg}`);
    }
  }
  if (!opts.storyboard) {
    throw new Error('Uso: node render-estudio-cobalto.mjs <storyboard.json> [--output out.mp4] [--audio voz.mp3] [--receipt recibo.json] [--assets-dir dir] [--force]');
  }
  return opts;
}

/**
 * @param {Array<Record<string, any>>} scenes
 * @param {number | null} audioDuration
 * @param {Record<string, any> | null} receipt
 */
function computeSceneDurations(scenes, audioDuration, receipt) {
  if (receipt && Array.isArray(receipt.partes) && receipt.partes.length === scenes.length) {
    const fromReceipt = receipt.partes.map((part, idx) => {
      const base = Number(part?.duracion);
      if (!Number.isFinite(base) || base <= 0) return null;
      return base + (idx < scenes.length - 1 ? 0.36 : 0.25);
    });
    if (fromReceipt.every((v) => v !== null)) {
      const durations = /** @type {number[]} */ (fromReceipt);
      if (audioDuration) {
        const sum = durations.reduce((a, b) => a + b, 0);
        const diff = audioDuration - sum;
        if (Math.abs(diff) <= 1.5 && durations[durations.length - 1] + diff >= 0.5) {
          durations[durations.length - 1] += diff;
        }
      }
      return durations.map((d) => Math.max(0.5, Number(d.toFixed(3))));
    }
  }

  const allExplicit = scenes.every((s) => Number.isFinite(Number(s.duration)) && Number(s.duration) > 0);
  if (allExplicit) {
    return scenes.map((s) => Math.max(0.5, Number(Number(s.duration).toFixed(3))));
  }

  if (audioDuration) {
    const weights = scenes.map((s) => {
      if (Number.isFinite(Number(s.duration)) && Number(s.duration) > 0) return Number(s.duration) * 18;
      const text = `${s.subtitleLead || ''} ${s.subtitleTail || ''} ${s.subtitle || ''} ${s.title || ''}`.trim();
      return Math.max(28, text.length);
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    return weights.map((w) => Math.max(0.8, Number(((audioDuration * w) / totalWeight).toFixed(3))));
  }

  return scenes.map((s) => {
    if (typeof s.clip === 'string' && s.clip.length > 0) {
      return Math.max(1.5, Number(probeDuration(resolve(s.clip)).toFixed(3)));
    }
    return 5.0;
  });
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  requireCommand('ffmpeg');
  requireCommand('ffprobe');
  const browserBin = findBrowserBinary();

  const storyboard = JSON.parse(readRegularFile(args.storyboard, MAX_JSON_BYTES).toString('utf8'));
  if (!storyboard || typeof storyboard !== 'object' || !Array.isArray(storyboard.scenes)) {
    throw new Error('El storyboard debe ser un objeto JSON con arreglo `scenes`.');
  }
  if (storyboard.scenes.length < 1 || storyboard.scenes.length > MAX_SCENES) {
    throw new Error(`El storyboard debe tener entre 1 y ${MAX_SCENES} escenas.`);
  }

  const outputRaw = args.output || storyboard.output;
  if (!outputRaw || extname(outputRaw).toLowerCase() !== '.mp4') {
    throw new Error('Define un archivo de salida `.mp4` mediante `--output` o `storyboard.output`.');
  }
  const outputPath = resolve(outputRaw);
  try {
    const outSt = lstatSync(outputPath);
    if (outSt.isSymbolicLink() || !outSt.isFile()) {
      throw new Error(`La ruta de salida no puede ser enlace ni directorio: ${outputPath}`);
    }
    if (!args.force) {
      throw new Error(`El archivo de salida ya existe (usa --force para reemplazar): ${outputPath}`);
    }
  } catch (err) {
    if (/** @type {NodeJS.ErrnoException} */ (err)?.code !== 'ENOENT') throw err;
  }

  const audioRaw = args.audio || storyboard.audio || null;
  let audioPath = null;
  let audioDuration = null;
  if (audioRaw) {
    audioPath = resolve(audioRaw);
    const st = lstatSync(audioPath);
    if (!st.isFile() || st.isSymbolicLink()) {
      throw new Error(`Audio inválido o enlace simbólico rechazado: ${audioPath}`);
    }
    audioDuration = probeDuration(audioPath);
  }

  const receiptRaw = args.receipt || storyboard.receipt || null;
  let receipt = null;
  if (receiptRaw) {
    receipt = JSON.parse(readRegularFile(receiptRaw, 256 * 1024).toString('utf8'));
  }

  const assetsDir = resolve(
    args.assetsDir ||
      process.env.DS_VIDEO_ASSETS_DIR ||
      join(homedir(), '.development-system', 'private', 'video-template'),
  );

  const project = String(storyboard.project || 'Entrega');
  const scenes = storyboard.scenes;
  const sceneDurations = computeSceneDurations(scenes, audioDuration, receipt);
  if (audioDuration) {
    const sumDur = sceneDurations.reduce((a, b) => a + b, 0);
    if (sumDur < audioDuration + 0.25) {
      sceneDurations[sceneDurations.length - 1] = Number(
        (sceneDurations[sceneDurations.length - 1] + (audioDuration + 0.25 - sumDur)).toFixed(3),
      );
    }
  }
  const totalDuration = sceneDurations.reduce((a, b) => a + b, 0);

  const tmpDir = mkdtempSync(join(tmpdir(), 'estudio-cobalto-'));
  chmodSync(tmpDir, 0o700);

  try {
    /** @type {Array<{ type: 'image' | 'clip'; path: string; targetDur: number; fadeAfter: number; clipSrcDur?: number }>} */
    const segments = [];
    let usedPrivateAssets = false;
    let elapsed = 0;

    for (let i = 0; i < scenes.length; i += 1) {
      const scene = scenes[i];
      const sceneDur = sceneDurations[i];
      const isLastScene = i === scenes.length - 1;

      if (typeof scene.clip === 'string' && scene.clip.trim().length > 0) {
        const clipPath = resolve(scene.clip);
        const clipExt = extname(clipPath).toLowerCase();
        if (!ALLOWED_CLIP_EXTS.has(clipExt)) {
          throw new Error(`Formato de clip no soportado (${clipExt}): ${clipPath}`);
        }
        const st = lstatSync(clipPath);
        if (!st.isFile() || st.isSymbolicLink()) {
          throw new Error(`Clip inválido o enlace simbólico rechazado: ${clipPath}`);
        }
        const clipSrcDur = probeDuration(clipPath);
        segments.push({
          type: 'clip',
          path: clipPath,
          targetDur: sceneDur,
          fadeAfter: isLastScene ? 0 : Math.min(0.28, sceneDur / 4),
          clipSrcDur,
        });
        elapsed += sceneDur;
        continue;
      }

      const mediaDataUri = typeof scene.media === 'string' && scene.media.trim().length > 0
        ? loadImageDataUri(scene.media)
        : null;
      const poseDataUri = mediaDataUri ? null : resolvePrivatePose(assetsDir, scene.pose);
      if (poseDataUri) usedPrivateAssets = true;

      const hasTwoStages = Boolean(scene.subtitleTail) || sceneDur >= 4.0;
      const stages = hasTwoStages ? /** @type {const} */ ([0, 1]) : /** @type {const} */ ([0]);

      for (let sIdx = 0; sIdx < stages.length; sIdx += 1) {
        const stage = stages[sIdx];
        const stageDur = hasTwoStages ? (sIdx === 0 ? sceneDur * 0.48 : sceneDur * 0.52) : sceneDur;
        const stageMid = elapsed + (sIdx === 0 ? stageDur * 0.5 : sceneDur * 0.48 + stageDur * 0.5);
        const progressPct = totalDuration > 0 ? (stageMid / totalDuration) * 100 : 50;

        const html = buildSceneHtml({
          project,
          scene,
          sceneIndex: i,
          totalScenes: scenes.length,
          stage,
          progressPct,
          poseDataUri,
          mediaDataUri,
        });
        const htmlPath = join(tmpDir, `scene-${i}-${stage}.html`);
        const pngPath = join(tmpDir, `scene-${i}-${stage}.png`);
        writeFileSync(htmlPath, html, { mode: 0o600 });
        screenshotHtml(browserBin, htmlPath, pngPath);

        const isLastSegment = isLastScene && sIdx === stages.length - 1;
        const isIntraStage = hasTwoStages && sIdx === 0;
        const fadeAfter = isLastSegment
          ? 0
          : Math.min(isIntraStage ? 0.14 : 0.28, stageDur / 4);

        segments.push({
          type: 'image',
          path: pngPath,
          targetDur: Number(stageDur.toFixed(3)),
          fadeAfter: Number(fadeAfter.toFixed(3)),
        });
      }
      elapsed += sceneDur;
    }

    // Clamp fadeAfter against next segment duration so xfade never underflows
    for (let i = 0; i < segments.length - 1; i += 1) {
      const maxFade = Math.min(segments[i].targetDur, segments[i + 1].targetDur) * 0.35;
      segments[i].fadeAfter = Number(Math.min(segments[i].fadeAfter, maxFade).toFixed(3));
    }

    const ffmpegArgs = ['-y', '-nostdin', '-v', 'error'];
    const filterParts = [];

    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      const inDur = Number((seg.targetDur + seg.fadeAfter).toFixed(3));
      if (seg.type === 'image') {
        ffmpegArgs.push('-loop', '1', '-t', String(inDur), '-i', seg.path);
        filterParts.push(
          `[${i}:v]scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=white,fps=${FPS},format=yuv420p,setsar=1[v${i}]`,
        );
      } else {
        ffmpegArgs.push('-i', seg.path);
        const padTail = Math.max(0, Number((inDur - (seg.clipSrcDur || 0) + 0.1).toFixed(3)));
        const tpadFilter = padTail > 0 ? `,tpad=stop_mode=clone:stop_duration=${padTail}` : '';
        filterParts.push(
          `[${i}:v]scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=0x0F172A,fps=${FPS}${tpadFilter},trim=duration=${inDur},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[v${i}]`,
        );
      }
    }

    const expectedVideoDur = Number(
      segments.reduce((acc, s) => acc + s.targetDur, 0).toFixed(3),
    );
    const audioInputIdx = segments.length;
    if (audioPath) {
      ffmpegArgs.push('-i', audioPath);
      filterParts.push(`[${audioInputIdx}:a:0]apad=whole_dur=${expectedVideoDur}[aout]`);
    }

    let finalVideoLabel = '[v0]';
    if (segments.length > 1) {
      let currentLabel = '[v0]';
      let offset = 0;
      for (let i = 0; i < segments.length - 1; i += 1) {
        offset = Number((offset + segments[i].targetDur).toFixed(3));
        const nextLabel = i === segments.length - 2 ? '[vout]' : `[vx${i}]`;
        const dur = Math.max(0.05, segments[i].fadeAfter);
        filterParts.push(
          `${currentLabel}[v${i + 1}]xfade=transition=fade:duration=${dur}:offset=${offset}${nextLabel}`,
        );
        currentLabel = nextLabel;
      }
      finalVideoLabel = '[vout]';
    }

    const tempMp4 = join(tmpDir, 'output.mp4');
    ffmpegArgs.push(
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      finalVideoLabel,
    );

    if (audioPath) {
      ffmpegArgs.push('-map', '[aout]', '-c:a', 'aac', '-b:a', '192k');
    }

    ffmpegArgs.push(
      '-t',
      String(expectedVideoDur),
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      tempMp4,
    );

    execFileSync('ffmpeg', ffmpegArgs, { stdio: 'pipe', timeout: 180000 });

    const info = probeStreams(tempMp4);
    const vStream = (info.streams || []).find((/** @type {{codec_type:string}} */ s) => s.codec_type === 'video');
    const aStream = (info.streams || []).find((/** @type {{codec_type:string}} */ s) => s.codec_type === 'audio');
    const finalDur = Number.parseFloat(info.format?.duration || '0');
    const videoDur = Number.parseFloat(vStream?.duration || String(finalDur));
    if (!vStream || !Number.isFinite(finalDur) || finalDur <= 0 || !Number.isFinite(videoDur)) {
      throw new Error('El MP4 generado no contiene pista de video válida.');
    }
    if (audioPath && !aStream) {
      throw new Error('Se solicitó audio pero el MP4 generado no tiene pista de audio.');
    }
    if (videoDur < expectedVideoDur - 0.35) {
      throw new Error(`La pista de video quedó truncada (${videoDur.toFixed(2)}s < ${expectedVideoDur.toFixed(2)}s esperados).`);
    }
    if (audioDuration && finalDur < audioDuration - 0.35) {
      throw new Error(`El audio quedó truncado (${finalDur.toFixed(2)}s < ${audioDuration.toFixed(2)}s de audio).`);
    }

    mkdirSync(dirname(outputPath), { recursive: true });
    const stageDir = mkdtempSync(join(dirname(outputPath), '.estudio-cobalto-stage-'));
    chmodSync(stageDir, 0o700);
    try {
      const stagedPath = join(stageDir, 'output.mp4');
      copyFileSync(tempMp4, stagedPath, constants.COPYFILE_EXCL);
      chmodSync(stagedPath, 0o600);
      if (args.force) {
        try {
          const cur = lstatSync(outputPath);
          if (cur.isSymbolicLink() || !cur.isFile()) {
            throw new Error(`La ruta de salida no puede ser enlace ni directorio: ${outputPath}`);
          }
        } catch (err) {
          if (/** @type {NodeJS.ErrnoException} */ (err)?.code !== 'ENOENT') throw err;
        }
        renameSync(stagedPath, outputPath);
      } else {
        linkSync(stagedPath, outputPath);
      }
    } finally {
      rmSync(stageDir, { recursive: true, force: true });
    }

    const sha256 = createHash('sha256').update(readFileSync(outputPath)).digest('hex');
    console.log(
      JSON.stringify(
        {
          output: outputPath,
          sha256,
          duration: Number(finalDur.toFixed(2)),
          width: vStream.width,
          height: vStream.height,
          fps: FPS,
          scenes: scenes.length,
          hasAudio: Boolean(aStream),
          usedPrivateAssets,
        },
        null,
        2,
      ),
    );
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
