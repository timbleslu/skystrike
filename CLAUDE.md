# SKYSTRIKE // ACE PROTOCOL

Arcade jet combat. Three.js r159 (vendored), one HTML page, plain ES modules — no build, no framework.
**Source of truth: GitHub `timbleslu/skystrike` via this clone — `git fetch`/`pull` first. Ignore any Obsidian Vault or `~/Downloads` copy.**

This file is the always-loaded map. Deeper, on-demand references (read only when the task needs them):
- `docs/level-authoring.md` — campaign level/beat schema, radio lines, bosses, stars (read before touching `OPERATIONS`)
- `docs/CHANGELOG.md` — one line per release · `docs/adr/` — architecture decisions
- `graphify query "<question>"` / `graphify path "<A>" "<B>"` — scoped call-graph answers (graph in `graphify-out/`, auto-rebuilt by git hooks)

## Commands
| | |
|---|---|
| `npm start` | Serve the game at http://localhost:8080. Opening `index.html` from disk does not work |
| `npm test` | Type check, then Node unit tests (`tests/*.test.js`, plain `assert`); 3 s in all, prints only failures. `npm test -- weekly meta` runs only those two tests |
| `npm run typecheck` | Type check alone (0.3 s): misspelled fields, missing imports and functions, wrong arguments, unused names in `js/` |
| `npm run verify` | ALL headless browser gates `scripts/verify-*.mjs`, four at a time (~80 s, retries a failure once, logs in `.scratch/gates/`) — **merge gate**. `npm run verify -- runs weekly` runs only those two |
| `node scripts/verify-<name>.mjs` | one gate. `GATE_SHOTS=1` also saves its pictures to `.scratch/gates/` |
| `node tests/campaign-flight.test.js sarai:2 [passive]` | A bot flies one campaign mission (operation:index) in 0.2 s and tells what happens when. `npm test` flies them all |
| `node tests/boss-rush.test.js 40 [alone]` | An average pilot flies 40 Boss Rushes in 3 s: wins, seconds and damage per boss |
| `node scripts/bench-flight.mjs medium --paired` | Seeded 960×540 render benchmark with hull batching off/on/on/off. Each pair of values is median and p95. |
| `npm run check` | test + verify |
| `node scripts/i18n.mjs get\|set\|rm\|apply\|check` | edit/inspect strings without opening `js/lang/*` (see Recipes) |
| `node scripts/shot.mjs <prefix> [tod]` | hangar/flight/fx screenshots (graphics changes) |
| `node scripts/shot-campaign.mjs <label> [menus\|flight]` | every campaign screen × desktop/phone/landscape → `.scratch/shots/` |
| `"$B" -b --factory-startup --python-exit-code 1 -P scripts/blender/j20.py` | Rebuild a GLB and render previews. Use `j20.py`, `j36.py`, `f47.py` or `j50.py`. For the remaining models use `-P scripts/blender/fleet.py -- f22` with the lowercase GLB stem. This reads the game planform from `js/airframes.js` via Node. (`B=/Applications/Blender.app/Contents/MacOS/Blender`) |
| `node scripts/beauty.mjs <prefix>` · `jets-sheet.mjs` | jet close-ups · roster contact sheet |
| `npm run serve:https` | LAN HTTPS with Brotli and gzip. Add `-- --www` to serve the packaged game after building. |
| `python3 scripts/audio/pack_music.py <folder>` | Turns new or changed music masters (FLAC) into `assets/music` |
| `npm run build:www && node scripts/bench-download.mjs` | Check cold Chromium downloads against a 50% code budget. An optional prior checkout path supplies the uncompressed baseline. |

