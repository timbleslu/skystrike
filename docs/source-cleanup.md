# Skystrike cleanup and sound (2026-12-25)

The editable game now has **18,101 lines and 1,160,313 bytes**. That saves 147 lines (0.81%) and 17,403 bytes (1.48%) against `28a176f`. The 9,124-line target is still 8,977 lines away. The installed web directory shrank by **5,941,645 bytes (27.24%)**, including the new audio. Shared model textures account for most of that saving.

## Where to edit

| Change | Start here | Check |
| --- | --- | --- |
| Run entry, cleanup, records or rewards | `js/ui-flow.js` owns launch, `run.mode`, teardown and `settleRun`. Training uses `js/range.js` and `js/ui-range.js` and bypasses settlement. | `node scripts/verify-runs.mjs` |
| Campaign | Author content in `js/opmap.js`. See [level authoring](level-authoring.md). Screens and checkpoints live in `js/ui-campaign.js`, mission behavior in `js/missions.js`. | `node tests/campaign-flight.test.js` |
| Simulation timing | `stepFlight` in `js/fight.js` advances the fight. Rendering stays in `draw` of `js/main.js`. Player time and slowed world time are explicit. | `node tests/fight.test.js` |
| Wingmen or aircraft | `js/wingmen.js` owns orders and AI. `js/models.js` builds the meshes. `js/enemies/` has one file per enemy. | `node scripts/verify-wingman.mjs` and `node tests/flight-runtime.test.js` |
| Research or armory | `js/upgrades.js` owns the 85 entries, prerequisites and effects. `js/ui-tech.js` owns the shop. | `node tests/upgrades.test.js` |
| Settings | Add a `SETTINGS` row in `js/prefs.js` and a control with `data-setting="<id>"` in `index.html`. Saving and showing it need no code. If a change must take effect at once, add it to `AFTER_CHANGE` in `js/ui-settings.js`. | `node scripts/verify-settings.mjs` |
| Text | Use `data-i18n` on static controls. Only bundled manual sections use `data-manual` for markup. Translations live in `js/lang/messages.js`. | `node scripts/i18n.mjs check` |
| Sound | `js/audio.js` sets levels, pitch and minimum spacing. Edit `sound` in `js/specials.js` for abilities and `AudioEngine.ui` for menus. Files live in `assets/audio/`. | `node scripts/verify-audio.mjs www` after building |
| Vehicles and vegetation | `scripts/blender/assetkit.py` writes adjacent WebPs. Ship these with the GLBs. `js/props.js` shares texture loads within a directory and sampler table. | `npm run build:www` checks that every packaged model, texture and sound loads |

## Source accounting

Each row is cumulative. The change columns compare with the preceding row. Count all JavaScript under `js/`, plus `index.html` and `styles.css`, including shaders, translations and all new files. The file count went from 36 to 41. No game logic moved into a build step. The test harnesses, Blender asset tools, third-party libraries, docs, compiled package and binary assets are outside the count. Test-only commits leave the totals unchanged.

| Revision and scope | Lines | Change | Bytes | Change |
| --- | ---: | ---: | ---: | ---: |
| 28a176f baseline | 18,248 | | 1,177,716 | |
| 067cf89 run setup, retry and debrief | 18,209 | −39 | 1,175,201 | −2,515 |
| 98bc84f pilot and escort weapons | 18,200 | −9 | 1,174,760 | −441 |
| ec16bd4 menus and manual | 18,087 | −113 | 1,166,780 | −7,980 |
| 85ab509 combat audio | 18,128 | +41 | 1,168,116 | +1,336 |
| 198938a campaign snapshots, outcomes and briefing keys | 18,114 | −14 | 1,165,966 | −2,150 |
| 4bf58f7 tech, progression and skin translations | 17,997 | −117 | 1,161,148 | −4,818 |
| b0eec0b shared texture loading | 18,009 | +12 | 1,161,698 | +550 |
| 6f8df4f separate files for models, audio, wingmen and campaign | 18,010 | +1 | 1,161,671 | −27 |
| e5ebc1d settings defaults, validation and bindings | 18,000 | −10 | 1,158,696 | −2,975 |
| aec8c67 active mode and challenge parameters | 17,973 | −27 | 1,156,736 | −1,960 |
| 52695d2 panel styles, touch controls and duplicate vignette | 17,918 | −55 | 1,153,871 | −2,865 |
| 5c43632 fallback model construction | 17,919 | +1 | 1,152,774 | −1,097 |
| 08c323d simulation step, missile direction and HUD measurements | 17,935 | +16 | 1,152,962 | +188 |
| c2cd918 upgrade catalog and shared effects | 17,962 | +27 | 1,152,695 | −267 |
| 893112f separate rewards from presentation | 17,967 | +5 | 1,152,554 | −141 |
| fa176ff spatial effects, flight feedback and warnings | 18,015 | +48 | 1,154,967 | +2,413 |
| 16f7be9 ability, radio and menu cues | 18,101 | +86 | 1,160,313 | +5,346 |

