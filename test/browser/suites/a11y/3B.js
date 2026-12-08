// 3B  Image gallery navigation (WCAG 2.4.3 Focus Order)
// "Navigate from an image to associated viewer controls and information.
// Verify the order preserves the relationship between the image and its
// tools, without skipping essential functionality."
// Expected order: the image, then its viewer controls, then its information.
//
// Page: a copy page in the object viewer, on an object with a previous and a
// next object (/copy/thel.b?descId=thel.b.illbk.02); at 1400 px and 1024 px.
// What is what, by the old site's class names:
//   image ........ the shown object's image: .featured-object .item.active (a.object-img-container / img),
//                  and its caption .object-subtitle with the copyright sign in it
//   controls ..... #object-tools (Add To Lightbox, Rotate, Magnify, ...),
//                  .featured-object-controls (previous / next object), .tray-toggle
//   information .. #object-detail-tray (transcription, description, notes),
//                  #archive-tabs (tabs and their panels: objects in the copy, copy information, ...)
// The banner (nav.navbar-fixed-top) comes before all of these and is left out
// of the order; the page footer after them.
// Run: node a11ycheck.js --url '/copy/thel.b?descId=thel.b.illbk.02' --lib lib.js --file 3B.js

await waitFor('#object-tools button', 15000);
await settle(1500);

const kindOf = el => {
  if (!el) return 'none';
  if (el.closest('nav.navbar-fixed-top')) return 'banner';
  // The image's caption, with the copyright sign in it, belongs to the image.
  if (el.closest('.object-subtitle')) return 'image';
  if (el.closest('#object-tools, .featured-object-controls, .tray-toggle')) return 'controls';
  if (el.closest('#object-detail-tray, #archive-tabs')) return 'information';
  if (el.closest('.featured-object .item.active, .featured-object .item') || el.matches('.object-img-container')) return 'image';
  if (el.closest('footer, .footer') || !el.closest('#archive, #archive-tabs')) return 'other';
  return 'viewer (other)';
};
const ESSENTIAL = [
  ['previous object', '.featured-object-controls .carousel-control.left, .featured-object-controls .left'],
  ['next object', '.featured-object-controls .carousel-control.right, .featured-object-controls .right'],
  ['Open/Close information tray', '.tray-toggle'],
  ['Rotate', '#object-tools .rotate'],
  ['Magnify', '#object-tools .zoom'],
  ['the information tabs', '#archive-tabs .nav-tabs a, #archive-tabs [role=tab]'],
  ['the objects of the copy (gallery)', '#objects-in-copy handprint-block a, #objects-in-copy .handprint-block a, #objects-in-copy a']
];

