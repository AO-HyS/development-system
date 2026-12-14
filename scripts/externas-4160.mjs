// @ts-check
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = '4.16.0';
const PREFIX = `artifacts/${VERSION}/skills/external`;
const OWN_REPO = 'https://github.com/AO-HyS/development-system';

/**
 * @typedef {{
 *   repository: string,
 *   commit: string,
 *   license: string,
 *   licenseSha256?: string,
 * }} ExternalRepoPin
 *
 * @typedef {{
 *   name: string,
 *   source: keyof typeof EXTERNAL_REPOS,
 *   upstreamPath: string,
 *   capabilityTreeSha256: string,
 *   version?: string,
 *   engine?: { version: string, sha256: string, url: string },
 * }} ExternalSkillPin
 */

export const EXTERNAL_REPOS = /** @type {const} */ ({
  jakubkrehel: {
    repository: 'https://github.com/jakubkrehel/skills',
    commit: 'f8457b0f6c786ae1342d20ecd85ef8e332d652a2',
    license: 'MIT',
    licenseSha256: 'ed1dfe988fc40511b4845ccd9050a143a2002fee3bedc8064c47fa342b5d8d4f',
  },
  impeccable: {
    repository: 'https://github.com/pbakaus/impeccable',
    commit: '08c7b6733a7e9296169bad6590cceccb4b6ee8f8',
    license: 'Apache-2.0',
    licenseSha256: '02bb8c3b4e70190e3986c0404ad2fd8d639b4f534252d82379cc1b502b6d1812',
  },
  mattpocock: {
    repository: 'https://github.com/mattpocock/skills',
    commit: 'dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf',
    license: 'MIT',
    licenseSha256: '0e7ac423bf2c6e223b7c5b156f8cf72da49d748e56a1641402c31f22ad07dbb5',
  },
  'good-css': {
    repository: 'https://github.com/vojtaholik/good-css',
    commit: 'ed4362f1c371c7b45c10d1007f5dbd8610df5323',
    license: 'MIT',
    licenseSha256: 'dcdeb88707627233bbc76f69febd77ef78a665424a0e0194b3416a473d33cede',
  },
  shadcn: {
    repository: 'https://github.com/shadcn/ui',
    commit: 'c666d3cf934de461faf5ebfb24717cf06ab3bbd5',
    license: 'MIT',
    licenseSha256: '1564074e13439397221ffd522e2e504d56561994a23d371aa5e3ad43e4f5423f',
  },
  stately: {
    repository: 'https://github.com/statelyai/skills',
    commit: 'c0c1e7196e128acf29249c52a8f848f20264bd9f',
    license: 'MIT',
    licenseSha256: '0b0fcb48781218aff6e53e9ce76d1c28152c56f6b68c4360542112898038950b',
  },
  'vercel-labs': {
    repository: 'https://github.com/vercel-labs/agent-skills',
    commit: '18e8440f8e9eebe072fe1617bf19af957e942a97',
    license: 'MIT',
  },
});

