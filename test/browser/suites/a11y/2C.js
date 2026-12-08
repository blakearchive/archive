// 2C  Image information and comparison panels (WCAG 4.1.2 Name, Role, Value)
// "Check any custom pop-up or dialog for an accessible name, role, and state
// where needed. For a genuine dialog, appropriate dialog semantics and an
// accessible title may be necessary."
//
// Page: a copy page in the object viewer (/copy/thel.b?descId=thel.b.illbk.02).
// The panels and pop-ups of that page, by the old site's class names:
//   A. the information tray beside the image: its Open/Close control
//      (.tray-toggle) and its three sections (#object-detail-tray .panel-heading,
//      Diplomatic Transcription / Illustration Description / Editors' Notes);
//   B. the dialogs: True Size (first use asks for the screen size), the "?"
//      help of the banner, the copyright sign under the image (.object-subtitle a,
//      use restriction);
//   C. the information tabs under the object (#archive-tabs .nav-tabs: Objects
//      in Copy, Copy Information, Electronic Edition Information, ...);
//   D. the comparison: objects ticked in a "same matrix / similar design" tab
//      (.select-for-compare-wrapper) and shown with "Compare Selected Objects"
//      (.compare-selected-objects) in #compare.
// Dialogs are found by role in the accessibility tree (axFind), states read
// from it (ax), so any correct technique passes. Where the keyboard cannot
// open something the check says so (a failed step) and opens it with a click
// to inspect it all the same; each step says which way it was opened.
// Run: node a11ycheck.js --url '/copy/thel.b?descId=thel.b.illbk.02' --lib lib.js --file 2C.js

await waitFor('#object-tools button', 15000);
await settle(1500);

const reach = async (target, max = 50) => {
  if (!target) return null;
  if (active() === target) return target;
  let r = await tabUntil(el => el === target || target.contains(el), { max });
  if (!r.el) r = await tabUntil(el => el === target || target.contains(el), { max: max + 20, shift: true });
  return r.el;
};
const shownIn = el => { const d = el && describeEl(el); return !!(d && d.shown && d.visible); };
const NAMED_ROLES = /^(region|dialog|alertdialog|group|complementary|main|article|document|application|figure|navigation|tabpanel|form|search)$/;

