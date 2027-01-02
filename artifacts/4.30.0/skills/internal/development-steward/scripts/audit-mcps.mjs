#!/usr/bin/env node
// @ts-check
/**
 * Read-only local MCP inventory & host-parity audit for Development Steward.
 * Inspects Codex, Claude Code, Antigravity, and OpenCode configurations under
 * HOME (or --home) plus ~/.local/share/mcp-pinned/package.json and `browse --version`.
 *
 * Security invariants:
 * - Strictly read-only: never modifies configs, installs packages, restarts relays, or calls network.
 * - Never emits env vars, headers, OAuth fields, tokens, or URL query/userinfo parts.
 *
 * Usage:
 *   node audit-mcps.mjs [--home <dir>]
 */

import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const MAX_CONFIG_BYTES = 2 * 1024 * 1024;
const CANONICAL_ALIASES = new Map([
  ['mercadopago-mcp-server', 'mercadopago'],
]);
const PKG_SPEC_RE = /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+(?:@(?:latest|[~^]?\d+\.\d+\.\d+(?:-[0-9a-z.-]+)?))?$/i;
const SEMVER_DEP_RE = /^[~^]?\d+\.\d+\.\d+(?:-[0-9a-z.-]+)?$/i;

/** @param {string} raw */
function sanitizeUrl(raw) {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/** @param {string} name */
function canonicalName(name) {
  const lower = String(name || '').trim().toLowerCase();
  return CANONICAL_ALIASES.get(lower) || lower;
}

/** @param {string} filePath */
function readSafeText(filePath) {
  const abs = resolve(filePath);
  if (!existsSync(abs)) return { status: /** @type {const} */ ('missing'), text: null };
  const st = lstatSync(abs);
  if (st.isSymbolicLink() || !st.isFile()) {
    return { status: /** @type {const} */ ('nonregular'), text: null };
  }
  if (st.size > MAX_CONFIG_BYTES) {
    return { status: /** @type {const} */ ('too-large'), text: null };
  }
  return { status: /** @type {const} */ ('ok'), text: readFileSync(abs, 'utf8') };
}

/** @param {string} cmd @param {string[]} args */
function extractSafePackageAndUrl(cmd, args) {
  const baseCmd = cmd ? basename(cmd) : '';
  let packageSpec = null;
  let urlBase = null;

  if (baseCmd === 'mcp-remote') {
    for (const raw of args) {
      const token = String(raw ?? '');
      if (token.startsWith('http://') || token.startsWith('https://')) {
        const clean = sanitizeUrl(token);
        if (clean) {
          urlBase = clean;
          break;
        }
      }
    }
    return { packageSpec: null, urlBase };
  }

  if (baseCmd === 'npx') {
    let candidate = null;
    for (let i = 0; i < args.length; i += 1) {
      const token = String(args[i] ?? '');
      if (!token) continue;
      if (token === '--') {
        candidate = String(args[i + 1] ?? '');
        break;
      }
      if (token === '-p' || token === '--package') {
        candidate = String(args[i + 1] ?? '');
        break;
      }
      if (token.startsWith('--package=')) {
        candidate = token.slice('--package='.length);
        break;
      }
      if (token.startsWith('-')) {
        // Leading npx boolean flags only; stop scanning if an unknown option appears.
        if (!/^(-y|--yes|-q|--quiet|--no-install|--prefer-offline|--no)$/.test(token)) {
          break;
        }
        continue;
      }
      candidate = token;
      break;
    }
    if (candidate) {
      packageSpec = PKG_SPEC_RE.test(candidate) ? candidate : 'unknown';
    }
    return { packageSpec, urlBase: null };
  }

  if (baseCmd) {
    packageSpec = PKG_SPEC_RE.test(baseCmd) ? baseCmd : 'unknown';
  }
  return { packageSpec, urlBase };
}

/**
 * @param {string} name
 * @param {{ command?: unknown; args?: unknown; url?: unknown; type?: unknown }} entry
 */
function summarizeJsonEntry(name, entry) {
  const canon = canonicalName(name);
  let cmd = '';
  /** @type {string[]} */
  let args = [];
  if (Array.isArray(entry.command)) {
    cmd = String(entry.command[0] ?? '');
    args = entry.command.slice(1).map((x) => String(x ?? ''));
  } else if (typeof entry.command === 'string') {
    cmd = entry.command;
    args = Array.isArray(entry.args) ? entry.args.map((x) => String(x ?? '')) : [];
  }

  const directUrl = typeof entry.url === 'string' ? sanitizeUrl(entry.url) : null;
  const extracted = extractSafePackageAndUrl(cmd, args);
  const urlBase = directUrl || extracted.urlBase;
  const transport = urlBase ? 'remote' : 'stdio';
  const routeType = canon === 'kody' ? 'kody' : canon === 'executor' ? 'executor' : 'direct';

  return {
    name,
    canonicalName: canon,
    transport,
    routeType,
    packageSpec: extracted.packageSpec,
    usesFloatingLatest: Boolean(extracted.packageSpec && /@latest$/i.test(extracted.packageSpec)),
    urlBase,
  };
}

/** @param {string} tomlText */
function parseCodexToml(tomlText) {
  /** @type {Map<string, { command?: string; args?: string[]; url?: string; enabled?: boolean }>} */
  const servers = new Map();
  /** @type {Map<string, boolean>} */
  const plugins = new Map();
  let currentServer = null;
  let currentPlugin = null;

  for (const rawLine of tomlText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const sectionMatch = /^\[([^\]]+)\]$/.exec(line);
    if (sectionMatch) {
      const header = sectionMatch[1].trim();
      currentServer = null;
      currentPlugin = null;

      const srvMatch = /^mcp_servers\.(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_-]+))$/.exec(header);
      if (srvMatch) {
        const srvName = srvMatch[1] || srvMatch[2] || srvMatch[3];
        if (!servers.has(srvName)) servers.set(srvName, { enabled: true });
        currentServer = srvName;
        continue;
      }

      const plugMatch = /^plugins\.(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_.@-]+))$/.exec(header);
      if (plugMatch) {
        const plugName = plugMatch[1] || plugMatch[2] || plugMatch[3];
        if (!plugins.has(plugName)) plugins.set(plugName, true);
        currentPlugin = plugName;
      }
      continue;
    }

    const kv = /^([A-Za-z0-9_-]+)\s*=\s*(.+)$/.exec(line);
    if (!kv) continue;
    const [, key, rawVal] = kv;

    if (currentPlugin) {
      if (key === 'enabled') {
        plugins.set(currentPlugin, rawVal.trim() !== 'false');
      }
      continue;
    }

    if (!currentServer) continue;
    const entry = servers.get(currentServer);
    if (!entry) continue;

    if (key === 'enabled') {
      entry.enabled = rawVal.trim() !== 'false';
    } else if (key === 'command' || key === 'url') {
      const strMatch = /^"([^"]*)"|^'([^']*)'/.exec(rawVal.trim());
      if (strMatch) {
        entry[key] = strMatch[1] ?? strMatch[2] ?? '';
      }
    } else if (key === 'args' && rawVal.trim().startsWith('[')) {
      const matches = [...rawVal.matchAll(/"([^"]*)"|'([^']*)'/g)];
      entry.args = matches.map((m) => m[1] ?? m[2] ?? '');
    }
  }

  return {
    servers: [...servers.entries()]
      .filter(([, entry]) => entry.enabled !== false)
      .map(([name, entry]) => summarizeJsonEntry(name, entry)),
    plugins: [...plugins.entries()]
      .filter(([, enabled]) => enabled)
      .map(([name]) => name)
      .sort(),
  };
}

