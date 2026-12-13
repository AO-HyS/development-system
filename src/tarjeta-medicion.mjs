// @ts-check
// Manual observations attached to the existing card. No network fetches or release decisions.
import { lstatSync, readlinkSync } from "node:fs";
import { dirname, resolve } from "node:path";

/** @typedef {import("./tarjeta.mjs").Tarjeta} Tarjeta */
/** @typedef {import("./tarjeta.mjs").Resultado} Resultado */
/** @typedef {{dimension:string, dato:string, en:string, veredicto:Resultado['veredicto'], recibo:string}} Observacion */
/** @typedef {{pedidoEn: string|null, metas:Record<string,string>, observaciones:Observacion[], revisiones:({en:string, accion:"quitar"|"cambiar", anterior:import("./tarjeta.mjs").Renglon, previo:Resultado|null}|{en:string, accion:"agregar", alta:import("./tarjeta.mjs").Renglon})[], incompleto:boolean, corteAnterior?:string}} Medicion */
export const dimensiones = [
  "velocidad",
  "fiabilidad",
  "coste",
  "autonomia",
  "ingenieria",
  "diseno",
  "producto",
  "seguridad",
  "operacion",
  "aprendizaje",
];

/** @param {string} name */
export function dimension(name) {
  if (!dimensiones.includes(name)) throw new Error("dimensión inválida, usa " + dimensiones.join(", "));
  return name;
}

/** @param {string} value */
export function instant(value) {
  const date = new Date(value);
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/.test(value) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString() !== value.replace(/(T\d\d:\d\d:\d\d)Z$/, "$1.000Z")
  ) {
    throw new Error("usa una fecha UTC válida, por ejemplo 2026-12-01T00:00:00Z");
  }
  return date.toISOString();
}