/** @type {readonly ExternalSkillPin[]} */
export const EXTERNAL_UPDATED_SKILLS = [
  { name: 'better-accessibility', source: 'jakubkrehel', upstreamPath: 'skills/better-accessibility', capabilityTreeSha256: 'e1dec25e6fd04dce49822b8c85d84fe1ef15c67e28427a67e23a14f78e1651f9' },
  { name: 'better-colors', source: 'jakubkrehel', upstreamPath: 'skills/better-colors', capabilityTreeSha256: 'b7c23d5c0be2885e0aebd72c69f0f86989eefe5ad095f8e00fbcfaf945a922cc' },
  { name: 'better-interface', source: 'jakubkrehel', upstreamPath: 'skills/better-interface', capabilityTreeSha256: 'bdbc0e7fd5ee83e75387fd4ffbcdfe738c44de4766cc41f30f7df660ebf7a013' },
  { name: 'better-layout', source: 'jakubkrehel', upstreamPath: 'skills/better-layout', capabilityTreeSha256: '1e72fc76d6777efaef944ff12c66ac0ae03f2973f619b5378ef8e109884f605d' },
  { name: 'better-motion', source: 'jakubkrehel', upstreamPath: 'skills/better-motion', capabilityTreeSha256: 'cc8f56563af4759263ab4cdcf515bbf9f8784ccbb21e3e78896e6dff456f0859' },
  { name: 'better-typography', source: 'jakubkrehel', upstreamPath: 'skills/better-typography', capabilityTreeSha256: 'f2b91e17fc3f707c4e20e97d383fe1156cf41d87717a856894e488fd21415cfb' },
  { name: 'better-ui', source: 'jakubkrehel', upstreamPath: 'skills/better-ui', capabilityTreeSha256: '79163c398e5db638fcf6bcf697d28d077af9fa9b4dcf05966d47eb156713d3a1' },
  { name: 'better-writing', source: 'jakubkrehel', upstreamPath: 'skills/better-writing', capabilityTreeSha256: 'a66aab9d9725f0c1c750c2e055e46c5944106557a448156c3191e11d5392401e' },
  { name: 'interface-review', source: 'jakubkrehel', upstreamPath: 'skills/interface-review', capabilityTreeSha256: '86e86db30652f19cf3bff60feecbe1c1c7b89cf8b7679aa50a2f3e8f2ac0d450' },
  { name: 'variant', source: 'jakubkrehel', upstreamPath: 'skills/variant', capabilityTreeSha256: 'fdddf39a685a629ed0839385aafcd1b95b04dc5f5ae21e077497bb394362aece' },
  {
    name: 'impeccable',
    source: 'impeccable',
    upstreamPath: '.agents/skills/impeccable',
    capabilityTreeSha256: '240fa8eec8775f11df1ed4b0229e6ea482fc6f8c3ee71ca741d2c8cd4bdaa598',
    version: '4.13.8',
    engine: {
      version: '0.1.42',
      sha256: 'c040e2a2f1d766e37c0e94c46d64a6ef779bc083c2eb200cdefea4d567d0e4da',
      url: 'https://github.com/pbakaus/impeccable/releases/download/engine-v0.1.42/impeccable-darwin-arm64',
    },
  },
  { name: 'domain-modeling', source: 'mattpocock', upstreamPath: 'skills/engineering/domain-modeling', capabilityTreeSha256: 'fd1f1e289ba7222efab2ba0ca75929021acc3fa403e81921bf3a0e97c436a6b8' },
  { name: 'grilling', source: 'mattpocock', upstreamPath: 'skills/productivity/grilling', capabilityTreeSha256: 'b97636c197d5c756bce6cf25303c078e0bab4ccdb32ccd29a65a14f814344cbb' },
  { name: 'handoff', source: 'mattpocock', upstreamPath: 'skills/productivity/handoff', capabilityTreeSha256: 'c1411f89bcc5e9dc8762f8409e4b8f93353be13efe78253d236de7e79a61694e' },
  { name: 'improve-codebase-architecture', source: 'mattpocock', upstreamPath: 'skills/engineering/improve-codebase-architecture', capabilityTreeSha256: '1e7601a0182ba3c0d3c3f90dfbb8e628ef31d072e678af39e4da22e1e76f1343' },
  { name: 'prototype', source: 'mattpocock', upstreamPath: 'skills/engineering/prototype', capabilityTreeSha256: '8ce8c3f363292b5dc45b03c5e9a2ae17ff63979e49998eecc755d3d7998f1ce2' },
  { name: 'retro', source: 'mattpocock', upstreamPath: 'skills/engineering/retro', capabilityTreeSha256: '8453fe3cad96ed9bc4914273060fb12bd8e5cce8b186db598a5d73c4271f1e30' },
  { name: 'setup-matt-pocock-skills', source: 'mattpocock', upstreamPath: 'skills/engineering/setup-matt-pocock-skills', capabilityTreeSha256: '8e2da9e5fd79c9c986567ff8e80a07c03bdd8bc5e3e7ea39989e8e573f577071' },
  { name: 'setup-ts-deep-modules', source: 'mattpocock', upstreamPath: 'skills/in-progress/setup-ts-deep-modules', capabilityTreeSha256: '5b95e95e85072997a5b1eee31ae0228488eaac1727562bc450ef1f7426c53f9a' },
  { name: 'to-tickets', source: 'mattpocock', upstreamPath: 'skills/engineering/to-tickets', capabilityTreeSha256: '3ebd42526b5975f9cd2faec3ec438e5a32f98dc44e70ba2b5390346cd82ed133' },
  { name: 'wayfinder', source: 'mattpocock', upstreamPath: 'skills/engineering/wayfinder', capabilityTreeSha256: 'ccd402e7e01e02d1e06fc2565b036c72ddb39d1b0e4d248f5f899f400063c618' },
  { name: 'wizard', source: 'mattpocock', upstreamPath: 'skills/engineering/wizard', capabilityTreeSha256: 'ae00d1425731abe68c73a56396bbc0c7d29cf32c00700fdbdc3573704b5792df' },
  { name: 'good-css', source: 'good-css', upstreamPath: 'skills/good-css', capabilityTreeSha256: 'e4b2db1bffc2e5e7bac87c9fe98c2108a4cd6a82468ca4831273e500046db190' },
  { name: 'shadcn', source: 'shadcn', upstreamPath: 'skills/shadcn', capabilityTreeSha256: '78ae92c2835a670844d7103c0137b1b6e7be584cde9f26a7ece79d5fbd640cd9' },
  { name: 'stately', source: 'stately', upstreamPath: 'skills/stately', capabilityTreeSha256: 'c86cac7a689616468f5d23ae70a81322ccf5e5a3ff70d013deb815b14c03d54f' },
  { name: 'vercel-react-best-practices', source: 'vercel-labs', upstreamPath: 'skills/react-best-practices', capabilityTreeSha256: '639a98690fa8f55ab654535717476054cf1e9c7426bcc9751970b09084c4673e' },
];

