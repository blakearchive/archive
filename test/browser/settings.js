// settings.js: the one place where the browser checks are set up.
//
// Everything here can be read by the local server (server.js), the page tools
// (tools/*.js) and the runners (run.js, suites/*/run.js). Three things can be
// changed from outside, with environment variables:
//
//   BLAKE_UPSTREAM   the address of the server that answers /api and /images
//                    (for example https://test-server.example.edu). Not set:
//                    the local server replays saved answers only and contacts
//                    nothing. This is the default.
//   BLAKE_CHECK_DIR  the work folder: saved answers, results, pictures, locks
//                    and the browsers' throwaway profiles. Default: .work next
//                    to this file (ignored by git). A relative path is taken
//                    from the repository folder, not the current folder, so
//                    that the server and the runner always agree.
//   CHROME           the path of Google Chrome (or Chromium). Default: the
//                    usual place on macOS, Linux or Windows.
//   BLAKE_PORT       the port of the local server (default 8020).
//
// The safety limits below are fixed on purpose: they are not read from the
// environment.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const HERE = __dirname;
const REPO = path.resolve(HERE, '..', '..');

// ------------------------------------------------------------------ limits
const LIMITS = {
  // The gate to the upstream server (only used when BLAKE_UPSTREAM is set).
  upstreamAtOnce: 3,        // requests in flight at a time
  upstreamGapMs: 150,       // between the starts of two requests
  upstreamTimeoutMs: 60000,
  // Page checks (headless Chrome) on this machine, counted through the locks
  // in the work folder.
  pageChecksAtOnce: 2,
  pageCheckGapMs: 3000,     // between the starts of two page checks
  pageCheckQueueMs: 20 * 60 * 1000
};

// ------------------------------------------------------------------ places
const WORK = process.env.BLAKE_CHECK_DIR ? path.resolve(REPO, process.env.BLAKE_CHECK_DIR) : path.join(HERE, '.work');
const DIRS = {
  work: WORK,
  answers: path.join(WORK, 'answers'),      // saved answers of the upstream server
  a11y: path.join(WORK, 'a11y'),            // a11y/<label>/<point>.json, run.log
  titles: path.join(WORK, 'titles'),        // titles/<label>/walk-<n>.json, summary.json
  shots: path.join(WORK, 'shots'),          // shots/<label>/*.png (picture sets), shots/diff-<a>-<b>/
  generated: path.join(WORK, 'generated'),  // code the runners write for the page tools
  runs: path.join(WORK, 'runs'),            // runs/<label>.txt: what run.js printed
  locks: path.join(WORK, 'locks'),          // page-check slots, start stamp, the run lock
  profiles: path.join(WORK, 'profiles')     // throwaway Chrome profiles (pagecheck-*)
};
const LOG = path.join(WORK, 'pagecheck.log');

const SITE_ROOT = path.join(REPO, 'blakearchive');
const PORT = Number(process.env.BLAKE_PORT || 8020);
const BASE = 'http://127.0.0.1:' + PORT;
const UPSTREAM = (process.env.BLAKE_UPSTREAM || '').trim().replace(/\/+$/, '') || null;

// The exhibitions list the site's new code returns, served for /api/exhibits/
// in place of the upstream server's answer (see server.js).
const EXHIBITS_SAMPLE = path.join(HERE, 'fixtures', 'exhibits-api-sample.json');

// ------------------------------------------------------------------ Node
// The page tools speak to Chrome with the WebSocket that Node has built in
// from version 22 on.
function requireNode22(what) {
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 22 || typeof WebSocket !== 'function') {
    console.error((what || 'The browser checks') + ' need Node 22 or later (they use the WebSocket built into Node). ' +
      'This is Node ' + process.versions.node + ' (' + process.execPath + ').');
    process.exit(1);
  }
}

// ------------------------------------------------------------------ Chrome
function chromeCandidates() {
  const list = [];
  if (process.platform === 'darwin') {
    list.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      path.join(os.homedir(), 'Applications', 'Google Chrome.app', 'Contents', 'MacOS', 'Google Chrome'),
      '/Applications/Chromium.app/Contents/MacOS/Chromium');
  } else if (process.platform === 'win32') {
    for (const root of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
      if (root) list.push(path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    }
  } else {
    for (const dir of (process.env.PATH || '').split(path.delimiter)) {
      if (!dir) continue;
      for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) list.push(path.join(dir, name));
    }
    list.push('/opt/google/chrome/chrome');
  }
  return list;
}

