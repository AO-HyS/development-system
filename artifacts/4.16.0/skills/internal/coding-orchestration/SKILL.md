---
name: coding-orchestration
description: Choose delegation, ownership, and verification for non-trivial repository execution.
---

# Coding orchestration

Optimize rápido → bien → barato: reach the complete usable result quickly,
correct it with focused evidence, and keep measured cost and complexity low.
Preserve behavior, data boundaries and authorization.

## Claude Code: the AF way

In Claude Code the parent of a product ask manages and does not write product
code: it follows `~/.claude/skills/flow-implement/references/forma-af.md`,
read before the first `Agent`. `escritor-rapido` writes from the guard's typed
packet, one short line per field (files, decision and lines go in `Actions`,
lint/type commands in `Checks`); corrections go to the same writer by `SendMessage`; one fresh
`verificador-pantalla` proves the screen lines. No `Explore` or other model's
read inside the run; the integration read, `listo` and the close stay. The
sections below are the Codex path and stay as they were.

## After GO · Pi + T3

Keep the selected parent (including Astra). Decide internally. Prefer direct
execution for a known path, shared state, or tasks shorter than briefing,
queueing, integration and corrections. For uncertain tradeoffs use
`development-system ruta` with observed times. It proposes, never dispatches.
Record the choice and reason in the card for substantial work; update after a
failure, quota change or handoff. At the next comparable case, consult
`aprender --repo owner/repo`. Record a fix and the observed blocked, valid or
failed case with `tarjeta contraste`. Keep missing evidence open. Report the
actual result, not the existence of a rule.

After an interruption, recover the agreed outcome and last confirmed effect
first. Check for the effect before repeating any write. A received request,
a timeout, an accepted queue item or a screenshot cannot establish persistence.
If the result is unknown, reconcile or preserve the uncertainty and keep
working on independent items. Do not route this decision back to the owner.

When available in T3, use the existing `T3CODE_THREAD_ID` for `--hilo`.
Never make the owner find a thread ID. With `development-system retomar`
use the card ID and, for a previous run, `--ejecucion <number>`. A live
turn has no final usage yet. Each receipt covers just the parent agent.
Do not add overlapping durations, count cached input twice or call a catalog
estimate a charge. Reuse the existing delivery record. Keep raw session
records private. No per-turn form, additional approval or scheduled process.

- Map unfamiliar code with Hydrogen Low in Antigravity. For a read-only
  trace involving permissions, money or recovery, use Neon Low there
  (`ruta --tarea explorar --riesgo`). Cite the file, decisive condition
  and the failure path. Escalate gaps before editing.
- One obvious edit stays with the current session. Prefer a codemod for a
  uniform change. Give separate mechanical edits to OpenCode Go GLM-5.3-Flash
  High when faster end to end. Keep an independent writer on each surface,
  Neon Medium for daily logic, High for critical work. Track handoff cost.
  A fast writer or explorer never accepts the result.
- Devin is temporary. Owner reports 18 and 30 Dec 2026, accounts unmapped.
  Before the first expiry consider included standard work only with current
  account evidence. From then require specific renewal or verified remaining
  entitlement. Never move an interrupted request or assume a free tier.
- The Google AI Ultra pilot for Gemini 4 in Pi and OpenCode has a monthly
  allowance separate from Antigravity. Check the actual account before use,
  revalidate the pilot from 9 Jan 2027 UTC and never infer two allowances
  from two clients. No automatic switch to paid API keys.
- Record start → accepted outcome, waits, integration, failures, owner nudges
  and attributable spend. Unknown is not zero. A fresh risk read is independent
  of the speed decision. Check host restrictions and permissions first.
