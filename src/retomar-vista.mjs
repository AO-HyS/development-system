// @ts-check
import { detalleTramos, resumenUso } from './consumo-turno.mjs';
/** @typedef {ReturnType<typeof import('./retomar.mjs').resumeData>['result']} Resume */

/** @param {Resume} view @returns {{title:string, rows:string[]}[]} */
function sections({ entrega: e, contexto: c, cobertura: m }) {
  const t = c.sesion;
  const last = e.registro.filter(a => a.clase === 'siguiente').at(-1);
  const noDecision = !e.registro.some(a => a.clase === 'decision');
  const scope = c.coincideNombre ? 'Coincide el nombre, no se comprobó el origen.' : 'Carpeta distinta a la de la tarjeta. No atribuirle sus resultados.';
  return [
    { title: 'Por dónde seguir', rows: [last ? `Último paso propuesto${last.n ? ' · ' + last.n : ''}: ${last.texto}` : 'Sin próximo paso registrado.',
      'Registrados · ' + Object.entries(e.conteos).map(([k,n]) => n + ' ' + k).join(' · '),
      ...(e.contraste ? [e.contraste.pasesConArchivoCoincidente + ' pases con archivo y declaración coincidente · ' +
        e.contraste.entorno + ' / ' + e.contraste.revision] : ['Sin contraste de revisión y entorno.']),
      ...e.avisos, ...e.cola.filter(q => q.ids.length).map(q => `${q.donde} · ${q.ids.join(', ')}`), e.alcance] },
    { title: 'Decisiones y avances', rows: [
      ...(e.respuesta.aprobacionRegistrada ? ['Aprobación registrada: ' + e.respuesta.aprobacionRegistrada +
        ' · cambios posteriores: ' + e.respuesta.cambiosTrasElSi] : []),
      ...e.respuesta.anteriores.map(a => 'Respuesta anterior: ' + (a.en ?? 'sin espera') + ' · cambios posteriores: ' + a.cambios),
      ...(e.respuesta.sinEspera ? ['Sin espera: ' + e.respuesta.sinEspera] : []),
      ...(noDecision ? ['Sin decisiones registradas.'] : []),
      ...[...e.registro].reverse().map(a => `${a.clase}${a.n ? ' · ' + a.n : ''} · ${a.texto} — ${a.fuente} · ${a.en}`),
      ...e.historial.map(a => `${a.accion} ${a.id} · ${a.texto}${a.veredicto ? ' · antes: ' + a.veredicto : ''} · ${a.en}`)] },
    { title: 'Contrato y evidencia', rows: e.lineas.map(l =>
      `${l.id} · ${l.veredicto} · ${l.donde} · ${l.texto.replace('->', '→')}\n${l.referencia}${l.coincide === false ? ' · sin coincidencia' : ''} · ${l.intentos} registros${l.fecha ? ' · ' + l.fecha : ''} · ${l.revisionDeclarada ? 'declarado: ' + l.entornoDeclarado + ' / ' + l.revisionDeclarada : 'sin vínculo con versión y entorno'}${l.nota ? '\n' + l.nota : ''}`) },
    { title: 'Recorrido del producto', rows: !m ? ['Sin inventarios. No se conoce la cobertura.'] : [
      (m.inventarioCompleto ? 'Inventario sin huecos. ' : 'Inventario incompleto. ') + m.alcance,
      ...(m.contraste ? [m.contraste.entorno + ' / ' + m.contraste.revision] : []),
      `${m.capturas} de ${m.base} estados originales con archivo. Una captura no demuestra una transición.`,
      `Estados afectados · ${m.foco.join(', ') || 'sin identificar'} · archivos sin referencia · ${m.archivosSinReferencia.join(', ') || 'ninguno'}`,
      ...m.capitulos.map(k => `${k.flujo}${k.presente ? '' : ' (ausente)'} · ${k.capturasBase}/${k.base} originales · ${k.nuevos} nuevos · ${k.porRecorrer}/${k.transiciones} transiciones por recorrer`),
      ...m.faltantes.map(n => n.id + ' · ' + n.estado),
      ...m.transiciones.map(t => `${t.paso} · ${t.accion} · ${t.estado}`)] },
    { title: 'Sesión y herramientas', rows: [
      `Carpeta: ${c.carpeta}. ${scope}`, `DS ${c.version} · instalada ${c.instalada ?? 'sin confirmar'} · catálogo ${c.catalogo} · Pi Code Mode ${c.pi} · AGENTS.md: ${c.piInstrucciones}`,
      c.piGuarda.aviso,
      ...(t ? [`${t.host} #${t.ejecucion} · ${t.estado} · pedido ${t.pedido} · reportado ${t.reportado ?? 'desconocido'} · turnos ${t.turnos.join(', ') || 'sin identificar'}`,
        resumenUso(t.uso), t.uso.alcance,
        'Skills con respuesta directa y origen solicitado · ' + (t.fuentes.join(', ') || 'ninguna observada'),
        ...t.registro.map(r => `${r.tipo} · ${r.nivel}`), t.alcance, ...(t.truncado ? ['Registro truncado.'] : []),
        ...detalleTramos(t.uso)] : ['Sin observación de T3.']),
      `${c.total} skills en catálogo · ${c.comparadas} comparadas con Executor${c.consulta ? ' · ' + c.consulta : ''}`,
      ...c.diferencias.map(s => `${s.nombre} · ${s.alertas.join(', ')}`)] },
    { title: 'Defensas del repositorio', rows: [
      'Declaraciones y referencias legibles. No demuestran ejecución ni sustituyen la revisión P0/P1.',
      ...c.hooks.map(h => `${h.evento} · ${h.archivo} · ${h.legible ? 'legible' : 'sin confirmar'}`),
      ...c.diseno.map(d => `Impeccable ${d.evento} · ${d.indicacion}`),
      `Scripts: ${c.controles.declarados.join(', ') || 'sin identificar'}`,
      ...c.controles.cableado.map(a => `${a.archivo} · ${a.legible ? a.menciona.join(', ') || 'sin coincidencias' : 'sin lectura'}`)] },
    { title: 'Resultados y costes', rows: [
      `Fallos registrados: ${e.fallos}. Sin dato no equivale a cero.`,
      ...e.dimensiones.map(d => `${d.dimension} · ${d.estado}${d.objetivo ? ' · meta: ' + d.objetivo : ''}${d.dato ? '\n' + d.dato : ''}`)] },
  ];
}

