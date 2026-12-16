"""blender -b --factory-startup --python-exit-code 1 -P scripts/blender/fx.py"""

import sys

sys.dont_write_bytecode = True
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import math
import numpy as np
import bpy
import assetkit as k

"""Orthographic integration of procedural density and emission along parallel rays."""
k.start("fx")
rng = np.random.default_rng(27)


def field(size):
    return sum(
        k.noise(size, size, n, n, rng) * f
        for n, f in [(5, 1), (11, 0.62), (22, 0.4), (44, 0.25), (88, 0.14), (176, 0.08)]
    ).astype(np.float32)


texture = field(512)
heat = field(256)
Y, X = np.mgrid[0:256, 0:256].astype(np.float32)
x = (X - 127.5) / 128
y = (127.5 - Y) / 128
clip = lambda z: np.clip(z, 0, 1)
border = clip((0.99 - np.maximum(abs(x), abs(y))) * 12)


def turbulence(u, v):
    # Bilinear sampling on a periodic plane. Different shears for each octave in depth.
    u = u % 512
    v = v % 512
    i = u.astype(np.int32)
    j = v.astype(np.int32)
    a = (u - i).astype(np.float32)
    b = (v - j).astype(np.float32)
    return (1 - b) * ((1 - a) * texture[j, i] + a * texture[j, (i + 1) % 512]) + b * (
        (1 - a) * texture[(j + 1) % 512, i] + a * texture[(j + 1) % 512, (i + 1) % 512]
    )


def frame(kind, t):
    fire = kind == "fire"
    water = kind == "splash"
    blast = kind == "explosion"
    flak = kind == "flak"
    phase = math.tau * (t % 1)
    lift = 0.13 * t
    if fire:
        u = x + 0.08 * np.sin(6 * y - phase)
        v = np.maximum(y + 0.94, 0)
        drift = (t % 1) * 512
        r = 0.91
    elif water:
        u = x
        v = y + 0.96
        r = 0.14 + 1.42 * np.sin(math.pi * t**0.72)
        drift = 180 * t
    else:
        r = 0.085 + 0.64 * (1 - math.exp(-(10 if blast or flak else 4) * t))
        u = x / r
        v = (y - lift) / r
        drift = 135 * t + (0 if blast else 147 if flak else 276)
    color = np.zeros((256, 256, 3), np.float32)
    alpha = np.zeros_like(x)
    for z in np.linspace(0.95, -0.95, 16, dtype=np.float32):
        n = turbulence(u * 171 + 193 + z * 95, v * 171 + 207 - drift + z * 39)
        n += 0.52 * turbulence(u * 339 - z * 176, v * 339 + z * 101 - drift * 2)
        if fire:
            density = 1.13 - (u / 0.49) ** 2 - (v * 0.69) ** 1.5 - z * z + 0.32 * n
            light = clip(0.48 + 0.5 * density - 0.29 * v + 0.07 * n)
        elif water:
            density = (
                0.88
                - (u / (0.13 + 0.075 * v + 0.06 * t)) ** 2
                - ((v - 0.33 * r) / (0.57 * r)) ** 2
                - z * z
                + 0.25 * n
            )
            density = np.maximum(
                density,
                1
                - (abs(u) / (0.32 + 0.62 * t)) ** 2
                - (v / 0.21) ** 2
                - z * z
                + 0.31 * n,
            )
            # Narrow core and the curling sheets that peel away from it.
            sheet = abs(u) - 0.48 * v**2 - 0.04 * n
            density = np.maximum(
                density,
                0.87 - (sheet / 0.065) ** 2 - (v / (r * 0.72)) ** 2 - z * z + 0.26 * n,
            )
            density = np.maximum(
                density, 0.94 - (u / 0.1) ** 2 - (v / r) ** 2 - z * z + 0.18 * n
            )
            light = clip(0.77 + 0.14 * n + 0.18 * z)
        else:
            density = 0.82 - u * u - v * v - z * z + 0.22 * n
            if flak:
                density += 0.14 * np.cos(np.arctan2(v, u) * 13 + n) * np.hypot(u, v)
            light = clip(0.42 + 0.27 * (v - u) + 0.23 * z + 0.12 * n)
        a = clip(density * 0.71) * (1 - alpha)
        if water:
            rgb = (0.63 + 0.37 * light)[:, :, None] * np.array(
                [211, 235, 249], np.float32
            )
        else:
            grey = (
                18 + light * 48
                if flak
                else 32 + light * 60
                if blast
                else 57 + light * 141
            )
            rgb = grey[:, :, None] * np.array([1, 0.99, 0.98], np.float32)
            if fire or blast:
                temp = (
                    light if fire else clip(1.07 - 2.13 * t + 0.15 * n + 0.25 * density)
                )
                glow = np.stack(
                    [
                        clip(temp * 3.2),
                        clip((temp - 0.18) * 1.7),
                        clip((temp - 0.55) * 2.25),
                    ],
                    2,
                )
                rgb = rgb * (1 - clip(temp * 3)[:, :, None]) + glow * 255
        color += a[:, :, None] * rgb
        alpha += a
    fade = border * (1 if fire else clip((1 - t) * 2.45))
    if blast:
        color *= fade[:, :, None]
    else:
        color /= np.maximum(alpha[:, :, None], 1e-5)
    if water:
        spray = np.random.default_rng(22)
        dx = spray.normal(0, 0.92, 1700) * t
        dy = t * (spray.uniform(2, 7.2, 1700) - 7.4 * t)
        visible = (abs(dx) < 0.97) & (dy > 0) & (dy < 1.89)
        ij = (
            (250 - 128 * dy[visible]).astype(int),
            (128 + 128 * dx[visible]).astype(int),
        )
        mist = np.zeros_like(x)
        np.add.at(mist, ij, 0.74)
        mist = clip(mist + 0.4 * np.roll(mist, 1, 0) + 0.28 * np.roll(mist, 1, 1))
        color += mist[:, :, None] * (249 - color)
        alpha += mist * (1 - alpha)
    return np.dstack([color, 255 * alpha * fade])


