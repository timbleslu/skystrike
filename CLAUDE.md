# SKYSTRIKE // ACE PROTOCOL

Arcade jet combat. Three.js r159 (vendored), one HTML page, plain ES modules — no build, no framework.
**Source of truth: GitHub `timbleslu/skystrike` via this clone — `git fetch`/`pull` first. Ignore any Obsidian Vault or `~/Downloads` copy.**

Read these only when the task needs them:
- `docs/level-authoring.md` — campaign levels, radio lines, bosses, stars (before touching `OPERATIONS`)
- `docs/CHANGELOG.md` — one line per release · `docs/adr/` — architecture decisions
- `graphify query "<question>"` / `graphify path "<A>" "<B>"` — call-graph answers (graph in `graphify-out/`, rebuilt by git hooks)

## Commands
| | |
|---|---|
| `npm start` | Serve the game at http://localhost:8080. Opening `index.html` from disk does not work |
| `npm test [-- weekly meta]` | Type check (alone: `npm run typecheck`), then the Node unit tests `tests/*.test.js`, all or those named: 3 s |
| `npm run verify [-- runs weekly]` | The headless browser gates `scripts/verify-*.mjs`, all or those named: ~95 s, a failure is retried once, logs in `.scratch/gates/` — **merge gate** |
| `node scripts/verify-<name>.mjs` | One gate. `GATE_SHOTS=1` also saves its pictures in `.scratch/gates/` |
| `node tests/campaign-flight.test.js sarai:2 [passive]` | A bot flies one mission (operation:index) in 0.2 s and tells what happens when |
| `node tests/boss-rush.test.js 40 [alone]` | An average pilot flies 40 Boss Rushes in 3 s: wins, seconds and damage per boss |
| `node scripts/i18n.mjs get\|set\|rm\|apply\|check` | Read and edit strings without opening `js/lang/*` |
| `node scripts/shot.mjs` · `beauty.mjs` · `jets-sheet.mjs` | Pictures of flight · jets close up · every jet |
| `node scripts/shot-screens.mjs <label> [words\|flight] [lang] [sizes]` | Every screen on desktop and phones → `.scratch/shots/<label>/` |
| `npm run build:www` | The packaged game in `www/`, with a check that everything in it loads |
| `npm run serve:https [-- --www]` | The game, or the package, over HTTPS, to try on a phone in the same network |
| `node scripts/bench-flight.mjs` · `bench-download.mjs` | Benchmarks of drawing · of a first visit |
| `scripts/blender/fleet.py` · `python3 scripts/audio/pack_music.py <folder>` | Rebuild a jet model · turn music masters (FLAC) into `assets/music` |

GitHub runs tests, package build and gates on each push. `npm test` draws nothing: a refactor isn't verified until the gates pass.

**Browser scripts** boot via `scripts/lib/boot.mjs`, never copied glue. It opens a returning player's hangar with the game loop stopped and nothing drawn; options `draw`, `live` and `firstRun` change that. Move the game with `stepFrames(n)` or `stepFlight(1 / 60)` inside `page.evaluate`, never by sleeping. Every exported name of every file is there, read-only: change state the way the game does (`game.wave = 5`, `setPlayer(p)`). `lib/screen.mjs` has phone sizes, `crowded` (what covers what in flight) and `menuFlaws` (what cannot be read), `lib/menus.mjs` opens every menu. Break by hand what a new gate guards, to see it fail.

## How the files fit together (ADR-0007)
- Each file in `js/` imports what it uses. `boot.js` starts the game; every other file only defines things when it loads. So a unit test can import any function from any file. If that file paints or shows something, first `import './lib/blank-page.js'`; for saved data, `./lib/browser-storage.js`.
- An imported name can be read but not replaced. Shared state changes through `game.x = …`, or through its owner's function (`setPlayer`, `setMission`, `startRun`).
- Files may import each other in a circle. A value needed *while a file loads* must come from a file outside the circle (`core.js`, `state.js`, `vec.js`, data files).
- A new file needs a `modulepreload` line in `index.html` (test-enforced).

