"""The courier has a letter for you: hands on the belt of the bag, a crouch, a jump with one arm thrown up, a soft landing, a wave.
First written as five poses that read as silhouettes, then timed. Two and a half seconds, closes into a loop."""
LOOSE = {f'both{f}{j}': {'fold': c} for f, c in (('Index', 10), ('Middle', 14), ('Ring', 18), ('Little', 22)) for j in ('Proximal', 'Intermediate')}
OPEN = {f'left{f}{j}': {'fold': -6} for f in ('Index', 'Middle', 'Ring', 'Little') for j in ('Proximal', 'Intermediate')}

READY = dict(hips=(.018, .004, -.008), leftFoot=(0, 0, 0, 0), rightFoot=(-.012, -.020, 0, 0), expressions={'happy': .15}, bones={
    **LOOSE, 'hips': {'side': -3, 'turn': -4}, 'spine': {'side': 2}, 'chest': {'side': 3, 'turn': 3}, 'neck': {'side': -2}, 'head': {'side': 6, 'turn': 5}, 'leftShoulder': {'lift': -3},
    'leftUpperArm': {'lift': -30, 'bend': 4}, 'leftLowerArm': {'fold': 18}, 'rightUpperArm': {'lift': -14, 'bend': 24, 'twist': -48}, 'rightLowerArm': {'fold': 104}})
CROUCH = dict(hips=(0, .030, -.105), leftFoot=(0, 0, 0, 0), rightFoot=(-.012, -.020, 0, 0), expressions={'blink': .55}, bones={
    **LOOSE, 'hips': {'bend': 16}, 'spine': {'bend': 12}, 'chest': {'bend': 10}, 'neck': {'bend': -4}, 'head': {'bend': -6}, 'bothShoulder': {'lift': -4},
    'bothUpperArm': {'lift': -26, 'bend': -38}, 'bothLowerArm': {'fold': 34}})
LEAP = dict(hips=(.006, -.010, .165), leftFoot=(.035, .085, .215, -38), rightFoot=(-.040, .020, .120, -30), expressions={'happy': 1, 'aa': .35}, bones={
    **LOOSE, **OPEN, 'hips': {'bend': -7, 'side': 7}, 'spine': {'bend': -6, 'side': -3}, 'chest': {'bend': -8, 'side': -6}, 'neck': {'bend': 2}, 'head': {'bend': -2, 'side': -9}, 'leftShoulder': {'lift': 16},
    'leftUpperArm': {'lift': 88, 'twist': 70}, 'leftLowerArm': {'fold': 12}, 'rightShoulder': {'lift': 3}, 'rightUpperArm': {'lift': 30, 'bend': -12}, 'rightLowerArm': {'fold': 26}})
LANDED = dict(hips=(.004, .022, -.092), leftFoot=(0, 0, 0, 0), rightFoot=(-.012, -.020, 0, 0), expressions={'happy': .8}, bones={
    **LOOSE, **OPEN, 'hips': {'bend': 13}, 'spine': {'bend': 8}, 'chest': {'bend': 6}, 'neck': {'bend': -5}, 'head': {'bend': -10, 'side': 2}, 'leftShoulder': {'lift': 6},
    'leftUpperArm': {'lift': 62, 'twist': 78}, 'leftLowerArm': {'fold': 42}, 'rightUpperArm': {'lift': 0, 'bend': -10}, 'rightLowerArm': {'fold': 30}})


def wave(tilt):                                                                # the upper arm is turned out, so the elbow can fold upwards and the palm looks at you
    return dict(hips=(.022, .004, -.010), leftFoot=(0, 0, 0, 0), rightFoot=(-.012, -.020, 0, 0), expressions={'happy': .9, 'aa': .15}, bones={
        **LOOSE, **OPEN, 'hips': {'side': -4}, 'spine': {'side': 2}, 'chest': {'side': 4, 'turn': -3}, 'neck': {'side': -2}, 'head': {'side': 9 + tilt * .12, 'bend': 2}, 'leftShoulder': {'lift': 8},
        'leftUpperArm': {'lift': 30, 'bend': 10, 'twist': 88}, 'leftLowerArm': {'fold': 78 + tilt}, 'leftHand': {'side': tilt * .5}, 'rightUpperArm': {'lift': -14, 'bend': 22, 'twist': -46}, 'rightLowerArm': {'fold': 102}})


CLIP = dict(name='letter for you', fps=24, frames=66, loop=True, keys=[
    (0, READY, 'slow'), (9, CROUCH, 'gather'), (12, CROUCH, 'burst'), (19, LEAP, 'gather'), (25, LANDED, 'over'), (33, wave(-20), 'soft'), (38, wave(12), 'soft'), (43, wave(-18), 'soft'), (48, wave(10), 'soft'), (53, wave(-2), 'slow')],
    late={'chest': 1, 'neck': 1, 'head': 2, 'leftLowerArm': 1, 'rightLowerArm': 1, 'leftHand': 2, 'rightHand': 2}, faces={'blink': [(0, 0), (6, 0), (9, .6), (12, .6), (14, 0), (58, 0), (60, 1), (63, 0), (66, 0)]},
    follow={f'{s}Coat{k}': [s + 'UpperLeg', v, w] for s in ('left', 'right') for k, v, w in (('Front', .9, 'forward'), ('Side', .5, 'both'), ('Back', .6, 'back'))},
    swing={**{s + b: (.30, .42, 26) for s in ('left', 'right') for b in ('CoatFront', 'CoatSide', 'CoatBack')}, 'leftHair': (.26, .40, 24), 'rightHair': (.26, .40, 24), 'hairBack': (.26, .40, 24), 'hairSide1': (.16, .28, 48), 'scarfTail1': (.14, .26, 55), 'bag': (.20, .30, 30)},
    hang={'hairSide1': (.5, 1.2), 'scarfTail1': (.5, 1.2)}, touch=['hairSide1', 'scarfTail1'], look=[(0, (0, 0)), (11, (0, 5)), (26, (0, 0)), (66, (0, 0))])
