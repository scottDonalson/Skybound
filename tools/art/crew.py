"""
Builds the crew who clear blockers, and renders them into one sheet the game cuts its pictures from:
someone in a yellow tunic and a straw hat, wafting cloud away with a paddle, cutting growth with a
billhook, or breaking rock with a pick. Two pictures of each (wound up, then struck), from the
eight sides.

    python tools/art/crew.py

The models are made by tools/art/blender_people.py and kept in "Ventorum Working Images/people".
The sheet is apps/mobile/assets/art/crew.png: a row for each of ROWS, a column for each view, every
cell CELL pixels square with the ground under their feet at ANCHOR. The same numbers are in
IslandMap.tsx.
"""
import glob
import os
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
MODELS = os.path.normpath(os.path.join(ROOT, '..', 'Ventorum Working Images', 'people'))
OUT = os.path.join(ROOT, 'apps', 'mobile', 'assets', 'art', 'crew.png')

ROWS = ['crew-fan1', 'crew-fan2', 'crew-chop1', 'crew-chop2', 'crew-pick1', 'crew-pick2']
TIERS = 1
CELL = 112
ANCHOR = (56, 92)
# Where the middle of a one-tile picture's ground is (as art.py lays a picture out).
GROUND = (192, 320)


def blender():
    found = sorted(glob.glob(r'C:\Program Files\Blender Foundation\Blender *\blender.exe'))
    if not found:
        raise SystemExit('Blender was not found in C:\\Program Files\\Blender Foundation.')
    return found[-1]


def run(args):
    done = subprocess.run([blender(), *args], capture_output=True, text=True)
    if done.returncode != 0 or 'RIG:' not in done.stdout:
        print(done.stdout[-2000:], done.stderr[-2000:])
        raise SystemExit('Blender did not finish.')


def main():
    os.makedirs(MODELS, exist_ok=True)
    sheet = Image.new('RGBA', (CELL * 8, CELL * len(ROWS) * TIERS), (0, 0, 0, 0))
    left, top = GROUND[0] - ANCHOR[0], GROUND[1] - ANCHOR[1]
    with tempfile.TemporaryDirectory() as temp:
        for row, name in enumerate(ROWS * TIERS):
            tier = row // len(ROWS)
            model = os.path.join(MODELS, name + (f'-t{tier}' if tier else '') + '.blend')
            run(['-b', '--factory-startup', '-P', os.path.join(HERE, 'blender_people.py'), '--', model, name, '0', str(tier)])
            run(['-b', model, '-P', os.path.join(HERE, 'blender_rig.py'), '--', 'render', name, '1', '1', temp])
            for view in range(8):
                picture = Image.open(os.path.join(temp, name + ('' if view == 0 else f'-v{view}') + '.png')).convert('RGBA')
                sheet.paste(picture.crop((left, top, left + CELL, top + CELL)), (view * CELL, row * CELL))
            print('rendered', name, 'tier', tier, flush=True)
    sheet.save(OUT)
    print('wrote', OUT, sheet.size)
    subprocess.run([sys.executable, os.path.join(HERE, 'art.py')], check=True, capture_output=True)


main()
