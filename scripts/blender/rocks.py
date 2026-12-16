"""blender -b --factory-startup --python-exit-code 1 -P scripts/blender/rocks.py"""

import sys

sys.dont_write_bytecode = True
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import math
import numpy as np
import bpy
import assetkit as k

import bmesh

k.start("rocks")
rng = np.random.default_rng(83)


def field(n, m):
    return k.noise(1024, 1024, n, m, rng)


warp = field(6, 6) + 0.22 * field(23, 23)
veins = np.exp(-abs(field(9, 7) + warp * 0.24) * 26)
strata = field(40, 6) + 0.4 * field(86, 13)
grit = field(190, 190)
# Split mineral layers with weathered shoulders and a fine crystalline grain.
grain = field(420, 420)
fault = abs(field(5, 6) + 0.22 * warp + 0.068 * strata + 0.017 * grit)
crack = np.exp(-fault * 42)
lip = np.exp(-fault * 7)
fleck = np.maximum(grain - 1.04, 0)
stone = field(18, 18) + 0.55 * strata + 0.44 * grit + 0.38 * grain - 1.7 * lip
tone = 164 + stone * 15 - 34 * veins - 45 * crack + 21 * fleck
base = k.webp("granite", tone[:, :, None] * [1, 0.994, 0.982])
norm = k.webp(
    "granite_n",
    k.normal(stone * 0.94 - veins * 2.7 - crack * 2.65 - lip * 3 + 0.33 * fleck),
)
orm = k.webp(
    "granite_orm",
    np.dstack(
        [
            241 - 77 * veins + stone * 6 - 87 * crack,
            209 + 18 * stone - 53 * fleck,
            stone * 0,
        ]
    ),
)
mat = k.material("granite", base, n=norm, orm=orm)
obs = []
limits = {}
file = "models/rocks/rocks.glb"
rng = np.random.default_rng(992)
for i, size in enumerate([2, 4, 7, 11, 17, 25]):
    name = f"rock_{i}"
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=7, use_grid_fill=True)
    planes = rng.normal(size=(14, 3))
    planes /= np.linalg.norm(planes, axis=1)[:, None]
    planes /= rng.uniform(0.84, 1.21, (14, 1))
    for v in bm.verts:
        x, y, z = v.co
        p = np.array([x, y, z])
        p /= max(1, max(planes @ p))
        p *= 1 + rng.uniform(-0.026, 0.026)
        p[0] += 0.11 * (z > 0.18 * y + 0.1) + 0.055 * (z < -0.2 * x)
        p[0] += 0.17 * p[2]
        p[1] *= 0.73 + 0.08 * (i % 3)
        p[2] = max(-0.62, p[2] + 0.14 * x - 0.16 * (x + y > 0.35)) * (
            0.61 + 0.16 * (i % 4)
        )
        v.co = p
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.001)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    raw = bpy.data.meshes.new("fracture")
    bm.to_mesh(raw)
    bm.free()
    lods = []
    for lod, budget in enumerate([400, 80]):
        ob = bpy.data.objects.new("source", raw.copy())
        bpy.context.collection.objects.link(ob)
        k.common.select([ob])
        mod = ob.modifiers.new("simplify", "DECIMATE")
        mod.ratio = (budget - 4) / len(raw.polygons)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        pts = np.array([tuple(v.co) for v in ob.data.vertices])
        mid = (pts.min(0) + pts.max(0)) / 2
        mid[2] = pts[:, 2].min()
        pts = (pts - mid) * size / np.ptp(pts, axis=0).max()
        m = k.Mesh()
        for poly in ob.data.polygons:
            face = pts[list(poly.vertices)]
            uv = np.delete(face, np.argmax(np.abs(poly.normal)), axis=1) / size + 0.5
            m.face(face, (0, 0, 1, 1), uv)
        bpy.data.objects.remove(ob, do_unlink=True)
        label = f"{name}_lod{lod}"
        obs.append(m.build(label, mat))
        limits[label] = budget
        lods.append(label)
    k.info["models"][name] = dict(file=file, lods=lods, extent_m=size)
    k.preview(name, [obs[-2]])
counts = k.export(file, obs, limits, 1150000)
for entry in k.info["models"].values():
    if entry["file"] == file:
        entry["tris"] = [counts[x] for x in entry["lods"]]
k.finish()
