# SKYSTRIKE // ACE PROTOCOL

Arcade jet combat. Three.js r159 (vendored), one HTML page, plain browser-global scripts — no build, no framework, no ES modules.
**Source of truth: GitHub `timbleslu/skystrike` via this clone — `git fetch`/`pull` first. Ignore any Obsidian Vault or `~/Downloads` copy.**

This file is the always-loaded map. Deeper, on-demand references (read only when the task needs them):
- `docs/level-authoring.md` — campaign level/beat schema, radio lines, bosses, stars (read before touching `OPERATIONS`)
- `docs/CHANGELOG.md` — one line per release · `docs/adr/` — architecture decisions
- `graphify query "<question>"` / `graphify path "<A>" "<B>"` — scoped call-graph answers (graph in `graphify-out/`, auto-rebuilt by git hooks)

## Commands
| | |
|---|---|
| `npm test` | Type check, then Node unit tests (`tests/*.test.js`, plain `assert`); 1 s in all, prints only failures. `npm test -- weekly meta` runs only those two tests |
| `npm run typecheck` | Type check alone: finds misspelled fields, missing functions and wrong arguments in `js/`. No build step; the game ships as written |
| `npm run verify` | ALL headless browser gates `scripts/verify-*.mjs`, four at a time (~40 s, retries a failure once, logs in `.scratch/gates/`) — **merge gate**. `npm run verify -- runs weekly` runs only those two |
| `node scripts/verify-<name>.mjs` | one gate. `GATE_SHOTS=1` also saves its pictures to `.scratch/gates/` |
| `node scripts/verify-campaign.mjs [op:idx] [passive]` | campaign bot — all missions, or one (`sarai:2`) |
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
New browser scripts MUST boot via `scripts/lib/boot.mjs`, never copied glue. It opens a returning player's hangar with the game loop stopped and WebGL draw calls skipped (software drawing runs at ~2.5 fps): move the game with `stepFrames(n)` or `stepFlight(1 / 60)` inside `page.evaluate`, never by sleeping. Options `draw`, `live` and `firstRun` turn each of those off. Only `verify-render` checks pixels. A gate must fail when the thing it guards breaks: break it once by hand before trusting it. `node --check` + `npm test` do NOT load most browser files — a refactor isn't verified until the browser gates pass.

## Load order (index.html — defines what exists when)
`vendor/three → GLTFLoader → DRACOLoader → storage → core → prefs → roster → content-packs → globals → upgrades → i18n → lang/messages → audio → music → engine → gfx-textures → atmosphere → terrain → sea → clouds-vol → trails → fx-flip → props → airframes → models → entities → rival → meta → opmap → missions → combat → hud → nav → ui-hud → ui-tech → ui-hangar → ui-flow → ui-campaign → ui-settings → controls → range → wingmen → main`

**Require-safe (Node-testable, CommonJS footer, NO THREE/DOM/store at load):** `core.js` (all pure game logic), `prefs.js`, `upgrades.js`, `roster.js`, `content-packs.js`, `airframes.js`, `meta.js`, `rival.js`, `opmap.js`, `missions.js` (pure half), `nav.js`. Tests `require()` the real code — never mirror it. New pure logic → `core.js` + a test. Localization tables load in Node via `tests/lib/i18n.js`.

