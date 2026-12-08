#!/usr/bin/env node
// shotcheck: a copy of a11ycheck.js (below) with a real mouse added, for the
// screenshot sets of suites/shots. Same options, same limits (it shares
// a11ycheck's lock directory and log in the work folder, so the "two page
// checks at a time" count includes it). What it adds:
//   await mouseMove(x, y)
//       Input.dispatchMouseEvent mouseMoved to that window point (CSS px).
//   await mouseClick(elementOrSelector, {at})
//       A real left click the way a mouse makes it: mouseMoved to the centre of
//       the element's box (or to at = {x, y} in window coordinates), then
//       mousePressed and mouseReleased there (clickCount 1). So pointer
//       events, mousedown focus (no :focus-visible for a mouse), :hover and
//       :active happen as for a person. The element is NOT scrolled into view
//       first (a person scrolls; do that yourself). Throws when the point is
//       outside the window. Returns { x, y, hit } where hit describes what
//       elementFromPoint found there (so a click that lands on something drawn
//       over the element is seen).
//   await mouseAway()
//       Moves the pointer off the page (mouseMoved to x = -1, y = -1): the
//       page gets mouseleave/mouseout, :hover ends, nothing is under it.
// Everything below is a11ycheck's own header.
//
// a11ycheck: pagecheck.js with keyboard and accessibility helpers.
//
// It loads a page of the frontend in headless Chrome (a throwaway profile,
// nothing shared with anyone's browser), runs some JavaScript in it, and
// prints what happened as JSON: the value your code returned, the final
// address, console errors, uncaught exceptions and failed requests. Everything
// pagecheck.js does it does the same way (same options, same helpers, same
// limits on load: see "Going easy on the real sites" below); on top of that
// your code can press real keys and read the browser's accessibility tree.
//
//   node a11ycheck.js --base http://127.0.0.1:8020 --url '/' \
//        --eval 'await press("Tab"); return { focus: focusInfo(), ax: await ax(document.activeElement) }'
//
// Options
//   --base <origin>      default http://127.0.0.1:8020 (BLAKE_PORT; see settings.js);
//                        only 127.0.0.1 or localhost is accepted
//   --url <path>         page to open (default /)
//   --eval <js>          body of an async function run in the page; "return" a JSON-able value
//   --file <path>        the same, read from a file (use this for anything long)
//   --lib <path>         (a11ycheck only) code put before the --file/--eval code, in the
//                        same function: helpers shared by several check files
//   --wait <ms>          pause after the page has loaded, before your code (default 1500)
//   --shot <file.png>    save a screenshot after your code has run (view it with the Read tool)
//   --width/--height     window size (default 1400 x 900)
//   --warnings           also list console warnings
//   --timeout <ms>       give up after this long (default 60000; keyboard walks need more)
//
// Helpers available to your code (the first six are pagecheck's):
//   sleep(ms)                      wait
//   waitFor(selector | fn, ms?)    wait until the element exists / fn() is truthy (default 8000 ms); returns it
//   $(sel), $$(sel)                querySelector, querySelectorAll as an array
//   text(sel)                      innerText of the first match, or null
//   click(sel | element)           click it (throws if there is nothing to click)
//   visible(sel | element)         true if it takes up space on the page
//
// Keyboard and accessibility helpers (new in a11ycheck):
//   await press(key, {shift, ctrl, alt, meta})
//       A real key press made by the browser (DevTools Input.dispatchKeyEvent),
//       the same events a person's keyboard produces: keyDown of each modifier,
//       keyDown of the key (for a key that types a character the keyDown carries
//       the text, from which Chrome makes the keypress/char event), keyUp, then
//       keyUp of the modifiers; with key, code, windowsVirtualKeyCode and
//       modifiers set. So Tab and Shift+Tab move focus as the browser does it,
//       Enter and Space activate native buttons and links, Escape and the
//       arrows reach the page's own key handlers. Keys: Tab, Enter, Space (or
//       " "), Escape, ArrowUp/Down/Left/Right, Home, End, PageUp, PageDown,
//       Backspace, Delete, Shift/Control/Alt/Meta, a-z, A-Z, 0-9, "+" (sent
//       as Shift+=), "-". Resolves
//       after the key's events and two animation frames.
//       Not done: macOS editing commands (Chrome on a Mac moves a text caret
//       with arrows through "commands" this does not send), IME input.
//   await type(text)
//       press() for each letter, digit and space; any other character is put
//       in with Input.insertText (an "input" event, no key events).
//   await ax(elementOrSelector)
//       What the browser's accessibility tree says about that element
//       (Accessibility.getPartialAXTree for that DOM node): { role, name,
//       nameFrom, description, value, ignored, ignoredReasons, and the states
//       that apply: expanded, pressed, checked, selected, disabled, focusable,
//       focused, modal, haspopup, level, required, readonly, invalid,
//       multiline, labelledby, describedby, controls } . A state that the tree
//       does not give for that node is left out (so "expanded" absent means the
//       tree reports no expanded/collapsed state at all). null when there is
//       no such element.
//   await axTree(rootSelector?, {max})
//       The non-ignored accessibility nodes under that element (whole page
//       without one), depth first: { nodes: [{ depth, role, name, focusable,
//       states }], truncated }; nodes that are only generic containers with no
//       name are left out (their children are kept, one level up); at most
//       max nodes (default 400).
//   await axFind(role, {name, root})
//       The elements whose accessibility node has that role (and that
//       accessible name, if given), under root (whole page by default), not
//       counting ignored nodes (Accessibility.queryAXTree). For finding, say,
//       an open dialog by what it is rather than by how it is written.
//   focusInfo()
//       The element that has focus now: { tag, id, cls, text, href, role,
//       tabindex, box {x,y,w,h} (viewport coordinates), pageBox (page
//       coordinates, but window coordinates for what is fixed to the window,
//       flagged fixed: for comparing screen order across scrolling), boxFrom, shown, why
//       (why it is not shown), inViewport, covered (what is drawn over its
//       centre, if anything else), visible (= shown and in the window), path }.
//       "shown" is false when it has no size, is display:none, visibility
//       hidden, has an ancestor with opacity 0, is clipped away by an ancestor
//       with overflow hidden, or is clipped to nothing (the sr-only pattern),
//       and also when nothing of it is drawn: no image, field, background,
//       border or shadow of its own and no visible text or child (a link whose
//       only content is at opacity 0 is not shown). The box of an inline
//       element that wraps blocks is that of its content (boxFrom: 'descendants').
//       Not judged: colour contrast, and whether something drawn over it hides
//       it completely (covered names what is drawn over its centre only).
//       { none: true } when focus is on <body> or nowhere.
//   describeEl(elementOrSelector)
//       The same description for any element (null when there is none).
//   await focusVisible()
//       Whether the focused element is drawn differently because it has
//       keyboard focus, measured two ways:
//        (a) styles: outline, box-shadow, borders, background, colour, text
//            decoration, opacity, transform and filter of the element and of
//            its three nearest ancestors (which may react through
//            :focus-within) with focus and without;
//        (b) pixels: a screenshot clip of its box plus 10 px all round with
//            focus and without.
//       To get the "without" state the element is blurred (blur/focusout
//       events fire) and then focused again with element.focus(); whether that
//       gave back :focus-visible is reported (restored). While it measures,
//       running animations other than CSS transitions are paused (the home
//       page's drifting columns) and resumed after, and any the page starts
//       again when focus leaves (the home page does, on focusout) are paused
//       as well and left to the page's own focus handler when focus comes
//       back; transitions are waited for.
//       Two "without" screenshots are taken 300 ms apart: if they differ, the
//       region is changing by itself and the pixel comparison is reported as
//       unreliable (screenshotReliable: false) and not used for the verdict.
//       Returns { visible, by: [...which ways saw a change], styleChanges:
//       [{el, prop, focused, unfocused}], pixels: {changed, count, bbox},
//       screenshotReliable, caretOnly, focusVisibleMatched, restored, element }.
//       visible is: false when the element is not shown or not in the window;
//       otherwise the pixel verdict when the pixels are reliable, else the
//       style verdict. A text field whose only pixel change is a strip at most
//       3 px wide (the caret) is reported caretOnly and visible: false.
//   await focusShot(file)
//       Saves a screenshot clipped around the focused element (20 px margin)
//       to that file (relative to the current directory). Returns the clip.
//   await tabWalk({max = 40, shift = false, stopAt, fv = true})
//       Presses Tab (Shift+Tab with shift) up to max times. One record per
//       stop: { i, ...focusInfo(), ax: {role, name, states}, fv: focusVisible()
//       summary }. Stops early when focus comes back to the element it started
//       on, leaves the document (no element focused / document loses focus),
//       stays where it is, or matches stopAt (a selector or a function of the
//       element). Returns { stops, ended: 'max' | 'returned' | 'left' | 'stuck' | 'stopAt' },
//       and, not serialised, .elements: the focused elements stop by stop.
//   await setViewport(width, height)
//       Changes the window size (Emulation.setDeviceMetricsOverride) without
//       loading the page again.
//   await __call('shot', {clip: {x, y, width, height}}) -> {id, w, h}
//   await __call('diff', {a: id, b: id}) -> {changed, count, bbox}
//       The pixel comparison focusVisible uses, for any region (page
//       coordinates); a pixel counts as changed when a colour channel differs
//       by more than 24, and a region as changed from 6 such pixels.
//
// What it cannot measure: colour contrast of an indicator (only that
// something changed), what a screen reader actually says (the accessibility
// tree is what it reads from, not its speech), macOS text-editing keys, and
// anything in another window or tab (True Size, Enlargement and the image
// file open new windows, which are not followed).
//
// Exit code: 0 when the page ran, 1 when a11ycheck itself failed. Console
// errors do not change the exit code: read them in the output.
//
// Going easy on the real sites (built in; nothing to do, but do not work around it):
//   - Only the local server is loaded (--base http://127.0.0.1:<port> or
//     http://localhost:<port>: test/browser/server.js), which answers the
//     site's data requests from saved answers. Any other base is refused.
//   - Chrome is started so that nothing it asks for leaves this machine: every
//     address other than 127.0.0.1 or localhost goes to a proxy that does not
//     exist, and no other host name is looked up (settings.js,
//     CHROME_LOCAL_ONLY_FLAGS). What the page asked for outside this machine
//     is listed under "blockedRequests" with "(outside this machine: not
//     loaded)", and is not counted as a failed request or a console error.
//   - At most two page checks run on this machine at a time, a few seconds
//     apart, counted together with pagecheck.js and shotcheck.js (same lock
//     directory and log, in the work folder). A check that has to wait says so
//     in "waitedMs"; the --timeout clock starts when the page check itself
//     starts.
//   - Requests to Google Analytics are not sent (automated visits should not be
//     counted). They are listed under "blockedRequests"; what the page asked
//     analytics to record is still in window.ga.q.

