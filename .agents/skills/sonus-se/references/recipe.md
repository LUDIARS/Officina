# Recipes: the format, building a sound, repairing a fit, using it in a game

## The format

One element per line, `key=value`, `#` starts a comment. Times are milliseconds, pitches Hz, levels dB with 0 dB = amplitude 1. All elements are added; the sum is then scaled so that its highest sample is `peak`. So only the levels *between* elements matter. An unknown word is an error. Every line has its own chance: a new line at the end of its kind leaves the others as they were, one in between changes those after it.

`sonus_se` without arguments lists its commands. `render RECIPE.se OUT.wav 7` renders with another seed.

`env=0:-60,2:0,300:-60` is a list of `ms:dB` points, counted from the element's `at`, joined by lines that are straight in dB. A straight fall in dB is an exponential decay: falling by D dB in T ms means a time constant of 8.686 T / D ms. Outside the points there is silence, so begin and end low. Times go from 0 to 20000, levels from -200 to 40.

| Line | Keys (default) | What it is |
|---|---|---|
| `sound NAME` | `length` (1000), `peak` (0.7), `seed` (1) | Once, first. The recipe's own seed reaches `peak`; its variations are `seed` + 1, + 2 and so on, at the same gain |
| `tone` | `hz` (440), `env`, `at` (0), `hz2` and `glide` (pitch moves there within `glide` ms), `wander` cents and `flutter` dB (slow random movement of pitch and level), `rate` (8 changes/s), `phase` turns (0) | One partial |
| `noise` | `lo` (100), `hi` (8000), `env` (RMS level of the band), `at`, `density` (0 = smooth; else blows per second: crackle), `group` (0 = on its own; crackling bands with the same number share their blows, as one crackle needs), `flutter`, `rate` (12) | A band of noise |
| `grains` | `at`, `span` (200), `count` (20), `lo` (500), `hi` (4000), `ring` cycles (4), `db` (-12), `spread` dB (6), `shape` even / front / bell / rise | Many small knocks at random times and pitches |
| `thump` | `at`, `swell` (4), `db` (-6) | One push of air: `(1 - x) exp(-x)`, `x = t / swell`. A swell of 4 ms is centred near 40 Hz, 1 ms near 160 Hz |
| `strike` | `body` bar / plate (bar), `hold` free / clamp / pin (free; bars only), `solid` (steel) bronze glass stone wood plywood plastic paper ice, `length` (100) `width` (10) `thick` (2) in **mm**, `hz` (tunes the first mode; the size then only shapes a plate's other modes, and a bar's not at all), `contact` ms (0.3), `damp` (0; extra loss), `hit` (0.2) and `ear` (0.35) 0..1 along the body, `modes` (12), `db` (-6), `at`; for a row of strokes `count` (1), `span` ms, `uneven` 0..1 (0.25), `spread` dB (2) | A real body struck: Euler-Bernoulli bar or thin pinned plate, modes from size and material. Spot and level change a little with the seed |
| `room` | `ms` (time to -60 dB, required), `db` (-14), `before` (12), `bright` (5000) | Reverberation of the whole sound. Leave it out where the game adds its own |

`tools/se.hpp` is the exact definition.

## Building a sound

Start from a body, a force and an air movement, and give each its own lines:

- **Struck things:** `strike`. A hard, light striker has a short `contact` (0.05-0.3 ms, bright), a soft or heavy one a long one (1-5 ms, dull). Damping makes the difference between a bell (0) and a thing held in the hand (0.02-0.1). Two or three bodies together (the thing, what it lies on) sound more real than one.
- **Rubbed glass, singing rims, magic:** `tone` lines with slow envelopes, `wander` 2-6, `flutter` 0.5-2; partials of a glass lie near 1 : 2.32 : 4.25.
- **Snaps of skin, cloth, whips:** noise bands of 5-20 ms with a resonance as one or two short tones (1.5-4 kHz).
- **Creaks, dragging, ratchets, rattles:** something sticks and slips, so many small strokes on the same body: `strike ... count=45 span=1100 uneven=0.3 spread=3` with a small `contact` and some `damp`. 15-25 strokes a second creak slowly, 40-80 groan; two or three such lines one after the other let the speed change. A gliding `tone` instead sounds like a whistle. For the dragging itself add noise bands with `flutter` 2-4.
- **Paper, leaves, embers, gravel:** `grains`, or `noise` with `density` between 150 and 6000.
- **Fire, wind, breath:** three or four smooth bands; the higher the band, the faster it fades. For something catching fire add one or two `thump`.
- **Weight:** `thump`, or a tone below 120 Hz. Small speakers don't play it, so the sound must also work without.
- **An attack** needs 1-3 ms from -60 dB to its top. Faster clicks, slower feels late.

