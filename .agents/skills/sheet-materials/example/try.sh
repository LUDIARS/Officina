#!/usr/bin/env bash
# From the sheets and models of character-modelling's example to maps and textured models. About a minute and a half on four cores.
#   try.sh FOLDER_OF_character-modelling/example/try.sh NEW_FOLDER
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; tools="$here/../scripts"; from="${1:?usage: try.sh DONE_CHARACTER_FOLDER NEW_FOLDER}"; job="${2:?usage: try.sh DONE_CHARACTER_FOLDER NEW_FOLDER}"
[ ! -e "$job" ] || { echo "Already there: $job" >&2; exit 2; }
venv="${LOD_VENV:-$(cd "$here/../../../.." && pwd)/work/lod-venv}"; py() { "$venv/bin/python" -I "$@"; }
for who in courier:1.415 stargazer:1.507; do
  name="${who%:*}"; map="$job/$name"; echo "== $name"; mkdir -p "$map"
  py "$tools/regions.py" read "$from/$name/sheet.png" --height "${who#*:}" --out "$map" | tail -1
  cp "$here/$name.map.json" "$map/map.json"; py "$tools/regions.py" check "$map/map.json" | grep -v '^note'; py "$tools/regions.py" draw "$map/map.json" > /dev/null
  py "$tools/texture.py" sheet "$map/map.json"
  py "$tools/texture.py" bake "$map/map.json" --glb "$from/$name/out/character.glb" --parts "$from/$name/out/parts.npz" --out "$map/textured.glb"
done
echo "Now look at $job/*/*.png"
