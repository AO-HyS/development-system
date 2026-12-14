#!/usr/bin/env node
// @ts-check
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, readFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
if (args.length !== 4 || args[0] !== '--input' || args[2] !== '--output') {
  throw new Error('Use --input map.json --output flow-map.html');
}

const inputPath = resolve(args[1]);
const outputPath = resolve(args[3]);
if (inputPath === outputPath) throw new Error('Input and output must differ');

const rawSource = await readFile(inputPath, 'utf8');
if (Buffer.byteLength(rawSource) > 2 * 1024 * 1024) throw new Error('Input packet exceeds 2 MiB');

const packet = JSON.parse(rawSource);
if (!packet || typeof packet !== 'object' || Array.isArray(packet)) {
  throw new Error('Packet must be a JSON object');
}

const SLUG_RE = /^[a-z0-9][a-z0-9_-]*$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const STATE_TYPES = new Set(['initial', 'empty', 'full', 'loading', 'validation', 'error', 'success', 'overlay', 'guard', 'mobile', 'session', 'other']);
const EVIDENCE_TYPES = new Set(['captured', 'code_only', 'mock']);
const CHANGE_STATUSES = new Set(['unchanged', 'fixed', 'changed', 'added', 'removed']);
const EDGE_KINDS = new Set(['nav', 'success', 'error', 'overlay', 'guard', 'back', 'retry']);
const SEVERITIES = new Set(['P0', 'P1', 'P2', 'keep']);
const MOCK_TONES = new Set(['neutral', 'warning', 'danger', 'info']);
const PALETTE = ['#0f766e', '#0284c7', '#7c3aed', '#b45309', '#be123c', '#15803d', '#4338ca', '#0e7490'];
const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_IMAGE_BYTES = 80 * 1024 * 1024;

/** @param {unknown} value @param {string} field @param {number} max */
function reqText(value, field, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new Error(`Invalid ${field} (1-${max} chars)`);
  }
  return value.trim();
}

/** @param {unknown} value @param {string} field @param {number} max */
function optText(value, field, max) {
  if (value === undefined || value === null || value === '') return '';
  return reqText(value, field, max);
}

/** @param {unknown} value @param {string} field */
function reqSlug(value, field) {
  const s = reqText(value, field, 80);
  if (!SLUG_RE.test(s)) throw new Error(`${field} must be a lowercase slug: ${s}`);
  return s;
}

const title = reqText(packet.title, 'title', 140);
const subtitle = optText(packet.subtitle, 'subtitle', 240);
const language = packet.language ?? 'es';
if (language !== 'es' && language !== 'en') throw new Error('language must be es or en');
const mode = packet.mode ?? 'map';
if (mode !== 'map' && mode !== 'before-after') throw new Error('mode must be map or before-after');
const columnsPerFlow = packet.columnsPerFlow ?? 4;
if (!Number.isInteger(columnsPerFlow) || columnsPerFlow < 2 || columnsPerFlow > 6) {
  throw new Error('columnsPerFlow must be an integer 2-6');
}

if (!Array.isArray(packet.flows) || packet.flows.length < 1 || packet.flows.length > 30) {
  throw new Error('flows must contain 1-30 items');
}
if (!Array.isArray(packet.nodes) || packet.nodes.length < 1 || packet.nodes.length > 200) {
  throw new Error('nodes must contain 1-200 items');
}
if (!Array.isArray(packet.edges) || packet.edges.length > 600) {
  throw new Error('edges must be an array of at most 600 items');
}

const flows = packet.flows.map((flow, index) => {
  if (!flow || typeof flow !== 'object' || Array.isArray(flow)) throw new Error(`Invalid flow at ${index}`);
  const id = reqSlug(flow.id, `flows[${index}].id`);
  const color = flow.color === undefined ? PALETTE[index % PALETTE.length] : reqText(flow.color, `flows[${index}].color`, 7);
  if (!HEX_RE.test(color)) throw new Error(`Invalid hex color on flow ${id}: ${color}`);
  return {
    id,
    title: reqText(flow.title, `flows[${index}].title`, 100),
    subtitle: optText(flow.subtitle, `flows[${index}].subtitle`, 180),
    color,
  };
});
const flowIds = new Set(flows.map(f => f.id));
if (flowIds.size !== flows.length) throw new Error('Flow ids must be unique');

