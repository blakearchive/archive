#!/usr/bin/env node
// Runs the nine keyboard and screen-reader checks (1A ... 3C) one after
// another (never two at once), saves each result as
//   <work folder>/a11y/<label>/<point>.json
// and prints one line per point.
//
//   node suites/a11y/run.js <base> <label>
//   node suites/a11y/run.js http://127.0.0.1:8020 baseline
//
// Each check loads one page of the site in headless Chrome through
// tools/a11ycheck.js, which keeps to the shared limits (two page checks on the
// machine at a time, spaced starts, only the local server is loaded).
// Messages the tool writes to stderr go to <label>/run.log.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const settings = require('../../settings');
settings.requireNode22();

const [BASE, LABEL] = process.argv.slice(2);
if (!BASE || !settings.validLabel(LABEL)) {
  console.error('usage: node run.js <base> <label>   (label: letters, digits, . _ -)');
  process.exit(2);
}
const HERE = __dirname;
const TOOL = path.join(settings.HERE, 'tools', 'a11ycheck.js');
const OUT = path.join(settings.DIRS.a11y, LABEL);
fs.mkdirSync(OUT, { recursive: true });

const WORK = '/work/thel';
const COPY = '/copy/thel.b?descId=thel.b.illbk.02';
const SEARCH = '/search?search=tyger';

const stamp = () => new Date().toISOString().slice(11, 19) + 'Z';

function run(point, url) {
  const log = path.join(OUT, 'run.log');
  fs.appendFileSync(log, '== ' + point + ' ' + url + ' ' + stamp() + '\n');
  const out = fs.openSync(path.join(OUT, point + '.json'), 'w');
  const err = fs.openSync(log, 'a');
  try {
    spawnSync(process.execPath, [TOOL, '--base', BASE, '--url', url, '--lib', path.join(HERE, 'lib.js'), '--file', path.join(HERE, point + '.js'), '--timeout', '420000'],
      { stdio: ['ignore', out, err] });
  } finally {
    fs.closeSync(out);
    fs.closeSync(err);
  }
  const r = spawnSync(process.execPath, [path.join(HERE, 'line.js'), path.join(OUT, point + '.json'), point], { encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
}

console.log('a11y checks: base ' + BASE + ', label ' + LABEL + ', results in ' + OUT);
run('1A', WORK);
run('1B', COPY);
run('1C', WORK);
run('2A', COPY);
run('2B', WORK);
run('2C', COPY);
run('3A', WORK);
run('3B', COPY);
run('3C', SEARCH);