- **Risk review**: identify the actual author family, even inside Pi. Codex
  or Astra writing gets Gemini 4 Neon High. Neon or Claude writing gets
  Codex Astra 6.3 xhigh. Require concrete harm, a trigger and the smallest
  live case that could expose it. Leave out nitpicks. One P0/P1 read and at most one focused fix re-check, each
  read-only in a fresh context. In T3 use a new delegate for each, without a
  new top-level thread. Respect the chosen route. Pi with
  `google-ai-ultra/gemini-4-neon` high is an option when authorized and
  confirmed. Never grant a fallback or assume billing from a model name.
- **Visual review.** Use `design-quality` and an independent Opus 5.5 High
  with observed vision. Use Neon High when Opus made the UI. For a requested
  blind comparison use the same source pixels, reference, state, viewport
  and user task, withholding the author and other judgments. Record verified
  misses and false alarms against those criteria. Preserve approved direction.
  For every visual delivery use `evidence-capture` during verification.
- **Computer use**: distinguish navigation (Terra low or Go GLM high) from
  visual review. Use the authorized browser. Compare time to a correct
  result, including missed defects and recovery, before spend.
- **Banned**: `gpt-6.2-sol`, `gpt-6.2-astra`, `claude-fable-5-2`, `gpt-6-luna`, `gemini-3.8-flash`, `Fusion`. Audit compliance with `development-system roster-audit --days 7 --json`.

## Codemods and Code Mode across hosts

- **Deterministic AST codemods:** when a change repeats the same structural edit across 5+ files (renames, imports, lint-rule migrations, token swaps), write and run a small deterministic script or AST codemod (`ts-morph`, `ast-grep`, or Node script) instead of editing files one by one with an LLM. Verify the diff with typecheck and lint, then remove temporary scripts before closing.
- **Code Mode (`executor:execute`):** Check native tools and file access separately on each host. Batch connected tools whenever the `executor` MCP is connected (`mcp_config.json` / `opencode.json`). Batch multi-step read/inspect tool calls into one `executor:execute` script instead of chaining many single tool calls. If `executor` is absent in a host, report the gap honestly and fall back to normal bounded scripts without blocking.
- **Large migrations:** normal work (1–3 PRs) stays in one thread without lanes or heartbeats. Multi-lane coordinators and 30-minute heartbeats live in `large-migration` and are launched **only** when the owner explicitly asks.

## Resolve competing instructions once

Keep the selected T3 parent. For a new host, a disputed load or conflicting
copies, use `development-system contexto --repo . --hilo <id>` on the host
with local T3 history. The installed DS catalog owns shared procedures. Read
one matching copy. Repository rules own local behavior, identity and pinned
checks. On drift, name the source and keep the mismatch visible. Only in the
trusted DS checkout, where AGENTS.md selects its own workflow, resolve the
needed guide with `./bin/development-system contexto --guia <name>` from
that root. Read the returned file by absolute path. This does not install
it or weaken any safeguard. An Executor snapshot or vendored copy cannot
silently replace installed instructions. Read scoped project skills for
product decisions.

Prefer the built-in Code Mode for local reads only if it exposes that tool.
Executor batches MCP calls. Check each result even when the batch returned.
A direct host read is a separate route. `contexto` fingerprints Pi's local
guard without running it. A pre-tool event cannot establish a post-edit
check. When the host has no post-edit receipt, run the project's
edited-file lint for the touched files and use its pinned design CLI on UI
changes. Keep the actual diagnostics. A design scan does not judge the result.
Keep Kody or reusable workflows optional until a real repetition saves time
with equivalent receipts. Keep
read-only and effectful steps separate. Never retry an uncertain write.

For competing approaches, freeze task, baseline, data, effort, price basis
and acceptance before opening outputs. Isolate users and backend state. Keep
failures, intervention count and total elapsed time including handoffs. Use
an independent blind read. Compare the exact checks agreed before the run
with commands in the receipts. A green subset with a missing architecture
gate is incomplete. Record the omission before ranking. Compare repeated
matched work manually, without automated evals. One fast run does not change
routing. Missing spend is unknown.

## Coordinate the full feature

