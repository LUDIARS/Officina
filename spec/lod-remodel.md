# Near, medium and far remodelling in parallel

User request (2026-12-25): turn the remodelling method worked out on a large city scene into a skill, and make it usable by cloud environments working in parallel. The skill holds the method and generic tools. It holds no project models, designs, names or links.

## Boundaries

- `lod-remodel` owns: the job file and plan, unit claims and receipts, the shape kit, measuring, per-unit export and pictures, joining, and applying to a copy of the scene.
- It doesn't own: the brief, approvals and review rounds (`production-workflow`), references (`model-reference`), criticism (`adversarial-review`) or transfer (`artifact-exchange`).
- Recipes, scenes and results are job data under ignored `work/`.

## Decisions

1. **One writer per file.** A shared folder in a cloud can show files late and let the last write win silently, so locks can't be trusted. Claims, heartbeats and results carry fingerprint, attempt and worker; a deterministic rank settles simultaneous claims. Worst case: one unit made twice, never a damaged one.
2. **Receipt last.** `result.json` lists size and SHA-256 of every file and is written after them. Collecting compares all of them. Pictures are the exception: some folders add metadata to them, so a difference is noted instead of refused.
3. **Fingerprint instead of revision.** Input, recipe, helpers, parameters, limits, view, distances, Blender version and tool version make up a unit's fingerprint. A new revision redoes only what changed. Text line endings of the tools don't count, so Windows and Linux checkouts agree.
4. **Units are in real metres**, with the original's place and direction but its scale applied, so limits and distances mean what they say.
5. **Nothing disappears.** Whatever is under an original but isn't its shape (lights, texts, curves, cameras) stays in the scene. Nested targets are refused.
6. **Units carry their own input.** Extraction writes one small file per original, which also proves later that the scene still has the shape that was remodelled.
7. **One GLB per level**, because importers were seen to read only the first scene of a file.
8. **No default limits.** Limits belong to the job (design acceptance 6). Unset ones are reported as not checked. Only defects that are always wrong fail by default.
9. **Samples lead, in words before numbers.** Later models follow finished samples. `references/from-samples.md` holds the instruction, `templates/refit-order.md` and `templates/refit-ledger.tsv` the forms. Real samples, names and destinations stay in the job.
10. **Foreign levels are ordinary units.** Another team's three `.glb` files enter through `files` and the recipe `given.py`, so they meet the same checks, receipts and scene step instead of a second path. Movement, pictures and node set-ups of materials don't come along; the instruction says so.
11. **Coordinator in Node, modelling in Python.** Node is already required here and the tests run without Blender. Blender comes from PyPI as `bpy`, because hosted containers may refuse the Blender download site.

## Acceptance

- `tests/lod-remodel.test.mjs`, without Blender: division of units between workers, simultaneous claims, lost workers, late folders, broken and failed units, stops, timeouts, damaged results, revisions, packed subsets, tool and Blender mismatch, split files.
- `example/try.sh` and `example/check_tools.py`, with Blender: the whole path on a made-up scene with two workers at once, and proof that the checks notice deliberate defects and an edited scene. Run by hand in a cloud container and recorded in `docs/validation.md`; not registered with Augur, since the reviewing machine may not have the 1.3 GB environment.
- A pass doesn't establish visual quality, engine compatibility or human acceptance.

Rollback: remove the skill folder, its pointer, tests, domain and registration, and set the package check back to five skills.
