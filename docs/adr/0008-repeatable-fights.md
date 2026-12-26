# ADR-0008 — The same seed gives the same fight

**Status:** Accepted (2026-12-25).

## Context
The Daily and the Weekly promise every player the same fight. Only the wave list followed the seed. Places, names, ammunition, weather, critical hits and drops came from `Math.random`, the length of a step was the length of a frame, and difficulty, ground war, rival and starting wingman came from each player's own settings. A failing test or a reported bug could not be flown again either.

## Decision
- **The fight moves in steps of 1/60 s** (`stepFlight` in `fight.js`, called by `fly` in `main.js`), however fast the screen is. `smooth.js` shows everything a fraction of a step further along its way, so movement stays smooth on every screen. What only looks good (camera, particles, contrails, engine glow) runs once per picture, not per step.
- **`random.js` is the only source of chance.** The fight rolls `dice()`, `rand()` and `randInt()`, which follow `run.seed`. Looks and sounds use `vary()` and `varyInt()`, which do not touch the fight. `Math.random` anywhere else fails `tests/source-rules.test.js`.
- **What must not depend on how you fly has dice of its own:** `ownDice('wave 7', …)`. The fight's own row moves on with every shot, so without this a pilot who shoots more would meet other enemies. Each wave, each arrival, each crate and the clouds have their own row.
- **Daily and Weekly use one set of rules**, `SHARED_RULES` in `state.js`: Veteran difficulty, ground war, a starting wingman and no rival (that one is personal). Rules read `run.rules`, never `settings`. Perks and controls stay the player's own.

## Consequences
- ➕ `scripts/verify-repeat.mjs` flies one Daily at 20, 60 and 90 pictures per second with other settings, second by second to the same place. It also checks that a pilot who never shoots meets the same enemies.
- ➕ The rules need no browser (`tests/source-rules.test.js` keeps it so), so `npm test` flies all campaign missions in a second. `scripts/verify-campaign.mjs` checks that a mission in the page, with pictures, text and sound, goes the same way.
- ➕ A failing gate can be flown again: its seed is all it takes.
- ➕ Guns, flares and special abilities no longer depend on the frame rate anywhere.
- ➖ A new version of the game may turn an old seed into another fight.
- ➖ Two browsers may round `Math.sin` differently in the last digit, so the same key presses can drift apart between them. The enemies that come, their order and the weather do not depend on it.
