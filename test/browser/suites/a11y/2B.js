// 2B  Expandable navigation menu (WCAG 4.1.2 Name, Role, Value)
// "Inspect the Table of Contents toggle. If implemented as a custom expandable
// control, verify that its accessible name and expanded/collapsed state are
// communicated accurately."
//
// Page: a work page (/work/thel), Table of Contents closed at first.
// The toggle is the old site's .collapse-archive (tooltip "Open/Close Table of
// Contents", classes menu-open / menu-closed); the menu it shows and hides is
// ul.blake-menu, whose eight entries each open a sub-menu (.dropdown-menu):
// they are expandable controls of the same menu and are checked the same way.
// Everything is read from the browser's accessibility tree (ax()), not from
// attributes, so any correct technique passes.
// Run: node a11ycheck.js --url /work/thel --lib lib.js --file 2B.js

await waitFor('.collapse-archive', 15000);
await waitFor(() => $$('ul.blake-menu > li').length >= 8 && $$('ul.blake-menu .dropdown-menu a').length > 20, 15000).catch(() => null);
await settle(1000);

const MENU = 'ul.blake-menu';
const menuShown = () => { const d = describeEl(MENU); return !!(d && d.shown && d.visible); };
const toggle = $('.collapse-archive');

// 1. Name and role.
let a = await ax(toggle);
const name = (a && a.name || '').trim();
step('Read the Table of Contents toggle in the accessibility tree',
  'role button, and a name that says what it opens (mentions the contents, menu or navigation)',
  axLine(a),
  !!a && !a.ignored && a.role === 'button' && /content|menu|navigation/i.test(name));

// 2. Collapsed state while closed.
step('Read its state while the Table of Contents is closed',
  'collapsed is announced (expanded = false) and the menu is indeed not shown',
  'expanded: ' + (a && 'expanded' in a ? JSON.stringify(a.expanded) : 'not given') + '; menu shown: ' + menuShown(),
  !!a && a.expanded === false && !menuShown());

// 3. Open it with the keyboard.
const r = await tabUntil(el => el === toggle, { max: 25 });
let how = 'keyboard (Tab ' + r.count + ', then Enter)';
keyStep('Reach the Table of Contents toggle with Tab to open it with Enter', !!r.el, r.el ? 'reached at Tab stop ' + r.count : 'not reached with Tab; opened with a scripted click instead', r.trail);
if (r.el) await press('Enter'); else { toggle.click(); how = 'SCRIPTED CLICK (Tab did not reach the toggle)'; }
await waitFor(() => menuShown(), 3000).catch(() => null);
await settle(400);
a = await ax(toggle);
step('Open the Table of Contents (' + how + ') and read the toggle again',
  'expanded is announced (expanded = true) and the menu is shown',
  'expanded: ' + (a && 'expanded' in a ? JSON.stringify(a.expanded) : 'not given') + '; menu shown: ' + menuShown() + '; ' + axLine(a),
  !!a && a.expanded === true && menuShown());

