"""
Runs inside Blender. Do not run it directly: use tools/art/render.py, which starts Blender for you.

It gives a building's 3D model the game's camera, light and picture size, so a model only has to be
built: nothing about the view is set by hand.

    blender -b --factory-startup -P blender_rig.py -- new <file.blend> <w> <h>
        makes an empty starting file with the rig in it

    blender -b <file.blend> -P blender_rig.py -- render <name> <w> <h> <out folder>
        renders the eight views: <name>.png and -v1 to -v3 from the four corners, a quarter turn
        apart, then -v4 to -v7 from the four sides, each an eighth of a turn on from the one before

The scale: one tile of ground is 2 m across. A one-tile building stands on a 2 m square centred on
the middle of the world, a 2x1 on 4 m by 2 m (long along X), a 2x2 on a 4 m square.

Everything the rig owns is named "RIG ...". It is rebuilt on every render, so changing it in a file
does nothing; change it here.
"""

import math
import os
import sys

import bpy
from mathutils import Euler, Vector

TILE_M = 2.0  # metres across one tile
TILE_PX = 256  # pixels across one tile in a picture (as in art.py)
HEADROOM_PX = 256  # clear height above the footprint (as in art.py)
SIDE_PX = 64  # room left and right of the footprint for what hangs over the island's edge (as in art.py)
FOOT_PX = 128  # and below its nearest corner (as in art.py)
PREFIX = 'RIG '


def canvas(w, h):
    return (w + h) * TILE_PX // 2 + 2 * SIDE_PX, (w + h) * TILE_PX // 4 + HEADROOM_PX + FOOT_PX


