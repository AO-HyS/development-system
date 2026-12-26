// @ts-check
// Bloodshot video engine integration: Metal GPU JSON project renderer, animated chapter cards,
// Marketing MX 9:16 safe-zone reel builder (--set variants), contact sheets, and WCAG/audio QA.
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { checkVideo } from "./video-check.mjs";
import { probeDurationSec } from "./video-tour-tts.mjs";

export const VIDEO_BLOODSHOT_USAGE =
  "doctor [--home <dir>] [--json] | " +
  "reel --clip <mp4> --hook <texto> --output <mp4> [--price <mxn>] [--cta <texto>] [--brand <nombre>] [--badge <texto>] [--audio <wav|mp3>] [--fps 30|60] [--duration <sec>] [--set k=v ...] [--sheet <png>] [--allow-silent] [--skip-strict] [--home <dir>] [--json] | " +
  "render <project.json> --output <mp4> [--audio <wav|mp3>] [--sheet <png>] [--allow-silent] [--skip-strict] [--home <dir>] [--json] | " +
  "sheet <video.mp4> --output <grid.png> [--count <n>] [--cols <n>] [--home <dir>] [--json] | " +
  "qa <video.mp4> [--fps <n>] [--home <dir>] [--json]";

const CARD_DURATION_SEC = 1.8;

/** Allowed `--set` keys for Marketing MX 9:16 reels (reject unknown keys immediately). */
export const REEL_SET_KEYS = new Set([
  "hook",
  "price",
  "cta",
  "brand",
  "badge",
  "bg",
  "ink",
  "accent",
  "fps",
  "duration",
  "clip_fit",
]);

/** Mobile 9:16 (1080x1920) safe-zone limits for Reels/TikTok MX. */
export const REEL_SAFE_ZONE = {
  width: 1080,
  height: 1920,
  minY: 240,
  maxBottom: 1540, // >= 380 px bottom margin
  minX: 48,
  maxRight: 940, // >= 140 px right margin for Reels/TikTok icons
};

/**
 * @typedef {{
 *   available: boolean,
 *   projectRenderReady: boolean,
 *   cliPath: string | null,
 *   version: string | null,
 *   runtimeRoot: string | null,
 *   wrapperPath: string | null,
 *   reason: string | null,
 * }} BloodshotRuntime
 */

/**
 * @typedef {{
 *   clipId: string,
 *   width: number,
 *   top: number,
 *   bottom: number,
 * }} TextOverflowFinding
 */

/** @param {string} hex @param {string} fallback */
function normalizeHexColor(hex, fallback) {
  const clean = typeof hex === "string" ? hex.trim() : "";
  if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(clean)) return clean;
  return fallback;
}

/** @param {string} hex6 @param {string} alphaHex */
function withHexAlpha(hex6, alphaHex) {
  const base = normalizeHexColor(hex6, "#1D4ED8").slice(0, 7);
  return `${base}${alphaHex}`;
}

/** @param {number} n */
function toEven(n) {
  const rounded = Math.round(n);
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

/**
 * Resolve the Bloodshot standalone CLI binary and the pinned Blood runtime checkout.
 * Respects PATH overrides so break-it runs with an empty PATH cleanly detect absence.
 * @param {string} [home]
 * @returns {BloodshotRuntime}
 */
export function detectBloodshotRuntime(home = homedir()) {
  const explicitBin = process.env.BLOODSHOT_BIN?.trim() || null;
  /** @type {string[]} */
  const candidates = [];
  if (explicitBin) {
    candidates.push(explicitBin);
  } else {
    const pathEntries = (process.env.PATH ?? "").split(path.delimiter).filter(Boolean);
    for (const dir of pathEntries) {
      candidates.push(path.join(dir, "bloodshot"));
    }
    if (!process.env.DS_BLOODSHOT_NO_DEFAULT_BIN) {
      candidates.push(path.join(home, ".local", "bin", "bloodshot"));
      candidates.push("/opt/homebrew/bin/bloodshot");
    }
  }

  let cliPath = null;
  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) {
      cliPath = candidate;
      break;
    }
  }

  if (!cliPath) {
    return {
      available: false,
      projectRenderReady: false,
      cliPath: null,
      version: null,
      runtimeRoot: null,
      wrapperPath: null,
      reason: "No se encontró el binario `bloodshot` en PATH ni en ~/.local/bin/bloodshot",
    };
  }

  const verProbe = spawnSync(cliPath, ["--version"], { encoding: "utf8", timeout: 10000 });
  if (verProbe.status !== 0) {
    return {
      available: false,
      projectRenderReady: false,
      cliPath,
      version: null,
      runtimeRoot: null,
      wrapperPath: null,
      reason: `El binario bloodshot falló --version: ${(verProbe.stderr || verProbe.stdout || "error desconocido").trim()}`,
    };
  }
  const version = (verProbe.stdout || "").trim() || "unknown";

  const explicitWrapper = process.env.BLOODSHOT_WRAPPER?.trim() || null;
  const explicitRoot = process.env.BLOODSHOT_ROOT?.trim() || null;
  const defaultRoot = path.join(home, ".development-system", "private", "tools", "bloodshot");

  let wrapperPath = null;
  let runtimeRoot = null;
  if (explicitWrapper && existsSync(explicitWrapper)) {
    wrapperPath = explicitWrapper;
    runtimeRoot = explicitRoot && existsSync(explicitRoot) ? explicitRoot : path.resolve(path.dirname(explicitWrapper), "..");
  } else if (explicitRoot && existsSync(path.join(explicitRoot, "scripts", "bloodshot"))) {
    runtimeRoot = explicitRoot;
    wrapperPath = path.join(explicitRoot, "scripts", "bloodshot");
  } else if (existsSync(path.join(defaultRoot, "scripts", "bloodshot"))) {
    runtimeRoot = defaultRoot;
    wrapperPath = path.join(defaultRoot, "scripts", "bloodshot");
  }

  return {
    available: true,
    projectRenderReady: Boolean(wrapperPath),
    cliPath,
    version,
    runtimeRoot,
    wrapperPath,
    reason: wrapperPath
      ? null
      : `Falta el runtime de Bloodshot (${path.join(defaultRoot, "scripts", "bloodshot")}); clona anomalyco/bloodshot y ejecuta ./scripts/bloodshot setup`,
  };
}

/** @param {BloodshotRuntime} runtime */
function buildBloodshotEnv(runtime) {
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env };
  if (runtime.wrapperPath) env.BLOODSHOT_WRAPPER = runtime.wrapperPath;
  if (runtime.runtimeRoot) env.BLOODSHOT_ROOT = runtime.runtimeRoot;
  if (runtime.cliPath) {
    const cliDir = path.dirname(runtime.cliPath);
    const currentPath = env.PATH ?? "";
    if (!currentPath.split(path.delimiter).includes(cliDir)) {
      env.PATH = currentPath ? `${cliDir}${path.delimiter}${currentPath}` : cliDir;
    }
  }
  return env;
}

/**
 * Run `bloodshot <args>` and parse JSON output.
 * @param {BloodshotRuntime} runtime
 * @param {string[]} args
 * @param {{ timeoutMs?: number }} [opts]
 */
function runBloodshotJson(runtime, args, opts = {}) {
  if (!runtime.available || !runtime.cliPath) {
    throw new Error(runtime.reason ?? "Bloodshot no está disponible");
  }
  const res = spawnSync(runtime.cliPath, args, {
    encoding: "utf8",
    env: buildBloodshotEnv(runtime),
    maxBuffer: 32 * 1024 * 1024,
    timeout: opts.timeoutMs ?? 180000,
  });
  const rawOut = (res.stdout || "").trim();
  const rawErr = (res.stderr || "").trim();
  let parsed = null;
  if (rawOut) {
    try {
      parsed = JSON.parse(rawOut);
    } catch {
      const start = rawOut.lastIndexOf("{");
      const end = rawOut.lastIndexOf("}");
      if (start >= 0 && end > start) {
        try { parsed = JSON.parse(rawOut.slice(start, end + 1)); } catch { /* noop */ }
      }
    }
  }
  if (res.status !== 0 || (parsed && parsed.ok === false)) {
    const detail = parsed?.message || rawErr || rawOut || `exit ${res.status}`;
    throw new Error(`bloodshot ${args.slice(0, 2).join(" ")} falló: ${detail}`);
  }
  return parsed ?? { ok: true, stdout: rawOut };
}

/**
 * Validate a Bloodshot JSON project (`validate --preflight` when render runtime exists,
 * otherwise `validate`) and inspect CoreText `measure` for text overflow.
 * @param {string} projectPath
 * @param {BloodshotRuntime} runtime
 * @returns {{ ok: boolean, validate: any, measure: any, overflows: TextOverflowFinding[] }}
 */
