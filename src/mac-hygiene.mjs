// @ts-check
// macOS hygiene diagnostic for `doctor` (DS 4.4.0) and bounded orphan-MCP pruning (DS 4.8.0).
// `macHygiene()` is strictly read-only. `pruneOrphanMcps()` only signals verified ppid=1 MCPs.
import { execFileSync } from "node:child_process";
import { lstatSync, readdirSync } from "node:fs";
import path from "node:path";

const DEFAULT_TMP_DIR = "/private/tmp/claude-501";
const DEFAULT_TMP_WARN_BYTES = 50 * 1024 * 1024;
const DEFAULT_TMP_WARN_FILES = 500;
const MAX_TMP_ENTRIES = 5000;
const MAX_ORPHAN_REPORTED = 20;
const MAX_PRUNE_PIDS = 100;
const PS_TIMEOUT_MS = 2000;

const MCP_PATTERN = /\bmcp\b|@modelcontextprotocol|mcp-server|opencode-browse|playwright-mcp|convex-mcp|linear-mcp|context7/i;
const SYSTEM_PATH_PATTERN = /^\/(?:System|usr\/libexec|sbin)\//u;

/**
 * @typedef {{
 *   platform?: string,
 *   tmpDir?: string,
 *   psOutput?: string,
 *   tmpWarnBytes?: number,
 *   tmpWarnFiles?: number,
 * }} MacHygieneOptions
 */

/**
 * @typedef {{
 *   path: string,
 *   exists: boolean,
 *   fileCount: number,
 *   bytes: number,
 *   truncated: boolean,
 *   warn: boolean,
 * }} ClaudeTmpReport
 */

/**
 * @typedef {{
 *   pid: number,
 *   ppid: number,
 *   executable: string,
 * }} OrphanMcpProcess
 */

/**
 * @typedef {{
 *   count: number,
 *   processes: OrphanMcpProcess[],
 *   warn: boolean,
 * }} OrphanMcpReport
 */

/**
 * @typedef {{
 *   ok: boolean,
 *   platform: string,
 *   supported: boolean,
 *   claudeTmp: ClaudeTmpReport | null,
 *   orphanMcps: OrphanMcpReport | null,
 *   warnings: string[],
 * }} MacHygieneReport
 */

