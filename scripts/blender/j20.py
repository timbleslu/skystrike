"""Original J-20 for the Skystrike hangar. Blender +Y points forward."""

import math
from pathlib import Path
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common

TAU = math.tau
# Y station, half breadth at the chine, crown and belly heights above/below datum.
BODY = [
    (-9.20, 0.20, 0.16, 0.19),
    (-8.85, 0.82, 0.32, 0.39),
    (-8.1, 1.69, 0.52, 0.59),
    (-6.4, 1.96, 0.68, 0.70),
    (-3.5, 2.04, 0.76, 0.80),
    (-0.5, 1.93, 0.85, 0.83),
    (2.8, 1.59, 0.90, 0.83),
    (4.55, 1.24, 0.84, 0.78),
    (6.25, 1.10, 0.71, 0.65),
    (7.55, 0.91, 0.55, 0.52),
    (8.45, 0.72, 0.40, 0.41),
    (9.40, 0.43, 0.23, 0.26),
    (10.48, 0.012, 0.009, 0.008),
]


def section(y):
    table = np.asarray(BODY)
    return [np.interp(y, table[:, 0], table[:, i]) for i in (1, 2, 3)]


def chined(y, t):
    w, top, bottom = section(y)
    sn, cs = math.sin(t), math.cos(t)
    # A broad upper shoulder meets the flatter belly at a continuous chine.
    return (w * cs, y, (top if sn >= 0 else -bottom) * abs(sn) ** 1.65)


def centrebody(with_radome=False):
    angles = 48
    ys = np.linspace(-9.2, 8.45, 43)
    if with_radome:
        ys = np.r_[ys, np.linspace(8.45, 10.48, 10)[1:]]
    rows = [[chined(y, j * TAU / angles) for j in range(angles)] for y in ys]

    def zone(i, j):
        if ys[i] >= 8.45:
            return "radome"
        return "hull" if j < angles // 2 else "hull_lower"

    return common.rings("Chined centrebody", rows, zone, ("hull", zone(len(ys) - 2, 0)))


def pod(name, stations, x, zones, across=32, steps=3):
    """Closed longitudinal loft. Stations give y, radius X/Z, and Z offset."""
    keys = np.asarray(stations)
    ys = np.concatenate(
        [np.linspace(a, b, steps, endpoint=False) for a, b in zip(keys[:-1, 0], keys[1:, 0])]
        + [keys[-1:, 0]]
    )
    # Monotone cubic interpolation softens the canopy without overshooting its stations.
    slopes = np.diff(keys[:, 1:], axis=0) / np.diff(keys[:, 0])[:, None]
    tangent = np.zeros_like(keys[:, 1:])
    tangent[0], tangent[-1] = slopes[0], slopes[-1]
    for i, (a, b) in enumerate(zip(slopes, slopes[1:]), 1):
        np.divide(2 * a * b, a + b, out=tangent[i], where=a * b > 0)
    rows = []
    for y in ys:
        i = min(len(keys) - 2, np.searchsorted(keys[1:, 0], y))
        interval = keys[i + 1, 0] - keys[i, 0]
        t = (y - keys[i, 0]) / interval
        w, h, z = (
            (1 + 2 * t) * (1 - t) ** 2 * keys[i, 1:]
            + t * (1 - t) ** 2 * interval * tangent[i]
            + t * t * (3 - 2 * t) * keys[i + 1, 1:]
            + t * t * (t - 1) * interval * tangent[i + 1]
        )
        rows.append(
            [
                (x + w * math.cos(j * TAU / across), y, z + h * math.sin(j * TAU / across))
                for j in range(across)
            ]
        )

    def paint(i, j):
        return zones(ys[i], (j + 0.5) * TAU / across) if callable(zones) else zones

    return common.rings(name, rows, paint, (paint(0, 0), paint(len(ys) - 2, 0)))


def fuselage():
    centrebody()
    for side in (-1, 1):
        pod(
            "Engine fairing " + str(side),
            [
                (-9.33, 0.69, 0.64, -0.06),
                (-8.9, 0.77, 0.70, -0.055),
                (-7.3, 0.87, 0.74, -0.045),
                (-5.1, 0.93, 0.76, -0.02),
                (-2.4, 0.90, 0.69, 0.005),
                (0.7, 0.62, 0.53, 0.08),
                (2.9, 0.15, 0.23, 0.09),
            ],
            side * 0.91,
            lambda y, t: "hull" if t < math.pi else "hull_lower",
            32,
            3,
        )


