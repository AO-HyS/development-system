# Development contract 4.30.0

This profile supersedes mandatory governance as the default. Historical contracts remain immutable.

## Advisory development profile

Follow coding-orchestration/references/jev-advisory.md. Jev advises at useful
routing, decision and correction boundaries. The parent decides, dispatches with
native host tools, integrates and verifies. No Jev per-tool or Stop gate is active.
An unavailable or malformed classification records failure; the parent can
continue authorized work with an explicit rationale. Advice never grants
permission, proves execution, or substitutes for independent review and evidence.

Keep one writer per surface; parallelize only disjoint eligible work. Preserve
historical runs and unresolved ownership without treating them as new-run gates.
Do not resume or silently revalidate an older governed run under this profile.
The obsolete automatic controller remains disabled. OpenCode is not a default.

A roster requests model, effort and speed; actual host/provider metadata establishes
observed identity and tier. Report missing metadata as unknown. No silent fallback.
Use the current cross-family risk reviewer below. Optional coordinator effort changes use the
native host and retain actual observations; they require no Jev permission token
and do not establish cache reuse without provider evidence.

For nontrivial delivery, provide a readable HTML report using the installed
working-backwards report helper, including behavior passed/failed/not reached,
elapsed time, evidence and material gaps. Use the approved AO HyS r5/p2 presentation
shared with questionnaires, contextual questions, browser drafts and revisioned batch submission. Markdown is
supplementary. Deliver reports durably: render them in the owning T3 thread or
give their persistent path. A temporary tunnel is optional; when used, state its
actual URL and expiry and never make it the only delivery. Keep secrets and
private transcripts outside any served directory. A report is not acceptance evidence.

## Installation and recovery

The manifest explicitly selects advisory-parent-execution. Setup removes only managed Jev handlers, preserves unrelated guards and records a reversible transition. Reinstall retains its original rollback boundary. Rollback preflights backup bytes and hook drift before writes. Old runs remain historical without granting new execution or acceptance.

## HTML report continuity

Contract 1.40.0 supersedes the field-notebook report presentation with the approved AO HyS r5/p2 shared report and questionnaire template (docs/design/report-template-brief.md). Reports lead with a summarized result and visible next steps; reports and questionnaires share warm AO HyS light/dark palettes, a visible persistent theme control and contextual questions. Composers close without sending, retain nonempty drafts and support deletion. Enviar saves a revisioned batch when served and also copies it, reporting save and clipboard outcomes separately. Existing question schemas, storage and same-origin security boundaries remain. Browser drafts, revisioned batch submissions, file-open copy/download, maps, charts, media, themes and offline assets remain. Opening a report grants no implementation or release authority.

## Repository preparation correction

Repository adapter generation is retired. Read product AGENTS.md, README and task-relevant docs; no replacement index is required. The paired skill catalog is 0.114.0.

## Automated tests and evidence

No automated tests anywhere: do not create, run or restore them; delete them
when found (`check-no-tests` and the guard enforce this). Every task includes
real verification without being asked: computer use, browser, and the
repository's verification CLI and feature map. Report passed / failed / not
reached with evidence.

## Headroom transport evidence

Headroom is an explicit same-account per-invocation option. Keep the existing
Codex binary and CODEX_HOME, preserve caller arguments, and request lossless,
cache-conservative operation. Provider cache reuse can still change request
bytes; do not promise byte identity. Keep native usage from the parent and every
actual descendant separate from proxy counters, and separate requested model or
tier from observed identity. Use launch/completion events instead of polling.
Proxy counters and token deltas are descriptive; without complete controlled
evidence, do not claim Headroom caused savings.

## T3 app-server launch correction

Place the Headroom provider overrides after the app-server subcommand. Codex applies command-line configuration in this position when T3 supplies its own -c settings. Ordinary exec argument ordering remains unchanged. This corrects launch configuration; transport coverage and provider usage still require observed evidence.

## Claude Code harness

Claude Code is a native harness. Catalog 0.114.0 links every catalogued skill into .claude/skills from its installed copy. ~/.claude/CLAUDE.md is an operator link to the shared ~/.codex/AGENTS.md, which carries a short Claude Code host section. The destructive-command guard covers Codex hooks and Claude Code user settings. Headroom per-invocation launch is available for Claude Code. Plugins, MCP servers and other Claude settings remain operator configuration outside this manifest. File installation does not prove discovery, loading or behavioral influence.

## Authorized Claude Code account recovery (1.39.0)

For Claude Code review and computer use, the operator explicitly authorizes the
local Codex credential-home sequence followed by a fresh native Claude role.
Run codex-review once; it discovers existing profiles without copying credentials
and records at most two sequential profile attempts. Read receipt.json as well as findings.
When status is fallback_required and fallback.eligible is true, immediately
dispatch reviewer (plan, diff or security), visual-reviewer (image review) or
browser-qa (computer use) through the native Agent tool with the original packet.
Copy fallback.prompt verbatim from the receipt; it contains the original packet
and Codex fallback:, Codex fallback receipt: and Codex fallback packet: lines.
The guard verifies the full dispatched packet, hash, root, mode and Task-Id and
rejects resume so the native agent stays fresh. Computer-use fallback receipts
are admitted once only; a consumed receipt requires reconciliation, not replay.
Do not let a failed Codex attempt silently omit the independent review or absorb
it into the coordinator. Preserve the endpoint and actual capability requirements.
Cancellation, safety refusal and uncertain computer-use effects are not fallback
permission: reconcile observed state before more actions. If the native role lacks
vision or an authorized browser, retain the gap and continue independent work.
Report the provider change and actual or unknown identity. This explicit Claude
exception does not change restricted Codex-only tasks or Headroom's same-account
per-invocation contract. HOME installation does not prove live host loading.



## Shared tooling without repository adapters

Use the global development-system installation for agent work, reports and skills. Discover repository context from AGENTS.md, README and task-relevant docs. No generated adapter or mandatory replacement index. Product-local dependencies provide explicit versioned CI checks only. T3 owns delegated tasks, history, preview and weekly scheduling; run-worker is optional external CLI recovery, never a T3 task route. Legacy launchd enable and adapter generators fail before writes. Setup and rollback reconcile package, contract, catalog, managed hooks and launchers as one serialized recoverable transaction. Run doctor and record actual package/renderer provenance; file-copy success is not operational loading.


## Active release and maintenance

Historical release narratives are superseded; consult immutable contract 1.41.0 for history. The current skill catalog is 0.114.0. Use the installed report helper with passed/failed/not reached and Verification scope in Detail. Keep stable review task IDs, complete receipt validation for declared fallback and one source writer per surface. Record correction root causes with development-system mistake add; repeated incidents propose a code or guard control. The steward records collection separately from recommendation resolution, deduplicates repository plus stable changeId across revisions, and admits at most one useful reviewed PR per repository only with an explicit clean revision and no active writer. Use one scheduler; preserve private history. No automatic merge, release, deployment, product writes, automated tests or evals.

## 4.30.0: Kody MCP/CLI Guardrails, 3-Host Audit & Antigravity Dangling Symlink Fix

Contract 4.30.0 (catalog 0.114.0):

