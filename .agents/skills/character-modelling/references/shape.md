# Shape and topology

Work from large to small: proportions, then masses, then edges, then details. At every stage the model is complete, just coarser.

## Budget

| Part | Triangles for one character of about 50,000 | Where they go |
|---|---|---|
| Face, eyes, mouth | 8,000 to 12,000 | loops around eyes and lips |
| Hair | 25,000 to 35,000 | 8 to 12 blocks of 2 to 5 strands, 12 rows |
| Body and clothes | 15,000 to 20,000 | joints, hems |
| Hands | 2,500 to 3,000 each | three loops per joint |

The examples need 80,536 and 76,748 in all. That is for a figure seen close, not a norm. For a phone or a crowd take a third, and get there by leaving out the smoothing step (`levels=0`) where nobody looks before you thin out loops at joints. Without any limit a model grows: an earlier one reached 250,000 before someone asked.

The kit smooths each net once (`levels=1`), which makes four faces out of one. So build nets coarse: a torso has 24 columns, an arm 12, a finger 6.

## Rules for the net

- **Quads in rings across everything that bends.** A joint needs three rings close together, one in the bend and one on each side at 15 to 25 % of the limb's thickness, and a regular row beyond. With one ring an elbow collapses like a straw.
- **Limbs grow out of the body through a hole.** `window` cuts a rectangle out of a grid, `extend` continues from its rim. So the shoulder and the crotch have continuous loops and one set of weights. A sleeve pushed into a body always shows a line when the arm goes up.
- **Poles** (vertices with three or five edges) belong where nothing bends: at the corners of the windows.
- **Hidden skin is left out.** Skin under a coat comes through sooner or later. Let it end a hand's width inside the clothes.
- **Everything one can look into needs an inside**: sleeves, hems, trouser legs, the collar. Fold the edge over and lead it back 30 to 60 mm. Single-sided cloth is invisible from behind in most engines. Under a skirt that isn't enough: one sees through it as soon as a leg goes up. Give skirts a material that is seen from both sides.
- **Layers keep 2 mm distance,** at least 0.3 mm. Nearer ones flicker at a distance.
- Hard edges (sole, hem) go into `sharp`; otherwise the smoothing step rounds them.

## Body

`ring(cx, cy, z, half, front, back, n, power)` gives one horizontal ring; a list of them, top to bottom, is a torso. `power` 2 is an ellipse, 2.2 a chest. Things people get wrong:

- Seen from the side a body is an S: chest forward, small of the back in, seat out. Straight tubes look like a peg doll.
- The neck leans forward and enters the head behind its middle.
- Forearm and lower leg are thickest in their upper third, not in the middle. Seen from the front hip, knee and ankle joint lie nearly on one line.
- Upper arms hang from a shoulder that slopes. Shoulder points too high and too wide are the most common fault against a sheet.

`split_legs` makes two openings out of the lowest ring of trousers. `hand` makes a left hand with separate fingers of different length, thickness and bend; equal fingers look like a rake. Vary `curl`, `fan` and `lengths`.

**Bare arms** have no cuff to hide the wrist. Give the arm as many columns as the hand has, 18, by cutting a hole of 5 × 4 cells for it, and sew the two rings together (`body` in `example/stargazer.py`). The rim of a hole is a rectangle; move its vertices onto an oval when the armhole shows, as `dress` does there.

## Shoes

Feet: the shaft's rings tilt at the ankle until they face forward at the toe (`boot` in the example). Put the sole's lowest row at z = 0 exactly.

## Head

`Head(**numbers)` makes skull, face, mouth cavity and neck in one net, with loops around both eyes and the lips. All numbers have defaults in `DEFAULT` in `scripts/charkit/head.py`; give only those that differ. They are metres and fit a head of 0.275 m from chin to crown with the eyes at 1.20. For another size or height use `Head(**scaled(size, eye_z, face, **change))`: it moves heights and stretches lengths, from .8 to 1.25.

**Three faces to start from** are in `FACES`: `even`, `slim` (narrow jaw, long eyes that rise outwards, low brows) and `round` (wide cheeks, big low eyes, small mouth). They are ends to mix between, not finished characters. Whoever keeps one unchanged gets sisters of every other character made here; change at least jaw, eyes, mouth and brows.

| Number | What it does | Typical |
|---|---|---|
| `half`, `front`, `back`, `middle` | width and depth at eye height, and where the axis lies | depth : width about 1.03 |
| `eye_z`, `crown_z` | heights. Anime eyes lie at or below the middle of the head | |
| `jaw` | the lower edge from the chin round to the nape: angle, half width, y, z. **The shape of the face is here** | change the rows at 14 to 66 degrees |
| `cheek` | how long the face stays wide before it runs to the jaw. 1.8 pointed, 2.3 round, 3 chubby | 2.3 |
| `flat` | flatness of the front. Lower is flatter, 1 a ball. Too low is the most common reason for a face like a mask | .88 |
| `bridge`, `cheekbone`, `temple`, `chin_out` | the profile and the three-quarter view: root of the nose in, cheek out, side of the eye in, chin out | 3 to 5 mm |
| `lids`, `peak` | roundness of corner, upper and lower lid, and where the arc is highest. A gentle eye is round, a cool one has its peak outside and a flat lower lid | .92, .80, .95 |
| `nose`, `nose_w` | height, how far out, size | small: 8 to 12 mm out |
| `eye`, `tilt` | place, half width, height up and down, slant | gap between the eyes: about one eye |
| `socket` | dent in the face around the eye | 2 to 5 mm |
| `eye_depth`, `eye_radius` | how far the eyeball lies behind the face, and how round it is. Too near, and the iris comes through the shut lid; the build prints a note below 0.4 mm | 2.7 to 4 mm, 60 mm |
| `iris`, `iris_shift` | its half axes | see below |
| `mouth`, `lip`, `brow`, `ear` | place and size. `brow_form` gives the thickness from the inner to the outer end | |