const baseDir = dirname(inputPath);
let totalImageBytes = 0;

/** @param {string} rawPath @param {string} field */
async function loadRasterDataUri(rawPath, field) {
  const cleaned = reqText(rawPath, field, 500);
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/u.test(cleaned)) {
    throw new Error(`${field} must be a local file path, not a URI: ${cleaned}`);
  }
  const abs = isAbsolute(cleaned) ? resolve(cleaned) : resolve(baseDir, cleaned);
  const ext = extname(abs).toLowerCase();
  const mime = MIME_BY_EXT[/** @type {keyof typeof MIME_BY_EXT} */ (ext)];
  if (!mime) throw new Error(`${field} must be a raster image (.png, .jpg, .jpeg, .webp, .gif): ${cleaned}`);
  const info = await lstat(abs);
  if (!info.isFile()) throw new Error(`${field} must be a regular file: ${cleaned}`);
  if (info.size > MAX_IMAGE_BYTES) throw new Error(`${field} exceeds 10 MiB: ${cleaned}`);
  totalImageBytes += info.size;
  if (totalImageBytes > MAX_TOTAL_IMAGE_BYTES) throw new Error('Total embedded image size exceeds 80 MiB');
  const buf = await readFile(abs);
  const validMagic =
    (mime === 'image/png' && buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) ||
    (mime === 'image/jpeg' && buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) ||
    (mime === 'image/webp' && buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') ||
    (mime === 'image/gif' && buf.length >= 6 && (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a'));
  if (!validMagic) throw new Error(`${field} bytes do not match ${mime}: ${cleaned}`);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

const nodes = [];
const seenNodeIds = new Set();

for (let i = 0; i < packet.nodes.length; i += 1) {
  const raw = packet.nodes[i];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`Invalid node at ${i}`);
  const id = reqSlug(raw.id, `nodes[${i}].id`);
  if (seenNodeIds.has(id)) throw new Error(`Duplicate node id: ${id}`);
  seenNodeIds.add(id);

  const flow = reqSlug(raw.flow, `nodes[${i}].flow`);
  if (!flowIds.has(flow)) throw new Error(`Node ${id} references unknown flow: ${flow}`);

  const stateType = reqText(raw.stateType, `nodes[${i}].stateType`, 30);
  if (!STATE_TYPES.has(stateType)) throw new Error(`Invalid stateType on ${id}: ${stateType}`);

  const evidence = reqText(raw.evidence, `nodes[${i}].evidence`, 20);
  if (!EVIDENCE_TYPES.has(evidence)) throw new Error(`Invalid evidence on ${id}: ${evidence}`);

  const unverifiedReason = optText(raw.unverifiedReason, `nodes[${i}].unverifiedReason`, 400);
  if (evidence !== 'captured' && !unverifiedReason) {
    throw new Error(`Node ${id} (${evidence}) requires unverifiedReason`);
  }

  let imageDataUri = null;
  let beforeImageDataUri = null;
  let mockCard = null;

  if (evidence === 'captured') {
    if (!raw.image) throw new Error(`Captured node ${id} requires image`);
    imageDataUri = await loadRasterDataUri(raw.image, `nodes[${i}].image`);
    if (raw.beforeImage) {
      beforeImageDataUri = await loadRasterDataUri(raw.beforeImage, `nodes[${i}].beforeImage`);
    }
  } else if (evidence === 'code_only') {
    if (raw.image || raw.beforeImage) {
      throw new Error(`Code-only node ${id} must not attach image or beforeImage`);
    }
  } else if (evidence === 'mock') {
    if (raw.beforeImage) throw new Error(`Mock node ${id} must not attach beforeImage`);
    if (raw.image) imageDataUri = await loadRasterDataUri(raw.image, `nodes[${i}].image`);
    if (raw.mockCard !== undefined && raw.mockCard !== null) {
      if (typeof raw.mockCard !== 'object' || Array.isArray(raw.mockCard)) {
        throw new Error(`Invalid mockCard on ${id}`);
      }
      const lines = raw.mockCard.lines;
      if (!Array.isArray(lines) || lines.length < 1 || lines.length > 6) {
        throw new Error(`mockCard.lines on ${id} must have 1-6 items`);
      }
      const tone = raw.mockCard.tone ?? 'neutral';
      if (!MOCK_TONES.has(tone)) throw new Error(`Invalid mockCard.tone on ${id}: ${tone}`);
      mockCard = {
        heading: reqText(raw.mockCard.heading, `nodes[${i}].mockCard.heading`, 80),
        lines: lines.map((line, li) => reqText(line, `nodes[${i}].mockCard.lines[${li}]`, 120)),
        cta: optText(raw.mockCard.cta, `nodes[${i}].mockCard.cta`, 40),
        tone,
      };
    }
    if (!imageDataUri && !mockCard) {
      throw new Error(`Mock node ${id} requires either image or mockCard`);
    }
  }

  let changeStatus = undefined;
  if (raw.changeStatus !== undefined && raw.changeStatus !== null && raw.changeStatus !== '') {
    changeStatus = reqText(raw.changeStatus, `nodes[${i}].changeStatus`, 20);
    if (!CHANGE_STATUSES.has(changeStatus)) throw new Error(`Invalid changeStatus on ${id}: ${changeStatus}`);
  }

  let nodeFindings = [];
  if (raw.findings !== undefined) {
    if (!Array.isArray(raw.findings) || raw.findings.length > 10) {
      throw new Error(`nodes[${i}].findings must be an array of at most 10 items`);
    }
    nodeFindings = raw.findings.map((f, fi) => {
      if (!f || typeof f !== 'object' || Array.isArray(f)) throw new Error(`Invalid finding ${fi} on ${id}`);
      const severity = reqText(f.severity, `nodes[${i}].findings[${fi}].severity`, 10);
      if (!SEVERITIES.has(severity)) throw new Error(`Invalid severity on ${id}: ${severity}`);
      return { severity, summary: reqText(f.summary, `nodes[${i}].findings[${fi}].summary`, 320) };
    });
  }

  let rowHint = null;
  let colHint = null;
  if (raw.row !== undefined || raw.col !== undefined) {
    if (!Number.isInteger(raw.row) || raw.row < 0 || !Number.isInteger(raw.col) || raw.col < 0) {
      throw new Error(`Node ${id} must supply non-negative integer row and col together`);
    }
    rowHint = raw.row;
    colHint = raw.col;
  }

  nodes.push({
    id,
    flow,
    title: reqText(raw.title, `nodes[${i}].title`, 100),
    route: reqText(raw.route, `nodes[${i}].route`, 180),
    stateType,
    evidence,
    dataset: optText(raw.dataset, `nodes[${i}].dataset`, 60),
    sourceRef: optText(raw.sourceRef, `nodes[${i}].sourceRef`, 180),
    notes: optText(raw.notes, `nodes[${i}].notes`, 600),
    unverifiedReason,
    changeStatus,
    changeSummary: optText(raw.changeSummary, `nodes[${i}].changeSummary`, 400),
    findings: nodeFindings,
    imageDataUri,
    beforeImageDataUri,
    mockCard,
    rowHint,
    colHint,
    row: 0,
    col: 0,
    x: 0,
    y: 0,
    w: 286,
    h: 238,
  });
}

const edges = packet.edges.map((raw, i) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`Invalid edge at ${i}`);
  const from = reqSlug(raw.from, `edges[${i}].from`);
  const to = reqSlug(raw.to, `edges[${i}].to`);
  if (!seenNodeIds.has(from)) throw new Error(`Edge ${i} references unknown from node: ${from}`);
  if (!seenNodeIds.has(to)) throw new Error(`Edge ${i} references unknown to node: ${to}`);
  const kind = raw.kind === undefined ? 'nav' : reqText(raw.kind, `edges[${i}].kind`, 20);
  if (!EDGE_KINDS.has(kind)) throw new Error(`Invalid edge kind at ${i}: ${kind}`);
  if (typeof raw.verified !== 'boolean') throw new Error(`edges[${i}].verified must be boolean`);
  return {
    from,
    to,
    label: reqText(raw.label, `edges[${i}].label`, 90),
    kind,
    verified: raw.verified,
  };
});

