#!/usr/bin/env bash
# File Breaker at "4+ enemies": census set 0 on every cell, in a scratch worktree (/tmp/hr-fb4), from the plain fours already played
V7=/home/user/hearthrise/tools/balance-program/redesign/trait-depth/v7
while pgrep -f "wait-open.sh" > /dev/null || pgrep -f "v7/run.sh open" > /dev/null; do sleep 5; done
cd /tmp/hr-fb4
for spec in "muster_barrows 60 muster" "hasks_ford 52 ford" "the_slake 57 slake" "pyre_field 80 pyre" "krells_hold 97 krell"; do
  read -r g l n <<< "$spec"
  for four in "tank,bow,mage,healer tank" "hammer,bow,mage,healer mixed"; do
    read -r styles f <<< "$four"
    node tools/balance-program/redesign/v1-climb.mjs --ground "$g" --level "$l" --gear mid --only base:steady --styles "$styles" --workers 4 --seeds 6 --hours 6 --traits census:0 --start-from "$V7/$n-$f-plain.json" --margin 20 --json /tmp/fb4/$n-$f-census0.json > /tmp/fb4/$n-$f.txt 2> /tmp/fb4/$n-$f.err
    echo "$(date +%H:%M:%S) $n-$f" >> /tmp/fb4/log
  done
done
