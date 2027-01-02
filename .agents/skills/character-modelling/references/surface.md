# UVs, texture and look

## UVs

Nets get their charts while they are built: `skin` unrolls every grid in metres, so all parts have the same texel density and nothing is stretched. `atlas.pack` puts all charts into one square texture with 6 texels between them. What you decide:

- **Density.** 1 is the same for everything. Give the face 2, the eyes 2, the iris 6: that is where the camera goes. At 2048 pixels the first example has 953 texels per metre, about 1 mm each, and 0.5 mm in the face.
- **Seams** lie at the back of the head, at the back of sleeves and legs. Patterns that must cross a seam are painted by place, see below, so they fit.
- **Mirrored parts** have their own charts, so left and right can differ. To save space give a mirrored part the same `uv` after packing; text and one-sided patterns then appear mirrored.

One texture and few materials: each material is a draw call per mesh. The examples need 10 and 11 materials.

## Painting

`paint(P, A, N)` of a part gets for every texel its **place in metres** `P`, the three numbers `A` that the net gave it (for hair: along, across, mark) and the normal `N`, and returns a colour. So a trim is "z between .6445 and .6595", exact at any resolution and across seams. Use `step(a, b, x)` for edges: a width of 1 mm gives a clean line, more gives a blend. Don't put angles into `A`: they jump from 360 to 0 at the seam and draw a stripe. Compute them from `P`.

Put into the texture what does not depend on light: seams, trims, pockets, blush, the red of knees and finger tips, the lighter tips of the hair, a darker tone under the chin and inside clothes. Keep light with a direction out of it, or two suns shine on the character.

**Soft shade from all sides** is not light with a direction: places that are covered are darker in any light. `build.py` bakes how covered each place is (ambient occlusion) and mixes it in as a colour: skin turns redder, hair and cloth cooler, never grey. Without it parts look glued on. Eyes, brows and lashes get none, since they move over the skin; `Part(..., ambient=.5)` weakens it, `--flat` leaves it out to compare.

**Paint in two sizes**: large and soft first (under the chin, side of the face, inside of the arm, lower half of a skirt), then few small and crisp marks (folds, seams, strands). Hair, eyes and mouth have an order of their own, [below](#hair-eyes-and-mouth-in-layers). `sided(paint)` lets a mirrored part have marks on one side only.

### Hair, eyes and mouth in layers

These three are what one looks at, and one even tone or one even line makes them look printed. The kit has the layers; the numbers are yours.

- **Hair: `hair.layered`.** Ground and lighter tips; soft patches of two neighbour colours, one redder, one greener, longer than wide; dark valleys between the strands; then lines in three sizes inside each other, tress, bundle, hair. No line runs the whole way, none is as strong as its neighbour, and near the whorl and the tip the fine ones fade, since they would run together. Last the light, as short strokes of uneven length and height on the backs of the strands, never one smooth blob per strand. Choose the two colours about as bright as the base: lighter ones look like dyed streaks. The finest lines need two texels each, so at a low density give two sizes only (`bundles=(3, 7)`). `hair.colour` is the plain painter from before, for figures that stay small in the picture.
- **Iris: `head.wet_eye`** over your painted iris and under the small bright lights: the sky in the upper half, cut off by a bow, light that gathers under the pupil, a thin lit rim at the bottom. It is meant to be quiet: if somebody points at it, halve it.
- **Mouth: `head.soft_mouth`.** The line is strong in the middle and thins out, both lips get a breath of colour, the lower one wider, with a small broken light. A line of one thickness from corner to corner is the first thing that makes a face look like a doll's.

Paint must not move the form. `versus.py` prints how much of the outline changed, and after a round of painting it has to say 0.

What goes wrong:

- **Colours too saturated and too even.** Skin needs a second, redder tone at cheeks, knees, elbows and finger tips. Darker tones shift in hue (skin to red, teal to blue), not only in brightness.
- **Highlights on hair as a regular zigzag.** Give every lock a number of its own (`mark`, below .5) and let height, size and strength follow it. On straight hair use many thin strands of uneven height.
- **Plastic look.** Nothing but flat colour and shade. What cloth, leather and hair are made of comes from `sheet-materials`, over this painting, not instead of it.
- **Painted lines thinner than 2 texels** break up. Raise the density or make them a mesh like the lashes.
- **A picture made by an image tool as texture** can work for patterns on cloth. Not tried here.

## The look belongs to the engine

A `.glb` carries colour, not cel shading. `pictures.py` shows two-tone light with outlines only to judge the shape. For the target write down: how many tones, where the edge lies, tint of the shadow, outline yes or no and its width, and who builds the shader.

Three things in the model help every cel shader, and the kit does them:

- **Normals of hair and face borrowed from a simple form** (`proxy=(form, share)`), so the shadow edge is one calm line. Hair .7 to .9, face .8, neck and ears little.
- **Eyes, brows and lashes as separate materials**, so they can be drawn unlit or through the fringe.
- **Outlines by a hull** that is pushed along the normals need closed parts without flat double sides: lashes and brows are left out of the hull.

Check normals in clay light as well: shading hides dents.
