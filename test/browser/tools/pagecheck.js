#!/usr/bin/env node
// pagecheck: load a page of the frontend in headless Chrome (a throwaway
// profile, nothing shared with anyone's browser), run some JavaScript in it,
// and print what happened as JSON: the value your code returned, the final
// address, console errors, uncaught exceptions and failed requests.
//
//   node pagecheck.js --base http://127.0.0.1:8020 --url '/copy/thel.b' \
//        --eval 'await waitFor("#archive-tabs"); return { tabs: $$("#archive-tabs li").map(e => e.innerText) }'
//
// Options
//   --base <origin>      default http://127.0.0.1:8020 (BLAKE_PORT; see settings.js);
//                        only 127.0.0.1 or localhost is accepted
//   --url <path>         page to open (default /)
//   --eval <js>          body of an async function run in the page; "return" a JSON-able value
//   --file <path>        the same, read from a file (use this for anything long)
//   --wait <ms>          pause after the page has loaded, before your code (default 1500)
//   --shot <file.png>    save a screenshot after your code has run (view it with the Read tool)
//   --width/--height     window size (default 1400 x 900)
//   --warnings           also list console warnings
//   --timeout <ms>       give up after this long (default 60000)
//
// Helpers available to your code:
//   sleep(ms)                      wait
//   waitFor(selector | fn, ms?)    wait until the element exists / fn() is truthy (default 8000 ms); returns it
//   $(sel), $$(sel)                querySelector, querySelectorAll as an array
//   text(sel)                      innerText of the first match, or null
//   click(sel | element)           click it (throws if there is nothing to click)
//   visible(sel | element)         true if it takes up space on the page
// Exit code: 0 when the page ran, 1 when pagecheck itself failed. Console
// errors do not change the exit code: read them in the output.
//
// Going easy on the real sites (built in; nothing to do, but do not work around it):
//   - Only the local server is loaded (--base http://127.0.0.1:<port> or
//     http://localhost:<port>: test/browser/server.js), which answers the
//     site's data requests from saved answers. Any other base is refused.
//   - Chrome is started so that nothing it asks for leaves this machine: every
//     address other than 127.0.0.1 or localhost goes to a proxy that does not
//     exist, and no other host name is looked up (settings.js,
//     CHROME_LOCAL_ONLY_FLAGS). What the page asked for outside this machine
//     is listed under "blockedRequests" with "(outside this machine: not
//     loaded)", and is not counted as a failed request or a console error.
//   - At most two page checks run on this machine at a time, a few seconds
//     apart, counted together with a11ycheck.js and shotcheck.js (same lock
//     directory and log, in the work folder). A check that has to wait says so
//     in "waitedMs"; the --timeout clock starts when the page check itself
//     starts.
//   - Requests to Google Analytics are not sent (automated visits should not be
//     counted). They are listed under "blockedRequests"; what the page asked
//     analytics to record is still in window.ga.q.

const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const settings = require('../settings');
settings.requireNode22('pagecheck');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const key = a.slice(2);
  const next = process.argv[i + 1];
  if (next === undefined || next.startsWith('--')) args[key] = true; else { args[key] = next; i++; }
}

// Only the local server is loaded; it keeps the site's data on disk.
const base = settings.localBaseOrExit(typeof args.base === 'string' ? args.base : undefined);
const url = new URL(args.url || '/', base).href;
if (!settings.isLocalUrl(url)) {
  console.log(JSON.stringify({ error: 'The page tools load only the local server, not ' + url }, null, 2));
  process.exit(1);
}
const wait = Number(args.wait || 1500);
const timeout = Number(args.timeout || 60000);
const width = Number(args.width || 1400);
const height = Number(args.height || 900);
const userCode = args.file ? fs.readFileSync(args.file, 'utf8') : (args.eval || 'return document.title');

const CHROME = settings.chromePath();
const profile = settings.newProfileDir();

const prelude = `
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const text = s => { const e = $(s); return e ? e.innerText : null; };
  const waitFor = async (test, ms = 8000) => {
    const t0 = Date.now();
    for (;;) {
      const v = typeof test === 'string' ? document.querySelector(test) : test();
      if (v) return v;
      if (Date.now() - t0 > ms) throw new Error('waitFor timed out: ' + test);
      await sleep(100);
    }
  };
  const click = s => { const e = typeof s === 'string' ? $(s) : s; if (!e) throw new Error('nothing to click: ' + s); e.click(); };
  const visible = s => { const e = typeof s === 'string' ? $(s) : s; if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
`;

