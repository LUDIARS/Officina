"""Runs a character recipe and writes character.blend, character.glb and atlas.png.
    build.py --recipe work/<job-id>/character.py --out work/<job-id>/outputs/r1 [--size 2048] [--flat]
The recipe is a Python file with a function make() that returns an object with parts, rig, expressions and materials."""
import argparse
import importlib.util
import json
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from charkit import blend

a = argparse.ArgumentParser(); a.add_argument('--recipe', required=True); a.add_argument('--out', required=True); a.add_argument('--size', type=int, default=2048); a.add_argument('--flat', action='store_true', help='without the baked soft shade, quicker for the first rounds')
o = a.parse_args(); t = time.time()
s = importlib.util.spec_from_file_location('recipe', o.recipe); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
c = m.make()
r = blend.build(c, o.out, o.size, not o.flat)
print(json.dumps(dict(r, parts=len(c.parts), bones=len(c.rig.bones), seconds=round(time.time() - t, 1))))
blend.leave(0)
