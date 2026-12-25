/* SKYSTRIKE — i18n.js: looks up texts in the chosen language. The texts are in lang/messages.js (edit them with `node scripts/i18n.mjs`). */
import { settings } from './prefs.js';
import { I18N } from './lang/messages.js';

function rowText(obj, id, field, group) {
  const L = I18N[settings.lang] && I18N[settings.lang][group];
  if (L && L[id] && L[id][field] != null) return L[id][field];
  const E = I18N.EN[group];
  if (E && E[id] && E[id][field] != null) return E[id][field];
  return obj[field] != null ? obj[field] : '';
}
export function jetText(j, field) { return rowText(j, j.id, field, 'jet'); }
export function techText(n, field) { return rowText(n, n.id, field, 'tech'); }
export function metaText(n, field) { return rowText(n, n.id, field, 'meta'); }

export function t(key) {
  const L = I18N[settings.lang];
  if (L && L[key] != null) return L[key];
  return I18N.EN[key] != null ? I18N.EN[key] : key;
}

export function tf(key, vars) {
  let s = t(key);
  if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
  return s;
}

export function genText(gen) {
  if (!gen) return '';
  const L = I18N[settings.lang];
  if (L && L['gen.' + gen] != null) return L['gen.' + gen];
  return gen;
}
