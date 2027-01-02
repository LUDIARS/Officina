# The three-view sheet

## What makes a sheet usable

| Needed | Why |
|---|---|
| Front, side and back at **one scale on one ground line**, no perspective | Heights are read across the views. 1 % difference in height is 14 mm on a child's figure, more than an eyelid |
| Arms 30 to 50 degrees down, legs slightly apart, fingers visible, mouth shut, face neutral | The armpit and the inside of the legs can be seen, and it is the pose the model is built in |
| Hair, skirt and coat hanging, nothing held | What covers the body hides its measure |
| The back is the mirror image of the front in outline | One-sided things (a parting, a bag) have to appear on the correct side in both |
| 1000 pixels for the height or more | Then one pixel is about 1.4 mm |
| The height in metres, hair included or not | A sheet has no scale |
| A close-up of the face, front and side, and the expressions wanted | The face has a tenth of the height and most of the attention |

Helpful: body without coat and hair, sole, inside of the hand, palette with colour values.

**If views are missing,** follow `model-reference`: ask once, name what is missing. With only a front view the depth is invented. Say so, and show the side view early.

**If you have to make the sheet yourself,** draw it from the same numbers in all views, as `example/courier_sheet.py` does, or have an image tool make it and then measure it: generated sheets usually differ between the views. It is a draft until the person accepts it.

## Measure

`views.py read` takes the three tallest figures, leaves lettering out, takes the two of equal width as front (the left one) and back, and sees from the feet which way the side view looks. It prints what it assumed. **Check that front and back aren't exchanged; it can't know.** Notes that start with `!` make the numbers unusable until they are settled. If it finds the wrong figures, give their places in pixels with `--boxes boxes.json`: `{"front": [x0, y0, x1, y1], "side": [...], "back": [...], "side_looks": "right"}`. Ground lines, height lines, an uneven background, and clothes in the colour of the background without an outline have to be removed or painted first; it stops there.

The close-up of the face is for the eye only; `views.py` doesn't read it.

It prints for each height how far the outline reaches to the character's right and left from the middle between the feet, and in the side view how far its front and its back edge lie in front of the **back edge of the heel**; a number below zero lies behind it. Both are fixed points that the drawing and the model share.

The outline only gives the outermost edge. Read the rest off the picture with the grid that `--out` draws, and write it down as a table before modelling. In the axes of the recipe, x is the character's left, y points back, z up, in metres:

| Group | Numbers |
|---|---|
| Body | shoulder, elbow, wrist, hip, knee, ankle, ball of the foot, tip of the toe as points; half width and depth at chest, waist, hips; radius of arm and leg at each joint and halfway |
| Head | eye height, crown, chin; half width at eye height, at the cheek, at the jaw corner; front and back depth; z of nose tip and mouth |
| Eye | centre, half width, height above and below the centre, size of the iris, how much of it the lid covers |
| Hair | roots, tips, how far it stands off the skull; one line per lock that one could name |
| Clothes | every edge (collar, sleeve end, hem) with height and half width |

Joints are not on the outline: the elbow lies halfway through the arm, the hip joint about 5 % of the height above the crotch and a quarter of the hip width out from the middle, the knee in the middle of the leg just above the lower edge of the knee cap.

**Write down every contradiction and what you chose.** Front outlines and side outlines regularly disagree on shoulder height, hem height and chin. The person decides what matters; for the rest take the front view for heights and widths, the side view for depth only.

## Lay the model over the sheet

`views.py compare` scales both to the given height, puts them on the same ground line and fixed point, and paints grey where both are, red where only the drawing is, blue where only the model is. Read it from the largest patch down:

- **Red and blue on opposite sides of a limb:** the limb is right but lies elsewhere. Move the joints, not the surface.
- **A seam of one colour all around:** too thin or too thick, or the hair stands off too far.
- **Between locks of hair and at tips:** ignore it; locks are never the same.
- **Front fits, side doesn't:** depth was guessed.

The number doesn't see what lies inside the outline. Put the face close-up and the drawing side by side for that.
