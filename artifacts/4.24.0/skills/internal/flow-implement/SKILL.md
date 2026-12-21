---
name: flow-implement
description: Implement a requested software change through live functional verification, 1-pass P0/P1 review with adjudication, corrections, and its authorized delivery endpoint.
---

# Implement a Change

In Claude Code, read [forma-af.md](references/forma-af.md) before the first `Agent`. Elsewhere, follow this flow and `coding-orchestration`.

## 1. Frame & decompose

For non-trivial work, align on the goal and «Terminado» (explicit `in-your-own-words` pauses for owner GO; settled asks proceed directly). Keep normal tasks lean and direct; invoke `large-migration` (coordinator + N disjoint worktree lanes + 30-min `pulso` heartbeat) **only** when the owner explicitly asks for «multihilo» / «formato multihilo».

## 2. Build & preserve state owners

Execute the repository's canonical architecture (never migrate a product to match a skill example). Preserve state owners and transitions (drafts, filters, selection, focus, dismissal, permissions). For critical state, concurrency, payments, or retries, check invariants with `tla` (`npx tla`) before live QA.

For visual refinements or redesigns ("subir la montaña"):
- Recover approved assets/direction via `design-direction` before editing; fix shared primitives before callers.
- Use `emil-design-eng` for motion/gestures/interruption/feel and Impeccable CLI checks for generic patterns/consistency; never stack two design interviews or overwrite an approved direction.
- Walk both cold entry and repeat visit; record jumps, focus, loading, error, and recovery.

## 3. Verify BEFORE P0/P1 read

1. Run local fast gates (lint, types, `check-no-tests`) and `verificar` across every derived actor and break-it case from «Terminado» on the live running product. Fix functional defects here.
2. Run **1 fresh independent P0/P1 read** (`flow-code-review`) on the working diff. Adjudicate every finding before editing; re-verify only affected functional lines if a fix touches behavior.
3. For visual acceptance use `design-quality`. Record a walkthrough video **only if the owner asked** (`evidence-capture`: `video-check` + multimodal cross-review + inline T3 embed).

## 4. Integrate, clean up & close

- Update `docs/architecture/primitives.json` in the same PR when a primitive changes. One PR per ask (follow-ups commit to the open PR).
- Run `development-system listo <owner/repo#n>` before merging to `develop` (never merge via MCP; use `gh pr merge --match-head-commit <sha>`). Normal PRs merge fast to `develop`; **never say «Ya terminé»** with unverified functional lines from «Terminado».
- Stop every server, watcher, browser tab, temp worktree, and owned MCP you started; record session paper cuts with `development-system friction add` and confirmed repeat mistakes via `correct` («shift left»).
- Close using the global «How to close» format (and [completion-report.md](references/completion-report.md) if a standalone report was requested).
