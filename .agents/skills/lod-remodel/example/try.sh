#!/usr/bin/env bash
# Runs the whole method on the made-up street, with two workers at the same time: one on the job folder itself, one on a
# packed copy, the way a session without the shared folder would work. About two minutes on four cores. Needs setup.sh first.
#   try.sh NEW_FOLDER
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tools="$here/../scripts"
job="${1:?usage: try.sh NEW_FOLDER}"
[ ! -e "$job" ] || { echo "Already there: $job" >&2; exit 2; }
venv="${LOD_VENV:-$(cd "$here/../../../.." && pwd)/work/lod-venv}"
py() { "$venv/bin/python" -I "$@" | grep -v '^Fra:\|^Saved: \|^ *Time: \|^Info: \|^$' || [ "${PIPESTATUS[0]}" -eq 0 ]; }
units() { node "$tools/units.mjs" "$@"; }
mkdir -p "$job"
cp -r "$here/recipes" "$job/"
version="$("$venv/bin/python" -I -c 'import importlib.metadata as m; print(".".join(m.version("bpy").split(".")[:2]))')"
sed "s/\"blender\": \"[^\"]*\"/\"blender\": \"$version\"/" "$here/job.json" > "$job/job.json"
py "$here/make_scene.py" "$job/street.blend"
py "$tools/extract_units.py" --scene "$job/street.blend" --job "$job"
units plan --job "$job"
units pack --job "$job" --only post-b,bench --out "$job/away"
units work --job "$job" --worker home --jobs 1 --only house,post-a,lamp & first=$!
units work --job "$job/away" --worker away --jobs 1 & second=$!
wait "$first"; wait "$second"
cp -r "$job/away/results/." "$job/results/"
units collect --job "$job"
py "$tools/join_units.py" --job "$job"
py "$tools/apply_scene.py" --scene "$job/street.blend" --job "$job" --out "$job/outputs/street-r1.blend"
py "$tools/check_scene.py" --before "$job/street.blend" --after "$job/outputs/street-r1.blend" --job "$job" --cameras "Street view" --closeups 2 --size 640x360 --samples 12
echo "Look at $job/results/*/*/sheet.png and $job/outputs/*.png"
