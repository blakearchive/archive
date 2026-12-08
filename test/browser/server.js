#!/usr/bin/env node
// server.js: the local server the browser checks load ("the harness").
//
//   node test/browser/server.js [<checkout>/blakearchive] [<port>]
//   npm run browser:server
//
// It serves the built site of a checkout (default: this repository's
// blakearchive folder, port 8020 or BLAKE_PORT) the way run.py routes it, and
// answers the site's data requests (/api, /images, /bad) from saved answers.
//
// Saved answers live in <work folder>/answers (see settings.js): one pair of
// files per address, <sha1>.json ({status, headers, method, url, savedAt})
// and <sha1>.body, where sha1 is taken of "<METHOD> <path and query>\n" and
// the request body.
//
// Two modes:
//   - BLAKE_UPSTREAM not set (the default): replay only. An address that has
//     no saved answer gets a 502 answer that names it; nothing is contacted.
//   - BLAKE_UPSTREAM=https://<server>: an address without a saved answer is
//     asked of that server once, through a gate, and the answer is saved
//     (answers of 500 and above are not saved: they may be passing errors).
//     The gate: at most 3 requests in flight at a time, their starts at least
//     150 ms apart, and the same address asked for twice at once is fetched
//     once. Only one server with BLAKE_UPSTREAM may run per work folder
//     (<work folder>/locks/upstream).
//
// Data requests: GET and POST are answered (and saved); HEAD gets the saved
// GET answer without its body; other methods get 405 and nothing is contacted.
// An address that does not start with exactly one "/" gets 400.
//
// GET /__harness/stats shows how many requests really left this machine
// ("sent"), how many were answered from disk ("fromCache"), and in replay-only
// mode which addresses had no saved answer ("notSavedAddresses").
'use strict';
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const settings = require('./settings');

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('usage: node test/browser/server.js [<checkout>/blakearchive] [<port>]   (see test/browser/README.md)');
  process.exit(0);
}
const ROOT = path.resolve(argv[0] || settings.SITE_ROOT);
const PORT = Number(argv[1] || settings.PORT);
const UPSTREAM = settings.UPSTREAM;
const ANSWERS = settings.DIRS.answers;
const MAX_CONCURRENT = settings.LIMITS.upstreamAtOnce;
const MIN_GAP_MS = settings.LIMITS.upstreamGapMs;
const UPSTREAM_TIMEOUT_MS = settings.LIMITS.upstreamTimeoutMs;
const NOT_SAVED_LISTED = 200;

if (!fs.existsSync(path.join(ROOT, 'static', 'html', 'main.html'))) {
  console.error('No site at ' + ROOT + ' (static/html/main.html is missing). Give the blakearchive folder of a checkout.');
  process.exit(1);
}
if (!fs.existsSync(path.join(ROOT, 'static', 'build', 'bundle.js'))) {
  console.error('The site at ' + ROOT + ' is not built (static/build/bundle.js is missing). Run "npm run build" in that checkout first.');
  process.exit(1);
}
if (UPSTREAM) {
  let u;
  try { u = new URL(UPSTREAM); } catch (e) {}
  if (!u || !/^https?:$/.test(u.protocol)) {
    console.error('BLAKE_UPSTREAM must be an http(s) address such as https://test-server.example.edu, not ' + UPSTREAM);
    process.exit(1);
  }
  // One server with BLAKE_UPSTREAM per work folder: two would double the
  // gate's limits.
  const lock = path.join(settings.DIRS.locks, 'upstream');
  if (!settings.takeLock(lock)) {
    console.error('Another local server with BLAKE_UPSTREAM set is running for this work folder (' + lock + '). Only one at a time: the limits on the upstream server are per server.');
    process.exit(1);
  }
  process.on('exit', () => settings.releaseLock(lock));
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(0));
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.map': 'application/json', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.eot': 'application/vnd.ms-fontobject', '.json': 'application/json', '.xsl': 'text/xml', '.xml': 'text/xml' };

function sendFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not Found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}

// ---------------------------------------------------------------------------
// The gate to the upstream server, and the saved answers
// ---------------------------------------------------------------------------

const gate = { active: 0, queue: [], lastStart: 0, timer: null, inFlight: new Map(), agent: null,
  stats: { sent: 0, fromCache: 0, shared: 0, failed: 0, notKept: 0, notSaved: 0 }, notSavedAddresses: [] };

function pump(g) {
  if (g.active >= MAX_CONCURRENT || !g.queue.length) return;
  const wait = g.lastStart + MIN_GAP_MS - Date.now();
  if (wait > 0) {
    if (!g.timer) g.timer = setTimeout(() => { g.timer = null; pump(g); }, wait);
    return;
  }
  const { job, resolve, reject } = g.queue.shift();
  g.active++;
  g.lastStart = Date.now();
  job().then(resolve, reject).finally(() => { g.active--; pump(g); });
  pump(g);
}