def cockpit():
    # Extend the original shell through the radome so there is no coincident cap.
    previous = bpy.data.objects["Chined centrebody"]
    old_mesh = previous.data
    bpy.data.objects.remove(previous, do_unlink=True)
    bpy.data.meshes.remove(old_mesh)
    centrebody(with_radome=True)
    pod(
        "Turtledeck",
        [
            (0.2, 0.12, 0.09, 0.68),
            (2.8, 0.56, 0.32, 0.73),
            (4.6, 0.69, 0.43, 0.78),
            (5.5, 0.66, 0.39, 0.80),
            (6.8, 0.50, 0.27, 0.69),
            (7.7, 0.12, 0.12, 0.55),
        ],
        0,
        "hull",
        32,
        4,
    )
    pod(
        "Framed canopy",
        [
            (4.55, 0.10, 0.12, 0.97),
            (4.95, 0.44, 0.34, 0.99),
            (5.65, 0.62, 0.52, 0.96),
            (6.25, 0.61, 0.56, 0.91),
            (6.95, 0.49, 0.45, 0.80),
            (7.55, 0.30, 0.27, 0.66),
            (7.95, 0.025, 0.045, 0.53),
        ],
        0,
        lambda y, t: "panel" if math.sin(t) < 0.12 or 6.92 < y < 7.03 else "canopy",
        40,
        6,
    )


def foil(name, side, stations, vertical=False, control=True):
    """Spanwise sections: extent, leading Y, trailing Y, datum, half-thickness."""
    keys = np.asarray(stations)
    samples = np.unique(np.r_[np.linspace(keys[0, 0], keys[-1, 0], 13), keys[:, 0]])
    rows = []
    segments = 20
    for s in samples:
        lead, trail, datum, thick = [np.interp(s, keys[:, 0], keys[:, i]) for i in range(1, 5)]
        row = []
        for j in range(segments):
            a = j * TAU / segments
            chord = (1 - math.cos(a)) * 0.5
            y = lead + (trail - lead) * chord
            camber = thick * math.sin(a) * (1.16 - 0.48 * chord)
            row.append(
                (side * (datum + camber), y, s) if vertical else (side * s, y, datum + camber)
            )
        rows.append(row)

    def zone(i, j):
        span = (samples[i] + samples[i + 1]) * 0.5
        chord = (1 - math.cos((j + 0.5) * TAU / segments)) * 0.5
        if span > keys[-1, 0] - 0.12:
            return "accent"
        if control and chord > 0.78:
            return "panel"
        return "hull" if vertical or j < segments // 2 else "hull_lower"

    return common.rings(name, rows, zone, ("hull", "accent"))


def wings():
    for side in (-1, 1):
        foil(
            "Mainplane " + str(side),
            side,
            [
                (1.15, 2.4, -8.45, 0.0, 0.36),
                (2.22, 0.94, -8.15, 0.025, 0.27),
                (6.72, -5.65, -7.42, -0.02, 0.088),
                (6.85, -5.86, -7.34, -0.025, 0.050),
            ],
        )
        foil(
            "Canard " + str(side),
            side,
            [
                (1.05, 4.95, 1.17, 0.24, 0.14),
                (1.72, 4.43, 1.13, 0.27, 0.13),
                (3.66, 2.66, 1.62, 0.53, 0.060),
                (3.77, 2.51, 1.64, 0.54, 0.034),
            ],
            control=False,
        )


def empennage():
    for side in (-1, 1):
        pod(
            "Fin boom " + str(side),
            [
                (-10.12, 0.025, 0.024, 0.01),
                (-9.65, 0.28, 0.15, 0.04),
                (-8.35, 0.43, 0.32, 0.12),
                (-7.15, 0.41, 0.35, 0.15),
                (-5.90, 0.31, 0.27, 0.15),
                (-4.1, 0.025, 0.04, 0.14),
            ],
            side * 1.65,
            "hull",
            24,
            3,
        )
        foil(
            "All-moving fin " + str(side),
            side,
            [
                (0.15, -6.12, -9.15, 1.64, 0.20),
                (0.49, -6.22, -9.30, 1.77, 0.18),
                (2.75, -7.80, -9.03, 2.67, 0.08),
                (2.88, -7.92, -8.97, 2.73, 0.042),
            ],
            True,
        )
        foil(
            "Ventral fin " + str(side),
            side,
            [
                (-1.13, -8.34, -9.44, 2.07, 0.045),
                (-0.99, -8.14, -9.42, 2.02, 0.064),
                (0.02, -7.20, -9.54, 1.64, 0.14),
            ],
            True,
            False,
        )