/** @param {number} bytes */
function formatBytes(bytes) {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

/**
 * Safely scans a temp directory without following symlinks and with an entry cap.
 * @param {string} tmpDir
 * @param {number} warnBytes
 * @param {number} warnFiles
 * @returns {ClaudeTmpReport}
 */
function scanClaudeTmp(tmpDir, warnBytes, warnFiles) {
  let rootStat;
  try {
    rootStat = lstatSync(tmpDir);
  } catch {
    return { path: tmpDir, exists: false, fileCount: 0, bytes: 0, truncated: false, warn: false };
  }
  if (rootStat.isSymbolicLink()) {
    return { path: tmpDir, exists: true, fileCount: 0, bytes: 0, truncated: false, warn: false };
  }
  if (!rootStat.isDirectory()) {
    const bytes = rootStat.isFile() ? rootStat.size : 0;
    const fileCount = rootStat.isFile() ? 1 : 0;
    return { path: tmpDir, exists: true, fileCount, bytes, truncated: false, warn: bytes >= warnBytes || fileCount >= warnFiles };
  }

  let fileCount = 0;
  let bytes = 0;
  let entries = 0;
  let truncated = false;
  /** @type {string[]} */
  const stack = [tmpDir];

  while (stack.length > 0 && !truncated) {
    const current = /** @type {string} */ (stack.pop());
    /** @type {string[]} */
    let children;
    try {
      children = readdirSync(current);
    } catch {
      continue;
    }
    for (const name of children) {
      if (entries >= MAX_TMP_ENTRIES) {
        truncated = true;
        break;
      }
      entries += 1;
      const fullPath = path.join(current, name);
      let stat;
      try {
        stat = lstatSync(fullPath);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) stack.push(fullPath);
      else if (stat.isFile()) {
        fileCount += 1;
        bytes += stat.size;
      }
    }
  }

  const warn = bytes >= warnBytes || fileCount >= warnFiles || truncated;
  return { path: tmpDir, exists: true, fileCount, bytes, truncated, warn };
}

/**
 * Reads `ps -eo pid=,ppid=,command=` with a short timeout.
 * @returns {string}
 */
function readProcessTable() {
  try {
    return execFileSync("ps", ["-eo", "pid=,ppid=,command="], {
      encoding: "utf8",
      timeout: PS_TIMEOUT_MS,
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return "";
  }
}

/**
 * Extracts only a safe executable basename from a raw `ps` command line so CLI arguments
 * (which may hold tokens or headers) are never retained or serialized.
 * @param {string} command
 * @returns {string}
 */
function safeExecutable(command) {
  const firstToken = command.split(/\s+/u)[0] ?? "";
  const cleaned = firstToken.replace(/^['"]|['"]$/gu, "");
  const base = path.basename(cleaned);
  return base || "unknown";
}

/**
 * Finds orphan MCP / agent helper processes (ppid === 1).
 * @param {string | undefined} psOutput
 * @returns {OrphanMcpReport}
 */
function scanOrphanMcps(psOutput) {
  const raw = psOutput !== undefined ? psOutput : readProcessTable();
  /** @type {OrphanMcpProcess[]} */
  const matches = [];
  for (const rawLine of raw.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = /^(\d+)\s+(\d+)\s+(.+)$/u.exec(line);
    if (!match) continue;
    const pid = Number(match[1]);
    const ppid = Number(match[2]);
    const command = match[3].trim();
    if (ppid !== 1 || pid === process.pid) continue;
    if (SYSTEM_PATH_PATTERN.test(command)) continue;
    if (!MCP_PATTERN.test(command)) continue;
    matches.push({
      pid,
      ppid,
      executable: safeExecutable(command),
    });
  }
  return {
    count: matches.length,
    processes: matches.slice(0, MAX_ORPHAN_REPORTED),
    warn: matches.length > 0,
  };
}

/**
 * Read-only macOS hygiene diagnostic: inspects Claude temp dir and orphan MCP processes.
 * @param {MacHygieneOptions} [options]
 * @returns {MacHygieneReport}
 */
export function macHygiene(options = {}) {
  const platform = options.platform ?? process.platform;
  const hasOverride = options.tmpDir !== undefined || options.psOutput !== undefined;
  if (platform !== "darwin" && !hasOverride) {
    return { ok: true, platform, supported: false, claudeTmp: null, orphanMcps: null, warnings: [] };
  }

  const tmpDir = options.tmpDir ?? DEFAULT_TMP_DIR;
  const tmpWarnBytes = options.tmpWarnBytes ?? DEFAULT_TMP_WARN_BYTES;
  const tmpWarnFiles = options.tmpWarnFiles ?? DEFAULT_TMP_WARN_FILES;

  const claudeTmp = scanClaudeTmp(tmpDir, tmpWarnBytes, tmpWarnFiles);
  const orphanMcps = scanOrphanMcps(options.psOutput);

  /** @type {string[]} */
  const warnings = [];
  if (claudeTmp.warn) {
    const countLabel = `${claudeTmp.fileCount}${claudeTmp.truncated ? "+" : ""}`;
    warnings.push(
      `${claudeTmp.path} acumula ${countLabel} archivos (${formatBytes(claudeTmp.bytes)}). Revisa y limpia subdirectorios antiguos a mano cuando no haya sesiones activas.`,
    );
  }
  if (orphanMcps.warn) {
    const pids = orphanMcps.processes.slice(0, 5).map((item) => item.pid);
    const extra = orphanMcps.count > pids.length ? ` (+${orphanMcps.count - pids.length} más)` : "";
    warnings.push(
      `${orphanMcps.count} proceso(s) MCP huérfano(s) (ppid=1): PID ${pids.join(", ")}${extra}. Inspecciona y detén a mano los que ya no correspondan a una sesión activa.`,
    );
  }

  return {
    ok: warnings.length === 0,
    platform,
    supported: true,
    claudeTmp,
    orphanMcps,
    warnings,
  };
}

/**
 * Formats a compact 1-3 line summary for `doctor` human output.
 * @param {MacHygieneReport} report
 * @returns {string[]}
 */
export function formatMacHygiene(report) {
  if (!report.supported) return [];
  if (report.warnings.length === 0) return ["Higiene Mac: limpio"];
  return ["Higiene Mac: avisos", ...report.warnings.map((warning) => `- ${warning}`)];
}

/**
 * Re-verifies a single live PID right before signaling to avoid PID-reuse races.
 * @param {number} pid
 * @returns {boolean}
 */
function verifyLiveOrphanMcp(pid) {
  try {
    const out = execFileSync("ps", ["-o", "ppid=,command=", "-p", String(pid)], {
      encoding: "utf8",
      timeout: PS_TIMEOUT_MS,
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    if (!out) return false;
    const match = /^(\d+)\s+(.+)$/u.exec(out);
    if (!match) return false;
    const ppid = Number(match[1]);
    const command = match[2].trim();
    return ppid === 1 && pid !== process.pid && !SYSTEM_PATH_PATTERN.test(command) && MCP_PATTERN.test(command);
  } catch {
    return false;
  }
}

/**
 * @typedef {{
 *   pid: number,
 *   executable: string,
 *   status: "terminated" | "already-exited" | "permission-denied" | "skipped-changed" | "dry-run" | "error",
 * }} PrunedMcpEntry
 */

/**
 * Safely prunes verified orphan MCP processes (ppid === 1, matching MCP_PATTERN, non-system path) via SIGTERM.
 * @param {{ platform?: string, psOutput?: string, dryRun?: boolean, killFn?: (pid: number, signal: NodeJS.Signals) => void }} [options]
 */
export function pruneOrphanMcps(options = {}) {
  const platform = options.platform ?? process.platform;
  const hasOverride = options.psOutput !== undefined;
  const dryRun = options.dryRun === true;
  if (platform !== "darwin" && !hasOverride) {
    return {
      ok: true,
      operation: "hygiene",
      supported: false,
      dryRun,
      scanned: 0,
      terminated: 0,
      entries: /** @type {PrunedMcpEntry[]} */ ([]),
    };
  }

  const raw = options.psOutput !== undefined ? options.psOutput : readProcessTable();
  /** @type {OrphanMcpProcess[]} */
  const candidates = [];
  for (const rawLine of raw.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = /^(\d+)\s+(\d+)\s+(.+)$/u.exec(line);
    if (!match) continue;
    const pid = Number(match[1]);
    const ppid = Number(match[2]);
    const command = match[3].trim();
    if (ppid !== 1 || pid === process.pid) continue;
    if (SYSTEM_PATH_PATTERN.test(command)) continue;
    if (!MCP_PATTERN.test(command)) continue;
    candidates.push({ pid, ppid, executable: safeExecutable(command) });
    if (candidates.length >= MAX_PRUNE_PIDS) break;
  }

  const killFn = options.killFn ?? ((pid, signal) => process.kill(pid, signal));
  /** @type {PrunedMcpEntry[]} */
  const entries = [];
  let terminated = 0;

  for (const candidate of candidates) {
    if (dryRun) {
      entries.push({ pid: candidate.pid, executable: candidate.executable, status: "dry-run" });
      continue;
    }
    if (!hasOverride && !verifyLiveOrphanMcp(candidate.pid)) {
      entries.push({ pid: candidate.pid, executable: candidate.executable, status: "skipped-changed" });
      continue;
    }
    try {
      killFn(candidate.pid, "SIGTERM");
      terminated += 1;
      entries.push({ pid: candidate.pid, executable: candidate.executable, status: "terminated" });
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (code === "ESRCH") entries.push({ pid: candidate.pid, executable: candidate.executable, status: "already-exited" });
      else if (code === "EPERM") entries.push({ pid: candidate.pid, executable: candidate.executable, status: "permission-denied" });
      else entries.push({ pid: candidate.pid, executable: candidate.executable, status: "error" });
    }
  }

  return {
    ok: true,
    operation: "hygiene",
    supported: true,
    dryRun,
    scanned: candidates.length,
    terminated,
    entries,
  };
}

/**
 * CLI handler for `development-system hygiene [--prune-orphans] [--dry-run] [--json]`.
 * @param {string[]} argv
 */
export function runHygieneCommand(argv) {
  let json = false;
  let pruneOrphans = false;
  let dryRun = false;
  for (const arg of argv) {
    if (arg === "--json") json = true;
    else if (arg === "--prune-orphans") pruneOrphans = true;
    else if (arg === "--dry-run") dryRun = true;
    else throw new Error(`Unknown option for hygiene: ${arg}`);
  }
  if (!pruneOrphans) {
    const report = { operation: "hygiene", ...macHygiene() };
    return {
      result: report,
      output: json ? JSON.stringify(report) : formatMacHygiene(report).join("\n") || "Higiene Mac: no soportado en esta plataforma.",
      json,
    };
  }
  const result = pruneOrphanMcps({ dryRun });
  const human = !result.supported
    ? "Higiene Mac: no soportado en esta plataforma."
    : result.scanned === 0
      ? "Higiene Mac: 0 procesos MCP huérfanos detectados."
      : dryRun
        ? `Higiene Mac (dry-run): ${result.scanned} proceso(s) MCP huérfano(s) elegibles para SIGTERM.`
        : `Higiene Mac: ${result.terminated}/${result.scanned} proceso(s) MCP huérfano(s) terminados con SIGTERM.`;
  return { result, output: json ? JSON.stringify(result) : human, json };
}
