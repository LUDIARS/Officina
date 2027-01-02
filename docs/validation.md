# Validation record

## 2026-10-17: first release

- All five skills passed the bundled skill-creator `quick_validate.py` metadata validator using Python 3.9 (UTF-8 mode). This checks packaging, not live cloud execution.
- An independent, read-only agent evaluated: modelling without reference art; webhook posting without reply access; missing Synergos and Drive configuration; lost upload response; and a nonvisual build job.
- Three findings were corrected: explicit trusted human-relay provenance; a durable pre-transfer journal before external I/O; and consistent `reviewing` phase for reviewer unavailability. The same reviewer re-read the changed paragraphs and confirmed all three resolved.
- No cloud job, Synergos transfer, Drive upload, Discord post or independent production-model review has been performed by this validation. These are covered by `connection-check.md` for the first configured environment.
- This is an instruction harness, not an enforced execution engine. Live tool availability, transport credentials and user approval remain runtime prerequisites.

Repository publication does not establish live cloud setup or successful delivery. Operational credentials, project bindings and destination identifiers belong to the operator's private runtime configuration.

## 2026-12-25: `lod-remodel`

Run in one hosted Linux container (4 cores, 15 GB, no GPU, no display) from a fresh clone with an empty home folder.

- `setup.sh` installed Blender 4.3.0 from PyPI in about half a minute. The Blender download site was refused there.
- `example/try.sh`: five made-up models, two workers at the same time, one of them on a packed copy. All collected, joined, put into a copy of the made-up scene, and checked.
- `example/check_tools.py`: every deliberate defect, edited scene and awkward scene (light under a post, scaled object, switched-off collection, nested target) was noticed or handled. Both also passed with Blender 4.5.9 and 5.0.1.
- `tests/lod-remodel.test.mjs`: coordination without Blender.
- Three workers at once on a real shared cloud folder, with a stand-in for Blender: all units collected. One unit was made twice, because the folder showed files late; the cause was fixed and the double was harmless. That folder also altered the bytes of every picture.
- A private copy of a real scene (9,200 drawn objects, 36 million triangles): four objects, unchanged at every level, went through extraction, two units at a time, joining, applying and the check. All four were replaced and nothing else changed. Taking out and applying needed 3.6 GB and about 25 seconds each, the check 10 GB. No new shapes were modelled for it.
- An independent agent used the skill from its text alone on a scene it had not seen and finished; a second one looked for faults, read-only. A third agent then checked the corrections and found twelve more points. All were corrected and most have a test now, among them: lights under a replaced object vanished, scaled objects switched at the wrong distance, thin parts of dense models were missed by the automatic distance, and damaged results could not be redone.

Not tested: separate cloud sessions, Codex, a full remodelling job on a real scene with these tools, transfer through Synergos or Drive, any game engine, a GPU, Windows and macOS.

## 2026-12-25: refitting after samples, and levels made elsewhere

Same kind of container as above.

- An independent agent got only this repository, a made-up scene, two finished made-up samples, three `.glb` files "from another team" and a one-paragraph request. It rebuilt a sample byte for byte, refitted two houses and three seats, took in the foreign model, tuned the signs and put everything into a new scene; the checks passed except for the foreign model, which was compared with a grey placeholder. Its findings were corrected: limits per unit, what to do while nobody answers, tuning signs before applying, colours that turn pale, sample recipes that drop unknown parts, and which way "front" points. The corrected text was not tried again.
- Three private models made with other tools went through `given.py`, up to 115,000 triangles. Two passed. One failed on seven parts of raised lettering that face inward in the original already. Slivers that vanish on the common grid are left out on the way in.
- `example/check_tools.py` now also covers foreign levels: whole, in place, not mirrored, glow and transparency kept.

Not tested: moving parts, materials with pictures on this route, two teams working through a ledger for real, and everything listed as not tested above.

## 2026-12-29: `sonus-se`

Run in one hosted Linux container (4 cores, no sound output).