const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const settings = require('../settings');
settings.requireNode22('a11ycheck');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const key = a.slice(2);
  const next = process.argv[i + 1];
  if (next === undefined || next.startsWith('--')) args[key] = true; else { args[key] = next; i++; }
}

// Only the local server is loaded; it keeps the site's data on disk.
const base = settings.localBaseOrExit(typeof args.base === 'string' ? args.base : undefined);
const url = new URL(args.url || '/', base).href;
if (!settings.isLocalUrl(url)) {
  console.log(JSON.stringify({ error: 'The page tools load only the local server, not ' + url }, null, 2));
  process.exit(1);
}
const wait = Number(args.wait || 1500);
const timeout = Number(args.timeout || 60000);
const width = Number(args.width || 1400);
const height = Number(args.height || 900);
const userCode = (typeof args.lib === 'string' ? fs.readFileSync(args.lib, 'utf8') + '\n' : '') +
  (args.file ? fs.readFileSync(args.file, 'utf8') : (args.eval || 'return document.title'));

const CHROME = settings.chromePath();
const profile = settings.newProfileDir();

const prelude = `
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const text = s => { const e = $(s); return e ? e.innerText : null; };
  const waitFor = async (test, ms = 8000) => {
    const t0 = Date.now();
    for (;;) {
      const v = typeof test === 'string' ? document.querySelector(test) : test();
      if (v) return v;
      if (Date.now() - t0 > ms) throw new Error('waitFor timed out: ' + test);
      await sleep(100);
    }
  };
  const click = s => { const e = typeof s === 'string' ? $(s) : s; if (!e) throw new Error('nothing to click: ' + s); e.click(); };
  const visible = s => { const e = typeof s === 'string' ? $(s) : s; if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
` + A11Y_PRELUDE();

