#!/usr/bin/env bash
# The whole way with both made-up characters side by side: sheet, measuring, building, comparing, checks, movement, pictures, and a
# short clip of motion. About three minutes on four cores. Needs lod-remodel/scripts/setup.sh first.
#   try.sh NEW_FOLDER
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; tools="$here/../scripts"
job="${1:?usage: try.sh NEW_FOLDER}"; [ ! -e "$job" ] || { echo "Already there: $job" >&2; exit 2; }
venv="${LOD_VENV:-$(cd "$here/../../../.." && pwd)/work/lod-venv}"
py() { "$venv/bin/python" -I "$@" 2>&1 | grep -v '^Fra:\|^Saved: \|^ *Time: \|^Info: \|^$\|glTF\|Draco\|INFO' || [ "${PIPESTATUS[0]}" -eq 0 ]; }
one() {
  local who="$1" tall="$2" dir="$job/$1"; mkdir -p "$dir/previews"
  py "$here/${who}_sheet.py" "$dir/sheet.png"
  py "$tools/views.py" read "$dir/sheet.png" --height "$tall" --json "$dir/sheet.json" --out "$dir/previews/sheet.png"
  py "$tools/build.py" --recipe "$here/$who.py" --out "$dir/out"
  py "$tools/views.py" compare "$dir/sheet.png" --glb "$dir/out/character.glb" --height "$tall" --json "$dir/compare.json" --out "$dir/previews/compare.png"
  node "$tools/check_glb.mjs" "$dir/out/character.glb" "$here/$who.json"
  py "$tools/movement.py" --glb "$dir/out/character.glb" --parts "$dir/out/parts.npz" --want "$here/$who.json" --json "$dir/movement.json"
  py "$tools/pictures.py" --glb "$dir/out/character.glb" --want "$here/$who.json" --out "$dir/previews" --samples 8
  py "$tools/animate.py" --blend "$dir/out/character.blend" --clip "$here/${who}_clip.py" --out "$dir/motion"
  py "$tools/pictures.py" --glb "$dir/motion/clip.glb" --out "$dir/previews" --only film --samples 3 --size 420
}
one courier 1.42 > "$job.courier.log" 2>&1 & first=$!
one stargazer 1.50 > "$job.stargazer.log" 2>&1 & second=$!
ok=0; wait "$first" || ok=1; wait "$second" || ok=1
for who in courier stargazer; do echo "== $who"; mv "$job.$who.log" "$job/$who/log.txt"; grep -E '^(note|ERROR|The file|front|side|back)|new \(' "$job/$who/log.txt" | cut -c1-200; done
[ "$ok" -eq 0 ] || { echo "Something failed, see log.txt" >&2; exit 1; }
echo "Now look at $job/*/previews/"
