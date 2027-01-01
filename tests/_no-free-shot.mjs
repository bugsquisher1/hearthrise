/* A BOW WITH NOTHING TO SHOOT, FOR THE TESTS THAT NEED A HERO WHO CAN'T FIGHT. A bow or crossbow always has its free arrows or bolts since
   2027-01-01 (src/core/hunt/conditions.js freeAmmoOf), so no hero of the shipped game is stuck that way. The ends that send such a hunt home
   (no_fight, no_kills) stay as the net, and are proven on a copy of the engine with the free shot taken away. [file, from, to] */
export const NO_FREE_SHOT = Object.freeze(['src/core/hunt/conditions.js', '(h && FREE_RUNGS.find(', '(false && h && FREE_RUNGS.find(']);
