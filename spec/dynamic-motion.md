# A body that follows its motion

User request (2027-01-01): add motion with physics, a dynamic mode, to Officina. Before, a clip was played as it was made, and only hair and skirt swung. This skill holds the program that lets a whole character follow a clip with weight, a page to try it, and a tool that measures it with and without. It holds no characters and no clips of a project.

## Boundaries

- `dynamic-motion` owns: what happens between a motion and the drawn skeleton in every frame (joints, hips, feet, hair and cloth on bones), changes of motion, and the numbers for sliding, jolts and coming to rest.
- It doesn't own: key poses, walks and baked swing (`character-modelling`), the swing of characters made of formulas (`formula-character`; that one is called, not copied), rendering, collisions with a scene, ragdolls, the physics of an engine, and approvals.
- It reads a `.glb` and never writes one.

## Decisions

1. **The clip is the wish, not the result.** Switched off, the clip is played as it was made, and a test holds that. So nobody has to choose once for all.
2. **Springs for joints, not a simulation of muscles.** Every joint goes to its wanted turn with its own pace, damping and limit. That is stable at any setting in the given range, takes about a millisecond, and can be explained. A body that could fall over was not asked for.
3. **Feet are decided, not simulated.** A standing foot is fixed and the leg is solved to it. Friction would let it creep.
4. **A step of her own instead of a slide.** When the motion asks for feet elsewhere, a person lifts them. This costs time: after a sudden stop she is still moving for a good second.
5. **A change of motion closes a gap** that starts with the speed there is. Cross-fading two clips makes feet skate and limbs shrink, so there is none when the mode is on.
6. **Fixed steps of 1/120 second,** so that a slow phone gives the same motion as a fast screen. Long pauses are dropped, not caught up.
7. **Hair and skirt have their own switch** and the words of `formula-character`: on, strength, weight, damping. The base values are those of `character-modelling`, whose swing was looked at and accepted.
8. **`exact` for moments that must be met,** because a body with inertia comes late.
9. **Plain JavaScript without dependencies,** for the reasons given in `formula-character`.

## Acceptance

- `tests/dynamic-motion.test.mjs`: switched off it is the clip; feet of a walk and of a sudden stop stay within their limits and below those of the clip; change of speed at a cut; she comes to rest; exact moments are met; no bad value with random cuts, settings and frame times; the same result at 30 and 144 frames; hair and skirt switch off and hang at rest; a `.glb` is read; an object tree is read and written; both formula characters move, also with every movement of their own skill; the page needs no other file.
- Numbers of `measure.mjs` with and without for two characters, and a film of both side by side that was looked at, recorded in `docs/validation.md`.
- A pass doesn't establish that the weight suits a character. A person decides that, in the target.

Rollback: remove the skill folder, its pointer, test, domain and registration, the lines in `README.md` and `spec/design.md`, and set the package check back to ten skills.