Send broad exploration to one mapper only when it unblocks work faster
or brings needed expertise. Start ready independent lanes together when
capacity permits, with bounded no-plan packets and behavior evidence. Keep
small edits direct. Do not launch a migration or a new top-level thread on
your own.

Prefer larger mechanical/codemod batches as `normal` with one batch read
(`development-system registro --lote`) and one batch deploy/smoke instead of
many tiny PRs. Run TLC model checking conditionally—only when `.tla`/`.cfg` or
critical concurrency, retry, or state-machine logic changes, never on routine
PRs. Limit independent review to at most one P0/P1 pass (no review-fix loops;
repeated mistakes become lint or type rules via `correct`).

## Resolve the run

The model selected when the conversation starts remains the orchestrator. It
chooses workers within the user's provider, quota and capability limits and
integrates their results. A restricted family stays restricted for every
descendant; report a missing browser or vision capability instead of
substituting a different family.

The method is model-agnostic. Preserve the acceptance standard when capability
or availability changes: reduce packet size and simultaneous decisions, supply
concrete examples and observable checkpoints, then correct from the returned
evidence. A model label never proves capability or acceptance. If an essential
capability is unavailable, retain the gap and continue independent work; do not
silently substitute a provider or promise equivalent results from every model.

## Execute with useful ownership

The parent owns decomposition, architecture, integration, conflicts,
verification, findings and the terminal state. Execute the repository's
local canonical recipe; a skill does not migrate a product's form or other
domain architecture to match its own examples.

Use deterministic tools directly and batch independent reads. Keep one writer
per surface. Parallel workers are allowed only for disjoint paths with no
shared dependency sequence. Start them from the same brief and receive
completion events. Do not send repeated unchanged status requests or
poll a worker when no new event or observation exists. Reuse a worker for a
focused correction while it owns the same surface; verify termination before
transferring ownership.

Every worker packet is a no-plan contract (no separate plan document): it
includes the exact root and branch or revision, owned paths/surface, settled
decisions, observable `acción -> lo que se ve` lines or mechanical target,
relevant references, constraints, focused checks and known failures when
resuming. Workers preserve unrelated edits and return changed paths, commands,
results and remaining gaps. A clean diff, first implementation or passing lint
does not close unverified behavior.

Before finishing, clean up **everything** you spawned: stop every server,
watcher, and MCP you started by PID (or via `development-system hygiene --prune-orphans --owned <manifest.json>`),
close every opened browser tab/session, remove temporary directories, scripts
and worktrees you created, disable finished scheduled heartbeats, and run
`development-system hygiene` for read-only orphan diagnostics (never signal unowned processes).

## Automated tests and evidence

No automated tests anywhere: do not create, run or restore them; delete them
when found (`check-no-tests` and the guard enforce this). Every task includes
real verification without being asked: computer use, browser, and the
repository's verification CLI and feature map. Report passed / failed / not
reached with evidence.

## UI acceptance and evidence

For visible work, resolve fixture identity, role, organization and useful
entities once before the main pass. Give a neutral browser executor exact
action inputs and the values to record; the parent retains the acceptance
rubric and judges the resulting values. Use the authorized browser mechanism
and one driver per session.

A screenshot or copied file proves neither live harness influence nor product
acceptance. Backend-only work does not need a visual workflow.

## Finish

Continue through implementation, focused checks, corrections and the
authorized endpoint. Separate source, local runtime, PR, Preview, production
and acceptance. Report the candidate, actual observed model/tool identity,
changed paths, checks, evidence references and remaining gaps. If blocked,
name the concrete dependency and finish independent work; a timeout or missing
receipt cannot become a passing result. Close in the format of the installed
instructions («How to close»).

For host-specific CLI dispatch, read [host-dispatch](references/host-dispatch.md).
For interruption or ownership recovery, read
[execution-continuity](references/execution-continuity.md). T3 packet details
are in [worker-reference](worker-reference.md); T3 cross-provider dispatch and
browser capability checks are in [t3-native](references/t3-native.md).
