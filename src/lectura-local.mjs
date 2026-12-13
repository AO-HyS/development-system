// @ts-check
import { closeSync, constants, fstatSync, openSync, readFileSync, readSync } from "node:fs";
import { resolve } from "node:path";
import { receipt } from "./tarjeta-medicion.mjs";

// Local, bounded inputs only. Never execute a repository's scripts or follow a link.
/** @param {string} path @param {number} [limit] @param {number} [header] @param {{remaining:number}} [budget] */
export function local(path, limit = 2 * 1024 * 1024, header = 0, budget) {
  if (!path || /^[a-z][\w+.-]*:/i.test(path)) throw new Error("se requiere una ruta local");
  const file = receipt(resolve(path));
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.nlink !== 1 || !info.size || info.size > limit) throw new Error("archivo no admisible");
    if (budget) {
      // Reserve the whole file even on a short read. A growing file cannot
      // make the read exceed the allowance or silently pass as a prefix.
      if (info.size > budget.remaining) throw new Error("presupuesto de lectura agotado");
      budget.remaining -= info.size;
      const bytes = Buffer.alloc(info.size);
      let offset = 0;
      while (offset < bytes.length) {
        const n = readSync(fd, bytes, offset, bytes.length - offset, offset);
        if (!n) throw new Error("lectura incompleta");
        offset += n;
      }
      const last = fstatSync(fd);
      if (last.size !== info.size || last.ctimeMs !== info.ctimeMs) throw new Error("archivo modificado durante la lectura");
      return bytes;
    }
    if (!header) return readFileSync(fd);
    const buf = Buffer.alloc(header);
    return buf.subarray(0, readSync(fd, buf, 0, header, 0));
  } finally {
    closeSync(fd);
  }
}

/** @param {string} path */
export function packet(path) {
  try { return JSON.parse(local(path).toString("utf8")); }
  catch { throw new Error("se requiere JSON local válido, regular, sin enlaces y de hasta 2 MiB"); }
}

/** @param {string} path */
export function optionalText(path) {
  try { return local(path).toString("utf8"); } catch { return null; }
}
