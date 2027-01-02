// @ts-check
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { receipt } from "./tarjeta-medicion.mjs";
import { usoDelTurno } from "./consumo-turno.mjs";

// Only explicit capabilities and usage metadata. Native references stay internal,
// never query T3 messages or forward tool input/output to the report.
/** @param {string} s */
const literal = s => "CAST(X'" + Buffer.from(s).toString("hex") + "' AS TEXT)";

/** @param {string} home @param {string} thread @param {string} root @param {Map<string,string>} sources
 * @param {string} [ordinal] @param {string} [repo] */
export function observeT3(home, thread, root, sources, ordinal, repo = process.cwd()) {
  if (!/^[a-zA-Z0-9_.:%-]{1,512}$/.test(thread)) throw new Error("identificador T3 inválido");
  if (ordinal !== undefined && !/^[1-9]\d{0,8}$/.test(ordinal)) throw new Error("usa --ejecucion con un entero positivo de hasta 9 cifras");
  const names = [...sources].map(([name, path]) =>
    "(" + [name, path, resolve(root, path)].map(literal).join(",") + ")");
  const db = receipt(resolve(home, ".t3/userdata/statev2.sqlite"));
  // Compare exact requested paths inside SQLite. Roots may include quotes or glob characters.
  const roots = [[home, ".agents", "global"], [home, ".codex", "Codex"],
    [repo, ".agents", "proyecto"], [repo, ".codex", "Codex del proyecto"]];
  const origins = roots.map(([dir, scope, label]) => {
    const prefix = Buffer.from(resolve(dir, scope, "skills") + "/").toString("hex");
    return " WHEN k.path=CAST(X'" + prefix + "' AS TEXT)||k.resource||'/SKILL.md' THEN '" + label + "'";
  });
  const query = [
    "WITH last AS (SELECT * FROM orchestration_v2_projection_runs WHERE thread_id = '" + thread + "'",
    ordinal ? " AND ordinal = " + ordinal : "",
    " ORDER BY requested_at DESC, ordinal DESC LIMIT 1),",
    "attempts AS (SELECT a.* FROM orchestration_v2_projection_run_attempts a JOIN last r USING(thread_id,run_id)),",
    "turns AS (SELECT json_extract(pt.payload_json,'$.model') model, a.status intento, pt.status estado,",
    " pt.started_at inicio, pt.completed_at fin, CASE WHEN json_type(pt.payload_json,'$.turnTokenUsage')='object'",
    " THEN json_extract(pt.payload_json,'$.turnTokenUsage') END u,",
    " CASE WHEN a.provider_instance_id='pi' AND json_extract(pt.payload_json,'$.nativeThreadRef.driver')='pi'",
    " AND json_extract(pt.payload_json,'$.nativeTurnRef.driver')='pi'",
    " AND json_extract(pt.payload_json,'$.nativeThreadRef.strength')='strong'",
    " AND json_extract(pt.payload_json,'$.nativeTurnRef.strength')='strong'",
    " AND json_extract(a.payload_json,'$.nativeThreadId')=json_extract(pt.payload_json,'$.nativeThreadRef.nativeId')",
    " THEN json_extract(a.payload_json,'$.nativeThreadId') END archivo,",
    " json_extract(pt.payload_json,'$.nativeTurnRef.nativeId') turno FROM attempts a",
    " JOIN orchestration_v2_projection_provider_turns pt ON pt.run_attempt_id=a.attempt_id AND pt.thread_id=a.thread_id",
    " WHERE a.thread_id='" + thread + "'),",
    "usage AS (SELECT json_group_array(json_object('modelo',model,'intento',intento,'estado',estado,'inicio',inicio,'fin',fin,",
    " 'archivo',archivo,'turno',CASE WHEN archivo IS NOT NULL THEN turno END,",
    " 'alcance',json_extract(u,'$.usageScope'),'cobertura',json_extract(u,'$.usageStatus'),",
    " 'modelos',json_array_length(u,'$.models'),'modeloUso',json_extract(u,'$.models[0]'),",
    " 'entrada',CASE WHEN json_type(u,'$.inputTokens')='integer' THEN json_extract(u,'$.inputTokens') END,",
    " 'lectura',CASE WHEN json_type(u,'$.cachedInputTokens')='integer' THEN json_extract(u,'$.cachedInputTokens') END,",
    " 'escritura',CASE WHEN json_type(u,'$.cacheCreationTokens')='integer' THEN json_extract(u,'$.cacheCreationTokens') END,",
    " 'salida',CASE WHEN json_type(u,'$.outputTokens')='integer' THEN json_extract(u,'$.outputTokens') END)) datos",
    " FROM (SELECT * FROM turns LIMIT 2)),",
    "calls AS (SELECT t.status, t.ordinal, json_extract(t.payload_json,'$.toolName') tool,",
    " coalesce(json_extract(t.payload_json,'$.input.path'),json_extract(t.payload_json,'$.input.file_path')) path,",
    " json_extract(t.payload_json,'$.input.name') skill,",
    " json_extract(t.payload_json,'$.input.app') app, length(json_extract(t.payload_json,'$.output')) bytes",
    " FROM orchestration_v2_projection_turn_items t JOIN last r USING (thread_id,run_id)",
    " WHERE t.thread_id = '" + thread + "' AND t.type='dynamic_tool'),",
    "names(name,rel,abs) AS (VALUES " + names.join(",") + "),",
    "known AS (SELECT c.ordinal, c.status, c.bytes, c.path,",
    " CASE WHEN c.tool IN ('Read','read','read_file') THEN 'read'",
    " WHEN c.tool IN ('executor.skills','mcp__executor__skills') THEN 'executor.skills'",
    " WHEN c.tool IN ('kody.search','kody.execute','kody.api','mcp__kody__search','mcp__kody__execute','mcp__kody__api','mcp_kody_search','mcp_kody_execute','mcp_kody_api') THEN c.tool",
    " WHEN c.tool IN ('codemode','execute','tool_search','t3-code.tool_search','hooks') THEN c.tool END tool,",
    " CASE WHEN c.tool IN ('Read','read','read_file') AND (c.path='AGENTS.md' OR c.path GLOB '*/AGENTS.md') THEN 'AGENTS.md'",
    " WHEN c.tool IN ('Read','read','read_file') THEN (SELECT name FROM names WHERE",
    " c.path IN (abs,rel,'./'||rel) OR c.path GLOB '*/skills/'||name||'/SKILL.md')",
    " WHEN c.tool IN ('executor.skills','mcp__executor__skills') AND c.app='ao-skills' THEN (SELECT name FROM names WHERE name=c.skill) END resource",
    " FROM calls c)",
    "SELECT r.provider_instance_id host, r.ordinal ejecucion, r.requested_at inicio, r.completed_at fin, r.status estado,",
    " (SELECT count(*) FROM attempts) intentos, CASE WHEN row_number() OVER (ORDER BY k.ordinal)=1 THEN (SELECT datos FROM usage) END datos,",
    " json_extract(r.payload_json,'$.modelSelection.model') pedido, json_extract(r.payload_json,'$.executedModel') reportado,",
    " (SELECT json_group_array(DISTINCT model) FROM turns WHERE model IS NOT NULL) turnos,",
    " CASE WHEN k.resource IS NULL OR k.resource='AGENTS.md' THEN NULL WHEN k.tool='executor.skills' THEN 'Executor'",
    " WHEN k.path=(SELECT abs FROM names WHERE name=k.resource) THEN 'paquete'",
    " WHEN EXISTS(SELECT 1 FROM names WHERE name=k.resource AND k.path IN (rel,'./'||rel)) THEN 'relativa sin raíz confirmada'",
    ...origins,
    " ELSE 'otra ruta' END origen,",
    " k.ordinal,k.tool,k.resource,k.status,k.bytes>0 AS returned FROM last r LEFT JOIN known k ON k.tool IS NOT NULL ORDER BY k.ordinal LIMIT 2001"
  ].join("\n");
  let rows;
  try {
    rows = JSON.parse(execFileSync("sqlite3", ["-init", "/dev/null", "-readonly", "-json", "-cmd", ".timeout 1500", db, query],
      { encoding: "utf8", timeout: 5000, maxBuffer: 4 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] }) || "[]");
  } catch { throw new Error("sin acceso a las proyecciones T3 de solo lectura"); }
  if (!rows.length) throw new Error("sin ejecución para ese hilo");
  const { host, ejecucion, inicio, estado, pedido, reportado } = rows[0];
  /** @type {{ ordinal:number, tipo:string, nombre:string, recurso:string|null, origen:string|null, estado:string, nivel:string }[]} */
  const eventos = [];
  for (const r of rows.slice(0, 2000)) {
    if (!r.tool) continue;
    const tipo = r.resource === "AGENTS.md" ? "regla" : r.tool === "hooks" ? "hook" :
      r.tool === "executor.skills" || /^(?:kody\.|mcp__kody__|mcp_kody_)/.test(r.tool) ? "MCP" : r.resource ? "skill" : "herramienta";
    const nivel = r.status === "completed" && r.returned ? "llamada con respuesta" : "llamada sin respuesta confirmada";
    const event = { ordinal: r.ordinal, tipo, nombre: r.tool, recurso: r.resource, origen: r.origen, estado: r.status, nivel };
    eventos.push(event);
    if (tipo === "MCP" && r.resource) eventos.push({ ...event, tipo: "skill" });
  }
  const registro = ["regla", "hook", "skill", "MCP", "herramienta"].map(tipo => {
    const receipts = eventos.filter(e => e.tipo === tipo);
    return { tipo, nivel: receipts.some(e => e.nivel === "llamada con respuesta") ? "llamada con respuesta" :
      receipts.length ? "llamada sin respuesta confirmada" : "no-registrado-por-host" };
  });
  const modelosDeTurno = JSON.parse(rows[0].turnos);
  const fuentes = [...new Set(eventos.filter(e => e.tipo === "skill" && e.nivel === "llamada con respuesta")
    .map(e => e.recurso + " (" + e.origen + ")"))];
  return { host, ejecucion, inicio, estado, pedido, reportado, modelosDeTurno, uso: usoDelTurno(home, rows[0]), fuentes, truncado: rows.length > 2000, registro, eventos,
    alcance: (ordinal ? "Ejecución elegida" : "Última ejecución del hilo") + " (#" + ejecucion + "). Llamadas directas con respuesta registrada. Puede contener errores. Sin inferir llamadas anidadas, versión, instrucciones iniciales ni cumplimiento." };
}