/** @param {string} s */
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** @param {Resume} view @param {boolean} html @returns {string} */
export function renderResume(view, html) {
  const e = view.entrega;
  const heading = !e.pendientes && e.avisos.length ? 'Revisar el alcance antes de continuar'
    : e.pendientes ? `${e.pendientes} de ${e.lineas.length} por resolver` : 'Revisar los pases registrados';
  const meta = `${e.repo} · ${e.id} · ${e.estado}`;
  const parts = sections(view);
  if (!html) return [meta, heading, ...parts.flatMap(s => ['\n' + s.title, ...s.rows])].join('\n');
  return `<!doctype html><html lang="es"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Retomar · ${escape(e.id)}</title>
<style>${styles}</style><main>
<header><small>Development System · Continuidad</small><h1>${escape(heading)}</h1><p>${escape(meta)}</p></header>
${parts.map(({ title, rows }, i) => `<details${i === 0 ? ' open' : ''}><summary>${escape(title)}</summary><ul>${rows.map(row => {
    const [line, ...notes] = row.split('\n');
    const kind = line.includes(' · NO PASA · ') || notes.some(n => n.startsWith('archivo sin confirmar')) ? 'error' : '';
    return `<li class="${kind}">${escape(line)}${notes.length ? `<small>${escape(notes.join(' '))}</small>` : ''}</li>`;
  }).join('')}</ul></details>`).join('')}
<footer>Instantánea privada · ${escape(view.en)} · No se actualiza sola.</footer></main></html>`;
}

const styles = `:root{color-scheme:light dark;--paper:light-dark(oklch(98% .014 90),oklch(21% .009 80));--ink:light-dark(oklch(24% .018 65),oklch(94% .02 80));--quiet:light-dark(oklch(43% .023 65),oklch(79% .02 80));--rule:color-mix(in oklch,var(--ink) 21%,transparent);--honey:light-dark(oklch(48% .105 62),oklch(83% .13 80))}
body{margin:0;background:var(--paper);color:var(--ink);font:1rem/1.55 system-ui,sans-serif;overflow-wrap:anywhere}
main{max-inline-size:51rem;margin-inline:auto;padding:clamp(1.1rem,4vi,3.5rem)}header{border-block-start:.24rem solid var(--honey);padding-block:1rem 1.6rem}
h1{font:normal clamp(2.25rem,6vi,3.8rem)/1.1 Georgia,serif;margin-block:.45em .25em;letter-spacing:-.035em;text-wrap:balance}
p,small,footer{margin:0;color:var(--quiet);font-size:.915rem}small{display:block}header small{color:var(--honey);font-weight:650}
details{border-block-start:1px solid var(--rule)}summary{cursor:pointer;padding-block:1rem;font-weight:650;font-size:1.125rem}summary::marker{color:var(--honey)}summary:focus-visible{outline:2px solid var(--honey);outline-offset:3px}
@media(hover:hover) and (pointer:fine){summary:hover{color:var(--honey)}}summary:active{background:var(--rule)}
ul{padding:0;margin-block:0 1.25rem;list-style:none}li{padding-block:.6rem;font-variant-numeric:tabular-nums}li+li{border-block-start:1px dotted var(--rule)}li small{margin-block-start:.3rem}
.error{color:light-dark(oklch(45% .17 30),oklch(79% .12 40))}footer{padding-block:2rem}`;
