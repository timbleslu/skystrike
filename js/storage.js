/* SKYSTRIKE — storage.js: the only localStorage access. Swap for Capacitor Preferences on iOS (WKWebView localStorage is evictable). */

export const store = {
  get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch (e) {} },
};

/* Reads a saved JSON object and repairs it: any top-level key that is missing or has the wrong type takes its value
   from freshFn(), and unknown keys stay. A save that is not an object, or that `valid` rejects, starts fresh. */
export function loadHealed(key, freshFn, { valid = o => !!o && typeof o === 'object' } = {}) {
  const fresh = freshFn();
  let saved;
  try { saved = JSON.parse(store.get(key)); } catch (e) {}
  if (!valid(saved)) return fresh;
  for (const k in fresh) if (saved[k] == null || typeof saved[k] !== typeof fresh[k]) saved[k] = fresh[k];
  return saved;
}
