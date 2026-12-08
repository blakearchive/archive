// lib.js: helpers shared by the nine DAO check scripts (1A ... 3C).
// Put before each check with: node a11ycheck.js --lib lib.js --file 1A.js ...
// It uses the helpers of a11ycheck.js (press, ax, axFind, focusInfo,
// describeEl, focusVisible, tabWalk, setViewport).

const __steps = [];
const __notes = [];
/** One scored step: what was done, what a keyboard user needs, what happened, and whether that is enough. */
const step = (doing, expect, got, pass, detail) => {
  const s = { do: doing, expect, got: typeof got === 'string' ? got : JSON.stringify(got), pass: !!pass };
  if (detail !== undefined) s.detail = detail;
  __steps.push(s);
  return !!pass;
};
/** Something seen on the way that is not scored. */
const note = (what, detail) => __notes.push(detail === undefined ? what : { what, detail });
const finishPoint = (point, extra) => Object.assign({
  point,
  page: location.pathname + location.search,
  window: innerWidth + 'x' + innerHeight,
  steps: __steps,
  pass: __steps.length > 0 && __steps.every(s => s.pass),
  notes: __notes
}, extra || {});

const settle = async (ms = 400) => { await sleep(ms); await new Promise(r => requestAnimationFrame(() => r())); };
const active = () => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return (a && a !== document.body && a !== document.documentElement) ? a : null; };

/** A short label for an element: what a report reader can recognise. */
const label = el => {
  if (!el) return '(nothing: focus on <body>)';
  const d = describeEl(el);
  const cls = (el.getAttribute('class') || '').split(/\s+/).filter(c => c && !/^ng-/.test(c)).slice(0, 3).join('.');
  return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls : '') + (d.text ? ' "' + d.text.slice(0, 45) + '"' : '');
};
/** The accessibility tree's view, as one line. */
const axLine = a => {
  if (!a) return 'no accessibility node';
  if (a.ignored) return 'ignored by the accessibility tree (' + (a.ignoredReasons || []).join(', ') + ')';
  const st = Object.assign({}, a.states);
  delete st.focused; delete st.settable;
  return 'role ' + a.role + ', name ' + JSON.stringify((a.name || '').trim()) + (Object.keys(st).length ? ', ' + Object.entries(st).map(([k, v]) => k + '=' + JSON.stringify(v)).join(' ') : '');
};
/** A stop of a Tab walk, as one line. */
const stopLine = s => {
  if (s.none) return '#' + s.i + ' focus left the page (on <body>)';
  if (s.returned) return '#' + s.i + ' focus came back to where the walk started';
  if (s.stuck) return '#' + s.i + ' focus did not move';
  const v = s.visible ? 'shown' : 'NOT SHOWN (' + (s.why || 'outside the window') + ')';
  const f = s.fv ? (s.fv.visible ? '; focus indicator: yes (' + (s.fv.by || []).join('+') + ')' : '; focus indicator: NO' + (s.fv.why ? ' (' + s.fv.why + ')' : '') + (s.fv.reliable === false ? ' (pixels unreliable, styles used)' : '')) : '';
  return '#' + s.i + ' ' + s.tag + (s.cls ? '.' + s.cls.split(/\s+/).filter(c => !/^ng-/.test(c)).slice(0, 3).join('.') : '') + ' "' + (s.text || '').slice(0, 40) + '"; ' + (s.ax ? axLine({ role: s.ax.role, name: s.ax.name, states: s.ax.states || {} }) : '') + '; ' + v + f;
};

/** Is element b after element a on screen, reading left to right, then down? (page boxes) */
const sameLine = (a, b) => { const ov = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return ov > 0.4 * Math.min(a.h, b.h); };
const readsBefore = (a, b) => sameLine(a, b) ? a.x <= b.x + 2 : a.y < b.y;
/** The pairs of consecutive stops (records with pageBox) that go against screen order. */
const orderBreaks = recs => {
  const out = [];
  for (let k = 1; k < recs.length; k++) {
    const a = recs[k - 1], b = recs[k];
    if (!a.pageBox || !b.pageBox || !a.visible || !b.visible) continue;
    if (!readsBefore(a.pageBox, b.pageBox)) out.push('#' + a.i + ' "' + (a.text || a.tag).slice(0, 30) + '" (' + a.pageBox.x + ',' + a.pageBox.y + ') then #' + b.i + ' "' + (b.text || b.tag).slice(0, 30) + '" (' + b.pageBox.x + ',' + b.pageBox.y + ')');
  }
  return out;
};

