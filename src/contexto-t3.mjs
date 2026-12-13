// @ts-check
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { receipt } from "./tarjeta-medicion.mjs";

// Restrict projection and output to known capabilities. No transcript, tool arguments,
// message text, account IDs, filesystem paths or tool output leave SQLite.
/** @param {string} home @param {string} thread @param {string[]} names */
export function observeT3(home, thread, names) {
  if (!/^[a-zA-Z0-9_.:%-]{1,512}$/.test(thread)) throw new Error("identificador T3 inválido");
  if (!names.every(n => /^[\w-]+$/.test(n))) throw new Error("catálogo inválido");
  const db = receipt(resolve(home, ".t3/userdata/statev2.sqlite"));
  const query = [
    "WITH last AS (SELECT * FROM orchestration_v2_projection_runs WHERE thread_id = '" + thread + "' ORDER BY requested_at DESC LIMIT 1),",
    "turns AS (SELECT DISTINCT json_extract(pt.payload_json,'$.model') model",
    " FROM orchestration_v2_projection_run_attempts a JOIN last r USING(thread_id,run_id)",
    " JOIN orchestration_v2_projection_provider_turns pt ON pt.run_attempt_id=a.attempt_id AND pt.thread_id=a.thread_id",
    " WHERE a.thread_id='" + thread + "'),",
    "calls AS (SELECT t.status, t.ordinal, json_extract(t.payload_json,'$.toolName') tool,",
    " json_extract(t.payload_json,'$.input.path') path, json_extract(t.payload_json,'$.input.name') skill,",
    " json_extract(t.payload_json,'$.input.app') app, length(json_extract(t.payload_json,'$.output')) bytes",
    " FROM orchestration_v2_projection_turn_items t JOIN last r USING (thread_id,run_id)",
    " WHERE t.thread_id = '" + thread + "' AND t.type='dynamic_tool'),",
    "names(name) AS (VALUES " + names.map(n => "('" + n + "')").join(",") + "),",
    "known AS (SELECT c.ordinal, c.status, c.bytes,",
    " CASE WHEN c.tool IN ('Read','read','read_file') THEN 'read'",
    " WHEN c.tool IN ('executor.skills','mcp__executor__skills') THEN 'executor.skills'",
    " WHEN c.tool IN ('codemode','execute','tool_search','t3-code.tool_search','hooks') THEN c.tool END tool,",
    " CASE WHEN c.tool IN ('Read','read','read_file') AND (c.path='AGENTS.md' OR c.path GLOB '*/AGENTS.md') THEN 'AGENTS.md'",
    " WHEN c.tool IN ('Read','read','read_file') THEN (SELECT name FROM names WHERE c.path GLOB '*/skills/'||name||'/SKILL.md')",
    " WHEN c.tool IN ('executor.skills','mcp__executor__skills') AND c.app='ao-skills' THEN (SELECT name FROM names WHERE name=c.skill) END resource",
    " FROM calls c)",
    "SELECT r.provider_instance_id host, r.requested_at inicio, r.status estado,",
    " json_extract(r.payload_json,'$.modelSelection.model') pedido, json_extract(r.payload_json,'$.executedModel') reportado,",
    " (SELECT json_group_array(model) FROM turns WHERE model IS NOT NULL) turnos,",
    " k.ordinal,k.tool,k.resource,k.status,k.bytes>0 AS returned FROM last r LEFT JOIN known k ON k.tool IS NOT NULL ORDER BY k.ordinal LIMIT 2001"
  ].join("\n");
  let rows;
  try {
    rows = JSON.parse(execFileSync("sqlite3", ["-init", "/dev/null", "-readonly", "-json", "-cmd", ".timeout 1500", db, query],
      { encoding: "utf8", timeout: 5000, maxBuffer: 4 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] }) || "[]");
  } catch { throw new Error("sin acceso a las proyecciones T3 de solo lectura"); }
  if (!rows.length) throw new Error("sin ejecución para ese hilo");
  const { host, inicio, estado, pedido, reportado } = rows[0];
  /** @type {{ ordinal:number, tipo:string, nombre:string, recurso:string|null, estado:string, nivel:string }[]} */
  const eventos = [];
  for (const r of rows.slice(0, 2000)) {
    if (!r.tool) continue;
    const tipo = r.resource === "AGENTS.md" ? "regla" : r.tool === "hooks" ? "hook" :
      r.tool === "executor.skills" ? "MCP" : r.resource ? "skill" : "herramienta";
    const nivel = r.status === "completed" && r.returned ? "llamada con respuesta" : "llamada sin respuesta confirmada";
    eventos.push({ ordinal: r.ordinal, tipo, nombre: r.tool, recurso: r.resource, estado: r.status, nivel });
    if (tipo === "MCP" && r.resource) eventos.push({ ordinal: r.ordinal, tipo: "skill", nombre: r.tool, recurso: r.resource, estado: r.status, nivel });
  }
  const registro = ["regla", "hook", "skill", "MCP", "herramienta"].map(tipo => {
    const receipts = eventos.filter(e => e.tipo === tipo);
    return { tipo, nivel: receipts.some(e => e.nivel === "llamada con respuesta") ? "llamada con respuesta" :
      receipts.length ? "llamada sin respuesta confirmada" : "no-registrado-por-host" };
  });
  const modelosDeTurno = JSON.parse(rows[0].turnos);
  return { host, inicio, estado, pedido, reportado, modelosDeTurno, truncado: rows.length > 2000, registro, eventos,
    alcance: "Última ejecución del hilo. Llamadas directas con respuesta registrada. Puede contener errores. Sin inferir llamadas anidadas, versión, instrucciones iniciales ni cumplimiento." };
}
