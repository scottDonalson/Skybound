"""
Runs inside Blender, called by blender_rig.py while it renders. Nothing here is saved to a model's
file: it is done to the copy in memory, every time, so every building gets the same treatment.

What it does, and why:
    trim      frames round windows and doors, posts at a building's corners, a stone footing, a thick
              board under the eaves. Detail has to be several times thicker than life to be seen at
              all on a phone. Objects are found by name: "window", "door", "walls", "roof".
    bevels    every hard edge is rounded off, so it catches a line of light
    light     a warm sun, a cool light on the shaded side, dark creases, and colours that are a
              little lighter higher up
    shadow    a soft shadow on the ground round the foot of the building, drawn into the picture
"""

import math
import os

import bpy
import numpy as np
from mathutils import Euler, Vector

PREFIX = 'RIG '
EXTRA = 'POLISH '
BEVEL_M = 0.07  # how far an edge is rounded off
FRAME_M = 0.08  # how wide a window's frame is
SHADOW = (0.10, 0.09, 0.22)  # the shadow's colour: dark blue, not black
SHADOW_STRENGTH = 0.5

# name -> roughness: which materials shine. Everything else stays as it was made.
SHINE = {'roof': 0.35, 'slab': 0.4, 'iron': 0.28, 'brass': 0.25, 'copper': 0.25, 'glass': 0.1}


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def material(name, colour, roughness=0.6):
    made = bpy.data.materials.get(EXTRA + name)
    if made is None:
        made = bpy.data.materials.new(EXTRA + name)
        made.use_nodes = True
        bsdf = made.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = (*colour, 1.0)
        bsdf.inputs['Roughness'].default_value = roughness
    return made


def colour_of(obj):
    for slot in obj.material_slots:
        tree = slot.material.node_tree if slot.material else None
        bsdf = tree.nodes.get('Principled BSDF') if tree else None
        if bsdf:
            return tuple(bsdf.inputs['Base Color'].default_value)[:3]
    return (0.5, 0.5, 0.5)


