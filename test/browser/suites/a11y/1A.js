// 1A  Table of Contents menu (WCAG 2.1.1 Keyboard, 2.4.7 Focus Visible, 2.4.3 Focus Order)
// "With the keyboard alone, Tab to the menu button and activate it. Verify the
// button shows a visible focus indicator and that focus remains usable within
// the revealed menu rather than disappearing or moving behind it."
//
// Page: a work page (/work/thel), where the Table of Contents starts closed.
// The menu button is the old site's .collapse-archive; the menu it reveals is
// ul.blake-menu, whose top-level entries are its <li> children, each with a
// sub-menu (.dropdown-menu).
// Run: node a11ycheck.js --url /work/thel --lib lib.js --file 1A.js

await waitFor('.collapse-archive', 15000);
await waitFor(() => $$('ul.blake-menu > li').length >= 8 && $$('ul.blake-menu .dropdown-menu a').length > 20, 15000).catch(() => null);
await settle(1000);

const MENU = 'ul.blake-menu';
const inMenu = el => !!(el && el.closest(MENU));
const entries = $$(MENU + ' > li');
const menuShown = () => { const d = describeEl(MENU); return !!(d && d.shown && d.visible); };

// 1. Reach the button with Tab alone.
const r = await tabUntil(el => !!el.closest('.collapse-archive'), { max: 25 });
step('From the top of the page, press Tab until the Table of Contents button has focus',
  'the button is reached with Tab alone',
  r.el ? 'reached at Tab stop ' + r.count + ': ' + label(r.el) : 'not reached (' + r.ended + ' after ' + r.count + ' presses)',
  !!r.el, r.trail);
if (!r.el) return finishPoint('1A', { stoppedEarly: 'the button could not be reached with the keyboard' });
const toggle = r.el;

// 2. A visible focus indicator on the button.
let fv = await focusVisible();
step('Look at the button while it has keyboard focus (menu closed)',
  'it is drawn differently because it has focus (a visible focus indicator)',
  (fv.visible ? 'focus indicator seen' : 'no focus indicator') + ' (styles changed: ' + (fv.styleChanges.map(c => c.el + ' ' + c.prop + ' ' + c.unfocused + ' -> ' + c.focused).join('; ') || 'none') + '; pixels changed: ' + (fv.pixels ? fv.pixels.count : 'n/a') + (fv.screenshotReliable ? '' : ', pixel comparison unreliable') + ')',
  fv.visible, fv);

// 3. Activate it with Enter.
const shownBefore = menuShown();
await press('Enter');
await waitFor(() => menuShown(), 3000).catch(() => null);
await settle(400);
const shownAfter = menuShown();
step('Press Enter on the button',
  'the Table of Contents is revealed',
  'menu shown before: ' + shownBefore + ', after: ' + shownAfter + (shownAfter ? '' : ' (' + (describeEl(MENU) || {}).why + ')'),
  !shownBefore && shownAfter);

// 4. Focus after activation: still somewhere usable.
let f = focusInfo();
const focusOk = !f.none && f.visible && (active() === toggle || inMenu(active()));
step('Check where focus is right after the menu opened',
  'focus stays on the button or moves into the revealed menu, on something shown (not lost, not behind the menu)',
  f.none ? 'focus is on <body> (lost)' : label(active()) + (f.visible ? ', shown' : ', NOT shown: ' + (f.why || 'outside the window')),
  focusOk, f);
if (active() === toggle) {
  fv = await focusVisible();
  step('Look at the button after it opened the menu, still focused',
    'the focus indicator is still visible on the button',
    (fv.visible ? 'focus indicator seen' : 'no focus indicator') + ' (styles changed: ' + (fv.styleChanges.map(c => c.el + ' ' + c.prop).join('; ') || 'none') + '; pixels changed: ' + (fv.pixels ? fv.pixels.count : 'n/a') + ')',
    fv.visible, fv);
}

// 5. Move into the revealed menu with Tab.
const w = await tabWalk({ max: 45, fv: true, stopAt: el => !el.closest('nav.navbar-fixed-top') && !inMenu(el) });
const stops = w.stops.filter((s, k) => w.elements[k]);
const stopEls = w.elements.filter(Boolean);
const firstMenuIdx = stopEls.findIndex(inMenu);
step('Press Tab from the button, towards the revealed menu',
  'focus enters the revealed menu (an entry of ul.blake-menu gets focus)',
  firstMenuIdx >= 0 ? 'first menu entry reached at Tab stop ' + stops[firstMenuIdx].i + ' after the button: ' + stopLine(stops[firstMenuIdx])
    : 'no entry of the menu was ever focused; the stops after the button were: ' + stops.map(stopLine).join(' | '),
  firstMenuIdx >= 0, stops.map(stopLine));

// 6. Every entry of the menu reached, shown, with a visible indicator.
const menuStops = stops.filter((s, k) => inMenu(stopEls[k]));
const missing = entries.filter(li => !stopEls.some(el => li.contains(el))).map(li => (li.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40));
step('Keep pressing Tab through the revealed menu',
  'each of its ' + entries.length + ' top-level entries is reached',
  missing.length ? missing.length + ' of ' + entries.length + ' entries never got focus: ' + missing.join(' | ') : 'all ' + entries.length + ' entries reached',
  missing.length === 0 && entries.length > 0);
