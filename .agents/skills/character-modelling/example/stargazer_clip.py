"""The stargazer finds her star: a breath, the eyes go up first, then the arm, she points and stays there, hair and skirt come to rest later.
Three and a half seconds, slow on purpose: what makes it alive is that nothing starts or ends at the same moment. Closes into a loop."""
SOFT = {f'both{f}{j}': {'fold': c} for f, c in (('Index', 8), ('Middle', 12), ('Ring', 16), ('Little', 20)) for j in ('Proximal', 'Intermediate')}
POINT = {**{f'left{f}{j}': {'fold': c} for f, c in (('Middle', 52), ('Ring', 60), ('Little', 64)) for j in ('Proximal', 'Intermediate')}, **{f'leftIndex{j}': {'fold': -4} for j in ('Proximal', 'Intermediate')}, 'leftThumbMetacarpal': {'fold': 20}}

STILL = dict(hips=(-.014, 0, -.004), leftFoot=(0, -.004, 0, 0), rightFoot=(-.004, .006, 0, 0), expressions={'relaxed': .2}, bones={
    **SOFT, 'hips': {'side': 3}, 'spine': {'side': -2}, 'chest': {'side': -2, 'bend': 2}, 'neck': {'bend': 3}, 'head': {'bend': 7, 'side': -5},
    'leftUpperArm': {'lift': -30, 'bend': -8, 'twist': -20}, 'leftLowerArm': {'fold': 24}, 'rightUpperArm': {'lift': -30, 'bend': -8, 'twist': -22}, 'rightLowerArm': {'fold': 28}})
BREATH = dict(hips=(-.010, .004, -.022), leftFoot=(0, -.004, 0, 0), rightFoot=(-.004, .006, 0, 0), expressions={'surprised': .25}, bones={
    **SOFT, 'hips': {'side': 2, 'bend': 3}, 'spine': {'bend': 2}, 'chest': {'bend': -2, 'turn': -4}, 'neck': {'bend': -2}, 'head': {'bend': -6, 'side': 2, 'turn': 8}, 'bothShoulder': {'lift': 4},
    'leftUpperArm': {'lift': -26, 'bend': -24, 'twist': -14}, 'leftLowerArm': {'fold': 44}, 'rightUpperArm': {'lift': -28, 'bend': -10, 'twist': -22}, 'rightLowerArm': {'fold': 36}})
FOUND = dict(hips=(.024, -.008, .030), leftFoot=(0, -.004, 0, 0), rightFoot=(-.004, -.027, .024, -24), expressions={'happy': .45, 'aa': .18}, bones={
    **SOFT, **POINT, 'hips': {'side': -5, 'turn': 8, 'bend': -3}, 'spine': {'side': -2, 'bend': -4, 'turn': 4}, 'chest': {'side': -5, 'bend': -7, 'turn': 6}, 'neck': {'bend': -6, 'turn': 3}, 'head': {'bend': -12, 'side': 5, 'turn': 12},
    'leftShoulder': {'lift': 15}, 'leftUpperArm': {'lift': 74, 'bend': 18, 'twist': 48}, 'leftLowerArm': {'fold': 4}, 'rightShoulder': {'lift': 2}, 'rightUpperArm': {'lift': -16, 'bend': 18, 'twist': -48}, 'rightLowerArm': {'fold': 110}})
STAYS = dict(hips=(.020, -.004, .014), leftFoot=(0, -.004, 0, 0), rightFoot=(-.004, -.015, .0175, -16), expressions={'happy': .6}, bones={
    **SOFT, **POINT, 'hips': {'side': -4, 'turn': 7, 'bend': -2}, 'spine': {'side': -2, 'bend': -3, 'turn': 4}, 'chest': {'side': -4, 'bend': -5, 'turn': 5}, 'neck': {'bend': -6, 'turn': 3}, 'head': {'bend': -11, 'side': 9, 'turn': 10},
    'leftShoulder': {'lift': 12}, 'leftUpperArm': {'lift': 66, 'bend': 18, 'twist': 46}, 'leftLowerArm': {'fold': 12}, 'rightShoulder': {'lift': 1}, 'rightUpperArm': {'lift': -18, 'bend': 18, 'twist': -48}, 'rightLowerArm': {'fold': 112}})

CLIP = dict(name='there it is', fps=24, frames=84, loop=True, keys=[(0, STILL, 'slow'), (12, BREATH, 'soft'), (16, BREATH, 'gather'), (29, FOUND, 'slow'), (40, STAYS, 'soft'), (60, STAYS, 'slow')],
    late={'chest': 1, 'neck': 0, 'head': -1, 'leftLowerArm': 2, 'leftHand': 3, 'rightUpperArm': 2, 'rightLowerArm': 3, 'rightHand': 4}, faces={'blink': [(0, 0), (5, 0), (7, 1), (10, 0), (46, 0), (48, 1), (51, 0), (84, 0)]},
    follow={f'{s}Skirt{k}1': [s + 'UpperLeg', v, w] for s in ('left', 'right') for k, v, w in (('Front', .95, 'forward'), ('SideFront', .8, 'forward'), ('SideBack', .5, 'both'), ('Back', .8, 'back'))},
    swing={**{f'{s}Skirt{k}1': (.16, .36, 16) for s in ('left', 'right') for k in ('Front', 'SideFront', 'SideBack', 'Back')}, **{b: (.12, .36, 15) for b in ('hairBack1', 'leftHairBack1', 'rightHairBack1')}, **{b: (.14, .38, 16) for b in ('leftHairFront1', 'rightHairFront1')}},
    hang={**{b: .8 for b in ('hairBack1', 'leftHairBack1', 'rightHairBack1')}, **{b: .5 for b in ('leftHairFront1', 'rightHairFront1')}}, touch=['hairBack1', 'leftHairBack1', 'rightHairBack1', 'leftHairFront1', 'rightHairFront1'],
    breeze={**{b: (5, 2) for b in ('hairBack1', 'leftHairBack1', 'rightHairBack1')}, **{b: (4, 2) for b in ('leftHairFront1', 'rightHairFront1')}},
    look=[(0, (-3, -3)), (8, (8, 5)), (24, (5, 6)), (46, (2, 4)), (62, (-3, -3)), (84, (-3, -3))])
