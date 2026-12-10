"""
The art pipeline.

    npm run art              register every picture in apps/mobile/assets/art with the game
    npm run art -- templates also (re)draw the blank templates in docs/art-templates

A picture is a PNG with a transparent background, named for what it shows:

    dwelling.png             a building, by its id (the ids are listed in docs/09-art-guide.md)
    dwelling-3.png           the same building at level 3 only
    dwelling-t1.png          a Roost of the second tier of people (t0 Drifters, t1 Riggers, t2 Windwrights)
    dwelling-t1-3.png        both
    dwelling-winter.png      the same building in one season (spring, summer, autumn, winter)
    dwelling-v1.png          the same building seen after the island is turned a quarter (v1, v2, v3)
    dwelling-v4.png          and from the four sides between: each of those an eighth of a turn on (v4 to v7)
    blocker-cloudbank.png    a blocker (and -v1 to -v7 for the other sides, as for a building)
    ground-oreVein.png       a patch of special ground, one tile, see-through at its edge (also painted by ground.py)
    ground.png               the island's grass, from straight above, repeating (tools/art/ground.py paints it)
    crew.png                 the crew who clear blockers, all in one sheet (tools/art/crew.py)
    crate.png                a Drift Crate under its balloon, without a shadow (tools/art/crate.py)
    traffic.png              the carts and buggies on the lanes, all in one sheet (tools/art/traffic.py)
    cliff.png                the rock of the island's edge, face on, repeating along its length (tools/art/cliff.py)
    keel.png, keel-rigged.png   the Keelstone
    room-smelter.png         the room inside a workplace, seen from above
    tool-condenser.png       a tool cut out of a room's painting, to be lifted and brought down (tools/art/room_tools.py)
    worker.png               one of your people, as seen in the rooms, standing
    worker-t1.png            one of the second tier of your people (t1, t2), in their own colour; poses follow as below
    worker-walk1.png         and in a pose: walk1 walk0 walk2, carry1 carry0 carry2 (all facing right),
                             and a job in two pictures, such as hammer1 hammer2 (tools/art/blender_people.py lists them)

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
# What the game is shipped with. The PNGs in ART are the masters: exact, and far too big to send to
# a phone. Each is packed here, a tenth of the size and looking the same, and it is the packed copy
# the game loads. Never edit a packed file: change the master and run this again.
PACKED = os.path.join(ROOT, 'apps', 'mobile', 'assets', 'packed')


def pack(name):
    """Makes the shipped copy of a picture if it is missing or older than its master. Returns its path from the registry."""
    master = os.path.join(ART, name + '.png')
    # The ground and the cliff repeat edge to edge, and lossy packing would leave a seam: they go as they are.
    if name == 'cliff' or name.startswith('ground'):
        return f'../../assets/art/{name}.png'
    # A room has no see-through parts, so it packs smallest as a JPEG; everything else keeps its transparency as WebP.
    ending = '.jpg' if name.startswith('room-') else '.webp'
    out = os.path.join(PACKED, name + ending)
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(master):
        with Image.open(master) as image:
            if ending == '.jpg':
                image.convert('RGB').save(out, 'JPEG', quality=88, optimize=True)
            else:
                image.convert('RGBA').save(out, 'WEBP', quality=90, method=6)
    return f'../../assets/packed/{name}{ending}'

TEMPLATES = os.path.join(ROOT, 'docs', 'art-templates')

# Pixels across one tile in a picture. The game draws a tile 64 units wide and lets
# the player zoom to three times that, so four times is enough to stay sharp.
TILE = 256
# Clear height above the footprint for the building itself.
HEADROOM = 256
# Room past the footprint for what hangs over the side of the island: a net, a gangway, a moored ship.
# SIDE on the left and on the right, FOOT below the ground's nearest corner.
SIDE = 64
FOOT = 128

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
# Workplaces: the buildings that have a room inside.
ROOMS = [
    'driftNet', 'condenser', 'skyGarden', 'oreCollector', 'smelter', 'cottonField', 'loom', 'workshop',
    'resinTap', 'lampworks', 'grainTerrace', 'bakehouse',
]
# A room is drawn three wide by two tall, whatever the phone.
ROOM = (1200, 800)
WORKER = (160, 224)
GROUND = (768, 768)
NODES = ['oreVein', 'fertileSoil', 'mistMeadow', 'amberGrove', 'terrace']
CLIFF = (512, 192)
TRAFFIC = (1152, 2592)
CREW = (896, 672)
CRATE = (192, 320)


def canvas(w, h):
    """Width and height in pixels of the picture of something standing on w by h tiles."""
    return (w + h) * TILE // 2 + 2 * SIDE, (w + h) * TILE // 4 + HEADROOM + FOOT


def footprint_of(name):
    """The tiles a picture's subject stands on, or None if the name is not one the game knows."""
    if name in ('keel', 'keel-rigged'):
        return (1, 1)
    if name.startswith('blocker-'):
        return (1, 1) if re.sub(r'-v[0-7]$', '', name[len('blocker-'):]) in BLOCKERS else None
    m = re.fullmatch(r'([A-Za-z]+)(-t[0-2])?(-[1-4])?(-(?:spring|summer|autumn|winter))?(-v[0-7])?', name)
    if not m or m.group(1) not in BUILDINGS:
        return None
    if m.group(2) and m.group(1) != 'dwelling':
        return None
    w, h = SIZES.get(m.group(1), (1, 1))
    # Seen from the side, a long building runs the other way across the picture.
    return (h, w) if m.group(5) in ('-v1', '-v3', '-v5', '-v7') else (w, h)


