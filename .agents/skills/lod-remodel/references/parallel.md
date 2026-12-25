# Working in parallel

A **unit** is one object with its three levels. Units never depend on each other, so any number of workers can take them in any order.

## Why it can't break

Every file has exactly one writer. Claims, heartbeats and result folders carry the unit's fingerprint, the attempt and the worker's name; a finished folder gets its receipt (`result.json`, with size and SHA-256 of every file) last. If two workers do take the same unit, for example because a shared folder shows files late, the cost is one unit done twice: `collect` picks one and says so. The fingerprint covers input, recipe, helpers, parameters, limits, Blender version and tool version, so a result can't be counted for something it wasn't made from.

## Three set-ups

| Where the workers are | How |
|---|---|
| **One container** | `units.mjs work --job JOB`. It starts several Blenders by itself, as many as cores and free memory allow |
| **Several sessions or agents that see one folder** | Put the job folder there. Each runs `units.mjs work --job JOB --settle-s 20`. The wait lets a slow shared folder show everybody's claims; 0 is enough on one disk |
| **Separate cloud sessions with nothing in common** | The coordinator gives each a fixed list: `units.mjs pack --job JOB --only a,b,c --out PACK`, sent with `artifact-exchange`. The pack's plan holds only these units, so the worker just runs `work` and sends back `results/`. Copy it into the job's `results/`; names of different workers can't collide |

Always use the same Officina commit everywhere. `work` stops if the tools differ from the plan's, and a unit if Blender does.

Agents inside one container share its cores and memory. Let **one** `work` process run the units there, and use the agents for writing recipes and looking at sheets.

## Splitting the work

- Aim for units of one to ten minutes. A lost container then costs little. Split a big object into parts that never touch the same faces, such as one building per unit.
- For separate sessions, balance the lists by near triangles and kind, not by number of units.
- Recipes: one author per file. Finish `shared` helpers before the split.

## Memory and speed

Blender's memory is the limit, not the cores. Measured: 0.4 to 1.2 GB for a unit; for a scene of 36 million triangles 3.6 GB to extract or apply and up to 10 GB to check it, so there was no room for a second Blender in a 15 GB container. So:

- `work` starts another unit only when `--unit-mb` (default 1500, raised when a unit used more) plus 1.5 GB is free. For large units, run one, read `peak_mb` in its `unit.json` and pass that.
- Never open the scene (extract, apply, check) while units are running.

## Stopping, losing a container, going on

- **Nothing to rescue.** Work in progress lives in the container's temporary folder and is copied in when done. Just start `work` again anywhere; finished units are skipped.
- A claim without a heartbeat for 20 minutes counts as lost and the unit is taken again. After a restart you can continue at once with the same `--worker NAME --resume`. Without `--resume`, a repeated name is treated as somebody else, since two containers may share a name by mistake.
- `work` ends with `left`: what is still open and why. `running` means that somebody else has it; anything else needs you.
- **`broken`** means the recipe or a tool stopped, or the unit took longer than `--timeout-min` (30); it isn't repeated by itself. Read `results/<unit>/.../broken.json`. After an outside cause such as a full disk, use `--retry-broken`. A crash of Blender itself (it happened about once in fifteen large runs) is retried once automatically.
- **`damaged`** in `collect`: a file isn't what the receipt says. On a slow shared folder wait a minute and collect again. If it stays, `collect --redo-damaged` gives those units back to the workers. Copying the whole result in again also works.
- In a separate session, send results back after every few units, not at the end. What isn't sent is gone with the container.
- Don't promise to keep working after your session ends. Report which units are done and which are open.

## Big files

Some transfer tools refuse files above a size (a Drive connector stopped at about 7.5 MB up and 10 MB down). `node $T/parts.mjs split FILE NEW_FOLDER --mb 7` makes pieces with a `RESTORE.json`; `parts.mjs join FOLDER NEW_FILE` checks each piece and the whole. Look at the real limit first; don't cut files that fit.

## A worker session

Give this to each session, filled in:

> Open Officina at commit `<sha>` and use the skill lod-remodel. You are a worker for job `<job-id>`. The job folder is `<shared folder, or the pack and how to fetch it>`. Do `<all open units | only: a, b, c>`. Blender `<version>`. Hand in `<in the job folder | by sending results/ to …>`. Don't change recipes, `plan.json` or limits, and don't open the scene.

Then, as the worker:

1. `bash $T/setup.sh <version the coordinator used>`
2. `node $T/units.mjs work --job JOB`, with `--settle-s 20` on a shared folder and `--only a,b,c` if you were given a list and not a pack
3. Open the `sheet.png` of every unit you made and compare the rows: outline, proportions, colour, floating or missing parts. A unit can pass and still look wrong.
4. Report: units passed, failed with the reason given, broken with the last log line, and what looked wrong on which sheet. Don't fix a recipe yourself: the coordinator changes it once, for everybody.
