/* The game's own source as text: { 'combat.js': '…', … }. Text tables and type descriptions are left out. */
import fs from 'node:fs';
import path from 'node:path';

const JS = path.join(import.meta.dirname, '../../js');
export const source = Object.fromEntries(fs.readdirSync(JS, { recursive: true })
  .filter(file => file.endsWith('.js') && !file.startsWith('lang'))
  .map(file => [file, fs.readFileSync(path.join(JS, file), 'utf8')]));
export const page = fs.readFileSync(path.join(JS, '../index.html'), 'utf8');

const importsOf = file => [...(source[file] ?? '').matchAll(/^(?:import|\}) .*?from '(.+?)';$|^import '(.+?)';$/gm)]
  .map(([, from, alone]) => path.posix.join(path.posix.dirname(file), from ?? alone));
/* Every file that `start` needs, itself included, with the shortest chain of imports that leads there. */
export function needs(start) {
  const chains = new Map([[start, start]]);
  for (const [file, chain] of chains)   // the map grows while it is read
    for (const target of importsOf(file)) if (!chains.has(target)) chains.set(target, `${chain} → ${target}`);
  return chains;
}
