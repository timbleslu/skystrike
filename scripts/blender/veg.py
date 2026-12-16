"""blender -b --factory-startup --python-exit-code 1 -P scripts/blender/veg.py"""

import sys

sys.dont_write_bytecode = True
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import math
import numpy as np
import bpy
import assetkit as k

k.start("veg")
rng = np.random.default_rng(128)
names = [
    "conifer_a",
    "conifer_b",
    "broadleaf_a",
    "broadleaf_b",
    "palm_a",
    "shrub_desert_a",
    "bush_a",
]
heights = [22, 16, 17, 13, 12, 2.4, 1.6]
limits = (
    [(600, 150, 24)] * 2
    + [(700, 160, 24)] * 2
    + [(500, 120, 20), (200, 60, 12), (150, 40, 8)]
)
biomes = (
    ["temperate alpine arctic"] * 2
    + ["temperate tropical"] * 2
    + ["tropical coast", "desert", "temperate alpine desert tropical coast"]
)
folder = "models/veg/"

# Bark, fir spray, clustered oval leaves and a feathered palm frond.
v, u = np.mgrid[0:512, 0:512] / 512
x = u * 2 - 1
f = k.noise(512, 512, 36, 42, rng)
fine = k.noise(512, 512, 132, 136, rng)
bark = k.noise(512, 512, 7, 72, rng) * 0.7 + k.noise(512, 512, 3, 19, rng)
fir = (np.abs(x) < (0.96 - v * 0.88 + 0.065 * f)) & (
    (np.sin(75 * (v - 0.31 * np.abs(x)) + 0.65 * f) > -0.52) | (abs(x) < 0.24)
)
leaves = x * x + (2 * v - 1) ** 2 + 0.11 * f + 0.05 * fine < 0.82
palm = (abs(x) < np.sin(v * math.pi) ** 0.62 * 0.98) & (
    (np.sin(132 * (v - 0.17 * abs(x)) + 0.26 * f) > -0.74) | (abs(x) < 0.04)
)
layers = []
for mask, shade, rgb in [
    (u >= 0, bark * 0.1, [136, 125, 112]),
    (fir, 0.07 * f + 0.045 * fine, [157, 179, 149]),
    (leaves, 0.09 * f + 0.04 * fine, [176, 190, 160]),
    (palm, 0.05 * f + 0.08 * np.cos(132 * (v - 0.17 * abs(x))), [159, 184, 148]),
]:
    layers.append(np.dstack([(1 + shade[:, :, None]) * rgb, mask * 255]))
atlas = np.vstack([np.hstack(layers[:2]), np.hstack(layers[2:])])
base = k.webp("veg_atlas", atlas)
n = k.webp("veg_atlas_n", k.normal(atlas[:, :, 1] * 0.009))
for p in (base, n):
    k.ship(folder + p.name, p.read_bytes(), 300000)
mat = k.material("canopy", base, True, n)
bark, fir, leaf, palm = [k.rect(i, 2, 2) for i in range(4)]


def card(m, a, b, width, tile, angle):
    span = np.array([-math.sin(angle), math.cos(angle), 0]) * width / 2
    m.face([a - span, a + span, b + span, b - span], tile)


