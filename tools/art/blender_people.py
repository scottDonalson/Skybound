"""
Runs inside Blender: builds one of your people in a pose, as a file that blender_rig.py can render.

    blender -b --factory-startup -P blender_people.py -- <file.blend> <pose> [heading] [tier]
    blender -b --factory-startup -P blender_people.py -- list        prints every pose and its heading
    blender -b --factory-startup -P blender_people.py -- <file.blend> cart-walk1-loaded
        a vehicle for the lanes of the map, facing +X: cart-walk1 or cart-walk2 (someone pulling a
        handcart, mid-stride) or buggy (a little land yacht), then -loaded or -empty.
        tools/art/traffic.py makes and renders them all.
    blender -b --factory-startup -P blender_people.py -- <file.blend> crew-fan1
        one of the crew who clear blockers, small and facing +X, in a yellow tunic and a straw hat:
        crew-fan1/2 (wafting cloud away), crew-chop1/2 (cutting growth), crew-pick1/2 (breaking rock).
        tools/art/crew.py makes and renders them all.

Heading is degrees turned from facing the camera: 0 faces it, 90 faces right, -90 left, 180 away.
Tier is which of your people they are, 0 to 2: it is the colour of their tunic, matching the roof
of the Roost they live in (rust, blue, purple).

Walking and carrying are three pictures each, shown as 1, 0, 2, 0: a stride, feet passing, the
other stride, feet passing. A job at the bench is two pictures, 1 then 2: wound up, then struck.
Which job goes with which workplace is GESTURE in apps/mobile/src/game/look.ts.

The figure is 1.7 m tall with a big head and thick limbs: in a room it is about a centimetre high,
and anything finer would not be seen. It is put together afresh for each pose, from the numbers
below, so changing a colour or a size here changes every pose alike.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

COLOURS = {
    'skin': (0.82, 0.50, 0.27),
    'tunic': (0.60, 0.15, 0.05),
    'trousers': (0.07, 0.09, 0.14),
    'boots': (0.07, 0.035, 0.02),
    'hair': (0.045, 0.025, 0.015),
    'crate': (0.58, 0.36, 0.13),
    'iron': (0.10, 0.10, 0.12),
    'rope': (0.72, 0.60, 0.36),
    'pale': (0.90, 0.84, 0.66),
}

# The tunic of each tier of your people, in the order of the tiers: as the roofs of their Roosts.
TUNICS = [(0.60, 0.15, 0.05), (0.05, 0.21, 0.55), (0.24, 0.09, 0.58)]
# The crew who clear blockers are nobody's tier: yellow, to be seen against cloud and rock, and hatted.
CREW_TUNIC = (0.85, 0.52, 0.06)
HATTED = [False]

# A pose is how far each arm and leg swings forward (degrees; negative is back), how far the body
# leans forward from the hips, how far each hand is brought across toward the middle (metres), and
# what is held. Anything left out is 0 or nothing.
POSES = {
    'stand':   dict(la=4, ra=4),
    'walk1':   dict(la=-32, ra=32, ll=30, rl=-30),
    'walk0':   dict(ll=7, rl=-7),
    'walk2':   dict(la=32, ra=-32, ll=-30, rl=30),
    # Arms back to the handles of a cart.
    'pull1':   dict(la=-30, ra=-30, ll=30, rl=-30, lean=10),
    'pull2':   dict(la=-30, ra=-30, ll=-30, rl=30, lean=10),
    'carry1':  dict(la=72, ra=72, ll=26, rl=-26, holds='crate'),
    'carry0':  dict(la=72, ra=72, ll=7, rl=-7, holds='crate'),
    'carry2':  dict(la=72, ra=72, ll=-26, rl=26, holds='crate'),
    # One hand: a hammer up beside the head, then down in front.
    'hammer1': dict(la=10, ra=165, holds='hammer'),
    'hammer2': dict(la=10, ra=62, lean=8, holds='hammer'),
    # A broad paddle on a pole, swept up and brought down to waft cloud away.
    'fan1':    dict(la=128, ra=128, together=0.17, lean=-6, holds='fan'),
    'fan2':    dict(la=62, ra=62, together=0.17, lean=16, holds='fan'),
    # A billhook, up and then through the growth.
    'chop1':   dict(la=10, ra=165, holds='billhook'),
    'chop2':   dict(la=10, ra=58, lean=14, holds='billhook'),
    # Both hands: a pick over the head, then into the rock.
    'pick1':   dict(la=160, ra=160, together=0.2, lean=-6, holds='pick'),
    'pick2':   dict(la=58, ra=58, together=0.2, lean=24, holds='pick'),
    # A rope: reaching out along it, then leaning back with it drawn in.
    'haul1':   dict(la=88, ra=88, together=0.17, lean=20, ll=14, rl=-10, holds='rope'),
    'haul2':   dict(la=38, ra=38, together=0.17, lean=-12, ll=14, rl=-10, holds='rope'),
    # A long rake into a fire: drawn back, then pushed in.
    'stoke1':  dict(la=42, ra=42, together=0.17, lean=2, holds='rake'),
    'stoke2':  dict(la=84, ra=84, together=0.17, lean=18, ll=12, rl=-8, holds='rake'),
    # Bent to pick, then up with what was picked.
    'gather1': dict(la=62, ra=62, lean=42, holds='nothing'),
    'gather2': dict(la=6, ra=96, lean=2, holds='pickings'),
    # A shuttle passed from one hand to the other.
    'weave1':  dict(la=82, ra=36, lean=6, holds='shuttle-left'),
    'weave2':  dict(la=36, ra=82, lean=6, holds='shuttle-right'),
    # A paddle in a pot, pushed round to one side and then the other.
    'stir1':   dict(la=64, ra=64, together=0.05, lean=10, holds='paddle'),
    'stir2':   dict(la=64, ra=64, together=0.29, lean=10, holds='paddle'),
    # A scythe swept across the body.
    'scythe1': dict(la=58, ra=58, together=0.02, lean=12, ll=10, rl=-8, holds='scythe'),
    'scythe2': dict(la=58, ra=58, together=0.32, lean=12, ll=10, rl=-8, holds='scythe'),
    # Dough pressed down with both hands, and eased off.
    'knead1':  dict(la=48, ra=48, together=0.13, lean=8, holds='dough'),
    'knead2':  dict(la=56, ra=56, together=0.13, lean=24, holds='dough'),
}

# Those that walk are drawn facing right; everyone else faces you.
HEADING = {name: (90 if name[:4] in ('walk', 'carr') else 0) for name in POSES}


class Parts:
    """One mesh for each colour, gathered piece by piece."""

    def __init__(self):
        self.meshes = {}
        # Everything added is placed through this: to stand a small figure on a cart, say.
        self.frame = Matrix.Identity(4)

    def of(self, colour):
        if colour not in self.meshes:
            self.meshes[colour] = bmesh.new()
        return self.meshes[colour]

    def ball(self, colour, at, r, scale=(1, 1, 1)):
        place = self.frame @ Matrix.Translation(Vector(at)) @ Matrix.Diagonal(Vector((*scale, 1)))
        bmesh.ops.create_icosphere(self.of(colour), subdivisions=3, radius=r, matrix=place)

    def limb(self, colour, start, end, r):
        """A rod with rounded ends from one point to another."""
        a, b = Vector(start), Vector(end)
        along = b - a
        turn = along.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        place = self.frame @ Matrix.Translation((a + b) / 2) @ turn
        bmesh.ops.create_cone(self.of(colour), cap_ends=True, segments=16, radius1=r, radius2=r, depth=along.length, matrix=place)
        self.ball(colour, a, r)
        self.ball(colour, b, r)

    def box(self, colour, at, size):
        place = self.frame @ Matrix.Translation(Vector(at)) @ Matrix.Diagonal(Vector((*size, 1)))
        bmesh.ops.create_cube(self.of(colour), size=1.0, matrix=place)

    def wheel(self, colour, at, r, width=0.06):
        """A wheel standing upright, its axle along Y."""
        place = self.frame @ Matrix.Translation(Vector(at)) @ Matrix.Rotation(math.radians(90), 4, 'X')
        bmesh.ops.create_cone(self.of(colour), cap_ends=True, segments=16, radius1=r, radius2=r, depth=width, matrix=place)

    def sheet(self, colour, corners, thick=0.025):
        """A flat piece (a sail) through the given corners, which lie in the plane y = 0."""
        bm = self.of(colour)
        near = [bm.verts.new(self.frame @ Vector((x, -thick / 2, z))) for x, z in corners]
        far = [bm.verts.new(self.frame @ Vector((x, thick / 2, z))) for x, z in corners]
        bm.faces.new(near)
        bm.faces.new(list(reversed(far)))
        for i in range(len(corners)):
            j = (i + 1) % len(corners)
            bm.faces.new([near[j], near[i], far[i], far[j]])

    def finish(self, heading):
        for colour, bm in self.meshes.items():
            mesh = bpy.data.meshes.new(colour)
            bm.to_mesh(mesh)
            bm.free()
            for polygon in mesh.polygons:
                polygon.use_smooth = colour not in ('crate', 'iron', 'pale') or len(mesh.polygons) > 60
            made = bpy.data.materials.new(colour)
            made.use_nodes = True
            bsdf = made.node_tree.nodes.get('Principled BSDF')
            bsdf.inputs['Base Color'].default_value = (*COLOURS[colour], 1.0)
            bsdf.inputs['Roughness'].default_value = 0.75
            mesh.materials.append(made)
            obj = bpy.data.objects.new(colour, mesh)
            obj.rotation_euler = (0, 0, math.radians(heading))
            bpy.context.scene.collection.objects.link(obj)


def swing(pivot, length, degrees, across=0.0):
    """The far end of a limb hanging from `pivot`, swung forward (toward -Y) by `degrees`."""
    a = math.radians(degrees)
    return (pivot[0] + across, pivot[1] - math.sin(a) * length, pivot[2] - math.cos(a) * length)


def figure(pose_name, heading, into=None):
    pose = POSES[pose_name]
    get = lambda key: pose.get(key, 0)
    holds = pose.get('holds')
    p = into or Parts()
    stride = max(abs(get('ll')), abs(get('rl')))
    bob = 0.03 if stride > 15 else 0.0  # mid-stride the body is a touch lower
    hips = 0.62 - bob
    lean = math.radians(get('lean'))

    def up(point):
        """A point of the upper body, tipped forward from the hips by the pose's lean."""
        x, y, z = point
        z -= hips
        return (x, y * math.cos(lean) - z * math.sin(lean), hips + y * math.sin(lean) + z * math.cos(lean))

    # Legs and boots.
    for side, angle in ((-1, get('ll')), (1, get('rl'))):
        hip = (side * 0.115, 0, hips)
        ankle = swing(hip, 0.50, angle)
        ankle = (ankle[0], ankle[1], max(ankle[2], 0.10))
        p.limb('trousers', hip, ankle, 0.095)
        p.ball('boots', (ankle[0], ankle[1] - 0.05, max(ankle[2] - 0.02, 0.085)), 0.11, (1.0, 1.55, 0.78))

    # Body: a tunic, wider at the hem, with a belt.
    p.limb('tunic', up((0, 0, hips + 0.04)), up((0, 0, hips + 0.40)), 0.215)
    p.ball('tunic', (0, 0, hips), 0.25, (1.0, 0.85, 0.55))
    p.ball('boots', up((0, 0, hips + 0.12)), 0.228, (1.0, 0.95, 0.16))

    # Arms and hands. `together` brings both hands in toward the middle, to hold one thing.
    hands = {}
    for side, angle in ((-1, get('la')), (1, get('ra'))):
        shoulder = (side * 0.275, 0, hips + 0.44)
        hand = swing(shoulder, 0.40, angle, across=side * 0.03 - side * get('together'))
        if holds in ('paddle', 'scythe'):
            # Both hands go to the same side as they sweep: the gap between them stays, the pair moves.
            shift = get('together') - 0.17
            hand = swing(shoulder, 0.40, angle, across=-side * 0.14 + shift)
        hands[side] = up(hand)
        p.limb('tunic', up(shoulder), hands[side], 0.075)
        p.ball('skin', hands[side], 0.085)
    left, right = Vector(hands[-1]), Vector(hands[1])
    grip = (left + right) / 2

    def beyond(start, degrees, length):
        """A point `length` from `start`, in the direction an arm swung by `degrees` would point (leaning with the body)."""
        a = math.radians(degrees) + lean
        return Vector((start[0], start[1] - math.sin(a) * length, start[2] - math.cos(a) * length))

    if holds in ('hammer', 'billhook'):
        # Back over the shoulder when the arm is up, out in front when it has struck.
        tip = beyond(right, get('ra') + (90 if get('ra') > 100 else 40), 0.30 if holds == 'hammer' else 0.22)
        p.limb('crate', right, tip, 0.035)
        if holds == 'hammer':
            p.box('iron', tip, (0.15, 0.24, 0.15))
        else:
            blade = beyond(tip, get('ra') + (90 if get('ra') > 100 else 40), 0.24)
            p.limb('iron', tip, blade, 0.05)
            p.box('iron', blade, (0.06, 0.2, 0.1))
    elif holds == 'fan':
        tip = beyond(grip, get('ra'), 0.5)
        p.limb('crate', grip, tip, 0.035)
        p.ball('pale', tip, 0.36, (1.0, 0.12, 0.85))
    elif holds == 'pick':
        tip = beyond(grip, get('ra') + (100 if get('ra') > 100 else 35), 0.40)
        p.limb('crate', grip, tip, 0.035)
        p.limb('iron', tip + Vector((-0.24, 0, 0)), tip + Vector((0.24, 0, 0)), 0.045)
    elif holds == 'rope':
        p.limb('rope', grip + Vector((0, 0.12, 0.02)), Vector((0, -0.62, 0.30)), 0.03)
    elif holds == 'rake':
        far = grip + Vector((0, -0.36, -0.14))
        p.limb('crate', grip + Vector((0, 0.22, 0.04)), far, 0.03)
        p.box('iron', far, (0.30, 0.06, 0.14))
    elif holds == 'pickings':
        p.ball('pale', right + Vector((0, -0.02, 0.10)), 0.10)
    elif holds in ('shuttle-left', 'shuttle-right'):
        hand = left if holds.endswith('left') else right
        p.box('pale', hand + Vector((0, -0.07, 0.0)), (0.10, 0.26, 0.08))
    elif holds == 'paddle':
        foot = Vector((grip[0] * 1.6, grip[1] - 0.14, 0.34))
        p.limb('crate', grip + Vector((0, 0.02, 0.16)), foot, 0.03)
        p.box('crate', foot, (0.16, 0.05, 0.22))
    elif holds == 'scythe':
        foot = Vector((grip[0] * 1.5, grip[1] - 0.16, 0.12))
        p.limb('crate', grip + Vector((0, 0.10, 0.22)), foot, 0.03)
        sweep = -1 if grip[0] < 0 else 1
        p.box('iron', foot + Vector((-sweep * 0.20, -0.04, 0)), (0.46, 0.13, 0.05))
    elif holds == 'dough':
        p.ball('pale', grip + Vector((0, -0.02, -0.09)), 0.17, (1.25, 1.0, 0.5))

    # Head, hair and eyes.
    p.ball('skin', up((0, 0, hips + 0.82)), 0.25)
    p.ball('hair', up((0, 0.045, hips + 0.87)), 0.255)
    for side in (-1, 1):
        p.ball('hair', up((side * 0.09, -0.228, hips + 0.83)), 0.032)
    if HATTED[0]:
        # A wide straw hat: a brim and a low crown.
        p.ball('rope', up((0, 0.02, hips + 1.03)), 0.40, (1.0, 1.0, 0.13))
        p.ball('rope', up((0, 0.03, hips + 1.07)), 0.22, (1.0, 1.0, 0.6))

    if holds == 'crate':
        p.box('crate', (0, -0.40, hips + 0.35), (0.36, 0.30, 0.28))
    if into is None:
        p.finish(heading)


