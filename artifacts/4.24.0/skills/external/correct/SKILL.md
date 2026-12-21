---
name: correct
description: "Shift left: turn confirmed agent mistakes or owner corrections into earlier mechanical protections (architecture, types, lint/hooks, TLA-ts invariants, or deterministic checks) and prune redundant prose."
---

# Correct (`shift left`)

Adapted from Poteto's PStack (`@poteto`: *"whenever you find yourself correcting your agent, tell it to 'shift left'"*). See [UPSTREAM.md](UPSTREAM.md).

**Trigger:** any confirmed agent mistake, retrospective pattern, or explicit owner instruction **«shift left»**. Never just patch the single symptom — move the defense as far left in the lifecycle as possible so the class of mistake cannot reach the owner again.

## 1. Establish the incident

Read only the commits, review comments, and code needed to confirm root cause. Separate the patched instance from the **class of failure** still possible. (In history-mining mode, scan recent `git log`, reverts, or closed PR comments for defects occurring 2+ times.)

## 2. Shift left — pick the earliest mechanical protection

Always choose the highest/earliest level that cleanly catches the failure class:

1. **Architecture ("one valid way"):** single state owner, derived synchronized lists, single supported operation so invalid states are unrepresentable.
2. **Types:** express the invariant in TypeScript so invalid combinations fail at edit/typecheck time.
3. **Lint / Hook / Formal invariant:** Oxlint/ESLint rule, edit-time hook, `TLA-ts` invariant (`npx tla` for concurrency/state), or deterministic CLI check (e.g. `video-check`, `registro`) with a diagnostic naming the exact supported replacement.
4. **Live check (`verificar`):** when static checks cannot capture runtime behavior, add a concrete actor/break-it case to the area's verification guide.
5. **Guidance (last resort):** reserve prose strictly for judgment calls.

**Staging & net-debt rule:** new rules stage as `approved` (non-blocking) or `enforced` (blocking). Legacy baselines and `file-size` checks reject only new violations and never block a PR that strictly reduces net debt without adding a new over-budget file.

## 3. Prune enforced prose

Map `rule -> enforcer`. Once architecture, types, lint, or a CLI gate makes a mistake impossible, **delete the prose rule** from `AGENTS.md` / skills so instructions stay short and high-signal.

## 4. Prove & record

Demonstrate the protection live against the exact bad pattern (fails with expected diagnostic) and the valid pattern (passes), using real checks (no automated tests — `check-no-tests`). Confirm the rule runs in editor, agent checks, and commit/CI hooks. Record confirmed root causes via `development-system mistake add` and report any delivery gap plainly.
