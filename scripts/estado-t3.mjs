// @ts-check
// Optional local view. Only the managed DS launcher runs code outside this file.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readlinkSync, readSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";

const user = homedir();
const env = { HOME: user, PATH: "/usr/bin:/bin", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_ALLOW_PROTOCOL: "", GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0" };

/** @param {string} file @param {string[]} args */
const run = (file, args) => execFileSync(file, args, { encoding: "utf8", timeout: 5000, maxBuffer: 2 ** 20,
  env, cwd: user, stdio: ["ignore", "pipe", "ignore"] });

/** Check each component before descending. @param {string} dir */
function directory(dir) {
  if (/(^|\/)\.development-system\/private\/secrets(\/|$)/i.test(dir.normalize("NFC"))) throw Error();
  if (dir !== dirname(dir)) directory(dirname(dir));
  if (!lstatSync(dir).isDirectory()) throw Error();
}

/** @param {string} file */
function regular(file) {
  directory(dirname(file));
  const info = lstatSync(file);
  if (!info.isFile() || info.nlink !== 1) throw Error();
  return file;
}

/** @param {string} path @param {number} [max] */
function bytes(path, max = 512 * 1024) {
  const fd = openSync(regular(path), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.nlink !== 1 || !info.size || info.size > max) throw Error();
    const buf = Buffer.alloc(info.size);
    if (readSync(fd, buf) !== info.size || fstatSync(fd).ctimeMs !== info.ctimeMs) throw Error();
    return buf;
  } finally { closeSync(fd); }
}

// Bind each human label to the full approved wording. Renumbered or edited criteria
// fall back to the surface and ID. Never echo the text of a private card.
const labels = new Map([
  ["R3:a81fd37eadf1a176c68045f4d779ea2ccc1121a37dd78d1fa2f901de0bfa0cc2", "Comparar tiempo, calidad y costo con y sin la promoción de Devin"],
  ["R12:02c8a30ad0abf91e83b64007f5da4577fecfe45ad4e995d8f1cf343a39bed6d1", "Medir el ahorro total y cuántas veces tuviste que intervenir"],
  ["R13:d1de428191b41e76508d9ea16e270c0b1998194ee52c968dd8ca9edcc3b72e2f", "Comprobar una versión vendible en producción en menos de siete días"],
]);

/** @param {string} home @param {string} id */
function mission(home, id) {
  directory(home);
  const base = resolve(user, ".development-system");
  const state = JSON.parse(bytes(resolve(base, "shared-installation.json"), 32 * 1024 * 1024).toString());
  // A patch can keep its contract. The installer names the directory after the package.
  const compatible = (state.contractVersion === "4.15.0" && state.packageVersion === "4.15.0") ||
    (state.contractVersion === "4.16.0" && typeof state.packageVersion === "string" && /^4\.16\.(?:0|[1-9]\d*)$/.test(state.packageVersion));
  if (!compatible || state.dirty !== false ||
      state.sourceMode !== "verified-package" || !/^[a-f0-9]{40}$/.test(state.sourceCommit)) throw Error();
  const root = resolve(base, "packages/" + state.packageVersion + "-" + state.sourceCommit.slice(0, 12), "package");
  const entry = resolve(root, "bin/development-system.mjs");
  const bin = resolve(user, ".local/bin");
  directory(bin);
  if (state.packageRoot !== root || readlinkSync(resolve(bin, "development-system")) !== entry) throw Error();
  const { entrega: e } = JSON.parse(run(process.execPath, [regular(entry), "retomar", "--id", id,
    "--home", home, "--repo", root, "--json"]));
  const valid = ["abierta", "cerrada", "cerrada-con-pendientes", "fallida"];
  if (e.id !== id || !valid.includes(e.estado) || !Array.isArray(e.lineas) || !Array.isArray(e.avisos) ||
      ![e.conteos.PASA, e.pendientes].every(n => Number.isSafeInteger(n) && n >= 0 && n <= e.lineas.length)) throw Error();
  const pending = [];
  for (const group of e.cola) {
    if (!["regla", "pantalla", "servidor"].includes(group.donde) || !Array.isArray(group.ids)) throw Error();
    for (const code of group.ids) {
      if (typeof code !== "string" || !/^[RN]\d{1,8}$/.test(code)) throw Error();
      const line = e.lineas.find(/** @param {{id:string}} l */ l => l.id === code);
      const key = code + ":" + createHash("sha256").update(line.texto).digest("hex");
      pending.push(code + " · " + (labels.get(key) ?? group.donde));
    }
  }
  if (pending.length !== e.pendientes) throw Error();
  console.log("Misión " + e.estado + " · " + e.conteos.PASA + "/" + e.lineas.length + " pases registrados");
  console.log("Pendientes: " + pending.length);
  for (const line of pending.sort((a, b) => a.localeCompare(b, "es", { numeric: true }))) console.log("  " + line);
  if (e.avisos.length) console.log("Avisos en retomar: " + e.avisos.length + ". Revisa su alcance allí.");
  console.log("Vigencia sin comprobar. Este resumen no autoriza publicar.");
}