- **Kody MCP & CLI guardrails (`global-agent-guardrails` policy `3.2.0` / MCP `2.2.0`)**:
  - `mcp-guard.mjs` and `mcp-policy.json` inspect `kody/api` (`operationId`) and
    `kody/execute` payloads across Claude, Codex, and Antigravity, blocking real
    outbound messages (WhatsApp/email), billing/spend mutations, destructive
    deletes, and secret/account-security mutations while allowing safe reads and
    curated memory operations.
  - `policy.json` adds matching CLI stops for `kody` / `npx @kodycodes/cli`
    (`secret get --reveal`, billing/spend, real messaging, destructive deletes),
    and `src/guardrails.mjs` exercises Kody allow/deny probes in `guardrails-audit`.
- **Kody & 3-host observability (`src/contexto-t3.mjs`, `development-steward` `audit-mcps.mjs`)**:
  - `contexto-t3.mjs` records `kody` MCP tool events alongside `executor`.
  - `audit-mcps.mjs` classifies `kody` routes and reports dangling symlinks under
    `.gemini/config/skills`, `.agents/skills`, and `.codex/skills` read-only.
- **Antigravity dangling symlink cleanup fix (`src/skills.mjs`)**:
  - `synchronizeSkillCatalog` now treats `brokenSymlinkCleanup` entries pointing
    inside paths queued in `catalog.cleanup` as broken (even when temporarily
    restored by `rollbackSkillSync`) and adds `.gemini/config/skills/executor-shared`.

## Historical notes through 4.29.0 (superseded where the current contract differs)

## 4.29.0: Exact Upstream SHA Guard, Emil Skills Consolidation, Impeccable 4.13.22 & Jakub Updates

Contract 4.29.0 (catalog 0.113.0):

- **Shift-left 40-hex upstream SHA guard (`src/skills.mjs`)**:
  - `validateSkillCatalog` now rejects any catalog `>= 0.113.0` whose
    `source.upstreamReference.commit` or on-disk `upstream.json` `commit`
    is not a 40-character lowercase hex SHA (or disagrees between catalog and
    `upstream.json`), preventing floating branch refs such as `"main"` from
    ever entering a published catalog again.
- **Exact SHA pinning for `tla` and `ui-research`**:
  - Re-pinned `tla` (`aidenybai/tla-ts@d3a5d1075632`) and
    `ui-research` (`emilkowalski/skills@3ee2f065beba`) to
    exact 40-hex commit SHAs while preserving all local `UPSTREAM.md`
    adaptations (zero automated tests in `tla`, condensed boilerplate in
    `ui-research`).
- **Emil Kowalski skills consolidation (`emilkowalski/skills@3ee2f065beba`)**:
  - Updated 12 active Emil skills (`emil-design-eng` with `RECIPES.md` +
    `TECHNIQUES.md`, `improve-animations` with `FIND.md` / `INTERRUPT.md`
    / `PERFORMANCE.md` / `REMOVE.md` / `REVIEW.md` / `RULES.md`,
    `animate-expo`, `animation-vocabulary`, `apple-design`, `ask-emil`,
    `break-ui`, `choreograph`, `emil-prototype`, `fix-layout-shift`,
    `gestures`, `mobile-native`).
  - Retired the 6 consolidated upstream animation skills
    (`animation-performance`, `emil-animate`,
    `find-animation-opportunities`, `interrupt-ui`, `remove-animations`,
    `review-animations`) and added their managed destinations to
    `catalog.cleanup`.
- **Impeccable `4.13.22` + Jakub Krehel accessibility/layout/typography updates**:
  - Synced `impeccable` to `pbakaus/impeccable@5b8a57f563a2`
    (engine `0.1.57`) and updated `better-accessibility`, `better-layout`,
    and `better-typography` to `jakubkrehel/skills@0c1a63218beb`.

## Historical notes through 4.28.0 (superseded where the current contract differs)

## 4.28.0: Bloodshot Default Video & Motion Engine (`video-bloodshot`), Animated Tour Cards & Updated Video Skills

Contract 4.28.0 (catalog 0.112.0):

- **New native skill `bloodshot` (`artifacts/4.28.0/skills/internal/bloodshot/`)**:
  - Makes Bloodshot (Metal GPU / Blood code-first video engine) the default
    motion graphics, kinetic typography, real-clip compositing, `--set`
    variant, contact-sheet (`sheet`), and WCAG/audio QA engine wherever it
    applies, while keeping live UI capture strictly real and keeping project
    sources outside product repositories.
- **New CLI module `development-system video-bloodshot`**
  (`doctor`, `reel`, `render`, `sheet`, `qa`):
  - **Marketing MX `9:16` reel builder (`video-bloodshot reel`):** composites
    real recorded app clips inside strict Reels/TikTok safe zones (`>=240 px`
    top, `>=380 px` bottom, `>=140 px` right), enforces visible `Datos de
    demostración` chip, runs CoreText `measure` overflow checks + `validate
    --preflight` before rendering, supports allowlisted `--set k=v` A/B
    variants without recompiling, masters audio to `-16 LUFS`, builds labeled
    contact sheets, and gates output with `video-check --strict`.
  - **Arbitrary JSON render, contact sheets, and WCAG/audio QA:** `render`,
    `sheet`, and `qa` expose native Bloodshot tooling directly under
    Development System gates.
- **Upgraded `development-system video-tour` with Bloodshot defaults**:
  - Sets `app.cardEngine` default to `"bloodshot"` for Metal GPU animated
    editorial chapter transition cards, with automatic clean fallback to Chrome
    + FFmpeg + warning telemetry when Bloodshot is unavailable on another host.
  - Adds `surface: "bloodshot"` chapters (`bloodshotProject` JSON or
    `bloodshotFilm` `.blood` + `params`) for intros, outros, and animated
    architecture diagrams stitched into the same Gemini TTS + `FFMETADATA1` +
    `-16 LUFS` + `video-check --strict` pipeline.
- **Updated video skills (`marketing-video-production-mx`, `product-tour-video`, `evidence-capture`)**:
  - Promotes Bloodshot as primary default engine across marketing reels, tour
    chapter cards/intros, non-UI architecture summaries, and contact sheets
    while preserving real live UI capture for all interactive app flows.

## Historical notes through 4.27.0 (superseded where the current contract differs)

## 4.27.0: Programmatic Product-Tour Video Engine (`video-tour`), Strict Video Gates (`video-check --strict`) & `product-tour-video` Skill

Contract 4.27.0 (catalog 0.111.0):

- **New native skill `product-tour-video` (`artifacts/4.27.0/skills/internal/product-tour-video/`)**:
  - Dedicated trigger for evergreen, shareable full-app walkthrough videos across
    every role and viewpoint (default: full app; optional `--solo-flujo <flow>`
    for a single flow), written for any external viewer («Mira, esto es lo que
    hace la aplicación») — never owner-directed or dev-jargon narration.
  - Stores reusable per-app recipes outside app repositories under
    `~/.development-system/private/tours/<slug>/tour.json` (preserving
    `check-no-tests = 0`).
  - Mandates chunked multimodal cross-review (`gemini-helium medium`) directly
    over the final assembled MP4 (frames + audio), never 4-frame contact sheets
    alone.