`check` and `measure` tell whether it did what you meant: how fast it falls by 40 dB, where the energy lies, which lines stand out. In `picture` time runs to the right with a line every 100 ms (dense at every second), pitch upwards from 60 Hz to 20 kHz with lines at 100, 1000 and 10,000 Hz. Each row is scaled to its own peak.

## Repairing a fit

`fit` finds partials, measures how they start, fall and wander, and puts the rest into up to 15 noise bands. `compare` averages the level difference over 24 bands and steps of 10 ms. Noise never repeats exactly, so it also prints how far two seeds of the recipe are from each other: a result close to that number can't get better. The limit is 6 dB, or that number plus half a dB where it is higher. It also fails when a clear partial is missing or off by more than about a third of a semitone, when the sound comes more than 10 ms early or late, or when length or loudness differ much.

A pass proves little about a quiet, thin or rhythmic feature on top of noise: removing every creak from a dragging door still came close to the limit. Look for the features the person named in the picture, one by one.

| What you see | What to do |
|---|---|
| A clear horizontal line in the WAV is missing or stops early | Add or extend a `tone`; read its pitch with `measure` |
| Many tones share few percent of the energy | It is noise: fit again with fewer, `fit IN OUT 4` |
| The WAV is made of separate knocks, the formula is a hiss | Replace the bands by `grains` with the count, pitches and span you see, or raise `density` |
| A low push at the start became a low hum | Delete the lowest bands, add `thump` |
| The start is soft or doubled | Shorten the first step of the envelopes to 1-2 ms; give elements that start together the same `at` |
| A tone is reported missing or off pitch | Correct its `hz`; for two close partials add the second one |
| Equal peak, but different loudness | One sample decides the peak. Try another `seed`, or adjust the strongest element |
| The WAV holds several sounds | `cut IN.wav OUT.wav FROM_MS TO_MS` each of them, fit them singly, and let the game time them |

Look at the picture after every change. Keep a change only if `compare` or the picture got better.

## In a game

Copy `se.hpp` into the game and keep the recipes as text data. At start, away from the audio thread:

```cpp
#include <snd/sonus.h>
#include "se.hpp"

std::string why;
const se::Sound sound = se::parse(text, why);              // why is empty when it was understood
std::vector<float> samples = se::render(sound, 48000);     // a variation: render(sound, 48000, sound.seed + 1)

float* channel[1] = {samples.data()};                      // the samples must outlive the buffer
const snd_user_buffer_desc desc{channel, 1, (uint32_t)samples.size(), 48000, SND_USER_BUFFER_STATIC, 0, 0};
snd_user_buffer_handle buffer = snd_create_user_buffer(sonus, &desc);
snd_play_user_buffer_ex(sonus, buffer, SND_ID_NONE, volume, pitch, snd_emitter_handle{0}, nullptr);
```

Rendering takes a few milliseconds per sound, and up to a few tens for one of two seconds with 40 lines, so do it once. Sonus plays a mono buffer without an emitter in the middle: each side gets 0.707 of it. Sounds that repeat quickly need three or four seeds, taken in turn; the timing written into a recipe stays the same in all of them. The game decides when to play; only the sound itself is in the recipe. A game that already has a sound synthesis of its own keeps it: hand over the recipe as a target for that instead of adding a second engine, unless its owner wants this one.
