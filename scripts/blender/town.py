"""blender -b --factory-startup --python-exit-code 1 -P scripts/blender/town.py"""

import sys

sys.dont_write_bytecode = True
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import math
import numpy as np
import assetkit as k

k.start("town")


def atlas(biome, seed):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:256, 0:256] / 256
    stain = k.noise(256, 256, 4, 30, rng) * 6 * y**3 + k.noise(256, 256, 7, 9, rng) * 4
    tiles = []
    for t in range(16):
        a = np.full(
            (256, 256),
            [
                207,
                206,
                197,
                184,
                205,
                127,
                105,
                193,
                190,
                202,
                165,
                190,
                195,
                194,
                186,
                202,
            ][t],
            float,
        )
        if t in (0, 1, 2, 8, 9):
            n = [3, 3, 6, 0, 0, 0, 0, 0, 4, 2][t]
            u = x * n % 1
            mask = (u > 0.23) & (u < 0.77) & (y > 0.24) & (y < 0.7)
            a[mask] = 51 + 34 * y[mask]
            a[mask & ((abs(u - 0.5) < 0.025) | (abs(y - 0.4) < 0.017))] = 161
            a[(u > 0.17) & (u < 0.83) & (y > 0.7) & (y < 0.755)] = 139
            if t == 1:
                a[(abs(x - 0.5) < 0.1) & (y > 0.21)] = 95
                a[(abs(x - 0.5) < 0.08) & (y > 0.26) & (y < 0.52)] = 51
            a[y > 0.92] = 125
            a[y < 0.1] -= 32
        if t == 3:
            if biome in ["arctic", "airbase"]:
                a += 14 * np.sin(x * math.tau * 30)
            else:
                a[
                    (y * 18 % 1 < 0.14) | ((x * 18 + (y * 18 // 1) * 0.5) % 1 < 0.065)
                ] = 135
                a += 10 * (y * 18 % 1)
        if t == 5:
            a[(x * 10 % 1 < 0.09) | (y < 0.07) | (y > 0.93)] = 190
        if t == 6:
            a += np.sin(y * 120) * 12
        if t == 7:
            a[(abs(x - 0.5) < 0.39) & (y > 0.14)] = 101
            a[(abs(x - 0.5) < 0.37) & (y > 0.17)] = 145 + 8 * np.cos(
                y[(abs(x - 0.5) < 0.37) & (y > 0.17)] * 84
            )
            a[(abs(x - 0.5) < 0.006) & (y > 0.14)] = 62
        if t == 10:
            a[(x * 9 % 1 < 0.12) | (y * 4 % 1 < 0.04)] = 124
        if t == 11:
            a[(y < 0.15) | (y > 0.85)] = 141
        # Window reveals, reflected sky, sill shadows, masonry and worn roof edges.
        grit = k.noise(256, 256, 102, 102, rng)
        mineral = k.noise(256, 256, 42, 47, rng)
        weather = k.noise(256, 256, 9, 100, rng) * y**2
        relief = np.zeros_like(y)
        glass = np.zeros_like(y, dtype=bool)
        steel = t in (5, 6, 7, 10, 11) or t == 3 and biome in ("arctic", "airbase")
        if t in (0, 1, 2, 8, 9):
            glass = mask & (a < 94)
            if t == 1:
                glass |= (abs(x - 0.5) < 0.08) & (y > 0.26) & (y < 0.52)
            frame = (abs(u - 0.5) < 0.315) & (y > 0.205) & (y < 0.738)
            sill = (abs(u - 0.5) < 0.34) & (y > 0.70) & (y < 0.76)
            a[frame & ~mask] -= 19
            a[(abs(u - 0.5) < 0.34) & (y > 0.76) & (y < 0.8)] -= 22
            relief += frame * 0.85 - mask * 1.55 + sill * 1.2
            if biome in ("alpine", "tropical", "arctic"):
                groove = y * 21 % 1 < 0.115
                a[groove & ~frame] -= 26
                relief[~frame] += (y[~frame] * 21 % 1) * 0.66
            if biome == "alpine":
                timber = (abs(u - 0.5) > 0.45) | (y < 0.11)
                a[timber] = 112 + 8 * mineral[timber]
                relief[timber] += 1.1
            if biome == "tropical":
                shutter = (
                    (abs(u - 0.5) > 0.32)
                    & (abs(u - 0.5) < 0.45)
                    & (y > 0.2)
                    & (y < 0.73)
                )
                a[shutter] = 117 + 18 * np.sin(y[shutter] * 150)
                relief[shutter] += 0.86
        if t == 3 and not steel:
            pitch = 18 if biome != "alpine" else 12
            shingle = y * pitch % 1
            col = (x * 18 + 0.5 * np.floor(y * pitch)) % 1
            a = 182 + 13 * shingle + 10 * np.cos(math.tau * col)
            seam = (shingle < 0.095) | (col < 0.065)
            a[seam] -= 48
            relief += shingle * 1.23 + 0.63 * np.cos(math.tau * col) - 0.54 * seam
        if t == 5:
            glass = a < 155
        if t == 7:
            glass = (
                (abs(x - 0.5) < 0.345) & (y > 0.38) & (y < 0.48) & (x * 14 % 1 > 0.15)
            )
            a[glass] = 52
            a[(abs(x - 0.5) < 0.37) & (y > 0.79) & (y < 0.82)] -= 33
        if t == 4 and biome != "desert":
            joints = (y * 20 % 1 < 0.08) | (
                (x * 12 + 0.5 * np.floor(y * 20)) % 1 < 0.05
            )
            a[joints] -= 15
            relief[joints] -= 0.32
        if t == 12:
            # Glazed rooftop strips with perimeter flashing.
            glass = (
                (x > 0.055)
                & (x < 0.945)
                & (y > 0.13)
                & (y < 0.87)
                & (x * 9 % 1 > 0.085)
            )
            a[glass] = 89
        grain = 0.076 if steel else 0.145
        relief += grain * (grit + 0.8 * mineral) + 0.012 * (a - 177)
        rough = (143 if steel else 203) + 13 * mineral + 11 * grit + 11 * weather
        metal = np.full_like(y, 94 if steel else 0)
        ao = 246 + np.minimum(0, relief * 25) + 3 * mineral
        color = (a + stain + 4.7 * grit + 4.5 * mineral + weather * 7)[:, :, None] * [
            0.995,
            1,
            1.01,
        ]
        if glass.any():
            sky = 42 + 63 * y + 18 * np.sin(8 * x + 3 * y) + 12 * np.sin(x * 38 + y * 7)
            color[glass] = sky[glass, None] * [0.68, 0.88, 1.05]
            rough[glass] = 42
            metal[glass] = 85
            relief[glass] = -1.4
        tiles.append(k.surface_tile(color, relief, rough, metal, ao))
    return k.surface_atlas(biome, tiles)


def roof(m, w, d, z, h, eave):
    # Gable infill, overhanging eaves, two roof planes and a ridge cap.
    for sign in (-1, 1):
        y = sign * d / 2
        m.face(
            [(-w * 0.5, y, z), (w * 0.5, y, z), (0, y, z + h)],
            4,
            [(0, 0), (1, 0), (0.5, 1)],
        )
        span = w / 2 + eave
        edge = z - eave * h * 2 / w
        Y = d / 2 + eave
        m.face(
            [
                (span * sign, -Y, edge),
                (span * sign, Y, edge),
                (0, Y, z + h),
                (0, -Y, z + h),
            ],
            3,
        )
        m.box(span * sign, 0, edge - 0.16, 0.16, 2 * Y, 0.2, 6)
    m.box(0, 0, z + h - 0.12, 0.27, d + 2 * eave, 0.2, 11)


def house(b, typ, w, d, floors):
    m = k.Mesh()
    industrial = typ in ["warehouse", "hangar"]
    level = 7 if typ == "hangar" else 5 if industrial else 3.3
    if b == "tropical":
        level *= 0.87
    z = 0
    if b == "arctic":
        for side in (-1, 1):
            for i in (-1, 0, 1):
                m.box(side * w * 0.42, i * d * 0.42, 0, 0.48, 0.48, 1.3, 6)
        z = 1.25
    m.box(0, 0, z, w + 0.3, d + 0.3, 0.32, 11)
    z += 0.32
    for f in range(floors):
        m.box(
            0,
            0,
            z,
            w,
            d,
            level,
            lambda i, f=f: (
                (7 if i % 2 else 10)
                if industrial
                else (2 if not i % 2 and d >= 14 else 1 if i == 3 and f == 0 else 0)
            ),
            4,
        )
        z += level
        m.box(0, 0, z - 0.15, w + 0.24, d + 0.24, 0.19, 11)
        if b == "alpine" and f:
            m.box(0, d / 2 + 0.46, z - level, w * 0.85, 1, 0.75, 10)
    if b == "desert":
        for s in (-1, 1):
            m.box(0, s * (d / 2 - 0.16), z, w, 0.32, 0.74, 4)
            m.box(s * (w / 2 - 0.16), 0, z, 0.32, d, 0.74, 4)
        m.box(w * 0.23, -d * 0.22, z, w * 0.3, d * 0.29, 1.85, 9, 4)
        m.rod((-w * 0.23, 0, z), (-w * 0.23, 0, z + 1.4), 1, 11, 10)
    else:
        h = w * (
            0.15
            if industrial
            else dict(temperate=0.31, tropical=0.19, arctic=0.52, alpine=0.63)[b]
        )
        roof(m, w, d, z, h, 1.45 if b == "tropical" else 0.56)
        if b == "tropical":
            for side in (-1, 1):
                m.box(side * w * 0.47, d / 2 + 0.89, 0, 0.21, 0.21, z, 11)
            m.box(0, d / 2 + 0.64, 0, w, 1.3, 0.29, 4)
        elif not industrial:
            m.box(w * 0.23, -d * 0.24, z, 0.92, 0.79, h + 0.42, 10)
        if industrial:
            for s in (-1, 1):
                for j in range(5):
                    m.box(
                        s * w / 2, d * (j - 2) * 0.24, z - level, 0.45, 0.43, level, 11
                    )
    if industrial:
        if b != "desert":
            for sign in (-1, 1):
                # Follow the roof slope exactly and offset above the tiles.
                m.face(
                    [
                        (sign * w * u, v * d, z + h * (1 - 2 * u) + 0.065)
                        for u, v in (
                            (0.32, -0.42),
                            (0.32, 0.42),
                            (0.19, 0.42),
                            (0.19, -0.42),
                        )
                    ],
                    12,
                )
        m.box(0, d / 2 + 0.25, z - 0.63, w * 0.84, 0.65, 0.22, 6)
        if b != "arctic":
            m.box(-w * 0.41, d / 2 + 0.45, z - level, 1.25, 0.84, 2.12, 6)
            m.box(w * 0.41, d / 2 + 0.45, z - level, 1.25, 0.84, 2.12, 6)
    else:
        floor = 1.57 if b == "arctic" else 0.32
        m.box(0, d / 2 + 0.5, floor + level * 0.79, 2.54, 1.15, 0.15, 6)
        for sign in (-1, 1):
            m.box(sign * 1.05, d / 2 + 0.89, floor, 0.12, 0.12, level * 0.79, 11)
        if b == "arctic":
            for j in range(4):
                m.box(
                    0, d / 2 + 0.35 + j * 0.46, 0, 2.56, 0.51, floor * (4 - j) / 4, 11
                )
        elif b != "tropical":
            m.box(0, d / 2 + 0.49, 0, 2.52, 1.09, 0.34, 11)
        if b not in ("tropical", "desert", "arctic"):
            m.box(w * 0.23, -d * 0.24, z + h + 0.42, 1.12, 0.98, 0.18, 6)
    return m


def tower(b):
    m = k.Mesh()
    if b in ["tropical", "arctic"]:
        for i in (-1, 1):
            for j in (-1, 1):
                m.box(2.2 * i, 2.2 * j, 0, 0.46, 0.46, 11, 6)
                m.rod((2.2 * i, 2.2 * j, 0.5), (-2.2 * i, 2.2 * j, 9), 0.14, 6, 4)
        for z, r, h, t, end in [
            (9, 2.6, 2, 6, 3.8),
            (11, 3.8, 5, 11, 3.8),
            (16, 4, 1.8, 3, 0.18),
        ]:
            m.rod((0, 0, z), (0, 0, z + h), r, t, 12, end)
    elif b == "desert":
        for z, r, h, t, end in [
            (0, 3, 13, 4, 2.1),
            (13, 2.9, 1, 11, 2.9),
            (14, 1.9, 4, 5, 1.9),
            (18, 2.1, 2, 3, 0.18),
        ]:
            m.rod((0, 0, z), (0, 0, z + h), r, t, 12, end)
    else:
        m.box(0, 0, 0, 6, 6, 11, 4)
        m.box(0, 0, 11, 6.4, 6.4, 4, 9)
        m.box(0, 0, 15, 7, 7, 9, 3, 3, 0.035)
        m.rod((0, 0, 24), (0, 0, 26), 0.14, 6)
    return m


def airbase():
    m = k.Mesh()
    m.box(0, 0, 0, 30, 36, 4, lambda i: 7 if i % 2 else 10, 4)
    angles = np.linspace(0, math.pi, 17)
    arc = [(15 * math.cos(a), 4 + 7 * math.sin(a)) for a in angles]
    for (x, z), (u, h) in zip(arc, arc[1:]):
        m.face([(x, -18, z), (x, 18, z), (u, 18, h), (u, -18, h)], 10)
        for y in (-18, 18):
            m.face([(x, y, z), (u, y, h), (0, y, 4)], 6)
    for y in (-18, 18):
        m.box(0, y, 0, 22, 0.2, 8, 7)
    yield "shelter", m
    m = k.Mesh()
    for z, r, h, t, e in [
        (0, 5, 3, 0, 5),
        (3, 3, 14, 4, 2.7),
        (17, 3, 2, 6, 5.7),
        (19, 5.7, 0.6, 11, 5.7),
        (19.6, 4.6, 3, 5, 5.5),
        (22.6, 5.9, 0.7, 4, 5.9),
        (23.3, 0.17, 5, 6, 0.1),
    ]:
        m.rod((0, 0, z), (0, 0, z + h), r, t, 10, e)
    for a in np.linspace(0, math.tau, 10, endpoint=False):
        x, y = 5.52 * math.cos(a), 5.52 * math.sin(a)
        m.rod((x, y, 19.6), (x, y, 20.53), 0.066, 6, 4)
        m.rod(
            (x, y, 20.5),
            (
                5.52 * math.cos(a + 0.2 * math.pi),
                5.52 * math.sin(a + 0.2 * math.pi),
                20.5,
            ),
            0.049,
            6,
            4,
        )
    m.box(0, 0, 23.3, 4, 3, 1.05, 10)
    yield "control_tower", m
    m = k.Mesh()
    m.rod((0, 0, 0), (0, 0, 10), 8, 11, 32, cap=4)
    for z in (1, 5, 9.8):
        m.rod((0, 0, z), (0, 0, z + 0.2), 8.14, 6, 24)
    m.rod((0, 0, 10), (0, 0, 10.8), 7.94, 4, 24, 1)
    yield "fuel_tank", m
    m = k.Mesh()
    m.rod((0, 0, 0), (0, 0, 6), 5, 10, 16)
    for a, b in zip(np.linspace(-0.72, 1.55, 12), np.linspace(-0.72, 1.55, 12)[1:]):
        for i in range(20):
            m.face(
                [
                    (
                        6 * math.cos(t) * math.cos(j * math.pi / 10),
                        6 * math.cos(t) * math.sin(j * math.pi / 10),
                        10 + 6 * math.sin(t),
                    )
                    for j, t in [(i, a), (i + 1, a), (i + 1, b), (i, b)]
                ],
                4,
            )
    yield "radar_dome", m


for seed, b in enumerate(
    ["temperate", "tropical", "alpine", "desert", "arctic", "airbase"]
):
    mat = atlas(b, seed)
    kit = (
        dict(airbase())
        if b == "airbase"
        else {
            typ: house(b, typ, w, d, f)
            for typ, w, d, f in [
                ("small_house", 8, 10, 1),
                ("long_house", 9, 19, 1),
                ("block", 14, 18, 3),
                ("warehouse", 16, 27, 1),
                ("hangar", 26, 34, 1),
            ]
        }
    )
    if b != "airbase":
        kit["tower"] = tower(b)
    obs = [mesh.build(b + "_" + typ, mat) for typ, mesh in kit.items()]
    file = "models/town/" + b + ".glb"
    counts = k.export(
        file, obs, {ob.name: 600 if b == "airbase" else 300 for ob in obs}, 820000
    )
    for ob in obs:
        k.preview(ob.name, [ob])
        k.info["models"][ob.name] = dict(
            file=file,
            nodes=[ob.name],
            tris=[counts[ob.name]],
            size_m=[round(ob.dimensions[i], 3) for i in (1, 0, 2)],
        )
k.finish()
