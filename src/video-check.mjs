// @ts-check
// Validates an MP4 delivery clip with ffprobe + top-level MP4 box scan (`moov` before `mdat`)
// and returns the exact inline T3 Markdown embed `![label](/abs/path.mp4)` (never `file://`).
import { execFileSync } from "node:child_process";
import { closeSync, openSync, readSync, statSync } from "node:fs";
import path from "node:path";
import { runStrictVideoProbes } from "./video-strict-probes.mjs";

const DEFAULT_MAX_FPS = 120;
const BOX_HEADER_BYTES = 8;
const EXTENDED_HEADER_BYTES = 16;

/**
 * @typedef {{
 *   allowSilent?: boolean,
 *   label?: string,
 *   maxFps?: number,
 *   strict?: boolean,
 *   maxFreezeSec?: number,
 *   maxSilenceSec?: number,
 *   maxAvDeltaMs?: number,
 *   expectFps?: number,
 * }} VideoCheckOptions
 */

/**
 * @typedef {{
 *   ok: boolean,
 *   operation: "video-check",
 *   path: string,
 *   bytes: number,
 *   durationSec: number,
 *   codec: string | null,
 *   pixFmt: string | null,
 *   width: number,
 *   height: number,
 *   fps: number,
 *   hasAudio: boolean,
 *   audioCodec: string | null,
 *   audioChannels: number,
 *   faststart: boolean,
 *   strict: boolean,
 *   strictMetrics: import("./video-strict-probes.mjs").StrictProbeResult | null,
 *   markdownEmbed: string | null,
 *   problems: string[],
 *   remuxHint: string | null,
 * }} VideoCheckResult
 */

/**
 * @typedef {{
 *   codec_type?: string,
 *   codec_name?: string,
 *   pix_fmt?: string,
 *   width?: number,
 *   height?: number,
 *   avg_frame_rate?: string,
 *   r_frame_rate?: string,
 *   duration?: string | number,
 *   channels?: number,
 * }} FfprobeStream
 */

/**
 * @typedef {{
 *   streams?: FfprobeStream[],
 *   format?: { duration?: string | number },
 * }} FfprobeOutput
 */

/**
 * Parse an ffprobe rational string (e.g. "60/1" or "15315000/509683") into a positive finite number.
 * @param {unknown} value
 * @returns {number | null}
 */
function parseRational(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const parts = trimmed.split("/");
  if (parts.length === 1) {
    const num = Number(parts[0]);
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  if (parts.length !== 2) return null;
  const num = Number(parts[0]);
  const den = Number(parts[1]);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0 || num <= 0) return null;
  const ratio = num / den;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}

/** @param {number} value */
const round3 = (value) => Math.round(value * 1000) / 1000;

