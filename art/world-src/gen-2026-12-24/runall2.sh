D8=south,east,north,west,south-east,south-west,north-east,north-west
S7=south,east,north,south-east,south-west,north-east,north-west
(node anim.mjs slim idle $S7 5 & node anim.mjs grimoire idle $D8 5 & wait
node anim.mjs slim walk $S7 5 & node anim.mjs grimoire walk $D8 5 & wait
node anim.mjs slim attack south,east,south-east,south-west,north-west 6 & node anim.mjs grimoire attack $D8 5 & wait
node anim.mjs slim attackback north,north-east 8 a & node anim.mjs slim attackback north-west 9 b & node anim.mjs slim deathflat east 9 b & node anim.mjs slim death south,north 5 & node anim.mjs grimoire death card 5 & wait
node anim.mjs slim haul south,east,north,south-east,south-west 5 & node anim.mjs slim haul north-east,north-west 7 & wait
node anim.mjs slim hit $S7 5 & node anim.mjs grimoire hit $D8 5 & wait) > run3.log 2>&1
