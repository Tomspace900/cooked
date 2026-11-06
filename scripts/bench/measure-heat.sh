#!/usr/bin/env bash
# Mesure de chauffe et de fluidité de la Phase 0 (D-020), sur le Pixel relié par adb sans fil.
#
#   scripts/bench/measure-heat.sh [minutes] [paramètres de l'écran-banc]
#   scripts/bench/measure-heat.sh 10 "loops=on&blur=0"
#   scripts/bench/measure-heat.sh 10 "scene=dish"          # goo du plat en continu (écran d'accueil), sans geste
#
# Le script lit la température batterie et l'état thermique, remet à zéro les compteurs d'images, ouvre
# l'écran-banc, joue des gestes réalistes (pages, toucher, jeter, tirer) pendant N minutes, puis relit tout.
# À lancer sur une build release (pnpm android:release), téléphone NON branché au secteur.
set -euo pipefail

MINUTES="${1:-10}"
PARAMS="${2:-loops=on}"
# Mesures sur « Cooked dev » (démo de 40 bulles sur `dev`) ; COOKED_PKG et COOKED_SCHEME pour une autre app.
PKG="${COOKED_PKG:-fr.thomasgendron.cooked.dev}"
SCHEME="${COOKED_SCHEME:-cookeddev}"
OUT_DIR="$(cd "$(dirname "$0")/../.." && pwd)/docs/bench"
STAMP="$(date +%Y-%m-%d_%H%M)"
REPORT="$OUT_DIR/heat-$STAMP.md"
mkdir -p "$OUT_DIR"

battery_temp() { adb shell dumpsys battery | awk -F': ' '/temperature/ {printf "%.1f", $2/10}'; }
thermal_status() { adb shell dumpsys thermalservice | awk -F': ' '/Thermal Status/ {print $2; exit}'; }
powered() { adb shell dumpsys battery | awk -F': ' '/(AC|USB|Wireless) powered/ && $2=="true" {print "oui"; found=1} END {if (!found) print "non"}'; }

SIZE=$(adb shell wm size | awk -F': ' '/Physical size/ {print $2}' | tr -d '\r')
WIDTH=${SIZE%x*}
DENSITY=$(adb shell wm density | awk -F': ' '/Physical density/ {print $2}' | tr -d '\r')
SCALE=$(echo "$WIDTH / 390" | bc -l)
TOP=$(echo "$DENSITY / 160 * 48" | bc -l)

# Cadre 390 → pixels de l'écran.
px() { printf "%.0f" "$(echo "$1 * $SCALE" | bc -l)"; }
py() { printf "%.0f" "$(echo "$TOP + $1 * $SCALE" | bc -l)"; }
swipe() { adb shell input swipe "$(px "$1")" "$(py "$2")" "$(px "$3")" "$(py "$4")" "$5"; }
tap() { adb shell input tap "$(px "$1")" "$(py "$2")"; }

if [ "$(powered)" = "oui" ] && [ "${ALLOW_POWERED:-0}" != "1" ]; then
  echo "Le téléphone est branché : la charge fausse la température. Débranche-le et relance." >&2
  exit 1
fi

T0=$(battery_temp)
S0=$(thermal_status)
adb shell am force-stop "$PKG"
adb shell svc power stayon true
URL="$SCHEME://bench?$PARAMS"
if [[ "$PARAMS" == *"scene=dish"* ]]; then URL="$SCHEME://"; fi
adb shell am start -W -a android.intent.action.VIEW -d "'$URL'" "$PKG" > /dev/null  # guillemets internes : le shell distant couperait l'URL au &
sleep 3
adb shell dumpsys gfxinfo "$PKG" reset > /dev/null
# La matière Skia est une SurfaceView : gfxinfo ne la voit pas, SurfaceFlinger si.
adb shell dumpsys SurfaceFlinger --timestats -enable -clear > /dev/null

END=$(( $(date +%s) + MINUTES * 60 ))
CYCLES=0
while [ "$(date +%s)" -lt "$END" ]; do
  if [[ "$PARAMS" != *"scene=dish"* ]]; then
    tap 100 296; sleep 1.2           # crèmerie : d'où je le sais
    swipe 300 520 60 520 180; sleep 1.5   # vers le magasin
    tap 104 236; sleep 0.8           # prendre des légumes
    tap 284 252; sleep 0.8           # prendre de la crèmerie
    tap 196 606; sleep 0.8           # prendre la lessive
    swipe 60 520 320 520 180; sleep 2     # retour au frigo : rangement
    swipe 292 560 360 380 90; sleep 2     # jeter une bulle du placard
    swipe 100 566 120 600 900; sleep 1.5  # glisser lentement (déposer)
  else
    sleep 7
    tap 20 520                       # toucher le vide : garde l'écran allumé sans rien déclencher
  fi
  sleep 3                            # repos : rien ne bouge
  CYCLES=$((CYCLES + 1))
done

# Couche Skia : images présentées, perdues, moyenne et percentiles du temps entre deux images.
SKIA=$(adb shell dumpsys SurfaceFlinger --timestats -dump | awk -v pkg="$PKG" '
  /^layerName = / { keep = index($0, pkg) > 0 && index($0, "SurfaceView") > 0 }
  keep && /^(totalFrames|droppedFrames|averageFPS) = / { print }
  keep && /^present2present histogram/ { getline; n = split($0, bins, " "); total = 0
    for (i = 1; i <= n; i++) { split(bins[i], kv, "ms="); ms[i] = kv[1]; c[i] = kv[2]; total += kv[2] }
    acc = 0; p50 = p95 = p99 = "";
    for (i = 1; i <= n; i++) { acc += c[i]
      if (p50 == "" && acc >= total * 0.50) p50 = ms[i]
      if (p95 == "" && acc >= total * 0.95) p95 = ms[i]
      if (p99 == "" && acc >= total * 0.99) p99 = ms[i] }
    printf "present2present p50 = %s ms, p95 = %s ms, p99 = %s ms\n", p50, p95, p99 }')
adb shell dumpsys SurfaceFlinger --timestats -disable > /dev/null
GFX=$(adb shell dumpsys gfxinfo "$PKG" | grep -E "Total frames rendered|Janky frames|50th percentile|90th percentile|95th percentile|99th percentile|Number Missed Vsync|Number Slow UI thread|Number Frame deadline missed" | sed 's/^ *//')
T1=$(battery_temp)
S1=$(thermal_status)
adb shell svc power stayon false

{
  echo "# Mesure de chauffe : $STAMP"
  echo
  echo "- Paramètres : \`$PARAMS\`, $MINUTES min, $CYCLES cycles de gestes"
  echo "- Écran : $SIZE, densité $DENSITY"
  echo "- Température batterie : $T0 °C → $T1 °C"
  echo "- État thermique : $S0 → $S1"
  echo
  echo
  echo "Matière (couche Skia) :"
  echo '```'
  echo "$SKIA"
  echo '```'
  echo
  echo "Interface React Native (bandeau, textes) :"
  echo '```'
  echo "$GFX"
  echo '```'
} > "$REPORT"
cat "$REPORT"
