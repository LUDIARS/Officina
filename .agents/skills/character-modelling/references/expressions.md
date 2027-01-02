# Expressions and mouth shapes

Decide on them before the head's net: every expression needs loops to move. Expressions are stored as **shape keys** (morph targets): the movement of every vertex from the resting face. Engines add them up with a weight of 0 to 1.

## What has to be there for them to work

- Loops around the eye: the edge of the lid, one 16 % outside, one 42 % outside. The lid's edge has an inner rim that reaches 16 mm back, past the eyeball; a shorter one lets one look past the eye into the head from the side. Paint it light, nearly like the white of the eye.
- The eyeball is a separate shallow bowl behind the opening, turned by its bone. The lid slides over it.
- Loops around the lips, a mouth slit that is closed at rest, a cavity of 22 mm depth, upper teeth, tongue. The teeth rise behind the lip for `ou`, `oh` and `ih`, or every vowel shows the same white bar.
- Lines on the lid keep an even curve of their own (`crease` does). When they follow single vertices they shake in `blink` and `happy`, and nobody sees it with open eyes.
- Lashes and brows are own meshes that carry **the same expression names**. A name that exists in several meshes has to be set in all of them at once.

## The set

Names follow the presets of VRM 1.0. `head.expressions()` makes all of them; `MOUTHS` and `expressions` in `head.py` hold the numbers.

| Name | What moves |
|---|---|
| `blink`, `blinkLeft`, `blinkRight` | upper lid 3/4 of the way, lower lid 1/4; they meet **below** the middle; the lash turns down with it |
| `aa` | mouth open 24 mm, as wide as at rest, chin follows by about half |
| `ih` | wide (19 against 15 mm half width), open 8 mm |
| `ou` | narrow (8 mm), lips 3 mm forward |
| `ee` | 17.5 mm half width, open 14 mm |
| `oh` | 11 mm half width, open 20 mm, lips 2 mm forward |
| `happy` | eyes shut in an upward arc, corners of the mouth up 4 mm, brows up |
| `angry` | brows down and inward, lids lower by a fifth, corners down |
| `sad` | inner brows up, lids soft, corners down |
| `relaxed` | lids a quarter down, slight smile |
| `surprised` | lids and brows up, small open mouth |

The millimetres hold for a mouth of 30 mm on a head of 0.28 m and grow with the mouth. They are for the cartoon size of an anime face; a realistic one moves less.

If a fringe hides the brows, `angry` and `sad` look the same: set stronger values in `BROWS` of your head.

For speech `aa, ih, ou, ee, oh` are enough. Other sets (ARKit's 52) were not made.

## Rules

- **The skin slides on the face, it doesn't cut through it.** Move the loops as seen from the front, spread the movement over the skin in between, then put every vertex back onto the surface at its new place. `_move` does this. Straight shape keys sink a closing lid into the eyeball.
- **Overlap shut lids** by 0.4 mm. Lids that merely meet show a white line from the side. Keep the iris at least 0.4 mm behind the shut lid.
- **Stop the movement before the side of the head.** There a few millimetres sideways are centimetres in depth, and the cheek tears.
- **Left and right are mirror images** to less than a micrometre, or `blinkLeft` + `blinkRight` isn't `blink`. The kit asserts it.
- Anime faces keep the jaw: for `aa` the chin moves less than half of what the mouth opens.
- Combinations add up. `blink` on top of `happy` closes the eye twice. Tell the engine which ones exclude each other: `happy`, `sad`, `relaxed` block `blink`; `happy`, `surprised`, `angry`, `sad` take half the weight while speaking. This was not tried in an engine.

## Look at

`pictures.py --only expressions` writes every expression from the front and from the side (`expressions-side.png`). Look at: the blink in **both**; white slivers at the corners; teeth in front of the lip; the tongue through the chin; the lash standing off when shut; whether `sad` and `angry` can be told apart at the size the game shows. If not, exaggerate the brows, not the mouth.