def box(name, size, at, turned=None, mat=None):
    x, y, z = (s / 2 for s in size)
    corners = [(sx * x, sy * y, sz * z) for sz in (-1, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    mesh = bpy.data.meshes.new(EXTRA + name)
    mesh.from_pydata(corners, [], faces)
    if mat:
        mesh.materials.append(mat)
    obj = link(bpy.data.objects.new(EXTRA + name, mesh))
    obj.location = at
    if turned is not None:
        obj.rotation_euler = turned
    return obj


def bounds(obj):
    points = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    low = Vector([min(p[i] for p in points) for i in range(3)])
    high = Vector([max(p[i] for p in points) for i in range(3)])
    return low, high


def upright(obj):
    """True when the object has not been tipped or spun off the grid, so its bounds are its shape."""
    turn = obj.matrix_world.to_euler()
    quarter = math.radians(90)
    return all(abs((angle + quarter / 2) % quarter - quarter / 2) < 0.02 for angle in turn)


def named(obj, word):
    return obj.name.lower().split('.')[0].strip().startswith(word)


def is_walls(obj):
    plain = named(obj, 'walls') or named(obj, 'hut') or named(obj, 'house')
    return plain and 'roof' not in obj.name.lower() and upright(obj)


def frame(obj, trim, sill=True):
    """Four bars round a flat panel (a window or a door), standing a little proud of it."""
    loc, rot, _ = obj.matrix_world.decompose()
    size = list(obj.dimensions)
    thin = size.index(min(size))
    a, b = [i for i in range(3) if i != thin]
    depth = size[thin] + 0.05
    bars = []
    for axis, other in ((a, b), (b, a)):
        for side in (-1, 1):
            if not sill and other == 2 and side == -1:
                continue
            dims = [0.0, 0.0, 0.0]
            dims[thin] = depth
            dims[axis] = size[axis] + (2 * FRAME_M if axis == a else 0)
            dims[other] = FRAME_M
            offset = Vector((0, 0, 0))
            offset[other] = side * (size[other] / 2 + FRAME_M / 2)
            bars.append(box('frame', dims, loc + rot @ offset, rot.to_euler(), trim))
    return bars


def add_trim():
    trim = material('trim', (0.93, 0.86, 0.70))
    glass = material('glass', (0.36, 0.66, 0.92), 0.12)
    stone = material('footing', (0.52, 0.50, 0.49), 0.8)
    solid = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith((PREFIX, EXTRA))]
    # Frames belong on a plain upright wall. A building without one (a tapering tower) goes without.
    walled = any(is_walls(o) for o in solid)
    for obj in solid:
        if obj.modifiers:
            continue
        if named(obj, 'window') and walled:
            # A window that glows keeps its glow; any other becomes blue glass.
            if not any(s.material and 'glow' in s.material.name.lower() for s in obj.material_slots):
                obj.data = obj.data.copy()
                obj.data.materials.clear()
                obj.data.materials.append(glass)
            frame(obj, trim)
        elif named(obj, 'door') and walled:
            frame(obj, trim, sill=False)
        elif is_walls(obj):
            low, high = bounds(obj)
            mid, span = (low + high) / 2, high - low
            if span.z < 0.5:
                continue
            base = colour_of(obj)
            post = material('post ' + obj.name, tuple(c * 0.55 for c in base))
            box('footing', (span.x + 0.14, span.y + 0.14, 0.2), (mid.x, mid.y, low.z + 0.1), mat=stone)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    at = (mid.x + sx * (span.x / 2 - 0.04), mid.y + sy * (span.y / 2 - 0.04), mid.z)
                    box('post', (0.16, 0.16, span.z), at, mat=post)
        elif 'roof' in obj.name.lower() and upright(obj):
            low, high = bounds(obj)
            mid, span = (low + high) / 2, high - low
            base = colour_of(obj)
            board = material('eaves ' + obj.name, tuple(c * 0.5 for c in base))
            box('eaves', (span.x + 0.06, span.y + 0.06, 0.1), (mid.x, mid.y, low.z - 0.03), mat=board)


def add_bevels():
    for obj in list(bpy.data.objects):
        if obj.type != 'MESH' or obj.name.startswith(PREFIX) or obj.modifiers:
            continue
        # Something shaded smooth all over (a cloud, a person) is round already.
        if obj.data.polygons and all(polygon.use_smooth for polygon in obj.data.polygons):
            continue
        # A box that was sized by scaling has its scale made real first, or the rounding would be
        # stretched along with it.
        obj.data = obj.data.copy()
        sx, sy, sz = obj.scale
        for vertex in obj.data.vertices:
            vertex.co.x *= sx
            vertex.co.y *= sy
            vertex.co.z *= sz
        obj.scale = (1, 1, 1)
        bpy.context.view_layer.update()
        smallest = min((d for d in obj.dimensions if d > 0.001), default=0.1)
        bevel = obj.modifiers.new(EXTRA + 'bevel', 'BEVEL')
        bevel.width = min(BEVEL_M, smallest * 0.3)
        bevel.segments = 2
        bevel.limit_method = 'ANGLE'
        bevel.angle_limit = math.radians(40)


def lighter_higher_up(mat):
    """Colours a little darker at the ground and lighter at the top, so a wall is not one flat tone."""
    tree = mat.node_tree
    bsdf = tree.nodes.get('Principled BSDF') if tree else None
    if bsdf is None:
        return
    nodes, links = tree.nodes, tree.links
    socket = bsdf.inputs['Base Color']
    geometry = nodes.new('ShaderNodeNewGeometry')
    split = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geometry.outputs['Position'], split.inputs[0])
    ramp = nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value = 0.0
    ramp.inputs['From Max'].default_value = 2.4
    ramp.inputs['To Min'].default_value = 0.88
    ramp.inputs['To Max'].default_value = 1.12
    links.new(split.outputs['Z'], ramp.inputs['Value'])
    mix = nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1.0
    if socket.is_linked:
        links.new(socket.links[0].from_socket, mix.inputs[6])
    else:
        mix.inputs[6].default_value = socket.default_value
    links.new(ramp.outputs['Result'], mix.inputs[7])
    links.new(mix.outputs[2], socket)


def light(turn):
    scene = bpy.context.scene
    # A warm sun, and a cool light from the other side so shaded walls turn blue and not grey.
    sun = bpy.data.objects.get(PREFIX + 'sun')
    if sun:
        sun.data.color = (1.0, 0.93, 0.80)
        sun.data.energy = 3.1
    fill_data = bpy.data.lights.new(PREFIX + 'fill', 'SUN')
    fill_data.color = (0.68, 0.76, 1.0)
    fill_data.energy = 0.9
    fill_data.use_shadow = False
    fill = link(bpy.data.objects.new(PREFIX + 'fill', fill_data))
    toward_fill = Vector((-0.35, -0.9, 0.25)).normalized()
    fill.rotation_euler = (-toward_fill).to_track_quat('-Z', 'Y').to_euler()
    fill.parent = turn
    background = scene.world.node_tree.nodes.get('Background')
    if background:
        background.inputs[0].default_value = (0.8, 0.84, 1.0, 1)
        background.inputs[1].default_value = 0.42
    # Corners and the undersides of eaves go darker.
    try:
        scene.eevee.use_raytracing = True
        scene.eevee.use_fast_gi = True
        scene.eevee.fast_gi_method = 'AMBIENT_OCCLUSION_ONLY'
        scene.eevee.fast_gi_distance = 0.6
    except (AttributeError, TypeError) as problem:
        print('RIG: no creases darkened:', problem)
    for mat in bpy.data.materials:
        if mat.name.startswith(PREFIX) or not mat.node_tree:
            continue
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        rough = SHINE.get(mat.name.strip())
        if rough and bsdf:
            bsdf.inputs['Roughness'].default_value = rough
        lighter_higher_up(mat)


