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
    interrumpido: flag, riesgo: flag, json: flag, autor: { type: 'string', multiple: true },
  } });
  const tarea = v.tarea ?? '';
  const slot = slots.get(tarea);
  if (!slot) throw new Error('usa --tarea ' + [...slots.keys()].join('|'));
  if (v.riesgo && tarea !== 'explorar') throw new Error('usa --riesgo solo al explorar un camino delicado en modo lectura');
  const autor = v.autor?.[0] ?? null;
  if (v.autor) {
    const validRevision = tarea === 'revision' && v.autor.length === 1 && !!autor && ['codex', 'astra', 'neon', 'helium', 'claude'].includes(autor);
    const validVisual = tarea === 'visual' && v.autor.length === 1 && !!autor && ['opus', 'claude', 'neon', 'helium', 'codex', 'astra'].includes(autor);
    if (!validRevision && !validVisual) {
      throw new Error(tarea === 'visual'
        ? 'usa --tarea visual con un solo --autor opus|claude|neon|helium|codex|astra'
        : 'usa --tarea revision con un solo --autor codex|astra|neon|helium|claude');
    }
  }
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
  const seleccion = !autor || v.interrumpido ? null :
    tarea === 'visual'
      ? (['opus', 'claude'].includes(autor)
        ? { lector: 'gemini-4-neon', lectores: ['gemini-4-neon'], esfuerzo: 'high', harness: null }
        : { lector: 'claude-opus-5-5', lectores: ['claude-opus-5-5', 'claude-opus-5-6'], esfuerzo: 'high', harness: null })
      : (['codex', 'astra'].includes(autor)
        ? { lector: 'gemini-4-neon', lectores: ['gemini-4-neon'], esfuerzo: 'high', harness: null }
        : { lector: 'gpt-6.3-astra', lectores: ['gpt-6.3-astra'], esfuerzo: 'xhigh', harness: 'codex' });
  const lector = seleccion?.lector ?? null;
  const esfuerzo = seleccion?.esfuerzo ?? null;
  const opciones = ['directo', 'reconciliar'].includes(modo) ? [] : rosterChain(slot)
    .filter(c => tarea !== 'explorar' || (v.riesgo ?
      c.harness === 'antigravity' && c.model === 'gemini-4-neon' && c.reasoning === 'low' :
      c.model !== 'gemini-4-neon'))
    .filter(c => !seleccion || (
      seleccion.lectores.includes(String(c.model)) &&
      c.reasoning === seleccion.esfuerzo &&
      (!seleccion.harness || c.harness === seleccion.harness) &&
      !(tarea === 'revision' && ['codex', 'astra'].includes(autor ?? '') && c.harness === 'codex')
    ))
    .map(c => ({ proveedor: c.harness, modelo: c.model, esfuerzo: c.reasoning, nivel: c.serviceTier?.tier ?? null }));
  const revision = v.interrumpido ? null
    : tarea === 'revision'
      ? (!lector
        ? 'Inventario sin elegir lector. Indicar --autor según quien escribió, incluso en Pi.'
        : 'Lectura nueva de ' + lector + ' ' + esfuerzo + ', solo lectura (solo P0/P1 con daño concreto y un recheck). ' + (opciones.length ?
          'Confirmar la ruta autorizada en el entorno actual.' : 'Sin ruta de catálogo coincidente.'))
      : tarea === 'visual' && lector
        ? 'Juez de píxeles nuevo de ' + lector + ' ' + esfuerzo + ', solo lectura. ' + (opciones.length ?
          'Confirmar la ruta autorizada en el entorno actual.' : 'Sin ruta de catálogo coincidente.')
        : null;
  const revisarDesde = '2027-01-09';
  const ultra = { fuente: 'https://blog.google/innovation-and-ai/technology/developers-tools/google-ai-ultra-eligible-coding-agents/',
    revisarDesde, aviso: en >= revisarDesde ?
      'Google AI Ultra · Revalidar vigencia del piloto y capacidad de la cuenta antes de usar Pi u OpenCode.' :
      'Google AI Ultra · Piloto de Gemini 4 en Pi y OpenCode con cuota mensual separada de Antigravity. Confirmar inclusión y saldo. Revalidar el 9 de enero de 2027 UTC.' };
  const navegacion = tarea === 'navegar' && !v.interrumpido ?
    'T3 Preview · Terra Low 16.7 s vs Helium Low 42.8 s (4/4 PASS, 0 reintentos; 2.5× más rápido Terra); NutriPlan móvil Terra 45.66 s vs Go GLM-5.3-Flash 104.33 s. Solo navegación comparable, sin juicio visual.' : null;
  const alcance = v.interrumpido ? null : tarea === 'explorar' ?
    (v.riesgo ? 'Trazar permisos, dinero o una escritura incierta en solo lectura con Neon Low. La revisión P0/P1 sigue siendo independiente.' :
      'Helium Low (22.0 s) para localizar archivos y Helium Medium (26.1 s) para QA multimodal de video o lectura profunda. Usa --riesgo para permisos, dinero o una escritura incierta.') :
    tarea === 'mecanico' ? 'Helium High (44.5 s, 9/10 ciego; 3.0× más rápido que DeepSeek) para paquetes mecánicos acotados, o Go GLM Flash High (1×) en lotes masivos. Conserva aquí un cambio obvio. No delegues lógica crítica a Go.' :
    tarea === 'logica' ? 'Neon Medium es el orquestador normal; delega lógica difícil o caza de bugs acotada a Helium XHigh (9/10 ciego vs 8/10 Neon). Nunca delegues lógica crítica a OpenCode Go.' : null;
  const result = { operation: 'ruta', ok: true, en, tarea, modo, motivo, tiempos, temporal, ultra, navegacion, alcance, opciones, autor, lector, esfuerzo, revision,
    disponible: null, cuota: null, coste: null, despacho: false,
    limite: 'Conservar el agente elegido. Opciones de catálogo, no permisos ni sustituciones. Confirmar capacidad, gasto y reglas del repositorio. Mantener la revisión independiente.' };
  const output = [modo + ' · ' + motivo, ...(revision ? [revision] : []), ...opciones.map(c => `${c.proveedor} · ${c.modelo} · ${c.esfuerzo}`),
    ...(alcance ? [alcance] : []), ...(navegacion ? [navegacion] : []), temporal.aviso, ultra.aviso, result.limite].join('\n');
  return { result, output: v.json ? JSON.stringify(result) : output, json: !!v.json };
}
