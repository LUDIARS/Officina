---
name: character-modelling
description: Model a 3D character from a front, side and back sheet into a file that can move - measure the sheet, build body, face, hair and clothes with loops where they bend, UVs and texture, skeleton, weights, expressions and mouth shapes, handles and a short motion from key poses, export as .glb, and check it in poses. Use for a new 3D character or avatar, for turning a character sheet into 3D (3Dキャラを作って, キャラモデリング, 三面図から3D, リギング, 骨入れ, スキニング, ウェイト, 3Dの表情, ブレンドシェイプ, キャラを動かす), or to find out what is wrong with the rig, weights or expressions of a character .glb. Not for drawing characters in 2D, for props and buildings without a skeleton (model-reference), or for near, medium and far versions of a finished model (lod-remodel).
---

# A 3D character that can move

One recipe, a Python file, describes the character in real metres. A build turns it into `.blend`, `.glb` and the texture; a checker, a movement test and pictures judge the result. Change the recipe and build again. Never repair the built file by hand, or the next build loses the repair.

The kit in `scripts/charkit` makes anime-like humans; [references/kit.md](references/kit.md) lists its functions. For other bodies (animals, robots, realistic faces) the steps, the checks and `mesh.py`, `rig.py`, `atlas.py` still hold, but you write the nets yourself. That was not tried.

Run everything from the repository root, after setting these. Links, `example/`, `scripts/` and `references/` are inside `.agents/skills/character-modelling`.

```bash
S=.agents/skills/character-modelling; PY="${LOD_VENV:-work/lod-venv}/bin/python -I"; JOB=work/<job-id>
bash .agents/skills/lod-remodel/scripts/setup.sh      # Blender 4.3 as a Python module, shared with lod-remodel; no GPU or display
```

`production-workflow` governs the brief, approvals and delivery. `model-reference` comes first when there is no sheet yet: it decides what may count as a reference; once there is a usable sheet, this skill leads. `adversarial-review` governs the critic, `artifact-exchange` the transfer. This skill adds what is special to characters.

**Only a finished `.glb` to judge?** Do steps 8 and 9 on it. Its bones may have other names: see `bone_names` in [references/checks.md](references/checks.md). The references say what causes each fault. The cure belongs into the file it was made from; without that file, say so before you start to change weights in the export.

## Steps

1. **Settle what the model is for**, before the first vertex. Copy `templates/character-order.md` from the repository root into the job folder and fill it in. Four answers change the whole build and are expensive to change later: the **target** (engine, near or far in the picture, its look: cel or realistic), the **budget** (triangles, bones, materials, texture), which **expressions** it must make, and what has to **swing** (hair, skirt, tails). Without an answer use the defaults in the order and say so.
2. **Read the sheet.** [references/sheet.md](references/sheet.md) says what a usable sheet is and what to ask for. Measure it; don't judge by eye:
   ```bash
   $PY $S/scripts/views.py read $JOB/inputs/sheet.png --height 1.42 --json $JOB/sheet.json --out $JOB/previews/sheet.png
   ```
   It prints widths and depths at every height, what it assumed, and where the views contradict each other. It ends with exit code 1 when the numbers can't be used yet. Settle the contradictions with the person now.
3. **Ask what it is made of.** `sheet-materials` splits the sheet into its parts and maps each to a material and to the section here that makes it. It takes minutes, finds buttons and seams one forgets, and the same map gives the model its textures in step 7.
4. **Outline first, then volume.** Copy the nearer example, `example/courier.py` or `example/stargazer.py`, to `$JOB/character.py`, change joints, rings and head numbers to the measured ones, leave details away, build, and lay it over the sheet:
   ```bash
   $PY $S/scripts/build.py --recipe $JOB/character.py --out $JOB/outputs/r1
   $PY $S/scripts/views.py compare $JOB/inputs/sheet.png --glb $JOB/outputs/r1/character.glb --height 1.42 --out $JOB/previews/compare.png
   ```
   Then look at it as a black shape and in flat colours: `pictures.py --only outline`. Two or three large shapes and a few small ones, clearly different in size, and something at one place that sticks out. If the black shape could be anyone, no detail will help later; change the recipe and, with the person's yes, the sheet.
   Aim for 93 % overlap in every view, and explain each gap wider than 2 % of the height; only tips and gaps of hair may stay. The examples lie at 90 to 93 %, most of the rest is hair. A model laid over its own outline reaches 99 %. Show the person front, side, back and face **now**. When words about a shape can be read two ways ("egg-shaped", "softer"), build two or three variants side by side and let them choose; guessing costs a round each time.
