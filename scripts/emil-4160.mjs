// @ts-check
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = '4.16.0';
const PREFIX = `artifacts/${VERSION}/skills/external`;
const OWN_REPO = 'https://github.com/AO-HyS/development-system';

export const EMIL_REPO = 'https://github.com/emilkowalski/skills';
export const EMIL_COMMIT = '8660acef2380863cd8a6f40febd208e4f396d0d2';
export const EMIL_LICENSE = 'MIT';
export const EMIL_LICENSE_SHA256 = '4ff5bdb7887ec1435c9cab0e8d1a7caee704d894d65c2a008ccc68b1cc2f260b';

/**
 * @typedef {{
 *   name: string,
 *   upstreamPath: string,
 *   capabilityTreeSha256: string,
 * }} EmilSkillPin
 */

/** @type {readonly EmilSkillPin[]} */
export const EMIL_UPDATED_SKILLS = [
  { name: 'emil-animate', upstreamPath: 'skills/animate', capabilityTreeSha256: 'a8c354380d367afc2fcedb027f78e25bbf667498635b34d8cd52361e4c5f7c8d' },
  { name: 'animate-expo', upstreamPath: 'skills/animate-expo', capabilityTreeSha256: '2215d87ba9872e8701b01985965973f907abe917b177816a441b833aba5050e2' },
  { name: 'animation-performance', upstreamPath: 'skills/animation-performance', capabilityTreeSha256: '20368e1a996baf22411c17b3b679b4b437be5dc9b1e7cde06ff04abccb4f03cf' },
  { name: 'apple-design', upstreamPath: 'skills/apple-design', capabilityTreeSha256: '04b7c9e4d34a174b2f61bdb3b50593d1f049b8076b847397f92c73817bc4c7c7' },
  { name: 'ask-sonner', upstreamPath: 'skills/ask-sonner', capabilityTreeSha256: '5cb8e990d7fdf4d443d485617e283d334a7d3faf6aff71fed5d252b7d8525788' },
  { name: 'break-ui', upstreamPath: 'skills/break-ui', capabilityTreeSha256: 'd6a531d7413535f50629efdae07939c2de40da41973ee3c90192e0304a0ac6ba' },
  { name: 'emil-design-eng', upstreamPath: 'skills/emil-design-eng', capabilityTreeSha256: 'd521cd5abc2f5ef47e21dd501b605963dee7bfddaf859c91a8bc62d093978d7a' },
  { name: 'improve-animations', upstreamPath: 'skills/improve-animations', capabilityTreeSha256: 'b0bb900e270252a576b8899ebe155583e3be3ae9e9f3db9351cb4d0924558699' },
  { name: 'mobile-native', upstreamPath: 'skills/mobile-native', capabilityTreeSha256: 'b5b6dce81ff72b9f7a258bbffe93b5f7769d9bb874c20178e48e836b993f3aea' },
  { name: 'pick-ui-library', upstreamPath: 'skills/pick-ui-library', capabilityTreeSha256: 'b93c5beb85b2e1ab589f253314fba5314a4732dbc1e885f6d15990355aa848e4' },
  { name: 'review-animations', upstreamPath: 'skills/review-animations', capabilityTreeSha256: '6c84b8da9f9cd00076f6c07285d68e32a40eb389f582fb1db27dec16c5d31875' },
  { name: 'animation-vocabulary', upstreamPath: 'skills/animation-vocabulary', capabilityTreeSha256: '8e0556b6c8b80b785ed9ad41e01269db7b3beffefeb25aa69bc3ef5897b41134' },
  { name: 'ask-emil', upstreamPath: 'skills/ask-emil', capabilityTreeSha256: '30710a8d23116a1423b2b1e50ef0e53d7f1dd1f9b79b00dc7ee79765cb8f8d81' },
  { name: 'choreograph', upstreamPath: 'skills/choreograph', capabilityTreeSha256: '1e7576aae6b7f541ba36c5107fc7e8e025b220b3630e5aaf839e579d7435f875' },
  { name: 'emil-prototype', upstreamPath: 'skills/prototype', capabilityTreeSha256: '49e09bfe5c1babce38e25cad1a24ad922f96de852146786f2e6fe34639b1f74b' },
  { name: 'find-animation-opportunities', upstreamPath: 'skills/find-animation-opportunities', capabilityTreeSha256: 'd942a99c1a8f08b1a42b46d6ec2561c4e905b1a13eed46eaad220398f0478d8c' },
  { name: 'fix-layout-shift', upstreamPath: 'skills/fix-layout-shift', capabilityTreeSha256: 'dfa067b2a9a2f7879497b497ca80bee9928cbe58ace959c71c5f1995a82c45ab' },
  { name: 'gestures', upstreamPath: 'skills/gestures', capabilityTreeSha256: 'ea9ec7a6bd3d2dc94a0393e0cc6efd747b8985f72ad2ed91550158665e6ae5e5' },
  { name: 'learn-taste', upstreamPath: 'skills/learn-taste', capabilityTreeSha256: '33720777b865479e7f7cbd919cb07643e299226bef0f605db44dec58dcccb8a7' },
  { name: 'remove-animations', upstreamPath: 'skills/remove-animations', capabilityTreeSha256: 'f06842c1c177a622261c9f03c854b70e8ada7076f1d825aa360469b2973fe738' },
  { name: 'write-swift', upstreamPath: 'skills/write-swift', capabilityTreeSha256: '4b3b43e96d91061ff32daef56adfa5abb0c154bddbf89ddd054b96e8707e28a3' },
];

