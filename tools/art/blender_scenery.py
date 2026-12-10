"""
Runs inside Blender: builds the models for what stands on the map and is not a building or cloud.

    blender -b --factory-startup -P blender_scenery.py -- <folder>

    blocker-overgrowth.blend   a thicket of bushes that fills its tile
    blocker-rockfall.blend     a heap of boulders
    keel.blend                 the Keelstone: a golden crystal standing in a ring of bare rock
    keel-rigged.blend          the same, roped to four posts
    crate.blend                a Drift Crate: a box of goods hanging under a balloon, off the ground

Each stands on one tile (2 m square, centred). A file that is already there is left alone, so one
can be reshaped by hand afterwards. They are rendered like a one-tile building.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector


class Parts:
    """One mesh for each named colour, gathered piece by piece."""

    def __init__(self):
        self.meshes = {}
        self.colours = {}

    def of(self, name, colour, glow=0.0, smooth=False):
        if name not in self.meshes:
            self.meshes[name] = bmesh.new()
            self.colours[name] = (colour, glow, smooth)
        return self.meshes[name]

    def finish(self):
        for name, bm in self.meshes.items():
            colour, glow, smooth = self.colours[name]
            mesh = bpy.data.meshes.new(name)
            bm.to_mesh(mesh)
            bm.free()
            for polygon in mesh.polygons:
                polygon.use_smooth = smooth
            made = bpy.data.materials.new(name)
            made.use_nodes = True
            bsdf = made.node_tree.nodes.get('Principled BSDF')
            bsdf.inputs['Base Color'].default_value = (*colour, 1.0)
            bsdf.inputs['Roughness'].default_value = 0.85
            if glow:
                bsdf.inputs['Emission Color'].default_value = (*colour, 1.0)
                bsdf.inputs['Emission Strength'].default_value = glow
            mesh.materials.append(made)
            bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, mesh))


def lump(bm, at, r, squash=(1, 1, 1), detail=2, rough=0.0, rng=None):
    """A ball of flat faces: a bush when left round, a boulder when its corners are knocked about."""
    place = Matrix.Translation(Vector(at)) @ Matrix.Diagonal(Vector((*squash, 1)))
    made = bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r, matrix=place)
    if rough and rng:
        for vert in made['verts']:
            out = (vert.co - Vector(at)) * rng.uniform(-rough, rough)
            vert.co += out


def rod(bm, start, end, r, sides=8):
    a, b = Vector(start), Vector(end)
    along = b - a
    place = Matrix.Translation((a + b) / 2) @ along.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r, depth=along.length, matrix=place)


def overgrowth(p, rng):
    greens = [('leaves dark', (0.035, 0.15, 0.05)), ('leaves', (0.06, 0.25, 0.08)), ('leaves light', (0.12, 0.36, 0.12))]
    spots = [(fx * 0.66, fy * 0.66, 0.34, 0.50) for fx in (-1, 0, 1) for fy in (-1, 0, 1)]
    spots += [(-0.35, 0.3, 0.78, 0.46), (0.38, -0.2, 0.72, 0.42), (0.0, 0.05, 1.02, 0.40)]
    for x, y, z, r in spots:
        name, colour = rng.choice(greens)
        r *= rng.uniform(0.85, 1.2)
        lump(p.of(name, colour), (x + rng.uniform(-0.1, 0.1), y + rng.uniform(-0.1, 0.1), max(z, r * 0.8)), r, (1, 1, 0.85), rough=0.1, rng=rng)
    # Berries and blossom on the outside, so it reads as growth and not as green cloud.
    for _ in range(16):
        angle = rng.uniform(0, math.tau)
        reach = rng.uniform(0.3, 0.95)
        name, colour = rng.choice([('blossom', (0.9, 0.35, 0.5)), ('blossom pale', (0.95, 0.85, 0.5))])
        lump(p.of(name, colour, smooth=True), (math.cos(angle) * reach, math.sin(angle) * reach, rng.uniform(0.55, 1.15)), 0.055, detail=1)
    # A few bare thorny stems arching out of it.
    for _ in range(5):
        angle = rng.uniform(0, math.tau)
        foot = (math.cos(angle) * 0.5, math.sin(angle) * 0.5, 0.5)
        tip = (math.cos(angle) * 1.0, math.sin(angle) * 1.0, rng.uniform(0.9, 1.35))
        rod(p.of('stem', (0.14, 0.08, 0.04)), foot, tip, 0.035)


def rockfall(p, rng):
    stones = [('rock', (0.27, 0.21, 0.16)), ('rock dark', (0.17, 0.13, 0.10)), ('rock pale', (0.40, 0.33, 0.26))]
    big = [(-0.45, -0.35, 0.55), (0.42, -0.42, 0.50), (-0.4, 0.45, 0.58), (0.45, 0.4, 0.52), (0.0, 0.0, 0.66), (0.05, 0.1, 0.5)]
    for i, (x, y, r) in enumerate(big):
        name, colour = stones[i % 3]
        z = r * 0.7 if i < 5 else 1.15
        lump(p.of(name, colour), (x + rng.uniform(-0.08, 0.08), y + rng.uniform(-0.08, 0.08), z), r, (1, rng.uniform(0.8, 1.1), rng.uniform(0.7, 0.9)), detail=1, rough=0.16, rng=rng)
    for _ in range(12):
        name, colour = rng.choice(stones)
        r = rng.uniform(0.12, 0.24)
        lump(p.of(name, colour), (rng.uniform(-0.9, 0.9), rng.uniform(-0.9, 0.9), r * 0.7), r, (1, 1, 0.75), detail=1, rough=0.2, rng=rng)


def keel(p, rng, rigged):
    # Bare rock: a low slab with a ring of stones on it.
    bm = p.of('bare rock', (0.30, 0.27, 0.24))
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.92, radius2=0.78, depth=0.14, matrix=Matrix.Translation((0, 0, 0.07)))
    for i in range(9):
        angle = i / 9 * math.tau + rng.uniform(-0.15, 0.15)
        r = rng.uniform(0.13, 0.2)
        lump(p.of('ring stone', (0.42, 0.38, 0.33)), (math.cos(angle) * 0.72, math.sin(angle) * 0.72, 0.14 + r * 0.5), r, (1, 1, 0.75), detail=1, rough=0.18, rng=rng)
    # The stone itself: six sides, a long point above and a short one below.
    bm = p.of('keelstone', (1.0, 0.62, 0.08), glow=0.22)
    waist, top, foot, r = 0.62, 1.7, 0.2, 0.36
    ring = [bm.verts.new((math.cos(i / 6 * math.tau) * r, math.sin(i / 6 * math.tau) * r, waist)) for i in range(6)]
    apex, base = bm.verts.new((0, 0, top)), bm.verts.new((0, 0, foot))
    for i in range(6):
        bm.faces.new([ring[i], ring[(i + 1) % 6], apex])
        bm.faces.new([ring[(i + 1) % 6], ring[i], base])
    if rigged:
        for sx in (-1, 1):
            for sy in (-1, 1):
                post = (sx * 0.78, sy * 0.78)
                rod(p.of('post', (0.13, 0.07, 0.035)), (*post, 0.0), (*post, 0.95), 0.05)
                rod(p.of('rope', (0.72, 0.60, 0.36)), (*post, 0.9), (sx * 0.2, sy * 0.2, waist + 0.25), 0.022, sides=6)
        bm = p.of('band', (0.55, 0.36, 0.10))
        bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=0.33, radius2=0.26, depth=0.12, matrix=Matrix.Translation((0, 0, waist + 0.26)))


def crate(p, rng):
    # The box: planks, iron-dark bands round it, a lid a little proud of the sides.
    low, side = 0.95, 0.52
    bm = p.of('crate', (0.58, 0.36, 0.13))
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((0, 0, low + side / 2)) @ Matrix.Diagonal(Vector((side * 1.25, side, side, 1))))
    bm = p.of('crate lid', (0.66, 0.44, 0.18))
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((0, 0, low + side + 0.03)) @ Matrix.Diagonal(Vector((side * 1.25 + 0.06, side + 0.06, 0.06, 1))))
    bm = p.of('crate band', (0.16, 0.10, 0.06))
    for x in (-0.2, 0.2):
        bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((x, 0, low + side / 2)) @ Matrix.Diagonal(Vector((0.07, side + 0.03, side + 0.03, 1))))
    # The balloon: a fat drop, widest above the middle, with a pale band of cloth round it.
    centre, r = 2.55, 0.62
    lump(p.of('balloon', (0.72, 0.09, 0.06), smooth=True), (0, 0, centre), r, (1, 1, 1.12), detail=3)
    bm = p.of('balloon band', (0.96, 0.82, 0.48), smooth=True)
    bmesh.ops.create_cone(bm, cap_ends=False, segments=24, radius1=r * 1.012, radius2=r * 1.012, depth=0.2, matrix=Matrix.Translation((0, 0, centre + 0.05)))
    # Its neck, tied off, and four ropes down to the corners of the box.
    bm = p.of('balloon neck', (0.55, 0.07, 0.05), smooth=True)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.07, radius2=0.2, depth=0.26, matrix=Matrix.Translation((0, 0, centre - r * 1.12 - 0.06)))
    knot = centre - r * 1.12 - 0.2
    for sx in (-1, 1):
        for sy in (-1, 1):
            rod(p.of('rope', (0.72, 0.60, 0.36)), (0, 0, knot), (sx * side * 0.58, sy * side * 0.46, low + side + 0.06), 0.016, sides=6)
            # And a net of the same rope over the top half of the balloon, so it reads as carried, not stuck on.
            rod(p.of('rope', (0.72, 0.60, 0.36)), (sx * r * 0.74, sy * r * 0.74, centre - 0.12), (0, 0, knot), 0.012, sides=6)


KINDS = {
    'crate': lambda p, rng: crate(p, rng),
    'blocker-overgrowth': lambda p, rng: overgrowth(p, rng),
    'blocker-rockfall': lambda p, rng: rockfall(p, rng),
    'keel': lambda p, rng: keel(p, rng, False),
    'keel-rigged': lambda p, rng: keel(p, rng, True),
}


def main():
    folder = sys.argv[sys.argv.index('--') + 1]
    os.makedirs(folder, exist_ok=True)
    for name, build in KINDS.items():
        path = os.path.join(folder, name + '.blend')
        if os.path.exists(path):
            print('RIG: left alone', path)
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        parts = Parts()
        build(parts, random.Random(5))
        parts.finish()
        bpy.ops.wm.save_as_mainfile(filepath=path)
        print('RIG: made', path)


main()