def prepare(turn, w, h):
    add_trim()
    add_bevels()
    light(turn)
    # What the shadow pass needs: white ground to catch it, and a wide soft light from overhead.
    white = bpy.data.materials.new(PREFIX + 'white')
    white.use_nodes = True
    bsdf = white.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (1, 1, 1, 1)
    bsdf.inputs['Roughness'].default_value = 1.0
    mesh = bpy.data.meshes.new(PREFIX + 'catcher')
    far = 40.0
    # A building that hangs over the island's edge (a dock, a net) would throw its shadow on thin air:
    # for those the ground stops at the front of the footprint, as the island does.
    front = -h  # metres: half the footprint's depth, at 2 m a tile
    solid = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith(PREFIX)]
    lows = [bounds(o)[0] for o in solid]
    hangs = any(low.y < front - 0.4 or low.z < -0.3 for low in lows)
    near = front if hangs else -far
    mesh.from_pydata([(-far, near, 0), (far, near, 0), (far, far, 0), (-far, far, 0)], [], [(0, 1, 2, 3)])
    mesh.materials.append(white)
    catcher = link(bpy.data.objects.new(PREFIX + 'catcher', mesh))
    catcher.hide_render = True
    catcher.hide_viewport = True
    over_data = bpy.data.lights.new(PREFIX + 'overhead', 'SUN')
    over_data.energy = 3.0
    over_data.angle = math.radians(70)
    try:
        over_data.use_shadow_jitter = True
    except AttributeError:
        pass
    over = link(bpy.data.objects.new(PREFIX + 'overhead', over_data))
    toward = Vector((0.3, -0.1, 0.95)).normalized()
    over.rotation_euler = (-toward).to_track_quat('-Z', 'Y').to_euler()
    over.parent = turn
    over.hide_render = True


def pixels_of(path):
    image = bpy.data.images.load(path, check_existing=False)
    image.colorspace_settings.name = 'Non-Color'
    w, h = image.size
    data = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(data)
    bpy.data.images.remove(image)
    return data.reshape(h, w, 4)


def add_shadow(path):
    """Renders the ground's shadow for the view the camera is on now, and puts it under the picture at path."""
    scene = bpy.context.scene
    objects = bpy.data.objects
    catcher, over = objects[PREFIX + 'catcher'], objects[PREFIX + 'overhead']
    island = objects.get(PREFIX + 'island (hides what is behind the ground)')
    lights = [o for o in objects if o.type == 'LIGHT' and o is not over]
    was_lit = [o.hide_render for o in lights]
    solid = [o for o in objects if o.type == 'MESH' and not o.name.startswith(PREFIX)]
    background = scene.world.node_tree.nodes.get('Background')
    sky = background.inputs[1].default_value

    for o in lights:
        o.hide_render = True
    for o in solid:
        o.visible_camera = False
    if island:
        island.hide_render = True
    catcher.hide_render, over.hide_render = False, False
    background.inputs[1].default_value = 0.0
    temp = os.path.join(bpy.app.tempdir, 'rig-shadow.png')
    scene.render.filepath = temp
    bpy.ops.render.render(write_still=True)

    for o, was in zip(lights, was_lit):
        o.hide_render = was
    for o in solid:
        o.visible_camera = True
    if island:
        island.hide_render = False
    catcher.hide_render, over.hide_render = True, True
    background.inputs[1].default_value = sky

    picture, ground = pixels_of(path), pixels_of(temp)
    h, w, _ = picture.shape
    lum = ground[:, :, :3].mean(axis=2)
    dark = np.clip(1.0 - lum / max(float(np.percentile(lum, 99.5)), 1e-4), 0.0, 1.0)
    dark[dark < 0.03] = 0.0
    dark *= ground[:, :, 3]  # no ground, no shadow
    # Fade out before the picture's edges, so a shadow is never cut off in a straight line.
    fade = 28
    across = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / fade, 0, 1)
    up = np.clip(np.arange(h) / fade, 0, 1)  # row 0 is the bottom of the picture
    dark *= across[None, :] * up[:, None]
    under = dark * SHADOW_STRENGTH
    a = picture[:, :, 3]
    out_a = a + under * (1 - a)
    out = np.empty_like(picture)
    for i in range(3):
        out[:, :, i] = (picture[:, :, i] * a + SHADOW[i] * under * (1 - a)) / np.maximum(out_a, 1e-6)
    out[:, :, 3] = out_a
    image = bpy.data.images.new(PREFIX + 'out', w, h, alpha=True)
    image.colorspace_settings.name = 'Non-Color'
    image.alpha_mode = 'STRAIGHT'
    image.pixels.foreach_set(out.ravel())
    image.filepath_raw = path
    image.file_format = 'PNG'
    image.save()
    bpy.data.images.remove(image)
