# Refitting the rest after finished samples

Use this when some models are already done and accepted, and the others are to follow them. The samples replace most of the questions in step 2 of the skill; they don't replace the pilot, the checks or the person's yes. Several teams may share the work, this one and others that don't use Officina: "Sharing the work" says how they stay out of each other's way.

Start from a filled-in `templates/refit-order.md`, saved as `work/<job-id>/order.md` (called the order below). It adds to the brief of `production-workflow` and doesn't repeat it. If you got only a request, fill it in yourself from what you were given, mark what you assumed, and ask only what would change the shapes, the division of work or something already accepted. When nobody answers, take the cautious choice, go on with everything that doesn't depend on it, and call the result provisional.

## 1. Read the samples before touching anything

A sample set belongs in `work/<job-id>/samples/`, one folder each. For every sample look for:

- the original it was made from, with version or hash;
- the definition (recipe, formulas, coefficients) and whatever was kept as raw mesh;
- near, medium and far; the switch distances; the checks and their limits;
- pictures of original and levels from the same cameras;
- the verdict, and **what the person said about it**. "More shape up close", "nobody sees that from there" or "a little less" outranks any number in this folder.

Then prove that you can work the same way: rebuild one sample from its definition with its own tools and compare counts and pictures with the delivered ones. A sample made with this skill has its recipe, helpers and files in `made_from/` of its result folder and its settings in the samples' `job.json`: put that one unit in a job of its own, extract the original again if its `inputs/*.npz` isn't there, run it, and compare the `.glb` files. If that fails, stop and report; a different tool version would make every later model differ from the samples. Tools that came with the samples are project data: they stay in the job folder and are never committed.

Write down, in the order, what all samples have in common. That is the rule for the rest. What differs between samples of one kind is a parameter.

## 2. Which level is today's model?

Two jobs can look alike and need opposite treatment. Decide per kind, not per job:

| Today's model | Becomes | The work |
|---|---|---|
| Light, with depth only painted on; poor up close | **far** (or medium, if it still has more than can be seen from there) | Near and medium get real openings, reveals, thickness, goods. Usually far is rebuilt too, see below |
| Already modelled finely; good up close, too heavy for a street | **near**, shape unchanged | Write the same shape as a definition, then derive medium and far from it by dropping and merging |
| Good and light enough at every distance | all three | Leave it. Record it as kept |

Say in the report which one was used and why; otherwise the two groups look as if somebody made a mistake.

When near gets a new outline or new colours, keeping today's model as far makes the second switch jump (45 to 70 % of the pixels in one job, 5 % after far was rebuilt from the same definition). Show the person that change before promising to keep it.

## 3. Pick the method from the nearest sample

| Part | Method |
|---|---|
| Boxes, bevelled boxes, posts, discs, turned shapes | `box`, `lathe` |
| The same thing in rows, columns, floors | one shape, positions from an index and named spacings |
| Along an arc or round a corner | the angle from the index; `at=k.move(...)` |
| Bent bars, profiles along an edge | `tube`, `sweep` |
| Curved skins | `loft`, `sheet`, denser where curvature is higher, equal divisions on shared edges |
| Real openings, slats, grilles | cut the wall on one grid, then bars and what is behind them as separate parts |
| Letters, figures, leaves, cloth, rock | keep the original mesh as near; a reduced copy for medium and far |

Keep the original when the definition would be as long as the list of points, when it drifts from the original by more than the order allows, or when people would notice (faces, letters, logos). Kept is a result, not a failure: write the reason next to it.

**Read a sample's recipe before you reuse it on an object with other parts.** It builds only what its own original had: a sign, a canopy or a pipe that the sample lacked disappears without a word, and a size read from the whole object (`bounds()`) is wrong as soon as something sticks out. Measure by material, carry over every part you don't rebuild, and compare the list of materials before and after.

A new parameter is better than a new recipe; a new recipe is better than a recipe full of exceptions. When three units in a row need an exception, stop and look for the rule.

## 4. Pilot, then the rest

Order the units by risk, not by number: one ordinary unit of each kind, then the worst of each kind (moving parts, curved corners, most lettering), then the rest. Put units whose original is still going to change last; a definition of a placeholder is work done twice.

Compare the pilot with the **sample**, not only with its own original: same amount of detail at the same distance, same thickness of frames, same treatment of signs. Then continue with steps 5 to 9 of the skill.

## Signs and light

Glowing signs carry a night scene, so treat them as one group and tune them together, after the shapes are accepted:

- Give each glowing part (tube, letter face, lit panel) a material of its own, apart from the box behind it. `glow` sets the strength and `glow_rgb` its colour. Never raise the base colour to fake light.
- Keep glowing parts at every level. Where far drops the letters, leave a plain panel with the same average colour and glow. A sign that goes dark at the switch is the first thing people see.
- Change the scene's materials, in one place, not each model, and do it **before** applying: copy the scene, set the glow and add the night and day cameras in the copy, then run `apply_scene.py` and `check_scene.py` on that copy. Changed afterwards, the new file no longer matches its report. Applying the same parts to the untouched scene gives the picture from before.
  ```python
  p = next(n for n in bpy.data.materials['sign letters'].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
  p.inputs['Emission Color'].default_value, p.inputs['Emission Strength'].default_value = (1, .08, .35, 1), 3
  ```
