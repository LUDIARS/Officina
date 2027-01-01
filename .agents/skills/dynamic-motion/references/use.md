# Using livekit

## three.js and other object trees

Any tree whose objects have `name`, `parent`, `children`, `position` and `quaternion` will do. Take the skeleton **before** the first frame of an animation, while it rests.

```js
import { fromObjects, blend } from './livekit/skeleton.js';
import { LiveBody, STEP } from './livekit/body.js';
import { Chains } from './livekit/chains.js';

const rig = fromObjects(gltf.scene), body = new LiveBody(rig.sk, { weight: 1.2 }), swing = new Chains(rig.sk, { follow });
let rest = 0, cut = false, was = null, r = null;
function change(next) { mixer.stopAllAction(); next.reset().play(); cut = true; }     // no crossFadeTo: the body does it
function frame(dt) {
  rig.back(); mixer.update(dt); const want = rig.read(); was ??= want; rest += Math.min(dt, .1);
  const n = Math.floor(rest / STEP); rest -= n * STEP;
  for (let i = 1; i <= n; i++) { r = body.step(cut ? want : blend(was, want, i / n), { cut }); cut = false; swing.step(r.D, r.P, STEP); }
  was = want; if (r) rig.write(r);                                                    // on a fast screen some frames have no step: the last result stays
}
```

The character has to stand under `gltf.scene` without a turn or a size of its own there; move the scene, not the skeleton. `back` is needed: a mixer writes only what has changed, so without it the next `read` would find the result of the last frame and not the clip. Bones are objects with `isBone`; give their names as second value of `fromObjects` if yours have none. `Player` is the easier way when the clips can come through `readGlb`.

## A character of `formula-character`

```js
import { FormulaPlayer } from './livekit/formula.js';
const P = new FormulaPlayer(build, { Sway, swung, placeSkirt, poseOf, solve, ONCE, WALKS }, { dynamic: { weight: 1 } });   // all from formkit
P.play(P.moves.walk(8));      // a motion of this skill, or one of that skill and of the character by name:  P.play(P.movement('sit', model))
 view.draw(camera, { solved: P.step(dt, swingOf(model)), ... });
```

Hair and skirt stay with the program of that skill and its settings; this one gives them a body that moves. `movement` takes every name of `movesOf(model)`. A walk of formkit stays on the spot while the ground runs back; here she goes on. For a walk that came with a character, say how fast: `P.movement('stroll', model, { speed: .8 })`, metres a second. When a value changes the bones, make a new `FormulaPlayer`.

## Settings

The words are the same as for hair and skirt in `formula-character`.

| `dynamic` | | |
|---|---|---|
| `on` | `true` | `false` plays the motion as it is |
| `strength` | 1, from .3 to 2 | follows closer and steps quicker; low is tired, late, soft |
| `weight` | 1, from 0 to 2 | how much trunk, head and arms are carried along when she starts and stops |
| `damping` | 1, from .3 to 3 | low swings over and back, high stops without |
| `steps` | `true` | steps of her own. `false` for a figure that may stand crooked, for example with feet on two stones |
| `breath` | `true` | a little breathing and swaying on top of everything. `false` when the clips have it |

`hair` and `skirt` (also coats): `on`, `strength` (how wide), `weight` (how far it hangs down instead of going along with the head), `damping`. They work without the dynamic mode too.

More: `body.load()` gives the share of the weight on the left and right foot, for sounds or dust; `P.body.feet.standing` which foot stands.

## A motion

Anything with `at(seconds)` that gives a pose, and `seconds`. Clips of `readGlb` are; so are those of `moves.js`, which makes plain ones from a few numbers: `stand`, `walk(steps, style)`, `turn(degrees)`, `bow`, `wave`. The styles of walking are those of `charkit/gait.py`. Further fields: `loop: true` (way and turn of a loop add up), `exact: [[from, to]]`, `upper` with `share`: another motion for trunk and arms over the legs of this one, such as waving while she walks.

A pose is `{ q, p }`: per bone the turn against its parent, counted from rest and in the axes of the room (+Y up, +Z to her front, +X to her left), and the place of the hips. Feet are found from it, so a walk has to travel; for a walk on the spot add the way to `p`.

## When something looks wrong

| Seen | Cause | Cure |
|---|---|---|
| she steps again and again | the motion itself lets a standing foot creep | cure the clip; or `steps: false` |
| a foot hangs back, then hops | it stood in the motion for a moment only | hold the key for four frames more |
| arms late in a fast blow | lag | `exact` around the blow, or `strength` 1.5 |
| she hovers in a jump, or is pulled down | the hips in the clip don't fall as things fall | the arc of a jump of t seconds is 1.23 t² metres high |
| knees knock while she stops | legs close to straight | let the hips of the resting pose be 4 mm lower |
| hair through the shoulder | tubes measured without the surface | give `skin` |
| skirt through the knee | no rules | give `follow` |

How thick the body is comes from `skin`: for each bone a tube, clothes counted in. The bones that swing are found by name (`hair`, `skirt`, `coat`, `scarf`, `tail`, `ribbon`); `which: [...]` names them yourself, the first bone of each chain.