GitHub runs `npm test`, the package build and every gate on each push (`.github/workflows/check.yml`).
New browser scripts MUST boot via `scripts/lib/boot.mjs`, never copied glue. It opens a returning player's hangar with the game loop stopped and WebGL draw calls skipped (software drawing runs at ~2.5 fps): move the game with `stepFrames(n)` or `stepFlight(1 / 60)` inside `page.evaluate`, never by sleeping. Options `draw`, `live` and `firstRun` turn each of those off. For phones, `scripts/lib/screen.mjs` has screen sizes, `touch(page, …)`, `crowded(page)`: what covers what in flight, and `menuFlaws(page, '#menu')`: what cannot be read there. A new menu gets a line in `MENUS` of `verify-menu-fit`. Only `verify-render` checks pixels. Every exported name of every file is available in `page.evaluate`, read-only: change state the way the game does (`game.wave = 5`, `setPlayer(p)`, `settings.autoLock = false`). A gate must fail when the thing it guards breaks: break it once by hand before trusting it. `npm test` does not draw or play anything — a refactor isn't verified until the browser gates pass.

## How the files fit together (ADR-0007)
- Each file in `js/` imports what it uses. `boot.js` starts the game; every other file only defines things when it loads. So a unit test can import any function from any file. If that file paints or shows something, first `import './lib/blank-page.js'`; for saved data, `./lib/browser-storage.js`.
- An imported name can be read but not replaced. Shared state changes through `game.x = …`, or through its owner's function (`setPlayer`, `setMission`, `startRun`).
- Files may import each other in a circle. A value needed *while a file loads* must come from a file outside the circle (`core.js`, `state.js`, `vec.js`, data files).
- A new file needs a `modulepreload` line in `index.html` (test-enforced).
- Rules that need no live state go in `core.js` as plain functions, with a test.

## The same seed gives the same fight (ADR-0008)
- `stepFlight` always moves the fight by 1/60 s. What only looks good (camera, particles, contrails, engine glow) runs once per picture, in `draw` of `main.js`.
- The fight rolls `dice()`, `rand(a, b)`, `randInt(a, b)`. Looks and sounds use `vary()`, `varyInt()`. `Math.random` is allowed in `random.js` only (test-enforced).
- What must be the same however the player flies gets dice of its own: `ownDice('wave ' + n, fn)`. `queueEnemy` and `queueSpawn` do it for you.
- Rules read `run.rules.difficulty` (`groundWar`, `rivalEnabled`, `startWingman`), never `settings`: Daily and Weekly have the same rules for everyone.
- `verify-repeat` flies one seed on three imitation devices and names the first thing that differs.

