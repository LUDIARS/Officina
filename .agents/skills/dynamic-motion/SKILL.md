---
name: dynamic-motion
description: Let a 3D character follow its motion with a body that has weight instead of copying the keys - a dynamic mode to switch on and off, computed every frame in the browser. Joints have strength and inertia, a change of motion keeps the speed there is, feet that stand don't slide and take a step of their own when she is stopped, hips give on landing, hair and skirt swing. Use when a walk slides or floats, when motions are switched and the figure jumps or skates, when a clip looks stiff or weightless, when hair and cloth of a .glb have to move without baking, or to measure sliding feet and jolts (ダイナミックモード, 物理モーション, 動きに重さを出す, 足が滑る, 足の接地, 急に止まる, 動きの切り替え, モーションブレンド, 髪の揺れ, スカートの揺れ, 慣性). Not for making the motion itself (character-modelling has key poses and walks), not for ragdolls, falls, pushes or contact with things in a scene, and not an engine's physics.
---

# A body that follows its motion

A clip says where every joint should be. Played as it is, a figure has no weight: cut from a walk to standing and her feet skate into place. With the dynamic mode on, the clip is only the wish. Each joint goes there with the strength and the weight it has, and the feet hold the floor.

Everything is in `scripts/livekit`, plain JavaScript without dependencies, for a page, for Node and for reading. Run from the repository root; `S=.agents/skills/dynamic-motion`.

## Use it

```js
import { readGlb } from './livekit/glb.js';
import { Player } from './livekit/player.js';
const { sk, clips, skin } = readGlb(bytes);                                // bones named as in VRM 1.0, or readGlb(bytes, { 'mixamorigHips': 'hips', ... })
const P = new Player(sk, { skin, follow: character.follow });              // follow: the rules for skirt and coat in character.json
P.play(clips.walk);                                                        // later: P.play(clips.bow) joins where she stands, at any moment
const { D, P: places } = P.step(seconds);                                  // every frame: turns from rest in the room, and places, of every bone
P.set({ dynamic: { on: false } });                                         // the motion as it is, with a cross-fade of .25 s between two
```

`sk.local(D, i)` gives the turn a file or an engine wants. For three.js, for a character made of formulas, and for the settings see [references/use.md](references/use.md).

A page to try it, with characters of `formula-character` inside:

```bash
node $S/scripts/page.mjs work/dynamic.html .agents/skills/formula-character/example/stargazer.json .agents/skills/formula-character/example/courier.json
```

## What happens in a step

Always 1/120 second, however fast the screen is.

1. **Change of motion.** What is now and what is wanted lie apart. That gap closes in .3 to .85 s, the longer the wider it is, and begins with the speed every joint has. So nothing stops dead and nothing jumps.
2. **Joints.** Each is a spring towards its wanted turn. It knows 86 % of the speed of the motion in advance; the rest is lag. Trunk slow and calm, arms loose. Limits on the speed-up are its strength. When the body below a joint starts or stops, what hangs on it is carried along: the trunk tips when she halts.
3. **Hips** are a weight on the legs: across calm, up and down with give, so a landing goes into the knees.
4. **Feet.** A sole that is low and slow in the motion stands, and then the heel or ball it stands on stays where it is. If a standing foot is more than 35 mm or 17 degrees from where it belongs, she lifts it and takes a step, one foot at a time, while the hips go over the other. A foot that was in the air at the cut flies on and comes down. The legs are solved to the feet, so knees are always right.
5. **Floor.** A figure whose key poses let her float or sink a little is put onto the floor. In a real jump (the hips fall freely) she isn't pulled down.
6. **Hair, skirt, scarf** hang on the result: a light weight on a spring per bone, hanging down a while after the head has tipped, pushed by the legs, and laid outside the body last. The numbers are those of `swing` and `hang` in `character-modelling`, per second instead of per frame, so the swing is as wide as in a baked clip.

## Order of work

1. **Look first, switched off.** A wrong pose stays wrong with weight. Joints that bend the wrong way, a hand in the skirt, a walk with wide feet: cure them in the clip.
2. **Measure.** `node $S/scripts/measure.mjs character.glb character.json` plays walking, a sudden stop, turning round, turning back half-way, a bow, a bow broken off by a wave, and the file's own clip, with and without, and prints for each:
   - `slide_mm`, `longest_slide_mm`: way the soles move across the floor while they touch it. Above 20 mm in one piece the eye sees it;
   - `jolt`, `jolt_at`, `jolt_of`: the largest change of speed of a joint between two frames (m/s). Landing feet make about 1; much more in an arm or the trunk is a jump;
   - `body_rests_after_s`, `swing_rests_after_s`: how long she goes on moving after the last motion has ended;
   - `hair_in_body`, `skirt_in_legs`: per cent of the vertices that lie deeper than 4 mm in the body, over all frames;
   - `ms_mean`, `ms_95`: time for a frame.
3. **Cut in the worst place,** not at the seam: in the middle of a step, half-way round. That is what players do.
4. **Tune** with three numbers, one at a time: `strength`, `weight`, `damping`. 1 is a light, lively figure of about her size. Heavier people: `weight` 1.4, `strength` .8. Robots and soldiers: `strength` 1.6, `weight` .4.
5. **Mark what has to be met.** A clip may carry `exact: [[from, to]]` in seconds: a hand on a door, a strike, clapping. There trunk and arms are where the keys have them, and it blends in and out in a tenth of a second. Without it a fast arm comes late by its lag.
6. **Look again** in the target, at its frame rate. Show the person both side by side; whether the weight suits the character is their call.

## Don't

- Don't use it to hide a bad clip.
- Don't turn `swing` of a clip into keys and let it swing here as well: export the clip without it, or hair moves twice. Chains that this skill swings ignore their keys.
- Don't blend two motions yourself before you give them to it. Cut; the body does the rest.
- Don't send a second character through the same `Player`. Each needs its own.
- Don't call the result a simulation of a human body. Weights are shares from a table, strength is a feeling put into numbers.

## Tried and not tried

Tried in Node: both characters of `character-modelling` as `.glb`, and both of `formula-character`; the scenes of `measure.mjs`; sixteen minutes of cuts at random moments with random settings and frames of 7 ms to 1.1 s. About 1 ms for a frame in that container, more while it was busy. **Not tried:** a browser, a phone, three.js itself (the adapter was tested with objects of the same form), a game engine, slopes and stairs (the floor is flat at 0), more than two legs, several characters at once, motion capture. `docs/validation.md` has the numbers.
