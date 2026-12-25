"""Everything that touches Blender: mesh in and out, extraction, rendering."""
import os
import re
import sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
from .mesh import Mesh

LEVELS = ('near', 'medium', 'far')
NO_MATERIAL = 'no material'


def new_file():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def open_scene(path):
    """Never runs scripts stored in the file."""
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(path), use_scripts=False, load_ui=False)
    if tuple(bpy.data.version[:2]) > tuple(bpy.app.version[:2]):
        sys.exit(f'{path} was saved by Blender {bpy.data.version[0]}.{bpy.data.version[1]}, this is {bpy.app.version_string}: parts of it may be lost. Install that version beside this one: LOD_VENV=<new folder> setup.sh <version>, and set LOD_VENV and PY to it.')
    remember_places()
    return bpy.context.scene


def leave(code=0):
    """The Python module form of Blender can crash while shutting down, after all work is saved. Skip that step."""
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(code)


def material(name, rgb=None):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        rgb = rgb or (.6, .6, .6)
        look = dict(rgb=rgb) if not isinstance(rgb, dict) else rgb
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        c = [float(x) for x in look['rgb'][:3]]
        b.inputs['Base Color'].default_value = (*c, 1)
        b.inputs['Roughness'].default_value = float(look.get('rough', .55))
        b.inputs['Metallic'].default_value = float(look.get('metal', 0))
        if look.get('glow'):
            b.inputs['Emission Color'].default_value = (*(float(x) for x in look.get('glow_rgb', c)), 1)
            b.inputs['Emission Strength'].default_value = float(look['glow'])
        if look.get('alpha', 1) < 1:
            b.inputs['Alpha'].default_value = float(look['alpha'])
        m.diffuse_color = (*c, 1)
    return m


def to_object(mesh, name, colors=None):
    d = bpy.data.meshes.new(name)
    d.vertices.add(len(mesh.v))
    d.vertices.foreach_set('co', mesh.v.astype('f4').ravel())
    d.loops.add(len(mesh.loops))
    d.loops.foreach_set('vertex_index', mesh.loops)
    d.polygons.add(len(mesh.sizes))
    d.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(mesh.sizes)[:-1]].astype('i4'))
    for m in mesh.mats:
        d.materials.append(material(m, (colors or {}).get(m)))
    d.polygons.foreach_set('material_index', mesh.mat)
    d.update(calc_edges=True)
    d.polygons.foreach_set('use_smooth', mesh.smooth)
    if d.validate(verbose=False):
        raise ValueError(f'{name}: Blender had to repair the mesh (duplicate or broken faces)')
    return bpy.data.objects.new(name, d)


def tri_arrays(data, matrix=None):
    """V, T of a Blender mesh; uses Blender's own triangulation so concave faces are right."""
    data.calc_loop_triangles()
    v = np.empty(len(data.vertices) * 3, 'f4')
    data.vertices.foreach_get('co', v)
    t = np.empty(len(data.loop_triangles) * 3, 'i4')
    data.loop_triangles.foreach_get('vertices', t)
    v = v.reshape(-1, 3).astype('f8')
    if matrix is not None:
        m = np.array(matrix)
        v = v @ m[:3, :3].T + m[:3, 3]
    return v, t.reshape(-1, 3)


def tris_by_material(data):
    """{material name: triangles}; the name without the .001 that Blender adds to a second copy"""
    data.calc_loop_triangles()
    k = np.empty(len(data.loop_triangles), 'i4')
    data.loop_triangles.foreach_get('material_index', k)
    out = {}
    for i, n in zip(*np.unique(k, return_counts=True)):
        m = data.materials[i] if i < len(data.materials) else None
        name = re.sub(r'\.\d{3}$', '', m.name) if m else NO_MATERIAL
        out[name] = out.get(name, 0) + int(n)
    return out


# ---------------------------------------------------------------- what an object shows, and where
PLACES, DRAWN = {}, {}                               # filled for the open file by remember_places


def _layers():
    for v in bpy.context.scene.view_layers:
        todo = [v.layer_collection]
        while todo:
            q = todo.pop()
            yield q
            todo += q.children