/** @param {string} raw @param {string} fallback */
function sanitizeLabel(raw, fallback) {
  const cleaned = raw.replace(/[\r\n\[\]]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned || fallback;
}

/**
 * Inspect top-level MP4/MOV boxes directly from disk to verify `moov` appears before `mdat`.
 * @param {string} filePath
 * @param {number} fileSize
 * @returns {{ faststart: boolean, moovOffset: number, mdatOffset: number, problem: string | null }}
 */
function inspectMp4Faststart(filePath, fileSize) {
  const header = Buffer.allocUnsafe(EXTENDED_HEADER_BYTES);
  let fd = -1;
  let moovOffset = -1;
  let mdatOffset = -1;
  try {
    fd = openSync(filePath, "r");
    let offset = 0;
    while (offset + BOX_HEADER_BYTES <= fileSize) {
      const readHeader = readSync(fd, header, 0, BOX_HEADER_BYTES, offset);
      if (readHeader < BOX_HEADER_BYTES) break;
      const size32 = header.readUInt32BE(0);
      const boxType = header.toString("ascii", 4, 8);
      let boxSize = size32;
      let headerSize = BOX_HEADER_BYTES;
      if (size32 === 1) {
        if (offset + EXTENDED_HEADER_BYTES > fileSize) {
          return { faststart: false, moovOffset, mdatOffset, problem: "cabecera de átomo MP4 extendida truncada" };
        }
        const readExt = readSync(fd, header, BOX_HEADER_BYTES, BOX_HEADER_BYTES, offset + BOX_HEADER_BYTES);
        if (readExt < BOX_HEADER_BYTES) {
          return { faststart: false, moovOffset, mdatOffset, problem: "cabecera de átomo MP4 extendida truncada" };
        }
        const bigSize = header.readBigUInt64BE(BOX_HEADER_BYTES);
        if (bigSize > BigInt(Number.MAX_SAFE_INTEGER)) {
          return { faststart: false, moovOffset, mdatOffset, problem: `átomo MP4 ${boxType} con tamaño fuera de rango` };
        }
        boxSize = Number(bigSize);
        headerSize = EXTENDED_HEADER_BYTES;
      } else if (size32 === 0) {
        boxSize = fileSize - offset;
      }
      if (boxSize < headerSize || offset + boxSize > fileSize) {
        return { faststart: false, moovOffset, mdatOffset, problem: `tamaño inválido en átomo MP4 ${boxType}` };
      }
      if (boxType === "moov" && moovOffset === -1) moovOffset = offset;
      if (boxType === "mdat" && mdatOffset === -1) mdatOffset = offset;
      if (moovOffset !== -1 && mdatOffset !== -1) break;
      offset += boxSize;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { faststart: false, moovOffset, mdatOffset, problem: `no se pudieron leer átomos MP4: ${message}` };
  } finally {
    if (fd !== -1) closeSync(fd);
  }
  if (moovOffset === -1) return { faststart: false, moovOffset, mdatOffset, problem: "falta átomo moov en el MP4" };
  if (mdatOffset === -1) return { faststart: false, moovOffset, mdatOffset, problem: "falta átomo mdat en el MP4" };
  if (moovOffset > mdatOffset) {
    return { faststart: false, moovOffset, mdatOffset, problem: "átomo moov aparece después de mdat (falta faststart)" };
  }
  return { faststart: true, moovOffset, mdatOffset, problem: null };
}

/**
 * Validate an MP4 video clip for T3 inline playback (H.264, yuv420p, finite FPS <= maxFps, faststart, AAC audio).
 * @param {string} filePath
 * @param {VideoCheckOptions} [options]
 * @returns {VideoCheckResult}
 */
export function checkVideo(filePath, options = {}) {
  const allowSilent = options.allowSilent === true;
  const strict = options.strict === true;
  const maxFps = typeof options.maxFps === "number" && Number.isFinite(options.maxFps) && options.maxFps > 0
    ? options.maxFps
    : DEFAULT_MAX_FPS;
  const rawInput = typeof filePath === "string" ? filePath.trim() : "";
  const absolutePath = rawInput ? path.resolve(rawInput) : "";
  const label = sanitizeLabel(
    typeof options.label === "string" ? options.label : "",
    absolutePath ? sanitizeLabel(path.basename(absolutePath), "video") : "video",
  );

  /** @type {string[]} */
  const problems = [];
  let bytes = 0;
  let durationSec = 0;
  /** @type {string | null} */
  let codec = null;
  /** @type {string | null} */
  let pixFmt = null;
  let width = 0;
  let height = 0;
  let fps = 0;
  /** @type {number | null} */
  let avgFpsVal = null;
  /** @type {number | null} */
  let rFpsVal = null;
  /** @type {number | null} */
  let videoDurationSec = null;
  /** @type {number | null} */
  let audioDurationSec = null;
  let hasAudio = false;
  /** @type {string | null} */
  let audioCodec = null;
  let audioChannels = 0;
  let faststart = false;
  /** @type {import("./video-strict-probes.mjs").StrictProbeResult | null} */
  let strictMetrics = null;

  /** @returns {VideoCheckResult} */
  const finalize = () => {
    const ok = problems.length === 0;
    const needsRemux = !ok && bytes > 0 && problems.some((item) => /h264|yuv420p|faststart|frame_rate|audio|fps variable/i.test(item));
    const remuxHint = needsRemux
      ? `ffmpeg -n -i "${absolutePath}" -c:v libx264 -pix_fmt yuv420p -r 30 -c:a aac -ac 1 -movflags +faststart "${absolutePath.replace(/\.mp4$/i, "")}-fixed.mp4"`
      : null;
    return {
      ok,
      operation: "video-check",
      path: absolutePath,
      bytes,
      durationSec,
      codec,
      pixFmt,
      width,
      height,
      fps,
      hasAudio,
      audioCodec,
      audioChannels,
      faststart,
      strict,
      strictMetrics,
      markdownEmbed: ok ? `![${label}](${absolutePath})` : null,
      problems,
      remuxHint,
    };
  };

  if (!absolutePath) {
    problems.push("ruta de video vacía");
    return finalize();
  }
  if (/[\r\n)]/.test(absolutePath)) {
    problems.push("la ruta del video contiene saltos de línea o ')' incompatibles con el embed Markdown de T3");
    return finalize();
  }

  let fileStat;
  try {
    fileStat = statSync(absolutePath);
  } catch {
    problems.push(`archivo no existe: ${absolutePath}`);
    return finalize();
  }
  if (!fileStat.isFile()) {
    problems.push(`no es un archivo regular: ${absolutePath}`);
    return finalize();
  }
  bytes = fileStat.size;
  if (bytes <= 0) {
    problems.push("archivo vacío (0 bytes)");
    return finalize();
  }

  const boxCheck = inspectMp4Faststart(absolutePath, bytes);
  faststart = boxCheck.faststart;
  if (boxCheck.problem) problems.push(boxCheck.problem);

  /** @type {FfprobeOutput} */
  let probe;
  try {
    const stdout = execFileSync(
      "ffprobe",
      ["-v", "error", "-show_format", "-show_streams", "-of", "json", absolutePath],
      { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] },
    );
    probe = /** @type {FfprobeOutput} */ (JSON.parse(stdout));
  } catch (error) {
    const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
    problems.push(`ffprobe falló al decodificar el archivo: ${message}`);
    return finalize();
  }

  const streams = Array.isArray(probe.streams) ? probe.streams : [];
  const videoStream = streams.find((stream) => stream.codec_type === "video") ?? null;
  const audioStreams = streams.filter((stream) => stream.codec_type === "audio");
  const aacStream = audioStreams.find(
    (stream) => stream.codec_name === "aac" && typeof stream.channels === "number" && stream.channels >= 1,
  ) ?? null;
  const audioStream = aacStream ?? audioStreams[0] ?? null;

  const rawDuration = Number(probe.format?.duration ?? videoStream?.duration ?? 0);
  durationSec = Number.isFinite(rawDuration) && rawDuration > 0 ? round3(rawDuration) : 0;
  if (durationSec <= 0) problems.push("duración inválida o <= 0 s");

  if (!videoStream) {
    problems.push("sin pista de video");
  } else {
    codec = typeof videoStream.codec_name === "string" ? videoStream.codec_name : null;
    pixFmt = typeof videoStream.pix_fmt === "string" ? videoStream.pix_fmt : null;
    width = typeof videoStream.width === "number" && Number.isFinite(videoStream.width) ? videoStream.width : 0;
    height = typeof videoStream.height === "number" && Number.isFinite(videoStream.height) ? videoStream.height : 0;

    if (codec !== "h264") problems.push(`codec de video no soportado: ${codec ?? "desconocido"} (se requiere h264)`);
    if (pixFmt !== "yuv420p") problems.push(`pix_fmt no soportado: ${pixFmt ?? "desconocido"} (se requiere yuv420p)`);
    if (width <= 0 || height <= 0) problems.push(`dimensiones inválidas: ${width}x${height}`);

    const avgFps = parseRational(videoStream.avg_frame_rate);
    const rFps = parseRational(videoStream.r_frame_rate);
    avgFpsVal = avgFps;
    rFpsVal = rFps;
    const rawVideoDur = Number(videoStream.duration ?? NaN);
    if (Number.isFinite(rawVideoDur) && rawVideoDur > 0) videoDurationSec = round3(rawVideoDur);
    const chosenFps = avgFps ?? rFps;
    fps = chosenFps !== null ? round3(chosenFps) : 0;

    if (chosenFps === null) {
      problems.push(`fps inválido: avg_frame_rate=${videoStream.avg_frame_rate ?? "n/a"}, r_frame_rate=${videoStream.r_frame_rate ?? "n/a"}`);
    } else {
      if (avgFps !== null && avgFps > maxFps) {
        problems.push(`avg_frame_rate fuera de rango: ${round3(avgFps)} fps (máximo ${maxFps})`);
      }
      if (rFps !== null && rFps > maxFps) {
        problems.push(`r_frame_rate fuera de rango: ${round3(rFps)} fps (máximo ${maxFps})`);
      }
    }
  }

  if (audioStream) {
    hasAudio = true;
    audioCodec = typeof audioStream.codec_name === "string" ? audioStream.codec_name : null;
    audioChannels = typeof audioStream.channels === "number" && Number.isFinite(audioStream.channels)
      ? audioStream.channels
      : 0;
    const rawAudioDur = Number(audioStream.duration ?? NaN);
    if (Number.isFinite(rawAudioDur) && rawAudioDur > 0) audioDurationSec = round3(rawAudioDur);
  }

  if (!allowSilent && !aacStream) {
    problems.push("sin pista de audio AAC");
  }

  if (strict && videoStream && durationSec > 0) {
    strictMetrics = runStrictVideoProbes(absolutePath, {
      durationSec,
      videoDurationSec,
      audioDurationSec,
      avgFps: avgFpsVal,
      rFps: rFpsVal,
      hasAudio,
      allowSilent,
      maxFreezeSec: options.maxFreezeSec,
      maxSilenceSec: options.maxSilenceSec,
      maxAvDeltaMs: options.maxAvDeltaMs,
      expectFps: options.expectFps,
    });
    problems.push(...strictMetrics.problems);
  }

  return finalize();
}

