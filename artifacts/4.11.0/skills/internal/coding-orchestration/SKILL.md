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

## DS 4.8.0 multi-account routing (permanent promos, quality-first)

Use `config/agent-roster.json` (4.8.0) when delegating across accounts. Choose the best model where quality matters, and actively delegate exploration and mechanical work to fast models instead of doing everything in the parent thread:

- **Orchestrate / plan**: 1st `antigravity/gemini-4-neon` (`medium` daily; `high` only architecture or critical risk; never `low`/`xhigh`), 2nd `acpRegistry_factory_droid/gemini-4-neon` (`medium`), 3rd `acpRegistry_devin/gemini-4-neon-high` (`high`, permanent rotation).
- **Research / code-mapping**: 1st `acpRegistry_devin/swe-2-flash-medium` (`medium`, $0 permanent), 2nd `antigravity/gemini-4-hydrogen` (`medium`), 3rd `opencode/opencode-go/glm-5.3-flash` (`high`), 4th `acpRegistry_factory_droid/gemini-4-hydrogen` (`medium`).
- **Mechanical / codemods / UI tokens** (never `ultrafast`): 1st `antigravity/claude-sonnet-5-5` (`medium`), 2nd `antigravity/gemini-4-hydrogen` (`medium`), 3rd `opencode/opencode-go/glm-5.3-flash` or `opencode-go/glm-5.4` (`high`, massive batches; `minimax-m4` / `kimi-k3.1-pro` also cataloged for bounded mechanical tasks), 4th `acpRegistry_devin/swe-2-1-medium` (`medium`, `standard`, $0 permanent).
- **Logic** (0 OpenCode Go in critical logic): 1st urgent sprint `acpRegistry_devin/swe-2-1-medium` (`medium`, `ultrafast`), 2nd $0 background `acpRegistry_devin/swe-2-1-medium` (`medium`, `standard`), 3rd daily `antigravity/gemini-4-neon` (`medium`; `high` critical only), 4th bounded fast logic `antigravity/gemini-4-hydrogen` (`high`), 5th escalation/complex UI `antigravity|acpRegistry_factory_droid/claude-opus-5-5` (`medium`), 6th Codex backup `codex/gpt-6.1-terra` (`max`, `priority`).
- **Reviews (reserve Codex)**: 1st `codex/gpt-6.1-sol` (`high`, one P0/P1 pass + max 1 focused fix re-check), 2nd (when Codex writes) `antigravity|acpRegistry_factory_droid/gemini-4-neon` (`high`).
- **Visual review & blind visual judges** (ONLY visual-capable models; never Hydrogen, Terra, Fable 5.2, or OpenCode Go): `antigravity|acpRegistry_factory_droid/claude-opus-5-5` (`high`), `antigravity/gemini-4-neon` (`high`), and `codex/gpt-6.1-sol` (`high`). Never replace an approved visual direction for a numeric score.
- **Computer use**: 1st deep $0 `opencode/opencode-go/glm-5.3-flash` (`high`), 2nd fast smoke (<30s) `codex/gpt-6.1-terra` (`low`, `priority`).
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
checks. On drift, name the source and keep the mismatch visible. A newer
checkout, Executor snapshot or vendored copy cannot silently replace installed
instructions. Read scoped project skills for product decisions.

Prefer the built-in Code Mode for local reads only if it exposes that tool.
Executor batches MCP calls. Check each result even when the batch returned.
A direct host read is a separate route. Keep Kody or reusable workflows
optional until a real repetition saves time with equivalent receipts. Keep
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

When one question needs broad reading of unfamiliar code (about ten searches or
file reads), the parent sends it to one Explore or code-mapper and works from
the map. Scale parallel subagents responsibly for disjoint owned surfaces
without saturating RAM or CPU (no rigid fixed cap), and launch ready lanes
together in one message. Use bounded no-plan writer packets and actual behavior
evidence. Tiny deterministic edits stay direct.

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