## Eyes

**Eyes decide whether the face is liked.** The upper lid covers a tenth or more of the iris and the lower edge touches the lower lid. White all the way round the iris means fright. The pupil is soft and large, the lower half of the iris lighter, one or two highlights on the same side in both eyes. A mirrored eye has mirrored highlights: turn them back by the sign of x, as the examples do. The upper lash line is the thickest line of the face, 3 to 5 mm; the lower one is barely there.

Rings run around the eye right into cheek, brow and nose, so that the whole zone moves when a lid closes. Lines lie on it as thin forms with the same divisions as the face, so they follow: `lash`, `flicks` (pointed ends at the outer corner), `crease` (the fold of the upper lid) and `lower_lash`. One or two of them are enough; each says something about the character, soft or sharp.

Judge the face from the front, 20, 45, 90 degrees and slightly from below. In three-quarter view the far cheek must not bulge past the eye, and the far eye must not hang over the edge: then `flat` is too high or `eye` too far out.

The jaw of an anime face is a soft corner, not an arc and not a straight line: in clay light (`pictures.py --only clay`) look for a kink between chin and ear.

## Hair

`Guide(head, puff, hang, flare)` is an invisible surface: the skull pushed out by `puff`, hanging straight down below eye height, spreading by `flare`. A place on it is (degrees from the front, height, lift). `lock` lays one lock along a path of such places; `cap` is the undercoat that hides the scalp.

1. **Undercoat first,** slightly darker. Its rim lies 10 to 20 mm above the tips of short hair, at the nape for long hair, and low enough in front to cover the forehead between the locks.
2. **Then blocks, along the flow.** Hair grows from the whorl and falls on both sides of the parting. Draw that flow first. Single locks side by side look like bananas; `block` joins two to five strands into one form that is whole at the root and splits towards the tips (`split` .35 to .6). Give a head one or two wide blocks, several medium ones and three or four loose single strands (`lock`) over the gaps.
3. **From the back to the front**: nape, back, sides, fringe. Roots meet at the crown, 1 to 3 mm apart in lift, or they flicker. Start them 0.2 mm below the top: on a round head a root 1.5 mm below it is already 23 mm away from the middle, and a slit opens from ear to ear.
4. Width is largest at a third of the length, then narrows and closes in a point, or is cut straight with `blunt=True`: `[(0, .55), (.25, 1), (.6, 1), (.88, .55), (1, .05)]` times the half width, 13 to 31 mm.
5. **Vary tip height, width and direction.** Equal neighbours read as a fence. Three sizes are enough: large, medium, and a few thin ones over the gaps.
6. The fringe may lie over the brows but leaves the iris free. Its lift over the forehead is 7 to 11 mm; less and the forehead comes through when something moves.
7. Look **from above and behind**. Holes at the crown and a bald parting are seen only there.

**Hair longer than the neck** would hang straight through the shoulders. Give `Guide` the line it lies on behind and in front, as tables of height and y, clothes included: `back=[(1.245, -.04), (1.18, .072), (1.07, .106)]`. The first height is where it leaves the head; in front use the same for the breast. `part` is the angle up to which hair falls to the front. A strand decides once: where its lower half lies, all of it lies, or it would run straight across the shoulder like a pipe from back to front. `ahead=True` or `False` in `lock` and `block` decides for it; look at the shoulder from the side and from 35 degrees. Then give long locks their own bones ([rig.md](rig.md)).

## Clothes

Clothes are the body here: rings, holes for the sleeves, `extend`. What makes them cloth:

- They hang from the widest place below them. A coat falls from shoulders and hips, not along the waist.
- Edges have thickness: two rows 1 mm apart at the hem, then the inside.
- Sleeves are 8 to 15 mm wider than the arm and wider at the end.
- Folds start where cloth is held or squeezed: armpit, elbow, belt, under a strap. Give them to `Folds` as lines on the surface; `press` puts the wide ones into the form, and `tone` hands the same folds to the painter, sharper than the vertices can show. Four to eight are enough for a coat; leave the large faces quiet.
- Folds narrower than 15 mm are texture only.

A skirt is a torso without legs: rings down to the hem, 24 or more columns, an inside, and its own bones from the start. Folds are a wave around the ring that grows towards the hem; 10 waves of 4 % in 40 columns look like soft pleats. Sharp pleats need columns of their own at every edge (not tried).

## Small parts

Buttons, buckles and rings are own parts, sunk 1 to 2 mm into the cloth, with `ride` weights. `lathe` turns a profile into buttons, bells, buckles and beads; `repeat` gives the places along a path for stitches, studs or a chain. Small metal needs an edge that is rounded, or it looks like paper.