// ---------------------------------------------------------------------------
// The page side of the keyboard and accessibility helpers. The page asks the
// tool (which speaks to Chrome) through a binding, window.__a11yBridge, and
// gets its answer back through window.__a11yDone.
// ---------------------------------------------------------------------------
function A11Y_PRELUDE() {
  return `
  if (!window.__a11y) {
    window.__a11y = { seq: 0, calls: new Map(), els: [] };
    window.__a11yDone = (id, ok, json) => {
      const c = window.__a11y.calls.get(id);
      if (!c) return;
      window.__a11y.calls.delete(id);
      const v = json === undefined ? undefined : JSON.parse(json);
      ok ? c.res(v) : c.rej(new Error(v));
    };
  }
  const __call = (op, a) => new Promise((res, rej) => {
    const id = ++window.__a11y.seq;
    window.__a11y.calls.set(id, { res, rej });
    window.__a11yBridge(JSON.stringify({ id, op, args: a || {} }));
  });
  const __el = x => (typeof x === 'string' ? document.querySelector(x) : x) || null;
  const __ref = el => { window.__a11y.els.push(el); return window.__a11y.els.length - 1; };
  const __frames = () => new Promise(r => { let done = false; const t = setTimeout(() => { if (!done) { done = true; r(); } }, 100); requestAnimationFrame(() => requestAnimationFrame(() => { if (!done) { done = true; clearTimeout(t); r(); } })); });

  const press = async (key, mods) => { await __call('key', { key, mods: mods || {} }); await __frames(); };
  const type = async (str) => {
    for (const ch of String(str)) {
      if (/^[a-zA-Z0-9 ]$/.test(ch)) await __call('key', { key: ch, mods: {} });
      else await __call('insertText', { text: ch });
    }
    await __frames();
  };
  const ax = async (x) => { const el = __el(x); if (!el) return null; return __call('ax', { ref: __ref(el) }); };
  const axTree = async (rootSel, opts) => {
    const el = rootSel ? __el(rootSel) : null;
    if (rootSel && !el) return null;
    return __call('axTree', { ref: el ? __ref(el) : null, max: (opts && opts.max) || 400 });
  };
  const axFind = async (role, opts) => {
    const o = opts || {};
    const root = o.root ? __el(o.root) : null;
    if (o.root && !root) return [];
    const refs = await __call('axFind', { role, name: o.name || null, ref: root ? __ref(root) : null });
    return refs.map(i => window.__a11y.els[i]).filter(Boolean);
  };
  const mouseMove = async (x, y) => { await __call('mouse', { type: 'mouseMoved', x, y }); await __frames(); };
  const mouseAway = async () => { await __call('mouse', { type: 'mouseMoved', x: -1, y: -1 }); await __frames(); };
  const mouseClick = async (x, opts) => {
    const o = opts || {};
    let px, py;
    if (o.at) { px = o.at.x; py = o.at.y; }
    else {
      const el = __el(x);
      if (!el) throw new Error('mouseClick: nothing to click: ' + x);
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) throw new Error('mouseClick: element has no size: ' + __cssPath(el));
      px = Math.round(r.left + r.width / 2); py = Math.round(r.top + r.height / 2);
    }
    if (px < 0 || py < 0 || px >= innerWidth || py >= innerHeight) throw new Error('mouseClick: point ' + px + ',' + py + ' is outside the window ' + innerWidth + 'x' + innerHeight);
    const top = document.elementFromPoint(px, py);
    await __call('mouse', { type: 'mouseMoved', x: px, y: py });
    await __frames();
    await __call('mouse', { type: 'mousePressed', x: px, y: py, button: 'left', buttons: 1, clickCount: 1 });
    await __call('mouse', { type: 'mouseReleased', x: px, y: py, button: 'left', buttons: 0, clickCount: 1 });
    await __frames();
    return { x: px, y: py, hit: top ? __cssPath(top) : null };
  };
  const setViewport = async (w, h) => { await __call('viewport', { width: w, height: h }); await sleep(300); await __frames(); };

  const __deepActive = () => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  const __cssPath = el => {
    const parts = [];
    for (let e = el, n = 0; e && e.nodeType === 1 && n < 4; e = e.parentElement, n++) {
      let p = e.tagName.toLowerCase();
      if (e.id) { p += '#' + e.id; parts.unshift(p); break; }
      const cls = [...e.classList].filter(c => !/^ng-/.test(c)).slice(0, 3);
      if (cls.length) p += '.' + cls.join('.');
      parts.unshift(p);
    }
    return parts.join(' > ');
  };
  const __box = el => {
    let r = el.getBoundingClientRect();
    let from = 'element';
    if (r.width < 1 || r.height < 1) {
      // An inline element around block content can have no box of its own; Chrome draws its focus ring around what is inside.
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      for (const d of el.querySelectorAll('*')) {
        const q = d.getBoundingClientRect();
        if (q.width >= 1 && q.height >= 1) { x1 = Math.min(x1, q.left); y1 = Math.min(y1, q.top); x2 = Math.max(x2, q.right); y2 = Math.max(y2, q.bottom); }
      }
      if (x2 > x1) { r = { left: x1, top: y1, width: x2 - x1, height: y2 - y1, right: x2, bottom: y2 }; from = 'descendants'; }
    }
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), from };
  };
  const __shown = (el, b) => {
    if (!el.isConnected) return { shown: false, why: 'not in the document' };
    if (b.w <= 1 || b.h <= 1) return { shown: false, why: 'no size (' + b.w + 'x' + b.h + ')' };
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.visibility === 'collapse') return { shown: false, why: 'visibility:' + cs.visibility };
    if (cs.clip && /rect\\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\\)/.test(cs.clip)) return { shown: false, why: 'clipped to nothing (clip:' + cs.clip + ')' };
    if (cs.clipPath && /inset\\(50%\\)/.test(cs.clipPath)) return { shown: false, why: 'clip-path:' + cs.clipPath };
    let x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
    let fixed = cs.position === 'fixed';
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const as = getComputedStyle(a);
      if (as.display === 'none') return { shown: false, why: 'ancestor display:none (' + __cssPath(a) + ')' };
      if (Number(as.opacity) === 0) return { shown: false, why: 'ancestor opacity:0 (' + __cssPath(a) + ')' };
      if (!fixed && (as.overflowX !== 'visible' || as.overflowY !== 'visible')) {
        const q = a.getBoundingClientRect();
        if (as.overflowX !== 'visible') { x1 = Math.max(x1, q.left); x2 = Math.min(x2, q.right); }
        if (as.overflowY !== 'visible') { y1 = Math.max(y1, q.top); y2 = Math.min(y2, q.bottom); }
        if (x2 - x1 < 1 || y2 - y1 < 1) return { shown: false, why: 'clipped away by ' + __cssPath(a) + ' (overflow ' + as.overflowX + '/' + as.overflowY + ', ' + Math.round(q.width) + 'x' + Math.round(q.height) + ')' };
      }
      if (as.position === 'fixed') fixed = true;
    }
    if (Number(cs.opacity) === 0) return { shown: false, why: 'opacity:0' };
    const drawn = __draws(el, { n: 0 });
    if (!drawn) return { shown: false, why: 'nothing of it is drawn (no background, border or image of its own, and its content is hidden: ' + __hiddenContent(el) + ')' };
    return { shown: true, visibleBox: { x: Math.round(x1), y: Math.round(y1), w: Math.round(x2 - x1), h: Math.round(y2 - y1) } };
  };
  // Does the element, or something inside it, put anything on the screen?
  const __draws = (el, budget) => {
    if (++budget.n > 400) return true; // too big to tell: assume it does
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    const visibleHere = cs.visibility !== 'hidden' && cs.visibility !== 'collapse';
    if (visibleHere && r.width >= 1 && r.height >= 1) {
      if (/^(IMG|INPUT|SELECT|TEXTAREA|VIDEO|CANVAS|IFRAME|svg|OBJECT|EMBED|PROGRESS|METER)$/.test(el.tagName)) return true;
      if (!__transparent(cs.backgroundColor) || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none') return true;
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) if (parseFloat(cs['border' + side + 'Width']) > 0 && cs['border' + side + 'Style'] !== 'none' && !__transparent(cs['border' + side + 'Color'])) return true;
    }
    if (visibleHere && !__transparent(cs.color)) {
      for (const t of el.childNodes) if (t.nodeType === 3 && t.textContent.trim()) { const range = document.createRange(); range.selectNodeContents(t); const q = range.getBoundingClientRect(); if (q.width >= 1 && q.height >= 1) return true; }
    }
    for (const c of el.children) if (__draws(c, budget)) return true;
    // ::before / ::after content (icons)
    for (const p of ['::before', '::after']) { const ps = getComputedStyle(el, p); if (visibleHere && ps.content && ps.content !== 'none' && ps.content !== 'normal' && (ps.backgroundImage !== 'none' || ps.content.length > 2)) return true; }
    return false;
  };
  const __hiddenContent = el => {
    for (const d of [el, ...el.querySelectorAll('*')].slice(0, 50)) { const cs = getComputedStyle(d); if (Number(cs.opacity) === 0) return 'opacity:0 on ' + __cssPath(d).split(' > ').slice(-2).join(' > '); if (cs.visibility === 'hidden') return 'visibility:hidden on ' + __cssPath(d).split(' > ').slice(-2).join(' > '); }
    return 'empty or transparent';
  };
  const __describe = el => {
    const b = __box(el);
    const s = __shown(el, b);
    const vb = s.visibleBox || b;
    const inViewport = vb.x < innerWidth && vb.y < innerHeight && vb.x + vb.w > 0 && vb.y + vb.h > 0;
    let covered = null;
    if (s.shown && inViewport) {
      const cx = Math.min(Math.max(vb.x + vb.w / 2, 0), innerWidth - 1), cy = Math.min(Math.max(vb.y + vb.h / 2, 0), innerHeight - 1);
      const top = document.elementFromPoint(cx, cy);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) covered = __cssPath(top);
    }
    const t = (el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('title') || el.getAttribute('placeholder') || (el.querySelector && el.querySelector('img[alt]') ? el.querySelector('img[alt]').alt : '') || '').replace(/\\s+/g, ' ').trim().slice(0, 70);
    let fixed = false;
    for (let a = el; a && a.nodeType === 1; a = a.parentElement) { const p = getComputedStyle(a).position; if (p === 'fixed' || p === 'sticky') { fixed = true; break; } }
    return {
      tag: el.tagName.toLowerCase(), id: el.id || undefined, cls: el.getAttribute('class') || undefined, text: t,
      href: el.getAttribute('href') !== null ? el.getAttribute('href') : undefined,
      role: el.getAttribute('role') || undefined, tabindex: el.getAttribute('tabindex') !== null ? el.getAttribute('tabindex') : undefined,
      box: { x: b.x, y: b.y, w: b.w, h: b.h }, boxFrom: b.from !== 'element' ? b.from : undefined,
      // Where it is on the page as drawn at the top of it: page coordinates, except for what is fixed to the window (the banner), which keeps its window position.
      pageBox: { x: b.x + (fixed ? 0 : Math.round(scrollX)), y: b.y + (fixed ? 0 : Math.round(scrollY)), w: b.w, h: b.h }, fixed: fixed || undefined,
      shown: s.shown, why: s.why, inViewport, covered: covered || undefined,
      visible: s.shown && inViewport, path: __cssPath(el)
    };
  };
  const focusInfo = () => {
    const el = __deepActive();
    if (!el || el === document.body || el === document.documentElement) return { none: true, tag: el ? el.tagName.toLowerCase() : null, docHasFocus: document.hasFocus() };
    return __describe(el);
  };
  const describeEl = x => { const el = __el(x); return el ? __describe(el) : null; };

  const __STYLE_PROPS = ['outline-style', 'outline-width', 'outline-color', 'outline-offset', 'box-shadow',
    'border-top-style', 'border-top-width', 'border-top-color', 'border-right-style', 'border-right-width', 'border-right-color',
    'border-bottom-style', 'border-bottom-width', 'border-bottom-color', 'border-left-style', 'border-left-width', 'border-left-color',
    'background-color', 'background-image', 'color', 'text-decoration-line', 'text-decoration-color', 'text-decoration-style', 'opacity', 'transform', 'filter'];
  const __styles = el => {
    const out = [];
    for (let e = el, n = 0; e && e.nodeType === 1 && n < 4; e = e.parentElement, n++) {
      const cs = getComputedStyle(e);
      const o = {};
      for (const p of __STYLE_PROPS) o[p] = cs.getPropertyValue(p);
      out.push({ el: n === 0 ? 'element' : 'ancestor ' + n + ' (' + __cssPath(e).split(' > ').pop() + ')', s: o });
    }
    return out;
  };
  const __transparent = c => /rgba\\([^)]*,\\s*0\\)$/.test(c) || c === 'transparent';
  // Only differences that can be seen: an outline colour does not show without an outline, and so on.
  const __drawnDiffs = (A, B) => {
    const diffs = [];
    for (let i = 0; i < Math.min(A.length, B.length); i++) {
      const a = A[i].s, b = B[i].s, who = A[i].el;
      const add = (prop, x, y) => diffs.push({ el: who, prop, focused: x, unfocused: y });
      const outline = s => (s['outline-style'] === 'none' || parseFloat(s['outline-width']) === 0 || __transparent(s['outline-color'])) ? 'none' : s['outline-style'] + ' ' + s['outline-width'] + ' ' + s['outline-color'] + ' offset ' + s['outline-offset'];
      if (outline(a) !== outline(b)) add('outline', outline(a), outline(b));
      if (a['box-shadow'] !== b['box-shadow']) add('box-shadow', a['box-shadow'], b['box-shadow']);
      for (const side of ['top', 'right', 'bottom', 'left']) {
        const bd = s => (s['border-' + side + '-style'] === 'none' || s['border-' + side + '-style'] === 'hidden' || parseFloat(s['border-' + side + '-width']) === 0) ? 'none' : s['border-' + side + '-style'] + ' ' + s['border-' + side + '-width'] + ' ' + s['border-' + side + '-color'];
        if (bd(a) !== bd(b)) add('border-' + side, bd(a), bd(b));
      }
      const bg = s => (__transparent(s['background-color']) ? 'transparent' : s['background-color']) + (s['background-image'] !== 'none' ? ' ' + s['background-image'].slice(0, 80) : '');
      if (bg(a) !== bg(b)) add('background', bg(a), bg(b));
      if (i === 0 && a.color !== b.color) add('color', a.color, b.color);
      const td = s => s['text-decoration-line'] === 'none' ? 'none' : s['text-decoration-line'] + ' ' + s['text-decoration-style'] + ' ' + s['text-decoration-color'];
      if (i === 0 && td(a) !== td(b)) add('text-decoration', td(a), td(b));
      for (const p of ['opacity', 'transform', 'filter']) if (a[p] !== b[p]) add(p, a[p], b[p]);
    }
    return diffs;
  };
  const __settle = async () => {
    const tr = document.getAnimations().filter(a => typeof CSSTransition !== 'undefined' && a instanceof CSSTransition && a.playState === 'running');
    if (tr.length) await Promise.race([Promise.all(tr.map(a => a.finished.catch(() => {}))), sleep(1500)]);
    await __frames();
  };
  const __pauseAnimations = () => {
    const list = document.getAnimations().filter(a => !(typeof CSSTransition !== 'undefined' && a instanceof CSSTransition) && a.playState === 'running');
    list.forEach(a => { try { a.pause(); } catch (e) {} });
    return () => list.forEach(a => { try { if (a.playState === 'paused') a.play(); } catch (e) {} });
  };
  const __clipFor = (b, margin) => {
    const x1 = Math.max(0, b.x - margin), y1 = Math.max(0, b.y - margin);
    const x2 = Math.min(innerWidth, b.x + b.w + margin), y2 = Math.min(innerHeight, b.y + b.h + margin);
    if (x2 - x1 < 1 || y2 - y1 < 1) return null;
    // Page coordinates, as Page.captureScreenshot wants them.
    return { x: x1 + scrollX, y: y1 + scrollY, width: x2 - x1, height: y2 - y1, vx: x1, vy: y1 };
  };
  const focusVisible = async () => {
    const el = __deepActive();
    if (!el || el === document.body || el === document.documentElement) return { visible: false, why: 'nothing has focus' };
    const info = __describe(el);
    const element = info.path;
    if (!info.shown) return { visible: false, why: 'not shown: ' + info.why, element };
    if (!info.inViewport) return { visible: false, why: 'outside the window', element, box: info.box };
    const resume = __pauseAnimations();
    try {
      await __settle();
      const fvMatched = el.matches(':focus-visible');
      const s1 = __styles(el);
      const clip = __clipFor(__describe(el).box, 10);
      const shot1 = clip ? await __call('shot', { clip }) : null;
      el.blur();
      // The page may start its animations again when focus leaves (the home
      // page does, on focusout): hold those still too while the pictures are
      // taken. They are not started again here: the page's own focus handler
      // decides that when focus comes back.
      __pauseAnimations();
      await __settle();
      const stillFocused = __deepActive() === el;
      const s0 = __styles(el);
      const shot0a = clip ? await __call('shot', { clip }) : null;
      await sleep(300);
      const shot0b = clip ? await __call('shot', { clip }) : null;
      // Give focus back, and check that it is keyboard focus again.
      el.focus({ preventScroll: true });
      await __settle();
      let restored = __deepActive() === el ? (el.matches(':focus-visible') === fvMatched ? 'focus()' : 'focus() without :focus-visible') : 'no';
      if (restored !== 'focus()') {
        await press('Tab', { shift: true }); await press('Tab');
        if (__deepActive() === el && el.matches(':focus-visible') === fvMatched) restored = 'Shift+Tab, Tab';
      }
      const styleChanges = __drawnDiffs(s1, s0);
      let pixels = null, noise = null;
      if (shot1 && shot0a) {
        pixels = await __call('diff', { a: shot1.id, b: shot0a.id });
        noise = await __call('diff', { a: shot0a.id, b: shot0b.id });
      }
      const screenshotReliable = !!(pixels && noise && !noise.changed);
      const textField = el.matches('input:not([type]), input[type=text], input[type=search], input[type=email], input[type=url], input[type=password], input[type=number], input[type=tel], textarea, [contenteditable=""], [contenteditable=true]');
      const caretOnly = !!(textField && pixels && pixels.changed && pixels.bbox.w <= 3 && styleChanges.length === 0);
      const by = [];
      if (styleChanges.length) by.push('style');
      if (pixels && pixels.changed && screenshotReliable && !caretOnly) by.push('screenshot');
      let visibleNow = screenshotReliable ? (pixels.changed && !caretOnly) : styleChanges.length > 0;
      return {
        visible: visibleNow, by, element, focusVisibleMatched: fvMatched, restored,
        blurLeftFocus: stillFocused || undefined,
        styleChanges, pixels, screenshotReliable, noise: noise && noise.changed ? noise : undefined, caretOnly: caretOnly || undefined, clip: clip ? { x: clip.vx, y: clip.vy, w: clip.width, h: clip.height } : null
      };
    } finally {
      resume();
    }
  };
  const focusShot = async (file) => {
    const el = __deepActive();
    if (!el || el === document.body) return null;
    const clip = __clipFor(__describe(el).box, 20);
    if (!clip) return null;
    await __call('shotFile', { clip, file });
    return { file, clip: { x: clip.vx, y: clip.vy, w: clip.width, h: clip.height } };
  };
  const tabWalk = async (opts) => {
    const o = Object.assign({ max: 40, shift: false, stopAt: null, fv: true }, opts || {});
    const start = __deepActive();
    const stops = [];
    const elements = [];
    let ended = 'max', prev = start;
    for (let i = 1; i <= o.max; i++) {
      await press('Tab', { shift: o.shift });
      const el = __deepActive();
      if (!el || el === document.body || el === document.documentElement || !document.hasFocus()) { ended = 'left'; stops.push({ i, none: true, docHasFocus: document.hasFocus() }); elements.push(null); break; }
      if (el === start && i > 1) { ended = 'returned'; stops.push({ i, returned: true, path: __cssPath(el) }); elements.push(null); break; }
      if (el === prev) { ended = 'stuck'; stops.push({ i, stuck: true, path: __cssPath(el) }); elements.push(null); break; }
      elements.push(el);
      const rec = Object.assign({ i }, __describe(el));
      const a = await ax(el);
      rec.ax = a ? { role: a.role, name: a.name, states: a.states, ignored: a.ignored || undefined } : null;
      if (o.fv) { const f = await focusVisible(); rec.fv = { visible: f.visible, by: f.by, why: f.why, styleChanges: f.styleChanges && f.styleChanges.slice(0, 4), pixels: f.pixels ? { changed: f.pixels.changed, count: f.pixels.count } : undefined, reliable: f.screenshotReliable, caretOnly: f.caretOnly, restored: f.restored }; }
      stops.push(rec);
      prev = el;
      if (o.stopAt && (typeof o.stopAt === 'string' ? el.matches(o.stopAt) || !!el.closest(o.stopAt) : o.stopAt(el))) { ended = 'stopAt'; break; }
    }
    const result = { stops, ended };
    // The focused elements themselves, stop by stop (null where focus was on none): for use in the page; left out of JSON.
    Object.defineProperty(result, 'elements', { value: elements, enumerable: false });
    return result;
  };
`;
}

