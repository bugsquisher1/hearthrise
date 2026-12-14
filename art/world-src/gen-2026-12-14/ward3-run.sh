#!/bin/sh
# ward3-run.sh <key>... : clips then deaths for each key, keys in parallel (each clip call is 8 jobs; two keys = 16 of the 20).
for k in "$@"; do ( node d3run.mjs ward3-clips-$k.json ward3-clips > _t/w3c-$k.log 2>&1; node d3run.mjs ward3-death-$k.json ward3-clips >> _t/w3c-$k.log 2>&1 ) & done; wait
for k in "$@"; do tail -n 1 _t/w3c-$k.log; done
