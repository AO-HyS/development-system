// @ts-check
import { basename, dirname, resolve } from "node:path";
import { local } from "./lectura-local.mjs";

// One explicit T3 run, never a bill or an estimate of a whole delivery.
/** @typedef {{ entrada: number, cacheLeida: number, cacheEscrita: number, salida: number }} Tokens */
/** @typedef {{ fuente: string, modeloConsumo: string, llamadas: number|null, tokens: Tokens, estimacionPi: number|null, importeDeclarado: number|null }} Consumo */
/** @typedef {{ desde: string, modeloConsumo: string, llamadas: number, tokens: Tokens }} Tramo */
/** @typedef {{ modelo: string|null, estado: string, inicio: string, fin: string, intento: string,
 * archivo: string|null, turno: string|null, alcance: string|null, cobertura: string|null,
 * entrada: number|null, salida: number|null, lectura: number|null, escritura: number|null, modelos: number|null, modeloUso: string|null }} Turno */

/** @param {unknown} n */
const count = n => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
/** @param {string|null} id @returns {id is string} */
const model = id => typeof id === "string" && /^[\w.-]+(?:\/[\w.-]+)?$/.test(id) && id.length <= 120;
/** @param {Tokens} t */
const valid = t => Object.values(t).every(count) && t.cacheLeida + t.cacheEscrita <= t.entrada
  && Number.isSafeInteger(t.entrada + t.salida) && t.entrada + t.salida > 0;

/** @param {Turno} t @returns {Consumo|null} */
function t3(t) {
  if (t.alcance !== "main_agent" || t.cobertura !== "complete" || t.modelos !== 1 || !model(t.modeloUso)
    || (t.modelo !== null && t.modeloUso !== t.modelo)
    || t.entrada === null || t.salida === null || t.lectura === null || t.escritura !== 0) return null;
  // T3 includes cache hits in inputTokens. Do not add them again.
  const tokens = { entrada: t.entrada, cacheLeida: t.lectura, cacheEscrita: 0, salida: t.salida };
  return valid(tokens) ? { fuente: "T3", modeloConsumo: t.modeloUso, llamadas: null, tokens, estimacionPi: null, importeDeclarado: null } : null;
}

/** Pi v3 nativeTurnRef identifies the initiating user entry, not the final assistant entry.
 * Project numbers only, discarding content in memory. Do not select another file by time or cwd.
 * @param {string} home @param {Turno} t @returns {{consumo: Consumo|null, tramos: Tramo[]}|null} */