// Trusted vocabulary only. An unfamiliar user-defined identifier stays private.
/** @param {unknown} name */
function model(name) {
  if (typeof name !== "string") return null;
  const id = name.replace(/-(low|medium|high)$/, "");
  return [/^(?:openai-codex\/)?gpt-6\.(?:1-(?:sol|terra)|3-astra)$/, /^(?:google-ai-ultra\/)?gemini-4-(?:neon|hydrogen)$/,
    /^claude-(?:haiku|opus|sonnet)-5-5$/, /^swe-2-(?:1|flash)$/, /^opencode-go\/(?:deepseek-v4\.1-flash-fast|glm-5\.3-flash|glm-5\.4|kimi-k3\.1-pro|minimax-m4)$/]
    .some(pattern => pattern.test(id)) ? name : null;
}

const providers = new Map([["codex","Codex"], ["antigravity","Antigravity"], ["pi","Pi"], ["opencode","OpenCode"],
  ["acpRegistry_devin","Devin"], ["claudeAgent","Claude"], ["factory","Factory"]]);

/** @typedef {{ordinal:number, status:string, provider:string, requested:string|null, reported:string|null, turn:string|null, usage:string|null,
 * count:number, attempts:number, usages:number, native:number, linked:number}} Agent */
/** @param {Agent} row */
function evidence(row) {
  if (row.native) return "nativo · " + (model(row.requested) ?? "modelo desconocido") + " (ficha)";
  if (!row.linked) return "sin enlace inequívoco";
  if (row.attempts > 1 || row.count > 1 || row.usages > 1 ||
      (row.turn != null && row.usage != null && row.turn !== row.usage)) return "varios intentos o modelos · sin atribución";
  // Redact an unfamiliar model without losing the distinction from an unconfirmed request.
  if (row.turn != null) return (model(row.turn) ?? "modelo desconocido") + " (turno)";
  if (row.usage != null || row.usages === 1) return (model(row.usage) ?? "modelo desconocido") + " (consumo)";
  if (row.reported != null) return (model(row.reported) ?? "modelo desconocido") + " (reportado)";
  return model(row.requested) ? row.requested + " (solo solicitado)" : "modelo desconocido";
}

/** @param {Agent} row */
const attribution = row => (providers.get(row.provider) ?? "cliente sin identificar") + " · " + evidence(row);

