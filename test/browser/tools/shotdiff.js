#!/usr/bin/env node
// shotdiff: compare two PNG screenshots pixel by pixel. Plain Node, no packages.
//
//   node shotdiff.js a.png b.png [--out diff.png] [--mask x0,y0,x1,y1 ...] [--tolerance N]
//
// Reads both files (8-bit PNG: greyscale, RGB, palette, grey+alpha or RGBA,
// not interlaced; Chrome's screenshots are 8-bit RGB or RGBA), compares every
// pixel and prints JSON:
//   { a, b, width, height, same, differing, box, regions, masked, ... }
//   width/height   size of a (when the sizes differ: sizeA, sizeB as well, and
//                  sizeDiffers: true; the overlapping part is compared and
//                  every pixel outside it counts as differing)
//   same           true only when the sizes are equal and no pixel outside the
//                  masks differs
//   differing      number of differing pixels (outside the masks)
//   box            {x0, y0, x1, y1, w, h}: the smallest rectangle that holds
//                  every difference (x1/y1 inclusive), or null
//   regions        up to 12 separate rectangles of differences, largest first,
//                  each {x0, y0, x1, y1, w, h, pixels}. Differences closer than
//                  --gap px (default 8) to each other belong to one region;
//                  when there would be more than 12, the closest are merged
//                  (regionsMerged says so).
//   masked         the masks applied and how many differing pixels each hid
// A pixel differs when any of R, G, B, A differs by more than --tolerance
// (default 0: exactly equal or not). Alpha is compared as well (an RGB image
// counts as alpha 255).
//
// Masks: --mask x0,y0,x1,y1 (window pixels, x1/y1 inclusive) may be given any
// number of times (or as one argument with masks separated by ";"). Pixels in
// a mask are not compared.
//
// --out diff.png writes a picture of the differences: image a (b where a has
// no pixel) faded to light grey, differing pixels in solid red, masked areas
// tinted blue, each region outlined in magenta.
//
// Exit code: 0 same, 1 different, 2 error (unreadable file, bad arguments).

'use strict';
const fs = require('fs');
const zlib = require('zlib');

function fail(msg) {
  console.log(JSON.stringify({ error: msg }, null, 2));
  process.exit(2);
}

// ---------------------------------------------------------------- arguments
const files = [];
const masks = [];
let out = null, tolerance = 0, gap = 8;
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') out = argv[++i];
    else if (a === '--mask') {
      // Everything up to the next option is a mask (several may follow one --mask).
      let any = false;
      while (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        for (const m of argv[++i].split(';').map(s => s.trim()).filter(Boolean)) { masks.push(parseMask(m)); any = true; }
      }
      if (!any) fail('--mask needs x0,y0,x1,y1');
    } else if (a === '--tolerance') tolerance = Number(argv[++i]);
    else if (a === '--gap') gap = Number(argv[++i]);
    else if (a.startsWith('--')) fail('unknown option ' + a);
    else files.push(a);
  }
  if (files.length !== 2) fail('usage: shotdiff.js a.png b.png [--out diff.png] [--mask x0,y0,x1,y1 ...] [--tolerance N] [--gap N]');
  if (!(tolerance >= 0) || !(gap >= 0)) fail('--tolerance and --gap must be numbers >= 0');
}

function parseMask(s) {
  const p = s.split(',').map(Number);
  if (p.length !== 4 || p.some(v => !Number.isInteger(v))) fail('bad mask "' + s + '": want x0,y0,x1,y1 (integers)');
  const [x0, y0, x1, y1] = p;
  if (x1 < x0 || y1 < y0) fail('bad mask "' + s + '": x1 < x0 or y1 < y0');
  return { x0, y0, x1, y1 };
}

