// @ts-check
// Declarative Tour Spec schema, scope filtering, and shift-left external-audience copy lint.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const ALLOWED_VOICES = new Set(["Sulafat", "Kore", "Puck", "Achernar", "Aoede"]);
export const ALLOWED_SURFACES = new Set(["web", "ios", "android", "clip", "bloodshot"]);
export const ALLOWED_CARD_ENGINES = new Set(["bloodshot", "html"]);
export const ALLOWED_AUDIENCES = new Set(["general", "internal"]);
export const ALLOWED_THEMES = new Set(["light", "dark", "mixed"]);
export const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

/**
 * Forbidden patterns in external-facing narration/titles/roles (`audience: "general"`).
 * Keeps every product tour evergreen and shareable with any client, partner, or investor.
 */
export const GENERAL_AUDIENCE_FORBIDDEN = [
  { id: "owner-name", re: /\balejandro\b/iu, reason: "dirigido al dueño en lugar de a cualquier espectador" },
  {
    id: "dev-delivery-voice",
    re: /\b(?:hicimos|corregimos|arreglamos|cambiamos|pediste|solicitaste|te\s+muestro|como\s+me\s+pediste|en\s+esta\s+rama|en\s+este\s+pr|ya\s+qued[oó]\s+listo\s+tu)\b/iu,
    reason: "tono de reporte interno de cambios en lugar de presentación de producto",
  },
  {
    id: "engineering-jargon",
    re: /\b(?:pr\s*#?\d+|pull\s+request|origin\/(?:main|develop)|rama\s+develop|commit|worktree|convex\s+dev|mock(?:ed|s)?|whatsapp\s+falso|break-ui|astro-dev-toolbar|localhost:\d+|qa\s+interno|hardcoded|playwright|cdp|ffprobe|ffmpeg|video-check)\b/iu,
    reason: "jerga técnica o etiquetas internas de desarrollo",
  },
];

/** Default forbidden visible DOM text patterns when `noInternalText` is active. */
export const DEFAULT_FORBIDDEN_DOM_PATTERNS = [
  "WhatsApp falso",
  "SOLO DEVELOP",
  "astro-dev-toolbar",
  "origin/main",
  "Break-UI",
  "Vista de demostración — Cambia el volumen",
];

/**
 * @typedef {{
 *   type: "goto" | "wait" | "click" | "fill" | "type" | "press" | "select" | "scroll" | "scrollTo" | "hover" | "setTheme" | "eval",
 *   url?: string,
 *   selector?: string,
 *   text?: string,
 *   value?: string,
 *   key?: string,
 *   ms?: number,
 *   deltaY?: number,
 *   y?: number,
 *   theme?: "light" | "dark",
 *   script?: string,
 *   charDelayMs?: number,
 * }} TourAction
 */

/**
 * @typedef {{
 *   urlIncludes?: string,
 *   textVisible?: string[],
 *   textAbsent?: string[],
 *   selectorVisible?: string,
 *   noSpinners?: boolean,
 *   noBrokenImages?: boolean,
 *   noErrorPage?: boolean,
 *   theme?: "light" | "dark",
 *   noInternalText?: boolean,
 *   forbiddenDomText?: string[],
 * }} BeatAssertion
 */

/**
 * @typedef {{
 *   id: string,
 *   narration: string,
 *   holdAfterMs: number,
 *   maxFreezeSec?: number,
 *   actions: TourAction[],
 *   assert: BeatAssertion,
 * }} TourBeat
 */

/**
 * @typedef {{
 *   id: string,
 *   flow: string,
 *   title: string,
 *   role: string,
 *   roleTransitionCard: boolean,
 *   surface: "web" | "ios" | "android" | "clip" | "bloodshot",
 *   startUrl?: string,
 *   waitForText?: string,
 *   waitForSelector?: string,
 *   viewport?: { width: number, height: number, deviceScaleFactor?: number },
 *   theme?: "light" | "dark",
 *   localStorage?: Record<string, string>,
 *   clip?: string,
 *   captureCommand?: string[],
 *   bloodshotProject?: string,
 *   bloodshotFilm?: string,
 *   params?: Record<string, string | number | boolean>,
 *   beats: TourBeat[],
 * }} TourChapter
 */

/**
 * @typedef {{
 *   version: 1,
 *   app: {
 *     name: string,
 *     slug: string,
 *     tagline: string,
 *     audience: "general" | "internal",
 *     voice: string,
 *     ttsModel: string,
 *     fps: 30 | 60,
 *     width: number,
 *     height: number,
 *     theme: "light" | "dark" | "mixed",
 *     bgColor: string,
 *     inkColor: string,
 *     accentColor: string,
 *     cardEngine: "bloodshot" | "html",
 *     musicBed: string | null,
 *   },
 *   chapters: TourChapter[],
 * }} NormalizedTourSpec
 */

/**
 * @typedef {{
 *   chapterId: string | null,
 *   beatId: string | null,
 *   severity: "error" | "warning",
 *   rule: string,
 *   message: string,
 * }} TourLintIssue
 */

/** @param {unknown} value */
function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** @param {unknown} value */
function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

/** @param {unknown} value */
function stringList(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
}

/**
 * Parse and validate a `tour.json` file from disk.
 * @param {string} specPath
 * @returns {{ spec: NormalizedTourSpec | null, issues: TourLintIssue[], specPath: string }}
 */
export function loadAndLintTourSpec(specPath) {
  const absPath = path.resolve(specPath);
  /** @type {TourLintIssue[]} */
  const issues = [];
  if (!existsSync(absPath)) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "file-exists", message: `No existe el archivo: ${absPath}` });
    return { spec: null, issues, specPath: absPath };
  }
  let raw;
  try {
    raw = JSON.parse(readFileSync(absPath, "utf8"));
  } catch (error) {
    issues.push({
      chapterId: null,
      beatId: null,
      severity: "error",
      rule: "json-parse",
      message: `JSON inválido en ${absPath}: ${error instanceof Error ? error.message : String(error)}`,
    });
    return { spec: null, issues, specPath: absPath };
  }
  const validated = lintTourObject(raw, path.dirname(absPath));
  return { spec: validated.spec, issues: validated.issues, specPath: absPath };
}

