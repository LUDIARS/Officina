# Materials of a three-view sheet

User request (2027-01-01): analyse the materials of a three-view sheet, map every part of it to the skill that makes it, put procedural textures on it, down to small parts, and keep that as a skill. It holds the method, the tools, and the maps of the two made-up characters of `character-modelling`. It holds no project sheets, maps, names or links.

## Boundaries

- `sheet-materials` owns: splitting a drawing into parts, the format of the map, the pictures of it, the computed surfaces, and baking them into a drawing and a `.glb`.
- It doesn't own: what counts as a reference (`model-reference`), forms, UVs and the colour texture (`character-modelling` or whoever makes the model), painting by hand, shaders, and approvals.
- Sheets, maps and results are job data under ignored `work/`.

## Decisions

1. **A skill of its own,** because buildings and props have sheets too, and because the map is useful without any model.
2. **The tool splits, the reader decides.** Colour finds parts reliably; no rule finds wool. So the material is written by whoever looks at the sheet, with a reason and a certainty, and the program only keeps the books.
3. **One file for analysis, assignment and texture.** What a person agreed to is what gets baked. The format is fixed: entries with name, pieces or areas, material, why, sure, form.
4. **The step is a link that is checked.** `form` names a skill and a heading in its text; a renamed heading fails the check instead of misleading.
5. **Uncertain is a state.** Under 60 % an entry is a question. What no view shows is written as `unseen`.
6. **Small parts are areas,** drawn by hand on top of the pieces, because in flat colours a clasp or a seam is a few pixels. Every part is written onto the sheet, and again on pages that can be read on a phone.
7. **Surfaces are functions of places in metres,** without pictures. True size, no seams from tiling, no licences, the same result every time.
8. **The drawn colour wins.** Tone is taken around the mean of each part and the mean is restored; a shift of more than 1.5 in CIE Lab is an error.
9. **Where several materials share a part of the model,** the colour of the texel decides, then the place on the sheet it faces.
10. **Only textures change in the `.glb`.** All other data is copied as it is, so rig, expressions and clips can't suffer.
11. **Computed texture comes before painting by hand** where the two methods disagree, as the user asked; painted folds and shade stay below it.

## Acceptance

- `tests/sheet-materials.test.mjs`: the example maps are complete and every step they name exists (without Python). With numpy, scipy and Pillow: a small hut is split the same way plain, shaded, and with rules and lettering around it; each deliberate fault of a map is named; a tiny model gets three textures while its geometry stays the same bytes. Those cases are skipped where the libraries are missing.
- `example/try.sh`, after `character-modelling/example/try.sh`: both sheets to maps, pictures, textured sheets and textured `.glb`. Run by hand, recorded in `docs/validation.md`.
- A pass doesn't establish that a material was read correctly, nor how the textures look in an engine.

Rollback: remove the skill folder, its pointer, tests, domain and registration, the two steps in `character-modelling/SKILL.md` that call it, and set the package check back to eight skills.