def wanted_size(name):
    """Width and height in pixels a picture of this name should have, or None if the game does not know the name."""
    if re.fullmatch(r'worker(-t[12])?(-(walk|carry)[012]|-(hammer|pick|haul|stoke|gather|weave|stir|scythe|knead)[12])?', name):
        return WORKER
    if name == 'ground':
        return GROUND
    if name.startswith('ground-'):
        return (128, 128) if name[len('ground-'):] in NODES else None
    if name == 'cliff':
        return CLIFF
    if name == 'traffic':
        return TRAFFIC
    if name == 'crew':
        return CREW
    if name == 'crate':
        return CRATE
    if name.startswith('room-'):
        return ROOM if name[len('room-'):] in ROOMS else None
    size = footprint_of(name)
    return None if size is None else canvas(*size)


def register():
    os.makedirs(ART, exist_ok=True)
    os.makedirs(PACKED, exist_ok=True)
    names = sorted(f[:-4] for f in os.listdir(ART) if f.lower().endswith('.png'))
    kept = []
    for name in names:
        if name.startswith('tool-') and name[len('tool-'):] in ROOMS:
            # Cut from a room, whatever size its tool is: where it goes is ROOM_TOOL in look.ts.
            print(f'  ok       {name}.png')
            kept.append(name)
            continue
        size = wanted_size(name)
        if size is None:
            print(f'  SKIPPED  {name}.png: not a name the game knows. See the list in docs/09-art-guide.md.')
            continue
        with Image.open(os.path.join(ART, name + '.png')) as image:
            width, height = image.size
            want_w, want_h = size
            note = ''
            if abs(width / height - want_w / want_h) > 0.02:
                note = f'  WARNING: {width}x{height} is not the shape of its template ({want_w}x{want_h}); it will sit wrongly on its tiles.'
            elif width < want_w // 2:
                note = f'  note: {width}x{height} is small; {want_w}x{want_h} stays sharp when zoomed in.'
            # A room fills its canvas; everything else stands on ground the game draws.
            if not name.startswith('room-') and name not in ('ground', 'cliff') and image.mode not in ('RGBA', 'LA') and 'transparency' not in image.info:
                note += '  WARNING: no transparency: it will be drawn as a solid rectangle.'
            print(f'  ok       {name}.png{note}')
        kept.append(name)
    lines = [
        '/**',
        ' * Every picture in assets/art, as packed for a phone in assets/packed. Written by `npm run art`: do not edit by hand.',
        ' * Empty until there is art; the map draws its own shapes for anything not here.',
        ' */',
        'export const ART: Record<string, number> = {',
    ]
    lines += [f"  '{name}': require('{pack(name)}')," for name in kept]
    # A packed picture whose master has gone is no longer wanted.
    for file in os.listdir(PACKED):
        if os.path.splitext(file)[0] not in kept:
            os.remove(os.path.join(PACKED, file))
    lines += ['};', '']
    with open(REGISTRY, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines))
    print(f'{len(kept)} picture{"" if len(kept) == 1 else "s"} registered.')


