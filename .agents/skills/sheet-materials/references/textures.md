# Surfaces

`scripts/surfaces.py` computes every surface from places in metres. There is no picture behind it, so nothing repeats, nothing has a licence, and a thread is as thick on the cuff as on the coat.

## What goes where

| Result | Into | |
|---|---|---|
| tone | the colour texture | makes the drawn colour lighter and darker around its mean. The mean stays |
| height | normal map | relief of threads, grain, strands, in true millimetres |
| rough, metal | roughness and metal map | green and blue, as glTF wants it; red is 1 |

The file grows to 10 to 13 MB with `--size 4096`. `--size 2048` is enough for a character that is never seen close, `--format png` avoids JPEG, `--keep FOLDER` writes the three pictures for other programs.

## Which entry a texel belongs to

`model` in an entry names parts of the model. When several entries name the same part, as coat, hem and button band do, the colour of the texel decides, and between equal colours the place on the sheet: front, side or back, whichever the surface faces. So small differences in colour between two materials of one part are worth having. Without `parts.npz` the names are `object/material` of the `.glb`; write for instance `"model": ["Body/coat"]` or `"*/coat"`.

## Direction

Threads and strands run down the body for hair, weaves, knits and satin, and along the longer side for everything else. On the drawing one connected area has one direction: a frame of upright and lying bars needs an entry for each (`box` areas with `within`). Where the direction is wrong, `"surface": {"along": "across"}`, `"long"` or `"down"`. Patterns are carried across the cuts of the UVs; a strand that crosses a cut goes on behind it.

## Numbers worth changing

| | |
|---|---|
| `weave` | `thread` distance of threads, 0.0016; `twill` 2 or 3 for slanting ribs |
| `knit` | `stitch` 0.005 for a scarf, 0.003 for socks; `depth` |
| `hair` | `strand` 0.0011; `tone` up to .3 for streaky hair |
| `leather` | `grain` 0.0024 for boots, 0.0015 for a glove; `worn` 0 to 1 for lighter used places |
| `fur` | `hair` 0.003, `depth` |
| `metal` | `tone`, `rough` |
| `wood` | `ring` 0.006 |
| all | `tone` light and dark, `depth` relief in metres, `rough` |

## When it looks wrong

| What you see | Why | Cure |
|---|---|---|
| "enlarged 3x" in the list | the true pattern is smaller than four texels | larger `--size`, more texture space for that part, or accept it |
| Stripes run around instead of down | the chart lies the other way | `along` |
| A material bleeds over its border | two entries of one part have nearly the same colour | add `colours` to both entries, or make the border its own part of the model |
| Skin looks ill | too strong | leave skin as it is; it is nearly nothing on purpose |
| Everything looks busy from afar | too much contrast for the style | `--strength 0.5`; flat cel looks want .3 or none |
| Gold looks black | metal without surroundings to reflect | give the scene an environment, or `"surface": {"kind": "polished"}` |
| A line across hair or sleeves | light and dark of the colour texture itself end at the cut | repair it in the colour texture; patterns only go on over it |

## Another surface

Write a function in `surfaces.py` with `(q, P, px, ...)` that returns height, tone, rough, metal and `grown`, and add it to `KINDS` and a material to `MATERIALS`. `q` is the place on the unrolled part with the thread running along the second number, `P` the place in space for everything without direction. Nothing may be smaller than four pixels: use `seen`.