/**
 * Parse positive numeric CLI option.
 * @param {string} flag
 * @param {string | undefined} raw
 */
function parsePositiveNumber(flag, raw) {
  if (raw === undefined || raw.startsWith("--")) throw new Error(`${flag} necesita un número positivo`);
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) throw new Error(`${flag} debe ser > 0 (recibido: ${raw})`);
  return parsed;
}

/**
 * Parse CLI arguments for `video-check`:
 * `<path> [--label <text>] [--allow-silent] [--strict] [--max-freeze <sec>] [--max-silence <sec>] [--max-av-delta <ms>] [--expect-fps <n>] [--json]`.
 * @param {string[]} argv
 */
export function parseVideoCheckArgs(argv) {
  /** @type {{ path?: string, label?: string, allowSilent: boolean, strict: boolean, maxFreezeSec?: number, maxSilenceSec?: number, maxAvDeltaMs?: number, expectFps?: number, json: boolean }} */
  const options = { allowSilent: false, strict: false, json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") { options.json = true; continue; }
    if (arg === "--allow-silent") { options.allowSilent = true; continue; }
    if (arg === "--strict") { options.strict = true; continue; }
    if (arg === "--label") {
      const value = argv[++index];
      if (value === undefined || value.startsWith("--")) throw new Error("--label necesita un valor");
      options.label = value;
      continue;
    }
    if (arg === "--max-freeze") { options.maxFreezeSec = parsePositiveNumber(arg, argv[++index]); continue; }
    if (arg === "--max-silence") { options.maxSilenceSec = parsePositiveNumber(arg, argv[++index]); continue; }
    if (arg === "--max-av-delta") { options.maxAvDeltaMs = parsePositiveNumber(arg, argv[++index]); continue; }
    if (arg === "--expect-fps") { options.expectFps = parsePositiveNumber(arg, argv[++index]); continue; }
    if (arg.startsWith("--")) throw new Error(`opción desconocida para video-check: ${arg}`);
    if (options.path !== undefined) throw new Error(`argumento posicional extra para video-check: ${arg}`);
    options.path = arg;
  }
  if (!options.path) throw new Error("falta <path>: development-system video-check <archivo.mp4> [--label <texto>] [--allow-silent] [--strict] [--json]");
  return /** @type {{ path: string, label?: string, allowSilent: boolean, strict: boolean, maxFreezeSec?: number, maxSilenceSec?: number, maxAvDeltaMs?: number, expectFps?: number, json: boolean }} */ (options);
}

