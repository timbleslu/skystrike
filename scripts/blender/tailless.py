"""Tailless profiles and construction stages shared with the rest of the fleet."""

import math
import sys
import bpy
import numpy as np
import common


def body(stations, nose):
    # Chines stay level even as the upper and lower profiles diverge.
    keys = np.array(stations)
    ys = np.unique(np.r_[np.linspace(keys[0, 0], keys[-1, 0], 49), keys[:, 0]])
    rows = []
    for y in ys:
        width, top, bottom = [np.interp(y, keys[:, 0], keys[:, i]) for i in (1, 2, 3)]
        row = []
        for angle in np.arange(48) * math.tau / 48:
            sine = math.sin(angle)
            row.append(
                (width * math.cos(angle), y, (top if sine >= 0 else -bottom) * abs(sine) ** 1.72)
            )
        rows.append(row)

    def zone(i, j):
        if ys[i] >= nose:
            return "radome"
        return "hull" if j < 24 else "hull_lower"

    return common.rings("Chined body", rows, zone, ("hull_lower", "radome"))


def canopy(stations, bar):
    def zone(y, t):
        if math.sin(t) < 0.10 or abs(y - bar) < 0.075:
            return "panel"
        return "canopy"

    common.pod("Cockpit", stations, 0, zone, 40, 5)


def nacelles(centres, exit_y, z, width, height):
    for x in centres:
        common.pod(
            "Engine fairing " + str(x),
            [
                (exit_y + 0.54, width * 0.97, height * 0.96, z),
                (exit_y + 1.26, width * 1.12, height * 1.14, z),
                (exit_y + 3.6, width * 1.29, height * 1.4, z - 0.025),
                (exit_y + 6, width * 1.23, height * 1.37, z - 0.02),
                (exit_y + 9, width * 0.79, height * 0.88, z),
                (exit_y + 11, 0.14, 0.14, z),
            ],
            x,
            lambda y, t: "hull" if t < math.pi else "hull_lower",
            32,
            3,
        )


def outlets(centres, exit_y, z, width, height, power):
    """Closed returning section with a scalloped edge and inset throat."""
    for x in centres:
        rows = []
        for i, (depth, scale) in enumerate(
            [
                (1, 0.89),
                (0.68, 1),
                (0.56, 1.025),
                (0.44, 1),
                (0.06, 0.96),
                (0, 0.94),
                (0, 0.82),
                (0.15, 0.80),
                (0.38, 0.72),
                (0.46, 0.60),
            ]
        ):
            row = []
            for j in range(48):
                a = j * math.tau / 48

                def profile(v):
                    return math.copysign(abs(v) ** power, v)

                petal = j % 4 in (1, 2)
                r = scale + (0.018 if petal and 3 <= i <= 5 else 0)
                y = exit_y + depth + (0.052 if petal and i in (5, 6) else 0)
                row.append(
                    (x + width * r * profile(math.cos(a)), y, z + height * r * profile(math.sin(a)))
                )
            rows.append(row)
        common.rings(
            "Petalled exhaust " + str(x), rows, lambda i, j: "nozzle", ("nozzle", "nozzle")
        )


def duct(x, y, z, width, height, rake):
    side = 1 if x >= 0 else -1
    rows = []
    for depth, scale, lift in [
        (7, 0.38, -0.16),
        (4, 1.10, -0.06),
        (1.4, 1.12, 0),
        (0.22, 1.04, 0),
        (0.08, 1, 0),
        (0, 0.98, 0),
        (0.025, 0.83, 0),
        (0.38, 0.79, 0),
        (1.08, 0.65, 0),
    ]:
        row = []
        for a in np.arange(32) * math.tau / 32:
            u, v = math.cos(a), math.sin(a)
            u = math.copysign(abs(u) ** 0.48, u)
            v = math.copysign(abs(v) ** 0.55, v)
            row.append(
                (
                    x + side * width * scale * (u + 0.16 * v if x else u),
                    y - depth + rake * v - 0.24 * (u if x else abs(u)),
                    z + (lift if x else 3 * lift) + height * v * scale,
                )
            )
        rows.append(row)
    common.rings(
        "DSI duct " + str(x),
        rows,
        lambda i, j: "intake" if i >= 4 else ("hull" if j < 16 else "hull_lower"),
        ("hull", "intake"),
    )


