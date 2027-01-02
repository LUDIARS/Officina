# A short motion

A clip is the best test of a character: it shows at once whether weights, hair and face work together. It is also where most of the liking comes from.

```bash
$PY $S/scripts/animate.py --blend $JOB/outputs/r1/character.blend --clip $JOB/clip.py --out $JOB/outputs/motion --blocking
$PY $S/scripts/pictures.py --glb $JOB/outputs/motion/blocking.glb --out $JOB/previews/blocking --only film
```

Without `--blocking` it writes `clip.glb`, `clip.blend` with the keys on the handles, and `clip.json`. `example/courier_clip.py` jumps and waves, `example/stargazer_clip.py` finds a star. Give a textured model its clip with `--also` of `sheet-materials`' `texture.py bake`.

## Order

1. **One sentence:** who does what, and how does she feel about it? "She has a letter for you and can hardly wait."
2. **Thumbnails.** Four to six poses, as stick figures or in words: rest, wind-up, the act, landing, end. Every pose says one thing.
3. **Key poses** in `clip.py`, and nothing else. Look at `keys.png`: the lower row shows them as **black shapes**. Arms and legs must lie outside the body there; what is hidden in black is hidden in colour. Turn the pose or the camera until it reads. Hips, chest and head lean against each other; a figure in which all three are upright is a mannequin.
4. **Timing.** Play the blocking. Move keys until the story can be read with poses that stand still. Holds are as important as moves: 4 to 10 frames before a fast act, 10 or more after the last one.
5. **The way between.** Even steps look like a machine. `gather` starts slowly and ends fast, `burst` the other way round, `over` goes beyond the goal and comes back, `slow` and `soft` are for everything calm. Hands and head travel on arcs.
6. **Nothing arrives together.** `late`: head after chest, forearm after upper arm, hand last, one to four frames each. When she looks at something, the eyes and the head go first instead (`-1`).
7. **Face:** blink when the head turns and before a mood changes; never for longer than 4 frames shut. The expression starts a little before the body.
8. **Eyes jump.** `look` moves both eyes in about a twelfth of a second and holds them there; eyes that glide look glassy. They go first, the head follows two to six frames later and the eyes come partly back while it turns. Hide a large jump under a blink. Big anime irises stand still at 8 degrees to a side and 5 up; more shows too much white.
9. **What swings, last.** `swing` lets hair, scarf and hem lag and come to rest later, `follow` keeps the legs out of the cloth, [`hang` and `touch`](#hair-that-hangs-and-doesnt-go-through-her) give it weight and keep it out of the body. Limit the angle (third number): about 36 degrees for long hair, up to 50 for a jump. It is a light weight on a spring per bone, not a cloth simulation; for a game the engine's physics takes over, and the clip should be exported without `swing`.

## The file

```python
REST = dict(hips=(0, 0, 0), bones={'bothUpperArm': {'lift': -30}})
BOW = dict(hips=(0, .03, -.02), leftFoot=(0, 0, 0, 0), expressions={'happy': .6}, bones={'spine': {'bend': 20}, 'head': {'bend': 12, 'side': 5}, 'rightUpperArm': {'lift': 20}})
CLIP = dict(name='hello', fps=24, frames=48, loop=True,
    keys=[(0, REST, 'slow'), (14, BOW, 'soft'), (30, BOW, 'slow')],       # (frame, pose, how the motion leaves it). A loop goes back to the first by itself
    late={'head': 2},                                                      # bone: frames
    faces={'blink': [(0, 0), (10, 0), (12, 1), (15, 0), (48, 0)]},         # expression: [(frame, 0 to 1)], on top of the poses' own
    follow={'leftSkirtFront1': ['leftUpperLeg', .95, 'forward']},          # as in character.json
    swing={'hairBack1': (.07, .24, 36)},                                   # first bone of a chain: stiff, damped, most degrees
    hang={'hairBack1': (.8, 1.7)}, touch=['hairBack1'],                    # weight that comes in 1.7 seconds, and out of the body. touch=True takes all that swings
    breeze={'hairBack1': (5, 2)},                                          # degrees at the tip, whole waves in the clip
    look=[(0, (0, 0)), (12, (6, 4)), (40, (0, 0))])                        # (frame, (left, up)): where the eyes jump to
```

`stiff` .05 comes back very slowly, .6 is tight; `damped` .25 swings for long, .6 hardly at all. The ways are `hold`, `even`, `soft`, `slow`, `gather`, `burst`, `over`. A word or a bone that doesn't exist is named and nothing is written. `scripts/charkit/motion.py` has the details.

## Walking

Who walks is read from a few measures, long before the face: how far apart the two lines lie on which the feet walk, where toes and knees point, whether shoulders or hips turn more, how far the arms stand off and swing. A walk made from key poses at the resting width of the feet looks like a heavy man, whoever wears it: that is what happened to the stargazer's first one.

`walk` in a clip, instead of `keys`, makes the whole walk from such numbers:

```python
CLIP = dict(name='walk', fps=24, walk=dict(style='light', steps=8, here=True, arms=6), swing=..., follow=...)      # any number of the style can stand beside it
```

| Style | Reads as | step / leg | lines of the feet / hip joints | toes, knees out | shoulders, hips turn to each side | arms swing, stand off |
|---|---|---|---|---|---|---|
| `plain` | anyone | .42 | .60 | 7, 5 | 3.5, 3.5 degrees | 14, 15 |
| `light` | a girl, quiet | .37 | .28 | 2, 2 | 1.5, 3 | 8, 13 |
| `graceful` | a grown woman | .44 | .05 | 3, 0 | 2, 5 | 12, 11 |
| `broad` | a big man | .46 | 1.0 | 14, 12 | 7, 2 | 20, 24 |

They are starting points, not rules about people; a shy boy may walk `light`. For a child keep `tip` (how far the hips drop) and `hips` small: what reads as elegant on a woman looks put on. The rest of the numbers and their meaning stand at the top of `scripts/charkit/gait.py`.

- **On the spot or forward.** `here=True` loops, and `clip.json` says under `ground` how many metres the ground runs back in a frame: the engine moves her by that much, or the feet slide. Without it she walks forward.
- **Measure, then change.** `animate.py` prints the same measures for every walk, and with `--gait` for one made by hand. Lay the numbers of the old walk beside a style before you touch a key.
- **On a narrow line the free foot goes around the standing one**, by the width of a shoe, or the shoes go through each other, and it is back on its line before it lands. **A wide skirt** needs the hands outside it: raise `open` until they are.
- **Watch the landing, frame by frame.** The way ahead runs along the walk, never along the foot: with toes outward that throws the foot aside by two steps times the sine of the toes' angle, and it jumps back as it lands. Together with a detour that wasn't finished in time that was 35 mm in `light` and 150 in `broad`. A full-figure picture at walking speed hides it. `lands_aside` measures it, and a note names every foot that is thrown onto its place, in hand-made clips too.
- **What must clear the ground is the lowest edge of the shoe**, not the ball: the heel while the toes are up, the tip while the heel is up. Both edges are read from the sole.
- The feet never slide, the toes stay flat while the heel rises, and the hips ride as high as the longer leg lets them, so no knee snaps.

## Hair that hangs and doesn't go through her

What people like in long hair is the **flow**: she turns, the tips fly out, and they come back when she already stands still. Judge that first, in motion. A count of cuts never justifies hair that sticks to the back. Three layers, each with its own job:

1. **Weight, `hang`**: `.8`, or `(.8, 1.7)` with the seconds it takes. Without it hair goes along with a tipped head for good and stands off behind a bow. With weight that acts **at once** the swing is gone: in the stargazer's clip the middle tip came out by 33 degrees without weight and by 16 with it. So it comes late: the tip of the head goes into the hair at once and sinks out of it again, slower towards the ends. .8 for long hair, .5 for short or stiff hair. With `touch` the chain also looks for a place beside an arm or on a shoulder, where it lies least deep and bends least; hair may sink a little into a shoulder, or it stands off like a wing. When she leans **and** turns her head, hair of the back stays half on the back instead of falling over one shoulder.
2. **The spring, `swing`**, runs after that place and knows nothing of the body. Long and flowing: `(.07, .24, 36)`. Tight: `(.12, .36, 15)`. Softer than .05 and the hair swims. Only a third of a walk is felt as wind, or hair stands out behind a stroll.
3. **A body, `touch`**: every bone of the body carries a tube, measured from skin and clothes together, that gives the distance to any point and the way out (`charkit/touch.py`). Where a swinging bone lies more than 8 mm deep it is turned out, by 32 degrees at most, evened out over some frames. The spring isn't told, so nothing is damped.

**Dark patches inside the hair in a quick turn** are no shadow. The tips stay behind, so the row of locks still stands across the old direction, while every bone already faces the new one; strands stand edgewise, get pressed through themselves and show the inside of the drawn line. Chains with `hang` that hang side by side and have the same number of bones therefore turn about their own line with the row. Test: switch the line off; if the hole has the colour of hair then, strands are inside out.

Which of them takes the swing away? Leave one out at a time and compare the largest angle of the tips and the time until they rest. In the example it was the weight, then, in a quick turn, the limit of the angle; the body, the damping and the stiffness changed it by 1 to 7 degrees. Measure with a clip that turns and then stays: a moving scene hides how long hair goes on.

| Left, middle and right tips | Scene: come out by | Scene: hair cuts body and clothes | Turn and stay: come out by | Tips at rest after |
|---|---|---|---|---|
| spring only | 37, 33, 39 degrees | 31800 | 33, 32, 34 degrees | 1.6 s |
| weight at once, limit 15 | 27, 16, 18 | 5500 | 23, 21, 25 | 1.2 s |
| as it is now | 39, 28, 31 | 5000 | 34, 29, 34 | 2.6 s |

`hang` and `touch` also stand in `character.json`, for the test poses; there nothing flies.

What it can't do: a front lock between chest and a raised arm has nowhere to go and stays in a little (about 10 mm); hair goes through other hair; hands and the floor are not there; a surface is never bent, only bones are turned. **On skirts it brought nothing** in these clips: `follow` already carries the cloth, and when she sits it pushed the skirt up into her hands. Leave skirt bones out of `touch` unless a picture shows legs through the cloth. An engine has its own colliders; export without `swing` for it.

`breeze` is a light wind: zero at the root, growing to the tip, the same wave for all with a small delay, and whole waves so that the loop closes. 3 to 6 degrees; more is a storm.

## Numbers of a pose

`{'leftUpperArm': {'lift': 30, 'twist': 88}}`: degrees from the resting pose, which is an A pose, with the words of `scripts/charkit/pose.py`.

| Word | For | Plus means |
|---|---|---|
| `fold` | forearm, shin, hand, fingers | the way that joint folds |
| `bend` | trunk, head, upper arm, thigh, foot | to the front, for a foot toes up |
| `lift` | arms, thighs, shoulders | away from the body |
| `twist` | upper arm, forearm, hand, thigh | palm and inside of the elbow up and out |
| `side`, `turn` | trunk, head; `side` also for a hand | to her left; for a hand towards the thumb |
| `forward` | upper arm | level to the front |

`hips` is (left, back, up) and a foot (left, back, up, toe in degrees), in metres from the resting place. `both` in a name stands for left and right. A foot that stands keeps its numbers from key to key, or it slides. To lift a heel by `a` degrees with the ball staying where it is, the ankle has to go along: forward by `l(1 - cos a) + h sin a`, up by `l sin a + h(cos a - 1)`, where the ankle lies `l` behind and `h` above the ball. For the stargazer (.084, .065) and 24 degrees that is 34 mm forward and 29 mm up.

**An elbow is a hinge.** It can't go up, out or across by itself: the upper arm has to turn first. This is the mistake that is easiest to make and hardest to see in a small picture.

| Wanted | Wrong | Right |
|---|---|---|
| wave, forearm upright, palm to the viewer | forearm lifted sideways at the elbow | upper arm level, `twist` 90, forearm `fold` 80 |
| hand on the chest or a strap | forearm turned inwards | upper arm `twist` -45, forearm `fold` 100 |
| arm straight up | only `lift` | `lift` and `twist` 50 or more, or the palm looks outwards |
| palm up when giving | hand `twist` 90 | forearm `twist` 60, hand `twist` 25 |

**A hand that touches something gets a place, not angles.** The same angles end somewhere else on every body and in every coat:

```python
'hands': {'left': {'at': (.05, -.58, -.26), 'fingers': (-.55, -.2, -.8), 'palm': (0, 1, -.28)}}
```

`at` is where the middle of the palm goes, (left, back, up) from the hips bone in lengths of the arm; `fingers` and `palm` say which way they look. Shoulder, elbow and forearm follow, and the elbow stays a hinge. Put the hand on the cloth: first at a guess, then outwards until `movement.py` counts no more cuts. Of two hands that lie on each other the upper one sits about .1 further out. In a bow the hands lie together **in front of the thighs**; arms left at the sides stick out behind a bent back.

`animate.py` measures every joint in every frame of the finished motion, also what the handles and the lateness make of it, and writes nothing while one of them does what no body does. The limits stand in `scripts/charkit/joints.py`; a clip for a puppet or a robot gives its own: `limits={'LowerArm fold': (-90, 150)}`. The limits only catch the impossible. Thumbs, toes and the turn of the thigh are not checked.

After the clip is made `animate.py` also says, as `note`, what a viewer stumbles over: a foot that slides while it stands, a joint that jumps within one frame, a loop that doesn't close. They are notes, since a skater slides on purpose. Both examples slid by 15 to 50 mm, and nobody had seen it until it was measured.

## Look for

- feet that slide or sink, the knee that jumps when the leg is nearly straight (lower the hips by 1 cm)
- a hand through the skirt or the hair between two keys: add a key there
- the first and the last frame of a loop: same pose and same swing. Hair that is in full swing at frame 0 needs more damping
- the clip at half its size and without sound: can you tell what she wants?

## From Maya to here

What the tutorial series named in [SKILL.md](../SKILL.md) does with tools this kit doesn't have, and what stands for it:

| There | Here |
|---|---|
| ready-made full body rig (HumanIK) | `controls.py`: IK for feet, FK and IK for arms |
| helper lines for hair drawn on the head | `Guide` and paths in degrees and heights |
| moulding with soft brushes, sliding edges | numbers in the recipe; no brush. **Small irregularities of a hand are missing** |
| painting on the model in an image program | painters by place, and computed surfaces. A hand can go over `atlas.png` afterwards; the next build overwrites it |
| UVs on several tiles | one square. More tiles were not tried |
| cloth and hair led by deformers | hem and hair bones with `swing` and `follow` |
| trails of a motion on the screen | none; look at the film |
