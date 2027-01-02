"""Outlines of a three-view sheet, or of a .glb, as the file fit.mjs compares a formula model with. Needs numpy, scipy and Pillow.
    masks.py sheet SHEET.png --out masks.json [--boxes boxes.json]
    masks.py glb character.glb --out masks.json
The reading of the sheet is the one of character-modelling/scripts/views.py, boxes.json included."""
import argparse
import json
import os
import sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'character-modelling', 'scripts'))
import views

N = 500                                                                                   # pixels for the height of the figure

if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('what', choices=('sheet', 'glb')); a.add_argument('file'); a.add_argument('--out', required=True); a.add_argument('--boxes'); o = a.parse_args()
    if o.what == 'sheet':
        f, _, _, said = views.figures(o.file, json.load(open(o.boxes, encoding='utf-8')) if o.boxes else None)
        for n in said:
            print('note', n)
    else:
        V, T = views.load(o.file); px = N / np.ptp(V[:, 2]); f = {v: views.shadow(V, T, v, px) for v in views.VIEWS}
    r = {'pixels': N, 'views': {}}
    for v in views.VIEWS:
        m = f[v]; d = np.asarray(Image.fromarray(m).resize((max(1, round(m.shape[1] * N / len(m))), N))); axis = (views.heel_axis if v == 'side' else views.middle)(d)
        runs = []                                                                         # per row: where it starts and ends, again and again
        for row in d:
            e = np.flatnonzero(np.diff(np.r_[0, row.astype(int), 0])); runs.append(e.tolist())
        r['views'][v] = {'axis': round(float(axis), 2), 'rows': runs}
    json.dump(r, open(o.out, 'w')); print(o.out)