/**
 * Reading order of a set of elements as they are laid out on screen, established from their boxes.
 * Columns are groups of boxes that overlap horizontally (a box joins a column when it overlaps
 * any box already in it). When the boxes form more than one column and the container lays its
 * content out in CSS columns (computed column-count > 1), the order is down the first column,
 * then down the next (how a column layout is read). Otherwise it is left to right, then down.
 * Returns { order: [elements], layout: 'columns' | 'rows', columns: [{x, n}] , columnCount }.
 */
const readingOrder = (els, container) => {
  const items = els.map(el => ({ el, b: describeEl(el).pageBox })).filter(x => x.b && x.b.w > 0 && x.b.h > 0);
  const cols = [];
  for (const it of items.slice().sort((a, b) => a.b.x - b.b.x)) {
    const c = cols.find(c => c.some(o => Math.min(o.b.x + o.b.w, it.b.x + it.b.w) - Math.max(o.b.x, it.b.x) > 0));
    if (c) c.push(it); else cols.push([it]);
  }
  cols.sort((a, b) => Math.min(...a.map(o => o.b.x)) - Math.min(...b.map(o => o.b.x)));
  const cc = container ? getComputedStyle(container).columnCount : 'auto';
  const multi = cols.length > 1 && cc !== 'auto' && Number(cc) > 1;
  let order;
  if (multi) order = cols.flatMap(c => c.slice().sort((a, b) => a.b.y - b.b.y)).map(x => x.el);
  else order = items.slice().sort((a, b) => readsBefore(a.b, b.b) ? (readsBefore(b.b, a.b) ? 0 : -1) : 1).map(x => x.el);
  return { order, layout: multi ? 'columns' : 'rows', columnCount: cc, columns: cols.map(c => ({ x: Math.min(...c.map(o => o.b.x)), n: c.length })) };
};
/** The pairs of consecutive visited elements that go against an expected order (a list of elements). */
const orderBreaksBy = (visited, expected) => {
  const out = [];
  for (let k = 1; k < visited.length; k++) {
    const a = expected.indexOf(visited[k - 1]), b = expected.indexOf(visited[k]);
    if (a >= 0 && b >= 0 && b < a) out.push('"' + (visited[k - 1].innerText || '').trim().slice(0, 30) + '" (place ' + (a + 1) + ') then "' + (visited[k].innerText || '').trim().slice(0, 30) + '" (place ' + (b + 1) + ')');
  }
  return out;
};

/**
 * A keyboard step for something a check also reaches another way (a scripted click or a
 * scripted focus) when the keyboard cannot. The keyboard step is recorded, failed when the
 * keyboard did not do it; the check then goes on from the scripted state.
 */
const keyStep = (doing, ok, got, detail) => step(doing, 'done with the keyboard alone (Tab / Shift+Tab, Enter or Space, arrow keys)', got || (ok ? 'done with the keyboard' : 'NOT possible with the keyboard; the check went on from a scripted click or focus'), ok, detail);

/**
 * Press Tab (or Shift+Tab) until test(element) is true, at most max times.
 * Returns { el, count, trail } (el null when not reached; trail: one line per stop).
 */
const tabUntil = async (test, opts) => {
  const o = Object.assign({ max: 30, shift: false }, opts || {});
  const trail = [];
  let first = null;
  for (let i = 1; i <= o.max; i++) {
    await press('Tab', { shift: o.shift });
    const el = active();
    if (!el) { trail.push('#' + i + ' (focus on <body>)'); return { el: null, count: i, trail, ended: 'left the page' }; }
    if (first === el) { trail.push('#' + i + ' back to the first stop'); return { el: null, count: i, trail, ended: 'went round' }; }
    if (!first) first = el;
    trail.push('#' + i + ' ' + label(el));
    if (test(el)) return { el, count: i, trail };
  }
  return { el: null, count: o.max, trail, ended: 'max presses' };
};

/** Records for Tab stops, with the accessibility tree's view and (optionally) the focus indicator. */
const walk = async (opts) => {
  const w = await tabWalk(opts);
  return w;
};

/** The dialogs on screen now, found by role in the accessibility tree. */
const openDialogs = async () => {
  const found = [...await axFind('dialog'), ...await axFind('alertdialog')];
  return found.filter(el => { const d = describeEl(el); return d && d.shown; });
};
/** Something that looks like a pop-up appeared (for reporting what is there when no dialog role is): Bootstrap's modal classes, as the old site used. */
const modalLookalikes = () => $$('.modal, .modal-dialog, .modal-content').filter(el => describeEl(el).shown).map(label);