// ---------------------------------------------------------------------------
// One of two places: at most MAX_AT_ONCE page checks run on this machine at a
// time, and their starts are at least START_GAP_MS apart.
// ---------------------------------------------------------------------------
const MAX_AT_ONCE = settings.LIMITS.pageChecksAtOnce;
const START_GAP_MS = settings.LIMITS.pageCheckGapMs;
const MAX_QUEUE_MS = settings.LIMITS.pageCheckQueueMs;
const LOCKS = settings.DIRS.locks;
const LOG = settings.LOG;
let slot = null;
let waitedMs = 0;

function slotIsStale(dir) {
  try {
    const pid = Number(fs.readFileSync(path.join(dir, 'pid'), 'utf8'));
    try { process.kill(pid, 0); return false; } catch (e) { return e.code === 'ESRCH'; }
  } catch (e) {
    // No pid yet: its owner is just taking it, unless it has been like that for a while.
    try { return Date.now() - fs.statSync(dir).mtimeMs > 5000; } catch (e2) { return false; }
  }
}

function takeSlot() {
  fs.mkdirSync(LOCKS, { recursive: true });
  for (let i = 1; i <= MAX_AT_ONCE; i++) {
    const dir = path.join(LOCKS, 'slot-' + i);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        fs.mkdirSync(dir);
        fs.writeFileSync(path.join(dir, 'pid'), String(process.pid));
        return dir;
      } catch (e) {
        if (attempt === 0 && slotIsStale(dir)) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e2) {} } else break;
      }
    }
  }
  return null;
}

