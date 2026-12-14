// @ts-check
// Read-only compliance audit of real T3 Code runs against current DS multi-account roster rules.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

const BANNED_EXACT_MODELS = new Set([
  "gpt-6.2-sol",
  "gpt-6.2-astra",
  "claude-fable-5-2",
  "gpt-6-luna",
  "gemini-3.8-flash",
]);

const EFFORT_OPTION_IDS = new Set([
  "thought_level",
  "reasoningEffort",
  "reasoning_effort",
  "effort",
  "variant",
]);

/** @typedef {"orchestrator" | "review" | "explore" | "verify" | "mechanical" | "logic"} InferredRole */

/** @type {readonly InferredRole[]} */
const ROLES = ["orchestrator", "review", "explore", "verify", "mechanical", "logic"];

/**
 * Validates the lookback window in days as a positive integer between 1 and 365.
 * @param {unknown} value
 * @returns {number}
 */
export function parseAuditDays(value) {
  if (value === undefined || value === null || value === "") return 7;
  const parsed = typeof value === "number" ? value : Number(String(value));
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
    throw new Error("--days must be an integer between 1 and 365");
  }
  return parsed;
}

/**
 * Extracts normalized reasoning effort from T3 `modelSelection.options`.
 * @param {unknown} rawOptions
 * @returns {string}
 */
function extractEffort(rawOptions) {
  let entries = rawOptions;
  if (typeof rawOptions === "string" && rawOptions.trim()) {
    try {
      entries = JSON.parse(rawOptions);
    } catch {
      return "default";
    }
  }
  if (!Array.isArray(entries)) return "default";
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const id = "id" in entry ? String(entry.id) : "";
    if (!EFFORT_OPTION_IDS.has(id)) continue;
    const value = "value" in entry ? String(entry.value).trim() : "";
    if (value) return value;
  }
  return "default";
}

/**
 * Infers the operational role from lineage and thread title.
 * @param {{ relationshipToParent: unknown, title: unknown }} input
 * @returns {InferredRole}
 */
function inferRole({ relationshipToParent, title }) {
  const rel = typeof relationshipToParent === "string" ? relationshipToParent.trim() : "";
  if (rel !== "subagent") return "orchestrator";
  const text = typeof title === "string" ? title : "";
  if (/\b(?:review|revisi[oó]n|p0\/p1|adversarial|critique|visual[\s-]review)\b/iu.test(text)) return "review";
  if (/\b(?:verify|verific|smoke|qa|e2e|computer[\s-]use|browse|playwright|pantalla|prueba de verificaci[oó]n)\b/iu.test(text)) return "verify";
  if (/\b(?:explore|research|investig|map|mapper|code-map|diagn[oó]stico|solo lectura|read-only|no edites)\b/iu.test(text)) return "explore";
  if (/\b(?:mech|mechanical|mec[aá]nic|codemod|rename|ui[\s-]token|format|lint)\b/iu.test(text)) return "mechanical";
  return "logic";
}

/**
 * Checks whether a model identifier is banned in current DS.
 * @param {string} model
 * @returns {boolean}
 */
function isBannedModel(model) {
  const lower = model.trim().toLowerCase();
  if (!lower || lower === "unknown") return false;
  return lower.startsWith("gpt-6.2-") || BANNED_EXACT_MODELS.has(lower) || /^fusion(?:$|-)/u.test(lower);
}

/**
 * Builds an unavailable roster-audit response for missing DB or sqlite3 binary.
 * @param {{ dbPath: string, days: number, reason: string }} input
 */
function unavailableReport({ dbPath, days, reason }) {
  /** @type {Record<InferredRole, { count: number, failedRuns: number, failureRate: number }>} */
  const byRole = {
    orchestrator: { count: 0, failedRuns: 0, failureRate: 0 },
    review: { count: 0, failedRuns: 0, failureRate: 0 },
    explore: { count: 0, failedRuns: 0, failureRate: 0 },
    verify: { count: 0, failedRuns: 0, failureRate: 0 },
    mechanical: { count: 0, failedRuns: 0, failureRate: 0 },
    logic: { count: 0, failedRuns: 0, failureRate: 0 },
  };
  return {
    ok: true,
    operation: "roster-audit",
    state: "unavailable",
    status: "unavailable",
    reason,
    days,
    dbPath,
    totalRuns: 0,
    completedRuns: 0,
    failedRuns: 0,
    failureRate: 0,
    byModel: /** @type {Array<{ key: string, provider: string, model: string, effort: string, count: number, failedRuns: number, failureRate: number }>} */ ([]),
    byRole,
    warnings: /** @type {Array<{ code: string, message: string, details?: Record<string, unknown> }>} */ ([]),
  };
}