// ---------------------------------------------------------------------------
// One of two places: at most MAX_AT_ONCE page checks run on this machine at a
// time, and their starts are at least START_GAP_MS apart.
// ---------------------------------------------------------------------------
const MAX_AT_ONCE = settings.LIMITS.pageChecksAtOnce;
const START_GAP_MS = settings.LIMITS.pageCheckGapMs;
const MAX_QUEUE_MS = settings.LIMITS.pageCheckQueueMs;
const LOCKS = settings.DIRS.locks;
const LOG = settings.LOG;
let slot = null;
let waitedMs = 0;

function slotIsStale(dir) {
  try {
    const pid = Number(fs.readFileSync(path.join(dir, 'pid'), 'utf8'));
    try { process.kill(pid, 0); return false; } catch (e) { return e.code === 'ESRCH'; }
  } catch (e) {
    // No pid yet: its owner is just taking it, unless it has been like that for a while.
    try { return Date.now() - fs.statSync(dir).mtimeMs > 5000; } catch (e2) { return false; }
  }
}

function takeSlot() {
  fs.mkdirSync(LOCKS, { recursive: true });
  for (let i = 1; i <= MAX_AT_ONCE; i++) {
    const dir = path.join(LOCKS, 'slot-' + i);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        fs.mkdirSync(dir);
        fs.writeFileSync(path.join(dir, 'pid'), String(process.pid));
        return dir;
      } catch (e) {
        if (attempt === 0 && slotIsStale(dir)) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e2) {} } else break;
      }
    }
  }
  return null;
}

function releaseSlot() {
  if (slot) { try { fs.rmSync(slot, { recursive: true, force: true }); } catch (e) {} slot = null; }
}

// A page check that was killed can leave its browser behind: stop those.
function stopOrphanedBrowsers() {
  try {
    const ps = execFileSync('ps', ['-axo', 'pid=,ppid=,command='], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    for (const line of ps.split('\n')) {
      const m = line.match(/^\s*(\d+)\s+(\d+)\s+(.*)$/);
      if (m && m[2] === '1' && /--headless/.test(m[3]) && /--user-data-dir=.*pagecheck-/.test(m[3])) {
        try { process.kill(Number(m[1]), 'SIGKILL'); } catch (e) {}
      }
    }
  } catch (e) {}
}

const pause = ms => new Promise(r => setTimeout(r, ms));

async function queueUp() {
  const t0 = Date.now();
  for (;;) {
    slot = takeSlot();
    if (slot) break;
    if (Date.now() - t0 > MAX_QUEUE_MS) throw new Error('no free place for a page check after ' + MAX_QUEUE_MS + ' ms (at most ' + MAX_AT_ONCE + ' run at a time)');
    await pause(500 + Math.floor(Math.random() * 500));
  }
  // Starts are spaced out, whoever makes them.
  const stamp = path.join(LOCKS, 'last-start');
  for (;;) {
    let last = 0;
    try { last = Number(fs.readFileSync(stamp, 'utf8')) || 0; } catch (e) {}
    const wait = last + START_GAP_MS - Date.now();
    if (wait <= 0) break;
    await pause(wait);
  }
  try { fs.writeFileSync(stamp, String(Date.now())); } catch (e) {}
  waitedMs = Date.now() - t0;
  try { fs.appendFileSync(LOG, new Date().toISOString() + ' ' + url + ' waited=' + waitedMs + '\n'); } catch (e) {}
}

let chrome;
let done = false;
function finish(code, out) {
  if (done) return;
  done = true;
  if (out !== undefined) console.log(JSON.stringify(out, null, 2));
  try { chrome && chrome.kill('SIGKILL'); } catch (e) {}
  releaseSlot();
  setTimeout(() => {
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
    process.exit(code);
  }, 200);
}
process.on('SIGINT', () => finish(1));
process.on('SIGTERM', () => finish(1));
process.on('SIGHUP', () => finish(1));

let stderr = '';
function launch() {
  setTimeout(() => finish(1, { error: 'pagecheck timed out after ' + timeout + ' ms' }), timeout);

  chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--mute-audio',
    '--user-data-dir=' + profile, '--remote-debugging-port=0',
    ...settings.CHROME_LOCAL_ONLY_FLAGS,
    `--window-size=${width},${height}`, 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  chrome.stderr.on('data', chunk => {
    stderr += chunk;
    const m = stderr.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m && !chrome.connected) { chrome.connected = true; run(m[1]).catch(e => finish(1, { error: String(e && e.stack || e) })); }
  });
  chrome.on('exit', () => { if (!done) finish(1, { error: 'Chrome exited early', stderr: stderr.slice(-500) }); });
}

