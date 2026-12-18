---
name: verificar
description: Verify the agreed «Terminado» with a receipt per line. An independent operator uses the running product in the browser allowed by the host. Check server effects with the product CLI and rules with lint and types. Use after building, before critical merges and before closing.
---

# Verificar

Verification is the last of four defences, in this order: deterministic
edit-time hooks and lint rules (in UI repos, fast edit-time slop hooks such as
Impeccable's Rust hook when installed run before spending tokens on screen
passes), the types, the model read the level orders (at most one independent
P0/P1 read for a critical change or batch), and then this. It proves behaviour
on the running product. It is not a review and has no rounds.
In Claude Code the AF way (`~/.claude/skills/flow-implement/references/forma-af.md`)
adds no other read inside the run; the reads the level orders stay.

The contract is the «Terminado» the owner accepted: numbered lines
`acción -> lo que se ve`, each marked `pantalla`, `servidor` or `regla`,
covering every affected actor derived in `in-your-own-words` plus break-it
cases. Do not loosen a line to pass it. A case the independent read asks for
becomes one more line (`N1`, `N2`…); it never orders another read.

Every line ends as **PASA**, **NO PASA** or **NO ALCANZADO**, with what was
done, what was seen and a receipt. NO ALCANZADO is never a pass. No ask closes
with a line that has no receipt.

## Revisión funcional end-to-end real

Separate the static **P0/P1 read** (security, data, money, secrets) from the
**real end-to-end functional review** (behaviour on the live running product).
Reading code, typecheck, HTTP 200 or a static P0/P1 read never prove that the
feature actually works for users.

For every visible or behavioral change — critical before merge, and normal
before calling the ask done or promoting to `main` — run real end-to-end
functional verification on the running app (never mocks) using the host's
authorized browser/computer-use route (T3 Preview, OpenCode Browse MCP, or
device tools):

1. **Every affected actor.** Walk the full user journey for every involved
   party derived dynamically in `Terminado` (operator/owner, end customer,
   other role, alternate plan such as Free vs Pro, recipient of link/email).
2. **Break the flow and UI actively.** Stress-test the changed surface with
   real break-it inputs: empty or extreme/long values, reload mid-flow, browser
   back/forward, repeated submit clicks, wrong role/plan/state, and viewport
   edges (`1440x900` and `390x844`).
3. **Verify the real effect on the other end.** Confirm persisted DB state
   after reload, delivered/rendered email or WhatsApp message, real SSR/OG
   metadata, or shared link opening cleanly for the recipient.
4. **Durable evidence and functional receipt.** Capture real walkthrough video
   (`evidence-capture`) for UI changes and record every functional check via
   `development-system registro` (`--funcional "pass|fail|no-alcanzado: F1 <actor> | <qué se probó y rompió> => <qué se observó>"`).
   Without real functional proof, the change remains **«sin verificar»** and
   cannot be closed as done or promoted to `main`.

## When

- Critical change: its lines and real end-to-end functional review run before
  the merge.
- Normal change: it merges into `develop` as the level allows («sin verificar»);
  its lines, real end-to-end functional review and batch read run before you
  call the ask done or promote to `main`.
- Mechanical change: only `regla` lines (lint and typecheck output), recorded
  with `--sin-funcional "<motivo>"` when a record is created.

## Lines every screen change carries

Add these two without being asked when the change touches a screen:

- The touched screens look right at 1440x900 and at 390x844: nothing cut,
  overlapping, overflowing or unreadable.
- The browser console shows no errors on the touched screens.

## Who proves each kind of line

**`regla`.** Run the lint, type or model check. The command and its output are
the receipt.

**`servidor`.** You run it against the local or development backend, never
against production data, with the product's own CLI (Convex:
`npx convex run …`). A server rule needs three observations: the server
rejects the forbidden operation, nothing was written, and a valid neighbouring
operation still passes. The screen refusing it is not enough: report such a
line split, «pantalla PASA; servidor NO ALCANZADO», until the server case ran.
Save the command and its output to a file; that file is the receipt.