- `setup.sh` built the tools and Sonus ffd31e0 in about 40 seconds with g++ 13, cmake and ninja, and again with make. `example/try.sh`: three made-up sounds went from recipe to WAV, to a fitted formula, through the checks and through Sonus in about ten seconds; differences 2.9, 5.5 and 4.6 dB, and what Sonus gave out matched the formula to -62 dB or better.
- `tests/sonus-se.test.mjs` passed with g++ 13 and clang++ 18. Both compilers gave byte-identical WAVs of the three examples.
- Nine private sounds of a game, made with another synthesis, were fitted without any repair by hand: eight passed the comparison (2.9 to 6.0 dB), a page turn did not (6.5 dB). Nobody has compared these pairs by ear.
- An independent agent got only a clone, a Japanese request for three sounds and one made-up answer, and went through both gates to the hand-over, including Sonus. It lacked a way to make creaks, to join and cut WAVs, and rules for "fix it, then it's fine".
- A second agent looked for faults, read-only. Among them: the comparison let a wrong pitch and a wrong start pass, a "variation" could be the same sound, recipes could hang the renderer, bars were too quiet at one end, and the header broke beside Windows macros and under a locale with decimal commas. All of these were corrected and have tests; the corrected version was not given to an independent agent again.

Not tested: ChatGPT or Codex itself, macOS, Windows and MSVC, a finished game using `se.hpp`, and how anything sounds.

## 2027-01-01: `character-modelling`

Run in one hosted Linux container (4 cores, no GPU, no display) with Blender 4.3.0 from `lod-remodel/scripts/setup.sh`.

- `example/try.sh`: two made-up characters went from a drawn sheet to a checked `.glb` and pictures in about a minute. Courier: 53,012 triangles, 63 bones, 13 expressions, overlap with its sheet front 94 %, side 94 %, back 94 %. Stargazer: 59,640 triangles, 79 bones, 13 expressions, overlap front 95 %, side 95 %, back 95 %. The courier's sheet was drawn while the model existed already; the stargazer's came first.
- The files were opened again, posed in nine poses, and every picture was looked at: front, side, back, above, below, the face from six sides, all expressions from two sides. What was found and fixed on the way is now in the text, among it a hem that stood out like a board, eyes with white all round, lids with slivers, buttons that came off.
- The stargazer was made by an independent agent that had only this skill and five lines of description. It finished in eight builds. It had to write its own helpers for long hair, cloth on skin, cut hair ends and the size of the head, found a hole beside the eye, and noted that every face looked the same. The helpers moved into the kit; the corrected text was not given to an independent agent again.
- A second independent agent looked for faults, read-only, with more than 40 damaged or unusual files and about 25 awkward sheets. Its first verdict was "not ready": a figure whose limbs all hung on the hips passed, so did weights that weren't numbers; turned skeletons were posed wrongly; sheets in another order, with lettering, or with the side view looking right gave wrong numbers without a word; a model laid over its own outline scored only 92 %. All of these were corrected, tried again with the same files by the author, and most have a test now. A model over its own outline now scores 99 %.
- `tests/character-modelling.test.mjs`: 39 cases without Blender.

Known faults of the examples: both faces are plain anime faces of the same family; hair goes into raised sleeves and, in a deep bow, into the back, which is left to physics; cloth has few folds; seen from the side the inner corner of the eye shows a broad rim; fingers have no nails.

Not tested: any game engine and its import of the expressions, physics, VRM files and the change to a T pose, a sheet drawn by hand or by an image tool, compressed files, bodies other than anime-like humans, sharp pleats, other Blender versions, a GPU, Windows and macOS. Nobody but agents has judged the looks.

### Made again with the tutorial's method (2027-01-01, later)

