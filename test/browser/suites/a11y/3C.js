// 3C  Search filters and results (WCAG 2.4.3 Focus Order)
// "Navigate from search input to filters and results. After changing a
// filter, verify that focus does not unexpectedly relocate and that the
// resulting controls follow a logical sequence."
//
// Page: the search page (/search?search=tyger), at 1400 px and 1024 px.
// By the old site's class names: the search field is in the banner
// (form[role=search] input); the filters are the drop-downs of #searchOptions
// (Date, Type, Medium) with check boxes and a date range in them; the results
// are the rows of #search (app-search-results: a drop-down naming the kind of
// match, then .search-result-item entries, then a preview box).
// Run: node a11ycheck.js --url '/search?search=tyger' --lib lib.js --file 3C.js

await waitFor('#searchOptions', 15000);
await waitFor(() => !document.body.innerText.includes('Search in progress') && $$('app-search-results .dropdown-toggle').length > 0, 30000).catch(() => null);
await settle(1500);

const field = () => $('form[role=search] input.form-control, form[role=search] input');
const isFilter = el => !!(el && el.closest('#searchOptions'));
const isResult = el => !!(el && el.closest('#search'));
const kind = el => !el ? 'none' : el === field() ? 'field' : isFilter(el) ? 'filters' : isResult(el) ? 'results' : el.closest('nav.navbar-fixed-top') ? 'banner' : 'other';

const round = async (W) => {
  const tag = '[' + W + ' px] ';
  let r = await tabUntil(el => el === field(), { max: 30 });
  if (!r.el) r = await tabUntil(el => el === field(), { max: 80, shift: true });
  step(tag + 'Press Tab until the search field has focus', 'reached with Tab', r.el ? 'reached' + (r.count ? ' (' + r.count + ' presses)' : '') : 'not reached', !!r.el, r.trail);
  if (!r.el) return null;
  const w = await tabWalk({ max: 150, fv: false, stopAt: el => !!el.closest('footer, .footer') });
  const E = w.elements, S = w.stops;
  const idx = E.map((e, k) => k).filter(k => E[k]);
  const kinds = idx.map(k => kind(E[k]));
  note(tag + 'Tab walk from the search field: ended ' + w.ended, S.map((s, k) => stopLine(s) + ' [' + kind(E[k]) + ']'));
  const firstFilter = kinds.indexOf('filters'), firstResult = kinds.indexOf('results');
  step(tag + 'Press Tab from the search field on through the page',
    'the filters (Date, Type, Medium) come after the search field and before the results',
    'first filter stop: ' + (firstFilter < 0 ? 'none (no filter reached)' : '#' + S[idx[firstFilter]].i) + '; first result stop: ' + (firstResult < 0 ? 'none' : '#' + S[idx[firstResult]].i),
    firstFilter >= 0 && (firstResult < 0 || firstFilter < firstResult));
  // Every filter and every row of results is in the walk.
  const toggles = $$('#searchOptions .dropdown').filter(d => describeEl(d).shown);
  const rows = $$('#search app-search-results, #search .search-result-row').filter(x => describeEl(x).shown);
  const missF = toggles.filter(d => !E.some(e => e && d.contains(e))).map(d => d.innerText.trim().split(/\s+/)[0]);
  const shownRows = $$('#search .search-result-row').filter(x => describeEl(x).shown);
  const missR = shownRows.filter(row => !E.some(e => e && row.contains(e))).map(row => { const h = row.previousElementSibling; return (h && h.innerText || row.id || 'row').trim().slice(0, 30); });
  step(tag + 'Check what the walk reached',
    'every filter (' + toggles.length + ') and the entries of every row of results (' + shownRows.length + ' rows) are reached',
    (missF.length ? 'filters not reached: ' + missF.join(', ') : 'all filters reached') + '; ' + (missR.length ? 'rows whose entries were not reached: ' + missR.join(' | ') : 'entries of every row reached'),
    missF.length === 0 && missR.length === 0 && toggles.length > 0 && shownRows.length > 0);
  // The sequence: field, (banner buttons), filters, results; and within each, screen order.
  // The walk starts on the field (reached above) and tabWalk records only the stops after
  // its starting element, so the field is put at the head of the sequence here.
  const seqKinds = ['field'];
  for (const k of kinds) if (k !== seqKinds[seqKinds.length - 1]) seqKinds.push(k);
  const breaks = orderBreaks(idx.filter(k => ['filters', 'results'].includes(kind(E[k]))).map(k => S[k]));
  step(tag + 'Compare the order of the stops with the page',
    'field, then filters, then results, without going back and forth; within the filters and the results, the order they are drawn in',
    'groups in order: ' + seqKinds.join(' > ') + (breaks.length ? '; out of screen order: ' + breaks.slice(0, 8).join(' | ') + (breaks.length > 8 ? ' (+' + (breaks.length - 8) + ')' : '') : '; in screen order'),
    breaks.length === 0 && JSON.stringify(seqKinds.filter(k => k !== 'banner' && k !== 'other')) === JSON.stringify(['field', 'filters', 'results']));
  const hidden = idx.filter(k => !S[k].visible && kind(E[k]) !== 'other');
  step(tag + 'Check each stop', 'focus is never on something that cannot be seen',
    hidden.length ? hidden.map(k => stopLine(S[k])).join(' | ') : 'all shown', hidden.length === 0);
  return { E, S };
};

await round(1400);

// The same at 1024 px, before any filter is changed.
await setViewport(1024, 800);
await settle(1500);
window.scrollTo(0, 0);
await round(1024);
await setViewport(1400, 900);
await settle(1500);

