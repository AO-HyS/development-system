// @ts-check
// The review gate's routing as an XState v5 machine (plan v5 1.4 pilot, 2.10.0; owner-free toward develop in 2.13.0).
//
// `pr-review-status` reads GitHub and the local records, reduces them to facts and sends them as one FACTS event.
// The machine then walks the gates in order (Codex findings, Codex review, Sol, behavioral evidence, merge pass) and
// stops in exactly one final state, which names the single next action (siguiente). "Sol" in step and guard names is the
// legacy 2.13 name of the review round; P0/P1 risk rounds run on Codex gpt-6.3-astra xhigh when not written by Codex/Astra
// and on independent Gemini 4 Neon high when Codex/Astra writes (review-next.mjs). Every cap and rule is a named
// guard, so a route the table does not allow cannot be taken. `development-system pr-review-status --diagram` prints
// this machine as a Mermaid diagram.
//
// 2.13.0 (plan ds-friction-plan-20261111 v5, A6): for a PR into develop no route ends in the owner. A spent Codex
// budget is covered by a Sol round; at the Sol cap the PR advances, loses the disputed change or stays out, and
// unexplained commits go to another PR (`review-policy.mjs` decides which). `ownerDecides` remains only for a PR
// that does not lead to develop: into a production base the merge is the owner's anyway, and any other base is told
// to retarget (2.14.3). Evidence is asked before the first Sol round (A9).
// 2.15.0 (cases first): the cases run before anyone is asked to read. Toward develop the evidence of the head comes
// before the Codex request and before every round, the confirmation included.
// 2.14.3: a PR stacked on open PRs that end in develop counts as toward develop (review-stack.mjs).
//
// Reversal: the routing was a first-match if/else chain in pr-review-status.mjs until 2.10.0; restoring it and
// removing src/vendor/xstate/ undoes the pilot. The Steward measures it weekly (plan v5 1.4 criteria).
import { assign, createActor, setup } from "./vendor/xstate/xstate.esm.js";
import { CRITICAL_LIMIT } from "./review-policy.mjs";

/**
 * @typedef {object} GateFacts
 * @property {boolean} toDevelop         the PR's base is develop, or a stack of open PRs that ends in develop
 * @property {boolean} blocking          a Codex thread without a valid answer (a fix commit or a reasoned rejection)
 * @property {boolean} codexOk           Codex no-findings, or its requests are spent and the commits after are covered
 * @property {null | {error: boolean}} codexCoverage  coverage of commits after a budget-spent Codex review
 * @property {string} headState          pending | requested | running | answered | failed-terminal | unknown
 * @property {number} published          "@codex review" requests published on the PR
 * @property {number} budget             Codex request budget per PR
 * @property {string} solState           invalid | exempt | exemption-stale | missing | blocking | approved | covered | not-covered | waived | advanced
 * @property {boolean} solCoverageError  Sol coverage could not be read
 * @property {import("./review-policy.mjs").NextAction} solNext  what the lineage does next when Sol (or a spent Codex) still needs something
 * @property {boolean} evidenceOk        behavioral evidence accepted, or not required for this base
 * @property {boolean} mergeGate         a merge pass was written in this run
 */

/** @typedef {"codexFindings" | "retryRead" | "outOfScope" | "awaitCodex" | "ownerDecides" | "requestCodex" | "solRecordsInvalid" | "solExemptionStale" | "solRound" | "advance" | "withdrawChange" | "holdPr" | "recordEvidence" | "runGate" | "merge"} GateStep */

const FINAL = /** @type {const} */ ({ type: "final" });
const STOPS = ["advance", "withdraw", "split", "hold"];