- All six parts of the series named in the skill were read, pictures included. Recipes, sheets and kit were changed: joined hair, eye zone with lid fold and pointed lashes, profile, folds, baked soft shade, handles, clips.
- `example/try.sh`, both characters side by side: the files are sound. Courier 80,536 triangles, 71 bones, overlap with its sheet front 93 %, side 90 %, back 92 %. Stargazer 76,748 triangles, 84 bones, overlap 93 %, 91 %, 93 %. Both sheets were drawn again together with the models, so the overlap says less than in the first round, and it is lower: hair in blocks differs more from the drawn outline.
- Poses and expressions of both were looked at again. Found and fixed there: eyes with a broad rim from the side, hair that flipped to the front, the fold of the lid shaking by 3.5 mm when the eye is shut, clip files that rested with an expression switched on.
- Two clips, 2.75 and 3.5 seconds, were looked at as film, as key poses and as black shapes.
- Not better than before: the arms of the stargazer are long and plain; the courier's legs are still rather straight from the front; hair goes into raised sleeves; in the coat's `sit` and `bow and look` a button stands off by up to 2.4 mm, which the example now allows; fingers have no nails. New: a third to a half more triangles than in the first round, which is no help on a phone.
- An independent agent wrote a third clip, a shy bow with a wave, and got it right at the first try, but needed the source code for the format; the format is in the text now, and misspelt bones and words are named instead of ignored. It also found specks of skin on the hem of the courier's shorts that every check had passed: a hem led back inside was turned over by the kit. Corrected, with a test, and `apart` in `character.json` now watches such pairs.
- Only the session that did the work compared before and after. Nobody else has judged yet whether the characters are more likeable.

### Joints that bent the wrong way (2027-01-01, last)

The person who ordered the characters saw in the pictures that bones turned the wrong way. Every check had passed, because none asked how a joint folds. Measured afterwards on all nine poses and every frame of both clips, arms, legs, hands and fingers:

- The waving forearm had been lifted **sideways** at the elbow, 82 degrees across the hinge, in 36 of 67 frames. Hands laid on the chest were turned in by 28 to 31 degrees across it, in both clips.
- `bend` changed its direction with the slant of the limb, at 37 degrees below level: the same number raised the toes of one character by 18 degrees and lowered those of the other.
- Fingers curled around an axis that lay level in the world, not across the palm: up to 20 degrees askew in a fist.
- The bones of the fingers were rolled so that a turn around X spread them; the knee folded around -X, the elbow around +X. The elbow itself was rolled rightly.
- In another model, which was not made with this kit, the same questions found an elbow 54 degrees across its hinge, a wrist wrung by 68 degrees in a pointing hand, and elbow bones whose axes strayed by about 20 degrees.

Corrected: one table of hinges (`charkit/joints.py`) for the roll of the bones, for the poses and for the checks; +X folds everywhere; words that no hinge can do are refused; `movement.py` and `animate.py` measure every joint and fail, `check_glb.mjs` names bones that stray. Tests with sticks at five slants of the arms, and with the three faults of the other model, catch all of these. Both clips and five test poses were written again. Arms that go up with the palms forward take more hair into the sleeves (2,040 to about 2,450 crossings in the courier), so that limit was raised.

Not tested: retargeting in Unity or another engine. Thumbs, toes and the turn of the thigh are not measured. The limits catch what is impossible, not what looks stiff.

The person who ordered the characters then asked for the arms further in front in the bow. Both now lay their hands together in front of the thighs. Hands that touch something are given by their place instead of by angles (`hands` in a pose), since the same angles miss on another body. Measured in that pose: no cut between the hands, or between a hand and coat, shorts or dress; no joint outside its limits; all new crossings together fell from 951 to 493 (courier), and rose from 1,084 to 1,148 (stargazer, hair against shoulders and cape). Seen from the side, the two hands lie one to two centimetres apart.

### Layers, weight and a body (2027-01-01, in the evening)

The person asked for further methods for hair, face, motion and for keeping hair out of the body. They are written here from scratch. Both examples were built before and after and laid side by side with the same camera and light (`versus.py`).