/** @param {string} host @param {string} configPath @param {'mcpServers' | 'opencode'} shape */
function auditJsonHost(host, configPath, shape) {
  const res = readSafeText(configPath);
  if (res.status !== 'ok' || res.text === null) {
    return { host, configPath, status: res.status, servers: [], plugins: [] };
  }
  try {
    const parsed = JSON.parse(res.text);
    const map =
      shape === 'opencode'
        ? parsed?.mcp?.servers && typeof parsed.mcp.servers === 'object'
          ? parsed.mcp.servers
          : parsed?.mcp && typeof parsed.mcp === 'object'
            ? parsed.mcp
            : {}
        : parsed?.mcpServers && typeof parsed.mcpServers === 'object'
          ? parsed.mcpServers
          : {};
    const servers = Object.entries(map)
      .filter(([, val]) => val && typeof val === 'object' && /** @type {{ enabled?: unknown }} */ (val).enabled !== false)
      .map(([name, val]) => summarizeJsonEntry(name, /** @type {Record<string, unknown>} */ (val)))
      .sort((a, b) => a.canonicalName.localeCompare(b.canonicalName));
    return { host, configPath, status: 'ok', servers, plugins: [] };
  } catch {
    return { host, configPath, status: 'unreadable', servers: [], plugins: [] };
  }
}

/** @param {string} configPath */
function auditCodexHost(configPath) {
  const res = readSafeText(configPath);
  if (res.status !== 'ok' || res.text === null) {
    return { host: 'codex', configPath, status: res.status, servers: [], plugins: [] };
  }
  const { servers, plugins } = parseCodexToml(res.text);
  servers.sort((a, b) => a.canonicalName.localeCompare(b.canonicalName));
  return { host: 'codex', configPath, status: 'ok', servers, plugins };
}

