#!/bin/bash
# open41.sh <tree> <frozen commit> <my branch commit> <pay json[,json]>: both grounds opened on the frozen set, with nothing of my branch but the opening's own four files
export PATH=/opt/node24/bin:$PATH; echo -13 > /proc/self/autogroup; T=$1; L=/tmp/ev/$(basename $T).open; rm -f $L.rc; exec > $L.log 2>&1; P=/mnt/project-files/new-ground/openings
cd /tmp/fin; [ -d $T ] || git worktree add --detach $T $2; cd $T; git checkout -q --detach $2 || exit 9; [ -e node_modules ] || ln -s /tmp/open/node_modules node_modules
git checkout $3 -- tools/open-ground.mjs src/data/slayer-titles.js tests/read-receipts/opening-slayer-titles.txt tests/jewelry-sources.mjs tests/hunt-floor-warning.mjs tools/pack.mjs; [ -n "$5" ] && cp $5 tools/open-ground.mjs; git reset -q
node tools/open-ground.mjs quickthorn_maze,greenfire_smelter --from 1900; A=$?; bash $P/after-open.sh $T; B=$?
node tools/open-ground.mjs quickthorn_maze,greenfire_smelter --pay $4; C=$?; node tests/edge-bundle.mjs --raise "Quickthorn Maze and Greenfire Smelter open (S-241b)"; D=$?
[ -f $P/level-pace.json ] && cp $P/level-pace.json tools/balance-sim/level-pace.json
node tools/build-site.mjs --boot-path-raise "Quickthorn Maze and Greenfire Smelter open (S-241b): their ten Slayer titles, two caches and Hunts rows, with their Portuguese and Polish"; E=$?
echo "$A $B $C $D $E" > $L.rc
