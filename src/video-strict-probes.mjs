// @ts-check
// Deterministic FFmpeg strict quality probes for MP4 delivery clips:
// blackdetect, freezedetect, silencedetect, EBU R128 loudness/peak, CFR, and A/V alignment.
import { spawnSync } from "node:child_process";

const DEFAULT_MAX_FREEZE_SEC = 4.0;
const DEFAULT_MAX_SILENCE_SEC = 3.0;
const DEFAULT_MAX_AV_DELTA_MS = 350;
const DEFAULT_MIN_BLACK_SEC = 0.05;
const EDGE_SILENCE_GRACE_SEC = 1.0;

/**
 * @typedef {{ startSec: number, endSec: number, durationSec: number }} TimeSpan
 */

/**
 * @typedef {{
 *   durationSec: number,
 *   videoDurationSec: number | null,
 *   audioDurationSec: number | null,
 *   avgFps: number | null,
 *   rFps: number | null,
 *   hasAudio: boolean,
 *   allowSilent: boolean,
 *   maxFreezeSec?: number,
 *   maxSilenceSec?: number,
 *   maxAvDeltaMs?: number,
 *   expectFps?: number | null,
 *   minBlackSec?: number,
 * }} StrictProbeOptions
 */

/**
 * @typedef {{
 *   blackSpans: TimeSpan[],
 *   freezeSpans: TimeSpan[],
 *   silenceSpans: TimeSpan[],
 *   integratedLufs: number | null,
 *   truePeakDbtp: number | null,
 *   avDeltaMs: number | null,
 *   cfrOk: boolean,
 *   problems: string[],
 * }} StrictProbeResult
 */

/** @param {number} value */
const round3 = (value) => Math.round(value * 1000) / 1000;

/** @param {number} seconds */
function fmtTime(seconds) {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped - mins * 60;
  return `${String(mins).padStart(2, "0")}:${secs.toFixed(2).padStart(5, "0")}`;
}

/**
 * Run ffmpeg filter analysis and return stderr text (filters log to stderr).
 * @param {string[]} args
 * @returns {{ ok: boolean, stderr: string, error: string | null }}
 */
function runFfmpegProbe(args) {
  const res = spawnSync("ffmpeg", ["-nostdin", "-hide_banner", "-v", "info", ...args], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "ignore", "pipe"],
  });
  if (res.error) {
    return { ok: false, stderr: "", error: res.error.message };
  }
  if (res.status !== 0) {
    const tail = (res.stderr ?? "").trim().split("\n").slice(-3).join(" | ");
    return { ok: false, stderr: res.stderr ?? "", error: tail || `ffmpeg salió con código ${res.status}` };
  }
  return { ok: true, stderr: res.stderr ?? "", error: null };
}

/**
 * Parse blackdetect lines from ffmpeg stderr.
 * @param {string} stderr
 * @returns {TimeSpan[]}
 */
export function parseBlackSpans(stderr) {
  /** @type {TimeSpan[]} */
  const spans = [];
  const re = /black_start:\s*([0-9.]+)\s+black_end:\s*([0-9.]+)\s+black_duration:\s*([0-9.]+)/g;
  for (const match of stderr.matchAll(re)) {
    const startSec = Number(match[1]);
    const endSec = Number(match[2]);
    const durationSec = Number(match[3]);
    if (Number.isFinite(startSec) && Number.isFinite(endSec) && Number.isFinite(durationSec)) {
      spans.push({ startSec: round3(startSec), endSec: round3(endSec), durationSec: round3(durationSec) });
    }
  }
  return spans;
}

/**
 * Parse freezedetect lines from ffmpeg stderr (including unclosed freeze reaching EOF).
 * @param {string} stderr
 * @param {number} totalDurationSec
 * @returns {TimeSpan[]}
 */
