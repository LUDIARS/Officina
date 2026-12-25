#!/usr/bin/env bash
# Prepares Blender (as a Python module from PyPI) in an empty Linux container. Safe to run again.
#   setup.sh [BPY_VERSION]     default 4.3.0. Use the version named in job.json; it must not be older than the one that saved the scene.
# The result goes to $LOD_VENV, by default work/lod-venv in this repository (ignored by Git, about 1.3 GB).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
version="${1:-4.3.0}"
case "$version" in 4.3) version=4.3.0 ;; 4.5) version=4.5.9 ;; 5.0) version=5.0.1 ;; esac      # as written in job.json
venv="${LOD_VENV:-$root/work/lod-venv}"
case "$version" in
  4.[3-5].*|5.0.*) py=3.11 ;;
  *) echo "These scripts were tried with Blender 4.3, 4.5 and 5.0, not $version" >&2; exit 2 ;;
esac
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' || { echo "Node 20 or newer is needed" >&2; exit 2; }
mkdir -p "$(dirname "$venv")"
free_mb=$(df -Pm "$(dirname "$venv")" | awk 'NR==2{print $4}')
[ "$free_mb" -ge 3000 ] || { echo "Less than 3 GB of disk is free ($free_mb MB)" >&2; exit 2; }
if [ -x "$venv/bin/python" ] && "$venv/bin/python" -I -c "import importlib.metadata as m,sys; sys.exit(m.version('bpy')!='$version')" 2>/dev/null; then
  echo "already installed"
else
  [ ! -e "$venv" ] || { echo "$venv holds something else (another version or a broken install). Remove it or set LOD_VENV." >&2; exit 2; }
  if command -v uv >/dev/null; then
    uv venv -q --python "$py" "$venv"
    uv pip install -q --python "$venv/bin/python" -r "$here/requirements.txt" "bpy==$version"
  elif command -v "python$py" >/dev/null; then
    "python$py" -m venv "$venv"
    "$venv/bin/python" -m pip install -q --disable-pip-version-check -r "$here/requirements.txt" "bpy==$version"
  else
    echo "Python $py is needed for Blender $version, and neither python$py nor uv is here" >&2; exit 2
  fi
fi
lib=$(find "$venv" -name '__init__*.so' -path '*bpy*' | head -1)
lost=$(ldd "$lib" 2>/dev/null | awk '/not found/{print $1}' | sort -u | tr '\n' ' ' || true)
[ -z "$lost" ] || { echo "System libraries are missing: $lost(on Debian or Ubuntu: libx11-6 libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libice6 libgl1 libegl1 libgomp1)" >&2; exit 3; }
"$venv/bin/python" -I - <<'PY'
import os, sys, bpy, numpy, scipy
from mathutils.bvhtree import BVHTree
print('Blender', bpy.app.version_string, 'numpy', numpy.__version__, 'scipy', scipy.__version__)
sys.stdout.flush()
os._exit(0)
PY
echo "ready: $venv/bin/python, $(nproc) cores, $(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo) MB of memory free"
