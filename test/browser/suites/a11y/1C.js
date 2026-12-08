// 1C  Search interface (WCAG 2.1.1 Keyboard, 2.4.7 Focus Visible, 2.4.3 Focus Order)
// "Open Search using the keyboard. Check whether focus reaches the search
// field and whether all related controls can be located and used without a
// mouse."
//
// Starts on a work page (/work/thel); the search runs from the banner and
// opens the search page (/search?search=tyger) in the same window.
// The related controls, by the old site's class names:
//   banner: the search field and its submit button (.navbar-form[role=search]
//     input.form-control / button[type=submit]), the image-tag list button (IT);
//   search page: the filter drop-downs Date / Type / Medium (#searchOptions
//     .dropdown), the check boxes and the date range slider in them, the
//     result-type drop-downs (app-search-results .dropdown-toggle), the results
//     (handprint-block links) and the row scrollers (.scroller).
// Run: node a11ycheck.js --url /work/thel --lib lib.js --file 1C.js

await waitFor('form[role=search] input, .navbar-form input.form-control', 15000);
await settle(1500);

const field = () => $('form[role=search] input.form-control, form[role=search] input, .navbar-form:not(#gr-selection) input.form-control');
const submit = () => $('form[role=search] button[type=submit], form[role=search] button');
const fvText = v => (v.visible ? 'focus indicator: yes (' + v.by.join('+') + ')' : 'focus indicator: NO' + (v.why ? ' (' + v.why + ')' : '') + (v.caretOnly ? ' (only the text caret)' : ''));

// 1. To the field with Tab.
const r = await tabUntil(el => el === field(), { max: 30 });
step('From the top of the work page, press Tab until the search field has focus',
  'the search field is reached with Tab alone',
  r.el ? 'reached at Tab stop ' + r.count : 'not reached (' + r.ended + ')', !!r.el, r.trail);
if (!r.el) return finishPoint('1C', { stoppedEarly: 'search field not reachable' });
let v = await focusVisible();
let a = await ax(field());
step('Look at the search field with focus, and read it in the accessibility tree',
  'a visible focus indicator; role searchbox / textbox / combobox with a name',
  fvText(v) + '; ' + axLine(a) + (a && a.nameFrom ? ' (name from ' + a.nameFrom + ')' : ''),
  v.visible && !!a && /^(searchbox|textbox|combobox)$/.test(a.role) && !!(a.name || '').trim(), v);

// 2. The banner's related controls: the next Tab stops.
const relatedBanner = [['submit button', submit()], ['image-tag list (IT)', $$('app-image-tags button, button').find(b => b.innerText.trim() === 'IT')]].filter(x => x[1]);
for (const [name, el] of relatedBanner) {
  const t = await tabUntil(e => e === el, { max: 4 });
  if (!t.el) { step('Tab on to the ' + name, 'reached with Tab, a visible focus indicator, a name', 'not reached within 4 presses', false, t.trail); continue; }
  v = await focusVisible(); a = await ax(el);
  step('Tab on to the ' + name,
    'reached with Tab, with a visible focus indicator and a name that says what it does',
    'reached; ' + fvText(v) + '; ' + axLine(a) + (a && a.description ? ' (description "' + a.description + '")' : ''),
    v.visible && !!(a && (a.name || '').trim().length > 2), v);
}
// The image-tag list opens a pop-up: it must take focus and give it back.
const itBtn = relatedBanner.find(x => x[0].startsWith('image-tag'));
if (itBtn && active() === itBtn[1]) {
  await press('Enter');
  // Wait for something that looks like a pop-up to be drawn (a role dialog is looked for just below).
  await waitFor(() => $$('.modal, .modal-dialog, [role=dialog], [role=alertdialog], dialog[open]').some(m => describeEl(m).shown), 5000).catch(() => null);
  await settle(700);
  const dl = await openDialogs();
  const box = dl[0] || $$('.modal').find(m => describeEl(m).shown);
  const f = active();
  step('Press Enter on the image-tag list button',
    'the list opens and focus moves into it',
    box ? 'opened (' + label(box) + '); focus on ' + (f ? label(f) + (box.contains(f) ? ' (inside)' : ' (OUTSIDE the list)') : '<body>') : 'nothing opened',
    !!box && !!f && box.contains(f));
  await press('Escape');
  if (box) await waitFor(() => !describeEl(box).shown, 3000).catch(() => null);
  await settle(400);
  const g = active();
  step('Press Escape in the image-tag list',
    'it closes and focus goes back to the button',
    'closed: ' + !(box && describeEl(box).shown) + '; focus on ' + (g ? label(g) : '<body>'),
    !(box && describeEl(box).shown) && g === itBtn[1]);
  if (box && describeEl(box).shown) { const x = box.querySelector('[ng-click="close()"], .close, button'); if (x) x.click(); await settle(500); }
}

