// @ts-check

import { reconcileStewardRetro } from "./steward-retro.mjs";
import { listMistakes } from "./mistakes.mjs";
import { weeklyControls } from "./aprender.mjs";
import { primaryRepositoryAllowlist } from "./steward-projects.mjs";

export { primaryRepositoryAllowlist };

const allowedIds = new Set(primaryRepositoryAllowlist.map((repository) => repository.id));

/** @param {number} items @param {ReturnType<typeof weeklyControls>} controls */
function reportSummary(items, controls) {
  const action = items ? `${items} bounded items need attention.` : "No primary repository needs proven human action.";
  if (!controls?.needsReview && !controls?.incomplete) return action;
  return `Controls needing review: ${controls.needsReview}. Incomplete readings: ${controls.incomplete}.` +
    (items ? " " + action : "");
}

const reviewedAreas = Object.freeze([
  "skills", "impeccable", "codex-security", "react", "tanstack", "shadcn", "convex",
  "cloudflare", "expo-mobile", "posthog", "emil", "review-gate-machine", "release-train",
]);

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** @param {unknown} value */
function text(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function getDevelopmentStewardSchedule() {
  return {
    schemaVersion: 1,
    operation: "development-steward-schedule",
    cadence: "weekly",
    runner: "t3-app-scheduler",
    localTime: { weekday: "monday", hour: 9, minute: 0 },
    activation: "schedule_task",
    legacyActivation: { command: "development-steward-schedule-enable", status: "retired", audit: "development-steward-schedule-audit", disable: "development-steward-schedule-disable" },
    audit: "list_scheduled_tasks",
    disable: "update_scheduled_task",
    disableInput: { enabled: false },
    sessionRequired: true,
    repositoryIds: primaryRepositoryAllowlist.map((repository) => repository.id),
    reviewedAreas: [...reviewedAreas],
    output: "private-report-for-check-in",
    autoMerge: false,
    productionAuthorized: false,
  };
}

/** @param {Record<string, unknown>} item */
function normalizeUpstream(item) {
  const current = text(item.current);
  const candidate = text(item.candidate);
  const diff = text(item.diff);
  const changelog = text(item.changelog);
  const reviewable = Boolean(current && candidate && current !== candidate && diff && changelog);
  return {
    id: text(item.id) ?? "unknown-upstream",
    current,
    candidate,
    diff,
    changelog,
    stars: typeof item.stars === "number" && Number.isFinite(item.stars) ? item.stars : null,
    status: reviewable ? "reviewable" : "unproven",
    reason: reviewable ? null : "exact-current-candidate-diff-and-changelog-required",
  };
}

/**
 * Reconcile one scheduled, read-only Development Steward run.
 * Collection adapters provide evidence; this core never contacts or mutates a repository.
 * Repeated mistakes come from the private mistake log in the steward's HOME when `home` is supplied.
 * `skillsUpstream` is the result of `checkSkillsUpstream` (src/skills-upstream.mjs): the report lists every catalogued
 * skill of another author that fell behind its source or no longer exists upstream.
 * @param {unknown} input
 * @param {{home?: string, skillsUpstream?: any}} [options]
 */
export function buildDevelopmentStewardReview(input, { home, skillsUpstream } = {}) {
  const value = isRecord(input) ? input : {};
  /** @type {string[]} */
  const errors = [];
  const observedAt = text(value.observedAt);
  if (!observedAt || !Number.isFinite(Date.parse(observedAt))) errors.push("observedAt must be a deterministic timestamp");
  const supplied = Array.isArray(value.repositories) ? value.repositories.filter(isRecord) : [];
  for (const repository of supplied) {
    const id = text(repository.id) ?? "unknown";
    if (!allowedIds.has(id)) errors.push(`repository not allowlisted: ${id}`);
  }
  const byId = new Map(supplied.filter((repository) => allowedIds.has(text(repository.id) ?? "")).map((repository) => [text(repository.id), repository]));
  const repositories = primaryRepositoryAllowlist.map((allowlisted) => {
    const repository = byId.get(allowlisted.id);
    if (!repository) return {
      ...allowlisted,
      status: "unproven",
      revision: null,
      error: "repository-evidence-missing",
      upstream: [],
      clean: false,
      activeWriter: true,
      evaluations: [],
    };
    const revision = text(repository.revision);
    const localError = text(repository.error);
    const statusUnproven = repository.status !== undefined && !["healthy", "action-needed", "blocked"].includes(String(repository.status));
    const verifiedRevision = revision && /^[a-f0-9]{40}$/i.test(revision) ? revision : null;
    const evaluations = Array.isArray(repository.evaluations) ? repository.evaluations.filter(isRecord).map((evaluation) => ({
      id: text(evaluation.id) ?? "unknown-evaluation",
      changeId: text(evaluation.changeId) ?? text(evaluation.id),
      area: text(evaluation.area) ?? "unknown",
      state: text(evaluation.state) ?? "unproven",
      summary: text(evaluation.summary) ?? "Evidence missing.",
      deterministic: evaluation.deterministic === true,
      safeUpdate: evaluation.safeUpdate === true,
      focusedChecks: Array.isArray(evaluation.focusedChecks) ? evaluation.focusedChecks.filter((check) => typeof check === "string" && check.trim()) : [],
      device: evaluation.device === "mobile" ? "mobile" : "computer",
    })) : [];
    const upstream = Array.isArray(repository.upstream) ? repository.upstream.filter(isRecord).map(normalizeUpstream) : [];
    const needsAction = evaluations.some((evaluation) => evaluation.state === "action-needed") || upstream.some((item) => item.status === "reviewable");
    return {
      ...allowlisted,
      revision: verifiedRevision,
      clean: repository.clean === true,
      activeWriter: repository.activeWriter !== false,
      status: localError || repository.status === "blocked"
        ? "blocked-local"
        : verifiedRevision === null || statusUnproven
          ? "unproven"
          : needsAction
            ? "action-needed"
            : "healthy",
      error: localError ?? (verifiedRevision === null ? "repository-revision-unproven" : statusUnproven ? "repository-status-unproven" : null),
      upstream,
      evaluations,
    };
  });

  const reportItemsByRepository = repositories.map((repository) => {
    if (repository.status === "blocked-local") return [{ repositoryId: repository.id, title: `${repository.name}: collection blocked`, detail: repository.error ?? "Unknown local blocker.", device: "computer", state: "blocked" }];
    if (repository.status === "unproven") return [{ repositoryId: repository.id, title: `${repository.name}: evidence unproven`, detail: repository.error ?? "Repository freshness evidence is missing.", device: "computer", state: "unproven" }];
    const evaluationItems = repository.evaluations.filter((evaluation) => evaluation.state === "action-needed").map((evaluation) => ({
      repositoryId: repository.id,
      title: `${repository.name}: ${evaluation.id}`,
      detail: evaluation.summary,
      device: evaluation.device,
      state: "action-needed",
    }));
    const upstreamItems = repository.upstream.filter((item) => item.status === "reviewable").map((item) => ({
      repositoryId: repository.id,
      title: `${repository.name}: review ${item.id} ${item.current} → ${item.candidate}`,
      detail: `Pinned diff: ${item.diff}. Changelog: ${item.changelog}`,
      device: "computer",
      state: "action-needed",
    }));
    return [...evaluationItems, ...upstreamItems];
  });
  const reportItems = [];
  for (let itemIndex = 0; reportItems.length < 5; itemIndex += 1) {
    let added = false;
    for (const repositoryItems of reportItemsByRepository) {
      const item = repositoryItems[itemIndex];
      if (!item) continue;
      reportItems.push(item);
      added = true;
      if (reportItems.length === 5) break;
    }
    if (!added) break;
  }
  const draftChanges = repositories.flatMap((repository) => repository.evaluations
    .filter((evaluation) => errors.length === 0 && repository.revision !== null && repository.status === "action-needed" && repository.clean === true && repository.activeWriter === false && evaluation.changeId !== null && evaluation.state === "action-needed" && evaluation.deterministic && evaluation.safeUpdate && evaluation.focusedChecks.length > 0)
    .map((evaluation) => ({
      repositoryId: repository.id,
      evaluationId: evaluation.id,
      changeId: evaluation.changeId,
      revision: repository.revision,
      action: "prepare-branch-and-draft-pr",
      focusedChecks: evaluation.focusedChecks,
      autoMerge: false,
      releaseAuthorized: false,
      productionAuthorized: false,
    })));
  const checkInEvidence = reportItems.map((item, index) => ({
    id: `development-steward:${item.repositoryId}:${index + 1}`,
    source: "repository",
    repository: item.repositoryId,
    observedAt,
    subject: item.title,
    claim: "human-action",
    state: item.state,
    requiresHuman: true,
    providerEvidence: false,
    action: { title: item.title, reason: item.detail, capability: item.device, minutes: item.device === "mobile" ? 5 : 15 },
  }));

  const repeatedMistakes = home
    ? listMistakes({ home, repeated: true }).mistakes.map((mistake) => ({ id: mistake.id, incidents: mistake.incidents, proposedControl: mistake.proposedControl ?? null }))
    : [];

  const skillsBehind = skillsUpstream && Array.isArray(skillsUpstream.skills)
    ? {
      catalogVersion: skillsUpstream.catalogVersion ?? null,
      checked: skillsUpstream.checked ?? skillsUpstream.skills.length,
      reviewed: skillsUpstream.skills.filter((/** @type {any} */ row) => row.state === "revisada").map((/** @type {any} */ row) => row.name),
      behind: skillsUpstream.skills.filter((/** @type {any} */ row) => row.state === "atrasada")
        .map((/** @type {any} */ row) => ({ group: row.group, name: row.name, repository: row.repository, path: row.path, pinned: row.pinned, latest: row.latest, latestDate: row.latestDate })),
      gone: skillsUpstream.skills.filter((/** @type {any} */ row) => row.state === "ya-no-existe").map((/** @type {any} */ row) => row.name),
      unread: skillsUpstream.skills.filter((/** @type {any} */ row) => row.state === "desconocido").map((/** @type {any} */ row) => row.name),
      unknownProvenance: Array.isArray(skillsUpstream.unknownProvenance) ? skillsUpstream.unknownProvenance : [],
    }
    // The comparison did not finish (network, time limit): the report says so instead of leaving the section out.
    : skillsUpstream && typeof skillsUpstream.failed === "string"
      ? { catalogVersion: null, checked: 0, behind: [], reviewed: [], gone: [], unread: [], unknownProvenance: [], failed: skillsUpstream.failed }
      : null;

  const controls = home ? weeklyControls(home, primaryRepositoryAllowlist
    .filter(repo => byId.has(repo.id)).map(repo => repo.repository)) : null;
  return {
    schemaVersion: 1,
    contractVersion: "1.41.0",
    operation: "development-steward",
    valid: errors.length === 0,
    errors,
    observedAt,
    schedule: getDevelopmentStewardSchedule(),
    repositories,
    report: {
      visibility: "private-home",
      title: "Development Steward weekly review",
      summary: reportSummary(reportItems.length, controls),
      items: reportItems,
      repeatedMistakes,
      controls,
      skillsUpstream: skillsBehind,
    },
    checkInEvidence,
    draftChanges,
    authorization: { draftPreparationOnly: true, mergeGranted: false, releaseGranted: false, productionGranted: false },
    externalWriteIntents: [],
    externalSideEffects: [],
  };
}

/** Reconcile durable session cursors separately from pending publication recommendations.
 * @param {unknown} input
 * @param {{home: string, skillsUpstream?: any}} options
 */
export async function processDevelopmentStewardReview(input, { home, skillsUpstream }) {
  const review = buildDevelopmentStewardReview(input, { home, skillsUpstream });
  if (!review.valid) return { ...review, retro: null };
  const { observedIds, ...retro } = await reconcileStewardRetro(input, review, { home, allowedIds });
  // Older T3 batches supply only activity. A declared scope (even empty)
  // always wins. Never infer permissions, draft targets or scope from history.
  if (isRecord(input) && !Object.hasOwn(input, "repositories")) {
    review.report.controls = weeklyControls(home, primaryRepositoryAllowlist
      .filter(repo => observedIds.has(repo.id)).map(repo => repo.repository));
    review.report.summary = reportSummary(review.report.items.length, review.report.controls);
  }
  return { ...review, draftChanges: retro.draftChanges, retro };
}