/** @param {string} home @param {string} thread @param {string|undefined} ordinal */
function team(home, thread, ordinal) {
  const db = regular(resolve(home, ".t3/userdata/statev2.sqlite"));
  for (const suffix of ["-shm", "-wal", "-journal"]) {
    if (lstatSync(db + suffix, { throwIfNoEntry: false })) regular(db + suffix);
  }
  const query = `
    WITH parent AS (
      SELECT * FROM orchestration_v2_projection_runs
      WHERE thread_id=CAST(X'${Buffer.from(thread).toString("hex")}' AS TEXT)
      ${ordinal ? "AND ordinal=" + ordinal : ""} ORDER BY ordinal DESC LIMIT 1
    ), actors AS (
      SELECT 1 principal, '' key, ordinal, status, provider, thread_id, run_id, 0 native,
             json_extract(payload_json,'$.modelSelection.model') requested,
             json_extract(payload_json,'$.executedModel') reported FROM parent
      UNION ALL
      SELECT 0, s.subagent_id, p.ordinal, CASE WHEN s.origin='provider_native' THEN s.status ELSE c.status END,
             s.provider, c.thread_id, c.run_id,
             s.origin='provider_native', json_extract(CASE WHEN s.origin='provider_native'
               THEN s.payload_json ELSE c.payload_json END,'$.modelSelection.model'),
             json_extract(c.payload_json,'$.executedModel')
      FROM parent p JOIN orchestration_v2_projection_subagents s USING(thread_id,run_id)
      LEFT JOIN orchestration_v2_projection_runs c ON s.origin='app_owned'
        AND c.thread_id=s.child_thread_id AND c.ordinal=1 AND c.provider_instance_id=s.provider_instance_id
        AND c.requested_at>=s.started_at AND s.started_at>=p.requested_at
        AND (p.completed_at IS NULL OR c.requested_at<=p.completed_at)
        AND (s.completed_at IS NULL OR c.completed_at<=s.completed_at)
        AND (SELECT count(*) FROM orchestration_v2_projection_subagents other
             WHERE other.child_thread_id=s.child_thread_id)=1
        AND (SELECT count(*) FROM orchestration_v2_projection_runs child
             WHERE child.thread_id=s.child_thread_id)=1
      WHERE s.parent_node_id IN (SELECT root_node_id FROM orchestration_v2_projection_run_attempts
                                 WHERE thread_id=p.thread_id AND run_id=p.run_id)
    )
    SELECT b.principal,b.ordinal,b.status,b.provider,b.requested,b.reported,b.native,b.run_id IS NOT NULL linked,
      count(DISTINCT a.attempt_id) attempts,count(t.provider_turn_id) count,
      max(json_extract(t.payload_json,'$.model')) turn,
      max(json_array_length(t.payload_json,'$.turnTokenUsage.models')) usages,
      max(json_extract(t.payload_json,'$.turnTokenUsage.models[0]')) usage
    FROM actors b LEFT JOIN orchestration_v2_projection_run_attempts a USING(thread_id,run_id)
    LEFT JOIN orchestration_v2_projection_provider_turns t ON t.thread_id=a.thread_id
      AND t.run_attempt_id=a.attempt_id AND t.node_id=a.root_node_id
    GROUP BY b.principal,b.key ORDER BY b.principal DESC,b.key LIMIT 502`;
  /** @type {(Agent & {principal:number})[]} */
  const [parent, ...children] = JSON.parse(run("/usr/bin/sqlite3", ["-init", "/dev/null", "-readonly", "-json", db, query]));
  if (!parent?.principal || !Number.isSafeInteger(parent.ordinal) || children.length > 500) throw Error();
  /** @type {Map<string,number>} */
  const groups = new Map();
  for (const child of children) {
    const label = attribution(child) + " · " + status(child.status);
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  console.log("\nT3 · ejecución " + parent.ordinal + " · " + status(parent.status) + " · principal " + attribution(parent));
  console.log("Delegaciones directas registradas: " + children.length);
  for (const [label, n] of [...groups].sort()) console.log("  " + n + " × " + label);
  console.log("Sin atribuir encargos con varias ejecuciones. Sin inferir gasto ni aprobación.");
}

/** @param {string} value */
function status(value) {
  switch (value) {
    case "completed": return "terminada";
    case "running": return "en curso";
    case "failed": return "fallida";
    case "interrupted": case "cancelled": return "interrumpida";
    default: return "estado sin confirmar";
  }
}

const script = "scripts/agent/lint-feedback.mjs";
/** @param {string} repo @param {string} file @param {string} command */
function declared(repo, file, command) {
  try {
    const groups = JSON.parse(bytes(resolve(repo, file)).toString()).hooks?.PostToolUse ?? [];
    for (const group of groups) {
      for (const hook of group.hooks) {
        if (hook.type === "command" && hook.command === command) return "sí";
      }
    }
    return "sin referencia conocida";
  } catch { return "sin lectura"; }
}

/** @param {string} repo */
function compare(repo) {
  let content;
  try { content = bytes(resolve(repo, script)); }
  catch { return "archivo local ausente o sin lectura"; }
  try {
    const dot = resolve(repo, ".git");
    directory(dot);
    /** @param {string[]} args */
    const git = args => run("/usr/bin/git", ["--no-lazy-fetch", "--no-pager", "--no-replace-objects",
      "--git-dir=" + dot, "-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", ...args]).trim();
    const ref = git(["rev-parse", "--verify", "refs/remotes/origin/develop^{commit}"]);
    if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(ref)) throw Error();
    const target = git(["ls-tree", ref, "--", script]);
    if (!target) return "archivo ausente en la referencia";
    const match = /^100(?:644|755) blob ([a-f0-9]+)\t/.exec(target);
    if (match?.[1].length !== ref.length) throw Error();
    const hash = createHash(ref.length === 40 ? "sha1" : "sha256").update("blob " + content.length + "\0").update(content).digest("hex");
    return (hash === match[1] ? "igual a " : "difiere de ") + ref.slice(0, 8);
  } catch { return "referencia sin comprobar"; }
}