Since 2.1 `styles.css` is the folder `css/`. Reproduce the older rows from the repository root with `find js -type f -name '*.js' -exec wc -lc index.html styles.css {} +`. The current file set fits in one invocation. The five new script files add five code requests on a cold browser load. They keep independent tasks out of the global state, frame loop and settings files. The revisions above are from the pull request branch before the squash. Use `git show --stat <revision>` there for the file list of each pass. `92be2ea` and `7f097de` add checks for run transitions and progression. `41d5022` and `8e9d891` correct the audio tolerance and the range test driver.

Across the entire tracked tree, Git reports a net increase of 504 text lines. That combines 147 fewer game lines with 462 additional test and browser verification lines, 68 tooling lines and 121 lines in documentation and other files. Binary assets are measured in bytes.

The largest files still serve different purposes. Styles, core game rules, the renderer, combat and the three-language catalog account for 6,906 lines combined. Further savings may be possible, especially in styles and HUD rendering. Forcing those subsystems into a common interpreter would make edits harder. There is no evidence of an absolute lower bound.

## Verification

- All 63 Node test files passed. The browser suite covers 20 gates including 22 campaign scenarios. The campaign bot plays all 18 missions and checks four expected losses when it ignores raiders. The isolated save checks cover Daily lockout, Weekly best, Boss Rush time, checkpoint retries, operation stars, and Training timeout and early death. The settings check covers saved keys, 12 toggles and four sliders.
- The seeded ordnance trace matched the baseline, including target order, velocities, damage, ownership, decoys and the subsequent random draw. All 85 upgrade definitions, eligibility checks and effects matched with 0, 1, 3 and 6 escorts. All 18 expanded mission definitions matched.
- All 872 translation keys passed EN/ZH/KO checks. Dictionaries matched for wingman caps of 1, 6 and 12. The preserved `lang.begin` key is flagged as possibly unused. Its old element was already absent.
- Sampled text and bounds matched in English at 1280×800, Chinese at 844×390 and Korean at 390×844 with reduced motion. The affected panel and control styles matched the original stylesheet in six skins at those three sizes and 560×470.
- The build checks 64 packaged assets. All nine vehicle and six plant models used seven WebPs, with each requested once. Comparing the original and repacked model data found identical compressed geometry, transforms, material definitions and image bytes. The seven procedural fallback models also retained their transforms, geometry, material sharing and animation hooks.

## Sound coverage

