#!/bin/sh
# ward3-run2.sh <key>... : as ward3-run.sh but each key has its own outdir and note (ward3-c-<key>), so parallel runs never share a note.
for k in "$@"; do ( node d3run.mjs ward3-clips-$k.json ward3-c-$k > _t/w3c-$k.log 2>&1; node d3run.mjs ward3-death-$k.json ward3-c-$k >> _t/w3c-$k.log 2>&1 ) & done; wait
for k in "$@"; do tail -n 1 _t/w3c-$k.log; done
