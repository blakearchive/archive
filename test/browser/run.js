#!/usr/bin/env node
// run.js: runs the browser checks against the local server, one suite after
// another, and compares the pictures with a reference set.
//
//   node test/browser/run.js [label] [--only a11y,titles,shots] [--ref <label>] [--base <url>]
//   npm run browser:check -- repo1
//   npm run browser:check -- repo1 --only titles
//
//   label   names the results (letters, digits, . _ -); default: the time, in UTC
//   --only  the suites to run (default all three): a11y (the nine keyboard
//           and screen-reader checks, 136 steps), titles (page titles, 58
//           steps), shots (56 screen pictures)
//   --ref   the picture set the new pictures are compared with (default
//           reference); the comparison is left out, with one line that says
//           so, when there is no such set (see README.md, "Reference pictures")
//   --base  the local server (default http://127.0.0.1:8020, or BLAKE_PORT)
//
// The local server must be running (npm run browser:server). Everything is
// written to the work folder (settings.js); what this prints is also saved
// in <work folder>/runs/<label>.txt. Exit 0 when every step passed and every
// picture was taken, 1 otherwise (pictures that differ from the reference set
// do not change the exit code: see README.md on pictures that flicker).
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const settings = require('./settings');
settings.requireNode22();

const SUITES = ['a11y', 'titles', 'shots'];
const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('usage: node test/browser/run.js [label] [--only a11y,titles,shots] [--ref <label>] [--base <url>]');
  process.exit(0);
}
const label = positional[0] || new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const only = opt('only') ? opt('only').split(',').map(s => s.trim()).filter(Boolean) : SUITES;
const ref = opt('ref') || 'reference';
const base = opt('base') || settings.BASE;
if (!settings.validLabel(label) || !settings.validLabel(ref)) { console.error('labels: letters, digits, . _ -'); process.exit(2); }
for (const s of only) if (!SUITES.includes(s)) { console.error('unknown suite ' + s + ' (known: ' + SUITES.join(', ') + ')'); process.exit(2); }
if (!settings.isLocalUrl(base)) { console.error('The checks load only the local server (http://127.0.0.1:<port> or http://localhost:<port>), not ' + base); process.exit(2); }
// Every suite needs Chrome: say so once, before anything runs.
const chrome = settings.findChrome();
if (chrome.error) { console.error(chrome.error); process.exit(1); }

fs.mkdirSync(settings.DIRS.runs, { recursive: true });
const logFile = path.join(settings.DIRS.runs, label + '.txt');
const log = fs.createWriteStream(logFile, { flags: 'w' });
const say = s => { process.stdout.write(s + '\n'); log.write(s + '\n'); };

// ------------------------------------------------------------ one run at a time
const RUN_LOCK = path.join(settings.DIRS.locks, 'run');
function takeRunLock() { return settings.takeLock(RUN_LOCK); }
function releaseRunLock() { settings.releaseLock(RUN_LOCK); }

// ------------------------------------------------------------ helpers
function stats() {
  return new Promise(resolve => {
    const req = http.get(base.replace(/\/+$/, '') + '/__harness/stats', { timeout: 5000 }, res => {
      let body = '';
      res.on('data', c => (body += c));
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { resolve(null); } });
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve(null));
  });
}

function totals(st) {
  const t = { sent: 0, fromCache: 0, notSaved: 0 };
  for (const s of Object.values((st && st.servers) || {})) { t.sent += s.sent || 0; t.fromCache += s.fromCache || 0; t.notSaved += s.notSaved || 0; }
  return t;
}

function showStats(st) {
  const copy = Object.assign({}, st);
  delete copy.answersDir; delete copy.site;
  return JSON.stringify(copy, null, 2);
}

// Runs a node script, its output shown and saved; resolves with that output.
function node(script, args) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [script, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', c => { out += c; process.stdout.write(c); log.write(c); });
    child.stderr.on('data', c => { process.stderr.write(c); log.write(c); });
    child.on('close', code => resolve({ code, out }));
  });
}

let stopping = false;
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { if (!stopping) { stopping = true; releaseRunLock(); process.exit(1); } });

