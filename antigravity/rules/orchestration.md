---
trigger: always_on
description: "Antigravity orchestration (DS 4.25.0): Helium lanes, Opus 5.6 visual/security, Neon orchestrator, opt-in multihilo, verify-before-review."
---

# Antigravity host orchestration (generated from config/agent-roster.json)

Shared page: `~/.gemini/config/AGENTS.md`. Applies in Antigravity (`gemini-4-neon` `medium` daily; `high` architecture/critical; `low` risky trace, never `xhigh`).

## Voice and clarity

- 2–3 line blocks, plain owner language (`memo-editorial`); no jargon, repetition, or prose tables. Use `html_preview` + `html_render` for charts/comparisons.

## Pipeline, multihilo, and tools (4.25.0)

1. **Order & DoD**: `in-your-own-words` sets «Terminado» -> build + lint/types + `tla` (`npx tla` on critical state/concurrency/money) -> **real functional `verificar` across all actors BEFORE P0/P1 read** -> 1 cross-family P0/P1 read + adjudicate each finding (1-sentence harm) -> close. Never say «Ya terminé» with unverified lines. Normal PRs merge fast to `develop`.
2. **Multihilo (opt-in)**: keep normal tasks lean. ONLY when owner asks for «multihilo» / «formato multihilo», run `large-migration` (coordinator + N worktree lanes + 30-min `pulso` with auto-disable and cleanup).
3. **Shift left**: on corrections or «shift left», move the guard earliest (`correct`: architecture -> types -> lint/hook -> `TLA-ts` -> `verificar`/`video-check`) and prune prose.
4. **Video on demand**: record ONLY when asked («hazme un video»). Run `video-check`, pass `gemini-helium medium` multimodal cross-review (frames + audio), embed inline `![label](/abs/path.mp4)` (never `file://`).
5. **Routing**: confirm quota; no auto provider switch. Orchestrator: `gemini-4-neon` (`medium`/`high`). Workers: `gemini-helium` (`low` map, `medium` video QA/read, `high` mech 3x, `xhigh` logic 9/10); `neon low` risky trace; `codex/gpt-6.1-terra low` browser/CU (2.5x; T3 preview local, Browse MCP external); Go GLM Flash `high` 1x batches (0 Go in critical logic). P0/P1: `codex/gpt-6.3-astra xhigh` (functional) / `factory/claude-opus-5-6 high` (gate/security; `neon high` if Codex writes). Pixel judge: `factory/claude-opus-5-6 high` (#1 measured) or `opus-5-5 high` (`neon high` if Opus writes).
6. **Cleanup & banned**: stop own PIDs/worktrees/MCPs (`hygiene`). Banned: `gpt-6.2-*`, `claude-fable-5-2`, `gpt-6-luna`, `gemini-3.8-flash`, Fusion. Merge only after `listo` via `gh pr merge --match-head-commit <sha>`.
