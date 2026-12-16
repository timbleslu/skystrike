"""Pack CC0 Poly Haven photo textures into the terrain shader's 3-texture layout.

  python3 scripts/tex/pack_terrain.py <srcdir>
srcdir holds <asset>_diff.jpg + <asset>_nor.jpg (Poly Haven 1k diffuse/'col' and nor_gl,
from BASE + <asset>/...). License: CC0 (assets/tex/CREDITS.md).

Output (assets/tex/, same channel layout as the procedural bake in js/gfx-textures.js):
  terrain_detail.webp  RGBA = luminance detail of grass, rock, sand, snow
  terrain_norm1.webp   RGBA = grass normal.xy, sand normal.xy   (OpenGL +Y)
  terrain_norm2.webp   RGBA = rock normal.xy, snow normal.xy
Colour comes from the per-biome vertex palette, so only luminance is kept. Each layer is
high-passed (low-frequency blotches make the tiling obvious from altitude) and its
mean/contrast matched to what the shader was tuned against.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
BASE = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/'
# layer: (asset, diffuse file suffix, target mean, target std, normal strength)
SOURCES = {
    'grass': ('aerial_grass_rock', 'diff', 0.60, 0.15, 1.0),
    'rock':  ('rock_face',         'diff', 0.56, 0.17, 1.2),
    'sand':  ('coast_sand_01',     'diff', 0.57, 0.08, 0.8),
    'snow':  ('snow_field_aerial', 'diff', 0.76, 0.07, 0.7),
}
S = 1024


def blur_wrap(a, sigma):
    """Gaussian blur with wrap-around (keeps the texture tileable) via FFT."""
    fy = np.fft.fftfreq(a.shape[0])[:, None]
    fx = np.fft.fftfreq(a.shape[1])[None, :]
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


def load(path, mode):
    im = Image.open(path).convert(mode)
    if im.size != (S, S):
        im = im.resize((S, S), Image.LANCZOS)
    return np.asarray(im, dtype=np.float32) / 255.0


def lum_layer(src, asset, suffix, mean, std):
    rgb = load(src / f'{asset}_{suffix}.jpg', 'RGB')
    L = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    L = L - blur_wrap(L, 90.0)                     # remove blotches larger than ~1/10 tile
    L = (L - L.mean()) / max(L.std(), 1e-4)
    return np.clip(mean + L * std, 0, 1)


def nrm_layer(src, asset, k):
    n = load(src / f'{asset}_nor.jpg', 'RGB')[..., :2] * 2 - 1
    n = n - np.dstack([blur_wrap(n[..., i], 90.0) for i in (0, 1)])   # flatten large-scale tilt
    return np.clip(n * k * 0.5 + 0.5, 0, 1)


def save(arr, name):
    out = ROOT / 'assets' / 'tex' / name
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray((arr * 255 + 0.5).astype(np.uint8), 'RGBA').save(out, 'WEBP', quality=90, method=6, exact=True)
    print(name, out.stat().st_size // 1024, 'KB')


def main(src):
    src = Path(src)
    L = {k: lum_layer(src, a, s, m, d) for k, (a, s, m, d, _) in SOURCES.items()}
    N = {k: nrm_layer(src, a, ns) for k, (a, _, _, _, ns) in SOURCES.items()}
    save(np.dstack([L['grass'], L['rock'], L['sand'], L['snow']]), 'terrain_detail.webp')
    save(np.dstack([N['grass'], N['sand']]), 'terrain_norm1.webp')
    save(np.dstack([N['rock'], N['snow']]), 'terrain_norm2.webp')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