def exhausts():
    for side in (-1, 1):
        # Section travels aft on the outside, returns forward down the exhaust bore.
        rings = [
            (-9.13, 0.68),
            (-9.28, 0.721),
            (-9.41, 0.713),
            (-9.51, 0.72),
            (-10.14, 0.63),
            (-10.24, 0.61),
            (-10.24, 0.55),
            (-10.1, 0.53),
            (-9.83, 0.47),
            (-9.75, 0.32),
        ]
        rows = []
        for i, (y, r) in enumerate(rings):
            row = []
            for j in range(64):
                a = j * TAU / 64
                petal = 1 if j % 4 in (1, 2) else 0
                radius = r + (0.017 * petal if 3 <= i <= 5 else 0)
                lip_y = y - (0.056 * petal if i in (5, 6) else 0)
                row.append(
                    (side * 0.91 + radius * math.cos(a), lip_y, -0.06 + radius * math.sin(a))
                )
            rows.append(row)
        common.rings(
            "Petalled nozzle " + str(side), rows, lambda i, j: "nozzle", ("nozzle", "nozzle")
        )


def inlets():
    # Rounded corners of a raked trapezoidal lip. The final rings turn inside the duct.
    corners = np.array(
        [(0.99, 0.37), (1.66, 0.52), (1.87, 0.38), (1.69, -0.58), (1.45, -0.69), (1.06, -0.58)]
    )
    perimeter = []
    for i, c in enumerate(corners):
        a, b = 0.90 * c + 0.10 * corners[i - 1], 0.90 * c + 0.10 * corners[(i + 1) % len(corners)]
        for t in (0, 0.5, 1):
            perimeter.append((1 - t) ** 2 * a + 2 * (1 - t) * t * c + t * t * b)
    for side in (-1, 1):
        rows = []
        for y, xc, sx, sz in [
            (-4.3, 1.56, 0.46, 0.70),
            (-1.8, 1.65, 0.92, 1.26),
            (1.35, 1.60, 1.32, 1.44),
            (3.75, 1.56, 1.17, 1.34),
            (4.50, 1.49, 1.04, 1.25),
            (4.56, 1.48, 1.01, 1.22),
            (4.52, 1.48, 0.88, 1.05),
            (4.22, 1.49, 0.86, 1.01),
            (3.24, 1.50, 0.65, 0.78),
        ]:
            rows.append(
                [
                    (side * (xc + (x - 1.43) * sx), y + 0.72 * z + 0.34 * (x - 1.43), z * sz)
                    for x, z in perimeter
                ]
            )
        common.rings(
            "DSI intake " + str(side),
            rows,
            lambda i, j: "intake" if i >= 4 else ("hull_lower" if j >= 9 else "hull"),
            ("hull", "intake"),
        )
        pod(
            "Intake cheek " + str(side),
            [
                (3.13, 0.18, 0.31, -0.02),
                (3.73, 0.33, 0.51, 0.0),
                (4.34, 0.31, 0.51, 0.03),
                (4.84, 0.19, 0.35, 0.06),
                (5.46, 0.025, 0.07, 0.08),
            ],
            side * 1.16,
            "hull",
            26,
            3,
        )


def fittings():
    # Chin window and the small lower-wing hinge fairings visible in silhouette.
    pod(
        "Chin sensor",
        [
            (7.12, 0.08, 0.06, -0.59),
            (7.30, 0.21, 0.17, -0.59),
            (7.57, 0.20, 0.15, -0.53),
            (7.82, 0.04, 0.035, -0.52),
        ],
        0,
        "canopy",
        8,
        2,
    )
    for side in (-1, 1):
        for x, y in ((3.32, -6.82), (5.45, -6.76)):
            pod(
                "Flaperon fairing " + str((side, x)),
                [
                    (y - 0.99, 0.023, 0.035, -0.04),
                    (y - 0.47, 0.105, 0.13, -0.08),
                    (y + 0.30, 0.14, 0.17, -0.09),
                    (y + 1.11, 0.023, 0.034, -0.07),
                ],
                side * x,
                "hull_lower",
                16,
                2,
            )