- **Hair in layers** (`hair.layered`): adopted for both. Even bright stripes and the dotted row of lights on the side are gone; the back is no longer one tone. Outline changed in eight views each: 0.00 %.
- **Mouth** (`soft_mouth`): adopted for the stargazer, clearly better than the thin even line. **Iris** (`wet_eye`): adopted there, but only seen close up. The courier keeps her own eyes and mouth.
- **Weight and a body** (`hang`, `touch`), new crossings in the test poses, before and after:

  | | arms forward | step | bow and look | arms down | sit | arms up |
  |---|---|---|---|---|---|---|
  | stargazer | 514 → 120 | 966 → 164 | 1,148 → 315 | 24 → 24 | 208 → 208 | 782 → 358 |

  Courier, braid and scarf in the clip: the scarf lies 85 → 33 mm too deep at the worst, the braid 41 → 32; one jump of 28 degrees in the braid at take-off stays as a note.
- **The first version was sent back.** In the clip it cut less, but the person found the hair had moved better before, and was right: the tips came out by 16 to 27 degrees instead of 33 to 39. Left out one at a time: without the body 16 to 23, without the loss of speed at a hit 16 to 28, half as damped 17 to 25, wider limit 16 to 27, without weight 25 to 42. It was the weight. It now comes late, and the body is a layer of its own that the spring doesn't feel: 28 to 38 degrees. A second clip, a quick turn and then nothing, showed one more: the limit of the angle, 15 and then 26 degrees, now 36. There the tips come out by 32 to 34 degrees (before), 21 to 25 (first version), 29 to 35 (now), and rest after 1.6, 1.2 and 2.6 seconds. The price: cuts of hair with body and clothes, in 21 frames of the scene 31,800 → 5,500 → 8,400, in 15 frames of the turn 6,900 → 4,100 → 4,600.
- **A wing in the bow.** Pushed out bone by bone, the hair beside one arm stood off stiffly. Chains are now laid as a whole, where they lie least deep and bend least, and may sink a little into a shoulder. That was enough for a straight bow. With the head turned as well, the hair still fell over one shoulder and past the arm; pulling it in sideways sent it through the shoulder (2,839 crossings). Drawing it half-way back to where it lies on the back, only when she leans and turns her head, took the wing away: 381 → 315.
- **A lock bent like a pipe over the shoulder**, seen in the close view of the film. It was the shape and no motion: the middle strand of the front block crossed the angle that parts front from back on its way down and ran straight across the shoulder. A strand now falls on one side from root to tip. Hair through body and clothes in the scene fell with it, 8,400 → 5,000.
- **Dark patches inside the hair in a quick turn.** Left out one at a time: without the drawn line they were gone, without the body or the weight they stayed, and letting neighbours share their speed changed nothing. The strands were inside out, because bones faced the new direction while the row of tips still stood across the old one. Turning each bone about its own line with its row cured it; the tips come out as far as before.
- **Didn't help:** `touch` on skirt bones. It changed nothing in the clip and made sitting worse, so the examples leave the skirt to `follow`. A front lock between chest and raised arm lay about 30 mm too deep whatever was tried in the motion; with the new shape over the shoulder it is 10 mm.
- A walk of eight steps and a slow bow were made to look at the hair (not in the repository). They showed that hair stood out behind a calm walk, that knees turned when a figure walks away from its starting place, and that the note about sliding feet took a foot that lifts off for one that slides. All three corrected.
- **A walk like a man's.** The person said so about the stargazer's first walk. Measured on the joints: the feet walked on two lines 132 mm apart, as wide as the hip joints (128), the knees never came nearer than 171 mm, so they pointed outward; the shoulders turned by 9 degrees and the hips by 5, the arms swung by 32 degrees. With `walk` and the style `light`: lines 31 mm apart, knees 81, shoulders 3, hips 6, arms 18, up and down 24 → 10 mm. The toes pointed straight ahead before and were no cause. The first version of `walk` had two faults that its own checks missed: a foot jumped sideways in the frame in which it landed (stargazer: `light` 35 mm, `graceful` 45, `plain` 70, `broad` 150), and the heel dipped 2 to 4 mm into the ground just before. Measured now on the soles, for all four styles on both examples: sideways at the landing at most 1.4 mm, a standing sole slips at most 1.8 mm a frame, no sole deeper than 0.2 mm, the free foot 14 to 25 mm clear in mid stride. No joint outside its limits, no shoe through the other, loops closed; on the courier's narrow lines (`light`, `graceful`) a leg brushes the thick cuff of the other boot. On the spot and forward. Not tested in an engine, nor on stairs, turns, starts and stops: the style has none.
- **Eyes that jump** (`look`): the first try with 16 degrees showed only white; 6 to the side and 5 up is the most these eyes take. `breeze`: small, adopted at first, left out again since the longer swing says enough.
- **Measured motion:** the new notes found feet that slid while they stood, 12 to 53 mm in the stargazer's clip and 15 to 25 mm in the courier's, which had been looked at many times. Both corrected, none left.
- `example/try.sh` with both: about 3 minutes, both files sound, no joint outside its limits in any pose or frame. `tests/character-modelling.test.mjs`: 48 cases, 7 of them with numpy or Blender.

