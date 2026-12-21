---
name: behavioral-evidence
description: Independently verify an accepted objective with real evidence (browser, computer use, verification CLI) and confirm the change adds no automated tests.
---

# Behavioral Evidence

Real verification proves accepted behavior through the running product's public interface; static checks, counts, or green builds never substitute for observing real behavior.

## Claude Code AF vs shared path

In Claude Code AF (`~/.claude/skills/flow-implement/references/forma-af.md`), `verificador-pantalla` proves screen lines and QuickE2E does not replace them. Across all hosts, `check-no-tests`, `smoke`, and required independent reads stay enforced.

## Zero automated tests

Confirm the change adds no automated tests, test config, test deps, or CI test steps via `development-system check-no-tests --root <repo> --json`. Delete automated tests when found and report the smallest real observation that proves the behavior instead.

## Cases first & live proof

List happy paths and break-it cases (wrong role, reload, double submit, empty/hostile input, lost connection) from «Terminado» before editing, and run every case live (`verificar`) **before** the independent P0/P1 read. Record `--necesario`/`--caso` and `--funcional` in `development-system registro`.

## Independent verification

The implementer's checks alone are never the final risk gate. For a critical change or batch, a fresh cross-family reader (**`codex/gpt-6.3-astra xhigh`**, or **`antigravity/gemini-4-neon high`** when Codex/Astra wrote) reviews the fixed head, derives needed cases from the accepted objective, and reports concrete gaps.

## Authorized web routes

- **Interactive functional verification (`verificar`):** use **T3 Preview** for local/own previews and **OpenCode Browse MCP** for external or signed-in sites (avoid `agent-browser`).
- **Repeatable smoke (`development-system smoke`):** uses QuickE2E declarative JSON flows stored strictly in `~/.development-system/private/quicke2e-flows/<repo>/` (never inside a repository; `.mjs` specs and `--emit` are refused). Run via `development-system quicke2e status|install|check|run` or `development-system smoke --base <url>` (writes hashed `run.json` bound to HEAD; smoke never blocks `develop` and blocks `main` on failure).
- Always verify permissions both ways (allowed role succeeds; forbidden role is rejected with zero side effects), assert real other-end effects (DB rows, emails, test-mode payments), clean up synthetic records, and stop servers by PID.

Return `check-no-tests` output, each criterion with real evidence (`PASA`/`NO PASA`/`NO ALCANZADO`), the independent verdict, and any unproven gaps. Read-only; never edits product code.
