// lib.js: helpers for the screenshot screens (suites/shots/screens.js).
// Put before each screen's code by run.js (shotcheck.js --lib lib.js --file ...).
// Uses the helpers of tools/shotcheck.js (mouseClick, mouseAway, sleep,
// waitFor, $, $$ ...).
//
// A screen's code does what a mouse user would do to reach the screen (real
// mouse clicks through mouseClick, scrolling with window.scrollTo), then calls
//   return await shotReady();
// which makes the picture deterministic and returns a report of what it did.
// The shot itself is taken by shotcheck after the code has returned.

const __log = [];
/** Something the screen did, for the report. */
const did = (what, detail) => { __log.push(detail === undefined ? what : { what, detail }); };

/** A frame or two, so that the page has drawn what it changed. */
const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));

/** No new resource requests for quietMs (Resource Timing entries), at most maxMs. */
const networkQuiet = async (quietMs = 1000, maxMs = 15000) => {
  const t0 = Date.now();
  let n = performance.getEntriesByType('resource').length, since = Date.now();
  while (Date.now() - t0 < maxMs) {
    await sleep(100);
    const m = performance.getEntriesByType('resource').length;
    if (m !== n) { n = m; since = Date.now(); }
    else if (Date.now() - since >= quietMs) return { quiet: true, ms: Date.now() - t0, entries: n };
  }
  return { quiet: false, ms: Date.now() - t0, entries: n };
};

/** The <img> elements that are drawn inside the window now. */
const imagesInView = () => $$('img').filter(i => {
  const r = i.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
  const cs = getComputedStyle(i);
  return cs.visibility !== 'hidden' && cs.display !== 'none';
});

/** Every image inside the window has arrived (or failed), at most maxMs. */
const imagesLoaded = async (maxMs = 15000) => {
  const t0 = Date.now();
  for (;;) {
    const list = imagesInView();
    const waiting = list.filter(i => !i.complete);
    if (!waiting.length) {
      // decode() so the picture is drawn, not only downloaded.
      await Promise.all(list.map(i => i.decode ? i.decode().catch(() => {}) : null));
      return { inView: list.length, broken: list.filter(i => i.naturalWidth === 0).map(i => i.getAttribute('src')).slice(0, 10), ms: Date.now() - t0 };
    }
    if (Date.now() - t0 > maxMs) return { inView: list.length, notLoaded: waiting.map(i => i.getAttribute('src')).slice(0, 10), ms: Date.now() - t0 };
    await sleep(100);
  }
};

const __animName = a => {
  const t = a.effect && a.effect.target;
  const who = t ? (t.tagName ? t.tagName.toLowerCase() : '') + (t.id ? '#' + t.id : '') + (t.classList && t.classList.length ? '.' + [...t.classList].slice(0, 3).join('.') : '') : '?';
  return (a.constructor && a.constructor.name) + ' ' + (a.animationName || a.transitionProperty || '(script)') + ' on ' + who;
};

/**
 * Stops every animation and transition, through document.getAnimations():
 * CSS transitions and animations that end are finished (jump to their end
 * state); those that never end (iterations Infinity: the home page's drifting
 * columns, spinners) are cancelled (back to no effect: the columns stand where
 * the stylesheet and scroll position put them).
 */
const stopAnimations = () => {
  const out = [];
  for (const a of document.getAnimations()) {
    if (a.playState === 'finished' || a.playState === 'idle') continue;
    let how;
    try {
      const t = a.effect ? a.effect.getComputedTiming() : null;
      if (t && t.iterations === Infinity) { a.cancel(); how = 'cancelled (never ends)'; }
      else { a.finish(); how = 'finished'; }
    } catch (e) { try { a.cancel(); how = 'cancelled (' + e.message + ')'; } catch (e2) { how = 'could not stop: ' + e2.message; } }
    out.push(__animName(a) + ': ' + how);
  }
  return out;
};

/** Waits, at most maxMs, for transitions in progress to end by themselves. */
const transitionsDone = async (maxMs = 2500) => {
  const t0 = Date.now();
  for (;;) {
    const running = document.getAnimations().filter(a => a.playState === 'running' && !(a.effect && a.effect.getComputedTiming().iterations === Infinity));
    if (!running.length) return Date.now() - t0;
    if (Date.now() - t0 > maxMs) return Date.now() - t0;
    await sleep(100);
  }
};

/** A pointer that has been used is moved off the page, and its tooltip left to go. */
const pointerOff = async () => {
  await mouseAway();
  // TooltipDirective: hidden on mouseleave, removed 500 ms later.
  await waitFor(() => !$('.tooltip'), 4000).catch(() => null);
  did('pointer moved off the page' + ($('.tooltip') ? ' (a tooltip is STILL shown)' : ''));
};

/** Scrolls the window so that the element's top is `above` px below the window top. */
const scrollToEl = async (el, above = 100) => {
  const e = typeof el === 'string' ? $(el) : el;
  if (!e) throw new Error('scrollToEl: not found: ' + el);
  const y = Math.max(0, Math.round(e.getBoundingClientRect().top + scrollY - above));
  window.scrollTo(0, y);
  await frames();
  did('scrolled to ' + y + ' (wanted), now ' + Math.round(scrollY));
};

