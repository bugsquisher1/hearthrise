#!/bin/bash
# scyrun.sh <snap> <jobs> <risk> <h> : the Chain Scythe in the Hammer's place, whole parties, on grounds with many archers, some and none. Start only when the PC is free.
S="$SCRATCH"; cd $S/jav
G='[["pyre_field",80],["muster_barrows",60],["the_saltings",85],["hobbs_fell",65],["ash_gardens",92],["mosslight_glade",30]]'
for F in scythe scythe_n scythe_l; do nice -n 19 node m.mjs "$(cygpath -m $S/snap-$1)" "{\"grounds\":$G,\"seeds\":3,\"h\":$4,\"risk\":\"$3\",\"jobs\":$2,\"fam\":{\"scythe\":\"$F\"},\"parties\":{\"ham+bow\":[\"tank\",\"hammer\",\"bow\",\"healer\"],\"scy+bow\":[\"tank\",\"scythe\",\"bow\",\"healer\"],\"ham+mage\":[\"tank\",\"hammer\",\"mage\",\"healer\"],\"scy+mage\":[\"tank\",\"scythe\",\"mage\",\"healer\"]}}" ../logs/$F-$1-$3.json > ../logs/$F-$1-$3.txt 2>&1; done