def surface_detail(parts, wing, exit_y):
    stations = np.asarray(wing)

    def bounds(x):
        return [np.interp(abs(x), stations[:, 0], stations[:, i]) for i in (1, 2)]

    def relief(name, coords):
        x, y, z = coords.T
        x = abs(x)
        h = np.zeros_like(x)

        def seam(d, width=0.044, depth=0.017):
            return -depth * np.exp(-((d / width) ** 2))

        if name.startswith("Mainplane"):
            lead, trail = bounds(x)
            chord = lead - trail
            for fraction in (0.085, 0.79):
                d = y - lead + fraction * chord
                h += seam(d)
                h += seam(d + 0.105, 0.025, 0.008) * np.exp(-((((x % 0.28) - 0.14) / 0.038) ** 2))
            for fraction in (0.42, 0.72, 0.89):
                h += seam(x - stations[-1, 0] * fraction) * (
                    (y < trail + 0.21 * chord) | (y > lead - 0.085 * chord)
                )
            # Clipped inspection covers, well inside the control surfaces.
            dx = abs(x - stations[-1, 0] * 0.47)
            dy = abs(y - (lead * 0.42 + trail * 0.58))
            h += seam(np.maximum(np.maximum(dx - 0.54, dy - 0.67), dx + dy - 1.02))
            h += seam(y - 0.32 * lead - 0.68 * trail) * (
                (x > stations[-1, 0] * 0.32) & (x < stations[-1, 0] * 0.76)
            )
        elif name.startswith("Chined"):
            for station in (-6.1, -3.3, -0.7, 2.5, 5.2, 7.9):
                h += seam(y - station - 0.32 * x)
            h += seam(x - 1.22) * (abs(y) < 5.4)
            for i in range(7):
                h += seam(y + 1.4 + i * 0.17 + 0.36 * x, 0.037, 0.03) * ((x > 0.4) & (x < 0.98))
        elif name.startswith("Engine fairing"):
            for d in (1.45, 2.3, 4.65, 6.5):
                h += seam(y - exit_y - d - 0.12 * x)
        elif name.startswith("Petalled"):
            h += seam(y - exit_y - 0.38, 0.024, 0.014)
        elif name.startswith("DSI"):
            h += seam(y - 0.35 * z - 2.6)
        elif name.startswith("Canard"):
            h += seam(y + 0.68 * x - 5.7)
        return h

    def finish(name, coords):
        x, y, z = coords.T
        wear = np.zeros_like(x)
        if name.startswith("Mainplane"):
            lead, _ = bounds(x)
            wear -= 0.14 * np.exp(-(((y - lead) / 0.23) ** 2))
        elif name.startswith(("Petalled", "Engine fairing")):
            wear += 0.16 * np.clip((exit_y + 3 - y) / 3, 0, 1) * (0.75 + 0.25 * np.cos(17 * x))
        return wear

    return common.detail_meshes(parts, relief, finish)


def run(stem, game_length, engines, build_low, build_high, extent):
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    common.setup(stem)
    name = stem[0].upper() + "-" + stem[1:]
    if args == ["--export"]:
        bpy.ops.wm.open_mainfile(filepath=str(common.OUT / (stem + ".blend")))
        low = bpy.data.objects[name]
    else:
        if args == ["--bake"]:
            bpy.ops.wm.open_mainfile(filepath=str(common.OUT / (stem + "_low.blend")))
        else:
            build_low()
            common.audit(list(bpy.context.scene.objects))
            bpy.ops.wm.save_as_mainfile(filepath=str(common.OUT / (stem + "_low.blend")))
            if args == ["--low"]:
                return
        parts = list(bpy.context.scene.objects)
        high = build_high(parts)
        low = common.bake(stem, parts, high, angle=45)
        low.name = name
        bpy.ops.wm.save_as_mainfile(filepath=str(common.OUT / (stem + ".blend")), compress=True)
        common.shaded(extent)
        if args == ["--bake"]:
            return
    common.export(low, stem, game_length, engines)