/** @type {readonly EmilSkillPin[]} */
export const EMIL_NEW_SKILLS = [
  { name: 'interrupt-ui', upstreamPath: 'skills/interrupt-ui', capabilityTreeSha256: '30ba538e4b7434aa33f224700e14435f53e19cd9d9592a462424d4a63d36acdd' },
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
 * the 21 existing Emil Kowalski skills and the new `interrupt-ui` skill at
 * `artifacts/4.16.0/skills/external/<name>` with pinned upstream commit
 * `8660acef2380863cd8a6f40febd208e4f396d0d2`.
 *
 * @param {{
 *   skills: Array<{
 *     logicalName: string,
 *     physicalHarnesses?: string[],
 *     source: {
 *       repository: string,
 *       commit: string,
 *       path: string,
 *       upstreamReference?: {
 *         repository: string,
 *         commit: string,
 *         path: string,
 *         license: string,
 *         licenseSha256?: string,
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
export async function syncEmil(catalog) {
  const cleanup = new Set(catalog.cleanup ?? []);
  const brokenCleanup = new Set(catalog.brokenSymlinkCleanup ?? []);

  for (const entry of EMIL_UPDATED_SKILLS) {
    const skill = catalog.skills.find(row => row.logicalName === entry.name);
    if (!skill) throw new Error(`${entry.name} missing from catalog`);
    if (skill.source.repository !== OWN_REPO) throw new Error(`${entry.name} is not a Development System copy`);
    if (!skill.source.upstreamReference) throw new Error(`${entry.name} is missing upstreamReference`);

    const directory = `${PREFIX}/${entry.name}`;
    const folderSha256 = await folderHash(directory);

    skill.source.path = directory;
    skill.source.upstreamReference.repository = EMIL_REPO;
    skill.source.upstreamReference.commit = EMIL_COMMIT;
    skill.source.upstreamReference.path = entry.upstreamPath;
    skill.source.upstreamReference.license = EMIL_LICENSE;
    skill.source.upstreamReference.licenseSha256 = EMIL_LICENSE_SHA256;
    skill.source.upstreamReference.capabilityTreeSha256 = entry.capabilityTreeSha256;

    for (const variant of skill.variants) {
      variant.sourceDirectory = directory;
      variant.folderSha256 = folderSha256;
      cleanup.delete(variant.destination);
      brokenCleanup.delete(variant.destination);
    }
  }

  for (const entry of EMIL_NEW_SKILLS) {
    if (catalog.skills.some(row => row.logicalName === entry.name)) {
      throw new Error(`${entry.name} is already in the catalog`);
    }
    const directory = `${PREFIX}/${entry.name}`;
    const folderSha256 = await folderHash(directory);
    const variants = [
      { id: `${entry.name}.codex`, harness: 'codex', sourceDirectory: directory, destination: `.agents/skills/${entry.name}`, folderSha256, expectedMirrorOf: null },
      { id: `${entry.name}.claude`, harness: 'claude', sourceDirectory: directory, destination: `.claude/skills/${entry.name}`, folderSha256, expectedMirrorOf: `${entry.name}.codex`, install: 'symlink' },
      { id: `${entry.name}.antigravity`, harness: 'antigravity', sourceDirectory: directory, destination: `.gemini/config/skills/${entry.name}`, folderSha256, expectedMirrorOf: `${entry.name}.codex`, install: 'symlink' },
    ];
    for (const variant of variants) {
      cleanup.delete(variant.destination);
      brokenCleanup.delete(variant.destination);
    }
    catalog.skills.push({
      logicalName: entry.name,
      physicalHarnesses: ['codex', 'claude', 'antigravity'],
      source: {
        repository: OWN_REPO,
        commit: '$INSTALL_COMMIT',
        path: directory,
        upstreamReference: {
          repository: EMIL_REPO,
          commit: EMIL_COMMIT,
          path: entry.upstreamPath,
          license: EMIL_LICENSE,
          licenseSha256: EMIL_LICENSE_SHA256,
          capabilityTreeSha256: entry.capabilityTreeSha256,
        },
      },
      variants,
    });
  }

  if (catalog.cleanup) catalog.cleanup = [...cleanup];
  if (catalog.brokenSymlinkCleanup) catalog.brokenSymlinkCleanup = [...brokenCleanup];
  return catalog;
}
