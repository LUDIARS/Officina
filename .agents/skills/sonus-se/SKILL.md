---
name: sonus-se
description: Make game sound effects without recordings - sketch each one, hand it to the person as a WAV, turn the approved WAV into a small formula (partials, noise bands, grains) that is measured against it, and check that it plays through Sonus. Use for new or changed sound effects, for UI, magic, impact, cloth or paper sounds, for turning an existing WAV into a formula, and when an order says which sounds are already approved. Not for music, voices, or mixing a whole scene.
---

# Sound effects: WAV first, then a formula, played by Sonus

The person judges by ear, and you can't hear. So there are two gates: **they approve the WAV**, then you make the formula, and **they approve the formula beside its WAV**. Numbers and pictures prepare both; they replace neither.

A formula is a text of a few kilobytes (`.se`). One file, `tools/se.hpp`, turns it into samples; a game includes that file and hands the samples to Sonus. Another seed gives a natural variation of the same sound.

The flow for people, in Japanese, with who does what and what is handed over: [references/flow.md](references/flow.md). The format of a recipe and how to build and repair sounds: [references/recipe.md](references/recipe.md).

Run every command from the repository root, after setting these:

```bash
SE=work/sonus-se/bin/sonus_se; PLAY=work/sonus-se/bin/sonus_play; JOB=work/<job-id>/se
```

Fill in `templates/se-order.md` as `work/<job-id>/order.md`, or take the one you were given. For a few sounds asked for in a chat that is the whole paperwork: it needs no separate brief, and the chat is the place for questions. The independent critic of `AGENTS.md` looks at the pictures, numbers and the table; without one, say so and call the delivery provisional. Neither replaces the person's two answers. When the sounds are part of a larger job, `production-workflow` and `artifact-exchange` govern that job as usual.

## Steps

1. **Prepare.** `bash .agents/skills/sonus-se/scripts/setup.sh` builds the tools and Sonus, about a minute on four cores. It needs a C++20 compiler; for Sonus also cmake 3.24 and access to GitHub. A folder other than `work/sonus-se` is set with `SE_OUT`; adapt the paths above then. Without Sonus everything but step 7 works: go on, and report that step as not run. `bash .agents/skills/sonus-se/example/try.sh` shows the whole path on three made-up sounds.
2. **Read the order.** For each sound: the moment in the game, what is seen, how long it may last, how often it is heard, what else sounds then, its loudness against its neighbours. A sound already approved as a WAV starts at step 5. If a question would change what you make, ask it; otherwise assume, and say so.
3. **Sketch.** Write `JOB/sketch/<name>.se` from what would really make the sound: which body, of what, struck or rubbed by what. Then look at it:
   ```bash
   $SE check $JOB/sketch/*.se && $SE render $JOB/sketch/confirm.se $JOB/v1/confirm.wav
   $SE measure $JOB/v1/*.wav;  $SE picture $JOB/v1.png $JOB/v1/*.wav      # open the picture
   $SE join $JOB/v1-in-order.wav 700 $JOB/v1/confirm.wav $JOB/v1/page.wav      # the set in the order of the game
   ```
   A WAV made another way (your own code, layers) is as good, if you may use everything in it. No recordings, sample packs or generated audio unless the order allows that source by name; write every source into the order.
4. **Gate 1: the WAVs.** Hand over one WAV per sound and the joined one, which keeps their loudness against each other. Say what each is made of in a line, say that you haven't heard them, and ask which to change. Then stop with these sounds; others that wait for nothing may go on. Change only what they name: `sketch/<name>-v2.se`, `v2/<name>.wav`, a new joined WAV. Sounds that didn't change stay where they are; never overwrite a version they have heard. "Fix it, then it's fine" lets you go on without another stop: write "approved in advance, not heard" and put that WAV first in the next hand-over.
5. **Formula.** For each approved WAV:
   ```bash
   $SE fit $JOB/v1/confirm.wav $JOB/fit/confirm.se
   $SE compare $JOB/v1/confirm.wav $JOB/fit/confirm.se      # up to 6 dB on average, same pitches, same time
   $SE picture $JOB/fit/confirm.png $JOB/v1/confirm.wav $JOB/fit/confirm.se
   ```
   `fit` writes a first draft. Fit single sounds: `cut` a sequence of hits apart first. When a comparison fails, or the picture shows something missing, repair the lines as [references/recipe.md](references/recipe.md) says. Copy the final one to `formula/`. A WAV that came from your own `.se` sketch needs no fit: that sketch is the formula. Set `peak` to the loudness in the game.
6. **Rules for every sound:** `$SE check $JOB/formula/*.se`. Finite, not silent, no click at the start or the end, also with other seeds; at most 10,000 bytes.
7. **Through Sonus:** `$PLAY $JOB/sonus $JOB/formula/*.se` plays each as a game does and compares what comes out. The peak it prints is 0.707 of the recipe's, because each side gets that much of a sound in the middle.
8. **Gate 2: the formulas.** `$SE pair $JOB/v1/confirm.wav $JOB/formula/confirm.se $JOB/pairs/confirm.wav` puts approved WAV, formula and formula with another seed one after the other. All three have the same peak there, so loudness is judged in the joined WAV. Hand the pairs over and ask which ones differ to their ear; where the sketch is the formula, the first two are the same and only the third is the question. A failed comparison that they accept is accepted; record it with their words.
9. **Hand over** in `$JOB/delivery/` the recipes, `se.hpp`, the approved WAVs, the table from flow.md, and what wasn't tested. Putting them into a game is a separate request; how it is done is in [references/recipe.md](references/recipe.md), last section.

## Don't

- Don't say how something sounds to you. Say what was measured, and what only an ear can tell.
- Don't raise the limit of `compare` to get a pass. Repair, or show the failing pair and say so.
- Don't start the formula of a sound whose WAV isn't approved, unless the person asks for it first.
- Don't put the WAVs, recipes, names or story of a project into this repository. It is public; jobs live under ignored `work/`.
- Don't edit `third_party/sonus`. It is a pinned copy of another repository; report a defect there instead.