/**
 * @param {string} directory
 * @returns {Promise<string[]>}
 */
async function listRegularFiles(directory) {
  /** @type {string[]} */
  const result = [];
  for (const entry of await readdir(resolve(root, directory), { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isSymbolicLink()) throw new Error(`Skill directory contains symbolic link: ${path}`);
    if (entry.isDirectory()) result.push(...await listRegularFiles(path));
    else if (entry.isFile()) result.push(path);
    else throw new Error(`Nonregular skill source: ${path}`);
  }
  return result.sort();
}

/**
 * @param {string} directory
 * @returns {Promise<string>}
 */
async function folderHash(directory) {
  const digest = createHash('sha256');
  for (const path of await listRegularFiles(directory)) {
    digest.update(relative(directory, path)).update('\0').update(await readFile(resolve(root, path))).update('\0');
  }
  return digest.digest('hex');
}

/**
 * Mutate the in-memory skill catalog deterministically and offline to point
 * the 26 refreshed non-Emil external skills at `artifacts/4.16.0/skills/external/<name>`
 * with pinned upstream commits, licenses, and hashes.
 *
 * @param {{
 *   skills: Array<{
 *     logicalName: string,
 *     source: {
 *       repository: string,
 *       commit: string,
 *       path: string,
 *       upstreamReference?: {
 *         repository: string,
 *         commit: string,
 *         path: string,
 *         license?: string,
 *         licenseSha256?: string,
 *         version?: string,
 *         engine?: { version: string, sha256: string, url: string },
 *         capabilityTreeSha256: string,
 *       },
 *     },
 *     variants: Array<{
 *       id: string,
 *       harness: string,
 *       sourceDirectory: string,
 *       destination: string,
 *       folderSha256: string,
 *       expectedMirrorOf: string | null,
 *       install?: string,
 *     }>,
 *   }>,
 *   cleanup?: string[],
 *   brokenSymlinkCleanup?: string[],
 * }} catalog
 */
export async function syncExternas(catalog) {
  const cleanup = new Set(catalog.cleanup ?? []);
  const brokenCleanup = new Set(catalog.brokenSymlinkCleanup ?? []);

  for (const entry of EXTERNAL_UPDATED_SKILLS) {
    const skill = catalog.skills.find(row => row.logicalName === entry.name);
    if (!skill) throw new Error(`${entry.name} missing from catalog`);
    if (skill.source.repository !== OWN_REPO) throw new Error(`${entry.name} is not a Development System copy`);
    if (!skill.source.upstreamReference) throw new Error(`${entry.name} is missing upstreamReference`);

    /** @type {ExternalRepoPin} */
    const repo = EXTERNAL_REPOS[entry.source];
    const directory = `${PREFIX}/${entry.name}`;
    const folderSha256 = await folderHash(directory);

    skill.source.path = directory;
    skill.source.upstreamReference.repository = repo.repository;
    skill.source.upstreamReference.commit = repo.commit;
    skill.source.upstreamReference.path = entry.upstreamPath;
    skill.source.upstreamReference.license = repo.license;
    if (repo.licenseSha256) skill.source.upstreamReference.licenseSha256 = repo.licenseSha256;
    skill.source.upstreamReference.capabilityTreeSha256 = entry.capabilityTreeSha256;
    if (entry.version) skill.source.upstreamReference.version = entry.version;
    if (entry.engine) skill.source.upstreamReference.engine = { ...entry.engine };

    for (const variant of skill.variants) {
      variant.sourceDirectory = directory;
      variant.folderSha256 = folderSha256;
      cleanup.delete(variant.destination);
      brokenCleanup.delete(variant.destination);
    }
  }

  if (catalog.cleanup) catalog.cleanup = [...cleanup];
  if (catalog.brokenSymlinkCleanup) catalog.brokenSymlinkCleanup = [...brokenCleanup];
  return catalog;
}
