// @ts-check
import { parseArgs } from 'node:util';
import { rosterChain } from './agent-roster.mjs';

// A comparison for the selected parent, not an alternative provider dispatcher.
const slots = new Map([
  ['explorar', 'research'], ['mecanico', 'fast-execution'], ['logica', 'general-implementation'],
  ['navegar', 'computer-use'], ['visual', 'visual-review'], ['revision', 'general-review'],
]);

/** @param {string | undefined} value */
function seconds(value) {
  if (!value || !/^\d{1,8}(?:\.\d{1,3})?$/.test(value) || Number(value) <= 0)
    throw new Error('indica segundos positivos medidos en trabajos comparables');
  return Number(value);
}

/** @param {string[]} args */
export function runRutaCommand(args) {
  const str = /** @type {const} */ ({ type: 'string' });
  const flag = /** @type {const} */ ({ type: 'boolean' });
  const { values: v } = parseArgs({ args, options: {
    tarea: str, directo: str, delegado: str, fuente: str, separable: flag, paralelo: flag,
    interrumpido: flag, json: flag, autor: { type: 'string', multiple: true },
  } });
  const tarea = v.tarea ?? '';
  const slot = slots.get(tarea);
  if (!slot) throw new Error('usa --tarea ' + [...slots.keys()].join('|'));
  const autor = v.autor?.[0] ?? null;
  if (v.autor && (v.autor.length !== 1 || tarea !== 'revision' || !autor ||
    !['codex', 'astra', 'neon', 'claude'].includes(autor)))
    throw new Error('usa --tarea revision con un solo --autor codex|astra|neon|claude');
  if (v.paralelo && !v.separable) throw new Error('varios frentes requieren --separable y responsables distintos');
  const independiente = ['navegar', 'visual', 'revision'].includes(tarea);
  const comparar = [v.directo, v.delegado, v.fuente].some(x => x !== undefined);
  if (comparar && (!v.fuente?.trim() || v.fuente.length > 120 || /[\r\n]/.test(v.fuente)))
    throw new Error('indica --fuente con una referencia corta a la comparación, sin secretos');
  const tiempos = comparar ? { directo: seconds(v.directo), delegado: seconds(v.delegado), fuente: v.fuente } : null;
  const [modo, motivo] = v.interrumpido ? ['reconciliar', 'Verificar el último efecto, el responsable y la cuota antes de reanudar. No reenviar.']
    : independiente ? ['independiente', 'Separar la comprobación del autor, aunque cueste más tiempo.']
    : !v.separable ? ['directo', 'El mismo responsable conserva el estado compartido.']
    : !tiempos ? ['directo', 'Sin comparación equivalente que justifique delegar.']
    : tiempos.delegado >= tiempos.directo ? ['directo', 'No hay ahorro de principio a fin.']
    : [v.paralelo ? 'paralelo' : 'delegado', 'Menor tiempo total declarado para el mismo resultado.'];
  const en = new Date().toISOString();
  // Conservative UTC cutoff. The two dates do not identify either account.
  const primera = '2026-12-18', ultima = '2026-12-30';
  const temporal = { fuente: 'Dueño · 2026-12-12', fechas: [primera, ultima], cuentasAsignadas: false,
    aviso: en >= ultima ? 'No contar con Devin sin renovación acreditada.' : en >= primera ?
      'No inferir qué cuenta sigue activa. Exigir constancia específica.' :
      'Solo considerar Devin estándar para trabajo nuevo con inclusión y disponibilidad comprobadas.' };
  const lector = !autor || v.interrumpido ? null :
    ['codex', 'astra'].includes(autor) ? 'gemini-4-neon' : 'gpt-6.1-sol';
  const opciones = ['directo', 'reconciliar'].includes(modo) ? [] : rosterChain(slot)
    .filter(c => !lector || (c.model === lector && c.reasoning === 'high'))
    .map(c => ({ proveedor: c.harness, modelo: c.model, esfuerzo: c.reasoning, nivel: c.serviceTier?.tier ?? null }));
  const revision = tarea !== 'revision' || v.interrumpido ? null : !lector ?
    'Inventario sin elegir lector. Indicar --autor según quien escribió, incluso en Pi.' :
    'Lectura nueva de ' + lector + ' high, solo lectura. ' + (opciones.length ?
      'Confirmar la ruta autorizada en el entorno actual.' : 'Sin ruta de catálogo coincidente.');
  const revisarDesde = '2027-01-09';
  const ultra = { fuente: 'https://blog.google/innovation-and-ai/technology/developers-tools/google-ai-ultra-eligible-coding-agents/',
    revisarDesde, aviso: en >= revisarDesde ?
      'Google AI Ultra · Revalidar vigencia del piloto y capacidad de la cuenta antes de usar Pi u OpenCode.' :
      'Google AI Ultra · Piloto de Gemini 4 en Pi y OpenCode con cuota mensual separada de Antigravity. Confirmar inclusión y saldo. Revalidar el 9 de enero de 2027 UTC.' };
  const navegacion = tarea === 'navegar' && !v.interrumpido ?
    'Menú móvil de NutriPlan en T3 Preview · Medianas de tres recorridos por ruta, Terra 45.66 s y Go GLM-5.3-Flash 104.33 s. Ambas detectaron los dos fallos. Solo navegación comparable, sin juicio visual.' : null;
  const result = { operation: 'ruta', ok: true, en, tarea, modo, motivo, tiempos, temporal, ultra, navegacion, opciones, autor, lector, revision,
    disponible: null, cuota: null, coste: null, despacho: false,
    limite: 'Conservar el agente elegido. Opciones de catálogo, no permisos ni sustituciones. Confirmar capacidad, gasto y reglas del repositorio. Mantener la revisión independiente.' };
  const output = [modo + ' · ' + motivo, ...(revision ? [revision] : []), ...opciones.map(c => `${c.proveedor} · ${c.modelo} · ${c.esfuerzo}`),
    ...(navegacion ? [navegacion] : []), temporal.aviso, ultra.aviso, result.limite].join('\n');
  return { result, output: v.json ? JSON.stringify(result) : output, json: !!v.json };
}
