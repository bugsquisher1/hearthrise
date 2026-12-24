How to rebuild the test copy these hunts ran in (War Banner, Grimoire, Javelin and Shield, the late abilities):
  git archive 9d9fac43d3 src supabase/functions tools tests | tar x -C <empty folder>
  git apply lab6.patch           (checked 2026-12-23: gives the same files as the copy the hunts used)
Numbers in the hunts are set by two environment variables, NW and LAB (read in src/data/abilities.js and the harness lib3.mjs), for example
  NW='{"rot":110,"last":50}'  LAB='{"deep":50,"foe":1000}'
N1 = Steady, 1 hour, 8 grounds. N2 = Bold, 2 hours, 4 grounds. De, Di, Di15 = Bold past Depth 20, 5 hours (no banner / Ember / Iron 8% / Iron 15%).
Bow, BowW, W, W2 = the Bow's and the Wand's late abilities. Std = Ember against Iron with a Sword and Shield, 8 hours Bold.
