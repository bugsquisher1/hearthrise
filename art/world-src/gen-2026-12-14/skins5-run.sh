#!/bin/sh
# skins5-run.sh <skin>...: edits -> bodies -> clips -> deaths -> clean, per skin, one after another (each stage resumable via note.json)
for k in "$@"; do D=skins5/$k
  for st in edits bodies clips deaths; do node skins5-spec.mjs $k $st && node d3run.mjs $D/spec-$st.json $D 2>&1 | tail -n 1 | cut -c1-60; done
  for v in sword twohand bow staff; do for c in idle walk attack hit death; do [ -d $D/$v/$c ] || continue; for d in $(ls $D/$v/$c); do node keep-main.mjs $D/$v/$c/$d $D/clean/$v/$c/$d >/dev/null; done; done; done
  node _t/sk-read.mjs $k sword; node _t/sk-read.mjs $k twohand; node _t/sk-read.mjs $k bow; node _t/sk-read.mjs $k staff; echo "SKIN DONE $k"; done
