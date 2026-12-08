// 1B  Image viewer controls (WCAG 2.1.1 Keyboard, 2.4.7 Focus Visible)
// "Tab through the zoom, rotation, enlargement, and other viewer controls.
// Verify each intended interactive control is reachable and shows a visible
// focus indicator against its background."
//
// Page: a copy page in the object viewer, on an object that has both a
// previous and a next object (/copy/thel.b?descId=thel.b.illbk.02).
// The viewer's controls, by the old site's class names (every one that is on
// screen is checked):
//   #object-tools button ............ Add To Lightbox, Rotate, Magnify, True Size, Enlargement, Diplomatic Transcription, Supplemental Views
//   .featured-object-controls .carousel-control ... previous / next object
//   .tray-toggle .................... Open/Close the information tray
//   .object-subtitle a .............. the copyright sign under the image (use restriction)
//   the banner's 100 DPI / 300 DPI buttons (resolution of the image shown)
// Run: node a11ycheck.js --url '/copy/thel.b?descId=thel.b.illbk.02' --lib lib.js --file 1B.js

await waitFor('#object-tools button', 15000);
await waitFor(() => { const i = $('#object-view .item.active img, #object-view img'); return i && i.complete && i.naturalWidth > 0; }, 15000).catch(() => null);
await settle(1500);

const controls = [
  ...$$('#object-tools button').map(el => ({ el, kind: 'tool' })),
  ...$$('.featured-object-controls .carousel-control').map(el => ({ el, kind: 'previous / next' })),
  ...$$('.tray-toggle').map(el => ({ el, kind: 'tray' })),
  ...$$('.object-subtitle a').map(el => ({ el, kind: 'caption link' })),
  ...$$('button.btn-gr-selection').filter(b => /dpi/i.test(b.innerText)).map(el => ({ el, kind: 'resolution' }))
].filter(c => { const d = describeEl(c.el); return d && d.shown; });
note('controls on screen: ' + controls.map(c => c.kind + ': ' + label(c.el)).join(' | '));

// 1. One walk from the top of the page through the viewer, with the focus indicator measured at every stop.
const w = await tabWalk({ max: 80, fv: true, stopAt: el => !!el.closest('#archive-tabs, footer, .footer') });
const E = w.elements, S = w.stops;
note('Tab walk ended: ' + w.ended + ' after ' + S.length + ' stops', S.map(stopLine));

for (const c of controls) {
  const k = E.findIndex(e => e && (e === c.el || c.el.contains(e)));
  if (k < 0) {
    step('Tab to the ' + c.kind + ' control ' + label(c.el),
      'it is reached with Tab and shows a visible focus indicator',
      'never reached by Tab (' + axLine(await ax(c.el)) + ')', false);
  } else {
    const s = S[k];
    step('Tab to the ' + c.kind + ' control ' + label(c.el),
      'it is reached with Tab and shows a visible focus indicator',
      'reached at stop #' + s.i + '; ' + (s.visible ? 'shown' : 'NOT shown (' + (s.why || 'outside the window') + ')') + '; focus indicator: ' + (s.fv && s.fv.visible ? 'yes (' + s.fv.by.join('+') + ')' : 'NO' + (s.fv && s.fv.why ? ' (' + s.fv.why + ')' : '') + (s.fv && s.fv.styleChanges && s.fv.styleChanges.length ? ' (style changes not drawn: ' + s.fv.styleChanges.map(x => x.prop).join(', ') + ')' : '')),
      s.visible && s.fv && s.fv.visible, s);
  }
}

// 2. Never on something invisible, in the viewer.
const viewerIdx = E.map((e, k) => k).filter(k => E[k] && E[k].closest('#archive, #object-container, #object-view'));
const hidden = viewerIdx.filter(k => !S[k].visible);
step('Check every Tab stop in the viewer area (#archive)',
  'focus is never on something that cannot be seen',
  hidden.length ? hidden.length + ' of ' + viewerIdx.length + ' stops not shown: ' + hidden.map(k => stopLine(S[k])).join(' | ') : 'all ' + viewerIdx.length + ' stops shown',
  hidden.length === 0 && viewerIdx.length > 0);

