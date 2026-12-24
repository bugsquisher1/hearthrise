#!/bin/bash
# pool.sh jobs.jsonl out.jsonl [P]
export OUT=$2 PATH=/opt/node24/bin:$PATH; tr '\n' '\0' < $1 | xargs -0 -P ${3:-4} -n 1 node /tmp/lab4/one.mjs
