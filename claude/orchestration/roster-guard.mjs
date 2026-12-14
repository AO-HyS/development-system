// Claude Code orchestration guard (operator-level, private).
// PreToolUse Agent: only roster roles at their fixed model; writer packets carry owned
// paths (one path token per entry) and a finish line and never share a path with an
// active writer. Normal dispatch disables automatic Jev classification/tier calls;
// the parent can use the separate advisory CLI at an unresolved decision.
// P0/P1 risk reviews (diff, plan, PR, security; concrete harm + max 1 fix re-check) run on codex-review on Codex
// gpt-6.3-astra xhigh when not written by Codex/Astra, and on independent Gemini 4 Neon high when Codex/Astra writes
// (never degrading to the author's family; Fable 5.2 is banned in DS 4.5.0).
// One reservation launches one review (2.14.2): a second reviewer on the same slot is denied, also through a
// Codex fallback receipt.
// Astra P0/P1 reviews (for non-Claude authors) and Terra computer use retain receipt-bound native fallback. A fresh
// primary Opus 5.5 High visual critic needs no fallback envelope, never source ownership, and refuses same-author Opus.
// PreToolUse Read/screenshot: per-agent image budget, with the coordinator nearly
// image-free. PostToolUse Agent and SubagentStop: ledger with the observed model and
// release of the writer's paths; an expired hold is logged as writer-hold-expired.
// Every read-modify-write of active-writers.json runs under one session lock directory.
// CLI mode `mapper-bash` (code-mapper frontmatter hook): PreToolUse Bash limited to
// read-only search (rg, grep, ls, cat, sed -n, find without actions...), read-only git
// commands and jevgrep (`jg "<question>" <relative root>`); since 2.14.1 several of them may
// be joined by `;` or `&&` after one leading `cd <path>`, and a typecheck is no longer a mapper
// command (it runs a script of the repository; the parent or a writer runs it).
// Orchestration coach (parent PreToolUse only, plus secret requests anywhere): never denies;
// it appends one sentence of context after long read streaks, repeated solo writers and
// repeated secret requests, and logs only the kind and the count.
// CLI mode `writer-bash` (writer frontmatter hook): PreToolUse Bash denies git commands
// that change the index, refs or worktree; the coordinator owns staging and commits.
// PreToolUse T3 delegate_task (review brake, 2.9.0): only role "review" or a `Review kind:` line is checked; kind pr
// reserves the PR's next lineage Sol slot through the installed CLI and is denied on refusal or bridge error.
// Internal failures allow the call and are logged: the guard never breaks the host (the review branch denies instead).
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

// Policy paths starting with ~/ resolve against the HOME the guard runs under.
const home = (p) => (String(p).startsWith('~/') ? path.join(os.homedir(), p.slice(2)) : p);
const POLICY = JSON.parse(fs.readFileSync(new URL('./policy.json', import.meta.url), 'utf8'));
POLICY.stateDir = home(POLICY.stateDir);
POLICY.jev.cli = home(POLICY.jev.cli);
const IMAGE = /\.(png|jpe?g|webp|gif)$/i;
const SCREENSHOT_TOOL = /screenshot/i;

// Emergency switch: CLAUDE_ROSTER_GUARD=off in ~/.claude/settings.json env disables it.
if (process.env.CLAUDE_ROSTER_GUARD === 'off') process.exit(0);
const input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
const session = String(input.session_id ?? 'unknown').replace(/[^\w-]/g, '').slice(0, 64) || 'unknown';
const sessionDir = path.join(POLICY.stateDir, session);

function ledger(entry) {
  fs.mkdirSync(POLICY.stateDir, { recursive: true });
  fs.appendFileSync(path.join(POLICY.stateDir, 'ledger.jsonl'),
    `${JSON.stringify({ at: new Date().toISOString(), session, ...entry })}\n`);
}
function deny(reason, entry) {
  try { ledger({ decision: 'deny', ...entry, reason }); } catch { /* denial must survive ledger failure */ }
  process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
  process.exit(0);
}
// Coach output rides on whatever the call allows: coachNote is ready text, coachOnAllow a
// deferred update that runs only once the call is allowed (a denied launch never counts).
let coachNote = null;
let coachOnAllow = null;
function allow(context, entry) {
  if (entry) ledger({ decision: 'allow', ...entry });
  let note = coachNote;
  if (coachOnAllow) { try { note = [note, coachOnAllow()].filter(Boolean).join(' ') || null; } catch { /* the coach never changes a decision */ } }
  const text = [context, note].filter(Boolean).join(' ');
  if (text) process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse', additionalContext: text } }));
  process.exit(0);
}

const rosterList = Object.entries(POLICY.roster).filter(([, r]) => !r.retired).map(([name, r]) => `${name} (${r.model})`).join(', ');
const agentsForRoute = (route) => Object.entries(POLICY.roster).filter(([, r]) => r.route === route).map(([n]) => n);

