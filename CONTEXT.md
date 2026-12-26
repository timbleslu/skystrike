# SKYSTRIKE — CONTEXT

Browser-based arcade jet-combat game. Three.js r159 (vendored), single HTML page, plain ES modules, **no build step and no framework**.

> **The architecture reference lives in [`CLAUDE.md`](./CLAUDE.md)** — the per-file role table, how files share state, and the hard rules. This CONTEXT.md is the newcomer / agent orientation + glossary + decision index; it deliberately does **not** duplicate the file table (one source of truth — see the "Keep this file current" rule in CLAUDE.md).

## Run / test
- **Play:** `npm install`, then `npm start` and open the address it prints. Opening `index.html` from disk does not work, because browsers load modules only from a server.
- **Tests:** `npm test` — type check, then plain Node scripts in `tests/*.test.js`, no test framework. `npm run verify` — the browser checks.
- **Visual check:** `node scripts/shot.mjs <prefix>` — headless boot → hangar/flight/fx/terrain screenshots. Run after any graphics change (it is the runtime gate the Node tests can't cover).

## How the code is organised (one line)
Every file imports what it uses. `js/boot.js` starts the game, `js/state.js` holds what is happening in it, and every other file only defines things, so a test can import any function. See [ADR-0007](./docs/adr/0007-es-modules-without-a-build.md).

## Domain glossary
- **Sector / wave** — a combat encounter; waves are spawn rounds within a sector.
- **Ace** — a named enemy fighter flying a real airframe (vs. plain `STD` fodder). **Hostile ace** = one named antagonist per sector type (`js/enemies/aces.js`). **Rival** — the persistent nemesis that escalates across runs (`js/enemies/rival.js`).
- **Roster (`JETS`)** — the playable airframes (`roster.js`): stats, ability, per-airframe paint colours.
- **RP (`player.tp`)** — in-run currency for the tech tree. **SP** — persistent meta currency (`meta.js`) for jet/skin/perk unlocks. Separate pools.
- **Act / mission** (code: operation / level) — the campaign war (`opmap.js` `OPERATIONS`): 4 acts × 4/5/5/4 authored missions, bounded waves, checkpoint economy. A mission row with `alt: true` is a **branch** alternative sharing a **slot** with the row before it; clearing either opens the next slot.
- **Signature set piece** — the one mechanic a mission is built around: **penetrate** (radar ceiling), **barrage** (marked airbursts at your predicted position), **chase** (a fleeing courier), **squadron aces** (named Sable pilots), **turncoats** (allies turning hostile), **support cut** (no AWACS/crates).
- **Checkpoint** — a beat flagged `checkpoint`; after a failure, Retry resumes from the latest one reached.
- **Skin vs HUDFONT / palette** — *skin* = per-airframe paint (`meta.js` `SKINS`); *HUDFONT* / *palette* = orthogonal visual language for menu + HUD chrome (`theme.js`).
- **Special slot** — equipped jet ability (slot 1); the SP-gated 2nd slot fires with **B**.
- **Boss phase** — multi-phase boss state (`e.phase` 1→3, `core.js` `bossPhaseFor`).
- **Sortie** — one flight of one level. A **fresh sortie** (`freshSortie`) resets the persistent campaign player's flight position + ability timers + consumables so each level starts clean (the player object itself persists for the economy — see [ADR-0005](./docs/adr/0005-campaign-player-persist-arena-reset.md)).
- **Loading curtain** — the opaque `#loadingScreen` overlay shown during a flight-to-flight arena swap so no frame of the previous mission's terrain/weather is seen.
- **Detection meter / Blown cover** — STEALTH state. The meter rises near SAM/radar/patrol **detection rings** or while spotted; it is the *pre-detection* pressure, **not a fail bar**. **Blown cover** (`stealthBlown`) is triggered by firing, killing, OR the meter reaching 100% — it flips the sortie from stealth to a **hot escape ("go loud")**: all threats aggro and chase, the meter stops driving failure, and you win by reaching the extraction/infiltration waypoint **alive**. The only stealth failure is **death** — blown cover is explicitly *not* a level fail (a glimpse must never instantly end the level). [decided 2026-06-21; see ADR-0006]
- **Per-level stars** — a level's 3 star objectives = 2 from its mission **type** (`starsForType`) + 1 hand-authored **unique** condition (`lvl.starUnique`); scored on the per-level run delta and recorded per level in `meta.campaign`.

## Decisions (ADR index)
- [ADR-0004 — Web stack confirmed; constraint is architecture, not the renderer](./docs/adr/0004-web-stack-confirmed.md)
- [ADR-0005 — Campaign player persists; arena + sortie reset per flight behind a loading curtain](./docs/adr/0005-campaign-player-persist-arena-reset.md)
- [ADR-0006 — Stealth "blown cover" is a go-loud escape, not a fail](./docs/adr/0006-stealth-blown-cover-go-loud.md)
- [ADR-0007 — ES modules, still without a build](./docs/adr/0007-es-modules-without-a-build.md) (replaces 0001, 0002 and 0003)