export function parseFreezeSpans(stderr, totalDurationSec) {
  /** @type {TimeSpan[]} */
  const spans = [];
  /** @type {number | null} */
  let pendingStart = null;
  for (const line of stderr.split(/\r?\n/)) {
    const startMatch = /lavfi\.freezedetect\.freeze_start:\s*([0-9.]+)/.exec(line);
    if (startMatch) {
      pendingStart = Number(startMatch[1]);
      continue;
    }
    const endMatch = /lavfi\.freezedetect\.freeze_end:\s*([0-9.]+)/.exec(line);
    if (endMatch && pendingStart !== null) {
      const endSec = Number(endMatch[1]);
      if (Number.isFinite(pendingStart) && Number.isFinite(endSec) && endSec >= pendingStart) {
        spans.push({
          startSec: round3(pendingStart),
          endSec: round3(endSec),
          durationSec: round3(endSec - pendingStart),
        });
      }
      pendingStart = null;
    }
  }
  if (pendingStart !== null && Number.isFinite(pendingStart) && totalDurationSec > pendingStart) {
    spans.push({
      startSec: round3(pendingStart),
      endSec: round3(totalDurationSec),
      durationSec: round3(totalDurationSec - pendingStart),
    });
  }
  return spans;
}

/**
 * Parse silencedetect lines from ffmpeg stderr, ignoring brief edge tails.
 * @param {string} stderr
 * @param {number} totalDurationSec
 * @returns {TimeSpan[]}
 */
export function parseSilenceSpans(stderr, totalDurationSec) {
  /** @type {TimeSpan[]} */
  const spans = [];
  /** @type {number | null} */
  let pendingStart = null;
  for (const line of stderr.split(/\r?\n/)) {
    const startMatch = /silence_start:\s*(-?[0-9.]+)/.exec(line);
    if (startMatch) {
      pendingStart = Math.max(0, Number(startMatch[1]));
      continue;
    }
    const endMatch = /silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/.exec(line);
    if (endMatch) {
      const endSec = Number(endMatch[1]);
      const durationSec = Number(endMatch[2]);
      const startSec = pendingStart ?? Math.max(0, endSec - durationSec);
      pendingStart = null;
      const isLeadingTail = startSec <= EDGE_SILENCE_GRACE_SEC && endSec <= EDGE_SILENCE_GRACE_SEC;
      const isTrailingTail = totalDurationSec > 0 && startSec >= totalDurationSec - EDGE_SILENCE_GRACE_SEC;
      if (!isLeadingTail && !isTrailingTail && Number.isFinite(durationSec) && durationSec > 0) {
        spans.push({ startSec: round3(startSec), endSec: round3(endSec), durationSec: round3(durationSec) });
      }
    }
  }
  if (pendingStart !== null && totalDurationSec > pendingStart) {
    const durationSec = totalDurationSec - pendingStart;
    const isTrailingTail = pendingStart >= totalDurationSec - EDGE_SILENCE_GRACE_SEC;
    if (!isTrailingTail && durationSec > 0) {
      spans.push({ startSec: round3(pendingStart), endSec: round3(totalDurationSec), durationSec: round3(durationSec) });
    }
  }
  return spans;
}

/**
 * Parse EBU R128 Summary integrated loudness (LUFS) and true peak (dBTP).
 * @param {string} stderr
 * @returns {{ integratedLufs: number | null, truePeakDbtp: number | null }}
 */
export function parseEbur128Summary(stderr) {
  const summaryIndex = stderr.lastIndexOf("Summary:");
  const block = summaryIndex >= 0 ? stderr.slice(summaryIndex) : stderr;
  const iMatch = /\bI:\s*(-?[0-9.]+)\s*LUFS/.exec(block);
  const peakMatch = /\bPeak:\s*(-?[0-9.]+)\s*dBFS/.exec(block);
  const integratedLufs = iMatch && Number.isFinite(Number(iMatch[1])) ? round3(Number(iMatch[1])) : null;
  const truePeakDbtp = peakMatch && Number.isFinite(Number(peakMatch[1])) ? round3(Number(peakMatch[1])) : null;
  return { integratedLufs, truePeakDbtp };
}

/**
 * Run strict mechanical probes on an MP4 file.
 * @param {string} filePath
 * @param {StrictProbeOptions} options
 * @returns {StrictProbeResult}
 */
