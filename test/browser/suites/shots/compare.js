#!/usr/bin/env node
// compare.js: compares two screenshot sets taken with run.js, screen by screen.
//   node suites/shots/compare.js <labelA> <labelB> [--no-masks]
//
// Prints one line per screen: "same", or "DIFFERS <count> px box x0,y0,x1,y1"
// (x1/y1 inclusive, window pixels), or MISSING when a set lacks the screen or
// the screen failed there. Masks from masks.json are applied per screen
// (--no-masks: compare everything).
// For every <screen>-<width>.png in either set: runs tools/shotdiff.js on the
// pair, with the masks that masks.json gives for that screen (unless
// --no-masks), prints one line per screen, writes a diff picture for each pair
// that differs into <work folder>/shots/diff-<labelA>-<labelB>/<screen>-<width>.png,
// and the whole result as summary.json there. Exit 0 when every pair is the
// same and no screen is missing or failed in either set; 1 otherwise.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const settings = require('../../settings');

const HERE = __dirname;
const DIFF = path.join(settings.HERE, 'tools', 'shotdiff.js');
const argv = process.argv.slice(2);
const noMasks = argv.includes('--no-masks');
const [A, B] = argv.filter(a => !a.startsWith('--'));
if (!A || !B) { console.error('usage: compare.js <labelA> <labelB> [--no-masks]'); process.exit(2); }
if (!settings.validLabel(A) || !settings.validLabel(B)) { console.error('labels: letters, digits, . _ -'); process.exit(2); }
const dirA = path.join(settings.DIRS.shots, A), dirB = path.join(settings.DIRS.shots, B);
for (const d of [dirA, dirB]) if (!fs.existsSync(d)) { console.error('no such set: ' + d); process.exit(2); }
const OUT = path.join(settings.DIRS.shots, 'diff-' + A + '-' + B);
fs.mkdirSync(OUT, { recursive: true });
// Diff pictures of an earlier comparison of the same two sets would be misleading.
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png')) fs.unlinkSync(path.join(OUT, f));

// masks.json: { "<screen>-<width>": [ { "rect": "x0,y0,x1,y1", "why": "..." } ] }
let masks = {};
try { masks = JSON.parse(fs.readFileSync(path.join(HERE, 'masks.json'), 'utf8')).masks || {}; } catch (e) {}

const shotsIn = d => new Set(fs.readdirSync(d).filter(f => /\.png$/.test(f)).map(f => f.replace(/\.png$/, '')));
const inA = shotsIn(dirA), inB = shotsIn(dirB);
// Keep the order of screens.js where possible.
let order = [];
const leftOut = {};
try {
  const { screens } = require('./screens.js');
  for (const sc of screens) {
    for (const w of sc.widths) order.push(sc.name + '-' + w);
    for (const [w, why] of Object.entries(sc.skip || {})) leftOut[sc.name + '-' + w] = why;
  }
} catch (e) {}
for (const id of Object.keys(leftOut)) console.log('LEFT OUT ' + id.padEnd(27) + ' (not reachable with a mouse; see screens.js)');
const all = [...new Set([...order.filter(id => inA.has(id) || inB.has(id) || inA.has(id + '.failed') || inB.has(id + '.failed')), ...[...inA, ...inB].map(x => x.replace(/\.failed$/, ''))])].filter(id => !leftOut[id]);

const summary = { a: A, b: B, masksUsed: !noMasks, results: [] };
let same = 0, differ = 0, problems = 0;
for (const id of all) {
  const pa = path.join(dirA, id + '.png'), pb = path.join(dirB, id + '.png');
  const fa = fs.existsSync(pa), fb = fs.existsSync(pb);
  if (!fa || !fb) {
    const why = [!fa ? (inA.has(id + '.failed') ? A + ': screen FAILED' : A + ': missing') : null, !fb ? (inB.has(id + '.failed') ? B + ': screen FAILED' : B + ': missing') : null].filter(Boolean).join(', ');
    console.log('MISSING ' + id.padEnd(28) + ' ' + why);
    summary.results.push({ id, status: 'missing', why });
    problems++;
    continue;
  }
  const m = noMasks ? [] : (masks[id] || []);
  const args = [DIFF, pa, pb, '--out', path.join(OUT, id + '.png')];
  for (const k of m) args.push('--mask', k.rect);
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let j = null;
  try { j = JSON.parse(r.stdout); } catch (e) {}
  if (!j || j.error) {
    console.log('ERROR   ' + id.padEnd(28) + ' ' + (j ? j.error : r.stderr.slice(0, 200)));
    summary.results.push({ id, status: 'error', error: j ? j.error : r.stderr });
    problems++;
    continue;
  }
  const maskNote = m.length ? ' (' + m.length + ' mask' + (m.length > 1 ? 's' : '') + ', ' + j.masked.reduce((s, x) => s + x.hiddenDifferingPixels, 0) + ' px hidden)' : '';
  if (j.same) {
    same++;
    fs.unlinkSync(path.join(OUT, id + '.png'));
    console.log('same    ' + id.padEnd(28) + maskNote);
    summary.results.push({ id, status: 'same', masks: m, masked: j.masked });
  } else {
    differ++;
    const b = j.box;
    console.log('DIFFERS ' + id.padEnd(28) + ' ' + j.differing + ' px' + (j.sizeDiffers ? ' SIZE ' + j.sizeA.w + 'x' + j.sizeA.h + ' vs ' + j.sizeB.w + 'x' + j.sizeB.h : '') + ' box ' + b.x0 + ',' + b.y0 + ',' + b.x1 + ',' + b.y1 + ' (' + b.w + 'x' + b.h + '), ' + j.regions.length + ' region' + (j.regions.length > 1 ? 's' : '') + maskNote);
    summary.results.push({ id, status: 'differs', differing: j.differing, box: j.box, regions: j.regions, sizeDiffers: j.sizeDiffers, masks: m, masked: j.masked, diff: path.join(OUT, id + '.png') });
  }
}
summary.counts = { same, differ, missingOrFailed: problems, total: all.length };
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(same + ' same, ' + differ + ' differ, ' + problems + ' missing/failed, of ' + all.length + '; diff pictures and summary.json in ' + OUT);
process.exit(differ || problems ? 1 : 0);