## File map
| File | Owns |
|---|---|
| `core.js` | Pure cores: math, weather, boss phases, wave composition (`composeWave` — rng draw order is a contract), AWACS, aim-assist, steering, targeting, enemy tactical state, campaign progression/rewards, raids/convoys/escort outcomes, terrain height, instruments, units |
| `prefs.js` | Settings registry, defaults, validation, ordered apply hooks and saved data repair |
| `types.d.ts` | What `Player`, `Enemy`, `Missile`, `Mission`, `Level` … contain. Read by the type checker and editors only |
| `globals.js` | Shared runtime state (`player`, `enemies`, `missiles`, `run` via `freshRun()`, campaign flags) + multi-file scratch (`t1…tA`, `q1/q2`) + palettes/skins |
| `i18n.js` + `lang/messages.js` | `t(key)`/`tf(key,vars)`/`jetText`/`techText`/`metaText`; one row per key (EN, ZH, KO) |
| `engine.js` | Renderer, biomes, ground scatter, post (bloom, grade, sun lens flare; `renderFrame()` — never `renderer.render`), env map, particle pool |
| `audio.js` | Cue levels, variation, spatial playback and the assets/audio WAV list |
| `music.js` | Soundtrack: which loop fits the moment, download, bar-line blending, stings. Volume `musicVolume`; 0 downloads nothing |
| `gfx-textures.js` · `atmosphere.js` | GPU-baked tileable noise textures (`bakeTexture`) + CC0 photo terrain detail (`assets/tex/`, packed by `scripts/tex/pack_terrain.py`) · physical sky bake (`core.js` `atmoScatter`), TOD palettes, exponential height fog with sun in-scatter (overrides `THREE.ShaderChunk.fog_*`; every material gets `atmoUniforms`) |
| `terrain.js` · `sea.js` · `clouds-vol.js` · `trails.js` | Terrain mesh + baked AO/sun-shadow/curvature + layered shader · sea shader (sky reflection, glitter, whitecaps) · high-tier raymarched volumetric clouds (WebGL2) · contrail/wingtip ribbon trails |
| `fx-flip.js` · `props.js` | Flipbook sprites from `assets/fx` (explosion, smoke, flak, splash; procedural fallback until loaded) · Blender models (`assets/models`, names per `assets/MANIFEST.json`, units and vegetation share adjacent WebP atlases): trees/rocks/buildings swapped into `buildGroundObjects`, ground/mission units via `unitModel()` (box-model fallback while loading), missiles via `UNIT_MODELS.aam`. Blender sources: `scripts/blender/{veg,rocks,town,units,ordnance,fx,jet_detail}.py` |
| `airframes.js` · `roster.js` | Jet geometry spec `SHAPES` · jet roster `JETS` |
| `entities.js` | Shared movement (`moveEnemy`, `flyFighter`), enemy creation + per-type AI (`updateEnemy/Bomber/Drone/Ground/Raider`) |
| `models.js` | Friendly and hostile model builders (cached opaque hull batches on non-hero jets), glTF hero models (`JET_MODELS`) |
| `combat.js` | Player flight/weapons, shared flare and missile salvos, damage, target selection (`selectLock`), `killEnemy`, specials, boss phase FX, AWACS calls |
| `range.js` | Training range passes, moving targets, HUD, scoring and per-jet records. Uses simulation time and bypasses progression. |
| `main.js` | Game loop `animate`, shared simulation step `stepFlight`, wave scheduling `nextWave`/`handleWaves`, spawners, `spawnCampaignBoss` |
| `wingmen.js` | Wingmen and CCA drones, orders, steering and weapons |
| `meta.js` | Persistent progression (SP, jets, skins, perks, achievements, stars, campaign saves) |
| `opmap.js` | `OPERATIONS` campaign data with briefingKeys prefixes (one war, 4 acts, 18 missions incl. 2 branch alternates) + `levelPlan` |
| `missions.js` | Typed missions + multi-beat sequence walker (pure `planPhase`) + glue: `allies` (friendly units), raids, radio `say`, timed events, campaign set pieces (penetrate ceiling, barrage, support cut, checkpoints) |
| `hud.js` | Canvas HUD (`drawHUD(hudView)`, `draw*`, `orientEdgeMarker`) |
| `ui-hud.js` | DOM HUD (`updateDom`), camera, `hudViewState` (reused objects — same-frame only), radio comms, mission title card, banners, tutorial |
| `nav.js` | Full-screen router `SCREENS`/`showScreen`, Esc = BACK (`MENU_BACK`) |
| `ui-flow.js` | Run settlement (`settleRun`), shared range/run debrief, run lifecycle (`startGame`/`gameOver`/`endRun`), `clearArenaEntities` and hangar return |
| `ui-campaign.js` | Campaign screens (theater → dossier → sortie map → briefing → debriefs), `launchLevel`, `beginCampaignEnd` |
| `upgrades.js` | Tech and armory definitions, prerequisites, costs, effects and shared resupply |
| `ui-hangar.js` · `ui-tech.js` · `ui-settings.js` | Hangar, jet preview, perks · tech tree + armory · settings UI and persistence, data-i18n labels and data-manual sections in index.html, `applyLang` |
| `controls.js` | Input seam `flightInput` (touch stick / mouse / motion), touch buttons, haptics |
| `storage.js` | The ONLY `localStorage` access (`store.get/set`) |

