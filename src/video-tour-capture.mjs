// @ts-check
// Chapter capture coordinator: CDP screencast with live beat assertions + native clip wrapper.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_FORBIDDEN_DOM_PATTERNS } from "./video-tour-schema.mjs";
import { launchChromeCdp, runBrowserAction, sleep, waitPageSettled } from "./video-tour-cdp.mjs";
import { buildSyncedChapterAudio, probeDurationSec } from "./video-tour-tts.mjs";

/**
 * @typedef {{
 *   chapterId: string,
 *   videoPath: string,
 *   audioPath: string,
 *   durationSec: number,
 *   rawFrames: number,
 *   beats: Array<{
 *     beatId: string,
 *     startSec: number,
 *     endSec: number,
 *     audioDurationSec: number,
 *     assertionsPassed: string[],
 *   }>,
 * }} ChapterCaptureResult
 */

/**
 * Evaluate mandatory live beat assertions during capture. Aborts chapter immediately on defect.
 * @param {import("./video-tour-cdp.mjs").CdpClient} cdp
 * @param {import("./video-tour-schema.mjs").BeatAssertion} assertion
 * @returns {Promise<{ ok: boolean, passed: string[], failures: string[] }>}
 */
async function evaluateBeatAssertions(cdp, assertion) {
  const forbidden = assertion.noInternalText
    ? [...new Set([...DEFAULT_FORBIDDEN_DOM_PATTERNS, ...(assertion.forbiddenDomText ?? [])])]
    : (assertion.forbiddenDomText ?? []);

  return cdp.evalJson(`(() => {
    const url = window.location.href;
    const text = document.body?.innerText || '';
    const passed = [];
    const failures = [];

    const urlInc = ${JSON.stringify(assertion.urlIncludes ?? null)};
    if (urlInc) {
      if (url.includes(urlInc)) passed.push('url:' + urlInc);
      else failures.push('URL actual (' + url + ') no contiene «' + urlInc + '»');
    }

    const selVis = ${JSON.stringify(assertion.selectorVisible ?? null)};
    if (selVis) {
      const el = document.querySelector(selVis);
      const r = el ? el.getBoundingClientRect() : null;
      if (r && r.width > 0 && r.height > 0) passed.push('selector:' + selVis);
      else failures.push('Selector no visible: ' + selVis);
    }

    for (const needle of ${JSON.stringify(assertion.textVisible ?? [])}) {
      if (text.includes(needle)) passed.push('visible:' + needle);
      else failures.push('Texto esperado no visible en pantalla: «' + needle + '»');
    }

    for (const needle of ${JSON.stringify(assertion.textAbsent ?? [])}) {
      if (!text.includes(needle)) passed.push('absent:' + needle);
      else failures.push('Texto prohibido presente en pantalla: «' + needle + '»');
    }

    if (${JSON.stringify(assertion.noSpinners !== false)}) {
      const busy = [...document.querySelectorAll('[aria-busy="true"], button[disabled]')].filter(el => {
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0 || r.bottom <= 0 || r.top >= window.innerHeight) return false;
        if (el.getAttribute('aria-busy') === 'true') return true;
        return /\\.\\.\\.$|…$|cargando|guardando|reservando/i.test((el.textContent || '').trim());
      });
      if (busy.length === 0) passed.push('noSpinners');
      else failures.push('Estado cargando/bloqueado activo en pantalla: «' + (busy[0].textContent || 'aria-busy').trim().slice(0, 60) + '»');
    }

    if (${JSON.stringify(assertion.noBrokenImages !== false)}) {
      const broken = [...document.querySelectorAll('img')].filter(img => {
        const r = img.getBoundingClientRect();
        return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < window.innerHeight && (!img.complete || img.naturalWidth === 0);
      });
      if (broken.length === 0) passed.push('noBrokenImages');
      else failures.push('Imágenes rotas o sin cargar en viewport (' + broken.length + '): ' + (broken[0].getAttribute('src') || broken[0].alt || 'img'));
    }

    if (${JSON.stringify(assertion.noErrorPage !== false)}) {
      const errMatch = /(?:página no encontrada|invitación no encontrada|application error|internal server error|404\s*[-·]\s*not found)/i.exec(text);
      if (!errMatch) passed.push('noErrorPage');
      else failures.push('Pantalla de error/404 detectada: «' + errMatch[0] + '»');
    }

    const wantTheme = ${JSON.stringify(assertion.theme ?? null)};
    if (wantTheme) {
      const isDarkClass = document.documentElement.classList.contains('dark');
      const bg = getComputedStyle(document.body).backgroundColor || '';
      const rgb = bg.match(/\\d+/g)?.map(Number) || [255, 255, 255];
      const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
      const detectedDark = isDarkClass || lum < 0.35;
      if ((wantTheme === 'dark') === detectedDark) passed.push('theme:' + wantTheme);
      else failures.push('Tema esperado «' + wantTheme + '», pero se observó ' + (detectedDark ? 'oscuro' : 'claro') + ' (bg=' + bg + ')');
    }

    for (const devStr of ${JSON.stringify(forbidden)}) {
      if (text.includes(devStr)) failures.push('Etiqueta interna visible en pantalla: «' + devStr + '»');
    }
    if (${JSON.stringify(forbidden.length > 0)} && !failures.some(f => f.startsWith('Etiqueta interna'))) {
      passed.push('noInternalText');
    }

    return { ok: failures.length === 0, passed, failures };
  })()`);
}