export function validateAndMeasureBloodshotProject(projectPath, runtime) {
  const validateArgs = runtime.projectRenderReady
    ? ["project", "validate", projectPath, "--preflight"]
    : ["project", "validate", projectPath];
  const validate = runBloodshotJson(runtime, validateArgs);
  const measure = runBloodshotJson(runtime, ["project", "measure", projectPath]);
  /** @type {TextOverflowFinding[]} */
  const overflows = [];
  const clips = measure?.clips && typeof measure.clips === "object" ? measure.clips : {};
  for (const [clipId, info] of Object.entries(clips)) {
    const ov = info?.overflow;
    if (ov && (Number(ov.width) > 0.5 || Number(ov.top) > 0.5 || Number(ov.bottom) > 0.5)) {
      overflows.push({
        clipId,
        width: Number(ov.width) || 0,
        top: Number(ov.top) || 0,
        bottom: Number(ov.bottom) || 0,
      });
    }
  }
  return { ok: overflows.length === 0, validate, measure, overflows };
}

/**
 * Word-wrap text into explicit lines using conservative character estimate before CoreText `measure`.
 * @param {string} text
 * @param {number} maxCharsPerLine
 * @param {number} maxLines
 */
function wrapTextLines(text, maxCharsPerLine, maxLines) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  /** @type {string[]} */
  const lines = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxCharsPerLine || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    // Keep all text so CoreText `measure` can detect genuine overflow rather than silently dropping words.
    const head = lines.slice(0, maxLines - 1);
    head.push(lines.slice(maxLines - 1).join(" "));
    return head.join("\n");
  }
  return lines.join("\n");
}

/**
 * Measure first-pass loudnorm parameters for deterministic 2-pass linear mastering (-16 LUFS).
 * @param {string} inputPath
 */
function measureLoudnorm(inputPath) {
  const res = spawnSync(
    "ffmpeg",
    [
      "-nostdin", "-hide_banner", "-v", "info",
      "-i", inputPath,
      "-vn",
      "-af", "loudnorm=I=-16:TP=-1.8:LRA=11:print_format=json",
      "-f", "null", "-",
    ],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, stdio: ["ignore", "ignore", "pipe"] },
  );
  const stderr = res.stderr ?? "";
  const start = stderr.lastIndexOf("{");
  const end = stderr.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(stderr.slice(start, end + 1));
    if (typeof parsed.input_i === "string" && typeof parsed.input_tp === "string") return parsed;
  } catch { /* fall back */ }
  return null;
}

/**
 * Check if a media file has an audio stream.
 * @param {string} mediaPath
 */
function hasAudioStream(mediaPath) {
  const res = spawnSync(
    "ffprobe",
    ["-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type", "-of", "csv=p=0", mediaPath],
    { encoding: "utf8" },
  );
  return res.status === 0 && (res.stdout || "").trim().length > 0;
}

/**
 * Probe the native video frame rate as a positive finite number within Bloodshot QA's supported range (1..480 FPS).
 * Throws instead of silently falling back to an incorrect rate that would corrupt WCAG flash windows.
 * @param {string} videoPath
 */
function probeVideoFps(videoPath) {
  const res = spawnSync(
    "ffprobe",
    ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate,avg_frame_rate", "-of", "json", videoPath],
    { encoding: "utf8" },
  );
  if (res.status !== 0) {
    throw new Error(`No se pudo determinar el FPS nativo de ${videoPath} para Bloodshot QA`);
  }
  let parsed;
  try {
    parsed = JSON.parse(res.stdout || "{}");
  } catch {
    throw new Error(`Respuesta inválida de ffprobe al leer el FPS nativo de ${videoPath}`);
  }
  const stream = parsed?.streams?.[0];
  for (const raw of [stream?.r_frame_rate, stream?.avg_frame_rate]) {
    if (typeof raw !== "string") continue;
    const parts = raw.trim().split("/");
    const num = Number(parts[0]);
    const den = parts.length === 2 ? Number(parts[1]) : 1;
    if (Number.isFinite(num) && Number.isFinite(den) && num > 0 && den > 0) {
      const fps = num / den;
      if (fps < 1 || fps > 480) {
        throw new Error(`FPS nativo fuera del rango soportado por Bloodshot QA (1..480 FPS): ${fps.toFixed(3)} en ${videoPath}`);
      }
      return Math.round(fps * 1000) / 1000;
    }
  }
  throw new Error(`No se encontró un FPS nativo válido en ${videoPath}`);
}

/**
 * Resolve a path through symlinks when possible (or its parent directory when the file does not exist yet).
 * @param {string} targetPath
 */
function canonicalPathForAliasCheck(targetPath) {
  const abs = path.resolve(targetPath);
  if (existsSync(abs)) {
    try { return realpathSync(abs); } catch { return abs; }
  }
  const dir = path.dirname(abs);
  if (existsSync(dir)) {
    try { return path.join(realpathSync(dir), path.basename(abs)); } catch { return abs; }
  }
  return abs;
}

/**
 * Reject `--output` when it aliases any input file (by path, symlink, case-insensitive macOS path, or inode).
 * @param {string} outputPath
 * @param {Array<{ label: string, filePath: string | null | undefined }>} inputs
 */
function assertOutputDistinctFromInputs(outputPath, inputs) {
  const outCanon = canonicalPathForAliasCheck(outputPath);
  const outNorm = process.platform === "darwin" || process.platform === "win32" ? outCanon.toLowerCase() : outCanon;
  let outStat = null;
  if (existsSync(outputPath)) {
    try { outStat = statSync(outputPath); } catch { /* noop */ }
  }
  for (const { label, filePath } of inputs) {
    if (!filePath) continue;
    const inCanon = canonicalPathForAliasCheck(filePath);
    const inNorm = process.platform === "darwin" || process.platform === "win32" ? inCanon.toLowerCase() : inCanon;
    if (outNorm === inNorm) {
      throw new Error(`La ruta de salida (${outputPath}) coincide con la entrada ${label} (${filePath}); usa un archivo de salida distinto para no sobrescribir el original`);
    }
    if (outStat && existsSync(filePath)) {
      try {
        const inStat = statSync(filePath);
        if (inStat.dev === outStat.dev && inStat.ino === outStat.ino) {
          throw new Error(`La ruta de salida (${outputPath}) apunta al mismo archivo que ${label} (${filePath}); usa un archivo de salida distinto`);
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes("apunta al mismo archivo")) throw err;
      }
    }
  }
}

/**
 * Atomically publish a staged output file to `destPath` without touching `destPath` until complete.
 * @param {string} stagedPath
 * @param {string} destPath
 */
function publishStagedFile(stagedPath, destPath) {
  const destDir = path.dirname(destPath);
  mkdirSync(destDir, { recursive: true });
  const tmpDest = path.join(destDir, `.ds-publish-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.tmp`);
  try {
    copyFileSync(stagedPath, tmpDest);
    renameSync(tmpDest, destPath);
  } catch (error) {
    rmSync(tmpDest, { force: true });
    throw error;
  }
}

/**
 * Collect all existing file media inputs referenced by a Bloodshot JSON project (including nested
 * comps, `exr_sequence.files`, `manifest`, `camera`, `stream_plate.blend`, custom fonts, etc.),
 * resolving relative paths from the project's canonical `realpath` directory just like Bloodshot.
 * @param {string} projectPath
 * @param {Set<string>} [visited]
 * @returns {string[]}
 */
function collectProjectMediaFiles(projectPath, visited = new Set()) {
  const rawAbs = path.resolve(projectPath);
  let absProject = rawAbs;
  try { absProject = realpathSync(rawAbs); } catch { /* keep rawAbs */ }
  if (visited.has(absProject)) return [];
  visited.add(absProject);
  try {
    const parsed = JSON.parse(readFileSync(absProject, "utf8"));
    const media = parsed?.media;
    if (!media || typeof media !== "object" || Array.isArray(media)) return [];
    const baseDir = path.dirname(absProject);
    /** @type {string[]} */
    const out = [];
    /** @param {string} rawPath */
    const resolveExisting = (rawPath) => {
      const trimmed = rawPath.trim();
      if (!trimmed) return null;
      const candidate = path.isAbsolute(trimmed) ? trimmed : path.resolve(baseDir, trimmed);
      if (existsSync(candidate)) {
        try { return realpathSync(candidate); } catch { return candidate; }
      }
      const fromCwd = path.resolve(trimmed);
      if (existsSync(fromCwd)) {
        try { return realpathSync(fromCwd); } catch { return fromCwd; }
      }
      return null;
    };
    /** @param {unknown} node @param {boolean} isCompPath */
    const walkStrings = (node, isCompPath) => {
      if (typeof node === "string") {
        const resolved = resolveExisting(node);
        if (resolved) {
          out.push(resolved);
          if (isCompPath) out.push(...collectProjectMediaFiles(resolved, visited));
        }
        return;
      }
      if (Array.isArray(node)) {
        for (const item of node) walkStrings(item, false);
        return;
      }
      if (node && typeof node === "object") {
        const rec = /** @type {Record<string, unknown>} */ (node);
        const isComp = rec.type === "comp";
        for (const [k, v] of Object.entries(rec)) {
          if (k === "type") continue;
          walkStrings(v, isComp && k === "path");
        }
      }
    };
    for (const val of Object.values(media)) {
      walkStrings(val, false);
    }
    return [...new Set(out)];
  } catch {
    return [];
  }
}