// Packet lists: entries on the label line separated by commas and/or following "- "
// lines; the list ends at a blank line or the next "Header:" line. Each entry is one path
// token (optional backticks) with `*` inside a segment and a trailing `/**` as the only
// globs; prose is rejected, never guessed at. Absolute paths inside cwd become relative;
// outside it they stay absolute (held, but not sent to Jev, which takes repo paths only).
// "none" is an empty list except for Owned paths.
const LIST_HEADER = /^[A-Z][\w /-]*:/;
const OWNED_FORMAT = 'Owned paths must be one path per entry: `Owned paths: src/a.ts, src/b/**` or one `- path` line each (a note in parentheses after a path is ignored; say the rest in Settled decisions).';
// 2.14.1: `src/new/ (new directory)` is the path `src/new/`. Only a parenthesis after whitespace that closes the entry
// is a note, so a route group such as `app/(auth)/page.tsx` stays a path.
const withoutNotes = (text) => text.replace(/\s+\([^()\n]*\)(?=\s*(?:[,;]|$))/g, '');
function listPath(token, cwd) {
  if (!token || /[\s`[\]?{}\\]/.test(token)) return null;
  let p = token.replace(/\/\*\*$/, '');
  if (p.includes('**')) return null;
  p = p.replace(/\/+$/, '').replace(/^(\.\/)+/, '');
  if (p.split('/').slice(path.isAbsolute(p) ? 1 : 0).some((part) => !part || part === '.' || part === '..')) return null;
  if (!path.isAbsolute(p)) return p;
  const rel = path.relative(cwd, p);
  return rel === '..' || rel.startsWith('../') || path.isAbsolute(rel) ? p : rel;
}
function packetList(prompt, label, cwd) {
  const lines = String(prompt).replace(/\r\n?/g, '\n').split('\n');
  const head = new RegExp(`^\\s*(?:[-*]\\s+)?(?:\\*\\*)?${label}:(?:\\*\\*)?`);
  let at = lines.findIndex((line) => head.test(line));
  let first = at >= 0 ? lines[at].replace(head, '') : null;
  if (at < 0) {
    at = lines.findIndex((line) => line.includes(`${label}:`));
    if (at < 0) return { paths: [], rejected: [] };
    first = lines[at].slice(lines[at].indexOf(`${label}:`) + label.length + 1);
  }
  const entries = withoutNotes(first).split(/[,;]/);
  const rejected = [];
  for (const line of lines.slice(at + 1)) {
    if (!line.trim() || LIST_HEADER.test(line)) break;
    if (/^\s*- /.test(line)) entries.push(...withoutNotes(line.replace(/^\s*- /, '')).split(/[,;]/));
    else rejected.push(line.trim());
  }
  const paths = [];
  for (const entry of entries.map((e) => e.trim()).filter(Boolean)) {
    const token = entry.replace(/^`([^`]*)`$/, '$1');
    if (token === 'none') { if (label === 'Owned paths') rejected.push(entry); continue; }
    const p = listPath(token, cwd);
    if (p === null) rejected.push(entry); else if (p) paths.push(p);
  }
  return { paths: [...new Set(paths)].slice(0, 40), rejected };
}
const ownedPaths = (prompt, cwd) => packetList(prompt, 'Owned paths', cwd).paths;
const repoPaths = (paths) => paths.filter((p) => !path.isAbsolute(p));

// Active writers of this session, so parallel packets never share a path and Jev can
// judge semantic overlap. Entries end on the Agent result or on SubagentStop. A lost
// release (interrupted turn, crashed agent) must not hold a path: a foreground entry
// that never got an agent id is stale after a few minutes (the coordinator cannot
// dispatch while its foreground agents run), and a background one is stale once its
// transcript stops moving. A background dispatch (run_in_background) that never got an
// agent id has no transcript to watch: it holds until maxHours or an explicit release.
const ACTIVE = path.join(sessionDir, 'active-writers.json');
const STALE = POLICY.staleWriter ?? { foregroundMinutes: 5, idleMinutes: 30, maxHours: 2 };
function transcriptMtime(agentId) {
  if (!agentId || !input.transcript_path) return null;
  const file = path.join(path.dirname(input.transcript_path), session, 'subagents', `agent-${agentId}.jsonl`);
  try { return fs.statSync(file).mtimeMs; } catch { return null; }
}
// Null while the hold is alive, else why it expired.
function staleReason(w) {
  const now = Date.now();
  if (w.at < now - STALE.maxHours * 3600e3) return 'maxHours';
  if (!w.agentId) {
    if (w.background === true) return null;
    return w.at > now - STALE.foregroundMinutes * 60e3 ? null : 'foreground';
  }
  const moved = transcriptMtime(w.agentId) ?? w.at;
  return moved > now - STALE.idleMinutes * 60e3 ? null : 'idle';
}
// An expired hold is logged once and dropped from the saved map. Call under the lock:
// only the process that actually removes the entry logs it.
function prunedActive() {
  const all = fs.existsSync(ACTIVE) ? JSON.parse(fs.readFileSync(ACTIVE, 'utf8')) : {};
  const kept = {};
  let expired = false;
  for (const [key, w] of Object.entries(all)) {
    const reason = staleReason(w);
    if (!reason) { kept[key] = w; continue; }
    ledger({ event: 'writer-hold-expired', toolUseId: key, id: w.id ?? null, type: w.type ?? null, writeSet: w.writeSet ?? null, reason });
    expired = true;
  }
  if (expired) saveActive(kept);
  return kept;
}
// Without the lock, a reader sees the saved holds but prunes and saves nothing.
const activeWriters = () => withActiveLock(prunedActive, () => (fs.existsSync(ACTIVE) ? JSON.parse(fs.readFileSync(ACTIVE, 'utf8')) : {}));

// Session lock for active-writers.json: a directory with owner.json {pid, token}. A dead
// owner (or a missing owner.json older than 5 s) is reclaimed by rename then removal.
// After 2 s the call proceeds unlocked and logs active-lock-timeout: never stall a hook.
const LOCK = `${ACTIVE}.lock`;
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function lockIsStale() {
  try {
    const { pid } = JSON.parse(fs.readFileSync(path.join(LOCK, 'owner.json'), 'utf8'));
    try { process.kill(pid, 0); return false; } catch (e) { return e.code === 'ESRCH'; }
  } catch {
    try { return fs.statSync(LOCK).mtimeMs < Date.now() - 5000; } catch { return false; }
  }
}
// fn runs only while this process owns the lock; on timeout onTimeout runs instead
// (default: skip the update), so a delayed process never overwrites newer state.
function withActiveLock(fn, onTimeout = () => undefined) {
  const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const deadline = Date.now() + 2000;
  let held = false;
  fs.mkdirSync(sessionDir, { recursive: true });
  while (!held) {
    try {
      fs.mkdirSync(LOCK);
      fs.writeFileSync(path.join(LOCK, 'owner.json'), JSON.stringify({ pid: process.pid, token }));
      held = true;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      if (lockIsStale()) {
        const stale = `${LOCK}.stale-${token}`;
        try { fs.renameSync(LOCK, stale); fs.rmSync(stale, { recursive: true, force: true }); } catch { /* another process reclaimed it */ }
        continue;
      }
      if (Date.now() >= deadline) break;
      pause(20);
    }
  }
  if (!held) { ledger({ event: 'active-lock-timeout' }); return onTimeout(); }
  try { return fn(); } finally {
    if (held) {
      try {
        const owner = JSON.parse(fs.readFileSync(path.join(LOCK, 'owner.json'), 'utf8'));
        if (owner.token === token) fs.rmSync(LOCK, { recursive: true, force: true });
      } catch { /* lock already gone */ }
    }
  }
}

// Jev may refuse, but it must never stall the work: the same packet is refused at most
// once, and after maxRefusalsPerSession refusals Jev only advises for the rest of the
// session. mode "advisory" never refuses; "off" skips Jev entirely.
const REFUSALS = path.join(sessionDir, 'jev-refusals.json');
const refusals = () => (fs.existsSync(REFUSALS) ? JSON.parse(fs.readFileSync(REFUSALS, 'utf8')) : { count: 0, keys: [] });
function recordRefusal(key) {
  const r = refusals();
  fs.mkdirSync(sessionDir, { recursive: true });
  fs.writeFileSync(REFUSALS, JSON.stringify({ count: r.count + 1, keys: [...r.keys, key].slice(-50) }));
}
function saveActive(all) { fs.mkdirSync(sessionDir, { recursive: true }); fs.writeFileSync(ACTIVE, JSON.stringify(all)); }
const clashes = (active, owned) => [...new Set(Object.values(active).flatMap((w) => w.writeSet.flatMap((a) => owned.filter((b) => pathsOverlap(a, b)).map((b) => `${b} (held by ${w.type} "${w.id}")`))))];
const pathsOverlap = (a, b) => a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`)
  || (/[*]/.test(a) && b.startsWith(a.split('*')[0])) || (/[*]/.test(b) && a.startsWith(b.split('*')[0]));

const RISK = [['authorization', /\b(auth|rbac|permission|capabilit|role|access)/i], ['clinical-data', /\b(patient|paciente|clinical|medical)/i],
  ['destructive', /\b(delete|eliminar|archive|revoke|drop|migration)/i], ['backend-contract', /packages\/convex|mutation|validator/i],
  ['shared-surface', /components\/(shared|ui)\//i]];

// Both Jev calls together stay inside the hook timeout in settings.json, so a slow
// provider degrades to "Jev failed; roster route kept" instead of a killed hook.
function jevCli(args, timeout = POLICY.jev.timeoutMs) {
  execFileSync('node', [POLICY.jev.cli, ...args, '--json'], { encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe'] });
}

// Jev accepts only safe ids, for the atom and for every active atom.
const safeId = (text) => String(text).replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100) || 'dispatch';

async function classify(type, input, active) {
  const { prompt = '', description = '' } = input.tool_input;
  const cwd = input.cwd ?? process.cwd();
  let baseSha;
  try { baseSha = execFileSync('git', ['-C', cwd, 'rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 2000 }).trim(); }
  catch { return { status: 'skipped', why: 'cwd is not a git checkout' }; }
  const id = safeId(description || type);
  const owned = ownedPaths(prompt, cwd);
  const readSet = repoPaths([...new Set([...packetList(prompt, 'Read', cwd).paths, ...packetList(prompt, 'Context files', cwd).paths, ...owned])]).slice(0, 60);
  const objective = (prompt.match(/Objective:\s*(.+)/)?.[1] ?? description ?? type).slice(0, 600);
  const atom = { id, objective, readSet, writeSet: POLICY.roster[type].writer ? repoPaths(owned) : [], dependsOn: [], acceptanceIds: [`${id}-done`],
    riskSignals: RISK.filter(([, re]) => re.test(prompt)).map(([name]) => name),
    exactContext: prompt.slice(0, 12000) };
  const run = { runId: `claude-${session.slice(0, 40)}`, baseSha, rootModel: POLICY.jev.rootModel, phase: 'execution', verifiedAtomIds: [] };
  const dir = path.join(sessionDir, 'jev');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = `${Date.now()}-${id.slice(0, 40)}`;
  const files = Object.fromEntries(['atom', 'run', 'active', 'receipt', 'decision'].map((k) => [k, path.join(dir, `${stamp}-${k}.json`)]));
  fs.writeFileSync(files.atom, JSON.stringify(atom));
  fs.writeFileSync(files.run, JSON.stringify(run));
  fs.writeFileSync(files.active, JSON.stringify(Object.values(active).map((w) => ({ id: safeId(w.id), writeSet: repoPaths(w.writeSet ?? []) }))
    .filter((w, i, all) => all.findIndex((o) => o.id === w.id) === i)));
  try { await promisify(execFile)('node', [POLICY.jev.cli, 'classify-atom', '--atom', files.atom, '--run-context', files.run, '--active-atoms', files.active,
    '--receipt', files.receipt, '--json'], { encoding: 'utf8', timeout: POLICY.jev.timeoutMs }); }
  catch { /* the receipt records a failed classification when the CLI produced one */ }
  if (!fs.existsSync(files.receipt)) return { status: 'failed', why: 'no receipt', id, owned };
  const receipt = JSON.parse(fs.readFileSync(files.receipt, 'utf8'));
  // The parent's selection is recorded against this receipt once the guard decides.
  const record = (chosenRoute, rationale) => {
    try { jevCli(['record-route-decision', '--atom', files.atom, '--run-context', files.run, '--route-receipt', files.receipt,
      '--chosen-route', chosenRoute, '--rationale', rationale, '--receipt', files.decision], POLICY.jev.recordTimeoutMs); return files.decision; }
    catch (error) { return `record failed: ${String(error.stderr ?? error).slice(0, 120)}`; }
  };
  if (receipt.classificationStatus !== 'succeeded') return { status: 'failed', why: receipt.failureCode ?? receipt.classificationStatus, receiptFile: files.receipt, record, id, owned };
  const j = receipt.judgments ?? {};
  return { status: 'succeeded', proposed: receipt.proposedRoute, confidence: receipt.confidence, probabilities: receipt.probabilities,
    signals: { openDecision: j.has_open_decision?.noul, contextSufficient: j.context_sufficient?.noul, needsBrowser: j.needs_browser?.noul, overlap: j.semantic_overlap?.noul },
    receiptFile: files.receipt, record, id, owned };
}

// Model tier. The runtime's questions are fixed, so the guard asks Jev this one directly.
// Roles of one family (implement, plan, review) form a ladder of tiers; Jev picks the
// cheapest tier that does the packet well and the guard points to the role at that tier.
// Memory: every allowed tiered dispatch is appended to tier-memory.jsonl. One that is
// dispatched again later in the session at a higher tier (a similar objective, same
// family) counts as escalated, and Jev sees those outcomes for similar packets.
const TIERS = ['haiku55', 'sonnet', 'opus_low', 'opus_medium', 'opus_high', 'fable'];
// Memory rows written before 1.33.0 name the cheapest step haiku.
const LEGACY_TIER = { haiku: 'sonnet' };
const rank = (tier) => TIERS.indexOf(tier);
const MEMORY = path.join(POLICY.stateDir, 'tier-memory.jsonl');
const words = (text) => new Set(String(text).toLowerCase().match(/[\p{L}\p{N}_-]{3,}/gu) ?? []);
function similarity(x, y) {
  let both = 0;
  for (const w of x) if (y.has(w)) both += 1;
  return both / (x.size + y.size - both || 1);
}
function tierLadder(family) {
  const roles = Object.entries(POLICY.roster).filter(([, r]) => family && r.family === family && !r.retired);
  return [...new Set(roles.map(([, r]) => rank(r.tier)))].sort((a, b) => a - b)
    .map((t) => ({ tier: TIERS[t], roles: roles.filter(([, r]) => rank(r.tier) === t).map(([n]) => n) }));
}
function roleAt(family, tier) {
  const ladder = tierLadder(family);
  return ladder.find((step) => rank(step.tier) >= rank(tier)) ?? ladder.at(-1);
}
// Similar packets come from the same repository only, so one repository's objectives are
// never sent to Jev while dispatching in another; the per-tier counts span all of them.
function memory(family, objective, repo) {
  if (!fs.existsSync(MEMORY)) return { stats: {}, similar: [] };
  const rows = fs.readFileSync(MEMORY, 'utf8').trim().split('\n').slice(-(POLICY.tier.memoryRows ?? 2000))
    .flatMap((line) => { try { const r = JSON.parse(line); return [{ ...r, tier: LEGACY_TIER[r.tier] ?? r.tier, jevTier: LEGACY_TIER[r.jevTier] ?? r.jevTier, w: words(r.objective) }]; } catch { return []; } });
  rows.forEach((r, i) => {
    r.outcome = rows.slice(i + 1).some((s) => s.session === r.session && s.family === r.family && rank(s.tier) > rank(r.tier)
      && similarity(s.w, r.w) >= 0.5) ? 'escalated' : 'not escalated';
  });
  const stats = {};
  for (const r of rows.filter((row) => row.family === family)) {
    const s = (stats[r.tier] ??= { dispatches: 0, escalated: 0 });
    s.dispatches += 1;
    if (r.outcome === 'escalated') s.escalated += 1;
  }
  const mine = words(objective);
  const similar = rows.filter((r) => r.repo === repo).map((r) => ({ r, sim: similarity(mine, r.w) })).filter((x) => x.sim >= 0.2).sort((a, b) => b.sim - a.sim).slice(0, 6)
    .map(({ r, sim }) => ({ objective: r.objective, family: r.family, tier: r.tier, jevTier: r.jevTier, outcome: r.outcome, similarity: Number(sim.toFixed(2)) }));
  return { stats, similar };
}
function remember(role, type, tier, cwd) {
  if (!tier) return;
  fs.mkdirSync(POLICY.stateDir, { recursive: true });
  fs.appendFileSync(MEMORY, `${JSON.stringify({ at: new Date().toISOString(), session, repo: path.basename(cwd), family: role.family, role: type,
    tier: role.tier, jevTier: tier.tier ?? null, jevConfidence: tier.confidence ?? null, objective: tier.objective })}\n`);
}
// Same credential rules as the advisory CLI; the key is never logged.
function typesafeKey() {
  if (process.env.TYPESAFE_API_KEY?.trim()) return process.env.TYPESAFE_API_KEY.trim();
  const file = home(POLICY.tier.credentialFile);
  if (!fs.existsSync(file)) return null;
  let key = fs.readFileSync(file, 'utf8').match(/^\s*(?:export\s+)?TYPESAFE_API_KEY\s*=\s*([^\r\n]*)$/m)?.[1]?.trim() ?? '';
  if (/^(["']).*\1$/.test(key)) key = key.slice(1, -1).trim();
  return key || null;
}
async function askTier(role, type, prompt, description, cwd) {
  const objective = (prompt.match(/Objective:\s*(.+)/)?.[1] ?? description ?? type).slice(0, 600);
  const key = typesafeKey();
  if (!key) return { status: 'failed', why: 'no credential', objective };
  const state = { packet: { function: role.family, role: type, objective, riskSignals: RISK.filter(([, re]) => re.test(prompt)).map(([name]) => name),
    text: prompt.slice(0, 12000) }, memory: memory(role.family, objective, path.basename(cwd)) };
  const started = Date.now();
  const response = await fetch(POLICY.tier.endpoint, { method: 'POST', signal: AbortSignal.timeout(POLICY.tier.timeoutMs),
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ state, model: POLICY.tier.model, questions: { tier: POLICY.tier.question } }) });
  if (!response.ok) return { status: 'failed', why: `http ${response.status}`, objective };
  const answer = (await response.json()).answers?.tier;
  if (!TIERS.includes(answer?.choice)) return { status: 'failed', why: 'no tier answer', objective };
  return { status: 'succeeded', tier: answer.choice, confidence: answer.confidence, probabilities: answer.probabilities, objective,
    ms: Date.now() - started, memory: { stats: state.memory.stats, similar: state.memory.similar.length } };
}

// Receipt validation is fail-closed locally, independent of the hook's legacy error policy.
function fallbackReceipt(prompt, type) {
  const line = (label) => prompt.match(new RegExp(`^\\s*${label}:\\s*(\\S.*)$`, 'm'))?.[1]?.trim();
  const receiptPath = line('Codex fallback receipt');
  const originalPath = line('Codex fallback packet');
  if (!line('Codex fallback') || !path.isAbsolute(receiptPath ?? '') || !path.isAbsolute(originalPath ?? '')) throw new Error('fallback reason, absolute receipt and original packet paths required');
  const receipt = JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
  const expectedMode = type === 'browser-qa' ? 'computer-use' : 'review';
  const taskId = prompt.match(/^\s*Task-Id:\s*([a-z0-9][a-z0-9._-]{2,79})\s*$/im)?.[1]?.toLowerCase() ?? null;
  const digest = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (receipt.schemaVersion !== 2 || receipt.status !== 'fallback_required' || receipt.exitCode !== 75 || receipt.fallback?.eligible !== true) throw new Error('receipt does not authorize fallback');
  if (receipt.root !== fs.realpathSync(input.cwd ?? process.cwd()) || receipt.mode !== expectedMode || receipt.taskId !== taskId) throw new Error('receipt root, mode or Task-Id mismatch');
  if (!path.isAbsolute(receipt.packetPath ?? '') || !/^[a-f0-9]{64}$/.test(receipt.packetSha256 ?? '') || digest(receipt.packetPath) !== receipt.packetSha256 || digest(originalPath) !== receipt.packetSha256) throw new Error('snapshot or original packet hash mismatch');
  const originalTask = fs.readFileSync(originalPath, 'utf8').match(/^\s*Task-Id:\s*([a-z0-9][a-z0-9._-]{2,79})\s*$/im)?.[1]?.toLowerCase() ?? null;
  if (originalTask !== taskId || receipt.fallback.packetPath !== receipt.packetPath || receipt.fallback.packetSha256 !== receipt.packetSha256 || fs.realpathSync(receipt.fallback.receiptPath) !== fs.realpathSync(receiptPath)) throw new Error('fallback packet binding mismatch');
  if (!/^[0-9]{8}T[0-9]{9}Z-[a-f0-9]{6}$/.test(receipt.runId ?? '')) throw new Error('invalid fallback runId');
  const allowedReasons = ['quota', 'auth', 'connectivity', 'Codex binary missing', 'No local authenticated Codex profiles discovered'];
  if (!allowedReasons.includes(receipt.fallback.reason) || receipt.reason !== receipt.fallback.reason) throw new Error('invalid fallback reason');
  if (originalPath !== receipt.packetPath || receipt.fallback.receiptPath !== receiptPath) throw new Error('noncanonical fallback paths');
  const expectedPrompt = `${fs.readFileSync(receipt.packetPath, 'utf8')}\nCodex fallback: ${receipt.fallback.reason}\nCodex fallback receipt: ${receiptPath}\nCodex fallback packet: ${receipt.packetPath}\n`;
  const withoutTrailingNewlines = (text) => text.replace(/\n+$/, '');
  if (receipt.fallback.prompt !== expectedPrompt || withoutTrailingNewlines(prompt) !== withoutTrailingNewlines(expectedPrompt)) throw new Error('fallback prompt must exactly match the receipt envelope');
  const expectedRole = type === 'reviewer-medium' ? 'reviewer' : type;
  if (receipt.fallback.role !== expectedRole) throw new Error('fallback role mismatch');
  if (!Array.isArray(receipt.attempts) || !Array.isArray(receipt.accounts)) throw new Error('account attempt evidence missing');
  const allowed = expectedMode === 'computer-use' ? ['quota', 'auth', 'unavailable'] : ['quota', 'auth', 'connectivity', 'unavailable'];
  if (receipt.accounts.length > 2 || receipt.attempts.length > 2) throw new Error('two-profile recovery budget exceeded');
  if (receipt.attempts.some((attempt) => attempt.retryEligible !== true || !allowed.includes(attempt.classification))) throw new Error('attempt is not safely retryable');
  if (receipt.accounts.length && (receipt.attempts.length === 0 || (receipt.attempts.length !== receipt.accounts.length && receipt.attempts.at(-1).classification !== 'unavailable'))) throw new Error('not all accounts exhausted');
  return receipt;
}

// One `Label: value` packet line (optional list bullet or bold label), or null. Shared by delegate_task and the
// native primary reviewer so both read review packets the same way.
const packetLine = (text, label) => new RegExp(`^\\s*(?:[-*]\\s+)?(?:\\*\\*)?${label}:(?:\\*\\*)?[ \\t]*(.*?)\\s*$`, 'im').exec(String(text))?.[1] ?? null;
const authorFromPacket = (text) => packetLine(text, 'Author') ?? packetLine(text, 'Autor');
const BANNED_MODEL = /^(?:gpt-6\.2-|claude-fable-5-2$|gpt-6-luna$|gemini-3\.8-flash$|fusion(?:$|-))/i;
function modelFamily(value) {
  const lower = String(value ?? '').trim().toLowerCase();
  if (!lower) return null;
  if (/\b(?:codex|astra|sol|terra|gpt-6(?:\.\d+)?(?:-(?:astra|sol|terra))?)\b/.test(lower)) return 'codex';
  if (/\b(?:neon|gemini|antigravity|google-ai-ultra)\b/.test(lower)) return 'gemini';
  if (/\b(?:claude|opus|sonnet|haiku)\b/.test(lower)) return 'claude';
  return null;
}

// PR review reservation shared by delegate_task and the native primary reviewer: validates the PR and scope lines,
// reserves the PR's next lineage slot through the installed CLI and denies on any refusal. requestKey defaults to the
// packet hash. One reservation launches one review (2.14.2): see claimLaunch.
async function reservePrReview(text, entry, requestKey, via, launchKey) {
  const pr = packetLine(text, 'PR');
  const scope = packetLine(text, 'Review scope');
  const approval = packetLine(text, 'Review approval');
  const redesign = packetLine(text, 'Redesign');
  const criticalThread = packetLine(text, 'Critical thread');
  if (!pr || !/^[^/\s]+\/[^#\s]+#\d+$/.test(pr)) deny(`A PR review ${via} needs a \`PR: owner/repo#N\` line.`, { ...entry, blockedBy: 'review-pr' });
  if (scope !== 'full' && scope !== 'fix-diff') deny(`A PR review ${via} needs \`Review scope: full\` or \`Review scope: fix-diff\`.`, { ...entry, pr, blockedBy: 'review-scope' });
  const packetHash = crypto.createHash('sha256').update(text).digest('hex');
  const args = ['--pr', pr, '--scope', scope, '--request-key', requestKey || packetHash, '--packet-hash', packetHash,
    ...(approval ? ['--approval-id', approval] : []), ...(redesign ? ['--redesign', redesign] : []), ...(criticalThread ? ['--critical-thread', criticalThread] : [])];
  const answer = await reviewReserve(args, input.cwd);
  const reservation = answer?.reservation;
  if (answer?.ok !== true || !reservation) deny(`Review brake refused ${pr}: ${String(answer?.error ?? 'no reservation returned').slice(0, 1500)}`, { ...entry, pr, scope, blockedBy: 'review-brake' });
  const slot = `${answer.reused ? 'reused' : 'reserved'} lineage slot ${reservation.slot} (${reservation.scope}) for ${reservation.pr}, reservation ${reservation.id}`;
  const logged = { ...entry, pr, scope, reservation: reservation.id, slot: reservation.slot, reused: Boolean(answer.reused) };
  claimLaunch(reservation, launchKey, via, logged);
  return { reservation, slot, logged };
}

