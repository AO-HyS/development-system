# Packet schema for `scripts/render.mjs`

Pass a single UTF-8 JSON file (`<= 2 MiB`) to:

```sh
node <skill-dir>/scripts/render.mjs --input /path/to/map.json --output /path/to/flow-map.html
```

Image paths (`image`, `beforeImage`) resolve relative to the directory of `--input` (or as absolute paths) and must point to readable regular raster files (`.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`; max `10 MiB` per file). The renderer embeds them as base64 data URIs so the output HTML is completely self-contained. `--output` is written exclusively (`O_CREAT | O_EXCL | O_NOFOLLOW`) and refuses existing files, symlinks, or hardlinks to prevent accidental overwrite.

## Top-level object

- `title` *(string, required, 1–140 chars)*: Map title shown in the toolbar and `<title>`.
- `subtitle` *(string, optional, <= 240 chars)*: App name, role, commit/environment, or scope note.
- `language` *(`"es"` | `"en"`, optional, default `"es"`)*: UI chrome language.
- `mode` *(`"map"` | `"before-after"`, optional, default `"map"`)*:
  - `"map"`: standard full or scoped state-and-transition canvas.
  - `"before-after"`: enables the global `Después / Antes / Comparar` switcher and lightbox slider for nodes with `beforeImage`.
- `columnsPerFlow` *(integer 2–6, optional, default `4`)*: Default wrap width when nodes omit explicit `row`/`col`.
- `flows` *(array, required, 1–30 items)*: Logical groupings of screens.
- `nodes` *(array, required, 1–200 items)*: Screens, overlays, and states.
- `edges` *(array, required, 0–600 items)*: Labeled transitions between nodes.
- `findings` *(array, optional, 0–100 items)*: Optional top-level UX audit findings shown in the Findings drawer.

## Flow object (`flows[]`)

- `id` *(slug `^[a-z0-9][a-z0-9_-]*$`, unique, required)*
- `title` *(string, required, 1–100 chars)*
- `subtitle` *(string, optional, <= 180 chars)*
- `color` *(hex `#rrggbb`, optional)*: Defaults to a rotating accessible palette.

## Node object (`nodes[]`)

- `id` *(slug `^[a-z0-9][a-z0-9_-]*$`, unique, required)*
- `flow` *(string, required)*: Must match an existing `flows[].id`.
- `title` *(string, required, 1–100 chars)*
- `route` *(string, required, 1–180 chars)*: URL route, deep link, or overlay target (e.g., `/auth/sign-in`, `Modal sobre /appointments`).
- `stateType` *(enum, required)*: `initial` | `empty` | `full` | `loading` | `validation` | `error` | `success` | `overlay` | `guard` | `mobile` | `session` | `other`.
- `evidence` *(enum, required)*:
  - `captured`: live screenshot observed in the running app. **Must** include `image`.
  - `code_only`: read in source code, not reproduced live. **Must** include `unverifiedReason`; **must not** include `image` or `beforeImage`.
  - `mock`: optional illustrative mock when explicitly requested. **Must** include `unverifiedReason` and either `image` (a mock raster render) or `mockCard` (safe structured wireframe). Never counted as live-verified.
- `image` *(string, conditional)*: Path to raster capture (required for `captured`, optional for `mock`, forbidden for `code_only`).
- `beforeImage` *(string, optional)*: Path to prior raster capture for `before-after` comparison (allowed only when `evidence === "captured"`).
- `mockCard` *(object, optional, only for `evidence === "mock"`)*: Safe text-only wireframe preview rendered via `textContent` when no mock PNG exists:
  - `heading` *(string, required, 1–80 chars)*
  - `lines` *(array of 1–6 short strings, each 1–120 chars)*
  - `cta` *(string, optional, <= 40 chars)*
  - `tone` *(`"neutral"` | `"warning"` | `"danger"` | `"info"`, optional, default `"neutral"`)*
- `dataset` *(string, optional, <= 60 chars)*: Role or fixture label (e.g., `"Paciente vacío"`, `"Paciente activo"`, `"Sobre pantalla"`).
- `sourceRef` *(string, optional, <= 180 chars)*: File/line pointer (e.g., `apps/web/src/views/login.tsx:42`).
- `notes` *(string, optional, <= 600 chars)*: Context shown in the inspector.
- `unverifiedReason` *(string, conditional, <= 400 chars)*: Required when `evidence !== "captured"`.
- `changeStatus` *(`"unchanged"` | `"fixed"` | `"changed"` | `"added"` | `"removed"`, optional)*: Visual badge for `before-after` or post-fix maps.
- `changeSummary` *(string, optional, <= 400 chars)*: Concise description of what changed before -> after.
- `findings` *(array, optional, 0–10 items)*: Node-scoped UX findings `{ severity: "P0" | "P1" | "P2" | "keep", summary: string }`.
- `row`, `col` *(non-negative integers, optional)*: Explicit grid position inside its flow; omit both for automatic row wrapping.

For reusable inventories give each distinct context its own stable ID. Use
`role` and `viewport` (short strings) alongside `dataset`. Keep components
in `sourceRef` and optional `components` (array of project-relative paths).
Record server operation, access boundary, reproduction action,
candidate and last observed UTC in `notes`. Avoid real identifiers. Optional
inventory metadata need not appear in the renderer. Store only anonymous
routes and labels, with captures inside the packet folder.

### Versioned observations

For a current comparison, write `revision` (full lowercase Git SHA, 40 or
64 hex characters) and `entorno` (1–60 ASCII letters, digits, dots, underscores
or hyphens) on each captured node and each observed edge. On each captured
node also record `imageSha256` (64 lowercase hex characters) from the final
privacy-safe image bytes. Identify the build actually observed. A repository
HEAD alone is insufficient when local changes or a different deployment
could be running. Never infer these fields from the packet or from an endpoint.

`cobertura` checks current observations when both command options are present.
Without them it inventories history. Rendering alone never checks freshness.
Keep local images below the map directory, without links. The comparison
allows 10 MiB per file and 256 MiB of full image reads in total. If needed,
split the inventory by flow with a complete index, retaining cross-flow steps
with both endpoints. Preserve the original denominator.

## Edge object (`edges[]`)

- `from` *(string, required)*: Source `nodes[].id`.
- `to` *(string, required)*: Target `nodes[].id`.
- `label` *(string, required, 1–90 chars)*: Trigger action or condition (e.g., `"Click Guardar"`, `"HTTP 401"`, `"Cerrar (Esc)"`).
- `kind` *(enum, optional, default `"nav"`)*: `nav` | `success` | `error` | `overlay` | `guard` | `back` | `retry`.
- `verified` *(boolean, required)*: `true` only if observed live; `false` renders a dashed amber arrow with `[código]` / `[code]`.

## Top-level Finding object (`findings[]`, optional)

- `severity` *(`"P0"` | `"P1"` | `"P2"` | `"keep"`, required)*
- `title` *(string, required, 1–100 chars)*
- `summary` *(string, required, 1–400 chars)*
- `nodeId` *(string, optional)*: Links directly to a node in the canvas when clicked.