export const reviewGateMachine = setup({
  guards: {
    blockingFindings: ({ context }) => context.blocking,
    codexCoverageUnreadable: ({ context }) => !context.codexOk && context.codexCoverage?.error === true,
    codexUncoveredToMain: ({ context }) => !context.toDevelop && !context.codexOk && context.codexCoverage !== null,
    codexInFlight: ({ context }) => !context.codexOk && (context.headState === "requested" || context.headState === "running"),
    // 2.15.0: Codex may start on its own when the PR opens; before the first round the cases are recorded meanwhile, not waited on.
    evidenceWhileCodexRuns: ({ context }) => !context.codexOk && !context.evidenceOk && context.solState === "missing" && (context.headState === "requested" || context.headState === "running"),
    codexSpentToMain: ({ context }) => !context.toDevelop && !context.codexOk && context.published >= context.budget,
    // Toward develop a spent Codex budget is not a stop: a Sol round that reads the head covers it.
    codexSpent: ({ context }) => !context.codexOk && context.published >= context.budget,
    // 2.15.0: no Codex request for a head whose cases have not run (evidenceOk is true when the base asks for none).
    evidenceBeforeCodex: ({ context }) => !context.codexOk && !context.evidenceOk,
    codexMissing: ({ context }) => !context.codexOk,
    solInvalid: ({ context }) => context.solState === "invalid",
    solExemptionStale: ({ context }) => context.solState === "exemption-stale",
    evidenceBeforeRound: ({ context }) => !context.evidenceOk && (context.solState === "missing" || context.solNext === "round"),
    solCoverageUnreadable: ({ context }) => context.solState === "not-covered" && context.solCoverageError,
    solRoundNext: ({ context }) => context.solNext === "round",
    solStopToMain: ({ context }) => !context.toDevelop && STOPS.includes(context.solNext),
    solAdvance: ({ context }) => context.solNext === "advance",
    solWithdraw: ({ context }) => context.solNext === "withdraw",
    solSplit: ({ context }) => context.solNext === "split",
    solHold: ({ context }) => context.solNext === "hold",
    evidenceMissing: ({ context }) => !context.evidenceOk,
    passMissing: ({ context }) => !context.mergeGate,
  },
}).createMachine({
  id: "reviewGate",
  initial: "reading",
  context: {},
  states: {
    reading: { on: { FACTS: { target: "codex", actions: assign((/** @type {{event: {facts: GateFacts}}} */ { event }) => event.facts) } } },
    codex: {
      always: [
        { guard: "blockingFindings", target: "codexFindings" },
        { guard: "codexCoverageUnreadable", target: "retryRead" },
        { guard: "codexUncoveredToMain", target: "outOfScope" },
        { guard: "evidenceWhileCodexRuns", target: "recordEvidence" },
        { guard: "codexInFlight", target: "awaitCodex" },
        { guard: "codexSpentToMain", target: "ownerDecides" },
        { guard: "codexSpent", target: "sol" },
        { guard: "evidenceBeforeCodex", target: "recordEvidence" },
        { guard: "codexMissing", target: "requestCodex" },
        { target: "sol" },
      ],
    },
    sol: {
      always: [
        { guard: "solInvalid", target: "solRecordsInvalid" },
        { guard: "solExemptionStale", target: "solExemptionStale" },
        { guard: "evidenceBeforeRound", target: "recordEvidence" },
        { guard: "solCoverageUnreadable", target: "retryRead" },
        { guard: "solRoundNext", target: "solRound" },
        { guard: "solStopToMain", target: "ownerDecides" },
        { guard: "solAdvance", target: "advance" },
        { guard: "solWithdraw", target: "withdrawChange" },
        { guard: "solSplit", target: "outOfScope" },
        { guard: "solHold", target: "holdPr" },
        { target: "evidence" },
      ],
    },
    evidence: { always: [{ guard: "evidenceMissing", target: "recordEvidence" }, { target: "mergePass" }] },
    mergePass: { always: [{ guard: "passMissing", target: "runGate" }, { target: "merge" }] },
    codexFindings: FINAL, retryRead: FINAL, outOfScope: FINAL, awaitCodex: FINAL, ownerDecides: FINAL, requestCodex: FINAL,
    solRecordsInvalid: FINAL, solExemptionStale: FINAL, solRound: FINAL, advance: FINAL, withdrawChange: FINAL, holdPr: FINAL,
    recordEvidence: FINAL, runGate: FINAL, merge: FINAL,
  },
});

