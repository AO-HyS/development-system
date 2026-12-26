// @ts-check
// CLI entry point for `development-system video-tour` (init | lint | build | chapters).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { checkVideo } from "./video-check.mjs";
import { renderBloodshotSurfaceChapter } from "./video-bloodshot.mjs";
import { assembleMasterTour, formatShareableChapters } from "./video-tour-assemble.mjs";
import { captureExternalClipChapter, captureWebChapter } from "./video-tour-capture.mjs";
import { loadAndLintTourSpec, selectTourChapters, SLUG_RE } from "./video-tour-schema.mjs";
import { probeDurationSec, synthesizeChapterAudio } from "./video-tour-tts.mjs";

export const VIDEO_TOUR_USAGE =
  "init <slug> [--home <dir>] [--json] | lint <tour.json> [--json] | " +
  "build <tour.json> [--output <mp4>] [--solo-flujo <flow>] [--capitulos <a,b>] [--solo-capitulo <id>] [--fps 30|60] [--skip-strict] [--home <dir>] [--json] | " +
  "chapters <report.json> [--json]";

const PURE_INLINE_BLOODSHOT_GENERATORS = new Set(["solid", "gradient", "text", "path", "particles", "adjustment"]);

/**
 * Collect resolved media file stats referenced by a Bloodshot JSON project (including nested
 * `comp` projects and custom font files) so cache reuse invalidates whenever any external
 * dependency changes. Returns `{ cacheable: false }` when an object media source cannot be
 * fingerprinted conclusively.
 * @param {string} projectPath
 * @param {Set<string>} [visited]
 * @returns {{ cacheable: boolean, deps: Array<{ key: string, resolved: string, size: number, mtimeMs: number }> }}
 */
function bloodshotProjectDependencyStats(projectPath, visited = new Set()) {
  const rawAbs = path.resolve(projectPath);
  let absProject = rawAbs;
  try { absProject = realpathSync(rawAbs); } catch { /* keep rawAbs */ }
  if (visited.has(absProject)) return { cacheable: false, deps: [] };
  visited.add(absProject);
  try {
    const raw = readFileSync(absProject, "utf8");
    const parsed = JSON.parse(raw);
    const media = parsed?.media;
    if (!media || typeof media !== "object" || Array.isArray(media)) {
      return { cacheable: true, deps: [] };
    }
    const baseDir = path.dirname(absProject);
    /** @type {Array<{ key: string, resolved: string, size: number, mtimeMs: number }>} */
    const deps = [];
    /** @param {string} rawPath */
    const resolveExisting = (rawPath) => {
      const candidate = path.isAbsolute(rawPath) ? rawPath : path.resolve(baseDir, rawPath);
      if (existsSync(candidate)) return candidate;
      const fromCwd = path.resolve(rawPath);
      return existsSync(fromCwd) ? fromCwd : null;
    };

    for (const [key, value] of Object.entries(media)) {
      if (typeof value === "string") {
        if (!value.trim()) continue;
        const resolved = resolveExisting(value);
        if (!resolved) return { cacheable: false, deps: [] };
        const st = statSync(resolved);
        deps.push({ key: `${absProject}#${key}`, resolved, size: st.size, mtimeMs: Math.trunc(st.mtimeMs) });
        continue;
      }
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        return { cacheable: false, deps: [] };
      }
      const rec = /** @type {Record<string, unknown>} */ (value);
      const kind = typeof rec.type === "string" ? rec.type : "";
      if (kind === "comp") {
        if (typeof rec.path !== "string" || !rec.path.trim()) return { cacheable: false, deps: [] };
        const childPath = resolveExisting(rec.path);
        if (!childPath) return { cacheable: false, deps: [] };
        const childSt = statSync(childPath);
        deps.push({ key: `${absProject}#${key}`, resolved: childPath, size: childSt.size, mtimeMs: Math.trunc(childSt.mtimeMs) });
        const nested = bloodshotProjectDependencyStats(childPath, visited);
        if (!nested.cacheable) return { cacheable: false, deps: [] };
        deps.push(...nested.deps);
        continue;
      }
      if (!PURE_INLINE_BLOODSHOT_GENERATORS.has(kind)) {
        // Any other object-valued media (e.g. take, plate, external source) cannot be safely cached blindly.
        return { cacheable: false, deps: [] };
      }
      if (typeof rec.font === "string" && rec.font.trim()) {
        const fontFile = resolveExisting(rec.font);
        if (fontFile) {
          const fst = statSync(fontFile);
          deps.push({ key: `${absProject}#${key}:font`, resolved: fontFile, size: fst.size, mtimeMs: Math.trunc(fst.mtimeMs) });
        }
      }
    }
    deps.sort((a, b) => a.key.localeCompare(b.key));
    return { cacheable: true, deps };
  } catch {
    return { cacheable: false, deps: [] };
  }
}