export function runStrictVideoProbes(filePath, options) {
  const maxFreezeSec = typeof options.maxFreezeSec === "number" && options.maxFreezeSec > 0
    ? options.maxFreezeSec
    : DEFAULT_MAX_FREEZE_SEC;
  const maxSilenceSec = typeof options.maxSilenceSec === "number" && options.maxSilenceSec > 0
    ? options.maxSilenceSec
    : DEFAULT_MAX_SILENCE_SEC;
  const maxAvDeltaMs = typeof options.maxAvDeltaMs === "number" && options.maxAvDeltaMs > 0
    ? options.maxAvDeltaMs
    : DEFAULT_MAX_AV_DELTA_MS;
  const minBlackSec = typeof options.minBlackSec === "number" && options.minBlackSec > 0
    ? options.minBlackSec
    : DEFAULT_MIN_BLACK_SEC;

  /** @type {string[]} */
  const problems = [];
  /** @type {TimeSpan[]} */
  let blackSpans = [];
  /** @type {TimeSpan[]} */
  let freezeSpans = [];
  /** @type {TimeSpan[]} */
  let silenceSpans = [];
  /** @type {number | null} */
  let integratedLufs = null;
  /** @type {number | null} */
  let truePeakDbtp = null;
  /** @type {number | null} */
  let avDeltaMs = null;
  let cfrOk = true;

  if (options.avgFps !== null && options.rFps !== null && Math.abs(options.avgFps - options.rFps) > 0.5) {
    cfrOk = false;
    problems.push(`fps variable detectado (avg=${round3(options.avgFps)}, r=${round3(options.rFps)}; se requiere CFR)`);
  }
  if (typeof options.expectFps === "number" && Number.isFinite(options.expectFps) && options.expectFps > 0) {
    const actualFps = options.avgFps ?? options.rFps ?? 0;
    if (Math.abs(actualFps - options.expectFps) > 0.5) {
      problems.push(`fps distinto al esperado: ${round3(actualFps)} fps (esperado ${options.expectFps})`);
    }
  }

  if (!options.allowSilent && options.videoDurationSec !== null && options.audioDurationSec !== null) {
    avDeltaMs = round3(Math.abs(options.videoDurationSec - options.audioDurationSec) * 1000);
    if (avDeltaMs > maxAvDeltaMs) {
      problems.push(`desfase de duración video/audio: ${avDeltaMs} ms (máximo ${maxAvDeltaMs} ms)`);
    }
  }

  const videoProbe = runFfmpegProbe([
    "-i", filePath,
    "-vf", `blackdetect=d=${minBlackSec}:pix_th=0.10,freezedetect=n=-60dB:d=${maxFreezeSec}`,
    "-an",
    "-f", "null",
    "-",
  ]);
  if (!videoProbe.ok) {
    problems.push(`falló inspección estricta de video: ${videoProbe.error}`);
  } else {
    blackSpans = parseBlackSpans(videoProbe.stderr);
    for (const span of blackSpans) {
      problems.push(`cuadro negro detectado en ${fmtTime(span.startSec)}–${fmtTime(span.endSec)} (${span.durationSec}s)`);
    }
    freezeSpans = parseFreezeSpans(videoProbe.stderr, options.durationSec);
    for (const span of freezeSpans) {
      problems.push(`pantalla congelada detectada en ${fmtTime(span.startSec)}–${fmtTime(span.endSec)} (${span.durationSec}s > ${maxFreezeSec}s)`);
    }
  }

  if (!options.allowSilent && options.hasAudio) {
    const audioProbe = runFfmpegProbe([
      "-i", filePath,
      "-vn",
      "-af", `silencedetect=n=-45dB:d=${maxSilenceSec},ebur128=peak=true`,
      "-f", "null",
      "-",
    ]);
    if (!audioProbe.ok) {
      problems.push(`falló inspección estricta de audio: ${audioProbe.error}`);
    } else {
      silenceSpans = parseSilenceSpans(audioProbe.stderr, options.durationSec);
      for (const span of silenceSpans) {
        problems.push(`silencio prolongado detectado en ${fmtTime(span.startSec)}–${fmtTime(span.endSec)} (${span.durationSec}s)`);
      }
      const loudness = parseEbur128Summary(audioProbe.stderr);
      integratedLufs = loudness.integratedLufs;
      truePeakDbtp = loudness.truePeakDbtp;
      if (integratedLufs !== null && integratedLufs <= -55) {
        problems.push(`pista de audio prácticamente muda (${integratedLufs} LUFS)`);
      }
      if (truePeakDbtp !== null && truePeakDbtp > -0.2) {
        problems.push(`audio con pico cercano a saturación (${truePeakDbtp} dBTP > -0.2 dBTP)`);
      }
    }
  }

  return {
    blackSpans,
    freezeSpans,
    silenceSpans,
    integratedLufs,
    truePeakDbtp,
    avDeltaMs,
    cfrOk,
    problems,
  };
}
