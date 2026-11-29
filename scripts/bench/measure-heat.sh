#!/usr/bin/env bash
# Mesure de chauffe et de fluidité de la Phase 0 (D-020), sur le Pixel relié par adb sans fil.
#
#   scripts/bench/measure-heat.sh [minutes] [paramètres du frigo]
#   scripts/bench/measure-heat.sh 10 "loops=on&blur=0"
#   scripts/bench/measure-heat.sh 10 "scene=dish&hour=19.75"   # écran du plat (Phase 2), gestes du plat
#   PORTAL=1 scripts/bench/measure-heat.sh 10                    # chez toi, plus un aller-retour au plat par le portail
#   PORTAL=1 AGENT=1 scripts/bench/measure-heat.sh 10            # plus une question à l'agent par cycle (Phase 3)
#   scripts/bench/measure-heat.sh 10 "scene=cook"                # la cuisine du plat au centre, un minuteur lancé (Phase 4)
#
# Le script lit la température batterie et l'état thermique, remet à zéro les compteurs d'images, ouvre
# le frigo, joue des gestes réalistes (pages, toucher, jeter, tirer) pendant N minutes, puis relit tout.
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

# Cadre 390 → pixels de l'écran. Le frigo garde l'estimation de la Phase 1 (48 dp), pour des mesures comparables ;
# le plat se place sous la vraie barre d'état, comme l'app (`insets.top`).
px() { printf "%.0f" "$(echo "$1 * $SCALE" | bc -l)"; }
py() { printf "%.0f" "$(echo "$TOP + $1 * $SCALE" | bc -l)"; }
swipe() { adb shell input swipe "$(px "$1")" "$(py "$2")" "$(px "$3")" "$(py "$4")" "$5"; }
tap() { adb shell input tap "$(px "$1")" "$(py "$2")"; }
STATUS=$(adb shell dumpsys window | grep -m1 -oE "statusBars frame=\[0,0\]\[[0-9]+,[0-9]+\]" | grep -oE "[0-9]+\]$" | tr -d ']')
FRAME_H=$(echo "(${SIZE#*x} - ${STATUS:-0}) / $SCALE" | bc -l)
dy() { printf "%.0f" "$(echo "${STATUS:-0} + $1 * $SCALE" | bc -l)"; }
dswipe() { adb shell input swipe "$(px "$1")" "$(dy "$2")" "$(px "$3")" "$(dy "$4")" "$5"; }
dtap() { adb shell input tap "$(px "$1")" "$(dy "$2")"; }
# Une humeur se pose au-dessus de l'agent : sa hauteur dépend de l'écran (DISH.moods dans src/design/tokens.ts).
MOOD_Y=$(printf "%.0f" "$(echo "$FRAME_H - 180" | bc -l)")
# L'agent, en bas au centre, sur les trois écrans.
AGENT_Y=$(printf "%.0f" "$(echo "$FRAME_H - 30" | bc -l)")

if [ "$(powered)" = "oui" ] && [ "${ALLOW_POWERED:-0}" != "1" ]; then
  echo "Le téléphone est branché : la charge fausse la température. Débranche-le et relance." >&2
  exit 1
fi

# L'écran doit être allumé et déverrouillé : sinon l'app ne dessine rien et la mesure ne vaut rien.
adb shell input keyevent 224
if adb shell dumpsys window | grep -q "isKeyguardShowing=true"; then
  echo "Le téléphone est verrouillé : déverrouille-le, puis relance aussitôt (l'écran reste éteint jusque-là)." >&2
  exit 1
fi

T0=$(battery_temp)
S0=$(thermal_status)
adb shell am force-stop "$PKG"
# L'écran reste allumé par une activité régulière (touche Maj, sans effet dans l'app), pas par un réglage système.
awake() { adb shell input keyevent 59; }
awake
URL="$SCHEME://fridge?$PARAMS"
if [[ "$PARAMS" == *"scene=dish"* ]]; then URL="$SCHEME://?$PARAMS"; fi
if [[ "$PARAMS" == *"scene=cook"* ]]; then URL="$SCHEME://"; fi
adb shell am start -W -a android.intent.action.VIEW -d "'$URL'" "$PKG" > /dev/null  # guillemets internes : le shell distant couperait l'URL au &
sleep 3
# La cuisine : toucher le noyau l'ouvre (portail), toucher la bulle de l'étape lance son minuteur (D-152).
STEP_BUBBLE_X=336
STEP_BUBBLE_Y=86
if [[ "$PARAMS" == *"scene=cook"* ]]; then
  dtap 195 330; sleep 3
  dtap "$STEP_BUBBLE_X" "$STEP_BUBBLE_Y"; sleep 1.5