def _members(collection, skip=()):
    """Objects a render takes from a collection; a collection hidden in renders hides everything inside it."""
    if collection.hide_render or collection.name_full in skip:
        return set()
    return {o.as_pointer() for o in collection.objects}.union(*(_members(c, skip) for c in collection.children))


def remember_places():
    """Work out where every object stands and what a render draws. Blender evaluates only what the viewport shows, and other
    objects claim to stand at the origin, so for a moment everything is switched on. The file's own settings come back."""
    PLACES.clear()
    DRAWN.clear()
    for v in bpy.context.scene.view_layers:
        DRAWN.update({k: True for k in _members(bpy.context.scene.collection, {q.collection.name_full for q in _under(v.layer_collection) if q.exclude})})
    was = [(x, 'hide_viewport', x.hide_viewport) for x in (*bpy.data.collections, *bpy.data.objects, *_layers()) if x.hide_viewport]
    for x, k, _ in was:
        setattr(x, k, False)
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        PLACES[o.as_pointer()] = o.matrix_world.copy()
    for x, k, value in was:
        setattr(x, k, value)
    bpy.context.view_layer.update()


def _under(layer):
    yield layer
    for q in layer.children:
        yield from _under(q)


def world(o):
    """World matrix. For objects that are only used through a placed collection it is worked out from the parents, without constraints."""
    if o.as_pointer() in PLACES:
        return PLACES[o.as_pointer()].copy()
    m = o.matrix_basis.copy()
    return world(o.parent) @ o.matrix_parent_inverse @ m if o.parent else m


def frame(o):
    """Place and direction of an object without its scale. Units are built in this frame, in real metres.
    A mirrored object keeps its up and its front: the mirroring goes into the shape, from left to right."""
    m = world(o)
    turn = m.to_3x3()
    if turn.determinant() < 0:
        turn = turn @ Matrix.Diagonal((-1, 1, 1))
    return Matrix.Translation(m.translation) @ turn.to_quaternion().to_matrix().to_4x4()


def placed(o):
    """The collection an object places somewhere, if it does"""
    return o.instance_collection if o.type == 'EMPTY' and o.instance_type == 'COLLECTION' else None


def shows(o):
    """Does this object of the scene itself contribute shape to its unit?"""
    return o.as_pointer() in DRAWN and not o.hide_render and (o.type == 'MESH' or placed(o) is not None)


def gather(root):
    """[(mesh object, matrix in root's frame)] for root, its children and any collection they place."""
    out, inv = [], frame(root).inverted()

    def place(o, m, seen):
        c = placed(o)
        if o.type == 'MESH':
            out.append((o, m))
        elif c and c not in seen:
            inside = _members(c)
            for q in c.all_objects:
                if q.as_pointer() in inside and not q.hide_render:
                    place(q, m @ Matrix.Translation(-c.instance_offset) @ world(q), seen | {c})

    for o in (root, *root.children_recursive):
        if shows(o):
            place(o, inv @ world(o), frozenset())
    return out


def left_out(root):
    """Lights, curves, texts, cameras, hidden meshes and plain empties below root: not part of the unit's shape."""
    return [o for o in root.children_recursive if not shows(o)]


def from_object(root):
    """Merge what the object shows (itself, children, placed collections) into one Mesh in its frame, scale applied."""
    V, L, S, M, SM, mats, base = [], [], [], [], [], [], 0
    for o, m in gather(root):
        d = o.data
        if not len(d.polygons):
            continue
        v = np.empty(len(d.vertices) * 3, 'f4')
        d.vertices.foreach_get('co', v)
        loops = np.empty(len(d.loops), 'i4')
        d.loops.foreach_get('vertex_index', loops)
        sizes, index, smooth = np.empty(len(d.polygons), 'i4'), np.empty(len(d.polygons), 'i4'), np.empty(len(d.polygons), bool)
        d.polygons.foreach_get('loop_total', sizes)
        d.polygons.foreach_get('material_index', index)
        d.polygons.foreach_get('use_smooth', smooth)
        names = [x.material.name if x.material else NO_MATERIAL for x in o.material_slots] or [NO_MATERIAL]
        for n in names:
            if n not in mats:
                mats.append(n)
        a = np.array(m)
        if np.linalg.det(a[:3, :3]) < 0:                 # mirrored by a negative scale: turn the faces back outward
            start = np.repeat(np.r_[0, np.cumsum(sizes)[:-1]], sizes)
            loops = loops[start + np.repeat(sizes, sizes) - 1 - (np.arange(len(loops)) - start)]
        V.append(v.reshape(-1, 3) @ a[:3, :3].T + a[:3, 3])
        L.append(loops + base)
        S.append(sizes)
        SM.append(smooth)
        M.append(np.array([mats.index(n) for n in names])[np.clip(index, 0, len(names) - 1)])
        base += len(v) // 3
    if not V:
        return None
    return Mesh(np.vstack(V), np.concatenate(L), np.concatenate(S), np.concatenate(M), mats, np.concatenate(SM))


