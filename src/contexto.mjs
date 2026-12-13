// @ts-check
import { createHash } from "node:crypto";
import { lstatSync, readlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { local, optionalText, packet } from "./lectura-local.mjs";
import { catalogoLocal, verificarGuia } from "./guia-paquete.mjs";
import { instant } from "./tarjeta-medicion.mjs";
import { observeT3 } from "./contexto-t3.mjs";
import { detalleTramos, resumenUso } from "./consumo-turno.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
/** @param {string} path */
function fingerprint(path) {
  const text = optionalText(path);
  if (!text) return null;
  const sha256 = createHash("sha256").update(text.replaceAll("\r\n", "\n").trim()).digest("hex");
  const version = text.match(/^ +version: *(\d+\.\d+\.\d+) *$/m)?.[1] ?? null;
  return { sha256, version };
}

/** @param {string} path */
function config(path) {
  const text = optionalText(path);
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}

/** @param {string} dir */
function hookInfo(dir) {
  const hooks = config(resolve(dir, ".codex/hooks.json"))?.hooks;
  const conocidos = [];
  for (const event of ["PreToolUse", "PostToolUse", "Stop"]) {
    const groups = hooks?.[event];
    if (!Array.isArray(groups)) continue;
    for (const group of groups) {
      if (!Array.isArray(group?.hooks)) continue;
      for (const item of group.hooks) {
        const command = item?.command;
        if (typeof command !== "string") continue;
        for (const file of [".agents/skills/global-agent-guardrails/scripts/command-guard.mjs", ".agents/skills/impeccable/scripts/hook.mjs", ".agents/skills/impeccable/scripts/impeccable", "scripts/agent/lint-feedback.mjs"]) {
          if (!command.includes(file)) continue;
          conocidos.push({ evento: event, archivo: file, legibleEnRaiz: !!optionalText(resolve(dir, file)) });
        }
      }
    }
  }
  return { declaracionLegible: !!hooks, conocidos };
}

/** @param {string} dir */
function controls(dir) {
  const pkg = config(resolve(dir, "package.json"));
  const archivos = [".husky/pre-commit", ".husky/pre-push", ".github/workflows/pr-check.yml", ".github/workflows/release-train.yml"];
  return { paqueteLegible: !!pkg, declarados: Object.keys(pkg?.scripts ?? {}).filter(k =>
    /^(lint(:architecture|:rules|:convex)?|typecheck|react:doctor:(changed|staged)|verify:(changed|ci|product:doctor)|formal:[\w-]+|check:formal-coverage)$/.test(k)),
    cableado: archivos.map(archivo => {
      const text = optionalText(resolve(dir, archivo));
      return { archivo, legible: !!text, menciona: ["lint", "typecheck", "react:doctor", "formal", "verify:", "impeccable"].filter(s => text?.includes(s)) };
    }) };
}

// Inspect only the known Pi entry. Never follow an arbitrary home symlink.
/** @param {string} home */
function piSource(home) {
  const dir = resolve(home, ".pi/agent");
  const file = resolve(dir, "AGENTS.md");
  try {
    for (const parent of [home, dirname(dir), dir]) if (!lstatSync(parent).isDirectory()) return "sin confirmar";
    const info = lstatSync(file);
    if (info.isFile()) return "archivo propio";
    if (info.isSymbolicLink() && resolve(dir, readlinkSync(file)) === resolve(home, ".codex/AGENTS.md"))
      return fingerprint(resolve(home, ".codex/AGENTS.md")) ? "enlace a Codex legible" : "enlace a Codex sin confirmar";
  } catch { /* no usable declaration */ }
  return "sin confirmar";
}

/** @param {string} home */
function piGuard(home) {
  let sha256 = null;
  try {
    const bytes = local(resolve(home, ".pi/agent/extensions/ds-guardrails.ts"), 256 * 1024);
    sha256 = createHash("sha256").update(bytes).digest("hex");
  } catch { /* Absence and an unsafe or unreadable path both remain unconfirmed. */ }
  const aviso = "Guarda de Pi · " + (sha256 ? "archivo local " + sha256.slice(0, 12) : "archivo sin confirmar") +
    ". Carga y ejecución sin acreditar. Sin recibo posterior a la edición, ejecutar el lint aplicable.";
  return { sha256, aviso };
}

/** @param {string[]} args */
function options(args) {
  return parseArgs({ args, options: { repo: { type: "string" }, home: { type: "string" },
    guia: { type: "string", multiple: true }, executor: { type: "string" }, hilo: { type: "string" },
    ejecucion: { type: "string" }, json: { type: "boolean" } } }).values;
}

/** @param {string[]} args */
export function runContextoCommand(args) {
  const values = options(args);
  if (!values.guia) return inventory(values);
  if (values.guia.length !== 1 || values.executor !== undefined || values.hilo !== undefined || values.ejecucion !== undefined)
    throw new Error("usa una sola --guia, por separado de los recibos");
  const name = values.guia[0];
  const { version, catalog, sources } = catalogoLocal(root);
  const archivo = sources.get(name);
  if (!archivo) throw new Error("la guía no está en el catálogo de este paquete");
  const skill = catalog.skills.find((/** @type {{logicalName:string}} */ s) => s.logicalName === name);
  const sha256 = verificarGuia(dirname(resolve(root, archivo)), skill.variants[0].folderSha256);
  const home = resolve(values.home ?? homedir()), repo = resolve(values.repo ?? process.cwd());
  const raw = config(resolve(home, ".development-system/installed-manifest.json"))?.contractVersion;
  const instalada = typeof raw === "string" && /^\d+\.\d+\.\d+$/.test(raw) ? raw : null;
  /** @param {string} base @param {string} area */
  function copy(base, area) {
    try {
      const data = local(resolve(base, area, "skills", name, "SKILL.md"));
      return createHash("sha256").update(data).digest("hex") === sha256 ? "igual" : "distinta";
    } catch { return "sin confirmar"; }
  }
  const copias = { global: copy(home, ".agents"), codex: copy(home, ".codex"), proyecto: copy(repo, ".agents") };
  const alcance = "Ruta desde la raíz del paquete. Carpeta contrastada con el catálogo. Copias solo por SKILL.md. Carga y ejecución sin acreditar.";
  const result = { operation: "contexto", ok: true, version, instalada, catalogo: catalog.catalogVersion,
    guia: name, archivo, sha256, copias, alcance };
  const lines = [archivo, "DS " + version + " · instalada " + (instalada ?? "sin confirmar") + " · SHA-256 " + sha256,
    Object.entries(copias).map(([key, value]) => key + " " + value).join(" · "), alcance];
  return { result, output: values.json ? JSON.stringify(result) : lines.join("\n"), json: !!values.json };
}

/** @param {string[]} args */
export function contextoCompleto(args) {
  const v = options(args);
  if (v.guia) throw new Error("el inventario completo no selecciona una guía");
  return inventory(v);
}

/** @param {ReturnType<typeof options>} values */
function inventory(values) {
  if (values.ejecucion !== undefined && !values.hilo) throw new Error("--ejecucion requiere --hilo");
  const home = resolve(values.home ?? homedir()), repo = resolve(values.repo ?? process.cwd());
  const { version, catalog, sources } = catalogoLocal(root);
  const remote = new Map();
  let consultadoEn = null;
  if (values.executor !== undefined) {
    const data = packet(values.executor);
    consultadoEn = instant(data.consultadoEn);
    if (!Array.isArray(data.skills)) throw new Error("faltan huellas");
    for (const s of data.skills) {
      if (typeof s.name !== "string" || remote.has(s.name) || typeof s.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(s.sha256))
        throw new Error("huella inválida o repetida");
      remote.set(s.name, { sha256: s.sha256, revision: typeof s.revision === "string" && /^[a-f0-9]{64}$/.test(s.revision) ? s.revision : null });
    }
  }
  const skills = [];
  for (const skill of catalog.skills) {
    const name = String(skill.logicalName);
    const path = ".agents/skills/" + name + "/SKILL.md";
    const canon = fingerprint(resolve(root, skill.variants[0].sourceDirectory, "SKILL.md"));
    const destino = skill.variants.some((/** @type {{destination:string}} */ v) => v.destination + "/SKILL.md" === path)
      ? ".agents" : ".codex";
    const shared = fingerprint(resolve(home, destino, "skills", name, "SKILL.md"));
    const proyecto = fingerprint(resolve(repo, path));
    const codex = fingerprint(resolve(home, ".codex/skills", name, "SKILL.md"));
    const executor = remote.get(name) ?? null;
    const alertas = [];
    if (!canon || !shared) alertas.push("falta lectura local o de catálogo");
    else if (shared.sha256 !== canon.sha256) alertas.push("global ≠ paquete");
    const mirror = skill.variants.find((/** @type {{destination:string}} */ v) => v.destination === ".codex/skills/" + name);
    if (mirror && mirror.install !== "symlink" && !codex) alertas.push("copia Codex sin lectura");
    if (codex && codex.sha256 !== shared?.sha256) alertas.push("Codex ≠ global");
    if (proyecto && proyecto.sha256 !== shared?.sha256) alertas.push("proyecto ≠ global");
    if (executor && shared && executor.sha256 !== shared.sha256) alertas.push("Executor ≠ global");
    skills.push({ name, destino, canon, shared, codex, espejoCodexPrevisto: mirror?.install === "symlink", proyecto, executor, alertas });
  }
  const hooks = { global: hookInfo(home), proyecto: hookInfo(repo) };
  const diseno = ["PostToolUse", "Stop"].map(evento => {
    const matches = [hooks.global, hooks.proyecto].flatMap(h => h.conocidos)
      .filter(c => c.evento === evento && c.archivo.includes("/impeccable/") && c.legibleEnRaiz);
    return { evento, rutasLegibles: matches.length, indicacion: !matches.length ? "sin hook confirmado, usar CLI" :
      matches.length > 1 ? "posible duplicado" : "una referencia legible" };
  });
  const pi = config(resolve(home, ".pi/agent/settings.json"))?.defaultTools;
  const piCodeMode = Array.isArray(pi) && pi.includes("+codemode") ? "anunciado" : "sin declaración legible";
  const t3 = values.hilo === undefined ? null : observeT3(home, values.hilo, root, sources, values.ejecucion, repo);
  const piInstrucciones = piSource(home);
  const piGuarda = piGuard(home);
  const lecturas = new Map();
  for (const event of t3?.eventos ?? []) {
    if (event.tipo !== "skill" || !event.recurso || event.nivel !== "llamada con respuesta") continue;
    lecturas.set(event.recurso, (lecturas.get(event.recurso) ?? 0) + 1);
  }
  const instalada = config(resolve(home, ".development-system/installed-manifest.json"))?.contractVersion ?? null;
  const result = { operation: "contexto", ok: true, version, instalada, catalogo: catalog.catalogVersion, consultadoEn,
    skills: skills.map(s => ({ ...s, respuestasDirectas: t3 ? lecturas.get(s.name) ?? 0 : null })),
    piInstrucciones, piGuarda, hooks, diseno, piCodeMode, controles: controls(repo), t3,
    alcance: "Archivos legibles y declaraciones, sin ejecutar hooks. Cada skill se compara por SKILL.md. Un archivo ausente o no legible queda sin confirmar." };
  const lines = ["DS " + version + " · instalada " + (instalada ?? "sin confirmar") + " · catálogo " + result.catalogo + " · " + skills.length + " skills · Pi Code Mode " + piCodeMode, result.alcance,
    "Pi AGENTS.md · " + piInstrucciones + " (no demuestra carga)", piGuarda.aviso,
    ...(t3 ? ["Skills con respuesta directa en esta ejecución: " + (t3.fuentes.join(", ") || "ninguna observada")] : []),
    ...skills.filter(s => s.alertas.length).map(s => s.name + " · " + s.alertas.join(", ")),
    ...Object.entries(hooks).flatMap(([where, h]) => h.conocidos.map(c => where + " " + c.evento + " · " + c.archivo + (c.legibleEnRaiz ? " legible" : " sin archivo legible"))),
    ...diseno.map(d => "Impeccable " + d.evento + " · " + d.indicacion),
    "Scripts declarados · " + result.controles.declarados.join(", "),
    ...(t3 ? ["T3 " + t3.host + " · pedido " + t3.pedido + " · reportado " + (t3.reportado ?? "desconocido") + " · turnos " + (t3.modelosDeTurno.join(", ") || "sin identificar"), t3.alcance,
      resumenUso(t3.uso), t3.uso.alcance, ...detalleTramos(t3.uso),
      ...t3.registro.map(r => r.tipo + " · " + r.nivel)] : ["Sin observación T3. Usa --hilo para leer la última ejecución."])];
  return { result, output: values.json ? JSON.stringify(result) : lines.join("\n"), json: !!values.json };
}