**Computer Use.** Follow the active host's browser restrictions first. For
T3 user-requested browser work start with Preview. Scope each observer to
one tab. Use accessibility state for roles, selection and focus; add pixels
for clipping, visual hierarchy, gestures or motion. Record viewport, revision,
latency to verified outcome, misses and recovery. A DOM read is not a visual
review. Never replay uncertain writes; read the receipt first. Compare tools
with the same observer and task, models with the same browser. No forced
provider fallback. If a route is absent, mark it unobserved.

Check the settled frame and the focus target together. A blank frame with
the right DOM remains unresolved. For sticky controls a locator may scroll
before clicking. Compare the scroll position, active link and visible pixels
with a direct click at the observed point only for safe, repeatable navigation.
Keep conflicting receipts. Never retry a submission for better footage.
For a map, bind observed nodes and edges to the product revision and
environment, with a digest of each final redacted image (see `ui-flow-map`).

**`pantalla`.** A verifier that did not write the change uses the product as
a user and reports what it saw. Primary browser routes: **OpenCode Browse**
(`browse___*` / `mcp__browse__*`, using batched JS `execute` and compact
`snapshot`) and, for quick localhost checks inside T3, the **T3 built-in
preview**. Give the verifier [the verifier brief](references/encargo-verificador.md)
with the blanks filled in.

- In Claude Code: one fresh `verificador-pantalla`, through `Agent` with that
  `subagent_type` (Sonnet 5.5 medium), with no model override. Give it the
  complete brief, URL and origin, synthetic account, login helpers, seeded
  records and results folder. One verifier per ask, one round, five minutes;
  what it did not observe stays NO ALCANZADO. After a fix, check only the line
  and the lines it can touch with a fresh verifier. The same writer receives
  the corrections.
- In Codex use a fresh authorized browser executor. Keep the ten-minute
  target and fifteen-minute handoff. OpenCode Go (GLM-5.3-Flash high) may
  navigate and collect DOM facts. Terra low can do a short interaction check
  such as menu selection in T3 Preview. Neither
  judges design. Opus 5.5 High judges current pixels independently. Neon High
  judges when Opus authored the UI. Confirm vision on the selected host.
  For a visual delivery, capture the real walkthrough as you verify using
  `evidence-capture`. Include the role handoff and any relevant recovery.
  The parent compares the reported facts against the frozen criteria.

Use one driver per tab. Reuse a compatible task-owned session only if
profile, origin, role, data and permissions match. T3 preview follows T3's
own lifecycle. Do not close other people's tabs or borrow another task's
session. Record the current action before handoff, read back any uncertain
effect, and leave a missing browser capability NO ALCANZADO.

For a critical write, observe persisted state from a fresh read. When
applicable, compare concurrent editors, stale versions, retries after a
lost reply and recovery after reload. Confirm the rejected actor caused
no row, count or provider changes. Separate acceptance by the provider
from final delivery. A model check covers only its specified transitions.

Run verifiers with responsible concurrency that does not saturate RAM or CPU
(no rigid cap). Verifiers that change the same data run one after another or
on separate data; say in each brief which records are theirs. Every verifier
must close its own disposable tabs and delete its own Browse session when done, and the parent
must stop every server or watcher it started by PID.

Avoid `agent-browser` and additional Chrome profiles. In T3 follow the
host's Preview rules, including when a switch is permitted. Close your own
disposable tab via `t3_preview_close` when available. Never assume the
model's native browser is present.

Where a repository's guide names another tool for screen evidence (computer
use, another browser), OpenCode Browse / T3 built-in preview replaces it: the
owner chose Browse by MCP for verification on 2026-11-17. Say so in the
closing until that guide is updated.

## Prepare

1. The product runs locally with seed data, as the repository's verification
   guide says. Note every PID you start.
