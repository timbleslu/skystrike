/* The browser's localStorage, in memory. Import it before any game file; `saved` holds what the game stored. */
export const saved = {};
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: key => saved[key] ?? null,
    setItem(key, value) { saved[key] = String(value); },
  },
});
