---
name: ui-flow-map
description: Map an application's screens, visual states, overlays, and labeled transitions from code and live captures into a zoomable HTML canvas plus a coverage inventory. Use when asked for a visual map of screens, states, or user flows (full app, scoped flows, or before/after comparison); not for linear plan/delivery explainers (visual-explain) or acceptance checklists (verificar).
---

# Visual UI state-and-transition map

Produce two paired deliverables for a real application: a **zoomable self-contained HTML canvas** showing every screen/state with labeled transition arrows, and a **coverage inventory** separating live captures from code-only or mock states. Stay read-only on product code unless the user asks for fixes separately.

For visual deliveries, group affected transitions by user goal. Hand each
chapter to `evidence-capture` with actor, route, revision, environment and
terminal state. A screenshot inventory cannot stand in for a real recording.

## 1. Fix scope, mode, and datasets

Determine before inspecting code:
- **Mode:** `map` (full app or specific flows/roles) or `before-after` (scoped comparison after changes, pairing prior and updated captures per state).
- **Datasets / roles:** cover contrasting real states the user cares about (e.g., empty/new user vs populated/active user, distinct roles, mobile vs desktop when requested).
- **Output directory:** write the JSON packet, captures, HTML map, and markdown inventory to a private scratch or thread artifact folder; never commit temporary captures into the product repository unless requested.

Done when scope, mode, datasets, and output folder are concrete.

## 2. Audit source code first

Read the application's routes, views, state machines, dialogs/modals/drawers, validation/error branches, loading/empty views, permission guards, and session boundaries before touching the browser.

Build the draft state-and-transition graph grouped by user flow:
- Every reachable screen and meaningful visual state (`initial`, `empty`, `full`, `loading`, `validation`, `error`, `success`, `overlay`, `guard`, `mobile`, `session`).
- Overlays, menus, drawers, and dialogs shown over the parent screen that opens them.
- Every labeled transition: user action or system condition (`nav`, `success`, `error`, `overlay`, `guard`, `back`, `retry`), including cancellations, branches, and return paths.

Done when every screen, state, overlay, and transition in scope is mapped to its source file (`path:line`).

## 3. Capture real states live

Connect to or start an isolated local/preview instance with synthetic or authorized test data (never mutate production data, send real customer messages, or trigger paid charges).

Walk the running app with the authorized browser tool and capture PNG/WebP screenshots for every reachable state across the chosen datasets:
- Capture empty/new and populated/active views, open menus/dialogs/modals on top of their parent screen, validation and server errors, loading/fallback states, and permission/session redirects.
- For `before-after` mode, pair the pre-change capture (`beforeImage`) and post-change capture (`image`) on each modified state, keeping viewport size and dataset aligned.
- Record any real UX defects, dead ends, broken guards, or copy inconsistencies observed during the walk.

Always stop temporary servers/watchers started for capture and close temporary browser tabs before finishing.

## 4. Classify evidence honestly (3 levels)

Assign every node one explicit `evidence` level:
- **`captured`**: real screenshot taken live from the running app. Requires a readable raster image (`image`).
- **`code_only`**: confirmed in source code, not reproduced live (e.g., external email provider, R2 multi-session blobs, billing arrears, VAPID push, offline). Requires `unverifiedReason` explaining why; never supply a disguised screenshot or present it as live-verified.
- **`mock`**: optional illustrative mock **only when the user asks** to visualize unreachable states. Reproduces real component layout/copy via a raster mock image or structured `mockCard`, always carries `unverifiedReason`, and is visually badged `Mock ilustrativo` / `Illustrative mock` — never counted as `captured`.

Mark every transition `verified: true` only when that exact transition was observed live; otherwise `verified: false` (rendered dashed with `[código]` / `[code]`).

### Keep the denominator across revisions

Reuse stable IDs and freeze the first inventory before improving it. Separate
roles, datasets, viewports, guards, dialogs, empty/error paths and cross-user
handoffs. Compare `development-system cobertura --base original.json --actual
current.json --revision <full-sha> --entorno <environment> --json`. At capture
time record the exact product revision and environment on each observed node
and edge, plus the image SHA-256 on the node. Never copy a new revision onto
an old observation. Without the pair the comparison is historical only.
Inspect actual pixels, including after scrolling settles. Reject a blank or
unrelated image even if its digest matches. Keep captures inside their map
directory. Resolve each
missing state or transition explicitly. A renamed or retired step stays
visible. New screens cannot replace omitted ones. Exit 2 means coverage gaps.

Keep source components, server operation, permissions, verification recipe
and last observation with the node (see schema). Use those links to select
the callers of a changed primitive (`--archivo <project-relative-path>`,
repeatable, exact recorded paths only) and to order verification and video
chapters. Preserve the larger known scope when a delivery is only a subset.
A map of one slice never proves whole-app completeness.

## 5. Render the interactive HTML canvas

Read [references/schema.md](references/schema.md) and adapt [examples/sample-map.json](examples/sample-map.json) to write your map JSON packet, then run the bundled renderer:

```sh
node /absolute/path/to/ui-flow-map/scripts/render.mjs --input /path/to/map.json --output /path/to/flow-map.html
```

The renderer validates every reference, auto-lays out flows and cards (honoring optional `row`/`col` hints), embeds local raster images into one self-contained HTML file with zero external network requests, escapes all text/JSON against HTML injection, and prints a JSON receipt with counts and `sha256`.

Verify the generated HTML opens cleanly in a browser (zoom/pan, flow jumps, filters, search, inspector, HD lightbox, light/dark theme, and before/after toggle when applicable) with zero console errors.

## 6. Write the coverage inventory

Write a companion `inventario-cobertura.md` (or `coverage-inventory.md` in English) beside the HTML file containing:
1. **Coverage summary:** counts of flows, states (`captured`, `code_only`, `mock`), transitions (`verified` vs code-only), and before/after deltas when in `before-after` mode.
2. **Per-flow inventory:** states, routes, source pointers, and evidence status.
3. **Unverified / mock list:** every `code_only` and `mock` node with the concrete reason it was not reproduced live.
4. **UX findings (optional, read-only):** prioritized bugs (`P0`/`P1`/`P2`), frictions, dead ends, and what works well — never edit product code unless the user approves fixes in a follow-up step.

## 7. Deliver cleanly

- Link the full-screen self-contained HTML path, the coverage inventory path, and the raw captures folder.
- State clearly what was verified live vs code-only/mock, confirm temporary servers and tabs are stopped/closed, and include a `Verification scope:` line with real effects (or none).
- Never use `ui-flow-map` for linear plan/delivery visuals (use `visual-explain`) or acceptance checklists (use `verificar`).