def save(name, pixels, n, pivot):
    path = k.webp(name + (f"_{n}x{n}" if n > 1 else ""), pixels)
    file = "fx/" + path.name
    k.ship(file, path.read_bytes(), 3000000 if n == 8 else 900000)
    k.info["fx"][name] = dict(
        file=file,
        cols=n,
        rows=n,
        frames=n * n,
        fps=30 if n > 1 else 0,
        pivot=pivot,
        premultiplied=name == "explosion",
        loop=name == "fire",
    )
    # Use the fourth animation phase in a scale preview.
    idx = n * n // 4
    tile = k.rect(idx, n, n)
    mat = k.material(name, path, n > 1)
    mesh = k.Mesh()
    mesh.face([(-3, 0, 0), (3, 0, 0), (3, 0, 6), (-3, 0, 6)], tile)
    ob = mesh.build(name, mat)
    k.preview(name, [ob])


for kind in ["explosion", "smoke", "fire", "flak", "splash"]:
    n = 8 if kind in ["explosion", "smoke"] else 4
    atlas = np.empty((256 * n, 256 * n, 4), np.float32)
    for j in range(n * n):
        row, col = divmod(j, n)
        data = frame(kind, j / (n * n if kind == "fire" else n * n - 1))
        assert np.isfinite(data).all()
        atlas[row * 256 : (row + 1) * 256, col * 256 : (col + 1) * 256] = data
    if kind == "fire":
        assert np.allclose(frame(kind, 0), frame(kind, 1), atol=0.1)
    save(kind, atlas, n, "bottom" if kind in ["fire", "splash"] else "center")
save("heat_noise", np.repeat((127 + 38 * heat)[:, :, None], 3, axis=2), 1, "center")
k.finish()
