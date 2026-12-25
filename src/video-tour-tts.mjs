// @ts-check
// Audio-first Gemini TTS synthesizer with SHA-256 content-addressed disk cache.
// Never falls back to robotic OS voices; requires GEMINI_API_KEY unless already cached.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const PCM_SAMPLE_RATE = 24000;
const OUT_SAMPLE_RATE = 48000;
const INTER_BEAT_GAP_SEC = 0.35;

export const NARRATOR_STYLE_GENERAL =
  "Español de México natural, cálido y claro. Presentas una aplicación a cualquier persona " +
  "interesada (cliente, socio o equipo), con dicción nítida, ritmo humano sereno y pausas naturales. " +
  "Sin música ni efectos. Lee el texto exactamente como está escrito, sin saludos ni comentarios extra.";

/**
 * @typedef {{
 *   beatId: string,
 *   wavPath: string,
 *   durationSec: number,
 *   cached: boolean,
 *   cacheKey: string,
 * }} BeatAudioResult
 */

/**
 * @typedef {{
 *   chapterId: string,
 *   wavPath: string,
 *   durationSec: number,
 *   beats: Array<BeatAudioResult & { startSec: number, endSec: number }>,
 * }} ChapterAudioResult
 */

/** @param {string} file */
export function probeDurationSec(file) {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  ).trim();
  const value = Number(out);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Duración inválida en audio ${file}: ${out}`);
  }
  return Math.round(value * 1000) / 1000;
}

/**
 * Compute deterministic cache key from model, voice, style, and narration text.
 * @param {{ model: string, voice: string, style: string, text: string }} input
 */
export function ttsCacheKey(input) {
  return createHash("sha256")
    .update(JSON.stringify({ v: 1, model: input.model, voice: input.voice, style: input.style, text: input.text.trim() }))
    .digest("hex")
    .slice(0, 32);
}

/**
 * Call Gemini TTS API and return signed 16-bit LE PCM at 24 kHz mono.
 * @param {{ apiKey: string, model: string, voice: string, style: string, text: string }} opts
 * @returns {Promise<Buffer>}
 */
async function callGeminiTts(opts) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(opts.model)}:generateContent`;
  const payload = {
    contents: [{ parts: [{ text: `${opts.style}\n\n${opts.text}` }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: opts.voice },
        },
      },
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": opts.apiKey,
      },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`Gemini TTS respondió HTTP ${res.status}: ${errBody.slice(0, 240)}`);
  }

  /** @type {any} */
  const json = await res.json();
  const candidate = json?.candidates?.[0];
  if (!candidate || candidate.finishReason !== "STOP") {
    throw new Error(`Gemini TTS no completó (finishReason=${candidate?.finishReason ?? "n/a"})`);
  }
  const part = candidate?.content?.parts?.find((/** @type {any} */ p) => p?.inlineData?.data);
  if (!part?.inlineData?.data) {
    throw new Error("Gemini TTS no devolvió audio inlineData");
  }
  const mime = String(part.inlineData.mimeType ?? "").toLowerCase();
  if (!/^audio\/l16;(?:(?:\s*codec=pcm;)?\s*rate=24000(?:\s*;\s*channels=1)?|\s*channels=1;\s*rate=24000)$/.test(mime)) {
    throw new Error(`Formato de audio inesperado de Gemini TTS: ${mime}`);
  }
  const pcm = Buffer.from(part.inlineData.data, "base64");
  if (pcm.length < 4800 || pcm.length % 2 !== 0) {
    throw new Error(`Buffer PCM inválido de Gemini TTS (${pcm.length} bytes)`);
  }
  return pcm;
}

/**
 * Convert raw 24 kHz mono PCM to clean 48 kHz mono WAV with trimmed edge dead silence.
 * @param {Buffer} pcm
 * @param {string} destWav
 */