/**
 * Compute deterministic fingerprint for a chapter so `--solo-capitulo` never reuses
 * stale video when narration, audience, visual config, actions, or external clip changed.
 * Returns `null` when a chapter has unresolved/non-fingerprinted dependencies (e.g. `.blood` films).
 * @param {import("./video-tour-schema.mjs").NormalizedTourSpec} spec
 * @param {import("./video-tour-schema.mjs").TourChapter} chapter
 * @returns {string | null}
 */
function chapterFingerprint(spec, chapter) {
  // `.blood` films can import arbitrary modules/assets across the Bloodshot workspace,
  // so never silently reuse a cached chapter when `bloodshotFilm` is used.
  if (chapter.surface === "bloodshot" && chapter.bloodshotFilm) {
    return null;
  }
  let clipStat = null;
  if (chapter.clip && existsSync(chapter.clip)) {
    const st = statSync(chapter.clip);
    clipStat = { size: st.size, mtimeMs: Math.trunc(st.mtimeMs) };
  }
  let bloodshotProjectStat = null;
  let bloodshotProjectDeps = null;
  if (chapter.bloodshotProject) {
    if (!existsSync(chapter.bloodshotProject)) return null;
    const st = statSync(chapter.bloodshotProject);
    bloodshotProjectStat = { size: st.size, mtimeMs: Math.trunc(st.mtimeMs) };
    const depInfo = bloodshotProjectDependencyStats(chapter.bloodshotProject);
    if (!depInfo.cacheable) return null;
    bloodshotProjectDeps = depInfo.deps;
  }
  return createHash("sha256")
    .update(JSON.stringify({
      v: 3,
      app: {
        audience: spec.app.audience,
        voice: spec.app.voice,
        ttsModel: spec.app.ttsModel,
        fps: spec.app.fps,
        width: spec.app.width,
        height: spec.app.height,
        theme: spec.app.theme,
        bgColor: spec.app.bgColor,
        inkColor: spec.app.inkColor,
        accentColor: spec.app.accentColor,
        cardEngine: spec.app.cardEngine,
      },
      chapter,
      clipStat,
      bloodshotProjectStat,
      bloodshotProjectDeps,
    }))
    .digest("hex");
}

/** @param {string} home */
function toursRoot(home) {
  return path.join(home, ".development-system", "private", "tours");
}

/**
 * Scaffold a clean starter `tour.json` outside app repositories.
 * @param {string} slug
 * @param {string} home
 * @param {boolean} json
 */
function runInit(slug, home, json) {
  if (!SLUG_RE.test(slug)) {
    throw new Error(`Slug inválido para video-tour init: ${slug} (usa [a-z0-9_-])`);
  }
  const dir = path.join(toursRoot(home), slug);
  const specPath = path.join(dir, "tour.json");
  if (existsSync(specPath)) {
    throw new Error(`Ya existe una receta en ${specPath}; edítala o usa otro slug`);
  }
  mkdirSync(dir, { recursive: true });
  const starter = {
    version: 1,
    app: {
      name: slug.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      slug,
      tagline: "Recorrido completo de la aplicación",
      audience: "general",
      voice: "Sulafat",
      fps: 30,
      width: 1440,
      height: 900,
      theme: "light",
      bgColor: "#FAF8F2",
      inkColor: "#16202A",
      accentColor: "#1D4ED8",
      cardEngine: "bloodshot",
      musicBed: null,
    },
    chapters: [
      {
        id: "inicio",
        flow: "descubrimiento",
        title: "Portada y propuesta principal",
        role: "Visitante",
        surface: "web",
        startUrl: "https://ejemplo.local/",
        beats: [
          {
            id: "portada",
            narration: "Esta aplicación reúne la operación diaria y la experiencia de tus clientes en un solo lugar claro y ordenado.",
            holdAfterMs: 1200,
            actions: [{ type: "scroll", deltaY: 420, ms: 800 }],
            assert: {
              noSpinners: true,
              noBrokenImages: true,
              noInternalText: true,
            },
          },
        ],
      },
    ],
  };
  writeFileSync(specPath, `${JSON.stringify(starter, null, 2)}\n`, "utf8");
  const result = { ok: true, operation: "video-tour:init", slug, path: specPath };
  return {
    result,
    output: json ? JSON.stringify(result) : `Receta creada: ${specPath}`,
    json,
    code: /** @type {0} */ (0),
  };
}

