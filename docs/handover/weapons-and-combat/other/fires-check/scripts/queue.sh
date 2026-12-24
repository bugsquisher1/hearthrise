#!/bin/bash
# plays every list in turn, 4 at a time. Stop and start it again freely: a hunt already played is skipped
for l in A V H B HS K S2; do node drive.mjs jobs$l.json $l.jsonl 4 > $l.log 2>&1; date -u +"$l %T" >> queue.log; done
