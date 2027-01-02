---
name: formula-character
description: Hold a 3D character as a small file of named values instead of a mesh, and build body, face, hair, clothes, glasses, bones and weights from formulas when it is loaded - a few kilobytes per character, every value adjustable, old files keep opening. Use when a character has to be light to load, when someone wants sliders for height, hair, face, clothes or ornaments, when a three-view sheet should become such a file, when eyes, nose and mouth should be drawn from distance fields and corrected for the angle of view, or for paint, outline and shadow per part (数式モデル, 軽量モデル, キャラメイク, キャラクター調整, 体形の調整, 髪型の変更, 着せ替え, 角度補正, SDFの顔). Not for a sculpted one-off figure with painted textures (character-modelling), not for props or buildings, and not for copying a character that belongs to somebody else.
---

# A character as values

The file says `"height": 1.46, "bangs": "side", "bottomFlare": 0.43`. The program in `scripts/formkit` turns that into pieces with normals, weights and bones in a fifth to half a second, in a browser or in Node, without any library and without a texture. So a character weighs four kilobytes, the program is loaded once for all of them, and everything in it can be changed afterwards. The price: a formula gives what it has a value for. A fold that only one artist would draw is not in it.

Run everything from the repository root. Links, `scripts/`, `example/` and `references/` are inside `.agents/skills/formula-character`.

```bash
F=.agents/skills/formula-character; JOB=work/<job-id>
node $F/scripts/page.mjs $JOB/characters.html $F/example/adult.json $F/example/courier.json $F/example/stargazer.json
```

That page is one file with the formulas inside: turn the figure, change every value, pick a pose. Show it, or pictures, before going into detail.

For looks as well as shape (fourteen paints, surfaces, outline, shadow, camera, flat and 3D backdrops, props, the sheet laid over the model) there is a larger tool: `node $F/tuner/serve.mjs`, then open the address it prints. Its settings travel as one line of text. How to use it, the format of that line, and how it is exported again from the page it is made in: [tuner/README.md](tuner/README.md).

## From a sheet to a file

1. **Start from the nearest example**, never from nothing. For a detailed figure with pleats, frills and layered hair, start from `stargazer_v2.json`, `courier_v2.json` or `lamplighter.json` ([references/format.md](references/format.md), `sculpt.fine`). Set `figure` first: `young` for everyone who looks like a child, a pupil or a student, `adult` only for a figure that is plainly grown up. In doubt `young`. [references/format.md](references/format.md) has the format, [references/parameters.md](references/parameters.md) every value.
2. **Choose the types** by eye: hair, bangs, top, outer, bottom, shoes, collar, neck. Then the colours, slot by slot.
3. **Measure, then let the outline decide the numbers.**
   ```bash
   PY="${LOD_VENV:-work/lod-venv}/bin/python -I"                       # lod-remodel/scripts/setup.sh makes it
   $PY $F/scripts/masks.py sheet $JOB/inputs/sheet.png --out $JOB/masks.json
   node $F/scripts/fit.mjs $JOB/hero.json --masks $JOB/masks.json --height 1.50 --out $JOB/hero.json body.height:.01 body.heads:.1 pose.rest:2 hair.length:.05 hair.volume:.15 wear.bottomLength:.03 wear.bottomFlare:.06
   ```
   Give only values the sheet can answer, eight to fifteen at a time, and look at every result: an outline can be right for the wrong reason.
4. **What no value covers becomes an own part**: a brooch, a bag with its strap, stars in the hair. It is data in the same file, with settings of its own. [references/format.md](references/format.md#own-parts)
   Where the design fixes the jaw or every lock of hair, the file can hold them as measured numbers. [references/format.md](references/format.md#head-and-hair-as-measured-numbers)
5. **Compare.** `make_glb.mjs` writes a mesh, `character-modelling/scripts/views.py compare` says how much of both outlines overlaps and where they part. Put pictures of sheet and model side by side, same height, same angle. Name what differs; don't hide it in a mean.
6. **Try the ends of the ranges** of whatever you offer, and the poses, in pictures. Narrow a range that breaks.

## Building it into a program

```js
import { Builder } from './formkit/build.js'; import { clean, set } from './formkit/params.js';
const builder = new Builder(); let m = clean(JSON.parse(text)), r = builder.build(m);
m = set(m, 'hair', 'length', .7); r = builder.build(m);              // only what depends on it is made again
```

`r.pieces` are ready arrays: `pos nor uv aux idx joints weights`, with a `slot` that names the surface. `rig(r)` gives the skeleton with axes along the bones, `solve` and `Sway` poses, movements, swinging hair and skirts, `View` a finished picture in WebGL2. A program with shaders of its own takes the pieces and, for the face, `FACE_GLSL` with `faceUniforms`. [references/build.md](references/build.md)

Keep the three apart, as the file does: **paint**, **outline** and **shadow** each have a setting for the whole figure and may have one of their own per part. A part with its own keeps it when the whole changes.

## The face

Eyes, nose and mouth are not in the mesh. They are distance fields, sharp at every size. Seen from the side a face drawn from the front looks wrong, so `faceFix` measures how the surface turns away under each eye and corrects width and place of eyes, mouth, nose line, pupils, chin and glasses for the angle. Every one has a strength and an amount added by hand, all of it can be switched off. Check a changed face every 10° from the front to the side, with and without.

## Bodies

- A `young` figure has height, build and shoulders within a narrow range and nothing else; its thighs follow the build. It has **no value for the chest**, and a file that brings one loses it when it is read.
- That value exists only for `adult`, in the range of an ordinary clothed figure, and disappears as soon as height, proportions, face or a school uniform make the figure look younger (`looksAdult`). Don't loosen this, and don't add such a value elsewhere, not in an own part either.
- There is always a plain layer under the clothes.

## Don't

- Don't put sheets, files or names of a job into this repository. They stay in `work/`. The character 少女V in `tuner/` is there because its owner allowed it.
- Don't edit the built pieces by hand. What a slider can't reach becomes a value or an own part, or it is lost at the next change.
- Don't rename or reuse a key. New keys get a start value that changes nothing in old files.
- Don't branch on a character's name in the program.
- Don't take a shape from a product or from somebody's character; the lists hold general kinds.

## Tried and not tried

Three files, all made up here: an adult, and both characters of `character-modelling` after their sheets. Overlap of the outlines with the sheets, sizes and times are in `docs/validation.md`. Walking, sitting down, looking around, raising the arms and bowing were looked at on all three. **Not tried:** a real browser and a phone (the page ran in Node with WebGL2), an engine's import of the `.glb`, sheets drawn by hand, realistic figures, male figures with broad builds, animals, and a tool that measures head and hair off a model.
