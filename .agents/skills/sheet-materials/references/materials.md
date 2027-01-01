# Materials

What gives a material away in a drawing, and what it becomes. The number of certain signs decides `sure`: two or more that agree .8, one .6, only colour or habit .4.

| Name | In the drawing | Mixed up with | Surface |
|---|---|---|---|
| `skin` | skin colour next to face or hands, blush without an outline | tights (a hem line somewhere) | fine pores, hardly visible |
| `hair` | lines from root to tip, tips that end in points, a band of light across | fur collar (short tips all around) | strands along the lock |
| `wool` | thick, few and wide folds, stands away from the body, round edges | felt, coat leather (shine) | felted fibres |
| `cotton` | many thin folds where it is gathered, sharp pressed edges | linen | plain weave |
| `linen` | like cotton, angular creases | cotton | coarse uneven weave |
| `serge` | suits, uniforms: thin and stiff, pressed creases, dull | wool (thicker), cotton | fine slanting ribs |
| `denim` | blue, double seams, stiff | cotton | twill |
| `knit` | rolls and bulges, ribbed edges, clings to limbs, stripes, fringe | wool | rows of stitches |
| `fleece` | the outline is round or jagged and thicker than what it edges | knit, folded cotton | short fur |
| `silk` | long flowing folds, falls straight down, wavy hem, bands of light | cotton, synthetic lining | satin, light across the thread |
| `leather` | brown or black without small folds, thick edge, creases only at joints | rubber, wood | grain with creases |
| `suede` | leather shapes with no shine | felt | short nap |
| `patent` | one dark colour with hard, white lights | rubber, metal | smooth and glossy |
| `rubber` | soles, tyres, seals: thick, nearly black, notched | leather | dull, fine grain |
| `brass` | small, hard outline, gold, where something is fastened | gold thread (follows the cloth's folds) | brushed, warm metal |
| `iron` | grey or blue-grey, edges with a light line | stone, grey cloth | brushed, cool metal |
| `wood` | lines along the length, joints at right angles | leather, brown paint | grain and rings |
| `stone` | uneven blocks, chipped edges | plaster, concrete | speckles and pits |
| `plaster` | large quiet faces, soft corners | paper, paint | fine roughness |
| `paper` | thin, sharp folds, white edges | cloth | fibres, flat |
| `paint` | even colour, hard edges, one light | patent, enamel | smooth |
| `plastic` | glasses' frames, toys, casings: even colour, rounded edges, one soft light | paint, metal | smooth |
| `lens` | see-through, a reflection in one corner | water | none; transparency is set in the model |
| `eye` | iris, white of the eye | | wet, no texture |
| `ink` | lashes, brows, drawn lines | | none |
| `glow` | lamps, screens, magic | | none |

`scripts/surfaces.py` computes them; the scale is in metres, so a weave has the same threads on a cuff and on a coat.

## Questions that settle most doubts

- Does it hang from something or stand by itself?
- How thick is it where it ends?
- What happens where it bends: many small folds, one wide one, or none?
- How is it fastened, and does the fastening look sewn, riveted or cast?
- Does light lie on it as a spot, as a band or not at all?
