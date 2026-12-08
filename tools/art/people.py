"""
Builds and renders every picture of your people for the rooms: each pose, for each tier.

    python tools/art/people.py            everything
    python tools/art/people.py 1 2        only those tiers

The poses and colours are in tools/art/blender_people.py. Models are kept in
"Ventorum Working Images/people"; pictures go to apps/mobile/assets/art as worker.png,
worker-walk1.png, worker-t1.png, worker-t1-walk1.png and so on.
"""
import glob
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
MODELS = os.path.normpath(os.path.join(ROOT, '..', 'Ventorum Working Images', 'people'))
ART = os.path.join(ROOT, 'apps', 'mobile', 'assets', 'art')
BLENDER = sorted(glob.glob(r'C:\Program Files\Blender Foundation\Blender *\blender.exe'))[-1]


def run(args):
    done = subprocess.run([BLENDER, *args], capture_output=True, text=True)
    if done.returncode != 0:
        print(done.stdout[-2000:], done.stderr[-2000:])
        raise SystemExit('Blender did not finish.')
    return done.stdout


def main():
    tiers = [int(t) for t in sys.argv[1:]] or [0, 1, 2]
    people = os.path.join(HERE, 'blender_people.py')
    poses = [line.split()[1:] for line in run(['-b', '--factory-startup', '-P', people, '--', 'list']).splitlines() if line.startswith('POSE ')]
    os.makedirs(MODELS, exist_ok=True)
    for tier in tiers:
        for pose, heading in poses:
            if pose.startswith(('pull', 'fan', 'chop')):
                continue  # only ever seen with a cart: tools/art/traffic.py
            name = 'worker' + (f'-t{tier}' if tier else '') + ('' if pose == 'stand' else f'-{pose}')
            model = os.path.join(MODELS, name + '.blend')
            run(['-b', '--factory-startup', '-P', people, '--', model, pose, heading, str(tier)])
            run(['-b', model, '-P', os.path.join(HERE, 'blender_rig.py'), '--', 'render-worker', name, ART])
            print('rendered', name, flush=True)
    subprocess.run([sys.executable, os.path.join(HERE, 'art.py')], check=True, capture_output=True)


main()