// 3. Run a search from the keyboard.
// Back to the field with the keyboard. When focus was left on <body> (where the step above
// may have left it), Tab goes on from the top of the page, as it does for a person: try
// forward first then; otherwise Shift+Tab first (the field is two stops before IT).
const lost = !active();
let back = { el: null, trail: [] };
if (!lost) back = await tabUntil(el => el === field(), { max: 10, shift: true });
if (!back.el) back = await tabUntil(el => el === field(), { max: 60 });
if (!back.el) back = await tabUntil(el => el === field(), { max: 80, shift: true });
if (!back.el) { step('Go back to the search field and search', 'possible with the keyboard', 'the field could not be reached again with Tab or Shift+Tab', false, back.trail); return finishPoint('1C'); }
note('back to the search field with the keyboard from ' + (lost ? '<body> (focus had been lost)' : 'the IT button') + ': ' + back.trail.join(' | '));
await type('tyger');
await press('Enter');
const t0 = Date.now();
const onSearchPage = () => /^\/search\/?$/.test(location.pathname);
await waitFor(onSearchPage, 10000).catch(() => null);
await waitFor(() => $$('app-search-results .dropdown-toggle, .search-result-row').length > 0 && !document.body.innerText.includes('Search in progress'), 30000).catch(() => null);
await settle(1500);
const f = focusInfo();
step('Type "tyger" in the field and press Enter',
  'the search page opens with results, and focus is on something shown (the field, or the search page), not lost',
  'address ' + location.pathname + location.search + ' after ' + (Date.now() - t0) + ' ms; result rows: ' + $$('app-search-results .dropdown-toggle').length + '; focus on ' + (f.none ? '<body>' : label(active()) + (f.visible ? ', shown' : ', NOT shown')),
  onSearchPage() && !f.none && f.visible);

