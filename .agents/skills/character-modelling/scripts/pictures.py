"""Opens a finished .glb again and takes pictures of it: views, face, expressions, poses. Works for any skinned .glb with the bone names of
VRM 1.0, whoever made it.
    pictures.py --glb character.glb --out previews [--poses poses.json] [--only views,face,expressions,poses,clay,outline] [--samples 12] [--size 560]
    pictures.py --glb motion/clip.glb --out motion --only film [--yaw 25]      film.gif, film.mp4 (with ffmpeg) and the key poses as a strip
The picture is drawn in cel shading with outlines, only to judge the shape: the file itself carries colours, not this look."""
import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import bpy
import bmesh                                                     # only there once bpy is loaded
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from charkit import touch
from charkit.blend import leave
from charkit.pose import apply, clear, poses_for, prepare

TINT = dict(skin=(.86, .66, .66), face=(.86, .66, .66), hair=(.70, .66, .82), cloth=(.66, .66, .82), default=(.70, .68, .80))
PLAIN = ('eye', 'line', 'mouth', 'glow')                         # materials by the start of their name: no shade, no outline


def nodes(m):
    m.use_nodes = True; t = m.node_tree
    return t, t.nodes.new, t.links.new


def cel(m, clay=False):
    """Two tones by the direction of the light, which hangs beside the camera."""
    t, new, link = nodes(m); old = next((n for n in t.nodes if n.type == 'TEX_IMAGE'), None); flat = m.name.lower().startswith(PLAIN)
    bsdf = next((n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'), None); rgba = tuple(bsdf.inputs['Base Color'].default_value) if bsdf else (.8, .8, .8, 1)
    out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); e = new('ShaderNodeEmission'); g = new('ShaderNodeNewGeometry')
    light = new('ShaderNodeCombineXYZ'); light.name = 'LIGHT'; d = new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'
    link(g.outputs['Normal'], d.inputs[0]); link(light.outputs[0], d.inputs[1])
    r = new('ShaderNodeMapRange'); mixc = new('ShaderNodeMix'); mixc.data_type = 'RGBA'; mul = new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1
    link(d.outputs['Value'], r.inputs['Value'])
    if clay:
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = -.6, 1; mixc.inputs[6].default_value = (.10, .10, .12, 1); mixc.inputs[7].default_value = (.72, .70, .68, 1)
    else:
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = .02, .09
        key = next((k for k in TINT if m.name.lower().startswith(k)), 'default'); mul.inputs[7].default_value = (*TINT[key], 1)
        for s in (mul.inputs[6], mixc.inputs[7]):
            link(old.outputs['Color'], s) if old else setattr(s, 'default_value', rgba)
        link(mul.outputs[2], mixc.inputs[6])
        if flat:
            r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = -3, -2
    link(r.outputs['Result'], mixc.inputs[0]); link(mixc.outputs[2], e.inputs['Color'])
    if m.use_backface_culling:
        b = new('ShaderNodeBsdfTransparent'); s = new('ShaderNodeMixShader'); link(g.outputs['Backfacing'], s.inputs[0]); link(e.outputs[0], s.inputs[1]); link(b.outputs[0], s.inputs[2]); link(s.outputs[0], out.inputs['Surface'])
    else:
        link(e.outputs[0], out.inputs['Surface'])


def outline(scene, objects, width):
    """A second skin, pushed out a little, of which only the far side is drawn: a line around every form, also where forms overlap."""
    ink = bpy.data.materials.new('OUTLINE'); t, new, link = nodes(ink); g = new('ShaderNodeNewGeometry'); e = new('ShaderNodeEmission'); e.inputs['Color'].default_value = (.055, .028, .035, 1)
    b = new('ShaderNodeBsdfTransparent'); s = new('ShaderNodeMixShader'); link(g.outputs['Backfacing'], s.inputs[0]); link(b.outputs[0], s.inputs[1]); link(e.outputs[0], s.inputs[2])
    link(s.outputs[0], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface']); made = []
    for o in objects:
        c = o.copy(); c.data = o.data.copy(); plain = [m.name.lower().startswith(PLAIN) for m in c.data.materials]; m = bmesh.new(); m.from_mesh(c.data)
        bmesh.ops.delete(m, geom=[f for f in m.faces if plain[f.material_index]], context='FACES'); m.to_mesh(c.data); m.free()
        if not len(c.data.polygons):
            continue
        for i in range(len(c.data.materials)):
            c.data.materials[i] = ink
        d = c.modifiers.new('Out', 'DISPLACE'); d.strength, d.mid_level, d.direction = width, 0, 'NORMAL'; scene.collection.objects.link(c); made.append(c)
    return made


def setup(path, samples, clay=False, line=.0011, fps=24):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = fps; bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    for o in list(bpy.data.objects):                              # the importer adds a ball as a stand-in shape for bones
        if o.type == 'MESH' and not any(m.type == 'ARMATURE' for m in o.modifiers):
            bpy.data.objects.remove(o)
    s = bpy.context.scene; arm = next(o for o in s.objects if o.type == 'ARMATURE'); ms = [o for o in s.objects if o.type == 'MESH']
    for m in {m for o in ms for m in o.data.materials}:
        cel(m, clay)
    if not clay:
        ms = ms + outline(s, ms, line)
    s.render.engine = 'CYCLES'; c = s.cycles; c.samples, c.use_denoising, c.max_bounces, c.transparent_max_bounces, c.use_adaptive_sampling = samples, False, 0, 24, False
    s.render.film_transparent = False; s.view_settings.view_transform = 'Standard'; s.render.use_persistent_data = True; s.render.threads_mode = 'AUTO'
    w = bpy.data.worlds.new('W'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.80, .84, .86, 1)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'
    return s, arm, ms, cam


def shoot(s, cam, out, centre, height, yaw=0, pitch=0, size=(400, 700), perspective=False):
    """yaw 0 is the front, 90 shows the character's left side. height: metres from the lower to the upper border."""
    d = Vector((math.sin(math.radians(yaw)) * math.cos(math.radians(pitch)), -math.cos(math.radians(yaw)) * math.cos(math.radians(pitch)), math.sin(math.radians(pitch))))
    cam.data.ortho_scale = height * max(1, size[0] / size[1]); cam.data.type = 'PERSP' if perspective else 'ORTHO'; far = 4.
    if perspective:
        cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(28); far = height / 2 / math.tan(math.radians(14))
    cam.location = Vector(centre) + d * far; q = (-d).to_track_quat('-Z', 'Y'); cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = q
    light = q @ Vector((-.42, .50, .76)).normalized()
    for m in bpy.data.materials:
        n = m.node_tree and m.node_tree.nodes.get('LIGHT')
        if n:
            for i in range(3):
                n.inputs[i].default_value = light[i]
    s.render.resolution_x, s.render.resolution_y = size; s.render.filepath = out; bpy.ops.render.render(write_still=True)
    return Image.open(out).convert('RGB')


def black(objects, colours=False):
    """Everything in one dark tone, or every material in its middle colour without light: only the outline and the large areas are left to judge."""
    for o in objects:
        o.hide_render = 'Out' in o.modifiers                     # the drawn line would only make everything fatter
        for m in o.data.materials:
            t = m.node_tree; old = next((n for n in t.nodes if n.type == 'TEX_IMAGE'), None); e = t.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (.035, .035, .05, 1)
            if colours and old:
                t.links.new(old.outputs['Color'], e.inputs['Color'])
            t.links.new(e.outputs[0], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])


def film(o, L):
    """Frames of the clip as it is in the .glb, and a strip with the key poses: what cannot be read as a black shape will not be read in motion."""
    side = os.path.splitext(o.glb)[0] + '.json'; c = json.load(open(side)) if os.path.exists(side) else dict(fps=24, keys=[], loop=True); s, arm, ms, cam = setup(o.glb, o.samples, fps=c['fps']); acts = [x.animation_data.action for x in [arm] if x.animation_data and x.animation_data.action]
    if not acts:
        sys.exit('There is no motion in this file.')
    last = c.get('frames') or int(round(max(a.frame_range[1] for a in acts))); tmp = os.path.join(o.out, '.shot.png'); N = o.size; lo, hi = np.full(3, 9.), np.full(3, -9.)
    for f in range(0, last + 1, 3):
        s.frame_set(f); d = bpy.context.evaluated_depsgraph_get()
        for m in ms:
            b = np.array([m.matrix_world @ Vector(q) for q in m.evaluated_get(d).bound_box]); lo, hi = np.minimum(lo, b.min(0)), np.maximum(hi, b.max(0))
    me = bpy.data.meshes.new('floor'); r = .30 * (hi[2] - lo[2]) / 1.5; me.from_pydata([(r * math.cos(i * math.pi / 32), r * math.sin(i * math.pi / 32), -.0005) for i in range(64)], [], [list(range(64))]); disc = bpy.data.objects.new('floor', me); s.collection.objects.link(disc); m = bpy.data.materials.new('floor'); t, new, link = nodes(m); e = new('ShaderNodeEmission'); e.inputs['Color'].default_value = (.60, .66, .70, 1); link(e.outputs[0], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface']); me.materials.append(m)
    mid = (float(lo[0] + hi[0]) / 2, 0, float(lo[2] + hi[2]) / 2); height = float(hi[2] - min(lo[2], 0)) * 1.08; size = (int(N * .9), N); every = 1; pics = []
    for f in range(0, last if c.get('loop') else last + 1, every):
        s.frame_set(f); pics.append(shoot(s, cam, tmp, mid, height, o.yaw, 6, size=size))
    shots = [(f'{L("key")} {f}', pics[min(f, len(pics) - 1)]) for f in dict.fromkeys(c['keys']) if f < len(pics) or not c.get('loop')]
    for i, p in enumerate(pics): p.save(os.path.join(o.out, f'.f{i:04d}.png'))
    flat = [p.quantize(128, dither=Image.Dither.NONE) for p in pics[::2 if c['fps'] > 20 else 1]]; flat[0].save(os.path.join(o.out, 'film.gif'), save_all=True, append_images=flat[1:], duration=int(1000 / c['fps'] * (2 if c['fps'] > 20 else 1)), loop=0, optimize=True); print(os.path.join(o.out, 'film.gif'))
    if shutil.which('ffmpeg'):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-stream_loop', '2' if c.get('loop') else '0', '-framerate', str(c['fps']), '-i', os.path.join(o.out, '.f%04d.png'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-pix_fmt', 'yuv420p', '-crf', '18', os.path.join(o.out, 'film.mp4')], check=True); print(os.path.join(o.out, 'film.mp4'))
    for i in range(len(pics)): os.remove(os.path.join(o.out, f'.f{i:04d}.png'))
    if shots:
        black([m for m in ms]); dark = []
        for n, _ in shots: s.frame_set(int(n.split()[-1])); dark.append(('', shoot(s, cam, tmp, mid, height, o.yaw, 6, size=size)))
        k = .6; small = lambda p: p.resize((int(p.width * k), int(p.height * k)), Image.LANCZOS); sheet([(n, small(p)) for n, p in shots] + [(' ', small(p)) for _, p in dark], len(shots), os.path.join(o.out, 'keys.png'))
    os.remove(tmp)