## Conventions (the non-obvious ones)
- **New fields:** add any new field on a player, enemy, missile, mission or level to `types.d.ts` with a short note. A function that takes one says so: `/** @param {Enemy} e */`.
- **Allies vs enemies:** friendly mission units live in `allies` (missions.js), never in `enemies` — enemies are anything lockable/shootable.
- **Time:** in-flight rules and timers read `simTime` (seconds flown this run, stops while paused), never the real clock (test-enforced for rule files).
- **Bosses:** use `isBoss(e)` (core.js), not `e.type === 'boss'`. Campaign bosses are fighters with `finalCap`.
- **Scratch vectors:** `t1…tA`/`q1/q2` are shared; a hot function that needs scratch while callers may pass one of those as an argument gets its OWN file-local scratch (`explode` → `_xpV`). Reused output objects (`hudViewState`, `projectPoint(pos, out)`) are same-frame only.
- **Per-frame DOM writes** go through change-guarded `putText`/`putStyle`/`putVar` (ui-hud.js); anything else writing those nodes must too.
- **Disposal:** `disposeGroup` skips `userData.shared` geometry/materials (tag anything shared); particles come from and return to the pool (`particleSprite`/`releaseParticle`); enemy death/despawn calls `clearLocks(e)`.
- **Shaders:** custom fragment shaders end with `#include <tonemapping_fragment>` + `#include <colorspace_fragment>`.
- **Levels are data:** retune/add campaign content in `opmap.js` per `docs/level-authoring.md`; engine code shouldn't need changes.
- **Settings:** declare the variable in `globals.js` and define its default and validation in `prefs.js`. Bind it and include it in `saveSettings` in `ui-settings.js`. See [editing guide and measurements](docs/source-cleanup.md).

## Recipes
- **Add a string:** `node scripts/i18n.mjs set <key> --en "…" --zh "…" --ko "…"`, render with `t('<key>')` (dynamic keys keep a literal prefix, e.g. `'fail.tip.' + x`). `npm test` enforces EN/ZH/KO parity, `{placeholder}` parity, and that every literal `t('…')` key exists; `i18n.mjs check` also lists unused keys. Edit aircraft fields and tech, progression and skin rows by hand in `js/lang/messages.js`.
- **Add/tune a level or radio line:** `docs/level-authoring.md` → `node scripts/verify-campaign.mjs <op:idx>`.
- **Add a mission verb:** pure machine in `missions.js` `MISSIONS` + `planPhase` fields + props in `spawnMissionProps`; test in `tests/missions.test.js`; star defaults in meta.js `STAR_TYPE_CONDS`.
- **Add a jet:** `roster.js` `JETS` + `airframes.js` `SHAPES` (+ `.glb` in models.js `JET_MODELS`) + `jet.<id>.*` strings; check with `jets-sheet.mjs`.
- **Add a browser gate:** `scripts/verify-<name>.mjs` via `scripts/lib/boot.mjs`, ending in `report(name, checks)` — `npm run verify` picks it up.

## Hard rules
- User-facing text only via `t()`/`tf()` (or `jetText`/`techText`/`metaText`), all three languages.
- No `localStorage` outside `storage.js` (test-enforced). No ES modules / CDN scripts; the only module syntax is the CommonJS export footer on require-safe files.
- Before merging: `npm test` + `npm run verify` green. After UI/CSS changes, look at screenshots (`shot.mjs` / `shot-campaign.mjs`) at desktop + phone.

## Current state
v1.9 — feature-complete web game: Endless / Daily / Weekly / Boss Rush / Training Range modes, a 4-act scripted campaign war (2026-12 redesign), meta-progression, EN/ZH/KO. Web package: `npm run build:www` → `www/` (checks element IDs, models, textures and sounds via `scripts/check-www.mjs`). For an optional local iOS wrapper install `npm install --no-save @capacitor/cli@8 @capacitor/core@8 @capacitor/ios@8`, initialize Capacitor with web directory `www`, then run `npx cap add ios`.
**Open:** device smoke tests (touch/motion/fps can't be simulated headless); ZH/KO strings are model-reviewed but not yet native-reviewed.

## Keep this file current — and small
It is loaded every session: keep it a map, not a history. On a change, update the file-map row / convention / recipe it affects in the same commit; one line per release in `docs/CHANGELOG.md`; detail belongs in code comments (WHY only) and `git log`.