Not tested: an engine's colliders, chains of more than three bones, realistic faces and hair, very curly or very short hair.

## 2027-01-01: `sheet-materials`

Same container as above.

- `example/try.sh` on both characters: 36 colour parts each, 30 and 29 entries, no part left over, two and three open questions; all pictures, textured sheets and textured `.glb` written in about two minutes. `check_glb.mjs` finds the textured files as sound as the plain ones. A texel is 0.6 mm at 4096 pixels (face 0.25, iris 0.11); skin, metal and satin had to be drawn 1.7 to 2.8 times larger than life to be seen.
- The pictures were looked at: front, side, back, face from six sides, all poses and expressions, the clips. Found and fixed on the way: hair strands running across instead of down, stripes that broke at the cuts of the UVs, grey clouds on lavender satin.
- A real shaded sheet of a job, with enlarged details and lines for the height, was mapped by another session in 62 entries. It brought `--painted`, the removal of rules and captions, `ignore`, views called `detail`, and the pages for a phone.
- An independent agent that had only the text drew a shaded lantern of wood, brass, glass and leather, mapped it in 19 entries and textured the drawing. It measured a shift of the drawn colours of 0.02 to 0.68 (CIE Lab). It listed 14 faults, most of them silent mistakes in a map or a clip; nearly all are corrected and the ones in maps have tests.
- `tests/sheet-materials.test.mjs`: 7 cases, 5 of them with numpy, scipy and Pillow.

Known faults: a tight skirt rides up when sitting, where the cuts of the UVs cross hair, a faint line stays visible close up, because the colour texture itself ends there; small metal parts look dull without an environment to reflect; for props and buildings there is no skill yet that makes the form, so the picture of steps says little.

Not tested: how an engine shows the three textures, cel shaders with metal, buildings, photographs, models with several textures, and whether the materials were read as the person who drew the sheet meant them.

## 2027-01-01: `formula-character`

Same container as above, four cores, no graphics card.

- **Both characters of `character-modelling` from values.** Size of what one character brings, without and with the program that all share:

  | | `.glb` before | values | triangles before → now |
  |---|---|---|---|
  | courier | 12,551,180 bytes | 15,875 bytes | 80,536 → 65,598 |
  | stargazer | 10,667,776 bytes | 15,754 bytes | 76,748 → 58,072 |

  The first version had 3,918 and 3,702 bytes. Its jaws and hair were too far from the design, so both are measured numbers now, two thirds of the file.

  The program is 378,000 bytes as source, 132,000 compressed, once for any number of characters. Two thirds of the old files were textures, which a formula character doesn't have; part of the saving is that fine wrinkles and painted shade are gone.
