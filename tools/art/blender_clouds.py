"""
Runs inside Blender: builds the models for the blockers that are cloud, as files that can then be
opened, changed and rendered like any building.

    blender -b --factory-startup -P blender_clouds.py -- <folder>

    blocker-cloudbank.blend        a low white bank
    blocker-thickCloudbank.blend   a taller, greyer one
    blocker-stormwall.blend        a dark tower of cloud with lightning on its sides

Each fills its tile (2 m square, centred) and bulges a little past it, so banks side by side close
up into one. A file that is already there is left alone.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

KINDS = {
    #                  colour             layers  top   seed
    'cloudbank':      ((0.96, 0.97, 1.00), 2,     1.05, 11),
    'thickCloudbank': ((0.46, 0.52, 0.66), 3,     1.55, 23),
    'stormwall':      ((0.17, 0.14, 0.32), 4,     2.10, 37),
}


def material(name, colour, glow=0.0):
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    bsdf = made.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*colour, 1.0)
    bsdf.inputs['Roughness'].default_value = 1.0
    if glow:
        bsdf.inputs['Emission Color'].default_value = (*colour, 1.0)
        bsdf.inputs['Emission Strength'].default_value = glow
    return made


def puffs(layers, top, rng):
    """Where the balls of a cloud go: a floor of them covering the tile, then fewer and fewer above."""
    out = []
    for layer in range(layers):
        share = layer / max(1, layers - 1)
        across = 3 - min(layer, 2)  # 3 by 3 on the floor, 2 by 2 above, then one at the crown
        spread = 0.68 * (1 - 0.45 * share)
        radius = 0.56 - 0.05 * layer
        z = 0.30 + (top - 0.75) * share
        for ix in range(across):
            for iy in range(across):
                fx = 0 if across == 1 else (ix / (across - 1) * 2 - 1)
                fy = 0 if across == 1 else (iy / (across - 1) * 2 - 1)
                r = radius * rng.uniform(0.72, 1.3)
                out.append((fx * spread + rng.uniform(-0.1, 0.1), fy * spread + rng.uniform(-0.1, 0.1), z + rng.uniform(-0.06, 0.1), r))
    return out


def cloud(kind, colour, layers, top, seed):
    rng = random.Random(seed)
    bm = bmesh.new()
    for x, y, z, r in puffs(layers, top, rng):
        # A little flat, and never below the ground.
        squash = 0.78
        place = Matrix.Translation(Vector((x, y, max(z, r * squash)))) @ Matrix.Diagonal(Vector((1, 1, squash, 1)))
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=place)
    mesh = bpy.data.meshes.new('cloud')
    bm.to_mesh(mesh)
    bm.free()
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.materials.append(material('cloud', colour))
    obj = bpy.data.objects.new('cloud', mesh)
    bpy.context.scene.collection.objects.link(obj)
    if kind == 'stormwall':
        bolt = material('lightning', (1.0, 0.80, 0.15), glow=0.9)
        zig = [(-0.05, 1.75), (0.22, 1.75), (0.04, 1.15), (0.24, 1.15), (-0.16, 0.25), (-0.02, 0.9), (-0.22, 0.9)]
        for turn in range(4):
            # One on each side, standing just clear of the cloud, so there is always one facing you.
            bm = bmesh.new()
            front = [bm.verts.new((u, -1.02, v)) for u, v in zig]
            face = bm.faces.new(front)
            bmesh.ops.extrude_face_region(bm, geom=[face])
            for vert in bm.verts:
                if vert not in front:
                    vert.co.y += 0.08
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bolt_mesh = bpy.data.meshes.new('lightning')
            bm.to_mesh(bolt_mesh)
            bm.free()
            bolt_mesh.materials.append(bolt)
            b = bpy.data.objects.new('lightning', bolt_mesh)
            b.rotation_euler = (0, 0, math.radians(90 * turn))
            bpy.context.scene.collection.objects.link(b)


def main():
    folder = sys.argv[sys.argv.index('--') + 1]
    os.makedirs(folder, exist_ok=True)
    for kind, (colour, layers, top, seed) in KINDS.items():
        path = os.path.join(folder, f'blocker-{kind}.blend')
        if os.path.exists(path):
            print('RIG: left alone', path)
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        cloud(kind, colour, layers, top, seed)
        bpy.ops.wm.save_as_mainfile(filepath=path)
        print('RIG: made', path)


main()