function throughGate(g, job) {
  return new Promise((resolve, reject) => { g.queue.push({ job, resolve, reject }); pump(g); });
}

function savedFiles(key) {
  return { meta: path.join(ANSWERS, key + '.json'), body: path.join(ANSWERS, key + '.body') };
}

function readSaved(key) {
  const f = savedFiles(key);
  try {
    const meta = JSON.parse(fs.readFileSync(f.meta, 'utf8'));
    return { status: meta.status, headers: meta.headers, body: fs.readFileSync(f.body) };
  } catch (e) {
    return null;
  }
}

function writeSaved(key, entry, about) {
  const f = savedFiles(key);
  const tmp = '.tmp-' + process.pid + '-' + crypto.randomBytes(4).toString('hex');
  try {
    fs.mkdirSync(ANSWERS, { recursive: true });
    fs.writeFileSync(f.body + tmp, entry.body);
    fs.renameSync(f.body + tmp, f.body);
    fs.writeFileSync(f.meta + tmp, JSON.stringify(Object.assign({ status: entry.status, headers: entry.headers }, about)));
    fs.renameSync(f.meta + tmp, f.meta);
  } catch (e) {
    console.error('could not save an answer: ' + e.message);
  }
}

function connection() {
  if (!gate.agent) {
    gate.agent = new (UPSTREAM.startsWith('https:') ? https : http).Agent({ keepAlive: true, maxSockets: MAX_CONCURRENT });
  }
  return gate.agent;
}

function askUpstream(method, pathAndQuery, reqHeaders, body) {
  return new Promise((resolve, reject) => {
    // Only ever the upstream server: the path is put after its origin, and the
    // result is checked (forward() has already refused "//host/..." and the like).
    const origin = new URL(UPSTREAM).origin;
    const target = new URL(origin + pathAndQuery);
    if (target.origin !== origin) return reject(new Error('refused: ' + pathAndQuery + ' is not an address on the upstream server'));
    const headers = { accept: reqHeaders.accept || '*/*', 'accept-encoding': 'gzip' };
    if (reqHeaders['content-type']) headers['content-type'] = reqHeaders['content-type'];
    if (reqHeaders['user-agent']) headers['user-agent'] = reqHeaders['user-agent'];
    if (body && body.length) headers['content-length'] = body.length;
    const lib = target.protocol === 'http:' ? http : https;
    const up = lib.request(target, { method, headers, timeout: UPSTREAM_TIMEOUT_MS, agent: connection() }, r => {
      const chunks = [];
      r.on('data', c => chunks.push(c));
      r.on('error', reject);
      r.on('end', () => {
        let data = Buffer.concat(chunks);
        const encoding = (r.headers['content-encoding'] || '').toLowerCase();
        try {
          if (encoding === 'gzip') data = zlib.gunzipSync(data);
          else if (encoding === 'deflate') data = zlib.inflateSync(data);
          else if (encoding === 'br') data = zlib.brotliDecompressSync(data);
        } catch (e) {
          return reject(new Error('cannot decode the answer: ' + e.message));
        }
        const h = {};
        for (const k of ['content-type', 'cache-control', 'etag', 'last-modified', 'expires']) if (r.headers[k]) h[k] = r.headers[k];
        if (r.headers.location) {
          // A redirect to the same server stays on the local address.
          let loc = r.headers.location;
          try { const u = new URL(loc, UPSTREAM); if (u.origin === new URL(UPSTREAM).origin) loc = u.pathname + u.search + u.hash; } catch (e) {}
          h.location = loc;
        }
        resolve({ status: r.statusCode, headers: h, body: data });
      });
    });
    up.on('timeout', () => up.destroy(new Error('no answer within ' + UPSTREAM_TIMEOUT_MS + ' ms')));
    up.on('error', reject);
    up.end(body && body.length ? body : undefined);
  });
}

class NotSaved extends Error {}

