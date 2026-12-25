# ADR-0007 — ES modules, still without a build

**Status:** Accepted (2026-12-25). Replaces [ADR-0001](./0001-no-build-globals-script-tags.md) (globals and script order), [ADR-0002](./0002-require-safe-core-seam.md) (CommonJS footers) and [ADR-0003](./0003-staged-esm-gamestate-migration.md) (staged migration).

## Context
All 39 game scripts shared one global scope, in an order set by `index.html`. 103 variables were changed from files other than their owner. To know what a file used, or who else changed a value, you had to search the whole codebase. A wrong order blanked the screen. Only files free of Three.js and the page could be tested, and only through a footer on each.

A trial conversion of a throwaway copy passed all 20 browser gates, so the risk that had put this off in ADR-0003 was measured and small.

## Decision
- Every file in `js/` is an ES module that names what it imports and exports. Three.js r159 is vendored as a module. **There is still no build step, framework or CDN.** The browser loads the files as they are written.
- `js/boot.js` starts the game, and is the only file that does anything when it loads. The rest only define things, so any of them loads in Node and a test can import any function.
- Every variable has one owner. State that several files change lives in `js/state.js`: `game`, `run`, `player`, `mission`, `sortie` and the lists of everything in the air. Saved choices are `settings` in `js/prefs.js`. Importing files can read a value but not replace it. They change a field, or call the owner's function (`setPlayer`).
- Files may import each other in a circle, because functions run later. A value needed while a file loads must come from outside the circle.

## Consequences
- ➕ The type checker sees imports, unused names and missing exports directly, with no copying step. The four tests that pasted source files together now import the real ones.
- ➕ Unused functions show up. Five were deleted during the conversion.
- ➕ Rule and HUD cost per frame did not change measurably (about 0.06 ms and 0.12 ms on the test machine).
- ➖ Browsers do not load modules from `file://`, so opening `index.html` from disk no longer works. `npm start` serves it. Vercel and Capacitor serve it already.
- ➖ `index.html` must list every file as `modulepreload`, or the browser discovers them one import at a time. `tests/source-rules.test.js` fails when the list is wrong.
