// @ts-check
// `development-system registro` (3.0.0, propuesta v4 D.14): the minimal record of an independent read of a pull
// request and of the cases it asked for. It is a pull request comment, so it is durable and anyone can rebuild the
// state from GitHub: a Spanish summary followed by `<!-- ds-registro:v1 {json} -->`. Only comments by an account
// that may answer for the repository count (codex-threads.mjs `mayAnswer`: a human owner, member or collaborator),
// and the newest record on a pull request wins.
//
// A record is complete when the verdict is `sin-vivos` (or every live finding has its closing), every needed case
// has a `pass`, no case failed, and every case that could not be reached is covered by the owner's waiver. A waived
// case stays «no alcanzado» everywhere: a waiver is never shown as a pass and is never a production approval.
import { execFileSync } from "node:child_process";
import { mayAnswer } from "./codex-threads.mjs";
import { parsePr } from "./pr-review-status.mjs";
import { checkVideo } from "./video-check.mjs";

const MARKER = "ds-registro:v1";
const ID = /^([A-Za-z][\w.-]*):\s*(\S[\s\S]*)$/;
const ID_ONLY = /^[A-Za-z][\w.-]*$/;
const CASE = /^(pass|fail):\s*([A-Za-z][\w.-]*)\s+(\S[\s\S]*?)\s*=>\s*(\S[\s\S]*)$/;
const FUNCIONAL = /^(pass|fail|no-alcanzado):\s*([A-Za-z][\w.-]*)\s+([^|=>\n]+?)\s*\|\s*(\S[\s\S]*?)\s*=>\s*(\S[\s\S]*)$/;
const EVIDENCE = /^\S[\s\S]*?\s*=>\s*\S[\s\S]*$/;
export const FUNCTIONAL_CUTOFF_ISO = "2026-12-18T17:30:00Z";
export const AUTOR_CUTOFF_ISO = "2026-12-22T06:00:00Z";

/**
 * Legacy pre-cutoff records are accepted only when GitHub's authoritative `comment.created_at` (and `comment.updated_at`
 * when present) strictly predate `cutoffIso`. Missing or invalid timestamps fail closed.
 * @param {string | undefined} commentAt @param {string | undefined} [commentUpdatedAt] @param {string} [cutoffIso]
 */
function isBeforeCutoff(commentAt, commentUpdatedAt, cutoffIso = FUNCTIONAL_CUTOFF_ISO) {
  if (typeof commentAt !== "string") return false;
  const parsed = Date.parse(commentAt);
  const cutoff = Date.parse(cutoffIso);
  if (!Number.isFinite(parsed) || parsed >= cutoff) return false;
  if (commentUpdatedAt === undefined) return true;
  if (typeof commentUpdatedAt !== "string") return false;
  const updated = Date.parse(commentUpdatedAt);
  return Number.isFinite(updated) && updated < cutoff;
}

/** @param {string | undefined} commentAt @param {string | undefined} [commentUpdatedAt] */
export function isLegacyRegistroAllowed(commentAt, commentUpdatedAt) {
  return isBeforeCutoff(commentAt, commentUpdatedAt, FUNCTIONAL_CUTOFF_ISO);
}

/** @param {string | undefined} commentAt @param {string | undefined} [commentUpdatedAt] */
export function isLegacyAutorAllowed(commentAt, commentUpdatedAt) {
  return isBeforeCutoff(commentAt, commentUpdatedAt, AUTOR_CUTOFF_ISO);
}

/**
 * @typedef {{id: string, texto: string}} Entrada
 * @typedef {{estado: "pass" | "fail", id: string, texto: string}} Caso
 * @typedef {{estado: "pass" | "fail" | "no-alcanzado", id: string, actor: string, texto: string}} Funcional
 * @typedef {{path: string, durationSec: number, width: number, height: number, fps: number, hasAudio: boolean, faststart: boolean, embed: string}} VideoRegistro
 * @typedef {{v: 1, pr: string, sha: string, entorno: string, lector: string, lectura: string, veredicto: "sin-vivos" | "vivos", vivos: Entrada[], cerrados: Entrada[], cubre: string[], necesarios: Entrada[], casos: Caso[], noAlcanzados: Entrada[], funcionales?: Funcional[], sinFuncional?: string | null, videos?: VideoRegistro[], dispensa: string | null, dispensaIds?: string[], autor: string | null, lote?: string[], en: string}} Registro
 * @typedef {{completo: boolean, faltas: string[], pasados: string[], funcionalesPasados: string[], noAlcanzados: string[], abiertos: string[]}} Evaluacion
 * @typedef {{registro: Registro | null, error?: string, at: string, updatedAt?: string, autor: string, url: string}} RegistroLeido
 */

/** @param {string[]} args */
export function gh(args) {
  return execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
}

/** @param {string} value @param {string} flag @returns {Entrada} */
function entry(value, flag) {
  const match = ID.exec(value.trim());
  if (!match) throw new Error(`${flag} "${value}": usa "<id>: <texto>", por ejemplo ${flag} "N1: el rol negado no ve la cita"`);
  return { id: match[1], texto: match[2].trim() };
}

