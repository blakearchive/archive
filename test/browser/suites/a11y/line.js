// One line for one check result: node line.js <result.json> <point>
const fs = require('fs');
const [file, point] = process.argv.slice(2);
let o;
try { o = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.log(point + '  ERROR  no readable result in ' + file + ' (' + e.message + ')'); process.exit(0); }
if (o.error) { console.log(point + '  ERROR  ' + o.error); process.exit(0); }
if (o.evalError || !o.result) { console.log(point + '  ERROR  ' + String(o.evalError || 'no result').split('\n')[0]); process.exit(0); }
const r = o.result;
const n = r.steps.length, ok = r.steps.filter(s => s.pass).length;
const firstFail = r.steps.find(s => !s.pass);
console.log(point + '  ' + (r.pass ? 'PASS' : 'FAIL') + '  ' + ok + ' of ' + n + ' steps pass  (' + r.page + ')' + (firstFail ? '  first failure: ' + firstFail.do : ''));
