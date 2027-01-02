# Parts checked by anatomy and numbers

User request (2027-01-02): turn the adjustment of parts by anatomy and statistics into a skill. It had been done by hand for faces that looked wrong while nobody could say why. This skill holds the measures, the table of people, the rules of form and the tool that measures, compares, changes a copy and measures again.

## Boundaries

- `anatomy-fit` owns: landmarks and measures of a character, the table with its sources, the bands of the styles, the relations between parts, the search for changes, the looking list, and plain pictures for looking.
- It doesn't own: the formulas of a character and their settings (`formula-character`; called, never changed), sculpting, drawing lessons, the look in a viewer, and approvals. Forms that no setting reaches are described for the owner of the formulas, not patched here.
- It doesn't measure people. No photograph goes in, and no file about a person comes out.
- Children: face and stature only. No measure of the bust for anybody.

## Decisions

1. **Style first, then numbers.** Comparing an exaggerated face with the mean says nothing. So an intent with the style and the traits to keep is required, each with a reason, and `fix` refuses without.
2. **The mean is a ruler.** Realistic faces are corrected to within one standard deviation and not further; what lies within two is left alone.
3. **Every number was read at its source.** Rows of sources with an open licence hold mean and deviation. Others hold a rounded range and the citation. What couldn't be checked is missing and named as missing. Weak sources (four girls, orthodontic patients) were replaced.
4. **Sources disagree by more than their own spread,** for instance on the distance between the eyes. Other sources are kept beside the main one, and a value inside any of them is no fault.
5. **Measured on the surface that is seen,** not on the points of a net.
6. **The tool tries every setting and reads off what it does,** and knows nothing about what a setting means. So it stays right when the formulas change. Small changes are preferred; what conflicts is named.
7. **Relations outrank numbers.** A change that breaks one is held back. The case that led to it: a nose brought to its mean length without its width became a beak.
8. **Numbers never pass alone.** Faces with nearly every value in range looked stiff and too old. `check` needs the looking list, filled in by name.
9. **Originals aren't written.** The result is a copy beside tables and pictures.
10. **Plain JavaScript, pictures included,** so that it runs where there is no browser and no graphics card.

## Acceptance

- `tests/anatomy-fit.test.mjs`: every row has a source with people, count, licence and use; rows without an open licence hold ranges only; the page of measures is in step with the data; known forms give known lengths and angles; landmarks are found on all examples; cel examples aren't called wrong for their large eyes; intents without style, reason or with a person as source are refused; children get no body rows; numbers alone don't pass; a `.glb` gives the values of the character it was made from; `fix` leaves the original alone, brings values in, holds back a beak and keeps what was to be kept.
- One character through the whole round, pictures looked at, recorded in `docs/validation.md`.
- A pass doesn't establish that a face is good. A person decides that.

Rollback: remove the skill folder, its pointer, test, domain and registration, the lines in `README.md` and `spec/design.md`, and set the package check back to thirteen skills.