// Change filters with the keyboard and see where focus goes.
const changeFilter = async (filterName, boxText) => {
  const dd = $$('#searchOptions .dropdown').find(d => d.innerText.trim().startsWith(filterName));
  if (!dd) { step('Change the ' + filterName + ' filter', 'present', 'no such filter', false); return; }
  const tgl = dd.querySelector('a, button, [dropdown-toggle]');
  const menu = dd.querySelector('.dropdown-menu');
  const menuOpen = () => { const d = describeEl(menu); return !!(d && d.shown && d.visible); };
  let how = 'keyboard';
  let r = await tabUntil(el => el === tgl, { max: 60, shift: true });
  if (!r.el) r = await tabUntil(el => el === tgl, { max: 60 });
  let openedByKeys = false;
  if (r.el) { await press('Enter'); await waitFor(menuOpen, 3000).catch(() => null); await settle(300); openedByKeys = menuOpen(); }
  keyStep('Reach the ' + filterName + ' filter\'s toggle with Tab / Shift+Tab and open it with Enter', openedByKeys,
    r.el ? 'reached; menu shown after Enter: ' + menuOpen() : 'the toggle was not reached with Tab or Shift+Tab (' + axLine(await ax(tgl)) + ')', r.trail);
  if (!openedByKeys) {
    how = 'SCRIPT (the filter was not opened with the keyboard: opened with a click and the box focused by script; only the key press that changes it is real)';
    if (!menuOpen()) { tgl.click(); await waitFor(menuOpen, 3000).catch(() => null); await settle(300); }
  }
  const findBox = () => { const m = dd.isConnected ? dd.querySelector('.dropdown-menu') : null; const d2 = m ? dd : $$('#searchOptions .dropdown').find(d => d.innerText.trim().startsWith(filterName)); const m2 = d2 && d2.querySelector('.dropdown-menu'); return m2 ? [...m2.querySelectorAll('li')].filter(li => li.innerText.trim().startsWith(boxText)).map(li => li.querySelector('input, [role=checkbox], button'))[0] : null; };
  const box = findBox();
  if (!box) { step('Change the ' + filterName + ' filter ("' + boxText + '")', 'the box is there', 'not found', false); return; }
  let onBox = false;
  if (openedByKeys) { const t = await tabUntil(el => el === box, { max: 15 }); onBox = !!t.el; if (!onBox) { for (let n = 0; n < 15 && active() !== box; n++) await press('ArrowDown'); onBox = active() === box; } }
  keyStep('Move to the "' + boxText + '" box of the ' + filterName + ' filter with Tab or the arrow keys', onBox,
    onBox ? 'reached with the keyboard' : (openedByKeys ? 'Tab and ArrowDown did not reach it' : 'not tried: the filter was not opened with the keyboard') + ' (' + axLine(await ax(box)) + ')');
  if (!onBox) { box.focus(); onBox = active() === box; if (openedByKeys) how = 'keyboard to open, SCRIPT to focus the box (Tab and ArrowDown did not reach it)'; }
  const checkedOf = async b => b.checked !== undefined ? b.checked : (await ax(b)).checked;
  const before = await checkedOf(box);
  await press('Space');
  // A filter on dates searches again: wait for that search to start and finish.
  await waitFor(() => document.body.innerText.includes('Search in progress'), 1500).catch(() => null);
  await waitFor(() => !document.body.innerText.includes('Search in progress') && $$('app-search-results .dropdown-toggle').length > 0, 30000).catch(() => null);
  await settle(800);
  // The page may have drawn the filter again: read the box that is there now (found by its text).
  const box2 = box.isConnected ? box : findBox();
  const menu2 = box2 ? box2.closest('.dropdown-menu') : menu;
  const after = box2 ? await checkedOf(box2) : '(no such box any more)';
  const f = focusInfo();
  const where = f.none ? '<body> (focus lost)' : label(active()) + (active() === box2 ? ' (the box itself)' : menu2 && menu2.contains(active()) ? ' (in the same filter)' : ' (ELSEWHERE)') + (f.visible ? '' : ', NOT shown: ' + (f.why || 'outside the window'));
  step('Change the ' + filterName + ' filter: Space on "' + boxText + '" [' + how + ']',
    'the box changes, and focus stays on it (or in the same filter), shown, after the page has updated',
    'checked ' + JSON.stringify(before) + ' -> ' + JSON.stringify(after) + (box2 !== box ? ' (read from the box drawn again: ' + (box2 ? 'found by its text' : 'not found') + ')' : '') + '; focus now on ' + where,
    !!box2 && typeof after === 'boolean' && before !== after && !f.none && f.visible && (active() === box2 || !!(menu2 && menu2.contains(active()))));
  // The next stops go on from there, in order: not back to the top, not elsewhere.
  const next = [];
  for (let n = 0; n < 5; n++) { await press('Tab'); const e = active(); next.push(e); if (!e) break; }
  const nk = next.map(kind);
  // Onward only: filters, then results, then the page footer; never back up to the banner, never lost.
  const RANK = { filters: 1, results: 2, other: 3 };
  const ranks = nk.map(k => RANK[k] || 0);
  const okNext = next.length > 0 && ranks.every(x => x > 0) && ranks.every((x, k) => k === 0 || x >= ranks[k - 1]);
  step('Press Tab 5 times after the change',
    'focus goes on through the rest of the filter, the other filters, then the results and what follows them (not back to the banner or the top, not lost)',
    next.map(e => (e ? label(e) : '<body>') + ' [' + kind(e) + ']').join(' > '), okNext);
  await press('Escape'); await settle(300);
  document.body.click(); await settle(300);
};
await changeFilter('Type', 'Title');
// Printing Date switched on (Composition Date stays on): a new search. (Switching
// Composition Date off leaves no date field, and the API answers that with an error.)
await changeFilter('Date', 'Printing Date');

return finishPoint('3C', { windows: ['1400x900', '1024x800'] });