def plant(i, lod):
    m = k.Mesh()
    rng = np.random.default_rng(200 + i)
    low = lod == 1
    if i == 4:
        curve = lambda t: np.array([0.23 * t * t, 0, 0.81 * t])
        steps = 3 if low else 7
        for j in range(steps):
            m.rod(
                curve(j / steps),
                curve((j + 1) / steps),
                0.023 - 0.009 * j / steps,
                bark,
                4 if low else 8,
            )
        for j in range(10 if low else 21):
            a = j * 2.4
            slope = (j % 4) * 0.093
            d = np.array([math.cos(a), math.sin(a), 0]) * (0.47 - slope * 0.52)
            for t in range(2 if low else 4):

                def point(s):
                    return (
                        curve(1)
                        + d * s
                        + np.array([0, 0, s * (0.31 + slope - 0.56 * s)])
                    )

                count = 2 if low else 4
                card(
                    m,
                    point(t / count),
                    point((t + 1) / count),
                    0.155,
                    (
                        palm[0],
                        palm[1] + 0.486 * t / count,
                        palm[2],
                        palm[1] + 0.486 * (t + 1) / count,
                    ),
                    a,
                )
    elif i < 2:
        m.rod((0, 0, 0), (0, 0, 0.99), 0.023, bark, 6, end=0.003)
        tiers = 6 if low else 12
        for j in range(tiers):
            t = j / tiers
            for q in range(5 if low else 10):
                a = q * 2.4 + j * 1.78
                r = (0.24 + 0.085 * i) * (1 - 0.84 * t) * rng.uniform(0.77, 1.12)
                z = 0.26 + 0.73 * t
                root = np.array([0, 0, z + 0.05])
                tip = np.array([math.cos(a) * r, math.sin(a) * r, z - 0.6 * r])
                card(m, root, tip, 1.18 * r, fir, a)
                if not low:
                    side = np.array([-math.sin(a), math.cos(a), 0]) * 0.24 * r
                    card(
                        m,
                        root + side,
                        tip - side - [0, 0, 0.07],
                        0.67 * r,
                        fir,
                        a + 0.46,
                    )
        for a in (0, 1.57):
            card(m, np.array([0, 0, 0.78]), np.array([0, 0, 1]), 0.11, fir, a)
    else:
        tree = i in (2, 3)
        if tree:
            m.rod((0, 0, 0), (0, 0, 0.78), 0.032, bark, 6, end=0.012)
        groups = (5 if low else 12) if tree else (2 if low else 5)
        for j in range(groups):
            a = j * 2.4
            r = (j / groups) ** 0.6 * (0.34 if i == 2 else 0.45 if i == 3 else 0.64)
            z = (0.82 - 0.27 * j / groups) if tree else (0.74 - 0.32 * j / groups)
            p = np.array([math.cos(a) * r, math.sin(a) * r, z])
            m.rod(
                (0, 0, 0.28 if tree else 0),
                p,
                0.017 if tree else 0.026,
                bark,
                3 if low or not tree else 5,
                end=0.006,
            )
            w = 0.37 if tree else 0.29 if i == 5 else 0.68
            for q in range(
                (8 if low else 17) if tree else (5 if low else 10 if i == 5 else 9)
            ):
                theta = q * 2.4 + a
                offset = rng.uniform(-0.34, 0.34) * w
                c = p + np.array(
                    [math.cos(theta) * offset, math.sin(theta) * offset, offset * 0.58]
                )
                d = np.array([math.cos(theta) * 0.25, math.sin(theta) * 0.25, 0.45]) * w
                card(m, c - d, c + d, w, leaf, theta)
    scale = heights[i] / max(p[2] for p in m.v)
    m.v = [(x * scale, y * scale, max(0, z * scale)) for x, y, z in m.v]
    return m.build(names[i] + "_lod" + str(lod), mat, True)


plants = [[plant(i, l) for l in range(2)] for i in range(7)]
imp = k.info["impostors"] = dict(
    file=folder + "impostors.webp",
    cell=256,
    views=8,
    rows={},
    pages={},
    columns_deg=list(range(0, 360, 45)),
)
for page in range(2):
    copies = []
    indices = range(4 * page, min(4 * page + 4, 7))
    widths = {}
    for i in indices:
        ob = plants[i][0]
        widths[i] = (
            max(heights[i], 2 * max(math.hypot(*v.co[:2]) for v in ob.data.vertices))
            * 1.04
        )
        for col in range(8):
            copy = ob.copy()
            bpy.context.collection.objects.link(copy)
            copy.scale = (1 / widths[i],) * 3
            copy.rotation_euler.z = -math.tau * col / 8
            copy.location = (col + 0.5, 0, 3 - i % 4 + 0.02)
            copies.append(copy)
    stem = "impostors" if not page else "impostors_2"
    path = k.out / (stem + ".png")
    k.render(copies, (4, 0, 2), (0, -1, 0), 8, path, height=4, samples=6)
    for obj in copies:
        bpy.data.objects.remove(obj, do_unlink=True)
    image = bpy.data.images.load(str(path))
    sc = bpy.context.scene
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = 86
    path = path.with_suffix(".webp")
    image.save_render(str(path), scene=sc)
    k.ship(folder + path.name, path.read_bytes(), 500000)
    distant = k.material(stem, path, True)
    for i in indices:
        name = names[i]
        imp["rows"][name] = i % 4
        imp["pages"][name] = folder + path.name
        m = k.Mesh()
        w = widths[i]
        for c in (0, 2):
            tile = k.rect(8 * (i % 4) + c, 8, 4)
            card(
                m,
                np.zeros(3),
                np.array([0, 0, 0.98 * w]),
                w,
                (tile[0], tile[1] + 0.0015, tile[2], tile[3]),
                (c - 2) * math.pi / 4,
            )
        obs = plants[i] + [m.build(name + "_lod2", distant, True)]
        lods = [o.name for o in obs]
        file = folder + name + ".glb"
        counts = k.export(file, obs, dict(zip(lods, limits[i])), 900000, True)
        k.info["models"][name] = dict(
            file=file,
            lods=lods,
            tris=[counts[x] for x in lods],
            height_m=heights[i],
            biomes=biomes[i].split(),
            impostor_width_m=round(w, 3),
        )
        k.preview(name, obs[:1])
k.finish()