// ------------------------------------------------------------ the run
(async () => {
  if (!takeRunLock()) {
    console.error('Another run of the checks is in progress (' + RUN_LOCK + '). Only one run at a time.');
    process.exit(1);
  }
  const results = { ok: true, lines: [] };
  try {
    say('== base ' + base + ', label ' + label + ', suites ' + only.join(', '));
    say(new Date().toUTCString());
    const before = await stats();
    if (!before) {
      say('The local server does not answer at ' + base + '. Start it first (npm run browser:server), and build the site before that (npm run build). ' +
        'If the server runs on another port, pass --base http://127.0.0.1:<port> or set BLAKE_PORT for both.');
      results.ok = false;
      return;
    }
    say('== local server, before (requests that really left this machine: "sent")');
    say(showStats(before));

    if (only.includes('a11y')) {
      say('== keyboard and screen-reader checks (' + label + ')');
      const r = await node(path.join(settings.HERE, 'suites', 'a11y', 'run.js'), [base, label]);
      let pass = 0, all = 0, points = 0, passedPoints = 0;
      for (const m of r.out.matchAll(/^(\w\w)\s+(PASS|FAIL|ERROR)\s+(?:(\d+) of (\d+) steps pass)?/gm)) {
        points++;
        if (m[2] === 'PASS') passedPoints++;
        if (m[3]) { pass += Number(m[3]); all += Number(m[4]); }
      }
      if (passedPoints !== points || points !== 9) results.ok = false;
      results.lines.push('keyboard and screen-reader checks: ' + passedPoints + ' of ' + points + ' checks pass, ' + pass + ' of ' + all + ' steps');
    }
    if (only.includes('titles')) {
      say('== page titles (' + label + ')');
      const r = await node(path.join(settings.HERE, 'suites', 'titles', 'run.js'), [base, label]);
      const m = r.out.match(/^titles: (\d+) of (\d+) steps pass(.*)$/m);
      if (!m || m[1] !== m[2] || m[3]) results.ok = false;
      results.lines.push(m ? 'page titles: ' + m[1] + ' of ' + m[2] + ' steps pass' + m[3] : 'page titles: no summary (see above)');
    }
    if (only.includes('shots')) {
      say('== screen pictures (' + label + ')');
      const r = await node(path.join(settings.HERE, 'suites', 'shots', 'run.js'), [base, label]);
      if (r.code !== 0) results.ok = false;
      const m = r.out.match(/^(all \d+ shots taken|\d+ of \d+ shots FAILED)$/m);
      results.lines.push('screen pictures: ' + (m ? m[1] : 'no summary (see above)'));
      if (fs.existsSync(path.join(settings.DIRS.shots, ref)) && ref !== label) {
        say('== screen pictures: ' + ref + ' against ' + label);
        const c = await node(path.join(settings.HERE, 'suites', 'shots', 'compare.js'), [ref, label]);
        const cm = c.out.match(/^(\d+) same, (\d+) differ, (\d+) missing\/failed, of (\d+)/m);
        results.lines.push('compared with ' + ref + ': ' + (cm ? cm[1] + ' same, ' + cm[2] + ' differ, ' + cm[3] + ' missing or failed, of ' + cm[4] : 'no summary (see above)'));
        for (const line of c.out.split('\n').filter(l => /^(DIFFERS|MISSING|ERROR)/.test(l))) results.lines.push('  ' + line);
      } else {
        results.lines.push('pictures not compared: there is no reference set ' + ref + ' in ' + settings.DIRS.shots +
          ' (take one, or pass --ref <label>: see README.md, "Reference pictures")');
      }
    }

    const after = await stats();
    say('== local server, after');
    say(after ? showStats(after) : 'the local server did not answer');
    const b = totals(before), a = totals(after);
    results.lines.push('requests sent upstream during this run: ' + (a.sent - b.sent) + (after && after.mode === 'replay-only' ? ' (replay only: nothing can be sent)' : ''));
    results.lines.push('addresses without a saved answer during this run: ' + (a.notSaved - b.notSaved));
    if (after && after.notSavedAddresses && after.notSavedAddresses.length) {
      for (const x of after.notSavedAddresses) results.lines.push('  not saved (since the server started): ' + x);
    }
    say('== summary (' + label + ')');
    for (const l of results.lines) say(l);
    say(new Date().toUTCString());
    say('this output: ' + logFile);
  } finally {
    releaseRunLock();
    log.end(() => process.exit(results.ok ? 0 : 1));
  }
})();
