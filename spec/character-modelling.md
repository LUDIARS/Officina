# A 3D character from a three-view sheet

User request (2027-01-01): besides drawing characters, a skill for modelling them in 3D. Later the same day: take the method of a published tutorial series (named in the skill) into it, make the examples again and let them move. It holds the method, a kit for anime-like humans, checks, and two made-up examples. It holds no project characters, sheets, names or links.

## Boundaries

- `character-modelling` owns: measuring a sheet, shape, topology, UVs and texture, skeleton, weights, expressions, handles and short clips, export, and the checks of the exported file.
- It doesn't own: what counts as a reference (`model-reference`), brief and approvals (`production-workflow`), criticism (`adversarial-review`), transfer (`artifact-exchange`), levels of detail (`lod-remodel`), drawing, and the engine's shader and physics.
- Recipes, sheets and results are job data under ignored `work/`.

## Decisions

1. **A recipe, not a scene, is the source.** Shape, weights and expressions are functions of place. A change of the net keeps them, and every build is the same.
2. **One solver for three jobs.** Spreading values evenly between known vertices makes loops settle around eyes and mouth, lets skin follow a moving lip, and blends arm into body weights.
3. **One smoothing matrix** carries positions, weights, expressions and painter's numbers alike, so nothing has to be transferred after smoothing.
4. **Bone and expression names of VRM 1.0,** the one public set that covers both. The file itself is plain glTF 2.0; no VRM extension is written, because it couldn't be tried.
5. **The exported file is judged,** not the scene. `check_glb.mjs` has no dependencies and runs without Blender. Pictures and movement come from the reopened file.
6. **Movement is measured against rest.** Locks lie in locks on purpose, so only what a pose adds is counted. Counts compare revisions; they fail only against a limit that the job sets.
7. **Bones that physics moves follow a written rule in the tests** (`follow`). Otherwise every skirt would fail, or its faults would be excused.
8. **The sheet is compared by outline.** Overlap is a guide for the blockout. It can't see the face, and the text says so.
9. **A doubtful reading stops.** `views.py` prints what it assumed about order and facing, and ends with an error when the views contradict each other, because wrong measures without a word cost the most.
10. **Weights are judged by where they are.** Each limb must have a piece of body near itself that hangs mainly on it. A file whose limbs can't move otherwise has the best movement counts of all.
11. **Hair is joined blocks, not single locks.** Two to five strands share one closed form down to a split; every strand keeps its own number across, so the painter can treat each alone.
12. **Shade without direction is baked, light is not.** Covered places get a colour factor in the texture; eyes and lines that move over the skin are left out.
13. **Handles live in the `.blend` only.** An engine gets deform bones and sampled motion.
14. **A clip is data** (key poses, ways between them, delays, swing), not recorded motion, so it survives a new build of the character. Blocking can be looked at before anything is interpolated.
15. **A tutorial's ideas are taken, its text, pictures and character are not.** The source is named where the method is.
16. **One table says how joints fold.** Roll of the bones, words of a pose and the check of the posed skeleton all read it, and the check measures the result, not the numbers of the pose, so it also covers handles and other people's files.
17. **Flow before cleanliness.** What swings has weight that comes late, a spring that knows nothing of the body, and last a small turn out of tubes measured per bone from skin and clothes. Each layer can be left out to see what it does. It is no cloth simulation, covers neither hair in hair nor hands, and is left out where it brings nothing.
18. **Before and after share one camera.** `versus.py` takes it from the first file and measures the outline, so that a change of paint that moves the form is noticed.
19. **Notes for what may be meant, errors for what can't be.** Sliding feet, jumps and open loops are notes; an impossible joint stops the clip.
20. **Blender comes through `lod-remodel`'s setup,** not a second copy of the script.
21. **A walk is a handful of numbers.** `charkit/gait.py` makes the key poses from them and measures the same numbers on any clip, so "it walks like a man" becomes a difference between two rows. Styles are starting points, each number can be changed in the clip. Flat ground at one speed only: no stairs, turns, starts or stops.

## Acceptance

- `tests/character-modelling.test.mjs`, without Blender: a sound small figure passes; each deliberate defect is noticed by name; damaged files are refused. With numpy and scipy also: the distance to a body follows its clothes, a lock swings out of it, flies with the head and then hangs, painters stay within their colours; hair blocks and turned parts are closed for every number of strands, the fold of the lid keeps its curve, clips and limits name only what the recipes make. With Blender also: joints fold one way only; sliding feet, jumps and open loops are named.
- `example/try.sh`, with Blender: sheet to checked file, pictures and a clip. Run by hand and recorded in `docs/validation.md`; not registered with Augur, since the reviewing machine may not have the 1.3 GB environment.
- A pass doesn't establish visual quality, engine compatibility or human acceptance.

Rollback: remove the skill folder, its pointer, template, tests, domain and registration, and set the package check back to seven skills.
