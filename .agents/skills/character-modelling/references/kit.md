# The kit at a glance

Import from `charkit.<module>`; `build.py` puts it on the path. All lengths are metres, all angles degrees unless a line says otherwise. Every function has more in its docstring.

A recipe is a Python file with `make()`. It returns an object with `parts` (list of `Part`), `rig`, `expressions` (names in the order the file should have) and `materials` (`{name: seen from both sides?}`). `example/courier.py` has a coat, shorts, boots and short hair; `example/stargazer.py` has bare arms sewn to hands, a dress with skirt bones, a cape and long hair.

| `mesh` | |
|---|---|
| `Net()` | collects one connected surface. `.add(points, attr)` returns ids in the shape of the points; `attr` holds up to three numbers per vertex for the painter |
| `.skin(ids, wrap=True, skip=())` | quads between rows of ids, with its chart. `.cap(loop, point=None)` closes a loop |
| `window(ids, r0, r1, c0, c1)` | the rim of a rectangular hole and the cells to skip. It has 2 × (rows + columns) vertices |
| `spread(n, F, known, values)` | values for all vertices, evenly between the known ones |
| `curve(table)`, `resample(points, n)`, `step(a, b, x)`, `bump(x, width)` | smooth function from measured points; equal steps along a path; soft edge; soft spot |
| `Part(name, net, material, group, weights, paint, keys, levels=1, sharp=(), density=1, proxy=None)` | a finished piece. Parts of one `group` become one mesh. `weights`: bone name, `{bone: array}`, or a function of the positions. `.mirrored(name)` makes the other side, bones and expressions included |

| `body` | |
|---|---|
| `ring(cx, cy, z, half, front, back, n, power=2)` | level ring; vertex 0 is in front, counting to the character's left |
| `around(centres, radii, n, up, depth=None)` | rings across a path |
| `extend(net, loop, centres, radii, axis0, even=3, depth, marks)` | goes on from a loop. Returns the rows, the loop first |
| `split_legs(net, last, drop, depth_points)` | two leg openings from the lowest ring |
| `hand(net, wrist, forward, down, size, curl, fan, palm, lengths)` | **left** hand; its first ring has 18 vertices. Returns joints and rows. Then `hand_weights(V, A, joints, (elbow, wrist))` |

| `head` | |
|---|---|
| `Head(**numbers)`, `scaled(size, eye_z, face, **change)`, `FACES` | see [shape.md](shape.md#head) |
| `.build()`, then `.expressions()` | the net, and `{name: movement of every vertex}` |
| `.eyeballs()`, `.lash(moves)`, `.brow()`, `.teeth()`, `.tongue()`, `.ear()` | left eye, brow and ear; mirror the parts. `lash`, `brow` and `teeth` return their net and their movements |
| `.at(x, z, lift)` | a point on the face seen from the front, for freckles, glasses, a scar |
| `Head.BROWS`, `Head.TEETH`, `MOUTHS` | numbers of the expressions. Set them on your head object to change them |

| `hair` | |
|---|---|
| `Guide(head, puff, hang, flare, back, front, part)` | the surface hair lies on; `back` and `front` lead long hair over shoulders and breast |
| `lock(guide, path, width, thick, rows, hollow, mark, blunt)` | one lock and its centre line. With `blunt=True` pass `sharp=rim(net)` to the part |
| `cap(guide, edge)` | undercoat |

| `rig` | |
|---|---|
| `Rig().add(name, parent, head, tail, mirror)`, `.chain(names, parent, points, mirror)` | bones |
| `along`, `take(V, W)`, `ride(part, point)`, `share`, `mix`, `limit` | weights, see [rig.md](rig.md#weights) |

| `atlas` | |
|---|---|
| `rgb('RRGGBB')`, `blend(a, b, t)` | colours as seen on the screen |
