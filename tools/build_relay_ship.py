"""Build the original Slipstream courier and export its production GLB."""
from pathlib import Path
import bpy
import bmesh

root = Path(__file__).resolve().parents[1]
output = root / 'public' / 'models'
output.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0


def mat(name, colour, metallic=0, roughness=0.4, emission=0):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*colour, 1)
    material.use_nodes = True
    surface = material.node_tree.nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value = (*colour, 1)
    surface.inputs['Metallic'].default_value = metallic
    surface.inputs['Roughness'].default_value = roughness
    surface.inputs['Emission Color'].default_value = (*colour, 1)
    surface.inputs['Emission Strength'].default_value = emission
    return material


shell = mat('Porcelain composite', (0.66, 0.75, 0.83), 0.32, 0.28)
ink = mat('Ink alloy', (0.018, 0.032, 0.066), 0.56, 0.24)
visor = mat('Cobalt visor', (0.017, 0.12, 0.27), 0.45, 0.14)
lime = mat('Relay lime', (0.59, 0.94, 0.10), 0.1, 0.28, 0.32)
cyan = mat('Ion drive', (0.03, 0.61, 1.0), 0.08, 0.26, 2.0)


def plate(name, outline, low, high, material, bevel=0.027):
    n = len(outline)
    verts = [(x, y, z) for z in (low, high) for x, y in outline]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2*n))]
    faces.extend((i, (i+1) % n, (i+1) % n + n, i+n) for i in range(n))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(material)
    bevel_mod = ob.modifiers.new('Machined edge', 'BEVEL')
    bevel_mod.width = bevel
    bevel_mod.segments = 2
    ob.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return ob


plate('Main monocoque', [(0, 1.57), (-.32, .89), (-.54, -.58), (-.31, -.88), (.31, -.88), (.54, -.58), (.32, .89)], -.16, .20, shell)
plate('Dark keel', [(0, 1.41), (-.43, .19), (-.48, -.78), (.48, -.78), (.43, .19)], -.27, -.08, ink)
plate('Cockpit canopy', [(0, .95), (-.23, .49), (-.26, .01), (0, -.23), (.26, .01), (.23, .49)], .20, .37, visor, .074)
for side in (-1, 1):
    def mirrored(points):
        return [(x * side, y) for x, y in points]
    plate(f' swept wing {side}', mirrored([(.33, .34), (.9, -.17), (1.43, -.63), (1.48, -.97), (.87, -.84), (.46, -.68)]), -.11, .09, shell)
    plate(f'Wing stripe {side}', mirrored([(.65, -.22), (.76, -.31), (.87, -.83), (.76, -.80)]), .091, .11, lime, .008)
    plate(f'Nacelle {side}', mirrored([(.91, .08), (1.13, -.12), (1.18, -.94), (1.01, -1.11), (.86, -.94), (.83, -.34)]), -.16, .16, ink)
    plate(f'Ion exhaust {side}', mirrored([(.89, -.82), (1.13, -.82), (1.13, -1.12), (.91, -1.12)]), -.055, .071, cyan, .012)
    plate(f'Wing marker {side}', mirrored([(1.20, -.57), (1.39, -.68), (1.43, -.88), (1.26, -.82)]), .09, .112, lime, .005)

bpy.ops.wm.save_as_mainfile(filepath=str(root / 'tools' / 'relay-ship.blend'))
bpy.ops.export_scene.gltf(filepath=str(output / 'relay-ship.glb'), export_format='GLB', export_apply=True)
