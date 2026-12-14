// @ts-check
// Manual evidence of the same control at different opportunities. No transcript,
// network, package execution, automatic grading or changes to the retro ledger.
import { createHash } from 'node:crypto';
import { lstatSync, opendirSync, readlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { local } from './lectura-local.mjs';
import { similarMistakeIds } from './mistakes.mjs';
import { instant } from './tarjeta-medicion.mjs';

/** @typedef {import('./tarjeta.mjs').Tarjeta} Card */
/** @typedef {{ en:string, causa:string, control:string, revision:string, caso:string, resultado:string, recibo:string, sha256:string }} Observacion */
/** @typedef {Observacion & { tarjeta:string, repo:string, abierta:string, minutos:number|null, empujones:number|null }} Row */
const outcomes = ['ajuste','bloqueado','valido','recaida','falsa-alarma','sin-verificar'];
const slug = /^[a-z0-9][a-z0-9-]{1,80}$/;
const repoName = /^[a-zA-Z0-9_.-]{1,100}\/[a-zA-Z0-9_.-]{1,100}$/;
const hash = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
/** @param {string|Buffer} bytes */
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
/** @param {string} name */
const label = name => typeof name === 'string' && slug.test(name);
/** @param {Observacion} entry */
function valid(entry) {
  return [entry.causa,entry.control,entry.caso].every(label) && outcomes.includes(entry.resultado) &&
    typeof entry.revision === 'string' && hash.test(entry.revision) && instant(entry.en) === entry.en;
}

/** @param {string} home */
function privateRoot(home) {
  const path = resolve(home, '.development-system/private');
  const alias = process.platform === 'darwin' && path.match(/^\/(?:tmp|var)\//)?.[0].slice(0,-1);
  return alias && lstatSync(alias, {throwIfNoEntry:false})?.isSymbolicLink() && readlinkSync(alias) === 'private'+alias ? '/private'+path : path;
}

/** Only a fixed, private, local evidence root. Never accept an arbitrary path from a card.
 * @param {string} home @param {string} path @param {{remaining:number}} budget */
function fingerprint(home, path, budget) {
  const root = privateRoot(home);
  if (typeof path !== 'string' || !resolve(path).startsWith(root + sep) || resolve(path) !== path)
    throw new Error('guarda el recibo en el directorio privado de Development System');
  return digest(local(path, 4 * 1024 * 1024, 0, budget));
}

/** Caller holds the card lock. Older free-form observations stay separate.
 * @param {string} home @param {Card} card @param {Omit<Observacion,'sha256'>} data */
export function contrast(home, card, data) {
  const entry = { ...data, sha256: fingerprint(home, data.recibo, {remaining: 4 * 1024 * 1024}) };
  if (!valid(entry)) throw new Error('indica causa, control, caso, revisión completa y resultado válidos');
  const rows = card.contrastes ??= [];
  const previous = rows.find(r => r.causa === entry.causa && r.control === entry.control &&
    r.revision === entry.revision && r.caso === entry.caso);
  if (previous) {
    if (previous.sha256 === entry.sha256 && previous.resultado === entry.resultado) return 'ya registrado';
    throw new Error('este caso ya tiene otro resultado o recibo, conserva el original');
  }
  if (rows.length >= 100) throw new Error('límite de contrastes por tarjeta');
  rows.push(entry);
  return 'registrado';
}

/** @param {string} home @param {string|Set<string>|undefined} repo */
function collect(home, repo) {
  const dir = resolve(privateRoot(home), 'tarjetas');
  const budget = { remaining: 64 * 1024 * 1024 };
  /** @type {Row[]} */
  const rows = [];
  let skipped = 0, files = 0;
  try {
    for (let path = dir; path !== dirname(path); path = dirname(path)) {
      if (!lstatSync(path).isDirectory()) throw new Error();
    }
    const handle = opendirSync(dir);
    try {
      for (let f; (f = handle.readSync()); ) {
        if (++files > 5000 || budget.remaining <= 0) { skipped++; break; }
        if (!f.name.endsWith('.json')) continue;
        try {
          if (!f.isFile() || !label(f.name.slice(0,-5))) throw new Error();
          /** @type {Card} */
          const c = JSON.parse(local(resolve(dir, f.name), 2*1024*1024, 0, budget).toString());
          if (c.schema !== 1 || c.id + '.json' !== f.name || !repoName.test(c.repo)) throw new Error();
          if (repo instanceof Set ? !repo.has(c.repo.toLowerCase()) :
              repo && c.repo.toLowerCase() !== repo.toLowerCase()) continue;
          const opened = instant(c.abierta);
          if (c.contrastes === undefined) continue;
          if (!Array.isArray(c.contrastes) || c.contrastes.length > 100) throw new Error();
          for (const x of c.contrastes) {
            try {
              if (!valid(x) || x.en < opened || x.en > new Date().toISOString() ||
                fingerprint(home, x.recibo, budget) !== x.sha256) throw new Error();
              const metric = (/** @type {number|null} */ value) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
              rows.push({...x, tarjeta:c.id, repo:c.repo.toLowerCase(), abierta:opened,
                minutos:metric(c.cierre?.relojMinutos), empujones:metric(c.cierre?.empujones)});
            } catch { skipped++; }
          }
        } catch { skipped++; }
      }
    } finally { handle.closeSync(); }
  } catch { skipped++; }
  return {rows, skipped};
}

/** @param {Row[]} rows @param {boolean} partial */
function summarize(rows, partial) {
  /** @type {Map<string,Row[]>} */
  const groups = new Map();
  for (const x of rows) {
    const key = [x.repo, x.causa, x.control, x.revision].join(':');
    const list = groups.get(key) ?? [];
    list.push(x);
    groups.set(key, list);
  }
  return Array.from(groups, ([key, all]) => {
    const changes = all.filter(r => r.resultado === 'ajuste');
    const start = changes.length === 1 ? changes[0] : null;
    const cases = new Set(), proofs = new Set(), cards = new Set(), warnings = new Set();
    let repeated = 0, validCases = 0, blocked = 0, failed = 0, alarms = 0, missing = 0, later = 0;
    let minutes = 0, measured = 0, prompts = 0, withPrompts = 0;
    for (const row of all.sort((a,b) => a.en.localeCompare(b.en))) {
      if (row.resultado === 'ajuste') continue;
      // Count a bad outcome once per proof even if it cannot establish
      // improvement. A later failure often reuses the original case name.
      if (row.resultado === 'recaida' || row.resultado === 'falsa-alarma') {
        const warning = row.resultado+':'+row.sha256;
        if (!warnings.has(warning)) {
          warnings.add(warning);
          if (row.resultado === 'recaida') failed++;
          else alarms++;
        }
      }
      if (!start || row.en <= start.en || start.sha256 === row.sha256) { missing++; continue; }
      const sample = row.tarjeta+':'+row.caso;
      if (cases.has(sample) || proofs.has(row.sha256)) { repeated++; continue; }
      cases.add(sample); proofs.add(row.sha256);
      if (row.resultado === 'sin-verificar') { missing++; continue; }
      if (row.resultado === 'bloqueado') blocked++;
      if (row.resultado === 'valido') validCases++;
      if (row.tarjeta !== start.tarjeta && row.abierta > start.en) later++;
      if (cards.has(row.tarjeta)) continue;
      cards.add(row.tarjeta);
      if (row.minutos !== null) { minutes += row.minutos; measured++; }
      if (row.empujones !== null) { prompts += row.empujones; withPrompts++; }
    }
    const inconclusive = partial || repeated > 0 || missing > 0 || !start;
    const estado = failed || alarms ? 'revisar fallo' : inconclusive ? 'evidencia incompleta' :
      !validCases || !blocked ? 'falta contraste' : !later ? 'falta próximo encargo' : 'observado en otro encargo';
    return { grupo: digest(key).slice(0,16), repo:all[0].repo, causa:all[0].causa, control:all[0].control, revision:all[0].revision,
      estado, oportunidades:blocked+validCases+failed+alarms, bloqueados:blocked, validos:validCases,
      recaidas:failed, falsasAlarmas:alarms, siguientes:later, repetidos:repeated, pendientes:missing,
      tarjetas:cards.size, minutos:measured === cards.size && measured ? minutes : null,
      empujones:withPrompts === cards.size && withPrompts ? prompts : null };
  }).sort((a,b) => b.recaidas + b.falsasAlarmas - a.recaidas - a.falsasAlarmas || a.grupo.localeCompare(b.grupo));
}

/** Match candidates only, never infer resolution or supersedence based on similar names.
 * @param {string} home */
function candidates(home) {
  try {
    const data = JSON.parse(local(resolve(home, '.development-system/steward/retro-state.json'), 8*1024*1024, 0, {remaining:8*1024*1024}).toString());
    if (data.schemaVersion !== 1 || typeof data.recommendations !== 'object' || Array.isArray(data.recommendations)) throw new Error();
    /** @type {{repositoryId:string, changeId:string, status:string}[]} */
    const items = Object.values(data.recommendations);
    if (items.length > 5000 || !items.every(x => typeof x.repositoryId === 'string' && typeof x.changeId === 'string' && typeof x.status === 'string')) throw new Error();
    const pending = items.filter(x => x.status === 'pending');
    const resolved = items.filter(x => x.status === 'resolved' && label(x.changeId));
    // Bound the search even for a corrupt ledger. Project names and report
    // prefixes alone (e.g. casa-roca) say nothing about the underlying cause.
    if (pending.length * resolved.length > 250000) return null;
    const pairs = [];
    for (const p of pending) {
      if (!label(p.changeId) || !label(p.repositoryId)) continue;
      const prefix = new Set(['friction','mistake',...p.repositoryId.split('-')]);
      const clean = (/** @type {string} */ id) => id.split('-').filter(t => !prefix.has(t)).join('-');
      const prior = resolved.filter(r => r.repositoryId === p.repositoryId && r.changeId !== p.changeId);
      const name = clean(p.changeId);
      const matches = new Set(similarMistakeIds(name, prior.map(r => clean(r.changeId))));
      for (const r of prior) {
        const other = clean(r.changeId);
        if (matches.has(other) || (name && name === other))
          pairs.push({proyecto:p.repositoryId, pendiente:p.changeId, anterior:r.changeId});
      }
    }
    return {pendientes:pending.length, coincidencias:pairs.slice(0,30), omitidas:Math.max(0,pairs.length-30)};
  } catch { return null; }
}

/** @param {string} home @param {string} [repo] */
export function learning(home, repo) {
  const { rows, skipped } = collect(home, repo);
  const controles = summarize(rows, skipped > 0);
  return {controles, incompletos:skipped, historialGlobal:candidates(home),
    alcance:'Observaciones declaradas con huella vigente. La similitud solo propone una revisión. Sin cierres, cambios de reglas ni permisos automáticos.'};
}

/** Supply the existing weekly report without starting another scheduler. Only
 * repositories supplied and allowlisted by the caller may contribute receipts.
 * @param {string} home @param {string[]} repos */
export function weeklyControls(home, repos) {
  if (!repos.length) return null;
  const { rows, skipped } = collect(home, new Set(repos.map(r => r.toLowerCase())));
  const groups = summarize(rows, skipped > 0);
  return {
    checkedGroups: groups.length,
    incomplete: skipped,
    needsReview: groups.filter(g => g.recaidas || g.falsasAlarmas).length,
    waitingForNewWork: groups.filter(g => g.estado === 'falta próximo encargo').length,
    observedAgain: groups.filter(g => g.estado === 'observado en otro encargo').length,
    // IDs and counts only. Never forward a path, card text, transcript or image.
    controls: groups.slice(0, 30),
    omitted: Math.max(0, groups.length - 30),
  };
}

/** @param {string[]} argv */
export function runAprenderCommand(argv) {
  const { values } = parseArgs({args:argv,options:{home:{type:'string'},repo:{type:'string'},json:{type:'boolean'}}});
  if (values.repo !== undefined && !repoName.test(values.repo)) throw new Error('usa --repo owner/repo');
  const result = {ok:true, operation:'aprender', ...learning(resolve(values.home ?? homedir()), values.repo)};
  const text = [
    ...result.controles.map(x => x.causa+' · '+x.control+' · '+x.estado+' · '+x.recaidas+' recaídas en '+x.oportunidades+' oportunidades · '+x.falsasAlarmas+' falsas alarmas'),
    ...(!result.controles.length ? ['Sin contrastes registrados.'] : []),
    ...(result.incompletos ? ['Lectura parcial. No se acredita eficacia.'] : []),
    ...(result.historialGlobal ? [result.historialGlobal.pendientes+' pendientes globales. Candidatos para revisar',
      ...result.historialGlobal.coincidencias.map(p => p.pendiente+' ≈ '+p.anterior)] : ['Historial global sin confirmar.']),
    result.alcance,
  ];
  return {result, output: values.json ? JSON.stringify(result) : text.join('\n'), json:!!values.json};
}