## File map
| File | Owns |
|---|---|
| `random.js` | The dice, see above |
| `core.js` | Pure cores: math, weather, boss phases, wave composition (`composeWave` — rng draw order is a contract), AWACS, aim-assist, steering, targeting, enemy tactical state, campaign progression/rewards, raids/convoys/escort outcomes, instruments, units, and the one ground the rules know: `terrainH(x, z)`, `floorH(x, z)` (land or sea), `levelGround`, `openSea`, `landRoute` |
| `state.js` | What is happening now: `game` (flags, timers), `run` (counters, `run.time`), `pilot` (what the hands ask for), `player`, `mission`, `sortie` (campaign level in progress), `enemies` and the other lists of things in the air, `weather` |
| `prefs.js` | `settings` (the player's saved choices) and the `SETTINGS` table: default and accepted values of each |
| `types.d.ts` | What `Player`, `Enemy`, `Missile`, `Mission`, `Level` … contain. Read by the type checker and editors only |
| `cues.js` · `stage.js` · `feedback.js` | How a rule says what happened: `cue.explode(pos, big)`, `sound.missile()` · what the player then sees and reads, one entry per cue · short flashes and shakes of the screen |
| `vec.js` · `theme.js` | Shared scratch vectors (`t1…tA`, `q1/q2`), direction helpers, `placeAt(pos)` · HUD palettes, menu skins, reduced motion |
| `i18n.js` + `lang/messages.js` | `t(key)`/`tf(key,vars)`/`jetText`/`techText`/`metaText`; one row per key (EN, ZH, KO) |
| `engine.js` | Renderer, biomes, ground scatter, how the weather looks, post (bloom, grade, sun lens flare; `renderFrame()` — never `renderer.render`), env map, `surfaceH` (the ground as drawn, for looks only) |
| `weather.js` · `effects.js` | What the weather does to a flight, and the clouds to hide in · explosions, smoke, flak, trails, particle pool |
| `audio.js` | Cue levels, variation, spatial playback and the assets/audio WAV list |
| `music.js` | Soundtrack: which loop fits the moment, download, bar-line blending, stings. Volume `musicVolume`; 0 downloads nothing |
| `gfx-textures.js` · `atmosphere.js` | GPU-baked tileable noise textures (`bakeTexture`) + CC0 photo terrain detail (`assets/tex/`, packed by `scripts/tex/pack_terrain.py`) · physical sky bake (`core.js` `atmoScatter`), TOD palettes, exponential height fog with sun in-scatter (overrides `THREE.ShaderChunk.fog_*`; every material gets `atmoUniforms`) |
| `terrain.js` · `sea.js` · `clouds-vol.js` · `trails.js` | Terrain mesh + baked AO/sun-shadow/curvature + layered shader · sea shader (sky reflection, glitter, whitecaps) · high-tier raymarched volumetric clouds (WebGL2) · contrail/wingtip ribbon trails |
| `fx-flip.js` · `props.js` | Flipbook sprites from `assets/fx` (explosion, smoke, flak, splash; procedural fallback until loaded) · Blender models (`assets/models`, names per `assets/MANIFEST.json`, units and vegetation share adjacent WebP atlases): trees/rocks/towns per biome (`loadProps`), swapped into `buildGroundObjects`, ground/mission units via `unitModel()` (box-model fallback while loading), missiles via `UNIT_MODELS.aam`. Blender sources: `scripts/blender/{veg,rocks,town,units,ordnance,fx,jet_detail}.py` |
| `airframes.js` · `roster.js` | Jet geometry spec `SHAPES` · jet roster `JETS` |
| `enemies/` | One file per enemy with everything about it: numbers, looks, reward, how it arrives, how it fights. `index.js` lists them (`KINDS`) and has `spawnEnemy(id)`, `createEnemy(id, pos)`, `updateEnemies(dt)` · `fighter.js` is the dogfight every jet flies · `common.js` shared flying, weapons, places (`placeNear` finds dry level ground: use it for everything that stands on land) · `rival.js` also stores the nemesis |
| `fight.js` | How a fight starts (`startFight`, `startLevel`) and one step of it, `stepFlight`. A test calls these and fills `pilot`, no browser needed: `tests/fight.test.js` |
| `player.js` · `specials.js` | The player's jet: `createPlayer`, and how it flies by what `pilot` asks for · `SPECIALS`: per jet its special ability, the wingman version, sound, cooldown and passive |
| `models.js` | `buildEnemy`, `buildAlly`, `buildWingman` (cached opaque hull batches on non-hero jets), detailed jet models (`JET_MODELS`): `buildHeroJet` flies the drawn form until the file has arrived, then wears the model |
| `combat.js` | Guns, missiles and flares, pickups, damage, lock-on (`selectLock`) and gun target, `killEnemy`, AWACS calls |
| `waves.js` | What attacks and when: `nextWave`/`handleWaves`, `queueEnemy(id, n)`, strike sites, Boss Rush (`BOSS_LEVELS` of opmap.js, one after the other) |
| `range.js` · `ui-range.js` | Training range: passes, moving targets, scoring · launch, HUD, result and per-jet records |
| `main.js` · `smooth.js` · `view.js` | Game loop `animate` · movement between two steps · the models of everything in the fight: one row of `SHOWN` per sort of thing (`build`, `light`, `draw`), `lookOf(thing)` for gates |
| `wingmen.js` | Wingmen and CCA drones, orders, steering and weapons |
| `meta.js` | Persistent progression (SP, jets, skins, perks, achievements, stars, campaign saves) |
| `opmap.js` | `OPERATIONS` campaign data with briefingKeys prefixes (one war, 4 acts, 18 missions incl. 2 branch alternates) |
| `missions.js` | Typed missions + multi-beat sequence walker (pure `planPhase`) + glue: `allies` (friendly units), raids, radio `say`, timed events, campaign set pieces (penetrate ceiling, barrage, support cut, checkpoints) |
| `hud.js` | Flight screen, what moves with the world: markers, pitch ladder, sights, edge arrows, on a canvas (`drawHUD(hudView)`) |
| `readouts.js` · `ui-hud.js` | Flight screen, what has a fixed place: task, stars, weather, streak, one below the other in `#column` · health, speed, warnings, radio, banners (`updateDom`), mission title card, camera, `hudViewState` (reused objects — same-frame only) |
| `lessons.js` · `tutorial.js` | The first flight: six lessons and the drone that is always ahead · the title and the lesson cards, and which touch control is there yet |
| `nav.js` | Full-screen router `SCREENS`/`showScreen`, Esc = BACK (`MENU_BACK`) |
| `ui-flow.js` | Run settlement (`settleRun`), shared range/run debrief, run lifecycle (`startGame`/`gameOver`/`endRun`), `clearArenaEntities` and hangar return |
| `ui-campaign.js` | Campaign screens (theater → dossier → sortie map → briefing → debriefs), `launchLevel` · `beginEnding`: the last 3 s of a level or a Boss Rush |
| `upgrades.js` | Tech and armory definitions, prerequisites, costs, effects and shared resupply |
| `ui-hangar.js` · `ui-tech.js` · `ui-settings.js` | Hangar, jet preview, perks · tech tree + armory · settings screen, `changeSetting`, data-i18n labels and data-manual sections in index.html, `applyLang` |
| `controls.js` | `readPilot`: fills `pilot` from keys, mouse, touch stick or tilt before each step, the rules read nothing else · touch buttons, haptics |
| `storage.js` | The ONLY `localStorage` access (`store.get/set`) |

## Conventions (the non-obvious ones)
- **New fields:** add any new field on a player, enemy, missile, mission or level to `types.d.ts` with a short note. A function that takes one says so: `/** @param {Enemy} e */`.
- **Allies vs enemies:** friendly mission units live in `allies` (missions.js), never in `enemies` — enemies are anything lockable/shootable.
- **Rules and pictures are apart (test-enforced):** `fight.js` and all it imports never touch the page, a sound or a model. To it a jet, a missile or a crate is a place (`placeAt(pos)` in `.group`/`.mesh`, type `Place`); `view.js` hangs the model there and frees it once the thing has left its list. A rule tells what happened with `cue.x(…)`/`sound.x(…)` and never gets an answer; a new cue is one entry in `stage.js`, a new sound one in `audio.js`.
- **Time:** in-flight rules and timers read `run.time` (seconds flown this run, stops while paused), never the real clock (test-enforced for rule files).
- **What an enemy is:** ask its definition (`e.kind.boss`, `e.kind.ground`, `e.kind.points` …), never compare names. A new difference between enemies is a new `EnemyKind` field in `types.d.ts`.
- **Scratch vectors:** `t1…tA`/`q1/q2` are shared; a hot function that needs scratch while callers may pass one of those as an argument gets its OWN file-local scratch (`explode` → `_xpV`). Reused output objects (`hudViewState`, `projectPoint(pos, out)`) are same-frame only.
- **Flight screen:** something new with a fixed place is a node in `#readouts` (index.html) and a line in `updateReadouts`: the page stacks them, so nothing covers anything. `verify-touch-hud` looks at the busiest moments on six screen sizes, with the longest texts and a wide font: letters are as wide as the device makes them.
- **Per-frame DOM writes** go through change-guarded `putText`/`putStyle`/`putVar` (ui-hud.js); anything else writing those nodes must too.
- **Disposal:** `disposeGroup` skips `userData.shared` geometry/materials (tag anything shared); particles come from and return to the pool (`particleSprite`/`releaseParticle`); a rule that takes an enemy away calls `clearLocks(e)`.
- **Shaders:** custom fragment shaders end with `#include <tonemapping_fragment>` + `#include <colorspace_fragment>`.
- **Levels are data:** retune/add campaign content in `opmap.js` per `docs/level-authoring.md`; engine code shouldn't need changes.
- **Settings:** see the recipe. Read `settings.x` where it is needed; nothing copies it.

## Recipes
- **Add a string:** `node scripts/i18n.mjs set <key> --en "…" --zh "…" --ko "…"`, render with `t('<key>')` (dynamic keys keep a literal prefix, e.g. `'fail.tip.' + x`). `npm test` enforces EN/ZH/KO parity, `{placeholder}` parity, and that every literal `t('…')` key exists; `i18n.mjs check` also lists unused keys. Edit aircraft fields and tech, progression and skin rows by hand in `js/lang/messages.js`.
- **Add a setting:** a `SETTINGS` row in `prefs.js`, a control with `data-setting="<id>"` in `index.html` (checkbox, slider, select, or a group of `data-value` buttons), its label text. Saving, loading and showing it need no code. If it must take effect at once, add it to `AFTER_CHANGE` in `ui-settings.js`.
- **Add/tune a level or radio line:** `docs/level-authoring.md` → `node tests/campaign-flight.test.js <op:idx>`.
- **Add a mission verb:** pure machine in `missions.js` `MISSIONS` + `planPhase` fields + props in `spawnMissionProps`; test in `tests/missions.test.js`; star defaults in meta.js `STAR_TYPE_CONDS`.
- **Add an enemy:** `js/enemies/<name>.js` with a `<name>Kind` function (start from the nearest one: `...fighterKind()`), a line in `KINDS`, a `modulepreload` line, its strings; then `queueEnemy('<name>')` where it should attack. Its looks are in the same file: `model` or `shapes`, `paint`, `trail`, `thrust(e)`, and `draw(e, model, dt)` for what else moves or glows. `verify-enemies` flies, pays and removes every one in the list.
- **Add a jet:** `roster.js` `JETS` + `airframes.js` `SHAPES` (+ `.glb` in models.js `JET_MODELS`) + `jet.<id>.*` strings + its special and passive in `specials.js` `SPECIALS`; check with `jets-sheet.mjs`.
- **Add a browser gate:** `scripts/verify-<name>.mjs` via `scripts/lib/boot.mjs`, ending in `report(name, checks)` — `npm run verify` picks it up.

## Hard rules
- User-facing text only via `t()`/`tf()` (or `jetText`/`techText`/`metaText`), all three languages.
- No `localStorage` outside `storage.js` (test-enforced). No CDN scripts, bundler or framework.
- Before merging: `npm test` + `npm run verify` green. After UI/CSS changes, look at screenshots (`shot.mjs` / `shot-campaign.mjs`) at desktop + phone.

## Current state
v2.0 — feature-complete web game: Endless / Daily / Weekly / Boss Rush / Training Range modes, a 4-act scripted campaign war (2026-12 redesign), meta-progression, EN/ZH/KO. Web package: `npm run build:www` → `www/` (checks element IDs, models, textures and sounds via `scripts/check-www.mjs`). For an optional local iOS wrapper install `npm install --no-save @capacitor/cli@8 @capacitor/core@8 @capacitor/ios@8`, initialize Capacitor with web directory `www`, then run `npx cap add ios`.
**Open:** device smoke tests (touch/motion/fps can't be simulated headless); ZH/KO strings are model-reviewed but not yet native-reviewed.

## Keep this file current — and small
It is loaded every session: keep it a map, not a history. On a change, update the file-map row / convention / recipe it affects in the same commit; one line per release in `docs/CHANGELOG.md`; detail belongs in code comments (WHY only) and `git log`.
