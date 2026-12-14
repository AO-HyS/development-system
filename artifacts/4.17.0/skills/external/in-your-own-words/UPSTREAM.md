# Upstream and local adaptation

Source: https://github.com/cursor/plugins/tree/c86f349b102feb91f1966f8a6a60882a4e601b50/pstack/skills/in-your-own-words
Author: Lauren Tan (Poteto). License: MIT; retained in LICENSE.
The exact fetched upstream tree and its original file hashes remain in
upstream.json; they describe provenance, not the adapted installed bytes.

Local adaptation in 2.4.2: SKILL.md explains the goal, problem, concrete approach
and verification, then ends the turn awaiting explicit user approval. Corrections
revise the proposal and retain that pause. Output follows the user's language.
The picker display name matches the canonical in-your-own-words identifier;
there is one logical skill with a declared Claude symlink mirror.

The routine brief restatement before autonomous work lives in the shared
instructions. It does not invoke this explicit review-and-wait skill.

Local adaptation in 2.10.0 (owner request of 2026-11-02): the explicit
invocation answers in three ordered parts: what was understood (the request
restated unchanged), how to improve it (the four questions of pstack `sharpen`,
cursor/plugins pstack/skills/sharpen, same author and license, with improvements
marked as suggestions), and the plan built on both. The review-and-wait pause is
unchanged.

Local adaptation in 2.11.0 (owner request of 2026-11-07): the proposal adds two
parts after the plan: when it is done (a short numbered list, each item an
action or command and the observation it must produce at the authorized
endpoint) and how it will be proven (real verification per item, what cannot be
proven, real effects). After approval that list is the goal: the agent checks
every item before saying it finished, keeps working while an item is open and
the work is authorized, stops early only for a named concrete blocker, never
loosens the list on its own, and reports each item as passed, failed or not
reached. The "define done, then drive to it without stopping" idea comes from
the pstack poteto-mode autonomous-run playbook (cursor/plugins
pstack/skills/poteto-mode/playbooks/autonomous-run.md, same author and license).

Local adaptation in 4.0.0 (owner request of 2026-11-17: «in your words, lo que
tiene ahora no hay ningún problema. Lo podemos mejorar, pero sin perder lo que
ya nos está dando»): the five parts stay as they were. The agent may now load
the skill by itself, because the shared instructions make it the first reply to
a product ask. Part 2 adds one question when a clearly simpler way exists. Each
done item says where it is checked (screen, server or rule) and those items are
the lines the `verificar` skill runs. An explicit invocation still always
pauses; without one the agent waits only when the ask changes product behaviour
and continues when the ask already carries decidable done criteria or is
mechanical. A change of the ask in the middle corrects the list in the thread.

Local adaptation in 4.3.0 (owner request of 2026-11-28): removes part 3 ("El
plan") so models decide how to execute the work once approved, leaving four
ordered parts: what was understood (retaining one line for scope limits or open
decisions), how to improve it, when it is done, and how it will be proven.
Updated `agents/openai.yaml` to match and removed hardcoded "five parts"
wording from shared instructions, `claudeRule` and `forma-af.md`.

Local adaptation in 4.4.2: aligns `SKILL.md` with the «Memo editorial» voice
(`memo-editorial` — calm, direct senior blocks, no prose tables, no commit
hashes or long commands, state each fact once, clarity over format) while
keeping the four ordered parts, the four senior criteria dimensions in part 2,
the `verificar` done-when items (`acción o comprobación -> lo que se observa`),
and the pause and post-approval rules intact.

Local adaptation in 4.12.0: direct simple edits, proportional four-part proposals,
internal rather than narrated senior criteria, prior decisions before questions,
and an explicit handoff from GO to execution. Explicit invocation still waits.

Local adaptation in 4.13.0: distinguish reading the guide from requesting a
proposal. Answer simple questions or supply a requested text directly. Keep
the four ordered parts for a proposal, the explicit pause and the agreed
criteria after approval.
