# Codex handoff: rebuild one Skystrike jet model in Blender

You are running **locally** on Tim's Mac, in the `skystrike` repo, with Blender installed at
`/Applications/Blender.app`. Do the whole job below without asking unless a **STOP** condition hits.
Read `CLAUDE.md` first: it's the repo map and hard rules (written for Claude Code, but it applies to you too).

## 0 · Run config

```
TARGET = J20      # one of: J20 | J36 | F47 | J50  (one jet per run)
```
If the launch message names a different TARGET, the message wins.

Below, `<T>` is the shape id (`J20`), `<t>` the file stem (`j20`), `<ID>` the roster id (`J-20`).

| TARGET | `<ID>` | file | engines | `len` | beauty idx | Silhouette notes (proportions: `js/airframes.js` `SHAPES[<T>]`) |
|---|---|---|---|---|---|---|
| J20 | J-20 | j20.glb | 2 | 26 | 3 | Canard-delta. Twin outward-canted all-moving fins, twin ventral fins, side DSI bumps, long chined nose, 2 round nozzles |
| J36 | J-36 | j36.glb | 3 | 28 | 10 | Large tailless jet. Diamond/cranked-delta planform with sawtooth trailing edge, 2 side intakes + 1 dorsal intake, wide side-by-side canopy, 3 exhausts in the aft upper surface, split wingtip surfaces |
| F47 | F-47 | f47.glb | 2 | 26 | 9 | Canards, single seat, chined nose, dorsal hump, side intakes. Public imagery is concept art only, so `SHAPES` is the authority |
| J50 | J-50 | j50.glb | 2 | 26 | 11 | Tailless lambda wing with pivoting wingtips, side DSI intakes, flush canopy, lambda fairing. Public imagery is sparse, so `SHAPES` is the authority |

If `.scratch/ref/<T>/` contains images, they outrank your memory of the aircraft. `SHAPES[<T>]` (`len`, `wingspan`, the `wing`/`canard`
polygons, flags) is the game's own design intent for this silhouette, so match its proportions. Game frame: x = span, z = aft-positive,
fuselage spans about z ∈ [−len/2, +len/2]. Confirm this in `buildJet`/`extrudeWing` in `js/entities.js`, then convert (Blender X = x, Blender Y = −z).

## 1 · Why

`js/entities.js` `loadJetModels` already loads `assets/jets/*.glb`. Four of those models (j20/j36/f47/j50) are ripped assets
with no known provenance: 137k–297k triangles, no textures, and material names left by the extraction tool (`DoNothingMaterialClone`, font atlases).
Replace `<t>.glb` with an **original** model built from a committed Blender Python script. It should have 15–25k triangles, semantic
material names, and baked normal/AO/roughness/metal maps with **no base-colour texture**, so the in-code livery system keeps working.

## 2 · The contract (checked against the code; do not deviate)

| Rule | Why (code) |
|---|---|
| Blender +Z up, **nose toward +Y**, wings along ±X, mirror-symmetric about X=0, fuselage datum level (zero pitch/roll) | The glTF exporter's +Y Up option maps Blender +Y → glTF −Z, which is game-forward, so `rotY` = `0`. The loader corrects only yaw (`JET_MODELS` comment: "rotY points the nose at -Z") |
| Build at real scale (metres) | The loader re-centres on the bbox centre and scales max(bbox) to `len`. Scale is free, but metres keep bake distances sane |
| Triangles 15,000–25,000, **hard cap 30,000** | Ships to iPhone. `f22.glb` looks great at 10,953 |
| Materials named **exactly** `hull`, `hull_lower`, `panel`, `canopy`, `radome`, `intake`, `nozzle`, `accent`; every face gets exactly one | `applyPaint` sets `material.color` by **name** from `SKINS[<ID>][i].zones`. A material not named in `zones` gets the skin's base colour |
| **No base-colour texture** on any material (Base Color is a flat value) | Three multiplies `map × color`, so a livery would tint the texture instead of replacing it |
| Ship `normalTexture`, `occlusionTexture`, `metallicRoughnessTexture` | `applyPaint` clones the material and overwrites `.color` only, so every other map survives the repaint |
| Nozzle count = `SHAPES[<T>].engines`, exits at the tail; with 3 engines the middle one sits on X=0 | Afterburners anchor to the tail bbox: `xs = [-xw, xw]` or `[-2xw, 0, 2xw]` |
| No animations, cameras, lights, or tilted parent empties | The loader ignores animations, and a tilted parent breaks "level" |
| GLB, +Y Up, apply modifiers, **WebP** images, **Draco** on | The vendored r159 loader has `DRACOLoader` + `EXT_texture_webp`. Every compressed jet already uses both |
| File ≤ 1.5 MB target, **2.5 MB cap** | The current compressed jets are 0.25–0.65 MB |