/**
 * Run `development-system video-check`.
 * @param {string[]} argv
 * @returns {{ result: VideoCheckResult, output: string, json: boolean, code: 0 | 1 }}
 */
export function runVideoCheckCommand(argv) {
  const options = parseVideoCheckArgs(argv);
  const result = checkVideo(options.path, {
    allowSilent: options.allowSilent,
    label: options.label,
    strict: options.strict,
    maxFreezeSec: options.maxFreezeSec,
    maxSilenceSec: options.maxSilenceSec,
    maxAvDeltaMs: options.maxAvDeltaMs,
    expectFps: options.expectFps,
  });
  const lines = [
    `video-check${result.strict ? " --strict" : ""} ${result.ok ? "PASA" : "NO PASA"}: ${result.path}`,
    `  ${result.width}x${result.height} @ ${result.fps} fps | ${result.codec ?? "n/a"} / ${result.pixFmt ?? "n/a"} | ${result.durationSec}s | ${result.bytes} bytes | faststart=${result.faststart}`,
    `  audio: ${result.hasAudio ? `${result.audioCodec ?? "n/a"} (${result.audioChannels}ch)` : "ninguno"}`,
  ];
  if (result.strictMetrics) {
    const m = result.strictMetrics;
    lines.push(
      `  strict: black=${m.blackSpans.length} | freeze=${m.freezeSpans.length} | silence=${m.silenceSpans.length} | loudness=${m.integratedLufs ?? "n/a"} LUFS | peak=${m.truePeakDbtp ?? "n/a"} dBTP | avDelta=${m.avDeltaMs ?? "n/a"}ms`,
    );
  }
  if (result.markdownEmbed) lines.push(`  embed T3: ${result.markdownEmbed}`);
  for (const problem of result.problems) lines.push(`  - ${problem}`);
  if (result.remuxHint) lines.push(`  fix: ${result.remuxHint}`);
  return {
    result,
    output: options.json ? JSON.stringify(result) : lines.join("\n"),
    json: options.json,
    code: result.ok ? 0 : 1,
  };
}
