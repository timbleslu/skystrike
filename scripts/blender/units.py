"""blender -b --factory-startup --python-exit-code 1 -P scripts/blender/units.py"""

import sys

sys.dont_write_bytecode = True
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import math
import numpy as np
import bpy
import assetkit as k

k.start("units")
spec = {
    "sam_launcher": (10, 4, 4),
    "aaa_gun": (7, 3.5, 3.5),
    "radar_site": (8, 8, 10),
    "truck": (8, 2.5, 3),
    "truck_friendly": (8, 2.5, 3),
    "transport": (12, 3, 3.5),
    "ship_frigate": (120, 15, 35),
    "ship_cargo": (150, 22, 30),
    "outpost": (40, 40, 12),
}


def paint():
    rng = np.random.default_rng(4)
    palette = [
        (139, 150, 140),
        (68, 77, 80),
        (51, 55, 56),
        (66, 90, 104),
        (199, 204, 203),
        (121, 132, 142),
        (153, 160, 168),
        (166, 158, 129),
        (94, 103, 102),
        (166, 178, 182),
        (166, 98, 77),
        (83, 126, 147),
        (186, 159, 98),
        (133, 136, 113),
        (216, 211, 174),
        (49, 52, 57),
    ]
    y, x = np.mgrid[0:256, 0:256] / 256
    tiles = []
    for i, rgb in enumerate(palette):
        a = k.noise(256, 256, 4, 6, rng) * 4 + k.noise(256, 256, 6, 42, rng) * y * 5
        a[(x < 0.026) | (y < 0.025) | (x > 0.975) | (y > 0.97)] -= 21
        if i == 3:
            a += y * 29
            a[(x * 3 % 1 < 0.06) | (y > 0.87) | (y < 0.09)] = 51
        if i in (0, 4, 5, 6, 7, 9, 13):
            a[(x * 4 % 1 < 0.015) | (abs(y - 0.78) < 0.008)] -= 29
            a[((x * 16 % 1 - 0.5) ** 2 + (y * 3 % 1 - 0.5) ** 2) < 0.004] -= 40
        if i in (10, 11, 12):
            a += np.sin(x * math.tau * 17) * 16
        if i == 2:
            a += np.sin(54 * x + 4 * abs(y - 0.5)) * 7
        if i == 8:
            a[y * 13 % 1 < 0.53] -= 45
        if i == 15:
            r = np.hypot(x - 0.5, y - 0.5)
            a[r < 0.36] += 48
            a[r < 0.19] += 32
        # Recesses, rain marks, material response and exposed metal on worn seams.
        fine = k.noise(256, 256, 130, 130, rng)
        pit = k.noise(256, 256, 53, 51, rng)
        streak = k.noise(256, 256, 7, 102, rng)
        edge = np.minimum.reduce([x, y, 1 - x, 1 - y])
        relief = 0.10 * fine + 0.12 * pit + 0.017 * a
        color = (a + 4 * fine + 3 * pit + 6 * streak * y**2)[:, :, None] + rgb
        rough = 155 + 12 * fine + 16 * pit + 12 * streak
        metal = np.full_like(x, 62)
        if i in (0, 1, 4, 5, 6, 9):
            gap = (abs(x - 0.5) < 0.008) | (abs(y - 0.77) < 0.009) | (edge < 0.032)
            bolt = (x * 9 % 1 - 0.5) ** 2 + (y * 4 % 1 - 0.5) ** 2 < 0.007
            scrape = (edge < 0.046) & (pit + 0.32 * fine > 0.48)
            color[gap] *= 0.58
            color[bolt] += 35
            color[scrape] = [181, 175, 163]
            relief += 1.08 * bolt - 0.88 * gap
            metal[scrape | bolt] = 197
            rough[scrape | bolt] = 94
            if i == 5:
                color[y > 0.86] *= [0.76, 0.63, 0.6]
                color[(y > 0.79) & (y < 0.84)] *= 0.41
        if i == 3:
            glass = (x * 3 % 1 > 0.071) & (y > 0.102) & (y < 0.856) & (x < 0.97)
            reflection = 35 + 73 * (1 - y) + 16 * np.sin(9 * x + 11 * y) + 6 * pit
            reflection += 38 * ((x + 0.24 * y) % 1 < 0.105)
            color[glass] = reflection[glass, None] * [0.55, 0.83, 1.12]
            relief[glass] = -1
            rough[glass] = 39
            metal[glass] = 105
        if i in (10, 11, 12):
            relief += 1.24 * np.sin(x * math.tau * 17)
            patch = (x > 0.065) & (x < 0.26) & (y > 0.12) & (y < 0.23)
            color[patch] = [214, 212, 191]
            color[patch & (x * 53 % 1 < 0.46) & (y < 0.18)] *= 0.37
            color[(y > 0.895) | (y < 0.1)] *= 0.68
        if i in (2, 15):
            metal[:] = 3
            rough += 49
            if i == 2:
                teeth = (x + 0.39 * abs(y - 0.5)) % 1 < 0.48
                relief += 1.28 * teeth
                color[~teeth] *= 0.59
            else:
                rim = (r > 0.27) & (r < 0.33)
                color[rim] = [138, 140, 130]
                metal[rim] = 125
                relief += np.sin(83 * r) * 0.44
        if i == 8:
            relief += 1.45 * np.cos(13 * math.tau * y)
            metal[:] = 122
        if i in (13, 7):
            rough += 48
            metal[:] = 0
            folds = np.cos(x * 32 + np.sin(y * 7) + pit * 0.19)
            relief += 1.05 * folds
            color += folds[:, :, None] * 12
        if i == 14:
            rough[:] = 55
            color[edge < 0.11] *= 0.4
            relief += 0.25 * np.sin(125 * x)
        ao = 245 + np.minimum(0, relief * 32) + fine * 3
        tiles.append(k.surface_tile(color, relief, rough, metal, ao))
    return k.surface_atlas("field", tiles)