/** @param {string} value */
export function receipt(value) {
  if (/[\u0000-\u001f]/.test(value)) throw new Error("recibo inválido");
  if (/^[a-z][\w+.-]*:/i.test(value)) {
    if (!/^https?:\/\/[^/\s]/i.test(value) || /[\s\\]/.test(value)) throw new Error("usa un enlace HTTP(S)");
    let url;
    try {
      url = new URL(value);
    } catch {
      throw new Error("URL de recibo inválida");
    }
    if (url.username || url.password) throw new Error("no incluyas credenciales");
    return url.href;
  }
  let path = resolve(value);
  // Only expand the two system aliases on macOS. Never follow an arbitrary parent link.
  const root = process.platform === "darwin" && path.match(/^\/(?:tmp|var)\//)?.[0].slice(0, -1);
  if (root && lstatSync(root, { throwIfNoEntry: false })?.isSymbolicLink() && readlinkSync(root) === "private" + root) {
    path = "/private" + path;
  }
  if (/(^|\/)\.development-system\/private\/secrets(?:\/|$)/i.test(path.normalize("NFC"))) {
    throw new Error("ubicación de recibo prohibida");
  }
  // Walk from the root to avoid following links to protected folders, including parent links.
  const parts = [];
  for (let p = path; p !== dirname(p); p = dirname(p)) parts.push(p);
  for (const p of parts.reverse()) {
    const info = lstatSync(p, { throwIfNoEntry: false });
    if (!info || info.isSymbolicLink() || (p === path ? !info.isFile() : !info.isDirectory())) {
      throw new Error("el recibo debe ser un archivo regular existente, sin enlaces simbólicos");
    }
  }
  if (!parts.length) throw new Error("el recibo no puede ser un directorio");
  return path;
}

/** @param {Tarjeta} card @param {string[]} [targets] @param {string} [start] @returns {Medicion} */
export function measurement(card, targets = [], start) {
  if (card.medicion) return card.medicion;
  const pedidoEn = start === undefined ? null : instant(start);
  if (pedidoEn && pedidoEn > card.abierta) throw new Error("--pedido-en es posterior a la apertura");
  /** @type {Record<string,string>} */
  const metas = {};
  for (const target of targets) {
    const [name, ...parts] = target.split("=");
    const value = parts.join("=").trim();
    if (!value || Object.hasOwn(metas, dimension(name))) throw new Error("usa --meta dimension=objetivo una vez por dimensión");
    metas[name] = value;
  }
  return (card.medicion = {
    pedidoEn,
    metas,
    observaciones: [],
    revisiones: [],
    incompleto:
      card.terminado.cambiosTrasElSi > 0 ||
      (card.anteriores ?? []).some(a => a.cambiosTrasElSi > 0) ||
      Object.keys(card.resultados).some((n) => !card.terminado.renglones.some((l) => l.n === n)),
  });
}

/** @param {Tarjeta} card */
export function revision(card) {
  return (
    [card.abierta, ...card.terminado.renglones.map((l) => l.desde), ...(card.medicion?.revisiones.map((r) => r.en) ?? [])]
      .sort()
      .at(-1) ?? card.abierta
  );
}

/** @param {Tarjeta} card */
export function marks(card) {
  // Never revive passes invalidated by the pre-4.12 whole-contract cutoff.
  const floor = card.medicion?.corteAnterior ?? revision(card);
  return card.terminado.renglones.map((line) => {
    const current = (card.resultados[line.n] ?? []).filter(item => item.en > floor && item.en > line.desde);
    const last = current.at(-1) ?? null;
    let disponible = false;
    if (last && !/^https?:/i.test(last.recibo)) {
      try { receipt(last.recibo); disponible = true; } catch { /* keep the original verdict */ }
    }
    return { line, last, current, disponible };
  });
}

/** @param {Tarjeta} card */
export function removed(card) {
  return (card.medicion?.revisiones ?? [])
    .flatMap(r => r.accion === "quitar" && r.previo?.veredicto !== "PASA" &&
      !card.terminado.renglones.some(l => l.n === r.anterior.n) ? [r.anterior.n] : []);
}

/** @param {Tarjeta} card @param {boolean} [detail] */
export function summarize(card, detail = false) {
  const m = measurement(card);
  const lines = marks(card);
  const since = revision(card);
  const events = Object.values(card.resultados).flat();
  const pending = lines.filter(l => l.last?.veredicto !== "PASA" || !l.disponible).map((l) => l.line.n);
  const retired = removed(card);
  const onlyRules = !lines.some((l) => l.line.donde !== "regla");
  const origin = m.pedidoEn ?? card.abierta;
  // First concurrent green in the current uninterrupted run of passes on every line.
  const starts = lines.map(({ current }) => {
    let lastGap = current.length - 1;
    while (lastGap >= 0 && current[lastGap].veredicto === "PASA") lastGap--;
    return current[lastGap + 1]?.en;
  });
  const complete =
    !onlyRules &&
    !pending.length &&
    !retired.length &&
    !m.incompleto &&
    card.estado !== "fallida" &&
    !card.cierre.objetivosFaltantes.length;
  const observed = complete ? ([...starts, since].sort().at(-1) ?? null) : null;
  const observations = dimensiones.map((name) => {
    const history = m.observaciones.filter((o) => o.dimension === name);
    const latest = history.at(-1);
    const actual = latest && latest.en > since && !events.some((e) => e.en > latest.en) ? latest : null;
    return {
      dimension: name,
      objetivoFijado: !!m.metas[name],
      estado: actual?.veredicto ?? (history.length ? "DESACTUALIZADA" : "SIN DATO"),
      intentos: history.length,
      fallos: history.filter((o) => o.veredicto === "NO PASA").length,
      ...(detail ? { objetivo: m.metas[name] ?? null, dato: actual?.dato ?? null, en: actual?.en ?? null } : {}),
    };
  });
  return {
    id: card.id,
    repo: card.repo,
    tipo: card.tipo,
    version: card.dsVersion,
    estado: card.estado,
    abierta: card.abierta,
    cerrada: card.cerrada,
    origen: m.pedidoEn ? "pedido" : "apertura",
    primerConjuntoVigente: observed,
    segundosHastaRecibos: observed ? (Date.parse(observed) - Date.parse(origin)) / 1000 : null,
    soloReglas: onlyRules,
    pendientes: pending,
    retiradosPendientes: retired,
    historialIncompleto: m.incompleto,
    fallos: events.filter((e) => e.veredicto === "NO PASA").length,
    noAlcanzados: events.filter((e) => e.veredicto === "NO ALCANZADO").length,
    empujones: card.cierre.empujones,
    correcciones: card.cierre.correcciones,
    dimensiones: observations,
  };
}

/** @param {Tarjeta[]} cards @param {boolean} detail @param {boolean} json */
export function balance(cards, detail, json) {
  const rows = cards.map((c) => summarize(c, detail)).sort((a, b) => b.abierta.localeCompare(a.abierta));
  /** @type {Map<string, {repo:string, version:string, origen:string, tipo:string, total:number, sinCierre:number, fallidas:number, conRecibos:number, segundos:number[], cobertura:Record<string,{conMeta:number,pasa:number,fallo:number,noAlcanzado:number,sinDato:number}>}>} */
  const groups = new Map();
  for (const r of rows) {
    const key = JSON.stringify([r.repo, r.version, r.origen, r.tipo]);
    if (!groups.has(key))
      groups.set(key, {
        repo: r.repo,
        version: r.version,
        origen: r.origen,
        tipo: r.tipo,
        total: 0,
        sinCierre: 0,
        fallidas: 0,
        conRecibos: 0,
        segundos: [],
        cobertura: {},
      });
    const group = groups.get(key);
    if (!group) throw new Error("cohorte ausente");
    for (const d of r.dimensiones) {
      const counts = (group.cobertura[d.dimension] ??= { conMeta: 0, pasa: 0, fallo: 0, noAlcanzado: 0, sinDato: 0 });
      if (d.objetivoFijado) counts.conMeta++;
      if (d.estado === "PASA") counts.pasa++;
      else if (d.estado === "NO PASA") counts.fallo++;
      else if (d.estado === "NO ALCANZADO") counts.noAlcanzado++;
      else counts.sinDato++;
    }
    group.total++;
    if (!r.cerrada) group.sinCierre++;
    if (r.estado === "fallida") group.fallidas++;
    if (r.segundosHastaRecibos !== null) {
      group.conRecibos++;
      group.segundos.push(r.segundosHastaRecibos);
    }
    groups.set(key, group);
  }
  const cohortes = [...groups.values()].map(({ segundos, ...rest }) => {
    segundos.sort((a, b) => a - b);
    const n = segundos.length;
    return {
      ...rest,
      medianaSegundos: n ? (segundos[Math.floor((n - 1) / 2)] + segundos[Math.floor(n / 2)]) / 2 : null,
      p90Segundos: n ? segundos[Math.ceil(0.9 * n) - 1] : null,
    };
  });
  const aviso = "Recibos declarados, sin certificar su contenido. Sin calificación ni autorización de entrega.";
  const result = { ok: true, operation: "tarjeta-balance", aviso, total: rows.length, cohortes, tarjetas: rows };
  const text = [
    aviso,
    ...cohortes.map((g) =>
      [
        g.repo,
        g.version,
        g.tipo,
        "desde " + g.origen,
        g.conRecibos + "/" + g.total + " con recibos de comportamiento",
        "mediana " + (g.medianaSegundos ?? "—") + " s",
        "p90 " + (g.p90Segundos ?? "—") + " s",
        g.sinCierre + " abiertas",
        g.fallidas + " fallidas",
      ].join(" · "),
    ),
  ];
  for (const row of rows) {
    const gaps = [
      ...row.pendientes,
      ...row.retiradosPendientes.map((n) => n + " retirada"),
      ...(row.historialIncompleto ? ["historial incompleto"] : []),
    ];
    const alarms = row.dimensiones
      .filter((d) => d.estado === "NO PASA" || d.estado === "NO ALCANZADO")
      .map((d) => d.dimension + " " + d.estado);
    text.push(
      [
        row.id,
        row.estado,
        row.soloReglas ? "solo reglas o sin líneas" : (row.segundosHastaRecibos ?? "—") + " s",
        row.fallos + " fallos",
        row.noAlcanzados + " sin alcanzar",
        ...gaps,
        ...alarms,
      ].join(" · "),
    );
    if (detail)
      for (const d of row.dimensiones)
        text.push("  " + [d.dimension, d.estado, d.objetivo ?? "sin meta previa", d.dato].filter(Boolean).join(" · "));
  }
  if (!rows.length) text.push("Sin tarjetas en el alcance.");
  return { result, json, output: json ? JSON.stringify(result) : text.join("\n") };
}
