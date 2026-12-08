"""
Paints the rock of the island's edge: a strip seen face on, that repeats along its length.

    python tools/art/cliff.py          writes apps/mobile/assets/art/cliff.png

The game hangs it from every edge of the island that faces you. Its top is the top of the cliff
(dark earth under the grass), its bottom the deepest the rock goes; it must repeat left to right
without a seam. It covers SPAN tiles before it repeats.
"""
import os

import numpy as np
from PIL import Image

TILE = 128  # pixels along one tile's edge
SPAN = 4
W, H = TILE * SPAN, 192
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'mobile', 'assets', 'art', 'cliff.png')
rng = np.random.default_rng(11)


def wave(scale, rows=1):
    """Soft noise that wraps left to right: `rows` lines of it, values 0 to 1."""
    spectrum = np.fft.fft(rng.standard_normal((rows, W)), axis=1)
    keep = np.exp(-(np.fft.fftfreq(W)[None, :] * scale * 1.5) ** 2)
    field = np.real(np.fft.ifft(spectrum * keep, axis=1))
    field -= field.min()
    return field / field.max()


ROCK = np.array([128, 108, 88], dtype=np.float32)
EARTH = np.array([92, 66, 46], dtype=np.float32)
picture = np.zeros((H, W, 3), dtype=np.float32)
ys = np.arange(H)[:, None]

# Beds of rock lying one on another, each its own tone, their joins wandering up and down.
beds = 6
edges = [np.zeros(W)]
for b in range(1, beds):
    edges.append(H * b / beds + (wave(90)[0] - 0.5) * 26)
edges.append(np.full(W, H + 1.0))
tones = [1.0, 0.86, 1.08, 0.92, 1.02, 0.84]
bed = np.zeros((H, W), dtype=np.int32)
for b in range(beds):
    bed[(ys >= edges[b][None, :]) & (ys < edges[b + 1][None, :])] = b
shade = np.array(tones)[bed]

# Each bed is broken into blocks by upright cracks, placed afresh for each bed.
crack = np.zeros((H, W), dtype=bool)
for b in range(beds):
    x = int(rng.integers(0, 40))
    while x < W:
        lean = rng.uniform(-0.25, 0.25)
        rows = np.arange(H)
        cols = (x + (rows - edges[b].mean()) * lean).astype(int) % W
        inside = bed[rows, cols] == b
        crack[rows[inside], cols[inside]] = True
        crack[rows[inside], (cols[inside] + 1) % W] = True
        x += int(rng.integers(34, 90))
        shade[bed == b] *= 1.0  # (each block keeps its bed's tone)
join = np.zeros((H, W), dtype=bool)
for b in range(1, beds):
    line = np.abs(ys - edges[b][None, :]) < 1.6
    join |= line

picture[:] = ROCK[None, None, :] * shade[:, :, None]
picture[crack | join] *= 0.62
# A light edge under each join, as if the bed below catches the sun.
for b in range(1, beds):
    lit = (ys - edges[b][None, :] >= 1.6) & (ys - edges[b][None, :] < 4.5)
    picture[lit] *= 1.16

# Dark earth at the top, where the grass's roots are, with a ragged lower edge.
soil = 16 + (wave(26)[0] - 0.5) * 14
earth = ys < soil[None, :]
picture[earth] = EARTH
picture[(ys >= soil[None, :]) & (ys < soil[None, :] + 3)] *= 0.7

# Darker the deeper it goes.
picture *= (1.0 - 0.5 * (ys / H) ** 1.2)[:, :, None]

Image.fromarray(picture.clip(0, 255).astype(np.uint8), 'RGB').save(OUT)
print('painted', os.path.normpath(OUT), (W, H))