let findings = [];
if (packet.findings !== undefined) {
  if (!Array.isArray(packet.findings) || packet.findings.length > 100) {
    throw new Error('findings must be an array of at most 100 items');
  }
  findings = packet.findings.map((f, i) => {
    if (!f || typeof f !== 'object' || Array.isArray(f)) throw new Error(`Invalid finding at ${i}`);
    const severity = reqText(f.severity, `findings[${i}].severity`, 10);
    if (!SEVERITIES.has(severity)) throw new Error(`Invalid finding severity at ${i}: ${severity}`);
    let nodeId = undefined;
    if (f.nodeId !== undefined && f.nodeId !== null && f.nodeId !== '') {
      nodeId = reqSlug(f.nodeId, `findings[${i}].nodeId`);
      if (!seenNodeIds.has(nodeId)) throw new Error(`Finding ${i} references unknown nodeId: ${nodeId}`);
    }
    return {
      severity,
      title: reqText(f.title, `findings[${i}].title`, 100),
      summary: reqText(f.summary, `findings[${i}].summary`, 400),
      nodeId,
    };
  });
}

// Deterministic layout: group flow bands vertically (or 2-column bands when narrow)
const CARD_W = 286;
const CARD_H = 238;
const GAP_X = 128;
const GAP_Y = 84;
const GROUP_PAD_X = 28;
const GROUP_TOP = 64;
const GROUP_BOTTOM = 30;
const CANVAS_PAD = 40;
const BAND_GAP = 48;