fi
adb shell dumpsys gfxinfo "$PKG" reset > /dev/null
# La matière Skia est une SurfaceView : gfxinfo ne la voit pas, SurfaceFlinger si.
adb shell dumpsys SurfaceFlinger --timestats -enable -clear > /dev/null

END=$(( $(date +%s) + MINUTES * 60 ))
CYCLES=0
while [ "$(date +%s)" -lt "$END" ]; do
  if [[ "$PARAMS" == *"scene=cook"* ]]; then
    # Gestes de cuisine, autant d'allers que de retours : on revient toujours sur l'étape du minuteur.
    dtap 300 520; sleep 2                         # toucher à droite : l'étape suivante
    dtap 90 520; sleep 2                          # toucher à gauche : la précédente
    dswipe 300 520 60 520 180; sleep 2            # ← : l'étape suivante
    dswipe 60 520 300 520 180; sleep 2            # → : la précédente
    dtap "$STEP_BUBBLE_X" "$STEP_BUBBLE_Y"; sleep 1.5   # toucher la bulle qui tourne : refusé, elle frémit
    awake
  elif [[ "$PARAMS" != *"scene=dish"* ]]; then
    tap 100 296; sleep 1.2           # crèmerie : d'où je le sais
    swipe 300 520 60 520 180; sleep 1.5   # vers le magasin
    tap 104 236; sleep 0.8           # prendre des légumes
    tap 284 252; sleep 0.8           # prendre de la crèmerie
    tap 196 606; sleep 0.8           # prendre la lessive
    swipe 60 520 320 520 180; sleep 2     # retour au frigo : rangement
    swipe 292 560 360 380 90; sleep 2     # jeter une bulle du placard
    swipe 100 566 120 600 900; sleep 1.5  # glisser lentement (déposer)
    if [ "${PORTAL:-0}" = "1" ]; then
      dtap 347 26; sleep 3                # toucher le point : portail vers le plat (D-075)
      dtap 347 26; sleep 3                # et retour chez toi par le même point
    fi
    if [ "${AGENT:-0}" = "1" ]; then
      # Une question qui ne change rien (environ 0,011 € l'appel) : l'agent réfléchit, puis répond au bandeau.
      dtap 195 "$AGENT_Y"; sleep 1.2       # toucher l'agent : écrire
      adb shell input text "'il%sme%sreste%sdu%sriz%s?'"
      adb shell input keyevent 66; sleep 7  # Entrée : la réflexion, puis la réponse
    fi
  else
    # Gestes du plat, sans écriture vers Convex (pas de goutte touchée) ni départ vers le frigo.
    dtap 195 330; sleep 1.2                       # toucher le noyau : il frémit
    dswipe 195 330 196 331 700; sleep 1.2         # maintenir : la variante
    dswipe 195 330 40 340 200; sleep 1.5          # pousser : le plat suivant
    dtap 62 182; sleep 1.5                        # toucher un satellite : au centre
    dswipe 195 "$MOOD_Y" 195 360 500; sleep 1.5   # amener une humeur dans le noyau
    awake
    dswipe 347 26 320 60 400; sleep 1.2           # tirer un peu le point du frigo : il revient
    dswipe 80 26 200 26 600; sleep 1              # glisser l'heure
    dtap 80 26; sleep 1.5                         # toucher l'heure : retour à maintenant
  fi
  awake
  sleep 3                            # repos : rien ne bouge
  CYCLES=$((CYCLES + 1))
done

# La cuisine : maintenir la bulle arrête le minuteur, pour qu'il ne sonne pas après la mesure.
if [[ "$PARAMS" == *"scene=cook"* ]]; then
  dswipe "$STEP_BUBBLE_X" "$STEP_BUBBLE_Y" "$((STEP_BUBBLE_X + 1))" "$((STEP_BUBBLE_Y + 1))" 1400; sleep 1
fi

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

{
  echo "# Mesure de chauffe : $STAMP"
  echo
  echo "- Paramètres : \`$PARAMS\`, portail ${PORTAL:-0}, agent ${AGENT:-0}, $MINUTES min, $CYCLES cycles de gestes"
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
