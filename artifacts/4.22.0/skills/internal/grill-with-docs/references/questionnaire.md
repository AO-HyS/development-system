# Shared HTML questionnaire

One HTML template, one JSON per round. Uses Python 3 standard library on macOS or
Linux; `cloudflared` is needed only for a public tunnel. No frontend installation.

The questionnaire uses the Studio Flow presentation (Development System 4.22.0):
a single centered reading column at every viewport width (including wide desktop
monitors), offline embedded Geist variable typography (`assets/fonts/`), a calm
light/dark theme switch persisted via `ds-report-theme`, keyboard-first
shortcuts (`A`–`Z`, `Enter`, arrows) in centered «Una por una» mode, and an
instant sliding toggle to scrollable «Todas» mode without losing state.
`assets/reader/report-notebook.js` preserves contextual questions (`Preguntar`);
Enviar saves the revisioned answer batch and copies it, with separate messages
for save and clipboard outcomes. Saved answer compatibility and same-origin
security boundaries remain unchanged.

## Prepare questions

Copy the shape in [questions.example.json](questions.example.json). Use a unique
`id` for the topic and round; question IDs and option keys begin with a letter
and contain only letters, digits, hyphens or underscores. Required fields are
`id`, `title`, and `questions` with `id` and `text`. The other example fields are
optional. Omit `options` for a free-text answer. Set `"multiple": true` on a
question with `options` when the user may select more than one option; single
choice remains the default when omitted. Recommendations never select an answer.
Group related questions and ask only what is useful for the current topic.

A question may include up to eight `references`. Use them when the user needs to
see a concrete quality before answering—not as a second direction selector. Each
reference requires a stable `id`, local `imagePath`, accessible `alt`, and
`function` naming what to inspect (for example density, typography, composition,
rhythm, imagery or interaction). `title`, `caption` and an HTTP(S) `sourceUrl`
are optional:

```json
{
  "id": "density-reference",
  "imagePath": "./references/compact-record.png",
  "alt": "Clinical record with a compact summary rail beside the primary note",
  "title": "Compact clinical hierarchy",
  "caption": "Look at how urgent facts remain visible without repeating labels.",
  "function": "Density and information hierarchy",
  "sourceUrl": "https://example.test/reference"
}
```

Relative paths resolve from the question JSON. The helper embeds PNG, JPEG, GIF
or WebP bytes into the private questionnaire, so a restarted server does not
depend on the original path and never serves the surrounding directory. SVG and
remote image loading are intentionally excluded. Keep each image under 5 MB and
the round under 12 MB. Do not put secrets or unrelated private captures in it.

Resolve the installed directory containing this SKILL.md as `SKILL_DIR`. Run:

```sh
python3 "$SKILL_DIR/scripts/questionnaire.py" --input /absolute/questions.json --tunnel
```

Keep the process alive using the host's process facility. It prints JSON events:
`ready` has `localUrl`; `shared` adds `publicUrl`. Both include `questionsPath`,
`htmlPath` and `responsesPath`. Open the actual shared URL before presenting it.
If cloudflared is unavailable, omit `--tunnel` and give a local link; do not
claim that a local link is reachable from another device. `--build-only` produces
the HTML without a server; that file can export answers but cannot submit them.

## Read submitted answers

Files live under `~/.development-system/private/questionnaires/<id>/`:

- `questions.json`: canonical questions and their content hash.
- `responses.json`: latest submitted answers, revision, receipt and source `draftRevision`.
- `draft.json`: optional legacy draft, never a submission.
- `submissions/`: earlier submissions for recovery.
- `runtime.json`: last server link and process ID; verify it before reusing it.

After the user says “ya contesté”, read the exact `responsesPath`. Answers are in
`data.answers` (`id`, `choice`, optional `choices` array for `multiple: true`,
`note`, `deferred`), with `data.generalNotes` for overall comments. Blank and
deferred answers are not approvals. Respect literal wording; do not turn an
example or tentative comment into a settled decision.

Drafts have three separate states: draft, submission and approval.

- Before upgrading an open interview export the existing browser draft.
  New sessions isolate storage by directory-specific random namespace as well
  as questionnaire ID and hash. A restart keeps the namespace. No automatic
  restore from an earlier unscoped browser store; use explicit import.
- Browser draft: editing only saves to `localStorage`, which only works for the
  same origin (reloading the same URL). If storage is blocked, the page says so.
- Origin change (new tunnel, server on another host, fresh render): `localStorage`
  does not cross origins. Use "Exportar borrador" (JSON download with the
  questionnaire id, base revision and answers) and "Importar borrador" on the new
  page. The server uses a stable port per questionnaire (derived from its id, or
  the next free port, printed in the `ready` event as `localUrl`) so a relaunch on
  the same machine keeps the origin `http://127.0.0.1:<port>`.
- Reconciliation: a different submission or legacy draft requires a choice.
  Export before changing origins; a blocked browser store or an expired tunnel
  can make unexported work unrecoverable. GET draft is for old sessions only.
- Only explicit Enviar posts answers. Read responses.json as authoritative,
  not a staged archive. A lost response is reconciled against the receipt;
  a manual retry of the same snapshot reuses its submissionId. A stale base
  cannot replace newer answers. Refreshing with the same input preserves
  submitted answers. Changed questions require a new `id` and a new input JSON.

The link grants access to this questionnaire, its embedded references and its
answers. Share only the requested material; do not add secrets or unrelated
private content. Quick
tunnels are temporary, depend on the computer and server staying on, and change
after restarting. Restart from the same input JSON to recover local submissions,
then give the new URL. Ctrl+C stops this server and its tunnel.

## Verify changes to the template

Use `--home /absolute/isolated-home` for synthetic submissions and browser QA.
Never test saves against the user's real questionnaire. Verify Submit writes the
literal answer, refresh recovers it, and another round leaves earlier answers
intact. When references change, verify their accessible text, stated function and
embedded rendering too. Serving an entire project directory is unnecessary: this
helper exposes only the questionnaire and its answer endpoint at an unguessable
path.
