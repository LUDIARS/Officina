# Out of the scene and back

## Taking originals out

`extract_units.py` reads each target as it is stored: the object, its children and collections it places, merged into one mesh in real metres. Lights, curves, texts, cameras and hidden objects below the target are not part of it: they stay in the scene and are attached to the new object. It prints them, and modifiers it didn't apply. If a modifier makes the visible shape (mirror, array, an older distance switch), decide with the person whether to apply it in a copy of the scene first.

Do this once, on the machine that holds the scene. Units added to `job.json` later can be extracted later; those already there are kept. If the scene reaches you in pieces, check its hash after joining.

## Putting parts back

`apply_scene.py` writes a new file and never the scene itself. For every unit it compares the object in the scene with the extracted original:

- same shape: replaced, at the place where the object stands **now**;
- other shape: left alone and listed. After you looked at it, `--force "unit;unit"` replaces it anyway;
- missing, hidden, not drawn, linked from another file, or shown only through a collection that something else places: left alone and listed. `--force` doesn't change that.

Replaced originals stay in the new file under "LOD originals (hidden)" as `before | <name>`. The new object keeps the name, collections and custom properties of the target, so tools that look it up by name still find it. The names of its former children are gone. If something else also places the target's collection, those copies change level with the original; the report names them. Its scale is 1, its parent, constraints and modifiers are not carried over; the report says where that happened. Materials with a name the scene knows are the scene's own.

Each new object has the modifier "LOD switch": 0 = by distance, 1, 2, 3 = fixed level. The node group "LOD distance scale" multiplies all distances; for a long lens use focal length in mm / 17.5 (vertical 60 degrees = 1). Blender switches without the 5 % margin, since it draws single frames.

## Checking

`check_scene.py` opens before and after, counts every replaced object at every level against its receipt, makes sure that place, face count and visibility of everything else are unchanged, and draws both files from the cameras you name (separated by `;`) and from the front quarter of up to six replaced objects (`--closeups N`). A close-up can be blocked by a neighbour. On a large scene every picture takes 10 to 20 seconds, and even a small one adds up with six close-ups, before and after; `--closeups 2` is enough while trying things out. For other angles, add cameras to a copy of the scene and apply to that copy. Then look for what it can't know:

- **Doubles.** Scenes often have separate helper objects near an original: a window pane, a sign, interior pieces. The new shape may now overlap them. Look at every kind of replaced object up close, not only from the main camera.
- Layers that are added only at render time, and scripts that expect the old mesh.
- Which side of the road, facing, and height: objects from another tool may face the other way.

## Target engines

Check how the engine's importer really behaves before promising anything. In two engines tried so far the `.glb` importer read only the first level of a file with three, which is why every level is its own file here. Also seen: no automatic switching, meshes merged only by material name, and occlusion, glow and transparency ignored. A software renderer proves that a model draws correctly, not how fast it is.

## When a scene file won't open

Keep the original untouched and work on a copy. A `.blend` is a series of blocks, compressed in frames; when only the end is missing, most objects can usually still be recovered, with the last images lost. Say what is missing before anyone builds on it.
