# Bones and weights

## Skeleton

Names and hierarchy follow the humanoid of VRM 1.0, because other programs can map them: hips > spine > chest > neck > head; chest > shoulder > upperArm > lowerArm > hand > fingers; hips > upperLeg > lowerLeg > foot > toes; eyes under the head. `rig.REQUIRED` lists what the checker insists on.

- **Build in A pose,** arms about 45 degrees down. It halves the way to "arms down" and to "arms up", so the shoulder is stretched least. VRM 1.0 files have to rest in a T pose; other targets may want it too. Convert at the end then; that conversion was not tried.
- Joints lie **inside**, where the real joint is: knee and elbow slightly behind the middle of the limb and with the limb bent 2 to 5 degrees there, so that it's clear which way they bend. Shoulder at the centre of the ball, not at the end of the collar bone.
- One scale (1), no bone with its own. `hips` is the root and lies between the hip joints.
- `mirror=True` adds the other side. Don't place right bones by hand.

**Axes: +X folds.** A bone's Y runs along it. Its roll is set so that a turn around its own X by a positive number folds the joint the way the body folds it, left and right alike. `blend.armature` does this for every recipe from `charkit/joints.py`, where the one table of all hinges stands.

| Turned by + around its own X | goes |
|---|---|
| lower arm | forearm to the front (arms hanging or level, inside of the elbow to the front) |
| hand, fingers, thumb | into the palm |
| upper leg | knee to the front |
| lower leg | heel to the back |
| foot, toes | toes up |
| trunk, neck, head | over to the front |

An elbow, a knee or a finger has **one** axis. If its bone is rolled some other way, a turn around one axis drives the forearm out to the side, and nobody sees it until someone animates the file elsewhere. `check_glb.mjs` lists the axis each hinge folds around (`folds_around`) and how far it strays; `max_fold_off_deg` in `character.json` makes that an error. Files with the axes of the world on every bone are right only when they rest in a T pose: there the left elbow folds around -Y and the right one around +Y. How Unity and other engines retarget the skeleton was not tried.

**Extra bones** for what swings: chains of 2 to 4 bones per long lock, scarf or tail, starting where it comes loose. Name them by what they are (`hairSide1`). Skirts and long coats need bones from the belt line down: 4 for the short coat, 8 chains of 2 for the knee-length skirt of the examples; a longer one needs 3 per chain (not tried). The bone hinges where the cloth starts to hang free, here the widest place of the hips. With hinges lower down, or with thigh weights only, the hem stands out like a board when the character sits. In both examples the best place was 70 to 85 mm above the hip joint. The second hinge of a skirt lies just above the knee and follows the **lower** leg, so that the front falls over the knee.

**Handles.** The `.blend` has more than the `.glb`: one thing to grab per place, each with its own form and colour (her left blue, her right red, the middle yellow), and everything that must not be touched locked. Feet are led by their goal (IK), arms follow their bones (FK) until `ik` on the hand's handle is 1. An engine gets only the bones they move. `scripts/charkit/controls.py` makes them for every recipe.

**Bones for the brows** and for the eyes turn them beyond what the expressions hold. Large soft movements of the face are shape keys, small stiff pieces are bones; both together give more looks with fewer keys.

## Weights

Weights come from place, not from a brush, so they are the same after every change of the net.

| Thing | How |
|---|---|
| Arm, leg, strand, tail | `along(V, bones, joints, blend)`: two bones share each joint, evenly on both sides. `blend` is half the soft zone: about 40 to 55 % of the limb's radius |
| Shoulder, crotch | `spread`: full arm from the third ring of the sleeve on, no arm from two columns beyond the hole on, evenly in between. Then 50 to 70 % of the chest's part near the arm goes to the shoulder bone |
| Hand | `hand_weights`: knows which finger a vertex belongs to, so neighbours never pull at each other |
| Cloth on skin (bodice, cape, sock) | `take(V, W)`: a function that gives cloth the weights of the skin below it |
| Face | all head, blending to the neck below the jaw |
| Button, ring, buckle | `ride(part, point)`: one set of weights for the whole thing, that of the cloth it sits on |
| Hem | hips above the hinge, blending to the hem bones over 50 to 60 mm |

`limit` keeps the strongest four and makes them add up to one. Engines do that by themselves otherwise, and not always with the smallest.

## Hem bones and the rule that moves them

Hem bones are rarely animated by hand; the game moves them by physics or by rule. In the tests `follow` in `character.json` plays that part: `"leftCoatFront": ["leftUpperLeg", 0.95, "forward"]` means: when the thigh swings forward, this bone takes over 95 % of its turn. Shares go from 0 to 1. A bone may have several rules, `[[...], [...]]`; the first that fits counts. Long hair on the back follows `spine` by 0.9 `"back"` when the character bows. Hand the rules over with the model. Without them the legs come through the coat.

## What to look for in poses

| Pose | Fault | Cure |
|---|---|---|
| any | an elbow or knee that bends sideways or backwards, a wrung wrist, a raised arm that is not turned out | `movement.py` measures it and fails; see the numbers of a pose in [animation.md](animation.md) |
| arms up | shoulder sinks in, armpit turns into a web | shoulder bone must turn too, 12 degrees in this pose, up to 30 in life; more room between armhole and the first full ring |
| arms down | bulge above the shoulder, sleeve in the body | `spread` zone too wide; arm joint too far out |
| elbows, sit | inner side folds into itself, limb loses volume | rings closer to the joint, `blend` smaller |
| hands turned | wrist like a sweet wrapper | spread the turn over two rings or add a twist bone (not tried) |
| bow and look | chin through the collar, hair through the shoulders | wider collar; hair on bones |
| step, sit | knee through the hem, shorts through the coat | hinge height, `follow`, wider hem |

`movement.py` counts these, also where a piece cuts itself. Its counts say where to look and whether a change helped. Tune **one number at a time** and write down what each value gave: for the example's hem the crossings when sitting went from 572 to 72 by moving the hinge up 33 mm, and no further (crossings between pieces only).