def base_look(m):
    """Plain colour, roughness, metal, glow and transparency of a material. Pictures and node set-ups stay behind in the scene."""
    look = dict(rgb=[round(float(x), 4) for x in m.diffuse_color[:3]])
    if m.use_nodes and m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                for key, socket in (('rgb', 'Base Color'), ('rough', 'Roughness'), ('metal', 'Metallic')):
                    q = n.inputs[socket]
                    if not q.is_linked:
                        look[key] = [round(float(x), 4) for x in q.default_value[:3]] if key == 'rgb' else round(float(q.default_value), 4)
                glow, rgb, alpha = (n.inputs[k] for k in ('Emission Strength', 'Emission Color', 'Alpha'))
                if not glow.is_linked and glow.default_value > 0 and not rgb.is_linked and max(rgb.default_value[:3]) > 0:
                    look['glow'], look['glow_rgb'] = round(float(glow.default_value), 4), [round(float(x), 4) for x in rgb.default_value[:3]]
                if not alpha.is_linked and alpha.default_value < 1:
                    look['alpha'] = round(float(alpha.default_value), 4)
                break
    return look


# ---------------------------------------------------------------- rendering (Cycles on the CPU; no GPU or display needed)
def studio(scene, threads, samples, denoise=True):
    r = scene.render
    r.engine = 'CYCLES'
    if threads:
        r.threads_mode, r.threads = 'FIXED', threads
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.resolution_percentage = 100
    c = scene.cycles
    c.device, c.samples, c.use_denoising, c.seed, c.max_bounces = 'CPU', samples, denoise, 7, 2
    scene.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('studio')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.80, .82, .85, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .45
    scene.world = w
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 2, .05
    sun.rotation_euler = (.75, .2, -.6)
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    cam.data.sensor_fit, cam.data.clip_start, cam.data.clip_end = 'VERTICAL', .01, 1e5
    scene.collection.objects.link(sun)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def as_rendered():
    """Show in the viewport what a render shows, in memory only, so that counting matches the picture."""
    for x in (*bpy.data.collections, *bpy.data.objects):
        x.hide_viewport = x.hide_render
    for q in _layers():
        q.hide_viewport = False
    bpy.context.view_layer.update()


def picture_object(scene, cam, obj_low, obj_high, azimuth, elevation, path, width, height, fov=0.66):
    """Fit a box into the picture"""
    lo, hi = np.asarray(obj_low, float), np.asarray(obj_high, float)
    cam.data.angle_y = fov
    aim(cam, (lo + hi) / 2, azimuth, elevation, max(.2, float(np.linalg.norm(hi - lo)) * 1.55))
    return render(scene, path, width, height)


def aim(cam, target, azimuth, elevation, distance):
    from math import cos, sin
    d = Vector((sin(azimuth) * cos(elevation), -cos(azimuth) * cos(elevation), sin(elevation)))
    cam.location = Vector(target) + d * distance
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()


def render(scene, path, width, height):
    scene.render.resolution_x, scene.render.resolution_y = int(width), int(height)
    scene.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True, scene=scene.name)
    from PIL import Image
    with Image.open(path) as im:
        return np.asarray(im.convert('RGB')).astype(int)
