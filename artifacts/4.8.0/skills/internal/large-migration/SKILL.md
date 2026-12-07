---
name: large-migration
description: Manual-only playbook for large multi-lane migrations (disjoint lanes, optional 30-min heartbeat, gradual debt baselines, AST codemods, single pre-prod go packet, 48h post-deploy cleanup). Never auto-launch on normal tasks; run only when the owner explicitly asks.
---

# Large Migration Playbook (Manual Only)

**Activation rule:** NEVER auto-launch this playbook on normal 1–3 PR tasks. Use it **only** when the owner explicitly asks to run a large migration or multi-lane campaign.

## 1. Split into disjoint lanes (`carriles`)

- One coordinator owns the backlog, merges into `develop`, and status updates.
- Split independent surfaces into parallel lanes in isolated worktrees with disjoint file ownership (no two lanes edit the same files).
- Keep lane packets bounded and no-plan: root, branch, owned paths, target rule/behavior, focused checks (`typecheck`, `lint`), and done lines.

## 2. Optional 30-minute heartbeat (`latido`)

- Only when lanes will run for hours or overnight, register a `schedule_task` heartbeat (every 30 minutes) to check stalled lanes, resume after quota/server restarts, and merge green PRs.
- The heartbeat MUST auto-disable itself as soon as all lanes finish or hit an owner stop.

## 3. Burn down debt gradually (`baselines.json`) + codemods

- Instead of fixing thousands of legacy violations in one PR, record current violations in a baseline file (`baselines.json`) so lint blocks **new** violations while lanes burn down old debt batch by batch.
- For repetitive transforms across 5+ files, write a deterministic AST/script codemod (`ts-morph`, `ast-grep`, or Node script) rather than editing file by file with an LLM. Use Code Mode (`executor:execute`) when connected to batch multi-step inspection calls.
- Group mechanical/codemod batches as `normal` PRs with one batch P0/P1 read (`development-system registro --lote`) and one batch smoke.

## 4. Single pre-production Go packet + 48h cleanup

- Before asking for «sí, a producción», gather every verified gate, smoke receipt, and remaining caveat into one `PAQUETE-GO.md` under `~/.development-system/private/` so the owner can decide in one read.
- When production needs temporary compatibility shims for a safe rollout window (e.g., 48 hours), register a single scheduled cleanup task to remove those shims automatically once the window closes, and have it delete itself after completion.

## 5. Mandatory full self-cleanup

Before declaring the migration done:
1. Disable/delete any heartbeat or temporary scheduled task.
2. Remove every temporary worktree, scratch script, and temp file you created.
3. Stop every server, watcher, and MCP you started by PID (or via `development-system hygiene --prune-orphans --owned <manifest.json>`) and run `development-system hygiene` to inspect remaining orphans (never signal unowned processes).
