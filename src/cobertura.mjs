// @ts-check
import { createHash } from "node:crypto";
import { dirname, extname, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { local, packet } from "./lectura-local.mjs";

/** @param {string} [revision] @param {string} [entorno] */
export function mapContext(revision, entorno) {
  if (revision === undefined && entorno === undefined) return null;
  if (!revision || !entorno || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(revision) || !/^[\w.-]{1,60}$/.test(entorno))
    throw new Error("indica --revision con el SHA completo y --entorno con un nombre corto");
  return { revision, entorno };
}

/** @typedef {ReturnType<typeof mapContext>} Scope */
/** @param {{revision?:unknown,entorno?:unknown}} item @param {Scope} scope */
function mismatch(item, scope) {
  if (!scope) return null;
  if (!item.revision || !item.entorno) return "sin revisión o entorno";
  return item.revision !== scope.revision ? "otra revisión" : item.entorno !== scope.entorno ? "otro entorno" : null;
}

/** @param {string} file @param {Buffer} bytes */
function raster(file, bytes) {
  if (bytes.length < 24) return false;
  const magic = bytes.toString("latin1", 0, 32);
  switch (extname(file).toLowerCase()) {
    case ".png": return magic.startsWith("\x89PNG\r\n\x1a\n") && magic.slice(12, 16) === "IHDR";
    case ".webp": return magic.startsWith("RIFF") && /^WEBPVP8[ LX]/.test(magic.slice(8));
    case ".gif": return /^GIF8[79]a/.test(magic);
    case ".jpeg": case ".jpg": return magic.startsWith("\xff\xd8\xff");
    default: return false;
  }
}

/** @param {string} dir @param {unknown} image @param {unknown} digest @param {{remaining:number} | undefined} budget */
function inspectImage(dir, image, digest, budget) {
  if (typeof image !== "string") return "archivo-inválido";
  const file = resolve(dir, image);
  if (relative(dir, file).startsWith("..") || !/\.(png|webp|gif|jpe?g)$/i.test(file)) return "archivo-inválido";
  if (budget && (typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest))) return "sin huella válida";
  try {
    const bytes = local(file, 10 * 1024 * 1024, budget ? 0 : 32, budget);
    if (!raster(file, bytes)) return "archivo-inválido";
    if (budget && createHash("sha256").update(bytes).digest("hex") !== digest) return "huella distinta";
    return "captura";
  } catch (error) {
    return error instanceof Error && error.message === "presupuesto de lectura agotado" ? "límite de lectura" : "archivo-inválido";
  }
}

/** @param {unknown} s */
function label(s) {
  if (typeof s !== "string" || !s.trim() || s.length > 240 || /[\x00-\x1f]/.test(s)) throw new Error("campo del mapa inválido");
  return s;
}
/** @param {unknown} value */
function id(value) {
  if (!/^[\w-]+$/.test(label(value))) throw new Error("identificador inválido");
  return label(value);
}

/** @param {string} path @param {Scope} [scope] */
function inventory(path, scope = null) {
  const data = packet(path);
  const dir = dirname(resolve(path));
  const budget = scope ? { remaining: 256 * 1024 * 1024 } : undefined;
  if (!Array.isArray(data?.nodes) || !data.nodes.length || !Array.isArray(data.edges)) throw new Error("mapa vacío o inválido");
  const legacy = data.flows === undefined && data.routeCoverage !== undefined;
  const flows = new Set();
  if (!legacy) {
    if (!Array.isArray(data.flows)) throw new Error("faltan flujos");
    for (const flow of data.flows) {
      if (flows.has(id(flow.id))) throw new Error("flujo repetido");
      flows.add(flow.id);
    }
  }
  const nodes = new Map();
  for (const node of data.nodes) {
    const key = id(node.id), flow = id(legacy ? node.group : node.flow);
    if (legacy) flows.add(flow);
    if (!flows.has(flow) || nodes.has(key)) throw new Error("flujo inexistente o estado repetido");
    const fields = [flow, label(node.route), label(node.stateType), node.role, node.dataset, node.viewport];
    for (const value of fields) if (value !== undefined) label(value);
    const evidence = legacy ? (node.verified === true ? "captured" : "code_only") : node.evidence;
    if (!["captured", "mock", "code_only"].includes(evidence)) throw new Error("evidencia desconocida");
    const image = legacy ? "shots/" + node.shot : node.image;
    const status = node.changeStatus === "removed" ? "retirado" : evidence !== "captured" ? evidence :
      mismatch(node, scope) ?? inspectImage(dir, image, node.imageSha256, budget);
    const refs = [node.sourceRef ?? node.source, ...(Array.isArray(node.components) ? node.components : [])]
      .filter(v => typeof v === "string").map(v => v.replace(/:\d+(?::\d+)?$/, ""));
    nodes.set(key, { flow, signature: JSON.stringify(fields), status, refs });
  }
  const edges = new Map();
  for (const edge of data.edges) {
    const from = id(edge.from), to = id(edge.to);
    if (!nodes.has(from) || !nodes.has(to)) throw new Error("transición sin ambos extremos");
    const key = JSON.stringify([from, to, label(edge.kind ?? "nav"), label(edge.label)]);
    if (edges.has(key)) throw new Error("transición duplicada");
    const gap = edge.changeStatus === "removed" ? "retirada" :
      edge.verified !== true ? "sin verificar" : mismatch(edge, scope);
    edges.set(key, { from, to, flow: nodes.get(from).flow, gap });
  }
  return { flows, nodes, edges };
}

