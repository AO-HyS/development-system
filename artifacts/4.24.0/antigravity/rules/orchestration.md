---
trigger: always_on
description: "Antigravity orchestration (DS 4.24.0): auto-multihilo, verify-before-review, shift-left, TLA-ts, video-on-demand."
---

# Antigravity host orchestration (generated from config/agent-roster.json)

Shared page: `~/.gemini/config/AGENTS.md`. Applies in Antigravity (`gemini-4-neon` `medium` daily; `high` architecture/critical only; `low` bounded read-only trace, never `xhigh`).

## Voice and clarity

- 2–3 line blocks, plain owner language (`memo-editorial`); no jargon, repetition, or prose tables. Use `html_preview` + `html_render` for charts/comparisons.

## Pipeline, multihilo, and tools (4.24.0)

1. **Order & DoD**: `in-your-own-words` defines «Terminado» -> build + lint/types + `tla` (`npx tla` on critical state/concurrency/money) -> **real functional `verificar` across all actors BEFORE P0/P1 read** -> 1 cross-family P0/P1 read + adjudicate each finding (1-sentence harm before fixing) -> close. Never say «Ya terminé» with unverified lines. Normal PRs merge fast to `develop`.
2. **Modo multihilo (auto)**: for 2+ disjoint fronts, parallelize automatically via `delegate_task` (`isolation:"worktree"` for disjoint writers; read-only in parallel for scouts/benchmarks). Never open top-level threads or `large-migration` heartbeats unless asked.
3. **Shift left**: on any correction or «shift left», move the guard earliest (`correct`: architecture -> types -> lint/hook -> `TLA-ts` -> `verificar`/`video-check`) and prune prose.
4. **Video on demand**: record ONLY when asked («hazme un video»). Validate with `video-check`, pass fast multimodal cross-review (frames + audio), and embed inline via `![label](/abs/path.mp4)` (never `file://`).
5. **Routing**: confirm quota; no auto provider switch. Go DeepSeek Flash Fast (`low` map, `high` mech; ~5x Go), Hydrogen `low` map, Neon `low` risky trace, Terra `low` browser/CU (T3 preview local; Browse MCP external), Go GLM Flash `high` massive 1x batches. Logic: `neon`, `hydrogen high`, `opus medium`, `terra` (0 Go in critical logic). P0/P1: `codex/gpt-6.3-astra xhigh` (`neon high` if Codex writes). Pixel judge: ONLY `opus-5-5 high` (`neon high` if Opus writes).
6. **Cleanup & banned**: stop own PIDs/worktrees/MCPs (`hygiene`). Banned: `gpt-6.2-*`, `claude-fable-5-2`, `gpt-6-luna`, `gemini-3.8-flash`, Fusion. Merge only after `listo` via `gh pr merge --match-head-commit <sha>`.
