"""
Builds the Drift Crate (a box of goods under a balloon) and renders the one picture the map shows.

    python tools/art/crate.py

The model is made by tools/art/blender_scenery.py and kept in "Ventorum Working Images/blockers".
The picture is apps/mobile/assets/art/crate.png, SIZE pixels, with the ground under the crate at
ANCHOR. It has no shadow in it: the crate hangs in the air and bobs, so the map draws the shadow
on the ground itself. The same numbers are in IslandMap.tsx.
"""
import glob
import os
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
MODELS = os.path.normpath(os.path.join(ROOT, '..', 'Ventorum Working Images', 'blockers'))
OUT = os.path.join(ROOT, 'apps', 'mobile', 'assets', 'art', 'crate.png')

SIZE = (192, 320)
ANCHOR = (96, 288)
# Where the middle of a one-tile picture's ground is (as art.py lays a picture out).
GROUND = (192, 320)


def blender():
    found = sorted(glob.glob(r'C:\Program Files\Blender Foundation\Blender *\blender.exe'))
    if not found:
        raise SystemExit('Blender was not found in C:\\Program Files\\Blender Foundation.')
    return found[-1]


def run(args, **more):
    done = subprocess.run([blender(), *args], capture_output=True, text=True, **more)
    if done.returncode != 0 or 'RIG:' not in done.stdout:
        print(done.stdout[-2000:], done.stderr[-2000:])
        raise SystemExit('Blender did not finish.')


def main():
    os.makedirs(MODELS, exist_ok=True)
    model = os.path.join(MODELS, 'crate.blend')
    run(['-b', '--factory-startup', '-P', os.path.join(HERE, 'blender_scenery.py'), '--', MODELS])
    left, top = GROUND[0] - ANCHOR[0], GROUND[1] - ANCHOR[1]
    with tempfile.TemporaryDirectory() as temp:
        run(['-b', model, '-P', os.path.join(HERE, 'blender_textures.py'), '-P', os.path.join(HERE, 'blender_rig.py'), '--', 'render', 'crate', '1', '1', temp],
            env={**os.environ, 'VENTORUM_NO_SHADOW': '1'})
        picture = Image.open(os.path.join(temp, 'crate.png')).convert('RGBA')
        picture.crop((left, top, left + SIZE[0], top + SIZE[1])).save(OUT)
    print('wrote', OUT, SIZE)
    subprocess.run([sys.executable, os.path.join(HERE, 'art.py')], check=True, capture_output=True)


main()
