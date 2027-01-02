# When no setting helps: what to change in the formulas

Some forms aren't in the formulas at all, so no slider reaches them. `fix` lists them as 届かなかった所, and `look` finds the rest. This page says which calculation in `formula-character/scripts/formkit` would have to change. It is a plan; none of it is done here, because it changes how every character looks. Do it as a change to `formula-character`, behind a value of its own that starts at 0, so that old files look as they did.

The head is `finehead.js` (files with `sculpt.fine`) and `head.js`. `plain(angle, r)` gives the smooth head, `feature(x, y)` adds height on top of it, seen from the front, in shares of the head height; `piece()` spans the net.

| what is missing | where it comes from | what to change |
|---|---|---|
| **Wings of the nose** (小鼻). The nose is one ridge, `bump(x, .0165 * noseW …)`. Its whole width grows with `noseW`, which ends at 1.8 | `feature()`, first line | add a pair of bulges beside the tip: `wing * bump(abs(x) - a, .010) * bump(y - ny + .004, .012)` with `a` a little less than half the wanted width (half a real one is about .08), then a shallow groove outside them. Keep the ridge as narrow as it is |
| **Nostrils** (鼻の穴). Nothing goes inwards | `feature()` can't: it only raises along one direction, and a nostril opens downwards | two ways. For a drawn face, two soft ovals in the face ink, shown when the view comes from below. For a form, a small piece of its own under the tip (an oval funnel), sewn to the net |
| **Underside of the chin** (あごの裏). The net runs from the edge of the jaw straight to the neck in six rows | `piece()`, the rows after `J` (`[.05 … .80]`) | give these rows a path of their own: first back and level by about a third of the depth of the jaw, then down into the neck. Share the normal over the edge in the front third |
| **Edge of the jaw seen from the side** (横顔のあご下). It is a blade because upper and lower surface meet at one row | `plain()` for r near -1 and the same rows | round the last tenth: let `e` end with a slope instead of a corner, and put two rows more at r -.96 and -.985 |
| **Step at the height of the eyes.** In grey light a level line shows where the skull (r ≥ 0) ends and the face (r < 0) begins | `plain()`: both halves meet in place but not in slope | start the lower half with the slope of the upper one |
| **Angle between forehead and nose** stays near 170 degrees | `bridge` and `socket` in `feature()` are flat and wide | raise the glabella a little and narrow the dip at the root |
| **Iris smaller than about 1.7 times the mean** | the slider `eye.ir` ends at 60 | lower its end; this only matters for realistic faces |
| **Red of the lips.** Too low to be measured, the drawn line carries the mouth | `lip` in `feature()` | separate heights for upper and lower lip, a dip in the middle and two swellings below |

After a change: run the tests of `formula-character`, compare pictures of every example before and after, then run this skill again.