function main() {
  const str = /** @type {const} */ ({ type: "string" });
  const { values: v } = parseArgs({ options: { id: str, hilo: str, ejecucion: str, home: str, productos: str } });
  if (!v.id || !/^[a-z0-9][a-z0-9-]{1,80}$/.test(v.id) || !v.hilo || !/^[a-zA-Z0-9_.:%-]{1,512}$/.test(v.hilo)
      || (v.ejecucion !== undefined && !/^[1-9]\d{0,8}$/.test(v.ejecucion))) throw Error();
  const home = resolve(v.home ?? user), products = resolve(v.productos ?? resolve(home, "Documents/AO"));
  try { mission(home, v.id); }
  catch { console.log("Misión sin lectura. Comprueba la tarjeta y la instalación 4.15.0 o 4.16.x."); process.exitCode = 2; }
  try { team(home, v.hilo, v.ejecucion); }
  catch { console.log("T3 sin datos confirmados para esa ejecución."); process.exitCode = 2; }
  console.log("\nControl de edición · archivo frente a origin/develop local · referencia en PostToolUse");
  for (const name of ["nutri-plan", "the-barber-central", "planeta-aula"]) {
    const repo = resolve(products, name);
    const codex = declared(repo, ".codex/hooks.json", 'node "$(git rev-parse --show-toplevel)/' + script + '"');
    const claude = declared(repo, ".claude/settings.json", 'node "$CLAUDE_PROJECT_DIR/' + script + '"');
    console.log(name + " · " + compare(repo) + " · Codex: " + codex + " · Claude: " + claude);
  }
  console.log("Sin consultar la red ni ejecutar los controles. Si difieren, revisa el lint en tu rama.");
}

try { main(); }
catch {
  console.error("Uso: node scripts/estado-t3.mjs --id <tarjeta> --hilo <id> [--ejecucion <n>] [--productos <carpeta>] [--home <datos>]");
  process.exitCode = 1;
}