const laidFlows = [];
let cursorY = CANVAS_PAD;
let maxCanvasWidth = 960;

for (const flow of flows) {
  const flowNodes = nodes.filter(n => n.flow === flow.id);
  const occupied = new Set();
  for (const n of flowNodes) {
    if (n.rowHint !== null && n.colHint !== null) {
      const key = `${n.rowHint},${n.colHint}`;
      if (occupied.has(key)) throw new Error(`Duplicate (row, col) grid slot ${key} in flow ${flow.id}`);
      occupied.add(key);
      n.row = n.rowHint;
      n.col = n.colHint;
    }
  }
  let autoRow = 0;
  let autoCol = 0;
  for (const n of flowNodes) {
    if (n.rowHint !== null && n.colHint !== null) continue;
    while (occupied.has(`${autoRow},${autoCol}`)) {
      autoCol += 1;
      if (autoCol >= columnsPerFlow) { autoCol = 0; autoRow += 1; }
    }
    occupied.add(`${autoRow},${autoCol}`);
    n.row = autoRow;
    n.col = autoCol;
    autoCol += 1;
    if (autoCol >= columnsPerFlow) { autoCol = 0; autoRow += 1; }
  }

  const maxCol = flowNodes.reduce((acc, n) => Math.max(acc, n.col), 0);
  const maxRow = flowNodes.reduce((acc, n) => Math.max(acc, n.row), 0);
  const colsUsed = flowNodes.length ? maxCol + 1 : 1;
  const rowsUsed = flowNodes.length ? maxRow + 1 : 1;
  const width = Math.max(460, GROUP_PAD_X * 2 + colsUsed * CARD_W + (colsUsed - 1) * GAP_X);
  const height = GROUP_TOP + rowsUsed * CARD_H + (rowsUsed - 1) * GAP_Y + GROUP_BOTTOM;
  const gx = CANVAS_PAD;
  const gy = cursorY;

  for (const n of flowNodes) {
    n.x = gx + GROUP_PAD_X + n.col * (CARD_W + GAP_X);
    n.y = gy + GROUP_TOP + n.row * (CARD_H + GAP_Y);
    n.w = CARD_W;
    n.h = CARD_H;
  }

  laidFlows.push({
    ...flow,
    x: gx,
    y: gy,
    width,
    height,
    capturedCount: flowNodes.filter(n => n.evidence === 'captured').length,
    codeOnlyCount: flowNodes.filter(n => n.evidence === 'code_only').length,
    mockCount: flowNodes.filter(n => n.evidence === 'mock').length,
  });

  maxCanvasWidth = Math.max(maxCanvasWidth, gx + width + CANVAS_PAD);
  cursorY = gy + height + BAND_GAP;
}

const canvas = { width: maxCanvasWidth, height: Math.max(640, cursorY + CANVAS_PAD) };