Flat PBR starting values: `hull`/`hull_lower`/`panel`/`intake`/`accent` metallic 0.1, roughness 0.5. `radome` roughness 0.6.
`canopy` base ≈ `#1a2633`, metallic 0, roughness 0.05, **opaque** (transparent materials lose shadows and sort badly). `nozzle` base ≈ `#6e6a63`, metallic 0.9, roughness 0.35.

Zone meaning: `hull` = upper surfaces (main colour) · `hull_lower` = undersides · `panel` = second tone (control surfaces, chines/LERX,
fin rudders, wing-root panels) · `radome` = nose cone · `intake` = lips and visible duct · `nozzle` = exhaust cans/petals · `accent` = small
high-contrast bits (fin tips, wingtip caps, intake-lip stripe), **≤ 5 % of surface area**.

## 3 · Ground rules

- One TARGET per run. Don't touch any other jet's asset or entries.
- `git switch -c codex/jet-<t>` from current HEAD. Commit at the end. **Never merge.**
- Model from your own knowledge, `SHAPES`, and `.scratch/ref/<T>/` only. **No downloaded meshes or textures** (Sketchfab, Poly Haven,
  AI mesh generators): clean provenance is the point of this job.
- **Keep the skin ids** in `SKINS['<ID>']` (`default` plus the two designed ids) and their `color`/`accent`. Purchases are saved by id.
  Rewrite only the `zones` maps.
- No roster stats or string changes (replacing a jet needs none). No new npm dependencies.
- Use headless Blender (no GUI, no MCP):
  `B=/Applications/Blender.app/Contents/MacOS/Blender; "$B" -b --factory-startup --python-exit-code 1 -P <script.py> -- <args>`
  (`--python-exit-code 1` is required: without it Blender exits 0 on a Python error).
