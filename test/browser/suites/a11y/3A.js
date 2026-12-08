// 3A  Table of Contents navigation (WCAG 2.4.3 Focus Order)
// "Open the Table of Contents and move through the options using Tab and
// Shift+Tab. Verify the sequence follows the intended navigation and does not
// unexpectedly jump into unrelated page content."
//
// Page: a work page (/work/thel), Table of Contents closed at first; done at a
// 1400 px wide window and again at 1024 px (the banner is laid out differently).
// The toggle is the old site's .collapse-archive; the menu it reveals is
// ul.blake-menu (top-level entries: its <li> children, each with a sub-menu
// .dropdown-menu). The banner is nav.navbar-fixed-top; anything outside it is
// page content.
// Run: node a11ycheck.js --url /work/thel --lib lib.js --file 3A.js

await waitFor('.collapse-archive', 15000);
await waitFor(() => $$('ul.blake-menu > li').length >= 8 && $$('ul.blake-menu .dropdown-menu a').length > 20, 15000).catch(() => null);
await settle(1000);

const MENU = 'ul.blake-menu', BANNER = 'nav.navbar-fixed-top';
const inMenu = el => !!(el && el.closest(MENU));
const inBanner = el => !!(el && el.closest(BANNER));
const menuShown = () => { const d = describeEl(MENU); return !!(d && d.shown && d.visible); };
const entries = $$(MENU + ' > li');
const toggle = $('.collapse-archive');

const round = async (W) => {
  const tag = '[' + W + ' px] ';
  // Get to the toggle with the keyboard.
  let r = active() === toggle ? { el: toggle, count: 0 } : await tabUntil(el => el === toggle, { max: 30 });
  if (!r.el) r = await tabUntil(el => el === toggle, { max: 60, shift: true });
  if (!r.el) {
    step(tag + 'Reach the Table of Contents button with Tab or Shift+Tab', 'it can be reached', 'not reached', false, r.trail);
    return;
  }
  // Start from a closed menu, so that the step below measures an Enter that opens it
  // (after the first round the menu may still be open).
  let closedFirst = '';
  if (menuShown()) {
    await press('Enter');
    await waitFor(() => !menuShown(), 3000).catch(() => null);
    await settle(300);
    closedFirst = 'menu was open; Enter on the button closed it: ' + !menuShown() + '; then ';
  }
  const shownBefore = menuShown();
  await press('Enter');
  await waitFor(() => menuShown(), 3000).catch(() => null);
  await settle(500);
  step(tag + 'Open the Table of Contents with Enter on its button', 'the menu is shown', closedFirst + 'menu shown before Enter: ' + shownBefore + ', after: ' + menuShown(), !shownBefore && menuShown());

  // Forward through the banner and the menu, until focus leaves the banner.
  const w = await tabWalk({ max: 50, fv: false, stopAt: el => !inBanner(el) });
  const E = w.elements, S = w.stops;
  const idx = E.map((e, k) => k).filter(k => E[k]);
  const firstContent = idx.find(k => !inBanner(E[k]));
  const menuIdx = idx.filter(k => inMenu(E[k]));
  const lines = S.map(stopLine);

  step(tag + 'Press Tab once from the Table of Contents button',
    'focus goes to the first entry of the menu that just opened, not to something else',
    E[0] ? stopLine(S[0]) + (inMenu(E[0]) ? ' (in the menu)' : ' (NOT in the menu)') : 'focus left the page',
    !!E[0] && inMenu(E[0]) && !!E[0].closest(MENU + ' > li') && E[0].closest(MENU + ' > li') === entries[0], lines);

  const beforeContent = firstContent === undefined ? E.filter(Boolean) : E.slice(0, firstContent).filter(Boolean);
  const missing = entries.filter(li => !beforeContent.some(e => li.contains(e)));
  step(tag + 'Keep pressing Tab until focus leaves the banner',
    'all ' + entries.length + ' entries of the menu come before any page content',
    missing.length ? missing.length + ' of ' + entries.length + ' entries were not reached before focus went into the page' + (firstContent !== undefined ? ' (at stop #' + S[firstContent].i + ': ' + stopLine(S[firstContent]) + ')' : '') + ': ' + missing.map(li => li.innerText.replace(/\s+/g, ' ').trim().slice(0, 30)).join(' | ')
      : 'all entries reached before page content', missing.length === 0 && entries.length > 0, lines);

  const contiguous = menuIdx.length > 0 && menuIdx[menuIdx.length - 1] - menuIdx[0] === menuIdx.length - 1;
  const breaks = orderBreaks(menuIdx.map(k => S[k]));
  step(tag + 'Compare the order of the menu stops with the order of the entries on screen',
    'the menu entries are visited one after another (nothing unrelated in between), in the order they are drawn (left to right, then down)',
    menuIdx.length === 0 ? 'no menu entry was ever focused' : (contiguous ? 'one run of ' + menuIdx.length + ' stops' : 'interrupted by other stops') + (breaks.length ? '; out of screen order: ' + breaks.join(' | ') : '; in screen order'),
    menuIdx.length > 0 && contiguous && breaks.length === 0);

  const hidden = idx.filter(k => !S[k].visible);
  step(tag + 'Check each stop of this walk',
    'focus is never on something that cannot be seen',
    hidden.length ? hidden.map(k => stopLine(S[k])).join(' | ') : 'all ' + idx.length + ' stops shown', hidden.length === 0);

  // Back with Shift+Tab: the same stops, reversed, to the toggle.
  const lastBanner = idx.filter(k => inBanner(E[k])).pop();
  if (firstContent !== undefined) await press('Tab', { shift: true }); // from the page content back into the banner
  const back = [];
  for (let n = 0; n < 50; n++) {
    const el = active();
    back.push(el);
    if (!el || el === toggle) break;
    await press('Tab', { shift: true });
  }
  const forward = [toggle, ...idx.filter(k => k <= (lastBanner === undefined ? -1 : lastBanner)).map(k => E[k])];
  const expected = forward.slice().reverse();
  const same = back.length === expected.length && back.every((el, k) => el === expected[k]);
  step(tag + 'From the last stop of the banner, press Shift+Tab back to the Table of Contents button',
    'Shift+Tab goes back through the menu entries, the same stops in reverse order',
    (same ? 'same stops in reverse (' + back.length + ')' : 'different: back = ' + back.map(label).join(' > ') + '; forward reversed = ' + expected.map(label).join(' > ')) + (menuIdx.length ? '' : '; but no menu entry is among them'),
    same && menuIdx.length > 0);

  return { E, S, menuIdx };
};