- **Time in this container:** reading a file and decoding its two 4096-pixel pictures took about 210 ms before. Building took 330 and 240 ms (middle of seven, with other work running), 370 to 1,100 ms the first time in a process. So building is not faster than reading a local file; what is saved is the transfer and the memory of the textures.
- **Overlap of the outline with the sheet,** front, side, back, by `views.py compare`: courier 87, 86, 86 percent (sculpted model: 93, 90, 92), stargazer 92, 89, 93 percent (93, 91, 93). Against pictures of the sculpted models, front, 35 degrees, side, back: 89, 91, 87, 89 and 92, 92, 91, 94. Head and hair lie on each other within the width of a line; the courier loses most at the waist of the coat, the bag and the legs. Numbers of values were found by `fit.mjs` and by eye; types and colours by eye.
- Pictures looked at: every example from four sides beside sheet and old model, close up, in all poses, eighteen combinations of the ends of height and build, the face every 10 degrees from front to side with and without correction. Found on the way and fixed: sleeves that grew together with the coat down to the waist, hair that lost its shine on light colours, a coat that showed the shirt between its buttons, stripes of shade on two-sided cloth, straps that broke at the armpit, a jacket whose side went with the hanging arm and tore open in the bow, and a skirt through which the light fell in stripes onto the legs. Then both ends of all 167 numbers of face, hair, flowers and clothes: a shirt wider than the jacket over it, legs that ended below a very short skirt, and a mouth opened wide that was drawn on the neck as well. All corrected; a young figure's skirt also has a shortest length now.
- `page.mjs`: 466,000 bytes with three characters. Run in Node with a stand-in for the page and real WebGL2: all three drawn without an error, each of 206 sliders moved to both ends.
- **Hair as a whole, in places and lock by lock:** every setting at both ends in all 22 styles on three figures, about ten thousand builds: no broken number, no place deeper in head or clothes than before by more than a few locks in a hundred. The scalp was painted red and looked for from behind and above: none. Seen from front, side and back: the new styles, all ends on measured hair, hats of every kind, and walking, sitting, bowing and looking around with loose and tight hair. Found on the way and fixed: closed layers under the locks that turned inside out when bent, square ends of thinned locks, slits between bangs and combed hair, tips of curled-in short hair inside the neck, hats that sank into thick hair. At the start values the three files give the same vertices as before. A change of the hair takes 0.03 to 0.2 s.
- **Size of the head under another style:** half of the width of the hair from crown to brows against the hair each figure was drawn with, all 12 new styles, three figures. It was 2 to 3 cm less, which made the head look small; now a style reaches as far as that hair, within about 1 cm for most and 2 cm at most (the loosest one is wider). Forehead seen between the bangs on a level line just under the hairline, at a fit of 100 percent: 13 percent of the line on the courier, was 22.
- **Gaps between locks:** seen from behind, all eleven tied styles showed the dark inside of the hair in bands between the combed locks, and partings showed it in front. What lies under the locks has the colour of the outer hair now. The curly style was waves that differed from lock to lock and tore it open; its locks and layers turn together now. Looked at from five sides on three figures, painted flat and realistic, and with waves, number and length at both ends.
- `tests/formula-character.test.mjs`: 41 cases, no dependency.

- **Movements:** walking in four manners, sitting down, looking around, raising the arms and bowing looked at on all three, from the front and the side. Measured on the shoe itself in all four manners and three figures: nothing goes into the ground (it was up to 9 mm), the standing foot slips less than 1 mm a frame to the side (it jumped 2 to 16 cm when it landed, most with the toes turned out), and the free foot stays at least 1 cm up until the last moment (it dragged along for the last tenth of a second). Sitting ends with the hips at the height of the knees. Found and fixed: hair and skirt vanished after a step of no time (a division by nought), the strap of the bag and the button of a shoe faced inwards, hair that shot out when a figure sat down fast, a shirt through the raised armpit of a jacket, the hem of a coat in the thighs of a sitting figure, and a pleated skirt that slid up when sitting: it now lies over both thighs to the knees, on the way down as well, and falls from there. A movement taken out of a `.glb` by `move.mjs` , a walk of four seconds, is off by at most 1.2 degrees.
- **Seams:** looked at close up on jacket, coat, dress, shirt, trousers, skirt, loafers and boots. The first ones sank into the cloth where it is round, so they are smoothed along it only.
- Swing: walking and bowing looked at with and without, hair and skirt. Standing, everything comes to rest; 0.1 to 0.5 ms a step.

