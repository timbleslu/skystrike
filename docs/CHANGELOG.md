# Skystrike — changelog

One line per release, newest first. Detail lives in `git log`.

- **v1.10 (in progress)** — The game code is ES modules with one owner per variable (ADR-0007), still without a build. Play it locally with `npm start`. Each setting is one table row and one control. A campaign level's time of day no longer replaces the one chosen in the hangar. The rival runs away properly below 20% hull instead of shooting backwards, and his HEADHUNTER and FLARE WALL traits work. Campaign bosses stay visible at any distance on low graphics. Each enemy is one file in `js/enemies/` that says everything about it, and each jet's special ability one entry in `js/specials.js`. A drone that hits you or runs out of time no longer leaves its model in the sky. Radar contacts use the chosen HUD palette.
- **2026-12-25 music** — A soundtrack that follows the flight: patrol, combat and boss loops change on the bar line, stings close a win or a loss, the hangar has its own loop. Own volume slider. Loaded after the first tap, never at volume 0.
- **v1.9.1** — Bosses survive the AWACS strike, cloaked missiles and EXECUTIONER. Guns hit alike at any frame rate. Boss Rush time, cooldowns and kill streaks stop with the pause menu. The red low-hull edge shows. Each flare gets one try per missile (45% for enemy flares, as designed; before, repeated tries made it nearly certain). Ability names in ZH/KO. Type checking, unit tests (1 s) and browser gates (45 s) run on every push.
- **2026-12-25** — Shared model textures, directional combat audio, distinct cues for 11 abilities and 15 menu actions, focused game modules and a single flight simulation step. See [cleanup and checks](source-cleanup.md).
- **2026-12 asset wiring** — Blender SAM/AAA/radar/truck units (turrets track, dishes spin), frigate, outpost and friendly convoy models, painted AAM missiles, rendered smoke, flak and water-splash flipbooks.
- **2026-12 graphics overhaul** — physical sky + height fog, textured terrain (CC0 photo detail, baked AO and sun shadows, erosion, land-use patchwork), rewritten sea, volumetric clouds, continuous contrail/wingtip ribbons, afterburner nozzle heat, sun lens flare, Blender-built trees/rocks/villages, explosion flipbooks and panel-detailed jets.
- **2026-12 graphics pass** — overcast skies + storm cloud ceiling + lightning that lights the world, sunlight/sea follow the weather, lit cumulus clouds, vapour/contrails as condensation (not glow balls), fading afterburner plumes, high-tier colour grade + vignette.
- **2026-12 weather 2.0** — weather blends instead of snapping, biome precipitation (rain / sandstorm / blizzard) that streaks with airspeed, a fog deck you can climb out of (lock range follows), low-altitude storm gusts, lightning that scrambles nearby seekers.
- **2026-12 campaign redesign** — 33 template levels → one war in 4 acts (18 missions, 2 branch points, checkpoints), a signature set piece per mission (penetrate, barrage, chase, squadron aces, betrayal, support cut), fictional setting, story told over the radio.
- **2026-09 chainsaw** — codebase trim: comments/dead code/verbosity cut across js/, CSS deduped, jet models Draco+WebP-compressed, stale docs/specs/one-off scripts removed.
- **2026-09-26 maintainability** — i18n split into `js/lang/{en,zh,ko}.js` + `scripts/i18n.mjs` CLI; lean CLAUDE.md; bombers/wingmen bank into turns; SAM/AAA traverse yaw-only.
- **v1.9 campaign overhaul** — fixed broken missions, `allies` seam, scripted multi-beat levels, immersion + screen rework, `verify-campaign` gate.
- **v1.8 polish** — graphics pass, UX pass, particle pool + allocation cleanup.
- **Content factory (2026-07-14)** — formations, weekly modifiers and wave patterns as versioned data packs (`content-packs.js`).
- **Feature batch 1 (2026-07-13)** — gun overheat, enemy formations, wingman command wheel, enemy defensive AI, kill-streak momentum, Operation Polar Vortex, weekly challenge, per-jet veterancy, reset-path geometry/material leak fixes.
- **v1.4** — LEVEL CLEARED debrief, engine silence on teardown, single star truth, unlock-all fix, stealth go-loud (ADR-0006).
- **v1.3** — clean flight restart behind a loading curtain (ADR-0005), per-level stars, working stealth, dev panel gate.
- **v1.1–1.2 (2026-06-17)** — HUD/UX/units batch, lore relocation, UX pass 2.
- **Base game** — touch/motion/mouse flight, meta-progression (SP, perks, jets, skins), 7 mission types, sector bosses + AWACS, daily + boss rush, weather/TOD, EN/ZH/KO.