mat = paint()


def land(name, low, parts, markers):
    m = parts[name][0]
    sam = name == "sam_launcher"
    aaa = name == "aaa_gun"
    escort = name == "transport"
    friend = name == "truck_friendly"
    length, w, _ = spec[name]
    tile = 4 if friend else 0
    m.box(0, 0, 0.62, w * 0.86, length, 0.51, 1)
    for side in (-1, 1):
        for j in [-0.36, -0.15, 0.16, 0.36] if escort or sam else [-0.36, -0.12, 0.31]:
            x = side * (w / 2 - 0.24)
            y = j * length
            m.rod(
                (x - 0.24, y, 0.6), (x + 0.24, y, 0.6), 0.6, 2, 6 if low else 14, cap=15
            )
            if not low:
                m.rod((x, y, 0.6), (x + 0.255 * side, y, 0.6), 0.29, tile, 10, cap=8)
        if not low:
            m.box(side * w * 0.445, 0, 1.22, w * 0.11, length * 0.97, 0.12, tile)
            m.box(side * w * 0.44, 0, 0.76, 0.22, 1.1, 0.41, 8)
            m.box(side * w * 0.31, length * 0.5, 0.91, 0.36, 0.06, 0.21, 14)
    if not low:
        for s in (-1, 1):
            # Wheel arches and bumper guards break up the slab sides.
            for axle in (
                [-0.36, -0.15, 0.16, 0.36] if escort or sam else [-0.36, -0.12, 0.31]
            ):
                m.box(s * (w / 2 - 0.24), axle * length, 1.23, 0.55, 1.44, 0.12, 1)
                m.box(
                    s * (w / 2 - 0.24), axle * length - 0.69, 0.47, 0.46, 0.08, 0.78, 2
                )
            m.box(s * w * 0.365, length / 2, 0.64, 0.15, 0.17, 0.59, 1)
    if aaa or sam:
        m.box(0, 0, 1.12, w * 0.89, length * 0.93, 0.76, tile, top=0.83)
        m.rod((0, 0, 1.88), (0, 0, 2.11), 1.16, 1, 8)
        t = k.Mesh()
        parts["turret"] = (t, (0, 0, 2.11), name)
        t.box(0, 0, 0, 2.51, 2.68, 0.81, tile, top=0.77)
        if sam:
            for j in range(4):
                x = (j - 1.5) * 0.84
                t.rod(
                    (x, -2.65, 0.67), (x, 2.45, 1.52), 0.405, 9, 6 if low else 16, cap=1
                )
                markers["tube_" + str(j)] = ((x, 2.45, 1.52), "turret")
                if not low:
                    for y in (-2.0, 1.75):
                        z = 0.67 + (y + 2.65) / 6
                        t.rod((x, y, z), (x, y + 0.19, z + 0.032), 0.43, 1, 12)
        else:
            b = k.Mesh()
            parts["barrels"] = (b, (0, 0.42, 0.81), "turret")
            for s in (-1, 1):
                t.box(0.88 * s, 0, 0.44, 0.36, 1.32, 0.8, 9)
                b.rod((s * 0.48, 0, 0), (s * 0.48, 2.88, 0), 0.115, 1, 6 if low else 12)
                if not low:
                    b.rod((s * 0.48, 0, 0), (s * 0.48, 1.12, 0), 0.22, 6, 12)
            b.box(0, 0, -0.35, 1.4, 1.3, 0.7, tile)
            markers["muzzle"] = ((0, 2.88, 0), "barrels")
        if not low:
            m.box(0, length * 0.37, 1.79, 1.67, 0.98, 0.41, 3, 0, 0.84)
            m.box(0, -length * 0.38, 1.83, 1.8, 1.25, 0.12, 8)
    elif escort:
        m.box(0, 0, 1.13, 3, 11.76, 0.83, 0)
        m.box(0, 0, 1.96, 3, 11.76, 1.05, 0, 6, 0.78)
        m.box(0, 4.95, 2.23, 2.42, 1.23, 0.66, 3, 0, 0.88)
        m.rod((0, 1, 3), (0, 1, 3.44), 0.82, 1, 10)
        if not low:
            for s in (-1, 1):
                for j in range(5):
                    m.box(1.49 * s, j * 1.92 - 4, 1.5, 0.2, 1.76, 0.65, 9)
                    m.box(1.31 * s, j * 1.92 - 4, 2.48, 0.14, 1.13, 0.31, 3)
            for j in (-4, -2):
                m.box(0, j, 3, 1.8, 1.3, 0.14, 8)
    else:
        y = 2.91 if friend else 1.91
        m.box(0, y, 1.13, 2.4, 2.07, 0.82, tile)
        m.box(0, y, 1.95, 2.36, 2.04, 0.86, 3, tile, 0.98 if friend else 0.82)
        m.box(0, y, 2.81, 2.37, 2.06, 0.13, tile)
        if not friend:
            m.box(0, 3.42, 1.12, 2, 1.15, 0.71, 0)
        m.box(0, 3.99, 1.11, 1.55, 0.07, 0.61, 8)
        d = 5.57 if friend else 4.62
        m.box(
            0, -4 + d / 2, 1.16, 2.42, d, 1.84 if friend else 1.17, 4 if friend else 13
        )
        if not friend:
            m.box(0, -4 + d / 2, 2.33, 2.42, d, 0.67, 13, 13, 0.75)
        if not low:
            m.box(0, y + 0.68, 2.93, 2.33, 0.65, 0.085, 1)
            m.box(0, 4, 0.71, 2.44, 0.17, 0.2, 1)
            for s in (-1, 1):
                m.box(s * 0.98, 4, 1.43, 0.35, 0.09, 0.26, 14)
                m.box(s * 0.93, -4.02, 0.99, 0.3, 0.08, 0.24, 10)
                m.box(s * 1.18, y - 0.04, 1.12, 0.09, 1.42, 0.79, tile)
                m.box(s * 1.215, y - 0.45, 1.76, 0.07, 0.31, 0.065, 1)
                m.box(s * 1.13, y, 0.75, 0.33, 1.03, 0.1, 8)
                m.rod((s * 0.91, y - 0.94, 1.05), (s * 0.91, y - 0.94, 3.04), 0.105, 1)
                m.box(s * 1.22, y + 0.6, 2.29, 0.09, 0.36, 0.33, 1)
                for j in range(6):
                    m.box(
                        s * 1.21,
                        -3.85 + j * (d - 0.32) / 5,
                        1.25,
                        0.08,
                        0.11,
                        1.59 if friend else 1.1,
                        9 if friend else 1,
                    )