- **New programmatic CLI engine `development-system video-tour`**
  (`init`, `lint`, `build`, `chapters`):
  - **Shift-left copy & schema lint (`video-tour lint`):** blocks owner-directed
    phrasing («Alejandro», «pediste», «hicimos») and internal engineering labels
    before spending TTS or recording time.
  - **Audio-first Gemini TTS with SHA-256 disk cache:** synthesizes Mexican
    Spanish narration first (`GEMINI_API_KEY`, never robotic OS voice), caches by
    content hash, and paces live capture at natural `1.0x` speed without
    destructive `setpts` speedups.
  - **Live beat assertions during CDP capture:** aborts immediately with a
    diagnostic screenshot if a beat lands on the wrong URL, leaves a spinner or
    disabled `...` button visible, has broken images (`naturalWidth === 0`),
    wrong light/dark theme, or forbidden internal text in the DOM.
  - **Incremental chapter re-render (`--solo-capitulo <id>`):** re-captures
    only the failed chapter while reusing cached voice and untouched chapters.
  - **Broadcast assembly:** editorial role-transition cards, `FFMETADATA1`
    chapter markers, 2-pass linear `loudnorm` (`-16 LUFS`, `48 kHz` AAC),
    and shareable chapter index (`video-tour chapters`).
- **Upgraded `development-system video-check --strict`**:
  - Adds deterministic 100%-frame FFmpeg probes (`blackdetect`, `freezedetect`,
    `silencedetect`, EBU R128 loudness/peak, CFR verification, and A/V duration
    alignment) returning exact timestamps on failure.

## Historical notes through 4.26.0 (superseded where the current contract differs)

## 4.26.0: 100% Mexico Business, Market Research, Landing Copy, Campaign Video & Safe Growth Skill Suite + 3 P1 Gate Locks

Contract 4.26.0 (catalog 0.110.0):

- **4 native 100%-Mexico skills (`artifacts/4.26.0/skills/internal/`)**:
  - `market-research-mx`: classifies which of the 5 real markets inside Mexico
    applies (micro-negocio de oficio, profesionista independiente, maestro SEP
    vs colegio/clínica, PyME B2B, B2C by AMAI NSE & plaza), enforces official MX
    primary sources (INEGI CE, DENUE SCIAN, ENOE without mixing people and
    establishments, ENIGH, AMAI, AMVO, IFT, Banxico), bans invented statistics,
    and adds Mexican *Mom Test* field validation before building.
  - `business-plan-finance-mx`: MXN-anchored pricing (never USD conversion),
    IVA 16% (included vs B2B), RESICO/ISR/CFDI 4.0, real MX payment processor
    fees (Mercado Pago, Stripe MX, SPEI, OXXO, MSI), Mexican seasonality,
    12–24m cash flow in 3 scenarios, and upfront unviable-economics alerts.
  - `marketing-video-production-mx`: 9:16 Reels/TikTok, 4:5 statics, and live
    product demos on the $0-extra stack (Nano Banana, Google Flow watermark
    check, Gemini TTS Mexican Spanish, FFmpeg/Remotion), codifying all Central
    Belleza hard-won guardrails (single-brand continuity, safe zones top>=240px
    / bottom>=380px, mute-first captions, linear -16 LUFS, `Datos de
    demostración` chip, 4 UTMs, mandatory `video-check` + multimodal review).
  - `safe-campaigns-mx`: autonomous, safe MX acquisition and organic growth
    (Meta `Lead`/conversion never Traffic, 4 UTMs + PostHog, ban Audience
    Network & Pangle, per-creative MXN stop-loss, safe organic cadence 3–4/wk,
    >=60% real product, zero browser automation on Instagram, zero spend without
    owner approval).
- **28 curated MIT marketing skills (`coreyhaines31/marketingskills`) adapted
  for Mexico**: adds `product-marketing` (shared `.agents/product-marketing.md`
  source of truth per repo), `copywriting`, `copy-editing`, `cro`,
  `site-architecture`, `signup`, `onboarding`, `paywalls`, `pricing`,
  `offers`, `marketing-plan`, `customer-research`, `competitors`,
  `competitor-profiling`, `marketing-psychology`, `churn-prevention`,
  `ab-testing`, `ads`, `ad-creative`, `seo-audit`, `ai-seo`,
  `content-strategy`, `emails`, `marketing-loops`, `referrals`,
  `analytics`, `conversion-tracking`, and `social` — filtered of US-only
  bloat, trimmed to compact 1-line `/doctor` descriptions, and overlaid with
  mandatory Mexico-only rules.
- **3 P1 gate hardening fixes**:
  1. `src/niveles.mjs`: `contentHit` checks `base` on modified files too
     so deleting a guarded pattern like `requireAuth(` cannot downgrade a PR.
  2. `src/listo.mjs`: `listo --produccion` checks that every first-parent
     commit on `develop` in range belongs to a merged PR (catches direct
     pushes / fast-forwards without a PR).
  3. `src/registro.mjs`: requires `--autor` on all new records after
     `AUTOR_CUTOFF_ISO` so `lector !== autor` independence cannot be skipped.

## Historical notes through 4.25.0 (superseded where the current contract differs)

## 4.25.0: Measured Factory Opus 5.6 promotion, listo/registro P0/P1 gate hardening, and antigravity-link skills.json inherits support

Contract 4.25.0 (catalog 0.109.0):

- **`factory/claude-opus-5-6 high` promoted to `measured`**: controlled
  benchmark against `Opus 5.5 high`, `Neon high`, `Helium high`, and
  `Astra 6.3 xhigh` established `factory/claude-opus-5-6 high` as #1
  independent pixel/visual judge (22.6s active, 7/7 seeded defects, 0 FP —
  1.46× faster than Opus 5.5 and 2.37× faster than Neon high) and as a measured
  deep security/gate-bypass P0/P1 reviewer (139.5s, 2 P0 + 1 P1 live-reproduced,
  0 FP) complementing `codex/gpt-6.3-astra xhigh` (75.8s, functional P0/P1).
  `antigravity/gemini-4-neon high` remains mandatory when Opus writes UI.
- **`listo` & `registro` P0/P1 gate hardening**:
  1. `listo --produccion` refuses `--base` other than `main` unless
     `--sin-estado` is set, preventing empty-range green production statuses.
  2. `listo <pr>` skips publishing `listo para fusionar` (and `develop`
     cycle persistence) when the PR's base branch is not `develop`, preventing
     stacked or side-base PRs from overwriting `develop`'s commit status.
  3. Informational `smoke` lookup in `listo` catches transient GitHub API
     errors (`no consultable`) instead of blocking `develop`, while keeping
     `listo --produccion` fail-closed.
  4. `registro` (including `--lote`) pre-validates every target PR against
     its existing comment history via `evaluateRegistroHistory` BEFORE posting
     any comment, rejecting incompatible actor swaps or dropped functional IDs.
- **`antigravity-link` `skills.json` `inherits` support**: recognizes T3
  Antigravity ACP's startup `{"inherits":[{"path":"~/.gemini/config/skills.json"}]}`
  format in `auditAntigravityLink` while continuing to fail closed if the
  inherited target does not resolve to canonical `~/.gemini/config/skills.json`.

## Historical notes through 4.24.0 (superseded where the current contract differs)

## 4.24.0: Helium roster promotion, opt-in multihilo (large-migration), verify-before-review, video-check + multimodal review, TLA-ts, shift-left, /doctor trims, and registro/listo P0/P1 fixes

Contract 4.24.0 (catalog 0.109.0):

