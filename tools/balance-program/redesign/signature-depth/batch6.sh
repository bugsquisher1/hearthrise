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
