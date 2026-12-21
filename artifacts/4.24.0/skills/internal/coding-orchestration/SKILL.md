---
name: coding-orchestration
description: Choose delegation, ownership, adjudication, and verification order for non-trivial repository execution. Keep normal tasks lean; launch «multihilo» (`large-migration`) only when explicitly requested.
---

# Coding Orchestration

Optimize rápido → bien → barato: reach verified working behavior quickly, keep complexity low, and preserve authorization boundaries.

## Claude Code: AF way

In Claude Code the parent manages and does not edit product code: read `~/.claude/skills/flow-implement/references/forma-af.md` before the first `Agent` (`escritor-rapido` writes from the 11-field packet; one fresh `verificador-pantalla` proves screen lines). The sections below govern Antigravity, Codex, Pi, and shared T3 orchestration.

## Normal execution vs «multihilo» (explicit opt-in only)

- **Normal tasks stay direct and lean:** keep small or coupled edits with the parent (`Neon medium` daily, `high` architecture/critical). Delegate only for clear net benefit (`antigravity/gemini-helium` for fast mapping `low`, bounded mechanical `high`, hard bounded logic `xhigh`, multimodal video QA `medium`; `codex/gpt-6.1-terra low` for browser/CU) or cross-family independence.
- **«Multihilo» (`large-migration`) is manual-only:** NEVER auto-launch a multi-lane coordinator or 30-min heartbeat on normal tasks. ONLY when the owner explicitly says **«multihilo»** / **«formato multihilo»**, invoke `large-migration` (coordinator + 3 or as many disjoint `isolation: "worktree"` lanes as needed + 30-min `pulso` heartbeat with auto-disable and full cleanup).
- **No-plan worker packet:** every writer delegate gets root, branch/revision, exclusive owned paths, settled decisions, observable `acción -> lo que se ve` lines (or mechanical target), focused checks, and known failures. Never poll a running delegate; wait for completion wakeups.

## Pipeline order (4.24.0)

1. **Build + `shift left`:** implement + edit-time lint + types + `check-no-tests`. For critical state, concurrency, money, or retry logic, run formal model checking via `tla` (`npx tla`) before continuing. Prefer deterministic AST codemods for 5+ repetitive edits and Code Mode (`executor:execute`) when connected.
2. **Functional verification (`verificar`) BEFORE P0/P1 read:** prove every actor and break-it case from «Terminado» on the live product and fix functional bugs first so you never spend a P0/P1 read on broken code.
3. **1 fresh independent P0/P1 read + adjudication:** cross-family read-only review (`codex/gpt-6.3-astra xhigh` when Gemini/Helium/Neon/Claude writes; `gemini-4-neon high` when Codex/Astra writes). **Adjudicate before re-opening the writer:** treat each finding as a hypothesis to refute — state in one sentence what concretely goes wrong for a real user; if it does not sound harmful aloud, skip it ("a fix that did not need to happen is itself a defect"). Max 1 focused fix re-check; if a fix changes behavior, re-verify only the affected functional line.
4. **Visual critique & on-demand video:** pixel UI critique uses `design-quality` (`Opus 5.6 high` on Factory Droid or `Opus 5.5 high` on Antigravity; `Neon high` if Opus wrote). Walkthrough videos run **only when the owner asks** (`evidence-capture`: `video-check` + `gemini-helium medium` multimodal cross-review of frames + audio + inline T3 `![label](/abs/path.mp4)`).
5. **Closing Definition of Done:** `normal` PRs merge fast to `develop` without PR-by-PR blocking, but **no task closes «Ya terminé»** with unverified functional lines from «Terminado».

## Continuity & honesty

- Keep the selected parent; confirm runtime availability and quota/inclusion before delegating (no silent provider switches).
- After an interruption, recover the agreed card (`retomar --id <card>`) and reconcile uncertain writes before retrying (a timeout or screenshot is not persistence).
- For competing approaches or new models, freeze task, baseline, data, and acceptance before measuring, evaluate blind, and report real failures alongside timing (`benchmark-checklist`).
- Before finishing, clean up every server, watcher, temp worktree, finished heartbeat, and owned MCP process you started (`development-system hygiene`).

References: [host-dispatch](references/host-dispatch.md), [execution-continuity](references/execution-continuity.md), [worker-reference](worker-reference.md), [t3-native](references/t3-native.md).
