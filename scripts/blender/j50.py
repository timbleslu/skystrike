"""Skystrike J-50 with a low canopy, lambda rear fairings and articulated tips."""

from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common
import tailless

CENTRES = (-1.02, 1.02)
EXIT = -8.69
WING = [
    (1.19, 3.08, -8.38, 0, 0.43),
    (2.85, 1.38, -8.05, 0.02, 0.32),
    (4.47, -0.19, -5.02, 0.02, 0.24),
    (7.02, -3.16, -5.29, 0.02, 0.109),
    (7.19, -3.32, -5.30, 0.02, 0.079),
]
PIVOT = [
    (7.16, -3.30, -5.31, 0.02, 0.081),
    (7.32, -3.46, -5.34, 0.04, 0.078),
    (8.52, -4.32, -5.45, 0.49, 0.048),
    (8.65, -4.42, -5.47, 0.54, 0.032),
]


def build_low():
    tailless.body(
        [
            (-8.25, 1.43, 0.35, 0.32),
            (-6.61, 2.18, 0.54, 0.58),
            (-4.54, 2.5, 0.66, 0.69),
            (-1.5, 2.62, 0.74, 0.76),
            (1.64, 2.39, 0.83, 0.77),
            (3.93, 1.84, 0.78, 0.69),
            (5.58, 1.23, 0.62, 0.54),
            (7.31, 0.86, 0.43, 0.36),
            (8.6, 0.38, 0.16, 0.14),
            (9.58, 0.012, 0.007, 0.007),
        ],
        7.31,
    )
    tailless.nacelles(CENTRES, EXIT, 0.035, 0.80, 0.57)
    common.preview("s2-fuselage", 21)
    tailless.canopy(
        [
            (2.92, 0.095, 0.09, 0.78),
            (3.64, 0.55, 0.29, 0.745),
            (4.65, 0.69, 0.43, 0.665),
            (5.54, 0.63, 0.40, 0.61),
            (6.46, 0.4, 0.24, 0.53),
            (7.03, 0.029, 0.03, 0.47),
        ],
        5.54,
    )
    common.preview("s2-cockpit", 21)
    for side in (-1, 1):
        common.foil("Mainplane " + str(side), side, WING)
    common.preview("s2-wings", 21)
    for side in (-1, 1):
        common.foil("Pivoting tip " + str(side), side, PIVOT)
        common.pod(
            "Tip hinge " + str(side),
            [
                (-5.45, 0.022, 0.021, 0.03),
                (-5.12, 0.09, 0.11, 0.03),
                (-4.04, 0.089, 0.105, 0.03),
                (-3.27, 0.015, 0.02, 0.03),
            ],
            side * 7.18,
            "panel",
            16,
            3,
        )
    common.preview("s2-controls", 21)
    tailless.outlets(CENTRES, EXIT, 0.035, 0.80, 0.57, 0.86)
    common.preview("s2-exhausts", 21)
    for side in (-1, 1):
        tailless.duct(1.76 * side, 2.68, -0.35, 0.56, 0.49, 0.44)
    common.preview("s2-inlets", 21)
    for side in (-1, 1):
        common.foil(
            "Lambda fairing " + str(side),
            side,
            [
                (1.76, -1.84, -8.42, 0.05, 0.29),
                (2.40, -3.44, -8.93, 0.03, 0.25),
                (2.86, -4.37, -8.08, 0.04, 0.16),
                (3.67, -5.2, -6.48, 0.03, 0.07),
            ],
        )
        common.pod(
            "Shoulder fillet " + str(side),
            [
                (-7.8, 0.08, 0.065, 0.12),
                (-5.29, 0.51, 0.26, 0.14),
                (-2.42, 0.39, 0.24, 0.17),
                (0.41, 0.073, 0.06, 0.18),
            ],
            side * 2.1,
            "hull",
            24,
            3,
        )
    common.preview("s2-fittings", 21)


def build_high(parts):
    return tailless.surface_detail(parts, WING, EXIT)


def main():
    tailless.run("j50", 26, 2, build_low, build_high, 24)


if __name__ == "__main__":
    main()