## The same seed gives the same fight (ADR-0008)
- `stepFlight` always moves the fight by 1/60 s. What only looks good (camera, particles, contrails, engine glow) runs once per picture, in `draw` of `main.js`.
- The fight rolls `dice()`, `rand(a, b)`, `randInt(a, b)` of `random.js`. Looks and sounds use `vary()`, `varyInt()`. `Math.random` is allowed nowhere else (test-enforced).
- What must be the same however the player flies gets dice of its own: `ownDice('wave ' + n, fn)`. `queueEnemy` and `queueSpawn` do it for you.
- Rules read `run.rules.difficulty` (`groundWar`, `rivalEnabled`, `startWingman`), never `settings`: Daily and Weekly have the same rules for everyone.
- `verify-repeat` flies one seed on three imitation devices and names the first thing that differs.

## File map
| File | Owns |
|---|---|
| `core.js` | Rules that need no live state, as plain tested functions: math, weather, waves (`composeWave`: the order of its dice is a contract), AWACS, steering, targeting, campaign progress and rewards, units, and the one ground the rules know: `floorH(x, z)` (land or sea), `terrainH`, `levelGround`, `openSea`, `landRoute` |
| `state.js` · `types.d.ts` | What is happening now: `game` (flags, timers), `run` (counters, `run.time`), `pilot` (what the hands ask for), `player`, `mission`, `sortie` (level in progress), `weather`, `enemies` and the other lists · what each of them contains |
| `prefs.js` · `storage.js` | `settings` and its table `SETTINGS` (default, accepted values) · the ONLY `localStorage` access (`store.get/set`) |
| `cues.js` · `stage.js` · `feedback.js` | How a rule says what happened: `cue.explode(pos, big)`, `sound.missile()` · what the player then sees, one entry per cue · flashes and shakes of the screen |
| `vec.js` · `theme.js` | Scratch vectors, directions, `placeAt(pos)` · colours of the flight display, reduced motion |
| `i18n.js` · `lang/messages.js` | `t(key)`, `tf(key, vars)`, `jetText`, `techText`, `metaText` · one row per key (EN, ZH, KO) |
| `engine.js` | Renderer, biomes, ground scatter, how the weather looks, post effects (`renderFrame()`, never `renderer.render`), `surfaceH` (the ground as drawn, for looks only) |
| `weather.js` · `effects.js` | What the weather does to a flight, clouds to hide in · explosions, smoke, flak, particle pool |
| `audio.js` · `music.js` | Cues, their levels, the list of WAVs · which loop fits the moment, blending on the bar line, stings |
| `gfx-textures.js` · `atmosphere.js` | Baked noise and photo detail of the ground (`assets/tex`) · sky, times of day, height fog (overrides `THREE.ShaderChunk.fog_*`; every material gets `atmoUniforms`) |
| `terrain.js` · `sea.js` · `clouds-vol.js` · `trails.js` | Ground mesh and shader · sea shader · volumetric clouds (high tier) · contrails |
| `gltf.js` · `fx-flip.js` · `props.js` | Loads every `.glb` · flipbook effects (`assets/fx`) · Blender scenery and units (`assets/models`, `assets/MANIFEST.json`): `loadProps`, `unitModel()`. A simple stand-in shows until they have loaded |
| `airframes.js` · `roster.js` · `models.js` | Shapes `SHAPES` · the player's jets `JETS` · builds them: `buildEnemy`, `buildAlly`, `buildWingman`, and `buildHeroJet`, which wears the drawn form until the detailed model (`JET_MODELS`) has arrived |
| `fight.js` | Starts a fight (`startFight`, `startLevel`) and moves it one step (`stepFlight`). A test calls these and fills `pilot`, no browser needed: `tests/fight.test.js` |
| `player.js` · `specials.js` | The player's jet, and how it flies by what `pilot` asks for · `SPECIALS`: ability, wingman version, sound, cooldown and passive of each jet |
| `enemies/` | One file per enemy with everything about it. `index.js`: `KINDS`, `spawnEnemy(id)`, `createEnemy(id, pos)`, `updateEnemies(dt)` · `fighter.js`: the dogfight every jet flies · `common.js`: shared flying, weapons and places (`placeNear` finds dry level ground for all that stands on land) · `rival.js` also stores the nemesis |
| `combat.js` | Guns, missiles, flares, pickups, damage, lock-on (`selectLock`), `killEnemy`, AWACS calls |
| `waves.js` · `content-packs.js` | What attacks and when: `nextWave`, `queueEnemy(id, n)`, strike sites, Boss Rush (`BOSS_LEVELS` of opmap.js) · formations and other packs as data |
| `wingmen.js` | Wingmen and CCA drones: orders, steering, weapons |
| `opmap.js` · `missions.js` | The campaign as data, `OPERATIONS` (4 acts, 18 missions) · mission types, the way from beat to beat (`planPhase`), `allies`, raids, radio `say`, set pieces, checkpoints |
| `meta.js` · `upgrades.js` | What stays: SP, jets, skins, perks, achievements, stars, campaign saves · tech and armory of one run |
| `range.js` · `ui-range.js` | Training range: passes, targets, scoring · its screens and records |
| `main.js` · `pace.js` · `smooth.js` · `view.js` | Loop `animate` · a clock with even steps, and how sharp a slow device draws · movement between two steps · the model of everything in the fight: one row of `SHOWN` per sort of thing, `lookOf(thing)` for gates |
| `camera.js` · `backdrop.js` | Where the pilot looks from · the live world behind the menus |
| `squadron.js` · `markings.js` · `silhouettes.js` | The player's squadron: its looks · painted on a jet · aircraft as outlines |
| `controls.js` | `readPilot`: fills `pilot` from keys, mouse, stick or tilt before each step · touch buttons, haptics |
| `hud.js` | Flight screen, what moves with the world, on a canvas: markers, ladder, sights, edge arrows |
| `readouts.js` · `ui-hud.js` | Flight screen, what has a fixed place: `#column` (task, stars, weather, streak) · health, speed, warnings, radio, banners (`updateDom`), mission card, camera, `hudViewState` |
| `lessons.js` · `tutorial.js` | The first flight: its six lessons · the title and the lesson cards |
| `nav.js` | Full screens `SCREENS`/`showScreen`, Esc = BACK (`MENU_BACK`) |
| `ui-flow.js` · `ui-campaign.js` | Start and end of a run (`startGame`, `gameOver`, `endRun`, `settleRun`), debrief, way back to the hangar · campaign screens, `launchLevel`, `beginEnding` (the last 3 s of a level or a Boss Rush) |
| `ui-shell.js` · `ui-hangar.js` · `ui-squadron.js` | Bar over the menus, `goTo(place)` · hangar, jet preview, progression · squadron |
| `ui-tech.js` · `ui-settings.js` | Shop · settings, `changeSetting`, `applyLang` (data-i18n labels) |
| `css/` | `base.css`: colours, letters, `.go` `.plain` `.pick` `.foot` · one file per screen |

