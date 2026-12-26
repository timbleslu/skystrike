"""Build a Skystrike roster GLB, and preview pictures, from its game planform (js/airframes.js, read through Node) and individual loft.

    B=/Applications/Blender.app/Contents/MacOS/Blender
    "$B" -b --factory-startup --python-exit-code 1 -P scripts/blender/fleet.py -- f22

The name is that of the GLB in lower case. j20.py, j36.py, f47.py and j50.py build their own jet and take no name."""

from pathlib import Path
from dataclasses import dataclass
import json
import subprocess
import sys
import math

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common
import tailless


@dataclass(frozen=True)
class Profile:
    span_scale: float
    shoulder: float
    crown: float
    cockpit: tuple  # front, length, half width, rise
    inlet: tuple  # centre, station, level, half width, half height
    outlet: tuple  # station, level, half width, half height
    paint: tuple = ()  # fixed liveries only


PROFILES = {
    "f22": Profile(
        0.81,
        2.13,
        0.94,
        (6.43, 3.62, 0.61, 0.65),
        (1.63, 3.37, -0.31, 0.72, 0.65),
        (-8.92, -0.09, 0.87, 0.44),
        ("818d98", "a2acb2", "505d6b", "bac1c7"),
    ),
    "f35": Profile(
        0.76,
        2.02,
        1.12,
        (5.9, 3.47, 0.68, 0.71),
        (1.45, 2.87, -0.18, 0.61, 0.67),
        (-8.13, -0.11, 1.02, 0.94),
        ("535e69", "717d89", "384451", "89959e"),
    ),
    "su57": Profile(
        0.84,
        2.71,
        0.76,
        (6.98, 4.05, 0.63, 0.73),
        (1.79, 2.19, -0.55, 0.82, 0.6),
        (-8.76, -0.24, 0.78, 0.76),
        ("6485a0", "acbfca", "344f69", "d1e2e9"),
    ),
    "fa18": Profile(
        0.78,
        1.78,
        0.85,
        (6.08, 4.04, 0.59, 0.79),
        (1.46, 1.74, -0.49, 0.63, 0.57),
        (-8.26, -0.12, 0.76, 0.7),
    ),
    "tejas": Profile(
        0.74,
        1.38,
        0.83,
        (5.08, 3.06, 0.54, 0.62),
        (1.09, 1.97, -0.14, 0.49, 0.54),
        (-6.93, -0.12, 0.7, 0.69),
        ("776e55", "b2a38a", "414d38", "bb7545"),
    ),
    "eft": Profile(
        0.68,
        1.55,
        0.87,
        (6.37, 3.58, 0.57, 0.72),
        (0.61, 3.27, -0.75, 0.59, 0.48),
        (-8.41, -0.05, 0.74, 0.73),
    ),
    "rafale": Profile(
        0.73,
        1.67,
        0.9,
        (6.25, 3.54, 0.58, 0.68),
        (1.24, 2.75, -0.36, 0.56, 0.62),
        (-8.32, -0.09, 0.81, 0.76),
        ("87919e", "b2bcc6", "576678", "d1d9df"),
    ),
    "std": Profile(
        0.76,
        1.44,
        0.89,
        (5.87, 3.89, 0.57, 0.72),
        (1.08, 2.08, -0.27, 0.45, 0.5),
        (-7.88, -0.13, 0.83, 0.79),
    ),
    "bomber": Profile(
        1.28,
        3.4,
        1.18,
        (9.12, 3.73, 1.27, 0.53),
        (2.5, 5.1, 0.86, 0.89, 0.32),
        (-2.19, 0.3, 0.98, 0.29),
        ("323b48", "242b36", "485361", "677382"),
    ),
}


def lifting_surface(polygon, scale, level, thickness, rise=0):
    # The game stores the starboard rim clockwise from the forward root.
    a, *kinks, b, c, d = polygon
    rows = [(a[0] * (0.32 if level > 0 else 0.68), -a[1], -d[1], level, thickness)]
    for x, z in kinks:
        t = (x - a[0]) / (b[0] - a[0])
        rows.append(
            (x * scale, -z, -d[1] + t * (d[1] - c[1]), level + t * rise, thickness * (1 - 0.7 * t))
        )
    tip = b[0] * scale
    rows.extend(
        [
            (tip - 0.14, -b[1] + 0.11, -c[1], level + rise, 0.065),
            (tip, -b[1], -c[1], level + rise, 0.034),
        ]
    )
    return rows


