---
name: large-migration
description: "Manual-only «multihilo» playbook: triggered ONLY when the owner explicitly asks for «multihilo» / «formato multihilo» or a large multi-lane campaign. Starts the coordinator, N disjoint worktree lanes (3 or as needed), and the 30-min heartbeat («pulso») with automatic shutdown and full self-cleanup. Never auto-launch on normal tasks."
---

# Formato Multihilo / Large Migration Playbook (Manual Only)

**Activation rule:** NEVER auto-launch on normal tasks. Activate **ONLY** when the owner explicitly asks for **«multihilo»**, **«formato multihilo»**, **«modo multihilo»**, or a large multi-lane campaign.

## 1. Coordinator + N disjoint worktree lanes (`carriles`)

- The parent acts as **coordinator**: owns the backlog, scope boundaries, integration/merges into `develop`, and status updates.
- Split the work into **3 (or as many as needed) parallel lanes** via `delegate_task` with `isolation: "worktree"` and strictly disjoint file ownership (zero two lanes editing the same paths).
- Each lane gets a bounded no-plan packet: root, branch, exclusive owned paths, target behavior/rule, focused checks (`typecheck`, `lint`), and done lines.

## 2. 30-minute heartbeat (`pulso` / `latido`)

- Start a `schedule_task` heartbeat every 30 minutes (`pulso`) so the coordinator automatically wakes to check stalled lanes, resume after quota/server restarts, verify results, and integrate green PRs without manual nudges.
- The `pulso` MUST auto-disable/delete itself as soon as all lanes finish or hit one of the 5 owner stops.

## 3. Burn down debt gradually (`baselines.json`) + codemods

- Record legacy violations in a baseline file (`baselines.json`) so lint blocks **new** violations while lanes burn down old debt batch by batch.
- Use deterministic AST/script codemods (`ts-morph`, `ast-grep`, Node scripts) for 5+ repetitive edits and Code Mode (`executor:execute`) to batch MCP calls.
- Group mechanical/codemod batches as `normal` PRs with one batch P0/P1 read (`development-system registro --lote`) and one batch smoke.

## 4. Single pre-production Go packet + 48h cleanup

- Gather verified gates, smoke receipts, and residual caveats into one `PAQUETE-GO.md` under `~/.development-system/private/` before asking for «sí, a producción».
- Any temporary rollout compatibility shim gets one self-deleting 48h cleanup schedule.

## 5. Mandatory full self-cleanup

Before declaring the «multihilo» run done:
1. Disable/delete the 30-min `pulso` heartbeat and any temporary scheduled task.
2. Remove every temporary worktree, scratch script, and temp file you created.
3. Stop every server, watcher, and owned MCP by PID (`hygiene --prune-orphans --owned <file>`) and run `development-system hygiene`.
