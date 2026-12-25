/* Runs the unit tests (tests/*.test.js), one process each, several at a time. Prints only what failed.
     node scripts/run-tests.mjs                all of them
     node scripts/run-tests.mjs weekly meta    only those files */
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const wanted = process.argv.slice(2);
const queue = readdirSync(ROOT + 'tests').filter(file => file.endsWith('.test.js') && (!wanted.length || wanted.includes(file.replace('.test.js', ''))));
if (!queue.length) { console.error('No such test: ' + wanted.join(' ')); process.exit(1); }

const started = Date.now(), total = queue.length;
let failures = 0;
const runTest = file => new Promise(resolve => {
  const child = spawn(process.execPath, ['tests/' + file], { cwd: ROOT });
  let output = '';
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { output += chunk; });
  child.on('close', code => {
    if (code !== 0) { failures++; console.error(`FAIL  tests/${file}\n${output}`); }
    resolve();
  });
});
await Promise.all(Array.from({ length: os.cpus().length * 2 }, async () => { while (queue.length) await runTest(queue.shift()); }));
const seconds = ((Date.now() - started) / 1000).toFixed(1);
if (failures) { console.error(`${failures} of ${total} TESTS FAILED in ${seconds}s`); process.exit(1); }
console.log(`ALL ${total} TESTS PASS in ${seconds}s`);
