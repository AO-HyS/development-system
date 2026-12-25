// @ts-check
// Minimal zero-dependency Chrome DevTools Protocol client over Node 22+ WebSocket.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";

/** Locate Chrome / chrome-headless-shell binary on this machine. */
export function findChromeBinary() {
  /** @type {string[]} */
  const candidates = [];
  if (process.env.DS_CHROME_BIN) candidates.push(process.env.DS_CHROME_BIN);
  const t3Root = path.join(homedir(), ".t3", "tools", "chrome-headless-shell");
  if (existsSync(t3Root)) {
    for (const arch of ["mac-arm64", "mac-x64", "linux64"]) {
      const archDir = path.join(t3Root, arch);
      if (!existsSync(archDir)) continue;
      for (const ver of readdirSync(archDir).sort().reverse()) {
        candidates.push(path.join(archDir, ver, "chrome-headless-shell"));
      }
    }
  }
  candidates.push(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/chromium",
    "/usr/bin/google-chrome",
  );
  for (const bin of candidates) {
    if (bin && existsSync(bin)) return bin;
  }
  throw new Error("No se encontró Chrome ni chrome-headless-shell (define DS_CHROME_BIN si está en otra ruta)");
}

/** @param {number} ms */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class CdpClient {
  /** @param {string} wsUrl */
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    /** @type {Map<number, { resolve: (v: any) => void, reject: (e: Error) => void, timer: ReturnType<typeof setTimeout> }>} */
    this.pending = new Map();
    /** @type {Map<string, Set<(params: any) => void>>} */
    this.listeners = new Map();
    /** @type {WebSocket | null} */
    this.ws = null;
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      let opened = false;
      const failAllPending = (/** @type {string} */ reason) => {
        for (const [id, slot] of this.pending.entries()) {
          clearTimeout(slot.timer);
          slot.reject(new Error(reason));
          this.pending.delete(id);
        }
      };
      ws.addEventListener("open", () => { opened = true; resolve(undefined); });
      ws.addEventListener("error", (ev) => {
        const msg = `Error WebSocket CDP: ${String(ev)}`;
        failAllPending(msg);
        if (!opened) reject(new Error(msg));
      });
      ws.addEventListener("close", () => {
        failAllPending("Conexión CDP cerrada inesperadamente");
      });
      ws.addEventListener("message", (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (typeof msg.id === "number") {
          const slot = this.pending.get(msg.id);
          if (!slot) return;
          clearTimeout(slot.timer);
          this.pending.delete(msg.id);
          if (msg.error) slot.reject(new Error(`CDP ${msg.error.message ?? JSON.stringify(msg.error)}`));
          else slot.resolve(msg.result);
        } else if (typeof msg.method === "string") {
          const handlers = this.listeners.get(msg.method);
          if (handlers) for (const fn of handlers) fn(msg.params);
        }
      });
    });
  }

  /** @param {string} method @param {Record<string, unknown>} [params] @param {number} [timeoutMs] */
  send(method, params = {}, timeoutMs = 30_000) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`CDP cerrado al enviar ${method}`));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Tiempo agotado (${timeoutMs} ms) esperando respuesta CDP de ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.ws?.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  /** @param {string} event @param {(params: any) => void} handler */
  on(event, handler) {
    let set = this.listeners.get(event);
    if (!set) { set = new Set(); this.listeners.set(event, set); }
    set.add(handler);
  }

  /** @param {string} expression */
  async evalJson(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res?.exceptionDetails) {
      throw new Error(`Excepción JS en página: ${res.exceptionDetails.text ?? JSON.stringify(res.exceptionDetails)}`);
    }
    return res?.result?.value;
  }

  close() {
    if (this.ws) {
      try { this.ws.close(); } catch { /* noop */ }
      this.ws = null;
    }
  }
}

/**
 * Launch isolated Chrome with CDP enabled and return target page client + cleanup hook.
 * @param {{ width: number, height: number }} viewport
 */
