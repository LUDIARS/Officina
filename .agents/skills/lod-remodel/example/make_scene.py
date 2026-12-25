"""Makes a small street scene from nothing, for trying the skill. All shapes are invented here.

  python make_scene.py OUT.blend
"""
import sys
from math import pi
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import bpy
import numpy as np
from mathutils import Matrix
from lodkit import blend as B
from lodkit.kit import Kit

LOOK = {'painted steel': dict(rgb=(.12, .25, .30), rough=.4), 'wood': dict(rgb=(.45, .28, .15)), 'stripe': dict(rgb=(.85, .75, .2)), 'lamp glass': dict(rgb=(1, .9, .7), glow=2), 'plaster': dict(rgb=(.75, .72, .66)), 'window picture': dict(rgb=(.16, .20, .24), rough=.2), 'ground': dict(rgb=(.32, .32, .33))}
scene = B.new_file()


def put(kit, name, at, parent=None):
    o = B.to_object(kit.mesh(), name, LOOK)
    scene.collection.objects.link(o)
    o.parent = parent
    o.matrix_basis = Matrix(at.tolist())
    return o


def rough_post(height, radius):
    k = Kit('far')
    k.lathe([(radius, 0), (radius, height)], 30, 'painted steel')
    return k


put(rough_post(.9, .10), 'Post A', Kit.move(1, 0, 0))
put(rough_post(.9, .10), 'Post B', Kit.move(3, 0, 0, turn=.4))
k = Kit('far')
k.box((-.8, -.2, .40), (1.6, .4, .06), 'wood')
k.box((-.7, -.15, 0), (.08, .3, .40), 'painted steel')
k.box((.62, -.15, 0), (.08, .3, .40), 'painted steel')
put(k, 'Bench', Kit.move(6, .3, 0, turn=.2))
k = Kit('far')                                         # a wall with flat painted windows: today's shape becomes the far level
k.box((-3, 0, 0), (6, 4, 6), 'plaster')
for x in (-2.2, -.6, 1.0):
    for z in (1.0, 3.6):
        k.add([(x, -.002, z), (x + 1.2, -.002, z), (x + 1.2, -.002, z + 1.5), (x, -.002, z + 1.5)], np.array([[0, 1, 2, 3]]), 'window picture')
put(k, 'House', Kit.move(4, 4, 0))
root = bpy.data.objects.new('Lamp', None)              # an object that is a parent with children, as imported models often are
scene.collection.objects.link(root)
root.matrix_basis = Matrix(Kit.move(-1, 0, 0).tolist())
put(rough_post(3.2, .06), 'Lamp pole', Kit.move(), root)
k = Kit('far')
k.box((-.12, -.12, 0), (.24, .24, .30), 'lamp glass')
put(k, 'Lamp head', Kit.move(0, 0, 3.2), root)
k = Kit('far')
k.box((-12, -14, -.1), (30, 24, .1), 'ground')
put(k, 'Ground', Kit.move())
cam = bpy.data.objects.new('Street view', bpy.data.cameras.new('Street view'))
scene.collection.objects.link(cam)
cam.location, cam.rotation_euler, cam.data.lens = (2.5, -9, 1.6), (pi / 2, 0, 0), 28
scene.camera = cam
light = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
light.data.energy, light.rotation_euler = 3, (.8, .2, -.5)
scene.collection.objects.link(light)
bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[1]).resolve()), compress=True)
B.leave()