// ---------- A. The information tray ----------
const trayToggle = $('.tray-toggle');
const tray = $('#object-detail-tray');
if (!trayToggle) step('A. Find the information tray\'s Open/Close control (.tray-toggle)', 'present', 'not on the page', false);
else {
  let a = await ax(trayToggle);
  const trayOpen = () => { const h = $('#object-detail-tray .panel-heading'); return shownIn(h); };
  step('A. Read the tray\'s Open/Close control in the accessibility tree (tray closed)',
    'a control (button) with a name, announcing collapsed (expanded = false)',
    axLine(a) + '; tray shown: ' + trayOpen(),
    !!a && !a.ignored && a.role === 'button' && !!(a.name || '').trim() && a.expanded === false && !trayOpen());
  const k = await reach(trayToggle, 40);
  let how = 'Enter';
  keyStep('A. Reach the tray\'s Open/Close control with Tab / Shift+Tab to open the tray with Enter', !!k, k ? 'reached' : 'not reached; opened with a scripted click instead');
  if (k) await press('Enter'); else { trayToggle.click(); how = 'a SCRIPTED CLICK (Tab does not reach it)'; }
  await waitFor(() => trayOpen(), 3000).catch(() => null);
  await settle(600);
  a = await ax(trayToggle);
  step('A. Open the tray with ' + how + ' and read the control again',
    'expanded = true, and the tray is shown',
    axLine(a) + '; tray shown: ' + trayOpen(), !!a && a.expanded === true && trayOpen());
  // The tray as a whole: identified as a region / panel with a name, or named by the control's "controls" relation.
  const trayAx = await ax(tray);
  const controls = a && a.states && a.states.controls;
  step('A. Read the opened tray itself',
    'it is identified as a panel: a role such as region / complementary / dialog / group with a name, or the control points to it (controls)',
    axLine(trayAx) + (controls ? '; control points to: ' + JSON.stringify(controls) : '; the control points to nothing'),
    !!trayAx && ((NAMED_ROLES.test(trayAx.role) && !!(trayAx.name || '').trim()) || !!(controls && controls.length)));
  // Its sections.
  const heads = $$('#object-detail-tray .panel-heading').map(h => h.querySelector('a, button, [role=button], [tabindex]')).filter(Boolean);
  const rows = []; let headsOk = heads.length > 0; let opened = 0; const headsByClick = [];
  for (const h of heads) {
    const before = await ax(h);
    const panel = h.closest('.panel') && h.closest('.panel').querySelector('.panel-collapse');
    const r = await reach(h, 15);
    let how2 = 'Enter';
    if (r) await press('Enter'); else { h.click(); how2 = 'scripted click'; headsByClick.push(label(h)); }
    await waitFor(() => shownIn(panel), 3000).catch(() => null);
    await settle(500);
    const after = await ax(h);
    const panelShown = shownIn(panel);
    if (panelShown) opened++;
    const ok = !!before && !before.ignored && !!(before.name || '').trim() && before.expanded === false && after && after.expanded === true && panelShown;
    if (!ok) headsOk = false;
    rows.push(label(h) + ' [' + how2 + ']: closed: ' + axLine(before) + ' -> open: ' + axLine(after) + '; its panel shown: ' + panelShown);
  }
  keyStep('A. Reach each of the tray\'s ' + heads.length + ' section headings with Tab / Shift+Tab to open it with Enter', heads.length > 0 && headsByClick.length === 0,
    (heads.length - headsByClick.length) + ' of ' + heads.length + ' reached' + (headsByClick.length ? '; opened with a scripted click instead: ' + headsByClick.join(' | ') : ''));
  step('A. Open each of the tray\'s ' + heads.length + ' sections (with the keyboard where Tab reaches it) and read its heading control before and after',
    'each heading control has a name and announces collapsed, then expanded while its section is shown',
    rows.join(' | ') || 'no section headings found', headsOk, rows);
  // Close the tray again.
  if (k) { const kk = await reach(trayToggle, 40); if (kk) await press('Enter'); else trayToggle.click(); } else trayToggle.click();
  await settle(900);
}

