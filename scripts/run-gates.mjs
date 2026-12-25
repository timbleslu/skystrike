/* Runs the headless browser gates (scripts/verify-*.mjs), several at a time.
     node scripts/run-gates.mjs                every gate, one per CPU core (at most 4)
     node scripts/run-gates.mjs runs weekly    only the named gates
     node scripts/run-gates.mjs --jobs 2       set how many run at once
     node scripts/run-gates.mjs --shard 1/2    run one half (CI splits the gates across machines)
   A failing gate is retried once after the others finish, alone, so a busy machine cannot fail it twice.
   Full output goes to .scratch/gates/<name>.log; the tail of a failure is printed here too. */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LOGS = path.join(ROOT, '.scratch/gates');
// Longest first, so a slow gate never starts last and holds up the end. Unlisted gates follow.
const SLOW_FIRST = ['render', 'op4', 'leak', 'evade', 'wingman', 'packs', 'campaign', 'streak', 'uiscale', 'formation', 'audio'];

const args = process.argv.slice(2);
const option = name => {
  const i = args.indexOf('--' + name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const jobs = Number(option('jobs')) || Math.max(1, Math.min(4, os.cpus().length));
const [shard, shards] = (option('shard') || '1/1').split('/').map(Number);
const all = readdirSync(path.join(ROOT, 'scripts'))
  .map(file => /^verify-(.+)\.mjs$/.exec(file)?.[1])
  .filter(Boolean);
const wanted = args.map(name => name.replace(/^verify-|\.mjs$/g, ''));
const unknown = wanted.filter(name => !all.includes(name));
if (unknown.length) {
  console.error('No such gate: ' + unknown.join(', ') + '\nGates: ' + all.join(' '));
  process.exit(1);
}
const rank = name => (SLOW_FIRST.indexOf(name) + 1) || SLOW_FIRST.length + 1;
const queue = (wanted.length ? wanted : all)
  .sort((a, b) => rank(a) - rank(b))
  .filter((_, i) => i % shards === shard - 1);

function runGate(name) {
  const started = Date.now();
  return new Promise(resolve => {
    const child = spawn(process.execPath, [`scripts/verify-${name}.mjs`], { cwd: ROOT });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    child.on('close', code => {
      const seconds = Math.round((Date.now() - started) / 1000);
      writeFileSync(path.join(LOGS, name + '.log'), output);
      console.log(`${code === 0 ? 'PASS' : 'FAIL'}  ${name.padEnd(14)} ${seconds}s`);
      if (code !== 0) console.log(output.trimEnd().split('\n').slice(-25).map(line => '      ' + line).join('\n'));
      resolve({ name, ok: code === 0 });
    });
  });
}

mkdirSync(LOGS, { recursive: true });
const started = Date.now();
const total = queue.length;
const failed = [];
console.log(`${total} gates, ${jobs} at a time`);
await Promise.all(Array.from({ length: jobs }, async () => {
  while (queue.length) {
    const result = await runGate(queue.shift());
    if (!result.ok) failed.push(result.name);
  }
}));
const broken = [];
for (const name of failed) {
  console.log('retrying ' + name + ' alone');
  if (!(await runGate(name)).ok) broken.push(name);
}
const wall = Math.round((Date.now() - started) / 1000);
if (broken.length) {
  console.error(`GATES FAILED after ${wall}s: ${broken.join(', ')}`);
  process.exit(1);
}
console.log(`ALL ${total} GATES PASS in ${wall}s` + (failed.length ? ` (passed on retry: ${failed.join(', ')})` : ''));