/**
 * Validate raw parsed tour spec and run external-audience copy lint.
 * @param {unknown} raw
 * @param {string} baseDir
 * @returns {{ spec: NormalizedTourSpec | null, issues: TourLintIssue[] }}
 */
export function lintTourObject(raw, baseDir) {
  /** @type {TourLintIssue[]} */
  const issues = [];
  if (!isRecord(raw)) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "schema", message: "La raíz de tour.json debe ser un objeto JSON" });
    return { spec: null, issues };
  }
  const root = /** @type {Record<string, unknown>} */ (raw);
  if (root.version !== 1) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "version", message: "version debe ser 1" });
  }
  const appRaw = isRecord(root.app) ? /** @type {Record<string, unknown>} */ (root.app) : null;
  if (!appRaw) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app", message: "Falta el objeto app" });
    return { spec: null, issues };
  }

  const name = nonEmptyString(appRaw.name);
  const slug = nonEmptyString(appRaw.slug);
  if (!name) issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app.name", message: "app.name es obligatorio" });
  if (!slug || !SLUG_RE.test(slug)) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app.slug", message: "app.slug debe ser un identificador simple [a-z0-9_-]" });
  }

  const audienceRaw = nonEmptyString(appRaw.audience) ?? "general";
  if (!ALLOWED_AUDIENCES.has(audienceRaw)) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app.audience", message: `app.audience inválido: ${audienceRaw}` });
  }
  const audience = /** @type {"general" | "internal"} */ (ALLOWED_AUDIENCES.has(audienceRaw) ? audienceRaw : "general");

  const voice = nonEmptyString(appRaw.voice) ?? "Sulafat";
  if (!ALLOWED_VOICES.has(voice)) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app.voice", message: `Voz Gemini no soportada: ${voice}` });
  }
  const fpsRaw = appRaw.fps === undefined ? 30 : Number(appRaw.fps);
  if (fpsRaw !== 30 && fpsRaw !== 60) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app.fps", message: "app.fps debe ser 30 o 60" });
  }
  const width = appRaw.width === undefined ? 1440 : Number(appRaw.width);
  const height = appRaw.height === undefined ? 900 : Number(appRaw.height);
  if (!Number.isInteger(width) || width < 320 || width % 2 !== 0 || !Number.isInteger(height) || height < 320 || height % 2 !== 0) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app.resolution", message: "app.width y app.height deben ser pares >= 320" });
  }
  const themeRaw = nonEmptyString(appRaw.theme) ?? "light";
  if (!ALLOWED_THEMES.has(themeRaw)) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app.theme", message: `app.theme inválido: ${themeRaw}` });
  }
  const cardEngineRaw = nonEmptyString(appRaw.cardEngine) ?? "bloodshot";
  if (!ALLOWED_CARD_ENGINES.has(cardEngineRaw)) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app.cardEngine", message: `app.cardEngine inválido: ${cardEngineRaw} (usa bloodshot o html)` });
  }
  const cardEngine = /** @type {"bloodshot" | "html"} */ (ALLOWED_CARD_ENGINES.has(cardEngineRaw) ? cardEngineRaw : "bloodshot");
  const musicBedRaw = nonEmptyString(appRaw.musicBed);
  const musicBed = musicBedRaw ? path.resolve(baseDir, musicBedRaw) : null;
  if (musicBed && !existsSync(musicBed)) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "app.musicBed", message: `No existe musicBed: ${musicBed}` });
  }

  if (!Array.isArray(root.chapters) || root.chapters.length === 0) {
    issues.push({ chapterId: null, beatId: null, severity: "error", rule: "chapters", message: "chapters debe tener al menos 1 capítulo" });
    return { spec: null, issues };
  }

  /** @type {Set<string>} */
  const chapterIds = new Set();
  /** @type {TourChapter[]} */
  const chapters = [];
  let prevRole = "";

  for (let idx = 0; idx < root.chapters.length; idx += 1) {
    const item = root.chapters[idx];
    if (!isRecord(item)) {
      issues.push({ chapterId: `#${idx + 1}`, beatId: null, severity: "error", rule: "chapter", message: "Cada capítulo debe ser un objeto" });
      continue;
    }
    const ch = /** @type {Record<string, unknown>} */ (item);
    const id = nonEmptyString(ch.id) ?? `cap-${idx + 1}`;
    if (!SLUG_RE.test(id)) {
      issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.id", message: `ID de capítulo inválido: ${id}` });
    }
    if (chapterIds.has(id)) {
      issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.id", message: `ID de capítulo duplicado: ${id}` });
    }
    chapterIds.add(id);

    const title = nonEmptyString(ch.title) ?? "";
    const role = nonEmptyString(ch.role) ?? "";
    const flow = nonEmptyString(ch.flow) ?? id;
    const surfaceRaw = nonEmptyString(ch.surface) ?? "web";
    if (!title) issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.title", message: "title es obligatorio" });
    if (!role) issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.role", message: "role es obligatorio" });
    if (!ALLOWED_SURFACES.has(surfaceRaw)) {
      issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.surface", message: `surface inválido: ${surfaceRaw}` });
    }
    const surface = /** @type {"web" | "ios" | "android" | "clip" | "bloodshot"} */ (ALLOWED_SURFACES.has(surfaceRaw) ? surfaceRaw : "web");

    if (audience === "general") {
      lintExternalText(title, id, null, "chapter.title", issues);
      lintExternalText(role, id, null, "chapter.role", issues);
    }

    const startUrl = nonEmptyString(ch.startUrl) ?? undefined;
    const clipRaw = nonEmptyString(ch.clip);
    const clip = clipRaw ? path.resolve(baseDir, clipRaw) : undefined;
    const captureCommand = Array.isArray(ch.captureCommand)
      ? ch.captureCommand.filter((arg) => typeof arg === "string")
      : undefined;
    const bloodshotProjectRaw = nonEmptyString(ch.bloodshotProject);
    const bloodshotProject = bloodshotProjectRaw ? path.resolve(baseDir, bloodshotProjectRaw) : undefined;
    const bloodshotFilm = nonEmptyString(ch.bloodshotFilm) ?? undefined;
    /** @type {Record<string, string | number | boolean> | undefined} */
    let params;
    if (ch.params !== undefined) {
      if (!isRecord(ch.params)) {
        issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.params", message: "chapter.params debe ser un objeto clave-valor" });
      } else {
        params = {};
        for (const [k, v] of Object.entries(/** @type {Record<string, unknown>} */ (ch.params))) {
          if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
            params[k] = v;
          } else {
            issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.params", message: `chapter.params.${k} debe ser texto, número o booleano` });
          }
        }
      }
    }

    if (surface === "web" && !startUrl) {
      issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.startUrl", message: "Los capítulos web requieren startUrl" });
    }
    if (surface === "bloodshot") {
      if (!bloodshotProject && !bloodshotFilm) {
        issues.push({
          chapterId: id,
          beatId: null,
          severity: "error",
          rule: "chapter.bloodshot",
          message: "Capítulo bloodshot requiere bloodshotProject (JSON) o bloodshotFilm (película .blood)",
        });
      }
      if (bloodshotProject && !existsSync(bloodshotProject)) {
        issues.push({
          chapterId: id,
          beatId: null,
          severity: "error",
          rule: "chapter.bloodshotProject",
          message: `No existe bloodshotProject: ${bloodshotProject}`,
        });
      }
    } else if (surface !== "web" && !clip) {
      issues.push({
        chapterId: id,
        beatId: null,
        severity: "error",
        rule: "chapter.clip",
        message: `Capítulo ${surface} requiere la ruta de salida clip (aunque use captureCommand)`,
      });
    }
    if (clip && !existsSync(clip) && (!captureCommand || captureCommand.length === 0)) {
      issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.clip", message: `No existe el clip: ${clip}` });
    }

    if (!Array.isArray(ch.beats) || ch.beats.length === 0) {
      issues.push({ chapterId: id, beatId: null, severity: "error", rule: "chapter.beats", message: "Cada capítulo requiere al menos 1 beat" });
      continue;
    }

    /** @type {Set<string>} */
    const beatIds = new Set();
    /** @type {TourBeat[]} */
    const beats = [];
    for (let bIdx = 0; bIdx < ch.beats.length; bIdx += 1) {
      const bItem = ch.beats[bIdx];
      if (!isRecord(bItem)) {
        issues.push({ chapterId: id, beatId: `#${bIdx + 1}`, severity: "error", rule: "beat", message: "Cada beat debe ser un objeto" });
        continue;
      }
      const b = /** @type {Record<string, unknown>} */ (bItem);
      const beatId = nonEmptyString(b.id) ?? `${id}-b${bIdx + 1}`;
      if (beatIds.has(beatId)) {
        issues.push({ chapterId: id, beatId, severity: "error", rule: "beat.id", message: `ID de beat duplicado: ${beatId}` });
      }
      beatIds.add(beatId);

      const narration = nonEmptyString(b.narration) ?? "";
      if (!narration) {
        issues.push({ chapterId: id, beatId, severity: "error", rule: "beat.narration", message: "Cada beat requiere narración no vacía" });
      } else {
        if (narration.length > 900) {
          issues.push({
            chapterId: id,
            beatId,
            severity: "warning",
            rule: "beat.narration-length",
            message: `Narración muy larga (${narration.length} chars); divide en 2 beats para mantener ritmo visual`,
          });
        }
        if (audience === "general") {
          lintExternalText(narration, id, beatId, "beat.narration", issues);
        }
      }

      const holdAfterMs = b.holdAfterMs === undefined ? 1100 : Number(b.holdAfterMs);
      if (!Number.isFinite(holdAfterMs) || holdAfterMs < 0 || holdAfterMs > 15000) {
        issues.push({ chapterId: id, beatId, severity: "error", rule: "beat.holdAfterMs", message: "holdAfterMs debe estar entre 0 y 15000" });
      }

      const maxFreezeSec = b.maxFreezeSec === undefined ? undefined : Number(b.maxFreezeSec);
      const actions = Array.isArray(b.actions) ? /** @type {TourAction[]} */ (b.actions.filter(isRecord)) : [];
      const assertRaw = isRecord(b.assert) ? /** @type {Record<string, unknown>} */ (b.assert) : {};
      /** @type {BeatAssertion} */
      const assert = {
        urlIncludes: nonEmptyString(assertRaw.urlIncludes) ?? undefined,
        textVisible: stringList(assertRaw.textVisible),
        textAbsent: stringList(assertRaw.textAbsent),
        selectorVisible: nonEmptyString(assertRaw.selectorVisible) ?? undefined,
        noSpinners: assertRaw.noSpinners !== false,
        noBrokenImages: assertRaw.noBrokenImages !== false,
        noErrorPage: assertRaw.noErrorPage !== false,
        theme: assertRaw.theme === "light" || assertRaw.theme === "dark" ? assertRaw.theme : undefined,
        noInternalText: assertRaw.noInternalText !== undefined ? Boolean(assertRaw.noInternalText) : audience === "general",
        forbiddenDomText: stringList(assertRaw.forbiddenDomText),
      };

      beats.push({ id: beatId, narration, holdAfterMs, maxFreezeSec, actions, assert });
    }

    const roleTransitionCard = typeof ch.roleTransitionCard === "boolean"
      ? ch.roleTransitionCard
      : (idx === 0 || role !== prevRole);
    prevRole = role;

    const vpRaw = isRecord(ch.viewport) ? /** @type {Record<string, unknown>} */ (ch.viewport) : null;
    const viewport = vpRaw
      ? {
        width: Number(vpRaw.width ?? width),
        height: Number(vpRaw.height ?? height),
        deviceScaleFactor: vpRaw.deviceScaleFactor === undefined ? 2 : Number(vpRaw.deviceScaleFactor),
      }
      : undefined;

    const localStorage = isRecord(ch.localStorage)
      ? Object.fromEntries(
        Object.entries(/** @type {Record<string, unknown>} */ (ch.localStorage))
          .filter(([, v]) => typeof v === "string")
          .map(([k, v]) => [k, String(v)]),
      )
      : undefined;

    chapters.push({
      id,
      flow,
      title,
      role,
      roleTransitionCard,
      surface,
      startUrl,
      waitForText: nonEmptyString(ch.waitForText) ?? undefined,
      waitForSelector: nonEmptyString(ch.waitForSelector) ?? undefined,
      viewport,
      theme: ch.theme === "light" || ch.theme === "dark" ? ch.theme : undefined,
      localStorage,
      clip,
      captureCommand,
      bloodshotProject,
      bloodshotFilm,
      params,
      beats,
    });
  }

  const hasErrors = issues.some((issue) => issue.severity === "error");
  if (hasErrors) return { spec: null, issues };

  /** @type {NormalizedTourSpec} */
  const spec = {
    version: 1,
    app: {
      name: /** @type {string} */ (name),
      slug: /** @type {string} */ (slug),
      tagline: nonEmptyString(appRaw.tagline) ?? "",
      audience,
      voice,
      ttsModel: nonEmptyString(appRaw.ttsModel) ?? process.env.DS_GEMINI_TTS_MODEL ?? "gemini-3.1-flash-tts-preview",
      fps: /** @type {30 | 60} */ (fpsRaw),
      width,
      height,
      theme: /** @type {"light" | "dark" | "mixed"} */ (themeRaw),
      bgColor: nonEmptyString(appRaw.bgColor) ?? "#FAF8F2",
      inkColor: nonEmptyString(appRaw.inkColor) ?? "#16202A",
      accentColor: nonEmptyString(appRaw.accentColor) ?? "#1D4ED8",
      cardEngine,
      musicBed,
    },
    chapters,
  };
  return { spec, issues };
}

