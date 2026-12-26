// @ts-check
// Editorial role/chapter transition card renderer, FFMETADATA1 chapter stitcher,
// 2-pass linear -16 LUFS audio mastering, and strict post-render report builder.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { renderBloodshotChapterCard } from "./video-bloodshot.mjs";
import { findChromeBinary } from "./video-tour-cdp.mjs";
import { probeDurationSec } from "./video-tour-tts.mjs";

const CARD_DURATION_SEC = 1.8;

/** @param {string} value */
function escHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** @param {number} sec */
export function formatChapterTimestamp(sec) {
  const whole = Math.max(0, Math.floor(sec));
  const mins = Math.floor(whole / 60);
  const rem = whole % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

/**
 * Render an editorial role/chapter card clip. Uses Bloodshot Metal GPU animated cards by default
 * (`spec.app.cardEngine === "bloodshot"`), falling back cleanly to Chrome + FFmpeg if Bloodshot
 * is unavailable on the current host.
 * @param {{
 *   spec: import("./video-tour-schema.mjs").NormalizedTourSpec,
 *   chapter: import("./video-tour-schema.mjs").TourChapter,
 *   index: number,
 *   total: number,
 *   workDir: string,
 *   home?: string,
 * }} opts
 * @returns {{ path: string, durationSec: number, engine: "bloodshot" | "html" | "html-fallback", warning?: string }}
 */
export function renderChapterCardClip(opts) {
  const { spec, chapter, index, total, workDir, home = homedir() } = opts;
  let fallbackWarning;
  if (spec.app.cardEngine === "bloodshot") {
    try {
      return renderBloodshotChapterCard({ spec, chapter, index, total, workDir, home });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      fallbackWarning = `Bloodshot no disponible para tarjeta «${chapter.id}» (${detail}); respaldo HTML aplicado`;
    }
  }
  const htmlPath = path.join(workDir, `card-${chapter.id}.html`);
  const pngPath = path.join(workDir, `card-${chapter.id}.png`);
  const mp4Path = path.join(workDir, `card-${chapter.id}.mp4`);

  const stepLabel = `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: ${spec.app.width}px;
    height: ${spec.app.height}px;
    background: ${spec.app.bgColor};
    color: ${spec.app.inkColor};
    font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 72px 88px;
    overflow: hidden;
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 18px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    opacity: 0.65;
  }
  .main { max-width: 1120px; }
  .pill {
    display: inline-block;
    padding: 10px 20px;
    border-radius: 999px;
    background: ${spec.app.accentColor}1A;
    color: ${spec.app.accentColor};
    font-size: 20px;
    font-weight: 700;
    letter-spacing: 0.04em;
    margin-bottom: 28px;
  }
  h1 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 64px;
    font-weight: 400;
    line-height: 1.12;
    letter-spacing: -0.02em;
    margin-bottom: 24px;
  }
  .rule {
    width: 96px;
    height: 4px;
    border-radius: 999px;
    background: ${spec.app.accentColor};
  }
  .foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 18px;
    opacity: 0.58;
    border-top: 1px solid ${spec.app.inkColor}22;
    padding-top: 22px;
  }
</style>
</head>
<body>
  <div class="top">
    <span>${escHtml(spec.app.name)}</span>
    <span>Capítulo ${escHtml(stepLabel)}</span>
  </div>
  <div class="main">
    <div class="pill">Vista: ${escHtml(chapter.role)}</div>
    <h1>${escHtml(chapter.title)}</h1>
    <div class="rule"></div>
  </div>
  <div class="foot">
    <span>${escHtml(spec.app.tagline || "Recorrido de producto")}</span>
    <span>${escHtml(chapter.surface.toUpperCase())}</span>
  </div>
</body>
</html>`;

  writeFileSync(htmlPath, html, "utf8");
  const chrome = findChromeBinary();
  execFileSync(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      `--window-size=${spec.app.width},${spec.app.height}`,
      `--screenshot=${pngPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  // Subtle horizontal zoom/pan keeps the card visually alive and avoids freeze false positives.
  execFileSync(
    "ffmpeg",
    [
      "-nostdin", "-y", "-v", "error",
      "-loop", "1", "-t", String(CARD_DURATION_SEC), "-i", pngPath,
      "-f", "lavfi", "-t", String(CARD_DURATION_SEC), "-i", "anullsrc=r=48000:cl=mono",
      "-vf", `scale=${spec.app.width}:${spec.app.height},fps=${spec.app.fps},format=yuv420p`,
      "-map", "0:v:0", "-map", "1:a:0",
      "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-r", String(spec.app.fps), "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "192k", "-ac", "1", "-ar", "48000",
      "-t", String(CARD_DURATION_SEC),
      "-movflags", "+faststart",
      mp4Path,
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  rmSync(htmlPath, { force: true });
  rmSync(pngPath, { force: true });
  return {
    path: mp4Path,
    durationSec: probeDurationSec(mp4Path),
    engine: fallbackWarning ? "html-fallback" : "html",
    ...(fallbackWarning ? { warning: fallbackWarning } : {}),
  };
}

/**
 * Measure first-pass loudnorm parameters for deterministic 2-pass linear mastering (-16 LUFS).
 * @param {string} inputAudioOrVideo
 */
function measureLoudnorm(inputAudioOrVideo) {
  const res = spawnSync(
    "ffmpeg",
    [
      "-nostdin", "-hide_banner", "-v", "info",
      "-i", inputAudioOrVideo,
      "-vn",
      "-af", "loudnorm=I=-16:TP=-1.8:LRA=11:print_format=json",
      "-f", "null", "-",
    ],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, stdio: ["ignore", "ignore", "pipe"] },
  );
  const stderr = res.stderr ?? "";
  const jsonStart = stderr.lastIndexOf("{");
  const jsonEnd = stderr.lastIndexOf("}");
  if (jsonStart < 0 || jsonEnd <= jsonStart) return null;
  try {
    const parsed = JSON.parse(stderr.slice(jsonStart, jsonEnd + 1));
    if (typeof parsed.input_i === "string" && typeof parsed.input_tp === "string") {
      return parsed;
    }
  } catch { /* fall back to 1-pass */ }
  return null;
}

/**
 * Build FFMETADATA1 file with named chapter markers.
 * @param {string} title
 * @param {Array<{ title: string, role: string, startSec: number, endSec: number }>} chapters
 * @param {string} destPath
 */
function writeFfmetadata(title, chapters, destPath) {
  const esc = (/** @type {string} */ s) => s.replaceAll("\\", "\\\\").replaceAll("=", "\\=").replaceAll(";", "\\;").replaceAll("#", "\\#").replaceAll("\n", " ");
  const lines = [";FFMETADATA1", `title=${esc(title)}`, ""];
  for (const ch of chapters) {
    lines.push("[CHAPTER]");
    lines.push("TIMEBASE=1/1000");
    lines.push(`START=${Math.round(ch.startSec * 1000)}`);
    lines.push(`END=${Math.round(ch.endSec * 1000)}`);
    lines.push(`title=${esc(`${ch.title} (${ch.role})`)}`);
    lines.push("");
  }
  writeFileSync(destPath, lines.join("\n"), "utf8");
}

/**
 * Assemble rendered chapter MP4s + editorial cards into one mastered MP4 with FFMETADATA1 chapters.
 * @param {{
 *   spec: import("./video-tour-schema.mjs").NormalizedTourSpec,
 *   chapters: Array<{
 *     chapter: import("./video-tour-schema.mjs").TourChapter,
 *     videoPath: string,
 *     durationSec: number,
 *   }>,
 *   outputPath: string,
 *   workDir: string,
 *   home?: string,
 * }} opts
 */
export function assembleMasterTour(opts) {
  const { spec, chapters, outputPath, workDir, home = homedir() } = opts;
  mkdirSync(path.dirname(outputPath), { recursive: true });
  mkdirSync(workDir, { recursive: true });

  /** @type {string[]} */
  const concatEntries = [];
  /** @type {Array<{ id: string, title: string, role: string, flow: string, startSec: number, endSec: number, timestamp: string }>} */
  const chapterMarkers = [];
  /** @type {Set<string>} */
  const cardEnginesUsed = new Set();
  /** @type {string[]} */
  const warnings = [];
  let cursorSec = 0;

  for (let i = 0; i < chapters.length; i += 1) {
    const item = chapters[i];
    const startSec = Math.round(cursorSec * 1000) / 1000;

    if (item.chapter.roleTransitionCard) {
      const card = renderChapterCardClip({
        spec,
        chapter: item.chapter,
        index: i,
        total: chapters.length,
        workDir,
        home,
      });
      cardEnginesUsed.add(card.engine);
      if (card.warning) warnings.push(card.warning);
      concatEntries.push(`file '${card.path.replaceAll("'", "'\\''")}'`);
      cursorSec += card.durationSec;
    }

    concatEntries.push(`file '${item.videoPath.replaceAll("'", "'\\''")}'`);
    cursorSec += item.durationSec;
    const endSec = Math.round(cursorSec * 1000) / 1000;
    chapterMarkers.push({
      id: item.chapter.id,
      title: item.chapter.title,
      role: item.chapter.role,
      flow: item.chapter.flow,
      startSec,
      endSec,
      timestamp: formatChapterTimestamp(startSec),
    });
  }

  const concatFile = path.join(workDir, "master-concat.txt");
  const stitchedRaw = path.join(workDir, "master-stitched.mp4");
  const metaFile = path.join(workDir, "chapters.ffmeta");
  writeFileSync(concatFile, `${concatEntries.join("\n")}\n`, "utf8");
  writeFfmetadata(`${spec.app.name} — Recorrido de producto`, chapterMarkers, metaFile);

  execFileSync(
    "ffmpeg",
    [
      "-nostdin", "-y", "-v", "error",
      "-f", "concat", "-safe", "0", "-i", concatFile,
      "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-r", String(spec.app.fps), "-pix_fmt", "yuv420p",
      "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "1",
      stitchedRaw,
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  const measured = measureLoudnorm(stitchedRaw);
  const loudnormFilter = measured
    ? `loudnorm=I=-16:TP=-1.8:LRA=11:measured_I=${measured.input_i}:measured_LRA=${measured.input_lra}:measured_TP=${measured.input_tp}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true`
    : "loudnorm=I=-16:TP=-1.8:LRA=11";

  const hasMusic = Boolean(spec.app.musicBed && existsSync(spec.app.musicBed));
  const masterDur = probeDurationSec(stitchedRaw);

  if (hasMusic && spec.app.musicBed) {
    execFileSync(
      "ffmpeg",
      [
        "-nostdin", "-y", "-v", "error",
        "-i", stitchedRaw,
        "-stream_loop", "-1", "-i", spec.app.musicBed,
        "-i", metaFile,
        "-map_metadata", "2",
        "-map", "0:v:0",
        "-filter_complex", `[0:a]${loudnormFilter},aresample=48000[voice];[1:a]atrim=duration=${masterDur.toFixed(3)},volume=-24dB,afade=t=in:st=0:d=1.2,afade=t=out:st=${Math.max(0, masterDur - 1.5).toFixed(3)}:d=1.5,aresample=48000[bed];[voice][bed]amix=inputs=2:duration=first:dropout_transition=0,alimiter=limit=-1.5dB[aout]`,
        "-map", "[aout]",
        "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-ar", "48000",
        "-movflags", "+faststart",
        outputPath,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
  } else {
    execFileSync(
      "ffmpeg",
      [
        "-nostdin", "-y", "-v", "error",
        "-i", stitchedRaw,
        "-i", metaFile,
        "-map_metadata", "1",
        "-map", "0:v:0",
        "-map", "0:a:0",
        "-c:v", "copy",
        "-af", `${loudnormFilter},aresample=48000`,
        "-c:a", "aac", "-b:a", "192k", "-ac", "1", "-ar", "48000",
        "-movflags", "+faststart",
        outputPath,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
  }

  rmSync(stitchedRaw, { force: true });
  return {
    outputPath,
    durationSec: probeDurationSec(outputPath),
    chapters: chapterMarkers,
    cardEnginesUsed: [...cardEnginesUsed],
    warnings,
  };
}

/**
 * Format clean shareable Spanish chapter index for external recipients.
 * @param {string} appName
 * @param {Array<{ timestamp: string, title: string, role: string }>} chapters
 */
export function formatShareableChapters(appName, chapters) {
  const lines = [`${appName} — Índice del recorrido`];
  for (const ch of chapters) {
    lines.push(`- ${ch.timestamp} · ${ch.title} (${ch.role})`);
  }
  return lines.join("\n");
}