/** @param {string} specPath @param {boolean} json */
function runLint(specPath, json) {
  const { spec, issues, specPath: absPath } = loadAndLintTourSpec(specPath);
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const ok = Boolean(spec) && errors.length === 0;
  const result = {
    ok,
    operation: "video-tour:lint",
    path: absPath,
    chapters: spec?.chapters.length ?? 0,
    beats: spec ? spec.chapters.reduce((sum, ch) => sum + ch.beats.length, 0) : 0,
    errors,
    warnings,
  };
  const lines = [
    `video-tour lint ${ok ? "PASA" : "NO PASA"}: ${absPath}`,
    `  capítulos=${result.chapters} | beats=${result.beats} | errores=${errors.length} | avisos=${warnings.length}`,
  ];
  for (const issue of issues) {
    const loc = [issue.chapterId, issue.beatId].filter(Boolean).join("/") || "raíz";
    lines.push(`  [${issue.severity.toUpperCase()}] (${loc} · ${issue.rule}) ${issue.message}`);
  }
  return {
    result,
    output: json ? JSON.stringify(result) : lines.join("\n"),
    json,
    code: /** @type {0 | 1} */ (ok ? 0 : 1),
  };
}

/**
 * Run full audio-first pipeline: lint -> cached Gemini TTS -> live capture (or incremental reuse)
 * -> editorial cards + FFMETADATA1 + -16 LUFS mastering -> strict video-check -> tour-report.json.
 * @param {{
 *   specPath: string,
 *   outputPath?: string,
 *   flow?: string,
 *   chapterIds?: string[],
 *   onlyRecaptureChapter?: string,
 *   fpsOverride?: 30 | 60,
 *   skipStrict: boolean,
 *   home: string,
 *   json: boolean,
 * }} opts
 */
