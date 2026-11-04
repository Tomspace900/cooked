#!/usr/bin/env bash
# Images réellement présentées par l'app (toutes couches, SurfaceView Skia comprise) pendant N secondes.
# `dumpsys gfxinfo` ne voit pas les SurfaceView : on passe par les timestats de SurfaceFlinger.
#   scripts/bench/layer-fps.sh [secondes]
set -euo pipefail
SECONDS_WINDOW="${1:-10}"
adb shell dumpsys SurfaceFlinger --timestats -enable -clear > /dev/null
sleep "$SECONDS_WINDOW"
adb shell dumpsys SurfaceFlinger --timestats -dump \
  | awk -v w="$SECONDS_WINDOW" '/^layerName = / {name=$0} /^totalFrames = / && name ~ /cooked/ {sub(/^layerName = /, "", name); printf "%6.1f img/s  %s\n", $3 / w, name}'
adb shell dumpsys SurfaceFlinger --timestats -disable > /dev/null
