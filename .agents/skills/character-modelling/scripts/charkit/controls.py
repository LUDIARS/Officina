"""Handles for the animator, in the .blend only; the .glb gets the bones they move and nothing else.

One place per thing to grab, each with its own form and colour (her left blue, her right red, the middle yellow), and everything that should
not be touched is locked. Arms follow their bones (FK) until `ik` on the hand's handle is set to 1; legs follow the foot's handle (IK)."""
import math
import bpy
from mathutils import Vector

SIDES = (('left', 'THEME04'), ('right', 'THEME01')); MIDDLE = 'THEME09'
LIMBS = (('Hand', 'UpperArm', 'LowerArm', 'Hand', 0., 1), ('Foot', 'UpperLeg', 'LowerLeg', 'Foot', 1., -1))               # handle, upper bone, lower bone, end, IK at the start, pole: 1 behind, -1 in front


def _shape(name, kind):
    """A wire form that stands for a bone in the viewport."""
    me = bpy.data.meshes.new(name); n = 24
    if kind == 'ring':
        v = [(math.cos(2 * math.pi * i / n), .5, math.sin(2 * math.pi * i / n)) for i in range(n)]; e = [(i, (i + 1) % n) for i in range(n)]
    elif kind == 'box':
        v = [(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]; e = [(a, b) for a in range(8) for b in range(a) if bin(a ^ b).count('1') == 1]
    else:
        v = [(.5, 0, 0), (-.5, 0, 0), (0, .5, 0), (0, -.5, 0), (0, 0, .5), (0, 0, -.5)]; e = [(a, b) for a in range(6) for b in range(a) if a // 2 != b // 2]
    me.from_pydata(v, e, []); o = bpy.data.objects.new(name, me); return o


def add(arm):
    """Gives the armature its handles. Returns the names of the added bones."""
    have = {b.name for b in arm.data.bones}; limbs = [q for q in LIMBS if all(s + b in have for s, _ in SIDES for b in q[1:4])]; made = []; bpy.context.view_layer.objects.active = arm; H = max(b.tail_local.z for b in arm.data.bones)
    bpy.ops.object.mode_set(mode='EDIT'); E = arm.data.edit_bones
    for s, _ in SIDES:
        for handle, up, low, end, _, way in limbs:
            b = E.new(f'{s}{handle}IK'); q = E[s + end]; b.head, b.tail, b.roll, b.use_deform = q.head, q.tail, q.roll, False; made.append(b.name)
            p = E.new(f'{s}{handle}Pole'); m = E[s + low].head; bend = m - (E[s + up].head + E[s + low].tail) / 2; straight = Vector((0, way, 0)); d = (bend.normalized() * .35 * min(1, bend.length / .004) + straight).normalized(); p.head = m + d * .22 * H; p.tail = p.head + Vector((0, 0, .03)); p.use_deform = False; made.append(p.name)
    bpy.ops.object.mode_set(mode='OBJECT'); shapes = bpy.data.collections.get('handles') or bpy.data.collections.new('handles'); form = {}
    for k in ('ring', 'box', 'eight'):
        form[k] = _shape('handle ' + k, k); shapes.objects.link(form[k])
    for b in arm.pose.bones:
        s = next((c for n, c in SIDES if b.name.startswith(n)), MIDDLE); b.bone.color.palette = b.color.palette = s; b.lock_scale = (True,) * 3
        b.lock_location = (b.name not in made and b.name != 'hips',) * 3; kind = 'eight' if b.name.endswith('Pole') else 'box' if b.name.endswith('IK') or b.name == 'hips' else 'ring'; b.custom_shape = form[kind]
        size = dict(eight=.05 * H, box=.09 * H, ring=(.085 if b.name in ('spine', 'chest', 'head') else .020 if b.bone.length < .05 * H else .045) * H)[kind]; b.custom_shape_scale_xyz = (size / max(b.bone.length, 1e-4),) * 3 if b.use_custom_shape_bone_size else (size,) * 3
    for s, _ in SIDES:
        for handle, up, low, end, start, _ in limbs:
            h = arm.pose.bones[f'{s}{handle}IK']; h['ik'] = float(start); h.id_properties_ui('ik').update(min=0., max=1., description='0: the bones lead, 1: this handle leads'); h.lock_rotation = (False,) * 3
            for p in (f'{s}{handle}Pole',): arm.pose.bones[p].lock_rotation = (True,) * 3; arm.pose.bones[p].lock_rotation_w = True
            c = arm.pose.bones[s + low].constraints.new('IK'); c.name = 'follow the handle'; c.target = c.pole_target = arm; c.subtarget, c.pole_subtarget, c.chain_count, c.use_stretch = h.name, f'{s}{handle}Pole', 2, False
            r = arm.pose.bones[s + end].constraints.new('COPY_ROTATION'); r.name = 'turn with the handle'; r.target, r.subtarget = arm, h.name
            for k in (c, r):
                v = k.driver_add('influence').driver; v.type = 'AVERAGE'; x = v.variables.new(); x.targets[0].id = arm; x.targets[0].data_path = f'pose.bones["{h.name}"]["ik"]'
            # the turn of the pole is found by trying, since a straight limb gives no plane to calculate from
            best = (9., 0.); up_, low_ = arm.data.bones[s + up], arm.data.bones[s + low]; old = h['ik']; h['ik'] = 1.; arm.update_tag()
            for a in [math.radians(x) for x in range(-180, 180, 15)] + [None] * 40:
                if a is None: step_ = step_ * .6 if 'step_' in locals() else math.radians(10)
                for t in ([a] if a is not None else [best[1] - step_, best[1] + step_]):
                    c.pole_angle = (t + math.pi) % (2 * math.pi) - math.pi; bpy.context.view_layer.update(); off = (arm.pose.bones[s + low].head - low_.head_local).length + (arm.pose.bones[s + low].matrix.to_quaternion().rotation_difference(low_.matrix_local.to_quaternion()).angle) * .1
                    if off < best[0]: best = (off, t)
            del step_
            c.pole_angle = (best[1] + math.pi) % (2 * math.pi) - math.pi; h['ik'] = old; arm.update_tag(); bpy.context.view_layer.update()
    bpy.context.view_layer.update(); off = max((arm.pose.bones[b].tail - arm.data.bones[b].tail_local).length for b in have)
    if off > 4e-4:
        print(f'note: the handles move the resting pose by {off * 1000:.1f} mm')
    return made
