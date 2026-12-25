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
