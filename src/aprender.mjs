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
import { primaryRepositoryAllowlist } from './steward-projects.mjs';

/** @typedef {import('./tarjeta.mjs').Tarjeta} Card */
/** @typedef {{ causa:string, control:string, revision:string }} Control */
/** @typedef {Control & { en:string, caso:string, resultado:string, recibo:string, sha256:string, repo?:string, vinculadoEn?:string }} Observacion */
/** @typedef {Observacion & { tarjeta:string, repo:string, abierta:string, minutos:number|null, empujones:number|null }} Row */
const projects = new Set(primaryRepositoryAllowlist.map(p => p.repository.toLowerCase()));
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

/** @param {Control} a @param {Control} b */
const same = (a, b) => a.causa === b.causa && a.control === b.control && a.revision === b.revision;

/** @param {Card} card @param {string} value */
function product(card, value) {
  const origin = card.repo.toLowerCase();
  const repo = value.toLowerCase();
  if (!repoName.test(value) || (repo !== origin && !(projects.has(origin) && projects.has(repo))))
    throw new Error('proyecto de contraste fuera de alcance');
  return repo;
}

/** Check stored bindings again on read, including contrasts added after closing.
 * @param {Card} card @param {Observacion} x @param {string} now */
function destination(card, x, now) {
  if (x.repo === undefined && x.vinculadoEn === undefined) return card.repo.toLowerCase();
  const at = x.vinculadoEn;
  if (typeof x.repo !== 'string' || !at || instant(at) !== at || at < x.en || at > now ||
      (card.cerrada && (x.en <= card.cerrada ? at > card.cerrada : at !== x.en)))
    throw new Error('vínculo de proyecto inválido');
  return product(card, x.repo);
}

/** A close sees relevant products even when another card originally contained the fix.
 * @param {Card} card */
