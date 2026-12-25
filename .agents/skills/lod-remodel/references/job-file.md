# job.json

Written by the coordinator; `units.mjs plan` checks it and turns it into `plan.json`, which workers read. Copy `example/job.json`.

| Field | Meaning |
|---|---|
| `job_id` | Letters, digits, `-`, `_`, `.` |
| `revision` | Whole number. Raise it for every change after the first plan |
| `blender` | Version all workers use, such as `"4.3"`; not older than the one that saved the scene |
| `view` | `height_px` and `fov_deg` (vertical) of the screen the models are for; `elevation_deg` of the camera when switching (4 = a person on the street); `front_deg` if the front is not -Y |
| `switch_m` | `[near to medium, medium to far]` in metres. `null` in either place: worked out as the distance at which the largest visible difference is one pixel. If medium then turns out no better than far, the unit fails and says so. A unit may have its own `switch_m` |
| `accept` | The limits below. Leave one out only if nobody asked for it; it is then reported as not checked |
| `recipe` | Recipe for units that don't name their own |
| `shared` | Helper modules that recipes import. A change to one redoes every unit |
| `units[]` | `id`; `target` = exact object name in the scene (leave out for a model made from nothing). Its children belong to it, so they can't be units of their own; `recipe`; `params` = anything the recipe reads; `files` = data only this unit needs, such as levels made elsewhere. The recipe finds their paths in `params["files"]`, and a changed file redoes only this unit; `accept` = limits that differ for this unit, `null` for one that makes no sense here. They replace the job's one by one |

`accept`:

| Limit | Checks |
|---|---|
| `max_tris` | `{near, medium, far}` triangles per unit; the number itself is still allowed |
| `max_doubled_surface` | Share of the visible surface that has another face in the same place, looking the same way. Such spots flicker. 0.001 = none worth mentioning |
| `max_changed_pixels` | `{"near-medium", "medium-far"}`: share of the object's pixels that change visibly at the switch distance, at real screen size, mean of three directions. The worst direction is in `unit.json` |
| `max_t_junctions`, `max_hairline_gaps` | Corners resting on the middle of an edge; gaps of 0.2 to 3 mm between loose edges. Both show as flickering dots. 0 is reachable with recipes from the kit; `source.mesh` used as a level brings the original's own faults, so read `levels.source` in `unit.json` before setting the limit |
| `max_box_change_between_levels_m` | Outer size of medium and far against near |
| `max_box_change_from_source_m` | Outer size of near against the original |

## Choosing numbers

They belong to the job, so settle them with the person. What earlier jobs reached, as a starting point:

- **Far decides the cost of a full view.** A car-sized object read well at under 300 triangles from about 40 m, after 4,800 had turned out to be more than anybody could see. Show far at real pixel size early.
- **Near:** 30,000 to 45,000 for a car, 30,000 to 400,000 for a storefront with goods, 1,000 to 5,000 for street furniture. Medium: about a seventh to a quarter of near.
- **Picture change:** near to medium 3 to 6 % (up to 11 %), medium to far 5 to 14 %. When far kept the old model's shape and colours and only near and medium were new, 45 to 70 % of the pixels changed at 140 m. Building far from the same definition brought that to 5 %. If the person wants to keep today's model as far, show them this change first.
- **Distances:** cars 19 to 23 m and 39 to 52 m from the one-pixel rule; buildings and shops 30 m and 140 m. One pixel at 1080 lines and 60 degrees is 1/935 of the distance: 3 cm at 28 m.
- Engines need two distances per switch, so that an object at the limit doesn't flip every frame. `lod_switch_m` in each `.blend` and `switch_m` in `unit.json` give them, 5 % apart either way.
