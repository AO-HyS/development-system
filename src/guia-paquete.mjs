// @ts-check
import { createHash } from "node:crypto";
import { opendirSync } from "node:fs";
import { resolve } from "node:path";
import { local, packet } from "./lectura-local.mjs";
import { receipt } from "./tarjeta-medicion.mjs";

/** @param {Buffer} data */
const sha = data => createHash("sha256").update(data).digest("hex");
const version = /^\d+\.\d+\.\d+$/;

/** Resolve only catalog declarations from the running package, never a path supplied by an agent.
 * @param {string} root
 */
export function catalogoLocal(root) {
  const v = packet(resolve(root, "package.json")).contractVersion;
  if (typeof v !== "string" || !version.test(v)) throw new Error("versión de contrato inválida");
  const manifest = packet(resolve(root, "manifests", v + ".json"));
  const entries = manifest.artifacts.filter((/** @type {{logicalName:string}} */ a) => a.logicalName === "skill-catalog");
  const ref = entries[0];
  if (manifest.contractVersion !== v || entries.length !== 1 || typeof ref.sourcePath !== "string" ||
    !/^catalog\/\d+\.\d+\.\d+\.json$/.test(ref.sourcePath)) throw new Error("catálogo sin origen único");
  const bytes = local(resolve(root, ref.sourcePath));
  if (sha(bytes) !== ref.sha256) throw new Error("el catálogo difiere del manifiesto");
  const catalog = JSON.parse(bytes.toString("utf8"));
  if (ref.sourcePath !== "catalog/" + catalog.catalogVersion + ".json" || !Array.isArray(catalog.skills) ||
    !catalog.skills.length || catalog.skills.length > 512) throw new Error("catálogo inválido");
  /** @type {Map<string,string>} */
  const sources = new Map();
  for (const skill of catalog.skills) {
    const name = skill.logicalName, first = skill.variants?.[0];
    if (typeof name !== "string" || !/^[\w-]{1,100}$/.test(name) || sources.has(name) ||
      typeof first?.sourceDirectory !== "string" || !/^artifacts\/\d+\.\d+\.\d+\/skills\/(internal|external|upstream)\/[\w-]+$/.test(first.sourceDirectory) ||
      !first.sourceDirectory.endsWith("/" + name) || !/^[a-f0-9]{64}$/.test(first.folderSha256) ||
      !skill.variants.every((/** @type {{sourceDirectory:string, folderSha256:string}} */ v) =>
        v.sourceDirectory === first.sourceDirectory && v.folderSha256 === first.folderSha256))
      throw new Error("origen de guía inválido o ambiguo");
    sources.set(name, first.sourceDirectory + "/SKILL.md");
  }
  return { version: v, catalog, sources };
}

// The folder digest is defined by the versioned catalogue. Read each file once,
// share the budget across the tree and never report file names on an I/O fault.
/** @param {string} directory @param {string} expected */
export function verificarGuia(directory, expected) {
  try {
    receipt(resolve(directory, "SKILL.md"));
    /** @type {string[]} */
    const files = [];
    let entries = 0;
    /** @param {string} prefix @param {number} depth */
    function walk(prefix, depth) {
      if (depth > 24) throw new Error();
      const dir = opendirSync(resolve(directory, prefix));
      try {
        for (let e; (e = dir.readSync());) {
          if (++entries > 4096) throw new Error();
          const rel = prefix + e.name;
          if (e.isDirectory()) walk(rel + "/", depth + 1);
          else if (e.isFile()) files.push(rel);
          else throw new Error();
        }
      } finally { dir.closeSync(); }
    }
    walk("", 0);
    const budget = { remaining: 16 * 1024 * 1024 };
    const hash = createHash("sha256");
    let digest = null;
    for (const file of files.sort()) {
      const data = local(resolve(directory, file), budget.remaining, 0, budget);
      hash.update(file).update("\0").update(data).update("\0");
      if (file === "SKILL.md") digest = sha(data);
    }
    if (!digest || hash.digest("hex") !== expected) throw new Error();
    return digest;
  } catch { throw new Error("fuente sin confirmar, comprueba la carpeta de la guía y su huella"); }
}