/** Waits until the window's scroll position and the document height stop changing for 600 ms. */
const layoutStill = async (maxMs = 6000) => {
  const t0 = Date.now();
  const sig = () => [Math.round(scrollY), document.scrollingElement.scrollHeight, document.scrollingElement.scrollWidth].join(',');
  let s = sig(), since = Date.now();
  while (Date.now() - t0 < maxMs) {
    await sleep(100);
    const t = sig();
    if (t !== s) { s = t; since = Date.now(); }
    else if (Date.now() - since >= 600) return { still: true, sig: s };
  }
  return { still: false, sig: s };
};

/** A real mouse click on an element, which must be shown inside the window; reported. */
const clickAs = async (what, el) => {
  const e = typeof el === 'string' ? $(el) : el;
  if (!e) throw new Error('cannot click ' + what + ': not found');
  let b = e.getBoundingClientRect();
  if (b.width < 1 || b.height < 1) throw new Error('cannot click ' + what + ': it has no size (not shown)');
  const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  if (cy < 0 || cy >= innerHeight || cx < 0 || cx >= innerWidth) {
    // A person scrolls it into the window first.
    await scrollToEl(e, Math.round(innerHeight / 2 - b.height / 2));
    await layoutStill(3000);
    b = e.getBoundingClientRect();
  }
  const top = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2));
  const onTarget = !!top && (top === e || e.contains(top));
  if (!onTarget) throw new Error('cannot click ' + what + ': something else is drawn over its centre: ' + (top ? top.tagName + '.' + top.className : 'nothing (outside the window?)'));
  const r = await mouseClick(e);
  did('mouse click on ' + what + ' at ' + r.x + ',' + r.y);
  return r;
};

/**
 * Home page: its images in, and (in a window 768 px wide or more, where the
 * page makes the columns move by themselves) the movement started, so that
 * shotReady cancels it rather than it starting after the shot was prepared.
 * The page starts it once every image has arrived or failed, or after 6 s.
 */
const homeStill = async () => {
  await waitFor('#home img', 15000);
  await waitFor(() => $$('#home img').every(i => i.complete), 15000).catch(() => did('not every home image arrived within 15 s'));
  if (innerWidth >= 768) {
    const ok = await waitFor(() => document.getAnimations().some(a => a.effect && a.effect.target && a.effect.target.classList && a.effect.target.classList.contains('scrolling')), 10000).then(() => true, () => false);
    did(ok ? 'home: the columns had started moving (' + document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.classList && a.effect.target.classList.contains('scrolling')).length + ' movements); shotReady cancels them' : 'home: the columns did NOT start moving within 10 s');
  } else did('home: window narrower than 768 px, the page does not move the columns');
};

/** Copy page: the object tools and the main image in. */
const copyLoaded = async () => {
  await waitFor('#object-tools button', 15000);
  await waitFor(() => { const i = $('#object-view .item.active img, #object-view img'); return i && i.complete && i.naturalWidth > 0; }, 15000).catch(() => did('the main image did not arrive within 15 s'));
};

/** Search page: the results in. */
const searchLoaded = async () => {
  await waitFor('#searchOptions', 15000);
  await waitFor(() => !document.body.innerText.includes('Search in progress') && $$('app-search-results .dropdown-toggle').length > 0, 30000);
};

/**
 * Makes the page still and returns the report. Call last.
 *   1. fonts ready (document.fonts.ready)
 *   2. no new requests for 1 s, then every image in the window loaded and decoded
 *   3. transitions in progress let end by themselves (at most 2.5 s), then
 *      every animation stopped through document.getAnimations()
 *   4. the text caret hidden (caret-color: transparent on everything)
 *   5. scroll position and document size unchanged for 0.6 s; images and
 *      animations checked once more after that
 * The pointer is not moved here: page screens never move it, state screens
 * call pointerOff() after their clicks.
 */
const shotReady = async (extra) => {
  const t0 = Date.now();
  await document.fonts.ready;
  const net = await networkQuiet();
  const imgs = await imagesLoaded();
  const waitedTransitions = await transitionsDone();
  const stopped = stopAnimations();
  if (!document.getElementById('__shot-style')) {
    const st = document.createElement('style');
    st.id = '__shot-style';
    st.textContent = '*, *::before, *::after { caret-color: transparent !important; }';
    document.head.appendChild(st);
  }
  const still = await layoutStill();
  // Anything that arrived or started meanwhile.
  const net2 = await networkQuiet(500, 5000);
  const imgs2 = await imagesLoaded(5000);
  await transitionsDone(1500);
  const stopped2 = stopAnimations();
  await frames();
  const left = document.getAnimations().filter(a => a.playState === 'running').map(__animName);
  const act = document.activeElement;
  return Object.assign({
    page: location.pathname + location.search,
    window: innerWidth + 'x' + innerHeight,
    scrollY: Math.round(scrollY),
    docHeight: document.scrollingElement.scrollHeight,
    fonts: document.fonts.status,
    network: [net, net2],
    images: imgs2.notLoaded ? imgs2 : imgs,
    animationsStopped: stopped.concat(stopped2.map(s => 'later: ' + s)),
    stillRunning: left,
    transitionWaitMs: waitedTransitions,
    layout: still,
    focus: act && act !== document.body ? act.tagName.toLowerCase() + (act.id ? '#' + act.id : '') + (act.className && typeof act.className === 'string' ? '.' + act.className.trim().split(/\s+/).slice(0, 3).join('.') : '') : 'body',
    hovered: $$(':hover').map(e => e.tagName.toLowerCase()).slice(-1)[0] || null,
    steps: __log,
    readyMs: Date.now() - t0
  }, extra || {});
};
