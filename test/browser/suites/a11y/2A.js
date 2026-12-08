// 2A  Image manipulation buttons (WCAG 4.1.2 Name, Role, Value)
// "Inspect icon-only Rotate, Zoom, True Size, and Enlargement controls.
// Confirm each has a meaningful programmatic name (for example, 'Rotate
// image'), supplied through native text or an appropriate accessible-label
// technique."
//
// Page: a copy page in the object viewer (/copy/thel.b?descId=thel.b.illbk.02),
// at 1400 px and at 1024 px wide.
// The buttons are the old site's button.btn.btn-default holding a
// span.edit-icon, in #object-tools: Add To Lightbox, Rotate, Magnify (zoom),
// True Size, Enlargement, Diplomatic Transcription and, where the object has
// them, Supplemental Views. Every such button on the page is checked.
// Names are read from the browser's accessibility tree, so text, aria-label,
// aria-labelledby or anything else that gives a name passes.
// Run: node a11ycheck.js --url '/copy/thel.b?descId=thel.b.illbk.02' --lib lib.js --file 2A.js

await waitFor('#object-tools button', 15000);
await settle(1500);

// What each kind of button does, to judge whether its name says so (by the old site's class names).
const PURPOSE = [
  ['add-lightbox', /lightbox/i], ['rotate', /rotat|turn/i], ['zoom', /magnif|zoom/i], ['true-size', /true.?size|actual.?size|real.?size/i],
  ['new-window', /enlarge/i], ['show-transcription', /transcri/i], ['show-supplemental', /supplement/i]
];
const buttons = () => $$('button, [role=button]').filter(b => b.querySelector('.edit-icon') && describeEl(b).shown);

const readAll = async (W) => {
  const tag = '[' + W + ' px] ';
  const rows = [];
  let ok = true, labelOk = true;
  for (const b of buttons()) {
    const a = await ax(b);
    const name = (a && a.name || '').replace(/\s+/g, ' ').trim();
    const visibleText = (b.innerText || '').replace(/\s+/g, ' ').trim();
    const cls = [...b.classList].find(c => PURPOSE.some(p => p[0] === c));
    const purpose = PURPOSE.find(p => p[0] === cls);
    const meaningful = !!name && name.length >= 3 && (!purpose || purpose[1].test(name));
    const roleOk = !!a && !a.ignored && a.role === 'button';
    // The words on the button, where it shows some, are part of its name (so speech control by those words works: WCAG 2.5.3).
    const textInName = !visibleText || name.toLowerCase().includes(visibleText.toLowerCase());
    if (!(meaningful && roleOk)) ok = false;
    if (!textInName) labelOk = false;
    rows.push(label(b) + ': ' + axLine(a) + (a && a.nameFrom ? ' (name from ' + a.nameFrom + ')' : '') + (visibleText ? '' : ' [no text shown: icon only]') + (meaningful ? '' : ' -> name not meaningful') + (roleOk ? '' : ' -> not a button') + (textInName ? '' : ' -> shown text "' + visibleText + '" not in the name'));
  }
  step(tag + 'Read every image-manipulation button (button holding span.edit-icon) in the accessibility tree',
    'each is a button whose name says what it does (Rotate, Magnify / Zoom, True Size, Enlargement, ...)',
    rows.length ? rows.join(' | ') : 'no such button on screen', ok && rows.length > 0, rows);
  step(tag + 'Compare each button\'s name with the words shown on it',
    'the shown words are part of the name (or nothing is shown)',
    labelOk ? 'yes for all ' + rows.length : rows.filter(r => r.includes('not in the name')).join(' | '), labelOk && rows.length > 0);
  return rows.length;
};

await readAll(1400);

// The buttons that switch something on and off must say whether it is on.
const TOGGLES = [['zoom', 'Magnify'], ['show-transcription', 'Diplomatic Transcription'], ['show-supplemental', 'Supplemental Views']];
for (const [cls, title] of TOGGLES) {
  const b = buttons().find(x => x.classList.contains(cls));
  if (!b) { note(title + ': no such button on this object'); continue; }
  const before = await ax(b);
  let r = await tabUntil(el => el === b, { max: 40 });
  if (!r.el) r = await tabUntil(el => el === b, { max: 60, shift: true });
  let how = 'Enter';
  keyStep('Reach ' + title + ' with Tab / Shift+Tab to switch it on with Enter', !!r.el, r.el ? 'reached' : 'not reached with Tab or Shift+Tab; switched on with a scripted click instead', r.trail);
  if (r.el) await press('Enter'); else { b.click(); how = 'a SCRIPTED CLICK (Tab did not reach it)'; }
  await settle(800);
  const after = await ax(b);
  const stateOf = x => x ? { pressed: x.pressed, expanded: x.expanded, checked: x.checked, name: (x.name || '').trim() } : {};
  const sb = stateOf(before), sa = stateOf(after);
  const on = v => v === true || v === 'true' || v === 'mixed';
  const says = (on(sa.pressed) && !on(sb.pressed)) || (sa.expanded === true && sb.expanded !== true) || (on(sa.checked) && !on(sb.checked)) || (sa.name !== sb.name);
  step('Switch ' + title + ' on with ' + how + ' and read the button again',
    'the button tells that it is now on (pressed, expanded or checked, or a name that changes)',
    'before: ' + axLine(before) + ' | after: ' + axLine(after), says);
  // Off again.
  if (r.el && active() === b) await press('Enter'); else b.click();
  await settle(500);
}

await setViewport(1024, 800);
await settle(1200);
await readAll(1024);

return finishPoint('2A', { windows: ['1400x900', '1024x800'] });