- **More strength makes a colour paler**, because the view transform pushes bright light towards white. Deepen the emission colour (lower its weakest channels) before raising the strength, and go up in steps of about a half. Judge at night, at the size people will see it.
- Compare the same cameras before and after: by day the change should hardly show.
- The units' own `.glb` files keep the old glow. If they go to an engine, put the final values into the recipe's `MATERIALS` and make a new revision. Many exporters also cap the strength at 1, so hand the number over in writing.
- "A little" means: a few signs lead, the others follow, text stays readable, the wall right beside a sign picks up a trace of its colour, and nothing burns out to white. Show one street corner and get a yes before doing all.
- An engine may ignore glow. Say whether that was tested.

## The same model in many places

`apply_scene.py` replaces one object per unit. When twenty designs are to stand in eighty places, model twenty units, but plan the eighty places as units too: same recipe, same parameters, `target` = the object that stands there, one name each. Decide the assignment first (neighbours differ, large where large was) and put it in the order. Check facing, ground contact and overlap at every place; the old objects may face either way.

## Taking in levels made elsewhere

Another team may use its own tools, as long as it hands over three `.glb` files per model. They go through the same checks and into the scene the same way:

1. Check the package as `artifact-exchange` says, sizes and hashes first. If you got nothing but three files, take them in, write down their hashes yourself, and say that there was no manifest, picture or check result to compare with.
2. Copy `example/recipes/given.py` into the job's `recipes/` and the files into `given/`. Then one unit per model:
   ```json
   { "id": "shed-07", "target": "Shed 07", "recipe": "recipes/given.py",
     "files": ["given/shed-07_near.glb", "given/shed-07_medium.glb", "given/shed-07_far.glb"],
     "params": { "turn": 90, "move": [0, 0, 0.02] } }
   ```
   Leave `target` out if it replaces nothing yet; it is then checked and joined, but has to be placed by hand.
3. In a unit the front is -Y, up is Z, and the origin is that of the replaced object. `turn` (degrees about Z) is applied first, then `move` (metres). Find both from the sizes and from where the door is, not by eye alone. If the maker says "front +Y", find out whether that means their modelling program or the file, whose up axis is Y: on import the file's +Z becomes -Y.
   When the replaced object is only a placeholder, its outer size means nothing: give the unit `"accept": { "max_box_change_from_source_m": null }` and check the fit in the scene.
4. Run, open the sheet, compare with the maker's picture.
5. If a unit fails and nobody can decide yet, leave it out: take it off `job.json`, raise the revision and finish the rest; what is done is reused. Show the failed one from its sheet. Don't write an agreement that nobody gave into `--accept`.

What this route doesn't carry: pictures and node set-ups of materials (plain colour, roughness, metal, glow and transparency arrive), and movement. Doors and other moving parts arrive as one closed body with the rest; take them from the maker's `.blend` and attach them by hand, and say so.

Lettering kept from an original often has parts that face inward. The check fails then. Look at the sheet: if it is only lettering and it looks right, send it back or record it with `collect --accept "unit=reason"`; don't loosen the job's limits.

## Sharing the work between teams

- **One model has one owner at a time.** The list is `templates/refit-ledger.tsv`, copied into the job and kept by the coordinator alone. Others report; they don't edit it.
- Split by kind of model and by who has the originals, not by "whoever is free". The team that holds the scene does everything in the scene: placing, light, distances. The others never edit the scene and hand over single models.
- **A new version never overwrites an old one.** Name packages `<team>-<batch>-r<number>`. A returned model comes back with a higher number and one line on what changed.
- States: `todo`, `doing`, `handed over`, `checked`, `in the scene`, `returned`, `on hold`. "Handed over" is what the maker says; "checked" and later are what the receiver has seen. Neither means that the person has accepted it.
- Decisions, per model or part: `adopted`, `original kept: cannot be defined`, `original kept: not verified`. Leave it empty until somebody decided.
- If the original changed after a definition was made, the definition is out of date. That is why the ledger has the original's hash: of the file the owner works from, or of `inputs/<unit>.npz` for objects taken out of a scene.
- Whoever finds a fault in a shared rule or tool tells the coordinator. One person changes it, with a new revision for everybody.

## A package that can be received

Per model: `<id>_near.glb`, `<id>_medium.glb`, `<id>_far.glb`, one `.blend` with the three levels in three collections, the definition, kept shapes if any, the maker's check result, and one picture with original, near, medium and far side by side. Per package: a manifest after `templates/artifact-manifest.json` that lists every file with size and SHA-256.

Metres; one level per file; the origin where the original has it, or stated; the front stated; material names of the original where the material stays. Files small enough for the slowest link in the chain; cut with `parts.mjs` if needed.

Return a package, with the reason in one line, when files or hashes are missing, when a level is missing or the counts don't fall, when the outer size moves between levels by more than the order allows (60 mm was used for buildings and shops), or when "done" is claimed for something the check result lists as not checked.

## Report

What was refitted, kept and left open, with counts; per kind, which sample was followed and where you departed from it; triangles before and after per level; the largest change at a switch; what the person still has to decide; what nobody has tested (engine, real GPU, other systems, movement).