function cardProjects(card) {
  const now = new Date().toISOString();
  return new Set([card.repo.toLowerCase(), ...(card.contrastes ?? []).map(x => destination(card, x, now))]);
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

/** Bind the whole history within one locked card, never just the successful cases.
 * @param {string} home @param {Card} card @param {Control} group @param {string} target @param {string} now */
export function bindControl(home, card, group, target, now) {
  if (card.cerrada || card.estado !== 'abierta') throw new Error('solo se vincula una tarjeta abierta');
  const repo = product(card, target);
  const rows = (card.contrastes ?? []).filter(x => same(x, group));
  if (!rows.length || rows.length > 100) throw new Error('se requiere un control existente');
  const budget = {remaining:64*1024*1024};
  for (const x of rows) {
    if (!valid(x) || x.en < instant(card.abierta) || x.en > now || fingerprint(home, x.recibo, budget) !== x.sha256)
      throw new Error('no se pudo comprobar el historial completo del control');
    if (destination(card, x, now) !== repo && x.repo !== undefined)
      throw new Error('el control ya está vinculado a otro proyecto');
  }
  if (rows.every(x => x.repo !== undefined)) return 'ya vinculado';
  if (rows.some(x => x.repo !== undefined)) throw new Error('el control tiene vínculos parciales');
  for (const row of rows) Object.assign(row, {repo, vinculadoEn:now});
  return 'vinculado';
}

/** Caller holds the card lock. Older free-form observations stay separate.
 * @param {string} home @param {Card} card @param {Omit<Observacion,'sha256'|'vinculadoEn'>} data */
export function contrast(home, card, data) {
  const target = product(card, data.repo ?? card.repo);
  const binding = data.repo === undefined ? {} : {repo:target, vinculadoEn:data.en};
  const entry = { ...data, ...binding, sha256: fingerprint(home, data.recibo, {remaining: 4 * 1024 * 1024}) };
  if (!valid(entry)) throw new Error('indica causa, control, caso, revisión completa y resultado válidos');
  const rows = card.contrastes ??= [];
  const group = rows.filter(x => same(x, entry));
  if (group.some(x => destination(card, x, data.en) !== target))
    throw new Error('el proyecto debe coincidir con el de todo el control');
  const previous = group.find(r => r.caso === entry.caso);
  if (previous) {
    if (data.repo !== undefined && previous.repo === undefined)
      throw new Error('usa tarjeta vincular-control para el historial existente');
    if (previous.sha256 === entry.sha256 && previous.resultado === entry.resultado && previous.recibo === entry.recibo) return 'ya registrado';
    throw new Error('este caso ya tiene otro resultado o recibo, conserva el original');
  }
  if (rows.length >= 100) throw new Error('límite de contrastes por tarjeta');
  rows.push(entry);
  return 'registrado';
}

/** @param {string} home @param {string|Set<string>|undefined} repo @param {boolean} [weekly] */
function collect(home, repo, weekly = false) {
  const scope = typeof repo === 'string' ? new Set([repo.toLowerCase()]) : repo;
  const now = new Date().toISOString();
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
          const origin = c.repo.toLowerCase();
          if (scope && !scope.has(origin) && (weekly || !projects.has(origin))) continue;
          const opened = instant(c.abierta);
          if (c.contrastes === undefined) continue;
          if (!Array.isArray(c.contrastes) || c.contrastes.length > 100) throw new Error();
          const history = c.contrastes;
          for (const x of history) {
            try {
              // Filter before touching receipts or consuming their read budget.
              const target = typeof x.repo === 'string' ? x.repo.toLowerCase() : origin;
              if (scope && !scope.has(target)) continue;
              if (destination(c, x, now) !== target || !valid(x) || x.en < opened || x.en > now ||
                fingerprint(home, x.recibo, budget) !== x.sha256) throw new Error();
              // Preserve verified alerts even when the grouping is inconsistent.
              if (history.some(y => y && same(x, y) &&
                  (y.repo === undefined ? origin : typeof y.repo === 'string' && y.repo.toLowerCase()) !== target)) skipped++;
              const metric = (/** @type {number|null|undefined} */ value) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
              const close = origin === target ? c.cierre : null;
              rows.push({...x, tarjeta:c.id, repo:target, abierta:opened,
                minutos:metric(close?.relojMinutos), empujones:metric(close?.empujones)});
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

/** @param {string} home @param {string|Set<string>} [repo] */
export function learning(home, repo) {
  const { rows, skipped } = collect(home, repo);
  const controles = summarize(rows, skipped > 0);
  return {controles, incompletos:skipped, historialGlobal:candidates(home),
    alcance:'Observaciones declaradas con huella vigente. La similitud solo propone una revisión. Sin cierres, cambios de reglas ni permisos automáticos.'};
}

/** A diagnostic failure must not turn the completed close into a retry.
 * @param {string} home @param {Card} card */
export function learningNotice(home, card) {
  try {
    const { controles, incompletos, historialGlobal } = learning(home, cardProjects(card));
    const open = controles.filter(c => c.estado !== 'observado en otro encargo').length;
    const alerts = controles.filter(c => c.estado === 'revisar fallo').length;
    return `Aprendizaje · ${controles.length} controles · ${open} pendientes · ${alerts} con recaídas o falsas alarmas · ${incompletos} lecturas incompletas. ` +
      (historialGlobal ? historialGlobal.coincidencias.length + ' coincidencias globales por revisar.' : 'Historial global sin confirmar.');
  } catch { return 'Aprendizaje sin confirmar. La tarjeta ya se cerró.'; }
}

/** Supply the existing weekly report without starting another scheduler. Only
 * repositories supplied and allowlisted by the caller may contribute receipts.
 * @param {string} home @param {string[]} repos */
export function weeklyControls(home, repos) {
  if (!repos.length) return null;
  const { rows, skipped } = collect(home, new Set(repos.map(r => r.toLowerCase()).filter(r => projects.has(r))), true);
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
    ...result.controles.map(x => x.repo+' · '+x.causa+' · '+x.control+' · '+x.estado+' · '+x.recaidas+' recaídas en '+x.oportunidades+' oportunidades · '+x.falsasAlarmas+' falsas alarmas'),
    ...(!result.controles.length ? ['Sin contrastes registrados.'] : []),
    ...(result.incompletos ? ['Lectura parcial. No se acredita eficacia.'] : []),
    ...(result.historialGlobal ? [result.historialGlobal.pendientes+' pendientes globales. Candidatos para revisar',
      ...result.historialGlobal.coincidencias.map(p => p.pendiente+' ≈ '+p.anterior)] : ['Historial global sin confirmar.']),
    result.alcance,
  ];
  return {result, output: values.json ? JSON.stringify(result) : text.join('\n'), json:!!values.json};
}