def build(stem, shape):
    p = PROFILES[stem]
    wing_only = shape.get("flyingWing")
    exit_y = p.outlet[0]
    gap = shape["gap"] / 2
    centres = (-gap, gap) if gap else (0,)
    length = shape["len"]
    nose = length / 2
    extent = 42 if wing_only else 23
    if wing_only:
        wing = [
            (1.22, 9.38, -1.44, 0, 1.02),
            (2.5, 8, -1.6, 0.03, 0.84),
            (7.68, 4.92, -5.2, 0.05, 0.53),
            (13.44, 1.08, -0.8, 0.02, 0.29),
            (19.07, -1.93, -3.76, 0.13, 0.082),
            (19.2, -2, -3.8, 0.14, 0.045),
        ]
    else:
        wing = lifting_surface(shape["wing"], p.span_scale, shape["wingY"], 0.32, 0.075)

    def low():
        w, h = p.shoulder, p.crown
        if wing_only:
            stations = [
                (-1.76, 0.12, 0.08, 0.08),
                (-1.12, 2.2, 0.37, 0.32),
                (1, w, 0.82, 0.61),
                (5, 3.65, h, 0.82),
                (7.6, 2.9, 1.14, 0.69),
                (9.1, 1.74, 0.79, 0.5),
                (10.5, 0.04, 0.03, 0.025),
            ]
        else:
            aft = exit_y + (0.83 if gap else 1.03)
            stations = [
                (aft, 0.46 * w, 0.33, 0.29),
                (aft + 1.08, 0.79 * w, 0.58 * h, 0.51 * h),
                (-0.48 * nose, w, 0.85 * h, 0.72 * h),
                (-0.12 * nose, 1.08 * w, h, 0.88 * h),
                (0.22 * nose, 0.96 * w, h, 0.93 * h),
                (0.43 * nose, 1.21, 0.94 * h, 0.82 * h),
                (0.61 * nose, 0.98, 0.81 * h, 0.74 * h),
                (0.75 * nose, 0.78, 0.6 * h, 0.56 * h),
                (0.91 * nose, 0.36, 0.27 * h, 0.26 * h),
                (nose, 0.014, 0.012, 0.012),
            ]
        tailless.body(stations, 0.75 * nose if not wing_only else 9.1)
        tailless.nacelles(centres, *p.outlet)
        common.preview("s2-fuselage", extent)
        front, run, radius, rise = p.cockpit
        rear = front - run
        if not wing_only:
            common.pod(
                "Spine",
                [
                    (exit_y + 1.24, 0.09, 0.09, 0.31),
                    (-3.32, 0.48, 0.27, h * 0.72),
                    (0, 0.76, 0.39, h * 0.83),
                    (rear, 0.81, 0.32, h * 0.93),
                    (rear + 0.88, 0.52, 0.16, h * 0.87),
                ],
                0,
                "hull",
            )
        tailless.canopy(
            [
                (rear + run * t, radius * r, rise * b, h * level)
                for t, r, b, level in [
                    (0, 0.09, 0.08, 1.10),
                    (0.2, 0.8, 0.69, 1.01),
                    (0.48, 1, 1, 0.92),
                    (0.7, 0.91, 0.91, 0.84),
                    (0.91, 0.54, 0.43, 0.74),
                    (1, 0.05, 0.06, 0.61),
                ]
            ],
            rear + 0.7 * run,
        )
        common.preview("s2-cockpit", extent)
        for side in (-1, 1):
            common.foil(f"Mainplane {side}", side, wing)
            if shape.get("lerx") or shape.get("levcon"):
                lead = 5.08 if shape.get("bigLerx") else 4.06
                common.foil(
                    f"Shoulder {side}",
                    side,
                    [
                        (0.81, lead, -3, 0.04, 0.18),
                        (1.57, lead - 0.86, -3, 0.06, 0.17),
                        (2.29, 1.58, -2.67, 0.01, 0.12),
                        (3.22, -0.41, -1.97, -0.1, 0.035),
                    ],
                    control=False,
                )
        common.preview("s2-wings", extent)
        for key, name, level in [
            ("htail", "Tailplane", -0.12),
            ("canard", "Canard", shape.get("canardY")),
        ]:
            if key in shape:
                for side in (-1, 1):
                    common.foil(
                        f"{name} {side}", side, lifting_surface(shape[key], 0.93, level, 0.16, 0.11)
                    )
        if not wing_only:
            tail = shape["vtail"]
            x = tail.get("x", 0)
            high = tail["h"] * 0.85
            top = x + high * math.tan(tail.get("cant", 0))
            lead = -tail["z"] + tail["base"] * 0.32
            tip = lead - tail["sweep"] - 0.91
            for side in (-1, 1) if x else (1,):
                common.foil(
                    f"All-moving fin {side}",
                    side,
                    [
                        (0, lead + 1.2, lead - tail["base"], x, 0.17),
                        (0.72, lead, lead - tail["base"], x + (top - x) * 0.2, 0.135),
                        (high - 0.13, tip + 0.12, tip - tail["tip"], top - 0.025 if x else 0, 0.06),
                        (high, tip, tip - tail["tip"], top, 0.033),
                    ],
                    vertical=True,
                )
        common.preview("s2-controls", extent)
        tailless.outlets(centres, *p.outlet, 0.51 if shape.get("nozzle") == "2d" else 1)
        common.preview("s2-exhausts", extent)
        for side in (-1, 1):
            x, y, level, rx, rz = p.inlet
            tailless.duct(side * x, y, level, rx, rz, 0.16 if wing_only else 0.31)
        common.preview("s2-inlets", extent)
        if stem == "tejas":
            # Rounded wing root fairings and the long fillet below the central fin.
            for side in (-1, 1):
                common.pod(
                    "Wing glove",
                    [
                        (-4.51, 0.08, 0.08, -0.05),
                        (-2.57, 0.39, 0.26, -0.04),
                        (0.13, 0.32, 0.21, -0.02),
                        (1.41, 0.09, 0.08, 0.02),
                    ],
                    side * 1.29,
                    "hull",
                    28,
                    4,
                )
            common.pod(
                "Fin fillet",
                [
                    (-5.46, 0.12, 0.16, 0.49),
                    (-3.41, 0.31, 0.52, 0.71),
                    (-1.83, 0.29, 0.29, 0.84),
                    (-0.33, 0.12, 0.09, 0.93),
                ],
                0,
                "hull",
                24,
                4,
            )
        if shape.get("stinger"):
            common.pod(
                "Tail sting",
                [
                    (-9.88, 0.045, 0.055, 0.1),
                    (-8.31, 0.41, 0.31, 0.1),
                    (-6.11, 0.66, 0.49, 0.09),
                    (-4.3, 0.34, 0.35, 0.12),
                ],
                0,
                "panel",
            )
        for side in (-1, 1):
            if wing_only:
                x = side * 2.5
                common.pod(
                    "Inlet shoulder",
                    [
                        (-1.23, 0.49, 0.18, 0.37),
                        (1.15, 1.26, 0.56, 0.48),
                        (4.44, 1.13, 0.5, 0.52),
                        (6.7, 0.31, 0.11, 0.41),
                    ],
                    x,
                    "hull",
                    40,
                    4,
                )
            elif shape["vtail"]["type"] == "twin":
                x = side * shape["vtail"]["x"]
                common.pod(
                    "Fin boom",
                    [
                        (-8.03, 0.07, 0.08, -0.06),
                        (-6, 0.39, 0.36, 0.02),
                        (-3.15, 0.47, 0.33, 0.07),
                        (-0.6, 0.14, 0.11, -0.015),
                    ],
                    x,
                    "panel",
                    24,
                )
            elif shape.get("tipRail") or stem == "eft":
                common.pod(
                    "Tip fairing",
                    [
                        (wing[-1][2] - 0.26, 0.055, 0.052, -0.08),
                        (wing[-1][2], 0.099, 0.11, -0.08),
                        (wing[-1][1], 0.102, 0.11, -0.08),
                        (wing[-1][1] + 0.54, 0.022, 0.024, -0.08),
                    ],
                    side * wing[-1][0],
                    "panel",
                    20,
                )
        common.preview("s2-fittings", extent)

    for zone, color in zip(("hull", "hull_lower", "panel", "accent"), p.paint):
        common.MATERIALS[zone] = (color, *common.MATERIALS[zone][1:])
    game_length = {"bomber": 44, "tejas": 24}.get(stem, 26)
    tailless.run(
        stem,
        game_length,
        shape["engines"],
        low,
        lambda parts: tailless.surface_detail(parts, wing, exit_y),
        extent,
    )


if __name__ == "__main__":
    stem = sys.argv.pop(sys.argv.index("--") + 1)
    shapes = json.loads(
        subprocess.check_output(
            [
                "node",
                "--input-type=module",
                "-e",
                "import { SHAPES } from './js/airframes.js'; console.log(JSON.stringify(SHAPES))",
            ],
            cwd=common.ROOT,
        )
    )
    build(stem, shapes[stem.upper()])