function pi(home, t) {
  const file = t.archivo;
  if (!model(t.modelo) || !file || !t.turno || !/^[a-f0-9]{8}$/.test(t.turno) || resolve(file) !== file
    || dirname(dirname(file)) !== resolve(home, ".pi/agent/sessions")
    || !/^--[^/]+--$/.test(basename(dirname(file)))) return null;
  const name = /^(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z)_([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\.jsonl$/.exec(basename(file));
  if (!name) return null;
  const lines = local(file, 32 * 1024 * 1024).toString("utf8").trimEnd().split("\n");
  const session = JSON.parse(lines[0]);
  if (session.type !== "session" || session.version !== 3 || session.id !== name[2]
    || session.timestamp.replace(/[:.]/g, "-") !== name[1] || !(Date.parse(session.timestamp) <= Date.parse(t.inicio))) return null;

  /** @type {Tramo[]} */
  const tramos = [];
  let tokens = { entrada: 0, cacheLeida: 0, cacheEscrita: 0, salida: 0 };
  let desde = "inicio", split = false;
  const ids = new Set();
  let previous = null, complete = false, calls = 0, lastTime = Date.parse(t.inicio);
  /** @type {number|null} */
  let estimate = 0;
  /** @type {number|null} */
  let declared = 0;
  for (let i = 1; i < lines.length; i++) {
    const item = JSON.parse(lines[i]);
    if (item.type === "session" || typeof item.id !== "string" || !/^[a-f0-9]{8}$/.test(item.id) || ids.has(item.id)) return null;
    ids.add(item.id);
    const msg = item.type === "message" ? item.message : null;
    const time = Date.parse(item.timestamp);
    if (previous === null && item.id !== t.turno) continue;
    if (complete && time > Date.parse(t.fin)) continue;
    if (!(time >= lastTime && time <= Date.parse(t.fin))) return null;
    lastTime = time;
    if (previous === null) {
      if (msg?.role !== "user") return null;
      previous = item.id;
      continue;
    }
    if (complete || item.parentId !== previous) return null;
    previous = item.id;
    // Only these v3 metadata entries neither insert messages nor carry usage.
    // In particular, custom_message, branch_summary, context_edit, usage,
    // model changes and unknown entry types cannot yield a complete receipt.
    if (["custom", "label", "session_info", "thinking_level_change"].includes(item.type)) continue;
    if (item.type !== "compaction" && (!msg || typeof msg !== "object" || Array.isArray(msg))) return null;
    // Pi may inject notifications as user messages during a long T3 run.
    // Keep contiguous observations, never infer a human intervention or a total.
    if (msg?.role === "user" || item.type === "compaction") {
      if (calls && !valid(tokens)) return null;
      if (calls) tramos.push({ desde, modeloConsumo: t.modelo, llamadas: calls, tokens });
      if (tramos.length >= 64) return null;
      split = true;
      desde = msg?.role === "user" ? "otra entrada" : "compactación";
      calls = 0;
      tokens = { entrada: 0, cacheLeida: 0, cacheEscrita: 0, salida: 0 };
      estimate = declared = null;
      continue;
    }
    if (msg.role === "toolResult" || msg.role === "system") continue;
    if (msg.role !== "assistant" || t.modelo !== msg.provider + "/" + msg.model
      || !["toolUse", "stop"].includes(msg.stopReason)) return null;
    const u = msg.usage;
    if (!u || ![u.input, u.cacheRead, u.cacheWrite, u.output, u.totalTokens].every(count)
      || !u.totalTokens || u.input + u.cacheRead + u.cacheWrite + u.output !== u.totalTokens) return null;
    // Pi splits new input, cache hits and cache creation. Reasoning is already in output.
    tokens.entrada += u.input + u.cacheRead + u.cacheWrite;
    tokens.cacheLeida += u.cacheRead;
    tokens.cacheEscrita += u.cacheWrite;
    tokens.salida += u.output;
    const amount = u.cost?.total;
    const bill = u.cost?.totalFromProvider;
    const known = Number.isFinite(amount) && amount > 0;
    estimate = estimate !== null && known && (bill === false || bill === undefined) ? estimate + amount : null;
    declared = declared !== null && known && bill === true ? declared + amount : null;
    calls++;
    complete = msg.stopReason === "stop";
  }
  if (!complete || !calls || !valid(tokens)) return null;
  if (split) {
    tramos.push({ desde, modeloConsumo: t.modelo, llamadas: calls, tokens });
    return { consumo: null, tramos };
  }
  return { consumo: { fuente: "Pi local", modeloConsumo: t.modelo, llamadas: calls, tokens,
    estimacionPi: Number.isFinite(estimate) ? estimate : null, importeDeclarado: Number.isFinite(declared) ? declared : null }, tramos };
}

/** @param {string} home @param {{host:string, inicio:string, fin:string|null, estado:string, intentos:number, datos:string}} row */
export function usoDelTurno(home, row) {
  const start = Date.parse(row.inicio), end = Date.parse(row.fin ?? "");
  const segundos = end >= start ? (end - start) / 1000 : null;
  const base = { segundos, intentos: row.intentos, tramos: /** @type {Tramo[]} */ ([]),
    alcance: "Solo el agente principal de la ejecución seleccionada. Sin hijos, cuota ni coste total de entrega." };
  /** @param {string} motivo */
  const missing = motivo => ({ ...base, consumo: null, motivo });
  if (row.estado !== "completed" || segundos === null) return missing("Ejecución sin cierre confirmado.");
  if (row.intentos !== 1) return missing("Sin intento único. No se suman reintentos.");
  try {
    /** @type {Turno[]} */
    const turns = JSON.parse(row.datos);
    const t = turns[0];
    if (turns.length !== 1 || t.estado !== "completed" || t.intento !== "completed"
      || !(start <= Date.parse(t.inicio) && Date.parse(t.inicio) <= Date.parse(t.fin) && Date.parse(t.fin) <= end))
      return missing("No hay un único turno completo con tiempos confirmados.");
    const consumo = t3(t);
    if (consumo) return { ...base, consumo, motivo: null };
    const native = row.host === "pi" && t.cobertura == null ? pi(home, t) : null;
    if (native) return { ...base, ...native, motivo: native.consumo ? null :
      "Pi local · " + native.tramos.length + " tramos observados. Hay otras entradas o compactaciones. Sin total ni importe." };
  } catch { /* Unreadable, corrupt or rotated native receipts never expose their paths or content. */ }
  return missing("Sin recibo completo atribuible. El consumo es desconocido.");
}

/** @param {ReturnType<typeof usoDelTurno>} value */
export function detalleTramos({ tramos }) {
  return tramos.map(({ desde, llamadas, tokens: t }, i) =>
    "Tramo " + (i + 1) + " · " + desde + " · " + llamadas + " llamadas · " + t.entrada +
    " tokens de entrada (incluyen " + t.cacheLeida + " de caché leída y " + t.cacheEscrita + " escrita) · " + t.salida + " de salida");
}

/** @param {ReturnType<typeof usoDelTurno>} value */
export function resumenUso(value) {
  const { segundos, consumo: c } = value;
  const wall = segundos === null ? "Sin duración confirmada" : segundos + " s de solicitud a cierre";
  if (!c) return wall + " · " + value.motivo;
  const { entrada, cacheLeida, cacheEscrita, salida } = c.tokens;
  const cost = c.importeDeclarado !== null ? "Importe comunicado a Pi por el proveedor en USD " + c.importeDeclarado.toPrecision(5)
    : c.estimacionPi !== null ? "Estimación de catálogo de Pi en USD " + c.estimacionPi.toPrecision(5) + " · cobro desconocido"
    : "Cobro desconocido";
  return wall + " · Consumo según " + c.fuente + " (" + c.modeloConsumo + ") · " + entrada + " tokens de entrada (incluyen " + cacheLeida
    + " de caché leída y " + cacheEscrita + " escrita) · " + salida + " de salida. " + cost + ".";
}
