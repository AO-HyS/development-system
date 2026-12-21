import { agentRoster, agentRosterPath, validateAgentRoster } from "../src/agent-roster.mjs";
import { readFileSync } from "node:fs";
import { checkRolePolicyOutputs, codexRoleProfile } from "../src/role-policy.mjs";

const validation = validateAgentRoster(agentRoster);
const routes = /** @type {Array<{id: string, routeSlot: string, candidates: Array<{id: string, harness: string, model: string, reasoning: string, serviceTier?: {tier?: string}}>}>} */ (agentRoster.routes ?? []);

// P0/P1 risk review routes: Codex gpt-6.3-astra xhigh (non-Codex/Astra authors) + independent gemini-4-neon high (Codex/Astra authors).
const riskReviewSlots = ["adversarial-review", "general-review", "security-review", "backend-review", "performance-review"];
for (const slot of riskReviewSlots) {
  const route = routes.find((entry) => entry.routeSlot === slot);
  if (!route) {
    validation.errors.push(`Missing P0/P1 risk review route: ${slot}`);
    validation.valid = false;
    continue;
  }
  const primary = route.candidates[0];
  if (!primary || primary.harness !== "codex" || primary.model !== "gpt-6.3-astra" || primary.reasoning !== "xhigh" || primary.serviceTier?.tier === "priority") {
    validation.errors.push(`Risk review route ${slot} must lead with codex/gpt-6.3-astra xhigh (default tier)`);
    validation.valid = false;
  }
  if (route.candidates.some((candidate) => candidate.model === "gpt-6.1-sol")) {
    validation.errors.push(`Risk review route ${slot} must not retain gpt-6.1-sol`);
    validation.valid = false;
  }
  const crossFamily = route.candidates.some((candidate) => candidate.harness !== "codex" && candidate.model === "gemini-4-neon" && candidate.reasoning === "high");
  if (!crossFamily) {
    validation.errors.push(`Risk review route ${slot} must include a non-Codex gemini-4-neon high candidate for Codex/Astra authors`);
    validation.valid = false;
  }
}

// Pixel/visual judges: ONLY claude-opus-5-5 / claude-opus-5-6 (high) and independent gemini-4-neon high (when Opus is author).
const visualRoute = routes.find((entry) => entry.routeSlot === "visual-review");
if (!visualRoute) {
  validation.errors.push("Missing visual-review route");
  validation.valid = false;
} else {
  const allowedPixelModels = new Set(["claude-opus-5-5", "claude-opus-5-6", "gemini-4-neon"]);
  for (const candidate of visualRoute.candidates) {
    if (!allowedPixelModels.has(candidate.model) || candidate.reasoning !== "high") {
      validation.errors.push(`Visual judge candidate ${candidate.id} must be claude-opus-5-5, claude-opus-5-6, or gemini-4-neon at high effort`);
      validation.valid = false;
    }
  }
  if (!visualRoute.candidates.some((candidate) => candidate.model === "claude-opus-5-5" && candidate.reasoning === "high")
    || !visualRoute.candidates.some((candidate) => candidate.model === "gemini-4-neon" && candidate.reasoning === "high")) {
    validation.errors.push("visual-review must include both claude-opus-5-5 high and independent gemini-4-neon high");
    validation.valid = false;
  }
}

if (agentRoster.hostProfiles) {
  const reviewPolicy = agentRoster.hostProfiles.claude?.policy?.review;
  if (!reviewPolicy || reviewPolicy.engine !== "codex" || reviewPolicy.model !== "gpt-6.3-astra" || reviewPolicy.effort !== "xhigh") {
    validation.errors.push("hostProfiles.claude.policy.review must pin engine codex, model gpt-6.3-astra, effort xhigh");
    validation.valid = false;
  }
  for (const codexRiskRole of ["reviewer", "security-reviewer", "performance-auditor"]) {
    const profile = codexRoleProfile(codexRiskRole);
    if (profile.model !== "gpt-6.3-astra" || profile.reasoningEffort !== "xhigh" || profile.serviceTier !== "default") {
      validation.errors.push(`Codex risk review role ${codexRiskRole} must pin gpt-6.3-astra xhigh (default tier)`);
      validation.valid = false;
    }
  }
  const generated = checkRolePolicyOutputs();
  validation.errors.push(...generated.errors);
  validation.valid = validation.valid && generated.valid;
  // The published predecessor is immutable: every shipped native role must
  // still resolve even if a new preferred mixed-provider profile is added.
  const predecessor = JSON.parse(readFileSync(new URL('../manifests/1.40.0.json', import.meta.url), 'utf8'));
  for (const artifact of predecessor.artifacts) {
    if (!artifact.logicalName.startsWith('codex-agent-')) continue;
    try {
      codexRoleProfile(artifact.logicalName.slice('codex-agent-'.length));
    } catch (error) {
      validation.errors.push(error instanceof Error ? error.message : String(error));
      validation.valid = false;
    }
  }
}
if (!validation.valid) {
  process.stderr.write(`${validation.errors.join("\n")}\n`);
  process.exitCode = 1;
} else {
  const candidates = routes.reduce((total, route) => total + route.candidates.length, 0);
  process.stdout.write(`Agent roster OK: ${routes.length} routes, ${candidates} candidates (${agentRosterPath.pathname})\n`);
}
