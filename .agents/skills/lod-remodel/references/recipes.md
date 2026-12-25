# Writing a recipe

A recipe is one Python file for one kind of object. It is run three times, once per level, and must give the same result every time: no clock, no unseeded random numbers (`params["seed"]` is fixed per unit), no files other than its input and those the job lists under the unit's `files`.

```python
from lodkit.kit import Kit

MATERIALS = {'brass': dict(rgb=(.6, .45, .2), rough=.3, metal=1)}   # only materials the original doesn't have; also glow=<strength>, glow_rgb=(r, g, b), alpha=<1 for see-through

def build(source, level, params):          # level: 'near', 'medium' or 'far'
    k = Kit(level)
    k.box((-.4, -.3, 0), (.8, .6, 1.1), 'paint', bevel=.008)
    if not k.far:
        k.tube([(-.3, -.32, .9), (.3, -.32, .9)], .012, 16, 'brass', least=5)
    return k.mesh()
```

- **Space:** metres, Z up, front towards -Y, with the original's own origin and direction. A scale on the original is already applied, so sizes are real; a mirrored original is mirrored left to right, with up and front unchanged. `source.mesh` is the original (`v`, `loops`, `sizes`, `mat`, `mats`, `bounds()`), `source.meta` its name and place. It is `None` for a unit without a target.
- **Material names are the link to the scene.** Use the original's names wherever the material stays. The scene's own material, with its pictures and nodes, then takes over when the parts are put back. The small preview shows plain colours only.
- Give the near number of divisions; the kit lowers it per level and `least` keeps the shape recognisable. Bevels exist at near only.
- Faces without a material are called `no material`.
- `source.mesh` may be returned as a level: as far when today's model is good enough from a distance, or as near when the job is to cut triangles.

## The kit

`mat` is a material name, `at` an optional placement. Every shape is closed.

| Call | Makes |
|---|---|
| `k.box(low, size, mat, bevel=0)` | Box from its lowest corner |
| `k.lathe([(radius, height), ...], divisions, mat, least=6)` | Revolved about Z, bottom to top; radius 0 at an end makes a tip |
| `k.tube(points, radius, divisions, mat, least=3)` | Round bar along a 3D path; one radius or one per point |
| `k.sweep([(x, y), ...], [(outward, height), ...], mat)` | Closed profile pushed along a flat path, corners mitred; outward is to the right of travel |
| `k.loft(rings, mat, caps=(True, True))` | Joins closed rings of equal point count |
| `k.sheet(points[nu][nv], thickness, mat)` | Surface with half the thickness to each side |
| `k.add(points, [faces], mat, smooth=False)` | Raw triangles and quads, counter-clockwise from outside |
| `at=k.move(x, y, z, turn, scale)` | Placement; join several with `@`, the outer one first |
| `at=k.front(x, y, z)` | For round things on the front, such as bolts, locks and knobs: what `lathe` builds upwards points towards -Y |

`lathe`, `tube`, `loft` and `sheet` are shaded smooth; pass `smooth=False` to `lathe`, `loft` and `sheet` for hard edges.

`example/recipes/` has one of each: `post.py` (variants through parameters), `bench.py` (parts merge at far), `house.py` (reads positions from the original and cuts real openings), `given.py` (takes in levels made elsewhere, see [from-samples.md](from-samples.md)).

Helpers named under `shared` can be imported by their file name (`from doors import door`), also from subfolders; each needs a name of its own. Nothing else beside the recipe can be imported. A copy of everything used is kept with the result in `made_from/`.

## What makes the levels agree

1. Define positions once, outside any `if level`. Levels differ in divisions and in which small parts exist, not in where things are.
2. Leave a part out when it is smaller than a pixel at the switch distance: size in metres x 935 / distance.
3. At far, merge what reads as one thing (slats into a board, goods into a block) and **keep its average colour**. A colour jump is seen before a shape change.
4. Real depth is what makes near look better: reveals, recesses, overlaps, thickness. More divisions on a flat face change nothing.

## Traps that cost time before

- **Corners on edges.** When a wall is cut around openings, cut the whole wall on one grid; otherwise a corner of one piece rests on the middle of another's edge. `house.py` shows how.
- **Two faces in one place** flicker, also where the top of one part is level with the next. Put details at least 2 mm in front of the wall, and remove the painted version when a real opening replaces it. The original may have this fault too; don't copy it.
- **Parts pointing the wrong way.** A bolt turned inwards sits inside the body: it passes, costs triangles and nobody sees it. Read `look_at`.
- **Things hidden behind the surface** still count and can push a real part aside. Look at what is behind an opening before cutting it.
- **Mirrored output.** Swapping two axes without a sign mirrors the model; it looks fine from the side. Don't write your own exporter; the unit's files are compared with the built mesh after reopening.
- **Raw faces** in `add` go counter-clockwise seen from outside. The kit turns closed parts outward by itself but can't know for open ones. Use triangles and quads only.
- Set `front_deg` if the sheet shows the wrong side as front.
