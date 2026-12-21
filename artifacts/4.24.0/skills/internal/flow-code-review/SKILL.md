---
name: flow-code-review
description: Review a branch or diff against Standards and Spec using 1-pass independent P0/P1 review and strict finding adjudication before re-opening the builder.
---

# Flow Code Review

Review a working diff along two axes: **Standards** (security, correctness, data/money safety, maintainability, repo rules) and **Spec** (requested behavior, missing requirements, scope creep). Run **after** live functional verification (`verificar`) so you do not spend an independent review on broken functionality.

## 1. Pin the fixed point & sources

Pin base, head, and three-dot diff (explicit user ref, PR base, upstream, or `origin/develop` / `origin/main`). Confirm the diff is non-empty. Locate the spec (`Terminado`, issue, `docs/`, `specs/`) and repo `AGENTS.md`/standards. Skip anything deterministic tooling already enforces unless that check is broken or absent.

## 2. One-pass independent P0/P1 read

Follow the path level on the base branch. For a required read, launch **one fresh read-only cross-family reviewer**: **`codex/gpt-6.3-astra xhigh`** (when Neon, Helium, or Claude wrote the change) or **`antigravity/gemini-4-neon high`** (when Codex/Astra wrote).

- Focus strictly on **concrete P0/P1 harm** (security, authorization, data loss, money, concurrency, regressions, broken requirements). Omit style nits.
- For each blocker require: file/line, concrete reachable trigger, and the smallest live observation that settles it.
- **No review loops:** at most 1 P0/P1 pass + at most 1 focused re-check on the fix diff only. Recurring classes of mistakes go to `correct` (`shift left`), never extra review rounds.

## 3. Adjudicate every finding before sending back to the builder

Adapted from Paweł Huryn's `/independent-review` discipline: **never forward reviewer reports blindly.**

- A reviewer reports what code *permits*, not necessarily what users hit. Treat every finding and severity label as a **claim to refute** against the real code and runtime.
- **One-sentence user-harm test:** say in one plain sentence what actually goes wrong for a real person/record/payment. If it does not sound bad read aloud, do not fix it.
- Distrust real mechanisms paired with scary labels and speculative harm (e.g., requiring two uncommon preconditions simultaneously unless crossing a security/data/money boundary).
- A severe consequence (security, data loss, billing) is never Low regardless of rarity.
- **A fix that did not need to happen is itself a defect.** Stop once no introduced finding above Low and no live P0/P1 remains.

## 4. Integrate & close

Validate accepted findings against the real diff, rank by user impact, record the exact head in `development-system registro` / `listo`, and state the Standards/Spec verdict plus any residual verification gaps. If a fix changes observable behavior, re-verify only the affected functional line (`verificar`).