// 4. Every control of the search page, with Tab from the field.
// Which row scrollers are shown, recorded before the walk and at every stop of it (the walk
// itself can slide a row, which shows or hides its scrollers: see the row-scroller step).
const scrollerEls = () => $$('.search-result-row .scroller');
const shownScrollers = () => scrollerEls().filter(el => describeEl(el).shown);
const scrollersShownAt = [shownScrollers()]; // [0]: before the first Tab; [k]: with focus on stop k
const w = await tabWalk({ max: 120, fv: true, stopAt: el => { scrollersShownAt.push(shownScrollers()); return !!el.closest("footer, .footer"); } });
const E = w.elements, S = w.stops;
note('Tab walk on the search page, from the search field: ended ' + w.ended, S.map(stopLine));
const groups = [
  ['filter drop-down', $$('#searchOptions .dropdown > a, #searchOptions .dropdown > button, #searchOptions [dropdown-toggle]')],
  ['result-type drop-down', $$('app-search-results .dropdown-toggle, #search .dropdown-toggle')],
  ['result', $$('.search-result-item handprint-block a, .search-result-item a')],
  ['row scroller', $$('.search-result-row .scroller')]
];
// Row scrollers: shown or hidden by the position of their row, which the walk changes (focus on a
// result out of sight slides the row). A scroller counts as on screen for this walk when it was
// shown at the moment Tab passed its place, i.e. with focus on the last stop before it in the page
// order (or before the first Tab, when no stop comes before it); then the next Tab must go to it.
// One shown then and not taken by that next Tab is NOT reached. Those shown only before or only
// after Tab passed their place are listed in a note.
const precedes = (a, b) => a !== b && !a.contains(b) && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const scrollerRows = [];
let scrollerOk = true;
const scrollerElsNow = scrollerEls();
const shownWhenPassed = [];
for (const el of scrollerElsNow) {
  let k = -1;
  for (let j = 0; j < E.length; j++) if (E[j] && precedes(E[j], el)) k = j;
  const shownThen = (scrollersShownAt[k + 1] || []).includes(el);
  const reachedAt = E.findIndex(e => e && (e === el || el.contains(e)));
  if (!shownThen) {
    if (reachedAt >= 0 || describeEl(el).shown || scrollersShownAt.some(s => s.includes(el)))
      note('row scroller ' + label(el) + ': hidden when Tab passed its place (after ' + (k >= 0 ? 'stop #' + S[k].i : 'the start') + '); shown before the walk: ' + scrollersShownAt[0].includes(el) + ', shown after it: ' + describeEl(el).shown + (reachedAt >= 0 ? ', reached at stop #' + S[reachedAt].i : ''));
    continue;
  }
  shownWhenPassed.push(el);
  if (reachedAt < 0 || reachedAt !== k + 1) {
    scrollerOk = false;
    scrollerRows.push(label(el) + ': NOT reached (shown with focus on ' + (k >= 0 ? 'stop #' + S[k].i : 'the start') + ', the next Tab went to ' + (E[k + 1] ? label(E[k + 1]) : 'nothing') + '; ' + axLine(await ax(el)) + ')');
    continue;
  }
  const s = S[reachedAt];
  if (!s.visible || !s.fv || !s.fv.visible) scrollerOk = false;
  scrollerRows.push(label(el) + ': stop #' + s.i + (s.visible ? '' : ' NOT shown') + ', ' + (s.fv && s.fv.visible ? 'focus indicator' : 'NO focus indicator'));
}
for (const [name, list] of groups) {
  if (name === 'row scroller') {
    if (!scrollerElsNow.length) { note('no row scroller in the page'); continue; }
    step('Tab through the search page: every row scroller (' + shownWhenPassed.length + ' of ' + scrollerElsNow.length + ' on screen when Tab passed its place)',
      'each one on screen when Tab passes its place is reached by that Tab and shows a visible focus indicator',
      shownWhenPassed.length ? scrollerRows.join(' | ') : 'none of the ' + scrollerElsNow.length + ' was on screen when Tab passed its place (see the notes), so none was skipped',
      scrollerOk, scrollerRows);
    continue;
  }
  const shown = list.filter((el, i) => list.indexOf(el) === i && describeEl(el).shown);
  if (!shown.length) { note('no ' + name + ' on screen'); continue; }
  const rows = []; let ok = true;
  for (const el of shown) {
    const k = E.findIndex(e => e && (e === el || el.contains(e)));
    if (k < 0) { ok = false; rows.push(label(el) + ': NOT reached (' + axLine(await ax(el)) + ')'); continue; }
    const s = S[k];
    if (!s.visible || !s.fv || !s.fv.visible) ok = false;
    rows.push(label(el) + ': stop #' + s.i + (s.visible ? '' : ' NOT shown') + ', ' + (s.fv && s.fv.visible ? 'focus indicator' : 'NO focus indicator'));
  }
  step('Tab through the search page: every ' + name + ' (' + shown.length + ' on screen)',
    'each is reached with Tab and shows a visible focus indicator',
    rows.join(' | '), ok, rows);
}

