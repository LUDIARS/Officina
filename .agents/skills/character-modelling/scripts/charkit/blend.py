"""Parts and rig into Blender, and out as .blend and .glb."""
import json
import os
import sys
import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from . import atlas, controls
from .joints import hinges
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
    place = {n: (Vector(h), Vector(t)) for n, _, h, t in rig.bones}; fold = hinges(set(place), lambda b: place[b][0], lambda b: place[b][1] - place[b][0])
    for n, parent, head, tail in rig.bones:                                   # turning any joint around its own X (+) folds it the way it folds, left and right alike
        b = a.edit_bones.new(n); b.head, b.tail = head, tail; d = (b.tail - b.head).normalized()
        b.align_roll(fold[n][1] if n in fold else Vector((0, -1, 0)) if abs(d.y) < .8 else Vector((0, 0, 1)))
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


def occlusion(parts, rig, size, reach, samples=48):
    """How closed in every place is, 0 to 1, baked by Cycles at half size into the same chart. Things that move over the skin (lashes, brows,
    eyes) are left out, or their shade would stay behind when they move. reach: how far away a neighbour still counts, in metres."""
    still = [p for p in parts if not p.material.lower().startswith(atlas.STILL)]; n = size // 2; s = bpy.context.scene
    im = bpy.data.images.new('AO', n, n, alpha=True, float_buffer=True); im.generated_color = (1, 1, 1, 1); m = bpy.data.materials.new('AO'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; t.select = True
    V = np.vstack([p.V for p in still]); o = np.cumsum([0] + [len(p.V) for p in still]); faces, uv = [], []
    for p, k in zip(still, o):
        for f, u in zip(p.F.tolist(), p.uv.tolist()):
            c = 3 if f[2] == f[3] else 4; faces.append([x + int(k) for x in f[:c]]); uv += u[:c]
    me = bpy.data.meshes.new('AO'); me.from_pydata(V.tolist(), [], faces); uv = np.array(uv); uv[:, 1] = 1 - uv[:, 1]; me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.ravel()); me.polygons.foreach_set('use_smooth', [True] * len(faces)); me.materials.append(m)
    ob = bpy.data.objects.new('AO', me); s.collection.objects.link(ob); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    w = bpy.data.worlds.new('AO'); old = s.world; s.world = w; w.light_settings.distance = reach; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = False; s.render.bake.margin = 8; s.render.bake.use_clear = False
    bpy.ops.object.bake(type='AO'); a = np.array(im.pixels[:], 'f4').reshape(n, n, 4)[::-1, :, 0]
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); bpy.data.materials.remove(m); bpy.data.images.remove(im); s.world = old; bpy.data.worlds.remove(w)
    from scipy.ndimage import gaussian_filter, zoom
    return np.clip(1 - zoom(gaussian_filter(a, .8), size / n, order=1), 0, 1)


def export(path, clip=False):
    """Bones that deform, meshes, expressions; with clip also the action, sampled in every frame. Handles stay behind."""
    for o in bpy.data.objects:
        o.select_set(o.type in ('ARMATURE', 'MESH') and not o.name.startswith('handle '))
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(path), export_format='GLB', use_selection=True, export_yup=True, export_skins=True, export_morph=True, export_morph_normal=False, export_apply=False, export_all_influences=False, export_normals=True,
                              export_texcoords=True, export_image_format='AUTO', export_try_sparse_sk=False, export_def_bones=clip, export_animations=clip, **(dict(export_animation_mode='ACTIVE_ACTIONS', export_force_sampling=True, export_frame_range=True, export_optimize_animation_size=True, export_reset_pose_bones=True, export_anim_single_armature=True) if clip else {}))
    if clip:
        rest_faces(path)


def rest_faces(path):
    """The exporter writes the expressions of the first frame as the resting state of the mesh. At rest nothing is switched on."""
    b = open(path, 'rb').read(); n = int.from_bytes(b[12:16], 'little'); g = json.loads(b[20:20 + n])
    for m in g['meshes']:
        if 'weights' in m: m['weights'] = [0] * len(m['weights'])
    for m in g['nodes']: m.pop('weights', None)
    j = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4); rest = b[20 + n:]
    open(path, 'wb').write(b[:8] + (20 + len(j) + len(rest)).to_bytes(4, 'little') + len(j).to_bytes(4, 'little') + b[16:20] + j + rest)


def build(character, out, size=2048, ambient=True):
    """character: parts, rig, expressions (names in order), materials {name: seen from both sides?}. Writes character.blend, .glb and atlas.png."""
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version = 0
    density = atlas.pack(character.parts, size); height = max(p.V[:, 2].max() for p in character.parts)
    img = atlas.paint(character.parts, size, covered=occlusion(character.parts, character.rig, size, .045 * height) if ambient else None)
    png = os.path.abspath(os.path.join(out, 'atlas.png')); Image.fromarray((img * 255).round().astype('u1')).save(png)
    image = bpy.data.images.load(png); image.pack()
    mats = {k: material(k, image, d) for k, d in character.materials.items()}; arm = armature(character.rig)
    for g in dict.fromkeys(p.group for p in character.parts):
        ps = [p for p in character.parts if p.group == g]; used = {k for p in ps for k in p.K}
        mesh_object(g, ps, character.rig, mats, arm, [k for k in character.expressions if k in used])
    export(os.path.join(out, 'character.glb')); controls.add(arm)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(out, 'character.blend')), compress=True)
    np.savez_compressed(os.path.join(out, 'parts.npz'), names=[p.name for p in character.parts], part=np.repeat(np.arange(len(character.parts)), [len(p.V) for p in character.parts]),
                        place=np.vstack([p.V for p in character.parts]).astype('f4'))             # lets movement.py call the pieces by name
    return dict(texels_per_metre=round(density), triangles=int(sum(len(p.F) * 2 - (p.F[:, 2] == p.F[:, 3]).sum() for p in character.parts)))
