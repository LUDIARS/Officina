# map.json

One file holds the reading of the sheet and the assignment. It lies next to what `regions.py read` wrote (`regions.json`, `regions.npz`, `sheet.png`, `pieces.png`).

```json
{
 "language": "ja",
 "steps": {"character-modelling/references/shape.md#clothes": "キャラモデリング・服"},
 "entries": [
  {"name": "coat", "say": "コート", "pieces": ["p12"], "material": "wool", "sure": 0.7,
   "why": "裾まで大きく広がり、しわが少なく太い。厚くて張りのある布",
   "form": "character-modelling/references/shape.md#clothes", "model": ["coat"]},
  {"name": "bag clasp", "say": "かばんの留め具", "areas": [{"circle": [334, 848, 6]}], "material": "brass", "sure": 0.7,
   "why": "ふたの外側の小さな金色", "form": "character-modelling/references/shape.md#small-parts",
   "model": ["bag clasp"], "unseen": "側面、背面"}
 ]
}
```

| Field | | Meaning |
|---|---|---|
| `name` | needed | short, unique, for programs |
| `say` | | the name on the pictures, in the person's language |
| `pieces` | this or `areas` | numbers from `pieces.png` |
| `areas` | this or `pieces` | places you draw yourself, in pixels of `sheet.png`, all views in one list. An entry for something the sheet doesn't show at all needs neither, but `model` and `unseen` |
| `material` | needed | a name from [materials.md](materials.md) |
| `why` | needed | what in the drawing says so |
| `sure` | needed | 0 to 1. Under .6 it goes on the list of questions |
| `ask` | | the question, in words the person can answer without this file |
| `form` | needed | who makes the form: `skill`, or `skill/references/file.md#heading`. It has to exist. For props and buildings there is only `model-reference` so far, so `skills.png` says little there; use `steps` and `say` for the order of work |
| `also` | | further skills or steps for the same part |
| `surface` | | changed numbers for the texture, for instance `{"stitch": 0.0035}`, another `kind`, or `"along": "across"` to turn threads: [textures.md](textures.md) |
| `model` | | names of the parts in the 3D model that this entry covers; `*` stands for anything |
| `colours` | | further colours of the part on the model, `["#C0A030"]`, where several entries share one part |
| `unseen` | | views in which the part is hidden, or what nobody can know |

At the top level `language` (`ja` or nothing) sets the words on the pictures, `steps` gives the steps short names, and `"ignore": ["p34"]` names pieces that are no part of the thing: background between the legs, a shadow on the ground, a caption.

**Areas** are `{"polygon": [[x, y], ...]}`, `{"line": [[x, y], ...], "width": 5}`, `{"box": [x0, y0, x1, y1]}` or `{"circle": [x, y, radius]}`. They lie on top of the pieces, later entries over earlier ones, so what is in front comes further down: eyes, then the lenses' rims. `check` fails when nothing is left of an entry. `"within": ["p16", "p18"]` keeps an area inside those pieces; use it for a band that buttons or straps lie on, so that it doesn't swallow them.

To find pixels, crop and enlarge `sheet.png` around the part. Don't estimate them from a reduced picture.

## When the split goes wrong

| What you see | What to do |
|---|---|
| Two views counted as one, or one as two | `--boxes boxes.json` with `{"front": [x0, y0, x1, y1], ...}`; `--views front,back` when there are other ones |
| Hundreds of little pieces | the sheet is shaded or painted: `--painted`, or `--painted 10` for fewer colours. It reduces the drawing to flat colours for the split; the pictures are still drawn over the original. Raising `--soft` makes more pieces of a shaded sheet, not fewer |
| Still too many, or the wrong ones | flatten the sheet yourself, in any way, and give the result with `--flat flat.png`; it has to be as large as the sheet |
| Lines for the height, a background that changes from top to bottom | found and left out, also where they cross the figure; otherwise `--boxes` |
| Enlarged heads, hands or shoes beside the views | `--views front,side,back,detail,detail2` with `--boxes`. A view whose name begins with `detail` has no height of its own, its pieces get their own numbers, and every part seen in it is written onto it once more |
| One piece with two things in it (sole and boot in one brown) | leave the piece with the larger one and cut the other out as an area |
| The same part as several numbers | list all of them in one entry |
| A thin line is missing | lines under about 4 mm count as outline. Draw it as a `line` area. Thin frames of glasses are found in bits only: give them a `line` or two thin `polygon`s all around |
| Lettering and arrows became pieces | small loose marks are left out by themselves; what is left goes into `ignore` |
| A small loose ornament is missing | `--all` keeps every mark |

Where a sheet has shadows painted in, the shadow is not a part: put its piece to the thing it lies on.

## Order of work

Large to small: skin and hair, clothes or walls, then bands and edges, then fastenings. Then go through this list once, because it is what gets forgotten: buttons, clasps, buckles, rings, seams and stitching, piping and hem lines, laces, straps, linings, soles and heels, brows, lashes, lid lines, nails, straps of glasses, badges; on buildings and props hinges, handles, screws, frames, sills, feet, cables.
