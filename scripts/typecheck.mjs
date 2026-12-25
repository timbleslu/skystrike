/* Checks js/ for misspelled fields and functions, missing imports, wrong arguments and unused names.
   Without "noImplicitAny" TypeScript lets a script read any made-up field of a plain object (`run.kils`). With it, it also asks for
   a type note on every parameter. So the check runs with it and leaves only those requests (TS7xxx) out. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { stdout, stderr, status } = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', '.', '--noImplicitAny', '--pretty', 'false'], { cwd: root, encoding: 'utf8' });
const findings = stdout.split(/\n(?! )/).filter(finding => finding && !/^[^\n]*: error TS7\d{3}:/.test(finding));   // an indented line belongs to the one above
if (stderr || (status !== 0 && !stdout)) findings.push(stderr || 'TypeScript did not run');
if (findings.length) { console.error(findings.join('\n')); process.exit(1); }