Known faults: brows are thin, hair has fewer fine strands than the painted one, sleeves have hardly any folds, cloth has no painted weave or wear, cuffs of fur are smooth.

Not tested: a browser, a phone, a graphics card, an engine's import of the `.glb`, sheets other than these, and movements recorded from people.

### The tuner (2027-01-02)

Node 22 in a container with four cores and no graphics card; WebGL2 drawn by software.

- **Same settings, page and export beside each other:** three characters, whole body, chest and feet, in cel and semi-realistic paint (18 pairs), twelve further paints and one walk from a line of settings (13 pairs). No shader error and no WebGL error in any of them. Difference of whole bodies, mean over the figure, out of 255: cel 1.5 to 1.8, semi-realistic 3.0 to 4.6, mean colour within 0.6. What differs is the grain of cloth, and in the cel paint the pattern of socks and the gloss of shoes, which have formulas of their own here. The coloured pencil differs most (15), because its strokes start at other places.
- **formkit:** ten of its files are newer here than in the page. The three characters came out the same with both.
- **The page's own run through the interface,** in Node with a stand-in for the browser, on page and export: pick parts, compare views, choose every option there is (145 here, 143 on the page), move sliders to both ends for 45 seconds (not all of 197 were reached), settings as text. The answers were the same except for what was left out on purpose: the sculpted version of each character and its button.
- **Private words:** searched in contents, file names and pictures of the export and in this record: none. Pictures were stripped of everything but the picture.
- **Lens, hair and the export for Ergo (added the same day):** again the same settings on page and export, eight pictures, with `formkit` as it is in main and with the one that holds the hair by places (pull request 14). No shader error with either; whole bodies differ by 1.5 to 4.8 of 255. The run through camera (43 steps), lens (32), export (16) and every option gave the same answers on page and export.
- **Files for Ergo:** one of each character, each in another paint, 6.6 to 8.2 MB. All 112 shaders in them compiled for Vulkan with `glslangValidator` 15.1. Files the page writes the same way were opened in Ergo for all three characters, flat colours within 3 of 255; the files written by this copy were not.
- **3D backdrop, props, mouth and gaze (added the same evening):** the page's own run through them gave the same answers on page and export: choosing, undoing and moving in the view (51 checks), reading `.glb` and `.gltf` files and refusing broken ones (23), keeping files and falling back to lighter drawing (20). Four places with a character drawn on both: mean difference of the whole picture at most 0.3 of 255, no shader or WebGL error. The eight pictures without backdrop again: whole bodies 1.9 to 4.8 with `formkit` as it is in main, 1.5 to 4.6 merged with pull requests 12 and 14 to 16.
- **Files for Ergo again,** now with mouth, blink and gaze, 7.8 to 9.5 MB: 112 shaders for Vulkan and the same 112 for OpenGL ES 3.00 compile. For the latter one function had to be renamed for the compiler only (`average` from three.js, a name `glslangValidator` keeps for itself).
- One check fails on the page and on the export alike: with the SDF switched on and off again, about a hundred pixels differ from before.
- `tests/model-tuner.test.mjs`: 14 cases, no dependency.

Not tested: a real browser, a graphics card, a phone, Windows and macOS, and the page's two functions that need claude.ai (they don't appear here).

## 2027-01-01: `dynamic-motion`

Same container as above, four cores, no graphics card, Node. Both characters of `character-modelling` as `.glb`, walking `light`, scenes of `measure.mjs`, 60 frames a second. Each pair is the motion as it is → dynamic mode, settings at 1; hair and skirt swing in both.

