"""The stargazer walks: a girl, light and quiet, on the spot, so that the clip loops. Hair, skirt and hands as in stargazer_clip.py."""
import runpy
from pathlib import Path
SCENE = runpy.run_path(str(Path(__file__).with_name('stargazer_clip.py')))
CLIP = dict(name='walk', fps=24, walk=dict(style='light', steps=8, here=True, open=17, hands=SCENE['SOFT'], face={'happy': .35}),          # open: the hands have to pass outside the bell of the skirt
    faces={'blink': [(0, 0), (40, 0), (42, 1), (45, 0), (104, 0)]}, late={'leftHand': 2, 'rightHand': 2}, **{k: SCENE['CLIP'][k] for k in ('follow', 'swing', 'hang', 'touch')})