// One answer for (method, address, body): from disk when it is there;
// otherwise from the upstream server through the gate, or, in replay-only
// mode, an error that names the address.
function answerFor(method, pathAndQuery, reqHeaders, body) {
  const g = gate;
  const key = crypto.createHash('sha1').update(method + ' ' + pathAndQuery + '\n').update(body || '').digest('hex');
  const hit = readSaved(key);
  if (hit) { g.stats.fromCache++; return Promise.resolve(hit); }
  if (g.inFlight.has(key)) { g.stats.shared++; return g.inFlight.get(key); }
  if (!UPSTREAM) {
    g.stats.notSaved++;
    const address = method + ' ' + pathAndQuery;
    if (g.notSavedAddresses.length < NOT_SAVED_LISTED && !g.notSavedAddresses.includes(address)) g.notSavedAddresses.push(address);
    console.log('not saved (replay only, nothing fetched): ' + address);
    return Promise.reject(new NotSaved('no saved answer for ' + address + ' (replay only: BLAKE_UPSTREAM is not set, so nothing was fetched)'));
  }
  const p = throughGate(g, () => {
    g.stats.sent++;
    return askUpstream(method, pathAndQuery, reqHeaders, body);
  }).then(entry => {
    // Answers that will not change are kept; a server error may be a passing one.
    if (entry.status < 500) writeSaved(key, entry, { method, url: pathAndQuery, savedAt: new Date().toISOString() });
    else g.stats.notKept++;
    return entry;
  }, err => { g.stats.failed++; throw err; }).finally(() => g.inFlight.delete(key));
  g.inFlight.set(key, p);
  return p;
}

function forward(req, res) {
  // A path that starts with exactly one "/" (not "//host/..." or "/\host/...",
  // nor a whole address): anything else could name another server.
  if (!/^\/[^/\\]/.test(req.url)) { res.writeHead(400, { 'Content-Type': 'text/plain' }); res.end('bad address: ' + req.url); return; }
  // Only GET and POST are asked for and saved; HEAD is answered from the saved
  // GET answer. Other methods could change data upstream: refused.
  if (!['GET', 'HEAD', 'POST'].includes(req.method)) { res.writeHead(405, { 'Content-Type': 'text/plain', Allow: 'GET, HEAD, POST' }); res.end(req.method + ' is not allowed'); return; }
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    answerFor(method, req.url, req.headers, Buffer.concat(chunks)).then(entry => {
      const h = Object.assign({}, entry.headers, { 'content-length': entry.body.length });
      res.writeHead(entry.status, h);
      res.end(req.method === 'HEAD' ? undefined : entry.body);
    }, e => {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end((e instanceof NotSaved ? '' : 'upstream error: ') + e.message);
    });
  });
}

function harnessInfo(req, res) {
  const out = {
    mode: UPSTREAM ? 'upstream' : 'replay-only',
    maxConcurrent: MAX_CONCURRENT,
    minGapMs: MIN_GAP_MS,
    answersDir: ANSWERS,
    site: ROOT,
    servers: {
      [UPSTREAM ? 'upstream' : 'replay-only']: Object.assign({ inFlight: gate.active, waiting: gate.queue.length }, gate.stats)
    },
    notSavedAddresses: gate.notSavedAddresses
  };
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(out, null, 2) + '\n');
}

// ---------------------------------------------------------------------------
// The server
// ---------------------------------------------------------------------------

http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch (e) { res.writeHead(400); res.end(); return; }
  if (p.startsWith('/__harness/')) return harnessInfo(req, res);
  if (p.startsWith('/static/')) {
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
    return sendFile(res, file);
  }
  // The exhibitions list as the site's new backend code returns it (the
  // upstream server ran older code when the answers were saved).
  if (p === '/api/exhibits/' && fs.existsSync(settings.EXHIBITS_SAMPLE)) return sendFile(res, settings.EXHIBITS_SAMPLE);
  if (p.startsWith('/api/') || p.startsWith('/images/') || p.startsWith('/bad/')) return forward(req, res);
  if (p.startsWith('/icon/')) return sendFile(res, path.join(ROOT, 'static/img/global', path.basename(p)));
  if (p === '/lightbox' || p.startsWith('/cropper/')) return sendFile(res, path.join(ROOT, 'static/html/lightbox.html'));
  return sendFile(res, path.join(ROOT, 'static/html/main.html'));
}).listen(PORT, '127.0.0.1', () => {
  console.log('Blake Archive check server on http://127.0.0.1:' + PORT + ' serving ' + ROOT);
  console.log(UPSTREAM
    ? 'Data: saved answers in ' + ANSWERS + '; addresses not saved are asked of ' + UPSTREAM + ' (at most ' + MAX_CONCURRENT + ' at a time, ' + MIN_GAP_MS + ' ms apart)'
    : 'Data: saved answers in ' + ANSWERS + ', replay only (BLAKE_UPSTREAM is not set: nothing is fetched)');
  let saved = 0;
  try { saved = fs.readdirSync(ANSWERS).length; } catch (e) {}
  if (!UPSTREAM && !saved) console.log('Note: there are no saved answers in ' + ANSWERS + '; every data request will fail and nearly every step will too. See README.md, "Saved answers".');
}).on('error', e => {
  console.error('Cannot listen on 127.0.0.1:' + PORT + ': ' + e.message);
  process.exit(1);
});
