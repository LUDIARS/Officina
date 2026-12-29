#!/usr/bin/env bash
# The whole path on three made-up sounds, about ten seconds after setup.sh:
#   sketch -> WAV -> (a person would listen here) -> formula fitted from that WAV -> checks -> Sonus
#   try.sh [FOLDER]      default work/sonus-se/try
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
bin="${SE_OUT:-$root/work/sonus-se}/bin"
to="${1:-$root/work/sonus-se/try}"
[ -x "$bin/sonus_se" ] || bash "$here/../scripts/setup.sh" --no-sonus
mkdir -p "$to"
for name in confirm page ignite; do
  "$bin/sonus_se" check "$here/$name.se"
  "$bin/sonus_se" render "$here/$name.se" "$to/$name.wav"
  "$bin/sonus_se" fit "$to/$name.wav" "$to/$name.se"
  "$bin/sonus_se" check "$to/$name.se"
  "$bin/sonus_se" compare "$to/$name.wav" "$to/$name.se"
  "$bin/sonus_se" pair "$to/$name.wav" "$to/$name.se" "$to/$name.pair.wav"
done
"$bin/sonus_se" picture "$to/all.png" "$to/confirm.wav" "$to/confirm.se" "$to/page.wav" "$to/page.se" "$to/ignite.wav" "$to/ignite.se"
if [ -x "$bin/sonus_play" ]; then "$bin/sonus_play" "$to/sonus" "$to/confirm.se" "$to/page.se" "$to/ignite.se"
else echo "NOT RUN: playing through Sonus (scripts/setup.sh builds it)"; fi
echo "done: $to"
