// @ts-check
// macOS hygiene diagnostic for `doctor` (DS 4.4.0) and ownership-verified orphan-MCP pruning (DS 4.8.0).
// `macHygiene()` is strictly read-only. `pruneOrphanMcps()` only signals explicitly owned `{ pid, startTime }`
// entries whose live `ppid=1`, `lstart`, and MCP identity match immediately before SIGTERM.
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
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
 * Reads live `ppid`, `lstart`, and `command` for one PID right before signaling.
 * @param {number} pid
 * @returns {{ ppid: number, startTime: string, command: string } | null}
 */
function inspectLivePid(pid) {
  try {
    const out = execFileSync("ps", ["-o", "ppid=,lstart=,command=", "-p", String(pid)], {
      encoding: "utf8",
      timeout: PS_TIMEOUT_MS,
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    if (!out) return null;
    // macOS `lstart` is 5 whitespace-separated fields, e.g. `Mon Dec  7 13:05:12 2026`.
    const match = /^(\d+)\s+([A-Z][a-z]{2}\s+[A-Z][a-z]{2}\s+\d+\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s+(.+)$/u.exec(out);
    if (!match) return null;
    return {
      ppid: Number(match[1]),
      startTime: match[2].replace(/\s+/gu, " ").trim(),
      command: match[3].trim(),
    };
  } catch {
    return null;
  }
}

/**
 * Normalizes a `ps` `lstart` timestamp for exact identity comparison.
 * @param {string} value
 * @returns {string}
 */
function normalizeStartTime(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

/**
 * @typedef {{
 *   pid: number,
 *   startTime: string,
 * }} OwnedMcpProcess
 */

/**
 * @typedef {{
 *   pid: number,
 *   executable: string,
 *   status: "terminated" | "already-exited" | "permission-denied" | "skipped-identity" | "skipped-not-orphan" | "dry-run" | "error",
 * }} PrunedMcpEntry
 */

/**
 * Safely prunes ONLY explicitly owned MCP processes (`{ pid, startTime }`) after verifying
 * live `ppid === 1`, exact `lstart` identity, non-system path, and MCP identity right before SIGTERM.
 * Unowned processes (such as launchd-managed persistent MCPs or unrelated processes) are never signaled.
 * @param {{
 *   platform?: string,
 *   ownedProcesses?: OwnedMcpProcess[],
 *   dryRun?: boolean,
 *   inspectPidFn?: (pid: number) => { ppid: number, startTime: string, command: string } | null,
 *   killFn?: (pid: number, signal: NodeJS.Signals) => void,
 * }} [options]
 */
export function pruneOrphanMcps(options = {}) {
  const platform = options.platform ?? process.platform;
  const hasOverride = options.inspectPidFn !== undefined || options.killFn !== undefined;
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

  const owned = Array.isArray(options.ownedProcesses) ? options.ownedProcesses.slice(0, MAX_PRUNE_PIDS) : [];
  const inspectFn = options.inspectPidFn ?? inspectLivePid;
  const killFn = options.killFn ?? ((pid, signal) => process.kill(pid, signal));
  /** @type {PrunedMcpEntry[]} */
  const entries = [];
  let terminated = 0;

  for (const item of owned) {
    const pid = Number(item?.pid);
    const expectedStart = normalizeStartTime(item?.startTime);
    if (!Number.isInteger(pid) || pid <= 1 || pid === process.pid || !expectedStart) {
      entries.push({ pid: Number.isFinite(pid) ? pid : -1, executable: "unknown", status: "skipped-identity" });
      continue;
    }
    const live = inspectFn(pid);
    if (!live) {
      entries.push({ pid, executable: "unknown", status: "already-exited" });
      continue;
    }
    const executable = safeExecutable(live.command);
    if (live.ppid !== 1) {
      entries.push({ pid, executable, status: "skipped-not-orphan" });
      continue;
    }
    if (normalizeStartTime(live.startTime) !== expectedStart || SYSTEM_PATH_PATTERN.test(live.command) || !MCP_PATTERN.test(live.command)) {
      entries.push({ pid, executable, status: "skipped-identity" });
      continue;
    }
    if (dryRun) {
      entries.push({ pid, executable, status: "dry-run" });
      continue;
    }
    try {
      killFn(pid, "SIGTERM");
      terminated += 1;
      entries.push({ pid, executable, status: "terminated" });
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (code === "ESRCH") entries.push({ pid, executable, status: "already-exited" });
      else if (code === "EPERM") entries.push({ pid, executable, status: "permission-denied" });
      else entries.push({ pid, executable, status: "error" });
    }
  }

  return {
    ok: true,
    operation: "hygiene",
    supported: true,
    dryRun,
    scanned: owned.length,
    terminated,
    entries,
  };
}

/**
 * CLI handler for `development-system hygiene [--prune-orphans --owned <file>] [--dry-run] [--json]`.
 * @param {string[]} argv
 */
export function runHygieneCommand(argv) {
  let json = false;
  let pruneOrphans = false;
  let dryRun = false;
  /** @type {string | null} */
  let ownedPath = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") json = true;
    else if (arg === "--prune-orphans") pruneOrphans = true;
    else if (arg === "--dry-run") dryRun = true;
    else if (arg === "--owned") {
      const next = argv[++i];
      if (!next || next.startsWith("--")) throw new Error("--owned requires a JSON manifest path");
      ownedPath = next;
    } else {
      throw new Error(`Unknown option for hygiene: ${arg}`);
    }
  }
  if (!pruneOrphans) {
    const report = { operation: "hygiene", ...macHygiene() };
    return {
      result: report,
      output: json ? JSON.stringify(report) : formatMacHygiene(report).join("\n") || "Higiene Mac: no soportado en esta plataforma.",
      json,
    };
  }
  if (!ownedPath) {
    throw new Error("--prune-orphans requires --owned <manifest.json> with [{ pid, startTime }] entries owned by this run; without ownership proof, run `development-system hygiene` for read-only diagnostics.");
  }
  const parsed = JSON.parse(readFileSync(ownedPath, "utf8"));
  const ownedProcesses = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.processes) ? parsed.processes : null;
  if (!ownedProcesses) throw new Error("--owned manifest must be a JSON array or { processes: [{ pid, startTime }] }");
  const result = pruneOrphanMcps({ ownedProcesses, dryRun });
  const human = !result.supported
    ? "Higiene Mac: no soportado en esta plataforma."
    : result.scanned === 0
      ? "Higiene Mac: 0 procesos propios registrados."
      : dryRun
        ? `Higiene Mac (dry-run): ${result.entries.filter((e) => e.status === "dry-run").length}/${result.scanned} proceso(s) propios verificados para SIGTERM.`
        : `Higiene Mac: ${result.terminated}/${result.scanned} proceso(s) propios verificados terminados con SIGTERM.`;
  return { result, output: json ? JSON.stringify(result) : human, json };
}

/**
 * Parses a simple `major.minor.patch` version from CLI output.
 * @param {string} raw
 * @returns {string | null}
 */
function parseSemver(raw) {
  const m = /(\d+\.\d+\.\d+)/u.exec(String(raw ?? ""));
  return m ? m[1] : null;
}

/**
 * Compares two `major.minor.patch` strings; returns true when `current < minimum`.
 * @param {string} current
 * @param {string} minimum
 */
function semverLessThan(current, minimum) {
  const a = current.split(".").map(Number);
  const b = minimum.split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  }
  return false;
}

/**
 * Strictly read-only, informative check for optional local workflow tools (`browse` Rust >= 0.1.0 and `everystate`).
 * Never affects `doctor.ok` and never installs or mutates anything.
 * @param {{ execFn?: (file: string, args: string[]) => string | null }} [options]
 */
export function localToolsReport(options = {}) {
  const execFn = options.execFn ?? ((file, args) => {
    try {
      return execFileSync(file, args, { encoding: "utf8", timeout: 1500, stdio: ["ignore", "pipe", "pipe"] }).trim();
    } catch {
      return null;
    }
  });
  const browseRaw = execFn("browse", ["--version"]);
  const browseVersion = browseRaw ? parseSemver(browseRaw) : null;
  const browseNeedsRustUpgrade = browseVersion !== null && semverLessThan(browseVersion, "0.1.0");

  const everystatePath = execFn("which", ["everystate"]);
  const everystateInstalled = Boolean(everystatePath);

  /** @type {string[]} */
  const hints = [];
  if (browseNeedsRustUpgrade) {
    hints.push(`browse ${browseVersion} detectado (< 0.1.0 Rust); considera actualizar cuando autorices cambios globales.`);
  }
  if (!everystateInstalled) {
    hints.push("everystate no está en PATH (opcional: acelera la verificación TLA+ de /stately).");
  }

  return {
    browse: { installed: browseRaw !== null, version: browseVersion, rustReady: browseVersion !== null && !browseNeedsRustUpgrade },
    everystate: { installed: everystateInstalled },
    hints,
  };
}

/**
 * Formats a compact informative line for `doctor` human output.
 * @param {ReturnType<typeof localToolsReport>} report
 * @returns {string[]}
 */
export function formatLocalTools(report) {
  if (!report || report.hints.length === 0) return [];
  return ["Herramientas opcionales (informativo):", ...report.hints.map((hint) => `- ${hint}`)];
}