def clear_rig():
    for obj in list(bpy.data.objects):
        if obj.name.startswith(PREFIX):
            bpy.data.objects.remove(obj, do_unlink=True)


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_rig(w, h):
    """The camera, the sun and the guides, for something standing on w by h tiles."""
    scene = bpy.context.scene
    clear_rig()
    width, height = canvas(w, h)

    # Everything that turns between the four views hangs from this.
    turn = link(bpy.data.objects.new(PREFIX + 'turn', None))
    turn.empty_display_size = 0.01
    turn.hide_select = True

    # The game's view: straight lines stay parallel, looking down at 30 degrees from a corner,
    # which draws a square tile exactly twice as wide as it is tall.
    cam_data = bpy.data.cameras.new(PREFIX + 'camera')
    cam_data.type = 'ORTHO'
    cam_data.sensor_fit = 'HORIZONTAL'
    # A tile's diagonal is TILE_PX wide in the picture, whatever the picture's size.
    px_per_m = TILE_PX / (TILE_M * math.sqrt(2))
    cam_data.ortho_scale = width / px_per_m
    cam_data.clip_start = 0.1
    cam_data.clip_end = 200
    cam = link(bpy.data.objects.new(PREFIX + 'camera', cam_data))
    cam.rotation_euler = Euler((math.radians(60), 0, math.radians(45)), 'XYZ')
    turned = cam.rotation_euler.to_matrix()
    up, back = turned @ Vector((0, 1, 0)), turned @ Vector((0, 0, 1))
    # The middle of the footprint belongs half a footprint above the ground's nearest corner, which is
    # FOOT_PX above the bottom of the picture; the camera looks at a point that far above it on the screen.
    foot_px = (w + h) * TILE_PX // 4
    lift = (height / 2 - FOOT_PX - foot_px / 2) / px_per_m
    cam.location = up * lift + back * 60
    cam.parent = turn
    cam.hide_select = True
    scene.camera = cam

    # One sun, as the game's own boxes are lit: tops lightest, the wall on the right of the picture
    # next, the wall on the left darkest. It turns with the camera, so every side is lit the same.
    sun_data = bpy.data.lights.new(PREFIX + 'sun', 'SUN')
    sun_data.energy = 2.3  # with the sky below, a flat top comes out the colour it was given
    sun_data.angle = math.radians(8)
    sun = link(bpy.data.objects.new(PREFIX + 'sun', sun_data))
    toward_light = Vector((0.55, -0.18, 0.82)).normalized()
    sun.rotation_euler = (-toward_light).to_track_quat('-Z', 'Y').to_euler()
    sun.location = toward_light * 12
    sun.parent = turn
    sun.hide_select = True

    # Guides, seen while modelling and never in a picture: the ground the building stands on, and
    # the tallest it can be before its top is cut off.
    ground_mesh = bpy.data.meshes.new(PREFIX + 'ground')
    x, y = w * TILE_M / 2, h * TILE_M / 2
    ground_mesh.from_pydata([(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0)], [], [(0, 1, 2, 3)])
    ground = link(bpy.data.objects.new(PREFIX + 'ground (stand the building on this)', ground_mesh))
    ground.color = (0.3, 0.7, 0.35, 1)
    green = bpy.data.materials.get(PREFIX + 'green') or bpy.data.materials.new(PREFIX + 'green')
    green.diffuse_color = (0.3, 0.7, 0.35, 1)
    ground_mesh.materials.append(green)
    ground.hide_render = True
    ground.hide_select = True

    tallest = HEADROOM_PX / (px_per_m * math.cos(math.radians(30)))
    box_mesh = bpy.data.meshes.new(PREFIX + 'height')
    corners = [(sx * x, sy * y, z) for z in (0, tallest) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    edges = [(0, 1), (1, 2), (2, 3), (3, 0), (4, 5), (5, 6), (6, 7), (7, 4), (0, 4), (1, 5), (2, 6), (3, 7)]
    box_mesh.from_pydata(corners, edges, [])
    box = link(bpy.data.objects.new(PREFIX + 'height (stay under the top)', box_mesh))
    box.display_type = 'WIRE'
    box.hide_render = True
    box.hide_select = True

    # The island itself, as far as a picture is concerned: solid ground under the building and behind
    # its front edge (the -Y side). It is never seen, but it hides what hangs behind it, so a net over
    # the far side of the island is cut off by the ground and not drawn across it.
    far = 40.0
    island_mesh = bpy.data.meshes.new(PREFIX + 'island')
    lows = [(-far, -y, -far), (far, -y, -far), (far, far, -far), (-far, far, -far)]
    highs = [(px, py, 0.0) for px, py, _ in lows]
    faces = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    island_mesh.from_pydata(lows + highs, [], faces)
    island = link(bpy.data.objects.new(PREFIX + 'island (hides what is behind the ground)', island_mesh))
    island.is_holdout = True
    island.visible_shadow = False
    island.display_type = 'BOUNDS'
    island.hide_viewport = True
    island.hide_select = True

    # The picture itself.
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    for engine in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    # Colours come out as they were picked, not toned down for a film look.
    try:
        scene.view_settings.view_transform = 'Standard'
        scene.view_settings.look = 'None'
    except TypeError:
        pass

    # Soft light from all round, so the dark wall is dim and not black.
    world = scene.world or bpy.data.worlds.new('World')
    scene.world = world
    world.use_nodes = True
    background = world.node_tree.nodes.get('Background')
    if background:
        background.inputs[0].default_value = (1, 1, 1, 1)
        background.inputs[1].default_value = 0.4
    return turn


WORKER_PX = (160, 224)  # as in art.py
WORKER_TALL = 1.7  # metres: how tall one of your people is modelled
WORKER_TILT = 35  # degrees the camera leans back from straight down: a room is seen from above and a little in front


def build_worker_rig():
    """The camera, the sun and the guides for one of your people, as seen in the rooms. They face -Y."""
    scene = bpy.context.scene
    clear_rig()
    width, height = WORKER_PX

    cam_data = bpy.data.cameras.new(PREFIX + 'camera')
    cam_data.type = 'ORTHO'
    cam_data.sensor_fit = 'HORIZONTAL'
    cam_data.ortho_scale = 1.3  # metres across the picture: the figure, and room for arms and what they carry
    cam_data.clip_start = 0.1
    cam_data.clip_end = 200
    cam = link(bpy.data.objects.new(PREFIX + 'camera', cam_data))
    cam.rotation_euler = Euler((math.radians(WORKER_TILT), 0, 0), 'XYZ')
    back = cam.rotation_euler.to_matrix() @ Vector((0, 0, 1))
    cam.location = Vector((0, 0, WORKER_TALL * 0.5)) + back * 30
    cam.hide_select = True
    scene.camera = cam

    sun_data = bpy.data.lights.new(PREFIX + 'sun', 'SUN')
    sun_data.energy = 2.3
    sun_data.angle = math.radians(8)
    sun = link(bpy.data.objects.new(PREFIX + 'sun', sun_data))
    toward_light = Vector((0.45, -0.45, 0.8)).normalized()
    sun.rotation_euler = (-toward_light).to_track_quat('-Z', 'Y').to_euler()
    sun.location = toward_light * 12
    sun.hide_select = True

    # Guides: the floor under their feet, and the space a person takes up.
    ground_mesh = bpy.data.meshes.new(PREFIX + 'ground')
    ground_mesh.from_pydata([(-0.5, -0.5, 0), (0.5, -0.5, 0), (0.5, 0.5, 0), (-0.5, 0.5, 0)], [], [(0, 1, 2, 3)])
    ground = link(bpy.data.objects.new(PREFIX + 'floor (feet stand on this)', ground_mesh))
    green = bpy.data.materials.get(PREFIX + 'green') or bpy.data.materials.new(PREFIX + 'green')
    green.diffuse_color = (0.3, 0.7, 0.35, 1)
    ground_mesh.materials.append(green)
    ground.hide_render = True
    ground.hide_select = True
    x, y = 0.3, 0.2
    box_mesh = bpy.data.meshes.new(PREFIX + 'height')
    corners = [(sx * x, sy * y, z) for z in (0, WORKER_TALL) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    edges = [(0, 1), (1, 2), (2, 3), (3, 0), (4, 5), (5, 6), (6, 7), (7, 4), (0, 4), (1, 5), (2, 6), (3, 7)]
    box_mesh.from_pydata(corners, edges, [])
    box = link(bpy.data.objects.new(PREFIX + 'height (a person fills this)', box_mesh))
    box.display_type = 'WIRE'
    box.hide_render = True
    box.hide_select = True

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    for engine in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    try:
        scene.view_settings.view_transform = 'Standard'
        scene.view_settings.look = 'None'
    except TypeError:
        pass
    world = scene.world or bpy.data.worlds.new('World')
    scene.world = world
    world.use_nodes = True
    background = world.node_tree.nodes.get('Background')
    if background:
        background.inputs[0].default_value = (1, 1, 1, 1)
        background.inputs[1].default_value = 0.4


def new_worker(path):
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    build_worker_rig()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f'RIG: made {path}')


def render_worker(name, out):
    build_worker_rig()
    for obj in bpy.data.objects:
        if obj.type == 'LIGHT' and not obj.name.startswith(PREFIX):
            obj.hide_render = True
    # The same finish as the buildings: rounded edges, richer light, a shadow at the feet.
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import blender_polish
    blender_polish.prepare(None, 1, 1)
    bpy.context.scene.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    blender_polish.add_shadow(bpy.context.scene.render.filepath)
    print(f'RIG: rendered {name} into {out}')


def new_file(path, w, h):
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    build_rig(w, h)
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print(f'RIG: made {path}')



def render(name, w, h, out):
    scene = bpy.context.scene
    turn = build_rig(w, h)
    # Trim, rounded edges, richer light and a shadow on the ground: see blender_polish.py.
    # VENTORUM_PLAIN=1 leaves them off, to see a model exactly as it was built.
    polished = not os.environ.get('VENTORUM_PLAIN')
    if polished:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import blender_polish
        blender_polish.prepare(turn, w, h)
    # Only the rig's sun lights a picture, so every building is lit alike.
    for obj in bpy.data.objects:
        if obj.type == 'LIGHT' and not obj.name.startswith(PREFIX):
            obj.hide_render = True
    made = 0
    for view in range(8):
        # Turning the camera and sun one way is the island turning the other. Views 4 to 7 are views
        # 0 to 3 an eighth of a turn further on: the building seen square on, from a side.
        turn.rotation_euler = Euler((0, 0, math.radians(90 * (view % 4) + (45 if view >= 4 else 0))), 'XYZ')
        scene.render.filepath = os.path.join(out, name + ('' if view == 0 else f'-v{view}') + '.png')
        bpy.ops.render.render(write_still=True)
        # VENTORUM_NO_SHADOW=1 is for what floats: the game draws that shadow itself, where the ground is.
        if polished and not os.environ.get('VENTORUM_NO_SHADOW'):
            blender_polish.add_shadow(scene.render.filepath)
        made += 1
    print(f'RIG: rendered {made} views of {name} into {out}')


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if len(args) == 4 and args[0] == 'new':
        new_file(args[1], int(args[2]), int(args[3]))
    elif len(args) == 5 and args[0] == 'render':
        render(args[1], int(args[2]), int(args[3]), args[4])
    elif len(args) == 2 and args[0] == 'new-worker':
        new_worker(args[1])
    elif len(args) == 3 and args[0] == 'render-worker':
        render_worker(args[1], args[2])
    else:
        raise SystemExit('RIG: see the top of blender_rig.py for how this is run')


main()
