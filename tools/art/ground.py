"""
Paints the island's grass: one square picture, seen from straight above, that repeats without a seam.

    python tools/art/ground.py          writes apps/mobile/assets/art/ground.png

The game lays it over the island through the same view the tiles are drawn with, so one picture
serves every angle. It covers SPAN tiles each way before it repeats. To paint your own, keep the
size, keep it seamless (Photoshop: Filter > Other > Offset, then mend the cross), and keep its
overall colour near the game's plain green so the seasons still tint it as before.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TILE = 128  # pixels across one tile
SPAN = 6  # tiles before the picture repeats
SIZE = TILE * SPAN
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'mobile', 'assets', 'art', 'ground.png')

BASE = np.array([124, 196, 127], dtype=np.float32)  # GROUND.plain in look.ts
rng = np.random.default_rng(7)


def noise(scale):
    """Soft noise that wraps at the edges, with blobs about `scale` pixels across. Values 0 to 1."""
    spectrum = np.fft.fft2(rng.standard_normal((SIZE, SIZE)))
    fx = np.fft.fftfreq(SIZE)[:, None]
    fy = np.fft.fftfreq(SIZE)[None, :]
    keep = np.exp(-((fx ** 2 + fy ** 2) * (scale * 1.5) ** 2))
    field = np.real(np.fft.ifft2(spectrum * keep))
    field -= field.min()
    return field / field.max()


def bands(field, steps):
    """Flat steps in place of a smooth blend: the look of paint laid on in patches."""
    return np.floor(field * steps).clip(0, steps - 1) / (steps - 1)


# Big patches of lighter and darker grass, in flat tones, with a finer mottle inside them.
broad = bands(noise(120), 4)
fine = bands(noise(34), 3)
tone = 0.90 + 0.14 * broad + 0.06 * fine
warm = noise(170)  # some patches lean yellow, some blue-green
picture = BASE[None, None, :] * tone[:, :, None]
picture[:, :, 0] += (warm - 0.5) * 26
picture[:, :, 2] -= (warm - 0.5) * 22

# A few worn patches where the earth shows through.
worn = noise(70)
bare = np.clip((worn - 0.80) / 0.05, 0, 1)[:, :, None]
earth = np.array([150, 146, 96], dtype=np.float32)
picture = picture * (1 - bare * 0.55) + earth[None, None, :] * bare * 0.55

image = Image.fromarray(picture.clip(0, 255).astype(np.uint8), 'RGB')

# Tufts, clover and the odd flower, drawn on a sheet three times as big so nothing is cut at a seam.
sheet = Image.new('RGBA', (SIZE * 3, SIZE * 3), (0, 0, 0, 0))
draw = ImageDraw.Draw(sheet)


def everywhere(x, y):
    return [(x + dx * SIZE, y + dy * SIZE) for dx in (0, 1, 2) for dy in (0, 1, 2)]


for _ in range(SPAN * SPAN * 9):  # tufts: three short blades
    x, y = rng.uniform(0, SIZE, 2)
    light = rng.random() < 0.5
    colour = (168, 224, 150, 235) if light else (78, 150, 92, 235)
    reach = rng.uniform(7, 12)
    for px, py in everywhere(x, y):
        for lean in (-0.5, 0.0, 0.5):
            draw.line([(px, py), (px + lean * reach, py - reach * (1 - abs(lean) * 0.3))], fill=colour, width=3)
for _ in range(SPAN * SPAN * 2):  # clover: a dark round clump
    x, y = rng.uniform(0, SIZE, 2)
    r = rng.uniform(5, 9)
    for px, py in everywhere(x, y):
        for ox, oy in ((-r * 0.6, 0), (r * 0.6, 0), (0, -r * 0.6)):
            draw.ellipse([px + ox - r * 0.6, py + oy - r * 0.6, px + ox + r * 0.6, py + oy + r * 0.6], fill=(86, 160, 100, 230))
for _ in range(SPAN * SPAN):  # flowers
    x, y = rng.uniform(0, SIZE, 2)
    colour = [(255, 250, 235, 255), (255, 224, 120, 255), (236, 170, 210, 255)][rng.integers(0, 3)]
    for px, py in everywhere(x, y):
        draw.ellipse([px - 4, py - 4, px + 4, py + 4], fill=colour)
        draw.ellipse([px - 1.5, py - 1.5, px + 1.5, py + 1.5], fill=(232, 160, 60, 255))
for _ in range(SPAN * 2):  # pebbles
    x, y = rng.uniform(0, SIZE, 2)
    r = rng.uniform(4, 7)
    for px, py in everywhere(x, y):
        draw.ellipse([px - r, py - r * 0.8, px + r, py + r * 0.8], fill=(150, 156, 150, 255))
        draw.ellipse([px - r * 0.6, py - r * 0.7, px + r * 0.3, py], fill=(186, 192, 184, 255))

middle = sheet.crop((SIZE, SIZE, SIZE * 2, SIZE * 2))
image = Image.alpha_composite(image.convert('RGBA'), middle).convert('RGB')
image.save(OUT)
print('painted', os.path.normpath(OUT), image.size)


# ---------------------------------------------------------------------------
# The special ground: a patch for each kind of tile that something particular can be built on.
# One tile each (TILE pixels square), with a ragged see-through edge so the grass shows round it.
# ---------------------------------------------------------------------------

def patch(kind, paint):
    rng2 = np.random.default_rng(sum(map(ord, kind)))
    ys, xs = np.mgrid[0:TILE, 0:TILE].astype(np.float32)
    picture = np.zeros((TILE, TILE, 3), dtype=np.float32)
    paint(picture, xs, ys, rng2)
    # A rounded square that stops short of the tile's edge (the lanes run there), its rim uneven.
    wobble = (rng2.standard_normal((TILE, TILE)).astype(np.float32))
    wobble = np.asarray(Image.fromarray(((wobble - wobble.min()) / (wobble.max() - wobble.min()) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), dtype=np.float32) / 255
    dx, dy = np.abs(xs - TILE / 2 + 0.5), np.abs(ys - TILE / 2 + 0.5)
    reach = (np.maximum(dx, dy) ** 4 + (np.minimum(dx, dy) ** 4) * 0.6) ** 0.25
    alpha = np.clip((TILE * 0.39 + (wobble - 0.5) * 22 - reach) / 4.0, 0, 1)
    out = np.dstack([picture.clip(0, 255), alpha * 255]).astype(np.uint8)
    path = os.path.join(os.path.dirname(OUT), f'ground-{kind}.png')
    Image.fromarray(out, 'RGBA').save(path)
    print('painted', os.path.normpath(path))


def speckle(picture, rng2, colour, count, size):
    image = Image.fromarray(picture.clip(0, 255).astype(np.uint8), 'RGB')
    draw = ImageDraw.Draw(image)
    for _ in range(count):
        x, y = rng2.uniform(8, TILE - 8, 2)
        r = rng2.uniform(size * 0.6, size * 1.3)
        draw.ellipse([x - r, y - r * 0.8, x + r, y + r * 0.8], fill=colour)
    picture[:] = np.asarray(image, dtype=np.float32)


def soil(picture, xs, ys, rng2):
    # Tilled earth: dark furrows and lighter ridges, with a few green shoots.
    ridge = 0.5 + 0.5 * np.sin((ys + np.sin(xs / 17.0) * 2.5) / TILE * np.pi * 2 * 7)
    picture[:] = np.array([112, 78, 48], dtype=np.float32)[None, None, :] * (0.78 + 0.34 * ridge)[:, :, None]
    speckle(picture, rng2, (120, 190, 96), 9, 3)


def ore(picture, xs, ys, rng2):
    # Bare rock, cracked into slabs, with seams of blue-grey ore and a glint here and there.
    cell = (np.floor((xs + ys * 0.35) / 26) * 7 + np.floor((ys - xs * 0.2) / 22) * 13) % 5
    picture[:] = np.array([126, 132, 142], dtype=np.float32)[None, None, :] * (0.86 + 0.07 * cell)[:, :, None]
    crack = (np.abs(((xs + ys * 0.35) % 26) - 13) > 12) | (np.abs(((ys - xs * 0.2) % 22) - 11) > 10.2)
    picture[crack] *= 0.68
    seam = np.abs(np.sin((xs * 0.8 - ys) / 19.0) * 9 + ((xs + ys) % 47) - 23) < 3.2
    picture[seam & ~crack] = np.array([70, 98, 150], dtype=np.float32)
    speckle(picture, rng2, (196, 214, 240), 10, 2)


def meadow(picture, xs, ys, rng2):
    # A mist meadow: pale grass thick with lilac and white flowers.
    picture[:] = np.array([150, 196, 160], dtype=np.float32)
    picture *= (0.93 + 0.1 * np.sin(xs / 11.0) * np.cos(ys / 13.0))[:, :, None]
    speckle(picture, rng2, (168, 130, 214), 40, 3.2)
    speckle(picture, rng2, (236, 228, 250), 24, 2.4)
    speckle(picture, rng2, (120, 92, 180), 14, 2.2)


def grove(picture, xs, ys, rng2):
    # An amber grove's floor: ochre earth under fallen golden leaves.
    picture[:] = np.array([170, 128, 66], dtype=np.float32)
    picture *= (0.92 + 0.1 * np.sin((xs + ys) / 15.0))[:, :, None]
    speckle(picture, rng2, (232, 160, 40), 34, 4.0)
    speckle(picture, rng2, (250, 206, 96), 20, 3.0)
    speckle(picture, rng2, (150, 86, 34), 14, 3.0)


def terrace(picture, xs, ys, rng2):
    # Terraced ground: level steps one below another, each with a shadowed lip.
    step = (ys / TILE * 5.0) % 1.0
    picture[:] = np.array([196, 190, 108], dtype=np.float32)[None, None, :] * (0.86 + 0.22 * step)[:, :, None]
    picture[step < 0.12] *= 0.66
    speckle(picture, rng2, (226, 214, 120), 16, 2.4)


for kind, paint in [('fertileSoil', soil), ('oreVein', ore), ('mistMeadow', meadow), ('amberGrove', grove), ('terrace', terrace)]:
    patch(kind, paint)