/** { path } of Chrome, or { error } with a message that says how to give it. */
function findChrome() {
  if (process.env.CHROME) {
    if (fs.existsSync(process.env.CHROME)) return { path: process.env.CHROME };
    return { error: 'CHROME is set to ' + process.env.CHROME + ', but there is no file there.' };
  }
  const found = chromeCandidates().find(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } });
  if (found) return { path: found };
  return { error: 'Google Chrome was not found. Set CHROME to its path, for example ' +
    (process.platform === 'win32' ? 'CHROME="C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"'
      : process.platform === 'darwin' ? 'CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"'
        : 'CHROME=/usr/bin/google-chrome') + '.' };
}

/** The path of Chrome, or exits with a message that says how to give it. */
function chromePath() {
  const c = findChrome();
  if (c.path) return c.path;
  console.log(JSON.stringify({ error: c.error }, null, 2));
  process.exit(1);
}

/**
 * Takes a lock: a folder that holds the process id. A lock left behind by a
 * process that has ended is taken over. True when the lock was taken.
 */
function takeLock(dir) {
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, 'pid'), String(process.pid));
      return true;
    } catch (e) {
      let stale = false;
      try {
        const pid = Number(fs.readFileSync(path.join(dir, 'pid'), 'utf8'));
        try { process.kill(pid, 0); } catch (e2) { stale = e2.code === 'ESRCH'; }
      } catch (e2) {
        try { stale = Date.now() - fs.statSync(dir).mtimeMs > 10000; } catch (e3) {}
      }
      if (attempt === 0 && stale) fs.rmSync(dir, { recursive: true, force: true }); else return false;
    }
  }
  return false;
}

function releaseLock(dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} }

/**
 * The flags that keep a page check's Chrome on this machine: every request to
 * an address other than 127.0.0.1 or localhost goes to a proxy that does not
 * exist (nothing is sent; loopback addresses never use a proxy), and no host
 * name other than localhost is looked up.
 */
const CHROME_LOCAL_ONLY_FLAGS = [
  '--proxy-server=http://127.0.0.1:9',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1'
];

// ------------------------------------------------------------------ addresses
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

/** True for an http(s) address on this machine (127.0.0.1 or localhost). */
function isLocalUrl(u) {
  try {
    const x = new URL(u);
    return (x.protocol === 'http:' || x.protocol === 'https:') && LOCAL_HOSTS.has(x.hostname);
  } catch (e) {
    return false;
  }
}

/** True for an http(s) or ws(s) address that is not on this machine. */
function isOutsideUrl(u) {
  try {
    const x = new URL(u);
    return /^(https?|wss?):$/.test(x.protocol) && !LOCAL_HOSTS.has(x.hostname);
  } catch (e) {
    return false;
  }
}

/** The base address a page tool may load (127.0.0.1 or localhost only), or exits. */
function localBaseOrExit(base) {
  const b = base || BASE;
  if (!isLocalUrl(b)) {
    console.log(JSON.stringify({ error: 'The page tools load only the local server (http://127.0.0.1:<port> or http://localhost:<port>), not ' + b + '. Start it with: npm run browser:server' }, null, 2));
    process.exit(1);
  }
  return b;
}

/** A new, empty Chrome profile folder in the work folder (name starts with pagecheck-). */
function newProfileDir() {
  fs.mkdirSync(DIRS.profiles, { recursive: true });
  return fs.mkdtempSync(path.join(DIRS.profiles, 'pagecheck-'));
}

/** A label for a run: letters, digits, dot, dash, underscore. */
function validLabel(label) {
  return typeof label === 'string' && /^[A-Za-z0-9._-]+$/.test(label);
}

module.exports = {
  HERE, REPO, WORK, DIRS, LOG, SITE_ROOT, PORT, BASE, UPSTREAM, EXHIBITS_SAMPLE, LIMITS,
  CHROME_LOCAL_ONLY_FLAGS, requireNode22, findChrome, chromePath, takeLock, releaseLock, isLocalUrl, isOutsideUrl,
  localBaseOrExit, newProfileDir, validLabel
};