// Launch ownership of a reservation, in the file the Codex wrapper uses (launches/<reservationId>.json, created
// exclusively), so a slot never runs two reviewers whichever launcher took it. The same launch key (the tool call, or
// the T3 clientRequestId, which T3 answers with the same task) is a retry of one launch; any other key is a second
// reviewer on the same slot and is denied. A release ends the reservation, so the next packet gets a new one.
function claimLaunch(reservation, launchKey, via, entry) {
  if (!/^[A-Za-z0-9-]{1,80}$/.test(String(reservation.id))) throw new Error(`unusable reservation id ${JSON.stringify(reservation.id)}`);
  const dir = path.join(home(POLICY.review?.stateDir ?? '~/.development-system/private/runs/codex-review'), 'launches');
  const file = path.join(dir, `${reservation.id}.json`);
  const key = typeof launchKey === 'string' && launchKey ? launchKey : null;
  try {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(file, `${JSON.stringify({ reservationId: reservation.id, pr: reservation.pr, slot: reservation.slot, scope: reservation.scope, launcher: via, launchKey: key, status: 'claimed', at: new Date().toISOString() })}\n`, { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error?.code !== 'EEXIST') throw error;
    let existing = null;
    try { existing = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* unreadable claim: counts as another launch */ }
    if (key && existing?.launchKey === key) return;
    deny(`Review brake: reservation ${reservation.id} (slot ${reservation.slot} of ${reservation.pr}) already launched a review${existing?.at ? ` at ${existing.at}` : ''}; one reservation launches one review, so nothing was started. If that review ran, record its round (development-system review record --pr ${reservation.pr} --scope ${reservation.scope} ...). If it never ran or never answered, release the reservation (development-system review release --pr ${reservation.pr} --reservation-id ${reservation.id} --reason <why>) and send the packet again.`, { ...entry, blockedBy: 'review-launch-claimed' });
  }
}

// All P0/P1 risk reviews (diff, plan, PR, security; concrete harm + max 1 fix re-check) go to codex-review on Codex
// gpt-6.3-astra xhigh when not written by Codex/Astra (or cross-family Gemini 4 Neon High when Codex/Astra writes);
// Fable 5.2 is banned in DS 4.5.0.
const CODEX_REVIEW_LAUNCH = 'write the review packet to a file and run node ~/.codex/development-system/runtime/claude-orchestration/codex-review.mjs --packet <file> --root <repo> [--image <mock> --image <capture>] with Bash run_in_background: true. Claude Code wakes you when it exits: do not poll or sleep.';
const REVIEW_ROUTES = `P0/P1 reviews (diff, plan, PR, security; concrete harm + max 1 re-check) -> codex-review on Codex gpt-6.3-astra xhigh (or cross-family Gemini 4 Neon High when Codex/Astra writes): ${CODEX_REVIEW_LAUNCH} Native reviewer (Opus high) and reviewer-medium (Opus medium) are receipt-bound Codex fallbacks only and never degrade to the author's family (Fable 5.2 is banned in DS 4.5.0).`;

// Native primary reviewer (Fable 5.2), only for security reviews and hard reviews: fresh, read-only, with a
// `Review kind:` line from POLICY.review.primary.kinds and, unless the kind is in POLICY.review.primary.freeKinds,
// a `Review difficulty: hard: <reason>` line. Kind pr reserves the PR's lineage slot exactly like delegate_task;
// an internal error there denies. Always exits.
async function primaryReview(type, ti, prompt, entry, primary) {
  const kinds = (primary.kinds ?? []).map((k) => String(k).toLowerCase());
  const kind = packetLine(prompt, 'Review kind');
  const normalized = String(kind ?? '').toLowerCase();
  const reviewEntry = { ...entry, reviewKind: kind, jev: 'skipped', tier: null, why: 'fresh primary Fable review' };
  if (!kinds.includes(normalized)) deny(`${type} (Fable 5.2) needs a \`Review kind: ${kinds.join('|')}\` line and, unless the kind is security, \`Review difficulty: hard: <why>\` (a PR review also \`PR: owner/repo#N\` and \`Review scope: full|fix-diff\`); the only other admission is a receipt-bound "Codex fallback:" envelope.`, { ...reviewEntry, blockedBy: 'review-kind' });
  if (ti.resume !== undefined) deny(`${type} primary review requires a fresh Agent; resume is forbidden.`, { ...reviewEntry, blockedBy: 'primary-review-fresh' });
  if (/^\s*(Owned paths|Writer|Source writes):/mi.test(prompt) || ti.writer === true) deny(`${type} primary review is independent read-only review; source ownership is forbidden.`, { ...reviewEntry, blockedBy: 'primary-review-ownership' });
  // Fable only for free kinds (security) or a hard review with a stated reason; checked before any PR reservation.
  const freeKinds = (primary.freeKinds ?? ['security']).map((k) => String(k).toLowerCase());
  const difficulty = packetLine(prompt, 'Review difficulty');
  if (!freeKinds.includes(normalized) && !/^hard\s*[:\u2013\u2014-]\s*\S.{2,}$/i.test(String(difficulty ?? ''))) {
    deny(`${type} requires \`Review kind: security\`, or \`Review difficulty: hard: <why>\` (a critical finding still open, a third round or later, a shared contract or primitive, an open architectural decision); any other P0/P1 review runs on Codex gpt-6.3-astra xhigh through codex-review: ${CODEX_REVIEW_LAUNCH}`, { ...reviewEntry, difficulty, blockedBy: 'review-difficulty' });
  }
  // Any packet naming a PR takes that PR's lineage slot, whatever its kind; kind pr without a PR line is denied below.
  if (normalized !== 'pr' && packetLine(prompt, 'PR') === null) allow(null, reviewEntry);
  try {
    const { reservation, slot, logged } = await reservePrReview(prompt, reviewEntry, null, `for ${type}`, input.tool_use_id);
    allow(`Review brake: ${slot}. Record the round with development-system review record --pr ${reservation.pr} --reviewer fable --scope ${reservation.scope} ... once the reviewer answers. If Fable fails on quota or is unavailable: development-system review release --pr ${reservation.pr} --reservation-id ${reservation.id} --reason "fable-unavailable: <observed message>" and rerun the gate.`, logged);
  } catch (error) {
    // Inside the review branch an internal error denies; the global catch-and-allow is for every other call.
    deny(`Review brake error: ${String(error?.message ?? error).split('\n')[0].slice(0, 300)}`, { ...reviewEntry, blockedBy: 'review-brake-error' });
  }
}

async function agentCall() {
  const ti = input.tool_input ?? {};
  const type = ti.subagent_type ?? 'general-purpose';
  const entry = { tool: 'Agent', type, requestedModel: ti.model ?? null, description: ti.description ?? null };
  if (input.agent_id) deny('Subagents do not start agents. Return a concrete blocker or proposal to the parent instead.', entry);
  const role = POLICY.roster[type];
  // DS 4.5.0: Fable 5.2 is banned across all review and implementation dispatches.
  if (/fable/i.test(String(ti.model ?? '')) || /fable/i.test(String(role?.model ?? ''))) {
    deny('Fable 5.2 is banned in DS 4.5.0. P0/P1 reviews (diff, plan, PR, security) run on Codex gpt-6.3-astra xhigh through codex-review when not written by Codex/Astra (or independent Gemini 4 Neon High when Codex/Astra writes).', { ...entry, blockedBy: 'banned-model-fable' });
  }
  // Permit only the operator-selected pinned model on declared named roles.
  // Aliases/other Haiku versions and plugin/builtin overrides stay denied.
  if (/haiku/i.test(String(ti.model ?? '')) || /haiku/i.test(String(role?.model ?? ''))) {
    const selection = POLICY.haiku55;
    const namedRoles = ['Explore', 'code-mapper', 'docs-researcher', 'mechanical-worker', 'exact-implementer'];
    const writerRoles = ['mechanical-worker', 'exact-implementer'];
    if (!role || type.includes(':') || selection?.model !== 'claude-haiku-5-5'
      || role.model !== selection.model || (ti.model && ti.model !== selection.model)
      || !namedRoles.includes(type) || !selection.roles?.includes(type)
      || Boolean(role.writer) !== writerRoles.includes(type)) {
      deny('Haiku requires the pinned claude-haiku-5-5 model on an approved named role; aliases, other versions and plugin/builtin overrides are denied.', { ...entry, blockedBy: 'haiku55-role' });
    }
  }
  if (!role) {
    const unregisteredWriter = /^\s*(Owned paths|Writer|Source writes):/mi.test(String(ti.prompt ?? '')) || ti.writer === true;
    if (unregisteredWriter) deny(`Unregistered writer ${type}: use a named protected roster writer with exclusive ownership and writer Git hooks.`, { ...entry, blockedBy: 'unregistered-writer' });
    if (POLICY.builtinsAllowed.includes(type)) allow(null, entry);
    if (type.includes(':')) {
      // Pinned plugin readers are allowed; all declared plugin writers were denied above.
      if (POLICY.otherAgentsRequireModel.includes(ti.model)) allow(null, entry);
      deny(`Plugin agent ${type} has no pinned model. Pass model: "opus" (or "sonnet" for read-only work) or use a roster role: ${rosterList}.`, entry);
    }
    deny(`"${type}" is not a roster role; it would run on the coordinator's model and effort. Use one of: ${rosterList}. Mapping/search -> code-mapper, docs/web research -> docs-researcher, fully specified edits -> mechanical-worker or exact-implementer, general code -> implementer, one UI screen -> ui-implementer, cross-cutting code -> senior-implementer, decisions/plans -> planner, P0/P1 reviews (diff, plan, PR, security) -> codex-review on Codex gpt-6.3-astra xhigh (node ~/.codex/development-system/runtime/claude-orchestration/codex-review.mjs --packet <file> --root <repo> [--image <file>]..., Bash run_in_background: true; or independent Gemini 4 Neon High when Codex/Astra writes); computer use (dashboards, tools, the real app) -> codex-review.mjs --computer-use [--flow browser-testing|video] --packet <file> --root <repo> (Bash run_in_background: true); reviewer, reviewer-medium or browser-qa require an eligible receipt-bound fallback; visual-reviewer (Opus 5.5 High) can be fresh primary read-only pixel critique when Opus is not author.`, entry);
  }
  if (ti.model && ti.model !== role.model) {
    deny(`${type} runs on ${role.model}; do not override it with "${ti.model}". For more capability dispatch senior-implementer or planner (Opus high); for less, mechanical-worker or code-mapper (Sonnet, low effort).`, entry);
  }
  const prompt = String(ti.prompt ?? '');
  // P0/P1 risk reviews (diff, plan, PR, security) run on codex-review on Codex gpt-6.3-astra xhigh when not written
  // by Codex/Astra (or cross-family Gemini 4 Neon High when Codex/Astra writes). Fable 5.2 is banned; Claude reviewer
  // roles stay receipt-bound fallbacks only and never degrade to the author's family. These denials are not Jev refusals.
  if (POLICY.review?.engine === 'codex') {
    const launch = `${REVIEW_ROUTES} Use a Claude fallback role only when Codex fails or has no quota and the author is not in the Claude family, with a "Codex fallback: <reason>" line.`;
    const fallbackEnvelope = /^\s*Codex fallback(?: receipt| packet)?:/mi.test(prompt);
    const primary = POLICY.review.primary;
    // Primary native reviewer is only active when policy explicitly defines a non-Fable primary role.
    if (primary?.role === type && !/fable/i.test(String(primary.model ?? '')) && !role.retired && !fallbackEnvelope) await primaryReview(type, ti, prompt, entry, primary);
    if (role.retired) deny(`${type} is retired. ${launch}`, { ...entry, blockedBy: 'retired' });
    const fallbackLine = /^\s*Codex fallback:\s*\S/m.test(prompt);
    const primaryVisual = role.family === 'visual' && POLICY.primaryVisualReview?.enabled === true && POLICY.primaryVisualReview.role === type && !fallbackEnvelope;
    if (primaryVisual) {
      if (ti.resume !== undefined) deny('Primary visual review requires a fresh Agent; resume is forbidden.', { ...entry, blockedBy: 'primary-visual-fresh' });
      if (/^\s*(Owned paths|Writer|Source writes):/mi.test(prompt) || ti.writer === true) deny('Primary visual review is independent read-only critique; source ownership is forbidden.', { ...entry, blockedBy: 'primary-visual-ownership' });
      const visualAuthor = authorFromPacket(prompt);
      if (!modelFamily(visualAuthor) || modelFamily(visualAuthor) === 'claude') {
        deny(`The Opus visual reviewer requires a known non-Claude author. For Claude, dispatch independent Gemini 4 Neon High via explicit delegate_task (no silent provider switch).`, { ...entry, author: visualAuthor, blockedBy: 'primary-visual-same-author' });
      }
      allow(null, { ...entry, jev: 'skipped', why: 'fresh independent primary visual critique' });
    }
    // 4.1.0 (AF): the screen verifier is its own family, not the Terra computer-use fallback. It is admitted fresh
    // and read-only; every browser, review and visual fallback keeps its receipt.
    if (role.family === 'verify') {
      if (ti.resume !== undefined) deny(`${type} proves screen lines in a fresh context; resume is forbidden.`, { ...entry, blockedBy: 'verify-fresh' });
      if (/^\s*(Owned paths|Writer|Source writes):/mi.test(prompt) || ti.writer === true || role.sourceWrites !== false) deny(`${type} never owns source paths; send fixes to the writer.`, { ...entry, blockedBy: 'verify-ownership' });
      allow(null, { ...entry, jev: 'skipped', why: 'fresh AF screen verifier' });
    }
    const fallbackReason = prompt.match(/^\s*Codex fallback:\s*(\S.*)$/m)?.[1]?.slice(0, 300) ?? null;
    if (role.family === 'browser' && !fallbackLine) deny(`${type} is a fallback: computer use (changing dashboards or tools, testing the real app) runs on Terra 6.1 fast through node ~/.codex/development-system/runtime/claude-orchestration/codex-review.mjs --computer-use --packet <file> --root <repo> (low effort; add --flow browser-testing for real-app testing on high or --flow video for recordings on medium), with Bash run_in_background: true. Claude Code wakes you when it exits: do not poll or sleep. Use browser-qa only when Codex fails or has no quota, with a "Codex fallback: <reason>" line.`, { ...entry, blockedBy: 'codex-computer-use' });
    if (['review', 'visual'].includes(role.family) && !fallbackEnvelope) deny(`${type} is a receipt-bound fallback. ${launch}`, { ...entry, blockedBy: 'codex-review' });
    // An accepted fallback skips the Jev tier and route gate: the parent already declared why.
    if (['review', 'visual', 'browser'].includes(role.family)) {
      let receipt;
      try {
        if (ti.resume !== undefined) throw new Error('fallback requires a fresh Agent; resume is forbidden');
        const fallbackAuthor = authorFromPacket(prompt);
        if (['review', 'visual'].includes(role.family) && (!modelFamily(fallbackAuthor) || modelFamily(fallbackAuthor) === 'claude')) {
          throw new Error(`cannot degrade ${type} fallback to Claude/Opus when Author "${fallbackAuthor}" is in the Claude family; select an explicit independent cross-family provider without silent switch`);
        }
        receipt = fallbackReceipt(prompt, type);
        if (receipt.mode === 'computer-use' && receipt.browserAssignment) throw new Error('Pooled computer-use fallback has no validated ownership transfer; reconcile the assigned browser before any new operator');
        // A computer-use receipt and (2.14.2) the receipt of a PR review, which holds a lineage slot, admit one native
        // launch. Only the review may repeat, and only as the same tool call.
        const held = receipt.mode === 'computer-use' ? null : receipt.reservation;
        if (receipt.mode === 'computer-use' || held) {
          const consumeDir = path.join(POLICY.stateDir, 'native-fallback');
          const consumed = path.join(consumeDir, `${receipt.runId}.json`);
          fs.mkdirSync(consumeDir, { recursive: true });
          try {
            fs.writeFileSync(consumed, `${JSON.stringify({ runId: receipt.runId, packetSha256: receipt.packetSha256, session, receiptPath: receipt.fallback.receiptPath, toolUseId: input.tool_use_id ?? null })}\n`, { flag: 'wx' });
          } catch (error) {
            if (error?.code !== 'EEXIST') throw new Error(`cannot atomically consume ${held ? 'review' : 'computer-use'} receipt`);
            if (!held) throw new Error('computer-use receipt already consumed; reconcile before any new run');
            let first = null;
            try { first = JSON.parse(fs.readFileSync(consumed, 'utf8')); } catch { /* unreadable: counts as another launch */ }
            const label = (value) => String(value ?? '').replace(/[^\w./#-]/g, '').slice(0, 120);
            if (!input.tool_use_id || first?.toolUseId !== input.tool_use_id) throw new Error(`this receipt already launched a fallback reviewer for reservation ${label(held.id)} (slot ${label(held.slot)} of ${label(held.pr)}); one reservation launches one review, so nothing was started. If that review ran, record its round (development-system review record --pr ${label(held.pr)} ...). If it never ran or never answered, release the reservation (development-system review release --pr ${label(held.pr)} --reservation-id ${label(held.id)} --reason <why>) and run codex-review again`);
          }
        }
      }
      catch (error) { deny(`Invalid Codex fallback receipt: ${error.message}`, { ...entry, blockedBy: 'codex-fallback-receipt' }); }
      allow(null, { ...entry, codexFallback: fallbackReason, receiptRunId: receipt.runId, jev: 'skipped', tier: null, why: 'accepted receipt-bound Codex fallback' });
    }
  }
  // DS 4.5.0: Fable 5.2 is banned; any role configured with tier 'fable' is denied unconditionally.
  const denyFable = (why, logged = entry) => deny(`${type} is configured for Fable 5.2, which is banned in DS 4.5.0. ${why}Use Opus high (planner / senior-implementer) or codex-review on Codex gpt-6.3-astra xhigh instead.`, { ...logged, blockedBy: 'banned-model-fable' });
  if (role.writer) {
    // Typed syntax only: admission must not guess intent from free-form prose.
    const field = (label) => {
      const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = prompt.match(new RegExp(`^\\s*${escaped}:([^\\n]*)(?:\\n(?!\\s*[A-Za-z][A-Za-z -]*:)[^\\n]*)*`, 'm'));
      return match ? match[0].slice(match[0].indexOf(':') + 1).trim() : '';
    };
    const missing = POLICY.writerMarkers.filter((marker) => !field(marker.replace(/:$/, '')));
    if (missing.length) deny(`Writer execution contract requires non-empty ${missing.join(', ')} fields. Use the generated host packet template; Done when: <command/action> -> <expected observation>.`, { ...entry, blockedBy: 'execution-contract', missing });
    const packetRoot = field('Root');
    let canonicalRoot;
    let canonicalCwd;
    try {
      canonicalRoot = path.isAbsolute(packetRoot) && fs.statSync(packetRoot).isDirectory() ? fs.realpathSync(packetRoot) : null;
      canonicalCwd = fs.realpathSync(input.cwd ?? process.cwd());
    } catch { canonicalRoot = null; }
    if (!canonicalRoot || canonicalRoot !== canonicalCwd) deny(`Writer Root must be an existing absolute directory matching invocation cwd after realpath resolution. This session runs in ${canonicalCwd ?? 'an unreadable directory'}: write \`Root: ${canonicalCwd ?? '<that directory>'}\`. A writer for another checkout is launched from a session of that checkout.`, { ...entry, blockedBy: 'execution-contract-root' });
    if (!/^[a-fA-F0-9]{40}$/.test(field('Revision'))) deny('Writer Revision must be an exact 40-character Git SHA.', { ...entry, blockedBy: 'execution-contract-revision' });
    const done = field('Done when');
    const arrow = done.indexOf('->');
    const explicitObservation = field('Expected observation');
    if (!(arrow > 0 && done.slice(0, arrow).trim() && done.slice(arrow + 2).trim()) && !explicitObservation) deny('Writer Done when requires <command/action> -> <expected observation>, or a non-empty action with an Expected observation field.', { ...entry, blockedBy: 'execution-contract-done' });
  }
  const cwd = input.cwd ?? process.cwd();
  const active = role.writer || role.jev ? activeWriters() : {};
  const list = role.writer ? packetList(prompt, 'Owned paths', cwd) : { paths: [], rejected: [] };
  const owned = list.paths;
  if (role.writer) {
    if (list.rejected.length || !owned.length) deny(`${OWNED_FORMAT} Rejected: ${list.rejected.length ? list.rejected.slice(0, 3).join('; ') : 'an empty list'}`, { ...entry, blockedBy: 'owned-paths', rejected: list.rejected.slice(0, 3) });
    const clash = clashes(active, owned);
    if (clash.length) deny(`One writer per surface: ${clash.slice(0, 6).join('; ')}. Wait for that writer to finish, or re-scope the owned paths. (A hold whose writer stopped without a release expires once its transcript is idle ${STALE.idleMinutes} min; a background dispatch without an agent id is held until the ${STALE.maxHours} h maxHours limit or an explicit release.)`, { ...entry, clash: clash.slice(0, 6) });
  }
  // Re-read and re-check the clash under the lock, so a concurrent add is never lost.
  const register = () => {
    if (!role.writer || !input.tool_use_id) return;
    const clash = withActiveLock(() => {
      const all = prunedActive();
      const found = clashes(all, owned);
      if (found.length) return found;
      all[input.tool_use_id] = { id: (ti.description || type).slice(0, 80), type, writeSet: owned, at: Date.now(), agentId: null, background: ti.run_in_background === true };
      saveActive(all);
      return [];
    }, () => null);
    if (clash === null) deny('The guard could not lock the active-writer list within 2 s; dispatch the same packet again.', { ...entry, lock: 'timeout' });
    if (clash.length) deny(`One writer per surface: ${clash.slice(0, 6).join('; ')}. A concurrent dispatch took that path first; wait for it to finish, or re-scope the owned paths.`, { ...entry, clash: clash.slice(0, 6) });
  };
  const mode = POLICY.jev.mode ?? 'gate';
  const tiered = mode !== 'off' && tierLadder(role.family).length > 1;
  if ((!role.jev && !tiered) || mode === 'off') {
    if (role.tier === 'fable') denyFable('');
    register(); allow(null, entry);
  }
  const started = Date.now();
  const failed = (error) => ({ status: 'failed', why: String(error).slice(0, 200) });
  const [advice, tier] = await Promise.all([
    role.jev ? classify(type, input, active).catch(failed) : { status: 'skipped', why: 'no route classification for this role' },
    tiered ? askTier(role, type, prompt, ti.description, cwd).catch(failed) : null,
  ]);
  const target = tier?.status === 'succeeded' ? roleAt(role.family, tier.tier) : null;
  const jevEntry = { ...entry, jev: advice.status, jevMs: Date.now() - started, proposed: advice.proposed ?? null, chosen: role.route,
    confidence: advice.confidence ?? null, signals: advice.signals ?? null, receipt: advice.receiptFile ?? null, why: advice.why ?? null,
    tier: tier && { status: tier.status, jevTier: tier.tier ?? null, confidence: tier.confidence ?? null, probabilities: tier.probabilities ?? null,
      used: role.tier, target: target?.roles ?? null, memory: tier.memory ?? null, ms: tier.ms ?? null, why: tier.why ?? null } };
  // A re-dispatch usually keeps the objective even when the description changes.
  const objectiveKey = (prompt.match(/Objective:\s*(.+)/)?.[1] || ti.description || '').trim().toLowerCase().slice(0, 120);
  const packetKey = `packet:${objectiveKey}`;
  const past = refusals();
  // Route refusals apply to writer packets only; tier refusals to any tiered role. A packet
  // (by objective) is refused once for any reason, whichever role it is sent to next.
  const refuse = (reason, extra = {}) => {
    if (mode !== 'gate' || past.count >= (POLICY.jev.maxRefusalsPerSession ?? 3) || past.keys.includes(packetKey)) return;
    recordRefusal(packetKey);
    deny(`${reason} (Jev refuses a packet only once: dispatching it again as is proceeds.)`, { ...jevEntry, ...extra });
  };
  const retried = past.keys.includes(packetKey) ? 'dispatched again after a Jev refusal' : null;
  const tierNote = target && target.tier !== role.tier ? `Jev tier: ${tier.tier} (confidence ${tier.confidence}); ${type} runs ${role.tier}.` : null;
  const accept = (context, rationale) => {
    const decision = advice.record ? advice.record(role.route, rationale) : null;
    remember(role, type, tier, cwd);
    register();
    allow([tierNote, context].filter(Boolean).join(' ') || null, { ...jevEntry, jevDecision: decision, rationale });
  };
  const rationale = prompt.match(new RegExp(`^\\s*${POLICY.overrideMarker}\\s*(.+)`, 'm'))?.[1]?.slice(0, 300);
  if (role.tier === 'fable') {
    denyFable(target ? `Jev picks ${tier.tier} for this packet: dispatch ${target.roles.join(' or ')}. ` : '', jevEntry);
  }
  if (target && target.tier !== role.tier && role.tier !== 'fable' && tier.confidence >= POLICY.tier.minConfidence && !rationale) {
    refuse(`Jev picks ${tier.tier} for this packet (confidence ${tier.confidence}); ${type} runs ${role.tier}. Dispatch ${target.roles.join(' or ')}, or keep ${type} by adding a "${POLICY.overrideMarker} ..." line.`, { blockedBy: 'tier' });
  }
  if (!role.jev) accept(null, tier?.status === 'succeeded' ? `tier ${role.tier}, Jev tier ${tier.tier}` : `Jev tier ${tier?.status}`);
  const s = advice.signals ?? {};
  const notes = [
    role.writer && s.contextSufficient !== undefined && s.contextSufficient < 0.3 ? `Jev judges the packet's context thin (${s.contextSufficient}): if the writer reports rediscovery, add settled decisions and file:line facts.` : null,
    role.writer && s.openDecision > 0.6 ? `Jev sees an open decision (${s.openDecision}): settle it with planner before more writers.` : null,
    s.overlap > 0.5 ? `Jev sees possible semantic overlap with an active writer (${s.overlap}).` : null,
  ].filter(Boolean).join(' ') || null;
  if (advice.status !== 'succeeded') accept(null, `Jev ${advice.status} (${advice.why}); roster route kept`);
  if (role.writer && role.route !== 'sol61_high_decision' && s.openDecision > POLICY.jev.denyOpenDecisionAbove && !rationale) {
    refuse(`Jev judges this packet still holds an open decision (${s.openDecision}); ${type} executes settled work. Settle it with planner (or give it to senior-implementer), then dispatch with the decision under "Settled decisions:", or add a "${POLICY.overrideMarker} ..." line.`, { blockedBy: 'open-decision' });
  }
  if (advice.proposed === role.route) accept(notes, 'accepted Jev proposal');
  const chosenProbability = advice.probabilities?.[role.route] ?? 0;
  const hint = `Jev (advisory) proposes ${advice.proposed} (confidence ${advice.confidence}); ${type} is ${role.route} (p=${chosenProbability}).`;
  if (rationale) accept(notes, `parent override: ${rationale}`);
  if (chosenProbability >= POLICY.jev.acceptChosenRouteProbability) accept(`${hint} Kept: the chosen route is plausible. ${notes ?? ''}`.trim(), `kept ${role.route}: plausible at p=${chosenProbability}`);
  const alternatives = advice.proposed === 'root_direct' ? 'do it directly in the coordinator'
    : advice.proposed === 'blocked_dependency' ? 'resolve the blocking dependency first'
    : `dispatch ${agentsForRoute(advice.proposed).join(' or ')}`;
  if (role.writer) refuse(`${hint} Either ${alternatives}, or keep ${type} by adding a "${POLICY.overrideMarker} ..." line to the prompt.`);
  accept(`${hint} ${notes ?? ''}`.trim(), `kept ${role.route}: ${retried ?? (!role.writer ? 'Jev advises non-writer dispatches' : mode === 'gate' ? 'Jev refusal limit reached for this session' : `Jev ${mode}`)}`);
}

function imageCall() {
  const owner = input.agent_id ? String(input.agent_id).replace(/[^\w-]/g, '') : 'main';
  const kind = input.agent_id ? (input.agent_type ?? 'default') : 'main';
  const budget = POLICY.imageBudget[kind] ?? POLICY.imageBudget.default;
  const file = path.join(sessionDir, `images-${owner}.json`);
  const used = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).used : 0;
  const entry = { tool: input.tool_name, owner: kind, used, budget, target: input.tool_input?.file_path ?? null };
  if (used >= budget) {
    deny(kind === 'main'
      ? `Image budget reached for the coordinator (${budget}). Every image stays in context and is paid again on every later turn. Dispatch visual-reviewer with the image paths and act on its text findings.`
      : `Image budget reached for ${kind} (${budget}). Work from what you already saw, or report "needs visual review" so the parent dispatches a fresh visual-reviewer.`, entry);
  }
  fs.mkdirSync(sessionDir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ used: used + 1 }));
  allow(null, entry);
}

