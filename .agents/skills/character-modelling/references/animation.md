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
8. **What swings, last.** `swing` lets hair, scarf and hem lag and come to rest later, `follow` keeps the legs out of the cloth. Limit the angle (third number): 15 degrees for long hair in a calm scene, 25 to 50 for a jump. It is a light weight on a spring per bone, not a cloth simulation; for a game the engine's physics takes over, and the clip should be exported without `swing`.

## Numbers of a pose

`{'leftUpperArm': {'lift': 88}}`: words and directions are those of `scripts/charkit/pose.py` (`lift`, `bend`, `turn`, `side`, `twist`, `curl`), degrees from the resting pose, which is an A pose. `hips` and the feet are metres from their resting place. A foot that stands keeps its numbers from key to key, or it slides.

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
