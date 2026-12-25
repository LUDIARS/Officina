"""Takes in three levels that somebody else made, one .glb each, so that they pass the same checks and go into the scene the same way.

job.json: "files": ["given/<unit>_near.glb", "given/<unit>_medium.glb", "given/<unit>_far.glb"] and, if needed,
"params": {"move": [x, y, z], "turn": degrees about Z}, when their origin or front differs from the original's.
"""
import bpy
import numpy as np
from lodkit import blend as B
from lodkit.kit import Kit
from lodkit.mesh import Mesh

MATERIALS = {}                                       # filled from the files


def build(source, level, params):
    [path] = [f for f in params['files'] if f.endswith(f'_{level}.glb')]
    B.new_file()
    bpy.ops.import_scene.gltf(filepath=path)         # turns the file's Y-up into Z-up; its front, +Z, becomes -Y
    place = Kit.move(*params.get('move', (0, 0, 0)), turn=np.radians(params.get('turn', 0)))
    # a .glb holds triangles only
    v, loops, mat, smooth, names, n = [], [], [], [], [], 0
    for o in (o for o in bpy.data.objects if o.type == 'MESH'):
        d, slots = o.data, []
        for m in d.materials or [None]:
            name = m.name if m else B.NO_MATERIAL
            if name not in names:
                names.append(name)
                MATERIALS.setdefault(name, B.base_look(m) if m else dict(rgb=(.8, .8, .8)))
            slots.append(names.index(name))
        co = np.empty(len(d.vertices) * 3, 'f4')
        li, mi, sm = np.empty(len(d.loops), 'i4'), np.empty(len(d.polygons), 'i4'), np.empty(len(d.polygons), bool)
        d.vertices.foreach_get('co', co)
        d.loops.foreach_get('vertex_index', li)
        d.polygons.foreach_get('material_index', mi)
        d.polygons.foreach_get('use_smooth', sm)
        at = place @ np.array(o.matrix_world)
        v.append(co.reshape(-1, 3) @ at[:3, :3].T + at[:3, 3])
        loops.append(li + n)
        mat.append(np.array(slots, 'i4')[mi])
        smooth.append(sm)
        n += len(d.vertices)
    V, T, mat, smooth = np.round(np.vstack(v) * 8192) / 8192, np.concatenate(loops).reshape(-1, 3), np.concatenate(mat), np.concatenate(smooth)
    # rounded to the grid every unit uses; slivers that have no area on it are left out
    keep = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1) > 1e-9
    print(f'{level}: {len(T):,} triangles taken in, {int((~keep).sum())} without area left out')      # lettering often brings some; the log goes to run.log
    return Mesh(V, T[keep].ravel(), np.full(int(keep.sum()), 3), mat[keep], names, smooth[keep])