SMALL = 0.42  # people on the map are this much of their size in a room, to suit the buildings


def vehicle(kind, heading):
    """Something that runs on the lanes of the map, facing +X: 'cart-walk1-loaded', 'buggy-empty' and so on."""
    parts = kind.split('-')
    loaded = parts[-1] == 'loaded'
    p = Parts()
    # A figure is built facing -Y; this turns it to face +X, shrinks it and stands it at x.
    aboard = lambda x, z=0.0: Matrix.Translation((x, 0, z)) @ Matrix.Rotation(math.radians(90), 4, 'Z') @ Matrix.Scale(SMALL, 4)
    if parts[0] == 'crew':
        COLOURS['tunic'] = CREW_TUNIC
        HATTED[0] = True
        p.frame = aboard(0.0)
        figure(parts[1], 0, p)
        p.frame = Matrix.Identity(4)
    elif parts[0] == 'cart':
        p.frame = aboard(0.46)
        figure('pull1' if parts[1] == 'walk1' else 'pull2', 0, p)
        p.frame = Matrix.Identity(4)
        p.box('crate', (-0.20, 0, 0.25), (0.62, 0.42, 0.09))
        for y in (-0.21, 0.21):
            p.box('boots', (-0.20, y, 0.31), (0.62, 0.035, 0.11))
            p.wheel('boots', (-0.20, y * 1.24, 0.16), 0.16)
            p.wheel('pale', (-0.20, y * 1.40, 0.16), 0.05, 0.02)
            p.limb('boots', (0.10, y * 0.62, 0.27), (0.41, y * 0.62, 0.33), 0.018)
        p.box('boots', (-0.51, 0, 0.31), (0.035, 0.42, 0.11))
        if loaded:
            p.box('pale', (-0.34, 0.0, 0.42), (0.26, 0.32, 0.22))
            p.box('crate', (-0.07, 0.03, 0.39), (0.22, 0.28, 0.17))
    else:
        # A land yacht: the wind does the pulling here.
        p.box('crate', (0.0, 0, 0.25), (0.98, 0.44, 0.12))
        p.box('boots', (0.0, 0, 0.19), (1.04, 0.30, 0.05))
        for x in (-0.32, 0.32):
            for y in (-0.27, 0.27):
                p.wheel('boots', (x, y, 0.14), 0.14)
                p.wheel('pale', (x, y * 1.13, 0.14), 0.045, 0.02)
        p.limb('boots', (0.10, 0, 0.30), (0.10, 0, 1.18), 0.025)
        p.limb('boots', (0.10, 0, 0.50), (-0.42, 0, 0.46), 0.02)
        p.sheet('pale', [(0.07, 1.14), (0.07, 0.53), (-0.40, 0.50)])
        p.sheet('tunic', [(0.07, 1.14), (0.07, 1.02), (-0.10, 1.08)])
        p.frame = aboard(0.33, 0.20)
        figure('stand', 0, p)
        p.frame = Matrix.Identity(4)
        if loaded:
            p.box('pale', (-0.32, 0.0, 0.42), (0.24, 0.32, 0.22))
            p.box('crate', (-0.32, 0.02, 0.60), (0.18, 0.22, 0.14))
    p.finish(heading)


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    if len(args) > 3:
        COLOURS['tunic'] = TUNICS[int(args[3])]
    if args == ['list']:
        for name in POSES:
            print('POSE', name, HEADING[name])
        return
    path, pose = args[0], args[1]
    if pose.split('-')[0] in ('cart', 'buggy', 'crew'):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        vehicle(pose, float(args[2]) if len(args) > 2 else 0.0)
        bpy.ops.wm.save_as_mainfile(filepath=path)
        print('RIG: made', path)
        return
    heading = float(args[2]) if len(args) > 2 else HEADING[pose]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    figure(pose, heading)
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print('RIG: made', path)


main()