function pcmToCleanWav(pcm, destWav) {
  const dir = path.dirname(destWav);
  mkdirSync(dir, { recursive: true });
  const tmpPcm = `${destWav}.tmp.pcm`;
  const tmpWav = `${destWav}.tmp.wav`;
  try {
    writeFileSync(tmpPcm, pcm);
    execFileSync(
      "ffmpeg",
      [
        "-nostdin", "-y", "-v", "error",
        "-f", "s16le", "-ar", String(PCM_SAMPLE_RATE), "-ac", "1", "-i", tmpPcm,
        "-af", "silenceremove=start_periods=1:start_silence=0.1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_silence=0.15:start_threshold=-50dB,areverse,apad=pad_dur=0.12",
        "-ar", String(OUT_SAMPLE_RATE), "-ac", "1", "-c:a", "pcm_s16le",
        tmpWav,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    renameSync(tmpWav, destWav);
  } finally {
    rmSync(tmpPcm, { force: true });
    rmSync(tmpWav, { force: true });
  }
}

/**
 * Synthesize or load cached WAV for one beat.
 * @param {{
 *   beatId: string,
 *   text: string,
 *   model: string,
 *   voice: string,
 *   cacheDir: string,
 *   apiKey: string | undefined,
 *   style?: string,
 * }} opts
 * @returns {Promise<BeatAudioResult>}
 */
export async function synthesizeBeatAudio(opts) {
  const style = opts.style ?? NARRATOR_STYLE_GENERAL;
  const key = ttsCacheKey({ model: opts.model, voice: opts.voice, style, text: opts.text });
  mkdirSync(opts.cacheDir, { recursive: true });
  const wavPath = path.join(opts.cacheDir, `${key}.wav`);
  const metaPath = path.join(opts.cacheDir, `${key}.json`);

  if (existsSync(wavPath) && statSync(wavPath).size > 1000) {
    const durationSec = probeDurationSec(wavPath);
    return { beatId: opts.beatId, wavPath, durationSec, cached: true, cacheKey: key };
  }

  if (!opts.apiKey) {
    throw new Error(
      `Falta GEMINI_API_KEY para sintetizar el beat «${opts.beatId}» (no está en caché). ` +
      "Nunca se sustituye por una voz robótica del sistema.",
    );
  }

  const pcm = await callGeminiTts({
    apiKey: opts.apiKey,
    model: opts.model,
    voice: opts.voice,
    style,
    text: opts.text,
  });
  pcmToCleanWav(pcm, wavPath);
  const durationSec = probeDurationSec(wavPath);
  writeFileSync(
    metaPath,
    JSON.stringify({ cacheKey: key, model: opts.model, voice: opts.voice, durationSec, chars: opts.text.length }, null, 2) + "\n",
  );
  return { beatId: opts.beatId, wavPath, durationSec, cached: false, cacheKey: key };
}

/**
 * Synthesize all beats of a chapter and build the chapter's timeline-aligned WAV.
 * @param {{
 *   chapter: import("./video-tour-schema.mjs").TourChapter,
 *   model: string,
 *   voice: string,
 *   cacheDir: string,
 *   workDir: string,
 *   apiKey: string | undefined,
 * }} opts
 * @returns {Promise<ChapterAudioResult>}
 */
export async function synthesizeChapterAudio(opts) {
  /** @type {Array<BeatAudioResult & { startSec: number, endSec: number }>} */
  const beats = [];
  let cursor = 0;

  for (let idx = 0; idx < opts.chapter.beats.length; idx += 1) {
    const beat = opts.chapter.beats[idx];
    const audio = await synthesizeBeatAudio({
      beatId: beat.id,
      text: beat.narration,
      model: opts.model,
      voice: opts.voice,
      cacheDir: opts.cacheDir,
      apiKey: opts.apiKey,
    });
    const startSec = Math.round(cursor * 1000) / 1000;
    const endSec = Math.round((cursor + audio.durationSec) * 1000) / 1000;
    beats.push({ ...audio, startSec, endSec });
    cursor = endSec + (idx < opts.chapter.beats.length - 1 ? INTER_BEAT_GAP_SEC : 0);
  }

  mkdirSync(opts.workDir, { recursive: true });
  const chapterWav = path.join(opts.workDir, `${opts.chapter.id}.wav`);
  if (beats.length === 1) {
    execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", "-i", beats[0].wavPath, "-ar", String(OUT_SAMPLE_RATE), "-ac", "1", "-c:a", "pcm_s16le", chapterWav]);
  } else {
    /** @type {string[]} */
    const inputs = [];
    /** @type {string[]} */
    const filters = [];
    /** @type {string[]} */
    const concatRefs = [];
    for (let i = 0; i < beats.length; i += 1) {
      inputs.push("-i", beats[i].wavPath);
      if (i < beats.length - 1) {
        filters.push(`[${i}:a]apad=pad_dur=${INTER_BEAT_GAP_SEC}[a${i}]`);
        concatRefs.push(`[a${i}]`);
      } else {
        concatRefs.push(`[${i}:a]`);
      }
    }
    filters.push(`${concatRefs.join("")}concat=n=${beats.length}:v=0:a=1[aout]`);
    execFileSync(
      "ffmpeg",
      ["-nostdin", "-y", "-v", "error", ...inputs, "-filter_complex", filters.join(";"), "-map", "[aout]", "-ar", String(OUT_SAMPLE_RATE), "-ac", "1", "-c:a", "pcm_s16le", chapterWav],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
  }

  const durationSec = probeDurationSec(chapterWav);
  return { chapterId: opts.chapter.id, wavPath: chapterWav, durationSec, beats };
}

/**
 * Rebuild a chapter WAV aligning each beat's narration to exact observed capture timestamps,
 * preventing any cumulative A/V drift even when a live UI action takes longer than planned.
 * @param {{
 *   chapterId: string,
 *   beatSegments: Array<{ wavPath: string, startSec: number, durationSec: number }>,
 *   totalDurationSec: number,
 *   destWav: string,
 * }} opts
 */
export function buildSyncedChapterAudio(opts) {
  mkdirSync(path.dirname(opts.destWav), { recursive: true });
  /** @type {string[]} */
  const inputs = [];
  /** @type {string[]} */
  const filters = [];
  /** @type {string[]} */
  const mixRefs = [];

  for (let i = 0; i < opts.beatSegments.length; i += 1) {
    const seg = opts.beatSegments[i];
    inputs.push("-i", seg.wavPath);
    const delayMs = Math.max(0, Math.round(seg.startSec * 1000));
    filters.push(`[${i}:a]adelay=${delayMs}|${delayMs},aresample=${OUT_SAMPLE_RATE}[b${i}]`);
    mixRefs.push(`[b${i}]`);
  }

  const totalStr = opts.totalDurationSec.toFixed(3);
  if (mixRefs.length === 1) {
    filters.push(`${mixRefs[0]}apad=whole_dur=${totalStr},atrim=duration=${totalStr}[aout]`);
  } else {
    filters.push(`${mixRefs.join("")}amix=inputs=${mixRefs.length}:normalize=0:dropout_transition=0,apad=whole_dur=${totalStr},atrim=duration=${totalStr}[aout]`);
  }

  execFileSync(
    "ffmpeg",
    ["-nostdin", "-y", "-v", "error", ...inputs, "-filter_complex", filters.join(";"), "-map", "[aout]", "-ar", String(OUT_SAMPLE_RATE), "-ac", "1", "-c:a", "pcm_s16le", opts.destWav],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  return probeDurationSec(opts.destWav);
}