// ---------- B. Dialogs ----------
const checkDialog = async (what, trigger, opener) => {
  // opener: async () => 'Enter' | 'click' | null (null: could not open)
  const how = await opener();
  if (!how) { step('B. ' + what + ': open it', 'it opens', 'could not be opened', false); return; }
  // Wait for something that looks like a pop-up to be drawn (a role dialog is looked for just below).
  await waitFor(() => $$('.modal, .modal-dialog, [role=dialog], [role=alertdialog], dialog[open]').some(shownIn), 4000).catch(() => null);
  await settle(700);
  const dlgs = await openDialogs();
  const look = $$('.modal, .modal-dialog').filter(shownIn);
  const box = dlgs.length ? dlgs[dlgs.length - 1] : (look[0] || null);
  if (!box) { step('B. ' + what + ' (opened with ' + how + '): look for the pop-up', 'a pop-up is shown', 'nothing appeared', false); return; }
  const a = dlgs.length ? await ax(box) : null;
  const title = a ? (a.name || '').trim() : '';
  step('B. ' + what + ' (opened with ' + how + '): read the pop-up in the accessibility tree',
    'role dialog (or alertdialog), a name (its title), and modal = true',
    dlgs.length ? axLine(a) : 'nothing on screen has role dialog; what appeared: ' + look.map(label).join(', ') + ' (' + axLine(await ax(look[0])) + ')',
    !!a && /^(alert)?dialog$/.test(a.role) && !!title && a.modal === true);
  const f = active();
  step('B. ' + what + ': where is focus once it is open',
    'inside the pop-up, on something shown',
    f ? label(f) + (box.contains(f) ? ' (inside the pop-up)' : ' (OUTSIDE the pop-up)') + (describeEl(f).visible ? '' : ', NOT shown') : 'on <body>',
    !!f && box.contains(f) && describeEl(f).visible);
  const outside = [];
  for (let n = 0; n < 12; n++) { await press('Tab'); const e = active(); if (!e || !box.contains(e)) outside.push(e ? label(e) : '<body>'); }
  step('B. ' + what + ': press Tab 12 times',
    'focus stays inside the pop-up (does not go to the page behind it)',
    outside.length ? outside.length + ' of 12 stops outside: ' + [...new Set(outside)].slice(0, 6).join(' | ') : 'all 12 stops inside', outside.length === 0);
  // Escape is judged with focus inside the pop-up, where a person using it has it: when the
  // Tabs above took focus out (already failed above), Shift+Tab back in first.
  let escFrom = '';
  if (!(active() && box.contains(active()))) {
    let n = 0;
    for (; n < 15 && !(active() && box.contains(active())); n++) await press('Tab', { shift: true });
    escFrom = active() && box.contains(active()) ? ' (focus had left the pop-up; brought back in with ' + n + ' Shift+Tab)' : ' (focus had left the pop-up and Shift+Tab did not bring it back: Escape pressed with focus on ' + (active() ? label(active()) : '<body>') + ')';
  }
  // Focus inside an embedded frame of the pop-up (the help pop-ups' YouTube player, a page of
  // another site) is in that frame's own document: a key pressed there goes to the frame only,
  // and no page can see it. Shift+Tab out of the frame onto the pop-up's own element first,
  // and say so; Escape is then judged where the page can receive it.
  if (active() && active().tagName === 'IFRAME' && box.contains(active())) {
    const frame = label(active());
    let n = 0;
    for (; n < 30 && active() && active().tagName === 'IFRAME'; n++) await press('Tab', { shift: true });
    const now = active();
    escFrom += now && now.tagName !== 'IFRAME' && box.contains(now)
      ? ' (focus was inside the embedded frame ' + frame + '; brought out onto ' + label(now) + ' with ' + n + ' Shift+Tab)'
      : ' (focus was inside the embedded frame ' + frame + ' and ' + n + ' Shift+Tab did not bring it onto the pop-up\'s own element: Escape pressed with focus on ' + (now ? label(now) : '<body>') + ')';
  }
  await press('Escape');
  await waitFor(() => !shownIn(box), 3000).catch(() => null);
  await settle(400);
  const stillOpen = shownIn(box);
  const g = active();
  // Focus goes back to the control that opened the pop-up, however it was opened (when the
  // check had to open it with a scripted click, that is judged all the same: a pop-up that
  // the keyboard cannot open has already failed above, and losing focus on close is a
  // failure of its own).
  const backOk = g === trigger || !!(g && trigger && trigger.contains(g));
  step('B. ' + what + ': press Escape',
    'the pop-up closes and focus goes back to the control that opened it' + (how === 'Enter' || how === 'Space' ? '' : ' (it was opened with a scripted click)'),
    'closed: ' + !stillOpen + '; focus now on ' + (g ? label(g) : '<body>') + escFrom, !stillOpen && backOk);
  if (stillOpen) {
    const x = box.querySelector('[ng-click="close()"], .close, [aria-label=Close], button');
    if (x) x.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle(600);
  }
};

