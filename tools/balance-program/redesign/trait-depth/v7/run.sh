#!/usr/bin/env bash
# tools/balance-program/redesign/trait-depth/v7/run.sh — V7, THE TRAIT DOMINANCE CHECK ON EVERY OPEN TRAIT GROUND (designer, lane/traits-live,
# 2026-12-05; 12-targets.md 8.1 "the dominance-check plan", 20-v030-the-roads.md section 5 gate 6).
#
# THE CELLS: the five open grounds that roll a Trait in v0.3.0 (Muster Barrows, Hask's Ford, the Slake, the Pyre Field, Krell's Hold), each
# at its REFERENCE company (MID kits at the ground's refLevel, v1-climb's `base` cell, Steady: the company the drop hours and the depth
# reading are authored for), in two fours so every seat a Trait is sized on is read: the tank's four (tank, bow, mage, healer) and the mixed
# four (hammer, bow, mage, healer: melee_dps at the front). A cell is a seat of a four on a ground: 5 grounds x 2 fours x 4 seats = 40.
#   plain      the four with no Trait (6 seeds x 10 h): where each census pass starts (its held step less 20)
#   census:k   every hero wears census set k of the 40 at rank III (trait-kits.mjs censusSets: three sets cover all 40), 6 seeds x 6 h: each
#              seat's hold share of every Trait it can wear, and its share of the damage the four took
#   open       the best Rare kit (one Trait a piece) from the Traits that roll in v0.3.0 (trait-kits.mjs theoryKits, --trait-pool open
#              --per-piece 1), placed on the census, 6 seeds x 10 h: what the best v0.3.0 kit buys against plain, on the same dice
# Read with v7.mjs (the dominance table). W: workers (default 6). A step whose report exists is kept (resumable); FRESH=1 plays every
# step again. `bash run.sh census` plays the plain and census steps only (what v7.mjs needs), `bash run.sh open` the open kits too.
set -e
HERE="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"
ROOT="${ROOT:-$HERE/../../../../..}"
V1="$ROOT/tools/balance-program/redesign/v1-climb.mjs"
W="${W:-6}"
WHAT="${1:-open}"
run() {
  local g=$1 l=$2 styles=$3 name=$4; shift 4
  if [ -z "$FRESH" ] && [ -s "$HERE/$name.json" ]; then return 0; fi
  echo "$(date +%H:%M:%S) $name" >&2
  node "$V1" --ground "$g" --level "$l" --gear mid --only base:steady --styles "$styles" --workers "$W" "$@" --json "$HERE/$name.json" > "$HERE/$name.txt" 2> "$HERE/$name.err"
}
for spec in "muster_barrows 60 muster" "hasks_ford 52 ford" "the_slake 57 slake" "pyre_field 80 pyre" "krells_hold 97 krell"; do
  read -r g l n <<< "$spec"
  for four in "tank,bow,mage,healer tank" "hammer,bow,mage,healer mixed"; do
    read -r styles f <<< "$four"
    run "$g" "$l" "$styles" "$n-$f-plain" --seeds 6 --hours 10
    for k in 0 1 2; do run "$g" "$l" "$styles" "$n-$f-census$k" --seeds 6 --hours 6 --traits "census:$k" --start-from "$HERE/$n-$f-plain.json" --margin 20; done
    if [ "$WHAT" = "open" ]; then
      run "$g" "$l" "$styles" "$n-$f-open" --seeds 6 --hours 10 --traits theory --trait-pool open --per-piece 1 \
        --trait-census "$HERE/$n-$f-census0.json,$HERE/$n-$f-census1.json,$HERE/$n-$f-census2.json"
    fi
  done
done
