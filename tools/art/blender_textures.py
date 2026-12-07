"""
Runs inside Blender, before blender_rig.py: gives the flat-coloured materials of a building some
surface, for this render only. The file on disk is not changed.

    blender -b riggery.blend -P blender_textures.py -P blender_rig.py -- render workshop 2 1 <out>

A material is matched by its name, so every building that calls its walls "timber" gets the same
planks. Each keeps the colour it was given: the pattern is drawn in lighter and darker shades of it.
Only bold patterns are used. A one-tile building is about a centimetre across on a phone, and
anything fine turns to mush.

The pattern is laid out in the world, not on each object, so a thin stretched box (a door, a plank)
gets the same size of board as a wall beside it.
"""

import bpy

# name -> (kind, course height in metres, length of one piece, how strong the lines are 0..1, how much pieces differ)
RECIPES = {
    # boards running level along a wall
    'timber': ('courses', 0.2, 1.6, 0.30, 0.10),
    'plank walls': ('courses', 0.2, 1.6, 0.30, 0.10),
    'cask wood': ('upright', 0.12, 0.6, 0.30, 0.08),
    'crate': ('courses', 0.15, 0.6, 0.28, 0.08),
    'hull': ('courses', 0.16, 1.2, 0.30, 0.08),
    # boards on a floor
    'deck wood': ('courses', 0.22, 1.4, 0.26, 0.10),
    'bed wood': ('courses', 0.15, 1.0, 0.28, 0.08),
    # masonry
    'stone': ('courses', 0.26, 0.5, 0.26, 0.12),
    'dusk stone': ('courses', 0.26, 0.5, 0.24, 0.10),
    'brick': ('courses', 0.11, 0.24, 0.30, 0.12),
    'walls': ('courses', 0.3, 0.6, 0.10, 0.05),
    'plaster': ('courses', 0.3, 0.6, 0.08, 0.04),
    'whitewash': ('courses', 0.3, 0.6, 0.08, 0.04),
    'earth': ('courses', 0.1, 0.5, 0.12, 0.10),
    # roofs: rows of tiles down the slope
    'roof': ('courses', 0.16, 0.2, 0.26, 0.12),
    'slab': ('courses', 0.45, 0.9, 0.22, 0.08),
}


def shade(colour, by):
    return (colour[0] * by, colour[1] * by, colour[2] * by, 1.0)


def texture(material, kind, course, length, lines, differ):
    tree = material.node_tree
    bsdf = tree.nodes.get('Principled BSDF')
    if bsdf is None:
        return False
    base = tuple(bsdf.inputs['Base Color'].default_value)
    nodes, links = tree.nodes, tree.links

    # Where the surface is in the world, and which way it faces.
    geometry = nodes.new('ShaderNodeNewGeometry')
    split = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geometry.outputs['Position'], split.inputs[0])
    normal = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geometry.outputs['Normal'], normal.inputs[0])

    # Along a wall: x + y serves a wall facing either way. Up a wall: z.
    along = nodes.new('ShaderNodeMath')
    along.operation = 'ADD'
    links.new(split.outputs['X'], along.inputs[0])
    links.new(split.outputs['Y'], along.inputs[1])
    wall = nodes.new('ShaderNodeCombineXYZ')
    floor = nodes.new('ShaderNodeCombineXYZ')
    if kind == 'upright':  # staves: the boards stand on end
        links.new(split.outputs['Z'], wall.inputs['X'])
        links.new(along.outputs[0], wall.inputs['Y'])
    else:
        links.new(along.outputs[0], wall.inputs['X'])
        links.new(split.outputs['Z'], wall.inputs['Y'])
    links.new(split.outputs['X'], floor.inputs['X'])
    links.new(split.outputs['Y'], floor.inputs['Y'])

    # A surface facing up is a floor; anything else is treated as a wall.
    up = nodes.new('ShaderNodeMath')
    up.operation = 'GREATER_THAN'
    links.new(normal.outputs['Z'], up.inputs[0])
    up.inputs[1].default_value = 0.95
    where = nodes.new('ShaderNodeMix')
    where.data_type = 'VECTOR'
    links.new(up.outputs[0], where.inputs['Factor'])
    links.new(wall.outputs[0], where.inputs['A'])
    links.new(floor.outputs[0], where.inputs['B'])

    brick = nodes.new('ShaderNodeTexBrick')
    brick.offset = 0.5
    brick.inputs['Scale'].default_value = 1.0
    brick.inputs['Brick Width'].default_value = length
    brick.inputs['Row Height'].default_value = course
    brick.inputs['Mortar Size'].default_value = max(0.012, course * 0.09)
    brick.inputs['Mortar Smooth'].default_value = 0.0
    brick.inputs['Bias'].default_value = 0.0
    brick.inputs['Color1'].default_value = shade(base, 1.0 + differ)
    brick.inputs['Color2'].default_value = shade(base, 1.0 - differ)
    brick.inputs['Mortar'].default_value = shade(base, 1.0 - lines * 1.6)
    links.new(where.outputs['Result'], brick.inputs['Vector'])
    links.new(brick.outputs['Color'], bsdf.inputs['Base Color'])
    return True


done = []
for material in bpy.data.materials:
    recipe = RECIPES.get(material.name.strip())
    if recipe and material.node_tree and texture(material, *recipe):
        done.append(material.name)
print('TEXTURES:', ', '.join(sorted(done)) or 'none matched')