- **`gemini-helium` roster promotion & `Opus 5.6` provisional visual route**:
  promotes `antigravity/gemini-helium` across the 4 measured benchmark lanes
  (`low` code mapping 22.0s, `medium` multimodal video QA 26.1s 5/5 defects,
  `high` mechanical execution 44.5s 9/10 blind — 3.0× faster than DeepSeek
  Flash Fast, `xhigh` hard logic 9/10 blind vs 8/10 Neon), keeps
  `antigravity/gemini-4-neon` (`medium` daily / `high` architecture) as the
  normal orchestrator and `codex/gpt-6.1-terra low` as primary browser/CU
  (16.7s, 2.5× faster than Helium), and adds `factory/claude-opus-5-6`
  (`high` visual / `medium` implementation) as provisional runtime-observed
  route on Factory Droid Team (not yet available in Antigravity).
- **Modo multihilo (explicit opt-in via `large-migration`)**: keeps normal
  tasks lean and direct; ONLY when the owner explicitly asks for «multihilo» /
  «formato multihilo», triggers `large-migration` (coordinator + N disjoint
  worktree lanes + 30-min `pulso` heartbeat with auto-disable and cleanup).
- **Verify-before-review pipeline & Definition of Done**: runs real live
  functional verification (`verificar`) across all derived actors BEFORE
  spending the independent P0/P1 read, adds Paweł Huryn's finding adjudication
  before re-opening writers, keeps `normal` PR merges fast to `develop`
  without PR-by-PR blocking, and forbids closing «Ya terminé» with unverified
  functional lines from «Terminado».
- **Video on demand + strict quality**: removes mandatory automatic video
  recording on every UI change; when the owner asks for a video, adds
  `development-system video-check <mp4>` (validating `h264`, `yuv420p`,
  `faststart`, `fps <= 120`, `aac` audio, and inline T3 embed
  `![label](/abs/path.mp4)` without `file://`), optional validated
  `--video` support in `registro`, and mandatory multimodal video
  cross-review (`gemini-helium medium`, frames + audio) before handoff.
- **`shift left` + `tla` (`tla-ts`) + `/doctor` trims & curated bookmarks**:
  adds `tla` (TypeScript → TLA+ formal model checking on critical
  state/concurrency paths without automated tests) and `ui-research`; wires
  `shift left` into `correct`, `sentry local` into `diagnosing-bugs` /
  `verificar`, `interactive-widget=resizes-content` into `mobile-native`,
  `@view-transition` into `good-css`, theoretical-max & benchmark audit into
  `benchmark-checklist`; fixes stale `Sol 6.1` refs in `flow-code-review`
  and `behavioral-evidence`; retires banned `agent-browser`; and trims ~56 KB
  of redundant prose across 12 core skills.
- **`registro` & `listo` P0/P1 hardening**: fixes actor-swap laundering in
  `evaluateRegistroHistory` (oldest-first pinning), same-second timestamp tie
  order in `registrosOf` (`comment.id` tie-breaker), pre-cutoff comment edit
  bypass (`updated_at` check), trailing truncated `ds-registro:v1` marker
  handling, and hotfix `config/niveles.json` trust boundary in
  `listoProduccion` (reads from trusted `baseBranch`).

## Historical notes through 4.23.0 (superseded where the current contract differs)

## 4.23.0: Mandatory real end-to-end functional review and uncapped senior-role In Your Own Words

Contract 4.23.0 (catalog 0.108.0). Upgrades `in-your-own-words`,
`verificar`, `config/global-instructions.md`, and `development-system registro`
/ `listo`:

- **`in-your-own-words`**: dynamically derives every affected actor directly
  from the ask (no static per-repo actor lists), includes explicit flow/UI
  break-it cases in `Terminado.`, and removes the artificial 1-item cap in
  `Mejoraría.` so the agent adopts the matching senior role (Lead Developer,
  Staff Architect, Product Designer, etc.) and lists all worthwhile concrete
  improvements with their real tradeoffs.
- **`verificar` & global contract**: separates static P0/P1 security reads from
  mandatory **real end-to-end functional review** on the live running product
  across every derived actor, actively trying to break the UI and flow, checking
  real effects on the other end (DB, email, OG metadata, WhatsApp, shared link),
  and recording real walkthrough video plus durable functional receipts.
- **`registro` & `listo`**: adds backward-compatible `--funcional` /
  `--sin-funcional` evidence fields to `ds-registro:v1` records so new
  records require functional receipts and `listo --produccion` blocks `main`
  on missing or failed functional checks.

## Historical notes through 4.22.0 (superseded where the current contract differs)

## 4.22.0: Studio Flow redesign and multi-select for Grill Me questionnaire

Contract 4.22.0 (catalog 0.107.0). Upgrades `grill-with-docs` to
the owner-approved Studio Flow HTML questionnaire: strictly one centered reading
column at every viewport width (with proportional scale for wide desktop monitors
and phones), offline embedded Geist variable typography under the existing strict
`font-src data:` CSP, calm light/dark modes, sliding «Una por una» ↔ «Todas»
mode toggle, clickable step rail for jumping back, keyboard shortcuts (`A`–`Z`,
`Enter`, arrows), direct inline comments, and backward-compatible `multiple: true`
multi-select (`choices` + `choice`) while preserving reports, previous versions,
draft isolation, conflict recovery, and same-origin server security.

## Historical notes through 4.21.0 (superseded where the current contract differs)

## 4.21.0: DeepSeek V4.1 Flash Fast (1214) in fast-execution and code mapping

Contract 4.21.0 (reusing catalog 0.106.0). Adds
`opencode-go/deepseek-v4.1-flash-fast` to `fast-execution` (`high`, 6.8s vs 13.9s
Hydrogen and 38.7s GLM in local T3 screen; bounded packets due to ~5x Go quota)
and `research` / `code-mapping` (`low`, 5.3s vs 9.8s Hydrogen and 17.5s GLM),
registers it in `hostProfiles.t3.measuredSourceWriters` and
`scripts/estado-t3.mjs`, keeps `opencode-go/glm-5.3-flash` (`high`) for massive
1x-quota mechanical batches, leaves standard `deepseek-v4.1-flash` out (slower
than GLM in both screens), and aligns `hostProfiles.t3.primaryComputerUse` with
`gpt-6.1-terra` `low`.

## Historical notes through 4.20.0 (superseded where the current contract differs)

## 4.20.0: read-only MCP inventory and host parity inside weekly Development Steward

Contract 4.20.0 (catalog 0.106.0). Adds a zero-dependency read-only
MCP audit script (`scripts/audit-mcps.mjs`) and weekly `mcp-inventory` check
inside `development-steward` so the existing Monday 09:00 Steward reports
direct routes (such as Convex) vs Executor, pinned local package versions,
floating `@latest` specs, `browse` version, and parity gaps across Codex,
Claude Code, Antigravity, and OpenCode for Check-in approval without adding
extra scheduled jobs or exposing secrets.

## Historical notes through 4.19.0 (superseded where the current contract differs)

## 4.19.0: two-lane browser rule and Terra low primary for computer-use

Contract 4.19.0 (reusing catalog 0.105.0). Sets an explicit two-lane
web rule in global instructions and Antigravity orchestration: T3 Preview for
local and own app previews; OpenCode Browse MCP (real signed-in Chrome, updated
to 0.4.0) for external dashboards and signed-in sites, avoiding `agent-browser`
or duplicate Chrome profiles. Promotes `codex/gpt-6.1-terra` `low` to primary on
the `computer-use` route based on measured median latency (45.7s vs 104.3s GLM).

## Historical notes through 4.18.0 (superseded where the current contract differs)