def site(m, low, parts):
    m.box(0, 0, 0, 8, 8, 0.65, 6)
    m.box(0, 0, 0.65, 6.5, 5.5, 2.8, 8, 9)
    m.rod((0, 0, 3.45), (0, 0, 6), 1, 5, 10)
    dish = k.Mesh()
    parts["dish"] = (dish, (0, 0, 6), "radar_site")
    dish.box(0, 0, -0.3, 2.5, 1.4, 1.7, 1)
    n = 10 if low else 24
    for j in range(n):

        def point(i, r):
            a = i * math.tau / n
            return (
                3.84 * math.cos(a) * r,
                0.9 * r * r - 0.24 * math.sin(a) * r,
                1.6 + 2.66 * math.sin(a) * r,
            )

        dish.face([point(j, 0.5), point(j + 1, 0.5), point(j + 1, 1), point(j, 1)], 4)
        dish.face([(0, 0, 1.6), point(j, 0.5), point(j + 1, 0.5)], 9)
        if not low:
            dish.rod(point(j, 0), point(j, 1), 0.054, 5, 5)
    dish.rod((0, 0, 1.6), (0, 2.4, 1.6), 0.145, 1)
    if not low:
        for x in (-3, 3):
            m.box(x, -3, 0.65, 1, 1, 2, 6)
        dish.box(0, 2.4, 1.36, 0.63, 0.54, 0.55, 6)