// mapper-bash: an optional leading `cd <path>`, then one or more commands joined by `;` or `&&` (2.14.1: a list of
// readers is as read-only as each reader; `echo <words>` may separate their output). Each command is a read-only search (rg/grep
// without --pre, --pre-glob or --hostname-bin; ls, wc, cat, head, tail, shasum, stat; file
// without -C; tail without -f/-F/--follow; find without -exec/-execdir/-ok/-okdir/-delete/
// -fprint*/-fls; sed only as `sed -n [-E] '<addresses>p' [file...]`), git show/log/diff/blame/status/
// rev-parse/ls-files/grep, or jevgrep (`jg --version`, or `jg "<question>"
// [relative root] [--max-source-bytes N] [--concurrency N] [--no-cache]`), optionally
// piped into head/tail/wc/sort/uniq/cut/tr/rg/grep or `sed -n`. jg subcommands (auth, doctor, skill,
// cache) and help/version words are denied even when quoted, a double-quoted question may
// not hold $, ` or \, and a cd before jg and the jg root must be plain relative paths (no
// quotes, -, ..) that resolve inside the working directory with symlinks followed.
// Filter-disabling flags, substitutions, file redirects, `||`, loops, subshells and background jobs are denied too.
const MAPPER_HELP = 'code-mapper Bash runs only read-only search (rg or grep without --pre/--pre-glob/--hostname-bin; ls, wc, cat, head, shasum, stat; tail without -f/-F/--follow; file without -C; find without -exec/-execdir/-ok/-okdir/-delete/-fprint/-fprint0/-fprintf/-fls; sed -n [-E] with one script of line, $ or /regex/ addresses and p, e.g. sed -n \'10,40p\' file), git show/log/diff/blame/status/rev-parse/ls-files/grep, or jevgrep (jg --version, or jg "<question>" [relative root] with only --max-source-bytes N, --concurrency N, --no-cache; no subcommands, and $ ` \\ only inside a single-quoted question), each optionally piped into head/tail/wc/sort/uniq/cut/tr/rg/grep or sed -n (same rules). Several such commands may be joined by `;` or `&&` after at most one leading `cd <path>`, with `echo <words>` between them to label the output. No command substitution, variables, file redirects, `||`, loops, subshells or background jobs. Use Grep, Glob and Read for everything else.';
const MAPPER_SEARCH = new Set(['rg', 'grep', 'ls', 'wc', 'cat', 'head', 'tail', 'sed', 'find', 'shasum', 'stat', 'file']);
const MAPPER_FILTERS = new Set(['head', 'tail', 'wc', 'sort', 'uniq', 'cut', 'tr', 'rg', 'grep', 'sed']);
const FIND_ACTIONS = new Set(['-exec', '-execdir', '-ok', '-okdir', '-delete', '-fprint', '-fprint0', '-fprintf', '-fls']);
// A sed -n script (allowlist): `;`-separated commands, each an optional address or comma range (line number, $ or
// /regex/), an optional !, then p. Any other command (w, r, e, s, ...) does not match.
const SED_ADDRESS = String.raw`(?:\d+|\$|/(?:\\.|[^/\\\n])*/)`;
const SED_COMMAND = String.raw`\s*(?:${SED_ADDRESS}(?:\s*,\s*${SED_ADDRESS})?\s*)?!?\s*p\s*`;
const SED_SCRIPT = new RegExp(`^${SED_COMMAND}(?:;${SED_COMMAND})*;?\\s*$`);
// Null when `sed` (shell words) is allowed, else why not: sed, then only the separate flags -n (required) and -E,
// then exactly one print-only script, then file paths (none starting with -).
function sedRefusal(step) {
  let i = 1;
  const flags = new Set();
  for (; i < step.length && step[i].startsWith('-'); i += 1) {
    if (step[i] !== '-n' && step[i] !== '-E') return `\`sed ${step[i]}\` is not allowed: only sed -n [-E] '<addresses>p' [file...].`;
    flags.add(step[i]);
  }
  if (!flags.has('-n') || i >= step.length) return 'sed runs only as `sed -n [-E] \'<addresses>p\' [file...]`.';
  if (!SED_SCRIPT.test(step[i])) return 'A sed -n script may hold only line, $ or /regex/ addresses (comma ranges, optional !) followed by p; no w, r, e, s or other commands.';
  if (step.slice(i + 1).some((w) => w.startsWith('-'))) return 'After the sed -n script only file paths are allowed.';
  return null;
}
// Options that run a program, write a file or never end: [long names, short letters] per command. getopt accepts
// any unique prefix of a long option and clusters short ones, so a word is forbidden when it abbreviates or extends
// a listed long name, or is a single-dash word that holds a listed letter. `git --text` is its own exact option.
const MAPPER_FORBIDDEN = {
  rg: [['--pre', '--hostname-bin'], ''], grep: [['--pre', '--hostname-bin'], ''], file: [['--compile'], 'C'], tail: [['--follow'], 'fF'],
  sort: [['--output', '--compress-program'], 'o'], git: [['--output', '--ext-diff', '--textconv', '--open-files-in-pager'], ''],
};
// `stop` lists short options whose argument is the rest of the word (`git grep -eTODO`): the scan ends there.
function forbiddenOption(step, [longs, shorts, stop = ''] = MAPPER_FORBIDDEN[step[0]] ?? [[], '']) {
  return step.slice(1).find((w) => {
    if (!w.startsWith('--')) {
      if (w[0] !== '-') return false;
      for (const letter of w.slice(1)) { if (stop.includes(letter)) return false; if (shorts.includes(letter)) return true; }
      return false;
    }
    const name = w.split('=')[0];
    return name.length > 2 && name !== '--text' && longs.some((long) => long.startsWith(name) || name.startsWith(long));
  });
}
// Null when a first-step search command (shell words) is read-only, else why not.
function searchRefusal(step) {
  const name = step[0];
  const option = forbiddenOption(step);
  if (option) return `\`${name} ${option}\` is not allowed (it runs a program, writes a file or never ends).`;
  if (name === 'find') { const action = step.find((w) => FIND_ACTIONS.has(w)); if (action) return `\`find ${action}\` is not allowed.`; }
  return name === 'sed' ? sedRefusal(step) : null;
}
// jevgrep for the mapper: null when allowed, else why not. Works on raw shell words
// (quotes kept) so the question must be one quoted word and the root stays a plain
// relative path inside the working directory.
const JG_OPTIONS = new Set(['--max-source-bytes', '--concurrency', '--no-cache']);
// From `jg --help`; jevgrep sees the unquoted word, so a quoted "auth" still dispatches.
const JG_RESERVED = new Set(['auth', 'doctor', 'skill', 'cache', 'help', 'version', '--help', '-h', '--version']);
// A jg directory must resolve (symlinks followed) to the working directory or inside it.
const JG_BASE = (() => { try { return fs.realpathSync(input.cwd ?? process.cwd()); } catch { return null; } })();
function jgInside(dir) {
  let real;
  try { real = fs.realpathSync(dir); } catch { return false; }
  return !!JG_BASE && (real === JG_BASE || real.startsWith(JG_BASE + path.sep));
}
function jgRefusal(step, dir = JG_BASE ?? '.') {
  const words = step.match(/(?:'[^']*'|"(?:\\.|[^"\\])*"|[^\s'"])+/g) ?? [];
  if (words.length === 2 && words[1] === '--version') return null;
  const question = words[1] ?? '';
  if (!/^("(?:\\.|[^"\\])*"|'[^']*')$/.test(question)) return `\`jg ${question}\`: jg takes one quoted question (jg "<question>" [root]); subcommands and other flags are not allowed.`;
  const text = question.slice(1, -1);
  if (question.startsWith('"') && /[$`\\]/.test(text)) return 'A double-quoted jg question must not contain $, ` or \\; use single quotes for literal text.';
  if (JG_RESERVED.has(text.trim().toLowerCase())) return `\`jg ${question}\` names a jg subcommand or help word; ask a question instead.`;
  if (!text.trim() || text.startsWith('-')) return 'The jg question must be non-empty and must not start with `-`.';
  let i = 2;
  if (words[i] !== undefined && !words[i].startsWith('-')) {
    const root = words[i];
    if (!/^[\w@%+=:,.\/-]+$/.test(root) || root.startsWith('/') || root.split('/').includes('..')) return `The jg root \`${root}\` must be a plain relative path inside the working directory (no leading / or -, no .. segment, no quotes, ~, $ or globs).`;
    if (!jgInside(path.resolve(dir, root))) return `The jg root \`${root}\` must be an existing directory that resolves inside the working directory (symlinks are followed).`;
    i += 1;
  }
  for (; i < words.length; i += 1) {
    const word = words[i];
    if (!JG_OPTIONS.has(word)) return `\`jg ${word}\` is not allowed: only --max-source-bytes N, --concurrency N and --no-cache, after the question and optional root.`;
    if (word !== '--no-cache') {
      i += 1;
      if (!/^\d+$/.test(words[i] ?? '')) return `\`jg ${word}\` takes a number.`;
    }
  }
  return null;
}
// The commands of a list: splits on unquoted `;` and `&&`. Null for an unterminated quote. What each command may be
// is decided per command, so a list is never wider than its parts.
function splitList(command) {
  const parts = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < command.length; i += 1) {
    const c = command[i];
    if (quote) {
      current += c;
      if (c === '\\' && quote === '"') { current += command[i + 1] ?? ''; i += 1; } else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; current += c; continue; }
    if (c === '\\') { current += c + (command[i + 1] ?? ''); i += 1; continue; }
    if (c === ';' || (c === '&' && command[i + 1] === '&')) { parts.push(current.trim()); current = ''; if (c === '&') i += 1; continue; }
    current += c;
  }
  if (quote) return null;
  parts.push(current.trim());
  return parts;
}
// Splits on unquoted | and &&; null for any other unquoted list, subshell, input redirect
// or background job.
function splitShell(command) {
  const segments = [];
  const separators = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < command.length; i += 1) {
    const c = command[i];
    if (quote) {
      current += c;
      if (c === '\\' && quote === '"') { current += command[i + 1] ?? ''; i += 1; } else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; current += c; continue; }
    if (c === '\\') { current += c + (command[i + 1] ?? ''); i += 1; continue; }
    if (c === '|') {
      if (command[i + 1] === '|') return null;
      segments.push(current); separators.push('|'); current = '';
      continue;
    }
    if (c === '&') {
      if (command[i + 1] === '&') { segments.push(current); separators.push('&&'); current = ''; i += 1; continue; }
      if (current.endsWith('>')) { current += c; continue; }
      return null;
    }
    if (';\n\r<()'.includes(c)) return null;
    current += c;
  }
  if (quote) return null;
  segments.push(current);
  return { segments: segments.map((s) => s.trim()), separators };
}
// Words as Bash builds them: adjacent quoted and unquoted pieces join into one word (`-ex'ec'` and `-ex\ec` are
// `-exec`). Strict mode is the mapper grammar: it returns null for what that grammar does not model, so a checked
// word can never differ from the one Bash runs: a backslash outside quotes, a `$` expansion outside single quotes,
// brace expansion, a glob that could expand into an option, and an unterminated quote.
const EXPANSION = /[\w@*#?!$({-]/;
function bashWords(text, strict) {
  const words = [];
  let current = '';
  let open = false;
  let braces = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    const next = text[i + 1] ?? '';
    if (/\s/.test(c)) { if (open) words.push(current); current = ''; open = false; braces = 0; continue; }
    open = true;
    if (c === "'") {
      const end = text.indexOf("'", i + 1);
      if (end < 0 && strict) return null;
      current += text.slice(i + 1, end < 0 ? text.length : end);
      i = end < 0 ? text.length : end;
    } else if (c === '"') {
      for (i += 1; i < text.length && text[i] !== '"'; i += 1) {
        if (text[i] === '\\' && '"\\$`\n'.includes(text[i + 1] ?? '')) { i += 1; if (text[i] === '\n') continue; }
        else if (strict && text[i] === '$' && EXPANSION.test(text[i + 1] ?? '')) return null;
        current += text[i];
      }
      if (i >= text.length && strict) return null;
    } else if (c === '\\') {
      if (strict) return null;
      if (next !== '\n') current += next;
      i += 1;
    } else {
      if (strict) {
        if (c === '$' && (EXPANSION.test(next) || next === "'" || next === '"')) return null;
        if ('*?['.includes(c) && (current === '' || current[0] === '-')) return null;
        if (c === '{') braces += 1;
        else if (c === '}') braces = Math.max(0, braces - 1);
        else if (braces > 0 && (c === ',' || (c === '.' && next === '.'))) return null;
      }
      current += c;
    }
  }
  if (open) words.push(current);
  return words;
}
const shellWords = (segment) => bashWords(segment, false);
function mapperBash() {
  if (input.tool_name && input.tool_name !== 'Bash') process.exit(0);
  const command = String(input.tool_input?.command ?? '').trim();
  const entry = { tool: 'Bash', mode: 'mapper-bash', type: input.agent_type ?? null, command: command.slice(0, 200) };
  const refuse = (why) => deny(`${why} ${MAPPER_HELP}`, entry);
  if (!command) refuse('Empty command.');
  if (/\$\(|\$\{|`/.test(command)) refuse('Command substitution is not allowed.');
  if (/[\n\r]/.test(command)) refuse('A mapper command is one line.');
  if (bashWords(command, true) === null) refuse('A backslash outside quotes, a `$` or brace expansion, a glob that starts a word or an option, and an unterminated quote are not allowed: put the word in single quotes (a glob as `./*.md`).');
  const list = splitList(command);
  if (!list) refuse('Unterminated quote.');
  if (list.length > 1 && list.at(-1) === '') list.pop();
  if (list.some((part) => !part)) refuse('Empty command in the list.');
  // One leading `cd <path>`; a cd anywhere else is not a mapper command.
  const cdMatch = list.length > 1 ? leadingCd(list[0]) : null;
  const cdPath = cdMatch ? cdMatch[1] : null;
  for (const part of cdMatch ? list.slice(1) : list) mapperCommand(part, cdPath, refuse);
  allow(null, null);
}
// The leading `cd` of a list is exactly `cd` and one path word. It is not checked as a reader, so nothing else may
// ride on it: a pipe, a redirect or a job in that segment (`cd .|x`, `cd .&>out`) makes it an ordinary command,
// which the reader checks refuse.
function leadingCd(part) {
  const parsed = splitShell(part);
  if (!parsed || parsed.segments.length !== 1) return null;
  return part.match(/^cd\s+("[^"]+"|'[^']+'|[^\s"'|&;<>()]+)$/);
}
// One command of a mapper list: a reader, optionally piped into filters. Refuses (never returns) when it is not.
function mapperCommand(text, cdPath, refuse) {
  const parsed = splitShell(text);
  if (!parsed) refuse('`||`, subshells, input redirects and background jobs are not allowed.');
  const { segments } = parsed;
  let jgDir = JG_BASE ?? '.';
  if (segments.some((s) => !s)) refuse('Empty pipeline step.');
  // Output may go to /dev/null or another descriptor, never into a file.
  const steps = segments.map((s) => s.replace(/(^|\s)\d*>>?\s*(&\d|\/dev\/null)(?=\s|$)/g, ' '));
  if (steps.some((s) => s.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, '').includes('>'))) refuse('Redirecting output into a file is not allowed.');
  const [first, ...rest] = steps.map(shellWords);
  let ok = false;
  if (first[0] === 'jg') {
    // jg reads a whole tree, so a cd before it must stay inside the working directory.
    if (cdPath !== null && !(first.length === 2 && first[1] === '--version')) {
      if (!/^[\w@%+=:,.\/-]+$/.test(cdPath) || /^[-\/~$]/.test(cdPath) || cdPath.split('/').includes('..')
        || !jgInside(path.resolve(JG_BASE ?? '.', cdPath))) {
        refuse(`\`cd ${cdPath}\` before jg must be a plain relative path that resolves inside the working directory (no quotes, backslashes, leading -, /, ~ or $, no .. segment; symlinks are followed).`);
      }
      jgDir = path.resolve(JG_BASE ?? '.', cdPath);
    }
    const why = jgRefusal(steps[0], jgDir);
    if (why) refuse(why);
    ok = true;
  } else if (first[0] === 'echo') {
    // A label between commands: its words are literal (no `$`, no substitution) and it writes to no file.
    ok = true;
  } else if (first[0] === 'git') {
    let i = 1;
    while (first[i] === '--no-pager' || first[i] === '-C') i += first[i] === '-C' ? 2 : 1;
    // `git grep -O<pager>` opens the matches in a program; -O also hides inside a short cluster.
    ok = ['show', 'log', 'diff', 'blame', 'status', 'rev-parse', 'ls-files', 'grep'].includes(first[i])
      && !forbiddenOption(first, [MAPPER_FORBIDDEN.git[0], first[i] === 'grep' ? 'O' : '', 'ef']) && !first.some((w) => w.startsWith('-O'));
  } else if (MAPPER_SEARCH.has(first[0])) {
    const why = searchRefusal(first);
    if (why) refuse(why);
    ok = true;
  }
  if (!ok) refuse(`\`${first.slice(0, 3).join(' ')}\` is not an allowed mapper command.`);
  for (const step of rest) {
    if (!MAPPER_FILTERS.has(step[0])) refuse(`Piping into \`${step[0]}\` is not allowed.`);
    const option = forbiddenOption(step);
    if (option) refuse(`\`${step[0]} ${option}\` is not allowed (it runs a program, writes a file or never ends).`);
    if (step[0] === 'sed') { const why = sedRefusal(step); if (why) refuse(why); }
    // After a pipe uniq reads stdin and `uniq INPUT OUTPUT` writes OUTPUT, so only its flags pass (allowlist): flag
    // clusters, and -f, -s, -w or their long forms with a number attached or as the next word. No operands, `-` or `--`.
    if (step[0] === 'uniq') {
      for (let i = 1; i < step.length; i += 1) {
        if (/^(-[cdDiuz]+|-[cdDiuz]*[fsw]\d+|--(count|repeated|unique|ignore-case|zero-terminated|(skip-fields|skip-chars|check-chars)=\d+))$/.test(step[i])) continue;
        if (/^(-[cdDiuz]*[fsw]|--(skip-fields|skip-chars|check-chars))$/.test(step[i]) && /^\d+$/.test(step[i + 1] ?? '')) { i += 1; continue; }
        refuse(`\`uniq ${step[i]}\` is not allowed: after a pipe uniq takes only its flags (-c, -d, -u, -i, -f N, -s N, -w N), no file operands.`);
      }
    }
  }
}

// writer-bash: every command runs except a git invocation whose subcommand can change the
// index, refs, config or worktree. Not a security boundary (`sh -c`, aliases and scripts
// get around it); it stops the habit of a writer staging or committing what the
// coordinator owns.
const WRITER_GIT_HELP = 'The coordinator owns the Git index, branches and commits: report the files you changed and the coordinator stages them. Move, copy or delete files with plain mv, cp and rm; read with git status, diff, log, show, ls-files, grep, check-ignore.';
const GIT_READ = new Set(['status', 'diff', 'log', 'show', 'blame', 'rev-parse', 'ls-files', 'grep', 'shortlog', 'describe', 'cat-file', 'ls-tree', 'merge-base',
  'check-ignore', 'check-attr', 'rev-list', 'show-ref', 'for-each-ref', 'diff-tree', 'name-rev', 'count-objects']);
const GIT_BRANCH_READ = new Set(['--show-current', '--list', '-a', '-r', '-v', '-vv']);
const GIT_CONFIG_READ = new Set(['--get', '--get-all', '--list', '-l']);
const GIT_CONFIG_FLAGS = new Set([...GIT_CONFIG_READ, '--global', '--local', '--system', '--show-origin', '--show-scope', '--name-only', '-z', '--null']);
const COMMAND_WRAPPERS = new Set(['command', 'exec', 'env', 'time', 'nohup', 'xargs']);
const SHELL_KEYWORDS = new Set(['{', '!', 'if', 'then', 'else', 'elif', 'do', 'while', 'until']);
// Splits on every unquoted command boundary (newlines, ; && || | & ( )) and at both ends
// of each $( ) and backtick substitution, also inside double quotes.
function commandPieces(command) {
  const pieces = [];
  const frames = [];
  let current = '';
  let quote = null;
  const cut = () => { pieces.push(current.trim()); current = ''; };
  for (let i = 0; i < command.length; i += 1) {
    const c = command[i];
    const next = command[i + 1];
    if (quote === "'") { current += c; if (c === "'") quote = null; continue; }
    if (c === '\\') { if (next !== '\n') current += c + (next ?? ''); i += 1; continue; }
    if (c === '$' && next === '(') { frames.push({ quote, close: ')' }); quote = null; cut(); i += 1; continue; }
    if (c === '`') {
      if (quote === null && frames.at(-1)?.close === '`') { cut(); quote = frames.pop().quote; } else { frames.push({ quote, close: '`' }); quote = null; cut(); }
      continue;
    }
    if (quote === '"') { current += c; if (c === '"') quote = null; continue; }
    if (c === "'" || c === '"') { quote = c; current += c; continue; }
    if (c === ')') { cut(); if (frames.at(-1)?.close === ')') quote = frames.pop().quote; continue; }
    if ('(;\n\r'.includes(c)) { cut(); continue; }
    if (c === '|') { cut(); if (next === '|' || next === '&') i += 1; continue; }
    if (c === '&') {
      if (next === '&') { cut(); i += 1; continue; }
      if (/[<>]$/.test(current) || next === '>') { current += c; continue; }
      cut(); continue;
    }
    current += c;
  }
  cut();
  return pieces.filter(Boolean);
}
function gitPieceAllowed(piece) {
  // Redirections are not arguments: `2>/dev/null`, or `>` followed by its target.
  const words = [];
  const raw = shellWords(piece);
  for (let i = 0; i < raw.length; i += 1) {
    if (/^(\d+|&)?(>>?|<)&?$/.test(raw[i])) { i += 1; continue; }
    if (!/^(\d+|&)?(>>?|<)/.test(raw[i])) words.push(raw[i]);
  }
  let i = 0;
  while (i < words.length) {
    if (/^[A-Za-z_]\w*=/.test(words[i]) || SHELL_KEYWORDS.has(words[i])) { i += 1; continue; }
    if (!COMMAND_WRAPPERS.has(words[i])) break;
    i += 1;
    while (words[i]?.startsWith('-')) i += 1;
  }
  if (path.basename(words[i] ?? '') !== 'git') return true;
  i += 1;
  while (i < words.length) {
    if (['-C', '-c', '--git-dir', '--work-tree'].includes(words[i])) i += 2;
    else if (['--no-pager', '--paginate', '-p', '--bare', '--literal-pathspecs'].includes(words[i]) || /^--(git-dir|work-tree)=/.test(words[i])) i += 1;
    else break;
  }
  const [sub, ...args] = words.slice(i);
  if (sub === undefined || GIT_READ.has(sub)) return true;
  if (sub === 'branch') return args.every((a) => GIT_BRANCH_READ.has(a));
  if (sub === 'remote') return !args.length || (args.length === 1 && args[0] === '-v');
  if (sub === 'config') return args.some((a) => GIT_CONFIG_READ.has(a)) && args.every((a) => !a.startsWith('-') || GIT_CONFIG_FLAGS.has(a));
  if (sub === 'stash') return ['list', 'show'].includes(args[0]);
  return false;
}
// Review brake bridge: the installed Development System CLI decides every PR review reservation. Its package root
// comes from HOME's shared-installation.json, never from PATH. Returns the CLI's JSON answer or {ok:false, error}.
async function reviewReserve(args, cwd) {
  let cli;
  try {
    const state = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.development-system/shared-installation.json'), 'utf8'));
    const root = String(state?.packageRoot ?? '');
    cli = path.join(root, 'bin/development-system.mjs');
    if (!path.isAbsolute(root) || !fs.existsSync(cli)) throw new Error(`${cli} is missing`);
  } catch (error) {
    return { ok: false, error: `review brake: no installed Development System CLI in ${path.join(os.homedir(), '.development-system/shared-installation.json')} (${String(error?.message ?? error).split('\n')[0]}); install it with development-system setup` };
  }
  try {
    const { stdout } = await promisify(execFile)(process.execPath, [cli, 'review', 'reserve', ...args, '--json'],
      { cwd: cwd && fs.existsSync(cwd) ? cwd : os.homedir(), encoding: 'utf8', timeout: 15000, maxBuffer: 4 * 1024 * 1024 });
    return JSON.parse(stdout);
  } catch (error) {
    try { const answer = JSON.parse(String(error?.stdout ?? '')); if (answer && typeof answer === 'object') return answer; } catch { /* not JSON */ }
    return { ok: false, error: `review brake: the installed CLI failed (${String(error?.message ?? error).split('\n')[0]})` };
  }
}

// PreToolUse T3 delegate_task. Only reviews are braked: role "review" or a `Review kind:` line. Enforces banned-model
// rules, cross-family independence (no degrading to the author's family), explicit provider/model/effort routing for
// P0/P1 PR reviews (Codex gpt-6.3-astra xhigh when not written by Codex/Astra; independent Gemini 4 Neon high when
// Codex/Astra writes) and pixel judges (Opus 5.5 high; independent Gemini 4 Neon high when Opus is author). Kind pr
// reserves the next lineage slot through the installed CLI and is denied on any refusal or bridge error. Every other
// delegate_task keeps today's behavior (exit 0, no output).
async function delegateCall() {
  const ti = input.tool_input ?? {};
  const task = String(ti.task ?? '');
  const kind = packetLine(task, 'Review kind');
  if (ti.role !== 'review' && kind === null) return;
  const target = ti.target && typeof ti.target === 'object' ? ti.target : {};
  const targetModel = String(target.model ?? '').trim();
  const targetProvider = String(target.providerInstanceId ?? target.provider ?? '').trim();
  const targetOptions = target.options && typeof target.options === 'object' ? target.options : {};
  const targetEffort = String(targetOptions.reasoningEffort ?? targetOptions.reasoning_effort ?? targetOptions.thought_level ?? targetOptions.effort ?? targetOptions.variant ?? '').trim().toLowerCase();
  const author = authorFromPacket(task);
  const authorFam = modelFamily(author);
  const targetFam = modelFamily(targetModel) ?? modelFamily(targetProvider);
  const entry = { tool: 'delegate_task', role: ti.role ?? null, reviewKind: kind, clientRequestId: ti.clientRequestId ?? null, targetProvider: targetProvider || null, targetModel: targetModel || null, targetEffort: targetEffort || null, author: author ?? null };
  try {
    if (!kind) deny('A review delegate_task needs a `Review kind: pr|plan|visual` line; a PR review also needs `PR: owner/repo#N` and `Review scope: full|fix-diff`.', { ...entry, blockedBy: 'review-kind' });
    const normalized = kind.toLowerCase();
    if (!['pr', 'plan', 'visual'].includes(normalized)) deny(`Review kind must be pr, plan or visual (got "${kind}").`, { ...entry, blockedBy: 'review-kind' });
    if (!authorFam || !targetModel || !targetProvider || !targetEffort) {
      deny('A review needs an identified Author and explicit provider, model and effort. Inherited targets cannot establish independence.', { ...entry, blockedBy: 'review-identity' });
    }
    if (BANNED_MODEL.test(targetModel)) {
      deny(`Target review model "${targetModel}" is banned in Development System policy. Use Codex gpt-6.3-astra xhigh (non-Codex/Astra authors) or independent Gemini 4 Neon high (Codex/Astra authors); pixel judges are ONLY Opus 5.5 high or independent Gemini 4 Neon high.`, { ...entry, blockedBy: 'banned-model' });
    }
    const isAstra = /(?:^|\/)gpt-6\.3-astra$/i.test(targetModel);
    const isNeon = /(?:^|\/)gemini-4-neon$/i.test(targetModel);
    const isOpus = /(?:^|\/)claude-opus-5-5$/i.test(targetModel);
    if (normalized === 'visual') {
      if (/^codex(?:$|-|_)/i.test(targetProvider)) {
        deny('Pixel judges require an explicit Opus or Neon provider.', { ...entry, blockedBy: 'visual-provider' });
      }
      if (!isOpus && !isNeon) {
        deny(`Pixel/visual judges are ONLY claude-opus-5-5 high (default) or independent gemini-4-neon high when Opus is author (got "${targetModel}").`, { ...entry, blockedBy: 'visual-judge-model' });
      }
      if (authorFam === 'claude' && targetFam === 'claude') {
        deny(`Same-author pixel judge denied: Author "${author}" is in the Claude family, so dispatch independent gemini-4-neon high via an explicit non-Claude provider (no silent provider switch).`, { ...entry, blockedBy: 'same-family-visual' });
      }
      if (authorFam === 'gemini' && targetFam === 'gemini') {
        deny(`Same-family pixel judge denied: Author "${author}" is in the Gemini/Neon family, so dispatch independent claude-opus-5-5 high (no silent provider switch).`, { ...entry, blockedBy: 'same-family-visual' });
      }
      if (targetModel && targetEffort && targetEffort !== 'high') {
        deny(`Pixel/visual judge "${targetModel}" requires reasoning effort high (got "${targetEffort}").`, { ...entry, blockedBy: 'visual-judge-effort' });
      }
      allow(null, entry);
    }
    if (authorFam && targetFam && authorFam === targetFam) {
      const expected = authorFam === 'codex'
        ? 'independent gemini-4-neon high through an explicit non-Codex provider'
        : 'codex / gpt-6.3-astra xhigh through the explicit codex provider';
      deny(`Same-family review denied: Author "${author}" matches reviewer family "${targetFam}". Use ${expected} (no silent provider switch, never degrade to the author's family).`, { ...entry, blockedBy: 'same-family-review' });
    }
    {
      if (!isAstra && !isNeon) {
        deny(`P0/P1 PR risk review uses codex / gpt-6.3-astra xhigh (when not written by Codex/Astra) or independent gemini-4-neon high (when Codex/Astra writes); got "${targetModel}".`, { ...entry, blockedBy: 'review-model' });
      }
      if (authorFam === 'codex' && !isNeon) {
        deny(`When Codex/Astra authored the change (Author "${author}"), P0/P1 PR review must use independent gemini-4-neon high (got "${targetModel}").`, { ...entry, blockedBy: 'review-model' });
      }
      if (authorFam && authorFam !== 'codex' && !isAstra) {
        deny(`When a non-Codex/Astra model authored the change (Author "${author}"), P0/P1 PR review must use codex / gpt-6.3-astra xhigh (got "${targetModel}").`, { ...entry, blockedBy: 'review-model' });
      }
      if (isAstra) {
        if (targetProvider && !/^codex(?:$|-|_)/i.test(targetProvider)) {
          deny(`P0/P1 PR review on gpt-6.3-astra requires an explicit codex provider (got "${targetProvider}"); no silent provider switch.`, { ...entry, blockedBy: 'review-provider' });
        }
        if (targetEffort && targetEffort !== 'xhigh') {
          deny(`P0/P1 PR review on gpt-6.3-astra requires reasoning effort xhigh (got "${targetEffort}").`, { ...entry, blockedBy: 'review-effort' });
        }
      }
      if (isNeon) {
        if (targetProvider && /^codex(?:$|-|_)/i.test(targetProvider)) {
          deny(`P0/P1 PR review on gemini-4-neon requires an explicit non-Codex provider (got "${targetProvider}"); no silent provider switch.`, { ...entry, blockedBy: 'review-provider' });
        }
        if (targetEffort && targetEffort !== 'high') {
          deny(`P0/P1 PR review on gemini-4-neon requires reasoning effort high (got "${targetEffort}").`, { ...entry, blockedBy: 'review-effort' });
        }
      }
    }
    if (normalized === 'plan') allow(null, entry);
    const requestKey = typeof ti.clientRequestId === 'string' && ti.clientRequestId.trim() ? ti.clientRequestId.trim() : null;
    const { reservation, slot, logged } = await reservePrReview(task, entry, requestKey, 'delegate_task', requestKey ?? input.tool_use_id);
    const recFlag = isNeon ? 'neon' : 'astra';
    allow(`Review brake: ${slot}. Record the round with development-system review record --pr ${reservation.pr} --reviewer ${recFlag} --autor ${authorFam === 'gemini' ? 'neon' : authorFam} --observed-model <id> --observed-effort ${isNeon ? 'high' : 'xhigh'} --scope ${reservation.scope} ... once the reviewer answers.`, logged);
  } catch (error) {
    // Inside the review branch an internal error denies; the global catch-and-allow is for every other call.
    deny(`Review brake error: ${String(error?.message ?? error).split('\n')[0].slice(0, 300)}`, { ...entry, blockedBy: 'review-brake-error' });
  }
}

// Orchestration coach: never denies, never asks the owner. Counters live in coach.json in the session directory,
// written through a temp file and a rename, never under the active-writer lock (a lost update between two
// concurrent hooks is acceptable); any error skips the coach. Read streaks and solo writers count for the parent
// session only; secret requests count anywhere. The ledger gets the kind and the count, never commands, paths or
// prompt text.
const COACH = path.join(sessionDir, 'coach.json');
const COACH_GIT_READS = new Set(['show', 'log', 'diff', 'blame', 'status', 'ls-files', 'grep', 'rev-parse']);
const COACH_READ_WORDS = new Set(['rg', 'grep', 'cat', 'head', 'tail', 'ls', 'find', 'wc', 'jg']);
function coachStepIsRead(words) {
  if (COACH_READ_WORDS.has(words[0])) return true;
  if (words[0] === 'sed') return words[1] === '-n';
  if (words[0] !== 'git') return false;
  let i = 1;
  while (words[i] === '--no-pager' || words[i] === '-C') i += words[i] === '-C' ? 2 : 1;
  return COACH_GIT_READS.has(words[i]);
}
// 'read', 'reset' or null (neutral). A Bash command counts as one read when every command of its list (`;`, `&&`)
// and every pipeline step, after an optional leading `cd <path>`, is a read; one the splitter cannot parse
// (subshells, `||`) is neutral.
function coachKind(tool) {
  if (['Read', 'Grep', 'Glob'].includes(tool)) return 'read';
  if (tool === 'Agent' || /^mcp__t3[-_]code(?:_direct)?__delegate_task$/.test(tool)) return 'reset';
  if (tool !== 'Bash') return null;
  let parts = splitList(String(input.tool_input?.command ?? '').trim());
  if (!parts) return null;
  if (parts.length > 1 && parts.at(-1) === '') parts.pop();
  if (parts.length > 1 && /^cd\s+\S+$/.test(parts[0])) parts = parts.slice(1);
  const steps = [];
  for (const part of parts) {
    const parsed = splitShell(part);
    if (!parsed) return null;
    steps.push(...parsed.segments.map(shellWords));
  }
  return steps.length && steps.every((words) => words.length && (coachStepIsRead(words) || words[0] === 'echo')) ? 'read' : null;
}
// 2.14.1, from the council's measurements of October and November 2026 (owner asks closed and verified): tasks with
// 6 to 20 helpers closed the most per minute and per dollar and past 20 they cost and took twice as much; Opus
// writers cost about three times more per closed ask without being faster; the best week opened one PR for every
// two asks and the worst almost three per ask. Hints only.
const COACH_HELPERS = 20;
const OPUS_REASON = /^\s*(?:[-*]\s+)?Opus reason:\s*\S/mi;
const coachOpusWriter = (type) => type !== 'ui-implementer' && POLICY.roster[type]?.writer === true && /opus/i.test(String(POLICY.roster[type]?.model ?? ''));
const PR_CREATE = /(?:^|[\s;&|(])gh\s+pr\s+create\b/;
function coachUpdate(change) {
  let state = {};
  try { state = JSON.parse(fs.readFileSync(COACH, 'utf8')); } catch { /* first call of the session */ }
  const counts = { reads: Number(state.reads) || 0, soloWriters: Number(state.soloWriters) || 0, secrets: Number(state.secrets) || 0,
    helpers: Number(state.helpers) || 0, prs: Number(state.prs) || 0 };
  const note = change(counts);
  fs.mkdirSync(sessionDir, { recursive: true });
  const temporary = `${COACH}.${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(counts));
  fs.renameSync(temporary, COACH);
  return note;
}
function coachEmit(kind, count, text) {
  ledger({ event: 'coach', kind, count });
  return text;
}
function coach() {
  if ((input.hook_event_name ?? 'PreToolUse') !== 'PreToolUse') return;
  const tool = String(input.tool_name ?? '');
  if (/^mcp__t3[-_]code__request_secret$/.test(tool)) {
    coachNote = coachUpdate((c) => {
      c.secrets += 1;
      return c.secrets >= 2 ? coachEmit('secrets', c.secrets, `Orchestration coach: secret request ${c.secrets} in this session. Put every remaining privileged step in one script and ask once; check with sudo -n true whether a password is still needed before asking again.`) : null;
    });
    return;
  }
  if (input.agent_id) return;
  const kind = coachKind(tool);
  if (kind === 'read') {
    coachNote = coachUpdate((c) => {
      c.reads += 1;
      return c.reads % 10 === 0 ? coachEmit('reads', c.reads, `Orchestration coach: 10 consecutive reads or searches by the parent without a mapper (${c.reads} so far). If this is one open question about unfamiliar code, send it now to Explore or code-mapper (Haiku 5.5) and work from its map; if you are reading files you already know you need, continue. This is a hint, not a block; never ask the owner about it.`) : null;
    });
  } else if (kind === 'reset') coachUpdate((c) => { c.reads = 0; return null; });
  if (tool === 'Bash' && PR_CREATE.test(String(input.tool_input?.command ?? ''))) {
    coachNote = coachUpdate((c) => {
      c.prs += 1;
      return c.prs === 3 || (c.prs > 3 && c.prs % 5 === 0) ? coachEmit('prs', c.prs, `Orchestration coach: PR ${c.prs} opened in this session. One PR per thing the owner asked: the best measured week opened one PR for every two asks, the worst almost three per ask. Open a new PR only for a different thing he asked for; a fix or a follow-up of the same thing goes as commits on its open PR. This is a hint, not a block.`) : null;
    });
  }
  // A launch counts once the guard allows it. Helpers: every Agent or delegate_task of the parent. Writers: solo when
  // no other live writer of this session holds paths (the active-writer map is only read here: no lock, no pruning).
  if (kind !== 'reset') return;
  const type = String(input.tool_input?.subagent_type ?? '');
  const writer = tool === 'Agent' && POLICY.roster[type]?.writer === true;
  const opusNote = tool === 'Agent' && coachOpusWriter(type) && !OPUS_REASON.test(String(input.tool_input?.prompt ?? ''))
    ? () => coachEmit('opus-writer', 1, `Orchestration coach: ${type} writes on Opus, which cost about three times more per closed ask and was not faster. Exact or mechanical edits go to exact-implementer or mechanical-worker (Haiku 5.5) and general bounded work to implementer (Sonnet 5.5). When the work needs Opus (open cross-cutting decisions, a shared primitive, two failed rounds with a cheaper writer), say so in a packet line \`Opus reason: <why>\`. This launch is not blocked.`)
    : () => null;
  coachOnAllow = () => {
    let others = 0;
    if (writer) {
      let active = {};
      try { active = JSON.parse(fs.readFileSync(ACTIVE, 'utf8')); } catch { /* no writer holds paths */ }
      others = Object.entries(active).filter(([key, w]) => key !== input.tool_use_id && !staleReason(w)).length;
    }
    const notes = coachUpdate((c) => {
      c.helpers += 1;
      const found = [];
      if (c.helpers === COACH_HELPERS + 1 || (c.helpers > COACH_HELPERS + 1 && (c.helpers - COACH_HELPERS - 1) % 10 === 0)) {
        found.push(coachEmit('helpers', c.helpers, `Orchestration coach: helper ${c.helpers} of this session. Measured tasks closed the most per minute and per dollar with 6 to ${COACH_HELPERS} helpers; past ${COACH_HELPERS} they cost and took twice as much per closed ask. Launch another only for a different thing the owner asked for, not for one more pass over the same thing. This is a hint, not a block.`));
      }
      if (writer) {
        c.soloWriters = others ? 0 : c.soloWriters + 1;
        if (c.soloWriters >= 2) found.push(coachEmit('solo-writer', c.soloWriters, 'Orchestration coach: second writer in a row launched alone. If other lanes with disjoint owned paths are ready, launch them in the same message; if the work is truly serial, continue.'));
      }
      return found;
    });
    return [...notes, opusNote()].filter(Boolean).join(' ') || null;
  };
}

function writerBash() {
  if (input.tool_name && input.tool_name !== 'Bash') process.exit(0);
  const command = String(input.tool_input?.command ?? '');
  const entry = { tool: 'Bash', mode: 'writer-bash', type: input.agent_type ?? null, command: command.slice(0, 200) };
  const denied = commandPieces(command).find((piece) => !gitPieceAllowed(piece));
  if (denied) deny(`${WRITER_GIT_HELP} Denied: \`${denied.slice(0, 200)}\``, entry);
  allow(null, null);
}

try {
  if (process.argv[2] === 'mapper-bash') mapperBash();
  if (process.argv[2] === 'writer-bash') writerBash();
  if (input.hook_event_name === 'PostToolUse' && input.tool_name === 'Agent') {
    const r = input.tool_response ?? {};
    ledger({ event: 'agent-result', type: input.tool_input?.subagent_type ?? null, status: r.status ?? null,
      resolvedModel: r.resolvedModel ?? null, modelsUsed: r.modelsUsed ?? null, durationMs: r.totalDurationMs ?? null,
      toolUses: r.totalToolUseCount ?? null, agentId: r.agentId ?? null });
    withActiveLock(() => {
      const all = prunedActive();
      if (input.tool_use_id && all[input.tool_use_id]) {
        if (/launch|running|async/i.test(String(r.status))) all[input.tool_use_id].agentId = r.agentId ?? null;
        else delete all[input.tool_use_id];
        saveActive(all);
      }
    });
    process.exit(0);
  }
  if (input.hook_event_name === 'SubagentStop') {
    withActiveLock(() => {
      const all = prunedActive();
      const kept = Object.fromEntries(Object.entries(all).filter(([, w]) => !w.agentId || w.agentId !== input.agent_id));
      if (Object.keys(kept).length !== Object.keys(all).length) saveActive(kept);
    });
    process.exit(0);
  }
  // Any coach failure falls through to the guard's own decision with no coach output.
  try { coach(); } catch { coachNote = null; coachOnAllow = null; }
  if (input.tool_name === 'Agent') await agentCall();
  if (/^mcp__t3[-_]code(?:_direct)?__delegate_task$/.test(String(input.tool_name ?? '')) && input.hook_event_name !== 'PostToolUse') await delegateCall();
  if ((input.tool_name === 'Read' && IMAGE.test(String(input.tool_input?.file_path ?? ''))) || SCREENSHOT_TOOL.test(String(input.tool_name ?? ''))) imageCall();
  // Every other call passes untouched; only a coach note, when one is due, becomes context.
  allow(null, null);
} catch (error) {
  try { ledger({ decision: 'guard-error', tool: input.tool_name ?? null, error: String(error).slice(0, 300) }); } catch { /* ignore */ }
  process.exit(0);
}