/** Runs the machine on one set of facts and returns the final step. @param {GateFacts} facts @returns {GateStep} */
export function gateStep(facts) {
  const actor = createActor(reviewGateMachine).start();
  actor.send({ type: "FACTS", facts });
  const snapshot = actor.getSnapshot();
  actor.stop();
  if (snapshot.status !== "done") throw new Error(`review gate machine stopped in ${JSON.stringify(snapshot.value)} without a final step`);
  return /** @type {GateStep} */ (snapshot.value);
}

// Only a PR whose base does not lead to develop reaches this (2.13.0); into a production base its merge is the owner's production stop anyway.
export const OWNER_DECIDES = "el PR no va a develop y la puerta no puede decidir sola: no promuevas el candidato; registra el bloqueo, sigue con trabajo independiente y súmalo a la única pregunta de producción";
// A PR that does not lead to develop and passed every gate: its merge is never the gate's order toward develop.
// Into a production base it is the owner's production stop (stop 5).
const ASK_OWNER = (/** @type {string} */ merge) => `listo para producción, no fusiones todavía: haz al dueño la única pregunta de producción nombrando el PR, el head y qué llega a producción; solo con su respuesta explícita para ese paso, ${merge}`;
// Any other base: a stack the lookup could not resolve (a failed read, a base branch with no open PR or with two), or
// a staging or preview branch, which merges without the owner once its gates pass.
const NOT_A_STACK = "la base del PR no es develop, no lleva a develop por una cadena de PRs abiertos (un solo PR abierto por rama) y su nombre no es de producción (main, master, production, prod, release ni la rama por defecto)";
const RETARGET = "vuelve a correr la puerta por si la lectura de la pila falló; si sigue igual, reapunta el PR a develop o a la rama de un PR abierto que lleve a develop (o cierra el PR duplicado de esa rama) y vuelve a correr la puerta; si la pila termina en un PR abierto hacia producción (un arreglo urgente), no lo reapuntes: espera a que se fusione el PR de abajo y vuelve a correr la puerta";
const OTHER_BASE = (/** @type {string} */ merge) => `${NOT_A_STACK}: si es una rama de tarea, no fusiones todavía y ${RETARGET}; si es una rama de staging o preview, ${merge}; si aun así es la rama que despliega a producción, no fusiones y haz al dueño la única pregunta de producción`;
const OTHER_BASE_STOPPED = `${NOT_A_STACK}, así que la puerta no puede avanzar sola: no promuevas el candidato. Si es una rama de tarea, ${RETARGET}; si es una rama de staging o preview, el PR se queda fuera: dilo en tu siguiente avance y sigue con el trabajo independiente; si aun así es la rama que despliega a producción, súmalo a la única pregunta de producción`;
// A stacked PR: its base counts as a step of a stack only because one open PR starts from it toward develop. A
// production branch whose name the gate does not know does that too while a back-merge into develop is open.
const STACK_STEP = (/** @type {string} */ base) => `; la base «${base}» cuenta como paso de una pila solo porque de ella sale un PR abierto hacia develop: si es la rama que despliega a producción, no fusiones y haz al dueño la única pregunta de producción`;
const RETRY_READ = "GitHub no respondió completo: espera unos minutos y vuelve a correr pr-review-status; si persiste, reporta el bloqueo en tu avance y sigue con otro trabajo";

/**
 * The siguiente text for a final step: always an action the agent takes; toward develop it never asks anyone.
 * @param {GateStep} step
 * @param {{toDevelop: boolean, production: boolean, stackBase?: string, prKey: string, owner: string, repo: string, number: number, head: string, blockingIds: string[], exemptionHead?: string, recordsError?: string, uncovered?: string[], advanceNote?: string, open?: {id: string, paths: string[]}[], alsoOut?: string[], solNext: () => string}} info
 */
