/* The game's own source as text: { 'combat.js': '…', … }. Text tables and type descriptions are left out. */
import fs from 'node:fs';
import path from 'node:path';

const JS = path.join(import.meta.dirname, '../../js');
export const source = Object.fromEntries(fs.readdirSync(JS, { recursive: true })
  .filter(file => file.endsWith('.js') && !file.startsWith('lang'))
  .map(file => [file, fs.readFileSync(path.join(JS, file), 'utf8')]));
export const page = fs.readFileSync(path.join(JS, '../index.html'), 'utf8');