const r1 = await round(1400);

// Inside a sub-menu (at 1400): the first entry's.
const first = entries[0];
const sub = first && first.querySelector('.dropdown-menu');
const head = r1 && r1.menuIdx.length ? r1.E[r1.menuIdx[0]] : null;
if (!head || !first.contains(head)) {
  step('[1400 px] Open the first entry\'s sub-menu ("' + (first ? first.innerText.replace(/\s+/g, ' ').trim().slice(0, 30) : '?') + '") and Tab through it',
    'its items are visited in screen order, and after the last one focus goes on to the next entry of the menu',
    'not possible: the entry cannot be reached with the keyboard', false);
} else {
  const t = await tabUntil(el => el === head, { max: 30 });
  if (!t.el) step('[1400 px] Tab from the Table of Contents button back to the first entry', 'it is reached', 'not reached', false, t.trail);
  await press('Enter');
  await waitFor(() => { const d = describeEl(sub); return d && d.shown && d.visible; }, 3000).catch(() => null);
  await settle(400);
  // The sub-menu's working items and the order a reader follows on screen, from their boxes
  // (the lists of works are laid out in CSS columns at 768 px and wider: down the first
  // column, then down the second).
  const subItems = [...sub.querySelectorAll('a, button, [role^=menuitem]')].filter(e => describeEl(e).shown);
  const ro = readingOrder(subItems, sub);
  const w = await tabWalk({ max: 120, fv: false, stopAt: el => !sub.contains(el) });
  const E = w.elements, S = w.stops;
  const items = E.map((e, k) => k).filter(k => E[k] && sub.contains(E[k]));
  const after = E.map((e, k) => k).find(k => E[k] && !sub.contains(E[k]));
  const visited = items.map(k => E[k]);
  const breaks = orderBreaksBy(visited, ro.order);
  const hidden = items.filter(k => !S[k].visible);
  const notVisited = subItems.filter(e => !visited.some(v => v === e || e.contains(v)));
  step('[1400 px] Open the first entry\'s sub-menu with Enter and Tab through its items',
    'all its items are visited, shown, in the order a reader follows on screen (layout from the item boxes: ' + (ro.layout === 'columns' ? ro.columns.length + ' columns (column-count ' + ro.columnCount + ', at x ' + ro.columns.map(c => c.x + ': ' + c.n + ' items').join(', ') + '): down each column, then the next' : 'rows: left to right, then down') + ')',
    'sub-menu shown: ' + (() => { const d = describeEl(sub); return !!(d && d.shown && d.visible); })() + '; ' + items.length + ' of ' + subItems.length + ' items visited' + (notVisited.length ? ' (not visited: ' + notVisited.slice(0, 5).map(label).join(' | ') + (notVisited.length > 5 ? ' ...' : '') + ')' : '') + (hidden.length ? '; NOT shown: ' + hidden.map(k => stopLine(S[k])).join(' | ') : '') + (breaks.length ? '; out of reading order: ' + breaks.join(' | ') : (items.length ? '; in reading order' : '')),
    items.length > 0 && notVisited.length === 0 && hidden.length === 0 && breaks.length === 0);
  step('[1400 px] Press Tab after the last item of the sub-menu',
    'focus goes on to the next entry of the menu (not into the page behind the open sub-menu)',
    after === undefined ? 'focus left the page' : stopLine(S[after]) + (inMenu(E[after]) ? ' (in the menu)' : ' (NOT in the menu)'),
    after !== undefined && inMenu(E[after]));
}

// The same walk at 1024 px, from a known state: no sub-menu left open by the part above
// (Escape first; if that does not close it, a scripted click on the page, which is only a
// reset between rounds and is not scored).
if (sub && describeEl(sub).shown) {
  await press('Escape'); await settle(400);
  if (describeEl(sub).shown) { note('reset before the 1024 px round: Escape did not close the first sub-menu; closed with a scripted click on the page'); document.body.click(); await settle(400); }
}
await setViewport(1024, 800);
await settle(1000);
await round(1024);

return finishPoint('3A');
