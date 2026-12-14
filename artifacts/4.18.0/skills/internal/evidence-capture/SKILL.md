---
name: evidence-capture
description: Record an affected UI flow or package existing screenshots and video as deterministic delivery evidence.
---

The orchestrator retains product acceptance. A live browser or Computer Use
executor must have the actual host capability and receives a bounded neutral
plan. One driver owns each browser session. Deterministic host operations may
capture and package media without a model agent.

1. Bind the candidate, root, revision, authorized origin and path, viewport,
   fixture identity, role, organization and useful entities. Resolve that
   fixture once before the main pass.
2. Select the affected walkthrough and distinct risk states. Give the neutral
   executor exact action inputs and the values to record; keep the acceptance
   rubric with the parent, who judges the resulting values. A portrait capture
   does not prove desktop composition. Reuse media only when candidate, data,
   environment and viewport still match.
3. Discover the authorized host's recording and interaction tools once. Read
   [host execution](references/host-execution.md), retain the existing
   execution-plan and authority checks, and do not add a browser bridge.
4. Start recording, perform the authorized actions, wait for the final visible
   outcome, and stop in a finally path. Serialize actions on one tab. Never
   replay a possibly committed write after an uncertain tool result; observe
   state first.
5. Verify that each original decodes, has nonzero duration and contains the
   actions and terminal outcome. Keep the originals and make one deterministic
   contact sheet with 4–6 representative frames per walkthrough. Use a crop or
   video segment only when it resolves a disputed detail or a motion claim;
   label every derivative with its source hash. Inspect the actual media end.

For every visual change, deliver a short live recording of the actual working
app as a real user sees and uses it — **never mocks, fabricated screens, or
dressed-up presentation slides**. Aim for 30–60 s (shorter for a single
interaction), keeping controls legible at the actual viewport. Open directly on
the live app and goal. Show the real press, response, error recovery and final
state, trimming dead waits while preserving genuine motion and real UI layout.
Always include **Gemini voice narration (`GEMINI_API_KEY`)** with brief,
direct, straight-to-the-point explanations of what is happening on screen, plus
concise on-screen captions and one clear actor label when multiple roles apply.
For multiple users, show both sides of the same event with an innocuous
matching value such as the same booking time. Hide identifiers, contact
details, payment data and keys throughout. Record only authorized synthetic
data. Phone-width browser recordings must be labeled as such. Name any
omissions. A missing recording remains a gap even if screenshots exist.

Choose the cut by scope. A small fix shows live failure/trigger, action and
result. A redesign pairs the production reference and candidate at matching
widths. A full product follows onboarding through the last outcome and any role
handoff. Keep desktop and mobile legible. Provide separate chapters and a
master only for a long walkthrough. Use the verification recording once. Prefer
genuine HD at 60 fps where supported. State actual resolution and rate. Never
synthesize missing actions or inflate frame rate. Before synthesizing voice
narration, confirm the account and model have active inclusion or prepaid
credit (if coverage is unconfirmed, keep the silent video/text and request
approval before spending). Use `GEMINI_API_KEY` by default for Gemini TTS on
sanitized copy; report unavailable audio instead of substituting a robotic
system voice. Check sync, sound and final frame before delivery.

For non-UI delivery videos, architecture/workflow summaries, or intro/metric
cards that wrap real app clips (`clip`) or captures (`media`), use the reusable
1080p Estudio Cobalto renderer `scripts/render-estudio-cobalto.mjs` bundled in
this skill:
`node scripts/render-estudio-cobalto.mjs storyboard.json --audio Resumen.mp3 --receipt Resumen.recibo.json --output Entrega.mp4`.
It reads optional private illustrations (`host`, `build`, `review`, `win`) from
`~/.development-system/private/video-template/` when present on the owner's Mac
(and falls back cleanly when absent). Never copy or commit private assets into
any repository, and never substitute cards for live UI recordings when a UI
changed.

Capture existence, playback, functional success and visual quality as separate
claims. Return completed actions, tool failures, media references,
candidate/viewport/state and gaps; media that backs a case is named in that
case's `--caso` of `development-system registro`. Keep credentials, raw frames and private
rubrics out of model output. The executor reports complete or incomplete; the
orchestrator decides product acceptance.