## 4.18.0: reusable Estudio Cobalto video renderer and Gemini TTS mono MIME fix

Contract 4.18.0 (catalog 0.105.0). Bundles the zero-dependency
1080p Estudio Cobalto renderer (`scripts/render-estudio-cobalto.mjs`) inside
`evidence-capture` for non-UI delivery videos and real-clip wrappers, reading
optional local private illustrations from `~/.development-system/private/video-template/`
without ever committing private media to Git. Fixes `in-your-own-words/scripts/grabar.py`
to accept `channels=1` in Google Gemini 3.1 Flash TTS `audio/l16` responses.

## Historical notes through 4.17.0 (superseded where the current contract differs)

## 4.17.0: simpler daily flow, live voiced video and direct Gemini audio

Contract 4.17.0 (catalog 0.104.0). Daily runs keep one repo and
bounded goal per thread plus the four defences (lint, types, one P0/P1 read and
real verification). Optional helpers (`retomar`, `ruta`, `contexto`,
`cobertura`, `tarjeta`, `aprender`) stay on demand, with `aprender` running
in weekly `development-steward`. Visual deliveries use live app recordings as
a real user sees them (no mocks) with concise Gemini voice narration. Audio to
Google Drive triggers on natural requests («hazme un audio», «dame un audio»,
«agrega una grabación») using `GEMINI_API_KEY` directly.

## Historical notes through 4.16.0 (superseded where the current contract differs)

## 4.16.0: feedback from real work, visual delivery and voice

Contract 4.16.0 (catalog 0.103.0). This section supersedes prior
routing and delivery notes. Codex Astra 6.3 xhigh checks P0/P1 harm for Neon
or Claude authors. Neon High checks Codex authors. Use a fresh reader and
at most one focused re-check. Opus 5.5 High judges the pixels, Neon High if
Claude made the UI. For visual changes include a short recording of the real
task. Save a private voice summary only on request and keep the text. At
close, compare controls to real opportunities with aprender. See docs/entrega.md.
Keep the previous verified installation available for rollback.

## Historical notes through 4.15.0 (superseded where the current contract differs)

## 3.0.0: libre

Contract 3.0.0 (catalog 0.83.0). Owner decisions of 2026-11-14 and 2026-11-15: «la meta es que sea rápido, funcione bien y que reduzca el costo, en ese orden», «sí podemos quitar los candados… sin obligarlo a nada, incluyendo los hooks de seguridad», «El plan ya lo puedes implementar». Design ds-libre-propuesta-20261115 v4, accepted in a cross review (four rounds, Sol 6.1 High). Where an earlier section of this contract tells the agent how to plan, delegate, review or gate a change, this note and the installed global instructions replace it.

- The model chooses how to work: the global instructions are one page (what the owner wants, the standing decisions, what every change goes through, the five stops, how to close). Skills, agents and tools stay installed and none is required. The practices of each product live in its repository.
- Fewer hooks: the roster guard (PreToolUse, PostToolUse, SubagentStop) and the stop gate are no longer wired on Claude Code or Codex; an install removes their managed entries and keeps every unrelated one. Their runtime files stay installed, unwired.
- A small command lock: it blocks production (push or merge to main, production deploys, releases), destruction of uncommitted or untracked work, a forced push to develop or main, new spend, reading the secrets folder and automated test files. It no longer blocks what it cannot read. Production passes with `DS_PRODUCCION="<the owner's words>"` and destruction the owner ordered with `DS_ORDENADO="<the owner's words>"`; both are logged.
- Three levels from the paths a change touches (`config/niveles.json`, read from the base branch): critical needs one independent read that lists the necessary cases, those cases run for real and a record before merging; normal merges into develop at once and stays «sin verificar» until one batch read at the end of the session; mechanical needs lint and typecheck only.
- Codex: its review has finished on a commit of the pull request and every thread is answered; a rejected P0 or P1 makes the change critical; one 15-minute clock that never restarts.
- A QuickE2E smoke runs for every change to an app or the backend (`development-system smoke`), is published as the commit status `smoke`, never blocks a merge into develop and is required for production.
- `development-system listo <owner/repo#n>` evaluates all of it on the exact head and publishes the commit status «listo para fusionar»; `development-system registro` writes the record as a pull request comment; `development-system listo --produccion <owner/repo>` publishes «listo para producción» only with nothing pending in the range.
- Fable 5.2 leaves the routine; the independent read is Sol 6.1 High.

Rollback: three separate steps, each reversible on its own. Reinstall 2.15.0 (it restores the complete tuple, the hooks included); remove the two required statuses from the GitHub rules (the previous rules are saved under `~/.development-system/private/cross-review/ds-libre-propuesta-20261115/github-before/`); delete `config/niveles.json` from a repository.

Everything else is 2.15.0.

## 3.1.0: no Codex thread left behind after the merge

Contract 3.1.0 (catalog 0.83.0, unchanged). Owner decision of 2026-11-16: «Sí adelante», to «pongo en el Development System la regla de no cerrar un PR con hallazgos sin contestar». Measured that day over four repositories: 104 of 502 Codex findings never got a reply, none of the 78 that Codex posted about two minutes after the merge was answered, and 42 of the 92 checked were still live defects in develop. Since 3.0.0, `listo <pr>` refuses a merge while a Codex thread is unanswered, but nothing looked at a pull request again after it merged.

- `development-system listo --barrido <owner/repo> [--head develop] [--dias 14]` lists every unanswered Codex thread of the pull requests merged into the head branch in those days, marks `tardío` the ones Codex wrote after the merge, and says how to answer. It publishes nothing and needs no `config/niveles.json`.
- For a merged pull request a thread is answered by «Rechazado: motivo» or by a commit that exists in the repository, is in the head branch (or is a commit of the same pull request), is not the commit Codex reviewed nor an ancestor of it, and touches the thread's file: the fix usually lives in a later pull request. `listo <pr>` before the merge is unchanged.
- `listo --produccion` adds `hilo de Codex sin contestar` to every pull request of its range that has one, whatever its level, so «listo para producción» fails while one exists.
- The global instructions add one sentence to the Codex step: run the sweep before calling the ask done and answer each thread it lists.

Rollback: reinstall 3.0.0.

Everything else is 3.0.0.

## 3.2.0: a clean and current skill catalog

Contract 3.2.0 (catalog 0.84.0). Owner decision of 2026-11-17: «vamos a hacer la limpieza, vamos a corregir, vamos a poner todas al día y vamos a hacer una manera … para que todas estuvieran al día».

- 43 skills leave the catalog and their installed copies are cleaned up: adapt, animate, animation-vocabulary, ask-matt, audit, bolder, break, clarify, claude-handoff, code-review, colorize, critique, delight, distill, emil-prototype, explain-interface, find-animation-opportunities, find-skills, firecrawl, git-guardrails-claude-code, grill-me, implement, install-anti-slop, layout, loop-me, make-interfaces-feel-better, optimize, orchestrate-work, orchestration-pilot, overdrive, parallel-work, polish, pr-lens, quieter, research, scaffold-exercises, shape, teach, typeset, write-swift, writing-beats, writing-fragments, writing-shape. `code-review` only forwarded to `flow-code-review`, which keeps its name; `research` and `install-anti-slop` no longer carry operational evidence contracts.
- 56 skills install reviewed copies: corrected against the current way of working (no automated tests, `development-system listo`, the five stops), brought up to their authors' current commits keeping the local adaptations, and pointed away from the retired skills. Impeccable moves to 4.9.2 (engine 0.1.25).
- `development-system skills-upstream [--json]` compares the pinned commit of every catalogued skill of another author with the last commit that touched its path upstream and lists it as up to date, behind (pinned → new commit, date) or gone upstream. It reads public repositories through temporary blobless clones and changes nothing. The weekly Development Steward report carries the same list.

