"""Skystrike's F-47 concept, following the game's swept canard and notched wing."""

from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common
import tailless

CENTRES = (-1.19, 1.19)
EXIT = -9.48
WING = [
    (1.32, 2.48, -8.32, 0.00, 0.52),
    (2.37, 1.65, -8.17, 0.035, 0.45),
    (4.66, -0.61, -6.24, 0.10, 0.28),
    (8.88, -4.98, -6.99, 0.25, 0.078),
    (9.03, -5.15, -7.00, 0.265, 0.04),
]
CANARD = [
    (1.16, 5.53, 2.03, 0.16, 0.155),
    (1.91, 5.07, 2.30, 0.24, 0.115),
    (3.91, 3.44, 2.60, 0.99, 0.055),
    (4.02, 3.33, 2.63, 1.04, 0.033),
]


def build_low():
    tailless.body(
        [
            (-9.02, 0.36, 0.22, 0.2),
            (-8.45, 1.83, 0.44, 0.39),
            (-6.94, 2.46, 0.68, 0.64),
            (-4.19, 2.79, 0.82, 0.79),
            (-0.4, 2.71, 0.95, 0.89),
            (2.75, 2.11, 1, 0.85),
            (4.48, 1.51, 0.86, 0.74),
            (6.57, 1.16, 0.69, 0.62),
            (7.55, 0.94, 0.51, 0.46),
            (9.12, 0.43, 0.21, 0.19),
            (10.27, 0.015, 0.012, 0.01),
        ],
        7.55,
    )
    tailless.nacelles(CENTRES, EXIT, 0.03, 0.94, 0.58)
    common.preview("s2-fuselage", 22)
    common.pod(
        "Dorsal hump",
        [
            (-6.9, 0.10, 0.08, 0.58),
            (-4.1, 0.71, 0.32, 0.66),
            (0.6, 1.12, 0.57, 0.72),
            (3.2, 0.91, 0.55, 0.85),
            (4.39, 0.72, 0.37, 0.89),
            (5.82, 0.18, 0.08, 0.82),
        ],
        0,
        "hull",
        32,
        4,
    )
    tailless.canopy(
        [
            (3.39, 0.09, 0.14, 1.21),
            (4.38, 0.58, 0.48, 1.02),
            (5.34, 0.66, 0.61, 0.94),
            (6.05, 0.57, 0.54, 0.82),
            (6.86, 0.37, 0.32, 0.68),
            (7.45, 0.035, 0.06, 0.52),
        ],
        6.05,
    )
    common.preview("s2-cockpit", 22)
    for side in (-1, 1):
        common.foil("Mainplane " + str(side), side, WING)
        common.foil("Canard " + str(side), side, CANARD, control=False)
    common.preview("s2-wings", 22)
    # The two short beavertails flank the exhausts and continue the wing's inner notch.
    for side in (-1, 1):
        common.foil(
            "Aft deck " + str(side),
            side,
            [
                (1.78, -5.51, -8.58, 0, 0.25),
                (2.26, -5.87, -9.26, 0.03, 0.22),
                (2.86, -6.1, -8.12, 0.05, 0.13),
                (3.52, -6.5, -7.29, 0.08, 0.055),
            ],
        )
    common.preview("s2-controls", 22)
    tailless.outlets(CENTRES, EXIT, 0.03, 0.94, 0.58, 0.66)
    common.preview("s2-exhausts", 22)
    for side in (-1, 1):
        tailless.duct(2.12 * side, 3.99, -0.24, 0.66, 0.59, 0.51)
    common.preview("s2-inlets", 22)
    for side in (-1, 1):
        common.pod(
            "Wing root strake " + str(side),
            [
                (-4.94, 0.04, 0.05, 0.19),
                (-2.41, 0.51, 0.29, 0.09),
                (0.62, 0.43, 0.26, 0.11),
                (2.9, 0.13, 0.13, 0.08),
            ],
            side * 2.45,
            "panel",
            24,
            3,
        )
    common.preview("s2-fittings", 22)


def build_high(parts):
    return tailless.surface_detail(parts, WING, EXIT)


def main():
    tailless.run("f47", 26, 2, build_low, build_high, 26)


if __name__ == "__main__":
    main()
