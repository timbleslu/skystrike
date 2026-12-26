# Skystrike performance checks

## Code download

Run `npm ci`, `npm run build:www` and `node scripts/bench-download.mjs` with Playwright Chromium installed. This checks the 50% download budget against the same build served uncompressed. To reproduce the comparison below, pass a separate checkout of `28c9c66` as the last argument to the benchmark.

Each measurement opens a fresh browser and loads the game up to the hangar. Chromium Resource Timing supplies encoded response body sizes, excluding headers. The game row covers HTML, styles and game JavaScript. The next row also includes vendor scripts, font CSS and WebAssembly.

| Cold load | 28c9c66 uncompressed | 8140fb3 negotiated | Reduction |
|---|---:|---:|---:|
| Game code | 1,194,608 B | 383,278 B | 67.9% |
| All code | 2,239,092 B | 649,594 B | 71.0% |
| All requests including art | 21,569,000 B | 19,694,156 B | 8.7% |

The baseline uses the repository's original server behavior. The new HTTPS server negotiates Brotli, gzip or identity. Run `npm run serve:https -- --www` after building to test the packaged site. A separate static host must enable HTTP compression itself. An already compressed deployment will see a smaller change. All game code decoded byte-for-byte with each encoding. The uncompressed package occupies 21,803,113 bytes, down from 21,829,203. Editable game source went from 19,463 to 18,029 lines.

## Fewer pixels on a slow device

No quality level says how many pixels to draw. `sharpness` in `js/pace.js` does, by the time between pictures in flight: 80, 65, then 50% of the width and height, but only where that makes the pictures come faster. One picture in software drawing, `renderFrame()` with a read of one pixel, compared with every pixel drawn:

| Share of the width | Phone 844×390 ×2, Medium | Phone, Low | Computer 1280×720, High |
|---|---:|---:|---:|
| 80% | 75% of the time | 74% | 76% |
| 65% | 58% | 56% | 60% |
| 50% | 43% | 41% | 44% |

A real phone has not been measured.

## Fighter rendering

Run `node scripts/bench-flight.mjs medium --paired`. The test disables and enables hull batching in off/on/on/off order with shared assets. Each trial warms up for 20 frames and samples 100. A moving camera views 24 fighters, 400 exhaust puffs, 120 missile smoke puffs and 180 tracers at 960×540. The simulation is frozen. The separate zero-step bullet test measures misses.

| Headless Chromium at 5c7580f | Off 1 | On 1 | On 2 | Off 2 |
|---|---:|---:|---:|---:|
| Median draw calls | 415 | 199 | 199 | 415 |
| Median triangles | 634,750 | 634,750 | 634,750 | 634,750 |
| Median submission (ms) | 1.5 | 1.2 | 1.1 | 1.5 |
| p95 submission (ms) | 1.7 | 1.3 | 1.3 | 1.7 |
| Median frame interval (ms) | 321.6 | 321.6 | 313.8 | 331.4 |
| p95 frame interval (ms) | 361.2 | 360.0 | 359.5 | 379.4 |

The final frame differed at 4 of 518,400 pixels in both batched trials. The largest RGB channel difference was 43 out of 255. Both unbatched frames matched exactly. The geometry test compares every standard fighter hull triangle, normal and panel coordinate. Separate runs retained 45 geometries before and 40 after, with 31 textures each. The paired test keeps both geometry sets cached.

Submission timing measures the CPU call to `renderFrame()`. Frame intervals on software WebGL varied widely across sessions, so these numbers cannot establish an FPS improvement on a phone. Check sustained gameplay on hardware before changing quality settings. Median bullet processing was 7 microseconds per update in all four trials.
