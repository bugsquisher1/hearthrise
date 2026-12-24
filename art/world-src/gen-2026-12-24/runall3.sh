D8=south,east,north,west,south-east,south-west,north-east,north-west
F=south,east,west,south-east,south-west; B=north,north-east,north-west; L="barrow_king pyre_sworn mosslight_stalker"
(node anim.mjs grimoire deathback north 3 a & node anim.mjs grimoire deathback north 4 b
for l in $L; do node anim.mjs $l attack $F 6 & done; wait
for l in $L; do node anim.mjs $l attackback $B 8 & done; wait
for l in $L; do node anim.mjs $l walk $D8 5 & done; wait
for l in $L; do node anim.mjs $l haul $D8 5 & done; wait
for l in $L; do node anim.mjs $l hit $D8 5 & done; wait
for l in $L; do node anim.mjs $l idle $D8 5 & node anim.mjs $l death south,east,north,west 5 & done; wait) > run4.log 2>&1