stopOrphanedBrowsers();
queueUp().then(launch, e => finish(1, { error: String(e && e.message || e) }));

async function run(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('cannot connect to Chrome')); });

  let nextId = 1;
  const pending = new Map();
  const consoleErrors = [];
  const consoleWarnings = [];
  const pageErrors = [];
  const failedRequests = [];
  const blockedRequests = [];
  const requests = new Map();
  const requestUrls = new Map();
  let loaded;
  const loadFired = new Promise(r => (loaded = r));

  const brief = v => (v.value !== undefined ? (typeof v.value === 'string' ? v.value : JSON.stringify(v.value)) : (v.description || v.type));

  ws.onmessage = event => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      return;
    }
    const p = msg.params || {};
    switch (msg.method) {
      case 'Runtime.consoleAPICalled': {
        const line = p.args.map(brief).join(' ').slice(0, 600);
        if (p.type === 'error' || p.type === 'assert') consoleErrors.push(line);
        else if (p.type === 'warning') consoleWarnings.push(line);
        break;
      }
      case 'Runtime.exceptionThrown': {
        const d = p.exceptionDetails;
        pageErrors.push(((d.exception && d.exception.description) || d.text || '').slice(0, 600));
        break;
      }
      case 'Log.entryAdded':
        // A request this tool held back (analytics, or anything outside this machine) is not an error of the page.
        if (p.entry.level === 'error' && !/ERR_BLOCKED_BY_CLIENT/.test(p.entry.text || '') && !(p.entry.url && settings.isOutsideUrl(p.entry.url))) consoleErrors.push((p.entry.text + (p.entry.url ? ' (' + p.entry.url + ')' : '')).slice(0, 600));
        break;
      case 'Network.requestWillBeSent':
        requests.set(p.requestId, p.request.method + ' ' + p.request.url);
        requestUrls.set(p.requestId, p.request.url);
        break;
      case 'Network.responseReceived':
        if (p.response.status >= 400) failedRequests.push(p.response.status + ' ' + (requests.get(p.requestId) || p.response.url));
        break;
      case 'Network.loadingFailed':
        if (p.blockedReason === 'inspector') blockedRequests.push(requests.get(p.requestId) || '');
        else if (settings.isOutsideUrl(requestUrls.get(p.requestId))) blockedRequests.push((requests.get(p.requestId) || '') + ' (outside this machine: not loaded)');
        else if (!p.canceled) failedRequests.push('FAILED ' + (requests.get(p.requestId) || '') + ' ' + (p.errorText || ''));
        break;
      case 'Page.loadEventFired':
        loaded();
        break;
    }
  };

  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const id = nextId++;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (method, params) => send(method, params, sessionId);

  await s('Page.enable');
  await s('Runtime.enable');
  await s('Log.enable');
  await s('Network.enable');
  // Automated visits are not reported to the site's analytics.
  await s('Network.setBlockedURLs', { urls: ['*google-analytics.com*', '*googletagmanager.com*'] });
  await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await s('Page.navigate', { url });
  await Promise.race([loadFired, new Promise(r => setTimeout(r, 20000))]);
  await new Promise(r => setTimeout(r, wait));

  let result;
  let evalError;
  try {
    const r = await s('Runtime.evaluate', {
      expression: `(async () => { ${prelude}\n${userCode}\n })()`,
      awaitPromise: true,
      returnByValue: true
    });
    if (r.exceptionDetails) {
      evalError = (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text;
    } else {
      result = r.result.value;
    }
  } catch (e) {
    evalError = String(e.message || e);
  }

  let address;
  try {
    address = (await s('Runtime.evaluate', { expression: 'location.pathname + location.search + location.hash', returnByValue: true })).result.value;
  } catch (e) {}

  if (typeof args.shot === 'string') {
    const shot = await s('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(args.shot, Buffer.from(shot.data, 'base64'));
  }

  const out = { address, result };
  if (evalError) out.evalError = evalError;
  out.consoleErrors = consoleErrors;
  out.pageErrors = pageErrors;
  out.failedRequests = failedRequests;
  if (blockedRequests.length) out.blockedRequests = [...new Set(blockedRequests)];
  if (waitedMs > 5000) out.waitedMs = waitedMs;
  if (args.warnings) out.consoleWarnings = consoleWarnings;
  if (typeof args.shot === 'string') out.screenshot = args.shot;
  finish(0, out);
}
