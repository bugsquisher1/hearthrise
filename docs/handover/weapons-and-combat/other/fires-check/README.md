# Which item powers really fire (2026-12-23)

Counts how often every Trait, Signature, Talent step and imbuement works in real test hunts of four. The write-up with recommendations is the
Claude Doc "Which item powers really fire": https://claude.ai/artifact/LaQtUGqX5QzG235i83hLjW

## Run it again (after any change to abilities, Talents, Traits, Signatures or monsters)
1. `git worktree add --detach /tmp/w/m40 <commit>` and `git -C /tmp/w/m40 apply scripts/counter.patch`. The patch only counts, it changes no
   fight. Made on ae07089697 (set/v0.3.40 plus the Soft Scale fix). Never push it. It also adds the
   `<signature>_v...` rows and the `target_is_keeper` test that S2 and K use.
2. Copy `scripts/` to a scratch folder and run everything from inside it with Node 24.
3. `node jobsA.mjs` (and B, H, HS, V) writes the list of hunts, `node drive.mjs jobsA.json A.jsonl 4` plays them on 4 cores and can be
   stopped and started again. `scripts/queue.sh` shows the order used.
4. Tables: `node repT.mjs` (Traits), `node anaA.mjs A.jsonl,H.jsonl talents; node repL.mjs` (Talents), `node anaA.mjs A.jsonl imbues`,
   `node repS.mjs` (Signatures), `node repN.mjs V.jsonl` (named items with a fixed Trait).

New abilities or Talents need no change to the counter unless they add a new kind of condition. A new hunt condition is one line in
`VARY` in fires.mjs to try the same Trait at other lines.

## Files
- `jobs/`: the hunts. A 960 open-ground hunts (4 Talent builds, starting and full bars, Steady and Bold, 3 parties, 20 grounds). V 120 with the
  suggested Talents, counting other health lines beside the shipped one. H 168 in Krell's Hall, the Burning Tower and both Catacomb wings.
  B 834 (open grounds) and HS 156 (Hall, Tower, Catacombs) for Signatures. S2 162 with the five health-line Signatures at higher lines.
  K 12 with the Tower's and the Catacombs' Keepers counted as bosses.
- `results/`: one line a hunt. `F[i]` is hero i: key -> [times asked, times it worked, size asked, size worked].
  Keys: T Trait, W Talent step, O ability change, R reaction, S Signature, I imbuement, V the same Trait at another line.
- `tables/signatures-other-lines.txt`: times an hour, Steady/Bold, for each `<signature>_v<line in permille>` (python3 scripts/s2sum.py).
- `tables/`: the full tables, each with Steady, Bold, Krell's Hall, the Burning Tower and the Catacombs in their own columns.

## Limits
- Ram's Head is listed on Sword, Hammer and Axes in traits.md because the hunts were played before it moved to Wand (fixed in 8011da0f12).
- A share is of the hero's own hits, heals or hits taken, weighed by size.
- Hunts are 0.3 to 0.75 hours with one seed a cell, so a difference of a point or two between two cells means nothing.

## Second pass (2026-12-23, commits 069c0564be and 95ee17cbfc)
`second-pass/`: the hunts and tables behind the report's "Second pass" and "Every Signature on the hero it's made for".
- `jobsSig.mjs` writes the 568 Signature hunts (each on its best.seat hero, starting bar, and the bar with the ability it needs), `fires.mjs` here
  knows `bar: 'own'`, `anaSig.py` then `tab.py` then `md.py` make the table `signatures-own-hero.md`. Raw hunts: `SG.jsonl.gz`.
- `strong-party.jsonl`: 96 hunts of 8 h, a party in full Very Rares, tree `wgn` before and `wgm` after.
- A Crossbow in these kits shoots Bronze Arrows, which are free, so Brood Bracers reads 100% on it. With bolts it is the Bow's 31%.
- A Signature that acts rarely is not weak by that alone: size it with tools/balance-program/redesign/v1-climb.mjs (12 seeds, 8 h) first.
- `second-pass/sizing/`: what the rare Signatures are worth, 12 hunts of 8 h at Muster, Level 60. `st.py a:base` compares each with its base (`tank`, `mendbase`,
  `axebase`, `gashbase`, `boldbase`). THE SIZE IS PARTY XP (`payX.exact`, seed by seed), not the held Depth: an earlier version of this file read the
  held Depth and was wrong. One pace step is 0.214% party XP (measured with the monster defense lever, `tk10` and `tk20`), so 10 steps is about 2.1%, and
  1.5% to 2.8% is right. Every number below has a margin of 0.4 to 0.8%.
  - Right: Cairn Belt +1.4%, Lock-Keeper's Chain +1.7%, Ferry Pennies +2.1% with Mend, Night Carter's Boots +1.3%.
  - Too strong: Bargeman's Pole +9.9% (+6.6% with no Sword and Shield), Convoy Bell with Lead Rein +8.8% for both.
  - No gain: The Cellar Key -0.4%. Hearth Mason's Cloak: nothing on Steady, 4 deaths instead of 9 in 96 h on Bold. For scale, Ash Wolf's Fang is +0.7%.
  - Old rules: Drowned Signet +0.1%, Fledgling Claw 0 (+0.2% with Gash).
  - New rules (third commit): Fledgling Claw +1.0% on the starting bar (`zfb:axebase`), +2.9% with Gash on the bar (`zfbg:gashbase`). Drowned Signet: +2.8% on dice 1000 to 1011 (`zsm:tank`, 7% through
    the cap) and +2.2% on dice 2000 to 2011 (`zs7b:tkb`), about +2.5% together. At 6% +1.0% (`zs6`), at 5% +1.35% (`zs5`).
- A bonus to damage dealt is held to 20 power steps, 7.2% (amount.js `heldMorePct`), so a rule of 8%, 10% or 15% deals 7%. Write 7% in the tip.
- Rend hits twice, so it lays two Bleed stacks a cast. Bleed holds 5 stacks for 6 s, and a Muster monster dies at about two.
