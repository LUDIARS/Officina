---
name: sheet-materials
description: Work out from a drawing (front, side and back sheet, elevation or concept picture) what every part is made of, map each part to the skill and step that makes it, and put computed textures on it - weave, knit, leather grain, hair strands, metal, wood, stone - on the drawing and baked into the 3D model. Use when someone wants a material analysis of a sheet, a map of parts, materials and steps, or procedural textures (材質分析, 三面図の材質, 割り当てマップ, 材質マップ, プロシージャルテクスチャ, 質感を付けて), for characters, props and buildings alike. Not for the shape of a model (character-modelling, model-reference), not for hand-painted artwork, and not for shaders that live only in an engine.
---

# What is it made of, and who makes it

A sheet says what something looks like. Before anyone models it, two things have to be written down: **what each part is made of**, and **which step makes it**. This skill writes both into one file, `map.json`, draws them over the sheet so that a person can contradict, and then computes the surfaces from that same file. So the picture a person agreed to and the texture on the model cannot drift apart. Painting by hand comes on top of this, not instead of it.

Run everything from the repository root. Links, `scripts/`, `example/` and `references/` are inside `.agents/skills/sheet-materials`.

```bash
M=.agents/skills/sheet-materials; PY="${LOD_VENV:-work/lod-venv}/bin/python -I"; JOB=work/<job-id>
bash .agents/skills/lod-remodel/scripts/setup.sh      # Python with numpy, scipy and Pillow; shared with the other 3D skills
```

`model-reference` decides what may count as a reference. `character-modelling` calls this skill after measuring its sheet and before the blockout. For props and buildings `model-reference` leads and the map names its steps.

## Steps

1. **Split the drawing.**
   ```bash
   $PY $M/scripts/regions.py read $JOB/inputs/sheet.png --height 1.42 --out $JOB/map
   ```
   `--height` is the real height of the tallest view in metres; for a flat or wide thing give `--width`. It finds the views, splits them into parts of one colour, puts the same part together across the views and numbers them in `pieces.png`. A sheet with shading needs `--painted`, views that touch each other need `--boxes`: [references/map.md](references/map.md#when-the-split-goes-wrong).
2. **Look at the original sheet, large, part by part**, then write `$JOB/map/map.json`: one entry per part with material, reason, how sure you are, and the step that makes its form. [references/map.md](references/map.md) has the format, [references/materials.md](references/materials.md) says what gives a material away in a drawing. Colour finds the large parts. **Small parts you add yourself** as areas: buttons, clasps, seams, hem lines, straps, soles, frames, handles. Go round every edge and every fastening once for that.
3. **Check and draw.**
   ```bash
   $PY $M/scripts/regions.py check $JOB/map/map.json
   $PY $M/scripts/regions.py draw $JOB/map/map.json
   ```
   `check` fails on parts nobody took, parts two entries took, unknown materials and steps that don't exist, and lists what to ask. `draw` writes `materials.png` (what it is made of), `skills.png` (who makes the form), `callouts.png` (every part, large or small, with name, material and step on a leader line), `details.png` (crowded places enlarged), `page_01.png` and on (one place each with at most eight parts, large enough for a phone) and the table `map.md`.
4. **Show the person the pictures**, the pages when they read on a phone, **and ask only the open questions**, those under 60 %. Everything else is a reading they can correct. Put the answers into the map with `sure` 1 and the reason "said by ...", then draw again.
5. **Surfaces on the drawing first.**
   ```bash
   $PY $M/scripts/texture.py sheet $JOB/map/map.json
   ```
   `sheet_textured.png` is the sheet itself with every part in its material. It takes half a minute and no model. Wrong materials and wrong sizes show here; change the map, not the picture.
6. **Then on the model**, once it has one colour texture and UVs, and its parts have names:
   ```bash
   $PY $M/scripts/texture.py bake $JOB/map/map.json --glb $JOB/outputs/r1/character.glb --parts $JOB/outputs/r1/parts.npz --out $JOB/outputs/r1/textured.glb
   ```
   Light and dark go into the colour texture the model has, relief into a normal map, shine and metal into a third one. Colours, patterns, shape, bones, expressions and animation stay. The list it prints says how large a texel is and how much a pattern had to be enlarged to be seen; errors name parts without an entry. [references/textures.md](references/textures.md) has the numbers and the remedies.
7. **Look close and from afar**, in the engine or with the pictures of the calling skill: the pattern must be seen at arm's length and disappear at the distance of the game. Compare with the untextured model: if the character looks dirty or busy, `--strength 0.5`.

## Reading, not guessing

- **Same part, same material in every view.** Where the views disagree, that is a question, not a choice.
- **A reason is something in the drawing**: an edge, a fold, a shine, the thickness where it ends. "Coats are wool" is no reason.
- **Colour is not material.** The same gold can be metal on a buckle and thread in a hem. `check` lists colours that stand for two materials, so that it happens on purpose.
- **What no view shows is written as `unseen`**, not filled in.
- **Be honest with `sure`.** A flat-coloured sheet rarely allows more than 75 % for cloth. 90 % is for what can't be anything else: skin, hair, eyes.

## Don't

- Don't put sheets, maps or names of a job into this repository. They stay in `work/`.
- Don't make up a skill or a step. If nothing here makes a part, say so in the entry's `why` and name the nearest step.
- Don't change the drawn colours to make a material clearer. `bake` puts the mean colour of every part back to what it was.
- Don't bake twice onto the same file; start from the untextured one. `bake` stops when it finds a normal map.
- Don't enlarge a drawing's detail into a claim: a 4-pixel line says that there is a line, not what it is sewn with.

## Tried and not tried

With both examples of `character-modelling` built, this runs all of it in about a minute and a half on four cores:

```bash
bash $M/example/try.sh work/try-character work/try-materials
```

Tried: two character sheets drawn by this repository's own recipes, 30 and 29 entries, on the drawing and baked into `.glb`; the split of a shaded sheet with height lines and an uneven background; a real shaded sheet of a job with enlarged details, 62 entries, map only, by another session; a shaded lantern of wood, brass, glass and leather, 19 entries, on the drawing only, by an independent agent that had nothing but this text. **Not tried:** buildings, photographs, models with several textures or with UVs that overlap on purpose, how an engine shows the three textures, and metal under a cel shader.
