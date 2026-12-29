# Sound effects for Sonus

User request (2026-12-29): ChatGPT is to make the game's sound effects; keep the production flow and the skill in Officina, with Sonus in it. Earlier the same day: make WAVs first, then turn them into formulas; the person checks the WAVs by ear. The skill holds the method and generic tools. It holds no project sounds, names or story.

## Boundaries

- `sonus-se` owns: the recipe format and its renderer, fitting a WAV, measuring and comparing, the check through Sonus, and the two listening gates.
- It doesn't own: the brief and delivery (`production-workflow`, `artifact-exchange`), Sonus itself, music, voices, or putting sounds into a game.
- Orders, WAVs and recipes are job data under ignored `work/`.

## Decisions

1. **The ear decides, twice.** The maker can't hear. WAVs are approved before formulas are made, and formulas beside their WAVs. Numbers only sort out what isn't worth listening to: the comparison looks at level, pitch of clear partials, time, length and loudness, and can miss a quiet feature on top of noise.
2. **Sonus is a submodule at a recorded commit**, not a copy: it stays small here and the version is known. `main` is tracked, because the default branch of that repository is an old state.
3. **Two programs.** `sonus_se` needs only a C++20 compiler, so sketching, fitting and comparing work in any hosted environment. `sonus_play` links Sonus; where that can't be built the check is reported as not run.
4. **One header for games.** `se.hpp` has no dependencies and no exceptions. The same text and seed give the same samples from the same build; other compilers may differ in the last digits.
5. **Straight lines in dB** describe every envelope: a decay is one line, and a person can read and change it.
6. **Fluctuation is part of the formula.** Pitch and level wander by measured amounts, strokes land a little differently, and other seeds give variations at the same gain, so repeated sounds don't sound copied.
7. **A fit is a draft.** Partials first, then noise bands corrected against the WAV. The comparison states how far two seeds of the recipe differ, since noise can't match better than that. Known weak spots are listed in `references/recipe.md`.
8. **No recorded or generated audio by default.** The order must allow a source by name.

## Acceptance

- `tests/sonus-se.test.mjs`, with a C++20 compiler and without Sonus: recipes are read strictly; rendering is repeatable, bounded and varies with the seed; every element is checked against its formula in numbers; known partials and decays are recovered from a WAV; different, off-pitch, late, shortened and quieter sounds don't pass the comparison; clicks, cut ends and silence are refused; damaged WAVs and recipes too heavy to render are refused; a game can include the header twice, next to Windows macros and under another locale. Without a compiler the tests are skipped and say so.
- `example/try.sh` after `scripts/setup.sh`: the whole path on three made-up sounds, including Sonus. Run by hand and recorded in `docs/validation.md`.
- A pass doesn't establish that a sound is good, fits its scene, or was approved.

Rollback: remove the skill folder, its pointer, the submodule, tests, domain, template and registration, and set the package check back to six skills.
