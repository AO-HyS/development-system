// @ts-check
// A personal review is separate from the installer's lock and from source parity.
// Untrusted receipt data never chooses a path, a URL or a command.
import { createHash } from "node:crypto";
import { lstatSync, opendirSync } from "node:fs";
import { dirname, join } from "node:path";
import { local } from "./lectura-local.mjs";
import { receipt } from "./tarjeta-medicion.mjs";

/** @typedef {{ name:string, repository:string, path:string, commit:string, folderHash?:string }} Entry */
/** @typedef {{ name:string, repository:string, path:string, folderHash:string, latest:string, sha256:string, adaptada:boolean }} Review */
/** @param {string} path */
function owned(path) {
  const info = lstatSync(path);
  if (info.uid !== process.getuid?.() || info.isSymbolicLink() || (info.mode & 0o022))
    throw new Error("unsafe review source");
  return info;
}

/** @param {string} home @param {string} name @param {{remaining:number}} budget */
function folderDigest(home, name, budget) {
  // Validate all ancestors before opening the first directory.
  const root = dirname(receipt(join(home, ".agents", "skills", name, "SKILL.md")));
  /** @type {Map<string,ReturnType<typeof owned>>} */
  const inspected = new Map();
  /** @type {string[]} */
  const paths = [];
  /** @param {string} rel @param {number} depth */
  function visit(rel, depth) {
    if (depth > 8 || inspected.size >= 256) throw new Error("folder too large");
    const path = join(root, rel);
    const info = owned(path);
    inspected.set(path, info);
    if (info.isFile() && info.nlink === 1) { paths.push(rel); return; }
    if (!info.isDirectory()) throw new Error("unexpected entry");
    const handle = opendirSync(path);
    try {
      for (let child; (child = handle.readSync()); ) {
        if (child.name.includes("\uFFFD")) throw new Error("ambiguous path");
        visit(join(rel, child.name), depth + 1);
      }
    } finally { handle.closeSync(); }
  }
  visit("", 0);
  if (!paths.includes("SKILL.md")) throw new Error("missing skill");
  const hash = createHash("sha256");
  for (const rel of paths.sort()) {
    const bytes = local(join(root, rel), 4 * 1024 * 1024, 0, budget);
    if (bytes.includes(0)) throw new Error("expected text");
    hash.update(rel).update("\0").update(bytes).update("\0");
  }
  for (const [path, before] of inspected) {
    const after = owned(path);
    if (before.ino !== after.ino || before.dev !== after.dev || before.ctimeMs !== after.ctimeMs)
      throw new Error("folder changed");
  }
  return hash.digest("hex");
}

/** @param {string} home @returns {Review[]} */
function readReviews(home) {
  try {
    const file = receipt(join(home, ".development-system", "private", "revisiones-de-guias.json"));
    const info = owned(file);
    if (info.mode & 0o077) return [];
    const bytes = local(file, 65536, 0, {remaining:65536});
    const after = owned(file);
    if (after.ino !== info.ino || after.ctimeMs !== info.ctimeMs) return [];
    const parsed = JSON.parse(bytes.toString("utf8"));
    if (parsed?.schema === 1 && Array.isArray(parsed.revisiones) && parsed.revisiones.length <= 64)
      return parsed.revisiones;
  } catch { /* Absent or invalid evidence leaves the upstream diagnosis unchanged. */ }
  return [];
}

/** Call only on stale personal Git trees after the normal upstream read.
 * @param {string} home */
export function personalReviews(home) {
  const reviews = readReviews(home);
  const budget = {remaining:16 * 1024 * 1024};
  /** @param {Entry} entry @param {string|null} latest */
  return (entry, latest) => {
    if (entry.commit || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(entry.name) ||
        !/^[a-f0-9]{40}$/.test(entry.folderHash ?? "") || !latest || !/^[a-f0-9]{40}$/.test(latest)) return null;
    const matches = reviews.filter(item => item?.name === entry.name);
    const proof = matches[0];
    if (matches.length !== 1 || proof.repository !== entry.repository || proof.path !== entry.path ||
        proof.folderHash !== entry.folderHash || proof.latest !== latest || typeof proof.adaptada !== "boolean" ||
        typeof proof.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(proof.sha256)) return null;
    try {
      if (folderDigest(home, entry.name, budget) === proof.sha256) return {adaptada:proof.adaptada};
    } catch { /* Never lower a stale finding on a partial local read. */ }
    return null;
  };
}
