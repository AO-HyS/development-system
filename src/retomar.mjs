// @ts-check
import { homedir } from 'node:os';
import { basename, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { cardPath } from './tarjeta.mjs';
import { marks, summarize } from './tarjeta-medicion.mjs';
import { runContextoCommand } from './contexto.mjs';
import { mapContext, runCoberturaCommand } from './cobertura.mjs';
import { packet } from './lectura-local.mjs';
import { renderResume } from './retomar-vista.mjs';

/** @typedef {import('./tarjeta.mjs').Tarjeta} Card */


/** Omit notes containing links or file locations from the portable view.
 * @param {string|null|undefined} value */
const note = value => value && /https?:\/\/|(?:^|\s)(?:~?\/|[a-z]:\\)/i.test(value) ? '[nota privada]' : value ?? null;

/** Only project fields intended for handoff. Never pass through a card, a URL or tool output.
 * @param {Card} card */
function work(card, revision = '', entorno = '') {
  const summary = summarize(card, true);
  const registro = (card.bitacora ?? []).map(({ en, clase, texto, fuente, n }) => ({ en, clase, texto, fuente, n }));
  const lineas = marks(card).map(({ line, last, disponible }) => ({
    id: line.n, donde: line.donde, texto: line.texto, veredicto: last?.veredicto ?? 'SIN RECIBO',
    nota: note(last?.nota), fecha: last?.en ?? null, referencia: !last ? 'sin referencia' : disponible ? 'archivo disponible' :
      /^https?:/i.test(last.recibo) ? 'enlace sin consultar' : 'archivo sin confirmar',
    coincide: !revision ? null : last?.revision === revision && last.entorno === entorno,
    revisionDeclarada: last?.revision ?? null, entornoDeclarado: last?.entorno ?? null,
    intentos: card.resultados[line.n]?.length ?? 0,
  }));
  const pendientes = lineas.filter(l => l.veredicto !== 'PASA' || l.referencia !== 'archivo disponible' || l.coincide === false);
  const conteos = Object.fromEntries(['PASA', 'NO PASA', 'NO ALCANZADO', 'SIN RECIBO']
    .map(k => [k, lineas.filter(l => l.veredicto === k).length]));
  const contraste = revision ? { revision, entorno, pasesConArchivoCoincidente: lineas.length - pendientes.length } : null;
  const { si, sinEspera, cambiosTrasElSi } = card.terminado;
  const anteriores = (card.anteriores ?? []).map(a => ({ en: a.si?.en ?? null, cambios: a.cambiosTrasElSi }));
  const respuesta = { anteriores, aprobacionRegistrada: si?.en ?? null, sinEspera: note(sinEspera), cambiosTrasElSi };
  const avisos = [
    ...(!si && !sinEspera ? ['Sin aprobación ni vía sin espera registrada.'] : []),
    ...(cambiosTrasElSi ? ['Hubo cambios tras la aprobación. Confirmar el alcance aplicable.'] : []),
    ...(summary.historialIncompleto ? ['Historial incompleto.'] : []),
    ...summary.retiradosPendientes.map(n => n + ' retirado sin pase.'),
    ...card.cierre.objetivosFaltantes.map(t => 'Objetivo fuera del contrato: ' + t),
    ...(!lineas.length ? ['Todavía no hay criterios.'] : []),
    ...(summary.soloReglas && lineas.length ? ['Solo reglas: falta observar el resultado.'] : []),
    ...(card.estado === 'fallida' ? ['Entrega fallida.'] : []),
  ];
  const cola = ['pantalla', 'servidor', 'regla'].map(donde => ({ donde,
    ids: pendientes.filter(l => l.donde === donde).map(l => l.id) }));
  const historial = (card.medicion?.revisiones ?? []).map(r => r.accion === 'agregar'
    ? { en: r.en, accion: r.accion, id: r.alta.n, texto: r.alta.texto, veredicto: null }
    : { en: r.en, accion: r.accion, id: r.anterior.n, texto: r.anterior.texto, veredicto: r.previo?.veredicto ?? 'SIN RECIBO' });
  return { id: card.id, repo: card.repo, estado: card.estado, registro, respuesta, historial, lineas, cola, avisos,
    conteos, contraste, pendientes: pendientes.length, fallos: summary.fallos, dimensiones: summary.dimensiones,
    alcance: 'Veredictos registrados para el contrato. Vigencia en el código y entorno actuales desconocida. No autoriza integrar ni publicar.' };
}

/** @param {string[]} args */
export function resumeData(args) {
  const str = /** @type {const} */ ({ type: 'string' });
  const { values: v } = parseArgs({ args, options: { id: str, home: str, repo: str, hilo: str, ejecucion: str, executor: str,
    revision: str, entorno: str, base: str, actual: str, archivo: { ...str, multiple: true }, html: { type: 'boolean' }, json: { type: 'boolean' } } });
  if (!v.id || (v.html && v.json)) throw new Error('usa retomar --id <tarjeta> [--html | --json]');
  if ((v.base !== undefined || v.actual !== undefined || v.archivo) && (!v.base || !v.actual))
    throw new Error('indica --base y --actual juntos para revisar el mapa');
  const home = resolve(v.home ?? homedir()), dir = resolve(v.repo ?? process.cwd());
  /** @type {Card} */
  const card = packet(cardPath(home, v.id));
  if (card?.id !== v.id || card.schema !== 1) throw new Error('identidad o versión de tarjeta distinta');
  const scope = mapContext(v.revision, v.entorno);
  const entrega = work(card, v.revision, v.entorno);
  const c = runContextoCommand(['--home', home, '--repo', dir,
    ...(v.hilo !== undefined ? ['--hilo', v.hilo] : []), ...(v.ejecucion !== undefined ? ['--ejecucion', v.ejecucion] : []),
    ...(v.executor !== undefined ? ['--executor', v.executor] : [])]).result;
  const contexto = {
    carpeta: basename(dir), coincideNombre: basename(dir).toLowerCase() === card.repo.split('/')[1]?.toLowerCase(),
    version: c.version, instalada: c.instalada, catalogo: c.catalogo, pi: c.piCodeMode, piInstrucciones: c.piInstrucciones,
    piGuarda: c.piGuarda,
    total: c.skills.length, comparadas: c.skills.filter(s => s.executor).length, consulta: c.consultadoEn,
    diferencias: c.skills.filter(s => s.alertas.length).map(s => ({ nombre: s.name, alertas: s.alertas })),
    hooks: [...c.hooks.global.conocidos, ...c.hooks.proyecto.conocidos].map(h => ({
      evento: h.evento, archivo: h.archivo, legible: h.legibleEnRaiz })),
    controles: c.controles, diseno: c.diseno,
    sesion: c.t3 && { host: c.t3.host, ejecucion: c.t3.ejecucion, inicio: c.t3.inicio, estado: c.t3.estado,
      pedido: c.t3.pedido, reportado: c.t3.reportado,
      turnos: c.t3.modelosDeTurno, uso: c.t3.uso, fuentes: c.t3.fuentes, registro: c.t3.registro, truncado: c.t3.truncado, alcance: c.t3.alcance },
  };
  const mapa = v.base && v.actual ? runCoberturaCommand(['--base', v.base, '--actual', v.actual,
    ...(scope ? ['--revision', scope.revision, '--entorno', scope.entorno] : []),
    ...(v.archivo ?? []).flatMap(a => ['--archivo', a])]).result : null;
  const cobertura = mapa && { base: mapa.base, capturas: mapa.capturasBase, sinReferencia: mapa.sinReferencia.length,
    inventarioCompleto: mapa.ok, alcance: mapa.alcance, contraste: mapa.contraste, archivosSinReferencia: mapa.sinReferencia,
    faltantes: mapa.estados.filter(n => n.estado !== 'captura').map(({id, estado}) => ({ id, estado })),
    capitulos: mapa.capitulos, foco: mapa.estados.filter(n => n.tocado).map(n => n.id),
    transiciones: mapa.transiciones.filter(t => t.tocada || t.estado !== 'declarada con capturas').map(t => {
      const [from, to, kind, label] = JSON.parse(t.id);
      return { paso: from + ' → ' + to, accion: label, tipo: kind, estado: t.estado, tocada: t.tocada };
    }) };
  const result = { operation: 'retomar', ok: true, en: new Date().toISOString(), entrega, contexto, cobertura };
  return { result, html: !!v.html, json: !!v.json };
}

/** @param {string[]} args */
export function runRetomarCommand(args) {
  const { result, json, html } = resumeData(args);
  return { result, output: json ? JSON.stringify(result) : renderResume(result, html), json };
}