async function runBuild(opts) {
  const linted = loadAndLintTourSpec(opts.specPath);
  const lintErrors = linted.issues.filter((i) => i.severity === "error");
  if (!linted.spec || lintErrors.length > 0) {
    const summary = lintErrors.map((e) => `${[e.chapterId, e.beatId].filter(Boolean).join("/") || "raíz"}: ${e.message}`).join("; ");
    throw new Error(`tour.json no pasó lint antes de grabar: ${summary}`);
  }

  const spec = structuredClone(linted.spec);
  if (opts.fpsOverride) spec.app.fps = opts.fpsOverride;

  const selected = selectTourChapters(spec, { flow: opts.flow, chapterIds: opts.chapterIds });
  if (opts.onlyRecaptureChapter && !selected.some((ch) => ch.id === opts.onlyRecaptureChapter)) {
    throw new Error(`--solo-capitulo «${opts.onlyRecaptureChapter}» no está dentro de los capítulos seleccionados`);
  }

  const rootDir = toursRoot(opts.home);
  const appDir = path.join(rootDir, spec.app.slug);
  const cacheDir = path.join(rootDir, "_tts-cache");
  const workDir = path.join(appDir, "chapters");
  mkdirSync(workDir, { recursive: true });

  const suffix = opts.flow ? `-flujo-${opts.flow}` : (opts.chapterIds?.length ? `-${opts.chapterIds.join("-")}` : "-completo");
  const outputPath = path.resolve(opts.outputPath ?? path.join(appDir, `${spec.app.slug}${suffix}.mp4`));
  const reportPath = outputPath.replace(/\.mp4$/i, "") + ".tour-report.json";
  const apiKey = process.env.GEMINI_API_KEY;

  /** @type {Array<{ chapter: import("./video-tour-schema.mjs").TourChapter, videoPath: string, durationSec: number, reused: boolean, ttsCacheHits: number, beats: any[] }>} */
  const builtChapters = [];

  for (const chapter of selected) {
    const existingRaw = path.join(workDir, `${chapter.id}-raw.mp4`);
    const existingMeta = path.join(workDir, `${chapter.id}-meta.json`);
    const fingerprint = chapterFingerprint(spec, chapter);
    let cachedMeta = null;
    if (existsSync(existingMeta)) {
      try { cachedMeta = JSON.parse(readFileSync(existingMeta, "utf8")); } catch { /* noop */ }
    }
    const sourceClipReady = chapter.surface === "web"
      || chapter.surface === "bloodshot"
      || Boolean(chapter.clip && existsSync(chapter.clip));
    const shouldReuse = Boolean(
      fingerprint &&
      opts.onlyRecaptureChapter &&
      chapter.id !== opts.onlyRecaptureChapter &&
      sourceClipReady &&
      existsSync(existingRaw) &&
      cachedMeta?.fingerprint === fingerprint,
    );

    if (shouldReuse) {
      builtChapters.push({
        chapter,
        videoPath: existingRaw,
        durationSec: probeDurationSec(existingRaw),
        reused: true,
        ttsCacheHits: chapter.beats.length,
        beats: Array.isArray(cachedMeta?.beats) ? cachedMeta.beats : [],
      });
      continue;
    }

    const audio = await synthesizeChapterAudio({
      chapter,
      model: spec.app.ttsModel,
      voice: spec.app.voice,
      cacheDir,
      workDir,
      apiKey,
    });
    const ttsCacheHits = audio.beats.filter((b) => b.cached).length;

    const captured = chapter.surface === "web"
      ? await captureWebChapter({ spec, chapter, audio, workDir })
      : chapter.surface === "bloodshot"
        ? renderBloodshotSurfaceChapter({ spec, chapter, audio, workDir, home: opts.home })
        : captureExternalClipChapter({ spec, chapter, audio, workDir });

    const finalFingerprint = chapterFingerprint(spec, chapter);
    writeFileSync(
      existingMeta,
      JSON.stringify({ chapterId: chapter.id, fingerprint: finalFingerprint, durationSec: captured.durationSec, rawFrames: captured.rawFrames, beats: captured.beats }, null, 2) + "\n",
    );

    builtChapters.push({
      chapter,
      videoPath: captured.videoPath,
      durationSec: captured.durationSec,
      reused: false,
      ttsCacheHits,
      beats: captured.beats,
    });
  }

  const assembled = assembleMasterTour({
    spec,
    chapters: builtChapters.map((c) => ({ chapter: c.chapter, videoPath: c.videoPath, durationSec: c.durationSec })),
    outputPath,
    workDir,
    home: opts.home,
  });

  const maxDeclaredHold = Math.max(
    5.5,
    ...selected.flatMap((ch) => ch.beats.map((b) => (typeof b.maxFreezeSec === "number" ? b.maxFreezeSec : 0))),
  );
  const label = `${spec.app.name} — ${opts.flow ? `Flujo ${opts.flow}` : "Recorrido completo"}`;
  const check = checkVideo(outputPath, {
    label,
    strict: !opts.skipStrict,
    expectFps: spec.app.fps,
    maxFreezeSec: maxDeclaredHold,
  });

  const shareableIndex = formatShareableChapters(spec.app.name, assembled.chapters);
  const report = {
    ok: check.ok,
    operation: "video-tour:build",
    app: spec.app.name,
    slug: spec.app.slug,
    audience: spec.app.audience,
    scope: opts.flow ? `flujo:${opts.flow}` : "app",
    specPath: linted.specPath,
    outputPath,
    reportPath,
    durationSec: assembled.durationSec,
    cardEngineRequested: spec.app.cardEngine,
    cardEnginesUsed: assembled.cardEnginesUsed,
    warnings: assembled.warnings,
    chapters: assembled.chapters.map((marker, idx) => ({
      ...marker,
      reused: builtChapters[idx].reused,
      ttsCacheHits: builtChapters[idx].ttsCacheHits,
      beats: builtChapters[idx].beats,
    })),
    shareableIndex,
    videoCheck: check,
    markdownEmbed: check.markdownEmbed,
  };
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  const lines = [
    `video-tour build ${check.ok ? "PASA" : "NO PASA"}: ${outputPath}`,
    `  app=${spec.app.name} | alcance=${report.scope} | duración=${assembled.durationSec}s | capítulos=${assembled.chapters.length} | tarjetas=${assembled.cardEnginesUsed.join(",") || "ninguna"}`,
    `  reutilizados=${builtChapters.filter((c) => c.reused).length}/${builtChapters.length} | reporte=${reportPath}`,
    "",
    shareableIndex,
  ];
  for (const warn of assembled.warnings) lines.push(`  [AVISO] ${warn}`);
  if (check.markdownEmbed) lines.push("", `embed T3: ${check.markdownEmbed}`);
  for (const problem of check.problems) lines.push(`  - ${problem}`);

  return {
    result: report,
    output: opts.json ? JSON.stringify(report) : lines.join("\n"),
    json: opts.json,
    code: /** @type {0 | 1} */ (check.ok ? 0 : 1),
  };
}