const badMenuStops = menuStops.filter(s => !s.visible || !s.fv || !s.fv.visible);
step('Look at each menu entry while it has focus',
  'each one is shown and has a visible focus indicator',
  menuStops.length === 0 ? 'no menu entry ever had focus, so none could be seen focused' : (badMenuStops.length ? badMenuStops.map(stopLine).join(' | ') : 'all ' + menuStops.length + ' menu stops shown with a focus indicator'),
  menuStops.length > 0 && badMenuStops.length === 0, menuStops.map(stopLine));
const hiddenStops = stops.filter(s => !s.visible);
step('Check every stop between the button and the end of the menu',
  'focus is never on something that cannot be seen',
  hiddenStops.length ? hiddenStops.map(stopLine).join(' | ') : 'all ' + stops.length + ' stops were shown',
  hiddenStops.length === 0);

// 7. Open a sub-menu with the keyboard and use it.
const firstEntry = entries[0];
let headingFocused = false;
if (firstMenuIdx >= 0) {
  // Go back to the first entry with Shift+Tab.
  const back = await tabUntil(el => el.closest(MENU + ' > li') === firstEntry && !el.closest('.dropdown-menu'), { max: 45, shift: true });
  headingFocused = !!back.el;
}
if (!headingFocused) {
  step('Open the first entry\'s sub-menu ("' + (firstEntry ? firstEntry.innerText.replace(/\s+/g, ' ').trim() : '?') + '") with the keyboard and move into it',
    'its items can be reached and are shown with a visible focus indicator',
    'not possible: the entry cannot be focused with the keyboard', false);
} else {
  await press('Enter');
  const sub = firstEntry.querySelector('.dropdown-menu');
  await waitFor(() => !!(sub && describeEl(sub).shown && describeEl(sub).visible), 3000).catch(() => null);
  await settle(300);
  const subShown = !!(sub && describeEl(sub).shown && describeEl(sub).visible);
  f = focusInfo();
  step('Press Enter on the first menu entry',
    'its sub-menu opens and focus stays on the entry or moves into the sub-menu',
    'sub-menu shown: ' + subShown + '; focus on ' + (f.none ? '<body>' : label(active())),
    subShown && !f.none && f.visible && !!active().closest(MENU + ' > li'));
  // Into the sub-menu: Tab, or the arrow key a menu button may use instead.
  let item = null, how = '';
  await press('Tab');
  if (active() && sub && sub.contains(active())) { item = active(); how = 'Tab'; }
  else {
    await tabUntil(el => el.closest(MENU + ' > li') === firstEntry && !el.closest('.dropdown-menu'), { max: 5, shift: true });
    await press('ArrowDown');
    if (active() && sub && sub.contains(active())) { item = active(); how = 'ArrowDown'; }
  }
  if (!item) {
    step('Move from the entry into its open sub-menu (Tab, or ArrowDown)', 'an item of the sub-menu gets focus',
      'neither Tab nor ArrowDown put focus in the sub-menu; focus is on ' + label(active()), false);
  } else {
    const d = focusInfo();
    const v = await focusVisible();
    step('Move from the entry into its open sub-menu (' + how + ')',
      'the first item gets focus, is shown (not hidden behind anything) and has a visible focus indicator',
      label(item) + (d.visible ? ', shown' : ', NOT shown: ' + d.why) + (d.covered ? ', covered by ' + d.covered : '') + ', focus indicator: ' + (v.visible ? 'yes' : 'no'),
      d.visible && !d.covered && v.visible, { d, v });
  }
  await press('Escape');
  await waitFor(() => !(sub && describeEl(sub).shown && describeEl(sub).visible), 3000).catch(() => null);
  await settle(300);
  f = focusInfo();
  const subGone = !(sub && describeEl(sub).shown && describeEl(sub).visible);
  step('Press Escape in the sub-menu',
    'the sub-menu closes and focus goes back to its entry (not lost)',
    'sub-menu closed: ' + subGone + '; focus on ' + (f.none ? '<body>' : label(active()) + (f.visible ? '' : ' (NOT shown)')),
    subGone && !f.none && f.visible && !!active().closest(MENU + ' > li'));
}

// 8. Close the menu with its button; focus must then not go to the hidden entries.
const backToToggle = await tabUntil(el => el === toggle, { max: 45, shift: true });
if (!backToToggle.el) {
  step('Shift+Tab back to the Table of Contents button and close the menu', 'the button is reached and closes the menu', 'the button was not reached with Shift+Tab', false, backToToggle.trail);
} else {
  await press('Enter');
  await waitFor(() => !menuShown(), 3000).catch(() => null);
  await settle(400);
  const closed = !menuShown();
  const after = await tabWalk({ max: 15, fv: false, stopAt: el => !el.closest('nav.navbar-fixed-top') });
  const hiddenAfter = after.stops.filter(s => !s.none && !s.returned && !s.stuck && !s.visible);
  step('Close the menu with Enter on its button, then press Tab on through the banner',
    'the menu is hidden, and Tab does not land on its hidden entries (or anything else that cannot be seen)',
    'menu hidden: ' + closed + '; hidden stops: ' + (hiddenAfter.length ? hiddenAfter.map(stopLine).join(' | ') : 'none'),
    closed && hiddenAfter.length === 0, after.stops.map(stopLine));
}

return finishPoint('1A');