def panel_relief(name, coords):
    """Signed height of engraved seams and fasteners in metres on the bake master."""
    x, y, z = coords.T
    x = np.abs(x)
    height = np.zeros_like(x)

    def line(ax, ay, bx, by, width=0.048, depth=0.021, fasteners=False):
        dx, dy = bx - ax, by - ay
        l2 = dx * dx + dy * dy
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1)
        u, v = x - ax - t * dx, y - ay - t * dy
        nonlocal height
        height = np.minimum(height, -depth * np.exp(-(u * u + v * v) / (width * width)))
        if fasteners:
            length = math.sqrt(l2)
            offset = (u * dy - v * dx) / length - 0.095
            along = ((t * length + 0.13) % 0.26) - 0.13
            tabs = (t > 0.02) & (t < 0.98)
            height -= 0.009 * np.exp(-(offset**2 + along**2) / 0.0012) * tabs

    if name.startswith("Mainplane"):
        line(1.95, 0.39, 6.62, -6.08, 0.040, 0.019, True)
        line(1.78, -6.90, 6.76, -6.66, 0.055, 0.030, True)
        line(4.41, -6.8, 4.63, -7.88)
        line(2.37, -0.83, 2.47, -5.94)
        line(2.47, -5.94, 4.84, -5.86)
        line(4.84, -5.86, 5.06, -4.39)
        # A clipped access hatch and its row of flush screws.
        for a, b in zip(
            [(2.75, -3.22), (3.02, -3.04), (3.63, -3.88), (3.53, -4.26), (2.75, -4.22)],
            [(3.02, -3.04), (3.63, -3.88), (3.53, -4.26), (2.75, -4.22), (2.75, -3.22)],
        ):
            line(*a, *b, 0.039, 0.018)
    elif name.startswith("Chined"):
        for station in (-6.70, -4.40, -1.15, 1.67, 4.1, 7.72):
            sweep = 0.31 * x + 0.12 * np.clip((x - 0.72) * 6, -1, 1)
            height -= 0.015 * np.exp(-(((y - station - sweep) / 0.043) ** 2))
        line(0.78, 4.20, 1.14, 0.07, 0.046, 0.016, True)
        line(1.14, 0.07, 1.14, -5.8, 0.046, 0.016, True)
        for i in range(6):
            line(0.24, -2.58 - i * 0.16, 0.66, -2.78 - i * 0.16, 0.042, 0.035)
    elif name.startswith("Engine fairing"):
        for station in (-8.96, -8.36, -6.21, -4.37):
            height -= 0.020 * np.exp(-(((y - station - 0.16 * (x - 0.91) ** 2) / 0.043) ** 2))
        line(1.18, -4.35, 1.18, -8.31, 0.039, 0.014, True)
    elif name.startswith("Canard"):
        line(1.49, 4.07, 3.60, 2.35, 0.035, 0.013)
    elif name.startswith("All-moving"):
        height -= 0.017 * np.exp(-(((y + 8.62 + 0.18 * z) / 0.046) ** 2))
    elif name.startswith("Petalled"):
        a = np.arctan2(z + 0.06, x - 0.91)
        height += 0.009 * np.cos(16 * a) * np.clip((-y - 9.46) * 5, 0, 1)
    elif name.startswith("DSI"):
        height -= 0.018 * np.exp(-(((y - 4.04 - 0.72 * z) / 0.038) ** 2))
        for station in (0.23, 0.40, 0.57, 0.74):
            height -= (
                0.018
                * np.exp(-(((y - station - 0.52 * z) / 0.04) ** 2))
                * np.exp(-(((z - 0.03) / 0.24) ** 4))
            )
    return 0.68 * height


