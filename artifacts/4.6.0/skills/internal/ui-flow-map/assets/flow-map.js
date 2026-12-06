(() => {
  'use strict';

  const raw = document.getElementById('flow-map-data');
  if (!raw) return;
  const DATA = JSON.parse(raw.textContent || '{}');
  const lang = DATA.language === 'en' ? 'en' : 'es';

  const I18N = lang === 'en' ? {
    searchPlaceholder: 'Search screen, route, notes...',
    fit: 'Fit all',
    theme: 'Theme',
    findings: 'Findings',
    crossEdges: 'Show cross-flow arrows',
    filterAll: 'All',
    filterCaptured: 'Live captures',
    filterCodeOnly: 'Code only',
    filterMock: 'Illustrative mocks',
    filterEmpty: 'Empty / Initial',
    filterFull: 'Populated / Success',
    filterOverlay: 'Overlays / Modals',
    filterGuard: 'Errors / Load / Guards',
    filterChanged: 'Before / After',
    filterFindings: 'With findings',
    viewAfter: 'After',
    viewBefore: 'Before',
    viewCompare: 'Compare',
    sideBySide: 'Side by side',
    slider: 'Slider',
    close: 'Close (Esc)',
    openHd: 'Inspect full resolution',
    evCaptured: 'Live capture',
    evCodeOnly: 'Code only (unverified)',
    evMock: 'Illustrative mock',
    reasonTitle: 'Why not verified live',
    changeTitle: 'Before -> After change',
    sourceTitle: 'Source reference',
    notesTitle: 'Notes',
    nodeFindingsTitle: 'UX findings',
    incomingTitle: 'Incoming transitions',
    outgoingTitle: 'Outgoing transitions',
    noTransitions: 'None in current map.',
    codeSuffix: ' [code]',
    legNav: 'Navigation',
    legSuccess: 'Success',
    legOverlay: 'Overlay/Modal',
    legError: 'Error/Validation',
    legBack: 'Back/Retry',
    legCode: 'Code-only / Unverified',
    changeLabels: { unchanged: 'Unchanged', fixed: 'Fixed', changed: 'Changed', added: 'Added', removed: 'Removed' },
    stateLabels: {
      initial: 'Initial', empty: 'Empty', full: 'Populated', loading: 'Loading',
      validation: 'Validation', error: 'Error', success: 'Success', overlay: 'Overlay',
      guard: 'Guard / Auth', mobile: 'Mobile', session: 'Session', other: 'State'
    },
    counts: (c, u, m, e) => `${c} live · ${u} code-only · ${m} mock · ${e} transitions`,
    flowCounts: (c, u, m) => [c ? `${c} live` : '', u ? `${u} code-only` : '', m ? `${m} mock` : ''].filter(Boolean).join(' · '),
  } : {
    searchPlaceholder: 'Buscar pantalla, ruta o nota...',
    fit: 'Ajustar',
    theme: 'Tema',
    findings: 'Hallazgos',
    crossEdges: 'Mostrar flechas entre flujos',
    filterAll: 'Todos',
    filterCaptured: 'Capturas reales',
    filterCodeOnly: 'Solo código',
    filterMock: 'Mocks ilustrativos',
    filterEmpty: 'Vacío / Inicial',
    filterFull: 'Lleno / Éxito',
    filterOverlay: 'Overlays / Modales',
    filterGuard: 'Errores / Carga / Guards',
    filterChanged: 'Antes / Después',
    filterFindings: 'Con hallazgos',
    viewAfter: 'Después',
    viewBefore: 'Antes',
    viewCompare: 'Comparar',
    sideBySide: 'Lado a lado',
    slider: 'Deslizador',
    close: 'Cerrar (Esc)',
    openHd: 'Ampliar en HD',
    evCaptured: 'Captura real',
    evCodeOnly: 'Solo código (sin verificar)',
    evMock: 'Mock ilustrativo',
    reasonTitle: 'Por qué no se verificó en vivo',
    changeTitle: 'Cambio Antes -> Después',
    sourceTitle: 'Referencia en código',
    notesTitle: 'Notas',
    nodeFindingsTitle: 'Hallazgos UX',
    incomingTitle: 'Transiciones entrantes',
    outgoingTitle: 'Transiciones salientes',
    noTransitions: 'Ninguna en este mapa.',
    codeSuffix: ' [código]',
    legNav: 'Navegación',
    legSuccess: 'Éxito',
    legOverlay: 'Overlay/Modal',
    legError: 'Error/Validación',
    legBack: 'Regreso/Reintento',
    legCode: 'Solo código / Sin verificar',
    changeLabels: { unchanged: 'Sin cambio', fixed: 'Corregido', changed: 'Cambiado', added: 'Nuevo', removed: 'Retirado' },
    stateLabels: {
      initial: 'Inicial', empty: 'Vacío', full: 'Lleno', loading: 'Cargando',
      validation: 'Validación', error: 'Error', success: 'Éxito', overlay: 'Overlay',
      guard: 'Guard / Permiso', mobile: 'Móvil', session: 'Sesión', other: 'Estado'
    },
    counts: (c, u, m, e) => `${c} reales · ${u} solo código · ${m} mocks · ${e} transiciones`,
    flowCounts: (c, u, m) => [c ? `${c} reales` : '', u ? `${u} solo código` : '', m ? `${m} mocks` : ''].filter(Boolean).join(' · '),
  };

  const KIND_COLOR = {
    nav: '#0f766e', success: '#16a34a', error: '#dc2626',
    overlay: '#7c3aed', guard: '#d97706', back: '#0284c7', retry: '#0284c7'
  };

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };
  const svgEl = (tag, attrs) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, String(v));
    return node;
  };

  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }

  const nodeById = new Map(DATA.nodes.map(n => [n.id, n]));
  const viewport = document.getElementById('viewport');
  const world = document.getElementById('world');
  const groupsLayer = document.getElementById('groupsLayer');
  const nodesLayer = document.getElementById('nodesLayer');
  const edgesSvg = document.getElementById('edgesSvg');
  const flowBar = document.getElementById('flowBar');
  const filterBar = document.getElementById('filterBar');
  const inspector = document.getElementById('inspector');
  const findingsDrawer = document.getElementById('findingsDrawer');
  const zoomLabel = document.getElementById('zoomLabel');
  const lightbox = document.getElementById('lightbox');
  const lightboxStage = document.getElementById('lightboxStage');
  const lightboxBar = document.getElementById('lightboxBar');

  let scale = 0.6;
  let tx = 24;
  let ty = 24;
  let selectedId = null;
  let activeFilter = 'all';
  let searchTerm = '';
  let showAllCross = false;
  let baView = DATA.mode === 'before-after' ? 'compare' : 'after';

  const hasBeforeAfter = DATA.mode === 'before-after' || DATA.nodes.some(n => Boolean(n.beforeImageDataUri));
  const totalCaptured = DATA.nodes.filter(n => n.evidence === 'captured').length;
  const totalCodeOnly = DATA.nodes.filter(n => n.evidence === 'code_only').length;
  const totalMocks = DATA.nodes.filter(n => n.evidence === 'mock').length;
  const totalChanged = DATA.nodes.filter(n => Boolean(n.beforeImageDataUri) || (n.changeStatus && n.changeStatus !== 'unchanged')).length;
  const totalNodeFindings = DATA.nodes.filter(n => (n.findings && n.findings.length > 0)).length;

  document.getElementById('statsPill').textContent = I18N.counts(totalCaptured, totalCodeOnly, totalMocks, DATA.edges.length);
  document.getElementById('searchInput').placeholder = I18N.searchPlaceholder;
  document.getElementById('fitBtn').textContent = I18N.fit;
  document.getElementById('themeBtn').textContent = I18N.theme;

  // Optional Before/After switcher in toolbar
  const baSlot = document.getElementById('baSwitcherSlot');
  const baButtons = new Map();
  if (hasBeforeAfter) {
    const grp = el('div', 'btn-group');
    for (const [key, label] of [['after', I18N.viewAfter], ['before', I18N.viewBefore], ['compare', I18N.viewCompare]]) {
      const b = el('button', 'btn' + (baView === key ? ' active' : ''), label);
      b.type = 'button';
      b.dataset.ba = key;
      b.addEventListener('click', () => {
        baView = key;
        for (const [k, btn] of baButtons) btn.classList.toggle('active', k === baView);
        renderAllNodeThumbnails();
        if (selectedId) selectNode(selectedId);
      });
      grp.appendChild(b);
      baButtons.set(key, b);
    }
    baSlot.appendChild(grp);
  }

  // Optional Findings drawer button
  const findingsBtn = document.getElementById('findingsBtn');
  if (Array.isArray(DATA.findings) && DATA.findings.length > 0) {
    findingsBtn.textContent = `${I18N.findings} (${DATA.findings.length})`;
    findingsBtn.style.display = 'inline-flex';
    findingsBtn.addEventListener('click', () => {
      const opening = !findingsDrawer.classList.contains('open');
      if (opening) inspector.classList.remove('open');
      findingsDrawer.classList.toggle('open', opening);
    });
    renderFindingsDrawer();
  }

  function applyTransform() {
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  }

  function fitBounds(bx, by, bw, bh, pad = 28) {
    const vw = viewport.clientWidth || 960;
    const vh = viewport.clientHeight || 640;
    const s = Math.min((vw - pad * 2) / Math.max(bw, 1), (vh - pad * 2) / Math.max(bh, 1), 1.1);
    scale = Math.max(0.14, s);
    tx = (vw - bw * scale) / 2 - bx * scale;
    ty = (vh - bh * scale) / 2 - by * scale;
    applyTransform();
  }

  function fitAll() {
    fitBounds(0, 0, DATA.canvas.width, DATA.canvas.height, 30);
  }

  // Flow jump chips
  DATA.flows.forEach((g, idx) => {
    const btn = el('button', 'flow-chip');
    btn.type = 'button';
    btn.style.borderLeft = `3px solid ${g.color}`;
    btn.appendChild(el('span', 'num', String(idx + 1)));
    btn.appendChild(document.createTextNode(g.title));
    btn.addEventListener('click', () => {
      clearSelection();
      fitBounds(g.x, g.y, g.width, g.height, 28);
    });
    flowBar.appendChild(btn);
  });

  // Filter bar
  const filterDefs = [
    ['all', `${I18N.filterAll} (${DATA.nodes.length})`],
    ['captured', `${I18N.filterCaptured} (${totalCaptured})`],
    ...(totalCodeOnly ? [['code_only', `${I18N.filterCodeOnly} (${totalCodeOnly})`]] : []),
    ...(totalMocks ? [['mock', `${I18N.filterMock} (${totalMocks})`]] : []),
    ['empty', I18N.filterEmpty],
    ['full', I18N.filterFull],
    ['overlay', I18N.filterOverlay],
    ['guard', I18N.filterGuard],
    ...(totalChanged ? [['changed', `${I18N.filterChanged} (${totalChanged})`]] : []),
    ...(totalNodeFindings ? [['findings', `${I18N.filterFindings} (${totalNodeFindings})`]] : []),
  ];
  const filterBtns = [];
  filterDefs.forEach(([key, label]) => {
    const b = el('button', 'btn' + (key === 'all' ? ' active' : ''), label);
    b.type = 'button';
    b.addEventListener('click', () => {
      activeFilter = key;
      filterBtns.forEach(item => item.btn.classList.toggle('active', item.key === key));
      applyVisibility();
    });
    filterBar.appendChild(b);
    filterBtns.push({ key, btn: b });
  });

  const crossLabel = el('label', 'cross-toggle');
  const crossCb = document.createElement('input');
  crossCb.type = 'checkbox';
  crossCb.addEventListener('change', () => {
    showAllCross = crossCb.checked;
    applyVisibility();
  });
  crossLabel.appendChild(crossCb);
  crossLabel.appendChild(document.createTextNode(I18N.crossEdges));
  filterBar.appendChild(crossLabel);

  // Render groups
  DATA.flows.forEach((g, idx) => {
    const div = el('div', 'group-box');
    div.style.left = `${g.x}px`;
    div.style.top = `${g.y}px`;
    div.style.width = `${g.width}px`;
    div.style.height = `${g.height}px`;
    div.style.borderColor = `${g.color}66`;
    div.style.background = `${g.color}0d`;

    const head = el('div', 'group-header');
    const num = el('span', 'group-num', String(idx + 1));
    num.style.background = g.color;
    head.appendChild(num);
    head.appendChild(el('span', 'group-title', g.title));
    if (g.subtitle) head.appendChild(el('span', 'group-sub', g.subtitle));
    head.appendChild(el('span', 'group-count', I18N.flowCounts(g.capturedCount, g.codeOnlyCount, g.mockCount)));
    div.appendChild(head);
    groupsLayer.appendChild(div);
  });

  // Render node thumbnail content safely via DOM
  function buildThumbVisual(n, container) {
    container.replaceChildren();
    if (n.evidence === 'code_only') {
      const box = el('div', 'code-only-placeholder');
      box.appendChild(el('div', 'code-only-tag', I18N.evCodeOnly));
      box.appendChild(el('div', 'code-only-reason', n.unverifiedReason || ''));
      if (n.sourceRef) box.appendChild(el('div', 'code-only-ref', n.sourceRef));
      container.appendChild(box);
    } else if (n.evidence === 'mock' && !n.imageDataUri && n.mockCard) {
      const card = el('div', `mock-card tone-${n.mockCard.tone || 'neutral'}`);
      card.appendChild(el('div', 'mock-card-head', n.mockCard.heading));
      (n.mockCard.lines || []).forEach(line => card.appendChild(el('div', 'mock-card-line', line)));
      if (n.mockCard.cta) card.appendChild(el('span', 'mock-card-cta', n.mockCard.cta));
      container.appendChild(card);
    } else if (n.beforeImageDataUri && n.imageDataUri && baView === 'compare') {
      const split = el('div', 'compare-split');
      const pBefore = el('div', 'compare-pane');
      const imgB = document.createElement('img');
      imgB.src = n.beforeImageDataUri;
      imgB.alt = `${n.title} (${I18N.viewBefore})`;
      pBefore.appendChild(imgB);
      pBefore.appendChild(el('span', 'compare-tag', I18N.viewBefore));

      const pAfter = el('div', 'compare-pane');
      const imgA = document.createElement('img');
      imgA.src = n.imageDataUri;
      imgA.alt = `${n.title} (${I18N.viewAfter})`;
      pAfter.appendChild(imgA);
      pAfter.appendChild(el('span', 'compare-tag', I18N.viewAfter));

      split.appendChild(pBefore);
      split.appendChild(pAfter);
      container.appendChild(split);
    } else {
      const src = (baView === 'before' && n.beforeImageDataUri) ? n.beforeImageDataUri : n.imageDataUri;
      if (src) {
        const img = document.createElement('img');
        img.src = src;
        img.alt = n.title;
        container.appendChild(img);
      }
    }

    const badges = el('div', 'badge-row');
    badges.appendChild(el('span', `pill pill-state-${n.stateType}`, I18N.stateLabels[n.stateType] || n.stateType));
    if (n.evidence === 'code_only') badges.appendChild(el('span', 'pill pill-code-only', '◷ ' + I18N.filterCodeOnly));
    if (n.evidence === 'mock') badges.appendChild(el('span', 'pill pill-mock', '◈ MOCK'));
    if (baView === 'before' && n.beforeImageDataUri) {
      badges.appendChild(el('span', 'pill pill-changed', I18N.viewBefore));
    } else if (n.changeStatus && n.changeStatus !== 'unchanged') {
      const cls = n.changeStatus === 'fixed' ? 'pill-fixed' : 'pill-changed';
      badges.appendChild(el('span', `pill ${cls}`, I18N.changeLabels[n.changeStatus] || n.changeStatus));
    }
    if (n.findings && n.findings.some(f => f.severity === 'P0' || f.severity === 'P1')) {
      badges.appendChild(el('span', 'pill pill-bug', 'P0/P1'));
    }
    container.appendChild(badges);
  }

  const nodeEls = new Map();
  const nodeThumbWraps = new Map();

  DATA.nodes.forEach(n => {
    const card = el('div', `node-card evidence-${n.evidence}` + (n.changeStatus === 'fixed' ? ' status-fixed' : ''));
    card.dataset.id = n.id;
    card.style.left = `${n.x}px`;
    card.style.top = `${n.y}px`;
    card.style.width = `${n.w}px`;
    card.style.height = `${n.h}px`;

    const thumbWrap = el('div', 'node-thumb-wrap');
    buildThumbVisual(n, thumbWrap);
    card.appendChild(thumbWrap);
    nodeThumbWraps.set(n.id, thumbWrap);

    const meta = el('div', 'node-meta');
    meta.appendChild(el('div', 'node-title', n.title));
    meta.appendChild(el('div', 'node-route', n.route));
    const foot = el('div', 'node-footer');
    const evText = n.evidence === 'captured' ? `✓ ${I18N.evCaptured}` : n.evidence === 'mock' ? `◈ ${I18N.evMock}` : `◷ ${I18N.filterCodeOnly}`;
    foot.appendChild(el('span', '', evText));
    if (n.dataset) foot.appendChild(el('span', '', n.dataset));
    meta.appendChild(foot);
    card.appendChild(meta);

    card.addEventListener('click', ev => {
      ev.stopPropagation();
      selectNode(n.id);
    });
    nodesLayer.appendChild(card);
    nodeEls.set(n.id, card);
  });

  function renderAllNodeThumbnails() {
    DATA.nodes.forEach(n => {
      const wrap = nodeThumbWraps.get(n.id);
      if (wrap) buildThumbVisual(n, wrap);
    });
  }

  // Render SVG edges
  edgesSvg.setAttribute('width', String(DATA.canvas.width));
  edgesSvg.setAttribute('height', String(DATA.canvas.height));
  const defs = svgEl('defs');
  for (const [k, color] of [['nav', '#0f766e'], ['success', '#16a34a'], ['error', '#dc2626'], ['overlay', '#7c3aed'], ['guard', '#d97706'], ['back', '#0284c7'], ['unv', '#d97706']]) {
    const marker = svgEl('marker', {
      id: `arr-${k}`, viewBox: '0 0 10 10', refX: '8', refY: '5',
      markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse'
    });
    marker.appendChild(svgEl('path', { d: 'M0 1 L10 5 L0 9 z', fill: color }));
    defs.appendChild(marker);
  }
  edgesSvg.appendChild(defs);

  const edgeItems = [];
  const pairCount = new Map();

  DATA.edges.forEach(e => {
    const a = nodeById.get(e.from);
    const b = nodeById.get(e.to);
    if (!a || !b) return;
    const sameFlow = a.flow === b.flow;
    const pairKey = [e.from, e.to].sort().join('|');
    const pairIdx = pairCount.get(pairKey) || 0;
    pairCount.set(pairKey, pairIdx + 1);

    const acx = a.x + a.w / 2, acy = a.y + a.h / 2;
    const bcx = b.x + b.w / 2, bcy = b.y + b.h / 2;
    const dx = bcx - acx, dy = bcy - acy;
    const curveBias = pairIdx === 0 ? 0 : (pairIdx % 2 === 1 ? 42 : -42);

    let x1, y1, x2, y2, cx1, cy1, cx2, cy2;
    if (e.from === e.to) {
      x1 = a.x + a.w - 24; y1 = a.y;
      x2 = a.x + a.w; y2 = a.y + 32;
      cx1 = x1 + 48; cy1 = y1 - 56;
      cx2 = x2 + 64; cy2 = y2 - 14;
    } else if (sameFlow && a.row === b.row && Math.abs(a.col - b.col) > 1) {
      x1 = acx + 10; y1 = a.y;
      x2 = bcx - 10; y2 = b.y;
      const lift = 40 + Math.abs(a.col - b.col) * 14 + pairIdx * 18;
      cx1 = x1; cy1 = y1 - lift;
      cx2 = x2; cy2 = y2 - lift;
    } else if (Math.abs(dx) >= Math.abs(dy)) {
      const dir = dx >= 0 ? 1 : -1;
      x1 = dir > 0 ? a.x + a.w : a.x;
      y1 = acy + (pairIdx === 0 ? -8 : 16);
      x2 = dir > 0 ? b.x : b.x + b.w;
      y2 = bcy + (pairIdx === 0 ? -8 : 16);
      const span = Math.max(46, Math.abs(x2 - x1) * 0.42);
      cx1 = x1 + dir * span; cy1 = y1 + curveBias;
      cx2 = x2 - dir * span; cy2 = y2 + curveBias;
    } else {
      const dir = dy >= 0 ? 1 : -1;
      x1 = acx + (pairIdx === 0 ? -12 : 18);
      y1 = dir > 0 ? a.y + a.h : a.y;
      x2 = bcx + (pairIdx === 0 ? -12 : 18);
      y2 = dir > 0 ? b.y : b.y + b.h;
      const span = Math.max(46, Math.abs(y2 - y1) * 0.42);
      cx1 = x1 + curveBias; cy1 = y1 + dir * span;
      cx2 = x2 + curveBias; cy2 = y2 - dir * span;
    }

    const d = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
    const color = e.verified ? (KIND_COLOR[e.kind] || '#0f766e') : '#d97706';
    const marker = e.verified ? `url(#arr-${e.kind === 'retry' ? 'back' : e.kind})` : 'url(#arr-unv)';

    const pathEl = svgEl('path', {
      d, stroke: color, 'marker-end': marker,
      class: 'edge-path' + (sameFlow ? '' : ' cross')
    });
    if (!e.verified || e.kind === 'back' || e.kind === 'retry') {
      pathEl.setAttribute('stroke-dasharray', !e.verified ? '6 4' : '4 3');
    }
    edgesSvg.appendChild(pathEl);

    const mx = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
    const my = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;
    const labelText = e.verified ? e.label : `${e.label}${I18N.codeSuffix}`;
    const trimmed = labelText.length > 36 ? labelText.slice(0, 35) + '…' : labelText;
    const labelW = Math.min(230, trimmed.length * 5.8 + 16);

    const gEl = svgEl('g', { class: 'edge-label-g' + (sameFlow ? '' : ' cross') });
    gEl.appendChild(svgEl('rect', {
      x: mx - labelW / 2, y: my - 10, width: labelW, height: 19,
      class: 'edge-label-bg', stroke: color
    }));
    const tEl = svgEl('text', { x: mx, y: my, class: 'edge-label-text' });
    tEl.textContent = trimmed;
    gEl.appendChild(tEl);
    edgesSvg.appendChild(gEl);

    edgeItems.push({ e, sameFlow, pathEl, gEl });
  });

  // Legend
  const legend = document.getElementById('legendFloat');
  for (const [label, style] of [
    [I18N.legNav, 'background:#0f766e'],
    [I18N.legSuccess, 'background:#16a34a'],
    [I18N.legOverlay, 'background:#7c3aed'],
    [I18N.legError, 'background:#dc2626'],
    [I18N.legBack, 'background:#0284c7'],
    [I18N.legCode, 'border-top:2px dashed #d97706;background:none'],
  ]) {
    const item = el('span', 'leg-item');
    const line = el('span', 'leg-line');
    line.setAttribute('style', style);
    item.appendChild(line);
    item.appendChild(document.createTextNode(label));
    legend.appendChild(item);
  }

  function matchesFilter(n) {
    if (activeFilter === 'captured' && n.evidence !== 'captured') return false;
    if (activeFilter === 'code_only' && n.evidence !== 'code_only') return false;
    if (activeFilter === 'mock' && n.evidence !== 'mock') return false;
    if (activeFilter === 'empty' && !['empty', 'initial'].includes(n.stateType)) return false;
    if (activeFilter === 'full' && !['full', 'success', 'mobile'].includes(n.stateType)) return false;
    if (activeFilter === 'overlay' && n.stateType !== 'overlay') return false;
    if (activeFilter === 'guard' && !['guard', 'error', 'validation', 'loading', 'session'].includes(n.stateType)) return false;
    if (activeFilter === 'changed' && !(n.beforeImageDataUri || (n.changeStatus && n.changeStatus !== 'unchanged'))) return false;
    if (activeFilter === 'findings' && !(n.findings && n.findings.length > 0)) return false;
    if (searchTerm) {
      const hay = `${n.title} ${n.route} ${n.notes || ''} ${n.dataset || ''} ${n.sourceRef || ''} ${n.stateType}`.toLowerCase();
      if (!hay.includes(searchTerm)) return false;
    }
    return true;
  }

  function applyVisibility() {
    const visibleIds = new Set();
    const neighborIds = new Set();
    if (selectedId) {
      neighborIds.add(selectedId);
      DATA.edges.forEach(e => {
        if (e.from === selectedId) neighborIds.add(e.to);
        if (e.to === selectedId) neighborIds.add(e.from);
      });
    }

    DATA.nodes.forEach(n => {
      const card = nodeEls.get(n.id);
      const ok = matchesFilter(n);
      if (ok) visibleIds.add(n.id);
      const dimmed = selectedId ? !neighborIds.has(n.id) : !ok;
      card.classList.toggle('dimmed', dimmed);
      card.classList.toggle('selected', n.id === selectedId);
    });

    edgeItems.forEach(({ e, sameFlow, pathEl, gEl }) => {
      const connected = selectedId && (e.from === selectedId || e.to === selectedId);
      const bothVisible = visibleIds.has(e.from) && visibleIds.has(e.to);
      pathEl.classList.toggle('show-cross', !sameFlow && showAllCross);
      gEl.classList.toggle('show-cross', !sameFlow && showAllCross);
      pathEl.classList.toggle('highlighted', Boolean(connected));
      gEl.classList.toggle('highlighted', Boolean(connected));
      const dimmed = selectedId ? !connected : !bothVisible;
      pathEl.classList.toggle('dimmed', dimmed);
      gEl.classList.toggle('dimmed', dimmed);
    });
  }

  function clearSelection() {
    selectedId = null;
    inspector.classList.remove('open');
    applyVisibility();
  }

  function focusNode(id) {
    const n = nodeById.get(id);
    if (!n) return;
    fitBounds(n.x - 160, n.y - 120, n.w + 320, n.h + 240, 24);
    selectNode(id);
  }

  function selectNode(id) {
    const n = nodeById.get(id);
    if (!n) return;
    selectedId = id;
    findingsDrawer.classList.remove('open');
    applyVisibility();

    const inspBadges = document.getElementById('inspBadges');
    inspBadges.replaceChildren();
    inspBadges.appendChild(el('span', `pill pill-state-${n.stateType}`, I18N.stateLabels[n.stateType] || n.stateType));
    if (n.evidence === 'captured') inspBadges.appendChild(el('span', 'pill pill-fixed', `✓ ${I18N.evCaptured}`));
    if (n.evidence === 'code_only') inspBadges.appendChild(el('span', 'pill pill-code-only', `◷ ${I18N.evCodeOnly}`));
    if (n.evidence === 'mock') inspBadges.appendChild(el('span', 'pill pill-mock', `◈ ${I18N.evMock}`));
    if (n.changeStatus && n.changeStatus !== 'unchanged') {
      inspBadges.appendChild(el('span', 'pill pill-changed', I18N.changeLabels[n.changeStatus] || n.changeStatus));
    }

    document.getElementById('inspTitle').textContent = n.title;
    document.getElementById('inspRoute').textContent = n.route;

    const body = document.getElementById('inspBody');
    body.replaceChildren();

    if (n.imageDataUri) {
      const box = el('div', 'insp-img-box');
      const img = document.createElement('img');
      img.src = (baView === 'before' && n.beforeImageDataUri) ? n.beforeImageDataUri : n.imageDataUri;
      img.alt = n.title;
      img.addEventListener('click', () => openLightbox(n));
      box.appendChild(img);
      body.appendChild(box);

      const hdBtn = el('button', 'btn', I18N.openHd);
      hdBtn.type = 'button';
      hdBtn.addEventListener('click', () => openLightbox(n));
      body.appendChild(hdBtn);
    } else if (n.evidence === 'mock' && n.mockCard) {
      const box = el('div', 'insp-img-box');
      const card = el('div', `mock-card tone-${n.mockCard.tone || 'neutral'}`);
      card.appendChild(el('div', 'mock-card-head', n.mockCard.heading));
      (n.mockCard.lines || []).forEach(line => card.appendChild(el('div', 'mock-card-line', line)));
      if (n.mockCard.cta) card.appendChild(el('span', 'mock-card-cta', n.mockCard.cta));
      box.appendChild(card);
      body.appendChild(box);
    }

    if (n.unverifiedReason) {
      const sec = el('div');
      sec.appendChild(el('div', 'insp-section-title', I18N.reasonTitle));
      sec.appendChild(el('div', `insp-callout ${n.evidence === 'mock' ? 'mock' : 'warn'}`, n.unverifiedReason));
      body.appendChild(sec);
    }

    if (n.changeSummary) {
      const sec = el('div');
      sec.appendChild(el('div', 'insp-section-title', I18N.changeTitle));
      sec.appendChild(el('div', 'insp-callout good', n.changeSummary));
      body.appendChild(sec);
    }

    if (n.notes) {
      const sec = el('div');
      sec.appendChild(el('div', 'insp-section-title', I18N.notesTitle));
      sec.appendChild(el('div', 'insp-callout', n.notes));
      body.appendChild(sec);
    }

    if (n.sourceRef) {
      const sec = el('div');
      sec.appendChild(el('div', 'insp-section-title', I18N.sourceTitle));
      sec.appendChild(el('div', 'insp-callout insp-route', n.sourceRef));
      body.appendChild(sec);
    }

    if (n.findings && n.findings.length > 0) {
      const sec = el('div');
      sec.appendChild(el('div', 'insp-section-title', I18N.nodeFindingsTitle));
      const list = el('div', 'insp-link-list');
      n.findings.forEach(f => {
        const item = el('div', 'finding-item');
        item.appendChild(el('span', `sev-badge sev-${f.severity}`, f.severity));
        item.appendChild(el('div', '', f.summary));
        list.appendChild(item);
      });
      sec.appendChild(list);
      body.appendChild(sec);
    }

    const incoming = DATA.edges.filter(e => e.to === id);
    const outgoing = DATA.edges.filter(e => e.from === id);

    for (const [title, list, isOut] of [[I18N.incomingTitle, incoming, false], [I18N.outgoingTitle, outgoing, true]]) {
      const sec = el('div');
      sec.appendChild(el('div', 'insp-section-title', `${title} (${list.length})`));
      if (list.length === 0) {
        sec.appendChild(el('div', 'insp-callout', I18N.noTransitions));
      } else {
        const wrap = el('div', 'insp-link-list');
        list.forEach(e => {
          const targetId = isOut ? e.to : e.from;
          const peer = nodeById.get(targetId);
          const b = el('button', 'insp-edge-btn');
          b.type = 'button';
          b.appendChild(el('strong', '', `${isOut ? '→' : '←'} ${peer ? peer.title : targetId}`));
          b.appendChild(el('span', '', e.verified ? e.label : `${e.label}${I18N.codeSuffix}`));
          b.addEventListener('click', () => focusNode(targetId));
          wrap.appendChild(b);
        });
        sec.appendChild(wrap);
      }
      body.appendChild(sec);
    }

    inspector.classList.add('open');
  }

  function renderFindingsDrawer() {
    const body = document.getElementById('findingsBody');
    body.replaceChildren();
    document.getElementById('findingsTitle').textContent = `${I18N.findings} (${DATA.findings.length})`;
    DATA.findings.forEach(f => {
      const card = el('div', 'finding-item' + (f.nodeId ? ' clickable' : ''));
      card.appendChild(el('span', `sev-badge sev-${f.severity}`, f.severity));
      card.appendChild(el('strong', '', f.title));
      card.appendChild(el('div', '', f.summary));
      if (f.nodeId && nodeById.has(f.nodeId)) {
        card.addEventListener('click', () => focusNode(f.nodeId));
      }
      body.appendChild(card);
    });
  }

  // HD Lightbox with optional Before/After compare & scrubber slider
  function openLightbox(n, mode) {
    if (!n.imageDataUri) return;
    const hasPair = Boolean(n.beforeImageDataUri && n.imageDataUri);
    let lbMode = mode || (hasPair && baView === 'compare' ? 'side' : (hasPair && baView === 'before' ? 'before' : 'after'));

    function paintLightbox() {
      lightboxStage.replaceChildren();
      lightboxBar.replaceChildren();

      if (hasPair && lbMode === 'side') {
        const grid = el('div', 'lightbox-side');
        for (const [label, src] of [[I18N.viewBefore, n.beforeImageDataUri], [I18N.viewAfter, n.imageDataUri]]) {
          const fig = el('figure');
          const img = document.createElement('img');
          img.src = src; img.alt = `${n.title} (${label})`;
          fig.appendChild(img);
          fig.appendChild(el('figcaption', '', label));
          grid.appendChild(fig);
        }
        lightboxStage.appendChild(grid);
      } else if (hasPair && lbMode === 'slider') {
        const col = el('div');
        col.style.display = 'flex';
        col.style.flexDirection = 'column';
        col.style.alignItems = 'center';
        col.style.gap = '10px';

        const wrap = el('div', 'slider-wrap');
        const imgAfter = document.createElement('img');
        imgAfter.src = n.imageDataUri; imgAfter.alt = `${n.title} (${I18N.viewAfter})`;
        wrap.appendChild(imgAfter);

        const beforeLayer = el('div', 'slider-before-layer');
        beforeLayer.style.clipPath = 'inset(0 50% 0 0)';
        const imgBefore = document.createElement('img');
        imgBefore.src = n.beforeImageDataUri; imgBefore.alt = `${n.title} (${I18N.viewBefore})`;
        beforeLayer.appendChild(imgBefore);
        wrap.appendChild(beforeLayer);

        const divider = el('div', 'slider-divider');
        divider.style.left = '50%';
        wrap.appendChild(divider);
        col.appendChild(wrap);

        const range = document.createElement('input');
        range.type = 'range'; range.min = '0'; range.max = '100'; range.value = '50';
        range.className = 'slider-range';
        range.setAttribute('aria-label', `${I18N.viewBefore} / ${I18N.viewAfter}`);
        range.addEventListener('input', () => {
          const pct = Number(range.value);
          beforeLayer.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
          divider.style.left = `${pct}%`;
        });
        col.appendChild(range);
        lightboxStage.appendChild(col);
      } else {
        const img = document.createElement('img');
        img.src = (hasPair && lbMode === 'before') ? n.beforeImageDataUri : n.imageDataUri;
        img.alt = n.title;
        lightboxStage.appendChild(img);
      }

      const cap = el('span', '', `${n.title} — ${n.route}`);
      lightboxBar.appendChild(cap);

      if (hasPair) {
        for (const [m, label] of [['after', I18N.viewAfter], ['before', I18N.viewBefore], ['side', I18N.sideBySide], ['slider', I18N.slider]]) {
          const b = el('button', 'btn' + (lbMode === m ? ' active' : ''), label);
          b.type = 'button';
          b.addEventListener('click', () => { lbMode = m; paintLightbox(); });
          lightboxBar.appendChild(b);
        }
      }

      const closeBtn = el('button', 'btn', I18N.close);
      closeBtn.type = 'button';
      closeBtn.addEventListener('click', closeLightbox);
      lightboxBar.appendChild(closeBtn);
    }

    paintLightbox();
    lightbox.classList.add('open');
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
  }

  // Pan & zoom interactions
  let dragging = false, startX = 0, startY = 0;
  const hasClosest = (target, sel) => target instanceof Element && Boolean(target.closest(sel));
  viewport.addEventListener('mousedown', ev => {
    if (ev.button !== 0) return;
    if (hasClosest(ev.target, '.node-card, .inspector, .findings-drawer, .legend-float')) return;
    dragging = true;
    startX = ev.clientX - tx;
    startY = ev.clientY - ty;
    viewport.classList.add('dragging');
  });
  window.addEventListener('mousemove', ev => {
    if (!dragging) return;
    tx = ev.clientX - startX;
    ty = ev.clientY - startY;
    applyTransform();
  });
  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    viewport.classList.remove('dragging');
  });
  viewport.addEventListener('click', ev => {
    if (!hasClosest(ev.target, '.node-card, .inspector, .findings-drawer')) clearSelection();
  });
  viewport.addEventListener('wheel', ev => {
    if (hasClosest(ev.target, '.inspector, .findings-drawer')) return;
    ev.preventDefault();
    const rect = viewport.getBoundingClientRect();
    const mx = ev.clientX - rect.left;
    const my = ev.clientY - rect.top;
    const factor = ev.deltaY < 0 ? 1.12 : 0.89;
    const next = Math.min(2.4, Math.max(0.14, scale * factor));
    tx = mx - (mx - tx) * (next / scale);
    ty = my - (my - ty) * (next / scale);
    scale = next;
    applyTransform();
  }, { passive: false });

  document.getElementById('zoomInBtn').addEventListener('click', () => { scale = Math.min(2.4, scale * 1.18); applyTransform(); });
  document.getElementById('zoomOutBtn').addEventListener('click', () => { scale = Math.max(0.14, scale / 1.18); applyTransform(); });
  document.getElementById('fitBtn').addEventListener('click', fitAll);
  document.getElementById('themeBtn').addEventListener('click', () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
  });
  document.getElementById('closeInsp').addEventListener('click', clearSelection);
  document.getElementById('closeFindings').addEventListener('click', () => findingsDrawer.classList.remove('open'));
  document.getElementById('searchInput').addEventListener('input', ev => {
    searchTerm = ev.target.value.trim().toLowerCase();
    applyVisibility();
  });

  lightbox.addEventListener('click', ev => { if (ev.target === lightbox) closeLightbox(); });
  window.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (lightbox.classList.contains('open')) closeLightbox();
      else if (findingsDrawer.classList.contains('open')) findingsDrawer.classList.remove('open');
      else clearSelection();
    } else if (!hasClosest(ev.target, 'input, textarea')) {
      if (ev.key === '+' || ev.key === '=') { scale = Math.min(2.4, scale * 1.18); applyTransform(); }
      else if (ev.key === '-') { scale = Math.max(0.14, scale / 1.18); applyTransform(); }
      else if (ev.key === '0') { fitAll(); }
    }
  });

  applyVisibility();
  fitAll();
})();
