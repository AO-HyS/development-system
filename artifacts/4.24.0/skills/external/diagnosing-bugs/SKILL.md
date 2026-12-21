---
name: diagnosing-bugs
description: Structured diagnosis loop for hard bugs and performance regressions (tight red repro, local telemetry with sentry local, falsifiable hypotheses, seam verification, and shift-left prevention).
---

# Diagnosing Bugs

Discipline for hard bugs and performance regressions. Check `GLOSSARY.md` and local ADRs first. **Redact every secret** (`<REDACTED>`) in commands, logs, and outputs.

## Phase 1: Build a tight red-capable feedback loop

Do not hypothesize from code reading alone before you have **one fast, deterministic command** that reproduces the user's exact symptom and turns red on the bug (and green once fixed).

Construct the loop at the closest real seam (never create automated tests — `check-no-tests`):
1. Real reproduction via browser/T3 Preview/Browse MCP, device tools, or repository verification CLI.
2. **`sentry local` for local dev telemetry:** when diagnosing local errors, slow traces, or server/client disconnects, turn on `sentry local` (if available) and monitor live errors, traces, and logs while driving the reproduction.
3. Curl/HTTP script, CLI invocation on a fixture, captured trace replay, or `git bisect run` harness.
4. For flaky/non-deterministic bugs, amplify reproduction rate first (stress, concurrency, narrow timing windows; or `npx tla` for race conditions).

If you genuinely cannot build a repro loop, stop, list what you tried, and ask for environment access or redacted traces/HAR/logs.

## Phase 2: Reproduce & minimise

Confirm the loop triggers the **user's** exact failure mode (not a nearby error), then strip inputs, steps, and config one at a time until every remaining element is load-bearing.

## Phase 3: Hypothesise (3–5 falsifiable predictions)

Write **3–5 ranked, falsifiable hypotheses** (`"If X is the cause, changing Y will produce Z"`) before probing. Share the ranked list if the user is active (don't block if AFK).

## Phase 4: Instrument

Change one variable at a time. Prefer a debugger/REPL or `sentry local` traces over broad logging; tag every temporary log with `[DEBUG-xxxx]` so one grep cleans them all. For performance regressions, measure and bisect against the theoretical ceiling (`benchmark-checklist`) before editing.

## Phase 5: Fix, verify at real seam & shift left

1. Confirm the minimised repro goes red at the real call-site seam before editing (if no real seam exists, flag that architectural defect).
2. Apply the root-cause fix and confirm both the minimised and original un-minimised loops pass live.
3. Remove all `[DEBUG-xxxx]` logs and throwaway harnesses.
4. **Shift left (`correct`):** if a type, lint rule, hook, or `TLA-ts` invariant can prevent this bug class from returning, add it in the same PR and record the root cause in the commit/PR summary.
