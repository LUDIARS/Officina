# Checks and export

`check_glb.mjs` shows every vertex through its bones first, as an engine does, so files whose skeleton is turned or scaled inside are judged by what one would see.

## character.json

| Field | Meaning | Example |
|---|---|---|
| `height_m` | lowest and highest allowed height, hair included | `[1.38, 1.44]` |
| `ground_mm` | how far the lowest point may be off z = 0. Default 2 | |
| `max_triangles`, `max_bones`, `max_draws` | limits of the target | 60000, 80, 12 |
| `bones` | bones beyond the required ones | `["leftEye", "hairSide1"]` |
| `bone_names` | for files with other names: `{"hips": "Hips", "leftUpperArm": "LeftArm"}`. Left side our name, right side the file's. All three tools use it | |
| `one_sided` | left bones that have no partner, or one in another place, on purpose | |
| `max_open_edges` | edges with a face on one side only. Every open rim counts (collar, neck, hem), so set it once the model is right; a rise means a new hole | 1200 |
| `max_fold_off_deg` | how far elbow, knee and fingers may stray sideways when their bone is turned around one of its own axes by 90 degrees. Without it more than 10 is a note | 3 |
| `joints` | other limits for how far joints go, for bodies that aren't human: names and defaults in `scripts/charkit/joints.py` | `{"LowerLeg fold": [-150, 6]}` |
| `max_stretch` | how many times its length skin may stretch in a pose. Default 6 | |
| `expressions` | which have to be there | |
| `expression_reach_m` | longest way a vertex may go. Default 0.06 | |
| `follow` | rule for bones that physics moves in the game, see [rig.md](rig.md) | |
| `touch`, `hang` | first bones of the chains that are kept out of the body in the test poses, and how much weight they have, see [animation.md](animation.md#hair-that-hangs-and-doesnt-go-through-her). Use the same in the clip | `["hairBack1"]`, `{"hairBack1": 0.8}` |
| `attached`, `attached_mm` | which small piece has to stay on which, and how far it may come off, at rest too. Default 1 mm | `{"button 0": "coat"}` |
| `apart` | pairs of pieces that must not cut each other at rest, above all skin under cloth. A few cuts are a few pink specks that nobody finds in a full figure | `[["shorts", "leg"]]` |
| `poses` | this character's own version of a test pose, or new ones; what is given replaces that part. Needed where hands touch the body, since each coat is thick in its own way. `apart` inside a pose names pieces that must not cut each other there | `{"bow and look": {"hands": {...}, "apart": [["coat", "hand"]]}}` |
| `max_new_crossings` | fails when a pose adds more crossings than this. Set it once you know a good value | |

What `check_glb.mjs` didn't check for want of a limit is printed. Repeat that in the report, and add the fields of `movement.py` that you left out.

Other poses go into a file for `--poses`, in the form of `POSES` in `scripts/charkit/pose.py`. Take two or three from the game, above all the most extreme one. With `yaw`, `pitch`, `zoom`, `up` and `expressions` the same file is a close-up camera for `pictures.py`: `{"left eye, shut": {"bones": {}, "expressions": {"blink": 1}, "yaw": 45, "zoom": 0.16, "up": 0.55}}`, with `up` counted from half the height.

## Reading movement.py

It opens the `.glb`, sets each pose and each expression and compares with rest. `--parts` has to come from the same build.

- **At rest**: what cuts already, by pieces. Locks in locks and collars in scarves are meant; skin in cloth shows at once.
- **new**: pairs of triangles that cut each other now and didn't at rest. `itself` means a piece that cuts its own surface, as in every bent elbow. Zero isn't the aim: hair on a raised sleeve (about 470 in the first example) is for physics. Skin that comes **visibly** through cloth is a fault even at 20; the count says where to look, the picture decides. Compare revisions.
- **joints** (an error): the pose bends an elbow, knee, wrist, finger, ankle or shoulder as no body does. Correct the numbers of the pose first. If the numbers look right, the bone is rolled wrongly: [rig.md](rig.md#skeleton).
- In expressions: `face / iris` up to about 80 per side is the lid passing in front; look at the side picture whether anything sticks out. `face / tongue` lies inside the mouth.
- **stretch**: longest edge against rest. Up to 3 in an armpit or under a seat is normal, up to 4.5 in a lid that shuts; more on cloth shows in the texture.
- **squashed**: triangles that lost nearly all their area. In the inner bend of an elbow a few are normal.
- **loose**: how far an attached piece came off.
- **layers closer than 0.3 mm**: candidates for flicker. Between two locks of the same colour nobody sees it; cloth on skin is a fault.

## Look

`pictures.py --only outline` writes flat colours and black shapes, `--only film` a clip as `film.gif`, `film.mp4` and its key poses with their shapes (`keys.png`).

Nothing replaces this list. Each entry is there because a model that had passed the numbers failed it.

1. Front, side, back **beside the sheet**: proportions, shoulder height, hem, ears visible or not as drawn.
2. From above and below, back three-quarter: crown, parting, under the chin, into sleeves and under the hem (holes are only seen there).
3. Face at 0, 20, 45, 90 degrees: white round the iris, kinks in the jaw, far cheek, hair through the forehead.
4. Each expression at its full value, from two sides: slivers, teeth, lashes.
5. Each pose, **large and one limb at a time**: does the elbow fold to its inside, does the knee point forward, where do palm and thumb look? Then armpit, elbow, wrist, crotch, knee, hem, collar, and every small attached piece.
6. At the size it has in the game: can the face be read? Does anything flicker?
7. Clay light: dents and normals that colour hides.

### Before and after, and the critic

Every round changes something, and a round can make it worse. Lay the last version beside the new one with the same camera and light, then decide which is better. Three calls, the figure, `--close` for the head and `--poses` for movement:

```bash
$PY $S/scripts/versus.py --before $JOB/outputs/r1/character.glb --after $JOB/outputs/r2/character.glb --want $JOB/character.json --close --out $JOB/previews/r2-head.png
```

It takes camera and size from the first file and prints how much of the outline changed. With `--frames 0,12,29` it compares two clips.

`adversarial-review` says how a critic works. For pictures of a character add this, or the rounds go in circles:

- It gets the sheet and the newest pictures, front, side and back in one pose and one light. Not your reasons, and not what you changed.
- It names **two faults at most**, the worst ones, each with the view, the place and what has to be different. A list of fifteen leads to fifteen half repairs.
- Never show it the same picture twice and hope for another answer. Change something first.
- What no picture shows is "not seen", never "fine". A fault doesn't become acceptable because many rounds have passed; only the person can accept it.

## Export

`build.py` writes `.glb` with these settings; use the same when you export by hand from Blender: +Y up, skins, all shape keys **without** normals of their own (Blender would compute them and lose the calm ones of the face), no animations (a clip goes into a file of its own, [animation.md](animation.md)), at most four bones per vertex, images inside, no compression, **no sparse accessors for shape keys** (some importers skip them), the character facing +Z in the file (−Y in Blender), rest pose as bound.

- Apply modifiers and transforms before. Shape keys forbid applying modifiers later.
- Open the file again with the scripts here, not the `.blend`: names of expressions, seams and bound pose get lost in the export, not before.
- Keep file names without spaces and outside the repository.

Next step in the target: import, check scale and facing, fold both elbows and both knees by the same number around X, set one expression and one combination by hand, then the shader. None of it was tried here; note what you find in the job's report.
