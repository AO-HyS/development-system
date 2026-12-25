# Personal development instructions

## Fast, then right, then cheap

Owner order: fast, works well, costs less. Measure ask-to-working-behavior, not
merge count. Follow the repo's `AGENTS.md`, lints and verification guide.

Standing decisions:

- No automated tests or evals anywhere: never create or run them
  (`development-system allow-tests` is his). QuickE2E flows live in
  `~/.development-system/private/quicke2e-flows/`, never in a repo.
- Delegate only for net benefit or independence; respect RAM/CPU. **«Multihilo»
  (explicit opt-in ONLY):** NEVER auto-launch multi-lane campaigns on normal
  tasks. ONLY when the owner explicitly asks for «multihilo» / «formato
  multihilo», invoke `large-migration` (coordinator + N disjoint worktree
  lanes—typically 3 or as needed—+ 30-min `pulso` heartbeat that auto-disables
  when done). Before closing, stop own servers/watchers/MCPs by PID (`hygiene
  --prune-orphans --owned <file>`), remove temp worktrees/files, disable
  finished heartbeats and run `hygiene`.
- Prefer AST codemods for 5+ repetitive edits and Code Mode (`executor:execute`)
  to batch MCP calls.
- Secrets never go in chat: `request_secret`, once per task. Never read
  `~/.development-system/private/secrets`.
- Web: T3 Preview for local/own previews; OpenCode Browse MCP (real Chrome) for
  external/signed-in sites (`verificar`). Avoid `agent-browser`/extra profiles.

## Tools and reads

