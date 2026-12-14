"""J-36 heavy diamond wing. The in-game planform sets the crank and notch positions."""

from pathlib import Path
import sys
import math

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common
import tailless

CENTRES = (-2.0, 0, 2.0)
EXIT = -10.56
WING = [
    (1.50, 8.65, -10.01, 0, 0.65),
    (2.8, 5.74, -10.14, 0.02, 0.56),
    (3.21, 4.78, -11.48, 0.02, 0.52),
    (5.62, -0.87, -10.53, 0.02, 0.37),
    (6.08, -1.45, -10.32, 0.02, 0.33),
    (6.44, -1.79, -9.83, 0.015, 0.29),
    (9.34, -4.59, -8.67, 0.01, 0.19),
    (11.57, -6.72, -7.76, 0, 0.074),
    (11.70, -6.85, -7.64, 0, 0.042),
]


def dorsal_inlet():
    # A rearward-raked upper lip exposes the throat in the overhead game camera.
    rows = []
    for y, width, base, crown, sweep in [
        (-5.95, 0.52, 0.46, 0.81, 0),
        (-3.8, 1.13, 0.58, 1.12, 0),
        (-1.66, 1.39, 0.65, 1.52, 0),
        (0.12, 1.51, 0.75, 1.87, 0.24),
        (0.93, 1.49, 0.86, 2.01, 0.44),
        (1.51, 1.44, 0.96, 2.04, 0.76),
        (1.58, 1.38, 1.0, 1.98, 0.80),
        (1.54, 1.25, 1.13, 1.87, 0.78),
        (0.92, 1.16, 1.14, 1.77, 0.54),
        (-0.04, 1.02, 1.12, 1.59, 0.30),
        (-1.28, 0.83, 1.05, 1.23, 0),
    ]:
        row = []
        for j in range(48):
            a = j * math.tau / 48
            x = math.copysign(abs(math.cos(a)) ** 0.64, math.cos(a))
            v = math.copysign(abs(math.sin(a)) ** 0.62, math.sin(a))
            z = base + (crown - base) * (0.5 + 0.5 * v)
            row.append((width * x, y - sweep * v - 0.28 * abs(x), z))
        rows.append(row)
    common.rings(
        "DSI dorsal scoop", rows, lambda i, j: "intake" if i >= 6 else "hull", ("hull", "intake")
    )


def build_low():
    tailless.body(
        [
            (-10.06, 2.71, 0.31, 0.42),
            (-8.2, 3.28, 0.62, 0.76),
            (-4.6, 3.6, 0.85, 0.94),
            (-1, 3.55, 1.01, 1.04),
            (2.65, 3.04, 1.10, 1.0),
            (5.8, 2.40, 1.02, 0.84),
            (7.5, 1.91, 0.86, 0.68),
            (9.3, 1.26, 0.57, 0.49),
            (11, 0.55, 0.26, 0.25),
            (12.35, 0.014, 0.008, 0.008),
        ],
        9.3,
    )
    tailless.nacelles(CENTRES, EXIT, 0.23, 0.91, 0.49)
    common.preview("s2-fuselage", 27)
    tailless.canopy(
        [
            (4.3, 0.18, 0.16, 0.98),
            (5.5, 1.07, 0.55, 0.96),
            (6.56, 1.26, 0.72, 0.90),
            (7.38, 1.16, 0.64, 0.82),
            (8.57, 0.70, 0.36, 0.66),
            (9.12, 0.06, 0.05, 0.60),
        ],
        7.38,
    )
    common.preview("s2-cockpit", 27)
    for side in (-1, 1):
        common.foil("Mainplane " + str(side), side, WING)
    common.preview("s2-wings", 27)
    for side in (-1, 1):
        for layer in (-1, 1):
            common.foil(
                "Split tip " + str((side, layer)),
                side,
                [
                    (9.34, -7.88, -8.72, layer * 0.03, 0.066),
                    (10.62, -7.33, -8.31, layer * 0.085, 0.043),
                    (11.48, -7.06, -7.87, layer * 0.092, 0.03),
                ],
                control=False,
            )
    common.preview("s2-controls", 27)
    tailless.outlets(CENTRES, EXIT, 0.23, 0.91, 0.49, 0.48)
    common.preview("s2-exhausts", 27)
    for side in (-1, 1):
        tailless.duct(2.63 * side, 3.31, -0.58, 0.72, 0.55, 0.30)
    dorsal_inlet()
    common.preview("s2-inlets", 27)
    for side in (-1, 1):
        common.pod(
            "Aft shoulder " + str(side),
            [
                (-11.49, 0.02, 0.02, 0),
                (-10.42, 0.45, 0.23, 0),
                (-8.7, 0.54, 0.43, 0),
                (-5.2, 0.12, 0.14, 0),
            ],
            side * 3.19,
            "panel",
            24,
            3,
        )
    common.preview("s2-fittings", 27)


def build_high(parts):
    return tailless.surface_detail(parts, WING, EXIT)


def main():
    tailless.run("j36", 28, 3, build_low, build_high, 32)


if __name__ == "__main__":
    main()