def build_high(parts):
    sources = []
    for obj in parts:
        name = obj.name
        high = obj.copy()
        high.data = obj.data.copy()
        high.name = name + " • high"
        bpy.context.collection.objects.link(high)
        detailed = (
            "Mainplane",
            "Chined",
            "Engine fairing",
            "DSI",
            "Canard",
            "All-moving",
            "Petalled",
            "Fin boom",
        )
        if not name.startswith(detailed):
            sources.append(high)
            continue
        # Preserve split normals at lip and end-cap borders as well as smooth flanks.
        corners = high.data.attributes.new("corner_normal", "FLOAT_VECTOR", "CORNER")
        corner_normals = np.empty(len(high.data.loops) * 3, np.float32)
        high.data.corner_normals.foreach_get("vector", corner_normals)
        corners.data.foreach_set("vector", corner_normals)
        attr = high.data.attributes.new("surface_normal", "FLOAT_VECTOR", "POINT")
        normals = np.empty(len(high.data.vertices) * 3, np.float32)
        high.data.vertices.foreach_get("normal", normals)
        attr.data.foreach_set("vector", normals)
        levels = (
            4
            if name.startswith(("Mainplane", "Chined"))
            else (
                3
                if name.startswith(("Engine fairing", "DSI", "Canard", "All-moving", "Petalled"))
                else 1
            )
        )
        sub = high.modifiers.new("Engraving resolution", "SUBSURF")
        sub.subdivision_type = "SIMPLE"
        sub.levels = levels
        common.select([high])
        bpy.ops.object.modifier_apply(modifier=sub.name)
        data = high.data
        coords = np.empty(len(data.vertices) * 3, np.float32)
        original = np.empty_like(coords)
        data.vertices.foreach_get("co", coords)
        data.attributes["surface_normal"].data.foreach_get("vector", original)
        coords, original = coords.reshape(-1, 3), original.reshape(-1, 3)
        original /= np.maximum(np.linalg.norm(original, axis=1, keepdims=True), 1e-9)
        relief = panel_relief(name, coords)
        gradient = np.zeros_like(coords)
        for axis in range(3):
            delta = np.zeros(3, dtype=np.float32)
            delta[axis] = 0.003
            gradient[:, axis] = (
                panel_relief(name, coords + delta) - panel_relief(name, coords - delta)
            ) / 0.006
        gradient -= np.sum(gradient * original, axis=1, keepdims=True) * original
        corners = np.empty(len(data.loops) * 3, np.float32)
        data.attributes["corner_normal"].data.foreach_get("vector", corners)
        indices = np.empty(len(data.loops), np.int32)
        data.loops.foreach_get("vertex_index", indices)
        shading = corners.reshape(-1, 3) - gradient[indices]
        shading /= np.maximum(np.linalg.norm(shading, axis=1, keepdims=True), 1e-9)
        data.vertices.foreach_set("co", (coords + original * relief[:, None]).ravel())
        data.update()
        data.normals_split_custom_set(shading.tolist())
        data.attributes.remove(data.attributes["corner_normal"])
        data.attributes.remove(data.attributes["surface_normal"])
        # Variation in microfinish is baked into roughness only.
        x, y, z = coords.T
        wear = np.zeros_like(x)
        if name.startswith("Mainplane"):
            leading = np.interp(abs(x), [1.15, 2.22, 6.72, 6.85], [2.4, 0.94, -5.65, -5.86])
            wear -= 0.13 * np.exp(-(((y - leading) / 0.20) ** 2))
        if name.startswith(("Petalled", "Engine fairing", "Fin boom")):
            wear += (
                0.13
                * np.clip((-y - 7.7) / 2.4, 0, 1)
                * (0.66 + 0.34 * np.cos(12 * np.arctan2(z + 0.06, abs(x) - 0.91)))
            )
        wear -= relief * 1.6
        attr = data.attributes.new("finish_variation", "FLOAT", "POINT")
        attr.data.foreach_set("value", wear)
        sources.append(high)
    print(
        "High triangles:",
        sum(sum(len(p.vertices) - 2 for p in h.data.polygons) for h in sources),
        flush=True,
    )
    return sources


def build_low(previews=True):
    for step in STEPS:
        step()
        if previews:
            common.preview("s2-" + step.__name__)


STEPS = [fuselage, cockpit, wings, empennage, exhausts, inlets, fittings]


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    common.setup("j20")
    if args == ["--export"]:
        bpy.ops.wm.open_mainfile(filepath=str(common.OUT / "j20.blend"))
        common.export(bpy.data.objects["J-20"], "j20", 26, 2)
        return
    if args[:1] == ["--step"]:
        n = int(args[1])
        for step in STEPS[:n]:
            step()
        common.preview("s2-" + STEPS[n - 1].__name__)
        if n == len(STEPS):
            common.audit(list(bpy.context.scene.objects))
            bpy.ops.wm.save_as_mainfile(filepath=str(common.OUT / "j20_low.blend"))
        return
    build_low(previews="--bake" not in args)
    parts = list(bpy.context.scene.objects)
    common.audit(parts)
    bpy.ops.wm.save_as_mainfile(filepath=str(common.OUT / "j20_low.blend"))
    highs = build_high(parts)
    low = common.bake("j20", parts, highs)
    low.name = "J-20"
    bpy.ops.wm.save_as_mainfile(filepath=str(common.OUT / "j20.blend"), compress=True)
    common.shaded()
    if "--bake" not in args:
        common.export(low, "j20", 26, 2)


if __name__ == "__main__":
    main()
