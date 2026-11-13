#!/usr/bin/env bash
# Charge CPU de Cooked sur une fenêtre de N secondes : toute l'app et le thread UI (là où tournent les worklets
# et l'enregistrement Skia). L'écran est gardé allumé par une touche que l'app ignore (Maj gauche).
#   scripts/bench/ui-cpu.sh "<url>" [attente avant mesure, s] [fenêtre, s]
#   scripts/bench/ui-cpu.sh "cookeddev://fridge?loops=on" 15 20
set -euo pipefail
URL="$1"; WAIT="${2:-15}"; WINDOW="${3:-20}"; PKG="${COOKED_PKG:-fr.thomasgendron.cooked.dev}"
keep() { local end=$(( $(date +%s) + $1 )); while [ "$(date +%s)" -lt "$end" ]; do adb shell input keyevent 59; sleep 4; done; }
ticks() { adb shell cat "/proc/$1/stat" | awk '{print $14+$15}'; }
adb shell input keyevent KEYCODE_WAKEUP
adb shell am force-stop "$PKG"
adb shell "am start -W -a android.intent.action.VIEW -d '$URL' $PKG" > /dev/null
keep "$WAIT"
PID=$(adb shell pidof "$PKG" | tr -d '\r')
A0=$(ticks "$PID"); U0=$(ticks "$PID/task/$PID")
keep "$WINDOW"
A1=$(ticks "$PID"); U1=$(ticks "$PID/task/$PID")
echo "$URL : app $(echo "scale=1; ($A1 - $A0) / $WINDOW" | bc) %, thread UI $(echo "scale=1; ($U1 - $U0) / $WINDOW" | bc) % d'un cœur"