export async function launchChromeCdp(viewport) {
  const bin = findChromeBinary();
  const profileDir = mkdtempSync(path.join(tmpdir(), "ds-tour-chrome-"));
  const args = [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`,
    `--window-size=${viewport.width},${viewport.height}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--disable-dev-shm-usage",
    "--hide-scrollbars",
    "about:blank",
  ];
  if (process.platform === "darwin") {
    args.push("--use-gl=angle", "--use-angle=metal", "--enable-gpu-rasterization");
  }

  const proc = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
  let exited = false;
  proc.once("exit", () => { exited = true; });
  /** @type {CdpClient | null} */
  let client = null;
  const cleanup = () => {
    client?.close();
    const removeProfile = () => {
      try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* best effort */ }
    };
    if (exited || proc.exitCode !== null || proc.signalCode !== null) {
      removeProfile();
      return;
    }
    proc.once("exit", removeProfile);
    try { proc.kill("SIGTERM"); } catch { /* noop */ }
    setTimeout(() => {
      try { proc.kill("SIGKILL"); } catch { /* noop */ }
      removeProfile();
    }, 1200).unref();
  };

  try {
    let stderr = "";
    const wsBrowserUrl = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Chrome CDP no abrió en 15s: ${stderr.slice(-300)}`)), 15_000);
      proc.stderr?.on("data", (chunk) => {
        stderr += String(chunk);
        const match = /DevTools listening on (ws:\/\/[^\s]+)/.exec(stderr);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
      proc.once("error", (err) => {
        clearTimeout(timer);
        reject(new Error(`No se pudo ejecutar Chrome (${bin}): ${err.message}`));
      });
      proc.once("exit", (code) => {
        clearTimeout(timer);
        reject(new Error(`Chrome salió prematuramente (${code}): ${stderr.slice(-300)}`));
      });
    });

    const baseHttp = String(wsBrowserUrl).replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
    /** @type {any[]} */
    const targets = await (await fetch(`${baseHttp}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error("Chrome CDP no expuso pestaña de página");
    }
    client = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();
    return { client, cleanup };
  } catch (error) {
    cleanup();
    throw error;
  }
}

/**
 * Wait until document is ready, fonts loaded, visible images decoded, and optional text/selector visible.
 * @param {CdpClient} cdp
 * @param {{ waitForText?: string, waitForSelector?: string, timeoutMs?: number }} opts
 */
export async function waitPageSettled(cdp, opts = {}) {
  const deadline = Date.now() + (opts.timeoutMs ?? 20_000);
  while (Date.now() < deadline) {
    const state = await cdp.evalJson(`(async () => {
      if (document.readyState !== 'complete') return { ready: false };
      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 800))]);
      }
      const wantSel = ${JSON.stringify(opts.waitForSelector ?? null)};
      if (wantSel && !document.querySelector(wantSel)) return { ready: false };
      const wantTxt = ${JSON.stringify(opts.waitForText ?? null)};
      if (wantTxt && !(document.body?.innerText || '').includes(wantTxt)) return { ready: false };
      const imgs = [...document.querySelectorAll('img')].filter(img => {
        const r = img.getBoundingClientRect();
        return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < window.innerHeight;
      });
      if (imgs.some(img => !img.complete)) return { ready: false };
      return { ready: true };
    })()`);
    if (state?.ready) return;
    await sleep(150);
  }
  throw new Error(
    `Tiempo agotado esperando que la página cargue` +
    `${opts.waitForText ? ` (texto «${opts.waitForText}»)` : ""}` +
    `${opts.waitForSelector ? ` (selector «${opts.waitForSelector}»)` : ""}`,
  );
}

/**
 * Execute one declarative browser action at human pace.
 * @param {CdpClient} cdp
 * @param {import("./video-tour-schema.mjs").TourAction} action
 */
