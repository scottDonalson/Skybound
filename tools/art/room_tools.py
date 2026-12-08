"""
Cuts the tools that move out of the room paintings, so the game can lift each one off its painting
and bring it down again: the axe in the Condenser's chopping block, the hammer in the Ore Pit's tray.

    python tools/art/room_tools.py      writes tool-<building>.png beside the rooms, and prints
                                        where each belongs (the numbers for ROOM_TOOL in look.ts)

A tool is an outline traced round it on the room's picture, in that picture's pixels (1200 by 800).
If a room is repainted, retrace its outline here and run this again.
"""
import os

from PIL import Image, ImageDraw, ImageFilter

ART = os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'mobile', 'assets', 'art')

TOOLS = {
    # building: (outline, its middle: the tool grows from here as it is lifted, so it always hides its own painting)
    'condenser': (
        [(115, 362), (163, 303), (160, 289), (173, 278), (222, 313), (194, 343), (189, 329), (185, 314), (136, 377)],
        (170, 325),
    ),
    'oreCollector': (
        [(604, 360), (620, 351), (626, 358), (626, 362), (655, 406), (650, 413), (646, 411), (618, 367), (609, 369)],
        (628, 378),
    ),
}
ROOM_FOR = 4  # the outline is drawn this many times too big and shrunk, for a smooth edge
MARGIN = 3

for building, (outline, grip) in TOOLS.items():
    room = Image.open(os.path.join(ART, f'room-{building}.png')).convert('RGBA')
    xs, ys = [p[0] for p in outline], [p[1] for p in outline]
    box = (min(xs) - MARGIN, min(ys) - MARGIN, max(xs) + MARGIN, max(ys) + MARGIN)
    w, h = box[2] - box[0], box[3] - box[1]
    mask = Image.new('L', (w * ROOM_FOR, h * ROOM_FOR), 0)
    ImageDraw.Draw(mask).polygon([((x - box[0]) * ROOM_FOR, (y - box[1]) * ROOM_FOR) for x, y in outline], fill=255)
    mask = mask.resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.5))
    tool = room.crop(box)
    tool.putalpha(mask)
    tool.save(os.path.join(ART, f'tool-{building}.png'))
    print(f"  {building}: {{ x: {box[0]}, y: {box[1]}, w: {w}, h: {h}, midX: {grip[0]}, midY: {grip[1]} }},")