// 4. The menu's entries: name, role, collapsed / expanded state of each.
const entries = $$(MENU + ' > li');
const heads = entries.map(li => li.querySelector('a, button, [role=button], [tabindex]'));
const rows = [];
let namesOk = true, collapsedOk = true, expandedOk = true, roleMatchOk = true, keyboardUsed = 0;
const notByKeys = [];
const POPUP_ROLES = { menu: ['menu'], true: ['menu'], listbox: ['listbox'], tree: ['tree'], grid: ['grid'], dialog: ['dialog'] };
for (let k = 0; k < heads.length; k++) {
  const h = heads[k];
  const row = { entry: (entries[k].innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40) };
  if (!h) { row.problem = 'no control in this entry'; namesOk = collapsedOk = expandedOk = false; rows.push(row); continue; }
  const before = await ax(h);
  row.closed = axLine(before);
  if (!before || before.ignored || !(before.name || '').trim() || !/^(button|link|menuitem|tab)$/.test(before.role)) namesOk = false;
  if (!before || before.expanded !== false) collapsedOk = false;
  // Open it: with the keyboard if Tab gets there, else with a click (said so).
  let opened = 'click';
  const sub = entries[k].querySelector('.dropdown-menu');
  const tr = await tabUntil(el => el === h, { max: k === 0 ? 30 : 6 });
  if (tr.el) { await press('Enter'); opened = 'Enter'; keyboardUsed++; } else { h.click(); notByKeys.push(row.entry); }
  await waitFor(() => !!(sub && describeEl(sub).shown && describeEl(sub).visible), 2000).catch(() => null);
  await settle(300);
  const after = await ax(h);
  const subShown = !!(sub && describeEl(sub).shown && describeEl(sub).visible);
  row.open = (opened === 'click' ? '[opened with a click] ' : '[opened with Enter] ') + axLine(after) + '; sub-menu shown: ' + subShown;
  if (!after || after.expanded !== true || !subShown) expandedOk = false;
  // What the entry says will open, and what does.
  const hp = after && after.haspopup;
  if (hp && hp !== 'false' && sub) {
    const subAx = await ax(sub);
    // The sub-menu's working entries (its headings, role "presentation", are not items).
    const items = [...sub.querySelectorAll('a, button, [role^=menuitem]')].filter(e => describeEl(e).shown).slice(0, 3);
    const itemAx = [];
    for (const it of items) itemAx.push(await ax(it));
    const want = POPUP_ROLES[hp] || [];
    const okRole = subAx && want.includes(subAx.role) && (hp !== 'menu' && hp !== 'true' || itemAx.every(x => x && /^menuitem/.test(x.role)));
    if (!okRole) roleMatchOk = false;
    row.popup = 'haspopup=' + hp + '; the sub-menu is ' + axLine(subAx) + '; its first items: ' + itemAx.map(x => x ? x.role + ' "' + (x.name || '').trim().slice(0, 25) + '"' : 'none').join(', ');
  }
  // Close it again.
  if (opened === 'Enter') await press('Escape'); else h.click();
  await settle(400);
  if (sub && describeEl(sub).shown && describeEl(sub).visible) { document.body.click(); await settle(300); }
  rows.push(row);
}
keyStep('Reach each of the ' + heads.length + ' menu entries with Tab to open its sub-menu with Enter', heads.length > 0 && notByKeys.length === 0,
  keyboardUsed + ' of ' + heads.length + ' reached with Tab' + (notByKeys.length ? '; opened with a scripted click instead: ' + notByKeys.join(' | ') : ''));
step('Read each of the ' + heads.length + ' menu entries while closed',
  'each is a control (button / link / menuitem / tab) with a name',
  rows.map(rw => rw.entry + ': ' + (rw.closed || rw.problem)).join(' | '), namesOk && heads.length > 0, rows);
step('Read each entry\'s state while its sub-menu is closed',
  'collapsed is announced (expanded = false)',
  rows.map(rw => rw.entry + ': ' + (rw.closed || rw.problem)).join(' | '), collapsedOk && heads.length > 0);
step('Open each entry\'s sub-menu (with the keyboard where Tab reaches the entry: ' + keyboardUsed + ' of ' + heads.length + ') and read the entry again',
  'expanded is announced (expanded = true) while the sub-menu is shown',
  rows.map(rw => rw.entry + ': ' + rw.open).join(' | '), expandedOk && heads.length > 0);
step('Compare what each entry says it opens (haspopup) with what opens',
  'an entry announced as opening a menu opens something with role menu whose items are menuitems (an entry that does not announce a pop-up needs no such match)',
  rows.map(rw => rw.entry + ': ' + (rw.popup || 'no pop-up announced')).join(' | '), roleMatchOk);

// 5. Close the Table of Contents again: the state follows.
const back = await tabUntil(el => el === toggle, { max: 45, shift: true });
let how2 = 'Shift+Tab back, Enter';
keyStep('Shift+Tab back to the Table of Contents toggle to close it with Enter', !!back.el, back.el ? 'reached' : 'not reached with Shift+Tab; closed with a scripted click instead', back.trail);
if (back.el) await press('Enter'); else { toggle.click(); how2 = 'SCRIPTED CLICK (Shift+Tab did not get back to the toggle)'; }
await waitFor(() => !menuShown(), 3000).catch(() => null);
await settle(400);
a = await ax(toggle);
step('Close the Table of Contents (' + how2 + ') and read the toggle again',
  'collapsed is announced again (expanded = false) and the menu is hidden',
  'expanded: ' + (a && 'expanded' in a ? JSON.stringify(a.expanded) : 'not given') + '; menu shown: ' + menuShown(),
  !!a && a.expanded === false && !menuShown());

return finishPoint('2B');