/** @param {string} reportPath @param {boolean} json */
function runChapters(reportPath, json) {
  const abs = path.resolve(reportPath);
  if (!existsSync(abs)) throw new Error(`No existe el reporte: ${abs}`);
  const report = JSON.parse(readFileSync(abs, "utf8"));
  const text = report.shareableIndex ?? formatShareableChapters(report.app ?? "Recorrido", report.chapters ?? []);
  return {
    result: { ok: true, operation: "video-tour:chapters", app: report.app, chapters: report.chapters ?? [], text },
    output: json ? JSON.stringify({ app: report.app, chapters: report.chapters ?? [], text }) : text,
    json,
    code: /** @type {0} */ (0),
  };
}

/**
 * Execute `development-system video-tour <subcommand> ...`.
 * @param {string[]} argv
 */
export async function runVideoTourCommand(argv) {
  const sub = argv[0];
  if (!sub || sub === "--help" || sub === "-h") {
    throw new Error(`Uso: development-system video-tour ${VIDEO_TOUR_USAGE}`);
  }
  const json = argv.includes("--json");
  let home = homedir();
  /** @type {string[]} */
  const positional = [];
  /** @type {Record<string, string>} */
  const opts = {};
  let skipStrict = false;

  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") continue;
    if (arg === "--skip-strict") { skipStrict = true; continue; }
    if (["--home", "--output", "--solo-flujo", "--capitulos", "--solo-capitulo", "--fps"].includes(arg)) {
      const value = argv[++i];
      if (value === undefined || value.startsWith("--")) throw new Error(`${arg} necesita un valor`);
      if (arg === "--home") home = path.resolve(value);
      else opts[arg.slice(2)] = value;
      continue;
    }
    if (arg.startsWith("--")) throw new Error(`Opción desconocida para video-tour: ${arg}`);
    positional.push(arg);
  }

  if (sub === "init") {
    if (!positional[0]) throw new Error("Falta <slug>: development-system video-tour init <slug>");
    return runInit(positional[0], home, json);
  }
  if (sub === "lint") {
    if (!positional[0]) throw new Error("Falta <tour.json>: development-system video-tour lint <tour.json>");
    return runLint(positional[0], json);
  }
  if (sub === "chapters") {
    if (!positional[0]) throw new Error("Falta <report.json>: development-system video-tour chapters <report.json>");
    return runChapters(positional[0], json);
  }
  if (sub === "build") {
    if (!positional[0]) throw new Error("Falta <tour.json>: development-system video-tour build <tour.json>");
    let fpsOverride;
    if (opts.fps !== undefined) {
      const n = Number(opts.fps);
      if (n !== 30 && n !== 60) throw new Error("--fps debe ser 30 o 60");
      fpsOverride = /** @type {30 | 60} */ (n);
    }
    let chapterIds;
    if (opts.capitulos !== undefined) {
      chapterIds = opts.capitulos.split(",").map((s) => s.trim()).filter(Boolean);
      if (chapterIds.length === 0) {
        throw new Error("--capitulos requiere al menos un ID de capítulo válido");
      }
    }
    if (opts["solo-flujo"] !== undefined && opts["solo-flujo"].trim().length === 0) {
      throw new Error("--solo-flujo requiere un ID de flujo no vacío");
    }
    if (opts["solo-capitulo"] !== undefined && opts["solo-capitulo"].trim().length === 0) {
      throw new Error("--solo-capitulo requiere un ID de capítulo no vacío");
    }
    return runBuild({
      specPath: positional[0],
      outputPath: opts.output,
      flow: opts["solo-flujo"],
      chapterIds,
      onlyRecaptureChapter: opts["solo-capitulo"],
      fpsOverride,
      skipStrict,
      home,
      json,
    });
  }
  throw new Error(`Subcomando desconocido para video-tour: ${sub}. Uso: development-system video-tour ${VIDEO_TOUR_USAGE}`);
}