- If the sandbox blocks Blender, request approval to run it unsandboxed. Don't build workarounds.
- **STOP** and report back with renders (don't ship) if any stage still looks wrong after 3 fix iterations, if the triangle count can't
  get under 30k, or if you can't view images (this job depends on looking at renders).

## 4 · Files

| Path | What |
|---|---|
| `scripts/blender/common.py` | Shared helpers: material setup, preview renders + 2×2 contact sheet, bake + ORM pack, export, afterburner report. Reuse it if it already exists from an earlier run, and improve it carefully (other jets depend on it) |
| `scripts/blender/<t>.py` | This jet: `build_low()`, `build_high()`, plus a `main()` that runs build → bake → export |
| `assets/jets/<t>.glb` | Output; replaces the ripped asset |
| `.scratch/blender/<t>/` | Renders and `.blend` saves (gitignored; never commit) |
| `tests/jet-models.test.js` | New Node contract test (create it if missing, otherwise extend it) |
| `js/entities.js` | `JET_MODELS.<T>.rotY`, `BURN_OVERRIDE.<T>`, plus the one-time `applyPaint` tweak in §5 Stage 5 |
| `js/meta.js` | `SKINS['<ID>']` zones re-keyed |
| `CLAUDE.md` | First run only: add a Commands row for the Blender build |

## 5 · Stages: each ends in a gate, and you don't advance until it passes

### Stage 0 · Preflight
1. Check `git status` is clean, then `git switch -c codex/jet-<t>`.
2. Run `"$B" -b --factory-startup --python-expr "import bpy;print(bpy.app.version_string)"` and confirm the version is ≥ 4.2.
3. Run `npm test` and confirm it's green (baseline).
4. Read `CLAUDE.md`, `js/entities.js` from `JET_MODELS` through `cloneJetGLTF`, `js/meta.js` `SKINS`, `js/airframes.js` `SHAPES.<T>`,
   and the header of `scripts/jets-sheet.mjs`.
5. Take "before" shots: `node scripts/jets-sheet.mjs .scratch/blender/<t>/before-3q.png 3q <T>` and the same with `top`.

### Stage 1 · Contract test first
Create `tests/jet-models.test.js`, written like `tests/skins.test.js` (plain `assert`, stub `global.store`, `require('../js/meta.js')`
and `require('../js/roster.js')`, no deps). Parse each GLB's JSON chunk directly: bytes 12–15 hold the JSON length (LE uint32) and the JSON starts at byte 20.
The file for a roster jet is `shape.toLowerCase() + '.glb'`.
- **(a)** For every jet in `SKINS`, every `zones` key must be a material name in its GLB. All 7 jets pass this today (verified).
- **(b)** For each shape in `const REBUILT = []` (you'll add `<T>` in Stage 4): triangles ≤ 30,000 (sum index-accessor `count/3` over
  mode-4 primitives); no material has `pbrMetallicRoughness.baseColorTexture`; at least one has `normalTexture` and `occlusionTexture`;
  material names ⊇ the 8 semantic names; file ≤ 2.5 MB.

**Gate:** `npm test` is green.

### Stage 2 · Low-poly build (the mesh that ships)
Build in this order inside `<t>.py`, rendering a preview after **each** step:
fuselage → nose, radome, canopy → wings (+ canards) → tail surfaces → nozzles → intakes → silhouette detail.
Use real geometry only where it changes the silhouette. Panel lines, rivets and vents go in the bake.

`common.preview(tag)` renders top / side / rear / 3-quarter **orthographic** views (Workbench, flat shading with cavity and outline, 768 px each).
It composites them into one 2×2 PNG with numpy (`.scratch/blender/<t>/s2-<step>.png`), so each check costs one image view. Open it and
check: symmetric, level, nose toward +Y, no holes, gaps or flipped normals, proportions matching `SHAPES` and the references.

**Gate:** print the triangle count (15–25k) and the per-material face counts (all 8 present, `accent` small). Run recalc-normals-outside and check
there are no loose verts. Save `.scratch/blender/<t>/<t>_low.blend`.

### Stage 3 · High-poly detail + bake (everything except base colour)
1. Duplicate low to `<t>_high` and add real detail: recessed panel lines, rivet rows, vents, intake interiors, nozzle petals, sensor
   bumps. 200k+ triangles is fine because this mesh never ships.
2. UV-unwrap the **low** mesh: apply Mirror first, Smart UV Project with island margin 0.02, **no overlapping islands**.
3. Cycles, selected-to-active, cage extrusion small relative to scale, margin 8 px:
   - **Normal** → `<t>_n`, 2048², Non-Color, tangent space.
   - **AO** → R, **Roughness** → G, **Metallic** → B, packed by numpy into **one** `<t>_orm` image at 1024² (go to 2048 only if detail
     visibly suffers), Non-Color. Cycles has no metallic bake type, so for B temporarily give each low-poly material an Emission =
     its metallic value and bake EMIT. Put exhaust staining aft of the nozzles and leading-edge wear into the roughness bake.
4. Wire every material: `<t>_n` → Normal Map → BSDF Normal. `<t>_orm` → Separate Color, with G → Roughness and B → Metallic (the exporter writes
   factor 1.0 + texture, which is exactly right because the bake holds absolute values). R → the **Occlusion** socket of a
   `glTF Material Output` node group. That group is the only way the exporter emits `occlusionTexture`. **Leave Base Color unlinked.**
5. Keep the high-poly out of the export (it stays in `.scratch/blender/<t>/<t>.blend`).

**Gate:** shaded 3-quarter render (EEVEE or Cycles) shows panel lines, no bake artefacts (waviness, black blotches, seams), and a glossy canopy.

### Stage 4 · Export + audit
Call `bpy.ops.export_scene.gltf(filepath='assets/jets/<t>.glb', export_format='GLB', export_yup=True, export_apply=True,
use_selection=True, export_animations=False, export_cameras=False, export_lights=False, export_image_format='WEBP',
export_draco_mesh_compression_enable=True, export_draco_texcoord_quantization=12)`.
Check the option names against the installed version first:
`print(sorted(bpy.ops.export_scene.gltf.get_rna_type().properties.keys()))`.
Keep texcoord quantization ≥ 12 bits, because lower values shift UVs and seam the normal map.

**Gate:** add `<T>` to `REBUILT` and `npm test` is green. Report the triangle count, MB, and image count (expect 2, both WebP).

### Stage 5 · Wire into the game
1. Set `JET_MODELS.<T>.rotY` to `0`. Leave `len` unchanged for now.
2. Compute `BURN_OVERRIDE.<T>` rather than eyeballing it. Have `common.py` print these numbers from the exported geometry.
   The loader centres on the bbox, scales by `s = len / max(size)`, and defaults to
   `burn.z = bbMax.z − 0.5`, `burn.y = −0.12·size.y` (game units, after scaling), half-spacing `xw = 1.1`.
   With nozzle-exit centres in centred, scaled glTF coords:
   `dz = z_exit − (bbMax.z − 0.5)` · `dy = y_exit + 0.12·size.y` · `xw = |x_exit|` (twin) or `|x_outer| / 2` (three engines).
   Round to 0.05 and drop any key within 0.05 of its default. Remove the entry if nothing is left.
3. One-time `applyPaint` tweak (skip it if already present). Default skins carry no `zones`, so today they would paint the canopy and
   nozzles hull-coloured:
   ```js
   const PAINT_KEEP = { canopy: 1, nozzle: 1 };   // keep exported colour unless a skin's zones name them
   // in paintOne:
   const col = (zones && m.name && zones[m.name] != null) ? zones[m.name] : (PAINT_KEEP[m.name] ? null : base);
   ```
   The existing `if (c.color && col != null)` already skips `null`. No other model has materials with these exact names. Confirm by
   rendering one untouched jet before and after (`EFT`).
4. Re-key `SKINS['<ID>']`. Keep 3 entries, the same ids, `color`, `accent`, and a plain default with **no** `zones`. Rewrite each designed
   skin's `zones` to the semantic names, keeping each livery's character (the old entry's colours are your palette). `canopy`/`nozzle` are optional.
5. `npm test` is green.

### Stage 6 · Visual verification (open every image)
```
node scripts/jets-sheet.mjs .scratch/blender/<t>/after-3q.png   3q   <T>
node scripts/jets-sheet.mjs .scratch/blender/<t>/after-top.png  top  <T>
node scripts/jets-sheet.mjs .scratch/blender/<t>/after-rear.png rear <T>
node scripts/jets-sheet.mjs .scratch/blender/<t>/skin1.png      3q   <T> 1
node scripts/jets-sheet.mjs .scratch/blender/<t>/skin2.png      3q   <T> 2
node scripts/jets-sheet.mjs .scratch/blender/<t>/roster.png     3q
node scripts/beauty.mjs     .scratch/blender/<t>/beauty <beauty idx from §0>
```
(`jets-sheet` args: out, view `3q|top|rear`, shapes CSV, skin index 0–2 or id. Headless WebGL is slow; that's expected.)

Check all of these:
- Nose points up in `top`, and the jet is level in `rear`.
- Flames sit inside the nozzles: correct count, not floating.
- Every zone paints in skin1/skin2 (any default-grey patch means a name mismatch).
- Canopy stays dark in the default skin.
- Baked detail is visible in `beauty`.
- Size reads like its neighbours in `roster.png` (tailless jets: if span > length, `len` scales the span, so adjust `len` if it looks small).
- No page errors.

### Stage 7 · Merge gate, docs, commit
1. `npm test` and `npm run verify` (~15 min) are both green. If a gate unrelated to jets fails, rerun it once alone. If it still fails, report it and don't touch unrelated code.
2. First run only: add a `CLAUDE.md` Commands row: `"$B" -b --factory-startup --python-exit-code 1 -P scripts/blender/<t>.py` | rebuild a jet .glb.
3. Commit as `feat(jets): rebuild <t>.glb in Blender (N tris, M MB, semantic materials, baked maps)`. Include the scripts, glb, entities.js,
   meta.js, test, and CLAUDE.md. Never include `.scratch/`.
4. Push the branch and open a **draft** PR if git auth works. Never merge.

### Stage 8 · Report (short)
Report:
- Triangles and MB, before → after
- Textures
- `rotY` and `BURN_OVERRIDE`
- test/verify results
- Paths to `after-*.png`, `skin*.png`, `beauty*`
- Anything you're not happy with

## 6 · Gotchas
- AO exports **only** through the `glTF Material Output` group's Occlusion socket. Grep the GLB JSON for `occlusionTexture`.
- Normal maps: use Non-Color. Blender and glTF share the OpenGL (+Y) convention, so don't flip green.
- A Workbench/EEVEE background render can fail under the sandbox (no GPU). Fall back to Cycles CPU, 16 samples.
- A material missing from a skin's `zones` is painted the base colour (except `canopy`/`nozzle` after the tweak). Rename a material after
  writing `SKINS` and that zone silently stops painting, which test (a) now catches.

---

## Appendix · Mode NEW: adding a jet the roster doesn't have (e.g. MiG-29)
This is not the default because it touches gameplay. On top of everything above, you need:
- a `js/roster.js` `JETS` entry (id, shape, stats, ability, passive, desc, context; copy a comparable jet)
- `jet.<id>.*` strings in `js/lang/en|zh|ko.js` (nested group, edited by hand; all three languages)
- a `js/airframes.js` `SHAPES` entry (the low-graphics procedural fallback, plus `engines`)
- `JET_MODELS` + `TEXTURELESS_SHAPES` entries
- a `SKINS` entry (3 skins)
- an update to the hard-coded 7-jet list in `tests/skins.test.js`
- an update to the `ALL` list and the `>= 13` model-count wait in `scripts/jets-sheet.mjs`

Set `rotY: 0` and `len: 26` for a fighter.