Rollback: reinstall 3.1.0.

Everything else is 3.1.0.

## 4.0.0: how an ask runs (DS 2, first version)

Contract 4.0.0 (catalog 0.85.0). Owner decisions of 2026-11-17: Browse by MCP verifies screens, the skills must load, no loop of reviews, everything a lint rule can catch is caught there; and the first reply keeps every part `in-your-own-words` has.

- The global instructions gain «How an ask runs» and stay within their size: the first reply to a product ask is the five parts of `in-your-own-words` and its «Terminado» lines are the contract; four defences in order (lint at edit time, types, the reads the level orders, verification); a defect a rule or a type could have caught leaves that rule in the same pull request; every line ends PASA, NO PASA or NO ALCANZADO with a receipt and a third NO PASA is diagnosed and reported instead of patched again; Linear holds what outlives the thread. The reads by level, `listo`, the smoke and the five stops are unchanged.
- New skill `verificar`: who proves each kind of line (a fresh Opus 5.5 High verifier through Browse by MCP for the screen, the product's CLI for the server, lint and types for a rule), the verifier brief, the local helper that hands a test password to the product page only, the limits of Browse in the owner's Chrome and how results are recorded.
- `in-your-own-words` keeps its five parts and may now be loaded by the agent; each done item says where it is checked and the skill says when an uninvoked first reply waits.
- Claude Code settings: the installation sets `skillListingBudgetFraction` to 0.05 (five times the default listing budget; measured in fresh sessions, 77 of 250 announced skills carried a description at the default and all 250 at 0.03) and restores the earlier value on rollback. `development-system doctor` reports, for the newest session of each host, how many skills were announced with and without description and which were loaded.
- `development-system tarjeta` keeps one card per ask: its lines, the result and receipt of each, whether the lines existed before the first code change, changes after the owner's yes, clock time and the counts the weekly scoreboard compares.
- Nothing installed for agents orders `pr-review-status` or `review` rounds; the commands remain for old records.

Rollback: reinstall 3.2.0.

Everything else is 3.2.0.

## 4.1.0: the AF way of working in Claude Code

Contract 4.1.0 (catalog 0.86.0). Owner decision of 2026-11-19, after two Barber tickets measured 6.7 with 4.0.0 and 9.3 with the AF way on the same measure (one run each, Opus 5.5 High parent; no promise for other products, tasks or hosts).

- The global page keeps its 4.0.0 bytes. The AF way lives in the Claude-only rule `~/.claude/rules/orchestration.md`, generated from `hostProfiles.instructions.claudeRule`: in the second message load `SendMessage` (and the Linear tools when the ask names a ticket) and nothing later; read `flow-implement/references/forma-af.md` before the first Agent; the first reply keeps the pause rule of `in-your-own-words`; `escritor-rapido` writes the product code, the parent prepares cases and seeded data, one fresh `verificador-pantalla` proves the screen lines in one round of five minutes, and each NO PASA goes back to the same writer or is answered «Rechazado: motivo».
- Two Claude agents, both Sonnet 5.5 medium: `escritor-rapido` (Read, Edit, Write, Bash, Grep, Glob, with the writer Git hook) and `verificador-pantalla` (Bash, Read, Write and five Browse tools; it does not edit the product and signs in with the two `verificar` helpers).
- `flow-implement` gains `references/forma-af.md`; `flow-implement`, `coding-orchestration` and `behavioral-evidence` open with a Claude AF branch and keep their earlier text for Codex; `verificar` sends the screen lines to `verificador-pantalla` in Claude Code and keeps the Opus 5.5 High route in Codex. `in-your-own-words` does not change.
- Helpers under `~/.codex/development-system/runtime/forma-af/`: `tabla-maquina.mjs` (events each XState state handles and ignores) and `lock-solo.py` (keeps in `pnpm-lock.yaml` only the added packages; proposal by default, `--write` explicit).
- `development-system claude-light apply|undo <repo>` merges a per-product reduction into `<repo>/.claude/settings.local.json` and restores its exact earlier bytes; the four profiles travel inside the package.
- Inside an AF run there is no other model read and no visual council; the integration read by level, `listo`, Codex, the smoke, the five stops and the close are unchanged. The Codex host does not change.

Rollback: `development-system claude-light undo` for each repository where it was applied, then `development-system rollback` to 4.0.0.

Everything else is 4.0.0.

## 4.2.0: Antigravity full parity and secondary roster roles

Contract 4.2.0 (catalog 0.87.0). Owner decision of 2026-11-20 after a 3-round cross-review with Sol 6.2 High (`ds-420-antigravity-parity/plan-v4.md`).

- Antigravity joins `supportedHarnesses` as a native harness alongside Codex, T3 Code, and Claude Code. The global one-page instruction file keeps its exact 4.0.0/4.1.0 bytes and is mirrored to `~/.gemini/config/AGENTS.md`; Antigravity-only orchestration rules live in `~/.gemini/config/rules/orchestration.md` (generated from `hostProfiles.instructions.antigravityRule`, `trigger: always_on`, <= 2,500 bytes): the parent edits directly, every subagent stays read-only, and independent reads remain cross-family.
- Catalog 0.87.0 adds Antigravity symlink variants (`.gemini/config/skills/<name>`) for all 86 catalog skills, cleans the 18 legacy dangling symlinks only when actually broken (`brokenSymlinkCleanup`), and registers `~/.agents/skills` in `~/.gemini/config/skills.json` so external skills load alongside catalog skills without unmanifested symlinks.
- Guardrails `global-agent-guardrails` advances to policy `3.1.0` and MCP policy `2.0.0`: fail-closed `--harness antigravity` hook in `~/.gemini/config/hooks.json` (`development-system-guardrails`), camelCase `toolCall` normalization, dynamic protection of T3 Antigravity ACP OAuth stores, multi-root `workspacePaths` `test-file-write` enforcement, and unconditional stop on `github/merge_pull_request`, `t3-code/pull_request_merge`, and `linear/merge_diff`.
- `development-system antigravity-link` and `antigravity-unlink` synchronize T3 Code ACP provider profiles (`~/.t3/userdata/providers/antigravity/<profile>/config/`) with a write-ahead journal under `.development-system/antigravity-link/`, audited by `doctor` and reverted cleanly on DS rollback while preserving user `mcp_config.json`.
- Shared rollback adds resumable surgical restoration (`surgicalTarget`) for owner-editable settings files and a temporary `.local/bin/development-system-recover` launcher so recovery has no dead window across launcher cutover.
- `config/agent-roster.json` registers provisional secondary candidates for Antigravity (`gemini-4-neon` High, `gemini-3.8-flash` Medium) and OpenCode Go (`glm-5.3-flash`, `kimi-k3.1-pro`) without changing Codex/Claude primary defaults or T3 source-writer restrictions.
- `config/niveles.json` supports `smoke: { aplica: false, motivo }` for CLI/contract repositories without a web app.

Rollback: `development-system rollback` to 4.1.0 (automatically reverts Antigravity ACP DS links while keeping user `mcp_config.json`).

Everything else is 4.1.0.

## 4.3.0: in-your-own-words without the plan

Contract 4.3.0 (catalog 0.88.0). Owner request of 2026-11-28: drop part 3 ("El plan") from `in-your-own-words` so models decide how to execute the work once approved.

- `in-your-own-words` now has four ordered parts: **Lo que entendí** (retaining one line for scope limits or open decisions), **Cómo mejorarla**, **Cuándo está terminado**, and **Cómo lo voy a probar**. `agents/openai.yaml` and `UPSTREAM.md` match the four-part contract.
- Shared global instructions (`~/.codex/AGENTS.md`, `~/.claude/CLAUDE.md`, `~/.gemini/config/AGENTS.md`), the Claude orchestration rule (`~/.claude/rules/orchestration.md`), and `flow-implement/references/forma-af.md` drop the hardcoded "five parts" count when referencing `in-your-own-words`.

Rollback: `development-system rollback` to 4.2.0.

Everything else is 4.2.0.

## 4.4.0: fast, right, cheap — no Codex GitHub waits, migration discipline, and hygiene

Contract 4.4.0 (catalog 0.89.0). Owner request of 2026-11-28: consolidate 4.3.0 with migration learnings and filtered workflow upgrades.

- `listo` retires Codex GitHub (`--pedir`, 15-minute wait, `--barrido`, `--dias`, exit 2), replaces multi-round review loops with one independent P0/P1 read pass, and records PR-to-merge cycle time surfaced in `tarjeta cerrar`.
- `check-file-size` never blocks a diff that strictly reduces net file-size debt without adding new over-budget files; `doctor` reports read-only Mac hygiene (`/private/tmp/claude-501` and orphan MCP processes).
- `config/agent-roster.json` adopts the 2026-11-28 multi-model benchmark defaults (Gemini 4 Neon High orchestration, `swe-2-flash-medium` research, `opencode-go/glm-5.3-flash` mechanical/UI tokens and deep computer-use, `swe-2-1-medium` std/ultrafast logic, and 1-pass P0/P1 cross-family review).
- Global instructions and updated skills (`correct`, `decisions`, `flow-code-review`, `flow-implement`, `verificar`, `coding-orchestration`, `writing-for-agents`, `development-steward`, `primitives-gardener`) adopt flexible concurrency with mandatory cleanup, conditional TLC, mechanical batches, bounded no-plan writer contracts, history mining with rule pruning, high ADR bar, constrain/approved-vs-enforced standards, and OpenCode Browse + T3 preview as primary browser routes.

Rollback: `development-system rollback` to 4.3.0.

Everything else is 4.3.0.

## 4.4.1: global «Memo editorial» voice and `memo-editorial` skill

Contract 4.4.1 (catalog 0.90.0).

- Adds the global `## Voice (editorial memo)` section to `global-codex-instructions.md` within the unchanged 7956-byte page budget so every harness defaults to calm, direct senior editorial memos without walls of text, repetition, or prose tables.
- Adds the `memo-editorial` internal skill in catalog 0.90.0 across Codex, Claude Code, and Antigravity.

Rollback: `development-system rollback` to 4.4.0.

Everything else is 4.4.0.

## 4.4.2: `in-your-own-words` in «Memo editorial» voice and Antigravity rule alignment

Contract 4.4.2 (catalog 0.91.0).

- Aligns `in-your-own-words` with the «Memo editorial» voice (`memo-editorial`: calm, direct senior editorial blocks, no prose tables, no commit hashes or long commands, state each fact once, clarity over format) while keeping the four ordered parts, the four senior criteria dimensions in part 2, the `verificar` done-when items, and the pause/post-approval rules intact.
- Reinforces `memo-editorial` in Antigravity's `always_on` orchestration rule (`~/.gemini/config/rules/orchestration.md`, within the 2500-byte rule budget).

Rollback: `development-system rollback` to 4.4.1.

Everything else is 4.4.1.

## 4.5.0: multi-account roster and `roster-audit` observability

Contract 4.5.0 (catalog 0.92.0).

- Updates `config/agent-roster.json` and generated host rules (`global-codex-instructions.md` <= 7956 bytes, `antigravity/rules/orchestration.md` <= 2500 bytes) for the multi-account 4.5.0 routing profile, admits measured T3 source writers, removes retired models from active/Codex routes, and reserves Codex Sol 6.1 High for independent reviews.
- Adds read-only `development-system roster-audit` (and `doctor` `rosterAudit` summary) reading `statev2.sqlite` via `sqlite3` without shell interpolation.
- Updates `coding-orchestration` and `development-steward` skills in catalog 0.92.0.

Rollback: `development-system rollback` to 4.4.2.

Everything else is 4.4.2.

## 4.6.0: internal `ui-flow-map` skill with deterministic HTML canvas renderer

Contract 4.6.0 (catalog 0.93.0).

- Adds the internal `ui-flow-map` skill across Codex (`.agents/skills/ui-flow-map`), Claude (`.claude/skills/ui-flow-map`), and Antigravity (`.gemini/config/skills/ui-flow-map`) for mapping an application's screens, visual states, overlays, and labeled transitions from source code and live captures.
- Ships a deterministic zero-dependency Node renderer (`scripts/render.mjs`) and static assets (`assets/flow-map.css`, `assets/flow-map.js`) producing a self-contained zoomable HTML canvas with HD lightbox, semantic SVG arrows, filters, search, light/dark theme, optional `before-after` comparison (split card + lightbox scrubber), explicit 3-level evidence classification (`captured`, `code_only`, `mock`), and optional UX findings drawer.

Rollback: `development-system rollback` to 4.5.0.

Everything else is 4.5.0.

## 4.7.0: upstream skill catalog refresh (Emil, better-*, Impeccable 4.13.1, Stately/XState, shadcn)

Contract 4.7.0 (catalog 0.94.0).

- Updates 19 catalogued skills to their latest upstream commits: 11 Emil Kowalski skills (`f2a50de0`), 6 Jakub Krehel `better-*` / `interface-review` skills (`0a657eae`), `impeccable` 4.13.1 (engine 0.1.35, `2c8eadfe`), and `shadcn` (`e4734c7c`, excluding upstream `evals/`).
- Adds/restores 15 skills into catalog 0.94.0: 10 Emil Kowalski skills (including `animation-vocabulary`, `emil-prototype`, `find-animation-opportunities`, `write-swift`, `ask-emil`, `choreograph`, `fix-layout-shift`, `gestures`, `learn-taste`, `remove-animations`), `better-motion`, and 4 Stately/XState skills (`state-management`, `stately`, `xstate-v5`, `xstate-v6`, excluding upstream `evals/`).
- Removes the restored skill destinations from `cleanup` so shared HOME installation manages them cleanly across Codex, Claude, and Antigravity.

Rollback: `development-system rollback` to 4.6.0.

Everything else is 4.6.0.

## 4.7.1: Guardrails PostHog `switch-project` allowlist and `parseGit` bounds fix

Contract 4.7.1 (catalog 0.95.0).

- Allows `posthog:exec call switch-project {"projectId": <positive integer>}` in `global-agent-guardrails` (MCP policy `2.1.0`) so read-only Steward audits can switch between projects while every mutating PostHog tool stays blocked as `mcp-unknown`.
- Clamps `subIndex` in `parseGit` (`command-guard.mjs`) to `rest.length` so trailing option flags (such as `git -C` fragments scanned inside interpreter heredocs) never throw `Cannot read properties of undefined (reading 'value')`.

Rollback: `development-system rollback` to 4.7.0.

Everything else is 4.7.0.

## 4.8.0: plain voice, permanent roster, manual large-migration skill, codemods/Code Mode, and full self-cleanup

Contract 4.8.0 (catalog 0.96.0).

- Tightens the Antigravity always-on rule (`antigravity/rules/orchestration.md`) and shared page (`global-codex-instructions.md`) for the plain-Spanish middle-ground voice, active delegation of exploration/mechanical work to fast models, AST codemods + Code Mode (`executor:execute`), and full self-cleanup before closing.
- Updates `config/agent-roster.json` for permanent promos (removes obsolete Dec 4/8/18 expiration dates), catalogs `opencode-go/glm-5.4`, `opencode-go/minimax-m4`, and `opencode-go/kimi-k3.1-pro`, and restricts visual/blind judges to `claude-opus-5-5`, `gemini-4-neon`, and `gpt-6.1-sol` High without replacing approved visual directions for numeric scores (`design-quality`).
- Clarifies the one-pass P0/P1 rule in `flow-code-review` (at most one focused fix re-check) and adds the manual-only `large-migration` internal skill (never auto-launched).
- Adds `development-system hygiene [--prune-orphans] [--dry-run] [--json]` in `src/mac-hygiene.mjs` to safely terminate verified `ppid=1` orphan MCP processes via `SIGTERM`.

Rollback: `development-system rollback` to 4.7.1.

Everything else is 4.7.1.

## 4.9.0: Steward lint-mining & prose pruning, dead-code sweep, ADR boundary, and informative local tool hints

Contract 4.9.0 (catalog 0.97.0).

- Updates `development-steward` to include a weekly read-only lint-mining & prose-pruning pass (proposing 1–3 concrete lint/type rules from recurring mistakes/critiques and flagging prose rules already enforced by tooling) plus dead-code sweep suggestions.
- Updates `simplify-code` with an explicit periodic dead-code sweep recipe (dead code, unused dependencies, finished feature flags, duplicate helpers) with before/after reporting.
- Updates `domain-modeling` to clarify that high line count alone never justifies an ADR.
- Adds strictly informative `localToolsReport` (`browse` < 0.1.0 Rust upgrade hint and `everystate` availability) to `development-system doctor` without affecting `doctor.ok` or touching global binaries.

Rollback: `development-system rollback` to 4.8.0.

Everything else is 4.8.0.

## 4.11.0: evidence from the request to the observed outcome

Contract 4.11.0 (catalog 0.98.0). See docs/entrega.md in the package.
Capture the original request time and targets when opening a card. Track the
current set of receipts separately from closure, release readiness and adoption.
Keep failed attempts, retired criteria, missing costs and post-close observations
visible. Never infer an overall score. Compare like scopes before promoting a change.
Roster audit distinguishes requested models from reports by the provider.
Explicit gpt-6.3-astra sessions remain provisional. No routing defaults change.

Use drive-development-flow for intent and coding-orchestration for execution.
Read contexto for skill drift and T3 receipts. Compare the original map with
cobertura before claiming coverage. Preserve product identity, capture real
interactions once, reconcile uncertain writes, and separate visual judgment
from navigation. Details in docs/entrega.md.

Rollback: use the retained 4.9.0 package. Keep measurement cards private and read-only on older versions.

## 4.12.0: after GO

Contract 4.12.0 (catalog 0.99.0). Keep direct requests simple.
Use in-your-own-words for the decision, grill-with-docs for open questions
only. Drafts stay local until explicit submission. Keep the selected parent.
Use ruta for tradeoffs, not dispatch. No automatic account changes, assumptions
about Devin renewals or quota. Use retomar with revision and environment.
See docs/entrega.md. Roll back with the retained 4.9.0 package; keep newer
cards and questionnaire submissions private and read-only on older versions.

## 4.13.0: one decision and attributable receipts

Contract 4.13.0 (catalog 0.100.0). Answer a question directly
and keep an agreed edit short. Preserve the explicit proposal pause and the
approved outcome after GO. When a T3 thread is provided, contexto and retomar
show the last run's duration and an attributable turn receipt when available.
No network, dispatch or billing action. Catalog estimates never establish a
charge. See docs/entrega.md. The last published rollback remains 4.9.0.

## 4.14.0: recheck screens after a change

Contract 4.14.0 (catalog 0.101.0). Match each captured screen
and observed action to the requested revision and environment. Check the
image digest before counting it. A historical map remains an inventory.
Distinguish a local Pi guard from proof it ran. Keep browser ownership,
navigation and visual judgment separate. See docs/entrega.md.
The published rollback target remains 4.9.0.

## 4.15.0: select the guide and the independent reader

Contract 4.15.0 (catalog 0.102.0). Resolve the current guide from
this package and its verified folder. Separate T3 absolute path requests
from relative ones. For risk review use the writing model family, even in Pi.
Never grant a route, restart work or infer approval from a catalog entry.
See docs/entrega.md. The published rollback target remains 4.9.0.

## Generated host role profiles

## Tools and reads

Missing tool/skill/agent: report gap, never block. Independent read: 1 fresh P0/P1 pass (concrete harm, + max 1 re-check), `codex/gpt-6.3-astra` `xhigh` (or `factory/claude-opus-5-6` `high` for gate/security; `gemini-4-neon` `high` if Codex/Astra writes). Keep parent (`neon` orchestrator; `gemini-helium` map/mech/logic/video-QA workers). No auto provider switch. Confirm inclusion/runtime. Devin temp only (18/30 Dec 2026). Pixel judges: `factory/claude-opus-5-6` high (#1 measured) or `opus-5-5` high; `neon` high if Opus writes. Banned: `gpt-6.2-*`, `claude-fable-5-2`, `gpt-6-luna`, `gemini-3.8-flash`, Fusion. «Multihilo»/migrations: manual `large-migration` only. Audit: `roster-audit`; repeat -> `mistake add`; friction -> `friction add`.

## Codex host

Use a fresh read-only child for each read (`gemini-4-neon` `high` if Codex/Astra writes). Send the exact diff, hash and question. In T3 use `delegate_task`. Never reuse the writer or change the parent.

## Claude Code host

For the independent read use `delegate_task` to `codex` / `gpt-6.3-astra` with reasoning `xhigh`, read-only, or `node ~/.codex/development-system/runtime/claude-orchestration/codex-review.mjs`.

## Browser resource preparation

Use development-system browser-pool for explicit dedicated-browser reservations. Inventory never proves login or Computer Use readiness. Personal Chrome is disabled unless the operator explicitly dedicates it. Registered account observations expire; verify the exact controllable account again before effects. Native computer-use reservations remain desktop-exclusive until a real adapter enforces application confinement. No waiting queue: capacity-needed means continue independent work or provide another verified resource, never steal a browser. Expiry, cancellation and uncertain effects require quarantine and explicit reconciliation. The pool gates participating launches only; it does not intercept direct T3/browser MCP calls or hot-switch existing threads. For T3 preview, each parallel worker opens its own tab and passes its exact tabId; a shared persistent profile still shares login state. Imported T3 profiles are not automatically selected by the current preview_open route.