// 5. Use the filters with the keyboard: open, change a box, use the date range, close.
const filters = $$('#searchOptions .dropdown').filter(d => describeEl(d).shown);
const reachedByKeys = new Set(); // controls inside the filters that the keyboard reached
for (const dd of filters) {
  const tgl = dd.querySelector('a, button, [dropdown-toggle]');
  const name = (tgl.innerText || '').trim();
  const menu = dd.querySelector('.dropdown-menu');
  let kk = await tabUntil(el => el === tgl, { max: 70, shift: true });
  if (!kk.el) kk = await tabUntil(el => el === tgl, { max: 70 });
  if (!kk.el) {
    // Open it with a click only to say what is inside.
    tgl.click(); await settle(700);
    const inside = [...menu.querySelectorAll('input, button, a, [tabindex], [role=slider], .ngrs-handle')].filter(e => describeEl(e).shown);
    const desc = [];
    for (const i of inside) desc.push(label(i) + ': ' + axLine(await ax(i)) + (i.tabIndex < 0 ? ' (tabindex ' + i.tabIndex + ')' : ''));
    step('Open the "' + name + '" filter with the keyboard and use what is in it', 'possible without a mouse',
      'its toggle cannot be reached with Tab (' + axLine(await ax(tgl)) + '); opened with a click to see inside: ' + desc.join(' | '), false, desc);
    document.body.click(); await settle(400);
    continue;
  }
  const menuOpen = () => { const d = describeEl(menu); return !!(d && d.shown && d.visible); };
  await press('Enter');
  await waitFor(menuOpen, 3000).catch(() => null);
  await settle(300);
  const opened = menuOpen();
  // Its inputs: reach each with Tab, or, where Tab does not reach them all, with the arrow
  // keys (a drop-down built as a menu is moved through with the arrows).
  const inputs = [...menu.querySelectorAll('input, button, a, [tabindex], [role=slider], .ngrs-handle')].filter(e => describeEl(e).shown);
  const reached = new Set();
  const isReached = i => [...reached].some(e => e === i || i.contains(e));
  // Each control's accessibility node is read while focus is on it (the menu is open then). Read
  // after focus has left the menu, a drop-down that closes when Tab leaves it (decision D10) has
  // every control hidden, and a hidden control has no name in the tree.
  const axWhenFocused = new Map();
  const readFocused = async e => { for (const i of inputs) if ((i === e || i.contains(e)) && !axWhenFocused.has(i)) axWhenFocused.set(i, await ax(i)); };
  let keys = 'Tab';
  for (let n = 0; n < inputs.length + 4; n++) { await press('Tab'); const e = active(); if (e && menu.contains(e)) { reached.add(e); await readFocused(e); } else break; }
  if (!inputs.every(isReached)) {
    // Back to the toggle with the keyboard, open again if it closed, then ArrowDown.
    const bk = await tabUntil(el => el === tgl, { max: inputs.length + 6, shift: true });
    if (bk.el) {
      if (!menuOpen()) { await press('Enter'); await waitFor(menuOpen, 3000).catch(() => null); await settle(300); }
      const before = reached.size;
      for (let n = 0; n < inputs.length + 4; n++) { await press('ArrowDown'); const e = active(); if (e && menu.contains(e)) { reached.add(e); await readFocused(e); } }
      if (reached.size > before) keys = 'Tab, then ArrowDown';
    }
  }
  inputs.filter(isReached).forEach(i => reachedByKeys.add(i));
  const unnamed = [];
  // A control never reached is read now (it has failed "reached" already).
  for (const i of inputs) { const ai = axWhenFocused.has(i) ? axWhenFocused.get(i) : await ax(i); if (!ai || !(ai.name || '').trim()) unnamed.push(label(i) + ' (' + axLine(ai) + ')'); }
  step('Open the "' + name + '" filter with Enter and move through it (Tab; the arrow keys where Tab does not reach everything)',
    'it opens; every control in it (' + inputs.length + ') is reached and has a name',
    'opened: ' + opened + '; reached ' + inputs.filter(isReached).length + ' of ' + inputs.length + ' (keys: ' + keys + ')' + (unnamed.length ? '; without a name: ' + unnamed.join(' | ') : ''),
    opened && inputs.length > 0 && inputs.every(isReached) && unnamed.length === 0);
  await press('Escape'); await settle(500);
}
// The date range: its handles change with the arrow keys.
const handles = $$('#searchOptions [role=slider], #searchOptions .ngrs-handle, #searchOptions input[type=range]').filter((h, i, all) => !all.some(o => o !== h && o.contains(h)));
if (handles.length) {
  // Their drop-down must be open for the handles to be drawn (opened with a click if need be:
  // this step reads the accessibility tree; whether the keyboard reaches them was measured in
  // the filter walk above and is used here).
  const dd = handles[0].closest('.dropdown');
  let clicked = false;
  if (!describeEl(handles[0]).shown && dd) { dd.querySelector('a, button, [dropdown-toggle]').click(); clicked = true; await settle(700); }
  const rows = []; let ok = true;
  for (const h of handles) {
    const ah = await ax(h);
    const byKeys = [...reachedByKeys].some(e => e === h || h.contains(e));
    const good = byKeys && !!ah && ah.role === 'slider' && !!(ah.name || '').trim() && (ah.value !== undefined || ah.valuetext !== undefined);
    if (!good) ok = false;
    rows.push(label(h) + ': ' + axLine(ah) + (ah && ah.value !== undefined ? ', value ' + JSON.stringify(ah.value) : '') + (h.tabIndex >= 0 ? '' : ' (tabindex ' + h.tabIndex + ')') + '; reached by the keyboard in the filter: ' + byKeys);
  }
  if (clicked) { document.body.click(); await settle(400); }
  step('Read the date range slider\'s handles (' + handles.length + ')',
    'each is reached with the keyboard and is a slider with a name and a value',
    rows.join(' | '), ok, rows);
}

return finishPoint('1C');
