"""The courier has a letter for you: hands on the belt of the bag, a crouch, a jump with one arm thrown up, a soft landing, a wave.
First written as five poses that read as silhouettes, then timed. Two and a half seconds, closes into a loop."""
DOWN = {'bothUpperArm': {'lift': -28}, 'bothLowerArm': {'bend': 12}}
LOOSE = {f'both{f}{j}': {'curl': c} for f, c in (('Index', 10), ('Middle', 14), ('Ring', 18), ('Little', 22)) for j in ('Proximal', 'Intermediate')}
OPEN = {f'left{f}{j}': {'curl': -6} for f in ('Index', 'Middle', 'Ring', 'Little') for j in ('Proximal', 'Intermediate')}

READY = dict(hips=(.018, .004, -.008), leftFoot=(0, 0, 0, 0), rightFoot=(-.012, -.020, 0, 0), expressions={'happy': .15}, bones={
    **LOOSE, 'hips': {'side': -3, 'turn': -4}, 'spine': {'side': 2}, 'chest': {'side': 3, 'turn': 3}, 'neck': {'side': -2}, 'head': {'side': 6, 'turn': 5}, 'leftShoulder': {'lift': -3},
    'leftUpperArm': {'lift': -30, 'bend': 4}, 'leftLowerArm': {'bend': 22}, 'rightUpperArm': {'lift': -14, 'bend': 24}, 'rightLowerArm': {'bend': 92, 'turn': 48}, 'rightHand': {'side': -10}})
CROUCH = dict(hips=(0, .030, -.105), leftFoot=(.010, 0, 0, 0), rightFoot=(-.014, -.020, 0, 0), expressions={'blink': .55}, bones={
    **LOOSE, 'hips': {'bend': 16}, 'spine': {'bend': 12}, 'chest': {'bend': 10}, 'neck': {'bend': -4}, 'head': {'bend': -6}, 'bothShoulder': {'lift': -4},
    'bothUpperArm': {'lift': -26, 'bend': -38}, 'bothLowerArm': {'bend': 34}})
LEAP = dict(hips=(.006, -.010, .165), leftFoot=(.035, .085, .215, -38), rightFoot=(-.040, .020, .120, -30), expressions={'happy': 1, 'aa': .35}, bones={
    **LOOSE, **OPEN, 'hips': {'bend': -7, 'side': 7}, 'spine': {'bend': -6, 'side': -3}, 'chest': {'bend': -8, 'side': -6}, 'neck': {'bend': 2}, 'head': {'bend': -2, 'side': -9}, 'leftShoulder': {'lift': 16},
    'leftUpperArm': {'lift': 88}, 'leftLowerArm': {'lift': 12}, 'rightShoulder': {'lift': 3}, 'rightUpperArm': {'lift': 30, 'bend': -12}, 'rightLowerArm': {'bend': 26}})
LANDED = dict(hips=(.004, .022, -.092), leftFoot=(.022, .012, 0, 0), rightFoot=(-.026, -.024, 0, 0), expressions={'happy': .8}, bones={
    **LOOSE, **OPEN, 'hips': {'bend': 13}, 'spine': {'bend': 8}, 'chest': {'bend': 6}, 'neck': {'bend': -5}, 'head': {'bend': -10, 'side': 2}, 'leftShoulder': {'lift': 6},
    'leftUpperArm': {'lift': 62}, 'leftLowerArm': {'bend': 42}, 'rightUpperArm': {'lift': 0, 'bend': -10}, 'rightLowerArm': {'bend': 30}})


def wave(tilt, twist):
    return dict(hips=(.022, .004, -.010), leftFoot=(.020, .012, 0, 0), rightFoot=(-.026, -.024, 0, 0), expressions={'happy': .9, 'aa': .15}, bones={
        **LOOSE, **OPEN, 'hips': {'side': -4}, 'spine': {'side': 2}, 'chest': {'side': 4, 'turn': -3}, 'neck': {'side': -2}, 'head': {'side': 9 + tilt * .12, 'bend': 2}, 'leftShoulder': {'lift': 8},
        'leftUpperArm': {'lift': 30, 'bend': 10}, 'leftLowerArm': {'lift': 84 + tilt}, 'leftHand': {'lift': tilt * .5, 'twist': twist}, 'rightUpperArm': {'lift': -14, 'bend': 22}, 'rightLowerArm': {'bend': 88, 'turn': 46}, 'rightHand': {'side': -10}})


CLIP = dict(name='letter for you', fps=24, frames=66, loop=True, keys=[
    (0, READY, 'slow'), (9, CROUCH, 'gather'), (12, CROUCH, 'burst'), (19, LEAP, 'gather'), (25, LANDED, 'over'), (33, wave(-20, 20), 'soft'), (38, wave(12, 20), 'soft'), (43, wave(-18, 20), 'soft'), (48, wave(10, 20), 'soft'), (53, wave(-2, 20), 'slow')],
    late={'chest': 1, 'neck': 1, 'head': 2, 'leftLowerArm': 1, 'rightLowerArm': 1, 'leftHand': 2, 'rightHand': 2}, faces={'blink': [(0, 0), (6, 0), (9, .6), (12, .6), (14, 0), (58, 0), (60, 1), (63, 0), (66, 0)]},
    follow={f'{s}Coat{k}': [s + 'UpperLeg', v, w] for s in ('left', 'right') for k, v, w in (('Front', .9, 'forward'), ('Side', .5, 'both'), ('Back', .6, 'back'))},
    swing={**{s + b: (.30, .42, 26) for s in ('left', 'right') for b in ('CoatFront', 'CoatSide', 'CoatBack')}, 'leftHair': (.26, .40, 24), 'rightHair': (.26, .40, 24), 'hairBack': (.26, .40, 24), 'hairSide1': (.16, .28, 48), 'scarfTail1': (.14, .26, 55), 'bag': (.20, .30, 30)})