export function gateNextAction(step, { toDevelop, production, stackBase = "", prKey, owner, repo, number, head, blockingIds, exemptionHead, recordsError, uncovered = [], advanceNote = "", open = [], alsoOut = [], solNext }) {
  const short = head.slice(0, 12);
  // The merge order of a ready PR that does not lead to develop: the owner's stop for a production base, else by base.
  const elsewhere = production ? ASK_OWNER : OTHER_BASE;
  const stacked = toDevelop && stackBase ? STACK_STEP(stackBase) : "";
  // A recorded advance that does not count is said first, with its reason, so the agent records it again or runs the round.
  const stale = advanceNote ? `el avance registrado no cuenta (${advanceNote}). ` : "";
  const ids = open.map((finding) => finding.id).join(", ") || "el hallazgo crítico";
  // `alsoOut`: the files of a finding the confirmation closed whose fix it then found broken (they leave with it).
  const paths = [...new Set([...open.flatMap((finding) => finding.paths), ...alsoOut])].slice(0, 8).join(", ");
  const dispose = `development-system review dispose --pr ${prKey} --finding <id> --outcome fixed|rejected|follow-up [--commit <sha> | --note <razón>]`;
  // Only rejected critical Codex threads are open and no round is left to read the rejection (2.15.0).
  const codexOnly = open.length > 0 && open.every((finding) => finding.id.startsWith("codex:"));
  // Said only when a merge of the base is what coverage does not explain: next to anything else it would read as a way around it.
  const mergeExit = uncovered.some((reason) => reason.includes("not a clean base merge")) ? ". Un merge de la base con conflictos solo en documentación en prosa cuenta como merge limpio; si su resolución tocó código, esa resolución necesita su lectura y a este linaje no le quedan rondas: lleva los commits de este PR a una rama nueva desde la base actual, abre su PR, corre y graba ahí los casos, cierra este PR nombrando el nuevo y sigue la puerta del nuevo" : "";
  switch (step) {
    case "codexFindings": return `contesta cada hilo de Codex pendiente (${blockingIds.slice(0, 5).join(", ")}${blockingIds.length > 5 ? ", …" : ""}): responde en el hilo citando el commit de este PR que lo arregla, o con «Rechazado: <razón>»; no hace falta resolver el hilo`;
    case "retryRead": return RETRY_READ;
    case "outOfScope": return `saca a otro PR lo que no es arreglo citado ni merge limpio de la base${uncovered.length ? ` (${uncovered.slice(0, 5).join("; ")}${uncovered.length > 5 ? "; …" : ""})` : ""} y vuelve a correr la puerta. Un arreglo que ya subió sin su línea no se reescribe: añade después un commit vacío con «fixes: <id>» (todos los ids de ese arreglo en el mismo commit) y «covers: <sha del arreglo>»${mergeExit}`;
    case "awaitCodex": return `espera la revisión de Codex del head ${short}; vuelve a correr pr-review-status sin --request`;
    case "ownerDecides": return production ? OWNER_DECIDES : OTHER_BASE_STOPPED;
    case "requestCodex": return `pide la revisión de Codex del head ${short}: development-system pr-review-status ${prKey} --request`;
    case "solRecordsInvalid": return `registros de revisión inválidos${recordsError ? ` (${recordsError})` : ""}: mira las filas con development-system review lines --pr ${prKey}, anula la mala con development-system review void --pr ${prKey} --line-hash <sha256> --reason <causa> y vuelve a correr la puerta`;
    case "solExemptionStale": return `la exención de revisión es del head ${exemptionHead?.slice(0, 12)}, no del ${short}: si el PR sigue siendo docs-only o low-risk regístrala para este head (development-system review record --pr ${prKey} --reviewer sol --head ${head} --exempt <docs-only|low-risk> --reason <motivo>); si ya no lo es, anúlala con development-system review void y corre la ronda full`;
    case "solRound": return `${stale}${solNext()}`;
    case "advance": return `${stale}avanza: la revisión encontró ${ids} y nada de eso es crítico, así que no hay otra ronda. Cada hallazgo es un caso que faltaba: súmalo a la guía de verificación del área en este PR (un .md bajo docs/ con «verif» en su ruta, o el SKILL.md de una carpeta verify-<área>, puede ir en el mismo commit del arreglo), arréglalo en commits que lleven la línea «fixes: <id>», vuelve a correr los casos, registra cada hallazgo con ${dispose}, registra el avance con development-system review advance --pr ${prKey} --head <head final>, dilo en una línea en el PR («arreglé lo que encontró la revisión y avanzo sin otra ronda») y vuelve a correr la puerta, que pide la evidencia del head final`;
    case "withdrawChange": return codexOnly
      ? `el rechazo de ${ids} (hilo crítico de Codex) no tiene ronda que lo lea: las rondas de este linaje ya se usaron. Arréglalo en esta misma tarea: sube a este PR el commit que lo corrige o que saca el cambio de ese archivo y contesta de nuevo en el hilo citando ese commit (decide la respuesta más nueva), luego vuelve a correr la puerta. Si no se puede aquí, no fusiones: di en tu siguiente avance «#${number} se queda fuera: ${ids} sigue abierto» y sigue el arreglo en su propio PR dentro de esta tarea, que no termina hasta fusionarlo`
      : `${stale}retira el cambio disputado: se acabaron las rondas (${CRITICAL_LIMIT}) y sigue abierto ${ids}. Un hallazgo crítico no se deja para después: si el defecto ya está en develop, este PR solo retira su intento y el arreglo sigue en su propio PR desde develop dentro de esta misma tarea, que no termina hasta fusionarlo. Saca del PR el cambio completo${paths ? ` (${paths})` : ""}, en un commit que lleve la línea «fixes: <id>», déjalo como seguimiento nombrando ese commit (development-system review dispose --pr ${prKey} --finding <id> --outcome follow-up --note <dónde queda> --commit <el commit que lo sacó>), regístralo con development-system review advance --pr ${prKey} --head <head final> --withdrawn y vuelve a correr la puerta, que da la orden para el resto. Si no se puede separar, no fusiones: di en tu siguiente avance «#${number} se queda fuera: sigue abierto ${ids}» y sigue con el trabajo independiente`;
    case "holdPr": return `#${number} se queda fuera: el linaje gastó sus rondas sin una ronda válida. No fusiones; dilo en tu siguiente avance y sigue con el trabajo independiente`;
    case "recordEvidence": return `corre cada caso de tu lista sobre el head ${short} y grábalos: development-system evidence record --pr ${prKey} --verified-sha ${head} --deployed-sha <sha servido> --environment <url> --tool quicke2e --run <run.json> --allowed pass|fail --denied pass|fail --effects pass|fail --case "<pass|fail>: <qué se probó> => <qué se observó>" (un --case por caso; un cambio sin pantalla: --exception nonvisual --reason <por qué> --checks <qué se corrió>, con sus --case). Va antes de pedir cualquier revisión, de Codex o de ronda, y otra vez sobre el head final; un caso que falla se arregla antes de pedirla`;
    case "runGate": return toDevelop ? `corre development-system pr-review-status ${prKey} --gate y fusiona con --match-head-commit ${head}${stacked}` : `corre development-system pr-review-status ${prKey} --gate; ${elsewhere(`fusiona con --match-head-commit ${head}`)}`;
    case "merge": return toDevelop ? `avanza: fusiona con gh pr merge ${number} -R ${owner}/${repo} --match-head-commit ${head}${stacked}` : elsewhere(`fusiona con gh pr merge ${number} -R ${owner}/${repo} --match-head-commit ${head}`);
  }
}

/** The machine as a Mermaid state diagram, read from its definition so it cannot drift. */
export function gateDiagram() {
  const lines = ["stateDiagram-v2", "  [*] --> reading"];
  /** @param {any} node */
  const walk = (node) => {
    for (const child of Object.values(node.states ?? {})) {
      const from = child.key;
      for (const [event, transitions] of [...(child.transitions ?? new Map()), ["", child.always ?? []]]) {
        for (const transition of transitions) {
          const guard = transition.guard ? (typeof transition.guard === "string" ? transition.guard : transition.guard.type) : "";
          const label = event === "" || event.startsWith("xstate.") ? (guard || "otherwise") : `${event}${guard ? ` [${guard}]` : ""}`;
          for (const target of transition.target ?? []) lines.push(`  ${from} --> ${target.key}: ${label}`);
        }
      }
      if (child.type === "final") lines.push(`  ${from} --> [*]`);
      walk(child);
    }
  };
  walk(reviewGateMachine.root);
  return lines.join("\n");
}
