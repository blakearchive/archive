// Reads TABLE and WALKS out of lib.js (the page-side code) for run.js and summary.js.
//   node walks.js count        number of walks
//   node walks.js url <n>      the address walk n starts at
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function load() {
  const src = fs.readFileSync(path.join(__dirname, 'lib.js'), 'utf8');
  return vm.runInNewContext(src + '\n;({ TABLE, WALKS, SITE });', {});
}

module.exports = { load };

if (require.main === module) {
  const { TABLE, WALKS } = load();
  const [cmd, n] = process.argv.slice(2);
  if (cmd === 'count') {
    console.log(WALKS.length);
  } else if (cmd === 'url') {
    const walk = WALKS[Number(n)];
    console.log(walk.startUrl || TABLE[walk.start].url);
  } else {
    console.error('usage: node walks.js count | url <n>');
    process.exit(2);
  }
}