5. **Go through every stage once, roughly, before you finish any.** Face, hair, clothes, texture, bones and one pose in a first round of an hour, then a second round with what the first one showed. A perfect face on a body that can't sit is thrown away. Body, face, hair and clothes: [references/shape.md](references/shape.md). Give the character a face of its own: change jaw, eyes and mouth, or all your characters look like sisters. UVs, soft shade, painting and the look: [references/surface.md](references/surface.md).
6. **Bones, weights, expressions.** [references/rig.md](references/rig.md) and [references/expressions.md](references/expressions.md).
7. **Surfaces from the map**: cloth, leather, hair and metal, computed and baked into the `.glb`, with `texture.py bake` of `sheet-materials`. It writes a second file, `textured.glb`: from here on check, picture and hand over **that** one.
8. **Check the exported file**, not the scene it came from. Write the limits into `$JOB/character.json`, starting from the example's (`example/courier.json`, `example/stargazer.json`); [references/checks.md](references/checks.md) explains fields and numbers.
   ```bash
   node $S/scripts/check_glb.mjs $JOB/outputs/r1/character.glb $JOB/character.json
   $PY $S/scripts/movement.py --glb $JOB/outputs/r1/character.glb --parts $JOB/outputs/r1/parts.npz --want $JOB/character.json
   $PY $S/scripts/pictures.py --glb $JOB/outputs/r1/character.glb --want $JOB/character.json --out $JOB/previews
   ```
9. **Look.** From the second round on lay the new version beside the last one: `versus.py` uses the same camera and light and says how much of the outline moved ([checks.md](references/checks.md#before-and-after-and-the-critic)). Open every picture and go through the list in [references/checks.md](references/checks.md#look): front, side, back, from above and below, the face close up, all expressions, all poses. Fix, build, look again. Then give the critic the sheet, the pictures and the files.
10. **Let it move.** A short clip of five or six key poses shows more than nine test poses, and `hang` and `touch` keep long hair out of the body in both: [references/animation.md](references/animation.md). A walk is made from a few numbers, `walk=dict(style='light')`: [how a walk reads](references/animation.md#walking).
11. **Try it in the target** and hand over `.blend`, `.glb` (the textured one, when there is one), the textures, the recipe, the pictures and the list of what was not tested.

## What "sound" means

`check_glb.mjs` fails on what an engine trips over: bones that are missing, unmirrored or in the wrong order, limbs that hang on the wrong bone, more than four bones per vertex, a resting pose that differs from the bound one, missing or dead expressions, feet off the ground, seams that tear, surfaces turned inside out, exceeded limits. `movement.py` counts where pieces come through each other in nine poses and in every expression, and fails on torn skin, loose pieces and joints that bend as no body does; `animate.py` asks the same of every frame of a clip. Neither sees an ugly face. **A pass is not a look.**

## Don't

- Don't start on details before the person has seen the blockout.
- Don't give every strand, fold and line the same width and distance. What the eye calls handmade is uneven.
- Don't paint eyes or mouth into the face texture when the character has to blink or talk.
- Don't bend an elbow or a knee sideways to get a hand or foot where you want it. They are hinges: turn the upper arm or thigh first ([references/animation.md](references/animation.md#numbers-of-a-pose)).
- Don't hide a wrong weight by moving the mesh; the next pose shows it again.
- Don't take over the look of an existing character, not even as a placeholder. If the sheet shows someone else's character, ask about the rights first.
- Don't copy sheets, names or models of a job into this repository. They stay in `work/`.

## Tried and not tried

`example/sheet_fine.py KEY OUT anime|manga "sheet views face"` draws finer sheets of three original characters (`stargazer`, `courier`, `lamplighter`) with the brushes in `scripts/sheetkit/`; the older sheets stay as they are, since the models and their checks use them.

Both examples, from sheet to checked `.glb`, take about three minutes on four cores:

```bash
bash $S/example/try.sh work/try-character
```

Tried: Blender 4.3 in a Linux container, the checks above, reopening the `.glb` in Blender, a clip of motion for each example, and a second character made by an independent agent that had only an earlier version of this text. **Not tried:** any game engine or its import of expressions and clips, an engine's own physics for hair and cloth, VRM files (only bone and expression names follow VRM 1.0), sheets drawn by hand, Windows, macOS, a GPU, motion capture, and faces that are not anime-like. `docs/validation.md` in the repository root has the record.

## Where part of this comes from

The order of work, the whole eye zone in rings, hair as joined bundles from the whorl down, soft shade from all sides, handles with form and colour, and motion from silhouettes were taken from the tutorial series "Chara@Maya" on AREA JAPAN by Autodesk, https://area.autodesk.jp/column/tutorial/chara_maya/ (six parts, in Japanese). It teaches Maya by hand; here its ideas are turned into functions and nothing of its text, pictures or character is used. [references/animation.md](references/animation.md#from-maya-to-here) lists what could not be taken over.