function releaseSlot() {
  if (slot) { try { fs.rmSync(slot, { recursive: true, force: true }); } catch (e) {} slot = null; }
}

// A page check that was killed can leave its browser behind: stop those.
function stopOrphanedBrowsers() {
  try {
    const ps = execFileSync('ps', ['-axo', 'pid=,ppid=,command='], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    for (const line of ps.split('\n')) {
      const m = line.match(/^\s*(\d+)\s+(\d+)\s+(.*)$/);
      if (m && m[2] === '1' && /--headless/.test(m[3]) && /--user-data-dir=.*pagecheck-/.test(m[3])) {
        try { process.kill(Number(m[1]), 'SIGKILL'); } catch (e) {}
      }
    }
  } catch (e) {}
}

const pause = ms => new Promise(r => setTimeout(r, ms));

async function queueUp() {
  const t0 = Date.now();
  for (;;) {
    slot = takeSlot();
    if (slot) break;
    if (Date.now() - t0 > MAX_QUEUE_MS) throw new Error('no free place for a page check after ' + MAX_QUEUE_MS + ' ms (at most ' + MAX_AT_ONCE + ' run at a time)');
    await pause(500 + Math.floor(Math.random() * 500));
  }
  // Starts are spaced out, whoever makes them.
  const stamp = path.join(LOCKS, 'last-start');
  for (;;) {
    let last = 0;
    try { last = Number(fs.readFileSync(stamp, 'utf8')) || 0; } catch (e) {}
    const wait = last + START_GAP_MS - Date.now();
    if (wait <= 0) break;
    await pause(wait);
  }
  try { fs.writeFileSync(stamp, String(Date.now())); } catch (e) {}
  waitedMs = Date.now() - t0;
  try { fs.appendFileSync(LOG, new Date().toISOString() + ' ' + url + ' waited=' + waitedMs + '\n'); } catch (e) {}
}

let chrome;
let done = false;
function finish(code, out) {
  if (done) return;
  done = true;
  if (out !== undefined) console.log(JSON.stringify(out, null, 2));
  try { chrome && chrome.kill('SIGKILL'); } catch (e) {}
  releaseSlot();
  setTimeout(() => {
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
    process.exit(code);
  }, 200);
}
process.on('SIGINT', () => finish(1));
process.on('SIGTERM', () => finish(1));
process.on('SIGHUP', () => finish(1));

let stderr = '';
function launch() {
  setTimeout(() => finish(1, { error: 'pagecheck timed out after ' + timeout + ' ms' }), timeout);

  chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--mute-audio',
    '--user-data-dir=' + profile, '--remote-debugging-port=0',
    ...settings.CHROME_LOCAL_ONLY_FLAGS,
    `--window-size=${width},${height}`, 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  chrome.stderr.on('data', chunk => {
    stderr += chunk;
    const m = stderr.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m && !chrome.connected) { chrome.connected = true; run(m[1]).catch(e => finish(1, { error: String(e && e.stack || e) })); }
  });
  chrome.on('exit', () => { if (!done) finish(1, { error: 'Chrome exited early', stderr: stderr.slice(-500) }); });
}