const trueSize = $('#object-tools .true-size');
await checkDialog('True Size (the screen-size dialog shown on first use)', trueSize, async () => {
  if (!trueSize) return null;
  const k = await reach(trueSize);
  keyStep('B. True Size: reach its button with Tab / Shift+Tab to open it with Enter', !!k, k ? 'reached' : 'not reached; opened with a scripted click instead (' + axLine(await ax(trueSize)) + ')');
  if (k) { await press('Enter'); return 'Enter'; }
  trueSize.click(); return 'click';
});
const help = $$('#gr-selection button, button.btn-gr-selection').find(b => b.innerText.trim() === '?');
await checkDialog('Help ("?" in the banner)', help, async () => {
  if (!help) return null;
  const k = await reach(help, 40);
  keyStep('B. Help: reach "?" with Tab / Shift+Tab to open it with Enter', !!k, k ? 'reached' : 'not reached; opened with a scripted click instead (' + axLine(await ax(help)) + ')');
  if (k) { await press('Enter'); return 'Enter'; }
  help.click(); return 'click';
});
const copyright = $('.object-subtitle a');
await checkDialog('Use restriction (the copyright sign under the image)', copyright, async () => {
  if (!copyright) return null;
  const k = await reach(copyright, 40);
  keyStep('B. Use restriction: reach the copyright sign with Tab / Shift+Tab to open it with Enter', !!k, k ? 'reached' : 'not reached; opened with a scripted click instead (' + axLine(await ax(copyright)) + ')');
  if (k) { await press('Enter'); return 'Enter'; }
  copyright.click(); return 'click';
});

// ---------- C. The information tabs ----------
const tabs = $$('#archive-tabs ul.nav-tabs > li > a, #archive-tabs [role=tab]').filter((t, i, all) => all.indexOf(t) === i && shownIn(t));
const infoTab = tabs.find(t => /copy information/i.test(t.innerText)) || tabs[1];
if (!infoTab) step('C. Find the information tabs', 'present', 'none', false);
else {
  const k = await reach(infoTab, 60);
  let how = 'Enter';
  keyStep('C. Reach the "' + infoTab.innerText.trim() + '" tab with Tab / Shift+Tab to choose it with Enter', !!k, k ? 'reached' : 'not reached; chosen with a scripted click instead');
  if (k) await press('Enter'); else { infoTab.click(); how = 'scripted click'; }
  await waitFor(() => !!(infoTab.closest('li') && infoTab.closest('li').classList.contains('active')) || infoTab.getAttribute('aria-selected') === 'true', 3000).catch(() => null);
  await settle(600);
  // Read every tab with focus off the tab list (focus also changes what a browser reports as selected).
  const t0 = active();
  if (t0 && t0.closest('#archive-tabs ul.nav-tabs, [role=tablist]')) { await tabUntil(el => !el.closest('#archive-tabs ul.nav-tabs, [role=tablist]'), { max: 10 }); }
  const rows = []; let ok = true;
  for (const t of tabs) {
    const a = await ax(t);
    const isActive = !!(t.closest('li') && t.closest('li').classList.contains('active'));
    const sel = a && a.selected;
    if (!a || a.role !== 'tab' || !(a.name || '').trim() || (isActive ? sel !== true : sel === true)) ok = false;
    rows.push((isActive ? '[shown] ' : '') + axLine(a));
  }
  step('C. Choose "' + infoTab.innerText.trim() + '" (' + how + '), move focus off the tabs, and read every tab',
    'each is a tab with a name; the one whose panel is shown says selected = true, the others selected = false',
    rows.join(' | '), ok, rows);
  const panel = $$('#archive-tabs [role=tabpanel], #archive-tabs .tab-pane').find(p => shownIn(p) && p.id !== 'archive-tabs');
  const pa = panel ? await ax(panel) : null;
  step('C. Read the panel that is shown',
    'it is a tabpanel with a name (normally its tab\'s)',
    panel ? label(panel) + ': ' + axLine(pa) : 'no shown panel found', !!pa && pa.role === 'tabpanel' && !!(pa.name || '').trim());
}

