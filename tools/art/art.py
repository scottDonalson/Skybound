"""
The art pipeline.

    npm run art              register every picture in apps/mobile/assets/art with the game
    npm run art -- templates also (re)draw the blank templates in docs/art-templates

A picture is a PNG with a transparent background, named for what it shows:

    dwelling.png             a building, by its id (the ids are listed in docs/09-art-guide.md)
    dwelling-3.png           the same building at level 3 only
    dwelling-t1.png          a Roost of the second tier of people (t0 Drifters, t1 Riggers, t2 Windwrights)
    dwelling-t1-3.png        both
    blocker-cloudbank.png    a blocker
    keel.png, keel-rigged.png   the Keelstone

The game uses the most exact picture it has and falls back to the shape it
draws itself, so pictures can be added one at a time.
"""
import os
import re
import sys

from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
ART = os.path.join(ROOT, 'apps', 'mobile', 'assets', 'art')
REGISTRY = os.path.join(ROOT, 'apps', 'mobile', 'src', 'game', 'artRegistry.ts')
TEMPLATES = os.path.join(ROOT, 'docs', 'art-templates')

# Pixels across one tile in a picture. The game draws a tile 64 units wide and lets
# the player zoom to three times that, so four times is enough to stay sharp.
TILE = 256
# Clear height above the footprint for the building itself.
HEADROOM = 256

# Footprints, as in packages/content/src/defs.ts. Anything not listed stands on one tile.
SIZES = {
    'warehouse': (2, 1), 'loom': (2, 1), 'workshop': (2, 1), 'lampworks': (2, 1), 'bakehouse': (2, 1),
    'smelter': (2, 2), 'dock': (2, 2), 'shipyard': (2, 2),
}
BUILDINGS = [
    'driftNet', 'condenser', 'skyGarden', 'dwelling', 'windbreak', 'warehouse', 'oreCollector', 'smelter',
    'cottonField', 'loom', 'workshop', 'tradingPost', 'observatory', 'dock', 'resinTap', 'lampworks',
    'grainTerrace', 'bakehouse', 'shipyard',
]
BLOCKERS = ['cloudbank', 'thickCloudbank', 'overgrowth', 'rockfall', 'stormwall']


def canvas(w, h):
    """Width and height in pixels of the picture of something standing on w by h tiles."""
    return (w + h) * TILE // 2, (w + h) * TILE // 4 + HEADROOM


def footprint_of(name):
    """The tiles a picture's subject stands on, or None if the name is not one the game knows."""
    if name in ('keel', 'keel-rigged'):
        return (1, 1)
    if name.startswith('blocker-'):
        return (1, 1) if name[len('blocker-'):] in BLOCKERS else None
    m = re.fullmatch(r'([A-Za-z]+)(-t[0-2])?(-[1-4])?', name)
    if not m or m.group(1) not in BUILDINGS:
        return None
    if m.group(2) and m.group(1) != 'dwelling':
        return None
    return SIZES.get(m.group(1), (1, 1))


def register():
    os.makedirs(ART, exist_ok=True)
    names = sorted(f[:-4] for f in os.listdir(ART) if f.lower().endswith('.png'))
    kept = []
    for name in names:
        size = footprint_of(name)
        if size is None:
            print(f'  SKIPPED  {name}.png: not a name the game knows. See the list in docs/09-art-guide.md.')
            continue
        with Image.open(os.path.join(ART, name + '.png')) as image:
            width, height = image.size
            want_w, want_h = canvas(*size)
            note = ''
            if abs(width / height - want_w / want_h) > 0.02:
                note = f'  WARNING: {width}x{height} is not the shape of its template ({want_w}x{want_h}); it will sit wrongly on its tiles.'
            elif width < want_w // 2:
                note = f'  note: {width}x{height} is small; {want_w}x{want_h} stays sharp when zoomed in.'
            if image.mode not in ('RGBA', 'LA') and 'transparency' not in image.info:
                note += '  WARNING: no transparency: it will be drawn as a solid rectangle.'
            print(f'  ok       {name}.png{note}')
        kept.append(name)
    lines = [
        '/**',
        ' * Every picture in assets/art. Written by `npm run art`: do not edit by hand.',
        ' * Empty until there is art; the map draws its own shapes for anything not here.',
        ' */',
        'export const ART: Record<string, number> = {',
    ]
    lines += [f"  '{name}': require('../../assets/art/{name}.png')," for name in kept]
    lines += ['};', '']
    with open(REGISTRY, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines))
    print(f'{len(kept)} picture{"" if len(kept) == 1 else "s"} registered.')


def template(w, h, path):
    width, height = canvas(w, h)
    image = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    # The footprint: the ground the building stands on, at the bottom of the canvas.
    foot_h = (w + h) * TILE // 4
    top = height - foot_h
    # Corners of the w-by-h footprint, starting at the far one and going clockwise.
    far = (h * TILE // 2, top)
    right = (width, top + w * TILE // 4)
    near = (w * TILE // 2, height)
    left = (0, top + h * TILE // 4)
    draw.polygon([far, right, near, left], fill=(124, 196, 127, 110), outline=(40, 90, 50, 255))
    # Tile lines inside it.
    for i in range(1, w):
        a = (far[0] + (right[0] - far[0]) * i // w, far[1] + (right[1] - far[1]) * i // w)
        b = (left[0] + (near[0] - left[0]) * i // w, left[1] + (near[1] - left[1]) * i // w)
        draw.line([a, b], fill=(40, 90, 50, 160), width=2)
    for i in range(1, h):
        a = (far[0] + (left[0] - far[0]) * i // h, far[1] + (left[1] - far[1]) * i // h)
        b = (right[0] + (near[0] - right[0]) * i // h, right[1] + (near[1] - right[1]) * i // h)
        draw.line([a, b], fill=(40, 90, 50, 160), width=2)
    # A box of walls on it, to show the angle and a sensible height. Light comes from the upper left.
    inset = 0.14
    wall = 110

    def at(dx, dy, up=0):
        # Tile coordinates within the footprint to pixels.
        x = far[0] + (dx - dy) * TILE / 2
        y = far[1] + (dx + dy) * TILE / 4 - up
        return (x, y)

    n, e, s, wst = (inset, inset), (w - inset, inset), (w - inset, h - inset), (inset, h - inset)
    draw.polygon([at(*wst, wall), at(*s, wall), at(*s), at(*wst)], fill=(150, 110, 70, 90), outline=(60, 40, 20, 200))
    draw.polygon([at(*e, wall), at(*s, wall), at(*s), at(*e)], fill=(190, 150, 100, 90), outline=(60, 40, 20, 200))
    draw.polygon([at(*n, wall), at(*e, wall), at(*s, wall), at(*wst, wall)], fill=(230, 200, 150, 90), outline=(60, 40, 20, 200))
    draw.rectangle([0, 0, width - 1, height - 1], outline=(255, 0, 255, 255))
    draw.text((8, 8), f'{w}x{h} tiles   {width} x {height} px\nkeep the ground outline where it is\nlight from the upper left\ndelete this layer before exporting', fill=(255, 0, 255, 255))
    image.save(path)
    print(f'  {os.path.basename(path)}  {width}x{height}')


def templates():
    os.makedirs(TEMPLATES, exist_ok=True)
    for w, h in [(1, 1), (2, 1), (2, 2)]:
        template(w, h, os.path.join(TEMPLATES, f'template-{w}x{h}.png'))


if __name__ == '__main__':
    if 'templates' in sys.argv[1:]:
        templates()
    register()