/** @param {string[]} args */
export function runCoberturaCommand(args) {
  const { values: { base, actual, archivo, revision, entorno, json = false } } = parseArgs({ args, options: {
    revision: { type: "string" }, entorno: { type: "string" },
    base: { type: "string" }, actual: { type: "string" }, archivo: { type: "string", multiple: true }, json: { type: "boolean" }
  } });
  if (!base || !actual) throw new Error("usa cobertura --base <mapa.json> --actual <mapa.json> [--json]");
  const contraste = mapContext(revision, entorno);
  const before = inventory(base), after = inventory(actual, contraste);
  const flows = [...new Set([...before.flows, ...after.flows])];
  const estados = [...new Set([...before.nodes.keys(), ...after.nodes.keys()])].map(key => {
    const old = before.nodes.get(key), next = after.nodes.get(key);
    const estado = !next ? "ausente" : old && old.signature !== next.signature ? "cambió el contexto" : next.status;
    const tocado = archivo?.some(file => old?.refs.includes(file) || next?.refs.includes(file)) ?? false;
    return { id: key, flujo: (old ?? next).flow, tocado, nuevo: !old, anterior: old?.status ?? null, estado };
  });
  const backed = new Set(estados.filter(n => n.estado === "captura").map(n => n.id));
  const focos = new Set(estados.filter(n => n.tocado).map(n => n.id));
  const transiciones = [...new Set([...before.edges.keys(), ...after.edges.keys()])].map(key => {
    const old = before.edges.get(key), next = after.edges.get(key);
    const estado = !next ? "ausente" : next.gap ? next.gap :
      !backed.has(next.from) || !backed.has(next.to) ? "extremo pendiente" : "declarada con capturas";
    const { from, to } = old ?? next;
    return { id: key, flujo: (old ?? next).flow, tocada: focos.has(from) || focos.has(to), nueva: !old, estado };
  });
  const capitulos = flows.map(flujo => {
    const nodes = estados.filter(n => n.flujo === flujo);
    const edges = transiciones.filter(e => e.flujo === flujo);
    return { flujo, presente: after.flows.has(flujo), base: nodes.filter(n => !n.nuevo).length,
      capturasBase: nodes.filter(n => !n.nuevo && backed.has(n.id)).length,
      nuevos: nodes.filter(n => n.nuevo).length, pendientes: nodes.filter(n => !backed.has(n.id)).map(n => n.id),
      transiciones: edges.length, porRecorrer: edges.filter(e => e.estado !== "declarada con capturas").length };
  });
  const sinReferencia = (archivo ?? []).filter(file => ![...before.nodes.values(), ...after.nodes.values()].some(n => n.refs.includes(file)));
  const gaps = sinReferencia.length > 0 || capitulos.some(c => !c.presente || (!c.base && !c.nuevos) || c.pendientes.length || c.porRecorrer);
  const alcance = (contraste ? "Contraste de revisión, entorno y SHA-256 de cada captura actual." :
    "Inventario histórico y cabeceras de imagen. Vigencia desconocida.") + " Sin aceptación visual ni prueba de ejecución.";
  const result = { operation: "cobertura", ok: !gaps, alcance, contraste,
    base: before.nodes.size, capturasBase: capitulos.reduce((sum, c) => sum + c.capturasBase, 0),
    sinReferencia, capitulos, estados, transiciones };
  const output = [result.alcance, result.capturasBase + "/" + result.base + " estados originales con captura en el mapa actual.",
    ...(contraste ? [contraste.entorno + " / " + contraste.revision,
      ...estados.filter(n => !backed.has(n.id)).map(n => n.id + " · " + n.estado),
      ...transiciones.filter(e => e.estado !== "declarada con capturas").map(e => e.id + " · " + e.estado)] : []),
    ...(archivo ? ["Revisar " + [...focos].join(", ") + " · " + transiciones.filter(e => e.tocada).length +
      " transiciones adyacentes · archivos sin referencia " + sinReferencia.length] : []),
    ...capitulos.map(c => c.flujo + (c.presente ? "" : " ausente") + " · " + c.capturasBase + "/" + c.base +
      " · nuevos " + c.nuevos + " · transiciones pendientes " + c.porRecorrer + "/" + c.transiciones +
      (c.pendientes.length ? " · faltan " + c.pendientes.join(", ") : ""))].join("\n");
  return { result, output: json ? JSON.stringify(result) : output, json, code: gaps ? 2 : 0 };
}
