---
name: anatomy-fit
description: Check the proportions and the form of a character's face and body against anatomy and measured people, list what is out of range with the amount to change, change it, and measure again - eyes, brows, nose, mouth, ears, outline, head, neck, hands, body ratios. The style is chosen first, so an exaggerated face stays exaggerated, and the mean is a ruler for finding faults, never the right face. Use when a face looks off and nobody can say why, when a realistic or semi-realistic character has to hold up, when eyes, nose or ears sit wrong from the side, or to keep what makes a character while correcting the rest (解剖, 人体統計, パーツ調整, 顔のバランス, 顔が変, 目の位置, 鼻の高さ, 頭身, 比率の確認, 平均と比べる, 造形の確認, セミリアル). Not for measuring or imitating a real person, not for judging people, not for drawing lessons (character-drawing, eye-drawing), and not for building a model from a sheet (character-modelling, formula-character).
---

# Fit the parts by anatomy and numbers

Measure the model, lay it beside what is known about people, change what is out, measure again, and look. Everything runs in Node without packages. From the repository root; `S=.agents/skills/anatomy-fit`.

## 1. Before any number: choose the style and write down what stays

This comes first and it is not optional. Without it the tool would pull a cel face towards an average one, which ruins it. Copy an intent from `example/`, fill it in, show it to the person:

```json
{ "name": "…", "source": "model", "who": { "sex": "m", "age": 19 }, "style": "semi",
  "keep": { "iris": { "why": "the colour of the lantern is his mark" } },
  "aim":  { "pfh": { "to": 1.35, "why": "narrow eyes, not round ones" } } }
```

| `style` | what is judged |
|---|---|
| `real` 写実 | every measure against the mean: out beyond 2 standard deviations. Corrections stop at 1. Hitting the mean exactly is not the goal |
| `semi` セミリアル | how many times the mean: eyes a little larger, nose and mouth a little smaller |
| `cel` セル, `manga` 漫画 | wide bands. Large eyes and a tiny nose are right. What counts is how parts stand to each other, head, ears and limbs |

- `who` picks the table. Ages 3 to 40; the file says itself whether it is a child, and the two must agree.
- `keep`: this stays as it is, with a reason. It is shown as 残す and never as a fault.
- `aim`: a degree of exaggeration of your own, in multiples of the mean, with a reason.
- `fix` won't run until something is kept or aimed at, or `nothingToKeep` says why there is nothing.

The bands of the styles are rules of thumb of this tool (`data/styles.json`). No source gives them. Move them when a project has a look of its own.

## 2. Measure and compare

```bash
node $S/scripts/anatomy.mjs compare model.json intent.json --out work/fit      # table, relations, looking list
node $S/scripts/anatomy.mjs picture model.json --out work/fit/grey.png --bald  # grey head: front, 35 degrees, side, from below
```

Rows come sorted, worst first: now, mean ± spread, the band, and the amount to change. 推定 marks a child's value that was worked out from grown people; 別の出典では内 means that sources differ and one of them covers it. Below the table stand relations that hold in every style: both sides alike, order of the parts, eyes that follow the curve of the face, ears between brow and nose, both eyes on one thing, a far eye that stays visible.

What is measured, how, from whom: [references/measures.md](references/measures.md). What it means for the form: [references/anatomy.md](references/anatomy.md).

## 3. Change

```bash
node $S/scripts/anatomy.mjs fix model.json intent.json --out work/fit            # or --only eye,nose
```

It moves every value of a `formula-character` a little, sees what each does, and looks for the smallest set of changes. It writes a **copy**, the table before and after, the values it moved, and pictures. It holds back a change that would break a relation: a nose doesn't come forward without the width to carry it. The original is never touched; putting the copy into use is the decision of the person who owns the character.

By hand, or on a polygon model, follow the same order: head, eyeballs, lids, nose, mouth, ears, outline, on the grey head.

届かなかった所 lists what settings can't reach. For nostrils, the wings of the nose and the underside of the jaw the formulas themselves have to change: [references/form-fixes.md](references/form-fixes.md).

## 4. Look, then decide

```bash
node $S/scripts/anatomy.mjs check copy.json intent.json looked.json
```

Numbers alone never pass. Go through [references/look.md](references/look.md) on the pictures and write for all nine lines what was seen and by whom. `check` passes only when numbers, relations and that list all do. Say plainly what is still wrong.

Show the person before and after side by side, with the table. Ask whether it is still the same character.

## Polygon models (.glb, VRM)

A mesh doesn't say where the corner of an eye is. Name the points once in a marks file; the middle line of the face is found by itself.

```json
{ "unit": 1000, "face": ["Face"], "middle": { "eye": 1.52, "chin": 1.41, "mouth": 1.45 },
  "marks": { "en": [0.017, 1.518], "ex": [0.046, 1.521], "al": { "mesh": "Face", "vertex": 812 } }, "more": { "stature": 1.6, "iris": 0.012 } }
```

Two numbers are laid onto the skin, three are taken as they are. `compare model.glb intent.json --marks marks.json` gives the table; changes are made in the program that made the model. Names of all points: [references/measures.md](references/measures.md).

## Don't

- Don't measure a real person, and don't copy one. Photographs, several of them, are for understanding how parts join, never for numbers. `source` accepts only `model`.
- Don't measure the body of a child. For under-eighteens there are the face and stature, judged in clothes, and nothing more. The size of a bust is no measure of this skill at any age.
- Don't call the mean beautiful or right, and don't use the table to judge people. It mixes populations, mostly East Asian, and says so row by row.
- Don't add a number you didn't read at its source. Leave the row empty. Add `src`, people, count and licence, then run `list.mjs`.
- Don't measure the points of a control net. The smoothed surface lies elsewhere.
- Don't trust the spread of a small group. Four children are no statistics.

## Tried and not tried

Tried: the six examples of `formula-character`; one of them, a grown man, through the whole round for `semi` and `real`, another for `semi`; a `.glb` written by that skill, measured through a marks file with the same result as the values it came from. `docs/validation.md` has the numbers. **Not tried:** a model from another program, VRM files, a head sculpted with real lids and lips, people over 40, populations outside East Asia. The pictures are drawn by the CPU and are for checking, they don't show the look of the character in its viewer.