## Conventions (the non-obvious ones)
- **New fields** on a player, enemy, missile, mission or level go into `types.d.ts` with a short note. A function that takes one says so: `/** @param {Enemy} e */`.
- **Allies** (friendly units, missions.js) are never in `enemies`: enemies are what can be locked and shot.
- **Rules and pictures are apart (test-enforced):** `fight.js` and all it imports never touch the page, a sound or a model. To it a jet, a missile or a crate is a place (`placeAt(pos)`, type `Place`); `view.js` hangs the model there and frees it once the thing has left its list. A rule tells what happened with `cue.x(…)`/`sound.x(…)` and never gets an answer; a new cue is one entry in `stage.js`, a new sound one in `audio.js`.
- **Time:** rules read `run.time` (seconds flown, stops while paused), never the real clock (test-enforced).
- **What an enemy is:** ask its definition (`e.kind.boss`, `e.kind.points` …), never compare names. A new difference is a new `EnemyKind` field.
- **Scratch vectors** `t1…tA`, `q1/q2` are shared: a function whose callers may pass one of them gets its own (`explode` → `_xpV`). Reused result objects (`hudViewState`, `projectPoint(pos, out)`) hold for the same frame only.
- **Flight screen:** something new with a fixed place is a node in `#readouts` (index.html) and a line in `updateReadouts`: the page stacks them, so nothing covers anything. `verify-touch-hud` measures with a wide font: devices differ.
- **Per-frame DOM writes** go through `putText`/`putStyle`/`putVar` (ui-hud.js); anything else writing those nodes must too.
- **Disposal:** `disposeGroup` skips `userData.shared` (tag what is shared); particles come from and return to the pool (`particleSprite`/`releaseParticle`); a rule that takes an enemy away calls `clearLocks(e)`.
- **Shaders:** custom fragment shaders end with `#include <tonemapping_fragment>` + `#include <colorspace_fragment>`.