const round = async (W, fromTop) => {
  const tag = '[' + W + ' px] ';
  if (!fromTop) {
    // Start again from the first link of the page (the starting point is set by script; the walk itself is keyboard only).
    window.scrollTo(0, 0);
    $('a.navbar-brand').focus();
    await settle(500);
  }
  const w = await tabWalk({ max: 150, fv: false, stopAt: el => kindOf(el) === 'other' && !!el.closest('footer, .footer') });
  const E = w.elements, S = w.stops;
  const idx = E.map((e, k) => k).filter(k => E[k]);
  const seq = idx.map(k => ({ k, kind: kindOf(E[k]) })).filter(x => x.kind !== 'banner' && x.kind !== 'other');
  const runs = [];
  for (const x of seq) if (!runs.length || runs[runs.length - 1].kind !== x.kind) runs.push({ kind: x.kind, from: S[x.k].i, to: S[x.k].i, n: 1 }); else { runs[runs.length - 1].to = S[x.k].i; runs[runs.length - 1].n++; }
  const runText = runs.map(r => r.kind + ' (stops ' + r.from + (r.to !== r.from ? '-' + r.to : '') + ')').join(' > ');
  note(tag + 'Tab walk from ' + (fromTop ? 'the top of the page' : 'the first link (set by script)') + ', ended ' + w.ended, S.map(s => stopLine(s) + ' [' + kindOf(E[S.indexOf(s)]) + ']'));

  // The image itself (not its caption, which is grouped with it below).
  const firstImage = seq.find(x => x.kind === 'image' && !E[x.k].closest('.object-subtitle'));
  step(tag + 'Tab from ' + (fromTop ? 'the top of the page' : 'the first link of the page') + ' into the viewer',
    'the shown image is reached',
    firstImage ? 'image reached at stop #' + S[firstImage.k].i + ': ' + stopLine(S[firstImage.k]) : 'the image is never reached', !!firstImage);

  const kinds = runs.map(r => r.kind);
  const wanted = ['image', 'controls', 'information'];
  const inOrder = JSON.stringify(kinds) === JSON.stringify(wanted);
  step(tag + 'Follow the order of the stops after the banner',
    'image, then its viewer controls, then its information, each as one group',
    runText || 'no stops', inOrder);

  const hidden = seq.filter(x => !S[x.k].visible);
  step(tag + 'Check each stop of the viewer, its controls and its information',
    'focus is never on something that cannot be seen',
    hidden.length ? hidden.length + ' of ' + seq.length + ' not shown: ' + hidden.map(x => stopLine(S[x.k])).join(' | ') : 'all ' + seq.length + ' shown', hidden.length === 0 && seq.length > 0);

  const skipped = [];
  for (const [name, sel] of ESSENTIAL) {
    const targets = $$(sel).filter(t => describeEl(t) && describeEl(t).shown);
    if (!targets.length) continue;
    if (!targets.some(t => E.some(e => e && (e === t || t.contains(e))))) skipped.push(name + ' (' + label(targets[0]) + ': ' + axLine(await ax(targets[0])) + ')');
  }
  step(tag + 'Check that the walk reached every essential function of the gallery',
    'previous / next object, the tray control, the image tools, the information tabs and the objects of the copy are all reached',
    skipped.length ? 'skipped: ' + skipped.join(' | ') : 'all reached', skipped.length === 0);

  const ctl = seq.filter(x => x.kind === 'controls').map(x => S[x.k]);
  const breaks = orderBreaks(ctl);
  step(tag + 'Compare the order of the control stops with their places on screen',
    'they are visited in the order they are drawn (left to right, then down)',
    ctl.length ? (breaks.length ? 'out of order: ' + breaks.join(' | ') : ctl.length + ' control stops, in screen order') : 'no control stops', ctl.length > 0 && breaks.length === 0);
  return { E, S };
};

const r1 = await round(1400, true);

// Choosing another object from the gallery with the keyboard: where does focus go?
const thumbs = $$('#objects-in-copy handprint-block a, #objects-in-copy .handprint-block a').filter(t => describeEl(t).shown);
const thumb = thumbs.find(t => r1.E.includes(t));
if (!thumb) {
  step('[1400 px] Choose another object from the objects of the copy with Enter',
    'the viewer shows it and focus goes to something shown (the viewer, or stays on the chosen object), not lost',
    'not possible: the objects of the copy cannot be reached with Tab (' + (thumbs[0] ? axLine(await ax(thumbs[0])) : 'none shown') + ')', false);
} else {
  const target = thumbs[thumbs.length - 1] === thumb ? thumbs[0] : thumbs[thumbs.length - 1];
  let r = await tabUntil(el => el === target, { max: 60 });
  if (!r.el) r = await tabUntil(el => el === target, { max: 80, shift: true });
  const before = location.search;
  if (!r.el) step('[1400 px] Tab back to an object of the copy other than the one shown', 'it is reached', 'not reached', false, r.trail);
  await press('Enter');
  await waitFor(() => location.search !== before, 8000).catch(() => null);
  await settle(1500);
  const f = focusInfo();
  step('[1400 px] Choose another object from the objects of the copy with Enter',
    'the viewer shows it and focus goes to something shown (the viewer, or stays on the chosen object), not lost',
    'address ' + before + ' -> ' + location.search + '; focus on ' + (f.none ? '<body>' : label(active()) + (f.visible ? ', shown' : ', NOT shown: ' + (f.why || 'outside the window'))),
    location.search !== before && !f.none && f.visible);
}

await setViewport(1024, 800);
await settle(1500);
await round(1024, false);

return finishPoint('3B', { windows: ['1400x900', '1024x800'] });
