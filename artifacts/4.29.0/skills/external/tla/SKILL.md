---
name: tla
description: Use tla-ts to formally model-check TypeScript/JavaScript state, concurrency, money, or retry paths (or .tla specs) via `npx tla` without the JVM. Use on critical state/concurrency logic to catch race conditions, invariant violations, and deadlocks before live verification.
---

# TLA (`tla-ts`)

Adapted from Aiden Bai's `aidenybai/tla-ts` (`skills/tla`); provenance and local adaptations (zero automated tests) are in [UPSTREAM.md](UPSTREAM.md).

Use `tla-ts` (`npx tla [file].ts`) to formally verify critical TypeScript/JavaScript state machines, concurrency, retries, money/billing transitions, or `.tla` specs without the JVM. Do not use it on routine UI or CRUD edits.

## 1. Model the critical path

1. Read the real implementation behind the critical path. Identify state variables, atomic actions, initial conditions, and invariants.
2. Check the TypeScript/JavaScript directly when `tla-ts` supports it; otherwise write a bounded `[name].tla.ts` model (or `.tla` + `.cfg`) keeping every action traceable to the implementation.
3. Split operations at every boundary where another actor or retry can interleave (e.g., check-then-act, read-then-write). Keep atomic database transactions together.
4. Choose finite bounds for actors, retries, and values. State explicitly what the model leaves out.
5. Encode safety properties (invariants that must hold in every state) separately from temporal liveness properties (`@always`, `@eventually`, `@fair`).

For current syntax and limits, read `https://tla-ts.com/llms.txt` (or trust `npx tla -help` and the checker's own output when installed version differs).

## 2. Honest checking rules

- Never weaken an invariant, narrow a type, or add a constraint just to make a run pass.
- Add `@fair` only when the runtime actually guarantees scheduling progress.
- Keep reachable state finite; state what any constraint excludes.

## 3. Run and verify (zero automated tests)

```sh
npx tla src/checkout.tla.ts -noTE
npx tla Checkout.tla -config Checkout.cfg -noTE
```

Keep the exact command, exit status, and warnings. A parse error, skipped export, or unfinished search is not a pass.

For each violation, map the full counterexample trace back to the real code. When fixing is in scope:
1. Fix the implementation cause.
2. Rerun `npx tla` until the invariant passes across the explored bounds.
3. Verify the real scenario on the running product (`verificar`). **Never create or run automated tests.**

Report checked files, properties, bounds, assumptions, search stats, exact command, and any counterexample steps.