// ---------------------------------------------------------------- PNG reading
function decodePng(file) {
  let buf;
  try { buf = fs.readFileSync(file); } catch (e) { fail('cannot read ' + file + ': ' + e.message); }
  const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(SIG)) fail(file + ' is not a PNG file');
  let pos = 8, w, h, bd, ct, il, plte = null, trns = null;
  const idat = [];
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; il = data[12]; }
    else if (type === 'PLTE') plte = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (!w || !h) fail(file + ': no IHDR');
  if (bd !== 8) fail(file + ': bit depth ' + bd + ' not supported (8 only)');
  if (il !== 0) fail(file + ': interlaced PNG not supported');
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct];
  if (!channels) fail(file + ': colour type ' + ct + ' unknown');
  if (ct === 3 && !plte) fail(file + ': palette image without PLTE');
  let raw;
  try { raw = zlib.inflateSync(Buffer.concat(idat)); } catch (e) { fail(file + ': cannot inflate image data: ' + e.message); }
  const stride = w * channels;
  if (raw.length < h * (stride + 1)) fail(file + ': image data too short');
  const px = Buffer.alloc(h * stride);
  let prev = Buffer.alloc(stride);
  const bpp = channels;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = px.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      switch (f) {
        case 0: break;
        case 1: v += a; break;
        case 2: v += b; break;
        case 3: v += (a + b) >> 1; break;
        case 4: { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); break; }
        default: fail(file + ': unknown row filter ' + f + ' in row ' + y);
      }
      cur[x] = v & 255;
    }
    prev = cur;
  }
  // To RGBA.
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0, n = w * h; i < n; i++) {
    let r, g, b, a = 255;
    if (ct === 6) { r = px[i * 4]; g = px[i * 4 + 1]; b = px[i * 4 + 2]; a = px[i * 4 + 3]; }
    else if (ct === 2) {
      r = px[i * 3]; g = px[i * 3 + 1]; b = px[i * 3 + 2];
      if (trns && trns.length >= 6 && r === trns.readUInt16BE(0) && g === trns.readUInt16BE(2) && b === trns.readUInt16BE(4)) a = 0;
    }
    else if (ct === 0) { r = g = b = px[i]; if (trns && trns.length >= 2 && r === trns.readUInt16BE(0)) a = 0; }
    else if (ct === 4) { r = g = b = px[i * 2]; a = px[i * 2 + 1]; }
    else { const k = px[i]; if (k * 3 + 2 >= plte.length) fail(file + ': palette index out of range'); r = plte[k * 3]; g = plte[k * 3 + 1]; b = plte[k * 3 + 2]; if (trns && k < trns.length) a = trns[k]; }
    rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = a;
  }
  return { w, h, data: rgba, colourType: ct };
}

// ---------------------------------------------------------------- PNG writing
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(bufs) {
  let c = 0xffffffff;
  for (const b of bufs) for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32([t, data]));
  return Buffer.concat([len, t, data, crc]);
}
function encodePng(w, h, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const stride = w * 3;
  const raw = Buffer.alloc(h * (stride + 1));
  for (let y = 0; y < h; y++) { raw[y * (stride + 1)] = 0; rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride); }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

// ---------------------------------------------------------------- comparing
const A = decodePng(files[0]);
const B = decodePng(files[1]);
const W = Math.max(A.w, B.w), H = Math.max(A.h, B.h);
const sizeDiffers = A.w !== B.w || A.h !== B.h;

const inMask = (x, y) => { for (const m of masks) if (x >= m.x0 && x <= m.x1 && y >= m.y0 && y <= m.y1) return m; return null; };
const maskHits = new Map(masks.map(m => [m, 0]));

// diff map over W x H: 1 = differs, 2 = masked (difference hidden), 0 = same
const map = new Uint8Array(W * H);
let differing = 0;
let bx0 = Infinity, by0 = Infinity, bx1 = -1, by1 = -1;
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    let d;
    const inA = x < A.w && y < A.h, inB = x < B.w && y < B.h;
    if (!inA || !inB) d = true;
    else {
      const i = (y * A.w + x) * 4, j = (y * B.w + x) * 4;
      d = Math.abs(A.data[i] - B.data[j]) > tolerance || Math.abs(A.data[i + 1] - B.data[j + 1]) > tolerance ||
          Math.abs(A.data[i + 2] - B.data[j + 2]) > tolerance || Math.abs(A.data[i + 3] - B.data[j + 3]) > tolerance;
    }
    if (!d) continue;
    const m = masks.length ? inMask(x, y) : null;
    if (m) { maskHits.set(m, maskHits.get(m) + 1); map[y * W + x] = 2; continue; }
    map[y * W + x] = 1;
    differing++;
    if (x < bx0) bx0 = x; if (y < by0) by0 = y; if (x > bx1) bx1 = x; if (y > by1) by1 = y;
  }
}
const rect = (x0, y0, x1, y1) => ({ x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 });
const box = differing ? rect(bx0, by0, bx1, by1) : null;

