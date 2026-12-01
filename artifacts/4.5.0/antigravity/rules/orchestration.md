---
trigger: always_on
description: "Antigravity orchestration (DS 4.5.0): measured T3 writers admitted, multi-account routing, cross-family reads, roster-audit."
---

# Antigravity host orchestration (generated from config/agent-roster.json)

Shared page: `~/.gemini/config/AGENTS.md`. Applies in Antigravity (`gemini-4-neon` `medium` daily; `high` architecture/critical only; never `low`/`xhigh`).

## Measured writers and routing (4.5.0)

1. Follow `in-your-own-words`, `memo-editorial`, 4 defences (lint, types, 1 P0/P1 read, `verificar`), `listo`, `tarjeta`, 5 stops.
2. **Measured T3 writers admitted (`t3.sourceWritersAdmitted: true`)** in isolated worktree: `antigravity/claude-sonnet-5-5`, `antigravity/gemini-4-hydrogen`, `antigravity/gemini-4-neon`, `opencode/opencode-go/glm-5.3-flash`, `acpRegistry_devin/swe-2-1-medium`. Read-only `research`/`explore` subagents never write source.
3. **Role/effort routing & Dec 4/8/18 transitions**:
   - **Orchestrate/plan**: `antigravity/gemini-4-neon` `medium` (`high` critical) -> `acpRegistry_factory_droid/gemini-4-neon` `medium` -> `acpRegistry_devin/gemini-4-neon-high` (to Dec 18).
   - **Research**: `devin/swe-2-flash-medium` ($0 to Dec 4) -> `antigravity/gemini-4-hydrogen` `medium` (1st post-Dec 4) -> `opencode-go/glm-5.3-flash` `high` -> `factory/gemini-4-hydrogen` `medium`.
   - **Mechanical** (never `ultrafast`): `antigravity/claude-sonnet-5-5` `medium` -> `antigravity/gemini-4-hydrogen` `medium` -> `opencode-go/glm-5.3-flash` `high` -> `devin/swe-2-1-medium` `standard` ($0 to Dec 8).
   - **Logic** (0 OpenCode Go): `devin/swe-2-1-medium` (`ultrafast` <=Dec 18; `standard` $0 <=Dec 8) -> `antigravity/gemini-4-neon` `medium` (`high` critical; daily post-Dec 18) -> `antigravity/gemini-4-hydrogen` `high` -> `antigravity|factory/claude-opus-5-5` `medium` -> `codex/gpt-6.1-terra` `max`/`priority`.
   - **Reviews/Visual/CU**: P0/P1 `codex/gpt-6.1-sol` `high` (`antigravity|factory/gemini-4-neon` `high` if Codex writes). Visual: `antigravity|factory/claude-opus-5-5` `high` -> `antigravity/gemini-4-neon` `high`. CU: `opencode-go/glm-5.3-flash` `high` / `codex/gpt-6.1-terra` `low`/`priority`.
4. **Banned**: `gpt-6.2-sol`, `gpt-6.2-astra`, `claude-fable-5-2`, `gpt-6-luna`, `gemini-3.8-flash`, Fusion. Audit: `development-system roster-audit`.
5. Never merge PRs via MCP: run `development-system listo` and merge via `gh pr merge --match-head-commit <sha>`.