def ship(name, m, low, markers):
    cargo = name == "ship_cargo"
    w = 11 if cargo else 7.5
    d = 75 if cargo else 60
    deck = 10 if cargo else 7
    ring = [
        (-0.8, -1),
        (0.8, -1),
        (1, -0.86),
        (1, 0.59),
        (0.78, 0.79),
        (0, 1),
        (-0.78, 0.79),
        (-1, 0.59),
        (-1, -0.86),
    ]
    m.loft(
        [
            [(x * w * r, y * d * r, z) for x, y in ring]
            for z, r in [(0, 0.84), (2, 0.96), (deck, 1)]
        ],
        5,
        9,
    )
    y = -54 if cargo else 5
    m.box(0, y, deck, w * 1.56, 16, 10, 4 if cargo else 6, 9, 0.82)
    m.box(0, y, deck + 10, w * 1.61, 11, 2.6, 3, 9, 1.07)
    m.box(0, y, deck + 12.6, w * 1.79, 12, 0.8, 4)
    m.rod((0, y, deck + 13), (0, y, 30 if cargo else 35), 0.78, 1, 8, 0.3)
    if not low:
        for sign in (-1, 1):
            for j in range(9):
                m.box(
                    sign * w * 0.98, d * (j * 0.161 - 0.79), deck, 0.16, 0.18, 1.52, 6
                )
            m.box(sign * w * 0.98, -d * 0.15, deck + 1.48, 0.13, d * 1.31, 0.12, 4)
            m.box(sign * w * 0.78, y, deck + 8.9, 1.75, 14, 0.61, 4)
            m.box(sign * w * 0.67, y - 3, deck + 5, 2.82, 7, 2.1, 10, 10, 0.68)
            m.box(sign * w * 0.58, y, deck + 13.4, 1.35, 1.7, 1.36, 9)
            for j in range(5):
                m.box(
                    sign * w * 0.705, y - 5 + j * 2.47, deck + 6.6, 0.43, 1.76, 0.99, 3
                )
        m.rod((0, d * 0.84, deck), (0, d * 0.84, deck + 6), 0.22, 1, 6)
        m.box(0, d * 0.84, deck + 4, 3.1, 0.22, 0.17, 9)
    if cargo:
        for j in range(7):
            for q in range(4):
                m.box(
                    (q - 1.5) * 4.45,
                    j * 13.25 - 37,
                    deck,
                    4.21,
                    12.91,
                    5 + 2 * ((j + q) % 3),
                    10 + (j * 7 + q) % 3,
                )
        if not low:
            for j in range(7):
                for q in range(4):
                    m.box(
                        (q - 1.5) * 4.45,
                        j * 13.25 - 37,
                        deck + 2.42,
                        4.29,
                        12.98,
                        0.13,
                        1,
                    )
            for j in (-22, 17, 43):
                for s in (-1, 1):
                    m.box(s * 9.55, j, deck, 0.89, 1.2, 13, 12)
                m.box(0, j, deck + 13, 20, 1, 1, 12)
    else:
        m.box(0, -17, deck, 11, 22, 7, 6, 9, 0.73)
        for j in (-22, -14):
            m.box(0, j, 14, 5.1, 4, 7, 5, 1, 0.77)
        for j in (23, 27, 31):
            m.box(0, j, deck, 7, 3, 2, 8)
        m.rod((0, 40, deck), (0, 40, 10), 3.4, 6, 8, 2.1)
        for j in (24, 29, 32):
            m.box(0, y, j, 8, 1, 0.55, 9)
        for j, p in enumerate([(0, 25, 9), (0, -14, 21), (0, 40, 10)]):
            markers[["sam_0", "sam_1", "ciws_0"][j]] = (p, name)
        if not low:
            for s in (-1, 1):
                for j in range(11):
                    m.box(s * 7.47, j * 7 - 40, 4, 0.13, 1.7, 0.81, 1)
                for j in (-22, -12):
                    m.rod((s * 4.8, j, 14), (s * 4.8, j, 17), 1, 4, 12)
    if not low:
        for s in (-1, 1):
            m.box(s * w * 0.98, -d * 0.11, deck, 0.19, 1.4 * d, 0.58, 4)
            m.box(4 * s, y, deck + 13, 0.24, 0.24, 5, 1)


