---
name: design-quality
description: Judge rendered UI against an approved design and resolve visual critique before final evidence.
---

For direction exploration or an approved design handoff, load `design-direction`
once and use its current project brief. Reuse that context and selected phase.

Let Impeccable own the design workflow. Load its current skill, run context
once at the actual app path, and choose its one matching playbook. This skill
adds the acceptance contract; it is not another router or another review loop.
For open direction work, Impeccable's decision page is the sole comparison and
selection surface; internal matched-screen checks do not become user choosers.

1. Identify the surface, user task and incumbent visual language. For unresolved
   direction, use `design-direction`; read [direction.md](references/direction.md)
   only when more exploration guidance is needed. For refinement,
   preserve approved identity and select references only for the gap at hand.
2. Before editing, read Impeccable's craft floor. Name the concrete result:
   hierarchy, density, type, assets, responsive behavior and interaction states.
   Record approved choices and explicit exclusions in the surface brief.
3. Implement the selected direction. Use real assets when their medium matters;
   follow [assets.md](references/assets.md). Reuse the product's components and
   tokens. Keep operational UI focused on the user's next action.
   For a new shared visual language, compare one representative screen early
   before propagating its composition. This is an internal implementation check,
   not another user approval. Use matching viewport, state and representative
   content; distinguish real empty-state constraints from missing fixture data.
4. Complete Impeccable's selected workflow, including its finish checks. Have
   the orchestrator assign an independent visual-capable critic current working
   screenshots, task and usage context, confirmed constraints, approved direction
   when one exists, and visual references with the function of each reference.
   Do not give that critic implementation rationalizations, code effort, prior
   critique or self-scores. A distinct finish reviewer can satisfy this role; a
   designer's self-review cannot.
5. The critic reports separately (a) conformity with confirmed constraints and
   (b) compositional quality against the reference level, then returns specific
   visible gaps ordered by impact. A grounded score may support either judgment;
   it never replaces criteria, proves approval or triggers repetition by itself.
   Correct in one batch and look at the changed states yourself; the critique
   is one pass, not a loop.
   Judge the approved task hierarchy, density, grouping and content area as well
   as responsive geometry. A material mismatch with an approved choice blocks
   visual acceptance; it cannot be dismissed as optional polish because nothing
   clips. Return the compared criteria, deviations and review scope. Closing a
   bounded finding list proves that list only. The parent checks the complete
   requested visual outcome before declaring acceptance. “Ready to compare” and
   “no defects found” within the review scope do not establish user selection.
6. **Blind visual judges (multi-model jury):** when running blind visual judges,
   use ONLY visual-capable models from the roster (`claude-opus-5-5` High,
   `gemini-4-neon` High, and `gpt-6.1-sol` High). Never substitute non-visual or
   unapproved models (`gemini-4-hydrogen`, `gpt-6.1-terra`, `claude-fable-5-2`,
   or OpenCode Go models) as design judges. A blind jury score NEVER authorizes
   replacing a pinned or owner-approved visual direction (or violating
   `PRODUCT.md`/`DESIGN.md` anti-references) without explicit owner approval.
7. When the owner asks for visual evidence, prepare it through
   `evidence-capture` from the corrected candidate. A later visual change
   reopens critique only for the affected surface.

Finish with what changed visually, the compared evidence, unresolved gaps and
what the user can now do. Scanner success proves mechanical checks only.
A full functional check does not certify composition. Readable empty, loading,
error, populated and constrained states matter more than the count of captures.

See [sources.md](references/sources.md) for the adopted ideas and their limits.
