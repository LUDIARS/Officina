#!/usr/bin/env bash
# Builds the tools of this skill. Safe to run again.
#   setup.sh              sonus_se (a few seconds, only a C++20 compiler) and then Sonus and sonus_play (about a minute on four cores)
#   setup.sh --no-sonus   only sonus_se
# Sonus is the submodule third_party/sonus at the commit recorded in this repository. SONUS_DIR=<checkout> uses another one.
# Results: work/sonus-se/bin (ignored by Git), or $SE_OUT.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
tools="$here/../tools"
out="${SE_OUT:-$root/work/sonus-se}"
mkdir -p "$out/bin"
cxx="${CXX:-}"
for c in g++ clang++; do [ -n "$cxx" ] || ! command -v "$c" >/dev/null || cxx="$c"; done
[ -n "$cxx" ] || { echo "A C++20 compiler (g++ or clang++) is needed" >&2; exit 2; }
"$cxx" -std=c++20 -O2 -o "$out/bin/sonus_se" "$tools/sonus_se.cpp"
echo "ready: $out/bin/sonus_se"
[ "${1:-}" != "--no-sonus" ] || exit 0

sonus="${SONUS_DIR:-$root/third_party/sonus}"
if [ ! -f "$sonus/CMakeLists.txt" ] && [ -z "${SONUS_DIR:-}" ]; then
  git -C "$root" submodule update --init --depth 1 third_party/sonus || true
fi
[ -f "$sonus/CMakeLists.txt" ] || { echo "Sonus isn't here and couldn't be fetched. Everything except the check through Sonus works without it: report that check as not run." >&2; exit 3; }
command -v cmake >/dev/null || { echo "cmake 3.24 or newer is needed for Sonus" >&2; exit 3; }
kind=make; ! command -v ninja >/dev/null || kind=ninja
build="$out/build-$kind"  # a build folder belongs to one of the two
cmake -S "$tools" -B "$build" $([ "$kind" = make ] || echo "-G Ninja") -DCMAKE_BUILD_TYPE=Release -DCMAKE_CXX_COMPILER="$cxx" -DSONUS_DIR="$sonus" >"$out/build.log" 2>&1 \
  && cmake --build "$build" --target sonus_play -j "$(nproc 2>/dev/null || echo 2)" >>"$out/build.log" 2>&1 \
  || { tail -20 "$out/build.log" >&2; echo "Sonus didn't build; the whole log is $out/build.log" >&2; exit 3; }
cp "$build/sonus_play" "$out/bin/sonus_play"
echo "ready: $out/bin/sonus_play (Sonus $(git -C "$sonus" rev-parse --short HEAD 2>/dev/null || echo unknown))"
