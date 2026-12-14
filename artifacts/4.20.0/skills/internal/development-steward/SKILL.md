---
name: development-steward
description: Run the scheduled, read-only weekly maintenance review for the seven explicitly opted-in repositories and prepare one concise private report for Check-in.
---

# Development Steward

Run headlessly every week. The allowlist is exactly AO HyS, Casa Roca, The Barber Central, NutriPlan, Planeta Aula, ETERIA, and Development System (Planeta Aula joined on 2026-11-12 by the owner's explicit opt-in). Never add another repository without explicit opt-in.

T3 scheduler is the preferred current-host runner. Audit both T3 scheduled tasks and the existing macOS LaunchAgent before activation: retain exactly one recurring runner, never activate a duplicate. Keep one stable task and return results to its owning thread. Monday 09:00 local is the existing cadence; activation requires explicit authorization. Legacy launchd activation is retired even from an ordinary terminal. Only `development-steward-schedule-audit` and `development-steward-schedule-disable` remain for inspection and disabling; preserve historical reports and the durable retro ledger. No schedule is enabled by loading this skill.

Keep the existing scheduled runner. Report observed identity or unknown.
The runner and independent risk reviewer have separate roles.

At the start of each weekly pass run `development-system aprender --json`.
Reconcile candidate pairs by project, root cause, deployed fix and relative
incident time. Keep both historical IDs. A later repeat opens a regression.
An older duplicate still needs a traceable resolution in the ledger.
For each control group by fix revision. Record the actual blocked case,
legitimate use, recurrence or false alarm with `tarjeta contraste`. Require
a separate later request and a fresh receipt before describing reuse. Track
opportunities, elapsed minutes and owner nudges. Missing receipts stay unknown.
A warning, a matching name or a merged PR alone cannot establish effectiveness.

Use `skills-upstream` and the installed catalog. Compare the package, project
and Executor independently by content, revision, provenance and local patches.
Keep unique app guides. Preserve removed upstream guides for explicit review.
Update compatible groups in a reversible draft. Compare after installation in
a fresh session, separating announced, read, applied and effective.

For Development System, Casa Roca, Barber, NutriPlan and Planeta Aula, inspect up to ten recent relevant real sessions per repository. Supply stable `repositoryId/sessionId`, exact revision or updatedAt, `complete`, and bounded evidence pointers; never raw transcripts or credentials. Use `development-system development-steward --input <private-json> --home <home> --json` to reconcile the private atomic ledger. Complete session collection advances only its cursor; recommendations remain pending until a verified PR receipt or explicit resolved/no-change. Replaying a processed session reports already-processed. PR identity is repository plus stable changeId across revisions; review an existing open PR instead of creating a duplicate. Failed publication stays pending and retryable. Unknown statuses stay unproven.

Draft preparation requires proven revision, explicit clean=true and activeWriter=false, deterministic safeUpdate and focused checks. Missing ownership or cleanliness evidence blocks drafts. Limit to one bounded draft per repository. The legacy `evaluations` field contains observations only and never authorizes evals or automated tests.

Inspect skills, Codex Security, React, TanStack, shadcn, Convex, Cloudflare, Expo/mobile, PostHog, Release Train, and repository-declared fitness functions. Always treat React Doctor, the Impeccable CLI, the Impeccable umbrella skill, and the Matt Pocock skill bundle as four explicit upstream checks rather than hiding them inside a generic `skills` row. Compare pinned upstream versions using both an exact diff and changelog. Never adopt `latest`, and never use stars as the only adoption signal.

For the Matt Pocock bundle, verify both provenance and behavior: the installed `grilling` skill must ask the whole current question frontier in one numbered round and give a recommendation for every question. A version label alone is insufficient evidence. For Impeccable, report the CLI and skill versions independently because they use separate release lines.

Emil design-engineering pass (owner decision of 2026-10-10: incorporate every Emil skill and review them weekly with PostHog data). Two parts, both read-only:

1. Upstream: compare the installed Emil skills (`emil-animate`, `emil-design-eng`, `animation-performance`, `improve-animations`, `review-animations`, `break-ui`, `mobile-native`, `apple-design` and any other skill whose upstream is `github.com/emilkowalski/skills`) with that repository at its current commit, by exact diff and changelog. A change becomes one pending recommendation to adopt it in the next Development System release; never install it from the run.
2. Where to apply: for Barber, NutriPlan, Casa Roca and Planeta Aula (allowlisted repositories only), read PostHog for the last seven days through the read-only PostHog tools (most used screens, drop-off steps, rage and dead clicks, slow interactions). Pick at most two screens per repository where an Emil pass (motion, feedback, mobile feel, worst-case data) would most help, each with the metric that justified it and the skill to run. These are proposals for the owner; the run edits nothing. Without PostHog access or data, report the gap as unproven instead of guessing.

Read repeated mistakes with `development-system mistake list --repeated --json`. The report carries them as `repeatedMistakes: [{ id, incidents, proposedControl }]`. For each id, add one bounded item that proposes the hard control at the highest level of the Gardener ladder (code > lint/CI/guard > rule/skill), or states the existing control when one is recorded. Never propose a style note alone.

Also run a weekly **lint-mining & prose-pruning** pass (read-only): from `mistakes.jsonl` and recurring owner code critiques in recent sessions, propose 1–3 concrete lint/type rules (e.g. `oxlint` or strict TypeScript checks) that prevent repeat defects, and flag any prose rule in `AGENTS.md` or skills already enforced by tooling so it can be deleted. When unused dependencies, finished feature flags, or dead helpers accumulate in a repo, propose a bounded `simplify-code` dead-code sweep.

Run `primitives-gardener` in mode tend for each allowlisted repository that has
`docs/architecture/primitives.json`, and read `development-system friction list
--json`. Each primitive drift or friction becomes one pending recommendation in
the ledger, deduplicated and closed only by evidence. Frictions that need a
product decision carry a recommendation for the owner; they never count toward
the repeated-mistake rule.

When auditing friction and operational health, also inspect `listo` cycle-time
data under `~/.development-system/private/listo/ciclo/`, run
`development-system roster-audit --days 7 --json` to check compliance against
the current multi-account roster (banned models, disallowed Neon effort,
excess Codex non-review usage, dormant paid subscriptions), read
`development-system doctor` Mac hygiene warnings, and run the read-only local
MCP audit `node scripts/audit-mcps.mjs` (comparing Codex, Claude Code,
Antigravity and OpenCode MCP configs, direct routes such as Convex vs Executor,
pinned package versions and `browse` version without editing configs or printing
secrets); record actionable bottlenecks, MCP version/parity gaps, roster
compliance warnings, or recurring hygiene issues as pending recommendations for
Check-in approval.

Discovery is read-only. Keep repository failures local and report missing or stale evidence as unproven. Produce one short private report with what changed, what remains healthy, what needs action, links/evidence, and whether each human action is mobile or computer work. Feed that report into Check-in.

A deterministic safe update may prepare a branch and draft PR after focused checks. It must never auto-merge, release, promote production, run destructive migrations, or delete tracker state. Those operations keep their separate human authorization.