/**
 * Capture a web chapter live via Chrome CDP screencast, paced to pre-synthesized beat audio.
 * @param {{
 *   spec: import("./video-tour-schema.mjs").NormalizedTourSpec,
 *   chapter: import("./video-tour-schema.mjs").TourChapter,
 *   audio: import("./video-tour-tts.mjs").ChapterAudioResult,
 *   workDir: string,
 * }} opts
 * @returns {Promise<ChapterCaptureResult>}
 */
export async function captureWebChapter(opts) {
  const { spec, chapter, audio, workDir } = opts;
  const vp = chapter.viewport ?? { width: spec.app.width, height: spec.app.height, deviceScaleFactor: 2 };
  const framesDir = path.join(workDir, `frames-${chapter.id}`);
  rmSync(framesDir, { recursive: true, force: true });
  mkdirSync(framesDir, { recursive: true });

  const { client, cleanup } = await launchChromeCdp(vp);
  /** @type {Array<{ file: string, tsSec: number }>} */
  const frames = [];
  let frameIndex = 0;

  try {
    await client.send("Page.enable");
    await client.send("Runtime.enable");
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: vp.deviceScaleFactor ?? 2,
      mobile: vp.width <= 500,
    });

    const initialTheme = chapter.theme ?? (spec.app.theme === "dark" ? "dark" : "light");
    await client.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-color-scheme", value: initialTheme }],
    });

    if (chapter.localStorage && Object.keys(chapter.localStorage).length > 0) {
      const initEntries = JSON.stringify(chapter.localStorage);
      await client.send("Page.addScriptToEvaluateOnNewDocument", {
        source: `try { for (const [k, v] of Object.entries(${initEntries})) localStorage.setItem(k, v); } catch {}`,
      });
    }

    await client.send("Page.navigate", { url: /** @type {string} */ (chapter.startUrl) });
    await sleep(350);
    await waitPageSettled(client, {
      waitForText: chapter.waitForText,
      waitForSelector: chapter.waitForSelector,
      timeoutMs: 25_000,
    });

    const startWallMs = Date.now();
    client.on("Page.screencastFrame", (params) => {
      const idx = frameIndex++;
      const file = path.join(framesDir, `f-${String(idx).padStart(6, "0")}.jpg`);
      writeFileSync(file, Buffer.from(params.data, "base64"));
      const relSec = Math.max(0, (Date.now() - startWallMs) / 1000);
      frames.push({ file, tsSec: relSec });
      client.send("Page.screencastFrameAck", { sessionId: params.sessionId }).catch(() => {});
    });

    await client.send("Page.startScreencast", {
      format: "jpeg",
      quality: 92,
      maxWidth: spec.app.width,
      maxHeight: spec.app.height,
      everyNthFrame: 1,
    });

    await client.evalJson("(() => { window.scrollBy(0, 1); window.scrollBy(0, -1); return true; })()");
    await sleep(180);

    /** @type {Array<{ beatId: string, startSec: number, endSec: number, audioDurationSec: number, assertionsPassed: string[] }>} */
    const beatTelemetry = [];
    /** @type {Array<{ wavPath: string, startSec: number, durationSec: number }>} */
    const audioSegments = [];

    for (let i = 0; i < chapter.beats.length; i += 1) {
      const beat = chapter.beats[i];
      const beatAudio = audio.beats[i];
      const beatStartMs = Date.now();
      const beatStartSec = Math.round(((beatStartMs - startWallMs) / 1000) * 1000) / 1000;

      const activeActions = beat.actions.filter((a) => a.type !== "wait");
      const estimatedActionMs = beat.actions.reduce((sum, a) => {
        if (a.type === "wait") return sum + (a.ms ?? 500);
        if (a.type === "scroll" || a.type === "scrollTo") return sum + (a.ms ?? 700);
        if (a.type === "fill" || a.type === "type") return sum + (a.value?.length ?? 8) * (a.charDelayMs ?? 42) + 850;
        return sum + (a.ms ?? 450) + 600;
      }, 0);
      const slackMs = Math.max(0, beatAudio.durationSec * 1000 - estimatedActionMs - beat.holdAfterMs);
      const slots = activeActions.length + 1;
      const paceGapMs = activeActions.length >= 1 && slackMs > 600
        ? Math.min(2800, Math.round(slackMs / slots))
        : 0;

      if (paceGapMs > 300) {
        await sleep(Math.min(1800, paceGapMs));
      }
      for (let aIdx = 0; aIdx < beat.actions.length; aIdx += 1) {
        const action = beat.actions[aIdx];
        await runBrowserAction(client, action);
        if (paceGapMs > 0 && action.type !== "wait" && aIdx < beat.actions.length - 1) {
          await sleep(paceGapMs);
        }
      }

      const check = await evaluateBeatAssertions(client, beat.assert);
      if (!check.ok) {
        const shot = await client.send("Page.captureScreenshot", { format: "png" });
        const diagPath = path.join(workDir, `fail-${chapter.id}-${beat.id}.png`);
        writeFileSync(diagPath, Buffer.from(shot.data, "base64"));
        throw new Error(
          `Aserción fallida en capítulo «${chapter.id}» / beat «${beat.id}»: ${check.failures.join("; ")} ` +
          `(captura diagnóstica: ${diagPath})`,
        );
      }

      const elapsedMs = Date.now() - beatStartMs;
      const targetMs = Math.max(beatAudio.durationSec * 1000 + 350, elapsedMs + beat.holdAfterMs);
      let remainMs = Math.round(targetMs - elapsedMs);
      while (remainMs > 0) {
        const chunk = Math.min(1500, remainMs);
        await sleep(chunk);
        remainMs -= chunk;
        if (remainMs > 300) {
          await client.evalJson("(() => { document.documentElement.dataset.dsTick = String(Date.now()); })()").catch(() => {});
        }
      }

      const beatEndSec = Math.round(((Date.now() - startWallMs) / 1000) * 1000) / 1000;
      beatTelemetry.push({
        beatId: beat.id,
        startSec: beatStartSec,
        endSec: beatEndSec,
        audioDurationSec: beatAudio.durationSec,
        assertionsPassed: check.passed,
      });
      audioSegments.push({ wavPath: beatAudio.wavPath, startSec: beatStartSec, durationSec: beatAudio.durationSec });
    }

    const totalWallSec = Math.max(1, Math.round(((Date.now() - startWallMs) / 1000) * 1000) / 1000);
    await client.send("Page.stopScreencast").catch(() => {});
    await sleep(120);

    if (frames.length === 0) {
      const shot = await client.send("Page.captureScreenshot", { format: "jpeg", quality: 92 });
      const fallback = path.join(framesDir, "f-000000.jpg");
      writeFileSync(fallback, Buffer.from(shot.data, "base64"));
      frames.push({ file: fallback, tsSec: 0 });
    }

    const concatPath = path.join(workDir, `${chapter.id}-frames.ffconcat`);
    const lines = ["ffconcat version 1.0"];
    const finalDur = Math.max(totalWallSec, beatTelemetry[beatTelemetry.length - 1]?.endSec ?? totalWallSec);
    // Keep strictly monotonic wall-clock relative timestamps locked to the audio beat clock.
    /** @type {Array<{ file: string, tsSec: number }>} */
    const timeline = [];
    for (const frame of frames) {
      const ts = Math.min(finalDur, Math.max(0, frame.tsSec));
      if (timeline.length === 0 || ts - timeline[timeline.length - 1].tsSec >= 0.004) {
        timeline.push({ file: frame.file, tsSec: ts });
      }
    }
    if (timeline.length === 0) timeline.push(frames[0]);
    for (let i = 0; i < timeline.length; i += 1) {
      const currStart = i === 0 ? 0 : timeline[i].tsSec;
      const nextStart = i < timeline.length - 1 ? timeline[i + 1].tsSec : finalDur;
      const dur = Math.max(0.001, nextStart - currStart);
      lines.push(`file '${timeline[i].file.replaceAll("'", "'\\''")}'`);
      lines.push(`duration ${dur.toFixed(6)}`);
    }
    lines.push(`file '${timeline[timeline.length - 1].file.replaceAll("'", "'\\''")}'`);
    writeFileSync(concatPath, `${lines.join("\n")}\n`);

    const syncedAudio = path.join(workDir, `${chapter.id}-synced.wav`);
    const chapterVideo = path.join(workDir, `${chapter.id}-raw.mp4`);
    buildSyncedChapterAudio({
      chapterId: chapter.id,
      beatSegments: audioSegments,
      totalDurationSec: finalDur,
      destWav: syncedAudio,
    });

    const padColor = spec.app.bgColor.replace(/^#/, "0x");
    execFileSync(
      "ffmpeg",
      [
        "-nostdin", "-y", "-v", "error",
        "-f", "concat", "-safe", "0", "-i", concatPath,
        "-i", syncedAudio,
        "-vf", `fps=${spec.app.fps}:round=near,scale=${spec.app.width}:${spec.app.height}:flags=lanczos:force_original_aspect_ratio=decrease,pad=${spec.app.width}:${spec.app.height}:(ow-iw)/2:(oh-ih)/2:color=${padColor},format=yuv420p`,
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-r", String(spec.app.fps), "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ac", "1", "-ar", "48000",
        "-t", finalDur.toFixed(3),
        "-movflags", "+faststart",
        chapterVideo,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );

    return {
      chapterId: chapter.id,
      videoPath: chapterVideo,
      audioPath: syncedAudio,
      durationSec: probeDurationSec(chapterVideo),
      rawFrames: frames.length,
      beats: beatTelemetry,
    };
  } finally {
    cleanup();
    try { rmSync(framesDir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
}

/**
 * Capture or wrap a native mobile (`ios`/`android`) or external clip chapter cleanly
 * without destructive speedup (`setpts`), padding smoothly to the chapter narration duration.
 * @param {{
 *   spec: import("./video-tour-schema.mjs").NormalizedTourSpec,
 *   chapter: import("./video-tour-schema.mjs").TourChapter,
 *   audio: import("./video-tour-tts.mjs").ChapterAudioResult,
 *   workDir: string,
 * }} opts
 * @returns {ChapterCaptureResult}
 */
export function captureExternalClipChapter(opts) {
  const { spec, chapter, audio, workDir } = opts;
  if (chapter.captureCommand && chapter.captureCommand.length > 0) {
    const [cmd, ...args] = chapter.captureCommand;
    execFileSync(cmd, args, { stdio: "inherit" });
  }
  const sourceClip = chapter.clip;
  if (!sourceClip || !existsSync(sourceClip)) {
    throw new Error(`No se encontró el clip grabado para capítulo «${chapter.id}»: ${sourceClip ?? "sin ruta"}`);
  }
  const clipDur = probeDurationSec(sourceClip);
  const targetDur = Math.max(audio.durationSec + 0.35, clipDur);
  const chapterVideo = path.join(workDir, `${chapter.id}-raw.mp4`);
  const padColor = spec.app.bgColor.replace(/^#/, "0x");
  const tailPad = Math.max(0, targetDur - clipDur + 0.25);

  execFileSync(
    "ffmpeg",
    [
      "-nostdin", "-y", "-v", "error",
      "-i", sourceClip,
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
      assertionsPassed: [`clip:${path.basename(sourceClip)}`],
    })),
  };
}
