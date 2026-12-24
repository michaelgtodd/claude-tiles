// ==UserScript==
// @name         Claude Tiles
// @namespace    https://github.com/michaelgtodd/claude-tiles
// @homepageURL  https://github.com/michaelgtodd/claude-tiles
// @license      MIT
// @description  Terminal-style split panes for claude.ai/code sessions
// @version      0.8.0
// @match        https://claude.ai/*
// @run-at       document-end
// @noframes
// @inject-into  content
// @grant        none
// @downloadURL  https://raw.githubusercontent.com/michaelgtodd/claude-tiles/main/claude-tiles.user.js
// @updateURL    https://raw.githubusercontent.com/michaelgtodd/claude-tiles/main/claude-tiles.user.js
// ==/UserScript==
//
// Only rearranges and restyles pages you open. It sends nothing anywhere;
// the pane layout is kept in this browser's localStorage.
//
//   Open/exit tiles   Alt+Shift+T, the [tiles] button, or claude.ai/code#tiles
//   Split right/down  Alt+Shift+=   Alt+Shift+-
//   Move focus        Alt+arrows
//   Zoom / close      Alt+Shift+Z   Alt+Shift+W
//   Reopen closed     Alt+Shift+R
//   Text size         Alt+Shift+.   Alt+Shift+,   (panels stay put, unlike browser zoom)
//   Report            Alt+Shift+D   copies page structure and why the orb changed color
//
// Orb motion and colors are ported from michaelgtodd/claude-cli-status-orb-mod (MIT).
(() => {
  'use strict';
  if (window.top !== window) return;

  const VERSION = '0.8.0';

  // ---- tweak these ----
  const FONT = '"Cascadia Mono", "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
  const SIZE = 13;
  const LINE = 1.35;
  const ACCENT = '#5fafff';
  const BLOCK_GAP = 6;   // px between messages and tool rows
  const SIDE_PAD = 8;    // px left and right of the transcript
  const TABLE_LINES = 45; // table line strength, % of the text color
  const PREVIEW = 180;   // height of picture previews, px
  const IDLE_AFTER = 5;  // seconds with no sign of work before the orb turns cyan
  const ORB = 12;        // height of the orb's strip under each pane; 0 hides it
  // ---------------------

  const KEY = 'claude-tiles-layout';
  const HOME = '/code';
  const touch = matchMedia('(pointer: coarse)').matches;
  const IOS = /iP(ad|hone|od)/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const BAR = touch ? 36 : 24;
  const GAP = touch ? 10 : 4;
  const PANE_CSS = `
    *, *::before, *::after {
      border-radius: 0 !important; box-shadow: none !important;
      text-shadow: none !important; letter-spacing: normal !important;
    }
    :not(svg):not(svg *) { font-family: ${FONT} !important; }
    p, li, td, th, pre, code, h1, h2, h3, h4, h5, h6, blockquote {
      font-size: var(--ct-size) !important; line-height: ${LINE} !important;
    }
    p, ul, ol, pre, blockquote, h1, h2, h3, h4, h5, h6 {
      margin-top: 2px !important; margin-bottom: 2px !important;
    }
    h1, h2, h3, h4, h5, h6 { font-weight: 700 !important; }
    /* iOS zooms the page when a focused field is under 16px */
    textarea, input, [contenteditable="true"], [contenteditable="true"] * {
      font-size: ${touch ? '16px' : 'var(--ct-size)'} !important; line-height: ${LINE} !important;
    }
    /* The transcript, found and marked by tag(). Inline padding is left alone:
       long lists use it to hold the place of messages that are not drawn. */
    [data-ct-scroll] :not(svg):not(svg *) {
      font-size: var(--ct-size) !important; line-height: ${LINE} !important;
    }
    [data-ct-scroll] :is(div, section, article, main, ul, ol):not([style*="padding"]):not([style*="margin"]):not([data-ct-box]) {
      padding-top: 0 !important; padding-bottom: 0 !important;
      margin-top: 0 !important; margin-bottom: 0 !important;
    }
    [data-ct-scroll] :is(div, section, article, main) { row-gap: ${BLOCK_GAP}px !important; }
    [data-ct-scroll] { padding-left: 0 !important; padding-right: 0 !important; }
    [data-ct-full] { max-width: none !important; }
    [data-ct-scroll] [data-ct-wide] {
      max-width: none !important; margin-left: 0 !important; margin-right: 0 !important;
      padding-left: 0 !important; padding-right: 0 !important;
    }
    [data-ct-scroll] [data-ct-column] {
      padding-left: ${SIDE_PAD}px !important; padding-right: ${SIDE_PAD}px !important;
    }
    [data-ct-scroll] [data-ct-box] {
      padding: 3px 8px !important; margin-top: 2px !important; margin-bottom: 2px !important;
    }
    [data-ct-scroll] :is(p, ul, ol, pre, blockquote, h1, h2, h3, h4, h5, h6, table) {
      max-width: none !important; margin-top: 0 !important; margin-bottom: ${BLOCK_GAP}px !important;
    }
    [data-ct-scroll] li { margin: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }
    [data-ct-scroll] li > p { margin: 0 !important; }
    [data-ct-scroll] table { border-collapse: collapse !important; }
    [data-ct-scroll] :is(td, th) { padding: 1px 8px !important;
      border: 1px solid color-mix(in srgb, currentColor ${TABLE_LINES}%, transparent) !important; }
    [data-ct-scroll] th { font-weight: 700 !important;
      border-bottom: 2px solid color-mix(in srgb, currentColor ${Math.min(100, TABLE_LINES + 25)}%, transparent) !important; }
    [data-ct-scroll] pre { padding: 4px 8px !important; }
    [data-ct-scroll] button { padding-top: 1px !important; padding-bottom: 1px !important;
      margin-top: 0 !important; margin-bottom: 0 !important;
      height: auto !important; min-height: 0 !important; }
    /* A picture goes on its own line under the text it came beside. */
    [data-ct-scroll] [data-ct-stack] { display: grid !important; height: auto !important;
      grid-template-columns: var(--ct-cols) !important; justify-content: start !important;
      justify-items: start !important; row-gap: 0 !important; }
    [data-ct-scroll] [data-ct-media] { position: static !important; float: none !important;
      grid-column: 1 / -1 !important; grid-row: 2 !important; margin: 4px 0 !important; }
    [data-ct-scroll] :is([data-ct-media], [data-ct-media] *) {
      justify-content: flex-start !important; justify-self: start !important;
      margin-left: 0 !important; margin-right: 0 !important; }
    /* The site holds a preview to one line of text; let every wrapper grow with it. */
    [data-ct-scroll] :is([data-ct-media], [data-ct-media] :is(div, span)) {
      height: auto !important; max-height: none !important; max-width: 100% !important;
      flex-wrap: wrap !important; align-items: flex-start !important; }
    [data-ct-scroll] [data-ct-media] button:has(img) {
      height: auto !important; width: auto !important; min-width: 0 !important;
      max-width: 100% !important; padding: 0 !important; }
    [data-ct-scroll] [data-ct-media] img {
      height: ${PREVIEW}px !important; width: auto !important; min-width: 0 !important;
      max-width: 100% !important; object-fit: contain !important; }
    /* Tool rows ("Ran 2 commands") sit as close as lines of text. */
    [data-ct-scroll] [data-ct-row] { min-height: 0 !important; height: auto !important;
      row-gap: 0 !important; }`;

  // Layout: a leaf is {id, url}; a split is {dir: 'row'|'col', ratio, a, b}.
  let tree = null, focused = 0, zoomed = false, nextId = 1;
  let root = null, bar = null, stage = null, launcher = null, timer = 0;
  const frames = new Map();
  const SIZE_KEY = 'claude-tiles-size';
  const clampSize = (n) => Math.min(28, Math.max(8, n));
  let size = SIZE;
  try { size = clampSize(Number(localStorage.getItem(SIZE_KEY)) || SIZE); } catch { /* private mode */ }
  const sizePane = (f) => f.contentDocument?.documentElement?.style.setProperty('--ct-size', size + 'px');
  function resizeText(by) {
    size = clampSize(size + by);
    try { localStorage.setItem(SIZE_KEY, size); } catch { /* private mode */ }
    for (const f of frames.values()) { try { sizePane(f); } catch { /* mid-load */ } }
  }
  const panes = new Map(); // id -> what is known about each pane
  let dividers = [];

  const leaves = (n = tree) => (n.dir ? [...leaves(n.a), ...leaves(n.b)] : [n]);
  const leaf = (url = HOME) => ({ id: nextId++, url });
  const safeUrl = (u) =>
    typeof u === 'string' && /^\/(?!\/)/.test(u) ? u : HOME;

  function el(tag, style, text) {
    const e = document.createElement(tag);
    Object.assign(e.style, style);
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function load() {
    const revive = (n) => {
      if (!n || typeof n !== 'object') throw new Error('bad layout');
      return n.dir
        ? { dir: n.dir === 'col' ? 'col' : 'row',
            ratio: Math.min(0.9, Math.max(0.1, Number(n.ratio) || 0.5)),
            a: revive(n.a), b: revive(n.b) }
        : leaf(safeUrl(n.url));
    };
    try { return revive(JSON.parse(localStorage.getItem(KEY))); }
    catch { return null; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch { /* private mode */ }
  }

  function replace(node, target, fn) {
    if (node === target) return fn(node);
    if (node.dir) {
      node.a = replace(node.a, target, fn);
      node.b = replace(node.b, target, fn);
    }
    return node;
  }
  const current = () => leaves().find((l) => l.id === focused) || leaves()[0];

  function split(dir) {
    const add = leaf(); stopTyping(); typing = 0;
    tree = replace(tree, current(), (n) => ({ dir, ratio: 0.5, a: n, b: add }));
    focused = add.id; zoomed = false;
    render(); save();
  }
  // Sessions closed here, newest last: {url, dir, ratio, first, by}. `by` is what the
  // pane sat beside; it only lasts until the tiles are closed or the page reloads.
  const CLOSED_KEY = 'claude-tiles-closed';
  let closed = [];
  try {
    closed = JSON.parse(localStorage.getItem(CLOSED_KEY)).filter((c) => safeUrl(c.url) !== HOME)
      .map((c) => ({ url: c.url, dir: c.dir === 'col' ? 'col' : 'row', first: !!c.first,
        ratio: Math.min(0.9, Math.max(0.1, Number(c.ratio) || 0.5)) }));
  } catch { /* none yet, or private mode */ }
  function saveClosed() {
    closed = closed.slice(-10);
    try { localStorage.setItem(CLOSED_KEY, JSON.stringify(closed.map(({ by, ...c }) => c))); } catch { /* private mode */ }
  }
  function reopen() {
    const was = closed.pop();
    if (!was) return;
    saveClosed();
    stopTyping(); typing = 0; zoomed = false;
    const inTree = (n) => n === was.by || (!!n.dir && (inTree(n.a) || inTree(n.b)));
    const back = leaf(was.url), beside = was.by && inTree(tree) ? was.by : current();
    tree = replace(tree, beside, (n) => ({ dir: was.dir, ratio: was.ratio,
      a: was.first ? back : n, b: was.first ? n : back }));
    focused = back.id;
    render(); save();
  }
  function closePane() {
    const gone = current();
    if (!tree.dir) return hide();
    typing = 0;
    whereIs(gone); // it may have changed session since the last poll
    const keep = (n, first) => {
      if (gone.url !== HOME) closed.push({ url: gone.url, dir: n.dir, ratio: n.ratio, first, by: first ? n.b : n.a });
      saveClosed();
      return first ? n.b : n.a;
    };
    const prune = (n) => {
      if (!n.dir) return n;
      if (n.a === gone) return keep(n, true);
      if (n.b === gone) return keep(n, false);
      n.a = prune(n.a); n.b = prune(n.b);
      return n;
    };
    tree = prune(tree);
    frames.get(gone.id).remove(); frames.delete(gone.id);
    panes.get(gone.id).canvas.remove(); panes.delete(gone.id);
    zoomed = false;
    focus(leaves()[0].id); render(); save();
  }
  function focus(id, into) {
    focused = id;
    // Leaving a pane the keyboard made full size: stay full size once the keyboard goes.
    if (typing && typing !== id) { typing = id; zoomed = true; }
    if (zoomed || typing) render(); else paint();
    if (into) frames.get(id)?.contentWindow?.focus();
  }
  function move(dx, dy) {
    const from = frames.get(focused).getBoundingClientRect();
    const mid = (r) => [r.left + r.width / 2, r.top + r.height / 2];
    const [x, y] = mid(from);
    let best = null, dist = Infinity;
    for (const l of leaves()) {
      if (l.id === focused) continue;
      const [px, py] = mid(frames.get(l.id).getBoundingClientRect());
      const along = (px - x) * dx + (py - y) * dy;
      const across = Math.abs((px - x) * dy) + Math.abs((py - y) * dx);
      if (along > 1 && along + 2 * across < dist) { dist = along + 2 * across; best = l; }
    }
    if (best) focus(best.id, true);
  }

  function onKey(e) {
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    let act;
    if (e.shiftKey && e.code === 'KeyT') act = () => (root ? hide() : show());
    else if (!root) return;
    else if (e.shiftKey) act = {
      Equal: () => split('row'), Minus: () => split('col'),
      KeyW: closePane, KeyR: reopen, KeyZ: toggleZoom, KeyD: report,
      Period: () => resizeText(1), Comma: () => resizeText(-1) }[e.code];
    else act = {
      ArrowLeft: () => move(-1, 0), ArrowRight: () => move(1, 0),
      ArrowUp: () => move(0, -1), ArrowDown: () => move(0, 1) }[e.code];
    if (!act) return;
    e.preventDefault(); e.stopPropagation(); act();
  }
  function toggleZoom() {
    // With the keyboard up the pane is already full size: close the keyboard, and the
    // panes come back once it is out of the way.
    if (typing) { zoomed = false; stopTyping(); return; }
    zoomed = !zoomed; render();
  }

  // Runs on every full load of a pane; in-page navigation keeps the document.
  function dress(frame, id) {
    let doc;
    try { doc = frame.contentDocument; } catch { return; }
    if (!doc || !doc.documentElement) return;
    try {
      const sheet = new frame.contentWindow.CSSStyleSheet();
      sheet.replaceSync(PANE_CSS);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
    } catch {
      const s = doc.createElement('style');
      s.textContent = PANE_CSS;
      doc.documentElement.append(s);
    }
    sizePane(frame);
    doc.addEventListener('keydown', onKey, true);
    keepPanels(frame, doc, id);
    if (vv) {
      doc.addEventListener('pointerdown', () => { tappedAt = performance.now(); }, true);
      doc.addEventListener('focusin', (e) => expectKeyboard(id, e.target, 'focus'), true);
      // Hiding the keyboard can leave the field focused, so tapping it again is no new focus.
      doc.addEventListener('click', (e) => expectKeyboard(id, e.target.closest?.(EDITABLE), 'tap'), true);
      doc.addEventListener('focusout', fitSoon, true);
    }
    const mark = () => { if (focused !== id) focus(id); };
    doc.addEventListener('pointerdown', mark, true);
  }

  function makeFrame(l) {
    const f = el('iframe', { position: 'absolute', border: '0', background: '#111',
      boxSizing: 'border-box' });
    f.allow = 'clipboard-read; clipboard-write; microphone';
    f.addEventListener('load', () => dress(f, l.id));
    f.src = l.url;
    stage.append(f);
    frames.set(l.id, f);
    const canvas = el('canvas', { position: 'absolute', height: GLOW + 'px',
      pointerEvents: 'none', mixBlendMode: 'screen', zIndex: '2', display: ORB ? '' : 'none' });
    stage.append(canvas);
    panes.set(l.id, { canvas, orb: newOrb(), state: 'idle', name: '', dot: null,
      why: '', busyAt: -Infinity, tickedAt: -Infinity, ticks: '', hints: [], log: [] });
  }

  function place(n, r) {
    if (!n.dir) {
      const s = frames.get(n.id).style;
      s.left = r.x + 'px'; s.top = r.y + 'px';
      s.width = Math.max(0, r.w) + 'px'; s.height = Math.max(0, r.h - ORB) + 'px';
      const c = panes.get(n.id).canvas.style;
      c.left = r.x + 'px'; c.width = Math.max(0, r.w) + 'px';
      c.top = r.y + r.h - ORB / 2 - GLOW / 2 + 'px';
      return;
    }
    const row = n.dir === 'row';
    const size = (row ? r.w : r.h) - GAP;
    const first = Math.round(size * n.ratio);
    place(n.a, row ? { ...r, w: first } : { ...r, h: first });
    place(n.b, row ? { ...r, x: r.x + first + GAP, w: size - first }
                   : { ...r, y: r.y + first + GAP, h: size - first });
    const d = el('div', { position: 'absolute', background: '#333', touchAction: 'none',
      cursor: row ? 'col-resize' : 'row-resize',
      left: (row ? r.x + first : r.x) + 'px', top: (row ? r.y : r.y + first) + 'px',
      width: (row ? GAP : r.w) + 'px', height: (row ? r.h : GAP) + 'px' });
    d.addEventListener('pointerdown', (e) => drag(e, n, r, row, size));
    stage.append(d); dividers.push(d);
  }
  function drag(e, n, r, row, size) {
    e.preventDefault();
    // A shield above the iframes, so they cannot swallow the drag.
    const shield = el('div', { position: 'absolute', inset: '0', zIndex: '5',
      touchAction: 'none', cursor: row ? 'col-resize' : 'row-resize' });
    stage.append(shield);
    const box = stage.getBoundingClientRect();
    const step = (ev) => {
      const at = row ? ev.clientX - box.left - r.x : ev.clientY - box.top - r.y;
      n.ratio = Math.min(0.9, Math.max(0.1, at / size));
      layout();
    };
    const end = () => {
      removeEventListener('pointermove', step, true);
      removeEventListener('pointerup', end, true);
      removeEventListener('pointercancel', end, true);
      shield.remove(); save();
    };
    addEventListener('pointermove', step, true);
    addEventListener('pointerup', end, true);
    addEventListener('pointercancel', end, true);
  }

  function layout() {
    dividers.forEach((d) => d.remove()); dividers = [];
    const full = { x: 0, y: 0, w: stage.clientWidth, h: stage.clientHeight };
    const solo = zoomed || typing;
    if (solo) place(current(), full); else place(tree, full);
    for (const l of leaves()) {
      const v = solo && l.id !== focused ? 'hidden' : 'visible';
      frames.get(l.id).style.visibility = v;
      panes.get(l.id).canvas.style.visibility = v;
    }
  }
  function render() {
    for (const l of leaves()) if (!frames.has(l.id)) makeFrame(l);
    layout(); paint();
  }
  function paint() {
    for (const [id, f] of frames)
      f.style.outline = id === focused && frames.size > 1 ? `1px solid ${ACCENT}` : 'none';
    for (const f of frames.values()) f.style.outlineOffset = '-1px';
    bar.replaceChildren();
    const button = (label, title, fn, on) => {
      const b = el('button', { font: 'inherit', color: on ? '#111' : '#bbb',
        background: on ? ACCENT : 'transparent', border: '0', borderRadius: '0',
        padding: '0 10px', height: '100%', cursor: 'pointer', whiteSpace: 'nowrap',
        flexShrink: '0' }, label);
      b.title = title; b.addEventListener('click', fn); bar.append(b);
    };
    leaves().forEach((l, i) => {
      const pane = panes.get(l.id);
      const t = pane.name || 'loading';
      button(`${i + 1}:${t.slice(0, 28)}`, t, () => focus(l.id, true), l.id === focused);
      pane.dot = el('span', { display: 'inline-block', width: '8px', height: '8px',
        marginRight: '7px', borderRadius: '50%' });
      bar.lastChild.prepend(pane.dot);
    });
    bar.append(el('span', { flex: '1' }), el('span', { color: '#666', padding: '0 10px' }, 'v' + VERSION));
    button('[A-]', 'Smaller text (Alt+Shift+,)', () => resizeText(-1));
    button('[A+]', 'Larger text (Alt+Shift+.)', () => resizeText(1));
    button('[|]', 'Split right (Alt+Shift+=)', () => split('row'));
    button('[-]', 'Split down (Alt+Shift+-)', () => split('col'));
    button('[z]', 'Zoom pane (Alt+Shift+Z)', toggleZoom, zoomed || typing);
    button('[x]', 'Close pane (Alt+Shift+W)', closePane);
    if (closed.length) button('[undo]', 'Reopen the last closed pane (Alt+Shift+R)', reopen);
    if (vv) button('[?]', 'Copy a layout report (Alt+Shift+D)', () => report(true));
    button('[exit]', 'Back to normal claude.ai (Alt+Shift+T)', hide);
  }

  // ---- on-screen keyboard (touch screens only) ----
  // Safari does not shrink the page for the keyboard. It slides the whole page up to
  // show the text field. So fit the tiles to the part still visible, give all of it to
  // the pane being typed in, then undo the slide.
  const vv = touch || IOS ? window.visualViewport : null;
  let typing = 0; // id of the pane being typed in while the keyboard is up
  let tall = 0, tallAt = 0, fitH = 0, fitTimer = 0, downAt = 0, nudges = 0, sizes = [];
  const fitSoon = () => { if (!fitTimer) fitTimer = setTimeout(() => { fitTimer = 0; fit(); }, 80); };
  const EDITABLE = 'textarea, input, [contenteditable]:not([contenteditable="false"])';
  // The keyboard's height at each screen width, so the tiles can make room as it starts
  // to open and Safari has no need to slide the page.
  const KB_KEY = 'claude-tiles-keyboard';
  let kbs = {}, tappedAt = -Infinity, guessUntil = 0;
  try { kbs = JSON.parse(localStorage.getItem(KB_KEY)) || {}; } catch { /* private mode */ }
  function learn(height) {
    if (kbs[innerWidth] === height) return;
    if (height) kbs[innerWidth] = height; else delete kbs[innerWidth];
    try { localStorage.setItem(KB_KEY, JSON.stringify(kbs)); } catch { /* private mode */ }
  }
  const note = (text) => {
    sizes.push(`${new Date().toLocaleTimeString()} ${text}`);
    if (sizes.length > 30) sizes.shift();
  };
  function expectKeyboard(id, target, how) {
    if (!root || !target?.matches?.(EDITABLE)) return fitSoon();
    const now = performance.now();
    note(`${how} in a text field, ${Math.round(Math.min(99999, now - tappedAt))}ms after touch, keyboard=${kbs[innerWidth] || '?'} typing=${!!typing}`);
    // Only a tap opens the keyboard; the site also moves focus by itself.
    if (!typing && now - tappedAt < 1000 && kbs[innerWidth] > 120) {
      guessUntil = now + 900; setTimeout(fitSoon, 920); fit(id);
    } else fitSoon();
  }
  function stopTyping() {
    try { frames.get(typing)?.contentDocument.activeElement?.blur(); } catch { /* mid-load */ }
    fitSoon();
  }
  // Note every size as it comes: fit() runs less often and could miss the ones that matter.
  function onView() {
    if (tall - vv.height > 120) downAt = 0;
    fitSoon();
  }
  function editing() {
    for (const [id, f] of frames) {
      if (document.activeElement !== f) continue;
      try {
        if (f.contentDocument.activeElement?.matches(EDITABLE)) return id;
      } catch { /* mid-load */ }
    }
    return 0;
  }
  function fit(tapped = 0) {
    if (!root || !vv || vv.scale > 1.02 || vv.offsetTop < -1) return; // pinch zoom, or bouncing past the edge
    const id = editing() || tapped, now = performance.now();
    if (innerWidth !== tallAt || (!id && !typing)) { tall = 0; tallAt = innerWidth; }
    tall = Math.max(tall, vv.height, innerHeight);
    const gap = Math.round(tall - vv.height), up = gap > 120, kb = kbs[innerWidth];
    if (guessUntil && (!id || Math.abs(gap - kb) <= 2)) guessUntil = 0; // it came, or was called off
    const guessing = now < guessUntil;
    const missed = guessUntil && !guessing && !up;
    if (guessUntil && !guessing) { guessUntil = 0; if (!up) learn(0); } // a hardware keyboard, most likely
    const next = id && (up || guessing) ? id : 0;
    // Sizes jump about while the keyboard moves: only believe it has gone after a moment,
    // unless the text field was left and the space is back.
    if (id && up) { downAt = 0; if (!guessing) learn(gap); }
    else if (!guessing && !missed && typing && (id || up)) {
      downAt = downAt || now;
      if (now - downAt < (id ? 400 : 700)) return fitSoon();
    }
    const h = Math.round(guessing ? tall - kb : vv.height);
    if (next !== typing || Math.abs(h - fitH) > 2) {
      typing = next; fitH = h; nudges = 0; downAt = 0;
      if (next) focused = next;
      Object.assign(root.style, { bottom: 'auto', height: h + 'px' });
      layout(); paint();
      note(`visible=${h} of ${Math.round(tall)} slid=${Math.round(vv.offsetTop)} typing=${!!next}${guessing ? ' early' : ''}`);
    }
    if (guessing) return; // let the keyboard finish moving
    // Ask Safari to slide back, a few times at most. If it will not, go where it is.
    const slid = vv.offsetTop > 1;
    if ((slid || scrollY > 0) && nudges < 3) { nudges++; scrollTo(0, 0); fitSoon(); }
    else root.style.top = (slid ? Math.round(vv.offsetTop) : 0) + 'px';
  }
  // Blank the page underneath and stop it scrolling: it would show through below the
  // tiles while the keyboard slides away.
  let unlock = null;
  function lock() {
    const html = document.documentElement.style, body = document.body.style;
    const was = [html.overflow, html.background, body.overflow, body.visibility];
    html.overflow = body.overflow = body.visibility = 'hidden'; html.background = '#111';
    unlock = () => {
      [html.overflow, html.background, body.overflow, body.visibility] = was; unlock = null;
    };
  }

  // Safari offers the Claude app above any address the app can open. claude.ai's own
  // rules leave out addresses ending in this, and Safari checks when a page loads.
  const NO_APP = '#no_universal_links', OPEN_KEY = 'claude-tiles-open';
  function leaveBanner() {
    if (!IOS || location.hash === NO_APP) return false;
    try { sessionStorage.setItem(OPEN_KEY, '1'); } catch { return false; }
    if (!load() && location.pathname.startsWith('/code/')) { tree = leaf(location.pathname); save(); }
    if (location.pathname === HOME && !location.search) {
      history.replaceState(history.state, '', NO_APP); location.reload();
    } else location.assign(HOME + NO_APP);
    return true;
  }

  // Remember where each pane has navigated, and refresh the tab titles.
  let last = '';
  function whereIs(l) {
    try {
      const loc = frames.get(l.id).contentWindow.location;
      if (loc.origin === location.origin) l.url = safeUrl(loc.pathname + loc.search);
    } catch { /* mid-load or error page */ }
  }
  function poll() {
    leaves().forEach(whereIs);
    const now = [...panes.values()].map((p) => p.name).join('\n');
    if (now !== last) { last = now; paint(); }
    save();
  }

  // ---- reading each pane ----
  let watcher = 0;
  const visible = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
  // "1 subagent working, 1 background monitor running", however it is joined up.
  const BACKGROUND = /^(?:waiting (?:for|on) )?\d+ (?:[a-z]+ ){0,2}(?:subagent|agent|teammate|task|shell|monitor|workflow|command|job|process)(?:s|es)?\b.*(?:working|running)\W*$/i;
  const TIMER = /(?:^|\s)(?:\d+h )?(?:\d+m )?\d+s$/;
  const HINT = /\b(running|working|waiting|background|subagents?|shells?|monitors?|workflows?|(re|dis)connect\w*)\b/i;

  // What the page shows right now: [state, why]. Claude counts as working while the
  // site offers Stop, queues what you type, lists background work, or runs a timer.
  function readState(doc, pane) {
    const buttons = [...doc.querySelectorAll('button')].filter(visible);
    const label = (b) => (b.getAttribute('aria-label') || b.title || b.textContent || '').trim();
    if (buttons.some((b) => /^(allow( once| always)?|approve|deny|yes, allow.*)$/i.test(label(b)))) return ['ask', 'permission'];
    if (buttons.some((b) => /^(stop|interrupt)\b/i.test(label(b)) && label(b).length < 30)) return ['work', 'stop button'];
    for (const e of doc.querySelectorAll('[data-placeholder], [placeholder], [aria-placeholder]')) {
      const t = e.dataset.placeholder || e.getAttribute('placeholder') || e.getAttribute('aria-placeholder') || '';
      if (/\bto queue\b/i.test(t) && visible(e)) return ['work', 'queue prompt'];
    }
    // The site animates its status line by splitting it into many small spans, so
    // match on the whole line's text and not on how many pieces it is in.
    const all = doc.querySelectorAll('div, span, button, p');
    const timers = []; pane.hints = [];
    for (let i = all.length - 1; i >= Math.max(0, all.length - 2500); i--) {
      const e = all[i];
      if (e.childElementCount > 120) continue;
      const t = e.textContent.replace(/\s+/g, ' ').trim();
      if (t.length < 2 || t.length > 200) continue;
      if (t.length < 120 && BACKGROUND.test(t) && !e.closest('li, [contenteditable]') && visible(e))
        return ['work', 'background line'];
      if (timers.length < 6 && TIMER.test(t) && !e.closest('p, li, [contenteditable]')) timers.push(t);
      if (t.length < 60 && pane.hints.length < 6 && HINT.test(t) && !e.closest('p, li, [contenteditable]')
        && !pane.hints.includes(t)) pane.hints.push(t);
    }
    const ticks = timers.join('|'), now = performance.now();
    if (timers.length && pane.ticks && ticks !== pane.ticks) pane.tickedAt = now;
    pane.ticks = ticks;
    if (now - pane.tickedAt < 4000) return ['work', 'timer'];
    // Scrolled up, the site may not draw the background line at all. Its absence
    // says nothing there, so keep what was last known.
    const sc = pane.scroll;
    if (pane.why === 'background line' && sc?.isConnected
      && sc.scrollHeight - sc.scrollTop - sc.clientHeight > 150) return ['work', 'background line'];
    return ['idle', 'nothing running'];
  }

  function setState(pane, state, why) {
    const now = performance.now();
    if (state !== 'idle') pane.busyAt = now;
    // Claude pauses between steps and after background work ends: wait that out.
    else if (now - pane.busyAt < IDLE_AFTER * 1000) return;
    if (state !== pane.state) {
      pane.log.push(`${new Date().toLocaleTimeString()} ${pane.state} -> ${state}: ${why}`
        + (state === 'idle' ? ` (was: ${pane.why}; page says: ${pane.hints.join(' / ') || '-'})` : ''));
      if (pane.log.length > 30) pane.log.shift();
    }
    pane.state = state; pane.why = why;
  }

  function readName(frame, doc) {
    const path = frame.contentWindow.location.pathname;
    const title = doc.title.replace(/\s*[|\\\-–—]\s*Claude.*$/, '').trim();
    if (title && !/^Claude( Code)?$/i.test(title)) return title;
    if (!/^\/code\/./.test(path)) return 'sessions';
    // The page title is generic, so take the first words in the pane's header.
    for (const e of doc.querySelectorAll('h1, h2, button, span, div, a')) {
      if (e.childElementCount || e.closest('nav, aside, [data-ct-scroll]')) continue;
      const t = e.textContent.trim();
      if (t.length < 2 || t.length > 80 || /^Claude( Code)?$/i.test(t)) continue;
      const b = e.getBoundingClientRect();
      // Skips the collapsed sidebar, parked off screen, and labels only screen readers see.
      if (b.width > 8 && b.height > 8 && b.top >= 0 && b.bottom < 60 && b.left >= 0
        && b.right <= frame.clientWidth
        && (!e.checkVisibility || e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) return t;
    }
    return 'Claude Code';
  }

  // Marks the transcript for PANE_CSS by shape, not by the site's class names,
  // which change between releases.
  function tag(frame, doc, pane) {
    const win = frame.contentWindow;
    const input = [...doc.querySelectorAll('[contenteditable="true"], textarea')].filter(visible).pop();
    for (let e = input; e && e !== doc.body; e = e.parentElement) {
      const m = win.getComputedStyle(e).maxWidth;
      if (/px$/.test(m) && parseFloat(m) >= 480) e.setAttribute('data-ct-full', '');
    }
    if (!pane.scroll?.isConnected) {
      pane.scroll = null; pane.boxed = new WeakSet();
      let best = 0;
      for (const p of [...doc.querySelectorAll('p, pre, li')].slice(-40)) {
        if (p.closest('nav, aside, [contenteditable="true"]')) continue;
        for (let e = p.parentElement; e && e !== doc.body; e = e.parentElement) {
          if (!/auto|scroll/.test(win.getComputedStyle(e).overflowY)) continue;
          if (e.clientHeight < win.innerHeight * 0.3) continue;
          if (e.clientHeight > best) { best = e.clientHeight; pane.scroll = e; }
          break;
        }
      }
      if (!pane.scroll) return;
      pane.scroll.setAttribute('data-ct-scroll', '');
    }
    const inFlow = (up, e) => [...up.children].filter((x) => {
      const c = win.getComputedStyle(x);
      return x !== e && !/absolute|fixed/.test(c.position) && c.display !== 'none';
    });
    for (const img of pane.scroll.querySelectorAll('img')) {
      if (img.closest('[data-ct-media]')) continue;
      const b = img.getBoundingClientRect();
      if (!img.complete || b.width < 16 || b.height < 16) continue; // not loaded yet, or hidden
      // Take the outermost line of text the picture sits beside. Rows inside it, such
      // as a strip of several pictures, then grow as part of the picture's own line.
      const link = img.closest('button, a');
      let row = null, media = null;
      for (let e = img, k = 0; k < 9 && e.parentElement && e !== pane.scroll; e = e.parentElement, k++) {
        const up = e.parentElement, c = win.getComputedStyle(up);
        // The site redraws rows, so a new picture can turn up in one already arranged.
        if (up.hasAttribute('data-ct-stack')) { row = up; media = e; break; }
        if (row && up.clientHeight > 70) break; // past the line, into the page's layout
        if (!link || !up.contains(link) || !/flex/.test(c.display) || /column/.test(c.flexDirection)) continue;
        if (inFlow(up, e).some((x) => x.textContent.trim() && !x.querySelector('img')
          && x.getBoundingClientRect().left < b.left - 8)) { row = up; media = e; }
      }
      if (!row) continue;
      // Keep the rest of the row (label, arrow) side by side on the first line.
      const others = inFlow(row, media).length;
      row.style.setProperty('--ct-cols', others > 1
        ? `repeat(${others - 1}, minmax(0, max-content)) minmax(min-content, 1fr)` : 'minmax(0, 1fr)');
      row.setAttribute('data-ct-stack', '');
      media.setAttribute('data-ct-media', '');
    }
    const fresh = [...pane.scroll.querySelectorAll('div, section, article, main')]
      .filter((e) => !pane.boxed.has(e));
    // Read every style first, then write, to lay the page out once.
    const found = fresh.map((e) => {
      const c = win.getComputedStyle(e);
      const filled = !/^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor);
      const lined = parseFloat(c.borderTopWidth) > 0 && parseFloat(c.borderLeftWidth) > 0;
      return { e, box: (filled || lined) && !!e.textContent.trim()
          && !e.querySelector('p ~ div p') && e.clientHeight < 4000,
        // Wide blocks give up their side margins, so text fills the pane at any zoom.
        wide: c.position !== 'absolute' && c.display !== 'inline-flex'
          && ((/px$/.test(c.maxWidth) && parseFloat(c.maxWidth) >= 480)
            || (e.clientWidth > pane.scroll.clientWidth * 0.6
              && ['paddingLeft', 'paddingRight', 'marginLeft', 'marginRight']
                .some((k) => parseFloat(c[k]) > 2))),
        row: e.clientHeight < 70 && !!e.querySelector('button') && !e.querySelector('p, pre')
          && !e.closest('[data-virtual], [style*="height"]') };
    });
    for (const { e, box, wide, row } of found) {
      pane.boxed.add(e);
      if (row) e.setAttribute('data-ct-row', '');
      if (wide && !box) {
        e.setAttribute('data-ct-wide', '');
        if (!e.parentElement.closest('[data-ct-column]')) e.setAttribute('data-ct-column', '');
      } else if (box) e.setAttribute('data-ct-box', '');
    }
  }

  // Both side panels stay hidden unless you open one. The site also opens them by
  // itself, on load or when browser zoom makes a pane wider; those are closed again.
  const PANEL = /side ?(bar|panel)/i;
  const openPanels = (doc) => [...doc.querySelectorAll('button')].filter((b) => {
    const t = b.getAttribute('aria-label') || b.title || '';
    if (!PANEL.test(t) || !visible(b)) return false;
    return /^(hide|close|collapse)\b/i.test(t)
      || (!/^(show|open|expand)\b/i.test(t)
        && (b.getAttribute('aria-expanded') === 'true' || b.getAttribute('aria-pressed') === 'true'));
  });
  const panelName = (b) => (/side ?bar/i.test(b.getAttribute('aria-label') || b.title) ? 'bar' : 'panel');
  function keepPanels(frame, doc, id) {
    const pane = panes.get(id);
    Object.assign(pane, { wanted: new Set(), acted: -Infinity, pressed: -Infinity,
      width: frame.clientWidth, resized: -Infinity, closes: [], home: null, path: '' });
    const acted = () => { pane.acted = performance.now(); };
    doc.addEventListener('pointerdown', (e) => {
      if (e.target.closest?.(EDITABLE)) return; // typing never means "open a panel"
      acted();
      const b = e.target.closest?.('button');
      if (b && PANEL.test(b.getAttribute('aria-label') || b.title || '')) pane.pressed = pane.acted;
    }, true);
    doc.addEventListener('keydown', (e) => {
      const zoom = /^(Equal|Minus|Digit0|Numpad.*|Control.*|Meta.*)$/.test(e.code);
      if ((e.ctrlKey || e.metaKey) && !zoom) acted();
    }, true);
  }
  function settlePanels(frame, doc, pane) {
    const now = performance.now(), open = openPanels(doc);
    // With no session chosen yet, the left panel is the list you choose from.
    const path = frame.contentWindow.location.pathname, home = !/^\/code\/./.test(path);
    if (pane.home && !home) { pane.wanted.clear(); pane.acted = -Infinity; }
    // On a touch screen the sidebar squeezes a narrow pane: put it away after a pick.
    else if (vv && !home && pane.path && path !== pane.path && frame.clientWidth < 1000) {
      pane.wanted.delete('bar'); pane.acted = pane.pressed = -Infinity;
    }
    pane.home = home; pane.path = path;
    // The site opens panels by itself when a pane gets wider. Do not take a tap that
    // came just before for asking, unless it was on the panel's own button.
    if (frame.clientWidth !== pane.width) { pane.width = frame.clientWidth; pane.resized = now; }
    if (now - pane.acted < 1500 && (now - pane.resized > 1500 || now - pane.pressed < 1500)) { pane.wanted = new Set(open.map(panelName)); return; }
    pane.closes = pane.closes.filter((t) => now - t < 10000);
    for (const b of open) {
      const name = panelName(b);
      if (pane.wanted.has(name) || (home && name === 'bar')) continue;
      if (pane.closes.length >= 6) return; // it keeps coming back: stop fighting the site
      pane.closes.push(now);
      b.click();
    }
  }

  function watch() {
    if (vv) fit();
    for (const [id, pane] of panes) {
      const frame = frames.get(id);
      try {
        const doc = frame.contentDocument;
        if (!doc?.body) continue;
        setState(pane, ...readState(doc, pane));
        pane.name = readName(frame, doc);
        settlePanels(frame, doc, pane);
        tag(frame, doc, pane);
      } catch { /* mid-load or error page */ }
    }
  }

  // Structure and sizes, plus the orb's history with any short status labels it saw.
  // No messages or links.
  function report(fromBar) {
    const pane = panes.get(current().id);
    const frame = frames.get(current().id), doc = frame.contentDocument, win = frame.contentWindow;
    const out = [`pane ${win.innerWidth}x${win.innerHeight} state=${panes.get(current().id).state}`,
      `panes=${panes.size} zoomed=${zoomed} session=${!pane.home} panels kept open=${[...pane.wanted].join(',') || 'none'} closed lately=${pane.closes.length}`,
      ...(vv ? [`window ${innerWidth}x${innerHeight} visible=${Math.round(vv.height)} slid=${Math.round(vv.offsetTop)} tiles slid=${Math.round(stage.scrollTop)} hash=${location.hash === NO_APP}`,
        'keyboard history:', ...sizes] : []),
      'orb history:', ...panes.get(current().id).log];
    const walk = (e, depth) => {
      if (out.length > 1500 || depth > 45 || e.matches('script, style, svg *')) return;
      const c = win.getComputedStyle(e), b = e.getBoundingClientRect();
      const marks = e.getAttributeNames().filter((n) => n.startsWith('data-ct')).join(' ');
      out.push(`${' '.repeat(depth)}${e.localName} ${marks} [${Math.round(b.x)},${Math.round(b.y)} `
        + `${Math.round(b.width)}x${Math.round(b.height)}] p=${c.padding} m=${c.margin} gap=${c.gap} `
        + `mw=${c.maxWidth} mh=${c.minHeight} .${String(e.getAttribute('class') || '').slice(0, 160)}`);
      if (e.matches('nav, aside')) return; // its size only: it lists your sessions
      const kids = [...e.children].filter((k) => k.clientWidth > 1 || k.childElementCount);
      (kids.length > 14 ? kids.slice(-14) : kids).forEach((k) => walk(k, depth + 1));
    };
    for (const b of doc.querySelectorAll('button')) {
      const t = b.getAttribute('aria-label') || b.title || '';
      if (PANEL.test(t) && t.length < 40) out.push(`panel button "${t}" expanded=${b.getAttribute('aria-expanded')} pressed=${b.getAttribute('aria-pressed')} visible=${visible(b)}`);
    }
    for (const img of doc.querySelectorAll('[data-ct-scroll] img')) {
      out.push('picture, from the inside out:');
      for (let e = img, k = 0; k < 9 && e && !e.hasAttribute('data-ct-scroll'); e = e.parentElement, k++) {
        const c = win.getComputedStyle(e), q = e.getBoundingClientRect();
        out.push(`  ${e.localName} ${e.getAttributeNames().filter((n) => n.startsWith('data-ct')).join(' ')} `
          + `${Math.round(q.width)}x${Math.round(q.height)} at ${Math.round(q.x)} ${c.display} ${c.position} `
          + `overflow=${c.overflow} zoom=${c.zoom} fit=${c.objectFit} .${String(e.getAttribute('class') || '').slice(0, 160)}`);
      }
    }
    walk(doc.body, 0);
    const done = (m) => { bar.append(el('span', { padding: '0 8px', color: ACCENT }, m)); };
    (fromBar === true ? window : win).navigator.clipboard.writeText(out.join('\n'))
      .then(() => done('layout copied'), () => done('copy failed'));
  }

  // ---- the orb: red sweep while working, cooling to a cyan breath when it is your turn ----
  const GLOW = 56; // canvas height; the light spills past the strip
  const CELL = 4;  // px of trail per sample
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, lastFrame = 0;
  const newOrb = () => ({ amp: 0, phase: 0, spin: 0.3, speed: 1, tint: 1, amber: 0,
    pulse: 1, time: 0, lastX: undefined, heat: [] });
  const hsv = (h, sat, v) => {
    const f = (n) => {
      const k = (((n + h / 60) % 6) + 6) % 6;
      return Math.round(255 * (v - v * sat * Math.max(0, Math.min(k, 4 - k, 1))));
    };
    return [f(5), f(3), f(1)];
  };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
  const orbX = (o, w) => w / 2 + Math.max(0, w / 2 - 14) * o.amp * Math.sin(o.phase);

  function stepOrb(o, dt, state, w) {
    dt = Math.min(Math.max(dt, 0), 0.25);
    o.time += dt;
    const ease = (tau) => 1 - Math.exp(-dt / tau);
    const working = state === 'work';
    if (working) {
      if (o.amp < 1) { // launch straight into a full sweep from where it is
        const at = o.amp * Math.sin(o.phase), v = o.amp * Math.cos(o.phase);
        const dir = Math.abs(v) > 0.05 ? Math.sign(v) : at <= 0 ? 1 : -1;
        const angle = Math.asin(Math.max(-1, Math.min(1, at)));
        o.phase = dir > 0 ? angle : Math.PI - angle;
        o.amp = 1;
      }
      o.spin += (1 - o.spin) * ease(0.2);
      o.tint -= o.tint * ease(0.15);
    } else {
      o.amp -= o.amp * ease(0.9);
      if (o.amp < 0.002) o.amp = 0;
      o.spin = 0.3 + 0.7 * o.amp;
      o.tint = Math.max(o.tint, 1 - o.amp);
    }
    o.amber += ((state === 'ask' ? 1 : 0) - o.amber) * ease(0.3);
    const resting = !working && o.amp < 0.03;
    o.pulse += ((resting ? 1 : 0) - o.pulse) * ease(resting ? 0.6 : 0.12);
    const phase = o.phase + ((dt * 2 * Math.PI) / 2.4) * o.spin * o.speed;
    const edge = (p) => Math.floor(p / Math.PI - 0.5);
    if (working && edge(o.phase) !== edge(phase))
      o.speed = Math.min(1.3, Math.max(0.7, o.speed * (1 + 0.05 * (2 * Math.random() - 1))));
    o.phase = phase % (2 * Math.PI);

    const n = Math.max(2, Math.ceil(w / CELL) + 1);
    if (o.heat.length !== n) { o.heat = new Array(n).fill(0); o.lastX = undefined; }
    const fade = Math.exp(-dt / 0.35);
    for (let i = 0; i < n; i++) o.heat[i] *= fade;
    const x = orbX(o, w), from = o.lastX ?? x;
    const a = Math.floor(Math.min(from, x) / CELL), b = Math.ceil(Math.max(from, x) / CELL);
    for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) {
      // Fade across the step too, so the trail stays smooth at any frame rate.
      const t = x === from ? 1 : Math.max(0, Math.min(1, (i * CELL - from) / (x - from)));
      o.heat[i] = Math.max(o.heat[i], Math.exp((-dt * (1 - t)) / 0.35));
    }
    o.lastX = x;
  }

  const orbHue = (o) => {
    const cool = 360 - 175 * o.tint;
    return cool + (40 - cool) * o.amber; // amber: Claude is asking you something
  };
  const breathOf = (o) => 0.5 - 0.5 * Math.cos((2 * Math.PI * o.time) / (2.6 - 1.4 * o.amber));

  function drawOrb(o, canvas, w) {
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(w * dpr), H = Math.round(GLOW * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const g = canvas.getContext('2d');
    if (!g || !W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, GLOW);
    g.globalCompositeOperation = 'lighter';
    const y = GLOW / 2, x = calm.matches ? w / 2 : orbX(o, w);
    const hue = orbHue(o), hot = hsv(hue, 1, 1), warm = hsv(hue + 20, 0.55, 1);
    const breath = calm.matches ? 1 : breathOf(o);
    const bright = 1 - o.pulse * 0.5 * (1 - breath);
    const size = 1 + o.pulse * (0.35 * breath - 0.2);

    // The unlit track, fading out at the ends.
    const track = g.createLinearGradient(0, 0, w, 0);
    track.addColorStop(0, rgba(hot, 0)); track.addColorStop(0.06, rgba(hot, 0.22));
    track.addColorStop(0.94, rgba(hot, 0.22)); track.addColorStop(1, rgba(hot, 0));
    g.fillStyle = track; g.fillRect(0, y - 0.5, w, 1);

    // The trail: one tapering ribbon, layered from wide and faint to thin and bright.
    if (!calm.matches && o.pulse < 0.98) {
      const n = o.heat.length, fill = g.createLinearGradient(0, 0, (n - 1) * CELL, 0);
      const stops = 48;
      for (let k = 0; k <= stops; k++) {
        const heat = o.heat[Math.round((k / stops) * (n - 1))] * (1 - o.pulse);
        fill.addColorStop(k / stops, rgba(hot, heat * heat));
      }
      g.fillStyle = fill;
      for (const [half, alpha] of [[13, 0.05], [8, 0.09], [4.5, 0.18], [2.2, 0.5], [1, 0.9]]) {
        g.globalAlpha = alpha;
        g.beginPath(); g.moveTo(0, y);
        for (let i = 0; i < n; i++) g.lineTo(i * CELL, y - half * o.heat[i]);
        for (let i = n - 1; i >= 0; i--) g.lineTo(i * CELL, y + half * o.heat[i]);
        g.closePath(); g.fill();
      }
      g.globalAlpha = 1;
    }

    // The light: aura, bloom, a thin lens streak, then the white-hot core.
    const light = (rx, ry, color, alpha, inner = 0) => {
      g.save(); g.translate(x, y); g.scale(rx, ry);
      const q = g.createRadialGradient(0, 0, inner, 0, 0, 1);
      for (const [at, k] of [[0, 1], [0.2, 0.74], [0.4, 0.4], [0.6, 0.16], [0.8, 0.04], [1, 0]])
        q.addColorStop(at, rgba(color, alpha * k));
      g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore();
    };
    light(130 * size, 27, hot, 0.3 * bright);
    light(56 * size, 17, hot, 0.55 * bright);
    light(210 * size, 1.8, warm, 0.6 * bright);
    light(24 * size, 7, hot, 1 * bright);
    light(16 * size, 4.5, warm, 1 * bright);
    light(10 * size, 3, [255, 255, 255], 0.95 * bright, 0.2);
  }

  function animate(now) {
    raf = requestAnimationFrame(animate);
    const dt = (now - lastFrame) / 1000; lastFrame = now;
    for (const pane of panes.values()) {
      const w = parseFloat(pane.canvas.style.width) || 0;
      stepOrb(pane.orb, dt, pane.state, w);
      if (ORB && pane.canvas.style.visibility !== 'hidden') drawOrb(pane.orb, pane.canvas, w);
      if (pane.dot) {
        const c = hsv(orbHue(pane.orb), 1, 1);
        const k = pane.state === 'work' || calm.matches ? 1 : 0.45 + 0.55 * breathOf(pane.orb);
        pane.dot.style.background = rgba(c, k);
        pane.dot.style.boxShadow = `0 0 ${Math.round(8 * k)}px ${rgba(c, k)}`;
      }
    }
  }

  function show() {
    if (root || leaveBanner()) return;
    openTiles();
  }
  function openTiles() {
    root = el('div', { position: 'fixed', inset: '0', zIndex: '2147483647', display: 'flex',
      flexDirection: 'column', background: '#111', font: `12px ${FONT}` });
    root.id = 'claude-tiles';
    bar = el('div', { display: 'flex', height: BAR + 'px', flexShrink: '0', overflowX: 'auto',
      background: '#1c1c1c', color: '#bbb', alignItems: 'center' });
    stage = el('div', { position: 'relative', flex: '1', overflow: 'hidden' });
    // The orb's glow hangs past the bottom, and Safari would scroll the panes up by that
    // much to show the cursor. 'clip' cannot scroll; older browsers get put back.
    stage.style.overflow = 'clip';
    stage.addEventListener('scroll', () => { stage.scrollTop = stage.scrollLeft = 0; });
    root.append(bar, stage);
    document.documentElement.append(root);
    if (launcher) launcher.style.display = 'none';
    const here = location.pathname.startsWith('/code') ? location.pathname : HOME;
    tree = load() || leaf(here);
    focused = leaves()[0].id;
    render();
    addEventListener('resize', layout);
    if (vv) {
      lock(); fit();
      for (const t of ['resize', 'scroll']) vv.addEventListener(t, onView);
    }
    timer = setInterval(poll, 2000);
    watcher = setInterval(watch, 500);
    lastFrame = performance.now(); raf = requestAnimationFrame(animate);
  }
  function hide() {
    if (!root) return;
    save(); clearInterval(timer); clearInterval(watcher); cancelAnimationFrame(raf); removeEventListener('resize', layout);
    if (vv) for (const t of ['resize', 'scroll']) vv.removeEventListener(t, onView);
    clearTimeout(fitTimer); fitTimer = 0; typing = 0; fitH = 0; guessUntil = 0; unlock?.();
    root.remove(); root = null; frames.clear(); panes.clear(); dividers = []; zoomed = false; last = '';
    if (launcher) launcher.style.display = '';
  }

  function addLauncher() {
    if (launcher?.isConnected) return;
    launcher = el('button', { position: 'fixed', right: '0', top: '45%', zIndex: '2147483646',
      font: `12px ${FONT}`, color: '#bbb', background: '#1c1c1c', border: '1px solid #444',
      padding: touch ? '10px 8px' : '4px 6px', cursor: 'pointer',
      display: root ? 'none' : '' }, '[tiles]');
    launcher.addEventListener('click', show);
    document.documentElement.append(launcher);
  }

  document.addEventListener('keydown', onKey, true);
  addLauncher();
  setInterval(addLauncher, 3000); // the site may replace the page's nodes
  let resume = false;
  try { resume = !!sessionStorage.getItem(OPEN_KEY); sessionStorage.removeItem(OPEN_KEY); } catch { /* private mode */ }
  if (resume) openTiles(); // even if the site dropped the ending, so this cannot loop
  else if (location.hash === '#tiles') show();
})();