// ---------- D. The comparison ----------
const cmpTab = tabs.find(t => /same matrix|production sequence|similar design|matching text/i.test(t.innerText));
if (!cmpTab) { note('D. no tab with objects to compare on this object'); }
else {
  const k = await reach(cmpTab, 40);
  keyStep('D. Reach the "' + cmpTab.innerText.trim() + '" tab with Tab / Shift+Tab to choose it with Enter', !!k, k ? 'reached' : 'not reached; chosen with a scripted click instead');
  if (k) await press('Enter'); else cmpTab.click();
  await waitFor(() => $$('.select-for-compare-wrapper').some(shownIn), 4000).catch(() => null);
  await settle(500);
  const wrappers = $$('.select-for-compare-wrapper').filter(shownIn);
  const rows = []; let ok = wrappers.length > 0; let selectedByKeys = 0;
  for (const w of wrappers.slice(0, 2)) {
    const ctl = [...await axFind('checkbox', { root: w }), ...await axFind('switch', { root: w }), ...await axFind('button', { root: w })][0];
    if (!ctl) { ok = false; rows.push(label(w) + ': nothing in it is a checkbox / switch / button (the corner to tick is ' + axLine(await ax(w.querySelector('.selected'))) + ')'); w.querySelector('.selected') && w.querySelector('.selected').click(); await settle(300); continue; }
    const before = await ax(ctl);
    const r = await reach(ctl, 30);
    if (r) { await press('Space'); selectedByKeys++; } else ctl.click();
    await settle(500);
    const after = await ax(ctl);
    const on = v => v === true || v === 'true';
    const good = !!(before.name || '').trim() && (on(after.checked) || on(after.pressed)) && !(on(before.checked) || on(before.pressed));
    if (!good) ok = false;
    rows.push(label(w) + ': ' + axLine(before) + ' -> after ' + (r ? 'Space' : 'click') + ': ' + axLine(after));
  }
  keyStep('D. Reach the selection control of each of the ' + Math.min(2, wrappers.length) + ' objects with Tab / Shift+Tab to tick it with Space', wrappers.length > 0 && selectedByKeys === Math.min(2, wrappers.length),
    selectedByKeys + ' of ' + Math.min(2, wrappers.length) + ' ticked with the keyboard; the others with a scripted click');
  step('D. In "' + cmpTab.innerText.trim() + '", tick two objects for comparison (with the keyboard where Tab reaches the control: ' + selectedByKeys + ' of ' + Math.min(2, wrappers.length) + ') and read the control',
    'each object has a control with a name that says it is not / is selected (checked or pressed)',
    rows.join(' | ') || 'no objects to tick', ok, rows);
  const go = $$('.compare-selected-objects').find(shownIn);
  if (!go) step('D. Find "Compare Selected Objects"', 'present', 'not shown', false);
  else {
    const r = await reach(go, 40);
    let how = 'Enter';
    keyStep('D. Reach "Compare Selected Objects" with Tab / Shift+Tab to open the comparison with Enter', !!r, r ? 'reached' : 'not reached; opened with a scripted click instead');
    if (r) await press('Enter'); else { go.click(); how = 'scripted click'; }
    await waitFor(() => shownIn($('#compare')), 4000).catch(() => null);
    await settle(1000);
    const cmp = $('#compare');
    const shown = shownIn(cmp);
    // The comparison, or the nearest panel around it inside #archive, has a role and a name.
    let named = null; const chain = [];
    for (let e = cmp; e && e.id !== 'archive' && e !== document.body; e = e.parentElement) {
      const a = await ax(e);
      if (a && !a.ignored && NAMED_ROLES.test(a.role) && (a.name || '').trim()) { named = { el: e, a }; break; }
      if (a && !a.ignored && a.role !== 'generic' && a.role !== 'none') chain.push(label(e) + ': ' + axLine(a));
    }
    step('D. Open the comparison with "Compare Selected Objects" (' + how + ') and read it',
      'the comparison is shown and identified as a panel: a role such as region / dialog / group with a name',
      'shown: ' + shown + '; ' + (named ? label(named.el) + ': ' + axLine(named.a) : 'no element from #compare up to #archive has such a role and name' + (chain.length ? ' (roles found: ' + chain.join(' | ') + ')' : ' (all generic)')),
      shown && !!named);
    const f = active();
    step('D. Where is focus once the comparison is shown',
      'on something shown (in the comparison, or still on the control that opened it), not lost',
      f ? label(f) + (describeEl(f).visible ? ', shown' : ', NOT shown: ' + (describeEl(f).why || 'outside the window')) : 'on <body> (lost)',
      !!f && describeEl(f).visible);
  }
}

return finishPoint('2C');
