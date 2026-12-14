#!/bin/sh
# top up every skin until nothing is missing (max 5 rounds), one skin at a time so at most ~16 jobs are live
for st in edits bodies; do node skins5-spec.mjs mosslight_stalker $st >/dev/null && node d3run.mjs skins5/mosslight_stalker/spec-$st.json skins5/mosslight_stalker 2>&1 | tail -n 1 | cut -c1-80; done
node skins5-spec.mjs mosslight_stalker clips >/dev/null; node skins5-spec.mjs mosslight_stalker deaths >/dev/null
for r in 1 2 3 4 5 6; do for k in bellfounder salt_saint pyre_sworn mosslight_stalker; do node skins5-spec.mjs $k deaths >/dev/null 2>&1; n=$(node skins5-fill.mjs $k r$r | awk '{print $3}'); [ "$n" = 0 ] && continue; echo "round $r $k $n"; node d3run.mjs skins5/$k/spec-fillr$r.json skins5/$k 2>&1 | tail -n 1 | cut -c1-80; done; done
for k in bellfounder salt_saint pyre_sworn mosslight_stalker; do D=skins5/$k; for v in sword twohand bow staff; do for c in idle walk attack hit death; do [ -d $D/$v/$c ] || continue; for d in $(ls $D/$v/$c); do [ -d $D/clean/$v/$c/$d ] || node keep-main.mjs $D/$v/$c/$d $D/clean/$v/$c/$d >/dev/null; done; done; done; for v in sword twohand bow staff; do node _t/sk-read.mjs $k $v 2>&1 | grep -c Error; done; done; echo FILL DONE