stopOrphanedBrowsers();
queueUp().then(launch, e => finish(1, { error: String(e && e.message || e) }));

// ---------------------------------------------------------------------------
// Keys, as a US keyboard sends them.
// ---------------------------------------------------------------------------
const NAMED_KEYS = {
  Tab: { key: 'Tab', code: 'Tab', keyCode: 9 },
  Enter: { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' },
  Space: { key: ' ', code: 'Space', keyCode: 32, text: ' ' },
  ' ': { key: ' ', code: 'Space', keyCode: 32, text: ' ' },
  Escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
  Esc: { key: 'Escape', code: 'Escape', keyCode: 27 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
  Home: { key: 'Home', code: 'Home', keyCode: 36 },
  End: { key: 'End', code: 'End', keyCode: 35 },
  PageUp: { key: 'PageUp', code: 'PageUp', keyCode: 33 },
  PageDown: { key: 'PageDown', code: 'PageDown', keyCode: 34 },
  Backspace: { key: 'Backspace', code: 'Backspace', keyCode: 8 },
  Delete: { key: 'Delete', code: 'Delete', keyCode: 46 },
  // "+" is Shift+= on a US keyboard: pressed as such.
  '+': { key: '+', code: 'Equal', keyCode: 187, text: '+', shift: true },
  '-': { key: '-', code: 'Minus', keyCode: 189, text: '-' },
  Shift: { key: 'Shift', code: 'ShiftLeft', keyCode: 16, location: 1 },
  Control: { key: 'Control', code: 'ControlLeft', keyCode: 17, location: 1 },
  Alt: { key: 'Alt', code: 'AltLeft', keyCode: 18, location: 1 },
  Meta: { key: 'Meta', code: 'MetaLeft', keyCode: 91, location: 1 }
};
const MOD_BITS = { alt: 1, ctrl: 2, meta: 4, shift: 8 };
const MOD_KEYS = { alt: 'Alt', ctrl: 'Control', meta: 'Meta', shift: 'Shift' };

function keyDefinition(name, shift) {
  if (NAMED_KEYS[name]) return Object.assign({}, NAMED_KEYS[name]);
  if (/^[a-zA-Z]$/.test(name)) {
    const upper = name.toUpperCase();
    const ch = shift ? upper : name;
    return { key: ch, code: 'Key' + upper, keyCode: upper.charCodeAt(0), text: ch };
  }
  if (/^[0-9]$/.test(name)) return { key: name, code: 'Digit' + name, keyCode: 48 + Number(name), text: name };
  throw new Error('press(): unknown key ' + JSON.stringify(name));
}

async function pressKey(s, name, mods) {
  if (NAMED_KEYS[name] && NAMED_KEYS[name].shift) mods = Object.assign({}, mods, { shift: true });
  const order = ['alt', 'ctrl', 'meta', 'shift'].filter(m => mods && mods[m]);
  let bits = 0;
  for (const m of order) {
    bits |= MOD_BITS[m];
    const d = NAMED_KEYS[MOD_KEYS[m]];
    await s('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: bits, key: d.key, code: d.code, windowsVirtualKeyCode: d.keyCode, nativeVirtualKeyCode: d.keyCode, location: d.location });
  }
  const d = keyDefinition(name, !!(mods && mods.shift));
  // A key that types nothing when Ctrl, Alt or Meta is held.
  const text = (bits & (MOD_BITS.ctrl | MOD_BITS.alt | MOD_BITS.meta)) ? undefined : d.text;
  const common = { modifiers: bits, key: d.key, code: d.code, windowsVirtualKeyCode: d.keyCode, nativeVirtualKeyCode: d.keyCode, location: d.location || 0, autoRepeat: false, isKeypad: false };
  await s('Input.dispatchKeyEvent', Object.assign({ type: text ? 'keyDown' : 'rawKeyDown', text, unmodifiedText: text }, common));
  await s('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, common));
  for (const m of order.slice().reverse()) {
    bits &= ~MOD_BITS[m];
    const k = NAMED_KEYS[MOD_KEYS[m]];
    await s('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: bits, key: k.key, code: k.code, windowsVirtualKeyCode: k.keyCode, nativeVirtualKeyCode: k.keyCode, location: k.location });
  }
}

// ---------------------------------------------------------------------------
// PNG (8-bit RGB/RGBA, not interlaced: what Chrome writes) to pixels.
// ---------------------------------------------------------------------------
function decodePng(buf) {
  let pos = 8, w, h, bd, ct, il;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; il = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (bd !== 8 || il !== 0 || (ct !== 2 && ct !== 6)) throw new Error('PNG not decodable here: depth ' + bd + ' colour type ' + ct + ' interlace ' + il);
  const bpp = ct === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(h * stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = out.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      cur[x] = v & 255;
    }
    prev = cur;
  }
  return { w, h, bpp, data: out };
}

function diffImages(A, B) {
  if (!A || !B) return { changed: false, error: 'missing image' };
  if (A.w !== B.w || A.h !== B.h) return { changed: true, count: -1, sizeDiffers: true, bbox: null };
  let count = 0, x1 = Infinity, y1 = Infinity, x2 = -1, y2 = -1;
  for (let y = 0; y < A.h; y++) {
    for (let x = 0; x < A.w; x++) {
      const i = (y * A.w + x) * A.bpp, j = (y * B.w + x) * B.bpp;
      const d = Math.max(Math.abs(A.data[i] - B.data[j]), Math.abs(A.data[i + 1] - B.data[j + 1]), Math.abs(A.data[i + 2] - B.data[j + 2]));
      if (d > 24) { count++; if (x < x1) x1 = x; if (y < y1) y1 = y; if (x > x2) x2 = x; if (y > y2) y2 = y; }
    }
  }
  // A handful of pixels is anti-aliasing noise, not an indicator.
  return { changed: count >= 6, count, bbox: count ? { x: x1, y: y1, w: x2 - x1 + 1, h: y2 - y1 + 1 } : null, of: A.w * A.h };
}

async function run(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('cannot connect to Chrome')); });

  let nextId = 1;
  const pending = new Map();
  const consoleErrors = [];
  const consoleWarnings = [];
  const pageErrors = [];
  const failedRequests = [];
  const blockedRequests = [];
  const requests = new Map();
  const requestUrls = new Map();
  let loaded;
  const loadFired = new Promise(r => (loaded = r));
  const shots = new Map();
  let shotSeq = 0;
  let onBinding = () => {};

  const brief = v => (v.value !== undefined ? (typeof v.value === 'string' ? v.value : JSON.stringify(v.value)) : (v.description || v.type));

  ws.onmessage = event => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      return;
    }
    const p = msg.params || {};
    switch (msg.method) {
      case 'Runtime.consoleAPICalled': {
        const line = p.args.map(brief).join(' ').slice(0, 600);
        if (p.type === 'error' || p.type === 'assert') consoleErrors.push(line);
        else if (p.type === 'warning') consoleWarnings.push(line);
        break;
      }
      case 'Runtime.exceptionThrown': {
        const d = p.exceptionDetails;
        pageErrors.push(((d.exception && d.exception.description) || d.text || '').slice(0, 600));
        break;
      }
      case 'Runtime.bindingCalled':
        if (p.name === '__a11yBridge') onBinding(p);
        break;
      case 'Log.entryAdded':
        // A request this tool held back (analytics, or anything outside this machine) is not an error of the page.
        if (p.entry.level === 'error' && !/ERR_BLOCKED_BY_CLIENT/.test(p.entry.text || '') && !(p.entry.url && settings.isOutsideUrl(p.entry.url))) consoleErrors.push((p.entry.text + (p.entry.url ? ' (' + p.entry.url + ')' : '')).slice(0, 600));
        break;
      case 'Network.requestWillBeSent':
        requests.set(p.requestId, p.request.method + ' ' + p.request.url);
        requestUrls.set(p.requestId, p.request.url);
        break;
      case 'Network.responseReceived':
        if (p.response.status >= 400) failedRequests.push(p.response.status + ' ' + (requests.get(p.requestId) || p.response.url));
        break;
      case 'Network.loadingFailed':
        if (p.blockedReason === 'inspector') blockedRequests.push(requests.get(p.requestId) || '');
        else if (settings.isOutsideUrl(requestUrls.get(p.requestId))) blockedRequests.push((requests.get(p.requestId) || '') + ' (outside this machine: not loaded)');
        else if (!p.canceled) failedRequests.push('FAILED ' + (requests.get(p.requestId) || '') + ' ' + (p.errorText || ''));
        break;
      case 'Page.loadEventFired':
        loaded();
        break;
    }
  };

  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const id = nextId++;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (method, params) => send(method, params, sessionId);

  // --- the tool side of the page's helpers ---------------------------------
  const objectFor = async (ref, contextId) => {
    const r = await s('Runtime.evaluate', { expression: 'window.__a11y.els[' + Number(ref) + ']', contextId });
    if (!r.result || !r.result.objectId) throw new Error('element not found');
    return r.result.objectId;
  };
  const STATE_PROPS = ['expanded', 'pressed', 'checked', 'selected', 'disabled', 'focusable', 'focused', 'modal', 'hasPopup', 'level', 'required', 'readonly', 'invalid', 'multiline', 'hidden', 'settable', 'labelledby', 'describedby', 'controls', 'valuetext', 'valuemin', 'valuemax', 'orientation'];
  const propValue = v => {
    if (!v) return undefined;
    if (Array.isArray(v.relatedNodes)) return v.relatedNodes.map(n => n.text || n.idref || n.backendDOMNodeId);
    return v.value;
  };
  const formatAx = (n) => {
    const out = { role: n.role ? n.role.value : null, name: n.name ? n.name.value : '' };
    if (n.name && n.name.sources) {
      const src = n.name.sources.find(x => x.value && !x.superseded && x.value.value);
      if (src) out.nameFrom = src.attribute ? 'attribute ' + src.attribute : (src.nativeSource || src.type);
    }
    if (n.description && n.description.value) out.description = n.description.value;
    if (n.value && n.value.value !== undefined && n.value.value !== '') out.value = n.value.value;
    if (n.ignored) { out.ignored = true; out.ignoredReasons = (n.ignoredReasons || []).map(r => r.name); }
    const states = {};
    for (const p of n.properties || []) {
      if (!STATE_PROPS.includes(p.name)) continue;
      const v = propValue(p.value);
      // Defaults that say nothing.
      if (p.name === 'invalid' && v === 'false') continue;
      states[p.name === 'hasPopup' ? 'haspopup' : p.name] = v;
    }
    out.states = states;
    // Also flat, for convenience.
    Object.assign(out, states);
    return out;
  };
  const handlers = {
    async key({ key, mods }) { await pressKey(s, key, mods); return true; },
    async insertText({ text }) { await s('Input.insertText', { text }); return true; },
    async mouse({ type, x, y, button, buttons, clickCount }) {
      const p = { type, x, y, modifiers: 0 };
      if (button) p.button = button; else p.button = 'none';
      if (buttons !== undefined) p.buttons = buttons;
      if (clickCount) p.clickCount = clickCount;
      await s('Input.dispatchMouseEvent', p);
      return true;
    },
    async ax({ ref }, ctx) {
      const objectId = await objectFor(ref, ctx);
      const { node } = await s('DOM.describeNode', { objectId });
      const { nodes } = await s('Accessibility.getPartialAXTree', { objectId, fetchRelatives: false });
      const n = nodes.find(x => x.backendDOMNodeId === node.backendNodeId) || nodes[0];
      if (!n) return { role: null, name: '', ignored: true, ignoredReasons: ['no accessibility node'] };
      return formatAx(n);
    },
    async axTree({ ref, max }, ctx) {
      const { nodes } = await s('Accessibility.getFullAXTree', {});
      const byId = new Map(nodes.map(n => [n.nodeId, n]));
      let roots;
      if (ref === null || ref === undefined) roots = nodes.filter(n => !n.parentId);
      else {
        // The root element may have no accessibility node of its own (a
        // custom element is often left out): start from the topmost nodes
        // whose DOM nodes are inside it.
        const objectId = await objectFor(ref, ctx);
        const { node } = await s('DOM.describeNode', { objectId, depth: -1, pierce: true });
        const inside = new Set();
        const collect = d => { inside.add(d.backendNodeId); (d.children || []).forEach(collect); (d.shadowRoots || []).forEach(collect); if (d.contentDocument) collect(d.contentDocument); };
        collect(node);
        const backendOf = id => { const n = byId.get(id); return n ? n.backendDOMNodeId : undefined; };
        roots = nodes.filter(n => inside.has(n.backendDOMNodeId) && !inside.has(backendOf(n.parentId)));
      }
      const out = [];
      const walk = (n, depth) => {
        if (out.length >= max) return;
        let d = depth;
        if (!n.ignored) {
          const f = formatAx(n);
          if (!(f.role === 'none' || f.role === 'generic' || f.role === 'InlineTextBox') || f.name) {
            const rec = { depth, role: f.role, name: f.name };
            const st = Object.assign({}, f.states); delete st.focusable; delete st.settable;
            if (f.states.focusable) rec.focusable = true;
            if (Object.keys(st).length) rec.states = st;
            out.push(rec);
            d = depth + 1;
          }
        }
        for (const c of n.childIds || []) { const k = byId.get(c); if (k) walk(k, d); }
      };
      roots.forEach(r => walk(r, 0));
      return { nodes: out, truncated: out.length >= max };
    },
    async axFind({ role, name, ref }, ctx) {
      let objectId;
      if (ref === null || ref === undefined) objectId = (await s('Runtime.evaluate', { expression: 'document', contextId: ctx })).result.objectId;
      else objectId = await objectFor(ref, ctx);
      const q = { objectId };
      if (role) q.role = role;
      if (name) q.accessibleName = name;
      const { nodes } = await s('Accessibility.queryAXTree', q);
      const refs = [];
      for (const n of nodes) {
        if (n.ignored || !n.backendDOMNodeId) continue;
        try {
          const { object } = await s('DOM.resolveNode', { backendNodeId: n.backendDOMNodeId, executionContextId: ctx });
          const r = await s('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: 'function () { window.__a11y.els.push(this); return window.__a11y.els.length - 1; }', returnByValue: true });
          refs.push(r.result.value);
        } catch (e) {}
      }
      return refs;
    },
    async shot({ clip }) {
      const r = await s('Page.captureScreenshot', { format: 'png', clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 }, captureBeyondViewport: false });
      const id = ++shotSeq;
      shots.set(id, decodePng(Buffer.from(r.data, 'base64')));
      return { id, w: shots.get(id).w, h: shots.get(id).h };
    },
    async shotFile({ clip, file }) {
      const r = await s('Page.captureScreenshot', { format: 'png', clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 }, captureBeyondViewport: false });
      fs.writeFileSync(path.resolve(file), Buffer.from(r.data, 'base64'));
      return { file: path.resolve(file) };
    },
    async diff({ a, b }) { return diffImages(shots.get(a), shots.get(b)); },
    async viewport({ width: w, height: h }) {
      await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      return true;
    }
  };
  onBinding = async (p) => {
    let req;
    try { req = JSON.parse(p.payload); } catch (e) { return; }
    let ok = true, value;
    try {
      const h = handlers[req.op];
      if (!h) throw new Error('unknown helper ' + req.op);
      value = await h(req.args || {}, p.executionContextId);
    } catch (e) {
      ok = false;
      value = String(e && e.message || e);
    }
    const json = JSON.stringify(value === undefined ? null : value);
    try {
      await s('Runtime.evaluate', { expression: 'window.__a11yDone(' + req.id + ', ' + ok + ', ' + JSON.stringify(json) + ')', contextId: p.executionContextId });
    } catch (e) {}
  };

  await s('Page.enable');
  await s('Runtime.enable');
  await s('Log.enable');
  await s('Network.enable');
  await s('DOM.enable');
  await s('Accessibility.enable');
  await s('Runtime.addBinding', { name: '__a11yBridge' });
  // A headless page does not have the window's focus of its own: without this, :focus styles and focus events are not those of a person's browser.
  await s('Emulation.setFocusEmulationEnabled', { enabled: true });
  // Automated visits are not reported to the site's analytics.
  await s('Network.setBlockedURLs', { urls: ['*google-analytics.com*', '*googletagmanager.com*'] });
  await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await s('Page.navigate', { url });
  await Promise.race([loadFired, new Promise(r => setTimeout(r, 20000))]);
  await new Promise(r => setTimeout(r, wait));

  let result;
  let evalError;
  try {
    const r = await s('Runtime.evaluate', {
      expression: `(async () => { ${prelude}\n${userCode}\n })()`,
      awaitPromise: true,
      returnByValue: true
    });
    if (r.exceptionDetails) {
      evalError = (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text;
    } else {
      result = r.result.value;
    }
  } catch (e) {
    evalError = String(e.message || e);
  }

  let address;
  try {
    address = (await s('Runtime.evaluate', { expression: 'location.pathname + location.search + location.hash', returnByValue: true })).result.value;
  } catch (e) {}

  if (typeof args.shot === 'string') {
    const shot = await s('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(args.shot, Buffer.from(shot.data, 'base64'));
  }

  const out = { address, result };
  if (evalError) out.evalError = evalError;
  out.consoleErrors = consoleErrors;
  out.pageErrors = pageErrors;
  out.failedRequests = failedRequests;
  if (blockedRequests.length) out.blockedRequests = [...new Set(blockedRequests)];
  if (waitedMs > 5000) out.waitedMs = waitedMs;
  if (args.warnings) out.consoleWarnings = consoleWarnings;
  if (typeof args.shot === 'string') out.screenshot = args.shot;
  finish(0, out);
}
