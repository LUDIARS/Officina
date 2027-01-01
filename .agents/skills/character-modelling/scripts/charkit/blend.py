"""Parts and rig into Blender, and out as .blend and .glb."""
import os
import sys
import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from . import atlas
from .rig import limit


def leave(code=0):
    """The Python module form of Blender can crash while shutting down, after all work is saved. Skip that step."""
    sys.stdout.flush(); sys.stderr.flush()
    os._exit(code)


def material(name, image, double=False, rough=.85):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0
    i = t.nodes.new('ShaderNodeTexImage'); i.image = image
    t.links.new(i.outputs['Color'], b.inputs['Base Color'])
    m.use_backface_culling = not double
    return m


def armature(rig, name='Armature'):
    a = bpy.data.armatures.new(name); o = bpy.data.objects.new(name, a); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    for n, parent, head, tail in rig.bones:
        b = a.edit_bones.new(n); b.head, b.tail = head, tail
        b.align_roll(Vector((0, -1, 0)) if abs((Vector(tail) - Vector(head)).normalized().y) < .8 else Vector((0, 0, 1)))
        if parent:
            b.parent = a.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


def mesh_object(name, parts, rig, mats, arm, keys=()):
    """Joins parts into one skinned mesh. keys: expression names, in the order the file should have."""
    names = [b[0] for b in rig.bones]; at = {n: i for i, n in enumerate(names)}
    V = np.vstack([p.V for p in parts]); N = np.vstack([p.N for p in parts]); start = np.cumsum([0] + [len(p.V) for p in parts]); W = np.zeros((len(V), len(names)))
    order = list(dict.fromkeys(p.material for p in parts)); faces, uv, mi = [], [], []
    for p, o in zip(parts, start):
        for j, b in enumerate(p.bones):
            W[o:o + len(p.V), at[b]] += p.W[:, j]
        for f, t in zip(p.F.tolist(), p.uv.tolist()):
            k = 3 if f[2] == f[3] else 4
            faces.append([x + int(o) for x in f[:k]]); uv += t[:k]; mi.append(order.index(p.material))
    lost = np.flatnonzero(W.sum(1) < .5)
    if len(lost):
        sys.exit(f'{name}: {len(lost)} vertices without a bone, first in part {parts[int(np.searchsorted(start, lost[0], "right")) - 1].name}')
    W = limit(W); me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], faces)
    uv = np.array(uv); uv[:, 1] = 1 - uv[:, 1]
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.ravel())
    me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', [True] * len(faces))
    for m in order:
        me.materials.append(mats[m])
    me.update(); me.normals_split_custom_set_from_vertices(N.tolist())
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    for j, n in enumerate(names):
        i = np.flatnonzero(W[:, j] > 0)
        if len(i):
            g = ob.vertex_groups.new(name=n)
            for v in i:
                g.add([int(v)], float(W[v, j]), 'REPLACE')
    if keys:
        ob.shape_key_add(name='Basis', from_mix=False)
        for k in keys:
            D = np.vstack([p.K.get(k, np.zeros_like(p.V)) for p in parts]); D[np.linalg.norm(D, axis=1) < 1e-6] = 0
            s = ob.shape_key_add(name=k, from_mix=False); s.data.foreach_set('co', (V + D).ravel()); s.value = 0
    ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
    return ob


def build(character, out, size=2048):
    """character: parts, rig, expressions (names in order), materials {name: seen from both sides?}. Writes character.blend, .glb and atlas.png."""
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version = 0
    density = atlas.pack(character.parts, size); img = atlas.paint(character.parts, size)
    png = os.path.abspath(os.path.join(out, 'atlas.png')); Image.fromarray((img * 255).round().astype('u1')).save(png)
    image = bpy.data.images.load(png); image.pack()
    mats = {k: material(k, image, d) for k, d in character.materials.items()}; arm = armature(character.rig)
    for g in dict.fromkeys(p.group for p in character.parts):
        ps = [p for p in character.parts if p.group == g]; used = {k for p in ps for k in p.K}
        mesh_object(g, ps, character.rig, mats, arm, [k for k in character.expressions if k in used])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(out, 'character.blend')), compress=True)
    for o in bpy.data.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(out, 'character.glb')), export_format='GLB', use_selection=True, export_yup=True,
                              export_skins=True, export_morph=True, export_morph_normal=False, export_animations=False, export_apply=False,
                              export_all_influences=False, export_normals=True, export_texcoords=True, export_image_format='AUTO', export_try_sparse_sk=False)
    np.savez_compressed(os.path.join(out, 'parts.npz'), names=[p.name for p in character.parts], part=np.repeat(np.arange(len(character.parts)), [len(p.V) for p in character.parts]),
                        place=np.vstack([p.V for p in character.parts]).astype('f4'))             # lets movement.py call the pieces by name
    return dict(texels_per_metre=round(density), triangles=int(sum(len(p.F) * 2 - (p.F[:, 2] == p.F[:, 3]).sum() for p in character.parts)))