// Regions: cells of size `cell` holding differences, joined when they touch
// (8 neighbours); a cell is (gap) px so differences up to about gap apart join.
function regionsWithCell(cell) {
  const cw = Math.ceil(W / cell), ch = Math.ceil(H / cell);
  const cells = new Int32Array(cw * ch); // pixel count per cell
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) if (map[y * W + x] === 1) cells[((y / cell) | 0) * cw + ((x / cell) | 0)]++;
  const label = new Int32Array(cw * ch).fill(-1);
  const comps = [];
  const stack = [];
  for (let c = 0; c < cells.length; c++) {
    if (!cells[c] || label[c] !== -1) continue;
    const id = comps.length;
    const comp = { cx0: Infinity, cy0: Infinity, cx1: -1, cy1: -1, pixels: 0 };
    label[c] = id; stack.push(c);
    while (stack.length) {
      const k = stack.pop();
      const kx = k % cw, ky = (k / cw) | 0;
      comp.pixels += cells[k];
      if (kx < comp.cx0) comp.cx0 = kx; if (ky < comp.cy0) comp.cy0 = ky; if (kx > comp.cx1) comp.cx1 = kx; if (ky > comp.cy1) comp.cy1 = ky;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = kx + dx, ny = ky + dy;
        if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
        const n = ny * cw + nx;
        if (cells[n] && label[n] === -1) { label[n] = id; stack.push(n); }
      }
    }
    comps.push(comp);
  }
  return { comps, cell };
}
// The exact pixel rectangle of differences inside a cell rectangle.
function tighten(r, cell) {
  const X0 = r.cx0 * cell, Y0 = r.cy0 * cell, X1 = Math.min(W - 1, (r.cx1 + 1) * cell - 1), Y1 = Math.min(H - 1, (r.cy1 + 1) * cell - 1);
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, n = 0;
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (map[y * W + x] === 1) { n++; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return Object.assign(rect(x0, y0, x1, y1), { pixels: n });
}

let regions = [];
let regionsMerged = false;
if (differing) {
  let cell = Math.max(1, Math.round(gap) || 1);
  let r = regionsWithCell(cell);
  // Too many pieces to merge by hand: coarser cells first.
  while (r.comps.length > 300) { cell *= 2; r = regionsWithCell(cell); regionsMerged = true; }
  let list = r.comps.map(c => tighten(c, r.cell));
  // Rectangles that overlap are one region.
  const overlap = (p, q) => p.x0 <= q.x1 && q.x0 <= p.x1 && p.y0 <= q.y1 && q.y0 <= p.y1;
  const union = (p, q) => Object.assign(rect(Math.min(p.x0, q.x0), Math.min(p.y0, q.y0), Math.max(p.x1, q.x1), Math.max(p.y1, q.y1)), { pixels: p.pixels + q.pixels });
  let changed = true;
  while (changed) {
    changed = false;
    outer: for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      if (overlap(list[i], list[j])) { list[i] = union(list[i], list[j]); list.splice(j, 1); changed = true; break outer; }
    }
  }
  // At most 12: merge the pair whose union adds the least area, again and again.
  while (list.length > 12) {
    regionsMerged = true;
    let best = null;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const u = union(list[i], list[j]);
      const cost = u.w * u.h - list[i].w * list[i].h - list[j].w * list[j].h;
      if (!best || cost < best.cost) best = { i, j, u, cost };
    }
    list[best.i] = best.u; list.splice(best.j, 1);
    // A merge can make rectangles overlap: join those too.
    let again = true;
    while (again) {
      again = false;
      outer2: for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        if (overlap(list[i], list[j])) { list[i] = union(list[i], list[j]); list.splice(j, 1); again = true; break outer2; }
      }
    }
  }
  regions = list.sort((p, q) => q.pixels - p.pixels);
}

// ---------------------------------------------------------------- diff picture
if (out) {
  const rgb = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 3;
    let r = 255, g = 255, b = 255;
    const src = (x < A.w && y < A.h) ? A : ((x < B.w && y < B.h) ? B : null);
    if (src) {
      const i = (y * src.w + x) * 4;
      const lum = (src.data[i] * 0.3 + src.data[i + 1] * 0.59 + src.data[i + 2] * 0.11);
      r = g = b = Math.round(200 + lum * 55 / 255); // faded to light grey
    }
    const v = map[y * W + x];
    if (v === 1) { r = 255; g = 0; b = 0; }
    else if (masks.length && inMask(x, y)) { r = Math.round(r * 0.6); g = Math.round(g * 0.75); b = 255; if (v === 2) { r = 60; g = 60; b = 220; } }
    rgb[o] = r; rgb[o + 1] = g; rgb[o + 2] = b;
  }
  const plot = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 3; rgb[o] = 255; rgb[o + 1] = 0; rgb[o + 2] = 255; };
  for (const r of regions) {
    for (let t = 0; t < 2; t++) {
      for (let x = r.x0 - 2 - t; x <= r.x1 + 2 + t; x++) { plot(x, r.y0 - 2 - t); plot(x, r.y1 + 2 + t); }
      for (let y = r.y0 - 2 - t; y <= r.y1 + 2 + t; y++) { plot(r.x0 - 2 - t, y); plot(r.x1 + 2 + t, y); }
    }
  }
  try { fs.writeFileSync(out, encodePng(W, H, rgb)); } catch (e) { fail('cannot write ' + out + ': ' + e.message); }
}

// ---------------------------------------------------------------- report
const result = {
  a: files[0],
  b: files[1],
  width: A.w,
  height: A.h,
  same: !sizeDiffers && differing === 0,
  differing,
  box,
  regions
};
if (regionsMerged) result.regionsMerged = true;
if (sizeDiffers) Object.assign(result, { sizeDiffers: true, sizeA: { w: A.w, h: A.h }, sizeB: { w: B.w, h: B.h }, note: 'sizes differ: the overlapping part was compared and every pixel outside it counts as differing' });
if (masks.length) result.masked = masks.map(m => Object.assign({}, m, { hiddenDifferingPixels: maskHits.get(m) }));
if (tolerance) result.tolerance = tolerance;
if (out) result.out = out;
console.log(JSON.stringify(result, null, 2));
process.exit(result.same ? 0 : 1);
