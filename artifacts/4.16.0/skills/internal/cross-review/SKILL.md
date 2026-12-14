---
name: cross-review
description: Use only for an explicit cross-review request. Get a fresh read of a fixed plan or change in T3 and resolve blocking objections against its exact hash.
---

# Cross review

The owner chooses the author. Keep that author in charge of decisions and
edits. A reviewer reads, questions and supplies evidence. This optional
procedure adds no approval request or new project to an ordinary task.

## One question, one artifact

1. Use the existing private work record. Freeze the plan as a numbered file
   under `~/.development-system/private/cross-review/<id>/`, or identify the
   repository, base and exact commit. Record the plan's SHA-256 or the SHA-256
   of `git diff --binary <base> <head>`. Recorded evidence and the actual
   behavior required by the owner belong in the brief. Exclude credentials,
   customer data, private conversations and unrelated changes.
2. Honor the owner's model and provider restrictions. Choose a reader outside
   the author's family, even when using Pi. For Codex or Astra writing, use
   Gemini 4 Neon High. For Neon or Claude writing, use Codex Astra 6.3 xhigh. In T3,
   check available routes and settings with `orchestrator_capabilities` before
   the first delegate. Pi's `google-ai-ultra/gemini-4-neon` with high thinking
   is an option with confirmed authorization and capacity. Do not infer a
   paid entitlement, change providers automatically or use the writer again.
3. In T3 start a fresh `delegate_task` for each read, role review, shared
   checkout, with a unique request ID. Request only a read of the exact
   artifact, no plan, edits, new worktree, servers or delegation. No new
   top-level thread. Retain the returned link and task ID in the work record.
   Follow the tool's continuation instruction and continue independent work.

## Decide from the result

Ask the reader to confirm the hash, find reachable P0/P1 harms, cite evidence
and the smallest case needed to expose each, and conclude
`VEREDICTO: SIN BLOQUEANTES` or `VEREDICTO: CON BLOQUEANTES` for that hash.
Check the actual response, requested route and reported identity. An empty or
interrupted response, different hash or missing contrast is not acceptance.

The author resolves each blocking ID or explains the contrary evidence.
If needed, allow **one** focused re-check by a fresh reader with the old
findings, exact fixes, new hash and integrated range. Keep unresolved harm
open. Do not start an editorial loop or treat silence as agreement.

Report the result for the reviewed version, with the link returned by T3.
Plan agreement covers only the plan. The integrated change still needs its
own independent risk read, actual product verification and the repository's
`registro` and `listo` steps as applicable. No read authorizes production.