/**
 * Render an animated editorial role/chapter card clip using Bloodshot Metal GPU.
 * Automatically shrinks headline size if CoreText `measure` detects overflow.
 * @param {{
 *   spec: import("./video-tour-schema.mjs").NormalizedTourSpec,
 *   chapter: import("./video-tour-schema.mjs").TourChapter,
 *   index: number,
 *   total: number,
 *   workDir: string,
 *   home?: string,
 * }} opts
 */
export function renderBloodshotChapterCard(opts) {
  const { spec, chapter, index, total, workDir, home = homedir() } = opts;
  const runtime = detectBloodshotRuntime(home);
  if (!runtime.available || !runtime.projectRenderReady) {
    throw new Error(runtime.reason ?? "Bloodshot no está listo para renderizar tarjetas");
  }

  mkdirSync(workDir, { recursive: true });
  const w = spec.app.width;
  const h = spec.app.height;
  const fps = spec.app.fps;
  const frames = Math.max(24, Math.round(CARD_DURATION_SEC * fps));
  const bgColor = normalizeHexColor(spec.app.bgColor, "#FAF8F2");
  const inkColor = normalizeHexColor(spec.app.inkColor, "#16202A");
  const accentColor = normalizeHexColor(spec.app.accentColor, "#1D4ED8");

  const padX = toEven(Math.max(56, Math.round(w * 0.06)));
  const contentW = toEven(w - padX * 2);
  const stepLabel = `CAPÍTULO ${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const roleLabel = `VISTA: ${chapter.role.toUpperCase()}`;
  const appLabel = spec.app.name.toUpperCase();
  const footLeft = spec.app.tagline || "Recorrido de producto";
  const footRight = spec.app.audience === "general" && (chapter.surface === "bloodshot" || chapter.surface === "clip")
    ? "PRESENTACIÓN"
    : chapter.surface.toUpperCase();

  const projectPath = path.join(workDir, `card-${chapter.id}.bloodshot.json`);
  const rawMp4 = path.join(workDir, `card-${chapter.id}-bs.mp4`);
  const mp4Path = path.join(workDir, `card-${chapter.id}.mp4`);

  const titleSizes = [60, 52, 44, 38, 32];
  let fitted = false;
  let lastOverflows = /** @type {TextOverflowFinding[]} */ ([]);

  for (const titleSize of titleSizes) {
    const approxChars = Math.max(16, Math.floor(contentW / (titleSize * 0.56)));
    const wrappedTitle = wrapTextLines(chapter.title, approxChars, 3);
    const pillWidth = toEven(Math.min(contentW, Math.max(240, Math.round(roleLabel.length * 14 + 64))));
    const topY = toEven(Math.round(h * 0.08));
    const pillY = toEven(Math.round(h * 0.30));
    const titleY = toEven(pillY + 72);
    const titleH = toEven(Math.round(h * 0.30));
    const ruleY = toEven(titleY + titleH + 14);
    const footLineY = toEven(Math.round(h * 0.86));
    const footTextY = toEven(footLineY + 18);

    const project = {
      version: 1,
      rate: String(fps),
      size: [w, h],
      media: {
        bg: { type: "solid", color: bgColor },
        left_bar: { type: "solid", color: accentColor, radius: 3 },
        top_left: { type: "text", text: appLabel, size: 18, color: withHexAlpha(inkColor, "AA"), weight: "semibold", align: "left" },
        top_right: { type: "text", text: stepLabel, size: 18, color: withHexAlpha(inkColor, "AA"), weight: "semibold", align: "right" },
        pill_bg: { type: "solid", color: withHexAlpha(accentColor, "1E"), radius: 22 },
        pill_txt: { type: "text", text: roleLabel, size: 19, color: accentColor, weight: "bold", align: "left" },
        title_txt: { type: "text", text: wrappedTitle, size: titleSize, color: inkColor, weight: "bold", align: "left" },
        accent_rule: { type: "solid", color: accentColor, radius: 3 },
        foot_line: { type: "solid", color: withHexAlpha(inkColor, "22") },
        foot_left: { type: "text", text: footLeft, size: 18, color: withHexAlpha(inkColor, "99"), weight: "regular", align: "left" },
        foot_right: { type: "text", text: footRight, size: 18, color: withHexAlpha(inkColor, "99"), weight: "semibold", align: "right" },
      },
      clips: [
        { id: "bg", track: 0, src: "bg", at: 0, in: 0, duration: frames },
        {
          id: "left_bar",
          track: 1,
          src: "left_bar",
          at: 0,
          in: 0,
          duration: frames,
          rect: [0, 0, 8, h],
          transform: {
            scale_y: [
              { at: 0, value: 0.08, ease: "bezier", bezier: [0.16, 1, 0.3, 1] },
              { at: Math.min(18, Math.floor(frames * 0.35)), value: 1 },
            ],
            anchor_x: 4,
            anchor_y: 0,
          },
        },
        {
          id: "top_left",
          track: 2,
          src: "top_left",
          at: 0,
          in: 0,
          duration: frames,
          rect: [padX, topY, toEven(contentW * 0.65), 32],
          transform: {
            opacity: [{ at: 0, value: 0, ease: "smooth" }, { at: 10, value: 1 }],
          },
        },
        {
          id: "top_right",
          track: 3,
          src: "top_right",
          at: 0,
          in: 0,
          duration: frames,
          rect: [toEven(padX + contentW * 0.65), topY, toEven(contentW * 0.35), 32],
          transform: {
            opacity: [{ at: 0, value: 0, ease: "smooth" }, { at: 10, value: 1 }],
          },
        },
        {
          id: "pill_bg",
          track: 4,
          src: "pill_bg",
          at: 0,
          in: 0,
          duration: frames,
          rect: [padX, pillY, pillWidth, 44],
          transform: {
            ty: [
              { at: 0, value: 18, ease: "bezier", bezier: [0.16, 1, 0.3, 1] },
              { at: 14, value: 0 },
            ],
            opacity: [{ at: 0, value: 0, ease: "smooth" }, { at: 10, value: 1 }],
          },
        },
        {
          id: "pill_txt",
          track: 5,
          src: "pill_txt",
          at: 0,
          in: 0,
          duration: frames,
          rect: [toEven(padX + 22), toEven(pillY + 8), toEven(pillWidth - 44), 30],
          transform: {
            ty: [
              { at: 0, value: 18, ease: "bezier", bezier: [0.16, 1, 0.3, 1] },
              { at: 14, value: 0 },
            ],
            opacity: [{ at: 0, value: 0, ease: "smooth" }, { at: 10, value: 1 }],
          },
        },
        {
          id: "title_txt",
          track: 6,
          src: "title_txt",
          at: 0,
          in: 0,
          duration: frames,
          rect: [padX, titleY, contentW, titleH],
          transform: {
            ty: [
              { at: 3, value: 26, ease: "bezier", bezier: [0.16, 1, 0.3, 1] },
              { at: 19, value: 0 },
            ],
            opacity: [{ at: 3, value: 0, ease: "smooth" }, { at: 15, value: 1 }],
          },
        },
        {
          id: "accent_rule",
          track: 7,
          src: "accent_rule",
          at: 0,
          in: 0,
          duration: frames,
          rect: [padX, ruleY, 132, 6],
          transform: {
            scale_x: [
              { at: 4, value: 0.06, ease: "bezier", bezier: [0.16, 1, 0.3, 1] },
              { at: Math.max(12, frames - 4), value: 1 },
            ],
            anchor_x: padX,
            anchor_y: ruleY + 3,
          },
        },
        {
          id: "foot_line",
          track: 8,
          src: "foot_line",
          at: 0,
          in: 0,
          duration: frames,
          rect: [padX, footLineY, contentW, 2],
        },
        {
          id: "foot_left",
          track: 9,
          src: "foot_left",
          at: 0,
          in: 0,
          duration: frames,
          rect: [padX, footTextY, toEven(contentW * 0.72), 32],
          transform: {
            opacity: [{ at: 4, value: 0, ease: "smooth" }, { at: 16, value: 1 }],
          },
        },
        {
          id: "foot_right",
          track: 10,
          src: "foot_right",
          at: 0,
          in: 0,
          duration: frames,
          rect: [toEven(padX + contentW * 0.72), footTextY, toEven(contentW * 0.28), 32],
          transform: {
            opacity: [{ at: 4, value: 0, ease: "smooth" }, { at: 16, value: 1 }],
          },
        },
      ],
    };

    writeFileSync(projectPath, `${JSON.stringify(project, null, 2)}\n`, "utf8");
    const check = validateAndMeasureBloodshotProject(projectPath, runtime);
    if (check.ok) {
      fitted = true;
      break;
    }
    lastOverflows = check.overflows;
  }

  if (!fitted) {
    const summary = lastOverflows.map((o) => `${o.clipId}(w=${o.width},b=${o.bottom})`).join(", ");
    throw new Error(`Tarjeta Bloodshot del capítulo «${chapter.id}» desborda texto tras auto-ajuste: ${summary}`);
  }

  runBloodshotJson(runtime, ["project", "render", projectPath, "-o", rawMp4]);

  // Normalize to libx264 with identical timebase/profile as captured chapters so FFmpeg concat
  // never suffers H.264 timebase mismatch (VideoToolbox 1/19200 vs libx264 1/15360).
  const cardDur = probeDurationSec(rawMp4) || CARD_DURATION_SEC;
  execFileSync(
    "ffmpeg",
    [
      "-nostdin", "-y", "-v", "error",
      "-i", rawMp4,
      "-f", "lavfi", "-t", cardDur.toFixed(3), "-i", "anullsrc=r=48000:cl=mono",
      "-vf", `fps=${fps},scale=${w}:${h},format=yuv420p`,
      "-map", "0:v:0", "-map", "1:a:0",
      "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-r", String(fps), "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "192k", "-ac", "1", "-ar", "48000",
      "-t", cardDur.toFixed(3),
      "-movflags", "+faststart",
      mp4Path,
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  rmSync(rawMp4, { force: true });
  rmSync(projectPath, { force: true });
  return { path: mp4Path, durationSec: probeDurationSec(mp4Path), engine: /** @type {"bloodshot"} */ ("bloodshot") };
}

/**
 * Parse repeatable `--set key=value` pairs against an explicit allowlist.
 * @param {string[]} pairs
 * @param {Set<string>} allowedKeys
 * @returns {Record<string, string>}
 */
export function parseSetOverrides(pairs, allowedKeys) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const raw of pairs) {
    const eq = raw.indexOf("=");
    if (eq <= 0) throw new Error(`Parámetro --set inválido («${raw}»); usa formato clave=valor`);
    const key = raw.slice(0, eq).trim();
    const value = raw.slice(eq + 1);
    if (!allowedKeys.has(key)) {
      throw new Error(`Parámetro --set no soportado: «${key}» (permitidos: ${[...allowedKeys].join(", ")})`);
    }
    out[key] = value;
  }
  return out;
}

/**
 * Render a 9:16 Marketing MX reel in Bloodshot wrapping a real recorded app clip with enforced
 * Reels/TikTok mobile safe zones (>=240px top, >=380px bottom, >=140px right), `Datos de demostración`
 * chip, `--set` parameter variants, 2-pass linear -16 LUFS audio mastering, contact sheet, and `video-check --strict`.
 * @param {{
 *   clipPath: string,
 *   outputPath: string,
 *   hook: string,
 *   price?: string,
 *   cta?: string,
 *   brand?: string,
 *   badge?: string,
 *   audioPath?: string,
 *   bgColor?: string,
 *   inkColor?: string,
 *   accentColor?: string,
 *   fps?: 30 | 60,
 *   durationSec?: number,
 *   clipFit?: "contain" | "cover",
 *   sheetPath?: string,
 *   allowSilent?: boolean,
 *   skipStrict?: boolean,
 *   home?: string,
 * }} opts
 */
export function renderBloodshotMarketingReel(opts) {
  const home = opts.home ?? homedir();
  const runtime = detectBloodshotRuntime(home);
  if (!runtime.available || !runtime.projectRenderReady) {
    throw new Error(runtime.reason ?? "Bloodshot no está instalado o configurado para renderizar reels");
  }

  const clipAbs = path.resolve(opts.clipPath);
  if (!existsSync(clipAbs)) {
    throw new Error(`No existe el clip real de entrada: ${clipAbs}`);
  }
  const audioAbs = opts.audioPath ? path.resolve(opts.audioPath) : null;
  if (audioAbs && !existsSync(audioAbs)) {
    throw new Error(`No existe el archivo de audio: ${audioAbs}`);
  }

  const hook = opts.hook.trim();
  if (!hook) throw new Error("El texto --hook es obligatorio y no puede estar vacío");
  const price = (opts.price ?? "").trim();
  const cta = (opts.cta ?? "Pruébalo hoy").trim();
  const brand = (opts.brand ?? "Producto").trim();
  const badge = (opts.badge ?? "Datos de demostración").trim();
  const bgColor = normalizeHexColor(opts.bgColor ?? "#162238", "#162238");
  const inkColor = normalizeHexColor(opts.inkColor ?? "#F8FAFC", "#F8FAFC");
  const accentColor = normalizeHexColor(opts.accentColor ?? "#38BDF8", "#38BDF8");
  const fps = opts.fps === 60 ? 60 : 30;
  const clipFit = opts.clipFit === "cover" ? "cover" : "contain";

  const clipDur = probeDurationSec(clipAbs);
  const audioDur = audioAbs ? probeDurationSec(audioAbs) : 0;
  const targetDur = opts.durationSec
    ? Math.max(1.5, Math.min(60, opts.durationSec))
    : Math.max(2.5, Math.min(30, Math.max(clipDur, audioDur + 0.35)));
  const frames = Math.max(30, Math.round(targetDur * fps));

  const outputAbs = path.resolve(opts.outputPath);
  const sheetAbs = opts.sheetPath ? path.resolve(opts.sheetPath) : null;
  const reelInputs = [
    { label: "--clip", filePath: clipAbs },
    { label: "--audio", filePath: audioAbs },
  ];
  assertOutputDistinctFromInputs(outputAbs, reelInputs);
  if (sheetAbs) {
    assertOutputDistinctFromInputs(sheetAbs, [...reelInputs, { label: "--output", filePath: outputAbs }]);
  }
  const workDir = mkdtempSync(path.join(tmpdir(), "ds-bloodshot-reel-"));

  try {
  // Prepare clip padded cleanly to targetDur at exact CFR so Bloodshot plate never runs short.
  const preparedClip = path.join(workDir, "plate-prepared.mp4");
  const tailPad = Math.max(0, targetDur - clipDur + 0.3);
  execFileSync(
    "ffmpeg",
    [
      "-nostdin", "-y", "-v", "error",
      "-i", clipAbs,
      "-vf", `fps=${fps},tpad=stop_mode=clone:stop_duration=${tailPad.toFixed(3)},trim=duration=${targetDur.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p`,
      "-an",
      "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-r", String(fps), "-pix_fmt", "yuv420p",
      "-t", targetDur.toFixed(3),
      "-movflags", "+faststart",
      preparedClip,
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  // Enforce Reels/TikTok 9:16 mobile safe zones:
  // x in [48, 940] (width <= 892, leaving >= 140px right), y in [240, 1540] (leaving >= 240px top, >= 380px bottom).
  const safeX = REEL_SAFE_ZONE.minX;
  const safeW = toEven(REEL_SAFE_ZONE.maxRight - REEL_SAFE_ZONE.minX); // 892 px
  const topRowY = REEL_SAFE_ZONE.minY; // 240 px
  const hookY = 304;
  const hookH = 196;
  const stageY = 516;
  const stageH = 776;
  const footerY = 1316;
  const footerH = 224; // 1316 + 224 = 1540 === REEL_SAFE_ZONE.maxBottom

  /** @param {[number, number, number, number]} rect @param {string} name */
  const assertSafeRect = (rect, name) => {
    const [x, y, rw, rh] = rect;
    if (x < REEL_SAFE_ZONE.minX || y < REEL_SAFE_ZONE.minY || x + rw > REEL_SAFE_ZONE.maxRight || y + rh > REEL_SAFE_ZONE.maxBottom) {
      throw new Error(`Zona segura 9:16 violada en «${name}»: rect=[${rect.join(",")}] fuera de x=[${REEL_SAFE_ZONE.minX},${REEL_SAFE_ZONE.maxRight}], y=[${REEL_SAFE_ZONE.minY},${REEL_SAFE_ZONE.maxBottom}]`);
    }
  };

  const projectPath = path.join(workDir, "reel.bloodshot.json");
  const rawVideoMp4 = path.join(workDir, "reel-raw.mp4");

  const hookSizes = [54, 48, 42, 36, 30];
  const ctaSizes = [32, 28, 24];
  let fitted = false;
  let lastOverflows = /** @type {TextOverflowFinding[]} */ ([]);
  let selectedMetrics = null;

  for (const hookSize of hookSizes) {
    const hookChars = Math.max(14, Math.floor(safeW / (hookSize * 0.56)));
    const wrappedHook = wrapTextLines(hook, hookChars, 3);

    for (const ctaSize of ctaSizes) {
      const ctaChars = Math.max(14, Math.floor((safeW - 48) / (ctaSize * 0.56)));
      const wrappedCta = wrapTextLines(cta, ctaChars, 2);

      const badgeW = toEven(Math.min(Math.floor(safeW * 0.52), Math.max(250, Math.round(badge.length * 12.5 + 48))));
      const brandW = toEven(safeW - badgeW - 16);
      const badgeRect = /** @type {[number, number, number, number]} */ ([toEven(safeX + safeW - badgeW), topRowY, badgeW, 44]);
      const badgeTxtRect = /** @type {[number, number, number, number]} */ ([toEven(badgeRect[0] + 18), toEven(topRowY + 9), toEven(badgeW - 36), 28]);
      const brandRect = /** @type {[number, number, number, number]} */ ([safeX, toEven(topRowY + 8), brandW, 32]);
      const hookRect = /** @type {[number, number, number, number]} */ ([safeX, hookY, safeW, hookH]);
      const stageFrameRect = /** @type {[number, number, number, number]} */ ([safeX, stageY, safeW, stageH]);
      const plateRect = /** @type {[number, number, number, number]} */ ([toEven(safeX + 14), toEven(stageY + 14), toEven(safeW - 28), toEven(stageH - 28)]);

      const pricePillH = price ? 64 : 0;
      const priceRect = /** @type {[number, number, number, number]} */ ([safeX, footerY, safeW, Math.max(2, pricePillH)]);
      const priceTxtRect = /** @type {[number, number, number, number]} */ ([toEven(safeX + 24), toEven(footerY + 14), toEven(safeW - 48), 38]);
      const ctaBgY = price ? toEven(footerY + pricePillH + 16) : toEven(footerY + 24);
      const ctaBgH = toEven(REEL_SAFE_ZONE.maxBottom - ctaBgY);
      const ctaBgRect = /** @type {[number, number, number, number]} */ ([safeX, ctaBgY, safeW, ctaBgH]);
      const ctaTxtRect = /** @type {[number, number, number, number]} */ ([toEven(safeX + 24), toEven(ctaBgY + 16), toEven(safeW - 48), toEven(ctaBgH - 32)]);

      assertSafeRect(badgeRect, "badge_bg");
      assertSafeRect(brandRect, "brand_txt");
      assertSafeRect(hookRect, "hook_txt");
      assertSafeRect(stageFrameRect, "stage_frame");
      if (price) assertSafeRect(priceRect, "price_bg");
      assertSafeRect(ctaBgRect, "cta_bg");

      /** @type {Record<string, any>} */
      const media = {
        bg: { type: "solid", color: bgColor },
        bg_glow: { type: "gradient", from: withHexAlpha(accentColor, "38"), to: withHexAlpha(bgColor, "00"), angle: 90 },
        brand_txt: { type: "text", text: brand.toUpperCase(), size: 22, color: accentColor, weight: "bold", align: "left" },
        badge_bg: { type: "solid", color: withHexAlpha(inkColor, "1A"), radius: 22 },
        badge_txt: { type: "text", text: badge, size: 18, color: inkColor, weight: "semibold", align: "center" },
        hook_txt: { type: "text", text: wrappedHook, size: hookSize, color: inkColor, weight: "bold", align: "left" },
        stage_frame: { type: "solid", color: withHexAlpha(inkColor, "14"), radius: 28 },
        progress_bar: { type: "solid", color: accentColor, radius: 2 },
        app_plate: preparedClip,
        cta_bg: { type: "solid", color: accentColor, radius: 22 },
        cta_txt: { type: "text", text: wrappedCta, size: ctaSize, color: "#0B1120", weight: "bold", align: "center" },
      };
      if (price) {
        media.price_bg = { type: "solid", color: withHexAlpha(accentColor, "24"), radius: 18 };
        media.price_txt = { type: "text", text: price, size: 30, color: inkColor, weight: "bold", align: "center" };
      }

      /** @type {Array<Record<string, any>>} */
      const clips = [
        { id: "bg", track: 0, src: "bg", at: 0, in: 0, duration: frames },
        {
          id: "bg_glow", track: 1, src: "bg_glow", at: 0, in: 0, duration: frames,
          rect: [0, 0, REEL_SAFE_ZONE.width, REEL_SAFE_ZONE.height],
          transform: {
            ty: [
              { at: 0, value: -80, ease: "smooth" },
              { at: Math.max(20, Math.floor(frames / 2)), value: 160, ease: "smooth" },
              { at: Math.max(24, frames - 1), value: -40 },
            ],
            scale_y: [
              { at: 0, value: 1.15, ease: "smooth" },
              { at: Math.max(24, frames - 1), value: 1.32 },
            ],
          },
        },
        {
          id: "brand_txt", track: 2, src: "brand_txt", at: 0, in: 0, duration: frames, rect: brandRect,
          transform: { opacity: [{ at: 0, value: 0.7, ease: "smooth" }, { at: 8, value: 1 }] },
        },
        {
          id: "badge_bg", track: 3, src: "badge_bg", at: 0, in: 0, duration: frames, rect: badgeRect,
          transform: { opacity: [{ at: 0, value: 0.7, ease: "smooth" }, { at: 8, value: 1 }] },
        },
        {
          id: "badge_txt", track: 4, src: "badge_txt", at: 0, in: 0, duration: frames, rect: badgeTxtRect,
          transform: { opacity: [{ at: 0, value: 0.7, ease: "smooth" }, { at: 8, value: 1 }] },
        },
        {
          id: "hook_txt", track: 5, src: "hook_txt", at: 0, in: 0, duration: frames, rect: hookRect,
          transform: {
            ty: [{ at: 0, value: 22, ease: "bezier", bezier: [0.16, 1, 0.3, 1] }, { at: 14, value: 0 }],
            opacity: [{ at: 0, value: 0.35, ease: "smooth" }, { at: 10, value: 1 }],
          },
        },
        {
          id: "stage_frame", track: 6, src: "stage_frame", at: 0, in: 0, duration: frames, rect: stageFrameRect,
          transform: {
            scale_x: [{ at: 0, value: 0.97, ease: "bezier", bezier: [0.16, 1, 0.3, 1] }, { at: 16, value: 1 }],
            scale_y: [{ at: 0, value: 0.97, ease: "bezier", bezier: [0.16, 1, 0.3, 1] }, { at: 16, value: 1 }],
            opacity: [{ at: 0, value: 0.85, ease: "smooth" }, { at: 10, value: 1 }],
          },
        },
        {
          id: "app_plate", track: 7, src: "app_plate", at: 0, in: 0, duration: frames,
          rect: plateRect, fit: clipFit, fit_align: [0.5, 0.5], audio: false,
          transform: {
            scale_x: [
              { at: 0, value: 0.97, ease: "bezier", bezier: [0.16, 1, 0.3, 1] },
              { at: 16, value: 1, ease: "linear" },
              { at: Math.max(20, frames - 1), value: 1.035 },
            ],
            scale_y: [
              { at: 0, value: 0.97, ease: "bezier", bezier: [0.16, 1, 0.3, 1] },
              { at: 16, value: 1, ease: "linear" },
              { at: Math.max(20, frames - 1), value: 1.035 },
            ],
            opacity: [{ at: 0, value: 0.85, ease: "smooth" }, { at: 10, value: 1 }],
          },
        },
        {
          id: "progress_bar", track: 8, src: "progress_bar", at: 0, in: 0, duration: frames,
          rect: [toEven(safeX + 24), toEven(stageY + stageH - 10), toEven(safeW - 48), 4],
          transform: {
            scale_x: [
              { at: 0, value: 0.02, ease: "linear" },
              { at: Math.max(10, frames - 1), value: 1 },
            ],
            anchor_x: toEven(safeX + 24),
            anchor_y: toEven(stageY + stageH - 8),
          },
        },
      ];

      let nextTrack = 9;
      if (price) {
        clips.push(
          {
            id: "price_bg", track: nextTrack++, src: "price_bg", at: 0, in: 0, duration: frames, rect: priceRect,
            transform: {
              ty: [{ at: 8, value: 20, ease: "bezier", bezier: [0.16, 1, 0.3, 1] }, { at: 22, value: 0 }],
              opacity: [{ at: 8, value: 0, ease: "smooth" }, { at: 18, value: 1 }],
            },
          },
          {
            id: "price_txt", track: nextTrack++, src: "price_txt", at: 0, in: 0, duration: frames, rect: priceTxtRect,
            transform: {
              ty: [{ at: 8, value: 20, ease: "bezier", bezier: [0.16, 1, 0.3, 1] }, { at: 22, value: 0 }],
              opacity: [{ at: 8, value: 0, ease: "smooth" }, { at: 18, value: 1 }],
            },
          },
        );
      }

      clips.push(
        {
          id: "cta_bg", track: nextTrack++, src: "cta_bg", at: 0, in: 0, duration: frames, rect: ctaBgRect,
          transform: {
            ty: [{ at: 10, value: 22, ease: "bezier", bezier: [0.16, 1, 0.3, 1] }, { at: 24, value: 0 }],
            opacity: [{ at: 10, value: 0, ease: "smooth" }, { at: 20, value: 1 }],
          },
        },
        {
          id: "cta_txt", track: nextTrack++, src: "cta_txt", at: 0, in: 0, duration: frames, rect: ctaTxtRect,
          transform: {
            ty: [{ at: 10, value: 22, ease: "bezier", bezier: [0.16, 1, 0.3, 1] }, { at: 24, value: 0 }],
            opacity: [{ at: 10, value: 0, ease: "smooth" }, { at: 20, value: 1 }],
          },
        },
      );

      const project = {
        version: 1,
        rate: String(fps),
        size: [REEL_SAFE_ZONE.width, REEL_SAFE_ZONE.height],
        media,
        clips,
      };
      writeFileSync(projectPath, `${JSON.stringify(project, null, 2)}\n`, "utf8");
      const check = validateAndMeasureBloodshotProject(projectPath, runtime);
      if (check.ok) {
        fitted = true;
        selectedMetrics = { hookSize, ctaSize, preflight: check.validate?.preflight ?? null };
        break;
      }
      lastOverflows = check.overflows;
    }
    if (fitted) break;
  }

  if (!fitted) {
    const summary = lastOverflows.map((o) => `${o.clipId}(w=${o.width.toFixed(1)},top=${o.top.toFixed(1)},bot=${o.bottom.toFixed(1)})`).join(", ");
    throw new Error(`El texto del reel 9:16 desborda la zona segura tras auto-ajuste (reduce copy o divide líneas): ${summary}`);
  }

  const renderInfo = runBloodshotJson(runtime, ["project", "render", projectPath, "-o", rawVideoMp4]);
  const actualVideoDur = probeDurationSec(rawVideoMp4) || targetDur;
  const stagedMp4 = path.join(workDir, "reel-staged.mp4");
  finalizeBloodshotMp4({
    rawVideoMp4,
    outputAbs: stagedMp4,
    audioSource: audioAbs ?? (hasAudioStream(clipAbs) ? clipAbs : null),
    targetDur: actualVideoDur,
    allowSilent: Boolean(opts.allowSilent),
  });

  const label = `${brand} — Reel 9:16`;
  const check = checkVideo(stagedMp4, {
    label,
    allowSilent: Boolean(opts.allowSilent),
    strict: !opts.skipStrict,
    expectFps: fps,
  });

  let sheetInfo = null;
  if (check.ok) {
    publishStagedFile(stagedMp4, outputAbs);
    check.path = outputAbs;
    check.markdownEmbed = `![${label}](${outputAbs})`;
    if (opts.sheetPath) {
      sheetInfo = generateBloodshotContactSheet({
        videoPath: outputAbs,
        outPath: opts.sheetPath,
        count: 6,
        cols: 3,
        home,
      });
    }
  } else if (opts.sheetPath) {
    sheetInfo = generateBloodshotContactSheet({
      videoPath: stagedMp4,
      outPath: opts.sheetPath,
      count: 6,
      cols: 3,
      home,
    });
  }

  return {
    ok: check.ok,
    operation: "video-bloodshot:reel",
    engine: "bloodshot",
    bloodshotVersion: runtime.version,
    outputPath: check.ok ? outputAbs : null,
    durationSec: probeDurationSec(check.ok ? outputAbs : stagedMp4),
    render: renderInfo,
    fit: selectedMetrics,
    safeZone: REEL_SAFE_ZONE,
    sheet: sheetInfo,
    videoCheck: check,
    markdownEmbed: check.markdownEmbed,
  };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

/**
 * Mux Bloodshot-rendered H.264 video with optional 2-pass linear -16 LUFS mastered AAC audio + faststart.
 * @param {{
 *   rawVideoMp4: string,
 *   outputAbs: string,
 *   audioSource: string | null,
 *   targetDur: number,
 *   allowSilent: boolean,
 * }} opts
 */
function finalizeBloodshotMp4(opts) {
  const { rawVideoMp4, outputAbs, audioSource, targetDur, allowSilent } = opts;
  if (audioSource) {
    const measured = measureLoudnorm(audioSource);
    const loudnorm = measured
      ? `loudnorm=I=-16:TP=-1.8:LRA=11:measured_I=${measured.input_i}:measured_LRA=${measured.input_lra}:measured_TP=${measured.input_tp}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true`
      : "loudnorm=I=-16:TP=-1.8:LRA=11";
    execFileSync(
      "ffmpeg",
      [
        "-nostdin", "-y", "-v", "error",
        "-i", rawVideoMp4,
        "-i", audioSource,
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "copy",
        "-af", `apad=whole_dur=${targetDur.toFixed(3)},atrim=duration=${targetDur.toFixed(3)},${loudnorm},aresample=48000`,
        "-c:a", "aac", "-b:a", "192k", "-ac", "1", "-ar", "48000",
        "-t", targetDur.toFixed(3),
        "-movflags", "+faststart",
        outputAbs,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    return;
  }

  if (!allowSilent) {
    throw new Error("Falta pista de audio (--audio <wav|mp3> con voz Gemini TTS o clip con audio); pasa --allow-silent solo para pruebas técnicas");
  }

  execFileSync(
    "ffmpeg",
    [
      "-nostdin", "-y", "-v", "error",
      "-i", rawVideoMp4,
      "-c:v", "copy",
      "-an",
      "-movflags", "+faststart",
      outputAbs,
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
}

/**
 * Render a `surface: "bloodshot"` chapter inside `video-tour` (either a Bloodshot JSON project
 * or a compiled `.blood` film with `--set` params), muxed cleanly with chapter Gemini TTS narration.
 * @param {{
 *   spec: import("./video-tour-schema.mjs").NormalizedTourSpec,
 *   chapter: import("./video-tour-schema.mjs").TourChapter,
 *   audio: import("./video-tour-tts.mjs").ChapterAudioResult,
 *   workDir: string,
 *   home?: string,
 * }} opts
 * @returns {import("./video-tour-capture.mjs").ChapterCaptureResult}
 */
export function renderBloodshotSurfaceChapter(opts) {
  const { spec, chapter, audio, workDir, home = homedir() } = opts;
  const runtime = detectBloodshotRuntime(home);
  if (!runtime.available || !runtime.projectRenderReady) {
    throw new Error(runtime.reason ?? `Capítulo Bloodshot «${chapter.id}» requiere Bloodshot instalado y configurado`);
  }

  mkdirSync(workDir, { recursive: true });
  const rawClip = path.join(workDir, `${chapter.id}-bs-src.mp4`);

  if (chapter.bloodshotProject) {
    if (!existsSync(chapter.bloodshotProject)) {
      throw new Error(`No existe bloodshotProject para capítulo «${chapter.id}»: ${chapter.bloodshotProject}`);
    }
    const validation = validateAndMeasureBloodshotProject(chapter.bloodshotProject, runtime);
    if (!validation.ok) {
      const summary = validation.overflows.map((o) => `${o.clipId}(w=${o.width},b=${o.bottom})`).join(", ");
      throw new Error(`bloodshotProject del capítulo «${chapter.id}» tiene desborde de texto: ${summary}`);
    }
    runBloodshotJson(runtime, ["project", "render", chapter.bloodshotProject, "-o", rawClip]);
  } else if (chapter.bloodshotFilm) {
    if (!runtime.wrapperPath || !runtime.runtimeRoot) {
      throw new Error(`Capítulo bloodshotFilm «${chapter.id}» requiere el checkout de Bloodshot en ~/.development-system/private/tools/bloodshot`);
    }
    const setArgs = [];
    if (chapter.params) {
      for (const [k, v] of Object.entries(chapter.params)) {
        setArgs.push("--set", `${k}=${String(v)}`);
      }
    }
    execFileSync(runtime.wrapperPath, ["verify", chapter.bloodshotFilm], {
      cwd: runtime.runtimeRoot,
      env: buildBloodshotEnv(runtime),
      stdio: ["ignore", "pipe", "pipe"],
    });
    execFileSync(runtime.wrapperPath, ["render", chapter.bloodshotFilm, rawClip, ...setArgs], {
      cwd: runtime.runtimeRoot,
      env: buildBloodshotEnv(runtime),
      stdio: ["ignore", "pipe", "pipe"],
    });
  } else {
    throw new Error(`Capítulo surface="bloodshot" «${chapter.id}» requiere bloodshotProject o bloodshotFilm`);
  }

  const clipDur = probeDurationSec(rawClip);
  const targetDur = Math.max(audio.durationSec + 0.35, clipDur);
  const chapterVideo = path.join(workDir, `${chapter.id}-raw.mp4`);
  const padColor = spec.app.bgColor.replace(/^#/, "0x");
  const tailPad = Math.max(0, targetDur - clipDur + 0.25);

  execFileSync(
    "ffmpeg",
    [
      "-nostdin", "-y", "-v", "error",
      "-i", rawClip,
      "-i", audio.wavPath,
      "-vf", `fps=${spec.app.fps},scale=${spec.app.width}:${spec.app.height}:flags=lanczos:force_original_aspect_ratio=decrease,pad=${spec.app.width}:${spec.app.height}:(ow-iw)/2:(oh-ih)/2:color=${padColor},tpad=stop_mode=clone:stop_duration=${tailPad.toFixed(3)},trim=duration=${targetDur.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p`,
      "-af", `apad=whole_dur=${targetDur.toFixed(3)},atrim=duration=${targetDur.toFixed(3)}`,
      "-map", "0:v:0", "-map", "1:a:0",
      "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-r", String(spec.app.fps), "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "192k", "-ac", "1", "-ar", "48000",
      "-t", targetDur.toFixed(3),
      "-movflags", "+faststart",
      chapterVideo,
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  rmSync(rawClip, { force: true });

  return {
    chapterId: chapter.id,
    videoPath: chapterVideo,
    audioPath: audio.wavPath,
    durationSec: probeDurationSec(chapterVideo),
    rawFrames: Math.round(targetDur * spec.app.fps),
    beats: audio.beats.map((b) => ({
      beatId: b.beatId,
      startSec: b.startSec,
      endSec: b.endSec,
      audioDurationSec: b.durationSec,
      assertionsPassed: [`bloodshot:${chapter.bloodshotFilm ?? path.basename(chapter.bloodshotProject ?? "project")}`],
    })),
  };
}

/**
 * Generate a labeled PNG contact sheet directly from an MP4 via `bloodshot sheet`.
 * @param {{ videoPath: string, outPath: string, count?: number, cols?: number, home?: string }} opts
 */
export function generateBloodshotContactSheet(opts) {
  const runtime = detectBloodshotRuntime(opts.home);
  const videoAbs = path.resolve(opts.videoPath);
  const outAbs = path.resolve(opts.outPath);
  if (!existsSync(videoAbs)) throw new Error(`No existe el video: ${videoAbs}`);
  assertOutputDistinctFromInputs(outAbs, [{ label: "<video.mp4>", filePath: videoAbs }]);
  mkdirSync(path.dirname(outAbs), { recursive: true });
  const count = Math.max(2, Math.min(24, Number(opts.count ?? 6)));
  const cols = Math.max(1, Math.min(8, Number(opts.cols ?? Math.min(count, 4))));
  return runBloodshotJson(runtime, [
    "sheet",
    "--in", videoAbs,
    "--count", String(count),
    "--cols", String(cols),
    "--labels",
    "--out", outAbs,
    "--json",
  ]);
}

/**
 * Run pure-Blood WCAG 2.3.1 flash/picture-health + audio signal QA on an MP4.
 * Extracts every source frame at native FPS by default so repeating flashes are never skipped.
 * @param {{ videoPath: string, fps?: number, home?: string }} opts
 */
export function runBloodshotQa(opts) {
  const runtime = detectBloodshotRuntime(opts.home);
  const videoAbs = path.resolve(opts.videoPath);
  if (!existsSync(videoAbs)) throw new Error(`No existe el video: ${videoAbs}`);
  const workDir = mkdtempSync(path.join(tmpdir(), "ds-bloodshot-qa-"));
  const framesDir = path.join(workDir, "frames");
  const wavPath = path.join(workDir, "audio.wav");
  mkdirSync(framesDir, { recursive: true });

  try {
    const hasExplicitFps = opts.fps !== undefined;
    if (hasExplicitFps && (typeof opts.fps !== "number" || !Number.isFinite(opts.fps) || opts.fps < 1 || opts.fps > 480)) {
      throw new Error(`--fps fuera del rango soportado por Bloodshot QA (1..480 FPS): ${String(opts.fps)}`);
    }
    const effectiveFps = hasExplicitFps ? /** @type {number} */ (opts.fps) : probeVideoFps(videoAbs);
    const extractArgs = hasExplicitFps
      ? ["-nostdin", "-y", "-v", "error", "-i", videoAbs, "-vf", `fps=${effectiveFps}`, path.join(framesDir, "f%05d.png")]
      : ["-nostdin", "-y", "-v", "error", "-i", videoAbs, "-fps_mode", "passthrough", path.join(framesDir, "f%05d.png")];
    execFileSync("ffmpeg", extractArgs, { stdio: ["ignore", "pipe", "pipe"] });
    const args = ["qa", "--frames", framesDir, "--fps", String(effectiveFps), "--json"];
    if (hasAudioStream(videoAbs)) {
      execFileSync(
        "ffmpeg",
        ["-nostdin", "-y", "-v", "error", "-i", videoAbs, "-vn", "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", wavPath],
        { stdio: ["ignore", "pipe", "pipe"] },
      );
      args.push("--audio", wavPath);
    }
    const qa = runBloodshotJson(runtime, args);
    return { ok: true, operation: "video-bloodshot:qa", path: videoAbs, sampleFps: effectiveFps, fullFrameScan: !hasExplicitFps, qa };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

/**
 * Render an arbitrary Bloodshot JSON project and validate it with `video-check --strict`.
 * @param {{
 *   projectPath: string,
 *   outputPath: string,
 *   audioPath?: string,
 *   sheetPath?: string,
 *   allowSilent?: boolean,
 *   skipStrict?: boolean,
 *   home?: string,
 * }} opts
 */
export function renderBloodshotJsonProject(opts) {
  const home = opts.home ?? homedir();
  const runtime = detectBloodshotRuntime(home);
  if (!runtime.available || !runtime.projectRenderReady) {
    throw new Error(runtime.reason ?? "Bloodshot no está listo para renderizar proyectos JSON");
  }
  const projectAbs = path.resolve(opts.projectPath);
  if (!existsSync(projectAbs)) throw new Error(`No existe el proyecto Bloodshot: ${projectAbs}`);
  const audioAbs = opts.audioPath ? path.resolve(opts.audioPath) : null;
  if (audioAbs && !existsSync(audioAbs)) throw new Error(`No existe el archivo de audio: ${audioAbs}`);

  const outputAbs = path.resolve(opts.outputPath);
  const sheetAbs = opts.sheetPath ? path.resolve(opts.sheetPath) : null;
  const projectMediaFiles = collectProjectMediaFiles(projectAbs);
  const renderInputs = [
    { label: "<project.json>", filePath: projectAbs },
    { label: "--audio", filePath: audioAbs },
    ...projectMediaFiles.map((filePath) => ({ label: "media del proyecto", filePath })),
  ];
  assertOutputDistinctFromInputs(outputAbs, renderInputs);
  if (sheetAbs) {
    assertOutputDistinctFromInputs(sheetAbs, [...renderInputs, { label: "--output", filePath: outputAbs }]);
  }

  const checkMeta = validateAndMeasureBloodshotProject(projectAbs, runtime);
  if (!checkMeta.ok) {
    const summary = checkMeta.overflows.map((o) => `${o.clipId}(w=${o.width},b=${o.bottom})`).join(", ");
    throw new Error(`El proyecto Bloodshot tiene desborde de texto: ${summary}`);
  }

  const workDir = mkdtempSync(path.join(tmpdir(), "ds-bloodshot-render-"));
  const rawVideoMp4 = path.join(workDir, "render-raw.mp4");
  const stagedMp4 = path.join(workDir, "render-staged.mp4");

  try {
    const renderInfo = runBloodshotJson(runtime, ["project", "render", projectAbs, "-o", rawVideoMp4]);
    const dur = probeDurationSec(rawVideoMp4);

    finalizeBloodshotMp4({
      rawVideoMp4,
      outputAbs: stagedMp4,
      audioSource: audioAbs ?? (hasAudioStream(rawVideoMp4) ? rawVideoMp4 : null),
      targetDur: dur,
      allowSilent: Boolean(opts.allowSilent),
    });

    const label = path.basename(outputAbs, path.extname(outputAbs));
    const videoCheck = checkVideo(stagedMp4, {
      label,
      allowSilent: Boolean(opts.allowSilent),
      strict: !opts.skipStrict,
    });

    let sheetInfo = null;
    if (videoCheck.ok) {
      publishStagedFile(stagedMp4, outputAbs);
      videoCheck.path = outputAbs;
      videoCheck.markdownEmbed = `![${label}](${outputAbs})`;
      if (opts.sheetPath) {
        sheetInfo = generateBloodshotContactSheet({ videoPath: outputAbs, outPath: opts.sheetPath, count: 6, cols: 3, home });
      }
    } else if (opts.sheetPath) {
      sheetInfo = generateBloodshotContactSheet({ videoPath: stagedMp4, outPath: opts.sheetPath, count: 6, cols: 3, home });
    }

    return {
      ok: videoCheck.ok,
      operation: "video-bloodshot:render",
      engine: "bloodshot",
      bloodshotVersion: runtime.version,
      projectPath: projectAbs,
      outputPath: videoCheck.ok ? outputAbs : null,
      durationSec: probeDurationSec(videoCheck.ok ? outputAbs : stagedMp4),
      render: renderInfo,
      sheet: sheetInfo,
      videoCheck,
      markdownEmbed: videoCheck.markdownEmbed,
    };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

/**
 * CLI entry point for `development-system video-bloodshot <subcommand>`.
 * @param {string[]} argv
 */
export async function runVideoBloodshotCommand(argv) {
  const sub = argv[0];
  if (!sub || sub === "--help" || sub === "-h") {
    throw new Error(`Uso: development-system video-bloodshot ${VIDEO_BLOODSHOT_USAGE}`);
  }

  const json = argv.includes("--json");
  let home = homedir();
  let allowSilent = false;
  let skipStrict = false;
  /** @type {string[]} */
  const positional = [];
  /** @type {string[]} */
  const setPairs = [];
  /** @type {Record<string, string>} */
  const opts = {};

  const valueFlags = new Set([
    "--home", "--clip", "--hook", "--price", "--cta", "--brand", "--badge",
    "--audio", "--fps", "--duration", "--output", "--sheet", "--count", "--cols", "--set",
  ]);

  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") continue;
    if (arg === "--allow-silent") { allowSilent = true; continue; }
    if (arg === "--skip-strict") { skipStrict = true; continue; }
    if (valueFlags.has(arg)) {
      const value = argv[++i];
      if (value === undefined || value.startsWith("--")) throw new Error(`${arg} necesita un valor`);
      if (arg === "--home") home = path.resolve(value);
      else if (arg === "--set") setPairs.push(value);
      else opts[arg.slice(2)] = value;
      continue;
    }
    if (arg.startsWith("--")) throw new Error(`Opción desconocida para video-bloodshot: ${arg}`);
    positional.push(arg);
  }

  if (sub === "doctor") {
    const runtime = detectBloodshotRuntime(home);
    const result = { ok: runtime.available && runtime.projectRenderReady, operation: "video-bloodshot:doctor", ...runtime };
    const lines = [
      `video-bloodshot doctor ${result.ok ? "PASA" : "NO PASA"}`,
      `  cli=${runtime.cliPath ?? "ausente"} | versión=${runtime.version ?? "n/a"} | render=${runtime.projectRenderReady ? "listo (Metal/Blood)" : "no configurado"}`,
    ];
    if (runtime.wrapperPath) lines.push(`  wrapper=${runtime.wrapperPath}`);
    if (runtime.reason) lines.push(`  aviso: ${runtime.reason}`);
    return { result, output: json ? JSON.stringify(result) : lines.join("\n"), json, code: /** @type {0 | 1} */ (result.ok ? 0 : 1) };
  }

  if (sub === "reel") {
    const overrides = parseSetOverrides(setPairs, REEL_SET_KEYS);
    const clipPath = opts.clip;
    const outputPath = opts.output;
    const hook = overrides.hook ?? opts.hook;
    if (!clipPath) throw new Error("reel requiere --clip <mp4>");
    if (!outputPath) throw new Error("reel requiere --output <mp4>");
    if (!hook) throw new Error("reel requiere --hook <texto> (o --set hook=...)");

    const fpsRaw = overrides.fps ?? opts.fps;
    let fps = /** @type {30 | 60} */ (30);
    if (fpsRaw !== undefined) {
      const n = Number(fpsRaw);
      if (n !== 30 && n !== 60) throw new Error("fps debe ser 30 o 60");
      fps = /** @type {30 | 60} */ (n);
    }
    const durRaw = overrides.duration ?? opts.duration;
    let durationSec;
    if (durRaw !== undefined) {
      const n = Number(durRaw);
      if (!Number.isFinite(n) || n <= 0) throw new Error("duration debe ser un número positivo");
      durationSec = n;
    }
    const clipFitRaw = overrides.clip_fit ?? "contain";
    if (clipFitRaw !== "contain" && clipFitRaw !== "cover") {
      throw new Error("clip_fit debe ser contain o cover");
    }

    const result = renderBloodshotMarketingReel({
      clipPath,
      outputPath,
      hook,
      price: overrides.price ?? opts.price,
      cta: overrides.cta ?? opts.cta,
      brand: overrides.brand ?? opts.brand,
      badge: overrides.badge ?? opts.badge,
      audioPath: opts.audio,
      bgColor: overrides.bg,
      inkColor: overrides.ink,
      accentColor: overrides.accent,
      fps,
      durationSec,
      clipFit: clipFitRaw,
      sheetPath: opts.sheet,
      allowSilent,
      skipStrict,
      home,
    });
    const lines = [
      `video-bloodshot reel ${result.ok ? "PASA" : "NO PASA"}: ${result.outputPath}`,
      `  motor=bloodshot (${result.bloodshotVersion}) | duración=${result.durationSec}s | zona segura=9:16 OK`,
    ];
    if (result.sheet?.out) lines.push(`  hoja de contactos: ${result.sheet.out}`);
    if (result.markdownEmbed) lines.push(`  embed T3: ${result.markdownEmbed}`);
    for (const p of result.videoCheck.problems) lines.push(`  - ${p}`);
    return { result, output: json ? JSON.stringify(result) : lines.join("\n"), json, code: /** @type {0 | 1} */ (result.ok ? 0 : 1) };
  }

  if (sub === "render") {
    if (!positional[0]) throw new Error("render requiere <project.json>");
    if (!opts.output) throw new Error("render requiere --output <mp4>");
    const result = renderBloodshotJsonProject({
      projectPath: positional[0],
      outputPath: opts.output,
      audioPath: opts.audio,
      sheetPath: opts.sheet,
      allowSilent,
      skipStrict,
      home,
    });
    const lines = [
      `video-bloodshot render ${result.ok ? "PASA" : "NO PASA"}: ${result.outputPath}`,
      `  motor=bloodshot (${result.bloodshotVersion}) | duración=${result.durationSec}s`,
    ];
    if (result.markdownEmbed) lines.push(`  embed T3: ${result.markdownEmbed}`);
    for (const p of result.videoCheck.problems) lines.push(`  - ${p}`);
    return { result, output: json ? JSON.stringify(result) : lines.join("\n"), json, code: /** @type {0 | 1} */ (result.ok ? 0 : 1) };
  }

  if (sub === "sheet") {
    if (!positional[0]) throw new Error("sheet requiere <video.mp4>");
    if (!opts.output) throw new Error("sheet requiere --output <grid.png>");
    const sheet = generateBloodshotContactSheet({
      videoPath: positional[0],
      outPath: opts.output,
      count: opts.count ? Number(opts.count) : 6,
      cols: opts.cols ? Number(opts.cols) : undefined,
      home,
    });
    const result = { ok: true, operation: "video-bloodshot:sheet", ...sheet };
    return { result, output: json ? JSON.stringify(result) : `Hoja de contactos Bloodshot: ${sheet.out} (${sheet.tiles} cuadros)`, json, code: /** @type {0} */ (0) };
  }

  if (sub === "qa") {
    if (!positional[0]) throw new Error("qa requiere <video.mp4>");
    const result = runBloodshotQa({
      videoPath: positional[0],
      fps: opts.fps ? Number(opts.fps) : undefined,
      home,
    });
    return { result, output: json ? JSON.stringify(result) : `Bloodshot QA completado: ${result.path}`, json, code: /** @type {0} */ (0) };
  }

  throw new Error(`Subcomando desconocido para video-bloodshot: ${sub}. Uso: development-system video-bloodshot ${VIDEO_BLOODSHOT_USAGE}`);
}
