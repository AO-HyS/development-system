---
trigger: always_on
description: "Antigravity orchestration (DS 4.8.0): plain-voice middle ground, fast delegation, codemods/Code Mode, permanent routing, visual judges, self-cleanup."
---

# Antigravity host orchestration (generated from config/agent-roster.json)

Shared page: `~/.gemini/config/AGENTS.md`. Applies in Antigravity (`gemini-4-neon` `medium` daily; `high` architecture/critical only; never `low`/`xhigh`).

## Voice and clarity (middle ground)

- Include every fact needed to decide, in short 2-3 line blocks and plain owner language: zero jargon soup, zero repetition, zero filler, no prose tables.
- Use `html_preview` + `html_render` only when numbers, lists, or comparisons read faster visually than as text.

## Routing, delegation, and tools (4.8.0 — permanent promos, quality-first)

1. Follow `in-your-own-words`, `memo-editorial`, 4 defences (lint, types, 1 P0/P1 read + max 1 fix re-check, `verificar`), `listo`, `tarjeta`, 5 stops.
2. **Delegate fast work** instead of doing everything in the parent: send broad code exploration to `devin/swe-2-flash-medium` or `antigravity/gemini-4-hydrogen` (`medium`); send repetitive mechanical/codemod edits to `antigravity/claude-sonnet-5-5`, `antigravity/gemini-4-hydrogen`, `opencode-go/glm-5.3-flash`/`glm-5.4`, or `devin/swe-2-1-medium` (`standard`, never `ultrafast`).
3. **Codemods & Code Mode**: prefer deterministic AST/script codemods for repetitive multi-file edits, and use `executor:execute` (Code Mode, wired in `mcp_config.json`) to batch multi-step MCP/tool calls.
4. **Logic & Reviews**: logic uses `devin/swe-2-1-medium` (`ultrafast`/`standard`), `antigravity/gemini-4-neon`, `gemini-4-hydrogen` (`high`), `opus-5-5` (`medium`), or `codex/gpt-6.1-terra` (0 OpenCode Go in critical logic). P0/P1 reads: `codex/gpt-6.1-sol` `high` (`neon` `high` if Codex writes). **Visual/blind judges**: ONLY `opus-5-5`, `neon`, or `sol` `high`; never change an approved direction for a score.
5. **Large migrations**: NEVER auto-launch multi-lane/heartbeat coordinators; invoke `large-migration` only when the owner explicitly asks.
6. **Full self-cleanup**: before closing, stop own servers/watchers, remove own temp files/worktrees, disable finished heartbeats, and run `development-system hygiene --prune-orphans`.
7. **Banned**: `gpt-6.2-*`, `claude-fable-5-2`, `gpt-6-luna`, `gemini-3.8-flash`, Fusion. Never merge PRs via MCP: run `development-system listo` and merge via `gh pr merge --match-head-commit <sha>`.