// 3. Operating the tools with the keyboard.
const img = () => $('#object-view .item.active img') || $('#object-view img');
const imgState = () => { const i = img(); if (!i) return 'no image'; const chain = []; for (let e = i; e && e.id !== 'object-view'; e = e.parentElement) { const t = getComputedStyle(e).transform; if (t && t !== 'none') chain.push(t); } return chain.join(' ') || 'none'; };
const reach = async (sel) => {
  const target = $(sel);
  if (!target) return null;
  if (active() === target) return target;
  let r = await tabUntil(el => el === target, { max: 40 });
  if (!r.el) r = await tabUntil(el => el === target, { max: 60, shift: true });
  return r.el;
};

// Rotate: Enter.
let t = await reach('#object-tools button.rotate');
if (!t) step('Rotate the image with the keyboard (Enter on Rotate)', 'the image turns', 'Rotate cannot be reached with Tab', false);
else {
  const before = imgState(), boxBefore = describeEl(img()).box;
  await press('Enter'); await settle(800);
  const after = imgState(), boxAfter = describeEl(img()).box;
  const turned = before !== after || boxBefore.w !== boxAfter.w || boxBefore.h !== boxAfter.h;
  step('Rotate the image with the keyboard (Enter on Rotate)', 'the image turns',
    'transform before: ' + before + '; after: ' + after + '; image box ' + boxBefore.w + 'x' + boxBefore.h + ' -> ' + boxAfter.w + 'x' + boxAfter.h, turned);
  // Three more turns bring it back.
  for (let n = 0; n < 3; n++) { await press('Enter'); await settle(300); }
  await settle(1000);
}

// Add To Lightbox: Space.
t = await reach('#object-tools button.add-lightbox');
if (!t) step('Add the object to the lightbox with the keyboard (Space on Add To Lightbox)', 'the lightbox count in the banner goes up', 'Add To Lightbox cannot be reached with Tab', false);
else {
  const n0 = text('.lb-amount');
  await press('Space');
  await waitFor(() => text('.lb-amount') !== n0, 3000).catch(() => null);
  await settle(300);
  const n1 = text('.lb-amount');
  step('Add the object to the lightbox with the keyboard (Space on Add To Lightbox)', 'the lightbox count in the banner goes up',
    'count before: ' + JSON.stringify(n0) + ', after: ' + JSON.stringify(n1), Number(n1) > Number(n0));
}

// Magnify: switch it on with Enter, then try to use it without a mouse.
t = await reach('#object-tools button.zoom');
if (!t) step('Use Magnify with the keyboard', 'a magnified view can be shown without a mouse', 'Magnify cannot be reached with Tab', false);
else {
  const region = img();
  const shotOf = async () => { const b = describeEl(region).box; return __call('shot', { clip: { x: b.x + scrollX, y: b.y + scrollY, width: Math.max(1, Math.min(b.w, innerWidth - b.x)), height: Math.max(1, Math.min(b.h, innerHeight - b.y)) } }); };
  // Switched on: does a magnified view appear by itself?
  const s0 = await shotOf();
  await press('Enter'); await settle(800);
  const s1 = await shotOf();
  const d1 = await __call('diff', { a: s0.id, b: s1.id });
  // Then the keys a person would try with focus on the image: arrows, + and -
  // (not Enter: on the image that opens the image file in a new window).
  // The comparison starts once focus is on the image, so a focus indicator
  // drawn on it does not count as a magnified view.
  const r = await tabUntil(el => el.contains(region) || el === region || region.contains(el), { max: 6, shift: true });
  await settle(500);
  const s2 = await shotOf();
  for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', '+']) await press(k);
  await settle(600);
  const s3 = await shotOf();
  const d2 = await __call('diff', { a: s2.id, b: s3.id });
  const glass = $$('.glass').filter(g => describeEl(g).shown).length;
  step('Use Magnify with the keyboard (Enter on Magnify; then ' + (r.el ? 'Shift+Tab to the image' : 'Shift+Tab, which did NOT reach the image') + ', arrow keys and "+")',
    'a magnified view appears without using a mouse (the image area changes)',
    'image area changed when Magnify was switched on: ' + d1.changed + ' (' + d1.count + ' pixels); changed by the keys on the image: ' + d2.changed + ' (' + d2.count + ' pixels); magnifier glasses shown: ' + glass,
    d1.changed || d2.changed);
  // Switch it off again.
  const back = await reach('#object-tools button.zoom');
  if (back) { await press('Enter'); await settle(300); }
}
note('not operated here: True Size and the copyright sign open dialogs (checked in 2C); Enlargement opens a new window (not opened, to keep to a handful of pages)');

return finishPoint('1B');
