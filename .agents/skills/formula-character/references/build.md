# What the program gives

All modules are in `scripts/formkit`, plain ES modules without dependencies.

| module | takes | gives |
|---|---|---|
| `params.js` | a file | `clean compact toText fromText`, `GROUPS PLACE groupsFor home get set shown range start` and `grip fixed free touched another` (hair in detail) for a page with sliders, `SLOTS slotsOf surfaceOf ...` |
| `build.js` | values | `Builder.build(m)`: `{ pieces, bones, index, head, body, height, lift, locks, tris, ms }` |
| `rig.js` | a build | `rig()`: bones with parent, shift, turn; `follow()`: a pose from the axes of another skeleton with the same rule |
| `pose.js` | a build | `poseOf` (named poses), `solve` (matrices), `Sway` (hair and skirt), `swung` |
| `auto.js` | head and face | `FaceMap`, `faceFix(map, yaw, pitch, m.auto, lens)` |
| `face2d.js`, `draw.js` | face values | `bakeFace` (small distance tables), `FACE_GLSL`, `faceUniforms` |
| `view.js` | WebGL2 | `View.take(build, m)`, `View.draw(camera, {...})` |
| `own.js` | own parts, flowers | pieces |
| `locks.js` | finished locks | the same locks longer, closer, bent, divided ...: `reshape`, `finish` |
| `traced.js` | `m.sculpt` | head and hair from measured numbers |
| `skirt.js` | a build | bones of a skirt (pleats, flare, narrow, dress, coat) and their simulation |
| `moves.js` | a build | the movements: `movesOf(m)` all names, `WALKS` manners of walking, `played` a movement that came with the model |
| `seams.js` | the clothes | thin strips along the seams |
| `overwear.js` | the clothes | lets a jacket out where clothes under it would come through |
| `glb.js` | a build | `toGlb(build, m)` |

## Pieces

`pos nor` 3 numbers, `uv` 2 (metres along the surface), `aux` 4, `joints weights` 4, `idx` triangles, front faces counter-clockwise. `opt.two`: seen from both sides; `opt.face`: the face is drawn on it; `opt.hair`; `opt.clear`: lens; `opt.seam`: a strip on the cloth `opt.of`, with two corners a step, first one side and then the other, so a program can make it wider or narrower. Draw it without light or shadow. `aux` for hair: way from root to tip, across the lock, a random number per lock, layer. For cloth: way from top to hem, across, shade in the folds, role.

A piece that doesn't depend on a change is the same object as before, so only the others have to be sent to the graphics card again. Two-sided cloth throws its shadow with its back faces, otherwise it shades itself in stripes. A skirt has an inner side for that (`lining`), and thin ornaments (`opt.thin`) should throw none.

## Bones

Names as in VRM, and short ones (`upperArm_L`) from `shortName`. Y runs along a limb, a turn about +X bends the joint the way it bends: elbows and knees close, the thigh goes forward, fingers curl, toes rise. Trunk, neck, head and hair keep the axes of the room. `leftForearmTwist` and its partner take half of a turn of the wrist. Long hair, tails and braids have chains of two or three bones. Pleated, flared skirts and dresses have eight panels of two bones, `skirt0_1` to `skirt7_2`; `solve` lets them follow the legs, so they are right without any simulation.

## Swing

```js
const sway = new Sway(r);                                             // one per build
const s = solve(r, poseOf(r, m, t)), q = sway.step(s, dt, swingOf(m)); // q.moving: false when all is at rest
view.draw(cam, { solved: swung(r, s, q) });
```

`poseOf(r, m, t)` takes seconds; without a time a movement that ends in a pose is shown at its end. A step of no time (`dt` 0) leaves the swing as it is.

`swung` has the same form as `solve`. With swing off the result is the one of `solve`. `locals(r, solved)` in `rig.js` gives shift and turn of every bone against its parent, for a scene that has bones of its own.

## The drawn face

`FACE_GLSL` has `vec4 faceInk(vec2 p, float w)`: colour and cover at a place of the face picture, `w` the width of a pixel in it. `p.x` and `p.y` are, from the resting position, `x / side * 2048` and `(eyeY - y) / side * 2048`. Mix it over the skin, only on pieces with `opt.face`, only where z is positive. Once per frame: yaw and pitch of the camera **seen from the head bone**, `faceFix`, then `faceUniforms`. Glasses turn and widen about a line behind the face with `fix.glasses`; `view.js` shows both.

## Glasses from another program

`new Builder({ glasses: (frame, face, Made) => [...] })` is asked when a model names a frame. `frame` is what the model holds, `face` is where glasses go on this head: `H` its height, `eye` the middle of an eye, `wide` the half width at the temples, `ear` the root of the ear, `side(z)` the half width there, `front(x, y)` how far forward the face is. Give back pieces, `new Made(name, slot, 'head', { pos, nor, uv, idx, col }, look, { clear: 1 })`; `look` is handed on with the piece. Nothing or `null` leaves it to the values of `glasses`.

## Without this program

`make_glb.mjs MODEL.json OUT.glb` writes mesh, skeleton, weights and colours: about two megabytes, without the drawn face. For measuring and for programs that can't build it themselves.
