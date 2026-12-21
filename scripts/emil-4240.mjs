// @ts-check
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const EMIL_REPO = 'https://github.com/emilkowalski/skills';
export const EMIL_COMMIT = '82d613b20ae1ef6e8c1951232d8f8edabf784f95';
export const EMIL_LICENSE = 'MIT';
export const EMIL_LICENSE_SHA256 = '4ff5bdb7887ec1435c9cab0e8d1a7caee704d894d65c2a008ccc68b1cc2f260b';

const OWN_REPO = 'https://github.com/AO-HyS/development-system';
const PREFIX = 'artifacts/4.24.0/skills/external';

/**
 * @typedef {{
 *   name: string,
 *   upstreamPath: string,
 *   capabilityTreeSha256: string,
 * }} EmilSkillPin
 */

/** @type {readonly EmilSkillPin[]} */
export const EMIL_UPDATED_SKILLS = [
  { name: 'ask-emil', upstreamPath: 'skills/ask-emil', capabilityTreeSha256: 'bf21d6431291122fc20995f1ace9279961f7ac0db8a3b5245d4de541ba73a98e' },
  { name: 'break-ui', upstreamPath: 'skills/break-ui', capabilityTreeSha256: 'af5254f44c4fe9a94dab086ed6e376b9cc8800645e06252d99fbb9e3d4a184ec' },
  { name: 'improve-animations', upstreamPath: 'skills/improve-animations', capabilityTreeSha256: 'ed1c2a83ad38c35db39da434d58bb8e90f9507c7b36d361b7f29c5fcf46223fe' },
];

/** @type {readonly EmilSkillPin[]} */
export const EMIL_NEW_SKILLS = [
  { name: 'ui-research', upstreamPath: 'skills/ui-research', capabilityTreeSha256: 'eb5fb163d7e3b74a31e8c08730630d98dff1e6d874aef62c2ee9d3e7f69debc3' },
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
 */
async function folderHash(directory) {
  const digest = createHash('sha256');
  for (const path of await listRegularFiles(directory)) {
    digest.update(relative(directory, path)).update('\0').update(await readFile(resolve(root, path))).update('\0');
  }
  return digest.digest('hex');
}

/**
 * Update the 3 changed Emil Kowalski skills and add `ui-research` at commit
 * `82d613b20ae1ef6e8c1951232d8f8edabf784f95` under `artifacts/4.24.0/skills/external/<name>`.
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
export async function syncEmil4240(catalog) {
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