The 15 original [OpenAI Sound](https://deploymentsafety.openai.com/sound) clips total 376,820 bytes in 24 kHz mono PCM. They complement synthesized engine, radio, weather, lock, hit, warning and menu sounds. Serve `www/` over HTTP or HTTPS for full playback. If a sample is unavailable, core combat cues have synthesized fallbacks. The roll and burner accents require decoded samples.

| Event | What the player hears |
| --- | --- |
| Player guns | Two cannon takes and six pitch offsets rotate independently of gameplay randomness. Hot guns vent at lockout, then click on rearm. Empty weapons use a slower, quieter click. |
| Missiles, flares and explosions | Cockpit launches stay centered. External fire, missile launches, blasts and escort flares pan relative to the camera and soften with distance. The mixer keeps a minimum level for distant events. |
| Maneuvers | Afterburner sounds on entry and a roll plays when the maneuver starts. Continuous engine pitch tracks speed and throttle with 12 aircraft presets. Engine and rain fade on pause. |
| Specials | Each of the 11 special abilities pairs a sample with its own frequency sweep and pulse pattern. Both slots use the same ability ID. Ready tones identify which slot has cooled down. Unavailable actions use the deny cue. |
| Radio and support | Wing orders, strikes, resupply and jamming use different radio responses. External abilities are quieter and omit the cockpit tone. |
| Menus | Fifteen cues cover general selection, open, back, tabs, on, off, adjustment, aircraft, paint, equipment, purchase, denial, reroll, map and launch. Slider feedback plays on commit. Model refreshes and hovering stay silent. |
| Damage and danger | Partial shield hits, shield collapse and hull damage differ. Two falling tones accompany the first crossing below the HUD’s 30% threshold. Terrain uses a rising warning, incoming missiles a steady pulse. |

`scripts/verify-audio.mjs` checks the source tree or the built package. It verifies all 15 responses and decodes, left/right balance, attenuation, both gun takes and the six rates, mute, fallback, flight events and the engine pause transition. The samples crossed 8% amplitude within 4–19 ms except for the roll, which swells over 70 ms. These measurements exclude device latency.

The offline stress mix triggered 14 sample channels 15 times at once, alongside four warning signals. The cooldowns admitted 14 sample voices. The peak was 0.715 at full gain and 0.357 at half gain. Mute produced exact silence. An additional offline check layered each of the 55 two-ability combinations over that mix. Missile Salvo plus Ordnance Storm peaked highest at 0.901. This isolated check cannot establish that every warning cuts through every combination of effects on phone speakers. The test also renders all ability and menu cues both with and without samples and checks for distinct, audible outputs.

## Size and browser load

I rebuilt both versions with their own `scripts/build-www.sh`. `node scripts/bench-download.mjs` records encoded response bodies through onboarding. The installed package also contains resources outside that first visit. All 120 files in the 13,956,439-byte ZIP matched the final build.

| Bytes | Original | Final | Saved |
| --- | ---: | ---: | ---: |
| Installed web directory | 21,812,311 | 15,870,666 | 5,941,645 |
| Model folder | 10,792,348 | 4,490,932 | 6,301,416 |
| Game code, negotiated | 386,882 | 385,394 | 1,488 |
| All code, negotiated | 653,198 | 651,710 | 1,488 |
| Cold load, negotiated | 19,697,760 | 13,755,136 | 5,942,624 |
| Cold load, uncompressed | 21,552,108 | 15,610,109 | 5,941,999 |

Separating the files alone left duplicate requests on a cold server. Sharing the texture promises in the loader removed those requests. If the vendored Three.js r159 loader changes, check its texture cache key and rerun the atlas gate. Direct rendering of a 15-model comparison sheet produced byte-identical PNGs before and after at each graphics setting. This was a controlled model comparison without the full flight postprocessing chain.

## Rendering and retained resources

The eight-reset check stabilized at 50 GPU geometries, 42 textures, 20 scene materials and 12 live material clones. The original retained 48 textures and the same other counts. Neither version showed growth across eight resets.

`node scripts/bench-flight.mjs medium --paired` ran separately on the baseline and the cleanup branch before the final ability and menu sound pass. The timing table refers to those two runs. The 960×540 stress scene contains 24 fighters, 520 puffs and 180 bullets. The paired switch toggles hull batching within each revision. Timings are Chromium software WebGL measurements, with 20 warmup frames and 100 measured frames per trial. Each pair is median / p95 in milliseconds.


| Trial | Batched | Original CPU | Final CPU | Original interval | Final interval |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | No | 1.6 / 1.9 | 1.5 / 1.8 | 356.7 / 490.0 | 323.2 / 360.7 |
| 2 | Yes | 1.2 / 1.3 | 1.1 / 1.3 | 331.2 / 467.4 | 319.6 / 359.2 |
| 3 | Yes | 1.2 / 1.4 | 1.1 / 1.3 | 333.3 / 391.8 | 314.5 / 358.2 |
| 4 | No | 1.5 / 1.7 | 1.5 / 1.6 | 372.5 / 485.8 | 317.4 / 354.0 |

Both revisions drew 199 calls with batching and 415 without at both percentiles. Each batched trial differed from its own unbatched reference at four of 518,400 pixels (maximum channel difference 43). There were no WebGL errors. Triangles were 634,750 / 634,756 originally and 635,506 / 635,512 in the final run, a 0.12% difference.

A follow-up check isolated the variation. The harness seeds the fighters, puffs and bullets directly, but Endless picks the seed for ground placement during startup. That seed differed between launches. With all model families loaded and `weatherSeed = 999` followed by `buildGroundObjects()` in both versions, the same camera frame drew 635,336 triangles and 199 calls on each. The complete 960×540 RGBA buffers were byte-identical by SHA-256. This checks one frame. The timing table uses the original harness without that override.

These runs do not establish a speedup or phone frame rate. Physical-device touch controls, thermal performance and speaker balance remain unverified.
