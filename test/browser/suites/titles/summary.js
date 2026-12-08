// Summary of a titles run.
//   node summary.js <outdir> <n>   one line per step of walk n
//   node summary.js <outdir>       all walks: totals, failures, the kinds of page and ways of arriving
//                                  covered, and whether two different pages ever shared a title;
//                                  writes <outdir>/summary.json
const fs = require('fs');
const path = require('path');
const { load } = require('./walks');

const [outDir, only] = process.argv.slice(2);
const { TABLE, WALKS } = load();

function read(n) {
  try {
    return JSON.parse(fs.readFileSync(path.join(outDir, 'walk-' + n + '.json'), 'utf8'));
  } catch (error) {
    return { error: 'no readable result: ' + error.message };
  }
}

function stepLine(n, i, s) {
  const failed = Object.entries(s.checks).filter(([, c]) => !c.pass).map(([name, c]) => name + ' (got ' + JSON.stringify(c.got) + (c.expected !== undefined ? ', expected ' + JSON.stringify(c.expected) : '') + ')');
  return 'walk ' + n + ' step ' + i + '  ' + (s.pass ? 'PASS' : 'FAIL') + '  ' + s.do + ' -> ' + s.url + '  "' + s.checks.title.got + '"' + (failed.length ? '\n      failed: ' + failed.join('; ') : '');
}

if (only !== undefined) {
  const o = read(only);
  if (o.error || o.evalError || !o.result) {
    console.log('walk ' + only + '  ERROR  ' + String(o.error || o.evalError || 'no result').split('\n')[0]);
  } else {
    o.result.steps.forEach((s, i) => console.log(stepLine(only, i, s)));
    if ((o.consoleErrors || []).length || (o.pageErrors || []).length) {
      console.log('walk ' + only + '  note: console errors ' + (o.consoleErrors || []).length + ', page errors ' + (o.pageErrors || []).length);
    }
  }
  process.exit(0);
}

let steps = 0, passed = 0;
const failures = [], errors = [];
const kinds = {};
const titleOfUrl = {};
WALKS.forEach((walk, n) => {
  const o = read(n);
  if (o.error || o.evalError || !o.result) {
    errors.push('walk ' + n + ': ' + String(o.error || o.evalError || 'no result').split('\n')[0]);
    return;
  }
  o.result.steps.forEach((s, i) => {
    steps++;
    if (s.pass) passed++; else failures.push(stepLine(n, i, s));
    const kind = TABLE[s.id].kind;
    const how = i === 0 ? 'address' : /^link|probe/.test(s.do) ? 'link' : /^Back/.test(s.do) ? 'back' : /^Forward/.test(s.do) ? 'forward' : /search field/.test(s.do) ? 'search field' : 'page control';
    kinds[kind] = kinds[kind] || {};
    kinds[kind][how] = (kinds[kind][how] || 0) + 1;
    const address = s.url.split('#')[0].replace(/\/+(?=\?|$)/, '');
    (titleOfUrl[address] = titleOfUrl[address] || new Set()).add(s.checks.title.got);
  });
});

// Two different addresses with the same title (other than the address the page itself completes, e.g. /copy/x -> ?descId=).
const byTitle = {};
for (const [address, titles] of Object.entries(titleOfUrl)) {
  for (const t of titles) (byTitle[t] = byTitle[t] || []).push(address);
}
const shared = Object.entries(byTitle).filter(([, addresses]) => addresses.length > 1);
// The table itself: different pages, different titles.
const tableTitles = {};
for (const [id, e] of Object.entries(TABLE)) (tableTitles[e.title] = tableTitles[e.title] || []).push(id);
const tableShared = Object.entries(tableTitles).filter(([, ids]) => ids.length > 1);

const summary = { steps, passed, failed: steps - passed, errors, failures, kinds, sharedTitlesAcrossAddresses: shared, sharedTitlesInTable: tableShared };
fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
console.log('titles: ' + passed + ' of ' + steps + ' steps pass' + (errors.length ? ', ' + errors.length + ' walks could not run' : ''));
errors.forEach(e => console.log('  ERROR ' + e));
failures.forEach(f => console.log('  ' + f));
console.log('kinds of page reached, and how: ' + JSON.stringify(kinds));
console.log('titles shared by different addresses: ' + (shared.length ? JSON.stringify(shared) : 'none'));
console.log('titles shared by different pages of the table: ' + (tableShared.length ? JSON.stringify(tableShared) : 'none'));
