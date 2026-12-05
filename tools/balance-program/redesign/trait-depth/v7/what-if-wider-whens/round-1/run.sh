#!/usr/bin/env bash
# THE WEAK TRAITS ON WIDER CONDITIONS (a what-if in a scratch worktree, /tmp/hr-fb4): census sets 0 and 1 again on every cell, from the
# plain fours already played; then an axes four (axes, bow, mage, healer) on Pyre Field and Muster Barrows for Worrier (set 1), which needs a bleed.
V7=/home/user/hearthrise/tools/balance-program/redesign/trait-depth/v7
cd /tmp/hr-fb4
V1=tools/balance-program/redesign/v1-climb.mjs
for spec in "muster_barrows 60 muster" "hasks_ford 52 ford" "the_slake 57 slake" "pyre_field 80 pyre" "krells_hold 97 krell"; do
  read -r g l n <<< "$spec"
  for four in "tank,bow,mage,healer tank" "hammer,bow,mage,healer mixed"; do
    read -r styles f <<< "$four"
    for k in 0 1; do
      node $V1 --ground "$g" --level "$l" --gear mid --only base:steady --styles "$styles" --workers 4 --seeds 6 --hours 6 --traits census:$k --start-from "$V7/$n-$f-plain.json" --margin 20 --json /tmp/wide/$n-$f-census$k.json > /tmp/wide/$n-$f-census$k.txt 2> /tmp/wide/$n-$f-census$k.err
      echo "$(date +%H:%M:%S) $n-$f-census$k" >> /tmp/wide/log
    done
  done
done
for spec in "pyre_field 80 pyre" "muster_barrows 60 muster"; do
  read -r g l n <<< "$spec"
  node $V1 --ground "$g" --level "$l" --gear mid --only base:steady --styles axes,bow,mage,healer --workers 4 --seeds 6 --hours 10 --json /tmp/wide/$n-axes-plain.json > /tmp/wide/$n-axes-plain.txt 2> /tmp/wide/$n-axes-plain.err
  node $V1 --ground "$g" --level "$l" --gear mid --only base:steady --styles axes,bow,mage,healer --workers 4 --seeds 6 --hours 6 --traits census:1 --start-from /tmp/wide/$n-axes-plain.json --margin 20 --json /tmp/wide/$n-axes-census1.json > /tmp/wide/$n-axes-census1.txt 2> /tmp/wide/$n-axes-census1.err
  echo "$(date +%H:%M:%S) $n-axes" >> /tmp/wide/log
done
