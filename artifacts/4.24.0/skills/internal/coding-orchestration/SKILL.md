---
name: coding-orchestration
description: Choose delegation, multihilo parallelism, ownership, adjudication, and verification order for non-trivial repository execution.
---

# Coding Orchestration

Optimize rápido → bien → barato: reach verified working behavior quickly, keep complexity low, and preserve authorization boundaries.

## Claude Code: AF way

In Claude Code the parent manages and does not edit product code: read `~/.claude/skills/flow-implement/references/forma-af.md` before the first `Agent` (`escritor-rapido` writes from the 11-field packet; one fresh `verificador-pantalla` proves screen lines). The sections below govern Antigravity, Codex, Pi, and shared T3 orchestration.

## Modo multihilo (default parallelism)

Do **not** wait for the owner to ask for «formato multihilo» when an ask naturally splits into **2+ independent fronts** (e.g., parallel code mapping/research, parallel benchmarks, or disjoint implementation lanes with non-overlapping paths):

- **Auto-parallelize via `delegate_task`:** use read-only delegates in parallel for scouts/audits/benchmarks, and `isolation: "worktree"` for disjoint write lanes (strictly one writer per surface, zero overlapping paths). Keep single-file or tightly coupled edits direct with the parent.
- **Boundary:** «multihilo» means parallel `delegate_task` children owned by this thread — **never** `t3_thread_launch` (top-level threads) and **never** `large-migration` scheduled heartbeats unless the owner explicitly asks for them.
- **Respect machine load:** batch 4–6 concurrent delegates cleanly; never saturate RAM/CPU or share one browser session between two drivers.
- **No-plan worker packet:** every writer delegate gets root, branch/revision, exclusive owned paths, settled decisions, observable `acción -> lo que se ve` lines (or mechanical target), focused checks, and known failures. Never poll a running delegate; wait for completion wakeups.

## Pipeline order (4.24.0)

1. **Build + `shift left`:** implement + edit-time lint + types + `check-no-tests`. For critical state, concurrency, money, or retry logic, run formal model checking via `tla` (`npx tla`) before continuing. Prefer deterministic AST codemods for 5+ repetitive file edits and Code Mode (`executor:execute`) when connected.
2. **Functional verification (`verificar`) BEFORE P0/P1 read:** prove every actor and break-it case from «Terminado» on the live product and fix functional bugs first so you never spend a P0/P1 read on broken code.
3. **1 fresh independent P0/P1 read + adjudication:** cross-family read-only review (`codex/gpt-6.3-astra xhigh` when Neon/Claude/Helium writes; `gemini-4-neon high` when Codex/Astra writes). **Adjudicate before re-opening the writer:** treat each finding as a hypothesis to refute — state in one sentence what concretely goes wrong for a real user; if it does not sound harmful aloud, skip it ("a fix that did not need to happen is itself a defect"). Max 1 focused fix re-check; if a fix changes behavior, re-verify only the affected functional line.
4. **Visual critique & on-demand video:** pixel UI critique uses `design-quality` (`Opus 5.5 high`; `Neon high` if Opus wrote). Walkthrough videos run **only when the owner asks** (`evidence-capture`: `video-check` + fast multimodal cross-review of frames + audio + inline T3 `![label](/abs/path.mp4)`).
5. **Closing Definition of Done:** `normal` PRs merge fast to `develop` without PR-by-PR blocking, but **no task closes «Ya terminé»** with unverified functional lines from «Terminado».

## Continuity & honesty

- Keep the selected parent; confirm runtime availability and quota/inclusion before delegating (no silent provider switches).
- After an interruption, recover the agreed card (`retomar --id <card>`) and reconcile uncertain writes before retrying (a timeout or screenshot is not persistence).
- For competing approaches or new models, freeze task, baseline, data, and acceptance before measuring, evaluate blind, and report real failures alongside timing (`benchmark-checklist`). Never elevate a model from public benchmarks alone.
- Before finishing, clean up every server, watcher, temp worktree, and owned MCP process you started (`development-system hygiene`).

References: [host-dispatch](references/host-dispatch.md), [execution-continuity](references/execution-continuity.md), [worker-reference](worker-reference.md), [t3-native](references/t3-native.md).