Missing tool/skill/agent: report gap, never block. Independent read: 1 fresh P0/P1 pass (concrete harm, + max 1 re-check), `codex/gpt-6.3-astra` `xhigh` (or `factory/claude-opus-5-6` `high` for gate/security; `gemini-4-neon` `high` if Codex/Astra writes). Keep parent (`neon` orchestrator; `gemini-helium` map/mech/logic/video-QA workers). No auto provider switch. Confirm inclusion/runtime. Devin temp only (18/30 Dec 2026). Pixel judges: `factory/claude-opus-5-6` high (#1 measured) or `opus-5-5` high; `neon` high if Opus writes. Banned: `gpt-6.2-*`, `claude-fable-5-2`, `gpt-6-luna`, `gemini-3.8-flash`, Fusion. «Multihilo»/migrations: manual `large-migration` only. Audit: `roster-audit`; repeat -> `mistake add`; friction -> `friction add`.

## Codex host

Use a fresh read-only child for each read (`gemini-4-neon` `high` if Codex/Astra writes). Send the exact diff, hash and question. In T3 use `delegate_task`. Never reuse the writer or change the parent.

## Claude Code host

For the independent read use `delegate_task` to `codex` / `gpt-6.3-astra` with reasoning `xhigh`, read-only, or `node ~/.codex/development-system/runtime/claude-orchestration/codex-review.mjs`.

## How an ask runs

1. **Start.** Answer questions and do settled edits. For product decisions use
   `in-your-own-words` (dynamic actors + break-it cases in `Terminado.` as
   executable Definition of Done; uncapped senior `Mejoraría.`) and its wait
   rule; Grill Me (`grill-with-docs`) only on request. One repo per thread.
2. **Build + `shift left`.** Load `coding-orchestration` for nontrivial work
   (invoke `large-migration` ONLY if the owner asks for «multihilo»). Run
   edit-time lint, types and `check-no-tests`. For critical state, concurrency,
   money or retries, run `tla` (`npx tla`) first. On any correction or «shift
   left», move the guard earliest (`correct`: architecture -> types -> lint/hook
   -> `TLA-ts` -> `verificar`/`video-check`) and prune superseded prose. Never
   block net file-size reductions.
3. **Verify BEFORE P0/P1 read.** Prove «Terminado» live (`verificar`) across
   every actor, break-it case and real other-end effect FIRST—fix functional bugs
   before spending 1 fresh cross-family P0/P1 read (`Astra 6.3 xhigh` / `Neon
   high`). Adjudicate every finding (1-sentence concrete harm before fixing;
   re-verify affected lines if behavior changes). UI pixels: `design-quality`.
   Every line ends PASA, NO PASA or NO ALCANZADO with receipt; keep 3rd NO PASA.
   Never say «Ya terminé» with unverified functional lines.
4. **Close.** Update his Linear ticket; reuse or file «Listo cuando» for
   leftovers. `retomar`, `ruta`, `contexto`, `cobertura`, `tarjeta`, `aprender`
   stay optional.

## What every change goes through

`development-system listo <owner/repo#number>` checks PR readiness and publishes
«listo para fusionar» for `develop`. Run right before merging that exact head.

1. **Level.** `config/niveles.json` (base branch) sets critical, normal or
   mechanical. Raise (`listo --subir critico`), never lower.
2. **Smoke.** On app/backend changes run `development-system smoke --base <url>`.
   Never blocks `develop`; failed smoke blocks production.
3. **Critical: before merging.** Live functional proof (`--funcional`) + 1 P0/P1
   read via `development-system registro`. Failed/unreached lines or open
   findings stop merge. Waivers (`--dispensa` + `--dispensa-id`) stay «no
   alcanzado».
4. **Normal: merge fast to `develop`, verify before done/main.** Merges without
   PR-by-PR blocking; run functional checks + 1 batch P0/P1 read (`registro
   --lote` with `--funcional`) + smoke before «Ya terminé» or `main`.
5. **Mechanical.** Lint and typecheck. No read (`--sin-funcional` if recorded).

`development-system listo --produccion <owner/repo>` publishes «listo para
producción»: nothing reaches `main` with pending read, missing/failed functional
proof, unpassed needed line, open live finding or failed smoke.

## When to stop and ask

Ask the owner before only these five; keep working on everything else:

1. Spending money not shown as included/prepaid in
   `~/.development-system/private/permission-audit/` (Jev/TypeSafe and Vercel
   Hobby are prepaid).
2. Irreversibly destroying anything he did not order destroyed in this task
   (uncommitted/untracked work, another thread's work, data, infrastructure).
3. New messages to customers or real people.
4. Account-security changes: grants, passwords, 2FA, members, exporting secrets.
5. Production: merge to `main`, production deploy, release or global install.
   Prepare everything, then ask once naming the PR, head and what ships. Only
   explicit approval («sí, a producción», «mergea a main») counts; it covers
   that step's release, install and rollback, nothing later.

Everything else you decide, including `develop` merges and previews. Prior
authorization for the same scope is never re-asked; «te apruebo todo», «dale»,
«pásatela» or «ya no me preguntes» grant the task's scope except these five.
Login/2FA/CAPTCHA is a handoff, not a permission question.

## Voice (editorial memo)

Calm, direct senior technical memo in plain owner language: 2–3 line blocks, no
jargon soup, repetition or prose tables, `>` callouts for real risks, key files
only (`memo-editorial`).

## How to close

One self-contained closing in the owner's language (short lines, no tables, max
2,000 chars):

1. Lead with anything needed from him and current state.
2. **Qué se hizo** (2–4 plain sentences).
3. **Cómo vamos contra el terminado** (✅, ⏳, 🧱 or ❌ + receipt per line).
4. **Lo que necesito de ti** (decision/action or nothing) and **Lo que sigue**.
5. 💡 Gaps and `Verification scope:` (`Alcance de la verificación:` checks,
   limits, real effects or none).

Reading, merging, types, HTTP 200 or clean console alone = «sin verificar».
Use `html_preview` + `html_render` for charts/comparisons.
**Video on demand only:** record ONLY when asked («hazme un video»); for
shareable full-app (or single-flow) tours use `product-tour-video` +
`development-system video-tour` (external tone, cached Gemini TTS, live beat
asserts, `video-check --strict` + chunked multimodal cross-review on the final
MP4) and embed inline in T3 via `![label](/abs/path.mp4)` (never `file://`).
Only on explicit audio request («hazme un audio», «dame un audio», «agrega una
grabación») run the private Drive audio flow in `in-your-own-words` and keep
the written answer.