def font(size):
    for p in ('/usr/share/fonts/truetype/fonts-japanese-gothic.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'C:/Windows/Fonts/meiryo.ttc'):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def sheet(pictures, columns, path, labels=True):
    w, h = pictures[0][1].size; rows = math.ceil(len(pictures) / columns); im = Image.new('RGB', (w * columns, h * rows), (236, 240, 242)); d = ImageDraw.Draw(im); f = font(max(14, h // 26))
    for i, (name, p) in enumerate(pictures):
        x, y = i % columns * w, i // columns * h; im.paste(p, (x, y))
        if labels:
            b = d.textbbox((x + 8, y + 6), name, font=f); d.rectangle((b[0] - 5, b[1] - 4, b[2] + 5, b[3] + 4), fill=(52, 40, 44)); d.text((x + 8, y + 6), name, font=f, fill=(255, 255, 255))
    im.save(path); print(path)


def main():
    a = argparse.ArgumentParser(); a.add_argument('--glb', required=True); a.add_argument('--out', required=True); a.add_argument('--poses'); a.add_argument('--only', default='views,face,expressions,poses,clay,outline')
    a.add_argument('--samples', type=int, default=12); a.add_argument('--yaw', type=float, default=25); a.add_argument('--size', type=int, default=560); a.add_argument('--want', help='character.json, for the bones that follow others'); a.add_argument('--names', help='JSON file {label in English: label to print}'); o = a.parse_args()
    known = ['views', 'face', 'expressions', 'poses', 'clay', 'outline', 'film']; want = o.only.split(','); wrong = [k for k in want if k not in known]
    if wrong:
        a.error(f'--only knows {", ".join(known)}, not {", ".join(wrong)}')
    os.makedirs(o.out, exist_ok=True); tmp = os.path.join(o.out, '.shot.png'); say = json.load(open(o.names, encoding='utf-8')) if o.names else {}
    L = lambda k: say.get(k, k)
    if 'film' in want:
        film(o, L); want = [k for k in want if k != 'film']
        if not want:
            return
    rules = json.load(open(o.want, encoding='utf-8')) if o.want else {}; follow = rules.get('follow'); poses = poses_for(rules, json.load(open(o.poses, encoding='utf-8')) if o.poses else None)
    s, arm, ms, cam = setup(o.glb, o.samples); prepare(arm, rules, poses); P = np.vstack([np.array([m.matrix_world @ v.co for v in m.data.vertices]) for m in ms]); lo, hi = P.min(0), P.max(0); H = hi[2] - lo[2]
    head = arm.matrix_world @ arm.data.bones['head'].head_local; top = hi[2]; fh = (top - head.z) * 1.16; fc = (head.x, 0, (top + head.z) / 2 - .02 * H / 1.4)
    full = (0, 0, (lo[2] + hi[2]) / 2); N = o.size
    def go(name, *b, **k):
        return L(name), shoot(s, cam, tmp, *b, **k)
    wide = max(.52, min(1., (hi[0] - lo[0]) / H * 1.06))
    if 'views' in want:
        z = (int(N * wide * 1.25), int(N * 1.25)); sheet([go(n, full, H * 1.06, y, p, size=z) for n, y, p in (('front', 0, 0), ('three quarters', 38, 0), ('side', 90, 0), ('back', 180, 0))], 4, os.path.join(o.out, 'views.png'))
        sheet([go(n, full, H * 1.2, y, p, size=(N, N)) for n, y, p in (('from above, front', 20, 40), ('from above, back', 200, 40), ('from below', 25, -30))], 3, os.path.join(o.out, 'angles.png'))
    if 'face' in want:
        sheet([go(n, fc, fh * k, y, p, size=(N, N)) for n, y, p, k in (('face', 0, 0, 1), ('face 30', 30, 0, 1), ('face 60', 60, 0, 1), ('face side', 90, 0, 1), ('face from above', 20, 35, 1.1), ('face from below', 20, -28, 1.05))], 3, os.path.join(o.out, 'face.png'))
    keyed = [m for m in ms if m.data.shape_keys]; names = list(dict.fromkeys(k.name for m in keyed for k in m.data.shape_keys.key_blocks[1:]))
    def show(name, v=1.):
        for m in keyed:
            if name in m.data.shape_keys.key_blocks:
                m.data.shape_keys.key_blocks[name].value = v
    if 'expressions' in want and names:
        for yaw, file in ((12, 'expressions.png'), (52, 'expressions-side.png')):                   # lids and lashes that stand off are seen only from the side
            shots = [go('neutral', fc, fh * .82, yaw, 0, size=(N * 3 // 4, N * 3 // 4))]
            for n in names:
                show(n); shots.append(go(n, fc, fh * .82, yaw, 0, size=(N * 3 // 4, N * 3 // 4))); show(n, 0)
            sheet(shots, 5, os.path.join(o.out, file))
    if 'poses' in want:
        shots = []; T = touch.measure(arm, [m for m in ms if 'Out' not in m.modifiers], rules['touch']) if rules.get('touch') else None
        for n, p in poses.items():
            apply(arm, p, follow); T and p['bones'] and touch.settle(arm, T, rules.get('hang')); [show(k, v) for k, v in p.get('expressions', {}).items()]; yaw = p.get('yaw', 25)
            shots.append(go(n, (0, 0, full[2] + p.get('up', 0)), H * p.get('zoom', 1.14), yaw, p.get('pitch', 5), size=(N, N))); clear(arm); [show(k, 0) for k in p.get('expressions', {})]
        sheet(shots, min(5, len(shots)), os.path.join(o.out, 'poses.png'))
    if 'outline' in want:
        around = (('front', 0, 0), ('three quarters', 38, 0), ('side', 90, 0), ('back, turned', 215, 0), ('from above', 25, 35), ('from below', 25, -35)); z = (int(N * wide), N); rows = []
        for colours in (True, False):
            black(ms, colours); rows += [(n if colours else ' ', shoot(s, cam, tmp, full, H * 1.14, y, p, size=z)) for n, y, p in ((L(n), y, p) for n, y, p in around)]
        sheet(rows, len(around), os.path.join(o.out, 'outline.png'))
    if 'clay' in want:
        s, arm, ms, cam = setup(o.glb, o.samples, clay=True); prepare(arm, rules); z = (int(N * wide), N)
        sheet([go(n, full, H * 1.06, y, 0, size=z) for n, y in (('front', 0), ('side', 90), ('back', 180))] + [go(n, fc, fh, y, 0, size=z) for n, y in (('face', 0), ('face 35', 35), ('face side', 90))], 6, os.path.join(o.out, 'clay.png'))
    if os.path.exists(tmp):
        os.remove(tmp)


if __name__ == '__main__':
    main(); leave(0)