/** @param {string} value @returns {Caso} */
function caseOf(value) {
  const match = CASE.exec(value.trim());
  if (!match) throw new Error(`--caso "${value}": usa "pass|fail: <id> <qué se intentó> => <qué se observó>"`);
  return { estado: /** @type {"pass" | "fail"} */ (match[1]), id: match[2], texto: `${match[3].trim()} => ${match[4].trim()}` };
}

/** @param {string} value @returns {Funcional} */
function functionalOf(value) {
  const match = FUNCIONAL.exec(value.trim());
  if (!match) throw new Error(`--funcional "${value}": usa "pass|fail|no-alcanzado: <id> <actor> | <qué se probó y rompió> => <qué se observó>"`);
  return { estado: /** @type {"pass" | "fail" | "no-alcanzado"} */ (match[1]), id: match[2], actor: match[3].trim(), texto: `${match[4].trim()} => ${match[5].trim()}` };
}

/**
 * Normalizes a model label to its provider family (`codex`, `claude`, `gemini`, `deepseek`, `glm`, `devin`) or a
 * stripped canonical identifier so equivalent names like `gpt-6.3-astra` and `Astra 6.3 xhigh` are recognized as the
 * same author/reader family.
 * @param {string} value
 */
function normalizeModelIdentity(value) {
  const clean = value.trim().toLowerCase();
  if (!clean) return "";
  if (/\b(?:codex|astra|sol|terra|gpt-\d)\b/.test(clean)) return "family:codex";
  if (/\b(?:claude|opus|sonnet|haiku|fable)\b/.test(clean)) return "family:claude";
  if (/\b(?:gemini|neon|helium|hydrogen)\b/.test(clean)) return "family:gemini";
  if (/\bdeepseek\b/.test(clean)) return "family:deepseek";
  if (/\bglm\b/.test(clean)) return "family:glm";
  if (/\b(?:devin|swe-2)\b/.test(clean)) return "family:devin";
  return clean.replace(/\b(?:xhigh|high|medium|low|max)\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * The refusals that make a record meaningless, as Spanish sentences; empty when the record holds together. The same
 * checks run when a record is read back, so a comment written by hand cannot skip them.
 * @param {Registro} record @param {{legacyAllowed?: boolean, autorLegacyAllowed?: boolean}} [options] @returns {string[]}
 */
export function refusals(record, options = {}) {
  const legacyAllowed = options.legacyAllowed === true;
  const autorLegacyAllowed = options.autorLegacyAllowed === true;
  /** @type {string[]} */
  const problems = [];
  for (const key of /** @type {const} */ (["sha", "entorno", "lector", "lectura"])) if (!String(record[key] ?? "").trim()) problems.push(`falta --${key}`);
  if (record.veredicto !== "sin-vivos" && record.veredicto !== "vivos") problems.push("--veredicto debe ser sin-vivos o vivos");
  if (!autorLegacyAllowed && !String(record.autor ?? "").trim()) problems.push("falta --autor (modelo que escribió el cambio): sin él no se comprueba la independencia");
  const sameRaw = Boolean(record.autor) && record.lector.trim().toLowerCase() === String(record.autor).trim().toLowerCase();
  const sameNormalized = !autorLegacyAllowed && Boolean(record.autor) && normalizeModelIdentity(record.lector) !== "" && normalizeModelIdentity(record.lector) === normalizeModelIdentity(String(record.autor));
  if (sameRaw || sameNormalized) problems.push(`el lector (${record.lector}) es el mismo modelo o familia que escribió el cambio (${record.autor}): la lectura debe ser independiente`);
  if (record.veredicto === "sin-vivos" && record.vivos.length) problems.push("el veredicto es sin-vivos pero hay --vivo");
  if (record.veredicto === "vivos" && record.vivos.length === 0) problems.push("el veredicto es vivos pero no hay ningún --vivo");
  const vivos = new Set(record.vivos.map((item) => item.id));
  for (const closed of record.cerrados) if (!vivos.has(closed.id)) problems.push(`--cerrado ${closed.id} no es un --vivo`);
  const needed = new Set(record.necesarios.map((item) => item.id));
  for (const item of record.casos) if (!needed.has(item.id)) problems.push(`--caso ${item.id} no está en --necesario`);
  for (const item of record.noAlcanzados) {
    if (!needed.has(item.id)) problems.push(`--no-alcanzado ${item.id} no está en --necesario`);
    if (record.casos.some((done) => done.id === item.id && done.estado === "pass")) problems.push(`${item.id} no puede estar a la vez en «pasó» y en «no alcanzado»`);
  }
  for (const id of record.cubre) if (!/^codex:\d+$/.test(id)) problems.push(`--cubre ${id}: usa codex:<id del hilo>`);
  for (const list of [record.vivos, record.necesarios]) {
    const seen = new Set();
    for (const item of list) { if (seen.has(item.id)) problems.push(`el id ${item.id} se repite`); seen.add(item.id); }
  }
  const hasFunctionalSection = record.funcionales !== undefined || record.sinFuncional !== undefined;
  if (!legacyAllowed || hasFunctionalSection) {
    const funcionales = record.funcionales ?? [];
    const reason = typeof record.sinFuncional === "string" ? record.sinFuncional.trim() : "";
    if (record.sinFuncional !== undefined && record.sinFuncional !== null && !reason) problems.push("--sin-funcional necesita un motivo");
    if (funcionales.length > 0 && reason) problems.push("no uses --funcional junto con --sin-funcional");
    if (funcionales.length === 0 && !reason) problems.push('falta revisión funcional (--funcional "pass|fail|no-alcanzado: F1 <actor> | <flujo y ruptura> => <observado>" o --sin-funcional "<motivo>")');
    const seenFunctional = new Set();
    for (const item of funcionales) {
      if (!ID_ONLY.test(item.id)) problems.push(`--funcional id inválido "${item.id}"`);
      if (needed.has(item.id)) problems.push(`el id ${item.id} no puede usarse a la vez en --necesario y --funcional`);
      if (!item.actor.trim() || /[|\n]|=>/.test(item.actor)) problems.push(`--funcional ${item.id || "(sin id)"} actor inválido`);
      if (!EVIDENCE.test(item.texto.trim())) problems.push(`--funcional ${item.id || "(sin id)"} debe usar "<qué se probó y rompió> => <qué se observó>"`);
      if (seenFunctional.has(item.id)) problems.push(`el id funcional ${item.id} se repite`);
      seenFunctional.add(item.id);
    }
  }
  if (record.videos !== undefined) {
    for (const item of record.videos) {
      if (!item.path.trim()) problems.push("--video sin ruta");
      if (!(item.durationSec > 0) || !(item.width > 0) || !(item.height > 0) || !(item.fps > 0) || item.fps > 120) {
        problems.push(`--video ${item.path || "(vacío)"} tiene metadatos fuera de rango`);
      }
      if (!item.hasAudio) problems.push(`--video ${item.path || "(vacío)"} sin pista de audio AAC`);
      if (!item.faststart) problems.push(`--video ${item.path || "(vacío)"} sin faststart`);
      if (!item.embed.startsWith("![") || item.embed.includes("file://")) {
        problems.push(`--video ${item.path || "(vacío)"} embed inválido (usa ![etiqueta](/ruta/abs.mp4), nunca file://)`);
      }
    }
  }
  if (record.dispensaIds !== undefined) {
    if (record.dispensaIds.length === 0) problems.push("--dispensa-id explícito no puede estar vacío");
    if (!record.dispensa) problems.push("--dispensa-id requiere --dispensa \"<palabras del dueño>\"");
    const waiveable = new Set([
      ...record.noAlcanzados.map((item) => item.id),
      ...(record.funcionales ?? []).filter((item) => item.estado === "no-alcanzado").map((item) => item.id),
    ]);
    const seenDispensa = new Set();
    for (const id of record.dispensaIds) {
      if (!ID_ONLY.test(id)) problems.push(`--dispensa-id inválido "${id}"`);
      else if (!waiveable.has(id)) problems.push(`--dispensa-id ${id} no corresponde a ningún caso ni funcional «no alcanzado»`);
      if (seenDispensa.has(id)) problems.push(`--dispensa-id ${id} se repite`);
      seenDispensa.add(id);
    }
  }
  return problems;
}

/**
 * Whether a record is complete, and what is missing, in Spanish. A waived case is listed as «no alcanzado».
 * Functional `no-alcanzado` entries require explicit ID scoping via `--dispensa-id`; a waiver for a read case
 * never silently clears an unrelated functional check.
 * @param {Registro} record @param {{legacyAllowed?: boolean, autorLegacyAllowed?: boolean}} [options] @returns {Evaluacion}
 */
export function evaluateRegistro(record, options = {}) {
  const faltas = refusals(record, options);
  const closed = new Set(record.cerrados.map((item) => item.id));
  const abiertos = record.vivos.filter((item) => !closed.has(item.id)).map((item) => `${item.id}: ${item.texto}`);
  for (const open of abiertos) faltas.push(`hallazgo vivo abierto ${open}`);
  for (const failed of record.casos.filter((item) => item.estado === "fail")) faltas.push(`caso ${failed.id} falló: ${failed.texto}`);
  const pasados = [];
  const funcionalesPasados = [];
  const noAlcanzados = [];
  const scopedIds = record.dispensaIds !== undefined ? new Set(record.dispensaIds) : null;
  const caseWaived = (/** @type {string} */ id) => Boolean(record.dispensa) && (scopedIds !== null ? scopedIds.has(id) : true);
  const functionalWaived = (/** @type {string} */ id) => Boolean(record.dispensa) && Boolean(scopedIds?.has(id));
  // A read that lists no case proves nothing was walked: the record needs at least one necessary case.
  if (record.necesarios.length === 0) faltas.push("caso necesario: la lectura no listó ninguno (--necesario \"N1: <caso>\")");
  for (const needed of record.necesarios) {
    if (record.casos.some((item) => item.id === needed.id && item.estado === "pass")) { pasados.push(needed.id); continue; }
    if (record.casos.some((item) => item.id === needed.id && item.estado === "fail")) continue;
    const unreached = record.noAlcanzados.find((item) => item.id === needed.id);
    if (unreached) {
      const waived = caseWaived(needed.id);
      noAlcanzados.push(`${needed.id}: ${unreached.texto}${waived ? " (dispensa del dueño)" : ""}`);
      if (!waived) faltas.push(`caso ${needed.id} no alcanzado sin dispensa del dueño: ${unreached.texto}`);
      continue;
    }
    faltas.push(`caso necesario ${needed.id} sin «pass»: ${needed.texto}`);
  }
  for (const item of record.funcionales ?? []) {
    if (item.estado === "pass") { funcionalesPasados.push(item.id); continue; }
    if (item.estado === "fail") { faltas.push(`funcional ${item.id} (${item.actor}) falló: ${item.texto}`); continue; }
    const waived = functionalWaived(item.id);
    noAlcanzados.push(`${item.id} (${item.actor}): ${item.texto}${waived ? " (dispensa del dueño)" : ""}`);
    if (!waived) faltas.push(`funcional ${item.id} (${item.actor}) no alcanzado sin dispensa específica (--dispensa-id ${item.id}): ${item.texto}`);
  }
  return { completo: faltas.length === 0, faltas, pasados, funcionalesPasados, noAlcanzados, abiertos };
}

/** @param {string} actor */
const normalizeActor = (actor) => actor.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Evaluates the newest record on a PR together with prior semantically valid records on the same PR so a newer
 * record cannot silently drop or substitute an affected actor's functional check from an earlier valid record.
 * @param {RegistroLeido[]} registros newest first @returns {Evaluacion}
 */
export function evaluateRegistroHistory(registros) {
  const newest = registros[0];
  if (!newest?.registro) throw new Error("evaluateRegistroHistory requiere un registro más nuevo válido");
  const verdict = evaluateRegistro(newest.registro, {
    legacyAllowed: isLegacyRegistroAllowed(newest.at, newest.updatedAt),
    autorLegacyAllowed: isLegacyAutorAllowed(newest.at, newest.updatedAt),
  });
  /** @type {Map<string, Funcional>} */
  const currentById = new Map((newest.registro.funcionales ?? []).map((item) => [item.id, item]));
  /** @type {Map<string, string>} */
  const priorActors = new Map();
  // Walk oldest-first so the earliest valid record defining an ID pins its actor and double-posting cannot launder a swap.
  for (const older of [...registros.slice(1)].reverse()) {
    if (!older.registro) continue;
    if (refusals(older.registro, {
      legacyAllowed: isLegacyRegistroAllowed(older.at, older.updatedAt),
      autorLegacyAllowed: isLegacyAutorAllowed(older.at, older.updatedAt),
    }).length > 0) continue;
    for (const item of older.registro.funcionales ?? []) {
      if (!priorActors.has(item.id)) priorActors.set(item.id, item.actor);
    }
  }
  const faltas = [...verdict.faltas];
  for (const [id, actor] of priorActors) {
    const current = currentById.get(id);
    if (!current) {
      faltas.push(`funcional ${id} (${actor}) registrado antes en este PR falta en el registro actual`);
      continue;
    }
    if (normalizeActor(current.actor) !== normalizeActor(actor)) {
      faltas.push(`funcional ${id} cambió de actor (${actor} -> ${current.actor}): conserva el mismo actor o registra un id distinto`);
    }
  }
  return { ...verdict, faltas, completo: faltas.length === 0 };
}

/** Text that cannot open or close an HTML comment or fake the record marker. @param {string} value */
const plain = (value) => value.replace(/<!--|-->/g, (match) => (match === "<!--" ? "&lt;!--" : "--&gt;"));

/**
 * The comment: a short Spanish summary, then the record as JSON in a hidden marker (`<` and `>` escaped so the JSON
 * can never close the comment).
 * @param {Registro} record @param {Evaluacion} [evaluated] @returns {string}
 */
export function formatRegistroComment(record, evaluated) {
  const verdict = evaluated ?? evaluateRegistro(record);
  const lines = [`**Registro de lectura** (Development System) de \`${record.sha.slice(0, 12)}\``, ""];
  lines.push(`- Lector: ${plain(record.lector)}${record.autor ? ` · autor del cambio: ${plain(record.autor)}` : ""} · lectura: ${plain(record.lectura)}`);
  lines.push(`- Entorno: ${plain(record.entorno)}`);
  lines.push(`- Veredicto: ${record.veredicto === "sin-vivos" ? "sin hallazgos vivos" : "con hallazgos vivos"}`);
  for (const item of record.vivos) {
    const closing = record.cerrados.find((closed) => closed.id === item.id);
    lines.push(`  - ${plain(item.id)}: ${plain(item.texto)}${closing ? ` — cerrado: ${plain(closing.texto)}` : " — **abierto**"}`);
  }
  if (record.cubre.length) lines.push(`- Lee y cierra los rechazos de Codex: ${record.cubre.join(", ")}`);
  lines.push(`- Casos necesarios:${record.necesarios.length ? "" : " ninguno"}`);
  for (const needed of record.necesarios) {
    const done = record.casos.filter((item) => item.id === needed.id);
    const unreached = record.noAlcanzados.find((item) => item.id === needed.id);
    const state = done.some((item) => item.estado === "fail") ? "falló" : done.some((item) => item.estado === "pass") ? "pasó" : unreached ? "no alcanzado" : "sin correr";
    lines.push(`  - ${plain(needed.id)} ${state}: ${plain(needed.texto)}`);
    for (const item of done) lines.push(`    - ${item.estado}: ${plain(item.texto)}`);
    if (unreached) lines.push(`    - no alcanzado: ${plain(unreached.texto)}`);
  }
  if (record.funcionales !== undefined || record.sinFuncional !== undefined) {
    if (record.sinFuncional) lines.push(`- Revisión funcional end-to-end: no aplica (${plain(record.sinFuncional)})`);
    else {
      lines.push(`- Revisión funcional end-to-end:${record.funcionales?.length ? "" : " ninguno"}`);
      for (const item of record.funcionales ?? []) {
        const label = item.estado === "pass" ? "pasó" : item.estado === "fail" ? "falló" : "no alcanzado";
        lines.push(`  - ${plain(item.id)} ${label} (${plain(item.actor)}): ${plain(item.texto)}`);
      }
    }
  }
  if (record.videos?.length) {
    lines.push("- Videos validados (`video-check`):");
    for (const item of record.videos) {
      lines.push(`  - ${plain(item.path)} (${item.width}x${item.height} @ ${item.fps} fps, ${item.durationSec}s, AAC, faststart)`);
    }
  }
  if (record.dispensa) lines.push(`- Dispensa del dueño para lo no alcanzado${record.dispensaIds?.length ? ` (${record.dispensaIds.join(", ")})` : ""} (no es un pase ni una aprobación de producción): «${plain(record.dispensa)}»`);
  if (record.lote?.length) lines.push(`- Lectura por lote: ${record.lote.join(", ")}`);
  lines.push(`- Estado: ${verdict.completo ? "completo" : `incompleto — ${plain(verdict.faltas.join("; "))}`}`);
  const json = JSON.stringify(record).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
  lines.push("", `<!-- ${MARKER} ${json} -->`);
  return lines.join("\n");
}

const MARKER_OPEN = /<!-- ds-registro:v1\b/g;

/** Index of the last `<!-- ds-registro:v1` opening tag, or -1 when absent. @param {string} text */
function lastRegistroMarkerOpen(text) {
  let last = -1;
  for (const match of text.matchAll(MARKER_OPEN)) last = match.index;
  return last;
}

/** The record a comment body carries (its last marker), or null when it has none; throws when the marker is unreadable. @param {string} body @returns {Registro | null} */
export function parseRegistroComment(body) {
  const text = String(body);
  const lastOpen = lastRegistroMarkerOpen(text);
  if (lastOpen < 0) return null;
  const match = /^<!-- ds-registro:v1 (\{[\s\S]*?\}) -->/.exec(text.slice(lastOpen));
  if (!match) throw new Error("marcador ds-registro:v1 truncado o malformado");
  const raw = JSON.parse(match[1]);
  if (raw?.v !== 1) throw new Error("versión de registro desconocida");
  /** @param {unknown} list */
  const entries = (list) => (Array.isArray(list) ? list.map((item) => ({ id: String(item?.id ?? ""), texto: String(item?.texto ?? "") })) : []);
  const hasFunctionalSection = raw.funcionales !== undefined || raw.sinFuncional !== undefined;
  /** @type {Funcional[] | undefined} */
  let funcionales;
  if (raw.funcionales !== undefined) {
    if (!Array.isArray(raw.funcionales)) throw new Error("funcionales debe ser una lista");
    funcionales = raw.funcionales.map((/** @type {unknown} */ item) => {
      if (item === null || typeof item !== "object" || Array.isArray(item)) throw new Error("entrada funcional malformada");
      const row = /** @type {Record<string, unknown>} */ (item);
      if (row.estado !== "pass" && row.estado !== "fail" && row.estado !== "no-alcanzado") throw new Error("estado funcional inválido");
      if (typeof row.id !== "string" || typeof row.actor !== "string" || typeof row.texto !== "string") throw new Error("campos funcionales deben ser texto");
      return { estado: row.estado, id: row.id, actor: row.actor, texto: row.texto };
    });
  }
  if (raw.sinFuncional !== undefined && raw.sinFuncional !== null && typeof raw.sinFuncional !== "string") {
    throw new Error("sinFuncional debe ser texto");
  }
  /** @type {string[] | undefined} */
  let dispensaIds;
  if (raw.dispensaIds !== undefined) {
    if (!Array.isArray(raw.dispensaIds) || raw.dispensaIds.some((/** @type {unknown} */ id) => typeof id !== "string")) {
      throw new Error("dispensaIds debe ser una lista de texto");
    }
    dispensaIds = raw.dispensaIds.map((/** @type {string} */ id) => id.trim());
  }
  /** @type {VideoRegistro[] | undefined} */
  let videos;
  if (raw.videos !== undefined) {
    if (!Array.isArray(raw.videos)) throw new Error("videos debe ser una lista");
    videos = raw.videos.map((/** @type {unknown} */ item) => {
      if (item === null || typeof item !== "object" || Array.isArray(item)) throw new Error("entrada de video malformada");
      const row = /** @type {Record<string, unknown>} */ (item);
      if (typeof row.path !== "string" || typeof row.embed !== "string") throw new Error("campos de video deben ser texto");
      if (typeof row.durationSec !== "number" || typeof row.width !== "number" || typeof row.height !== "number" || typeof row.fps !== "number") throw new Error("métricas de video deben ser números");
      if (typeof row.hasAudio !== "boolean" || typeof row.faststart !== "boolean") throw new Error("banderas de video deben ser booleanas");
      return { path: row.path, durationSec: row.durationSec, width: row.width, height: row.height, fps: row.fps, hasAudio: row.hasAudio, faststart: row.faststart, embed: row.embed };
    });
  }
  return {
    v: 1, pr: String(raw.pr ?? ""), sha: String(raw.sha ?? ""), entorno: String(raw.entorno ?? ""), lector: String(raw.lector ?? ""), lectura: String(raw.lectura ?? ""),
    veredicto: raw.veredicto, vivos: entries(raw.vivos), cerrados: entries(raw.cerrados), cubre: Array.isArray(raw.cubre) ? raw.cubre.map(String) : [],
    necesarios: entries(raw.necesarios),
    casos: Array.isArray(raw.casos) ? raw.casos.map((/** @type {any} */ item) => ({ estado: item?.estado === "pass" ? "pass" : "fail", id: String(item?.id ?? ""), texto: String(item?.texto ?? "") })) : [],
    noAlcanzados: entries(raw.noAlcanzados),
    ...(hasFunctionalSection ? {
      funcionales: funcionales ?? [],
      sinFuncional: typeof raw.sinFuncional === "string" ? raw.sinFuncional : null,
    } : {}),
    ...(videos !== undefined ? { videos } : {}),
    dispensa: typeof raw.dispensa === "string" && raw.dispensa.trim() ? raw.dispensa : null,
    ...(dispensaIds !== undefined ? { dispensaIds } : {}),
    autor: typeof raw.autor === "string" && raw.autor.trim() ? raw.autor : null, ...(Array.isArray(raw.lote) ? { lote: raw.lote.map(String) } : {}), en: String(raw.en ?? ""),
  };
}

/**
 * Every record on a pull request, newest first, from accounts that may answer for the repository. `comments` are the
 * REST issue comments (the caller may pass the list it already read). An unreadable marker is kept as an error, so
 * the newest record can fail closed instead of being skipped.
 * @param {any[]} comments @returns {RegistroLeido[]}
 */
export function registrosOf(comments) {
  return comments
    .filter((comment) => lastRegistroMarkerOpen(String(comment.body ?? "")) >= 0)
    .filter((comment) => mayAnswer({ author: { __typename: comment.user?.type, login: comment.user?.login }, authorAssociation: comment.author_association }))
    .map((comment) => {
      const base = {
        at: String(comment.created_at),
        ...(comment.updated_at !== undefined ? { updatedAt: String(comment.updated_at) } : {}),
        autor: String(comment.user?.login ?? ""),
        url: String(comment.html_url ?? ""),
      };
      /** @type {RegistroLeido} */
      let read;
      try { read = { ...base, registro: parseRegistroComment(String(comment.body)) }; } catch (error) { read = { ...base, registro: null, error: `registro ilegible: ${error instanceof Error ? error.message : error}` }; }
      const id = Number(comment.id);
      return { read, id: Number.isFinite(id) ? id : null };
    })
    .filter(({ read }) => read.registro !== null || read.error)
    .sort((a, b) => (Date.parse(b.read.at) - Date.parse(a.read.at)) || (a.id !== null && b.id !== null ? b.id - a.id : 0))
    .map(({ read }) => read);
}

/** @param {string} path @returns {any[]} */
const ghList = (path) => JSON.parse(gh(["api", "--paginate", "--slurp", path])).flat();

/** Records of one pull request read from GitHub, newest first. @param {string} owner @param {string} repo @param {number} number */
export const readRegistros = (owner, repo, number) => registrosOf(ghList(`repos/${owner}/${repo}/issues/${number}/comments?per_page=100`));

/**
 * The commit a record may name: the current head of an open pull request, or the last head or merge commit of a
 * merged one. A 7 to 40 hex prefix of that commit is expanded to the full SHA.
 * @param {any} pull @param {string | undefined} given @returns {string}
 */
export function recordSha(pull, given) {
  const head = String(pull.head?.sha ?? "");
  const merge = pull.merged_at ? String(pull.merge_commit_sha ?? "") : "";
  if (pull.state !== "open" && !pull.merged_at) throw new Error(`#${pull.number} está cerrado sin fusionar: no se registra`);
  const allowed = [head, merge].filter(Boolean);
  if (!given) return head;
  if (!/^[0-9a-f]{7,40}$/i.test(given)) throw new Error(`--sha ${given} no es un SHA`);
  const match = allowed.find((sha) => sha.startsWith(given.toLowerCase()));
  if (!match) throw new Error(pull.state === "open"
    ? `--sha ${given} no es la punta actual de #${pull.number} (${head.slice(0, 12)}): lee la punta y registra con --sha ${head}`
    : `--sha ${given} no es la última punta (${head.slice(0, 12)}) ni el commit de fusión (${merge.slice(0, 12)}) de #${pull.number}`);
  return match;
}

/**
 * @typedef {{pr?: string, lote?: string, prs: number[], sha?: string, entorno?: string, lector?: string, lectura?: string, veredicto?: string, vivo: string[], cerrado: string[], cubre: string[], necesario: string[], caso: string[], noAlcanzado: string[], funcional: string[], sinFuncional?: string, video: string[], dispensa?: string, dispensaId: string[], autor?: string, sinPublicar: boolean, json: boolean}} RegistroOptions
 */

/** @param {string[]} argv arguments after `registro` @returns {RegistroOptions} */
export function parseRegistroArgs(argv) {
  /** @type {RegistroOptions} */
  const options = { prs: [], vivo: [], cerrado: [], cubre: [], necesario: [], caso: [], noAlcanzado: [], funcional: [], video: [], dispensaId: [], sinPublicar: false, json: false };
  const single = /** @type {const} */ ({ "--lote": "lote", "--sha": "sha", "--entorno": "entorno", "--lector": "lector", "--lectura": "lectura", "--veredicto": "veredicto", "--sin-funcional": "sinFuncional", "--dispensa": "dispensa", "--autor": "autor" });
  const many = /** @type {const} */ ({ "--vivo": "vivo", "--cerrado": "cerrado", "--cubre": "cubre", "--necesario": "necesario", "--caso": "caso", "--no-alcanzado": "noAlcanzado", "--funcional": "funcional", "--video": "video", "--dispensa-id": "dispensaId" });
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") { options.json = true; continue; }
    if (arg === "--sin-publicar") { options.sinPublicar = true; continue; }
    if (arg in single || arg in many || arg === "--prs") {
      const value = argv[++index];
      if (value === undefined || value.startsWith("--")) throw new Error(`${arg} necesita un valor`);
      if (arg === "--prs") { options.prs = value.split(",").map((item) => Number(item.trim().replace(/^#/, ""))); if (options.prs.some((n) => !Number.isInteger(n) || n <= 0)) throw new Error(`--prs ${value}: usa números separados por comas`); continue; }
      if (arg in single) {
        const key = single[/** @type {keyof typeof single} */ (arg)];
        if (options[key] !== undefined) throw new Error(`${arg} va una sola vez`);
        options[key] = value;
      } else options[many[/** @type {keyof typeof many} */ (arg)]].push(value);
      continue;
    }
    if (arg.startsWith("--")) throw new Error(`opción desconocida para registro: ${arg}`);
    if (options.pr) throw new Error(`registro toma un solo PR; para varios usa --lote <owner/repo> --prs 12,13`);
    options.pr = arg;
  }
  if (options.lote && options.pr) throw new Error("usa <owner/repo#n> o --lote <owner/repo> --prs …, no los dos");
  if (options.lote && options.prs.length === 0) throw new Error("--lote necesita --prs 12,13,14");
  if (!options.lote && options.prs.length) throw new Error("--prs va con --lote <owner/repo>");
  if (!options.lote && !options.pr) throw new Error("falta el PR: development-system registro <owner/repo#n> …");
  if (options.lote && options.sha) throw new Error("con --lote cada PR se registra en su punta: quita --sha");
  if (!options.lote && !options.sha) throw new Error("falta --sha <punta leída>");
  return options;
}

/**
 * Builds the record of one pull request from the options and the commit it names; throws with every refusal.
 * @param {RegistroOptions} options @param {{pr: string, sha: string, lote?: string[], now?: Date}} target @returns {Registro}
 */
export function buildRegistro(options, { pr, sha, lote, now = new Date() }) {
  const veredicto = /** @type {"sin-vivos" | "vivos"} */ (options.veredicto ?? "");
  const dispensaIds = options.dispensaId.flatMap((value) => value.split(",").map((item) => item.trim()).filter(Boolean));
  /** @type {VideoRegistro[] | undefined} */
  let videos;
  if (options.video.length > 0) {
    videos = options.video.map((videoPath) => {
      const checked = checkVideo(videoPath);
      if (!checked.ok || !checked.markdownEmbed) {
        throw new Error(`--video "${videoPath}" rechazado por video-check: ${checked.problems.join("; ")}`);
      }
      return {
        path: checked.path,
        durationSec: checked.durationSec,
        width: checked.width,
        height: checked.height,
        fps: checked.fps,
        hasAudio: checked.hasAudio,
        faststart: checked.faststart,
        embed: checked.markdownEmbed,
      };
    });
  }
  /** @type {Registro} */
  const record = {
    v: 1, pr, sha, entorno: options.entorno ?? "", lector: options.lector ?? "", lectura: options.lectura ?? "", veredicto,
    vivos: options.vivo.map((value) => entry(value, "--vivo")), cerrados: options.cerrado.map((value) => entry(value, "--cerrado")), cubre: [...new Set(options.cubre)],
    necesarios: options.necesario.map((value) => entry(value, "--necesario")), casos: options.caso.map(caseOf), noAlcanzados: options.noAlcanzado.map((value) => entry(value, "--no-alcanzado")),
    funcionales: options.funcional.map(functionalOf), sinFuncional: options.sinFuncional !== undefined ? options.sinFuncional.trim() : null,
    ...(videos !== undefined ? { videos } : {}),
    dispensa: options.dispensa?.trim() ? options.dispensa.trim() : null, ...(options.dispensaId.length ? { dispensaIds } : {}), autor: options.autor?.trim() ? options.autor.trim() : null, ...(lote ? { lote } : {}), en: now.toISOString(),
  };
  const problems = refusals(record);
  if (problems.length) throw new Error(`registro rechazado: ${problems.join("; ")}`);
  return record;
}

/**
 * CLI: validates against GitHub (read-only), then posts one comment per pull request, or prints it with
 * `--sin-publicar`.
 * @param {string[]} argv arguments after `registro`
 */
export function runRegistroCommand(argv) {
  const options = parseRegistroArgs(argv);
  /** @type {{owner: string, repo: string, number: number}[]} */
  let targets;
  if (options.lote) {
    const match = /^([^/\s]+)\/([^/#\s]+)$/.exec(options.lote);
    if (!match) throw new Error(`--lote ${options.lote}: usa <owner/repo>`);
    targets = options.prs.map((number) => ({ owner: match[1], repo: match[2], number }));
  } else targets = [parsePr(/** @type {string} */ (options.pr))];
  const lote = options.lote ? targets.map((target) => `#${target.number}`) : undefined;
  // Every PR is validated (including prior functional history) before anything is posted, so a batch is never half written.
  const records = targets.map((target) => {
    const pull = JSON.parse(gh(["api", `repos/${target.owner}/${target.repo}/pulls/${target.number}`]));
    const sha = recordSha(pull, options.sha);
    const pr = `${target.owner}/${target.repo}#${target.number}`;
    const record = buildRegistro(options, { pr, sha, lote });
    const prior = registrosOf(ghList(`repos/${target.owner}/${target.repo}/issues/${target.number}/comments?per_page=100`));
    const single = evaluateRegistro(record);
    const verdict = evaluateRegistroHistory([{ at: record.en, autor: "", url: "", registro: record }, ...prior]);
    const singleFaults = new Set(single.faltas);
    const historyConflicts = verdict.faltas.filter((fault) => !singleFaults.has(fault));
    return { target, record, verdict, historyConflicts };
  });
  const incompatible = records.filter((entry) => entry.historyConflicts.length > 0);
  if (incompatible.length > 0) {
    const details = incompatible.map((entry) => `${entry.record.pr}: ${entry.historyConflicts.join("; ")}`).join(" | ");
    throw new Error(`registro incompatible con el historial previo: ${details}`);
  }
  const posted = records.map(({ target, record, verdict }) => {
    const body = formatRegistroComment(record, verdict);
    if (options.sinPublicar) return { pr: record.pr, sha: record.sha, completo: verdict.completo, faltas: verdict.faltas, body, url: "" };
    const comment = JSON.parse(gh(["api", `repos/${target.owner}/${target.repo}/issues/${target.number}/comments`, "-f", `body=${body}`]));
    return { pr: record.pr, sha: record.sha, completo: verdict.completo, faltas: verdict.faltas, body, url: String(comment.html_url ?? "") };
  });
  const lines = posted.flatMap((item) => [
    `${item.pr} @ ${item.sha.slice(0, 12)}: registro ${item.completo ? "completo" : `incompleto — ${item.faltas.join("; ")}`}${options.sinPublicar ? " (sin publicar)" : ` publicado: ${item.url}`}`,
    ...(options.sinPublicar ? ["", item.body, ""] : []),
  ]);
  const next = posted.every((item) => item.completo)
    ? `siguiente: development-system listo ${posted[0].pr}${posted.length > 1 ? " (y cada PR del lote)" : ""}`
    : "siguiente: corre o arregla lo que falta y registra de nuevo (el registro más nuevo es el que cuenta)";
  lines.push(next);
  const result = { ok: true, operation: "registro", publicado: !options.sinPublicar, registros: posted.map(({ body, ...rest }) => (options.json ? { ...rest, body } : rest)) };
  return { result, output: options.json ? JSON.stringify(result) : lines.join("\n"), json: options.json };
}