2. Before dispatching, run your seed script against the local or development
   backend and read back what it left: the IDs and state each line uses go in
   the brief. Write down the PIDs you start and the `servidor` and `regla`
   commands you will run while the verifier works.
3. A receipts folder per verifier:
   `~/.development-system/private/verificacion/<ask>/<verifier>/`.
4. The test account: one the repository's seed or verification guide names,
   with the role the line needs. Its password never goes into a brief, a chat,
   a tool argument or Browse `execute` source (that source is journaled). Start
   the helper and name it in the brief:

   ```sh
   node scripts/servidor-clave.mjs <file-with-the-password> <product-origin> [port]
   ```

   It hands the password only to a page of that origin, on 127.0.0.1. The
   verifier runs `scripts/poner-clave-browse.js` inside `execute` when the
   password field is on screen. The helper is only for synthetic test accounts
   of a local product, lives for the task and is not a boundary against the
   agent. A real credential goes only through the owner's `browse secrets add`.
   Stop the helper by PID before you report.

## Browse runs in the owner's Chrome

He allowed it for verification. It is not isolated: every session shares the
profile's cookies, the console arrives mixed and all captures land in one
temporary folder. So each verifier:

- creates its own session (`session_new` with its own id and `allowedOrigins`
  set to the product origin only), passes that `session` on every call and
  ends with `session_delete`;
- touches only the tabs it opened, the product origin and the test account,
  never his open tabs or his accounts, and never signs out;
- when the product is already signed in, confirms on screen that the account
  is the test account before reading or changing anything, looking only at
  where the account is named and capturing nothing else until then; with
  another account it uses nothing, leaves every line NO ALCANZADO and says
  which account it saw;
- copies to its receipts folder only the capture file its own call returned,
  and takes no whole-screen capture.

Known traps, measured: `snapshot()` stops at 80 elements and does not see
pop-ups; at 390 the useful width is 375; a click on a submit button may time
out although it worked, so check the page before retrying; full-page captures
draw fixed bars in the middle of the page.

## Results

Each verifier leaves `resultado.json` and its captures. Read the file, open the
capture of every NO PASA and of every defect it lists under `visual`, and set
the line's verdict yourself: a verifier that calls a cut text «menor» and marks
PASA has reported a NO PASA of the look line.

- NO PASA: fix the cause and run again only that line and the lines the fix
  can touch. If a lint rule or a type could have caught the defect, add it in
  the same pull request. In Claude AF the parent opens the receipt and sends
  the fix to the same writer by `SendMessage`, or records «Rechazado: motivo»
  and keeps the real result: a rejection never turns a needed failure into a
  pass.
- Third NO PASA on the same line: stop patching. Diagnose the cause, leave the
  line NO PASA, tell the owner in the closing and continue with the rest.
- NO ALCANZADO: say why. Only the owner can waive it, and a waived line stays
  «no alcanzado».

Record the lines where the change already keeps its record:
`development-system registro` with each read case as `--necesario "N1: …"` and
`--caso "pass|fail: N1 <tried> => <seen, receipt>"` (or `--no-alcanzado`), AND
each real end-to-end functional check per affected actor and break-it case as
`--funcional "pass|fail|no-alcanzado: F1 <actor> | <tried & break-it> => <seen, receipt>"`
(or `--sin-funcional "<motivo>"` only when no live user/actor flow exists), and
on the ask's card with `development-system tarjeta renglon`. The closing lists
every line with its mark and receipt.

## Se ve bien

In Claude AF the verifier checks the look and the console; no visual council
and no other model is called. The two look lines stay, and five minutes is
never an automatic pass.

In Codex, after the affected screen lines pass, use the independent visual
critique in `design-quality`. Keep its approved high-effort roster and the
owner's direction. A score alone never reopens a round. Correct grounded
issues together and inspect the affected states. Visual critique cannot
replace the independent P0/P1 read or waive a failed line.
