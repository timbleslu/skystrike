/* Type-checks the game's plain JavaScript with TypeScript. Nothing is compiled; the browser runs js/*.js as it is.
     npm run typecheck
   Shapes such as Player and Enemy are described in js/types.d.ts.
   The game scripts share one global scope, but TypeScript treats any file with a CommonJS footer as private.
   So this checks copies without the footers and require() calls. Reported lines match the real files. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = path.join(ROOT, '.scratch/types');
const scripts = [...readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);

rmSync(OUT, { recursive: true, force: true });
for (const file of [...scripts, 'js/types.d.ts']) {
  const source = readFileSync(path.join(ROOT, file), 'utf8').replace(/\brequire\b/g, 'nodeRequire');
  const footer = source.search(/^if \(typeof module !== 'undefined'/m);
  mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
  writeFileSync(path.join(OUT, file), footer < 0 ? source : source.slice(0, footer));
}
const config = JSON.parse(readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf8'));
writeFileSync(path.join(OUT, 'tsconfig.json'), JSON.stringify({ ...config, include: undefined, files: ['js/types.d.ts', ...scripts] }));
const { stdout, status, error } = spawnSync(path.join(ROOT, 'node_modules/.bin/tsc'), ['-p', OUT, '--pretty', 'false'], { cwd: OUT, encoding: 'utf8' });
if (error) {
  console.error('The type checker is not installed. Run: npm install');
  process.exit(1);
}
if (status === 0) console.log(`TYPES OK in ${scripts.length} files`);
else {
  console.error(stdout.trimEnd() + `\n${stdout.split('\n').filter(line => /: error TS/.test(line)).length} TYPE ERRORS`);
  process.exit(1);
}
