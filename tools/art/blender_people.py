"""
Runs inside Blender: builds one of your people in a pose, as a file that blender_rig.py can render.

    blender -b --factory-startup -P blender_people.py -- <file.blend> <pose> [heading]

Poses: stand, walk1, walk0, walk2, carry1, carry0, carry2, work1, work2. A walk is shown as
1, 0, 2, 0: a stride, feet passing, the other stride, feet passing.
Heading is degrees turned from facing the camera: 0 faces it, 90 faces right, -90 left, 180 away.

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
}

# How far each limb swings forward (degrees, negative is back), per pose.
POSES = {
    #          left arm, right arm, left leg, right leg, carrying
    'stand':  (4, 4, 0, 0, False),
    'walk1':  (-32, 32, 30, -30, False),
    'walk0':  (0, 0, 7, -7, False),
    'walk2':  (32, -32, -30, 30, False),
    'carry0': (72, 72, 7, -7, True),
    'carry1': (72, 72, 26, -26, True),
    'carry2': (72, 72, -26, 26, True),
    'work1':  (10, 165, 0, 0, False),
    'work2':  (10, 62, 0, 0, False),
}


class Parts:
    """One mesh for each colour, gathered piece by piece."""

    def __init__(self):
        self.meshes = {}

    def of(self, colour):
        if colour not in self.meshes:
            self.meshes[colour] = bmesh.new()
        return self.meshes[colour]

    def ball(self, colour, at, r, scale=(1, 1, 1)):
        place = Matrix.Translation(Vector(at)) @ Matrix.Diagonal(Vector((*scale, 1)))
        bmesh.ops.create_icosphere(self.of(colour), subdivisions=3, radius=r, matrix=place)

    def limb(self, colour, start, end, r):
        """A rod with rounded ends from one point to another."""
        a, b = Vector(start), Vector(end)
        along = b - a
        turn = along.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        place = Matrix.Translation((a + b) / 2) @ turn
        bmesh.ops.create_cone(self.of(colour), cap_ends=True, segments=16, radius1=r, radius2=r, depth=along.length, matrix=place)
        self.ball(colour, a, r)
        self.ball(colour, b, r)

    def box(self, colour, at, size):
        place = Matrix.Translation(Vector(at)) @ Matrix.Diagonal(Vector((*size, 1)))
        bmesh.ops.create_cube(self.of(colour), size=1.0, matrix=place)

    def finish(self, heading):
        for colour, bm in self.meshes.items():
            mesh = bpy.data.meshes.new(colour)
            bm.to_mesh(mesh)
            bm.free()
            for polygon in mesh.polygons:
                polygon.use_smooth = colour not in ('crate', 'iron')
            made = bpy.data.materials.new(colour)
            made.use_nodes = True
            bsdf = made.node_tree.nodes.get('Principled BSDF')
            bsdf.inputs['Base Color'].default_value = (*COLOURS[colour], 1.0)
            bsdf.inputs['Roughness'].default_value = 0.75
            mesh.materials.append(made)
            obj = bpy.data.objects.new(colour, mesh)
            obj.rotation_euler = (0, 0, math.radians(heading))
            bpy.context.scene.collection.objects.link(obj)


def swing(pivot, length, degrees, out=0.0):
    """The far end of a limb hanging from `pivot`, swung forward (toward -Y) by `degrees`."""
    a = math.radians(degrees)
    return (pivot[0] + out, pivot[1] - math.sin(a) * length, pivot[2] - math.cos(a) * length)


def figure(pose, heading):
    left_arm, right_arm, left_leg, right_leg, carrying = POSES[pose]
    p = Parts()
    stride = max(abs(left_leg), abs(right_leg))
    bob = 0.03 if stride > 15 else 0.0  # mid-stride the body is a touch lower

    # Legs and boots.
    for side, angle in ((-1, left_leg), (1, right_leg)):
        hip = (side * 0.115, 0, 0.62 - bob)
        ankle = swing(hip, 0.50, angle)
        ankle = (ankle[0], ankle[1], max(ankle[2], 0.10))
        p.limb('trousers', hip, ankle, 0.095)
        p.ball('boots', (ankle[0], ankle[1] - 0.05, max(ankle[2] - 0.02, 0.085)), 0.11, (1.0, 1.55, 0.78))

    # Body: a tunic, wider at the hem, with a belt.
    p.limb('tunic', (0, 0, 0.66 - bob), (0, 0, 1.02 - bob), 0.215)
    p.ball('tunic', (0, 0, 0.62 - bob), 0.25, (1.0, 0.85, 0.55))
    p.ball('boots', (0, 0, 0.74 - bob), 0.228, (1.0, 0.95, 0.16))

    # Arms and hands.
    for side, angle in ((-1, left_arm), (1, right_arm)):
        shoulder = (side * 0.275, 0, 1.06 - bob)
        hand = swing(shoulder, 0.40, angle, out=side * 0.03)
        p.limb('tunic', shoulder, hand, 0.075)
        p.ball('skin', hand, 0.085)
        if pose.startswith('work') and side == 1:
            # A hammer in the fist: back over the shoulder when the arm is up, out in front when it has struck.
            a = math.radians(angle + (90 if angle > 100 else 40))
            tip = (hand[0], hand[1] - math.sin(a) * 0.30, hand[2] - math.cos(a) * 0.30)
            p.limb('crate', hand, tip, 0.035)
            p.box('iron', tip, (0.15, 0.24, 0.15))

    # Head, hair and eyes.
    head = (0, 0, 1.44 - bob)
    p.ball('skin', head, 0.25)
    p.ball('hair', (0, 0.045, 1.49 - bob), 0.255)
    for side in (-1, 1):
        p.ball('hair', (side * 0.09, -0.228, 1.45 - bob), 0.032)

    if carrying:
        p.box('crate', (0, -0.40, 0.97 - bob), (0.36, 0.30, 0.28))
    p.finish(heading)


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    path, pose = args[0], args[1]
    heading = float(args[2]) if len(args) > 2 else 0.0
    bpy.ops.wm.read_factory_settings(use_empty=True)
    figure(pose, heading)
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print('RIG: made', path)


main()
