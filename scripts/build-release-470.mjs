// @ts-check
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSkillCatalog } from '../src/skills.mjs';
import { checkRolePolicyOutputs, renderAntigravityRule, renderClaudeRule, renderHostInstructions } from '../src/role-policy.mjs';
import { checkActiveToolingDocs } from './check-active-tooling-docs.mjs';
import { openUpstreamClones } from '../src/skills-upstream.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const version = '4.7.0', previous = '4.6.0', catalogVersion = '0.94.0', previousCatalog = '0.93.0', prefix = `artifacts/${version}`;
// 4.7.0: Absorbs latest upstream versions of Emil Kowalski (21 skills), Jakub Krehel `better-*` (7 skills),
// Impeccable 4.13.1 (engine 0.1.35), Stately/XState (4 skills), and shadcn into catalog 0.94.0 so HOME syncs
// cleanly without losing external design/animation updates.

const EMIL_REPO = 'https://github.com/emilkowalski/skills';
const EMIL_COMMIT = 'f2a50de0df80919bea4a498af1c7d2b38bce5ebf';
const JAKUB_REPO = 'https://github.com/jakubkrehel/skills';
const JAKUB_COMMIT = '0a657eaee0c43cbc6ec32ccb92abe9a946c972a6';
const IMPECCABLE_REPO = 'https://github.com/pbakaus/impeccable';
const IMPECCABLE_COMMIT = '2c8eadfe116fd49e53ac8bc7e0b90495758335e5';
const STATELY_REPO = 'https://github.com/statelyai/skills';
const STATELY_COMMIT = '4868374a255ea22f1ce3b438f3e311db1c64e7fb';
const SHADCN_REPO = 'https://github.com/shadcn/ui';
const SHADCN_COMMIT = 'e4734c7c1a09272e5fad0713cee2b35979eedad4';

/** @type {string[]} */
const retired = [];
/** @type {Record<string, string[]>} */
const unmanagedRetired = {};

/** @type {string[]} */
const updatedSkills = [
  'animate-expo', 'animation-performance', 'apple-design', 'ask-sonner', 'break-ui',
  'emil-animate', 'emil-design-eng', 'improve-animations', 'mobile-native', 'pick-ui-library', 'review-animations',
  'better-accessibility', 'better-interface', 'better-layout', 'better-typography', 'better-ui', 'interface-review',
  'impeccable', 'shadcn',
];