## Recipes
- **String:** `node scripts/i18n.mjs set <key> --en "…" --zh "…" --ko "…"`, then `t('<key>')`; a dynamic key keeps a literal prefix (`'fail.tip.' + x`). `npm test` enforces that every key, language and placeholder is there. Edit aircraft, tech, progression and skin rows by hand in `js/lang/messages.js`.
- **Setting:** a `SETTINGS` row in `prefs.js`, a control with `data-setting="<id>"` in `index.html` (checkbox, slider, select, or a group of `data-value` buttons), its label. Read `settings.x` where it is needed. If it must take effect at once, add it to `AFTER_CHANGE` in `ui-settings.js`.
- **Level or radio line:** data in `opmap.js` per `docs/level-authoring.md`, then `node tests/campaign-flight.test.js <op:idx>`.
- **Mission verb:** pure machine in `missions.js` `MISSIONS` + `planPhase` fields + props in `spawnMissionProps`; test in `tests/missions.test.js`; default stars in meta.js `STAR_TYPE_CONDS`.
- **Enemy:** `js/enemies/<name>.js` with a `<name>Kind` function (start from the nearest one: `...fighterKind()`), a line in `KINDS`, a `modulepreload` line, its strings; then `queueEnemy('<name>')` where it should attack. Its looks are in the same file: `model` or `shapes`, `paint`, `trail`, `thrust(e)`, and `draw(e, model, dt)` for what else moves or glows. `verify-enemies` flies, pays and removes every one.
- **Jet:** `roster.js` `JETS` + `airframes.js` `SHAPES` (+ `.glb` in models.js `JET_MODELS`) + `jet.<id>.*` strings + its special and passive in `specials.js` `SPECIALS`; look at `jets-sheet.mjs`.
- **Menu:** a row in `SCREENS` (nav.js), a file in `css/`, a line in `MENUS` (scripts/lib/menus.mjs): the gates and pictures then include it. One lead element, one `.go` button (ADR-0009).
- **Browser gate:** `scripts/verify-<name>.mjs` ending in `report(name, checks)`; `npm run verify` picks it up.

## Hard rules
- User-facing text only via `t()`/`tf()` (or `jetText`/`techText`/`metaText`), all three languages.
- No `localStorage` outside `storage.js` (test-enforced). No CDN scripts, bundler or framework.
- Before merging: `npm test` + `npm run verify` green. After UI/CSS changes, look at screenshots (`shot-screens.mjs`) at desktop + phone.

## Current state
v2.1: Endless, Daily, Weekly, Boss Rush, Training Range, a campaign in 4 acts, progression across runs, a squadron to paint.
**Open:** touch, motion and speed on real phones; ZH/KO strings are model-reviewed, not native-reviewed.

## Keep this file current — and small
A map, not a history, under 15 kB. A change updates its row, convention or recipe here in the same commit; what only one script needs stands at the top of that script; detail belongs in code comments (WHY only) and `git log`.