/** @param {string} homeDir */
function readPinnedPackages(homeDir) {
  const pkgPath = join(homeDir, '.local', 'share', 'mcp-pinned', 'package.json');
  const res = readSafeText(pkgPath);
  if (res.status !== 'ok' || res.text === null) return { status: res.status, packages: {} };
  try {
    const parsed = JSON.parse(res.text);
    const deps = parsed?.dependencies && typeof parsed.dependencies === 'object' ? parsed.dependencies : {};
    /** @type {Record<string, string>} */
    const packages = {};
    for (const [k, v] of Object.entries(deps)) {
      if (typeof v === 'string') {
        packages[k] = SEMVER_DEP_RE.test(v.trim()) ? v.trim() : 'unknown';
      }
    }
    return { status: 'ok', packages };
  } catch {
    return { status: 'unreadable', packages: {} };
  }
}

function readBrowseVersion() {
  try {
    const out = execFileSync('browse', ['--version'], {
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
      timeout: 5000,
    }).trim();
    return out || 'unknown';
  } catch {
    return 'unavailable';
  }
}

function auditBrokenSkillSymlinks(homeDir) {
  const dirs = [
    ['antigravity', join(homeDir, '.gemini', 'config', 'skills')],
    ['agents', join(homeDir, '.agents', 'skills')],
    ['codex', join(homeDir, '.codex', 'skills')],
  ];
  /** @type {Record<string, string[]>} */
  const broken = {};
  for (const [label, dir] of dirs) {
    if (!existsSync(dir)) {
      broken[label] = [];
      continue;
    }
    const found = [];
    for (const entry of readdirSync(dir)) {
      if (entry.startsWith('.')) continue;
      const full = join(dir, entry);
      try {
        if (!lstatSync(full).isSymbolicLink()) continue;
        try {
          realpathSync(full);
        } catch {
          found.push(entry);
        }
      } catch {
        // Ignore unreadable entry.
      }
    }
    broken[label] = found.sort();
  }
  return broken;
}

/** @param {string[]} argv */
function parseArgs(argv) {
  let homeDir = homedir();
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--home' && argv[i + 1]) {
      homeDir = resolve(argv[++i]);
    } else {
      throw new Error(`Argumento no soportado: ${argv[i]}`);
    }
  }
  return { homeDir };
}

function main() {
  const { homeDir } = parseArgs(process.argv.slice(2));
  const hosts = [
    auditCodexHost(join(homeDir, '.codex', 'config.toml')),
    auditJsonHost('claude', join(homeDir, '.claude.json'), 'mcpServers'),
    auditJsonHost('antigravity', join(homeDir, '.gemini', 'config', 'mcp_config.json'), 'mcpServers'),
    auditJsonHost('opencode', join(homeDir, '.config', 'opencode', 'opencode.json'), 'opencode'),
  ];

  const pinned = readPinnedPackages(homeDir);
  const browseVersion = readBrowseVersion();
  const brokenSkillSymlinks = auditBrokenSkillSymlinks(homeDir);

  /** @type {Set<string>} */
  const allCanonical = new Set();
  for (const h of hosts) {
    for (const s of h.servers) allCanonical.add(s.canonicalName);
  }
  const activeHosts = hosts.filter((h) => h.status === 'ok');

  /** @type {Array<{ name: string; presentOn: string[]; missingOn: string[]; viaPluginOn: string[]; packages: string[] }>} */
  const parity = [];
  for (const name of [...allCanonical].sort()) {
    const presentOn = [];
    const missingOn = [];
    const viaPluginOn = [];
    /** @type {Set<string>} */
    const packages = new Set();
    for (const h of activeHosts) {
      const match = h.servers.find((s) => s.canonicalName === name);
      if (match) {
        presentOn.push(h.host);
        if (match.packageSpec) packages.add(match.packageSpec);
      } else if (h.plugins.some((p) => p.toLowerCase().startsWith(`${name}@`))) {
        viaPluginOn.push(h.host);
      } else {
        missingOn.push(h.host);
      }
    }
    parity.push({
      name,
      presentOn,
      missingOn,
      viaPluginOn,
      packages: [...packages].sort(),
    });
  }

  const floatingLatest = [];
  for (const h of activeHosts) {
    for (const s of h.servers) {
      if (s.usesFloatingLatest) {
        floatingLatest.push({ host: h.host, server: s.canonicalName, packageSpec: s.packageSpec });
      }
    }
  }

  console.log(
    JSON.stringify(
      {
        observedAt: new Date().toISOString(),
        readOnly: true,
        browseVersion,
        brokenSkillSymlinks,
        pinnedLocalPackages: pinned,
        floatingLatest,
        hosts,
        parity,
      },
      null,
      2,
    ),
  );
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