/** @type {Array<{name: string, kind: 'internal'|'upstream'|'external', repo: string, commit: string, path: string, license: string}>} */
const newSkills = [
  { name: 'animation-vocabulary', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/animation-vocabulary', license: 'MIT' },
  { name: 'ask-emil', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/ask-emil', license: 'MIT' },
  { name: 'choreograph', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/choreograph', license: 'MIT' },
  { name: 'emil-prototype', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/prototype', license: 'MIT' },
  { name: 'find-animation-opportunities', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/find-animation-opportunities', license: 'MIT' },
  { name: 'fix-layout-shift', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/fix-layout-shift', license: 'MIT' },
  { name: 'gestures', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/gestures', license: 'MIT' },
  { name: 'learn-taste', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/learn-taste', license: 'MIT' },
  { name: 'remove-animations', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/remove-animations', license: 'MIT' },
  { name: 'write-swift', kind: 'external', repo: EMIL_REPO, commit: EMIL_COMMIT, path: 'skills/write-swift', license: 'MIT' },
  { name: 'better-motion', kind: 'upstream', repo: JAKUB_REPO, commit: JAKUB_COMMIT, path: 'skills/better-motion', license: 'MIT' },
  { name: 'state-management', kind: 'external', repo: STATELY_REPO, commit: STATELY_COMMIT, path: 'skills/state-management', license: 'MIT' },
  { name: 'stately', kind: 'external', repo: STATELY_REPO, commit: STATELY_COMMIT, path: 'skills/stately', license: 'MIT' },
  { name: 'xstate-v5', kind: 'external', repo: STATELY_REPO, commit: STATELY_COMMIT, path: 'skills/xstate-v5', license: 'MIT' },
  { name: 'xstate-v6', kind: 'external', repo: STATELY_REPO, commit: STATELY_COMMIT, path: 'skills/xstate-v6', license: 'MIT' },
];

/** @type {Record<string, [string, string]>} */
const updatedPins = {
  'animate-expo': [EMIL_COMMIT, 'skills/animate-expo'],
  'animation-performance': [EMIL_COMMIT, 'skills/animation-performance'],
  'apple-design': [EMIL_COMMIT, 'skills/apple-design'],
  'ask-sonner': [EMIL_COMMIT, 'skills/ask-sonner'],
  'break-ui': [EMIL_COMMIT, 'skills/break-ui'],
  'emil-animate': [EMIL_COMMIT, 'skills/animate'],
  'emil-design-eng': [EMIL_COMMIT, 'skills/emil-design-eng'],
  'improve-animations': [EMIL_COMMIT, 'skills/improve-animations'],
  'mobile-native': [EMIL_COMMIT, 'skills/mobile-native'],
  'pick-ui-library': [EMIL_COMMIT, 'skills/pick-ui-library'],
  'review-animations': [EMIL_COMMIT, 'skills/review-animations'],
  'better-accessibility': [JAKUB_COMMIT, 'skills/better-accessibility'],
  'better-interface': [JAKUB_COMMIT, 'skills/better-interface'],
  'better-layout': [JAKUB_COMMIT, 'skills/better-layout'],
  'better-typography': [JAKUB_COMMIT, 'skills/better-typography'],
  'better-ui': [JAKUB_COMMIT, 'skills/better-ui'],
  'interface-review': [JAKUB_COMMIT, 'skills/interface-review'],
  'impeccable': [IMPECCABLE_COMMIT, '.agents/skills/impeccable'],
  'shadcn': [SHADCN_COMMIT, 'skills/shadcn'],
};

// Byte budgets checked in both modes.
const pageBudget = 7956, ruleBudget = 2500;
const mode = process.argv[2];
if (process.argv.length !== 3 || !['--write', '--check'].includes(mode)) throw new Error('Use --write or --check');
/** @param {string|Buffer} value */
const hash = value => createHash('sha256').update(value).digest('hex');
/** @param {string} path */
const bytes = path => readFile(resolve(root, path));
/** @param {string} path @param {string|Buffer} value */
async function output(path, value) {
  for (const ref of ['refs/remotes/origin/develop', 'refs/remotes/origin/main', `refs/tags/v${version}`]) {
    let published;
    try { published = execFileSync('git', ['show', `${ref}:${path}`], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }); } catch { continue; }
    if (!published.equals(Buffer.from(value))) throw new Error(`Published ${path} is immutable; create a new version`);
  }
  if (mode === '--check') {
    if (!(await bytes(path)).equals(Buffer.from(value))) throw new Error(`Generated bytes drift: ${path}`);
    return;
  }
  await mkdir(dirname(resolve(root, path)), { recursive: true });
  await writeFile(resolve(root, path), value);
}
/** @param {{sourcePath:string}} artifact @param {string} path @param {string|Buffer} value */
async function ship(artifact, path, value) {
  if ((await bytes(artifact.sourcePath)).equals(Buffer.from(value))) return;
  artifact.sourcePath = path;
  await output(path, value);
}
/** @type {number} */
let pageBytes = 0;
/** @param {string} directory @returns {Promise<string[]>} */
async function files(directory) {
  const result = [];
  for (const entry of await readdir(resolve(root, directory), { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) result.push(...await files(path));
    else if (entry.isFile()) result.push(path);
    else throw new Error(`Nonregular skill source: ${path}`);
  }
  return result.sort();
}
/** @param {string} directory */
async function folderHash(directory) {
  const digest = createHash('sha256');
  for (const path of await files(directory)) digest.update(relative(directory, path)).update('\0').update(await bytes(path)).update('\0');
  return digest.digest('hex');
}
/** @param {[string, Buffer][]} entries */
function treeHash(entries) {
  const digest = createHash('sha256');
  for (const [path, value] of [...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) digest.update(path).update('\0').update(value).update('\0');
  return digest.digest('hex');
}
/** Shared global instructions: canonical body plus the generated host sections. */
async function globalInstructions() {
  const body = (await bytes('config/global-instructions.md')).toString();
  for (const marker of ['{{shared-host-rules}}', '{{codex-host}}', '{{claude-host}}', '{{visual-delivery}}']) if (!body.includes(marker)) throw new Error(`Missing ${marker}`);
  return body.replace('{{visual-delivery}}', (await bytes('config/visual-delivery.md')).toString().trimEnd()).replace('{{shared-host-rules}}', renderHostInstructions('shared').trimEnd())
    .replace('{{codex-host}}', renderHostInstructions('codex').trimEnd())
    .replace('{{claude-host}}', renderHostInstructions('claude').trimEnd());
}
const hostProfiles = () => ['shared', 'codex', 'claude'].map(host => renderHostInstructions(/** @type {'shared'|'codex'|'claude'} */ (host)).trimEnd()).join('\n\n');

const releaseNote = `## ${version}: upstream skill catalog refresh (Emil, better-*, Impeccable 4.13.1, Stately/XState, shadcn)

Contract ${version} (catalog ${catalogVersion}).

- Updates ${updatedSkills.length} catalogued skills to their latest upstream commits: 11 Emil Kowalski skills (\`${EMIL_COMMIT.slice(0, 8)}\`), 6 Jakub Krehel \`better-*\` / \`interface-review\` skills (\`${JAKUB_COMMIT.slice(0, 8)}\`), \`impeccable\` 4.13.1 (engine 0.1.35, \`${IMPECCABLE_COMMIT.slice(0, 8)}\`), and \`shadcn\` (\`${SHADCN_COMMIT.slice(0, 8)}\`, excluding upstream \`evals/\`).
- Adds/restores ${newSkills.length} skills into catalog ${catalogVersion}: 10 Emil Kowalski skills (including \`animation-vocabulary\`, \`emil-prototype\`, \`find-animation-opportunities\`, \`write-swift\`, \`ask-emil\`, \`choreograph\`, \`fix-layout-shift\`, \`gestures\`, \`learn-taste\`, \`remove-animations\`), \`better-motion\`, and 4 Stately/XState skills (\`state-management\`, \`stately\`, \`xstate-v5\`, \`xstate-v6\`, excluding upstream \`evals/\`).
- Removes the restored skill destinations from \`cleanup\` so shared HOME installation manages them cleanly across Codex, Claude, and Antigravity.

Rollback: \`development-system rollback\` to ${previous}.

Everything else is ${previous}.
`;

const roleCheck = checkRolePolicyOutputs(root);
if (!roleCheck.valid) throw new Error(roleCheck.errors.join('; '));
const manifest = JSON.parse((await bytes(`manifests/${previous}.json`)).toString());
for (const artifact of manifest.artifacts) {
  if (hash(await bytes(artifact.sourcePath)) !== artifact.sha256) throw new Error(`Previous artifact drift: ${artifact.sourcePath}`);
}
const catalog = JSON.parse((await bytes(`catalog/${previousCatalog}.json`)).toString());
const previousPaths = [...new Set([
  `manifests/${previous}.json`, `catalog/${previousCatalog}.json`,
  ...manifest.artifacts.map((/** @type {{sourcePath:string}} */ artifact) => artifact.sourcePath),
  ...catalog.skills.flatMap((/** @type {{variants:{sourceDirectory:string}[]}} */ skill) => skill.variants.map(variant => variant.sourceDirectory)),
])];
for (const ref of ['refs/remotes/origin/develop', 'refs/remotes/origin/main', `refs/tags/v${previous}`]) {
  try { execFileSync('git', ['cat-file', '-e', `${ref}:manifests/${previous}.json`], { cwd: root, stdio: 'ignore' }); } catch { continue; }
  try { execFileSync('git', ['diff', '--quiet', ref, '--', ...previousPaths], { cwd: root, stdio: 'ignore' }); }
  catch { throw new Error(`Published ${previous} sources differ from ${ref}; create a new version instead`); }
}
const previousErrors = await validateSkillCatalog(structuredClone(catalog), root);
if (previousErrors.length) throw new Error(`Previous catalog ${previousCatalog} drift: ${previousErrors.join('; ')}`);
catalog.catalogVersion = catalogVersion;

const cleanup = new Set(catalog.cleanup ?? []);
for (const name of retired) {
  const index = catalog.skills.findIndex((/** @type {{logicalName:string}} */ row) => row.logicalName === name);
  if (index < 0) {
    const paths = /** @type {Record<string, string[]>} */ (unmanagedRetired)[name];
    if (!paths) throw new Error(`${name} missing from catalog`);
    for (const path of paths) cleanup.add(path);
    continue;
  }
  const [skill] = catalog.skills.splice(index, 1);
  for (const variant of skill.variants) cleanup.add(variant.destination);
  catalog.operationalEvidenceSkills = (catalog.operationalEvidenceSkills ?? []).filter((/** @type {string} */ evidence) => evidence !== name);
  if (catalog.operationalEvidenceContracts) delete catalog.operationalEvidenceContracts[name];
}

/** @type {Awaited<ReturnType<typeof openUpstreamClones>> | undefined} */
let clones;
/** @param {string} name @param {string} repository @param {string} commit @param {string} path */
async function upstreamHashes(name, repository, commit, path) {
  if (mode === '--check') {
    const written = JSON.parse((await bytes(`catalog/${catalogVersion}.json`)).toString()).skills
      .find((/** @type {{logicalName:string}} */ row) => row.logicalName === name)?.source?.upstreamReference;
    if (!written || written.commit !== commit || written.path !== path) throw new Error(`${name}: run --write to compute its upstream hashes`);
    return { capabilityTreeSha256: written.capabilityTreeSha256, licenseSha256: written.licenseSha256 };
  }
  clones ??= await openUpstreamClones();
  const directory = await clones.clone(repository);
  const show = (/** @type {string} */ file) => clones?.git(directory, 'show', `${commit}:${file}`) ?? Promise.reject(new Error('closed'));
  const listed = (await clones.git(directory, 'ls-tree', '-r', '--name-only', commit, '--', path)).toString().split('\n').filter(Boolean);
  if (listed.length === 0) throw new Error(`${name}: ${path} does not exist at ${commit}`);
  const entries = /** @type {[string, Buffer][]} */ (await Promise.all(listed.map(async file => [file.slice(path.length + 1), await show(file)])));
  const license = (await clones.git(directory, 'ls-tree', '--name-only', commit)).toString().split('\n').find(file => /^LICEN[CS]E(\.md|\.txt)?$/i.test(file));
  return { capabilityTreeSha256: treeHash(entries), licenseSha256: license ? hash(await show(license)) : undefined };
}

try {
  for (const name of updatedSkills) {
    const skill = catalog.skills.find((/** @type {{logicalName:string}} */ row) => row.logicalName === name);
    if (!skill) throw new Error(`${name} missing from catalog`);
    const kind = /^artifacts\/[^/]+\/skills\/(internal|upstream|external)\//.exec(skill.variants[0].sourceDirectory)?.[1];
    if (!kind) throw new Error(`${name}: unknown skill kind`);
    if (skill.source.repository !== 'https://github.com/AO-HyS/development-system') throw new Error(`${name} is not a Development System copy`);
    const directory = `${prefix}/skills/${kind}/${name}`;
    skill.source.path = directory;
    const pin = updatedPins[name];
    if (pin && skill.source.upstreamReference) {
      const [commit, upstreamPath] = pin;
      const { capabilityTreeSha256, licenseSha256 } = await upstreamHashes(name, skill.source.upstreamReference.repository, commit, upstreamPath);
      skill.source.upstreamReference.commit = commit;
      skill.source.upstreamReference.path = upstreamPath;
      skill.source.upstreamReference.capabilityTreeSha256 = capabilityTreeSha256;
      if (licenseSha256) skill.source.upstreamReference.licenseSha256 = licenseSha256;
      if (name === 'impeccable') {
        skill.source.upstreamReference.version = '4.13.1';
        skill.source.upstreamReference.engine = {
          version: '0.1.35',
          sha256: '04bf9aec5d6718aac12c67576d693fee6c7e1b72c6fa98248ab27a69c18d1f34',
          url: 'https://github.com/pbakaus/impeccable/releases/download/engine-v0.1.35/impeccable-darwin-arm64',
        };
      }
    }
    const folderSha256 = await folderHash(directory);
    for (const variant of skill.variants) {
      variant.sourceDirectory = directory;
      variant.folderSha256 = folderSha256;
    }
  }

  for (const entry of newSkills) {
    const { name, kind, repo, commit, path: upstreamPath, license } = entry;
    if (catalog.skills.some((/** @type {{logicalName:string}} */ row) => row.logicalName === name)) throw new Error(`${name} is already in the catalog`);
    const directory = `${prefix}/skills/${kind}/${name}`;
    const folderSha256 = await folderHash(directory);
    const { capabilityTreeSha256, licenseSha256 } = await upstreamHashes(name, repo, commit, upstreamPath);
    const variants = [
      { id: `${name}.codex`, harness: 'codex', sourceDirectory: directory, destination: `.agents/skills/${name}`, folderSha256, expectedMirrorOf: null },
      { id: `${name}.claude`, harness: 'claude', sourceDirectory: directory, destination: `.claude/skills/${name}`, folderSha256, expectedMirrorOf: `${name}.codex`, install: 'symlink' },
      { id: `${name}.antigravity`, harness: 'antigravity', sourceDirectory: directory, destination: `.gemini/config/skills/${name}`, folderSha256, expectedMirrorOf: `${name}.codex`, install: 'symlink' },
    ];
    for (const variant of variants) cleanup.delete(variant.destination);
    catalog.skills.push({
      logicalName: name,
      physicalHarnesses: ['codex', 'claude', 'antigravity'],
      source: {
        repository: 'https://github.com/AO-HyS/development-system',
        commit: '$INSTALL_COMMIT',
        path: directory,
        upstreamReference: {
          repository: repo,
          commit,
          path: upstreamPath,
          license,
          ...(licenseSha256 ? { licenseSha256 } : {}),
          capabilityTreeSha256,
        },
      },
      variants,
    });
  }
} finally {
  if (clones) await clones.close();
}

catalog.cleanup = [...cleanup];

const errors = await validateSkillCatalog(catalog, root);
if (errors.length) throw new Error(errors.join('; '));
if (String(catalogVersion) !== String(previousCatalog)) await output(`catalog/${catalogVersion}.json`, JSON.stringify(catalog, null, 2) + '\n');

manifest.contractVersion = version;

const globalPage = await globalInstructions();
pageBytes = Buffer.byteLength(globalPage);
if (pageBytes > pageBudget) throw new Error(`Global page is ${pageBytes} bytes, over ${pageBudget}`);
let globalPageShippedPath = null;

for (const artifact of manifest.artifacts) {
  const name = artifact.logicalName;
  if (name === 'skill-catalog') artifact.sourcePath = `catalog/${catalogVersion}.json`;
  if (name === 'claude-orchestration-policy-json') await ship(artifact, `${prefix}/runtime/claude-orchestration/policy.json`, await bytes('claude/orchestration/policy.json'));
  if (name === 'claude-orchestration-codex-review-mjs') await ship(artifact, `${prefix}/runtime/claude-orchestration/codex-review.mjs`, await bytes('claude/orchestration/codex-review.mjs'));
  if (name === 'claude-orchestration-roster-guard-mjs') await ship(artifact, `${prefix}/runtime/claude-orchestration/roster-guard.mjs`, await bytes('claude/orchestration/roster-guard.mjs'));

  const generated = /^\.claude\/(agents|rules)\/([\w.-]+\.md)$/.exec(artifact.destination ?? '');
  if (generated && (name.startsWith('claude-agent-') || name === 'claude-rule-orchestration-md')) {
    const current = await bytes(`claude/${generated[1]}/${generated[2]}`);
    if (!current.equals(await bytes(artifact.sourcePath))) {
      artifact.sourcePath = `${prefix}/claude/${generated[1]}/${generated[2]}`;
      await output(artifact.sourcePath, current);
    }
  }

  if (name === 'antigravity-rule-orchestration-md') {
    await ship(artifact, `${prefix}/antigravity/rules/orchestration.md`, await bytes('antigravity/rules/orchestration.md'));
  }

  if (name === 'agent-roster') {
    artifact.sourcePath = `config/${version}/agent-roster.json`;
    await output(artifact.sourcePath, await bytes('config/agent-roster.json'));
  }

  if (name === 'personal-codex-instructions') {
    if (globalPageShippedPath === null) {
      if (!(await bytes(artifact.sourcePath)).equals(Buffer.from(globalPage))) {
        globalPageShippedPath = `${prefix}/global-codex-instructions.md`;
        await output(globalPageShippedPath, globalPage);
      } else {
        globalPageShippedPath = artifact.sourcePath;
      }
    }
    artifact.sourcePath = globalPageShippedPath;
  }

  if (['development-contract', 'orchestration-contract', 'model-routing'].includes(name)) {
    const original = (await bytes(artifact.sourcePath)).toString();
    const hostStart = original.indexOf('\n## Generated host role profiles');
    const browserStart = original.indexOf('\n## Browser resource preparation');
    if (hostStart < 0) throw new Error(`Missing generated host guidance: ${name}`);
    const suffix = browserStart > hostStart ? original.slice(browserStart) : '';
    let current = original.slice(0, hostStart);
    const previousNote = current.indexOf('\n## 3.0.0: ');
    if (previousNote < 0 || current.indexOf(`\n## ${previous}: `) < previousNote) throw new Error(`Missing the 3.0.0 or ${previous} note: ${name}`);
    const kept = current.slice(previousNote).trimEnd();
    current = current.slice(0, previousNote).replaceAll(previous, version).replaceAll(previousCatalog, catalogVersion);
    current = current.trimEnd() + '\n' + kept + '\n\n' + releaseNote;
    const filename = name === 'development-contract' ? 'contract' : name;
    artifact.sourcePath = `${prefix}/${filename}.md`;
    await output(artifact.sourcePath, (current.trimEnd() + '\n\n## Generated host role profiles\n\n' + hostProfiles() + '\n' + suffix).trimEnd() + '\n');
  }
  artifact.sha256 = hash(await bytes(artifact.sourcePath));
}

const claudeRule = renderClaudeRule();
const claudeRuleBytes = Buffer.byteLength(claudeRule);
if (claudeRuleBytes > ruleBudget) throw new Error(`Claude rule is ${claudeRuleBytes} bytes, over ${ruleBudget}`);
const claudeRuleArtifact = manifest.artifacts.find((/** @type {{logicalName:string}} */ artifact) => artifact.logicalName === 'claude-rule-orchestration-md');
if (!claudeRuleArtifact || !(await bytes(claudeRuleArtifact.sourcePath)).equals(Buffer.from(claudeRule))) throw new Error('The manifest does not ship the generated Claude rule');

const antigravityRule = renderAntigravityRule();
const antigravityRuleBytes = Buffer.byteLength(antigravityRule);
if (antigravityRuleBytes > ruleBudget) throw new Error(`Antigravity rule is ${antigravityRuleBytes} bytes, over ${ruleBudget}`);
const antigravityRuleArtifact = manifest.artifacts.find((/** @type {{logicalName:string}} */ artifact) => artifact.logicalName === 'antigravity-rule-orchestration-md');
if (!antigravityRuleArtifact || !(await bytes(antigravityRuleArtifact.sourcePath)).equals(Buffer.from(antigravityRule))) throw new Error('The manifest does not ship the generated Antigravity rule');

await output(`manifests/${version}.json`, JSON.stringify(manifest, null, 2) + '\n');
const pkg = JSON.parse((await bytes('package.json')).toString());
const patchOf = version.replace(/\.\d+$/, '.');
if (pkg.contractVersion !== version || !(pkg.version === version || (pkg.version.startsWith(patchOf) && /^\d+$/.test(pkg.version.slice(patchOf.length))))) throw new Error('Package version mismatch');
if (!String(pkg.scripts?.['skills:audit']).includes(`--version ${catalogVersion}`)) throw new Error(`package.json skills:audit must audit catalog ${catalogVersion}`);
await checkActiveToolingDocs();
console.log(JSON.stringify({
  version,
  previous,
  catalogVersion,
  skills: catalog.skills.length,
  updatedSkills: updatedSkills.length,
  newSkills: newSkills.map(s => s.name),
  pageBytes: `${pageBytes}/${pageBudget}`,
  claudeRuleBytes: `${claudeRuleBytes}/${ruleBudget}`,
  antigravityRuleBytes: `${antigravityRuleBytes}/${ruleBudget}`,
  operation: mode,
}));
