// @ts-check
// Read-only compliance audit of real T3 Code runs against DS 4.5.0 multi-account roster rules.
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
 * Checks whether a model identifier is banned in DS 4.5.0.
 * @param {string} model
 * @returns {boolean}
 */
function isBannedModel(model) {
  const lower = model.trim().toLowerCase();
  if (!lower || lower === "unknown") return false;
  return BANNED_EXACT_MODELS.has(lower) || /^fusion(?:$|-)/u.test(lower);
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
 * Audits T3 Code run history in read-only mode against DS 4.5.0 routing rules.
 * @param {{ home?: string, days?: number }} [options]
 */
export function auditRoster(options = {}) {
  const home = options.home ?? homedir();
  const days = parseAuditDays(options.days);
  const dbPath = resolve(home, ".t3/userdata/statev2.sqlite");

  if (!existsSync(dbPath)) {
    return unavailableReport({ dbPath, days, reason: `T3 state database not found at ${dbPath}` });
  }

  const sql = [
    "SELECT",
    "  COALESCE(r.provider_instance_id, r.provider) AS provider_instance_id,",
    "  r.status AS status,",
    "  json_extract(r.payload_json, '$.modelSelection.model') AS model,",
    "  json_extract(r.payload_json, '$.executedModel') AS executedModel,",
    "  json_extract(r.payload_json, '$.modelSelection.options') AS options,",
    "  t.title AS title,",
    "  json_extract(t.payload_json, '$.lineage.relationshipToParent') AS relationshipToParent",
    "FROM orchestration_v2_projection_runs r",
    "LEFT JOIN orchestration_v2_projection_threads t ON r.thread_id = t.thread_id",
    `WHERE r.requested_at >= datetime('now', '-${Math.trunc(days)} days')`,
    "ORDER BY r.requested_at DESC;",
  ].join("\n");

  /** @type {Array<Record<string, unknown>>} */
  let rows;
  try {
    const stdout = execFileSync("sqlite3", ["-init", "/dev/null", "-readonly", "-json", "-cmd", ".timeout 3000", dbPath, sql], {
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
    const model = executedModel || requestedModel || "unknown";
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

    const observedModels = new Set([model, ...(requestedModel ? [requestedModel] : [])]);
    for (const candidateModel of observedModels) {
      if (isBannedModel(candidateModel)) {
        bannedHits.set(candidateModel, (bannedHits.get(candidateModel) ?? 0) + 1);
      }
    }

    if (model.toLowerCase().includes("gemini-4-neon") && (effort === "low" || effort === "xhigh")) {
      const effortKey = `${model} (${effort})`;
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

  if (bannedHits.size > 0) {
    const models = Object.fromEntries([...bannedHits.entries()].sort((a, b) => b[1] - a[1]));
    const summary = Object.entries(models).map(([name, count]) => `${name} (${count})`).join(", ");
    warnings.push({
      code: "banned-model-executed",
      message: `Modelos vetados ejecutados en los últimos ${days}d: ${summary}.`,
      details: { models },
    });
  }

  if (neonBadEffort.size > 0) {
    const efforts = Object.fromEntries([...neonBadEffort.entries()].sort((a, b) => b[1] - a[1]));
    const summary = Object.entries(efforts).map(([label, count]) => `${label}: ${count}`).join(", ");
    warnings.push({
      code: "neon-disallowed-effort",
      message: `Esfuerzo no permitido en gemini-4-neon (low/xhigh): ${summary}.`,
      details: { efforts },
    });
  }

  if (codexTotal >= 10) {
    const share = codexNonReview / codexTotal;
    if (share > 0.35) {
      const pct = Math.round(share * 100);
      warnings.push({
        code: "codex-outside-review",
        message: `Uso excesivo de Codex fuera de review: ${codexNonReview}/${codexTotal} corridas (${pct}% > 35%).`,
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
    `Roles: ${roleLines}`,
    ...byModel.slice(0, 15).map((entry) => `- ${entry.key}: ${entry.count} (${entry.failedRuns} failed)`),
    ...(byModel.length > 15 ? [`- ... +${byModel.length - 15} more`] : []),
    ...report.warnings.map((warning) => `WARNING [${warning.code}]: ${warning.message}`),
  ];
  return lines.join("\n");
}
