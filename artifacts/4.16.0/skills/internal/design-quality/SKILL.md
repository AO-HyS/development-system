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
   For interaction work use Emil’s polish sequence on this surface. Resolve
   each observed defect before moving on. Record omissions honestly.
   - `break-ui` with plausible long, empty and constrained states.
   - `interrupt-ui` for rapid taps, reversal, cancellation or a slow result.
     Isolate writes. Reconcile any uncertain action before touching it again.
   - `fix-layout-shift` for loading, focus, font and error movement.
   - `mobile-native` for thumb reach, scrolling, keyboard and safe areas.
   - `review-animations` for feedback, interruption and reduced motion.
     Use `emil-animate` and `animation-performance` for a concrete motion gap.
   - `emil-design-eng` for the final hierarchy, timing and tactile details.
   Use the host-approved browser. Never install an external harness or run
   automated tests or evals because a guide suggests it.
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
6. **Independent pixels.** Use Opus 5.5 High when the author is outside
   Claude. When Opus or Claude wrote the UI use Neon High. Confirm that the
   critic actually saw the supplied pixels. If unavailable, report the gap.
   A requested blind comparison gives both the same inputs for work by a
   third author. No numeric score can replace an approved direction.
7. **Visual delivery.** Use `evidence-capture` while verifying every visual
   change. Record the actual task, recovery and role handoff. Report any
   missing clip. Recheck only the states affected by a visual correction.

Finish with what changed visually, the compared evidence, unresolved gaps and
what the user can now do. Scanner success proves mechanical checks only.
A full functional check does not certify composition. Readable empty, loading,
error, populated and constrained states matter more than the count of captures.

See [sources.md](references/sources.md) for the adopted ideas and their limits.
