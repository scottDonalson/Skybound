"""
Runs inside Blender, before blender_rig.py: gives named materials another colour for this render only.
The file on disk is not changed. It is how one model serves the three ranks of Roost:

    blender -b dwelling.blend -P blender_recolour.py -P blender_rig.py -- render dwelling-t1 1 1 <out> --set roof=3F7FC4

Colours used: dwelling (Drifters) as modelled, orange roof; dwelling-t1 (Riggers) roof=3F7FC4;
dwelling-t2 (Windwrights) roof=8656C9 walls=EDE3D0.
"""
import bpy, sys
def lin(c): return c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4
args=sys.argv[sys.argv.index('--set')+1:] if '--set' in sys.argv else []
for a in args:
    name,h=a.split('=')
    rgb=[lin(int(h[i:i+2],16)/255) for i in (0,2,4)]
    bpy.data.materials[name].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*rgb,1)
    print('RECOLOUR',name,h)
i=sys.argv.index('--set'); del sys.argv[i:]
