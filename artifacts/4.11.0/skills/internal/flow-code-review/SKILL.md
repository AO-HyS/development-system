---
name: flow-code-review
description: Review a branch or diff against Standards and Spec, using independent assistance when risk warrants it, and rank actionable findings.
---

# Flow Code Review

Review the diff along two axes:

- **Standards**: repository instructions, documented conventions, security, correctness, maintainability, and relevant smell heuristics.
- **Spec**: requested behavior, missing or partial requirements, unrequested scope, and behavior that looks implemented incorrectly.

For ordinary changes, the selected reviewer owns both inspections and the integrated judgment.
When independent reviewers are selected below, keep their packets blind.

## 1. Pin the fixed point

Use the fixed point supplied by the user. Otherwise infer it from repository evidence:

1. current pull request base;
2. configured upstream;
3. remote default branch;
4. `origin/develop`, then `origin/main`, then `origin/master`, when exactly one is sensible.

Ask only when the evidence leaves materially different comparisons. Confirm the ref resolves and the three-dot diff is non-empty before starting review lanes.

## 2. Identify sources

Find the spec from issue references, a user-supplied path, or matching files under `docs/`, `specs/`, or `.scratch/`. Follow `docs/agents/issue-tracker.md` when external tracker data is required. If there is no spec, skip that lane and say so.

Find applicable `AGENTS.md`, `CONTRIBUTING.md`, coding standards, domain docs, and validation rules. Repo rules override generic heuristics.

The Standards lane may flag these only as judgment calls when repo policy does not endorse them:

- mysterious names;
- duplicated code;
- feature envy;
- data clumps;
- primitive obsession;
- repeated switches;
- shotgun surgery;
- divergent change;
- speculative generality;
- message chains;
- middle men;
- refused bequests.

Skip anything deterministic tooling already enforces unless the tool is absent or its result is failing.

## 3. Review both axes with proportional isolation

Follow the path level on the base branch. For a required read, use a fresh
independent Sol 6.1 high reader, or Neon high when Codex (including Astra)
writes. Cover both axes in that read. Pin base, head and binary diff hash.
Ask what missing case would hurt a person, data, money or a secret today.
For each blocker give a reachable sequence and the observation that settles
it. Link the exact head to the existing `registro` and `listo` workflow.
Recheck head after any push. A prior verdict never transfers automatically.

**One-pass P0/P1 rule (no review loops):** an independent review runs **at most one P0/P1 pass**, focused strictly on high-impact P0/P1 defects (correctness, data loss, money, security, regressions, broken requirements). If that pass finds a real P0/P1 and you fix it, you may run **at most one focused re-check** scoped only to the fix diff — never a multi-round review chain (`R5 -> R8.1`) or adversarial nitpick/YAGNI loop. When a defect pattern repeats across changes, hand it to `correct` to turn it into a type or lint rule instead of adding review rounds.

Give each lane only the fixed diff packet, commit list, and its own sources. Do not give either lane the other report.

Standards brief:

> Cite high-impact P0/P1 correctness, data-loss, money, regression, security, or documented-standard defects by tight file and line. Distinguish hard violations from smell judgments. Omit style-only findings already enforced by tooling and skip low-impact nitpicks. Return under 400 words.

Spec brief:

> Cite missing or partial requirements, scope creep, and incorrectly implemented requested behavior by tight file and line plus the supporting spec text. Return under 400 words.

If an independent route is missing, label any self-read as such and keep required independent review pending.

## 4. Integrate and verify

The parent must:

1. Validate each candidate against the actual diff and source.
2. Merge duplicates and resolve contradictions while retaining the producing axis.
3. Rank findings by user impact and regression risk.
4. Put actionable findings first with tight file and line references.
5. Inspect the real command, log, route, or runtime behavior behind any material green-check claim.
6. End with a short Standards/Spec status and residual verification gaps.

Do not edit product code unless the user asked to address findings. If nothing actionable remains, say so plainly.

## Finish the review

The findings, Standards/Spec verdict and remaining evidence gaps complete an
ordinary review. Provide a standalone review document when requested or needed
for the agreed durable handoff. Use an available renderer and its format guide
only for that document; a useful Markdown report is sufficient when no renderer
is available. A visualization is optional when it clarifies a complex change.
Continue corrections and delivery when the user already authorized them.
