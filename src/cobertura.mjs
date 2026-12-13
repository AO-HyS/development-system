// @ts-check
import { dirname, extname, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { local, packet } from "./lectura-local.mjs";

/** @param {string} dir @param {unknown} image */
function raster(dir, image) {
  if (typeof image !== "string") return false;
  const file = resolve(dir, image);
  if (relative(dir, file).startsWith("..")) return false;
  try {
    const head = local(file, 10 * 1024 * 1024, 32);
    if (head.length < 24) return false;
    const magic = head.toString("latin1");
    switch (extname(file).toLowerCase()) {
      case ".png": return magic.startsWith("\x89PNG\r\n\x1a\n") && magic.slice(12, 16) === "IHDR";
      case ".webp": return magic.startsWith("RIFF") && /^WEBPVP8[ LX]/.test(magic.slice(8));
      case ".gif": return /^GIF8[79]a/.test(magic);
      case ".jpeg": case ".jpg": return magic.startsWith("\xff\xd8\xff");
      default: return false;
    }
  } catch { return false; }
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

/** @param {string} path */
function inventory(path) {
  const data = packet(path);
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
      raster(dirname(resolve(path)), image) ? "captura" : "archivo-inválido";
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
    edges.set(key, { from, to, flow: nodes.get(from).flow, observed: edge.verified === true });
  }
  return { flows, nodes, edges };
}

/** @param {string[]} args */
export function runCoberturaCommand(args) {
  const { values: { base, actual, archivo, json = false } } = parseArgs({ args, options: {
    base: { type: "string" }, actual: { type: "string" }, archivo: { type: "string", multiple: true }, json: { type: "boolean" }
  } });
  if (!base || !actual) throw new Error("usa cobertura --base <mapa.json> --actual <mapa.json> [--json]");
  const before = inventory(base), after = inventory(actual);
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
    const estado = !next ? "ausente" : !next.observed ? "sin verificar" :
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
  const result = { operation: "cobertura", ok: !gaps, alcance: "Inventario y cabeceras de imagen. Sin aceptación visual ni prueba de ejecución.",
    base: before.nodes.size, capturasBase: capitulos.reduce((sum, c) => sum + c.capturasBase, 0),
    sinReferencia, capitulos, estados, transiciones };
  const output = [result.alcance, result.capturasBase + "/" + result.base + " estados originales con captura en el mapa actual.",
    ...(archivo ? ["Revisar " + [...focos].join(", ") + " · " + transiciones.filter(e => e.tocada).length +
      " transiciones adyacentes · archivos sin referencia " + sinReferencia.length] : []),
    ...capitulos.map(c => c.flujo + (c.presente ? "" : " ausente") + " · " + c.capturasBase + "/" + c.base +
      " · nuevos " + c.nuevos + " · transiciones pendientes " + c.porRecorrer + "/" + c.transiciones +
      (c.pendientes.length ? " · faltan " + c.pendientes.join(", ") : ""))].join("\n");
  return { result, output: json ? JSON.stringify(result) : output, json, code: gaps ? 2 : 0 };
}