/**
 * Audits T3 Code run history in read-only mode against current DS routing rules.
 * @param {{ home?: string, days?: number }} [options]
 */
export function auditRoster(options = {}) {
  const home = options.home ?? homedir();
  const days = parseAuditDays(options.days);
  const dbPath = resolve(home, ".t3/userdata/statev2.sqlite");

  if (!existsSync(dbPath)) {
    return unavailableReport({ dbPath, days, reason: `T3 state database not found at ${dbPath}` });
  }

  // Each run has zero or more attempts. Joining turns directly would count retries twice.
  // Older T3 installations only have the run projection.
  const sqlite = ["-init", "/dev/null", "-readonly", "-json", "-cmd", ".timeout 3000", dbPath];
  const after = "strftime('%Y-%m-%dT%H:%M:%fZ','now','-" + days + " days')";
  const projections = ["orchestration_v2_projection_run_attempts", "orchestration_v2_projection_provider_turns"];
  let withTurns = false;
  try {
    const tables = execFileSync("sqlite3", [...sqlite,"SELECT name FROM sqlite_master WHERE type='table'"], {encoding:"utf8",timeout:4000,stdio:["ignore","pipe","ignore"]});
    const names = new Set(JSON.parse(tables || "[]").map((/** @type {{name:string}} */ t) => t.name));
    withTurns = projections.every(name => names.has(name));
  } catch { /* Run-only history can still report explicit executedModel values. */ }
  const sql = [
    withTurns ? `WITH turns AS (
      SELECT a.run_id, json_group_array(DISTINCT json_extract(pt.payload_json, '$.model')) AS models
      FROM orchestration_v2_projection_provider_turns pt
      JOIN orchestration_v2_projection_run_attempts a ON a.attempt_id=pt.run_attempt_id AND a.thread_id=pt.thread_id
      JOIN orchestration_v2_projection_runs rr ON rr.run_id=a.run_id AND rr.thread_id=a.thread_id
      WHERE rr.requested_at >= ${after}
      GROUP BY a.run_id
    )` : "",
    "SELECT",
    "  COALESCE(r.provider_instance_id, r.provider) AS provider_instance_id,",
    "  r.status AS status,",
    withTurns ? "  turns.models AS turnModels," : "  NULL AS turnModels,",
    "  json_extract(r.payload_json, '$.modelSelection.model') AS model,",
    "  json_extract(r.payload_json, '$.executedModel') AS executedModel,",
    "  json_extract(r.payload_json, '$.modelSelection.options') AS options,",
    "  t.title AS title,",
    "  json_extract(t.payload_json, '$.lineage.relationshipToParent') AS relationshipToParent",
    "FROM orchestration_v2_projection_runs r",
    "LEFT JOIN orchestration_v2_projection_threads t ON r.thread_id = t.thread_id",
    withTurns ? "LEFT JOIN turns ON turns.run_id = r.run_id" : "",
    `WHERE r.requested_at >= ${after}`,
    "ORDER BY r.requested_at DESC;",
  ].join("\n");

  /** @type {Array<Record<string, unknown>>} */
  let rows;
  try {
    const stdout = execFileSync("sqlite3", [...sqlite, sql], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      timeout: 10000,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const trimmed = stdout.trim();
    const parsed = trimmed ? JSON.parse(trimmed) : [];
    rows = Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
    return unavailableReport({ dbPath, days, reason: `sqlite3 read unavailable: ${message}` });
  }

  /** @type {Map<string, { key: string, provider: string, model: string, effort: string, count: number, failedRuns: number }>} */
  const modelBuckets = new Map();
  /** @type {Record<InferredRole, { count: number, failedRuns: number, failureRate: number }>} */
  const roleStats = {
    orchestrator: { count: 0, failedRuns: 0, failureRate: 0 },
    review: { count: 0, failedRuns: 0, failureRate: 0 },
    explore: { count: 0, failedRuns: 0, failureRate: 0 },
    verify: { count: 0, failedRuns: 0, failureRate: 0 },
    mechanical: { count: 0, failedRuns: 0, failureRate: 0 },
    logic: { count: 0, failedRuns: 0, failureRate: 0 },
  };
  /** @type {Map<string, number>} */
  const bannedHits = new Map();
  /** @type {Map<string, number>} */
  const neonBadEffort = new Map();

  const attribution = { withTurns, reported:0, multiple:0, missing:0, effortSource:"requested", roleSource:"inferred" };
  /** @type {Map<string, number>} */
  const requested = new Map();
  let completedRuns = 0;
  let failedRuns = 0;
  let codexTotal = 0;
  let codexNonReview = 0;
  let factoryDroidRuns = 0;
  let antigravityRuns = 0;

  for (const row of rows) {
    const provider = typeof row.provider_instance_id === "string" && row.provider_instance_id.trim()
      ? row.provider_instance_id.trim()
      : "unknown";
    const requestedModel = typeof row.model === "string" && row.model.trim() ? row.model.trim() : "";
    const executedModel = typeof row.executedModel === "string" && row.executedModel.trim() ? row.executedModel.trim() : "";
    const names = typeof row.turnModels === "string" ? JSON.parse(row.turnModels) : [];
    const observedModels = new Set([executedModel, ...names].filter(name => typeof name === "string" && name.trim() && name !== "unknown").map(name => String(name).trim()));
    const model = observedModels.size > 1 ? "multiple" : [...observedModels][0] ?? "unknown";
    if (observedModels.size > 1) attribution.multiple++;
    else if (observedModels.size === 1) attribution.reported++;
    else attribution.missing++;
    const selection = requestedModel || "unknown";
    requested.set(selection, (requested.get(selection) ?? 0) + 1);
    const effort = extractEffort(row.options);
    const status = typeof row.status === "string" ? row.status : "unknown";
    const isFailed = status === "failed";
    if (status === "completed") completedRuns += 1;
    if (isFailed) failedRuns += 1;

    const role = inferRole({
      relationshipToParent: row.relationshipToParent,
      title: row.title,
    });
    roleStats[role].count += 1;
    if (isFailed) roleStats[role].failedRuns += 1;

    const key = `${provider} | ${model} | ${effort}`;
    const existing = modelBuckets.get(key) ?? { key, provider, model, effort, count: 0, failedRuns: 0 };
    existing.count += 1;
    if (isFailed) existing.failedRuns += 1;
    modelBuckets.set(key, existing);

    for (const candidateModel of observedModels) {
      if (isBannedModel(candidateModel)) {
        bannedHits.set(candidateModel, (bannedHits.get(candidateModel) ?? 0) + 1);
      }
    }

    if (requestedModel.toLowerCase().includes("gemini-4-neon") &&
        (effort === "xhigh" || (effort === "low" && (role !== "explore" || provider !== "antigravity")))) {
      const effortKey = `${requestedModel} (${effort})`;
      neonBadEffort.set(effortKey, (neonBadEffort.get(effortKey) ?? 0) + 1);
    }

    if (provider === "codex" || provider.startsWith("codex")) {
      codexTotal += 1;
      if (role !== "review") codexNonReview += 1;
    }
    if (provider === "acpRegistry_factory_droid") factoryDroidRuns += 1;
    if (provider === "antigravity") antigravityRuns += 1;
  }

  for (const role of ROLES) {
    const bucket = roleStats[role];
    bucket.failureRate = bucket.count > 0 ? Number((bucket.failedRuns / bucket.count).toFixed(4)) : 0;
  }

  const byModel = [...modelBuckets.values()]
    .map((entry) => ({
      ...entry,
      failureRate: entry.count > 0 ? Number((entry.failedRuns / entry.count).toFixed(4)) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));

  const totalRuns = rows.length;
  const failureRate = totalRuns > 0 ? Number((failedRuns / totalRuns).toFixed(4)) : 0;

  /** @type {Array<{ code: string, message: string, details?: Record<string, unknown> }>} */
  const warnings = [];

  if (attribution.multiple || attribution.missing) {
    warnings.push({ code:"model-coverage", message:`Sin modelo reportado: ${attribution.missing}. Con varios: ${attribution.multiple}. No se imputa el solicitado.`, details:{...attribution} });
  }

  if (bannedHits.size > 0) {
    const models = Object.fromEntries([...bannedHits.entries()].sort((a, b) => b[1] - a[1]));
    const summary = Object.entries(models).map(([name, count]) => `${name} (${count})`).join(", ");
    warnings.push({
      code: "banned-model-executed",
      message: `Modelos reportados que figuran en el veto actual, últimos ${days}d: ${summary}.`,
      details: { models },
    });
  }

  if (neonBadEffort.size > 0) {
    const efforts = Object.fromEntries([...neonBadEffort.entries()].sort((a, b) => b[1] - a[1]));
    const summary = Object.entries(efforts).map(([label, count]) => `${label}: ${count}`).join(", ");
    warnings.push({
      code: "neon-disallowed-effort",
      message: `Revisar esfuerzo de Neon. Xhigh fuera de perfil y Low solo para explorar en Antigravity. Rol inferido, sin acreditar uso: ${summary}.`,
      details: { efforts },
    });
  }

  if (codexTotal >= 10) {
    const share = codexNonReview / codexTotal;
    if (share > 0.35) {
      const pct = Math.round(share * 100);
      warnings.push({
        code: "codex-outside-review",
        message: `Uso estimado de Codex fuera de review por título y relación: ${codexNonReview}/${codexTotal} corridas (${pct}% > 35%).`,
        details: { codexTotal, codexNonReview, share: Number(share.toFixed(4)) },
      });
    }
  }

  if (totalRuns >= 20) {
    if (factoryDroidRuns === 0) {
      warnings.push({
        code: "dormant-paid-subscription",
        message: `Suscripción pagada dormida: acpRegistry_factory_droid tiene 0 corridas en los últimos ${days}d (total ${totalRuns}).`,
        details: { provider: "acpRegistry_factory_droid", runs: 0, totalRuns },
      });
    }
    if (antigravityRuns === 0) {
      warnings.push({
        code: "dormant-paid-subscription",
        message: `Suscripción pagada dormida: antigravity tiene 0 corridas en los últimos ${days}d (total ${totalRuns}).`,
        details: { provider: "antigravity", runs: 0, totalRuns },
      });
    }
  }

  return {
    ok: true,
    operation: "roster-audit",
    state: "ok",
    status: warnings.length > 0 ? "warnings" : "clean",
    days,
    dbPath,
    totalRuns,
    completedRuns,
    failedRuns,
    failureRate,
    attribution,
    requestedModels: Object.fromEntries(requested),
    byModel,
    byRole: roleStats,
    warnings,
  };
}

/**
 * Compact summary embedded in `doctor`.
 * @param {ReturnType<typeof auditRoster>} report
 */
export function compactRosterAudit(report) {
  if (report.state === "unavailable") {
    return {
      state: report.state,
      status: report.status,
      days: report.days,
      reason: "reason" in report ? report.reason : "unavailable",
      totalRuns: 0,
      failureRate: 0,
      warnings: report.warnings,
    };
  }
  return {
    state: report.state,
    status: report.status,
    days: report.days,
    totalRuns: report.totalRuns,
    failedRuns: report.failedRuns,
    failureRate: report.failureRate,
    attribution: "attribution" in report ? report.attribution : null,
    topModels: report.byModel.slice(0, 5),
    byRole: report.byRole,
    warnings: report.warnings,
  };
}

/**
 * Formats roster-audit output for human readers.
 * @param {ReturnType<typeof auditRoster> | ReturnType<typeof compactRosterAudit>} report
 * @param {{ compact?: boolean }} [options]
 * @returns {string}
 */
export function formatRosterAudit(report, options = {}) {
  if (report.state === "unavailable") {
    const reason = "reason" in report ? report.reason : "unavailable";
    return `Roster audit (${report.days}d): unavailable (${reason}).`;
  }
  const failPct = (report.failureRate * 100).toFixed(1);
  const header = `Roster audit (${report.days}d): ${report.totalRuns} runs, ${report.failedRuns ?? 0} failed (${failPct}%), ${report.warnings.length} warning(s).`;
  if (options.compact) {
    const lines = [header];
    for (const warning of report.warnings) lines.push(`- ${warning.message}`);
    return lines.join("\n");
  }
  const byModel = "byModel" in report && Array.isArray(report.byModel) ? report.byModel : [];
  const byRole = "byRole" in report && report.byRole ? report.byRole : {};
  const roleLines = Object.entries(byRole)
    .map(([role, stats]) => `${role}=${stats.count}`)
    .join(", ");
  const lines = [
    header,
    `Roles inferidos: ${roleLines}`,
    "Proveedor | modelo reportado | esfuerzo solicitado",
    ...byModel.slice(0, 15).map((entry) => `- ${entry.key}: ${entry.count} (${entry.failedRuns} failed)`),
    ...(byModel.length > 15 ? [`- ... +${byModel.length - 15} more`] : []),
    ...report.warnings.map((warning) => `WARNING [${warning.code}]: ${warning.message}`),
  ];
  return lines.join("\n");
}
