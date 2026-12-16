"""blender -b --factory-startup --python-exit-code 1 -P scripts/blender/ordnance.py"""

import sys

sys.dont_write_bytecode = True
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import math
import numpy as np
import bpy
import assetkit as k

k.start("ordnance")
y, x = np.mgrid[0:512, 0:512]
# Each 128 by 512 strip wraps once around a body. Bands and access covers
# stay aligned across section boundaries, even on the tapered end caps.
rng = np.random.default_rng(27)
u = x % 128
grain = k.noise(512, 512, 270, 270, rng)
wash = k.noise(512, 512, 22, 121, rng)
atlas = np.zeros((512, 512, 3))
for i, rgb in enumerate(
    [[210, 214, 213], [76, 85, 96], [142, 152, 150], [110, 119, 122]]
):
    atlas[:, 128 * i : 128 * (i + 1)] = rgb
atlas[y < 76] *= 0.56
atlas[y > 466] *= 0.59
atlas[(y > 142) & (y < 156) & (x < 128)] = [213, 159, 66]
atlas[(y > 405) & (y < 417) & (x < 128)] = [82, 99, 115]
line = (y % 127 < 3) | (u < 3) | (abs(y - 72) < 2)
bolt = (abs(y % 32 - 16) < 2) & (abs(u - 10) < 2)
cover = (abs(u - 67) < 17) & (abs(y - 316) < 37)
atlas[cover] *= 0.84
atlas[line] *= 0.52
atlas[bolt] *= 1.28
atlas[(x >= 384) & (y % 16 < 6)] *= 0.66
atlas += (grain * 4 + wash * 8)[:, :, None]
h = 0.11 * grain + 0.17 * wash - 1.23 * line + 0.67 * bolt - 0.86 * cover
orm = np.dstack(
    [
        242 - 59 * line - 17 * cover + 4 * wash,
        141 + 16 * grain + 23 * wash,
        48 + 105 * (x >= 128) + 30 * bolt,
    ]
)
mat = k.material(
    "service",
    k.webp("service", atlas),
    n=k.webp("service_n", k.normal(h)),
    orm=k.webp("service_orm", orm),
)
file = "models/ordnance.glb"
limits = {}
objects = []
aliases = {}
for i, (name, length, radius) in enumerate(
    [
        ("aam_short", 3, 0.105),
        ("aam_long", 4, 0.135),
        ("agm", 3.6, 0.21),
        ("bomb", 2.6, 0.32),
        ("flare_pod", 1.85, 0.245),
        ("drop_tank", 4.9, 0.42),
    ]
):
    m = k.Mesh()
    profile = [
        (0.0, 0.84),
        (0.08, 1),
        (0.48, 1),
        (0.78, 1),
        (0.9, 0.81),
        (0.97, 0.43),
        (1, 0.05),
    ]
    if i == 3:
        profile = [
            (0, 0.4),
            (0.3, 0.8),
            (0.52, 1),
            (0.8, 0.97),
            (0.96, 0.54),
            (1, 0.07),
        ]
    if i == 4:
        profile = [(0, 0.87), (0.05, 1), (0.87, 1), (1, 0.72)]
    if i == 5:
        profile = [
            (0, 0.08),
            (0.22, 0.72),
            (0.38, 0.96),
            (0.55, 1),
            (0.78, 0.89),
            (0.93, 0.56),
            (1, 0.06),
        ]
    rows = []
    for y, r in profile:
        rows.append(
            [
                (r * radius * math.sin(a), y * length, r * radius * math.cos(a))
                for a in np.linspace(0, math.tau, 16, endpoint=False)
            ]
        )
    strip = k.rect(0 if i < 3 else 3 if i == 4 else 2, 4, 1)
    for j, (a, b) in enumerate(zip(rows, rows[1:])):
        v0, v1 = profile[j][0], profile[j + 1][0]
        for q in range(16):
            u0, u1 = q / 16, (q + 1) / 16
            m.face(
                [a[q - 1], a[q], b[q], b[q - 1]],
                strip,
                [(u0, v0), (u1, v0), (u1, v1), (u0, v1)],
            )
    m.face(reversed(rows[0]), 1)
    m.face(rows[-1], 1)
    if i < 4:
        for a in np.arange(4) * math.pi / 2 + math.pi / 4:
            for t in [0.02, 0.52] if i < 3 else [0.01]:
                tip = 2.65 if i == 1 else 2.2 if i < 3 else 1.32
                m.face(
                    [
                        (
                            math.cos(a) * r * radius,
                            (t + offset) * length,
                            math.sin(a) * r * radius,
                        )
                        for r, offset in [(0, 0), (tip, 0), (tip, 0.064), (0, 0.19)]
                    ],
                    1 if t < 0.5 else 2,
                )
    # Centroid of the closed body, treating the decorative cards as massless.
    volume = moment = 0
    for face in m.f:
        for j in range(1, len(face) - 1):
            tri = np.array([m.v[k] for k in (face[0], face[j], face[j + 1])])
            det = np.linalg.det(tri)
            moment += det * tri[:, 1].sum() / 4
            volume += det
    center = moment / volume
    m.v = [(x, y - center, z) for x, y, z in m.v]
    ob = m.build(name, mat)
    objects.append(ob)
    limits[name] = 300
    if i < 3:
        e = bpy.data.objects.new(name + "_exhaust", None)
        bpy.context.collection.objects.link(e)
        e.parent = ob
        e.location = (0, -center, 0)
        objects.append(e)
        aliases[e.name] = "exhaust"
    k.info["models"][name] = dict(
        file=file, nodes=[name], empties=["exhaust"] if i < 3 else [], length_m=length
    )
    k.preview(name, [ob])
counts = k.export(file, objects, limits, 265000, aliases=aliases)
for name, count in counts.items():
    k.info["models"][name]["tris"] = [count]
k.finish()