def outpost(m, low):
    for s in (-1, 1):
        m.box(19.35 * s, 0, 0, 1.3, 40, 1.6, 7)
        m.box(11 * s, 19.35, 0, 16, 1.3, 1.6, 7)
        m.box(9 * s, -6, 0, 9, 13, 4, 13)
        m.box(9 * s, -6, 4, 10, 14, 1.6, 7, 7, 0.66)
        m.box(9 * s, 0.51, 0, 2.5, 0.13, 3, 8)
        if not low:
            for j in range(15):
                m.box(19.35 * s, j * 2.6 - 18, 1.61, 1.43, 2.49, 0.54, 7, 7, 0.83)
                m.box(j * 2.6 - 18, -19.35, 1.61, 2.49, 1.41, 0.54, 7, 7, 0.83)
            for j in range(6):
                m.box((4.6 + j * 2.6) * s, 19.35, 1.61, 2.49, 1.41, 0.54, 7, 7, 0.83)
    if not low:
        for s in (-1, 1):
            for j in range(4):
                m.box(s * (5 + j * 2.6), -6, 5.21, 0.18, 13, 0.11, 1)
            for j in (-1, 1):
                m.box(9 * s + 2.9 * j, 0.61, 1.47, 1.85, 0.12, 1.19, 3)
            m.box(9 * s, 1.24, 3.31, 4, 1.63, 0.19, 9)
            m.box(9 * s, -6, 5.55, 1.7, 2.1, 0.45, 8)
    m.box(0, -19.35, 0, 40, 1.3, 1.62, 7)
    m.box(10, 9, 0, 9, 6, 2.7, 0, 0, 0.72)
    m.rod((-9, 8, 0), (-9, 8, 12), 0.72, 1, 6, 0.11)
    for z in (8, 10):
        m.box(-9, 8, z, 4, 0.29, 0.41, 9)
    if not low:
        for j in range(6):
            m.box(-14 + 1.8 * j, 13, 0, 1.63, 2, 1.9, 10 + j % 3)
        for i in (-1, 1):
            m.rod((-9, 8, 10), (-9 + i * 4, 6, 0), 0.05, 1, 4)


def make(name, size, lod):
    parts = {name: (k.Mesh(), (0, 0, 0), None)}
    m = parts[name][0]
    markers = {}
    if name.startswith("ship"):
        ship(name, m, lod, markers)
    elif name == "radar_site":
        site(m, lod, parts)
    elif name == "outpost":
        outpost(m, lod)
    else:
        land(name, lod, parts, markers)
    offsets = {}
    for label, (_, pos, parent) in parts.items():
        offsets[label] = np.array(pos) + offsets.get(parent, 0)
    pts = np.vstack(
        [np.array(mesh.v) + offsets[label] for label, (mesh, _, _) in parts.items()]
    )
    scale = np.array(size)[[1, 0, 2]] / np.ptp(pts, axis=0)
    center = (pts.min(0) + pts.max(0)) / 2
    center[2] = pts[:, 2].min()
    objects = {}
    for label, (mesh, pos, parent) in parts.items():
        mesh.v = [(np.array(p) - (center if not parent else 0)) * scale for p in mesh.v]
        node = label if parent and not lod else label + "_lod" + str(lod)
        ob = objects[label] = mesh.build(node, mat)
        if parent:
            ob.parent = objects[parent]
            ob.location = np.array(pos) * scale
    if not lod:
        for label, (pos, parent) in markers.items():
            ob = objects[label] = bpy.data.objects.new(label, None)
            bpy.context.collection.objects.link(ob)
            ob.parent = objects[parent]
            ob.location = (np.array(pos) - (center if parent == name else 0)) * scale
    return list(objects.values())


for name, size in spec.items():
    lods = [make(name, size, i) for i in (0, 1)]
    objects = sum(lods, [])
    limits = {}
    for level, budget in zip(lods, [2500, 500]):
        for ob in level:
            if ob.type == "MESH":
                limits[ob.name] = sum(len(f.vertices) - 2 for f in ob.data.polygons)
        assert sum(limits.get(ob.name, 0) for ob in level) <= budget, (name, limits)
    file = "models/units/" + name + ".glb"
    counts = k.export(file, objects, limits, 750000)
    k.info["models"][name] = dict(
        file=file,
        lods=[level[0].name for level in lods],
        nodes=[o.name for level in lods for o in level[1:] if o.type == "MESH"],
        empties=[o.name for o in objects if o.type == "EMPTY"],
        size_m=size,
        tris=[sum(counts.get(o.name, 0) for o in level) for level in lods],
    )
    k.preview(name, lods[0])
    for ob in objects:
        bpy.data.objects.remove(ob, do_unlink=True)
k.finish()