def template(w, h, path):
    width, height = canvas(w, h)
    image = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    # The footprint: the ground the building stands on, with room left round it for an overhang.
    foot_h = (w + h) * TILE // 4
    top = height - FOOT - foot_h
    # Corners of the w-by-h footprint, starting at the far one and going clockwise.
    far = (SIDE + h * TILE // 2, top)
    right = (width - SIDE, top + w * TILE // 4)
    near = (SIDE + w * TILE // 2, height - FOOT)
    left = (SIDE, top + h * TILE // 4)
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
    draw.text((8, 8), f'{w}x{h} tiles   {width} x {height} px\nkeep the ground outline where it is; only an overhang goes past it\nlight from the upper left\ndelete this layer before exporting', fill=(255, 0, 255, 255))
    image.save(path)
    print(f'  {os.path.basename(path)}  {width}x{height}')


def room_template(path):
    """Where things stand in a room: the three stations, the ways between them, and where the crew works."""
    width, height = ROOM
    image = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    mid = int(height * 0.46)
    pad = 110
    lane = (60, 120, 200, 70)
    # The ways the carriers walk: in to the middle, and from the middle out.
    draw.rectangle([int(width * 0.15) + pad, mid - 80, int(width * 0.5) - pad, mid + 80], fill=lane)
    draw.rectangle([int(width * 0.5) + pad, mid - 80, int(width * 0.85) - pad, mid + 80], fill=lane)
    # Where the crew stands to work: above and below the middle station.
    draw.rectangle([int(width * 0.5) - 230, mid - 250, int(width * 0.5) + 230, mid - 130], fill=(230, 160, 60, 70))
    draw.rectangle([int(width * 0.5) - 230, mid + 130, int(width * 0.5) + 230, mid + 250], fill=(230, 160, 60, 70))
    for share, label in [(0.15, '1 bringing in'), (0.5, '2 working'), (0.85, '3 sending out')]:
        x = int(width * share)
        draw.rectangle([x - pad, mid - pad, x + pad, mid + pad], fill=(124, 196, 127, 110), outline=(40, 90, 50, 255), width=3)
        draw.text((x - pad + 8, mid - pad + 8), label, fill=(20, 60, 30, 255))
    # The game writes each station's name under it and a banner along the bottom.
    draw.rectangle([0, mid + pad + 10, width - 1, mid + pad + 90], outline=(255, 0, 255, 160))
    draw.text((8, mid + pad + 14), 'the game writes the station names here', fill=(255, 0, 255, 255))
    draw.rectangle([0, 0, width - 1, height - 1], outline=(255, 0, 255, 255))
    draw.text((8, 8), f'a room   {width} x {height} px   seen from straight above\ngreen: the three stations   blue: where carriers walk   orange: where the crew works\nfill the whole canvas: a room has no transparent parts\ndelete this layer before exporting', fill=(255, 0, 255, 255))
    image.save(path)
    print(f'  {os.path.basename(path)}  {width}x{height}')


def worker_template(path):
    width, height = WORKER
    image = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.ellipse([44, 20, 116, 92], outline=(40, 90, 50, 255), fill=(124, 196, 127, 110), width=3)
    draw.rounded_rectangle([30, 86, 130, 204], radius=40, outline=(40, 90, 50, 255), fill=(124, 196, 127, 110), width=3)
    draw.rectangle([0, 0, width - 1, height - 1], outline=(255, 0, 255, 255))
    draw.text((6, 4), f'{width}x{height}  from above', fill=(255, 0, 255, 255))
    image.save(path)
    print(f'  {os.path.basename(path)}  {width}x{height}')


def templates():
    os.makedirs(TEMPLATES, exist_ok=True)
    for w, h in [(1, 1), (2, 1), (2, 2)]:
        template(w, h, os.path.join(TEMPLATES, f'template-{w}x{h}.png'))
    room_template(os.path.join(TEMPLATES, 'template-room.png'))
    worker_template(os.path.join(TEMPLATES, 'template-worker.png'))


if __name__ == '__main__':
    if 'templates' in sys.argv[1:]:
        templates()
    register()