export async function runBrowserAction(cdp, action) {
  if (action.type === "wait") {
    await sleep(Math.max(50, action.ms ?? 500));
    return;
  }
  if (action.type === "goto") {
    if (!action.url) throw new Error("Acción goto requiere url");
    await cdp.send("Page.navigate", { url: action.url });
    await sleep(300);
    await waitPageSettled(cdp, { timeoutMs: 20_000 });
    return;
  }
  if (action.type === "setTheme") {
    const theme = action.theme === "dark" ? "dark" : "light";
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-color-scheme", value: theme }],
    });
    await cdp.evalJson(`(() => {
      try { localStorage.setItem('theme', ${JSON.stringify(theme)}); } catch {}
      document.documentElement.classList.toggle('dark', ${JSON.stringify(theme === "dark")});
    })()`);
    await sleep(250);
    return;
  }
  if (action.type === "scroll" || action.type === "scrollTo") {
    const targetDelta = action.type === "scroll" ? (action.deltaY ?? 420) : null;
    const targetY = action.type === "scrollTo" ? (action.y ?? 0) : null;
    const durationMs = Math.max(250, action.ms ?? 700);
    await cdp.evalJson(`(async () => {
      const root = document.scrollingElement || document.documentElement;
      let target = null;
      if (root.scrollHeight > window.innerHeight + 20) {
        target = window;
      } else {
        const candidates = [...document.querySelectorAll('main, [role="main"], section, div')].filter(el => {
          const st = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 20 && r.width > 200 && r.height > 200;
        }).sort((a, b) => (b.clientWidth * b.clientHeight) - (a.clientWidth * a.clientHeight));
        target = candidates[0] || window;
      }
      const isWin = target === window;
      const startY = isWin ? window.scrollY : target.scrollTop;
      const maxY = isWin ? Math.max(0, root.scrollHeight - window.innerHeight) : Math.max(0, target.scrollHeight - target.clientHeight);
      const rawEnd = ${targetY !== null ? targetY : `startY + (${targetDelta})`};
      const endY = Math.max(0, Math.min(maxY, rawEnd));
      const dur = ${durationMs};
      const t0 = performance.now();
      await new Promise(resolve => {
        function step(now) {
          const p = Math.min(1, (now - t0) / dur);
          const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          const next = startY + (endY - startY) * ease;
          if (isWin) window.scrollTo(0, next);
          else target.scrollTop = next;
          if (p < 1) requestAnimationFrame(step);
          else resolve();
        }
        requestAnimationFrame(step);
      });
    })()`);
    return;
  }
  if (action.type === "click" || action.type === "hover" || action.type === "fill" || action.type === "type") {
    const locateExpr = `(async () => {
      const sel = ${JSON.stringify(action.selector ?? null)};
      const txt = ${JSON.stringify(action.text ?? null)};
      let el = sel ? document.querySelector(sel) : null;
      if (!el && txt) {
        const nodes = [...document.querySelectorAll('a,button,[role="button"],[role="tab"],[role="radio"],label,input,textarea')];
        el = nodes.find(n => {
          const r = n.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (n.textContent || n.getAttribute('aria-label') || '').trim().includes(txt);
        }) || null;
      }
      if (!el) return null;
      el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' });
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, found: true };
    })()`;
    const box = await cdp.evalJson(locateExpr);
    if (!box?.found) {
      throw new Error(`No se encontró elemento visible para ${action.type} (${action.selector ?? action.text ?? "sin selector"})`);
    }
    await sleep(160);
    await cdp.evalJson(`(async () => {
      let ptr = document.getElementById('__ds_tour_cursor');
      if (!ptr) {
        ptr = document.createElement('div');
        ptr.id = '__ds_tour_cursor';
        Object.assign(ptr.style, {
          position: 'fixed', left: '0px', top: '0px', width: '20px', height: '20px',
          borderRadius: '999px', background: 'rgba(29, 78, 216, 0.24)',
          border: '2.5px solid rgba(29, 78, 216, 0.92)', pointerEvents: 'none',
          zIndex: '2147483647', transform: 'translate(-50%, -50%)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.18)', transition: 'transform 120ms ease-out',
        });
        ptr.dataset.x = String(window.innerWidth * 0.5);
        ptr.dataset.y = String(window.innerHeight * 0.4);
        document.body.appendChild(ptr);
      }
      const sx = Number(ptr.dataset.x || window.innerWidth * 0.5);
      const sy = Number(ptr.dataset.y || window.innerHeight * 0.4);
      const tx = ${box.x}, ty = ${box.y};
      const dur = 420, t0 = performance.now();
      await new Promise(resolve => {
        function step(now) {
          const p = Math.min(1, (now - t0) / dur);
          const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          const cx = sx + (tx - sx) * e, cy = sy + (ty - sy) * e;
          ptr.style.left = cx + 'px';
          ptr.style.top = cy + 'px';
          if (p < 1) requestAnimationFrame(step);
          else { ptr.dataset.x = String(tx); ptr.dataset.y = String(ty); resolve(); }
        }
        requestAnimationFrame(step);
      });
    })()`);
    const freshBox = await cdp.evalJson(locateExpr);
    if (!freshBox?.found) {
      throw new Error(`El elemento desapareció antes de ${action.type} (${action.selector ?? action.text ?? "sin selector"})`);
    }
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: freshBox.x, y: freshBox.y });
    if (action.type === "hover") {
      await sleep(action.ms ?? 450);
      return;
    }
    await cdp.evalJson(`(() => {
      const ptr = document.getElementById('__ds_tour_cursor');
      if (ptr) {
        ptr.style.transform = 'translate(-50%, -50%) scale(0.76)';
        setTimeout(() => { ptr.style.transform = 'translate(-50%, -50%) scale(1)'; }, 140);
      }
    })()`).catch(() => {});
    await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: freshBox.x, y: freshBox.y, button: "left", clickCount: 1 });
    await sleep(50);
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: freshBox.x, y: freshBox.y, button: "left", clickCount: 1 });
    if (action.type === "click") {
      await sleep(action.ms ?? 400);
      return;
    }
    const textToType = action.value ?? "";
    if (action.type === "fill") {
      await cdp.evalJson(`(() => {
        const el = document.activeElement;
        if (el && 'value' in el) {
          el.value = '';
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      })()`);
    }
    const delay = Math.max(15, action.charDelayMs ?? 42);
    for (const ch of textToType) {
      await cdp.send("Input.insertText", { text: ch });
      await sleep(delay);
    }
    await sleep(180);
    return;
  }
  if (action.type === "press") {
    const key = action.key ?? "Enter";
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key });
    await sleep(250);
    return;
  }
  if (action.type === "select") {
    const ok = await cdp.evalJson(`(() => {
      const el = document.querySelector(${JSON.stringify(action.selector ?? "")});
      if (!el || !(el instanceof HTMLSelectElement)) return false;
      el.value = ${JSON.stringify(action.value ?? "")};
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error(`No se pudo seleccionar valor en ${action.selector}`);
    await sleep(200);
    return;
  }
  if (action.type === "eval") {
    if (!action.script) throw new Error("Acción eval requiere script");
    await cdp.evalJson(action.script);
    await sleep(200);
  }
}
