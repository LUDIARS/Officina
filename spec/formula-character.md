# Characters as values

User request (2027-01-01): models that Officina reads are to be made light by formulas; height, style, eyes, face, nose, mouth, hair, its parts and gradient, clothes and the surface of every piece are to be adjustable; the outline is managed apart from the paint; a drawn face that corrects itself for the angle of view belongs to it. It holds the program, a page to adjust a character, tools to fit values to a sheet, and three made-up characters. It holds no project characters, sheets, names or links.

## Boundaries

- `formula-character` owns: the format of the file, the formulas for body, head, hair, clothes, glasses, flowers and ornaments, bones and weights, the drawn face and its correction, a plain picture of the result, and fitting values to outlines.
- It doesn't own: what counts as a reference (`model-reference`), sculpted meshes with painted textures (`character-modelling`), material maps (`sheet-materials`), shaders of an engine, and approvals.
- Files of a job are job data under ignored `work/`.

## Decisions

1. **The file holds values, the program holds the shape.** So a character weighs kilobytes, all of them share one program, and a better formula improves old characters.
2. **Plain JavaScript without dependencies,** because it has to run in a page, in Node and inside other tools, and because it can be read and translated.
3. **Reading never fails on values.** Unknown names are left out, numbers are moved into their range. Programs and files are of different ages.
4. **Clothes ask what lies below.** Each garment is a distance from the body plus ease, and stays outside the ones under it. A change of the body therefore never lets skin through by construction, not by repair.
5. **The drawn face is a distance field,** so it is sharp close up, and eyes and mouth are values like everything else.
6. **The correction for the angle is measured from the face itself,** from how far its surface turns away, not from a table for one head. Each of its parts has a strength and an amount by hand, and it can be switched off.
7. **Own parts are data.** What only one character has is a list of simple shapes with settings in its file. The program has no branch on a name, and the formulas in a file are calculated by a small reader, never run.
8. **Paint, outline and shadow are three things,** each with the whole and with parts of their own. A part that was touched keeps everything, because a person who set one jacket to realistic doesn't expect it to change with the rest.
9. **Young figures have height, build and shoulders, and nothing else.** A value for the chest exists only for plainly grown-up figures, is removed on reading everywhere else, and a test holds that.
10. **Bones have axes along the limbs,** with +X for bending, so that a clip made for one body fits another.

11. **A head and hair may be measured numbers.** The person compared and found jaw, hair and crown too far from the design. More formulas would have been needed for every new design, so the file may hold offsets from the formula head and guide lines of the locks, about ten kilobytes. It isn't a mesh: proportions, sliders, colours, bones and weights work on it as before, and a damaged block falls back to the formula.
12. **Skirts have bones and hair and skirts can be switched.** Both swing with strength, weight and damping of their own, or not at all. Without swing a skirt still follows the legs.

13. **The tuner is an export, not a second source.** It is made as a page elsewhere; `tuner/tools/export.mjs` takes over only files named in its list, stops at a file nobody has looked at and at a text that no longer matches, and writes nothing then. It lies in this skill because it uses `scripts/formkit` and `example/` as they are, without a copy.
14. **What must not be public is searched for, and never named here.** `tuner/tools/names.json` holds only the length and salted hashes of the words; the test reads contents, file names and pictures. A hash of a short word can be guessed, so the list hides words from a reader, not from somebody determined.
15. **The cloth of the cel paint is written here** (`tuner/cel.js`) and isn't taken over from the page. Patterns of cloth, socks and shoes therefore differ a little from it.

## Acceptance

- `tests/formula-character.test.mjs`: every example and every choice gives sound pieces; files survive being read, shortened and turned into text; young figures have no value they must not have; a change makes only its own pieces again; parts with a setting of their own don't follow the whole; own parts can't run anything; the correction leaves the front alone and does nothing when switched off; the page needs no other file.
- `tests/model-tuner.test.mjs`: nothing private in the tuner, its modules are all there with one formkit, three characters fit their parts and sheets, settings survive as text, the export stops where it should, the server shows nothing outside the skill.
- Pictures of every example beside its sheet, and the overlap of the outlines, recorded in `docs/validation.md`.
- A pass doesn't establish that a character is likeable or recognised.

Rollback: remove the skill folder, its pointer, test, domain and registration, the lines in `README.md` and `spec/design.md`, and set the package check back to nine skills.
