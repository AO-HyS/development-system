---
trigger: always_on
description: "Antigravity orchestration (DS 4.20.0): plain-voice middle ground, fast delegation, codemods/Code Mode, two-lane browser, visual judges, self-cleanup."
---

# Antigravity host orchestration (generated from config/agent-roster.json)

Shared page: `~/.gemini/config/AGENTS.md`. Applies in Antigravity (`gemini-4-neon` `medium` daily; `high` architecture/critical only; `low` only for bounded read-only tracing, never `xhigh`).

## Voice and clarity (middle ground)

- Include every fact needed to decide, in short 2-3 line blocks and plain owner language: zero jargon soup, zero repetition, zero filler, no prose tables.
- Use `html_preview` + `html_render` only when numbers, lists, or comparisons read faster visually than as text.

## Routing, delegation, and tools (4.20.0 — quality first)

1. Follow `in-your-own-words`, `memo-editorial`, 4 defences (lint, types, 1 P0/P1 read + max 1 fix re-check, `verificar`), `listo`, 5 stops. One repo and bounded goal per thread.
2. Delegate only for net benefit or independence. Confirm quota and inclusion; never switch providers automatically. Hydrogen low maps code. Neon low traces risky paths. Terra low drives browser/CU (T3 preview local; Browse MCP external). Go GLM Flash high handles separate mechanical edits. Devin is temporary (18/30 Dec 2026), not a fallback.
3. **Codemods & Code Mode**: prefer deterministic AST/script codemods for repetitive multi-file edits, and use `executor:execute` (Code Mode, wired in `mcp_config.json`) to batch multi-step MCP/tool calls.
4. **Logic & Reviews**: logic uses `antigravity/gemini-4-neon`, `gemini-4-hydrogen` (`high`), `opus-5-5` (`medium`), or `codex/gpt-6.1-terra` (0 OpenCode Go in critical logic). P0/P1 reads (concrete harm, + max 1 re-check): `codex/gpt-6.3-astra` `xhigh` (`neon` `high` if Codex/Astra writes). **Pixel judges**: ONLY `opus-5-5` `high` (independent `neon` `high` if Opus writes); never change an approved direction for a score.
5. **Large migrations**: NEVER auto-launch multi-lane/heartbeat coordinators; invoke `large-migration` only when asked.
6. **Self-cleanup**: stop own servers/watchers/MCPs by PID (`hygiene --prune-orphans --owned <file>`), remove own temp/worktrees, disable finished heartbeats, run `hygiene` (never kill unowned MCPs).
7. **Banned**: `gpt-6.2-*`, `claude-fable-5-2`, `gpt-6-luna`, `gemini-3.8-flash`, Fusion. Never merge via MCP: run `development-system listo` + `gh pr merge --match-head-commit <sha>`.
