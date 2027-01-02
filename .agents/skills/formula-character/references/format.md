# The file

JSON. Only what differs from the start values has to be in it; `{"format": "formula-character", "version": 1}` is a whole character. `clean()` reads anything: unknown names are left out and listed, a number outside its range is moved to the nearest end, a wrong type gets the start value. So old files open after values were added. `compact()` writes the short form, `toText()` one line to paste, `fromText()` reads it.

| key | what |
|---|---|
| `name`, `figure` | `figure` is `adult` or `young`, see the skill text |
| `limits` | `{ "height": [1.36, 1.58], "heads": [4.8, 5.8] }`: range of a young figure |
| `frame` | proportions that belong to the design and are no slider: `arms`, `legs`, `stance`, `neck`, each about 1 |
| `body face nose eye mouth hair wear glasses flower items auto swing pose` | values, see [parameters.md](parameters.md) |
| `worn`, `area`, `lock` | hair in detail, [below](#hair-as-a-whole-and-in-detail) |
| `left`, `right` | what one eye does differently, same keys as `eye` |
| `surface` | `{ "outer": { "color": "#34808a", "kind": "twill" } }`: what a slot is made of |
| `paint` | how it is drawn, next section |
| `parts` | own parts, below |
| `sculpt` | head and hair as measured numbers, below |
| `moves` | movements of this character, below |
| `glasses.frame` | `{ "id": "...", "p": { "size": 1 } }`: glasses made by another program, [build.md](build.md#glasses-from-another-program). `none` takes glasses off; without that program the values of `glasses` count |

Lengths are metres, shares of 1 or degrees. Axes: Y up, Z to the front, X to the character's left. Everyone stands in an A pose, arms `pose.rest` degrees below level.

## Head and hair as measured numbers

Formulas give a good head and good hair, but not a given one. Where a design fixes the jaw or the fall of every lock, the file may hold the shape itself, still as numbers and not as a mesh:

```json
"sculpt": { "jaw": [[0, 0, 0.286, -0.323], "... nine rows"], "head": "base64", "hair": { "kind": "kkssbb", "locks": "base64", "sheets": [] } }
```

- All lengths are shares of the height of the head, from the point between the eyes on the axis of the head. So height and proportions still work.
- `jaw`: nine rows of angle, half width, forward, height of the edge of the jaw, from the chin to the nape.
- `head`: 61 rows by 21 columns (`LOWS`, `COLS` in `traced.js`), one signed byte each: how far the surface lies outside or inside the formula head, in thousandths. The sliders of face, nose and mouth go on top of it.
- `at`, needed only when the eyes or the mouth of the traced head don't lie at the place of their kind: `{ "gap": -12, "ey": 0, "mx": 0, "my": 40 }`, the distance of the model's own values from it. From there on `eye.gap`, `eye.ey`, `mouth.mx` and `mouth.my` take the sockets and the lips of the trace along; without `at` the trace would be moved by that distance as soon as the file is opened.
- `hair.kind`: a letter per lock, `b` bangs, `s` side, `k` back. `locks`: per lock ten places from root to tip with twelve numbers each: the middle, half of the width, the outer and the inner side; 16 bits, ten-thousandths. Used while `hair.style` is `traced`; length of hair and bangs, thickness, colours and gradient stay adjustable, and any other style goes back to formulas. `sheets` are closed layers such as an undercoat; without them a cap is made.
- About ten kilobytes for a head with thirty locks. Anything damaged is left out as a whole, and the formula takes its place.

### `sculpt.fine`: more care without measuring

`"sculpt": { "fine": { "v": 1, "head": {}, "hair": {}, "wear": {} } }` turns on finer makers for this one character; a file without it is built exactly as before. Each of the three is optional. `example/stargazer_v2.json`, `courier_v2.json` and `lamplighter.json` use all of it, with `paint.g.style` set to `art`. Such a figure has about twice the triangles (115 000 to 130 000), so keep the plain one for crowds and weak phones.

- `head`: shares of the head height, start values in `finehead.js`: `half`, `front`, `back`, `jaw` (rows of angle, half width, forward, height), `noseY`, `mouthY`, `nose`, `bridge` and a few more. The sliders of face, nose and mouth go on top.
- `hair`, used while `hair.style` is `traced`: `part` (front and whorl as `[az, el]`), `shell` and `puff` (how far the hair stands off the skull), `curtain` (rows of height, half width, front, back, middle: the surface long hair hangs on), `locks` (`s` root on the parting or `dir`, `to`: places `[az, y, lift]`, `free`: steps in the air, `w`, `th`, `sp` where it begins to taper, `k`: `b` bangs, `s` side, `k` back, `lay`: 1 under, 2 inner side), `fans` (`n` locks between two angles with `y`, `w`, `hook`) and `braid`. `lit` on a lock keeps its inner side in the outer colour, for locks that stand away from the head. `leaf` in `braid` builds the plait from that many pairs of plump leaves that lie over each other; without it three thin strands cross.
- `wear`: `pleats` for a dress, `coat` for a coat (`n`, `deep`, `scallop`, `top`, `split`: degrees the front opens below the waist, `buttons: 0` leaves the plain ones out), `gloves`: a slot, `creases` (gathers on sleeves) and `items`. A coat with pleats hangs and sits on the bones of a skirt.
- A figure with `sculpt.fine` also has round fingertips and, with `strap` or `pumps`, shoes with a real opening.
- `items`, each `{ "f": kind, "slot": slot, ... }`, lengths in millimetres on a body of 1.6 m: `yoke` (bib or shoulder cape, with `frill`, `lines`, `waves`), `stand` (collar), `hem`, `flounce`, `inner` (lining), `edge`, `placket`, `band`, `bow`, `mark`, `dots`, `ends` (scarf), `cuff`, `garter`, `shoe`. `on` names what it lies on: `top`, `outer`, `bottom`, `base` or the `id` of a yoke. Colours are slots of the clothes or `own.part.slot` of an own part. `cols` on a `flounce` sets how many columns its net has; `lapelW` on a cape with `lapel` lets it also clear a collar that reaches to the side. The head of `finewear.js` explains every value.

There is no tool for taking these numbers off a model yet; the two examples were measured from their own sculpted models. Only measure what you may use.

## Where the parts of the face lie

Eyes, brows, nose, mouth, ears and blush each have their place as values of their own group (`eye.ey`, `mouth.my`, `face.earZ` ...). `groupsFor(m)` shows them together as the group `place` and leaves them out of the others, so a page has one panel for them; `get` and `set` take `'place'`, `home('place', key)` names the group the value is kept in. A file never has a `place`.

They are units of the drawn face, 2048 to 1.12 head heights, about a tenth of a millimetre. What is drawn moves over the skin and the skin goes with it: sockets, nose and lips are carried along and the pull fades out around them, the edge of the jaw stays, ears slide along the side of the head, and glasses follow eyes and ears and keep clear of a nose or brow that came closer. Nothing is moved while a value is at its start.

## Hair as a whole and in detail

`hair` holds the whole: style, length, colours, and what is done to every lock, whatever it was made from, a formula or measured numbers: how closely it follows head, neck, shoulders and back (`fit`: 0 stands off, 0.5 as it was made, 1 tight), number, width, thickness, gaps, twist, bend, and for measured hair also taper, variation, start of the split, curl and waves.

- **Places.** `area.bangs`, `left`, `right`, `rear` and `tail` take the same settings for one place. Untouched, a place follows the whole. The first change writes *all* its values down, so that later changes of the whole no longer reach it; `free(m, 'area.rear')` lets it follow again. `set` does this by itself. A program that stores single values writes what `grip(m, group, lock)` returns before the first one.
- **Three parts.** Bangs, sides and rear hair each have a type: `bangs`, `side` and `rear`. `style` sets all three; each can then be changed alone, and `own` (for the rear: `traced`) is the one this model was measured with, so measured bangs go with a formula ponytail and the other way round. The choices are kept for each style in `worn.<style>`, and a new style begins with its own. The parts are pieces of their own (`hairBangs`, `hairSides`, `hairBack`) and where hair hangs on the head alone one ends at the surface of the other (`hairtrim.js`). Behind the bangs is the forehead and nothing else. `shown` leaves out every value that does nothing for the types that are worn, `hairPart(k)` says which part a value belongs to.
- **Height over the crown** is no value of every style: `topDown`, `topShort` and `pompadour` are high there and only they have `topHeight`. `swell` is for the sides and the back. `volume` is the size a style or a model starts from; a page doesn't offer it.
- **Single locks.** `builder.build(m).locks` lists them: `id`, `area`, piece, first vertex and count, root, middle, tip. `set(m, 'lock.' + id, 'len', 1.3, lock)` changes one and keeps it the same way: length, width, thickness, direction (`lean`, `lift`), place around the head (`turn`), bend, curl and so on. `off` takes it away. `another(m, lock)` gives a copy as `lock.add1` with `from`. Hair combed to a tie is made of locks too; they end at the tie, so length and direction of a single one stay as they are. When the number of locks changes later, a measured lock stays where it is, and one from a formula takes the nearest place.
- **Styles.** Some styles are a start for the values of an older one (`WIGS`). Over measured hair they keep its size: the head stays as wide and as full as the design drew it. What is changed while one is worn is kept in `worn.<style>`, so every style comes back as it was left, and `hair` is never overwritten. Fit, number, colours and what was done to places carry over; the shape of a place belongs to the style it was touched in. `home(group, key, m)` names the group a value is kept in.
- A file may write `{ "area": { "rear": {} } }` or `{ "area.rear": {} }`; `compact` writes the first.

At the start values nothing of this changes a vertex. Hair never goes deeper into head or clothes than it was made, and a hat grows with the hair under it.

## Swing

`swing` has four values each for hair and skirt: on or off (`hair`, `skirt`), strength, weight, and how fast it settles (`hairPower hairWeight hairDamp`, `skirtPower skirtWeight skirtDamp`). `swingOf(m)` turns them into `{ hair: { on, strength, weight, damping }, skirt: {...} }`, also for a physics program of your own.

## Movements

Standing, walking, sitting down, looking around, raising the arms, waving, a hand on the hip, thinking and bowing are in the program and fit any body. `pose.pose` names the one to show, `pose.walk` the manner of walking, with length of step, pace, arms and width as factors. What only one character does comes as numbers:

```json
"moves": [{ "id": "nod", "name": "nods", "once": true, "times": [0, 0.5, 1], "bones": ["head"], "turns": "base64", "hips": "base64", "feet": "base64" }]
```

- `turns`: for each time and bone a turn against the parent, in the axes of the room at rest, as axis times angle; 16 bits, 32767 is a full circle. `hips`: way of the hips, `feet`: for each foot the way of the ankle and the turn of the foot; ten-thousandths of the height. So they fit another height as well. `once` ends in the last pose, everything else goes round.
- A movement with the `id` of a built-in one takes its place. `movesOf(m)` lists all with their labels.
- Hair and skirt are not in it, they are calculated.
- `scripts/move.mjs BODY.glb MODEL.json --clip NAME --id ID [--once] --into MODEL.json` takes one out of a `.glb` that has the bones of [build.md](build.md#bones). About eight kilobytes for each second; a larger `--close` makes it smaller. Only use movements you may use.

## Seams

`wear.seams` is `none`, `line` or `stitch`, the last with the thread beside hems and cuffs; `wear.seamWidth` is how wide. They are calculated from the cloth, whatever its values are, and take the colour of its outline.

## Paint, outline, shadow

```json
"paint": {
  "g":  { "style": "cel", "az": -34, "el": 38, "cel": { "rim": 0.5 }, "toon": {}, "real": {} },
  "p":  { "outer": { "style": "real", "kind": "twill", "mix": 1, "color": "", "v": { "rim": 0.35 } } },
  "l":  { "g": { "out": 1, "w": 1, "pen": 0.5, "far": 0.5, "dark": 0.55, "col": "", "fix": 0 }, "p": {} },
  "sh": { "g": { "pos": 0.5, "soft": 0.06, "depth": 0.6, "cast": 1, "col": "" }, "p": {} } }
```

`g` is the whole figure, `p` a slot with its own. A slot that isn't listed follows the whole; a listed one holds **all** its values, so nothing the whole does reaches it, until it is taken off the list. Paint, outline (`l`) and shadow (`sh`) are independent: a jacket can have its own paint and the common outline. Only the direction of the light is always shared. `l.g` and `sh.g` may be missing, then they are the start values of the style (`LINES`, `SHADES`). Numbers with other names are kept for the program that draws.

Use the functions: `setPaint setLine setShade(m, slot, {...})`, slot `null` for the whole; `freePaint freeLine freeShade(m, slot)` for "same as the whole"; `surfaceOf lineOf shadeOf(m, slot)` for what counts.

## Own parts

Something only this character has. A page shows it as a group of its own, and no program needs to know it.

```json
"parts": [{ "id": "clasp", "name": "star on the collar", "group": "ornament", "on": true,
  "items": [{ "k": "size", "l": "size", "t": "n", "a": 0.5, "b": 2, "s": 0.01, "d": 1, "pc": 1 }],
  "values": { "size": 1.1 },
  "slots": { "gold": { "l": "star", "color": "#e8bf58", "kind": "metal" } },
  "at": { "on": "wear", "a": 0, "down": 50, "lift": 1, "near": 14 },
  "shapes": [{ "f": "plate", "slot": "gold", "w": 27, "h": 27, "lobes": 5, "lobeDepth": 0.3, "thick": 2.4, "bevel": 1 }] }]
```

- `items`: `n` number (`a` to `b`, step `s`, start `d`), `c` choice (`v` lists them), `b` switch. `size` scales the whole part.
- `slots` become surfaces named `own.<id>.<slot>`, with paint, outline and shadow like any other.
- `at`: `on` is `wear` (outermost cloth; `a` degrees from the front, `down` from the root of the neck), `hair` or `head` (`a` and `up` in degrees), or the name of a bone. `lift` moves it outwards, `lean` tips it, `dx dy` shift it, `near` is how wide to look for the surface under it, `skip` names pieces to ignore. It takes the weights of what it lies on.
- `shapes`: `plate dome ring ball petal sling`; lengths in millimetres on a body of 1.6 m. `x y z turn tip yaw scale` place each one, `repeat` makes several (`i`, `n` and `u` are known then), `if` ties it to settings: `{ "if": { "stone": true } }`. `sling` is a strap over one shoulder.
- Any number may be a formula in quotes with the keys of the settings: `"9.6 * cos(90 + i * 360 / n)"`. Numbers, names, `+ - * / ( )`, `min max sin cos abs sqrt rand mod`. It is calculated, never run as code.
