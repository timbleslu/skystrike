"""J-36 heavy diamond wing. The in-game planform sets the crank and notch positions."""

from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common
import tailless

CENTRES = (-2.0, 0, 2.0)
EXIT = -10.56
WING = [
    (1.50, 6.35, -10.01, 0, 0.69),
    (2.8, 4.28, -10.14, 0.02, 0.59),
    (3.21, 3.43, -11.48, 0.02, 0.55),
    (5.62, -1.50, -11.24, 0.02, 0.37),
    (6.08, -1.98, -11.18, 0.02, 0.33),
    (6.74, -2.64, -9.20, 0.015, 0.29),
    (11.57, -7.88, -9.78, 0.0, 0.09),
    (11.70, -8, -9.80, 0, 0.052),
]


def build_low():
    tailless.body(
        [
            (-10.06, 2.71, 0.31, 0.42),
            (-8.2, 3.28, 0.62, 0.76),
            (-4.6, 3.6, 0.85, 0.94),
            (-1, 3.55, 1.01, 1.04),
            (2.65, 3.04, 1.10, 1.0),
            (5.8, 2.02, 1.02, 0.84),
            (7.5, 1.68, 0.86, 0.68),
            (9.3, 1.16, 0.57, 0.49),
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
                    (9.34, -8.78, -9.59, layer * 0.03, 0.066),
                    (10.62, -8.91, -9.84, layer * 0.085, 0.043),
                    (11.48, -9.22, -9.85, layer * 0.092, 0.03),
                ],
                control=False,
            )
    common.preview("s2-controls", 27)
    tailless.outlets(CENTRES, EXIT, 0.23, 0.91, 0.49, 0.48)
    common.preview("s2-exhausts", 27)
    for side in (-1, 1):
        tailless.duct(2.72 * side, 4.67, -0.29, 0.78, 0.65, 0.43)
    tailless.duct(0, 3.58, 1.18, 1.04, 0.46, -0.16)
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
