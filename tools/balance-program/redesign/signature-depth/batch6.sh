#!/usr/bin/env bash
# tools/balance-program/redesign/signature-depth/batch6.sh — BATCH 6, THE LAST-POOL GROUNDS' FIVE SIGNATURES (the designer, 2026-12-15;
# docs/design/redesign/15-signature-candidates.md "Batch 6"). Each row on its seat's four on its own ground (MID kits at the ground's
# refLevel, Steady, 8 h, held from hour 4, seeds 1000 up), against the same four with none on the same dice, read in the ground's PACE STEP
# (pace-step.mjs, measured by pace-step/run.sh's last-pool cells). The mixed four's plain is the pace-step plain (24 seeds; the first 12
# pair with a row's 12); the sword and tank fours' plains are played here.
#
#   bash batch6.sh [step ...]     every step, or only the named ones
# W (default 4), SEEDS (12), HOURS (8), OUT (default this directory). A step whose report exists is kept; FRESH=1 plays it again.
set -e
HERE="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"
ROOT="${ROOT:-$HERE/../../../..}"
OUT="${OUT:-$HERE}"
V1="$ROOT/tools/balance-program/redesign/v1-climb.mjs"
W="${W:-4}"; SEEDS="${SEEDS:-12}"; HOURS="${HOURS:-8}"
WANT=" $* "
run() {
  local name=$1 g=$2 l=$3 styles=$4; shift 4
  if [ "$WANT" != "  " ] && [[ "$WANT" != *" $name "* ]]; then return 0; fi
  if [ -z "$FRESH" ] && [ -s "$OUT/$name.json" ]; then return 0; fi
  echo "$(date +%H:%M:%S) $name" >&2
  node "$V1" --ground "$g" --level "$l" --gear mid --only base:steady --styles "$styles" --seeds "$SEEDS" --hours "$HOURS" --workers "$W" "$@" \
    --json "$OUT/$name.json" > "$OUT/$name.txt" 2> "$OUT/$name.err"
}
T=tank,bow,mage,healer; X=hammer,bow,mage,healer; S=sword,bow,mage,healer
# ── the plains not in pace-step/ ──
run b6-delvings-sword     cobalt_delvings 142 $S
run b6-gallows-tank       gallowgate 162 $T
# ── the five rows ──
run b6-tanyards-strop     the_tanyards 100 $X --signatures -,fleshers_strop,-,-
run b6-kilns-tally        lime_kilns 108 $X --signatures -,-,burnmasters_tally,-
run b6-sallow-wreath      sallow_moss 123 $X --signatures -,-,-,sallows_wreath
run b6-delvings-idol      cobalt_delvings 142 $S --signatures kobold_idol,-,-,-
run b6-gallows-lantern    gallowgate 162 $T --signatures grave_lantern,-,-,-
# ── reshapes (b6w-*): the under rows' shapes tried, each a candidate under b6/ on the same dice ──
run b6w-tanyards-strop-echo600  the_tanyards 100 $X --signatures -,fleshers_strop,-,- --candidate "$HERE/b6/strop-echo600.json"
run b6w-tanyards-strop-echo1000 the_tanyards 100 $X --signatures -,fleshers_strop,-,- --candidate "$HERE/b6/strop-echo1000.json"
run b6w-kilns-tally-echo500     lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-echo500.json"
run b6w-kilns-tally-echo900     lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-echo900.json"
run b6w-sallow-wreath-pm35      sallow_moss 123 $X --signatures -,-,-,sallows_wreath --candidate "$HERE/b6/wreath-pm35.json"
run b6w-delvings-idol-cast      cobalt_delvings 142 $S --signatures kobold_idol,-,-,- --candidate "$HERE/b6/idol-cast.json"
run b6w-delvings-idol-burst     cobalt_delvings 142 $S --signatures kobold_idol,-,-,- --candidate "$HERE/b6/idol-burst.json"
run b6w-gallows-lantern-shield40 gallowgate 162 $T --signatures grave_lantern,-,-,- --candidate "$HERE/b6/lantern-shield40.json"
run b6w-gallows-lantern-shield70 gallowgate 162 $T --signatures grave_lantern,-,-,- --candidate "$HERE/b6/lantern-shield70.json"
run b6w-tanyards-strop-break-echo500 the_tanyards 100 $X --signatures -,fleshers_strop,-,- --candidate "$HERE/b6/strop-break-echo500.json"
run b6w-tanyards-strop-echo700       the_tanyards 100 $X --signatures -,fleshers_strop,-,- --candidate "$HERE/b6/strop-echo700.json"
run b6w-kilns-tally-silence     lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-silence.json"
run b6w-tanyards-strop-embolden the_tanyards 100 $X --signatures -,fleshers_strop,-,- --candidate "$HERE/b6/strop-embolden.json"
run b6w-delvings-idol-guard     cobalt_delvings 142 $S --signatures kobold_idol,-,-,- --candidate "$HERE/b6/idol-guard.json"
run b6w-delvings-idol-embolden  cobalt_delvings 142 $S --signatures kobold_idol,-,-,- --candidate "$HERE/b6/idol-embolden.json"
run b6w-gallows-lantern-guard8  gallowgate 162 $T --signatures grave_lantern,-,-,- --candidate "$HERE/b6/lantern-guard8.json"
run b6w-gallows-lantern-guard15 gallowgate 162 $T --signatures grave_lantern,-,-,- --candidate "$HERE/b6/lantern-guard15.json"
run b6w-gallows-lantern-shield100 gallowgate 162 $T --signatures grave_lantern,-,-,- --candidate "$HERE/b6/lantern-shield100.json"
run b6w-tanyards-strop-break-echo300 the_tanyards 100 $X --signatures -,fleshers_strop,-,- --candidate "$HERE/b6/strop-break-echo300.json"
run b6w-kilns-tally-echo1600    lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-echo1600.json"
SEEDS=24 run b6-delvings-sword24 cobalt_delvings 142 $S
SEEDS=24 run b6w-delvings-idol-embolden-pw850 cobalt_delvings 142 $S --signatures kobold_idol,-,-,- --candidate "$HERE/b6/idol-embolden-pw850.json"
SEEDS=24 run b6-gallows-tank24 gallowgate 162 $T
SEEDS=24 run b6w-gallows-lantern-shield100-24 gallowgate 162 $T --signatures grave_lantern,-,-,- --candidate "$HERE/b6/lantern-shield100.json"
SEEDS=24 run b6w-kilns-tally-echo2800-24 lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-echo2800.json"
SEEDS=24 run b6w-delvings-idol-embolden-4s-24 cobalt_delvings 142 $S --signatures kobold_idol,-,-,- --candidate "$HERE/b6/idol-embolden-4s.json"
SEEDS=24 run b6w-kilns-tally-echo-guard6-24  lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-echo-guard6.json"
SEEDS=24 run b6w-kilns-tally-echo-guard10-24 lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-echo-guard10.json"
SEEDS=24 run b6w-kilns-tally-echo-embolden-24 lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-echo-embolden.json"
SEEDS=24 run b6w-kilns-tally-echo-guard15-24 lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-echo-guard15.json"
SEEDS=24 run b6w-kilns-tally-heal40-24 lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-heal40.json"
SEEDS=24 run b6w-kilns-tally-heal60-24 lime_kilns 108 $X --signatures -,-,burnmasters_tally,- --candidate "$HERE/b6/tally-heal60.json"
