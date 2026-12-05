#!/usr/bin/env bash
# tools/balance-program/redesign/trait-depth/v7/run.sh — V7, THE TRAIT DOMINANCE CHECK ON EVERY OPEN TRAIT GROUND (designer, lane/traits-live,
# 2026-12-05; 12-targets.md 8.1 "the dominance-check plan" and 8.12, 20-v030-the-roads.md section 5 gate 6).
#
# THE CELLS: the five open grounds that roll a Trait in v0.3.0 (Muster Barrows, Hask's Ford, the Slake, the Pyre Field, Krell's Hold), each
# at its REFERENCE company (MID kits at the ground's refLevel, v1-climb's `base` cell: the company the drop hours and the depth reading are
# authored for), in three fours so every seat and weapon a Trait is sized on is read: the tank's four (tank, bow, mage, healer), the mixed
# four (hammer, bow, mage, healer: melee_dps at the front) and the axes' four (axes, bow, mage, healer: the bleed Worrier pays for). A cell is
# a seat of a four on a ground: 5 grounds x 3 fours x 4 seats = 60, on Steady (the default stance).
#   plain      the four with no Trait (6 seeds x 10 h): where each census pass starts (its held step less 20)
#   census:k   every hero wears census set k of the 40 at rank III (trait-kits.mjs censusSets: three sets cover all 40), 6 seeds x 6 h: each
#              seat's hold share of every Trait it can wear, and its share of the damage the four took
#   open       the best Rare kit (one Trait a piece) from the Traits a v0.3.0 hero can wear (trait-kits.mjs theoryKits, --trait-pool open
#              --per-piece 1), placed on the census, 6 seeds x 10 h: what the best v0.3.0 kit buys against plain, on the same dice
# Read with v7.mjs (the dominance table; --risk bold for the Bold cells). W: workers (default 6). A step whose report exists is kept
# (resumable); FRESH=1 plays every step again.
#   bash run.sh [census|open]            every ground and four on Steady: the plain and census steps (census), the open kits too (open)
#   RISK=bold GROUNDS="muster ford pyre" FOURS="tank axes" bash run.sh census    the Bold cells (reports end -bold): where the hurt Traits'
#                                        conditions (low health, a hurt party, a retreat) are met, which Steady's fall back keeps off
set -e
HERE="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"
ROOT="${ROOT:-$HERE/../../../../..}"
V1="$ROOT/tools/balance-program/redesign/v1-climb.mjs"
W="${W:-6}"
WHAT="${1:-open}"
RISK="${RISK:-steady}"
SUF=""; if [ "$RISK" != "steady" ]; then SUF="-$RISK"; fi
WANT_G=" ${GROUNDS:-muster ford slake pyre krell} "
WANT_F=" ${FOURS:-tank mixed axes} "
run() {
  local g=$1 l=$2 styles=$3 name=$4; shift 4
  if [ -z "$FRESH" ] && [ -s "$HERE/$name.json" ]; then return 0; fi
  echo "$(date +%H:%M:%S) $name" >&2
  node "$V1" --ground "$g" --level "$l" --gear mid --only "base:$RISK" --styles "$styles" --workers "$W" "$@" --json "$HERE/$name.json" > "$HERE/$name.txt" 2> "$HERE/$name.err"
}
for spec in "muster_barrows 60 muster" "hasks_ford 52 ford" "the_slake 57 slake" "pyre_field 80 pyre" "krells_hold 97 krell"; do
  read -r g l n <<< "$spec"
  if [[ "$WANT_G" != *" $n "* ]]; then continue; fi
  for four in "tank,bow,mage,healer tank" "hammer,bow,mage,healer mixed" "axes,bow,mage,healer axes"; do
    read -r styles f <<< "$four"
    if [[ "$WANT_F" != *" $f "* ]]; then continue; fi
    run "$g" "$l" "$styles" "$n-$f$SUF-plain" --seeds 6 --hours 10
    for k in 0 1 2; do run "$g" "$l" "$styles" "$n-$f$SUF-census$k" --seeds 6 --hours 6 --traits "census:$k" --start-from "$HERE/$n-$f$SUF-plain.json" --margin 20; done
    if [ "$WHAT" = "open" ]; then
      run "$g" "$l" "$styles" "$n-$f$SUF-open" --seeds 6 --hours 10 --traits theory --trait-pool open --per-piece 1 \
        --trait-census "$HERE/$n-$f$SUF-census0.json,$HERE/$n-$f$SUF-census1.json,$HERE/$n-$f$SUF-census2.json"
    fi
  done
done