const esc = (/** @type {string} */ value) =>
  String(value).replace(/[&<>"']/g, ch => /** @type {Record<string, string>} */ ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);

const payload = {
  title,
  subtitle,
  language,
  mode,
  canvas,
  flows: laidFlows,
  nodes: nodes.map(({ rowHint: _r, colHint: _c, ...rest }) => rest),
  edges,
  findings,
};

const safeJson = JSON.stringify(payload).replace(/[<>&\u2028\u2029]/g, ch =>
  `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`
);

const css = await readFile(resolve(scriptDir, '../assets/flow-map.css'), 'utf8');
const js = await readFile(resolve(scriptDir, '../assets/flow-map.js'), 'utf8');

const html = `<!doctype html>
<html lang="${language}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)}</title>
  <style>${css}</style>
</head>
<body>
  <div class="app-root">
    <header class="toolbar">
      <div class="brand-wrap">
        <div class="brand"><span class="brand-dot" aria-hidden="true"></span><span>${esc(title)}</span></div>
        ${subtitle ? `<div class="brand-sub">${esc(subtitle)}</div>` : ''}
      </div>
      <span class="stats-pill" id="statsPill"></span>
      <div class="toolbar-spacer"></div>
      <div id="baSwitcherSlot"></div>
      <input class="search-input" id="searchInput" type="search" />
      <button class="btn" id="findingsBtn" type="button" style="display:none"></button>
      <button class="btn" id="zoomOutBtn" type="button" aria-label="Zoom out">−</button>
      <span class="zoom-label" id="zoomLabel">60%</span>
      <button class="btn" id="zoomInBtn" type="button" aria-label="Zoom in">+</button>
      <button class="btn" id="fitBtn" type="button"></button>
      <button class="btn" id="themeBtn" type="button"></button>
    </header>
    <nav class="flow-bar" id="flowBar" aria-label="Flows"></nav>
    <div class="filter-bar" id="filterBar"></div>
    <main class="canvas-viewport" id="viewport">
      <div class="world" id="world">
        <svg class="edges-layer" id="edgesSvg"></svg>
        <div id="groupsLayer"></div>
        <div id="nodesLayer"></div>
      </div>
      <aside class="inspector" id="inspector" aria-label="Inspector">
        <div class="insp-head">
          <div>
            <div id="inspBadges" style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:4px"></div>
            <div class="insp-title" id="inspTitle"></div>
            <div class="insp-route" id="inspRoute"></div>
          </div>
          <button class="btn" id="closeInsp" type="button" aria-label="Close">✕</button>
        </div>
        <div class="insp-body" id="inspBody"></div>
      </aside>
      <aside class="findings-drawer" id="findingsDrawer" aria-label="Findings">
        <div class="insp-head">
          <div class="insp-title" id="findingsTitle"></div>
          <button class="btn" id="closeFindings" type="button" aria-label="Close">✕</button>
        </div>
        <div class="insp-body" id="findingsBody"></div>
      </aside>
      <div class="legend-float" id="legendFloat"></div>
    </main>
  </div>
  <div class="lightbox" id="lightbox" role="dialog" aria-modal="true">
    <div class="lightbox-stage" id="lightboxStage"></div>
    <div class="lightbox-bar" id="lightboxBar"></div>
  </div>
  <script id="flow-map-data" type="application/json">${safeJson}</script>
  <script>${js}</script>
</body>
</html>
`;

await mkdir(dirname(outputPath), { recursive: true });
const outFlags = constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0);
let handle;
try {
  handle = await open(outputPath, outFlags, 0o644);
} catch (error) {
  if (error instanceof Error && 'code' in error && (error.code === 'EEXIST' || error.code === 'ELOOP')) {
    throw new Error(`Refusing to overwrite existing destination (file, symlink, or hardlink): ${outputPath}`);
  }
  throw error;
}
try {
  await handle.writeFile(html, 'utf8');
} finally {
  await handle.close();
}

console.log(JSON.stringify({
  htmlPath: outputPath,
  sha256: createHash('sha256').update(html).digest('hex'),
  bytes: Buffer.byteLength(html),
  mode,
  language,
  flows: laidFlows.length,
  nodes: nodes.length,
  captured: nodes.filter(n => n.evidence === 'captured').length,
  codeOnly: nodes.filter(n => n.evidence === 'code_only').length,
  mocks: nodes.filter(n => n.evidence === 'mock').length,
  beforeAfterNodes: nodes.filter(n => Boolean(n.beforeImageDataUri)).length,
  edges: edges.length,
  findings: findings.length,
}));
