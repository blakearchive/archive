#!/usr/bin/env node
// D21 page titles: visits every kind of page by address, by link, by search and by Back/Forward,
// and judges document.title and what the live region said at each step (see lib.js).
//
//   node suites/titles/run.js <base> [label]
//   node suites/titles/run.js http://127.0.0.1:8020
//
// One page check at a time (tools/a11ycheck.js keeps to the machine's limit of two). Results:
//   <work folder>/titles/<label>/walk-<n>.json, summary.json, and one line per step.
// Takes about 5 minutes.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const settings = require('../../settings');
settings.requireNode22();

const BASE = process.argv[2];
const LABEL = process.argv[3] || new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
if (!BASE || !settings.validLabel(LABEL)) {
  console.error('usage: node run.js <base> [label]   (label: letters, digits, . _ -)');
  process.exit(2);
}
const HERE = __dirname;
const TOOL = path.join(settings.HERE, 'tools', 'a11ycheck.js');
const OUT = path.join(settings.DIRS.titles, LABEL);
fs.mkdirSync(OUT, { recursive: true });

const { TABLE, WALKS } = require('./walks').load();
const COUNT = WALKS.length;
const stamp = () => new Date().toISOString().slice(11, 19) + 'Z';
const summary = (...a) => process.stdout.write(spawnSync(process.execPath, [path.join(HERE, 'summary.js'), OUT, ...a], { encoding: 'utf8' }).stdout || '');

console.log('titles check: base ' + BASE + ', label ' + LABEL + ', ' + COUNT + ' walks, results in ' + OUT);
for (let n = 0; n < COUNT; n++) {
  const walk = WALKS[n];
  const url = walk.startUrl || TABLE[walk.start].url;
  fs.writeFileSync(path.join(OUT, 'walk-' + n + '.js'), 'return await runWalk(' + n + ');\n');
  const log = path.join(OUT, 'run.log');
  fs.appendFileSync(log, '== walk ' + n + ' ' + url + ' ' + stamp() + '\n');
  const out = fs.openSync(path.join(OUT, 'walk-' + n + '.json'), 'w');
  const err = fs.openSync(log, 'a');
  try {
    spawnSync(process.execPath, [TOOL, '--base', BASE, '--url', url, '--lib', path.join(HERE, 'lib.js'), '--file', path.join(OUT, 'walk-' + n + '.js'), '--wait', '1500', '--timeout', '300000'],
      { stdio: ['ignore', out, err] });
  } finally {
    fs.closeSync(out);
    fs.closeSync(err);
  }
  summary(String(n));
}
summary();
