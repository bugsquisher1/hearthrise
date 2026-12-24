#!/bin/bash
# runv.sh <lines file> <out> <jobs>
nice -n 10 xargs -P ${3:-3} -d '\n' -I{} sh -c "{}" < $1 >> $2 2>&1