| | sole slides, mm in all (longest) | body at rest after, s | largest jolt, m/s | hair in the body, % of vertices | skirt in the legs, % |
|---|---|---|---|---|---|
| stargazer, four steps | 13.8 (4.3) → 3.5 (0.7) | 0 → 0.05 | 0.71 → 0.95 | 0.009 → 0.012 | 0 → 0 |
| stopped in the middle of a step | 273.1 (133.7) → 12.7 (4.5) | 0.23 → 1.18 | 0.71 → 1.07 | 0.054 → 0.019 | 0 → 0 |
| turns round | 0 → 0.3 (0.1) | 0 → 0.09 | 0.98 → 1.13 | 0.170 → 0.181 | 0 → 0 |
| turns back half-way | 45.4 → 4.1 | 0 → 0.1 | | 0.238 → 0.468 | |
| bows | 0 → 0 | 0 → 0.18 | 0.15 → 0.05 | 0.091 → 0.140 | 0 → 0 |
| the file's own clip | 168 → 0.3 | | | 1.008 → 1.251 | |
| courier, four steps | 27.6 (7.7) → 8.4 (5.0) | 0 → 0 | 0.80 → 1.03 | 0.008 → 0.009 | 0 → 0 |
| stopped in the middle of a step | 239.9 (113.1) → 17.7 (5.0) | 0.23 → 1.13 | 0.80 → 1.03 | 0.043 → 0.035 | 0 → 0 |
| turns round | 0 → 1.4 (0.7) | 0 → 0.02 | 0.76 → 0.92 | 0.017 → 0.077 | 0 → 0 |
| turns back half-way | 45.5 (24.1) → 7.3 (3.1) | 0 → 0.02 | 0.77 → 0.92 | 0.064 → 0.076 | 0 → 0 |
| bows | 0 → 0 | 0 → 0.12 | 0.03 → 0.03 | 0.065 → 0.060 | 0 → 0 |
| the jump of the file | 59.5 (25.9) → 7.2 (6.1) | 0 → 0.47 | 6.18 → 2.80 | 0.117 → 0.410 | 0.551 → 0.745 |

- So sliding falls to a twentieth and a thirteenth when they are stopped, and the price is a second in which she takes her step. Jolts get slightly larger in walking, stopping and turning, because feet now land; in the jump they are less than half. Hair gets a little deeper into the body in fast scenes.
- **Time:** 0.5 to 1.3 ms for a frame on average; several times that while all four cores were busy with other work. The first frames of a program take longer, up to 9 ms.
- **Sixteen minutes of cuts** at random moments, 172 to 179 in each of four runs, with random settings and frames of 7 ms to 1.1 s: no bad value, no bone below the floor, hips at most 0.16 m from where the motion wants them.
- Characters of `formula-character`: all nine movements of that skill (stand, walk, sit, look, raise, wave, hip, think, bow) and one that comes with a character, with both examples and the grown-up one: no bad value, 0.25 to 0.9 ms a frame. Soles slide 2 to 3 mm in three seconds of its walk (45 to 50 mm with the mode off) and less than 7 mm when she sits down (up to 85 mm off); sitting and raised arms end within 6 mm of the movement. Walking, standing, sitting down, getting up, looking and raising the arms were looked at.
- **Hair styles:** all 22 styles of `formula-character`, each on both examples, through walking, stopping, two turns, a bow, sitting down and standing: no bad value, no tip faster than 2.1 m/s against the head, at rest 1.1 to 1.8 s after the last movement. Numbers only; the styles were not looked at in motion.
- **Landing:** in the narrow ways of walking a passing foot goes around the other one. It came back to its line so late that it moved 8 to 11 mm aside in the last frame before it stood. Now it is back in time: 1 to 3 mm, and a test holds it below 4.
- **Looked at** as pictures, four to ten a second, with and without: walking, sudden stop, turning round and back, bow, wave, the file's own clip; and a film of both characters side by side. Found on the way and fixed: feet that stopped dead at a cut, knees that snapped when straight, hair in the shoulder in turns, locks that showed their dark inside, hands that sank into the clothes in the bow.

Known faults: in a very fast turn back the hair spreads to the side for a moment; hands may touch skirt and coat; fingers follow without weight.

Not tested: a browser (the page was built and its program run in Node only), a phone, three.js itself, a game engine, slopes, stairs, several characters at once, clips from motion capture.