/**
 * Scan external-facing copy for owner-directed language or internal dev jargon.
 * @param {string} text
 * @param {string} chapterId
 * @param {string | null} beatId
 * @param {string} field
 * @param {TourLintIssue[]} issues
 */
function lintExternalText(text, chapterId, beatId, field, issues) {
  for (const rule of GENERAL_AUDIENCE_FORBIDDEN) {
    const match = rule.re.exec(text);
    if (match) {
      issues.push({
        chapterId,
        beatId,
        severity: "error",
        rule: `tone:${rule.id}`,
        message: `${field} contiene «${match[0]}» (${rule.reason}); reescríbelo como presentación de producto para cualquier persona`,
      });
    }
  }
}

/**
 * Select subset of chapters when `--solo-flujo` or `--capitulos` is passed.
 * @param {NormalizedTourSpec} spec
 * @param {{ flow?: string, chapterIds?: string[] }} filter
 * @returns {TourChapter[]}
 */
export function selectTourChapters(spec, filter) {
  let selected = spec.chapters;
  if (filter.flow) {
    selected = selected.filter((ch) => ch.flow === filter.flow);
    if (selected.length === 0) {
      const available = [...new Set(spec.chapters.map((ch) => ch.flow))].join(", ");
      throw new Error(`No existe el flujo «${filter.flow}» en tour.json (disponibles: ${available})`);
    }
  }
  if (filter.chapterIds && filter.chapterIds.length > 0) {
    const wanted = new Set(filter.chapterIds);
    selected = selected.filter((ch) => wanted.has(ch.id));
    const found = new Set(selected.map((ch) => ch.id));
    const missing = filter.chapterIds.filter((id) => !found.has(id));
    if (missing.length > 0) {
      throw new Error(`Capítulos no encontrados en tour.json: ${missing.join(", ")}`);
    }
  }
  return selected;
}
