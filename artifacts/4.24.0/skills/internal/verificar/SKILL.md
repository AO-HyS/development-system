---
name: verificar
description: Prove the agreed «Terminado» (Definition of Done) on the live running product BEFORE the independent P0/P1 read and before closing. Covers every derived actor, break-it cases, server effects, and receipts.
---

# Verificar (Functional Definition of Done)

Real end-to-end functional verification runs **BEFORE** the independent P0/P1 read so you never spend a P0/P1 review on broken functionality, and **MUST pass before saying «Ya terminé»** (no PR-by-PR friction on `normal` PRs to `develop`, but zero unverified features at task close, on `crítico` PRs, or in `listo --produccion`).

The executable contract is «Terminado» from `in-your-own-words`: numbered `acción -> lo que se ve` lines (`pantalla`, `servidor`, `regla`) covering every derived actor plus break-it cases. Never loosen a line to pass it. Every line ends **PASA**, **NO PASA**, or **NO ALCANZADO** with a receipt.

## Real End-to-End Functional Verification

1. **Every derived actor:** walk the full live journey (never mocks) for every involved party in «Terminado» (operator, end customer, alternate role, Free vs Pro plan, link/email/WhatsApp recipient).
2. **Actively break flow & UI:** empty/extreme inputs, reload mid-flow, back/forward, double submit, wrong role/plan/expired state, and both viewports (`1440x900`, `390x844`) with zero console errors.
3. **Real effect on the other end:** persisted DB state after reload, real rendered/delivered email or WhatsApp message, SSR/OG metadata, or recipient link opening cleanly.
4. **Local telemetry when debugging:** turn on `sentry local` (if available) to watch live errors, traces, and logs while exercising the app.
5. **Receipts & video boundary:** record functional lines via `development-system registro` (`--funcional "pass|fail|no-alcanzado: F1 <actor> | <flujo y ruptura> => <observado>"`). Video is **on-demand only** (do not record automatically unless the owner asked); when requested, validate with `development-system video-check` and multimodal cross-review (`evidence-capture`), and optionally attach via `--video <mp4>`.

## Who proves each line

- **`regla`:** lint, types, `check-no-tests`, or `TLA-ts` (`npx tla`) output.
- **`servidor`:** run against local/dev backend (never prod) via product CLI (e.g. `npx convex run`). Prove 3 facts: forbidden call rejected, nothing written, valid sibling passes. Save output as receipt.
- **`pantalla`:** use authorized browser (**T3 Preview** for local/own previews; **OpenCode Browse MCP** for external/signed-in sites; avoid `agent-browser`). One driver per tab. Give an independent verifier [encargo-verificador.md](references/encargo-verificador.md).
  - *Claude Code AF:* one fresh `verificador-pantalla` (`Agent`, 5 min).
  - *Codex / Antigravity:* fresh authorized browser executor (`Terra low` or measured runner); visual pixel critique stays strictly with `design-quality` (`Opus 5.5 high`; `Neon high` if Opus wrote).

## Prepare & Browse Chrome safety

1. Start local product with seed data; note every PID and stop them on exit.
2. Seed exact records first and read back their IDs. Save receipts in `~/.development-system/private/verificacion/<ask>/<verifier>/`.
3. Never put passwords in briefs, chats, or Browse `execute` source: run `node scripts/servidor-clave.mjs <password-file> <origin> [port]` and `scripts/poner-clave-browse.js` for synthetic local test accounts (stop PID when done).
4. **Shared owner Chrome (OpenCode Browse):** open your own session (`allowedOrigins` restricted to target origin), close your tabs when done, confirm on screen that the signed-in account is the synthetic test account before touching anything (never sign out or touch owner tabs), and take no whole-screen captures.

## Results & Shift Left

- **NO PASA:** fix root cause, **shift left** if a type/lint/invariant could catch it earlier (`correct`), and re-run only the affected lines. On a **third NO PASA** on the same line, stop patching, diagnose, leave it NO PASA, and report.
- **After P0/P1 read:** if a P0/P1 fix touches behavior, re-verify only the affected functional lines.
- **NO ALCANZADO:** explain why; only the owner can waive (`--dispensa` + `--dispensa-id`), and waived lines stay «no alcanzado».
