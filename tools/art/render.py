"""
Buildings in 3D: start a Blender file for one, and render it into the game.

    python tools/art/render.py new driftNet      makes driftNet.blend, ready to model in
    python tools/art/render.py driftNet          renders its eight views and registers them

The .blend files live outside the repository, beside the Photoshop files, in
"Ventorum Working Images/buildings". Pictures go to the checkout the game is played from
(../Skybound-m2) when there is one, otherwise to this one.

A name can carry what art.py understands after the building's id: a level, a Roost's tier, a season
("dwelling-t1", "smelter-3", "dwelling-winter"). Each is its own .blend. The eight views are added here.
"""

import glob
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import art  # noqa: E402  (the sizes and names the game knows)

ROOT = art.ROOT
RIG = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender_rig.py')
TEXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender_textures.py')
MODELS = os.path.normpath(os.path.join(ROOT, '..', 'Ventorum Working Images', 'buildings'))
PLAYED = os.path.normpath(os.path.join(ROOT, '..', 'Skybound-m2'))


def blender():
    found = sorted(glob.glob(r'C:\Program Files\Blender Foundation\Blender *\blender.exe'))
    if not found:
        raise SystemExit('Blender was not found in C:\\Program Files\\Blender Foundation. Install it from blender.org.')
    return found[-1]


def size_of(name):
    if re.search(r'-v[0-7]$', name):
        raise SystemExit('Leave the view off the name: all eight are rendered from one model.')
    size = art.footprint_of(name)
    if size is None:
        raise SystemExit(f'"{name}" is not a building the game knows. The ids are: {", ".join(art.BUILDINGS)}')
    return size


def run(args):
    done = subprocess.run([blender(), *args], capture_output=True, text=True)
    lines = [line for line in done.stdout.splitlines() if line.startswith('RIG:')]
    if done.returncode != 0 or not lines:
        print(done.stdout[-3000:])
        print(done.stderr[-3000:])
        raise SystemExit('Blender did not finish. Its last words are above.')
    for line in lines:
        print(line[5:])


def main():
    args = sys.argv[1:]
    if len(args) == 2 and args[0] == 'new':
        name = args[1]
        w, h = size_of(name)
        os.makedirs(MODELS, exist_ok=True)
        path = os.path.join(MODELS, name + '.blend')
        if os.path.exists(path):
            raise SystemExit(f'{path} is already there. It was left alone.')
        run(['-b', '--factory-startup', '-P', RIG, '--', 'new', path, str(w), str(h)])
    elif len(args) == 1:
        name = args[0]
        w, h = size_of(name)
        path = os.path.join(MODELS, name + '.blend')
        if not os.path.exists(path):
            raise SystemExit(f'There is no {path}. Make it with: python tools/art/render.py new {name}')
        home = PLAYED if os.path.isdir(PLAYED) else ROOT
        out = os.path.join(home, 'apps', 'mobile', 'assets', 'art')
        run(['-b', path, '-P', TEXTURES, '-P', RIG, '--', 'render', name, str(w), str(h), out])
        subprocess.run([sys.executable, os.path.join(home, 'tools', 'art', 'art.py')], check=True)
    else:
        raise SystemExit(__doc__)


main()
