D8=south,east,north,west,south-east,south-west,north-east,north-west
(node anim.mjs reaper haul north-east,north-west 7 & node anim.mjs javelin attack $D8 5 & node anim.mjs grimoire attack $D8 5 & wait
node anim.mjs javelin idle $D8 5 & node anim.mjs grimoire idle $D8 5 & wait
node anim.mjs javelin walk $D8 5 & node anim.mjs grimoire walk $D8 5 & wait
node anim.mjs javelin hit $D8 5 & node anim.mjs grimoire hit $D8 5 & wait
node anim.mjs javelin guard card 5 & node anim.mjs javelin death card 5 & node anim.mjs grimoire death card 5 & wait) > run2.log 2>&1
