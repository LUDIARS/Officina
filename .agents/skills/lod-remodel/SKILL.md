---
name: lod-remodel
description: Rebuild existing 3D models as near, medium and far versions from one definition, measure and compare the versions, and put them back into the scene as a new file, with the work split so that several cloud sessions, agents or processes can do units at the same time. Use for LOD remodelling, adding close-up detail, or cutting triangles for a set of models or a whole Blender scene, also when one worker is asked to take a share of such a job, when more models are to follow samples that are already finished, or when levels made by another team are to be checked and put in. Not for single new models without levels or for texture work.
---

# Near, medium and far remodelling

One definition per kind of object produces three levels. The levels share their key points, so the change at the switch distance stays small, and every unit can be made, checked and redone without the others.

Run every command from the repository root, after setting these two. Links and `example/`, `scripts/`, `references/` are inside this skill's folder, `.agents/skills/lod-remodel`. `JOB` is the job folder.

```bash
T=.agents/skills/lod-remodel/scripts; PY="${LOD_VENV:-work/lod-venv}/bin/python -I"
```

**Were you only asked to take a share of a job that is already planned?** Run `setup.sh`, read "A worker session" in [references/parallel.md](references/parallel.md) and do only that.

**Are there finished samples to follow, or another team that makes part of the models?** Read [references/from-samples.md](references/from-samples.md) first; it says what the samples settle, how the work is divided and how foreign levels come in.

## Who does what

- **Coordinator (one):** the brief, `job.json`, extraction, the plan, collecting, joining, applying, the report. Nobody else edits `job.json`, `plan.json` or `outputs/`.
- **Workers (any number):** claim units, run them, look at the pictures, hand in. A worker writes only files that carry its own name.
- **Critic (separate session or agent):** inspects the result as `adversarial-review` says.

`production-workflow` still governs the brief, approvals, review rounds and delivery; `model-reference` the reference images; `artifact-exchange` every transfer. This skill adds only what is special to levels and to working in parallel. The job folder is `work/<job-id>/lod/` or a folder that all workers share. It is never committed.

## Steps

1. **Prepare the tools.** `bash $T/setup.sh` installs Blender as a Python module from PyPI (about 1.3 GB; no Blender download, GPU or display needed). The default is Blender 4.3.0. When the scene was saved by a newer one, pass that version, for example `setup.sh 4.5`, and name it under `blender` in `job.json`; everybody uses the same. Linux only; other systems are untested. If a source is refused, report that; don't look for a mirror.
2. **Settle the targets with the person** and write them in the brief and in `job.json`, starting from `example/job.json`: which objects, what each level is for, triangle limits, switch distances, how much of the picture may change. [references/job-file.md](references/job-file.md) explains every field and gives values that worked before. Ask above all: does today's model become the **far** level (add detail), or the **near** level (cut triangles)?
3. **Take the originals out of the scene:** `$PY $T/extract_units.py --scene S.blend --list` shows names, sizes, material names and the cameras. With `--job JOB --pictures` it writes `inputs/<unit>.npz` and a picture per unit. Read its notes. Workers don't need the scene.
4. **Write one recipe per kind of object**, not per object: `build(source, level, params)` in `JOB/recipes/`. See [references/recipes.md](references/recipes.md). Different kinds may be written in parallel, one author per file; helper modules used by several recipes are finished first and listed under `shared`.
5. **Pilot.** Plan everything, run one unit of each kind (`work --only a,b`), open every `sheet.png` (its path is printed), and show the person near, medium and far beside the original. Scale up after their yes. A changed recipe needs a higher `revision`; finished units that it doesn't touch are kept.
6. **Run the rest in parallel:**
   ```bash
   node $T/units.mjs plan --job JOB
   node $T/units.mjs work --job JOB            # in as many places as you like; see references/parallel.md
   node $T/units.mjs status --job JOB
   ```
7. **Collect and join.** `node $T/units.mjs collect --job JOB` compares every file with its receipt and picks one result per unit; it fails while a unit is missing. `outputs/collected-r<revision>.json` says which results count; folders of earlier revisions stay beside them. Then `$PY $T/join_units.py --job JOB`.
8. **Put it into the scene as a new file** and check it, one Blender at a time. See [references/scene.md](references/scene.md).
   ```bash
   $PY $T/apply_scene.py --scene S.blend --job JOB --out S-r1.blend
   $PY $T/check_scene.py --before S.blend --after S-r1.blend --job JOB --cameras "one camera;another"
   ```
9. **Review and report.** Open the pictures that `check_scene.py` lists, close-ups included. Give the critic the plan, the sheets, these pictures and the check files. Report, per level, triangles before and after; the switch distances; the largest picture change; what was **not** replaced and why; and what was not tested, such as the target engine or a real GPU.

## What "pass" means

`unit.json` has the verdict. Always required: finite points, no zero-area triangles, no closed part facing inward, counts that fall from near to far, a known colour for every material, and a saved `.blend` and `.glb` that open again with the same triangles per material, in the same places, facing the same way (this also catches mirroring). Your limits in `accept` come on top. Limits you left out are listed under `not_checked`: say so in the report. `look_at` names things that are usually mistakes: parts nobody can see, such as bolts that point into the body, and faces lying in one another.

**A pass is not a look.** The numbers don't see an ugly shape, a wrong proportion, a missing or a floating part, or a detail that visibly blinks out at far. Whoever runs a unit opens its `sheet.png` before calling it finished.

## Don't

- Don't let two units, agents or sessions write the same file, and don't edit another worker's results.
- Don't overwrite the scene or the extracted inputs, and don't use `--force` on an object you haven't looked at.
- Don't raise a limit to turn a fail into a pass. `collect --accept "unit=reason"` records an exception, after the person agreed to it.
- Don't repeat a unit that stopped with a recipe error; read `broken.json`, fix the recipe, raise the revision.

To see the whole method run on a made-up street, about two minutes each:

```bash
bash .agents/skills/lod-remodel/example/try.sh work/try
$PY .agents/skills/lod-remodel/example/check_tools.py work/try     # breaks things on purpose; the checks must notice
```
