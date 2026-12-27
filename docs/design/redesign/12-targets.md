# 12. Targets, rulings and the plan from here

2026-11-22, `lane/r3-targets`, game designer. Tyler asked for this file. It is Approval C (the targets), the open calls from the build audit (`11-build-audit.md` section 2), the answer to his 11-22 question about moving on, dates, and the content still to write.

**Evidence used.** V1 and V2 on the real engine (`tools/balance-program/redesign/v1-climb.mjs`, `v2-stance.mjs`; numbers in `src/data/danger.js` and `.claude/coordination/HANDOFFS.md` 2026-11-22). They ran on Muster Barrows only, with one mixed four (hammer, bow, mage, healer) at Levels 60 to 70, on 2 to 8 seeds. Everything else here is a design call, marked as one. Every number is a starting value for the Balance Lab. Measured, judged and unplayed are kept apart.

---

## 1. Approval C: the targets, as a player feels them

Each target says what the player feels, the range it must land in, and the reader that checks it. "Measured" means V1 or V2 already read it. "Owed" means a probe still has to.

| # | What the player feels | Range | Reader | Today |
|---|---|---|---|---|
| C-1 | **My party finds its depth and stays there.** Leave a four on a ground and it climbs, then settles. It doesn't bounce up and down all day | Held depth moves less than 1 depth (about 11 steps) over the last 8 hours of a day | V1 held step per seed | Measured: Steady held 589 to 635 across 48 seed-days, spread about ±14 |
| C-2 | **Better heroes go deeper, and I can see it.** A few Levels or one gear tier visibly moves the depth held | +3 Levels or one gear tier moves the hold 1 to 3 depths | V1 "levels" and "weapon" cells | Measured for Levels (Level 70 held 614 against 590). The gear half waits for the power step (R4, R9) |
| C-3 | **On Careful or Steady my heroes don't die.** They pull back before it goes wrong | 0 deaths a party-day; a lone slip is under 1 in 50 party-days | V2 deaths by stance | Measured: 0 in 48 seed-days on each, after the trigger fix |
| C-4 | **Bold pays if I watch, and costs me if I leave it.** It is a choice, not the obvious best | Bold beats Steady in a 2 h watched session; Steady beats Bold over a 10 h day; Bold dies 0.3 to 1.5 times a party-day; no wipes | V2 | Measured: Bold beats Steady in 2 h sessions in 4 of 4 cells, loses over a day in 3 of 4, 0.4 to 1.1 deaths, 0 wipes. The fourth cell (weapon one band back) is a V2 lever, see 2.1 |
| C-5 | **Careful is the safe choice, not a punishment.** It pays less, but not so little that nobody picks it | Careful earns 0.55x to 0.70x of Steady an hour | V2 pay by stance, from a held start | Met with the floor 0.5 (lane/econ-levers on R9's tree, 6 seeds x 8 h from a held start): Careful over Steady 0.65 / 0.60 / 0.57 at Levels 60 / 63 / 70 |
| C-6 | **A party of four is worth it.** Each head earns more in a four than the same heroes alone | 1.2x to 1.6x a head, in XP and in gold | V6 | Owed. Pay by depth is the lever, so the four's deeper hold is the bonus |
| C-7 | **A lone hero is slower but fair** (RD-Q7 a) | A lone hero earns 0.5x to 0.8x of a four's head | V6 | Owed |
| C-8 | **The first hunt starts near where I left off.** No two hours of climbing from zero each time | A returning company is at its held depth within 15 minutes | V1 `--start-from` | Built: start = lowest held step minus 20, and a hero who never held a step there counts the band's floor (section 3.1; `1105-first-hunt-floor.sql`, lane/first-hunt-floor 2026-12-01, `tests/danger-db.mjs` DZ-8), so a first hunt no longer climbs from step 0 |
| C-9 | **The report tells me why we fell back.** "Fell back: Ama at 23% to a Brute" | Every fall back in the sample has a cause the player can act on | V5 | Owed (R2, R5) |
| C-10 | **Every ground has a top, and reaching it means move on.** | A good four reaches a ground's top in 1 to 3 days of play at the ground's top Level | Band reader (new); `tests/bands.mjs` BD-9 and `tests/new-ground.mjs` NG-11 read the depth four | Measured (section 35, 2026-12-15): the middle and top are cut on the four every account hunts as (`DEPTH_FOUR`). On the start bar it holds Depth 8 to 10 at the Ford's entry in MID kit, never 20 in 3 h, and reaches 20 only in its best kit at the top Level |
| C-11 | **The next ground pays more from its first depth.** Moving on is never a pay cut | Depth 1 of the next ground pays at least 1.1x depth 20 of the last, for a company that can hold it | Band reader | Owed |
| C-12 | **A Level is a Level forever.** Level 200 is a big deal, and Level 400 still moves | One Level or one gear tier is the same share of depth at Level 20, 400 and past it | V8 | Owed |
| C-13 | **Early power comes from Levels and gear** (Tyler 2026-11-22: "the buffs are way too strong too early"). Talents, vows, Traits, Signatures, borrows, Temper and consumables grow in, full at Level 200 | Level and gear are 85% or more of a hero through the first week (to about Level 28), 80% or more at Level 60 | `19-power-ledger.md` V8 | Owed. COMPUTED 90% / 90% / 80 to 86% at Levels 10 / 30 / 60 |

**C-11 note (lane/ladder-10-30, 2026-12-13):** the strict reading (one kill at Depth 1 over one at Depth 20, `tests/balance-guard.mjs` G7, a report row) is out of reach by design until 27 M-5 (27 section 3.1 (c)); the same-Level reading is held by `tests/ground-advice.mjs` GA-STEP (the next ground pays a four 1.10 of an outgrown one past its band, the fade dial `DANGER_GROUNDS` fadeSteps).

The five hard lines (HC-1 to HC-5) stand as they are. A target with no reader by the end of stage 4 is dropped, not carried.

---

## 2. Rulings

Every ruling below is the designer's and final. None is a money call.

### 2.1 The stance pay gap: yes, a pay floor

**How it plays:** Careful sits a few depths shallower than Steady and earns about two thirds as much an hour. It never feels like a penalty for playing safe.

- **Today:** pay a kill = 1.007^(step − refStep), capped 120 steps above. Below `refStep` it falls with no floor, so Careful's shallower hold costs it twice: fewer kills and less a kill. That is the 0.28x.
- **Ruling:** pay a kill is never below a floor of the hours table, XP and coin alike. Above that, depth pays as today, up to the band's top (section 3). The stance's cost is then fewer kills an hour, which is the honest cost of pulling back sooner.
- **The floor is 0.5x, not the 0.85x first written** (lane/econ-levers, 2026-11-22, the check below run on 6 seeds x 8 h): Careful's shallow pulls die fast, so at 0.85 it would earn about 1.07x of Steady (COMPUTED from its measured pay with no floor); at 0.5 it earns 0.62x (MEASURED) (0.55x the table against Steady's 0.89x). `src/data/danger.js` PAY.floor, `src/core/hunt/danger.js` depthRatio, built by lane/r9 the same day (R9 read Careful over Steady 0.68 / 0.63 / 0.58 at Levels 60 / 63 / 70).
- **Bold's edge stays as it is.** It is already a real choice (C-4). The fourth V2 cell, where Bold also wins a full day when gear is a band behind, is fixed by the ruling in 2.2 rather than by Bold's numbers: a company behind on gear runs out of mana and HP faster, and readiness then holds Bold back.
- **Why not equal pay?** If stances paid the same an hour, no one would pick Bold, and Careful would be free. A third of Steady (today) is too far; Steady at about 1.4x Careful is a gap you feel and still choose.
- **Check:** R4 re-measures from a held start on 4+ seeds. Careful must land at 0.55x to 0.70x of Steady (C-5). If it doesn't, the floor moves, not the stances.

### 2.2 Readiness reads mana: yes

**How it plays:** the party won't pull while the mage is nearly dry. You see "waiting for mana" instead of a mage dying with an empty bar.

- **Ruling:** a hero is ready when HP is over the stance's line AND, for a hero whose bar spends mana, mana is over the same line. A hero with no mana moves is read on HP only.
- **One line per stance for both.** Careful waits longest, Bold shortest. No second dial.
- **Why:** an empty healer or mage is the most common way a real party dies, and V1's last Steady deaths came from pulls that started too close to the edge. Reading HP only hides the cause from the report too. With mana read, "fell back: Ama out of mana" becomes a cause line a player can fix (more mana food, a cheaper move).

### 2.3 A broken-off pack's dead stay dead: keep

**How it plays:** the party pulls back mid-fight. The pack walks home thinner, and when the party comes back the monsters it already killed are still gone until they respawn as normal.

- **Ruling:** keep what wave 1 built. A monster killed and paid stays down until its normal respawn.
- **Why:** if a broken-off pack came back whole, a party could kill two, break off, and kill the same two again, paid each time. That is a loop to farm. It also looks wrong: you watched them die.
- **What the player sees** (art handoff): the pack turns, walks back short of the dead, and the gap shows on the map.

### 2.4 After a death the stance settles one notch safer: keep, for that hunt only

**How it plays:** one hero dies on Bold, so the rest finish the hunt on Steady. The next time you press Start, it's back to Bold, because that's what your plan says.

- **Ruling:** keep it. Bold goes to Steady, and Steady or Careful go to Careful. It lasts until the hunt ends and never changes the saved plan.
- **Why:** a company that keeps pushing after a death loses the rest of its heroes while you sleep. That breaks RD-Q3. Changing the saved plan would be the game deciding for you, so it doesn't.
- **The report says so:** "After Bram fell, the company played Steady." This uses the report line already planned in R5.

### 2.5 `refStep` by Level: no. It belongs to the ground

**How it plays:** a ground pays its standard rate at its middle depth, whatever your Level. You earn more by holding deeper, not because the game knows your Level.

- **Ruling:** `refStep` is the ground's band middle (section 3). It is not a curve by Level.
- **Why:** pay already grows with Level through the hours table. A `refStep` by Level would pay twice for the same thing. It would also mean a higher Level is paid less for the same depth, which feels like a punishment for levelling. The Level 70 four earning 1.18x at Muster is the right outcome: it holds deeper.
- Until bands are absolute, each scale ground carries its own `refStep`, set at the band's middle.
- **The gap is read against the hero's Level since 2026-12-03 (27 F-1b, `PAY.levelSteps` 2; 04 section 7).** The reference step is still the ground's and one for every hero. What a kill pays a hero is the step over it less two steps a Level past the ground's `refLevel`, so a ground you have outgrown fades and the next one pays you when you arrive. The rest of this ruling stands.

### 2.6 T-02 re-aimed, T-03 retired into V4

**How it plays:** no player sees this. It stops the build from living with two reds marked "known", which would make every red look normal.

- **T-02 "Level hours" (`tests/level-curve.mjs`)** waits on FB-8, which was replaced, so it can never go green. **Re-aim it:** the check becomes "a Steady four at its held depth gains Levels at the hours table's pace, ±20%" on every scale ground. Ground rows not on the scale are not judged. The old pace-table cells C2, C3 and C5 retire with the reason "FB-8 replaced".
- **T-03 "Party class XP" (`tests/party-class-xp-line.mjs`)** enforces the 10-31 rule that a party only beats solo with mixed classes. The redesign drops that rule: a four earns more because it holds deeper. **Retire it** with that reason, and V4 takes its place: "four of one style loses to a mixed four, and no lineup is best on every ground."
- R6 does both, each with a mutation proof that the new check still bites.

### 2.7 The fate table: the next release's staged files

**How it plays:** players never see these. A STAGED file ships in the next release unless this table holds it out. Old-design numbers are replaced by new forward files as each redesign wave lands, not pulled out.

**The table holds the next release's fates only.** A row names a STAGED file and its fate: Keep, Retire, Re-cut, or "Keep, re-derived after NNNN" (it waits on NNNN). A file it does not name is Keep. `node tools/release-plan.mjs` reads it, plans from the first STAGED file, and refuses a row on any file that is not STAGED. A row on an APPLIED file is spent: the release that shipped it used it, so the Coordinator's apply commit takes the shipped rows out with the sidecars it flips. `--strict` fails while a held or blocked file is owed.

| File | Fate | Replaced in | Why it ships now |
|---|---|---|---|

**Shipped in v0.3.0 (applied 2026-12-05).** This table's 30 rows (1009 to 1045, re-fated 2026-11-22 by lane/r3c-fates) all shipped as Keep, so they left it: the rule was to ship what `src` already played and let the redesign replace numbers through forward files in its own wave. 1020, 1023 and 1031 were withdrawn on 2026-11-26 (`1072-retire-tier-chain.sql` dropped their tables). The waves that replace the shipped numbers:
- **Wave 1 finish (the hours table):** 1016 level-curve new player.
- **Wave 2 (depth pay, bands):** 1009 approved-rows alpha catalogue and 1012 hunt-sessions catalogue.
- **Wave 3 (the move list):** 1021 and 1022 (to-hit ratio), 1027 to 1030 (spell rule).
- **Wave 5 (company trades, prices from `wage(L)`):** 1010 gold ladders, 1011 unlock offers, 1013 town-works catalogue, 1014 works-goal-sized, 1026 job counts (through 1059-company-trades).
- **Not replaced:** 1017 tend the field, 1032 to 1035 (the approved cuts), 1036 to 1039 (starter slots, first-hour kit, start kits, account coach), 1040 rested bank cut, and 1040 to 1045 (social catalogue, clans, live events, the Great Hearth, friend link, ground presence).

### 2.8 The naming pass

**How it plays:** the first new words a player meets are the risk choice on the hunt card. They read like any RPG: plain, short, no lore.

- **The setting is called "Risk."** Its three choices are **Careful, Steady and Bold**. These are plain words a player gets at once, and none is a filler word. Keep them.
- **"Danger scale" and "step" are never shown.** Players see **Depth**, always relative to the ground: "Depth 7 of 20". Raw steps stay internal.
- **The old fight stances collide.** The hero's old per-fight stance control is renamed **Tactic** wherever it survives into wave 3, so "stance" never means two things. In the redesign the bar decides how a hero fights, so Tactic may leave entirely in wave 3.
- **Other labels, genre-standard:** "Held depth", "Fell back", "Top of the ground", "Ready for a new ground", "Rare", "Trait", "Signature". No mood words (Shadow, Ancient, Eternal and the rest).
- **Owner of the text:** R1 writes these into `src/data/text/hunts.js`; the guard `text-home` keeps them there.

---

## 3. "If every hunt can get more difficult, what's the point in moving on?"

**How it plays:** every ground has a top. Your party climbs to it over a day or two, then the game says "Muster Barrows is outgrown. Go to the next one." The next ground pays more from its first depth and drops a better base tier.

### 3.1 Each ground has a band with a real top

- **Today** there is only a pay cap at `refStep` + 120 and a scale limit of 4000 steps, so in theory a party could climb forever on one ground.
- **Ruling:** each scale ground has a **band of 20 depths**:
  - **Floor (depth 1)** is where a fresh company at the ground's entry Level holds on Steady.
  - **Top (depth 20)** is where a strong four at the ground's top Level, in the ground's best base tier, holds on Steady.
  - **Middle** is `refStep`, where the ground pays its standard rate.
- **Muster Barrows, as a start:** floor 480, middle 590, top 710 (about 12 steps a depth). These are taken from V1's held steps and the existing 120-step pay cap, and the Lab tunes them.
- **The floor is measured, not mirrored (designer, 2026-11-22, lane/band-floor; `src/data/danger.js BAND_RULE`):** a fresh four at the entry Level held 320.9 on Muster, 160 steps under the 480 floor, so it could not hold depth 1. Every band's floor is now the fresh four's lowest seed less 10. Muster reads floor 320, middle 590, top 710 (about 20 steps a depth, the middle near depth 14). The depths are even from floor to top, so a company entering at Level 55 climbs most of the band as it Levels.
- **The next ground's floor sits just under this ground's top,** so a company that tops one ground starts the next one at depth 1 to 3. That overlap is the hand-off.
- **A first-ever hunt starts at the band's floor,** not step 0, which removes most of the 2 h opening climb (C-8).

#### 3.1a Can a company climb a ground with what that ground gives it? (designer, 2026-11-23, lane/depth-budget-audit)

**How it plays:** a company arrives wearing the last ground's gear, finishes its kit from this ground's drops, Levels to the ground's top Level, and then holds near depth 20. Luck (a good Rare, a strong build) gets there sooner, and that is intended (Tyler, 2026-11-23: "if someone gets lucky and their gear + build allows them to push deeper, we shouldn't be limiting them").

MEASURED on the set (`v1-climb.mjs`, the Steady mixed four, 6 seeds x 10 h, held from hour 4; evidence `tools/balance-program/redesign/depth-budget/`, the rest `tuning/final/`). "Depth" is what the player sees (`src/core/bands.js depthAt`); the own-step cut is in brackets.

| Ground (band) | Fresh four, one tier back, entry Level | Reference four | Grown four, plain (top Level, the ground's kit) | Strong four (top Level, the ground's kit, best jewelry, Temper, skills over the line) |
|---|---|---|---|---|
| Muster Barrows (525 / 590 / 700) | 587, depth 9 (8): the Ford's mithril kit at Level 55 | 609, depth 11 | 616, depth 12 | Steady 683.5, depth 18. Bold 699, depth 20 (the top) |
| Hask's Ford (565 / 590 / 675) | 576.5, depth 6 (3): steel at Level 45 | 592, depth 11 | 596.5, depth 11 | 654, depth 18 |
| Catacomb wings (staged) | depth 3 | depth 11 | Not measurable: no Lab kit wears the wings' base (item Level 160) | |

- **The top is reachable on the ground's own drops.** A strong four in Muster's own tier holds depth 18 on Steady and pins depth 20 on Bold, and the Ford's holds 18. Most of that climb is not the gear tier (one tier moved the hold about 16 steps, fifteen Levels at the same kit 7): it is the rest of the kit, best jewelry and trained skills, worth 67 steps between the plain and the strong four. Traits, still hidden, add up to about 28 more (COMPUTED: the gear slice's 20 power steps at the measured 1.42 own steps a power step), so a lucky company reaches the top early. Nothing in this pass caps that. MEASURED since (section 8.2, lane/traits-in-engine): Traits picked for the ground add 14 steps on Muster (pinned at its top) and 12 on the Ford, not 28, because their conditions hold part of the time.
- **The floor is cut on the wrong company on Muster.** Its floor cell (the Lab's LOW kit at Level 55) wears steel (item Level 30) and no jewelry, because the ladder has no tier between mithril (40) and rune (60): two tiers back, not one. A company that finished the Ford arrives at depth 9, where section 3.1 wants depth 1 to 3. The Ford's LOW kit is one tier back, so its floor stands.
- **The fix is two halves that ship together.** (1) Muster's floor from the one-tier-back four: its lowest seed 582, so `floorStep` 575 by the band rule. (2) The depth reading's middle point. The player's depth runs through the bridge (`src/core/bands.js`), whose middle point is `refStep`, and Muster's `refStep` (590) is held by hand as the monster formula's anchor while the reference four holds 609. With the floor alone at 575, steps 575 to 590 carry 8.5 depths (under 2 steps a depth): the arriving company would still read depth 8 and jump several depths with every pull. With the bridge's middle at the reference four's hold (610), the same company reads 4, the reference 9, the plain grown four 10, the strong four 18 and Bold 20: a climb of 14 to 16 depths. Half (2) is a `src/core` change, handed to Systems (`.claude/coordination/HANDOFFS.md` 2026-11-23); both landed together in lane/depth-reading-fix (`DANGER_GROUNDS refHeld`, `src/core/bands.js refHeldOf`). The Ford and the wings are re-cut by `lane/monster-roles-ford-wings`, with the same rule for the floor company.

### 3.2 At the top

- **No deeper.** The climb stops at depth 20. Bold can't push past it either.
- **No more pay.** Pay a kill stops growing at the top (this replaces `gapMax`).
- **A Needs you row.** The existing row `needs_outgrown` ("{name} has outgrown {ground}." with the button "Go to {ground}", `src/data/text/away.js`) fires when a company has held depth 20 for a full hour. The button opens the next ground's card with the plan copied. It is one press, not a re-set-up (the first principle).
- **Staying is allowed.** A player farming a drop can stay. They just stop gaining depth pay.

### 3.3 Gear: fixed by the ground, never by depth

**How it plays:** Muster always drops Muster-tier gear. Holding deeper makes a Rare more likely and its Trait stronger, but a plain sword from depth 20 is the same sword as one from depth 1.

- **Confirmed:** the base tier (the item's base numbers) is fixed by the ground.
- **Depth raises two things only:**
  - **Rare odds:** ×1 at depth 1, rising to ×3 at depth 20 (a starting value).
  - **Trait rank:** depths 1 to 7 roll rank I, 8 to 14 rank II, 15 to 20 rank III (section 8: three ranks, not five), up to the ground's highest rank: rank II only on grounds entered at Level 70 or more, rank III at 100 or more (`19-power-ledger.md` section 2, 2026-11-22). Muster Barrows rolls rank I.
- **Never the base numbers.** If depth raised them, one ground would hold the best gear forever, and moving on would be pointless. That was Tyler's worry, and this rule answers it.
- **Which tier a ground drops:** the highest tier at or under its reference Level, one metal a tier (section 8.3).
- **Why move on, then?** The next ground's base tier is higher. A whole kit from there beats a whole kit from here, Traits and all (section 8: every Trait on a hero together is held to one tier). A single good Rare still outlives a few bases, and carry-over moves its Trait onto a new one. Both feel good: the old Rare had a life, then you outgrew it.

### 3.4 What the player sees

- The hunt card and the HUD show **"Depth 7 of 20"**, never a raw step.
- The report shows **"Held depth 14 of 20 on Steady"**, and the change from last time.
- At 20: **"Top of the ground"**, plus the Needs you row.

**Walk-through (the top-of-band flow), against real names:**

| Step | What the player holds or can reach (from steps before only) | Doable? |
|---|---|---|
| 1. Start a hunt on Muster Barrows | A company and a plan; Muster Barrows is the one scale ground (`src/data/danger.js DANGER_GROUNDS`) | Yes, once R1 ships the client half |
| 2. Climb and hold | The engine's climb (built, wave 1) | Yes |
| 3. Reach depth 20 and hold an hour | Needs the band top (new: this file, built in R9/R10) | Owed |
| 4. See "Needs you: outgrown" | `needs_outgrown` text exists in `src/data/text/away.js`; the trigger is new | Owed |
| 5. Press "Go to {ground}" | Needs a second scale ground (R10) | Owed. **The flow is not playable until R10 opens a second ground** |

---

## 4. Dated build estimate

These dates are a judgment: about 3 to 4 lanes at once, and big patches. Each wave ends in a played build. A failed probe moves every later date.

| Wave | What | Lanes | Start | Played build by |
|---|---|---|---|---|
| 1 finish | Danger client (R1), fall-back causes (R2), Lab power step (R4), report cause line (R5), release order and restore drill (R6), visual passes (R7), the 10 h day and bought blocks (R8), power step in the engine (R9), 3+ grounds on the scale with bands (R10), finder removed (R11) | R1 to R11 | 2026-11-23 | **2026-12-06** |
| 2 | Monster roles, rows, depth pay everywhere, personal loot, plan copying between players | 4 | 12-07 | **12-20** |
| 3 | Jobs, the wider move list, wind-ups, ratio defenses, move evolutions, the Inner Flame | 4 to 5 | 12-21 | **2027-01-10** (holidays included) |
| 4 | Traits, Signatures, carry-over, single listings on the market, the drop moment, Security review | 4 | 01-11 | **01-24** |
| 5 | Trades (`09-crafting.md`), store cut to the basics, prices from `wage(L)` | 4 (R12 starts it early) | 01-25 | **02-07** |
| 6 | Hire board, halls as bar checks, ladders, clans and the castle's first building | 4 | 02-08 | **02-28** |
| 7 | Arenas, then the castle building by building | 2 to 3 | 03-01 | Can ship after EA |

**EA-ready (waves 1 to 6, full Security review, wipe): about mid-March 2027.**

---

## 5. Content plan: what is still unwritten, in order

The rule for every batch (CLAUDE.md section 10): write a sample of about 5, play it and review it, then expand in batches of 20 or fewer, checked for repetition. Every row has a source and a use.

| Order | Content | Sample first | Full size | Needed by | Why this order |
|---|---|---|---|---|---|
| 1 | **Ground bands and drop tables** | Muster plus the next 4 grounds: floor, middle, top, base tier, Rare odds, a drop table each | Every hunting ground | Wave 1 finish (R10) | The band is the answer to "why move on". Everything else reads it |
| 2 | **Monster roles per ground** | 5 roles (Brute, Skirmisher, Caster, Shield, Swarm) on Muster's four monsters plus one more ground | Every monster | Wave 2 | Roles make every seat matter. V3 needs them |
| 3 | **Move evolution branches** | 5 moves × about 8 rows (rank points, 2 branch picks, a final form) | Every move | Wave 3 | A point every Level needs somewhere to go (RD-Q4) |
| 4 | **Traits** | 5 rule Traits, each with ranks I to III, on different slots (written: section 8) | About 40, in batches of 20 | Wave 4 (V7 on the sample in wave 3) | No Trait may be top on every seat and ground |
| 5 | **Signatures** | 5, each changing one sample move from row 3 | 1 or 2 per major move | Wave 4 | They depend on the evolutions |
| 6 | **Recipes and tool rows** | One trade's ladder: 5 recipes and its tool (breaks after 12 h of use) | Ten trades | Wave 5 (R12 earlier) | Trades make what hunting burns. Recipes need the drop tables first |
| 7 | **Premium and Crowns store items** | 5 Crown items: one mount look, one wardrobe set, one never-breaking tool, extra save slots, Premium time | The store | Wave 5. **Prices are Tyler's** | Cosmetic and time only. No power, no XP boosts |
| 8 | **Castle and arena specifics** | One castle building with its upkeep and buff, one arena's rules and rewards | The castle, two arenas | Wave 6 to 7 | They sit on top of everything. Their share of power and sinks is already set aside |

Each sample goes through the Lab before it grows: rows 1 and 2 through V1 and V3, row 3 through V11, row 4 through V7, row 6 through the economy phase.

---

## 6. What this file did not do

- It played no build. The Danger scale has no client yet (R1), so no player has seen a stance. A blind play of the first scale hunt is owed after R1.
- Every number in sections 2 and 3 is a starting value: the 0.85x floor, the 20-depth band, Muster's 480/590/710, the ×3 Rare odds, the Trait rank cuts and the dates. R4 and the Lab tune them.
- The only things for Tyler are money: Crown prices and the Premium contents.

---

## 7. The Tower and the Catacombs (2026-11-22, Tyler: "I feel like catacombs and tower are super similar")

**How it plays:** the Tower is the one climb with no top, run once a week for a ladder spot. The Catacombs stop being a second Tower. They become two hunting grounds deep under Havora, the Bone Wing and the Flooded Wing. You hunt them like any other ground, and they are where you find named armor.

**He is right.** Today both are run modes on the same engine, each with one pocket, its own start verb, a key or chest and a climb. The Catacombs add keys, wings and checkpoints, which are three more things to learn for the same decision. Once every ground has a band (section 3), two climbs with no top are one too many.

**Ruling: the Catacombs become a region of grounds on the Danger scale, and their armor becomes that region's drops.** They are not merged into halls and not cut.

| | The Tower | The Catacombs (new shape) | Halls |
|---|---|---|---|
| **Player problem** | "I've topped my grounds. Where do I prove how strong my company is?" | "My heroes' helmets and boots are plain. Where do I hunt for armor with a rule on it?" | "Is my bar actually good?" |
| **Decision it adds** | How far to push this week's run, and at which risk, for a ladder spot and the weekly chest | Which wing to hunt: the Bone Wing leans helmets, the Flooded Wing leans boots. Then the usual risk and depth | Which bar and lineup can answer a boss's wind-ups |
| **Plugs into** | The uncapped scale (the only place with no top), the best-ever floor ladder, Tower weapons, clan bragging rights | Bands (3.1), the gear rule (3.3: base tier by ground, depth raises Rare odds and Trait rank), Traits (wave 4), the market | Package 7 halls, the bar as the build |
| **Reward** | Weapons and the weekly chest. Each weapon carries its type's Trait at its key's rank, the only source of those Traits at those ranks on those tiers (`28-named-pieces.md` section 7, 2026-12-10) | Armor. The 24 named helmets and boots in `src/data/catacomb-armor.js` become drop-table rows, with their names and story. Each one's special attribute becomes a Trait in wave 4 | Hall drops |

**What goes:** the key families, the Hearth Chest route for armor, checkpoints, the separate start verb (`hr_catacomb_start`) and the `catacomb` session mode. These are the parts that copy the Tower.

**What stays:** the map, the two wings' look and story, and the 24 names.

**Why not halls?** Halls are short party boss checks. The Catacombs are a place to farm, and a boss room would throw away the map and the armor's reason to exist. **Why not cut them?** Armor has no home of its own, and the Tower already holds weapons. This gives a clean split, weapons up top and armor down below, at almost no new build cost.

**When:** wave 2, alongside R10's next grounds on the scale. Their bands sit high (the old Level 165 to 185 range) and are measured like every other ground. The Tower stays in wave 7, unchanged.

---

## 8. Plain gear in steps and the first five Traits (2026-11-22, lane/g-gear-steps; Tyler: "we aren't using the old tier item levels")

**How it plays:** on a scale ground a piece of gear is one number, its item Level. A whole kit at item Level 60 makes a hero's gear count as Level 60. Muster Barrows drops item Level 60 at every depth, worn from Level 50. A Rare from Muster can also carry a Trait, a rule like "when your target is a boss, your hits land harder", and the deeper you hold, the higher its rank. A plain piece from the next ground still beats it, so you keep a good Rare for a while and then move on.

**The table** (`src/data/gear-steps.js`; levers `gear.step-tier`, `gear.slot-weights`, `gear.trait-budget`, `gear.traits`, `gear.ground-tier`):

- A tier is `tierSteps` = 20 item Levels. Tier 0 is the starting kit. Muster Barrows is tier 3 (`DANGER_GROUNDS.muster_barrows.gearLevel` 60).
- A worn piece adds its item Level times its slot's weight to the gear part. The 13 weights sum to one: weapon 20%, body 12%, pants 9%, shield 8%, helmet and necklace 7%, boots, gloves and cape 6%, belt and each ring 5%, earrings 4%. A two-handed weapon carries the shield's 8% too. The engine's `weightGear` (R9) then sets how much of the hero the gear part is.
- `wearAhead` = 10: a piece is worn from its item Level minus 10.
- **Ranks are three, not five** (this replaces section 3.3's I to V). 04 section 10 caps rank 1 to rank 3 at under a third of a tier, so five ranks would sit about 1.5 steps apart, too close to feel. Ranks are worth 4, 7 and 10 steps on the cell that suits them best, rolled at depths 1, 8 and 15 and up. A Trait's steps are steps of the gear part, the same unit as a whole kit's item Level, and are not weighted by slot, so a rank is worth the same on a ring as on a weapon.
- All conditional steps on one hero at once: at most 20, one tier. So a whole kit a tier up always beats a whole kit a tier down, Traits and all (60 + at most 20 against 80 + its own). One piece is different on purpose: a rank III Trait is worth more than its slot's next base (a weapon's tier is 20 x 20% = 4 gear steps), so a good Rare lives several tiers. A Trait's average over every ground: at most half its best case. No Trait in the best kit on more than 40% of cells. Pity on the Rare roll: on.

**The piece, as the market reads it** (`13-market.md` section 2.3; the server's table is wave 4). Plain gear is a stack. A piece with a Trait is one account-owned row with indexed criteria: slot (each Trait belongs to one slot), base (the item), tier (a whole number, the ground's `gearLevel` over `tierSteps`), its Traits and their ranks (I to III), rarity (`traitsByRarity`: a Rare carries one Trait, a Very Rare two, never two of one stacking key), the find line (ground and depth) and an escrow state. Carry-over, Temper and imbuing are refused while a piece is escrowed. Temper and imbuements belong to the hero's slot and never travel with a sold piece (`21` D-20), so a piece's worth in steps is its base and its Traits only. With one Trait a slot in the sample, no Very Rare can roll yet: it needs two Traits on one slot, which the first batch of 20 must provide.

**The five sample Traits.** Hidden: nothing rolls, drops, plays or shows them until wave 4, and `tests/gear-steps.mjs` holds their shape and that they stay hidden. Each "when" is one of the bar's own conditions (`src/data/condition-metrics.js`), so a player who can read a slot can read a Trait.

| Trait | Slot | When | Raises | Rolls on | How it plays |
|---|---|---|---|---|---|
| File Breaker | Weapon | an area attack would hit 3 or more monsters | that attack | Muster Barrows | The area hero's weapon for packed pulls like the Barrow Pikemen's files. Dead weight on a boss or a thin ground |
| Captain's Due | Cape | your target is a boss | your hits | Muster Barrows | Built for Captain Hask and the halls. Off for almost every kill on a ground, which is why it may be strong there |
| Last File | Shield | your HP is at 40% or less | defense | Muster Barrows | The front hero's last stand. Barely fires on Steady, earns its place on Bold |
| Keeper's Carry | Helmet | the hero you heal is at half HP or less | your heal | Catacombs, Bone Wing | The healer's helmet for saves, not for topping up |
| Floodmark | Boots | a monster is casting at you | defense | Catacombs, Flooded Wing | For grounds with casters. Worth nothing where nobody casts |

**The five guards on the sample:**

1. **Equal budget at best case:** one step table for every Trait (`traitSteps`). Each row names the seat and ground it is sized on (`best`), so V7 measures it there.
2. **Conditional by construction:** no row may use the always-true condition (`in_fight`). Each "when" is false on most kills: a boss, a crowd of three, a low hero, a caster.
3. **No stacking:** each row has a stacking key, and two Traits with one key count the larger. Every sample key and slot is its own.
4. **Dominance check:** planned for V7 (wave 3). With one Trait a slot the sample can only ask whether each Trait is ever worth its slot, so the full check runs when the pool reaches 20.
5. **Pity:** `pity.rare` on. The roller (wave 4) owns its curve.

**Walk-through (Muster's gear, today's data only):**

| Step | What the player holds or can reach | Doable? |
|---|---|---|
| 1. A company of Level 55 enters Muster Barrows on the scale | Muster is the one scale ground (`DANGER_GROUNDS`), Levels 55 to 75 (its pack) | Yes, once R1's client half ships |
| 2. A drop of item Level 60 is worn at once | `wearAhead` 10: worn from Level 50 | Owed: no drop table reads `gearLevel` yet (R10) |
| 3. The piece moves the held step | The gear part, read by the power step | Owed: R9 |
| 4. A Rare drops with File Breaker, Captain's Due or Last File | `traitPool('muster_barrows')` | Owed: the roller, wave 4 |
| 5. A Catacomb Trait drops | Needs the Bone Wing and Flooded Wing as grounds (section 7) | Owed: wave 2 |

### 8.1 The 40 Traits (2026-11-22, lane/traits-20; Tyler picked every one in `14-trait-candidates.md`: "Sadly I like them all")

**How it plays:** every slot has three or more Traits, every seat has four or more sized on it (and more it can use), and each ground drops four to six of them. A Rare rolls one from the ground you hunt. A Very Rare rolls two, and they never do the same job twice.

- **Home:** `src/data/traits.js` (40 rows, numbered as in the doc), re-exported through `src/data/gear-steps.js` so a scale ground still reads its pool from `traitPool(id)`. Still hidden: nothing rolls, drops, plays or shows them, and `tests/gear-steps.mjs` GS-6 holds it.
- **Sizes:** the steps stay the source (`traitSteps` 4 / 7 / 10). They are the budget a Trait is priced and picked at. While its condition holds it lands `traitPower` (2) times that, because it holds for a third to a half of a hunt (Tyler 2026-12-25). Cards show what lands, +3 / 5 / 7% (`GEAR_STEPS.shownPct`), each within a quarter of a point of its steps at `powerStep` 0.35%. The six Traits that do something else (`does`) keep their own numbers. In band, as ruled.
- **Similar Traits share a stacking key**, so they never stack: Soft Scale and Ram's Head, Barred Door and Banded Oath, Tarred Through and Floodmark, First Rank and Early Start, Pyre Tender and Long Rite, Slack Water and Ledge Footing, Goaded and Bolting Team, Keeper's Carry and Stair Bearer, Full Wick with Banked Coals and Full Cellar, Numbed and Sour Vault, Captain's Due and Raised Colors. GS-5 reads the groups from the doc, so a new group there is red until its key is shared.
- **Party-wide Traits** (Snuffed, Raised Colors, Banded Oath) give every hero the rule, and only one copy in a party counts.
- **Hask's Bargain is the first trade Trait.** While above 90% health its offense rises by `tradeSteps` (7 / 13 / 18, shown +5 / 9.5 / 13.5%) and its defense falls by the rank's `traitSteps` (shown +3 / 5 / 7% damage taken), both doubled by `traitPower`. Its budget nets 3 / 6 / 8 steps, never over one rank's. The engine reads `trade: true` as two rule rows on one `when` (wave 4).
- **Bottom of the Quiver's exploit is closed by a start floor.** A Trait that pays for running low counts only on a hunt that started with at least twice its threshold (`startMin`, 100 arrows against 50), so carrying 50 arrows never keeps it on. GS-4 makes every future running-low Trait carry the same floor.

**The Very Rare pair rule** (the roller plays it in wave 4. Its data is the keys, `GEAR_STEPS.traitSlots` and `GEAR_STEPS.veryRareBanned`, and `tests/gear-steps.mjs` GS-5 plays it to prove every slot can roll a pair):

1. The first Trait comes from the ground's pool for that slot, so chasing a Trait still means choosing a ground. The second is any other Trait of the slot, from any ground.
2. Never two of one stacking key. A pair of one key would count once, a Rare with a dead line.
3. **The best pairs are the ones to hunt for; no pair runs away** (owner, 2026-12-23: "If nothing is 'the ideal combo' then there's no sought after combos"; 8.14 ruling 2). The key rule already bans two halves of one rule (Full Wick with Banked Coals is "strong at any mana", First Rank with Early Start is "fresh" twice). Any other pair goes on `veryRareBanned` only past `veryRareRunaway`: the best of its slot for 80% of the heroes measured, or a whole rank III Trait (10 steps) ahead of the next pair on average where it wins. The fix is the list, not a smaller number.
4. Two is the cap (`traitsByRarity`).

**The dominance-check plan** (04 guard 4, run as V7 before anything rolls):

| Step | What runs | Passes when |
|---|---|---|
| 1. Size each Trait | Each Trait at rank 3 on its `best` cell (seat and ground) against the same kit without it, 12 seeds x 12 h, held depth read | Every Trait moves the held step by 10 +- 3. Outside that, its steps are wrong (guard 1) |
| 2. Average share | The same Trait on every scale ground for its seat | Its average gain is at most half its best case (`traitAverageSharePm` 500, guard 2). A Trait over it gets a narrower `when`, not a smaller number |
| 3. Best kit by cell | For each seat x ground, the kit sampler (04 section 10, wave 4) builds the best one-Trait-a-slot kit from the 40 at rank 3 | No Trait in the best kit on more than 40% of cells, and every Trait best on at least one cell |
| 4. Pairs | The same search with Very Rares, every allowed pair a slot can hold | No pair past `veryRareRunaway` (rule 3 above). A pair past it is banned (`veryRareBanned`) |
| 5. Stacking cap | The best whole kit per cell against `conditionalStepsMax` | No hero's conditional steps at once over 20, so a whole kit a tier up still beats a kit a tier down |

The first readings to watch, from the doc's own notes: Worrier and Lime Pit (a status the hero keeps up), Full Wick, Full Cellar, First Rank and Early Start (a "fresh" or "full" state a strong party may hold all hunt), Soft Scale on Wyvern Roost (a ground built on one weakness), and Bailey Stand for hall tanks.

**Walk-through (a Very Rare cape from Krell's Hold, today's data only):**

| Step | What the player holds or can reach | Doable? |
|---|---|---|
| 1. Hunt Krell's Hold on the scale | Krell's Hold is a ground pack (`src/data/grounds/krells_hold`) | Owed: R10 opens it on the scale |
| 2. A Very Rare cape drops | Raised Colors is the Hold's cape Trait (`traitPool('krells_hold')`) | Owed: the roller, wave 4 |
| 3. Its second Trait | The pair rule allows Crag Shelter only, since Captain's Due shares Raised Colors' key | Data yes, roller wave 4 |

### 8.2 Traits in the fight, measured (2026-11-23, lane/traits-in-engine, Systems)

**How it plays:** every one of the 40 Traits now works in the fight engine when a hero wears it. Each is a rule on the bar's own condition: while it holds, its rank's steps join the hero's gear slice (capped at 20 a channel, with crits and weapon answers). Players still see none of it: nothing hands a hero a Trait until wave 4 (`GEAR_STEPS.traitsLive` false). The Lab and the tests hand them (`src/core/hunt/trait-rules.js`, `tools/balance-program/trait-kits.mjs`).

MEASURED on the set as merged at 1f3fa9fe6 (the Ford and the wings on the formula) (`tools/balance-program/redesign/trait-depth/run.sh`: the strong four of 3.1a, Steady, 6 seeds x 10 h, held from hour 4; every Trait rank III; the plain Muster four reproduces `depth-budget/muster-cplus` to the step; deltas paired on the same dice, with their standard error):

| Ground (top step) | Plain strong four | Lucky: every Trait made for the hero's seat | Theorycrafted: picked for the ground from all 40 |
|---|---|---|---|
| Muster Barrows (700) | 683.5, depth 18 | 688.8, depth 19 (+5.7, se 3.2) | 697.6, depth 20, pinned at the top (+14.2, se 2.4) |
| Hask's Ford (660) | 642.4, depth 18 | 645.4, depth 18 (+2.8, se 2.6: within noise) | 654.0, depth 19 (+11.7, se 3.6) |

- **Depth is the front hero's survival.** The hammer takes 77% of the damage on Muster and 67% on the Ford. A melee seat's own Traits are offense, and Hask's Bargain costs that front hero 10 defense steps whenever it sits over 90% health, so luck alone buys little. The theorycrafted kit puts First Rank, Sour Vault and Pauper's Share on the front (and on the Ford, where every seat is struck, on the back row too) and offense where it is free. Pay follows depth: Level XP 1.55x to 1.67x of the hours table on Muster, 1.28x to 1.35x on the Ford.
- **Under a tier, as ruled.** One tier moves the hold about 16 steps (3.1a). The best Traits moved it 12 to 14, so a whole kit a tier up still beats a kit a tier down. Nothing was capped or squeezed.
- **Dominance (14-trait-candidates step 3, 40% of cells; only 8 cells here, 2 grounds x 4 seats, counting a Trait worth 1 expected step or more in its slot):** six Traits are over 40%. First Rank, Pauper's Share, Ledge Footing and Sour Vault are in 6 of 8 best kits, File Breaker and Hask's Bargain in 5. The causes: a strong four on Steady sits "fresh" (over 90% health) and "unhurt" (nobody under 70%) most of the hunt; the Lab healer runs under 30% mana most of the hunt, so every "dry healer" Trait is nearly always on; the healer's Green Sickness keeps the pull poisoned; every seat casts an area move into packed formula pulls; and Hask's Bargain's cost only reads damage taken, so it is near free on a back-row hero. Reported to the designer, not nerfed (the full check, V7, wants every scale ground).
- **Always-on readings to watch:** Empty Wagon holds on 85 to 91% of the healer's heals, Ledge Footing on 80 to 90% of blows, First Rank on 42 to 97% (the front least). Every "casting" Trait holds a little on both grounds (the formula roles' wind-ups), not zero as 19 row 13 expected.

### 8.3 One material a tier, and a ground's base tier (2026-11-23, designer, lane/base-tier-ruling)

**How it plays:** every 20 item Levels is one tier and one metal. Steel is always better than iron and always worse than mithril, so a new word in the bag is an upgrade you can read without opening the card. A ground drops the tier its reference company can already wear, so a company at the reference Level sits mid-band, not pinned at the top.

**(a) The ladder.** A tier is `tierSteps` = 20 item Levels (section 8). Each tier is one material, and a material's item Level is `20 x (its MATERIAL_TIERS tier - 1)`. A piece is worn from its item Level less `wearAhead` (10) everywhere, so the old ladder's `level` (15 / 30 / 45 / 60 / 75 / 88) stops being a wear gate, on the plain rows and on every named twin stamped to a tier. Smithing and crafting levels stay as they are: they gate making, not wearing.

| Grid tier | Item Level, worn from | Material | Home grounds (by rule b) |
|---|---|---|---|
| 0 | 0, Level 1 | Bronze | Mill Cellar, Meadowbrook Thicket, Wickstead, Millrace Sewer |
| 1 | 20, 10 | Iron | Mosslight Glade |
| 2 | 40, 30 | Steel | Coppercap Warrens, Hask's Ford, the Slake |
| 3 | 60, 50 | Mithril | Muster Barrows |
| 4 | 80, 70 | Rune | Pyre Field, Krell's Hold |
| 5 | 100, 90 | Emberforged | Carter's Rest |
| 6 | 120, 110 | Dawnsteel | the Ox Road |
| 7 | 140, 130 | Cobalt | Wyvern Roost |
| 8 | 160, 150 | Wolfram | the Catacomb wings |

- The step tiers gear-phase-b named Damask (100) and Electrum (120) take the shipped words, art and craft chains of Emberforged and Dawnsteel instead. Two metals on one tier is the bug this fixes (steel and mithril at 40 read as an upgrade that was not one), and nine tiers have room for nine metals. Keeping the seven shipped ones whole keeps their icons, bars, woods and recipes in use. One row set a tier: Systems keeps the shipped ids where a slot has one, and the step rows fill the slots the old ladder lacks (jewels, the step cloak) with the `parts` gear-phase-b built.
- A tier past 160 gets the next new metal, named when a ground homes it.

**(b) A ground's base tier** is the highest tier at or under its reference Level: `floor(refLevel / 20) x 20`, never above it (a base over the reference puts the reference company at depth 19 or 20, CONFLICTS 2026-11-23). The Level band is the dial, never the base: where the rule would leave a tier with no home, or a ground's Levels straddle a tier with its reference on the boundary, the ground's Levels move (staged or re-cut grounds), not its base. Every tier from 0 to the highest has at least one home, so the fresh company one tier back always exists.

**(c) Each ground.** Levels from `src/data/hunts.js` `band`, reference from `DANGER_GROUNDS refLevel` where set (the scale-grounds-2 branches for the Glade to Krell's Hold). Bold marks a number that moves. Everything else is a word change at the item Level the bands were already cut on.

| Ground | Levels, reference | Base | What moves |
|---|---|---|---|
| Mill Cellar | 1-8, 3 | Bronze 0 | nothing |
| Meadowbrook Thicket | 5-15, 10 | Bronze 0 | nothing |
| Wickstead | 8-18, about 13 | Bronze 0 | its iron pieces drop as bronze (one base a ground). Iron's first door is the Glade |
| Millrace Sewer | **5-19**, about 12 | Bronze 0 | its top drops from 25 to 19, so it sits inside tier 0 (29 7.5) and stays the Level 5 party ground. The tutorial's "below" reads the band |
| Mosslight Glade | 16-31, 23 | Iron 20 | nothing |
| Coppercap Warrens | 32-50, 41 | Steel 40 | nothing |
| Hask's Ford | 45-60, 52 | Steel 40 | word only (was mithril at 40) |
| the Slake | 50-65, 57 | Steel 40 | word only (was mithril at 40) |
| Muster Barrows | 55-75, 60 | Mithril 60 | word only (was rune at 60) |
| Pyre Field | 70-90, 80 | Rune 80 | **item Level 60 to 80**, re-cut (step 3 measured it at 60) |
| Krell's Hold | 85-110, 97 | Rune 80 | word only (was ember at 80) |
| Carter's Rest (staged) | 110-125, about 117 | Emberforged 100 | word only (was Damask 100) |
| the Ox Road (staged) | 112-128, **120** | Dawnsteel 120 | its reference is its middle, 120. If the cutter measures it lower, its Levels move up by the shortfall |
| Wyvern Roost (staged) | **128-150, 140** | Cobalt 140 | Levels up from 125-142 so tier 140 has a home. It opens at the Ox Road's top |
| the Catacomb wings (staged) | 165-185, 175 | Wolfram 160 | nothing |

- **Holds:** a whole kit a tier up beats a kit a tier down (every tier is its own item Level again, so temper-play's next tier and C-2's tier back read cleanly). Found items are never scaled or capped by Level: the base is the ground's and the only gate is wear. C-2, V4 and K-6 are judged only on base tier 1 or more, and the four bronze grounds all sit inside tier 0. Confirmed: BD-7 and `new-ground.mjs` judge the K-6 hand-over only from a lower ground of base tier 1 or more.
- **The armor rung band** is one grid tier: 5 to 8% a rung (04 section 1 puts a tier at +7.2% of power; bronze to iron reads 6.7%). The 3 to 5.5% band was the 15-Level rung. Re-ruled in 8.4: each rung is read on its upper tier's grounds, and leather's bar is 3 to 8%.
- **Known gap:** no ground covers Levels 151 to 164 (content plan, section 5). Ruled in 8.4: the Flooded Wing opens at 150.
- **Economy:** an Emberforged or Dawnsteel piece is made at the same Smithing Level as before but is now item Level 100 or 120. Its book and sale rate follow its item Level (`loot-bands.js gearSaleRate` by tier), never the Smithing Level. Systems confirms it on the prices guard.

### 8.4 The reds 8.3 left, ruled (2026-11-26, designer, lane/designer-reds-1126)

**How it plays:** a new tier of armor is worth finding on the ground that drops it, the lines past Dawnsteel read the new Dawnsteel, every Level from 1 to 185 has a ground, and no Trait is a number that is simply always on.

| # | Red | Ruling | Why | Built |
|---|---|---|---|---|
| 1 | `first-week-bands` armor-rungs: iron to steel reads 2.6% a plate piece on the Glade (band 5 to 8) | **Each rung is read on its upper tier's own grounds**: bronze to iron on Wickstead, the Sewer (made iron is worn from Level 10) and the Glade (where iron drops); iron to steel on the Warrens, the Ford and the Slake (where steel drops). Plate keeps 5 to 8% a piece. **Leather's bar is 3 to 8%** | The Glade drops no steel. A steel piece there meets monsters iron already answers, and the chain is P / (P + k x the attacker's Level), so armor a tier over its ground saturates by design. On its own grounds plate reads 5.0 to 5.1% and leather 3.3 to 3.4% a piece (14.5 to 14.9% the set). Leather's tier is half armor and half aim (`gear-profiles.js` defB 550, rangeAtkB 500) and its dodge tops out sooner than plate's absorb (650 against 750), so its armor rung is the smaller half of its tier by design. Its first rung still reads 6.3 to 6.4% | `tools/balance-sim/cell.mjs armorRungs`, `tests/hunt-core/first-week-bands.mjs` (18 rows; a Boarhide mutant for the steel rung; the boots mutant re-aimed to the defect its name says) |
| 2 | `armor-line` AL1, AL4, AL10, `weapon-line` WL1, WL4, WL10, `temper-uniques` TU6: the staged lines restate Dawnsteel at item Level 88 | **Restated on the ladder.** The base is Dawnsteel at item Level 120, worn from 110, and every number of the base and the samples grows by 120 / 88 (the formula's own growth past 88), so each sample keeps its spend as a share of the line. The anchor stays 110, now by rule: it is Dawnsteel's wear Level. First Levels re-measured (weapons 115 to 117; armor plate 165, leather 122, cloth 113). The Burnt Crag Leg Plates follow the Roost to 128. The Wagon Guard's Sword is worn from the sword's first Level, 116, at 62 / 45 (keen) | A ceiling that names a number the ladder no longer has measures nothing. Scaling every number by one factor is a restatement, not a refit | `tools/balance-sim/staged/weapon-line.js`, `armor-line.js`. weapon-line green |
| 2b | Still red after the restatement: AL3 (three resistant pieces 0.2 to 0.3% over the line at the Catacombs), AL4 (the Breastplate, the Leg Plates, the Visor win nowhere), TU2 and TU6 (plate bands) | **One cause, read again after the late grounds' re-cut.** Dawnsteel plate now sits at the absorb cap on every late ground short of the Catacombs, so plate's line clears tempered Dawnsteel only at 165 and a resistance is pure extra on top of a capped armor. Those grounds' monsters were cut against Dawnsteel at 88. lane/scale-grounds-sweep re-cuts Carter's Rest, the Ox Road, the Roost and the wings on 8.3 now, so sizing a sample against rows about to move is refitting to a moving point. If the cap still binds after the re-cut, plate's late answer is a rule (a resistance, a Trait), not more armor, and the samples go through 28's sort | Named for the gate table. Owner after the re-cut: the designer |
| 3 | Levels 151 to 164 have no ground | **The Flooded Wing opens first: Levels 150-170, reference 160.** The Bone Wing stays 165-185, reference 175 | 150 is Wolfram's wear Level and the Roost's top, so the ground that drops Wolfram opens the Level it can be worn and the Roost hands over at once (K-6). The Flooded Wing is already the softer wing (its top step 515 against the Bone Wing's 580), and two wings on one band were twins: staggered, they are a step, and they overlap 165-170 as the Ford, the Slake and Muster do. Its base holds (floor(160 / 20) x 20 = Wolfram 160). If the cutter reads the reference under 160, the wing's Levels move up by the shortfall (8.3 b) | Handed: lane/scale-grounds-sweep (`new-ground.mjs` on the Flooded Wing, its `hunts.js` band and `DANGER_GROUNDS` entry and reference Levels) |
| 4 | `scaled-hunts` fee-guard (14 to 15% against its 15 bar), `hunt-screen` HS-8 and HS-14 (the tier picker's arms) | **They retire with their systems**: scaled hunts leave for the scale and the tier picker for the stance picker (section 2.7, wave 2). No fix is built for a system that is leaving | The lane that removes each system takes its cases out in the same commit and re-aims what HS-8 and HS-14 hold beyond the arms (the bar in town, the leader's pick) onto the stance picker |

**5. The Traits over the 40% line (8.2).** MEASURED: the census of 8.2 (`tools/balance-program/redesign/trait-depth/run.sh` census sets 0 and 1: the strong four at rank III, Steady, 2 seeds x 6 h, Muster at 75 and the Ford at 60), each Trait's hold share of its own channel's events, by seat, before and after.

The 8-cell dominance count can't tell a strong Trait from the only live Trait in its slot for a seat: a defense Trait that holds on 97% of a back-row healer's 92 blows in six hours counts as worth 9.7 steps and does nothing. So the ruling reads what each Trait's `when` does. **A `when` that is the strong four's resting state is an always-on number** (section 8 guard 2: false on most kills) **and is narrowed. A `when` that holds on a fifth to a half of events is a real condition, and its best-kit count is its slot's, kept for V7.** Narrowed, never shrunk (8.1 step 2). The class is ruled whole (CLAUDE.md 3.2): Early Start shares First Rank's key and condition, Slack Water shares Ledge Footing's, and Empty Wagon is the always-on healer reading 8.2 named.

| Trait | Ruling | `when` before -> after | Hold share % before -> after (hammer / bow / mage / healer; Muster, then the Ford) |
|---|---|---|---|
| File Breaker | **Keep** | an area hit on 3+ | 35 / 23 / 37 / 27; Ford 41 / 33 / 37 / 35. Its own ground's question (packed pulls), sized on Muster, and both measured grounds are packed. V7 reads it on thin grounds and bosses |
| Pauper's Share | **Keep** | your healer under 30% mana | 42 / 36 / 21 / 17; Ford 48 / 44 / 54 / 49. It wins the helmet because Full Wick never holds here, not because it holds always |
| Sour Vault | **Keep** | struck by a poisoned enemy | 26 / 25 / 10 / 56; Ford 32 / 26 / 26 / 25. It pays for bringing a poisoner, a real party pick |
| First Rank | **Reshape** | your health over 90% -> **your target's over 70%** | 41 / 68 / 69 / 97; Ford 38 / 80 / 45 / 76 -> 24 / 18 / 2 / 46; Ford 13 / 15 / 16 / 15 |
| Early Start | **Reshape** (key 'fresh', with First Rank) | your health over 90% -> **targets over 70%** | 40 / 69 / 95 / 100; Ford 33 / 74 / 61 / 72 -> 23 / 24 / 22 / 19; Ford 16 / 21 / 21 / 18 |
| Ledge Footing | **Reshape** | nobody under 70% -> **nobody under 90%** | 84 / 87 / 84 / 88; Ford 74 / 75 / 74 / 75 -> 29 / 33 / 33 / 35; Ford 19 / 22 / 23 / 23 |
| Slack Water | **Reshape** (key 'unhurt', with Ledge Footing) | the party over 90% -> **over 95%** | 80 / 83 / 81 / 85; Ford 58 / 61 / 61 / 61 -> 42 / 47 / 46 / 50; Ford 28 / 33 / 34 / 34 |
| Hask's Bargain | **Reshape** | your health over 90% -> **under 90%** (more damage dealt and taken) | 42 / 69 / 96 / 100; Ford 35 / 75 / 63 / 74 -> 55 / 32 / 5 / 0; Ford 67 / 26 / 38 / 28 |
| Empty Wagon | **Reshape** | your mana under 30% -> **under 15%** | healer 86; Ford 92 -> healer 18; Ford 14 |

- **Hask's Bargain** paid its cost in damage taken, so on a back-row hero who is rarely struck it was free offense. Below 90% health the trade lives where the blows land: the front pays it and gains on the same blows, and a hero who is never hit gets nothing from it. Its numbers are unchanged (net 3 / 6 / 8 steps).
- **First Rank and Early Start** read the hero's own health, which a strong four keeps over 90% most of the hunt. Reading the target's health makes them the opening of each kill, alike for every seat. Over 90% was too narrow in packed pulls (2 to 6%: the area casts wear a target down before it is picked), so the line is 70%.
- **Nothing was shrunk.** Every rank keeps its steps (4 / 7 / 10, shown +3 / 5 / 7%).
- **V7 still owes the full check** on every scale ground and seat (read on the five open Trait grounds, 2026-12-05: 8.12). Watch next: a slot with no live Trait for a seat (the body for a mage, the boots for a tank) makes its least-dead Trait "dominant". The fix there is the pool's next batch, a live Trait for that seat, not a smaller number.
- **Tests:** `tests/hunt-core/trait-rules.mjs` (a scene for the target's health; the real settle wears Hask's Bargain on the tank, where it holds), `tests/gear-steps.mjs` (tooltips).

**Walk-through (a steel set on the Warrens, today's data only):**

| Step | What the player holds or can reach | Doable? |
|---|---|---|
| 1. A Level 32 company in iron reaches the Coppercap Warrens | Iron is worn from 10 and drops on the Glade (16-31); the Warrens open at 32 (`hunts.js`) | Yes |
| 2. A steel piece drops | The Warrens' base is steel 40 (`DANGER_GROUNDS gearLevel`), worn from 30 | Yes |
| 3. The plate body takes about 9% off what reaches HP, the set about 20% | `armorRungs`: plate iron to steel on the Warrens, body 9.4%, set 19.6% | Yes, measured |
| 4. Leather's set takes about 15% off, and its aim rises with it | Boarhide over Studded: defB 16 over 8, rangeAtkB 15 over 7 (`gear-stats.generated.js`) | Yes |

### 8.5 Three reads from lane/ci-reds-1126, ruled (2026-11-26, designer, lane/designer-sig-1126)

**How it plays:** a hero who has outgrown a ground can sit on its hardest Danger safely and is paid only the band's top for it, the monsters' aim is written for the hero the Level clock actually makes, and a lone new hero is judged by how fast it levels, not by how many kills it sees.

| # | Read | Ruling | Why |
|---|---|---|---|
| 1 | No kitted hero past content dies on Deadly alone in 0.25 h (145 on the Roost in Cobalt, 185 / 300 / 400 on the Unmarked Catacombs, MEASURED, `baseline.mjs` 5b) | **Correct, kept.** Deadly is cut for its own ground's band. A hero past the band has outgrown it and may sit there unharmed. The death checks play a hero at or under the ground's top Level (the Blessings check's 145 on the Catacombs, as re-pointed). No Danger grows with the hero's Level | Level 200 is a big deal. A scale that rises with the hero makes every Level a tax (section 2, "a higher Level is paid less for the same depth"). It is not a farm: depth pays only up to the band's top (sections 2 and 3), so the outgrown ground pays less than the hero's own. The answer past the last ground is the next ground, a data row |
| 2 | REF_HERO (2026-11-23 skills-time-parity): the harness hero on the clock reads Melee 139 at Level 110 against REF_HERO's 82 | **The measured career wins. REF_HERO is whatever `gen-ref-hero` writes from careers played on the Level clock, never a typed table.** The monster lanes re-derive every `aim` and `evasion` from it in the same pass as lane/scale-grounds-sweep's re-cut, so the ground rows move once. The roll to hit stays | A monster written for a hero the game no longer makes misses or lands by accident. The check already follows the generator (ci-reds-1126), so the re-measure needs no edit. Retiring the roll to hit is a combat-engine change with no player problem named |
| 3 | The lone Level 10 at the Thicket kills about 66 an hour (2 a settle, MEASURED in `per-player-cost`) | **Kept. Kills an hour is not a first-hour target. Level XP a hunted hour against the hours table is** (section 2, T-02's re-aim). The guard's excuse for that fixture stands | Pay a kill is floored by the hours table, so a lone hero's pace is held by XP, not by kill count. The scale is cut for a four, so a lone hero on its ground's reference sees fewer, longer kills by design. The blind first-hour pass after the big release (CLAUDE.md 3.3b) reads how a kill near a minute looks on the hunt screen |

### 8.6 The Trait piece on the server (2026-11-26, lane/t1-traits-drop, backend; STAGED and dark)

**How it plays:** a Rare that drops on a Muster hunt is one piece the account owns: a Muster base of its slot in the kind its finder wears (a Mithril Sword, a Warlock Sash), its Trait at rank I, where and when it was found. The hunt that found it says so the moment it lands, the return card names it, and it plays in the fight once the hero wears it. A closed hunt and a watched one find the same pieces.

- **The row** (`supabase/migrations/1071-trait-pieces.sql`, `trait_pieces`): owner account, the hero that found it, base, Trait slot, item Level (the ground's `gearLevel`), rarity, Traits `[{ id, rank }]` (a Signature piece: none, and its `signature`), ground, step, depth, and the kill that made it (instance, the monster's unit, the instant; unique, so a kill lands once). Escrow and worn columns wait for the market and the wear verb.
- **The base is drawn** after the slot, the Traits and the ranks (`src/core/trait-roll.js` step 5, so no earlier draw moved), over the pieces the ground drops in that slot at its base item Level (`src/core/drop-rate.js traitBasesOf`) that are the kind its finder wears there. Ruled below.
- **The server re-proves every piece** the engine proposes (`hr_trait_pieces_land`): its ground's cell, base and item Level, the rarity's Trait count, the pair rule, the rank at the depth the server reads from the step (`hr_piece_depth_of`, `hr_piece_top_rank`, generated by `tools/gen-trait-pieces.mjs`), the step under the window's proven ceiling, the instant inside the window, at most one piece a journalled kill. Pity is the one pity ruled below (`hero_pity.misses`, the finds owed), carried by the read and bounded by the kills times the ground's pity step.

#### 8.6.1 The pity and the base, ruled (2026-11-26, designer, lane/designer-pity)

**How it plays:** every kill you are at gives you your own roll for a Rare. Each miss makes the next roll a little likelier, by what that kill was worth, so a long dry spell always ends and an early lucky find can still happen. Partying, going deep or switching grounds never stores up luck to spend somewhere else. When a Rare lands, it is a piece you can put on: a wand if you fight with a wand, cloth if you wear cloth. What you still choose is the Trait, by choosing the ground.

| Call | Ruling | Why |
|---|---|---|
| Which pity | **Personal loot's, the finds-owed model** (`src/core/personal-loot.js`, `PERSONAL_LOOT` grow 8000, base 341 since 2026-12-05; ruled at 4000 / 438, see the amendment below). The roller's missed-rolls model is retired from `trait-roll.js` | The missed-rolls model reads a count of kills at whatever the next kill's chance is, so misses banked where a kill's chance is small (a party of four, depth 1) are spent where it is big (alone, depth 20). MEASURED: that hero found 1.54x the Rares its hours state. Counting each miss as the find it was owed makes the same run 0.97x. A tradeable piece's supply must be its stated hours |
| Pity or none | **Pity, on** (`GEAR_STEPS.pity`) | With none, 17% of heroes go a whole 70-hour week with no Rare and the unlucky 1% wait 4.6x the mean. Grow 4000 cuts the 1% to 2.9x (p90 1.94x, inside 21 L2's "under 2x") and keeps early luck (p10 0.20x the mean). A steeper curve buys little: at grow 20000 the p90 is still 1.83x and early finds drop to 9% of heroes in the first quarter. In band, kept |
| Its unit | **A billionth of a find** (`PITY_UNIT` 1e9) | A Very Rare miss in a party of four at depth 1 is worth about a millionth of a find, so millionths rounded it by up to half and could round it to nothing on a fast ground. `gen-flame-temper` refuses a unit under 1e9 |
| The base | **The kind the finder wears in that slot** (`GEAR_STEPS.traitRoll.baseFit` 'worn', `drop-rate.js kindOf`: armor class, weapon type with a caster's discipline, off-hand kind), among the ground's own bases at its item Level. Nothing worn there, or no base of that kind on the ground: any of them, uniformly | Uniform made two of three Rares a piece its finder cannot wear (a sword File Breaker for a mage), so each one forced the same sell-or-carry choice the player had already made by picking a wand. That is a repeated decision. Weighting by the drop rows is worse: Muster's rows drop a Maple Staff 50x as often as a Maple Bow, so about 1.4% of a bow hero's weapon Rares would be a bow or a crossbow (each row read at its own hours). The Trait stays the market's question: Muster rolls five Traits over four slots, so most heroes still find Traits they will sell |

**MEASURED** (`node tools/balance-program/redesign/drops/hero-week.mjs`, the real roller, the reference company's held step at depth 10, Muster and the Ford; 2000 heroes a week cell, 200 a wanted or kit cell; "before" is the roller as merged at c37ea13dc, rolls-pity and a uniform base):

| Read | Before (rolls pity, uniform) | No pity | Ruled (finds owed, worn kind) |
|---|---|---|---|
| Rares in a fresh hero's first 70-hour week, Muster (p10 / p50 / p90, mean) | 1 / 1 / 2, 1.39 to 1.47 | 0 / 2 / 4, 1.90 to 1.97 | 0 / 1 / 3, 1.54 to 1.59 |
| ...of them a piece the hero can wear, Muster | 0.28 to 0.52 | 0.39 to 0.63 | 1.16 to 1.59 (bow and healer 1.16 to 1.20: they hold no off-hand, so a shield-cell Rare is either kind) |
| Rares a week, the Ford (all wearable once ruled) | 1.38 to 1.48, wearable 0.44 to 0.52 | | 1.52 to 1.64 |
| Hours to one named Trait on a base the hero can wear, Muster, mean (weapon Trait / armor Trait) | 1,073 to 1,911 / 371 to 482 | | 266 to 325 / 141 to 160 (uniform base with this pity: 1,008 to 2,041 / 414 to 481) |
| The same on the Ford (boots and pants) | 199 to 246 | | 77 to 81 |
| Bank and spend: 10 h in a four at depth 1, 10 h alone at depth 20, x20, finds against stated (and reversed) | **1.54 (1.48)** | 0.99 (1.02) | 0.97 (0.95) |
| Kit spread (V10's proxy): Muster Trait slots holding a wearable piece after 200 h alone, p10 / p50 / p90 | | | 2 / 3 / 4 of 4 (hammer, mage), 1 / 2 / 3 of 3 (bow, healer). Uniform: 0 / 1 / 2 |

- **V10, the luck ceiling, holds on both grounds by construction.** The whole best kit against none is +14.2 steps on Muster and +11.7 on the Ford (8.2, MEASURED), under `kitSpreadMax` 20. Muster rolls rank I only (4 steps a Trait), so its p90 kit against its p10 kit at 200 h is two Traits, 8 best-case steps. The ruled base fills kits sooner, so the unlucky hero is nearer the lucky one at any hour count.
- **Amended 2026-12-05 (lane/personal-loot-live, 21 section 9.4): grow 8000, base 341, for margin.** At 4000 / 438 the played first-Rare cells read p90 1.87x to 2.02x the mean, one over L2's line. At 8000 / 341: 1.89x computed, 1.82x to 1.94x over 90 played cells on five grounds, the mean wait unchanged, bank and spend 0.98 to 1.00 of stated. Early luck stays (p10 0.23x). The server's pity step follows the base (Muster 175,109 Rare and 17,511 Very Rare parts a kill, `1139`).
- **A first week runs a little short of the stated rate.** A fresh pity starts at 44% of the stated chance and rises, so a hero's first 70 hours hold 1.57 Rares, against 1.95 with no pity. The long-run rate is the stated one (the exact mean, computed: 1.0005 to 1.0011 of 1 / p). Accepted for the shorter tail.

**Exploit review.** Pity: a window's pity may grow by at most its kills times the ground's pity step, the most one honest miss adds there (alone, at the ground's top depth, on a flame at its ceiling: `tools/gen-trait-pieces.mjs pityStep`, `hr_piece_grounds` 224,919 Rare and 22,492 Very Rare parts a kill on Muster). A forged pity past it refuses the settle (`pity_over`). No mode can bank pity, so no hunt plan beats the stated hours. The base: it changes which piece of the ground's own list, never how many pieces, their item Level or any gold, and the server still proves the base is the ground's. A hero who wears a kind to farm that kind's pieces fights in it. Market supply by kind now follows who hunts each ground, which is where its demand is.

**Walk-through (a caster's first Muster Rare, today's data only):**

| Step | What the hero holds or can reach (steps before it, plus its kit) | Doable? |
|---|---|---|
| 1. A Level 55 caster wears a Willow Wand and a Scholar Robe Top | The Willow Wand drops on the Slake (Levels 50 to 65), the Scholar Robe Top on Hask's Ford (45 to 60), both worn from 30 (`items.js`) | Yes |
| 2. Its four enters Muster Barrows on the scale | Muster's band is 55 to 75 (its pack) | Yes |
| 3. Every kill it is at rolls its own Rare chance, a miss adds the find it was owed to its pity | `rollKillFor` with `personal-loot.js` pity, carried in `hero_pity` | Dark: `trait_drops` is off until wave 4 |
| 4. A weapon Rare lands: File Breaker or Snuffed, on a Maple Wand | Muster's weapon cell holds both, and its weapon bases include the Maple Wand, the kind of a Willow Wand (magic, destruction) | Yes, once lit |
| 5. A body Rare: First Rank on a Warlock Robe Top (cloth, the Scholar Robe Top's kind). A shield Rare: Last File on the Maplebound Spellbook or the Mithril-Faced Shield, since it holds no off-hand | Muster's body and shield cells and bases | Yes, once lit |
| 6. It hunts alone at depth 20 the next day | Its pity carries as finds owed, worth the same there | Yes |
| 7. It puts the Maple Wand on and File Breaker plays | Worn from 50. The engine plays a worn Trait (8.2) | Owed: the wear verb (lane/t1b-piece-verbs) |

- **Tests:** `tests/drop-formula.mjs` DF-4 (the bank-and-spend run on one carried pity, the retired model planted as a mutant and caught; a caster in a wand and cloth finds only its kinds; a staff is not a wand), `tests/trait-pieces-db.mjs` TP-2 (both doors find each slot's piece of the four's worn kind, the planted pity step) and TP-4 (a pity past the kills' worth is refused), `tests/personal-loot.mjs` PL-5 (the unit), `tools/gen-trait-pieces.mjs --selftest` (the pity step is the top honest miss), `tools/gen-flame-temper.mjs --selftest` (a unit a Very Rare miss rounds away in is refused).
- **Found, for the wings' re-cut** (lane/scale-grounds-sweep, staged): the Catacomb wings' helmet and boot bases are 15 pieces stamped item Level 160 whose stats run from a Midwife's Hat (defense 2) to a Wolfram Helm (80). The ruled draw keeps the kind, but inside one kind a wing Rare can still land on a bronze-tier body. One base a kind a slot at the wing's tier, as the open grounds have, settles it.
  - **Built (lane/refhero-recut, 2026-11-27):** the wings drop their tier's base alone (`src/data/base-drops.js`, Wolfram 160): every slot reads one base a kind. The 24 Hearth Chest pieces leave the wings' drop rows and keep their key tier's step and item Level (the Midwife's Hat iL 20, Dunn's Slippers 120); the Hearth Chest is their one door until section 7 retires the descent. Guard: `tests/drop-formula.mjs` DF-7, no Trait base under its ground's tier (a wing hat planted back is caught).
- **Worn:** `hr_hunt_instance_read` hands each member `worn_traits` (every piece whose base its equip slot holds, plus a named piece's `fixedOn` Trait) and `worn_signature` (the first Signature put on); both doors and the viewer's live start point play the same list.
- **Dark:** three switches (`trait_pieces`, `signatures`, `trait_drops`) off at apply; `GEAR_STEPS.traitsLive` and `SIGNATURE_RULES.live` stay false.
- **Worn and sold (lane/t1b-piece-verbs, 2026-11-26; `1072-piece-verbs.sql`, STAGED behind `trait_pieces`):** a free piece goes on a hero in town with Equip on its slot's line (`hr_piece_wear`), and comes off with Unequip, back to the account's pieces. Its base never reaches the bag as a plain item, on every door that changes a slot (the equip verb, a setup switch, Wear upgrades). The store buys a free piece at its floor share of V (`src/core/piece-value.js`: a Muster Rare at item Level 60 sells for 16,365, a Very Rare at 80 for 221,575, at the piece's own floor share, 8.7), at most 20 an account a day, after a second press says the price; the piece is gone and the ledger keeps it. Salvage ships after v0.3.0 (20 section 1.3: no scrap yet). The browser shows a piece through the standout frame on the doll, a Rares strip under the bag, the drop alert (`hunt_settle.found` and the section's fresh finds) and the return card's line. Open for the designer: CONFLICTS 2026-11-26 piece verbs.

### 8.7 What the store pays for a piece, ruled (2026-11-27, designer, lane/designer-calls-1127)

**How it plays:** a Rare you won't wear sells to the store for about an hour of pay at that piece's Level, any day you like. Once the market ships, selling it there always pays at least as much.

| Call (CONFLICTS 2026-11-26, piece verbs) | Ruling | Why |
|---|---|---|
| The price against `storeBudget` | **Pieces sell outside the stack budget at their own floor share, `PIECE_VALUE.floorSharePm` 250** (search 200 to 400; `src/data/piece-price.js`). No hours budget for pieces. The 20 a day count stays a security fuse, not a balance number | `storeBudget` bounds idle labor, and an account can always add more of that. A piece's supply is the drop table's hours, proven kill by kill (8.6, 8.6.1), so the supply is the bound. 0.25 V is the lowest price the book takes for a piece (13-market 2.7), so the store pays exactly the floor the market would have, and a market sale always beats it. At the stack floor's 0.4 each rarity mints about 2.6% of the reference's coin, and the full ladder 6.9% |
| A Very Rare's rank term | **Kept: the best Trait's rank** | A wanted order matches a piece on any one of its Traits at a lowest rank (13-market 2.3), so the market reads a Very Rare by its best Trait. Its second Trait is priced by the rarity's 400 hours against a Rare's 40. A mean or a sum would price a piece by something no buyer's order asks for |

**MEASURED** on the gold ledger (`node tools/balance-program/redesign/sinks/ledger.mjs`, now with a `pieces` line in minted; `--all-rarities` adds the Very Rare and the Signature). The reference four at day 180. ASSUMED: every Rare not carried (four in five) is sold at rank II, the reference's depth 10. That's the line's upper bound, since a hero also keeps the pieces it wears.

| Reading | Pieces, share of minted | Sinks over minted | With the hall |
|---|---|---|---|
| Pieces not counted (the ledger before this lane) | 0 | 87.7% | 89.2% |
| v0.3.0, Rares, at 0.4 | 2.6% | 85.4% | 87.0% |
| **v0.3.0, Rares, at 0.25 (ruled)** | **1.6%** | **86.3%** | **87.8%** |
| Rare, Very Rare and Signature, at 0.4 | 6.9% | 81.6% | 83.3% |
| Rare, Very Rare and Signature, at 0.25 | 4.4% | 83.8% | 85.5% |

- **In band for v0.3.0** (gate 7: 85 to 90%), with room. A Muster Rare at item Level 60 sells for 16,365, one hour of wage(60). A Very Rare at item Level 80 with ranks I and II sells for 221,575.
- **Named for the next patch.** When the Very Rare and the Signatures roll, gate 7 reads 83.8% at this floor. That patch re-reads the ledger with the market's cut and sets its own dial in the same pass (the Very Rare's floor share, or its carry share).
- **Exploit review.** The bid only fell. The fuse, the quote check and the per-call clamp are unchanged. The twin (`hr_piece_store_bid`) now reads the piece's own `floor_share_pm`, pinned at every rarity, rank and 13 item Levels against the core.
- **Tests:** `tools/gen-piece-value.mjs --selftest` (9 refusals: a floor share past 1000, and the twin or the core pricing with the stack floor), `--check`; `tests/econ-levers.mjs` EL-SINK reads the ledger with piece sales; `tests/piece-verbs-db.mjs` PV-3 (the section's price is the twin's) on the replay.
- **First principle, flagged.** A company that comes back to 25 Rares sells 20 today and the rest tomorrow. The plan's loot rule ("sell pieces no hero would wear", 13-market 2.5) is the fix, and it ships with the market.

### 8.8 What the Dawnsteel uniques are for on the ladder, ruled (2026-11-27, designer, lane/designer-calls-1127)

**How it plays:** past Dawnsteel the ladder keeps going, Cobalt then Wolfram, and every ground drops its own tier. What makes a late drop special is its Traits, a Signature, or a named piece's rule (fire does less to you, a hammer hits Bone Walls harder). There is no second line of "better Dawnsteel".

**The read (CONFLICTS 2026-11-27, ci-reds-1126c).** `grade.mjs --selftest` U1 and U2 dress a tank at the Catacombs' floor (165) and want the staged plate sample worn (the Watchman's Helm, the Limewashed Plate, the Keeper's Leg Plates). The kit wears Cobalt in all three slots instead. Same cause as `armor-line` AL3 and AL4 and `temper-uniques` TU2 and TU6: the staged lines (`tools/balance-sim/staged/armor-line.js`, `weapon-line.js`) are a ceiling of Dawnsteel x Level / 110, drawn when Dawnsteel was the last standard tier. On 8.3 it isn't. Cobalt (140) and Wolfram (160) are standard tiers past it, and a new metal comes with every 20 Levels after.

**The ruling.**

1. **The lines past Dawnsteel retire.** A ground's gear ceiling is its base tier's formula piece (8.3 b), the same rule on every ground. The staged line files leave with the guards that test them (U1, U2, AL1 to AL10, the weapon line's, TU2 and TU6). They retire with the system they test, not to get green. Systems, HANDOFFS 2026-11-27.
2. **Each staged unique goes through 28's sort, onto its home's base tier.** A piece with a real rule (a resistance, a bane) becomes a named piece of its home ground's tier: the formula's numbers for its slot and weight, plus its rule (28 (c)). A piece whose only mark is a flat number or a stat trade (crit, heavy or light armor) is cut. Its ground's Rares are the unique drops there. A piece with no home in the plan is cut (28 (d)). The table is `28-named-pieces.md` section 2.7: 6 kept, 7 cut.
3. **Tempering a unique is Temper on steps** (21 section 2), by item Level like every piece. The separate uniques ladder past tier 7 leaves with the line.

**Why.** A unique sized against a tier that is no longer the top is outranked by the next plain tier, which is what U1 and U2 show. Re-sizing it against Cobalt would last until the next metal. On 8.3 the variety past Dawnsteel comes from systems that scale with the ladder by themselves: 40 Traits on every base, Very Rares, 46 Signatures, and named pieces whose rule answers their own ground. That's the mix-and-match, farm-your-own-set chase, and none of it is a stat offset that the next tier erases.

**Walk-through (a Level 150 tank on the Catacomb wings, today's data only):**

| Step | What the hero holds or can reach | Doable? |
|---|---|---|
| 1. Wears Cobalt plate from the Roost | `cobalt_helm`, `cobalt_platebody`, `cobalt_platelegs`, item Level 140, worn from 130 (`gear-stats.generated.js`); the Roost's base is Cobalt 140 (8.3) | Yes, staged ground |
| 2. Enters the Flooded Wing at 150 | Its band is 150-170, base Wolfram 160, worn from 150 (8.4) | Yes, staged ground |
| 3. A Wolfram plate piece drops and replaces the Cobalt one | `wolfram_platebody` defense 164 against Cobalt's 143 | Yes |
| 4. Keeper Dunn drops the Keeper's Leg Plates | A Wolfram leg plate (defense 116) that takes 10% off ice, the answer to his Snuff the Candles | Yes, staged ground. Dunn's Rare row, 0.3% a kill (lane/named-piece-drops) |
| 5. A Rare drops on a Wolfram base with one of the wings' Traits | `danger.js` the wings' `traits: traitPool(...)` | Dark until `trait_drops` lights |

### 8.9 What the re-cut left, ruled (2026-11-27, designer, lane/designer-recut-calls)

**How it plays:** a priest who mends the dead still makes you kill him first, but he no longer doubles every fight, so Krell's Hold levels you at the usual speed. Ten points of Defense on a new hero take about a fifth off the blows that land, and less as the hero grows. A Burn at the Hearth lights your next hunt. A named piece drops only as itself.

The reads are CONFLICTS 2026-11-27 (lane/refhero-recut, lane/f1-inner-flame, lane/named-piece-drops). MEASURED means the real engine: `tools/balance-program/redesign/held-four.mjs` cells as `tests/lineup-v4.mjs` and `level-curve.mjs` C7 play them (3 seeds x 2 h), and `tools/new-ground.mjs --hold-level --hours 10 --seeds 4` for the bands.

| # | Read | Ruling | Why |
|---|---|---|---|
| 1 | `lineup-v4` V4-1: the mage four out-earns the mixed four on six grounds (Warrens 1.02, Slake 1.23, Krell's Hold 1.40, Carter's Rest 1.13, the Ox Road 1.30, Wyvern Roost 1.10; ruled: one ground, at most 1.15) | **Stays red. No Magic number is cut to pass it: the cause is the front seat, ruled in 8.9.1 and handed to a combat lane.** Built here: only the Warder's mend (item 2). On this lane's final tree the guard reads (exit 1) the Warrens 1.02, the Slake 1.23, Krell's Hold 1.07 (was 1.40), Carter's Rest 1.13, the Ox Road 1.31, Wyvern Roost 1.10 | Measured (8.9.1), the mage four is a symptom. The best four on every measured ground has no front: three mages and a healer earn 1.24x to 1.75x the mixed four and three bows and a healer 1.14x to 1.21x, while the tank-fronted fours read 0.98x to 1.12x. Cutting Fireball and Hoarfrost 40% ties the mage four on ten of twelve grounds but takes 3 to 12% off the reference four's pay everywhere (Pyre Field -12%, Carter's Rest -8%, Muster -6%, which puts Muster's C7 at about 0.81), and leaves the frontless four on top. That's a refit to the guard that breaks the bands and keeps the problem |
| 2 | `level-curve` C7: Krell's Hold pays 0.73x / 0.74x the hours table (its four kills 93 a head an hour, the pay splits the table over 120) | **The Warder's mend halves: `MONSTER_ROLES.warder.mend.seconds` 1.2 -> 0.6** (every 8 s, lever `mf.mend`, range 0 to 3). The four grounds with a Warder are re-cut on it by `new-ground.mjs` (coin read back as played): Krell's Hold 0 / 20 / 120 -> **0 / 40 / 115**, coin 4000 -> **3100** (1.01 of the wage); the Ox Road 0 / 90 / 175 -> **0 / 100 / 170, refKillsHead 125, refHeld 95**, coin 2500 -> **2400** (0.99); Hask's Ford top 645 -> **640, refKillsHead 135** (coin 6600 as played, 1.03); the Glade 0 / 50 / 120 -> **0 / 60 / 115, refKillsHead 140**, coin 7800 -> **7900** (1.00). Drop chances re-derived from their hours (`gen-drop-hours --write`), 1061 and 1071 regenerated. **C7 green**: Krell's Hold 0.94x / 0.94x, the Ox Road 0.96x / 1.13x, every other ground 0.84x to 1.13x | Krell stands up to three Pyre Priests in a pull. At 1.2 s each undid 15% of the company's damage, a Grave Guard took 69 s to drop, and the reference four killed 93 a head where every other ground's kills 110 to 145. The ground's band, its density and its XP can't answer that: the band is re-cut on the hold whatever it is, a pack change moves C1's fingerprint (a 3-hour pace re-measure), and on the scale a kill's XP is a share of the hours table split over the ground's kill rate, which the server never lets fall under 120 (its one XP ceiling a kill). The mend is the cause, so the mend is the dial. MEASURED with the mend alone: 0.73x -> 0.96x (kills 93 -> 114 a head), with no mend 1.09x, so half keeps the priest a real "kill him first". The Ox Road's Drover pushed that ground to 1.22x at Level 130 before its re-cut, which is why all four Warder grounds were cut together |
| 5 | REVIEW notes on the re-cut's sustain read: the reference company's regeneration share is 96 permille on the Mill Cellar and 87 on Krell's Hold (`SUSTAIN.freePm` band 100 to 250) | **Krell's Hold: fixed by item 2**, it reads **102** on its re-cut and its verdict is OPEN. **The Mill Cellar's 96: in band, kept, no change** | The band is the Lab's room for a lever whose job is the top (regeneration never carries a hunt alone, 04 section 3). A low share costs a little more food, never a death. Krell's 87 came from 69-second fights that left no time to rest, the same cause as item 2. The Cellar's 96 is the first ground on the starting kit for Levels 1 to 4, 4 permille under the floor, inside a reading's grain. Re-cutting it would read the same |
| 3 | `balance-sheet` defense-worth: +10 Defense at Level 10 cuts 17.9% of a same-Level regular's landed blows against a ruled 14% (band 12 to 16%). The only dial is `TO_HIT.base` (20 -> about 27), which re-derives every formula row's aim and evasion | **Re-ruled on the clock's hero: 15 to 21% at Level 10.** Level 105 keeps 3 to 6.5% (it reads 6.1%) and the fall stays smooth to Level 400. No re-cut | 14% was a reading of the old line, where the reference hero held Defense 11 at Level 10. The clock's hero holds 4, so ten points are 42% more of a rating of 24 (base 20 + 4). The rule behind the number is Tyler's (2026-11-18): Defense is stats against stats and never a doubling (the yard's +10 was 30 to 59%). 18% keeps that. Moving the base to 27 would make every Defense point worth less at every Level to move one reading on a hero nobody plays at Level 10 with +10 Defense, and it re-derives 72 formula rows and re-cuts all 16 bands. A full re-cut has to buy a player something. This one buys nothing |
| 4 | `lane/f1-inner-flame`: luck is frozen per hunt (`hunt_flame.luck_pm`, set as the hunt begins). A Burn, a stoke or the decay moves the next hunt's luck | **Confirmed**, with the rest of the four calls (only the hunt's own drops burn, the fuel's top Level frozen per hunt, a called room's Remains stay in the bag) | One result online and offline is the house rule (CLAUDE.md section 6), and a watched hunt settles at other instants than a closed one. A company that hunts its day starts each hunt at the steady height, so the design's numbers hold (21 section 8). Two things go with it, for the Hearth panel's client lane: the panel shows the fire's luck now and each running hunt's own luck as two lines (the hunt's from `luck_pm`), so the browser never shows one number while the server rolls another (section 6 of CLAUDE.md), and the Burn press reads "Lights your next hunt" while a hero is out. **First principle, flagged:** a player who Burns mid-hunt and wants it now can leave and start again, a repeated hand action. The stoke rule set once keeps the fire steady, so the gain is small. If the blind pass after the release sees players restarting hunts after a Burn, the fix is a Burn that opens a new luck window at its own server instant, journalled like a leave (backend) |
| 6 | `gen-tally-tasks --check`: 1066 is stale on the set, and the regenerated file refuses its own replay | **Not a data call. Owner: Systems** (the tool, exposed by lane/retire-dawnsteel-lines). Regenerated, 1066's tier book gains four named pieces (`burnt_crag_leg_plates`, `keepers_leg_plates`, `limewashed_plate`, `paupers_shroud`) whose only home is a staged pack's items. `gen-catalogues` renders 1065's `hr_item_slots` on the whole view (`tools/pack/whole.mjs`: the base and the folded packs only), so they are not there, and 1066's own check wants both tables to agree. The fix is `gen-tally-tasks` reading the same whole view for its own file, as `gen-catalogues` does. **Built by lane/ci-reds-1127b (d9d8b6cba) while this lane ran: `--check` exits 0 here with 1066 as the set has it** | A staged pack's items reach the server in the pack's own file when it ships. The tier book must name exactly what `hr_item_slots` names. No piece, task or gold moves |
| 7 | `lane/named-piece-drops`: which measure a named piece's drop rate holds. Keeper Dunn's two pieces read 15.2 h for a lone hero at the floor (drop-tables' rare pace) and 57 h for the reference company (his share of a bigger pull is small). The others read 15.4 to 26.5 h at the reference | **The reference company at the reference step is the one meaning of an hour** (`drop-hours.js`, the one every scale drop and 8.6.1 read). **A named piece past Krell's Hold drops every 15 to 60 hunted hours a hero at the reference.** All six are inside (Limewashed Plate 15.4 / 20.6, Pauper's Shroud 16.6, Watchman's Sword 25.0, Burnt Crag Leg Plates 26.5, Dunn's two 57). No chance moves | The scale is cut for the reference four, so its hour is the hour players hunt. The lone floor reading is the tier path's, and it retires with it. Quadrupling Dunn's chance to fit 10 to 20 h would put the floor pair at about 4 h, a farm. Tyler's rule is generous through Krell's Hold and really rare after it (2026-11-20). A wing spans about 20 Levels, a few hundred hunted hours, so even Dunn's 57 h drops several times while a hero is there |
| 8 | `lane/named-piece-drops`: four named pieces are Trait bases today (`kingsgrate` on the Sewer, `grayjaws_ruff` on the Thicket, `houndskin_cloak` and `bramble_blade` on the Glade); `isTwin` keeps only `statsAs` twins out | **No named piece is a Trait base.** A named piece's one door is its own drop row. `drop-rate.js isTwin` widens to every piece off its ground's plain ladder (a `statsAs` twin, a piece in a ground's `pieces`, a drop row's own one-off), and 1071's `hr_trait_bases` is regenerated by `gen-trait-pieces`. Handed to Systems (`src/core`), with one check: a ground whose Trait pool names a slot whose only base was a named piece gets that slot's plain base on its rows, or drops the Trait from its pool | Two doors would make a piece's supply its row's hours plus every Trait roll that lands on it, and 8.6.1 holds a tradeable piece to its stated hours. A named piece's rule (Kingsgrate's grate, the Ruff's steadiness, the Bramble Blade's bane) is what makes it that piece. A Trait goes on the plain base beside it, so "Iron Sword with File Breaker" and "Bramble Blade" stay two clear choices. Today the Thicket rolls no Trait, so only the Sewer's and the Glade's rows can move |

#### 8.9.1 The front seat (V4-1's cause), ruled

**How it plays:** a party wants someone up front. The pack runs at you, and if nobody in plate stands in its way, your mages and archers take the hits. A tank and a healer are how a four goes deep, and four of anything is a worse party than a mix.

**MEASURED** (this tree with the Warder's mend at 0.6, before the four Warder grounds were re-cut, the lineups at each ground's reference Level, Steady, held start, 3 seeds x 2 h, Level XP a head an hour over the one-each mixed four; the cell's hold in brackets):

| Lineup | the Slake | Krell's Hold | Carter's Rest | the Ox Road | Wyvern Roost | Muster |
|---|---|---|---|---|---|---|
| hammer, bow, mage, healer (V4's mixed four) | 1.000 (94) | 1.000 (29) | 1.000 (72) | 1.000 (99) | 1.000 (103) | 1.000 (606) |
| hammer, mage, mage, healer | 1.010 | 1.145 | 1.078 | 1.064 | 1.026 | 0.987 |
| tank, bow, mage, healer | 1.052 | | | 0.981 | | 1.117 |
| **mage, mage, mage, healer** (no front) | **1.440 (135)** | **1.751 (103)** | **1.239 (75)** | **1.575 (175)** | **1.382 (172)** | **1.526 (689)** |
| bow, bow, bow, healer (no front) | 1.189 | | | 1.208 | | 1.136 |
| hammer, mage, mage, mage (no healer) | 0.701 (0) | 0.314 (0) | 0.885 (3) | 0.605 (0) | 0.591 (0) | 0.744 (427) |
| mage x4 | 1.228 (65) | 1.169 (7) | 1.129 (54) | 1.304 (84) | 1.098 (92) | 0.956 (515) |

Why the front loses, read off the Slake's cells: the mixed four's hammer stands in the pack and takes 5,235 swings an hour (181k damage, 154k of it healed back). The mage four's lead mage takes 1,937 and the other three about 250 each, because its pulls die in 18 s against the mixed four's 34 and the pack spends part of each pull walking in. Four casters deal about 1.6x the mixed four's damage. So the front costs a damage seat and draws more damage than it saves. The Lab's other dials don't reach it: Arcane Barrier at half 1.21 / 1.11 / 1.10 / 1.23 / 1.06 on the five red grounds, near zero 1.00 to 1.36, Chill off no change, Fireball and Hoarfrost -40% the cost to every four above.

**The ruling.**
1. **Target (V4-3, added when the lane lands):** on every scale ground of base tier 1 or more, the best fronted four with a healer out-earns the best frontless four, and V4-1 holds as ruled (a one-style four wins at most one ground, by at most 15%). The frontless four is a real build for a ground that asks for it, under the same one-ground rule.
2. **The dial is a combat rule: a pulled pack closes on the four at once.** On the scale a pack that is pulled runs to its puller and the heroes nearest it, so a ranged four gets no free walk-in and its nearest cloth hero is the one the Brutes and the Swarm reach. A front in plate who stands between is what keeps them off the back row. Second, only if the first leaves a fronted four short: the melee seat's own damage on a packed pull, sized so a hammer seat deals about what a bow seat does. The formula's Brute pressure stays as it is (a global pressure move re-cuts every band and squeezes the fronted four's healer too).
3. **Owner:** Systems, a combat lane at xhigh (the engine moves: world-tick parity, the combat replay), then every band re-cut by `new-ground.mjs` in the same pass, with `tests/lineup-v4.mjs` gaining the frontless four in V4-2's lineups and V4-3. Until it lands V4-1 is a known red named in the gate table, and this lane loosened nothing.

**Built (lane/front-seat, 2026-11-27): the close.** Two rules, on the scale only, both in the one engine. First, a reach that keeps to a row with nobody of that row in its pack's area takes every row by its own order (`monster-roles.js reachPick`), so brutes run to the hero nearest them and a swarm spreads over the whole four, and a brute with nobody in front keeps a hero it stands beside. Second, a role row that `pins` (the Brute, the Swarm and the Warder, `src/data/monster-roles.js`) holds a ranged hero it reaches where it was caught (`roles.js rangedPos`): it walks to no new spot, as it holds under a mark. A Stalker does not pin, so the back row still walks clear of the dive (a pinning Stalker cost the mixed four 22% on Muster and 17% on the Flooded Wing, and handed the healer four two grounds). The melee seat's damage (the second dial) was not needed. **MEASURED** (`tests/lineup-v4.mjs`, 3 seeds x 2 h, every lineup over the mixed four): three mages and a healer 0.67x to 1.11x (was 1.24x to 1.75x), three bows and a healer 0.55x to 0.96x (was 0.56x to 1.19x), the best four of one style 0.58x to 0.99x (the mage four's six wins are gone), read on the re-cut bands. V4-1, V4-2 and V4-3 green. The one frontless answer is Muster (three mages and a healer 1.09x the best fronted four, inside 1.15). On the bands as they stood, the mixed four reads the same to the digit on ten of twelve grounds (its hammer stands in front, so nothing that pins ever reaches its back row), Muster +0.6%, the Flooded Wing -2.8%. A lone bow or mage on the scale earns 0% to 18% less (a brute it reaches keeps it), and the lone mage stays the best lone style.

**Built (lane/lone-ranged, 2026-11-29): a Ranger hunting alone slips the close. RULED KEPT (game designer, 2026-11-30, CONFLICTS 2026-11-29 lane/lone-ranged): the close is load-bearing for the lone mage and only wrong for the bow, which has no Barrier, no slow and the least damage of the lone styles.** The close held a lone bow where a brute caught it, so it stood in the brute's swings in medium armor for three quarters of every fight and ate a tank's food with none of a tank's heal: 253 to 325 store heals an hour against the lone hammer's 86 to 111, its whole kit 0.67 to 0.84 of its pay at Levels 20 to 44 (`supply-bands.mjs`, MID, Steady, 2 seeds x 1 h). A lone mage held by the same brute eats what the hammer eats (its Barrier takes 11k an hour). `src/data/monster-roles.js CLOSE.slipsAlone ['ranger']`: a Ranger with no other living hero on its side walks clear of a brute as it does of a stalker (`monster-roles.js closeHolds`). In a party nothing moves, and every four reads the same to the digit. **MEASURED:** the lone bow's food 0.04 to 0.17 of its pay (the hammer's 0.04 to 0.17, the held mage's 0.05 to 0.18), its kit 0.13 / 0.48 / 0.52 / 0.48 at Levels 10 / 20 / 32 / 44 (was 0.20 / 0.67 / 0.82 / 0.84); `party-pay` alone/four 0.46 to 0.81 gold on all 16 grounds (was 0.46 to 0.81). Freeing every lone hero was measured and refused: a lone mage then held depth 77 on Krell's Hold and 91 on Carter's Rest against the four's 35 and 47, and earned 1.32x and 1.21x the four's head (C-6, C-7). Guard: `tests/lone-ranged.mjs` LR-1 (a lone bow's and mage's food at most the lone hammer's + 0.05 of pay) and LR-2 (watched and closed hunts alike), and `tests/hunt-core/monster-roles.mjs` close and play. **Still out of the brief's 0.4:** the bow's arrows, a shot a swing at a whole gold (about 2,800 an hour, 0.31 to 0.32 of a lone bow's pay, 0.23 to 0.25 of the four's bow seat). The store's charge line prices 1,500 uses an hour and `Math.round` holds a shot at 1 gold under Level 60, so it is the store's price line, not the close. Handed to the designer (HANDOFFS 2026-11-29 lane/lone-ranged). **RULED (game designer, 2026-11-30): a store charge sells a sheaf of 2.** One whole-gold use of a store arrow or store rune row buys two shots or casts at today's price (an arrow half a gold a shot, a scored rune one gold a cast), and the second rides the hunt until it is spent. The price stays whole gold and the catalogue's floors stand. Store charges are spent, never held, so nothing bought can be resold. Lever `econ.charge-sheaf` (2, search 1 to 3). **MEASURED** (`supply-bands.mjs`, MID, Steady, 2 seeds x 1 h; gold never binds, so combat is unchanged and the bill is the same buys re-priced): kit share at Levels 10 / 20 / 32 / 44, lone bow 0.12 / 0.31 / 0.35 / 0.32 (was 0.13 / 0.48 / 0.52 / 0.48), lone mage 0.27 / 0.35 / 0.39 / 0.40 (was 0.31 / 0.43 / 0.47 / 0.49), lone hammer unchanged 0.09 / 0.11 / 0.18 / 0.17, the four 0.15 / 0.22 / 0.22 / 0.21 (was 0.18 / 0.30 / 0.29 / 0.28). Every lone style is at 0.4 or less and the four sits in 0.2 to 0.3 at Levels 20 to 44. The four at Level 10 was under 0.2 before the sheaf: that is the early grounds' food and drink, a separate dial. **Built (lane/charge-sheaf, systems engineer, 2026-11-30):** `src/data/supply-basics.js CHARGE_SHEAF` (2) and `sheafOf`, the server's `hr_hunt_basic_supplies.sheaf`; the engine buys a sheaf and spends the carried rest first (`src/core/action-rules.js` THE SHEAF, a cast's shots priced through it in `abilities.js`); the carry rides the session (`hunt_session_tally.carry`, handed in by the member read and proposed back each window), and `1097-charge-sheaf.sql` proves it every settle (a window's uses are the carry in plus a sheaf a buy less the carry out, never negative, and a window that bought carries less than a sheaf). The bill is still buys x `hr_store_price` at the buyer's step. **MEASURED with the engine buying by the sheaf** (`supply-bands.mjs`, MID, Steady, 2 seeds x 1 h): kit share at Levels 10 / 20 / 32 / 44, lone bow 0.12 / 0.31 / 0.35 / 0.32, lone mage 0.27 / 0.35 / 0.39 / 0.40 (0.401 at Level 44, the ruled read), lone hammer 0.09 / 0.11 / 0.18 / 0.17, the four 0.15 / 0.22 / 0.22 / 0.21: the ruled read to the digit. Guards: `tests/charge-sheaf.mjs` (CS-RULE, CS-HUNT: a lone bow's buys are ceil(uses / sheaf), watched and closed alike) and `tests/charge-sheaf-db.mjs` (the server on both doors). Money surface: 13-security-list.md S-42.

**Re-read after one claim a tile (designer, lane/d-tower-dials, 2026-12-11; PRIORITY_BOARD 2026-12-11 item 5): V4-3 reads the tank.** One claim a tile (lane/ring-dance) cut the frontless mage four's falls on Muster from 14 to 3 in 6 seed-hours, and the hammer fours fell under it there (1.137x) and on Wyvern Roost (1.017x). V4-3's fronted pool held only hammer fours, and the front seat this ruling names is a tank. The pool now holds the two fours a tank fronts (tank, bow, mage, healer and tank, mage, mage, healer). A tank four holds deeper than any hammer four or frontless four on all 12 judged grounds, and the frontless mage four wins only Muster, 1.020x the tank four, the one answer the rule allows (its Knights take a spell through the visor and its Pikemen are the area blow's work). No data dial moved: the brute's splash at 1000 moved two near-ties on dice (Wyvern Roost 1.017x to 0.984x, the Glade 0.958x to 1.011x), and at 2 tiles it cut the Glade's mixed four 6% to 13%.

### 8.10 BD-9 on Carter's Rest and the Flooded Wing, ruled: the top was measured under its own cap (2026-11-27, designer, lane/designer-bd9)

**How it plays:** the top of a ground is where a strong party really stops. On Carter's Rest a Level 125 party in the next tier's gear climbs to step 100, 40 steps past where the reference party holds, so the depth number climbs about one depth every 4 steps. A good run or a bad fall moves you a depth or two, never half the ground.

**The read** (CONFLICTS 2026-11-27, lane/front-seat): `tests/bands.mjs` BD-9 ("the reference company reads within one depth of its share of the band") was red on two grounds. Carter's Rest read 0 / 60 / 70 with refHeld 55 and the Flooded Wing 440 / 480 / 485 with refHeld 475. Their upper halves were 15 and 10 steps, so the reference company's 2 steps of drift read 2 depths (depth 12 against a share of 10).

**What BD-9 protects.** "Depth N of 20" is a ruler. The reference company sits near its share of the band, and the climb above it is wide enough in steps that a depth is a few steps, not a fraction of one. On a 10-step upper half every step was 1.5 depths, and one Steady fall (`CLIMB.fallSteps` 18) dropped more than the whole upper half. The rule is right for both grounds: an off-scale or wing ground reads the same ruler.

**Cause, MEASURED: not the band's shape. The top cell was measured under its own cap.** The engine climbs no step past a row's `topStep` (`src/core/hunt/danger.js stepOn`), and `new-ground.mjs` played every cell on the row as it stood. The strong four climbs to the cap, falls, climbs back, so its mean hold sits a few steps under the cap, and the cut rounds that to the new top. Each re-cut ratcheted the top down (Carter's 75 -> 70, the Flooded Wing 515 -> 500 -> 485). Played with the climb free (the cap at the scale's `stepMax`), Carter's strong four holds **98.3** (capped 69.7) and the Flooded Wing's **499.5** (capped 487.2). It was the whole class: every one of the 16 tops was capped.

**Ruling.**
1. **BD-9 stays as written.** It caught a real fault. No tolerance in steps, no exemption for narrow halves.
2. **The dial is the measuring, not the ground.** Not the Level band (Carter's 110-125 is right: its strong four holds 41 steps over the reference), not the monsters, not the base tier. `tools/new-ground.mjs` plays every cell of a ground with a row free of its top: a Lab candidate (`tools/lib/danger-band.mjs topFreeCandidate`) lifts only the engine's cap line on a scratch copy. The row, its depth reading, its drop odds and its pay read the band as it stands (lifting the row's `topStep` instead read the Flooded Wing's reference loot 7% low, every step a shallower depth). Every report says `candidate: top-free` and `tests/new-ground.mjs` NG-9 holds every pin to it.
3. **Every band re-cut on it** (`new-ground.mjs --hold-level --hours 10 --seeds 4`, coin read back as played 0.98 to 1.03 of the wage; two coin levels moved and were read back: the Flooded Wing 3300 -> 3700 at 1.02, the Sewer 8200 -> 7500 at 1.00). Floor / reference / top, MEASURED:

| Ground | Was | Now | Strong four free |
|---|---|---|---|
| the Mill Cellar | 0 / 60 / 110 | 0 / 60 / **125** | 125.1 |
| the Thicket | 0 / 110 / 145 | 0 / 110 / **170** | 168.3 |
| Wickstead | 0 / 80 / 125 | 0 / 80 / **145** | 142.9 |
| the Sewer | 0 / 60 / 110 | 0 / 60 / **135** | 137.4 |
| the Glade | 0 / 60 / 115 | 0 / 60 / **130** | 129.5 |
| the Warrens | 30 / 80 / 125 | **25** / 80 / **150** | 150.0 |
| Hask's Ford | 535 / 590 / 640 | 535 / 590 / **650** | 650.3 |
| the Slake | 45 / 100 / 130 | 45 / 100 / **145** | 146.7 |
| Muster Barrows | 525 / 610 / 690 | **520** / 610 / **710** | 708.1 |
| Pyre Field | 0 / 50 / 100 | 0 / 50 / **110** | 109.6 |
| Krell's Hold | 0 / 40 / 115 | 0 / 40 / **130** | 127.6 |
| **Carter's Rest** | 0 / 60 / 70, refHeld 55 | 0 / 60 / **100**, no refHeld (its four holds 57.5, refStep at the band's grain) | 98.3 |
| the Ox Road | 0 / 100 / 165 | 0 / 100 / **180** | 179.3 |
| Wyvern Roost | 0 / 110 / 190 | 0 / 110 / **195** | 194.5 |
| the Bone Wing | 405 / 500 / 545 | 405 / 500 / **550** | 551.6 |
| **the Flooded Wing** | 440 / 480 / 485 | 440 / 480 / **500**, refHeld 475 | 499.5 |

Two floors moved with their tops (the floor's margin is one depth of the band, `floorMarginOf`). Every verdict is OPEN except the Mill Cellar's REVIEW, its sustain 96 as ruled in 8.9 item 5. BD-9 now reads Carter's arriving company at depth 2 and its reference at 10, the Flooded Wing's at 3 and 10. BD-9's Muster climb, re-measured free on this tree (`depth-budget/muster-*`, 6 seeds x 10 h): arriving 558.1 depth 5, grown 620.8 depth 11, strong 687.1 depth 18, Bold 743.8 depth 20 (Bold free climbs 34 steps past the top, so on the live cap it pins depth 20).

**What it changes for a player.** The tops rise 5 to 30 steps. A strong party keeps climbing and earning depth pay to where it really stops (the pay's `gapMax` 120 is unchanged), and "outgrown" fires there, not at a cap the party had already beaten. The reference party still reads about depth 10. **Known reading, no action:** balance-guard G7 (report-only) reads the next ground's depth 1 against the last ground's top, so a higher top lowers it 0.01 to 0.08 on every pair (0.51 to 0.66, already under its 1.0 keep everywhere before this). Moving on is paid by the next base tier and the Level XP, not by coin a hold, so G7 stays a report.

### 8.11 Personal loot's four open calls, ruled (2026-11-27, designer, lane/designer-p1-calls)

**How it plays:** every hero who fights a pull rolls its own drops on each kill in it, and what it finds is its own. Something a monster always drops, a boss's trophy or a knight's bones, always lands: one hero gets it, taking turns. Your fire raises your heroes' odds of a Rare or Very Rare piece and nothing else. A hunt keeps the loot rule it started with.

The calls are CONFLICTS 2026-11-27 personal loot (lane/p1-personal-loot, `1076-personal-loot.sql`, STAGED, S-31). They amend 21 section 4.2.

| # | Call | Ruling | Why |
|---|---|---|---|
| 1 | Who rolls a kill: every hero in the party, those in range, or those who dealt damage | **As built: a hero rolls a kill when it is alive at the kill and, since its pull began, struck at a monster (landed or missed, or a tick it set) or healed or shielded a hero. When no living hero did, every living hero rolls.** Not "in range", not "dealt damage". Coin, XP and the kill counters stay every living hero's | MEASURED below: of 22,820 kills over 10 cells (seven grounds, Levels 10 to 100, three stances, two lineups) 4 had a living hero without a mark, all on one Bold seed that also had a death, so in play the rule is "alive at the kill", the XP rule, and nobody has to think about it. It is also 02 package 4 word for word: each hero rolls the kills it took part in. What the mark adds is the one case a shared world needs: a hero standing in a stranger's party doing nothing still gets its XP but finds nothing, so a party never carries a loot passenger. "Dealt damage" would cut the healer out of every pull it only healed, the seat a four can least do without. "In range" is a second geometry rule on top of a pull that already covers the pocket: a ranger at its range or a hero walking in from the last pocket would lose rolls for standing where its bar put it |
| 2 | A guaranteed row (ch 1) rolled at 1 / n a hero: a four sees none in about a third of kills | **A guaranteed row is dealt, not rolled: exactly one unit a kill, to one of the kill's rollers, taking turns.** Row j of a kill's guaranteed rows goes to roller `(monster unit + swing + j) mod rollers`, the seat the coin's remainder starts at, so no die is drawn and the Rat King's Rat Tail and Bones go to two heroes. Every row under 1 keeps its roll at ch / n on each roller's own odds. Engine, Systems (HANDOFFS 2026-11-27 designer-p1-calls) | MEASURED below: at 1 / n a four's guaranteed row landed on nobody in 18 to 44% of kills (32% over all) and on two or more heroes in 16 to 42%. The mean is the same either way, so this is about trust, not rate: a boss that always drops its trophy (Grayjaw's Wolf Pelt, the Rat King's Rat Tail in his hall, the Brood Wyvern's Dragon Bones) and drops nothing reads as a bug, and `drops.js` already rules that a guarantee is never turned into a multi-roll. Not to the killer: the damage seat would take every trophy, and in a four of two accounts the healer's company would fuel its fire from nobody's bones. Not by a die: a die moves a stream to decide what turns decide evenly. Over a hunt each seat still holds 1 / n |
| 3 | Inner Flame luck (1074): ordinary rows, or only the Rare and Trait rows | **Only the Trait roll reads the flame: the Rare and Very Rare chance and the top rank (21 1.2, D-4). No drop-table row does, whatever its band.** Remains, materials, plain gear, trophies, keys and named pieces roll at their own chance x depth / n. As built. The Hearth panel's line says what it lifts: "Rare and Very Rare pieces +N%" (client, HANDOFFS item 5) | COMPUTED from 21 1.2's formulas. Remains are the fire's fuel, so luck on them makes the fire feed itself: the height a company holds on its own drops rises from two thirds of the room to 82 to 90% (Flame Level 1: 12.5 to 15.4 points, Level 99: 25 to 33.6), and the part gold buys (RD-Q1 b) shrinks from about 6 points of Rare chance to 1.6 to 2.9. Every row's hours are its good's supply on the market (`drop-hours.js`, 8.6.1), and the fire can be bought, so luck on rows would let a lit company mint 20 to 36% more of every good it drops (own drops to a fire kept full), the flood 21 4.1 rules out. A named piece is its ground's answer, held to 15 to 60 hours at the reference with no fire (8.9 item 7), the same rail as a Signature (D-5). The chase the fire sizes is the Trait kit, and `kitSpreadMax` bounds it (8.6.1, V10) |
| 4 | Frozen per hunt (read at start) or read live | **Frozen per hunt instance, as built:** set when the instance is made or moves to another ground, never a caller's value. A hero who joins a running instance rolls by its rule | One result online and offline (CLAUDE.md section 6): a watched hunt cuts its windows at other instants than a closed one, so a rule read each window would roll the window holding a switch flip by two rules on the two doors. The same reason froze the luck (8.9 item 4). A player feels nothing: the switch lights once, after the Security GO (`1140-arm-personal-loot.sql`), a hunt running then finishes on the party roll, and its next start rolls personal |
| 5 | Also open: a Rare sells to the store for 1.6 h of wage, over the 1 h `storeBudget`, 20 a day | **Stands as 8.7 ruled. No change.** The 1.6 h was the read at the stack floor (0.4 x V of 4 h). 8.7 gave pieces their own floor share, 250, so a Muster Rare at item Level 60 sells for one hour of wage (16,365), outside `storeBudget`; the 20 a day is a security fuse | A piece's supply is its drop table's hours, proven kill by kill, so that is the bound, not idle labor's budget. Personal loot moves who finds a piece, never how many, so 8.7's ledger reading (86.3% of minted sunk, gate 7's 85 to 90%) is unchanged |

**MEASURED** (the real settle, `tests/hunt-core/fixtures/play-ground.mjs` with personal loot on, 4 hunted hours a cell, 2 seeds, full sets, every kill read in `payPersonal`; the probe is a scratch copy of the engine, not committed):

| Cell (a four, Steady unless named) | Kills | Living heroes without a mark | Guaranteed-row kills | Landed on nobody | On two or more |
|---|---|---|---|---|---|
| the Sewer, Level 10 | 1,941 | 0 | 396 | 30% | 26% |
| the Glade, Level 20 | 2,352 | 0 | 49 | 37% | 29% |
| the Warrens, Level 38 | 1,976 | 0 | 122 | 21% | 20% |
| Hask's Ford, Level 50 | 2,668 | 0 | 178 | 29% | 28% |
| Muster Barrows, Level 60 | 2,539 | 0 | 648 | 32% | 25% |
| Muster Barrows, Level 60, two hammers | 2,698 | 0 | 687 | 34% | 26% |
| Muster Barrows, Level 60, Careful | 2,675 | 0 | 683 | 35% | 26% |
| Muster Barrows, Level 60, Bold | 2,601 | 4 | 664 | 34% | 25% |
| Krell's Hold, Level 100 | 849 | 0 | 42 | 36% | 21% |
| Pyre Field, Level 80 | 2,521 | 0 | 156 | 26% | 28% |
| **All** | **22,820** | **4** | **3,625** | **32%** | **25%** |

- **Who rolls:** 22,816 of 22,820 kills read every living hero as a roller. The other 4 came on one Bold seed right after its 15 kills with a hero down: a hero alive at the kill that had not yet acted in that pull. The fallback (no living hero took part) never fired.
- **The guarantee:** the units a guaranteed-row kill averaged 0.76 to 1.15 a run (1.00 expected; the low reads are the Glade and Krell's Hold, 20 to 25 such kills a run): the same mean, as 21 4.2 meant, with the spread of a four, (3/4)^4 = 32% empty kills and 25% with two or more. Dealt, both read 0.

**Exploit review.** No rate moves. Dealing gives each seat exactly the guaranteed units the dice gave it on average, and gives Security an exact bound it did not have: in a window, a guaranteed item's units over every seat equal the party's journalled kills of the monsters that carry it (S-31's ask, HANDOFFS item 4). The per-seat bound (`hr_hunt_kill_bounds`, kills x the most one kill drops) is unchanged and still holds. The mark cannot be farmed: a hero gains a roll by fighting, never by standing in the party, and the share falls as rollers rise, so another roller adds no drops to the kill. Luck stays on the one roll the power budget sized.

**First principle.** Nothing here asks a player to decide per kill: no roll window, no need or greed, no turn to wait. What each hero keeps, sells or burns is its company's loot rule, set once (21 4.1).

**Walk-through (a Level 60 four kills a Barrow Knight on Muster Barrows, real data):**

| Step | What the four holds or can reach (the steps before, plus its kit) | Doable? |
|---|---|---|
| 1. A tank, a healer, a ranger and a mage at Level 60 enter Muster Barrows on Steady | Muster's band is 55 to 75 (`hunts.js`); its spawns are the Barrow Pikeman, the Cairn Wight and the Barrow Knight (`muster_knight`, rare spawn) | Yes |
| 2. A pull begins. The tank strikes, the ranger and the mage shoot and cast, the healer heals the tank | `took-part.js`: each act marks its hero; the pull's start cleared every mark | Yes (lit by `1140-arm-personal-loot.sql`, 2026-12-05, after the Security GO of 2026-12-04) |
| 3. The Barrow Knight falls with all four alive | All four are its rollers (`rollersOf`) | Yes |
| 4. Its Big Bones (ch 1) go to one hero, the seat at `(the Knight's unit + swing) mod 4` | `monsters.js` `muster_knight` drops `big_bones` ch 1 | Owed: the dealt rule (Systems) |
| 5. Each hero rolls the rest on its own stream at a quarter of each row, before depth: Bone Chips 0.1, Sergeant's Spur 0.02, each Scarce body 0.012, each Rare pair of gloves 0.000825. None of these reads the fire | The Knight's rows (`monsters.js`), x depth, / 4 | Yes |
| 6. A Rare roll: the Trait roll, per roller, at its chance x depth x (1 + its company's fire) with its own pity | `trait-roll.js rollKillFor`, `personal-loot.js`, 1074's frozen luck | Dark: `trait_drops` off until wave 4 |
| 7. Coin splits four ways, the remainder starting at the same seat as step 4 | `party-split.js splitEven` | Yes |
| 8. The Big Bones burn on that hero's company fire by its stoke rule | `inner-flame.js` REMAINS holds `big_bones` | Yes, once 1074 lights |

### 8.12 Traits on, Rares only, and V7 on the five open grounds, ruled (2026-12-05, designer and systems, lane/traits-live)

**How it plays:** every hunt on Muster Barrows, Hask's Ford, the Slake, the Pyre Field and Krell's Hold can now find a Rare: a piece of the ground's tier with one Trait, at rank I (rank II on the Pyre Field and the Hold). Its card names the Trait and what it does. Two-Trait Very Rares come in a later patch.

**Built, APPLIED 2026-12-05:** `1136-arm-traits.sql` lights `trait_drops` and `trait_pieces` (with a §4 self-check). `GEAR_STEPS.traitsLive` is true. `1137-trait-pieces-catalogue.generated.sql` re-seeds the piece catalogue with the banned pair below. EDGE FIRST: the live edge rolls `['very_rare', 'rare']`, this one `['rare']`.

| # | Call | Ruling | Why |
|---|---|---|---|
| 1 | How v0.3.x ships Rares without Very Rares | **A data line: `DROP_HOURS.rolls` is `['rare']`.** A rarity not listed draws no die and moves no pity. Very Rare joins (`['very_rare', 'rare']`) in the patch that ships it. The Lab plays pairs through the what-if `drops.rolls`, which the server never hands (DF-6) | The roller already reads its rarities from this list, so the edge, the Lab and the tests read one line. Very Rares never arrive by a flip alone: their patch re-reads the pairs on every ground a second Trait can come from (the pair rule draws it from any ground, staged ones too) and moves the edge with the banned list anyway. A server switch would be a second gate the edge and SQL must agree on, and a state where one says on and the other off |
| 2 | V7's pairs: File Breaker with Ram's Head is the best Very Rare weapon in 42% of cells | **Allowed since 8.14 ruling 2** (banned in v0.3.0, when no Very Rare rolled) | Being the best is no reason for a ban. On v0.3.38's fight settings it is the best on none of the 160 heroes measured |
| 3 | Gate 6 (20 section 5): File Breaker is the top Trait in 40% of cells, over 25%. It is in 52% of best kits, over 40% | **Keep File Breaker as it is (8.4 kept it). Traits ship. The gate's Trait half is owned by the pool's next batch**, not by a number | It is the only mage-sized Trait of the 15 that roll, and the one area Trait every back-row seat casts into formula pulls. MEASURED with `--what-if`: at half its hold share, Ram's Head (37%) and Slack Water (31%) take the top; with Ram's Head halved too, Slack Water takes 63%. No `when` change clears the gate on this pool, which is 8.4's case: "the fix there is the pool's next batch". The 11 staged-ground Traits and the 14 cape and jewelry Traits (the bench's made piece) are that batch. No Trait is always on and the best kit is under half a tier (below), so the cost is variety, not power |
| 4 | Six Traits are never worth a step on a Steady reference cell: Last File, Tarred Through, Pyre Tender, Carter's Flight, Scorched Grip, Long Rite | **Keep. Read on Bold before the Very Rare patch** | Each reads a hurt state (low health, a hurt party, a fall back) or two casters, which Steady's fall back and these grounds' rosters rarely reach. They are the Bold hero's and the caster ground's Traits by design (8: "earns its place on Bold"). The Bold cells (`run.sh` RISK=bold) were cut from this lane for time |
| 5 | Step 2: most live Traits average 57 to 89% of their best ground over the five | **Read, not fixed here.** The five open grounds ask much the same questions (formula pulls with packs, brutes and a few casters) | A Trait's `when` is a party state here more than a ground's question. The owner is the grounds' rosters (R10, monster roles), and the staged grounds, built on one weakness or a caster wing, are where step 2 bites |
| 6 | Visual read: a Rare's card said "Rare" and never which Trait or what it does | **Fixed.** The card names each Trait at its rank with its rule (`source-names.js traitRule`, the row's `tip` at the rank's shown percent), a free piece's slot line shows the card on hover, and the Rares strip's words carry the rule | A player who can't read what a find does can't choose it ("Why does this matter?") |

**MEASURED** (`tools/balance-program/redesign/trait-depth/v7/run.sh` and `v7.mjs`; evidence `v7.txt`, `v7.json`): the reference company (MID kits at each ground's `refLevel`, v1-climb's `base` cell, Steady) in the tank's four and the mixed four on all five grounds and the axes' four on Muster Barrows, Hask's Ford and the Slake: 52 cells, a seat of a four on a ground. The census: plain 6 seeds x 10 h, then the 40 at rank III in three wearable sets, 6 seeds x 6 h each from the plain hold less 20, each seat's hold share of every Trait (MEASURED); expected steps and the best kits by `trait-kits.mjs theoryKits` (COMPUTED). The v0.3.0 pool is the 15 that roll plus Captain's Due on the Barrow-King's Mantle, as Rares.

| Reading | Line | v0.3.0 pool | The 40 as Rares (record) |
|---|---|---|---|
| On top of a cell's kit | at most 25% (gate 6) | File Breaker 40% (mage 13, bow 4, healer 4). Next: First Rank 13%, Snuffed 13%, Ram's Head 15% | Hask's Bargain 38% |
| In the best kit | at most 40% (8.1 step 3) | Slack Water 96% (its slot's only live rival, Goaded, reads a hurt party), File Breaker 52% | Slate Hand 98%, Slack Water 94%, Lime Pit 67%, Hask's Bargain and Sour Vault 60%, File Breaker 48% |
| Always on (8.4: over half the events) | none | none: the highest median hold is File Breaker's 33% (max 47%). Worrier holds 64% on the axes' own bleeding targets, the party pick it is made for (Sour Vault's case, 8.4) | |
| Best on no cell | none | the six of ruling 4 | 16 of 40 |
| Very Rare pairs | at most 40% | (none roll) | File Breaker + Ram's Head 42%: banned. Next: File Breaker + Soft Scale 25% |

**The best v0.3.0 kit, played** (rank III, the same dice, `run.sh` open): +5.3, +1.8 and +6.3 steps on Muster (tank, mixed, axes), +0.5 (the tank's four pins the top), +6.0 and +5.5 on the Ford, +3.8 and +8.3 on the Slake, +3.2 and -0.3 on the Pyre Field, +3.5 and +5.2 on Krell's Hold, se 0.3 to 3.5. One tier moves a hold about 16 steps (3.1a), so the best kit of the release is under half a tier, at rank III. Players find rank I and II.

**Walk-through (a Level 60 mage's first Rare on Muster Barrows, real data):**

| Step | What the hero holds or can reach (the steps before, plus its kit) | Doable? |
|---|---|---|
| 1. A Level 60 four with a mage enters Muster Barrows on Steady | Muster's band is 55 to 75 (`hunts.js`), on the scale (`DANGER_GROUNDS`) | Yes |
| 2. Each kill rolls the mage's own Rare chance, a miss adds to its pity | `trait-roll.js rollKillFor`, `DROP_HOURS.rolls` `['rare']`, the read's pity (`hr_trait_drops_of`), lit by 1136 | Yes, once 1136 is applied on the new edge |
| 3. A weapon Rare lands: File Breaker I on a Maple Wand | Muster's weapon cell (File Breaker, Snuffed) and its bases of the finder's kind (`traitBasesOf`, 8.6.1) | Yes (TP-2: 27 Rares on both doors, no Very Rare) |
| 4. The alert says "Rare for the hero: Maple Wand · File Breaker I", the bag's Rares strip shows it | `piece-words.js pieceNewsOf`, `doll.js` strip | Yes (visual read 2026-12-05) |
| 5. Its card reads "File Breaker I: +1.5% area damage when hitting 3+ enemies" | `item-tip.js`, `source-names.js traitRule` | Yes (visual read, IS-2) |
| 6. In town it puts the wand on (Equip), and File Breaker plays on its area casts | `hr_piece_wear` (1072), `hr_worn_traits_of`, `trait-rules.js` | Yes (1136 §4, TP-3) |
| 7. It never finds a two-Trait piece | `DROP_HOURS.rolls`, DF-6 | Yes, until the Very Rare patch |

**Exploit review.** No bound moves: the land re-proves every piece (S-24) and the sale its price and day count (S-26), now reachable (S-69 on the security list). The one new window is the deploy order: 1136 applied under the old edge would roll Very Rares until the edge is deployed, so the edge goes first. A Very Rare the server receives is still landed if well formed; the fence is the edge's data.

**Tests:** `tests/drop-formula.mjs` DF-6 (live, Rares only: the server's own roll on every open Trait ground, Very Rare hours planted fast, finds no Very Rare and moves no Very Rare pity; 5 new mutants), `tests/hunt-core/trait-rules.mjs` `live`, `tests/trait-pieces-db.mjs` TP-2 as shipped (both doors; 3 new mutants), `tests/envelope-contract.mjs` (the lit `pieces` section), `tests/item-standing.mjs` IS-2 (the card's Trait lines; 3 new mutants), the 1136 and 1137 self-checks.

### 8.13 The weak Traits read a state the reference company meets, ruled (2026-12-05, designer and systems, lane/trait-buffs)

**How it plays.** A tank's Last File now cuts damage whenever the tank is below 70% health, not only in the last moments before a fall back. A healer's Long Rite helps whenever the party has taken a real hit. Each of these Traits now matters on an ordinary Steady hunt, not only on Bold.

8.12 ruling 4 left six Traits worth no step on any Steady reference cell. The cloud balance run (`lane/cloud-balance-checks`, `trait-depth/v7/what-if-wider-whens/`) read two rounds of wider `when`s on its 40 cells. This lane sets five of them and re-reads V7 on the recorded 52 cells (census set 0, which holds all five, played again; sets 1 and 2 hold none of them and stand).

| Trait | Rule | Tooltip at rank I | Why this line |
|---|---|---|---|
| Last File | own health below 70% | −1.5% damage taken below 70% health | 40% sat under Steady's fall back, so it never held (0 to 1% of hits). At 70% it holds on 32 to 38% of the tank's hits on four grounds |
| Tarred Through | one enemy casting | −1.5% damage taken while an enemy is casting | The candidate's own rule (#9). Two casters at once is rare on every open ground (1 to 5%); one holds on 9 to 32% |
| Scorched Grip | own health below 70% | +1.5% damage below 70% health | The front seat's Trait, read where the front seat lives: 17 to 41% on the front, under 20% behind it |
| Long Rite | the party below 80% | +1.5% healing while the party is below 80% health | The sustained mass heal. 23 to 49% of the healer's heals on the Ford, the Slake and the Pyre Field, 3 to 7% on Muster and Krell's Hold |
| Carter's Flight | the party below 75% | −1.5% damage taken while the party is below 75% health | Measured three ways: 70% held at most 28% (round 2), the cloud run's wider round 1 up to 79% (a resting state), 75% at most 43% (the Pyre Field's healer). 75% is the line that makes it a real retreat Trait and keeps it a condition |

**Pyre Tender, ruled: its rule stays.** Neither a bigger number nor a different slot can place it, and a wider `when` is not the fix:
- **The number.** On the 52 cells it is worth 0.08 steps at its best (the Pyre Field's healer) because two party members under half health holds on at most 1% of the healer's heals on Steady. A step needs about 12 times its rank III size, 120 steps against the gear slice's cap of 20 (`conditionalStepsMax`). No size inside the budget reaches one step.
- **The slot.** It is the healer's only Trait worth anything on the body slot already, and the kit leaves it out by its KEY: it shares `mass_heal` with Long Rite (Tyler's twins, "they won't stack"), which is worth 4.65 steps on the same cell. Any slot it moves to keeps that key.
- **So it is Long Rite's crisis twin.** Two heroes under half health is the moment a Bold party is about to lose someone, which Steady's fall back prevents. It stays the Bold Trait 8.12 ruling 4 named, and is read with the Bold cells before the Very Rare patch. If Bold shows it dominated by Long Rite there too, the fix is its question (a crisis Long Rite does not cover), not its size.

**MEASURED** (`trait-depth/v7/run.sh` census set 0 on the 13 recorded fours, `v7.mjs --partial`; evidence `v7.txt`, `v7.json`):

| Reading | Line | Before (8.12) | After |
|---|---|---|---|
| Always on (median hold over half) | none | none | none. The highest medians: Last File 36%, File Breaker 33%, Slack Water 26% |
| Highest single hold, own seat | under half | Worrier 64% (axes on bleeders) | Last File 51% on one cell (Krell's Hold, the tank, the boss ground; 32 to 38% elsewhere). Long Rite is 92 to 94% on a front seat that wears it, whose only heals are its own while hurt; on the healer it is at most 49% |
| On top (gate 6) | at most 25% | File Breaker 40% | File Breaker 38% (8.12 ruling 3 owns it). None of the five over 10% |
| In the best kit | at most 40% | Slack Water 96%, File Breaker 52% | the same two, and Scorched Grip 46%: the only gloves Trait that rolls, so every kit that wears gloves takes it (8.4: the pool's question) |
| Best on no cell | none | six | Bailey Stand (one shield cell) and Pyre Tender |

**The best v0.3.0 kit, played again** (rank III, the same dice, `run.sh` open on the new census): Muster +14.2, +6.7 and +4.7 (tank, mixed, axes); the Ford +0.5, +5.5 and +5.8; the Slake +4.7 and +13.3; the Pyre Field +10.2 and +8.8; Krell's Hold +12.5 and +5.8 (se 0.5 to 3.9). Before: -0.3 to +8.3. The kit now buys up to about 14 steps on the hard grounds, still under one tier (about 16 steps, 3.1a; the gear slice's cap is 20), which is the band section 8 sets: a whole kit a tier up still beats a kit a tier down. Rank I and II, which players find first, are 40% and 70% of it.

The pool reads wider: Tarred Through is in 35% of kits and beats First Rank on the body for the front seat in 18 of 23 cells, Carter's Flight in 33%, Long Rite in 15% (on top for 3 healers), Last File on top for 5 tanks.

**Tests:** `tests/hunt-core/trait-rules.mjs` `wider-whens` (each of the five holds where its old line failed and fails just past its new line; every Trait's tooltip says the number its `when` reads; 4 mutants) and `wider-settle` (both paths: a Pyre Field four wearing the five names each on 40+ events of the real settle where the old lines made at most 13, and settles the same in 10-minute and 100-second windows; 1 mutant). No catalogue carries a `when` or a tooltip (`gen-trait-pieces`, `gen-carry-over`, `gen-flame-temper`, `gen-piece-value`, `gen-trades` all `--check` clean), so no migration. The edge's engine data moves (`traits.js`).

### 8.14 Very Rares on every ground from Level 1, ruled (2026-12-23, designer and systems, claude/project-thread-it94d5)

**Owner, 2026-12-22:** "How soon can a purple item drop? Because in my mind it should be whenever." Then: "Yeah let's make that shit drop! Give the open beta people something to be excited about", and "Same as blue". So a Very Rare drops where a Rare does: every open ground, from Level 1, at any Depth.

**How it plays:** any kill can drop a purple. It has two Traits, the first from the ground it dropped on and the second from any open ground, and it lands on gear one of your heroes can wear. A party of four finds its first after about 28 hunted hours at Depth 1 and 14 at Depth 20, some in the first evening. The find comes up in its own purple frame with a chime, the town's chat says it, and the Hunt Report leads with it.

| # | Call | Ruling | Why |
|---|---|---|---|
| 1 | The rate | **One in 80 hunted hours a hero at Depth 1** (`very_rare.everyHours` 80, band 60 to 120), a tenth as often as a Rare, twice as often at Depth 20 | At the old 400 an open beta player would see one in a month. At 40 it comes daily and stops being news. Ten blues to a purple keeps "rarer than blue" plain at a glance |
| 2 | Pairs that are the best | **None is banned for it.** Pruning Cut + Snuffed, File Breaker + Pruning Cut, File Breaker + Ram's Head and Hue and Cry + Last Light all drop. Only a runaway would be banned (8.1 rule 3) | Owner, 2026-12-23: "If nothing is 'the ideal combo' then there's no sought after combos." MEASURED (v0.3.38's settings, 160 heroes, rank III): Pruning Cut + Snuffed is the best weapon pair for 48%, every one in a party with a mage, by 3.2 steps (1.1% of that hero's damage) over the next; without a mage it trails by 7 to 9 steps. File Breaker + Pruning Cut leads by 1.6 steps, Hue and Cry + Last Light by 1.0, File Breaker + Ram's Head never. Clear Head + Low Beam, never banned, leads by 3.1. In 240 paired hunts Pruning Cut + Snuffed on the ranger gave the party 0.2% less XP than the next pair, within the noise (0.3%), and each beat the same bow with no Trait by about 1%. Read again on set/v0.3.40 (no borrowed talents): 46%, 3.1 steps |
| 3 | Pairs nobody can use both halves of | **Ten banned** (`gear-steps.js` lists them) | On no measured hero did both Traits reach even a fifth of their best hold, on the fight settings before v0.3.38 or on its own. An eleventh, Den Watch + High and Dry, came off the list: a mage now holds each for at least 55% of its best. A purple with a dead half is worse than a blue. MEASURED AGAIN 2026-12-23 on the new conditions of 14-trait-candidates.md: Den Watch + Short Drop and Candle Stub + Den Watch came off, Bog Footing + Field Dressing and Liquor Soak + Packed Ice went on |
| 4 | The base a pair lands on | **The seat that can use both Traits** (`trait-roll.js fitTraitOf`). With nobody in that seat, a hero of the party who can use every Trait on it (`fitWornFor`), Rares too | Low Beam with First Blast could land on plate, where the spell Trait does nothing. The starting four has no mage and the Thicket's one helmet Trait is a spell's, so every blue helmet there came on a bronze helm (played 2026-12-23) |
| 5 | What the store pays | **`valueHours` 40**, twice a Rare of the same rank and item Level: about an hour of pay, where a Rare is about half an hour | Two Traits, two times the price. The input stays at or under half `everyHours` (`DF-3`), so nobody farms purples for the store |
| 6 | The town's chat | **A Very Rare or a Signature is always told** (`1656-very-rare-told.sql`). The three lines a hero a day hold Rares alone | The find of the week after three blues was told to nobody |
| 7 | Where the second Trait comes from | **An open ground only** (`veryRarePairs`). Carter's Rest, the Ox Road, the Wyvern Roost and both Catacomb wings join on the day they open | The server has no parts of a closed ground, so a purple with its Trait could never be broken down or carried over (the safety review, S-225 C-1; one in eight Thicket purples) |

**MEASURED** (the engine and the kits of `v7/run.sh`, on all 20 open grounds; two fours a ground, Steady with 3 seeds and Bold: 160 hunts, 160 hero cells; scripts and rows in `/mnt/project-files/very-rares/`):

| A party of four, the flame unlit | Depth 1 | Depth 10 | Depth 20 |
|---|---|---|---|
| One Very Rare about every | 20 h | 14 h | 10 h |
| First one, half the parties by | 28 h | 19 h | 14 h |
| Seen in the first 10 hunted hours | 18% | 27% | 37% |
| Found in the first 70 hunted hours (a week), average | 2.4 | 3.9 | 5.8 |
| None in that week | 7% | 1% | under 1% |

- **Power stays bounded.** Every worn Trait shares `conditionalStepsMax` (20 steps a channel), so a full set of blues is already near the cap. One purple at rank I is about 1.4% more damage, healing or protection than the blue in its place. It fills the cap with fewer pieces and does not raise it.
- **How long an early one lasts.** Unmoved, two useful Traits outlast plain gear about one tier up. Carry over moves both Traits, one price each, and raises them to the rank the new piece holds, so a good pair can stay for the hero's whole life.
- **Signatures.** One in 45 h a hero for each one on its home ground, so from Level 40 a four meets Signatures more often than purples. Before Level 24 no ground has one and the purple is the top find. Their rates, homes and rules did not move.
- **Gold.** The ledger with purples at this price and both carry prices: the reference four spends 85.6% of what it earns, a six hour day 92.7%, and `tests/econ-levers.mjs` is green in every row. The Market's highest price is 100 times the store's value, so no purple is held back from a sale.
- **Wanted.** A Wanted can name a Very Rare again (`market-wanted.js WANT_PICKS`). It could not while no ground dropped one.
- **Assumed, not measured:** how fast real parties hunt. Live has about 200 hero hours a day, which is about three purples a day across everyone.

**Walk-through (a new party in the Thicket, real data):**

| Step | What the party holds or can reach | Doable? |
|---|---|---|
| 1. Four Level 6 heroes hunt the Thicket at Depth 1 | An open ground with two rollable slots or more (`DF-6` rolls every open ground) | Yes |
| 2. A kill hits the Very Rare chance | `DROP_HOURS.rolls` `['very_rare', 'rare']`, lit by the edge | Yes |
| 3. The piece has two Traits at rank I on a base one of them wears | The cell, `veryRarePairs`, `fitTraitOf`, `basesFor` | Yes (DF-4) |
| 4. The server lands it | `hr_trait_pieces_land`: the pair rule, the count, the rank, the pity step (1654) | Yes (TP-2, both doors) |
| 5. The purple alert, the chime, the chat line, the hunt summary | `piece-words.js`, `alerts.js`, 1656, `hunt-summary.js` (a purple opens the card, over the result) | Yes (played locally, the pity raised for one hero) |
| 6. It is worn, sold, carried or listed | The same verbs as a Rare. Reroll is refused, and the card says so | Yes |

**Order.** 1654 and 1655 go before the edge: under the old rules a new edge's banned pairs differ, and a purple would be priced at ten times its value. 1656 goes on either side. **Undo:** `rolls` back to `['rare']` and an edge deploy stops new ones. Pieces already found stay.

**Tests:** `tests/drop-formula.mjs` DF-3, DF-4 and DF-6 (both rarities on every open ground, no pair without a wearer, no hit lost to a Trait with no partner; 6 new mutants), `tests/trait-pieces-db.mjs` TP-2 (both doors, two Traits, always told), `tests/item-standing.mjs` IS-5, `tests/sound.mjs` SND-9, `tests/market-wanted-window.mjs` MW-PIECE.

## 9. Sinks priced in wage hours, and the gold ledger (2026-11-26, designer, lane/sn-sinks; 20 lane SN and gate 7)

**How it plays.** Your heroes earn gold every hunt. Gold buys extra hunting time, your kit, Temper, imbuements, carry-over, a Blessing before a risky Bold hunt, a Talent reset, and your hall. Each price is a number of hours of pay at your hero's Level, so a reset or a Blessing feels the same at Level 30 and at Level 300.

### 9.1 The three per-hero sinks: kept as built

Each is already a row priced in milli-hours of the wage at the hero's Level (lane/level-costs; `src/core/wage.js`, `src/core/action-rules.js`), with its SQL twin in `hr_level_costs`. No price moved in this lane, so no catalogue was regenerated.

| Sink | Rule | Level 30 | Level 60 | Level 100 | Level 200 | Why this size |
|---|---|---|---|---|---|---|
| Talent reset | 0.5 h of wage, x2 for each paid reset that hero made that day, at most 16 a day (`talent-reset.js`) | 7,259 | 8,183 | 9,600 | 14,310 | A first reset is 5% of a 10 h day's pay: cheap enough to try a build, dear enough that thrashing costs (the fourth that day is 4 h of wage). Saved builds and Premium's free daily reset carry the repeat case, so the price never taxes a remembered choice |
| Blessing | 1.0 h of wage, free under Level 30, cuts 50% of one death and is used by it (`blessings.js`) | 14,518 | 16,365 | 19,199 | 28,619 | It saves 3.75 hours of progress for one hour of pay, so a Bold player always wants one. Only Bold dies, so it is a choice and never a tax |
| Death | the lesser of 6% of total Level XP and 7.5 hours of progress at the hero's Level (`levelDeathLoss`); skills lose 6% of their progress | 6% (2.3 h) | 6% (6.8 h) | 7.5 h | 7.5 h | XP, not gold. A gold death would double the price of Bold when the Blessing already prices safety. The Level step is in the hours: past about Level 100 a death costs the same share of a Level's time at every Level |

### 9.2 The gold ledger

`node tools/balance-program/redesign/sinks/ledger.mjs` (output kept in `sinks/ledger.txt` and `ledger.json`) walks an account of four heroes day by day for 180 days. Pay, coin, the store kit and Bold's deaths are MEASURED on the kept reading (`tests/econ-levers.mjs` REPORT, the tuning pass's Muster four). Every price is the server's own twin on the shipped rows. Behavior is ASSUMED and printed. Minted is coin, loot at the store's price and the store floor. The castle is 0.

**The reference company.** Four heroes on the full 10 h day, Steady, working the whole 8 h work day, making their own kit (the store fills the rest), three imbuements from their band, Temper as ranks open, one Rare in five carried, a reset every five days, and the plan's hunting block rule at 2 a day while the purse keeps 20 hours of wage.

| Company | Day 30 | Day 180 | Purse at day 180 |
|---|---|---|---|
| **Reference** | 82.4% | **87.7%** | 17.6 days of minting |
| **Reference, buying its hall as the purse allows** | 92.1% (34 of 35 rungs bought) | **89.2%** | 15.1 days |
| Reference working 0.8 of its day (09 5.1) | 86.0% | 91.2% | 12.6 days |
| Reference, block rule at 1 | 43.6% | 46.6% | 73.2 days |
| Reference, no block rule | 8.7% | 11.2% | 118.8 days |
| Full day, every use bought at the store | 96.1% | 99.2% | 1.1 days |
| 09's mix (20% reference, 50% at 6 h, 30% at 2 h; SPECULATIVE) | 80.2% | 58.8% | |

At day 180 the reference burns, as shares of what it mints: bought blocks 70.6%, store kit 7.6%, job fees 3.5%, imbuements 3.4%, carry-over 1.2%, resets 0.7%, Temper 0.6%, Blessings 0 (Steady never dies).

**Re-read 2026-11-28 (lane/imbue-fee-timer, the apply fee at the imbuement's band with no ramp, `21` D-19), on the set as it stands, the same ledger with only the fee moved (MEASURED by `ledger.mjs`, kept in `sinks/ledger.txt`):** the reference burns 87.4% by day 180 (86.3% with the old fee) and 84.0% by day 30 (81.3%); buying its hall, 88.7% (87.8%). Imbuements are 4.5% of the mint at day 180 (3.4%) and 4.4% at day 30 (1.7%): a Level 60 hero now pays the whole 0.4 h of wage, not 30% of it. Both references stay inside EL-SINK's 0.85 to 0.90 (`tests/econ-levers.mjs` green), so no dial moves.

**Reading: in band.** The reference burns 87.7 to 89.2% by day 180, with or without its hall. Day 30 sits at 82 to 92% depending on how fast the hall is bought, which brackets the band.

### 9.3 Calls

- **Bought hunting time is the sink that closes the ledger.** A company with no block rule burns 11%, and one block a day takes it to 47%. Kit, fees and the gear sinks are about a sixth of what a hero mints once the company makes its own kit. The second block is the dial that owns gate 7, and nothing else in v0.3.0 can carry it. Resets, Blessings and death are decisions, so they stay small.
- **The block rule is offered once, at the moment gold piles up** (first principle). When a company's purse first holds 3 days of its pay, the coach shows one card: "Your purse is filling up. Gold can buy extra hunting time every day." Buttons: [Up to 1 a day] [Up to 2 a day] [Not now]. The pick becomes the plan's standing rule, and the return card shows what it bought ("Bought 2 hunting blocks"). It is never on by default, so a new player's first gold is never spent for them. B1 builds the rule and H1 the card.
- **Guard.** `tests/econ-levers.mjs` EL-SINK holds both reference readings at day 180 inside 0.85 to 0.90. A lane that moves a block price, the wage or a sink re-reads the ledger in the same pass. Its proof plants half-price blocks and a different kept reading.

### 9.4 Found, for other owners

- **Light companies pile gold.** At 6 h a hero a company holds 106 days of minting by day 180, and at 2 h it holds 77. After the hall they have nothing to buy. The castle and the market are their sink, and the ledger is read again when either ships (09's mix reads 59% at day 180).
- **The hall is bought out in month one.** A full-day company buys 34 of its 35 deeds and rungs by day 30, 32% of that month's minting. Its rows are list prices at fixed property steps. The hall's redesign (02 package 6) should price it as a long goal.
- **Level-priced costs outgrow pay past the last open ground.** v0.3.0 opens through Krell's Hold (reference Level 97). A reference company passes it about day 37, and its pay stops growing at Level 217 (about day 136). Blocks, resets and Blessings keep reading the hero's Level, so by day 180 a block costs 1.19x what the pay's step would charge. The staged grounds move the stop and are the answer.

**Not done.** No engine cell was run here: the ledger reads the kept reading and prices on the server's twins. Behavior (who buys blocks, crafts, resets, carries) is assumed and printed. Market fees, looks, town shows, renames, faction pieces and bought work blocks are left out (each under 1% of minted, or never bought by a rational company).

### 9.5 The light company's sink: the hall's works (2026-11-30, designer, lane/designer-sinks-light; Tyler: "don't we need more gold sinks?")

**How it plays.** Once your hall has every deed and room, it keeps growing. Each work (a gate tower, a training ring, a banner hall, a statue of your best hero) changes how your hall looks in town, and the next one is always a few weeks of saving away. You pick "Save for the next work" once, and the plan buys each work when the purse can spare it, keeping its reserve. A company on the full day spends its gold on hunting blocks first and reaches the works later. A company that plays 2 or 6 hours a day spends on the works instead.

**The problem, on this set.** A company that plays 2 or 6 hours a hero never buys a hunting block, because it has hours left in its own day. Its hall is a fixed list at fixed prices, bought out in its first month or two. After that it has nothing it wants to buy. With no new sink the ledger reads, at day 180: 6 h a hero 20.7% burned (116 days of minting held), 2 h a hero 31.4% (110 days). (The bench cut left the hall at 15 rungs, so these read lower than 9.4's 29% and 53%.)

**The band.** Every company that buys its hall, at 2 h, 6 h or the full day, burns **0.85 to 0.97** of what it mints by day 180, castle 0. The floor is gate 7's: under 0.85 gold piles up faster than the market can price it. The top leaves at least about a week of minting in the purse, enough to save for a market buy, and everything above the kit and fees is the company's own choice, so a company near the top is spending on what it wants and can stop. The reference company with no hall keeps gate 7's 0.85 to 0.90 unchanged.

**The rule.** `tools/balance-program/redesign/sinks/hall-works.mjs` (moves to `src/data/hall-works.js` with SW-1): work n (from 0) costs 40 h x 1.25^n (50 h until 9.5a) of the wage at the company's top hero's Level (`wagePrice`). Works open when the hall holds every deed and rung. A work is visible to everyone in town, gives no power, and is bought by a standing plan rule offered once (the same card pattern as the block rule in 9.3).

**Why the works pass the purpose test.** Problem solved: a light company's gold has nothing to buy. Decision added: which work next, and whether to spend on a work or save for a market buy. Plugs into: the hall, the shared town (visitors see it), and later the castle. Priced at the top hero's Level, so a work is the same weeks of saving at Level 30 and Level 200. The 1.25 climb leaves a purse that is a share of what was spent, so 2 h and 6 h companies land near each other without a second dial.

**Measured on the ledger at 150 h and 300 h; at 20 h and 430 h `tests/econ-levers.mjs` EL-SINK stays in its bands (MEASURED by `ledger.mjs` on this set, kept in `sinks/ledger.txt`; behavior ASSUMED as before).**

| Candidate | 6 h at day 180 | 2 h at day 180 | Full day + hall | Verdict |
|---|---|---|---|---|
| Nothing new | 20.7% | 31.4% | 86.4% | out of band |
| Trophy Wall: mount each bestiary trophy stage, 4/8/16/32 h of wage | 32.0% | 48.2% | 88.5% | out. Trophies come fast in month one and dry up, the same shape as the hall |
| **The hall's works, 50 h x 1.25^n (ruled)** | **94.1%** | **90.6%** | **96.4%** | **in band; the server mix reads 89.7%** |
| Works and the Trophy Wall together | 89 to 91% | 87 to 97% | 96 to 98% | no gain over works alone, and lumpier |

The reference (full day, no hall) reads 85.5% and is untouched. Day 30: 6 h 90.4%, 2 h 65.9% (still saving for its hall, which is the goal it should have that month).

**Rejected.** A flat tax or decay punishes saving and fails the purpose test. Market and castle fees are good later sinks but v0.3.0 has no market or castle, so they cannot close this gap. Crowns bought for gold move gold between players and burn none. Raising the hall's list prices only delays the same buy-out.

**Guard.** `tests/econ-levers.mjs` EL-SINK now also holds the full day with its hall, 6 h and 2 h inside 0.85 to 0.97 (`COMPANY_BAND`). Its new proof prices the works at four times their price and goes red. A lane that moves the works, a hall price, the wage or a block price re-reads the ledger in the same pass. When the castle or the market ships, the ledger is read again and the works' `firstPm` is the dial that owns this band.

**Build lanes:** SW-1 to SW-3 in `11-build-audit.md` section 4.

**SW-1 built (2026-11-30, designer, lane/sw1-works-glow).** The rule and its 20 rows live in `src/data/hall-works.js` (`HALL_WORKS`), and the ledger reads them there. A sample of 5 was written and reviewed first (Gate Arch, Lamp Row, Training Ring, Hall Well, Banner Poles: a structure, a light, a place heroes use, a yard piece and a flag, no two alike), then the list grew to 20 in one batch. Repetition audit: an early "Banner Hall" sat too close to Banner Poles and became the Long Wing. Every row changes a different part of the hall (gate, path, yard, roof, walls, a wing, a tower). Each row's `shows` is its sprite brief. The list ends at 20. Work 19 costs about 2,800 h of wage, which no company reaches in a year.

**SW-3 built (2026-11-30, lane/sw3-works-client and lane/sw4-works-plan).** The works card comes once, after the block rule's card is answered, when the hall is whole and the purse holds 3 days of pay. "Save for the next work" is the account's standing rule. Every 10 minutes the server buys the next work when the purse keeps the plan's reserve after its price (20 h of wage at the top hero's Level, the Level the work is priced at), through the same purchase as the press, at most 5 a day. The return card names the work. There is no switch to turn the rule off yet.

### 9.5a The weapon glow (2026-11-30, designer; Tyler: "add a 'glow' to weapons that can be seen in game, that costs a lot of gold")

**Ruled (Tyler, 2026-11-30, verbatim):** "top glows for Crowns, base glow for gold".

**How it plays.** Your hero's weapon can glow. You buy the glow once for that hero and it shows on whatever weapon the hero holds, in the hunt and in town, so a new weapon never asks for it again. Two glows are bought with gold, in order: Ember, then Steel. Ember is an early goal (20 hours of that hero's wage), Steel the long one (430 hours). The pointer on a glow shows it on the hero before the buy. The brighter colors and effects are Crowns looks. A glow gives no power.

**The shape, decided.**
- **Per hero, carried across every weapon.** Per weapon would make a player buy the same choice again on every upgrade (a repeated decision, the first principle) and would punish upgrading. Per account would be one buy for four heroes and too small a sink.
- **Gold tiers are colors in order.** `WEAPON_GLOW.gold`: Ember Glow 20 h, Steel Glow 430 h (150 h and 300 h until 2026-12-27: no active player owned one; waits for Tyler's yes) of the hero's own Level wage (`wagePrice(hoursPm, heroLevel)`). Owned colors stay owned. The hero picks one or none on the Character window, a choice saved once.
- **The top tiers are Crowns only** (Tyler 2026-11-30): more colors and effects (a trail of sparks, a pulse on a crit), bound to the account, never sold for gold, listed in `10-premium.md` section 4 sink 2 and shown in gold at the guide price. They are not on the gold ledger.
- **Purpose test.** Problem: a rich hero has no way to show it in the hunt, where players spend their time watching, and a light company's gold wants a second long goal beside the hall. Decision: which hero glows first, which color, a work or a glow next. Plugs into: the hunt view, the town, the return card and the Crowns book (the Crowns glows give rich players a reason to bid).

**Measured on the ledger (MEASURED by `ledger.mjs`, kept in `sinks/ledger.txt`. Behavior ASSUMED: the plan buys the cheapest next look, work or glow, over its reserve).** With the works at 50 h the glow overshot (full day with hall 99.0%), so the works' `firstPm` moves **50 h to 40 h**. At day 180, works and glow together:

| Company | Sinks over minted | Works, glows a hero |
|---|---|---|
| Full day, buys its hall | 96.4% | 8, 1 |
| 6 h a hero | 95.1% | 11, 2 |
| 2 h a hero | 94.3% | 6, 1 |
| Reference, no hall (gate 7) | 85.5%, untouched | none |
| Server mix (09 5.1) | 90.3% | |

All in 0.85 to 0.97. The full-day company reads 96 to 99% at every price tried, because it buys whenever the purse clears its 20 h reserve, so that reading belongs to the reserve and not the price. If a later sink pushes it out, the plan reserve is the dial.

**Build lanes:** GL-1 to GL-3 in `11-build-audit.md` section 4.

### 9.5b The works open with the House (2026-12-12, designer, thread "Fix late-game gold piling up")

**How it plays.** Once you buy the House, your hall can start growing. The works (a gate arch, a lamp row, a training ring...) are there from then on, each a few days of saving at your top hero's Level, and the coach offers "Save for the next work" the first time your purse holds 3 days of pay. The deeds and rooms above the House are their own chase, bought as your company reaches the grounds that drop their parts.

**The problem.** 9.5 opened the works on a whole hall. On this set the rungs on sale (the Garden's and the Cellar's) and the Castle deed ask Ford Weed, Moonbloom, Barrow Nails, Gatekeeper's Chains and Yew, so a hall is whole only at Krell's Hold (Level 85 and up). The ledger priced the hall in gold alone, so it never saw the gate. The chaos run (2026-12-12, `/mnt/project-files/chaos-test/README.md`) ended day 60 with about 17M gold an account and nothing to buy after day 6.

**Measured on the ledger** (`sinks/ledger.mjs`, which now buys a hall row only once the top hero reaches the lowest ground that drops its parts; `--works-gate whole` reads the old rule). Sinks over minted:

| Company | Day 60, whole hall | Day 60, the House (ruled) | Day 180, whole hall | Day 180, the House |
|---|---|---|---|---|
| Full day, buys its hall | 97.5% | 95.7% | 97.7% | 97.2% |
| 6 h a hero | 23.8% | 90.2% | 90.4% | 96.8% |
| 2 h a hero | 28.3% | 87.2% | 22.6% (124 days of minting held) | 93.3% |
| Server mix (09 5.1) | 51.5% | 87.1% | 82.7% | 91.0% |

The reference company (full day, no hall, blocks at 2) is unchanged at 85.5%.

**The rule.** `1228-works-open-with-the-house.sql` restates `hr_hall_missing`: 1 while the account holds no House deed, 0 once it does. Every price, cap, reserve, card and ledger row stays 1099/1102/1174's. The refusal reads "Buy the House first".

**Guard.** `tests/econ-levers.mjs` EL-SINK adds a day-60 floor: every company that buys its hall has burned at least 0.80 of what it minted by day 60. Its new proof puts the works back behind a whole hall and goes red (6 h 0.24, 2 h 0.28).

**Loot, read the same day.** The piles the chaos run saw (bones, big bones, grave dust) are Remains past the company fire's room, plus the pelts, ore and essence the trades spend a little of. Each is a Material, so "Sell all junk" never sweeps it (Tyler 2026-11-08); a player sells it by marking it Sell in the loot plan, burns it, or lists it on the Market at EA. The stoke rule's `sell_rest` (21 section 1.4, the Hearth's "Sell the rest" switch) settles since `1250-flame-sell-rest.sql` (2026-12-14, staged, S-112): the settle sells each window's Remains the fire did not burn at the vendor bid, one `loot_sell` row a hunt. It sells only the fuel the read hands (no trade's materials); Bones, Big Bones and Grave Dust leave through the loot plan's Sell. Both bots now set the rule, mark piling Materials Sell and Dispatch, and buy glow, Temper, imbuements and works at a persona's own chance (`--no-sinks` for the old behaviour); 2-day worlds: engaged accounts kept 21.8% of minted gold, was 47.4% (`/mnt/project-files/gold-sinks/2026-12-14-bots-measure.md`).

## 10. The no-kill end and stalls (2026-11-30, designer, lane/no-kills-ruling)

`no_kills` (B-08) is a safety net. Target: the longest gap between kills on a hunt that is winning is at most 20 min at every open ground's floor, solo and party, every stance; the end then sits at 30 min. Until NK-1 and NK-2 land it sits at 90 (measured stalls up to 71 min). A stall is fixed at its cause, never by a longer dial.

- **NK-1 · A fall back keeps the pack's wounds (systems-engineer, xhigh; src/core combat + pull cycle, edge, engine-parity re-pin).** When a hero or party falls back, the pack they were fighting keeps its current HP and gets no regen for 60 s; a pull that starts on that pack inside the window resumes against the same HP, after it the pack's normal regen applies. One engine path, viewed and closed (both-paths tests). Regression: the lane/no-kills repro (Level 5 lone hammer on Careful, Sewer, LOW kit) kills at least 60 an hour, and a lone Level 55 tank kills Captain Hask at the Barrows in under 20 min. Also add one body armor piece to the band's floor kit (the LOW fixture and the real starting kit, a row that already exists in src/data). Combat-engine change, batched under the world-tick parity rule.
- **NK-2 · Monster heals are capped per pull (systems-engineer; src/data monster abilities + the one clause in combat-sim that applies heals).** Every monster heal row (Pyre Priests' Mend and any other) heals at most 30% of the healed pack's total max HP per pull; the clause tracks healed-so-far on the pull and stops at the cap. Regression: Krell's Hold at its floor with the start-bar four on Steady and Careful wins every pull inside 20 min. No ground's numbers are retuned to fit.
- **NK-3 · Re-measure and set the dial (game-designer, after NK-1 and NK-2).** Run tools/balance-program/redesign/kill-gaps.mjs over every open ground at its floor; if the longest winning gap is at most 20 min set NO_KILL_END_MIN to 30, else 1.5 x the gap, capped at 90; regenerate the 1069 catalogue's no_kill_min. Any cell still stalling becomes a named finding with its cause.

## 11. A ground far above a hero (2026-12-02, designer, lane/qa9-far)

**How it plays:** any hero may walk into any ground. Reaching a few Levels up is a real choice: fewer kills, better gear. Reaching far up is not. The hero's blows barely mark the monsters and its heals barely close a wound, so on Careful or Steady it comes home alive with little to show for it, and on Bold it dies.

**The targets** (the guard is `tests/far-ground.mjs`, six rows from Level 1 to 60; a lone hero, its Level held, 20 Levels or more under the ground's entry):

| # | Target | Band |
|---|---|---|
| FG-1 | A far ground is never the best hour | On Careful and Steady at most 0.8 of its own ground's best hour, in Level XP and in net gold |
| FG-2 | A hero does not take a far ground's drops | On Careful and Steady at most 0.55 of the kills an hour the same style at the entry Level makes |
| FG-3 | Careful and Steady never die there (C-3). Bold does | 0 deaths; Bold at least one an hour |
| FG-4 | One engine | Watched and closed answer alike |
| FG-5 | A stretch stays a choice | 1 to 9 Levels under pays what its depth pays. At or over the entry nothing moves, to the bit |

**Ruled: each Level under a ground's entry takes 13 steps off what a hero does, on every stance** (`POWER.underEntrySteps`; 10 when this table was read, 13 since 21.6, 14 since section 28). Its blows, its heals and its shields land that many steps weaker. On Bold the blows it takes are also that many steps harder, as before. One lever, no new number, no Level gate, no pay rule and no drop rule: XP, coin and drops fall together because kills do. **Replaced 2026-12-22 by section 38:** gear and skill decide, and this is the most it can cost.

**Why.** A Level is one 0.35% step and a monster's blow is a share of the hero's own health, so with no step under the entry a Level 1 hero fought a Level 97 monster in practice gear at 0.75 of the strength of a Level 97 hero in the ground's own kit. The steps stood on Bold alone, so the two stances that cannot die had no cost at all. Not a pay cut: the fight says it, so a player can see it. Not a step on the blows a safe hero takes: a blow past a stance's line is a death (C-3). The heals too, or the staff alone kept climbing: a Level 1 staff on Steady held Depth 20 on Pyre Field.

**MEASURED** (the real settle, `play-ground.mjs`, set 7274042f83, each store use at the server's price, the start kit and start bar, five starter sets, three seeds, 2 h a cell, 810 cells a side; net is coin and sold loot less the store bill, "own" is the hero's own ground on its best stance, "at-Level" a lone hero at the ground's entry and reference Levels, five styles; deaths are per 10 hours played again after each one):

| Hero, ground (Levels under) | Stance | Level XP x own | Net gold x own | Gear an hour (x at-Level) | Deaths / 10 h |
|---|---|---|---|---|---|
| Level 1, Mosslight Glade (15) | Steady | 0.95 -> 0.66 | 0.69 -> 0.37 | 4.8 (0.71) -> 3.5 (0.51) | 0 -> 0 |
| | Bold | 0.58 -> 0.58 | 0.18 -> 0.13 | 2.4 -> 2.4 (0.36) | 7.3 -> 8.0 |
| Level 1, Coppercap Warrens (31) | Steady | 0.53 -> 0.11 | 0.35 -> -0.19 | 4.9 (0.64) -> 1.7 (0.22) | 0 -> 0 |
| Level 1, Hask's Ford (44) | Steady | 0.80 -> 0.10 | 0.45 -> -0.25 | 7.1 (0.53) -> 1.8 (0.14) | 0 -> 0 |
| Level 1, Muster Barrows (54) | Careful | 0.53 -> 0.04 | **1.10** (best set 1.63) -> -0.22 | 8.4 (**1.32**) -> 1.2 (0.19) | 0 -> 0 |
| Level 1, Krell's Hold (84) | Steady | 0.66 -> 0.01 | 0.29 -> -0.80 | 4.4 (0.45) -> 0.3 (0.03) | 0 -> 0 |
| | Bold | 0 | below 0 | 0 | 566 |
| Level 5, Muster Barrows (50) | Careful | 0.59 -> 0.14 | 1.01 -> -0.13 | 7.9 (1.24) -> 1.8 (0.29) | 0 -> 0 |
| Level 10, Muster Barrows (45) | Careful | 0.42 -> 0.11 | **1.21** (best set 1.63) -> -0.03 | 7.5 (1.18) -> 1.5 (0.24) | 0 -> 0 |
| Level 10, Mosslight Glade (6) | Steady | 0.79 -> 0.63 | 0.89 -> 0.63 | 5.1 (0.76) -> 4.6 (0.68) | 0 -> 0 |

The same on the neighbors (a lone hammer, bow and staff in their Level's kit, 1 seed, 3 h a cell, 180 cells a side):

| Hero, ground (Levels under), Steady | Level XP x own | Net gold x own | Gear x at-Level |
|---|---|---|---|
| Level 20, Hask's Ford (25) | **1.09** -> 0.44 | **1.09** -> -0.01 | 0.87 -> 0.44 |
| Level 30, Hask's Ford (15) | **1.09** -> 0.66 | **1.10** -> 0.43 | 1.09 -> 0.66 |
| Level 30, Pyre Field (40) | 0.89 -> 0.19 | 0.86 -> -0.46 | 0.87 -> 0.24 |
| Level 44, Krell's Hold (41) | **1.36** -> 0.27 | 0.96 -> -0.52 | 0.74 -> 0.13 |
| Level 44, the Slake (6) | 1.68 -> 1.37 | 0.89 -> 0.61 | 0.92 -> 0.62 |
| Level 44, Hask's Ford (1) | 1.59 -> 1.54 | 1.31 -> 1.22 | 1.14 -> 0.95 |
| Level 60, Krell's Hold (25) | **1.12** -> 0.43 | **1.36** -> -0.10 | 1.05 -> 0.36 |
| Level 60, Pyre Field (10) | 1.05 -> 0.73 | 1.57 -> 0.70 | 1.02 -> 1.02 |

- **The QA leads, read back.** Level 1 club on Steady in Pyre Field: 0 deaths, Level 8 in 2.5 h, ten pieces of the ground's tier (QA read one). It was slower than its own ground in XP (the hours table reaches Level 8 in 0.7 h) and in gold, so the XP and gold were in band there. The drops were not. Level 1 staff on Bold in the Glade: Depth 20, 0 deaths, Level 7. Reproduced (3 seeds, 0 deaths, Depth 16 held, 20 at best). Now 1 death in 6 h of three seeds and Depth 11 to 16: a real risk 15 Levels under, and 31 under it dies in minutes.
- **QA pass 10 player A, read back** (Level 7, 3 seeds x 2 h, before -> now): the ranger on Careful at Pyre Field 0.61 -> 0.08 of its own XP, 0.34 -> -0.22 of its gold, gear 0.45 -> 0.02 of an at-Level hero's. The tank at Mosslight Glade on Careful 0.98 -> 0.76 of its XP (Steady 1.04 -> 0.77), 0.58 -> 0.40 of its gold. The Sewer four reads 31,026 XP an hour a head on both sides, its own ground (it opens at 5), so nothing there moved.
- **Was a far ground ever the best choice? Yes.** In gold at Muster Barrows from Level 1 to 10 (Careful: the club 1.46 to 1.61, the sword 1.48 to 1.63 and the mage 1.39 to 1.63 of their own ground; the bow and the staff never over 0.71), and in XP and gold from Level 20 up (Hask's Ford, Krell's Hold, Pyre Field). It took a Level 44 hero to the top band's gear 41 Levels early.
- **Could a Level 1 hero take drops far above it? Yes,** at 0.36 to 1.32 of an at-Level lone hero's rate with no risk. Now 0.01 to 0.29 at 31 Levels or more under, and 0.51 at 15 under on Steady (the Glade's iron).
- **A four** (the starter tank, bow, mage and staff, 1 seed, 2 h): Level 1 at Muster Barrows on Careful 20,346 -> 6,158 net an hour a party against 25,196 at the Sewer, its own ground, which does not move.
- **Stalls.** No far cell ended `no_kills` on either side. A Level 1 at Krell's Hold kills about three an hour.
- **Words.** Under the entry on Careful and Steady the warning reads "Fewer kills, better loot", and from 10 Levels under "Few kills, low pay". Bold and an unread Risk keep "Higher risk, better loot". `tests/hunt-floor-warning.mjs` W5.
- **Money and authority:** a kill pays what it paid and no server catalogue moves, so every server ceiling still holds. Fewer kills is the only change. STAGED with the release's edge deploy, pre-EA Security list S-48.

**Not measured:** a party whose heroes stand at both sides of the entry (a carried hero), Traits, Signatures, Temper and imbuements on an under-entry hero, the staged grounds past Krell's Hold, the Tower and the Catacombs, hunts over 3 h, what a piece is worth on the player market.

**Found, for others.** (1) A lone hero holds Depth 18 to 20 of 20 on Steady at almost every ground at its own entry Level (the pull is sized to it), so a lone hero's depth says little past its first hour. C-10 is a four's target, so no lever moved here. (2) A company's trade bands open on any depth record on a far ground (09 4.2). The trade Level still gates every job, so nothing is farmed early. (3) An at-Level lone hammer or sword loses gold at Muster Barrows on Steady (-1.4k and -2.1k an hour at Level 55): the kit guard's and the Muster store bill's, not this lane's.

## 12. The Risk in the party's far-pick notice (2026-12-02, designer, lane/qa9-far; BUILT and STAGED, 1112-party-notice-risk.sql, lane/qa11-risk-notice; the line ends with the pick, 1115-far-pick-taken-back.sql, lane/qa11-server)

**How it plays:** your friend leads and picks Krell's Hold on Bold. Your alert reads "Bramwell picked Krell's Hold on Bold, above Sorrel's Level · Death risk". On Steady it reads "... on Steady, above Sorrel's Level" and says nothing about death, because nobody dies on Steady.

**Ruled: yes, members need the Risk in that notice.** Only Bold kills, a death costs the member's own Level XP, and the leader alone picks the Risk. A member who reads only "above Sorrel's Level" cannot tell a safe slow night from 6% of its Level. The word is the Risk's name, never a threat on a Risk that has none.

| Part | Spec |
|---|---|
| Server field | `party_notices.risk text null`, a stance id of `hr_danger_stances` or null. Written only by `hr_hunt_party_warn`, never from a client argument: where `hr_danger_grounds` holds the ground, the LEADER's `hero_plans.risk` or else `hr_danger_rules.default_risk` (what `hr_danger_freeze` would freeze that instant), else null |
| Functions | A NEW migration (`tools/new-migration.mjs`) restates `hr_hunt_party_warn` (same signature), `hr_party_notice` (a trailing `p_risk text default null`, so it is dropped and made again with the same revokes) and `hr_party_notices_view` (adds `risk`). Readers and grants unchanged. Every other notice kind writes null |
| When shown | As now, once an id, when the leader's first press asks. The leader's ask key adds the Risk (`warnKey`, `src/shell/go-ask.js`), so a leader who changes the Risk after asking is asked again and the members are told again. A member at or over the floor still hears nothing. The newest line alone stands: a new pick, a new Risk or a start takes the older one down at once. A warning the server refused or never got asks nothing: the line says the party was not warned and why (a burst: the wait), and the next press asks again |
| When it goes | With the pick (1115). The leader picks a ground a member is not under, or drops the pick (another ground, another Risk, a closed window, the question aged out, a press that went nowhere): that member's line goes. The leader's client sends `hr_hunt_party_warn` with no ground 2 s after the ask is over, so a Risk changed at once spends one party verb. The server lists a pick while its leader leads the hero's party and for the line's two minutes |
| Words (`src/data/party-words.js`) | `ground_warn`, null Risk: "{who} picked {ground}, above {name}'s Level" (as now). Careful and Steady: "{who} picked {ground} on {risk}, above {name}'s Level". Bold: the same, then " · Death risk". An unknown stance reads as null |
| Self-check (section 4) | A leader on Bold, on Steady and with no plan warns a member under the floor: the notice reads bold, steady and the default. A ground off the scale reads null. No client role may write or call either internal |
| Tests | `tests/party-flow.mjs` (the three stances and the null), `tests/hunt-floor-warning.mjs` (the words, Bold alone says Death), `tests/party-ui.mjs` (the alert, the changed Risk asks again); mutants: the Risk read from the member's plan, the Bold words on Steady, the ask key without the Risk |
| Owner, size | backend-architect for the migration, systems for the words and the key. Small. Display only: no value moves, so it is not a money surface. It may ride any release after the big one; the notice is true without it |

## 13. The Home scene and the deed (2026-12-02, designer, lane/qa9-far)

**How it plays:** the House window says which deed you own and what it opens. The Home tab is the cottage you live in, and what you build there (the Garden, the Cellar, the training dummy, the hall's works) is what changes in it.

**Ruled: a look for each deed is not needed for the first build.** None of the ten directions or the first-build targets asks for one. A deed's use is beds, rooms, chests and works, and those already show. The loader is ready (`src/world/home-scene.js homeMapFor` reads the server's rung, `HOUSE_TEMPLATES` is one row a look), so a look is a map and a row later and nothing is lost by waiting. It is a real gap for the next patch: a Manor is 150,000 gold and a Castle 2,500,000, and neither changes the picture.

**The smallest honest option, one client lane, no art:** (1) one `signpost` (a sprite the scene already draws) at the lane's gate, its plate the deed's name from the server's rung, no plate while the rung is unknown. (2) The first rung's name agrees with its picture: "Wanderer's Camp" becomes "Cottage" (`src/data/homestead-tiers.js`, the one place it stands). Do both or neither: a plate that says Camp over a walled cottage is worse than today.

**Never:** the 64x64 deed exteriors inside the painted interior. They are another perspective and another grid (the art rule: styles are never mixed), and a house standing inside a house reads as a bug.

**Next patch, not now:** three looks, cottage (to the Farmstead), manor (Manor) and castle (Keep up), as `58-review-home.md` section 3.2 E recommended: two maps and two rows, after the ground art.

**Walk-through (the sign):** step 1, a new account's Home tab: `home_cottage` draws (`maps/index.js SCENE_MAPS`), the server's `home.tier` is 0, so the plate reads the first rung's name. Step 2, buy the House (400 gold, 30 Normal Logs, 20 Copper Ore: `shops.js property.homestead`; logs and ore are the first Woodcutting and Mining jobs): the envelope's `home.tier` is 1 and the plate reads House. Nothing else on the screen is named by this change.

## 14. Where the Tower's first key stands (2026-12-02, designer, lane/qa9-far; QA pass 10 player A)

**How it plays:** a new company climbs the Tower for its best floor and its checkpoints. The first key is on Floor 40, a Bronze one, and the Tower says so from the first climb: "Next Key, Bronze Key, Floor 40", and "Next key" stands beside that landing on the drawing.

**Ruled: the data is the target, the words were wrong.** A key's landing is where its weapons become an upgrade (`src/data/chests.js` THE KEY FORMULAS: Bronze 40, Silver 70, Gold 120, Platinum 130; section 7.2 of `28-named-pieces.md`). A Bronze key at Floor 10 would hand a Level 10 party a weapon of item Level 40, the drop far above it that section 11 closes. Nothing moves in the keys, the odds or the server: no migration, not a money surface.

**Fixed** (client, `tests/tower-window.mjs` TW-2 and its mutant, `tests/catacombs-window.mjs` CT-1): "Next key" and the Next Key box read the first landing past the best that GIVES a key on the server's own rows (`nextKeyLanding`), where they read the next landing whether it gave one or not (a best of 0 said Floor 10, a best of 16 said Floor 20). The same class in the Catacombs' doors (`nextKeyDoor`). The page test's fixture held a Bronze key at Floor 10, which is why it was green, so the new cases read the game's own rows.

**Not touched, Tyler's locked text.** The Story says "One key every ten floors, the good ones higher up". That holds from Floor 40 up and reads as a promise for Floor 10. Proposed, for his word only: "One key every ten floors once you get up high enough, the good ones higher up".

**Walk-through:** step 1, a Level 10 hero opens the Tower (`TOWER_RULES.minLevel` 10): Best Floor is blank, Next Key reads Bronze Key, Floor 40. Step 2, it clears Floor 16: the checkpoint is Floor 11, the box still reads Floor 40, the drawing tags the 40 landing. Step 3, it clears Floor 40: the Keeper hands one Bronze Key (`keyForLanding(40)`), and Next Key reads Bronze Key, Floor 50.

## 15. Where a hero can die, and what the screen says first (2026-12-02, designer, lane/qa11-design; QA pass 11 player B F1)

**How it plays:** you press Call out on the Sewer's page. Before the press and inside its confirm you read "Can die on any Risk (no fall back here)", "Death: about −170,019 Level XP + skill XP (with Blessings)", your Blessings line and the same line for each of your heroes walking in. Once BR-1 ships, on Careful and Steady the room turns you back instead and the panel says that.

**Ruled (the target): the Risk holds in a boss room too.** Only Bold can die (RD-Q3 a), and "Halls use package 3's bosses and scale" (02 package 7). A hero that picked Steady reads "No deaths" and lost 170,019 Level XP in a called room. One risk pick governs the game, or the pick means nothing. Not the Tower's rule (nobody dies): a boss room pays drops, so Bold has to risk something for its better odds.

**Until BR-1 ships the room kills on every Risk, so the panel says so** (built here, client): a called room and a keyed hall name what a death takes before the press and in the confirm, the engine's own loss (`levelDeathLoss`) with the server's Blessing cut, as a Bold ground does.

**MEASURED** (`tools/balance-sim/boss-call-table.mjs --only rat --ship`, 16 seeds, the real settle, the lowest HP read on every blow in a scratch copy): a Level 25 four on the hall card's bar wins 9 of 16 and loses the other 7 to a death, nothing else. In 6 of the 9 wins nobody went under 25%. On the start bar 4 of 8. With no tank or healer 0 to 2 of 16. So a Steady line costs a good four a third of its wins and a bare one half, and that is the choice between Steady and Bold.

### 15.1 Every place a hero can die

| Place | Who can die | The cost, before the press |
|---|---|---|
| A ground on Careful or Steady | Nobody (C-3) | None to say |
| A ground on Bold, under its entry | Yes | Said (the page's warning, and every ask away from it) |
| A ground on Bold, in range | Yes | **Now said** under the Risk, beside Bold. The page said only "Can die" |
| A ground on Bold, at its entry Level | Yes, and a Level with it | Said ("Bold: a death drops you under Level N") |
| Hunt again, Start again, Carry on, Rejoin, Set as next hunt | As their ground | Under the entry the ask says it (go-ask.js). In range the Risk and its cost were read on the page and are remembered |
| A called room (Rat King, Chief Coppercap) | Bold (BR-1) | Said, panel and confirm |
| A keyed hall (Krell's Hall) | Bold (BR-1) | Said, panel and confirm |
| A member walked in by another account's leader | As above | Section 12's notice for a ground, BR-1 part 6's for a room |
| The Tower, the Catacombs, training, the dummy | Nobody loses anything | "Death: none" stands on the Tower's and the Catacombs' own pages |

### 15.2 BR-1: the Risk holds in a boss room (BUILT 2026-12-03, lane/qa11-br1; staged with `1117-boss-room-risk.sql`)

| # | Part | Spec |
|---|---|---|
| 1 | The rule | In a boss room (`roomOf(ground)`) on Careful or Steady the fight ends for everyone, as a loss, at the first of: a hero under the stance's line (`RISKS.fallPm`, the holding tank's at `HOLDER.linePm`, danger.js `breaksOff` read without a Danger step), or a blow that would kill, which leaves its hero at 1 HP (fall-save.js `saveFall`'s rule with no Signature). Bold fights to the end and can die, as now |
| 2 | The end | A new reason `fell_back` after `died` in END_ORDER. No XP lost, Blessings kept, nothing paid or dropped. The fight's stamina and a hall's key stay spent. A series ends. "Fell back, {name} at {pct}%" names the hero and the monster, as a ground's fall back does |
| 3 | The freeze | `hr_boss_call` and `hr_boss_hall_enter` write the leader's Risk on the instance from the server's own plan (what `hr_danger_freeze` would freeze), never from a client argument. The step stays null |
| 4 | One pick, remembered | The panel carries the same Careful, Steady, Bold pick, remembered per room (default the ground's). Nobody flips the plan for a boss and forgets it overnight |
| 5 | The targets | At his Level, on the hall card's bar, a mixed four: Steady wins at least half, Bold at least 0.85 (the bar the row was built to), one tier under at most 0.4. The boss rows (`hp`, `atk`, `phases`) are the lever, never a Risk's pay |
| 6 | Members | A leader's call on Bold warns its other accounts' members first, by section 12's notice, "{who} calls out {boss} on Bold · Death risk" |
| 7 | The words | `room-death.js` reads the room's Risk: on Bold the lines above without "any Risk", on the two safe ones "Falls back under 25% health (tank 17.5%) · No deaths" with the stance's own numbers (22.1) |
| 8 | Tests | `tests/boss-call.mjs` and `boss-hall.mjs`: 0 deaths on Careful and Steady over 200 fights at the floor kit, viewed and closed alike (the parity set), Bold dies, no pay on a fall back. CP-ROOM moves with part 7 |
| | Owner | systems-engineer (xhigh), backend-architect for the migration. Level XP and a key's use: on the Security list. One combat batch, under the world-tick parity rule |

**MEASURED, the rows on part 5's targets** (`tools/balance-sim/boss-call-table.mjs --target --risk R`, the real settle, the mixed four on the hall card's bar; wins % of seeds, "a tier under" the same four a gear tier behind):

| Room (Level, seeds) | Row | Careful | Steady | Bold | A tier under, Bold |
|---|---|---|---|---|---|
| Rat King (25, 48 then 128) | before | 23 | 42 | 65 | 2 |
| | hp 2000 to 1900, atk 42 to 38 | 35 | 67 | 88 | 1 |
| Chief Coppercap (45, 48 then 96) | before | 0 | 56 | 100 | 58 |
| | enrage 1400 to 1350, his diggers' atk 70 to 88 | 2 | 60 | 99 | 21 |
| Lord Krell (85, the hall's floor; 16 then 96) | before | 0 | 25 | 100 | 13 |
| | enrage 1800 to 1745, hall kind health x22 to x23 | 0 | 52 | 99 | 18 |

Krell's enrage alone meets Steady, but then every party wins on the food a step under his card's (`tests/boss-hall-advice.mjs` HA-FLOOR), so his fight is longer and its end softer. The Risk is its own column on the instance (`room_risk`): `risk` there means on the Danger scale to nine readers, and a room is on none.

## 16. A ground that loses gold says so (2026-12-02, designer, lane/qa11-design; QA pass 11 player B F2; its rule and table are replaced by 22.2)

**How it plays:** a Level 5 on Steady opens Krell's Hold and reads "80 Levels under" and "Few kills, loses gold".

**Ruled: the words say the sign of the pay.** From 10 Levels under "Few kills, low pay". On Steady from 20 under "Few kills, loses gold". On Careful from 20 under "Few kills, can lose gold" and from 60 "Few kills, loses gold". Bold and an unread Risk keep their risk words.

**MEASURED** (`held-four.mjs`, the real settle, Levels 5 to 60 over every open ground above them, MID kit from the band's floor, the Level held, one hour a cell, a hammer, a bow, a mage and the starter four, each store use at the server's price, 244 cells, 0 deaths; cells that lost gold):

| Levels under | Steady, alone | Steady, a four | Careful, alone | Careful, a four |
|---|---|---|---|---|
| 5 to 9 | 0 of 6 | 0 of 2 | 0 of 6 | 0 of 2 |
| 10 to 19 | 3 of 15 | 0 of 4 | 0 of 15 | 0 of 4 |
| 20 to 39 | 29 of 30 | 9 of 9 | 8 of 30 | 7 of 9 |
| 40 to 59 | 27 of 27 | 9 of 9 | 17 of 27 | 9 of 9 |
| 60 and over | 15 of 15 | 5 of 5 | 15 of 15 | 5 of 5 |

**Found, for the next balance pass (FG-1 is breached on Careful).** A lone Level 30 on Careful at Muster Barrows, 25 under, nets 11,270 gold an hour (hammer) and 11,427 (mage) against 8,856 and 9,234 on its own ground's best stance (Mosslight Glade, Steady, 2 seeds): 1.27 and 1.24 against the 0.8 band. A Level 20 there reads 0.96. Its XP is 0.37 to 0.42, so it is a gold hour, not a levelling one. `tests/far-ground.mjs` holds no row between 20 and 44, which is why it is green. Add `[30, 'hammer', 'mosslight_glade', 'muster_barrows']` with the fix: the lever is section 11's (`POWER.underEntrySteps` or the Barrows' coin), not a word.

## 17. How long a Tally task takes (2026-12-02, designer, lane/qa11-design; QA pass 11 player B F3; its counts and hours are replaced by 22.3)

**How it plays:** Tamsin's board reads "200 Gray Wolves · Level 5 · 6 h (1.5 h party)".

**The estimate's source was no measurement:** `hoursPm` is the length her gold is priced at (1 h unless a row says), so every row past the rats read "1 h hunt" whatever it counts.

**Ruled:** the board says both times, measured, to the half hour (`tally-tasks.js soloPm`, `fourPm`, display only). **The counts are wrong too**: a task is an evening's goal for a four and a day's for a lone hero, so a lone hero takes about 2 h and a four under 1 h. Three rows miss it and TL-1 fixes them.

**MEASURED** (each ground's entry Level, Steady from its held start, 2 h x 2 seeds; kills an hour x the monster's share of the route's spawns; a lone hammer, bow and mage, then the starter four; QA read 137 wolves in 6.7 h alone):

| Task | Alone, hours | A four, hours | TL-1's count | Alone, four then |
|---|---|---|---|---|
| 200 Gray Wolves | 6.8, 6.1, 5.0 | 1.3 | **60** | 1.8, 0.4 |
| 50 Turncoats | 5.3, 5.9, 4.9 | 1.4 | **20** | 2.1, 0.5 |
| 60 Glade Poachers | 4.0, 4.0, 3.1 | 0.9 | **35** | 2.2, 0.5 |
| The Rat King, 5 | 1.5, 1.7, 1.4 | 0.3 | 5 | |
| 30 Goblin Diggers | 1.6, 1.7, 1.3 | 0.3 | 30 | |
| 40 Fordsunk, 45 Mudlarks | 2.0, 2.2 / 2.3, 2.2 | 0.6 | as they are | |
| 30 Barrow Knights, 35 Stokers, 20 Gatekeepers | 1.5 to 2.3 | 0.5 | as they are | |

**TL-1 (BUILT and STAGED, 1113-tally-counts.generated.sql, lane/qa11-server):** the three counts above in `src/data/tally-tasks.js`, re-measured on the set (alone 2.05, 1.81, 1.49 h for the wolves, 2.11, 2.35, 1.94 the Turncoats, 2.36, 2.32, 1.82 the Poachers; a four 0.40, 0.54, 0.49), `soloPm` 2000 and `fourPm` 500 on all three. An open task keeps its old count (the file writes no held row; 1066 and before brought a held copy down). Her gold does not move (it is 35% of one hour's wage and three pays a day cap it), so three rows pay sooner: the Security list, one line. The coach's "Take 60 Gray Wolves" reads the row, and its "Kill 60" the open task's own count.

**Walk-through:** step 1, a Level 5 company at Tamsin's board (Hearth Square): the Wolves row reads both times. Step 2, Take (in town). Step 3, the four in Meadowbrook Thicket count wolves for every hero in the instance. Step 4, back in town she pays. Nothing is named that the board does not hold.

## 18. One age for every question, one rule for gold (2026-12-02, designer, lane/qa11-design; QA pass 11 player B F4)

**Ruled: a question nobody answers stands 30 seconds, everywhere, then its button reads its first words and the next press asks again** (`armed-ask.js ASK_STANDS_MS`, the age an answer line already had). Every two-press ask and every drawn confirm, by one clock (the shell's display tick, and every press, so a tab shown again answers nothing old). A purchase in flight does not age. A new question, a moved price or a moved Call out slider starts its own 30 seconds. 30 and not less: a ground's page takes that long to read, and 20 seconds is the accessible floor for a timed control.

**Ruled: gold is asked about once when it buys a service or a thing you keep, on every screen that sells it.** Blessings, bought hours, deeds, rooms, works, the dummy, training items, a name, a glow, a faction change. **Goods go on the press**, because their button says the price: the Shop's items, dyes, bag space, seeds. The Market asks (another player's price). The one that broke it was the end card's Bless (14,635 gp on one press): it asks "Bless for 14,635 gp? · Used up on death" and the button reads Sure?. A free Blessing asks nothing.

## 19. The Home, built (2026-12-02, designer, lane/qa11-design; QA pass 11 player B F7)

Section 13's smallest honest option is built: the signpost on the lane with the deed's name from the server's rung, and "Cottage". **Ruled: what was bought shows.** A chest is a thing in the house, so each built chest stands as a stack of crates by the wall (tap: Storage), and the dummy stands in the yard once a skill of it is bought (tap: Training). No art: `signpost`, `crates` and `dummy` are sprites the home's sheet already draws. Nothing stands before the server has said it (`home`, `depot`, `training`). The floor's look for each deed stays next patch's (section 13).

## 20. The small words (2026-12-02, designer, lane/qa11-design; QA pass 11 player B F5, F6, F8)

| Finding | Ruled and built |
|---|---|
| Salted Shrimp 4 gp in town, 3 at Depth 1 | A store use is priced by depth. The ground's page says the ground's range ("3 to 5 gp"), from the depth this hero opens at to its top, by the server's own rule. The bar in town says "~4 gp" |
| "Gold reserve reached (0 gp) · lower the gold reserve" | A reserve of 0 is no reserve: "Out of gold", "Tip: sell loot or pack supplies". Another seat's end still says the reserve (its reserve is not sent) |
| "N online" counts heroes | The count is heroes (Tyler 2026-11-18), so it says "4 heroes online". **OP-1 (BUILT and STAGED, 1114-players-online-accounts.sql, lane/qa11-server):** `hr_players_online_counts` adds `players`, the distinct accounts in the same population, the poll sends it as `online_players` beside `online`, and the line reads "1 player online", its hover "Heroes 4" and the lines by activity. Counts only, no client write |
| "Heroes at once: up to 4", one hero | "Heroes: 1 of 4 · Recruit more at Level 5", then "... in All characters" |
| The coach asks for Tamsin's tally mid-hunt | Only in town, where Take is on |
| Training Sword asks 250,000 gp of a smaller purse | The row says "250,000 gold, need 61,000 more", and Buy answers "Not enough gold (need 250,000, have 189,000)" and asks nothing |
| "Sell junk for 7,209" left 345 | One sale takes 1,000 of a stack. The press sells on until what it named is gone, and its title says the whole sum |
| The Deaths tab's one total | One unit for a death everywhere: Level XP. The opened row lists the skills |
| The Catacombs' end card and "Great Hearth" | "Rooms cleared: 1 to 7". Hunt again off names the menu's word, "Start: Burning Tower → Catacombs" |

## 21. QA pass 11 player A: pay, words and one recommendation (2026-12-02, designer, lane/qa11-design2)

### 21.1 A store rune or arrow is two (A9)

**How it plays:** you cast Fireball 24 times and 12 Plain Fire Runes are gone. Every screen says so before you cast: "1 Plain Fire Rune per 2 casts (1 g)".

**Ruled: the engine's count is the target, the words were wrong.** A store charge sells a sheaf of 2 (8.9.1, S-42). Your own rune or arrow is one use each. No engine, price or server change. The cost line, the shop rune list, the Ammo table's head, Before you go, Hunt prep, the Tower's and the Catacombs' and both creation cards read `CHARGE_SHEAF`. The report's supplies count buys, as the purse does.

### 21.2 One recommendation, one measure (A10; the measure and the candidates are replaced by 22.6)

**How it plays:** the Hunts list, the summary's Next ground, Needs you's "Ready for" and the coach's lines name one ground for your party, the one that pays it most. None of them sends a party to less pay.

**Ruled:** a party's advice is `src/data/ground-pay.js`, each ground's MEASURED pay to a pair and a four at three Levels (half Level XP over the hours table, half net gold over the wage), and nothing else. Two grounds within 60 permille are one pay: the higher floor, then the ground built for a party. A party is sent off a ground that still takes it only where the next pays 1.1 of it (C-11's own number). "Next step up" names a ground to a party only where it pays at its floor what the best ground there does, and the coach's "Next ground" names the one the list will send it to next, at the Level it does ("Mosslight Glade, Level 20+" at 14). A hero alone keeps the ruled lone road (the highest floor that suits it). The retired tiers' party lines (`partyBestLine`) are gone.

**MEASURED** (the real settle, `held-four.mjs`, the starter four, Steady from its held start, MID kit, Level held, 2 seeds, a head an hour; XP over the hours table, net gold over the wage):

| Four at | The Sewer | Wickstead | Meadowbrook Thicket | Mosslight Glade |
|---|---|---|---|---|
| 14 | 1.03, 0.96 | 1.18, 0.80 | 1.16, 1.01 | 0.86, 0.62 |
| 16 | 1.03, 0.93 | 1.23, 0.75 | 1.19, 0.99 | 0.95, 0.66 |
| 18 | 1.04, 0.91 | 1.23, 0.73 | 1.20, 0.98 | 0.95, 0.65 |

- **Do Wickstead and the Glade pay a four what they should at 14 to 16? In Level XP yes** (C7's 0.8 to 1.2 of the table, Wickstead at its edge), in gold Wickstead yes and the Glade low (0.92 of the wage gross at 16, 0.83 at 24). QA's lower numbers are the first hours there: a first hunt climbs from the floor, its Sewer stood at its hold.
- **The cause is F-1 (27), not these two rows.** A four past a ground's reference holds above it and is paid for the steps, so the ground it has outgrown pays 1.0 to 1.2 of the table and the next one's floor cannot reach C-11's 1.1. **The dial is stage 6's:** the pay gap reads the hero's Level (27 S-5). Second, the Glade's coin: `DANGER_GROUNDS.mosslight_glade.coinPm` 7,900 to about 9,200, with `coppercap_warrens` 3,900 to about 4,700 and `meadowbrook_thicket` 38,800 to about 34,000, re-cut together by `tools/new-ground.mjs` on the econ set (NG-8's 0.95 to 1.05 reads 0.83, 0.80 and 1.12 today). Money, so not set alone here. Carter's Rest (staged) reads 1.31 and wants the same pass before it opens.

### 21.3 Whose hour the estimate is (A11; replaced by 22.6, GE-2 is built there)

**Ruled:** the line says it: "Party of 4, Level 10, Depth 11: Est. 16,000 gold/hr each (before supplies)", and a hero alone reads " · Alone: About 60%", measured (0.45 to 0.72 of the estimate by ground). **GE-2 (SPEC, server):** `hr_gold_estimate_view` sends `alone` beside `grounds`, and both read the three measured Levels of `ground-pay.js` (gross) where `groundPm` reads one, so a Level 5 four in the Thicket reads 11,000 and not 16,000 (measured 11,274). `src/core/gold-estimate.js`, `tools/gen-gold-estimate.mjs` (1060, still STAGED, regenerated in place), envelope-contract and the pins. Backend-architect, small, display only.

### 21.4 A death settles the Risk, said (A12)

Section 2.4 stands: one Risk safer for that hunt only. The top bar reads "Risk Steady after a death", the ground's page "Safer after a death, this hunt only · Next hunt: Bold", the end card and the return "Held Depth 5 of 20 (Steady after a death)". The coach's Fell back card counts no hunt somebody died in. PLAYED (a Level 5 four on Bold in the Glade, one death, the rest hunted on).

### 21.5 Two heroes, one hunt, two XPs (A13)

**The split rule explains it:** a kill pays each hero a share of its OWN Level (04 section 7), and a Level's XP an hour is not the same from Level to Level (Level 9 34,317, 10 56,322, 15 44,432, 16 80,485), so a hero one Level apart reads 0.8 of its mates and later more. No change. A party's end card and return card say "Level XP a kill: Each hero's own Level".

### 21.6 Under a ground's floor, coin and drops are the floor's (item 15, FG-1 and FG-2 on Careful)

**How it plays:** a hero too weak for a ground falls back under Depth 1 and the monsters thin out. It used to be the best gold and the best drops in the game.

**Found:** a kill's coin and drops carry the pull's share (a thin pull pays each kill more), and under the floor the pull goes on thinning while the pay floors hold. At step 0 Muster Barrows paid a kill 2.3 times its floor's coin, and a lone hero's kill rolled 2.0 times its floor's table (1.15 of the reference's). Not only far heroes: a lone Level 55 hammer on Careful, at its Level, netted 16,949 gold an hour against Steady's 2,701. FG-2 reads kills, so it never saw the doubled roll.

**Ruled, two dials.** (1) Under the floor a kill's coin and drops keep the floor's share (`src/core/hunt/danger.js paidOn`, each at its own depth ratio). It moves nothing at or over a floor, to the bit (every step of every ground and party size compared), so no cut band, no Steady four and no fight: only hunts under the floor of Muster Barrows, Hask's Ford and the two staged Catacomb wings. (2) `POWER.underEntrySteps` 10 to 13, for FG-2's kills at Level 30 (0.64 of an at-Level hero's to 0.53; 12 reads 0.56). Not the Barrows' coin: its own company would pay for it. The server's coin ceiling a kill is the top's and is unchanged (`gen-danger --check`).

**MEASURED** (1 h x 2 seeds, Level held, net gold of its own ground's Steady; before -> now):

| Lone hammer, mage, bow on Careful | Muster Barrows | Hask's Ford |
|---|---|---|
| Level 20 | 0.96, 0.97, 0.63 -> 0.24, 0.07, 0.08 | 0.72, 0.80, 0.60 -> 0.34, 0.36, 0.14 |
| Level 30 | **1.27, 1.24**, 0.63 -> 0.44, 0.38, 0.21 | 0.84, 0.84, 0.71 -> 0.48, 0.35, 0.30 (15 under) |
| Level 40 (15 under) | 1.75, 2.59, 1.01 -> 0.70, 0.81, 0.54 | in reach |
| Levels 2, 5, 10 | at most 0.26 (at 10 steps) | at most 0.38 (at 10 steps) |

Kills of an at-Level hero's: Level 30 0.64, 0.63 -> 0.53, 0.52. Deaths 0 on Careful and Steady, Bold dies. At the Level, the four on Careful over Steady in gold 0.74 -> 0.66 at 55 and 0.76 -> 0.66 at 60 (C-5's 0.55 to 0.70), lone heroes on Careful 0.50 to 0.58 of what they were.

**FG-5 a stretch stays a choice** (10 -> 13 steps, Steady, Level XP of its own ground): Level 10 at the Glade (6 under) 0.56 -> 0.52, Level 44 at the Slake (6) 1.16 -> 1.10, Level 52 at the Barrows (3) 0.52 -> 0.51, Level 46 (9) 0.44 -> 0.40, Level 27 at the Warrens (5) 0.54 -> 0.53. At or over the entry nothing moves. `tests/far-ground.mjs` has the rows at 20 and 30, `tests/hunt-core/danger.mjs` the case `underfloor`. STAGED with the one edge deploy, S-49. Section 11's numbers were read at 10.

### 21.7 The small words (A14, item 16)

| Finding | Ruled and built |
|---|---|
| "Uses 2 Bronze Bar per 30 Coarse Whetstone", "5 Mudlark Hook" | Every counted item takes its plural (`src/data/plurals.js manyName` through `itemNameFor`), a mass noun its own name |
| "24,000 gp at Level 8 Gold: 8,694 gp" | Two labels with a dot between |
| "Name taken" for one name typed twice | "Two recruits named Brannock · Pick another name", nothing sent |
| "3 to 20 letters" | "3 to 20 letters or numbers" |
| "Party bonus: a deeper hold in The Sewer" | "Party bonus: more XP and gold each (holds deeper in The Sewer)" (C-6, party-pay) |
| "Invite: right-click…" at 4 of 4 | Not said to a full party |
| The deed's sign on the lamp | The lamp one tile down the lane (14, 10). `tests/world-town-home.mjs` holds every picture the home can draw off the sign |

## 22. QA pass 12 player B: the room's line, a far ground's words, the Tally's hours and the lone shield (2026-12-03, designer, lane/qa12-design)

### 22.1 A boss room's line has two numbers

**How it plays:** the Chief's panel and its confirm read "Falls back under 25% health (tank 17.5%) · No deaths" on Steady and "45% (tank 31.5%)" on Careful. The tank is the hero holding the pack, as on a ground (`HOLDER.linePm` 700). A second tank reads the party's line until it holds. A Steady four that wins with its tank at 22% is inside what it read. No rule moves.

### 22.2 A far ground's words are that ground's (replaces section 16's rule)

**How it plays:** a Level 30 at Muster Barrows reads "Few kills, can lose gold" on Steady and on Careful, at Hask's Ford on Careful "Few kills, low pay", at the Pyre Field "Few kills, loses gold" on both. Under a ground's entry Careful's line reads "Backs off early · No deaths" and Bold's "Pushes deeper · Can die": neither says a pay.

**Found:** one rule of Levels under cannot say it. The bar decides as much as the gap: a new hero's bar buys Salted Shrimp, a veteran's buys the ground's guide food and runes, and the same Level 30 club at the Barrows on Steady makes 1,373 an hour on the first and loses 5,235 on the second. Section 16 measured the second alone.

**MEASURED at 13 steps** (the real settle, Level held, MID kit, from the floor, store uses at the server's price: a lone hammer, bow, mage and shield, both bars, 1 h x 2 seeds, 528 cells; the starter four, both bars, 1 h, 132 cells; 0 deaths; section 16's rule was wrong in 30 of the 528 and said the weak word on every Careful ground that always lost). Levels under from which every cell lost, and from which some did:

| Ground | Steady loses | Careful loses | Careful can lose |
|---|---|---|---|
| Mosslight Glade (16) | never (11 under read) | never | never |
| Coppercap Warrens (32) | 27 | 27 | 10 |
| Hask's Ford (45) | 35 | never (40 read: 5 of 8) | 16 |
| The Slake (50) | 30 | 30 | 11 |
| Muster Barrows (55) | 45 | never (50 read: 7 of 8) | 10 |
| The Pyre Field (70) | 20 | 30 | 10 |
| Krell's Hold (85) | 25 | 35 | 10 |

On Steady every ground but the Glade can lose from 10 under. A ground with no row says "can lose gold", so a new ground is measured when it opens (`tests/qa11-words.mjs` QW-GOLD holds every open one to a row; `tests/far-ground.mjs` FG-6 plays nine lines again on both bars).

**Careful under the entry out-earns Steady** in gold in 358 of 402 cells (QA read 2,927 to 1,638 at Level 30) at 0.95 to 1.00 of its XP: it leaves a pull before the food bill. Bold's "Better pay" is as untrue there (section 11: 0.13 of its own gold). So neither Risk names a pay under the entry. At the entry the lines stand.

**Found, for the next balance pass (C-5).** At the entry a LONE hero on Careful makes more gold than on Steady in its first hour in 45 of 72 cells (nine grounds, four ways, both bars, 2 seeds), XP 0.95 of it. C-5's 0.55 to 0.70 is a four's at its hold. An hour from the floor is all that was read.

**C-5's dial, measured (2026-12-03, lane/qa12-advice; NOT set).** Read again on the given bar (ten grounds, four ways, 2 seeds x 1 h): Careful nets more in 18 of 40, grosses more in 8, at 0.93 of the XP and 0.89 of the gross. It is the food bill: Careful's is 0.5 to 0.8 of Steady's. And where both fall under Depth 1 (the Barrows hold step 220 to 265 of a floor of 520) the pay stops falling and the fight does not.

| Dial tried | Lone Careful nets more in | What else it moves (the four from its held start, Careful over Steady in gold, ten grounds) |
|---|---|---|
| none | 18 of 40 | 0.50 to 1.04 |
| `RISKS.careful.cleanPm` 650 to 800 | 18 | 0.54 to 0.94 |
| `fallPm` 450 to 550, `cleanPm` 650 to 750 | 23 | 0.50 to 0.89 |
| `PAY.coinBelow` 0.012 to 0.020, `coinFloor` 0.40 to 0.25 | 13 | 0.39 to 1.03 (four grounds under C-5's 0.55), and a lone hero's gross 0.81 of Steady's |

No Risk line fixes it, and the coin floor is C-6's and C-7's. The dial is the store bill's, `SUPPLY_BASICS`' food against a lone hero's pay (EL-KIT): it wants its own pass with C-6 and C-7 read beside it.

### 22.3 The Tally's hours (TL-2, replaces section 17's counts and times)

**How it plays:** Tamsin's board reads "12 Turncoats · Level 8 · 1.5–2.5 h (0.5 h party)". The first number is the quickest way to fight, the second the slowest, for a hero who has just reached the ground.

**Found:** section 17's hours were a hammer's, a bow's and a mage's from a HELD start on a veteran's bar. The shield and the staff, the slowest two, were never in it, and neither was the hero at the floor.

**Ruled:** the slowest lone way at the ground's entry Level, in its floor kit, on the bar it was given, from Depth 1 finishes in at most 2.5 h, so three tasks fit a 10 h day for everyone. Eight counts move (`1118-tally-hours.generated.sql`, STAGED, S-51). Her gold does not (35% of an hour's wage). An open task keeps the count it was taken at.

**MEASURED** (hours at the new counts; 2 h x 2 seeds, Steady, the starter four an hour):

| Task | Was | Hammer, axes, bow, mage, staff, shield | A four | Board |
|---|---|---|---|---|
| 45 Gray Wolves | 60 | 1.6, 1.5, 1.7, 1.8, 2.2, 2.4 | 0.3 | 1.5–2.5 (0.5) |
| 12 Turncoats | 20 | 1.5, 1.5, 1.8, 1.8, 2.0, 2.2 | 0.5 | 1.5–2.5 (0.5) |
| The Rat King, 5 | 5 | 1.0, 1.0, 1.3, 1.4, 1.4, 1.4 | 0.8 | 1–1.5 (1) |
| 24 Glade Poachers | 35 | 1.7, 1.6, 2.0, 1.8, 2.3, 2.4 | 0.4 | 1.5–2.5 (0.5) |
| 30 Goblin Diggers | 30 | 1.2, 1.3, 1.6, 1.4, 2.1, 1.8 | 0.4 | 1–2 (0.5) |
| 30 Fordsunk | 40 | 1.4, 1.5, 2.0, 1.6, 2.4, 2.3 | 0.4 | 1.5–2.5 (0.5) |
| 32 Mudlarks | 45 | 1.4, 1.4, 1.6, 1.5, 2.5, 2.0 | 0.4 | 1.5–2.5 (0.5) |
| 25 Barrow Knights | 30 | 1.7, 1.7, 2.0, 1.7, 2.1, 2.4 | 0.3 | 1.5–2.5 (0.5) |
| 28 Stokers | 35 | 1.5, 1.6, 1.7, 1.5, 2.4, 2.2 | 0.4 | 1.5–2.5 (0.5) |
| 15 Gatekeepers | 20 | 1.6, 1.7, 1.9, 1.4, 2.5, 2.3 | 0.9 | 1.5–2.5 (1) |

`tests/tally-hours.mjs` plays three rows again (TH-1 alone, TH-2 a four, TH-3 three fit a day). PLAYED on a local world: a Level 8 shield in the practice kit had 12 Turncoats at 2.5 h, a Level 5 club 45 wolves between 1.5 and 2 h. **Walk-through:** step 1, a Level 8 hero opens Tamsin's board in town and takes the Turncoats. Step 2, Wickstead opens at 8. Step 3, the kills count while hunting, watched or not. Step 4, back in town she pays. Her materials moved off the boot path to `src/data/tally-materials.js` (no client module reads them), and the old per-row gold, read by nothing since every ground joined the scale, is gone.

### 22.4 A lone shield

**Ruled: a fair pick at Level 10, and the slow one. The task was at fault, not the kit and not the recommendation.**

- **The task:** 20 Turncoats took a lone shield 3.6 h (5.5 an hour; QA read 5), a club 2.4 h.
- **The kit:** the shield earns 0.62 to 0.77 of a club's Level XP at every floor to Level 32 and 0.8 to 0.9 of the staff's. Taking the shield off gives 7 to 14% (sword alone at Wickstead 25,721 XP an hour, with the shield 22,603, the club 36,451), so it is the one-handed sword, not the shield, and a lone hero changes weapon free. On a bar with Flame Strike the shield passes the club (27,159 to 22,509 at Wickstead, 159,874 to 128,452 at the Slake): it holds the top depth alone, and its rune moves are what it lacked. It never dies and always makes gold.
- **The recommendation:** Wickstead is the shield's best ground at 8, 10 and 14 (31,465 XP an hour at 10; the Thicket 25,419, the Sewer 21,904, the Glade 19,170).
- **The target it meets:** every way alone earns at least 0.6 of the best way's Level XP at a floor to Level 32.

### 22.5 QA pass 12 player A, items 5 and 6: why the advice and the estimate miss play (measured; BUILT in 22.6)

The four (shield, bow, mage, staff, MID kit, Steady, the Level held, 2 seeds x 1 h), a head an hour, Level XP and gold before supplies. Player A's reads sit beside the first column:

| Four at | Given bar, from Depth 1 | Given bar, from its hold | Veteran's bar, from its hold (what the tables hold) |
|---|---|---|---|
| 15, the Thicket | 31,609 / 9,995 (A: 28,539 / 8,668) | 39,664 / 12,498 | 49,723 / 15,990 |
| 15, Wickstead | 34,854 / 9,525 | 40,146 / 10,449 (A: 36,704 / 9,595) | 51,812 / 13,528 |
| 20, the Glade | 35,327 / 6,820 (A: 34,957 / 7,217) | 38,178 / 7,966 (A: 39,174 / 8,692) | 59,814 / 12,140 |
| 20, Wickstead | | 57,245 / 10,894 (A: 56,395 / 9,664) | 75,785 / 13,597 |

1. **The bar.** `GROUND_PAY`, `ALONE_GOLD_PM` and `groundPm` are a veteran's bar (rune spells, guide food, Talents). The bar a four is given makes 0.64 to 0.80 of it, and reads as A played. "Est. 16,000" is the Thicket's 15,990 exactly.
2. **The depth.** They start every ground at its hold. A party opens a new ground at Depth 1 (0.80 of its hold's XP at the Thicket) and a known one at its own hold.
3. **The band.** The pick asks first which bands hold the Level, so at 20 Wickstead (8 to 18) is never compared, and it pays a four 1.5 times the Glade.

**Ruled, for the next lane:** RC-1 the three tables are re-measured on the given bar (`held-four.mjs` `startBar`), two rows a ground, from Depth 1 and from the hold. RC-2 a party's pay reads the depth it would open at: the server's held step less the start margin, straight between the two rows. RC-3 a party's candidates are every ground its lowest Level may enter and has not outgrown by the door, not only the bands that hold it; the pick, "Next step up", "Next ground" and the list's tag all call the one rule at the one Level. RC-4 the estimate is the same rows' gold before supplies at the depth it would open at, a four's a head, and alone by the hero's own way, or it is not shown. Stage 6's pay gap (21.2) is what would make the next ground pay more. Until it lands the advice says the truth.

### 22.6 What an hour pays THIS company, and the one recommendation (BUILT 2026-12-03, designer, lane/qa12-advice; RC-1 to RC-4)

**How it plays:** you pick Wickstead and the page reads "Est. 38,000 Level XP/h · 9,400 gold/h (before supplies)". It is your hour: your heroes, your lowest Level, your bar, from the Depth this hunt opens at. The list tags the ground that pays you most "Recommended", and the coach, Needs you, the end card's Next ground and the party pitch name that same ground. A second tag, "Better gear", is the ground whose gear beats what drops there. Two questions, one name each.

**One source.** The server answers it (`gold_estimate`, `1119-ground-pay.generated.sql`, STAGED): for every ground the company may enter, the step it would open at (`hr_danger_freeze`'s own rule, the least over the seats), about its Level XP and gold an hour a head, and the pick's number. The browser holds no table and picks by nothing else (`src/shell/hunt-list.js` `adviceOf`). `tests/ground-advice.mjs` GA-ONE holds every screen to it.

**The rows** (`src/data/ground-pay.js`, written by `tools/balance-program/redesign/ground-pay.mjs`): eleven open grounds, 21 Levels to 110 and past each band's top, seven shapes (the starter four, the pair, each role alone), two bars, from Depth 1 and from the company's OWN hold after that hour, 1 h x 2 seeds a cell, 4,928 hours played. Three heroes read between two and four.

**Ruled on the way:**
- **The pick is the next two hours:** the one from where it opens, then the one from its own hold. A new ground is not marked down for its first climb alone.
- **Within 50 permille of each other two grounds pay the same** and the higher floor is the pick. At 100 a Level 8 club was sent from 14,000 gold an hour to 9,400 at the same XP.
- **A ground whose gear is two tiers under the Level is never recommended** (RC-3 amended; since 22.7 the pay says it to everyone but a lone Mage at 40 to 44, so the rule stands for that one). Measured, NO ground past Wickstead pays a company more at any Level to 110, the staff alone excepted: F-1 at full size. The plain truth sends a Level 60 four to the Thicket for good. Its page still shows what it pays. The rule goes when stage 6's pay gap lands.
- **A hero alone is never sent to a hall built for a party** (its page says 2+ players).
- **"Better gear" replaces "Next step up":** the pull up the road is the gear, because the pay is not there yet. The best tier its Level may enter, else the nearest ahead within fifteen. The coach's "Next ground" never names a ground past it while it is new.
- **A bar of its own** stands between the given one and a recorded player's, so it is told the middle, and nothing is shown where the middle is not within a quarter of both (the pick still reads it).
- **Careful and Bold** read "On Steady: Est. ...": it was measured on Steady.
- **Past Level 110, or with no row: nothing is said.** No tag, no line, no name.
- **Stamina** reads "Price: About 6 h of hunting pay in Wickstead": the price over the same number.

**MEASURED, told against played** (the real engine, other seeds than the table's, 2 seeds x 1 h): seventeen cells within 11% (`tests/ground-advice.mjs`). Over the 2,464 given-bar cells of the two seed files every Level XP and all but one gold stand within 25% of the line; on a played bar every XP and 99% of gold where a line is shown (none is in 26% of those cells).

| Company (QA pass 12's read) | The line said | Now told | QA made |
|---|---|---|---|
| Four, 15, the Thicket, Depth 1 | 16,000 | 32,000 XP, 10,000 gold | 28,539, 8,668 |
| Four, 15, Wickstead, Depth 9 | 16,000 | 38,000, 10,000 | 36,704, 9,595 |
| Four, 20, the Glade, Depth 1 | 12,000 | 37,000, 7,700 | 34,957, 7,217 |
| Four, 20, Wickstead, Depth 13 | 16,000 | 59,000, 11,000 | 56,395, 9,664 |
| Recommended: a four at 15, a three at 19, a four at 20, each by its own holds | The Thicket, the Sewer, the Glade | Wickstead, Wickstead, Wickstead | |
| A lone club at 14: what is next | The Glade on the list, Coppercap Warrens from the coach | Better gear: Mosslight Glade, on both | |

**PLAYED** on a local world, two fresh accounts from Level 1, an hour a cell, in the practice kit (nothing found was put on). A club: the Thicket at 5, told 42,000 and 8,400, made 43,264 and 10,461. Wickstead at 8, told 38,000 and 9,400, made 33,570 and 10,243. Its four at 9 in Wickstead, told 25,000 and 9,500, made 22,109 and 8,573. A shield: the Thicket at 5, told 31,000 and 6,000, made 25,485 and 5,008, and again from Depth 10 at 7, told 31,000 and 7,200, made 24,248 and 6,444 (1.28 of the XP, the one read outside a quarter: the rows wear the kit of the Level, it wore the practice one). Its four at 8 in Wickstead, told 31,000 and 9,000, made 25,572 and 7,953. The list, its tag, the line over it and the page named the same ground each time.

**Found, for stage 6 (F-1, the largest balance hole on the set).** A four on the given bar, half Level XP over the table and half net gold over the wage, from Depth 1:

| Level | Wickstead (8-18) | The Thicket (5-15) | Its own band's ground |
|---|---|---|---|
| 20 | 664 | 665 | Glade 487 |
| 32 | 727 | 736 | Warrens 484 |
| 45 | 733 | 715 | Ford 493 |
| 60 | 762 | 742 | Slake 577, Barrows 413 |
| 85 | 772 | 774 | Krell's Hold 455 |

**Not measured:** Careful and Bold as their own rows, a party of three (the mean of two and four), one-style fours, axes apart from the hammer, Talents, Traits and Signatures, staged grounds (each is measured when it opens: `tools/gen-gold-estimate.mjs` refuses an open ground with no row).

### 22.7 The pay gap reads the hero's Level (BUILT 2026-12-03, systems engineer, lane/f1-pay-gap; 27 F-1b, stage 6's pay half)

**How it plays:** you have grown past Wickstead. It still pays, a little less each Level, and by 45 Hask's Ford pays your four as much from its first two hours. At 60 the list sends you to the Slake and not back to the Thicket. Drops never change.

**Ruled by 04 section 7 and built as one lever:** `PAY.levelSteps` 2. From a ground's entry Level up, each Level of a hero over the ground's reference Level takes two steps off the gap its own Level XP and coin are paid by, and each Level under it adds two, inside the ceilings and floors that stood. 27 section 3.1 has the choice of 2, the tables before and after, the cost and the numbered plan for the absolute cut (M-5).

- **The advice reads it.** `src/data/ground-pay.js` is measured again on the rule (two seeds, 4,928 cell-hours). A four new to every ground is sent to Wickstead from 8, the Warrens at 32, the Ford at 45, the Slake at 50, Pyre Field at 70 and Krell's Hold at 85. The gear rule of 22.6 stays for a lone Mage at 40 to 44 alone.
- **The table of 22.6 under "Found, for stage 6", read again** (a four on the given bar from Depth 1, half Level XP and half net gold): Level 20 Wickstead 589, Thicket 571, Glade 484 (664, 665, 487 before). Level 32 Wickstead 542, Thicket 541, Warrens 558 (727, 736, 484). Level 45 Wickstead 459, Thicket 466, Ford 515 (733, 715, 493). Level 60 Wickstead 387, Thicket 415, Slake 547, Barrows 427 (762, 742, 577, 413). Level 85 Wickstead 326, Thicket 386, Krell's Hold 574 (772, 774, 455).
- **PLAYED** on a local world (the real chain, server and page, a fresh club from Level 1, 30 settled hours, no refusal, no console error): the Thicket at 5 told 44,000 Level XP, made 44,474. Wickstead at 8 told 40,000, made 35,984. At 18 told 73,000, made 68,213 and 69,748. At 22, four past its band, told 61,000, made 57,939 to 60,056, and the window at 23 read "Recommended: Wickstead · Est. 63,000 Level XP/h · 9,300 gold/h". Gold made 8,233 to 10,847 where 8,800 to 11,000 was told.
- **Not closed:** one kill at a band's Depth 1 against one at the last band's Depth 20 (K-6 strict, G7), the Glade's and Muster Barrows' own handovers, Krell's Hold paying 1.3 to 1.4 from its entry. Each has its dial in 27 section 3.1.
- **For the designer:** a given bar's best hour from its hold, Level 20 to 110, is now 0.53 to 0.77 of a reference hour, where the first grounds used to pay it 0.89 to 1.00 for good. The grounds of its own band always paid it that. Whether that pace is right is a bar or ground call, never this lever's.

### 22.8 The pace past Level 20, and the food of a Level (BUILT and STAGED 2026-12-03, designer, lane/pace-20plus; `1120-start-food.sql`)

**How it plays:** you never touch your bar. At 15 its food slot buys Salted Trout, at 35 Lobster, at 73 Swordfish, at 102 Shark, and every hero of your four keeps up by itself. If you did build your bar and it still buys Salted Shrimp, the ground's page, Hunt prep and the slot say so on every ground: "Slot 4: Salted Shrimp heals 72 of 590 HP · Use Salted Lobster". A food slot you add starts at "under 60%".

**Found.** The "given bar" never grew. Its store food was Salted Shrimp, 72 HP, at every Level: a fifth of a Level 20's health and 7% of a Level 85's. Every store food costs the same a point of health, so it was no choice, only a cap on healing. The store drink and the moves moved little, the food most of it.

**MEASURED** (the starter four: shield, bow, mage, staff; MID kit, Steady, the Level held, the hour from its own hold, 2 seeds; Level XP over the hours table / net gold over the wage, permille; 3,116 cell-hours in all, 0 deaths):

| Four at | Salted Shrimp (before) | The Level's food (now) | and the moves the game offers it | A recorded bar (eats at 45%) | the same, eating at 60% |
|---|---|---|---|---|---|
| 20, the Glade | 648 / 497 | 790 / 509 | 879 / 483 | 1010 / 660 | 1123 / 577 |
| 32, the Warrens | 650 / 524 | 742 / 637 | 935 / 589 | 927 / 836 | 1120 / 702 |
| 45, the Ford | 601 / 483 | 788 / 560 | 820 / 613 | 992 / 791 | 984 / 743 |
| 60, the Slake | 702 / 475 | 835 / 470 | 890 / 481 | 981 / 710 | 1045 / 516 |
| 60, the Barrows | 477 / 360 | 820 / 785 | 869 / 836 | 996 / 1007 | 1048 / 968 |
| 85, Krell's Hold | 646 / 518 | 1069 / 861 | 1029 / 903 | 1258 / 1160 | 1307 / 1092 |

**How the real bar was built:** gear is the ladder piece of the Level (its own ground's drops and the band before it); Temper rank 1 from 40 (39,000 a hero, three to four hours of its net) and rank 2 at 80 (132,000); the moves are the role's set, the coach's first rune spell and every new spell prompt taken, on Plain runes; the recorded bar casts one rune tier under what its Magic allows. Every bill is inside the net. Gold binds none of it: a company nets 1.1M by Level 20 and 4.7M by 38 (QA pass 13).

**The hours** (the four that follows the advice, from its holds, `src/data/ground-pay.js` integrated over the hours table; past 110 the grounds are staged, so the last column carries the 20 to 110 mean on):

| Bar | L20 | L32 | L45 | L60 | L85 | L110 | Pace 20 to 110 | Level 200 at that pace |
|---|---|---|---|---|---|---|---|---|
| Salted Shrimp for good | 23 h | 82 | 178 | 311 | 642 | 1,007 | 0.64 | **265 days (C8's 120 to 240 broken)** |
| **Untouched bar, now** | 22 h | 74 | 151 | 261 | 484 | 729 | 0.86 | **194 days** |
| A recorded bar | 18 h | 58 | 122 | 211 | 400 | 601 | 1.05 | 160 days |

**Ruled: (b), the default food follows the Levels, and no ground row.** One lever, `START_FOOD_PM` 250 (`src/data/start-kit.js`): the weakest store food one bite of which heals a quarter of the Level's bare health (`src/core/store-food.js`, its SQL twin `hr_start_food`). 200 leaves Trout to 45 (716 / 532 where Lobster reads 788 / 560), 300 buys Swordfish at 59 (852 / 404 at the Slake where Lobster reads 835 / 470). And `CONSUMABLE_RULES.foodBelowPct` 50 to 60: a Steady pull is clean over 45%, so a hero eating under 50% climbs little (lone hammer, bow and mage at 45 to 85: 0.60 to 0.90 of the table at 45 or 50%, 0.87 to 1.22 at 60%; 70% adds nothing). The Basic setup buys the Level's food too. The measured death floors (`bagGuide.storeFloor`, two grounds, lone heroes only) are gone: on Careful and Steady nobody dies, and this rule stands over every one of them.

**QA pass 13's account** (97 hunting hours, before the pay gap): Level 10 at 4 h (the table 2.3), 15 at 12 (9.5), 25 at 41 (34.4), 30 at 61 (51.8), 36 at 86 (76.6), 38 at 97 (85.8). It stands at 0.88 of the table over the whole run and 1.13x its hours at 38, so about a day behind, not years. Its bar was Salted Shrimp throughout (its Level 19 HUD shows it).

**C-5 (22.2's lone Careful), closed on the start bar by the same lever.** Five ways alone, seven grounds and Levels, from the hold: Careful nets more than Steady in 9 of 35 on Shrimp, 1 of 35 on Lobster (XP 0.74, gross 0.69, net 0.71 of Steady's); from the floor 9 and 0. It is not the food's price: on Shrimp a Steady hero could not heal through what it stood in, so it paid and did not climb. A bar that eats at 45% is still 13 of 35 (Careful's own line is 45%, so it never eats there): new slots start at 60 now, an old one is the player's. A lone tank reads Careful = Steady (its holder's line).

**Every estimate is sure now:** the given and the played bar stand within a quarter of each other on every ground but the Glade at 85, where 26% of cells showed no line before.

**MEASURED, the guards' bands:** C7, C-3, C-5's four, C-6, C-7 and C-10 are read on the recorded bar, which names its own food, so none moves by construction; FG, the Tally's hours, the first week and the advice are the start bar's and were played again (the lane's report has each exit code). `LOSES_GOLD_UNDER` (22.2) is measured again on it.

**Found, not set (the next balance lane's):**
- **Alone against the four, from each one's own hold and eating at 60%: Level XP a head 0.81, 0.65, 1.07, 1.07, 0.92 of the four's at 20, 32, 45, 60, 85 (gold 0.68 to 0.86).** C-7 asks 0.5 to 0.8. `tests/party-pay.mjs` reads the lone heroes from the floor and on a bar that eats at 45%, so it stands at 0.46 to 0.81. At the Ford and the Slake both stand at Depth 20 in their first hour, so depth pays neither: the tops are the dial (C-10: a four at the entry reads Depth 18 to 20 of 20 within an hour on the Thicket, Wickstead, the Ford and the Slake, on the recorded bar too), never this food.
- **EL-PAY on the reference company** (`hammer, bow, mage, healer`, 4 seeds x 3 h): the Thicket 1.12, the Sewer 1.10, Wickstead 1.12 over the wage, the Glade 0.91, the rest 0.92 to 1.00. The lever is each row's `coinPm`: Thicket 38,800 to 34,700, Sewer 7,500 to 6,800, Wickstead 18,300 to 16,300, Glade 7,900 to 8,700, re-cut together (21.2) by `tools/new-ground.mjs` with the first-week, drop and net chain guards and a Security row. Not set here: it moves the first ten hours' gold.
- The store good whose strength follows the hero (`store-kit.js`'s wave 4) retires the five salted foods and this lever with them.

### 22.9 Gold with nowhere to go, the shield, and 80 hours of bronze (BUILT 2026-12-03, designer, lane/pace-20plus; QA pass 13 B)

**How it plays:** at 20 the list sends your four to Mosslight Glade, at 32 the Warrens, and you never hunt bronze for three days because it pays a little more. Back in town with 34,000 gold at Level 8, the card reads "Next buy: House (400 gp) · Needs Copper Ore 20 and Normal Log 30". A tank at 12 in a Practice Shield reads "Next upgrade: Ironbound Shield (shield)", and Show opens the Glade.

- **The road (the Recommended tag, Next ground, Needs you, the coach: one answer).** A ground a company has outgrown (its Level past the band's top) is recommended only where no ground further along pays 0.75 of the best (`NEXT_BAND_PM`, `src/shell/hunt-list.js`). MEASURED on the new rows: the four is sent to Wickstead or the Sewer to 19, the Glade 20 to 31 (0.76 to 0.88 of the best, 0.89 of its XP: 0.76 to 0.78 where it holds the Sewer's Depth 20 and the Glade is new), the Warrens 32, the Ford 45, the Slake 50, the Barrows 55, Pyre Field 70, Krell's Hold 85, and every lone way the Glade from 16 to 20 up to 44. The Barrows are recommended for the first time (0.41 of a reference hour before, 0.71 to 0.81 now). The pay it gives up is a quarter of an hour's at most, nearly all of it gold, and the next tier's gear is what it buys. "Better gear" stays the second question and now agrees with the first from 20. `tests/ground-advice.mjs` GA-ROAD. When the coin rows above are set it is a tenth.
- **The sink was there and never offered.** The House holds 11.6M of gold (deeds 400, 25,000, 150,000, 600,000, 2,500,000; rooms 8.3M), bought hunting blocks about 55,000 and 82,000 a hero a day, and the Works after it. Two lines of one file hid it: "Next buy" answered with a drop ("Next upgrade: Iron Gauntlets, Mosslight", Levels 15 to 30) before it looked at anything gold buys, and it named no deed whose materials were not in hand, so an account with no Mining or Woodcutting job was never told of a House. Both are fixed in `src/shell/next-buy.js`: what gold buys now comes first, then the deed it covers with what it waits on, then the find, then a block.
- **What a company should be spending on** (a hero-hour of wage is 13,700 at 15, 14,200 at 25, 15,000 at 38; a given four nets 35,000 to 42,000 an hour together):

| Level | In hand (QA) | Kit (20 to 30% of gross) | House | Time |
|---|---|---|---|---|
| 15 (day 1) | 528,000 | Trout and Plain runes, about 10,000 an hour the four | Homestead 400, Farmstead 25,000, the first two rungs of Garden, Cellar, Shrine and Trophies (23,000) | 1 block a hero a day (55,000 each) |
| 25 (day 4) | 1.9M | Trout, Scored runes | Manor 150,000, Kitchen, Forge, Library and Workshop 1 and 2 (630,000) | 1 to 2 blocks |
| 38 (day 10) | 4.7M | Lobster, Etched runes | Keep 600,000, rungs 3 and 4 (1.7M), then the Castle 2.5M | 2 blocks; Temper rank 1 at 40 (39,000 a hero) |

  The start bar's kit share reads 0.12 to 0.22 of gross in the bronze grounds and 0.18 to 0.32 from the Glade on (0.17 to 0.23 before). The Sewer's 0.12 is the cheapest kit in the game and half of why its net stood over every ground to 30: its coin row above is the dial.
- **Named, for other lanes:** (1) UI: the block rule's card comes at 3 days of pay and has no second chance after "Not now" (12-targets 9.3): say it again each time the purse doubles. (2) The House's first deed should be a coach step at Level 8 to 10 (its 20 ore and 30 logs are one job each). (3) A press beside the weak-food line that sets the food on every own hero's bar. (4) The Mill Cellar's line is an hour's, and a hero is out of it in 12 to 25 minutes (told 20,000 and 13,000, an hour played makes 20,200 and 12,600, its first quarter 0.7 of that): say its minutes, or nothing. (5) The kit advice has no weapon row past the bag (a bare off-hand, a weapon two tiers behind).

**QA pass 13 A, read again on this set (the estimate against play).** Its thirteen cells from Level 5 up read 0.91 to 1.05 of the told Level XP and 0.76 to 1.04 of the gold, on the old rows. Re-read: the rows are measured again (seventeen cells of `tests/ground-advice.mjs` within 10%).
- **The Cellar at Level 1 (told 21,000 and 12,000, played 15,127 and 6,908): FIXED.** Its rows were an hour with the Level held, and the Cellar ends itself at 5, 7 to 17 minutes in, while the hero still climbs from Depth 1. They are that hunt now (Levels 1, 2 and 4, the start kit): a Level 1 club is told 15,000 and 6,900, measured 15,026 and 6,797. Bow 13,000, mage and staff 12,000, shield 11,000.
- **"5 min" over 15 rats: FIXED.** The board said the gold's hours. A new hero's own Cellar hunt counts 15 rats in 8.0 (club) to 12.1 minutes (shield): it says 10 (`timePm`, `tests/tally-hours.mjs` TH-4).
- **"Pay jumps at L16" (41,000 told, 64,932 an hour after):** true and not a fault. A Level costs more XP from 16 on (the curve's bracket) and takes the same hours, so a told XP an hour at 15 is 15's. The share of a Level an hour is even.
- **"Better gear: Mosslight Glade" at Level 5: FIXED.** It is named at most 5 Levels ahead (`STEP_UP.mostUnder` 15 to 5), so from 11.
- **"Recommended never moves on"** is the road above. **"The L8 end card names no next ground":** Wickstead pays a four that holds the Sewer 1.06 of it, under C-11's 1.1, so nothing moves it on inside a band. Kept: a company in its band is where it should be.
- **Practice weapons at 15 with 485,999 gold (both QA players, and the company played here): a hole, named for the content lane.** The armor of the bronze grounds drops. The only weapon under iron is Klappa's Klub: bronze weapons have no source, the Shop sells none, and the first iron weapon is the Glade's. Seven named weapons for exactly this stand in the catalogue with no home since the bench cut (Palisade Sword, Millwright's Mallet, Fowling Bow, Bonesetter's Staff, Lamplighter's Wand, Westwood Hatchets, Orchard Keeper's Crossbow). **Spec:** each gets the Klub's rule (12-targets NAMED: item Level 5, its own row's Scarce rate, about one in 3 hunted hours a four) as a drop of one Wickstead or Sewer monster, the club keeps the Klub, and the summary's find line names the hero's own (`findOffhand`'s shape). It moves the first week's pace: first-week-bands and the Tally's hours with it.
- **The Rat King's adds took a tank to 5%, 4% and 1% on Steady's 17.5% line with no death:** the fall back is read once a sub-step and the adds' blows land together. Not read here; for systems with BR-1 (15.2).

**PLAYED** (local world, the real chain, engine and page, port 8957; a fresh shield's account from Level 1, the three recruits at 5, every bar untouched, the list's own pick each day, gear put on and loot sold once a day, each hour settled; no refusal answer and no console error). Level XP an hour a hero, told and made:

| Hours | Level | Where the list sent it | Told | Made |
|---|---|---|---|---|
| 0 to 12 | 5 to 15 | The Sewer | 23,000 to 50,000 | 30,500 to 46,800 |
| 12 to 25 | 15 to 20 | The Sewer (Salted Trout on every bar from 15) | 39,000, then 57,000 to 70,000 | 37,000 to 44,000, then 52,200 to 67,000 |
| 25 | 20 | Mosslight Glade, in bronze and Practice weapons | 44,000 | 39,500 the first hour, 45,600 to 49,700 after |
| 37 | 23 | The Glade, the whole four in iron after one night (9 pieces, its first weapons) | 51,000 | 53,500 to 56,800 (the Sewer at 22 to 23, an earlier run: 46,400 to 49,800) |
| 67 | 30 | The Glade | 68,000 | 69,400 to 72,300 |
| 77 | 32 | Coppercap Warrens (the table of 22.8 says 74 h) | 66,000 | 42,600, 63,900, 74,500, 80,300 |
| 88 | 34 | The Warrens, in steel | 85,000 | 87,600 to 89,800 |

A SECOND company, SEEDED at 45 on a throwaway database (Level, skills and steel gear set by SQL, so not a played career; its hours are played): Hask's Ford, told 120,000 and 10,000, made 109,000 the first hour and 129,000 to 136,000 after, 8,500 to 10,500 gold each, Lobster on every bar, the kit a third of its coin, Level 47 in 15 hours (the table 11.3).

**What it felt like.** At 15 the food icon changed by itself and nothing else asked for a hand. At 20 the list moved, the first hour was a quarter poorer, and the next morning every hero wore iron with a first real weapon: the only hour in the run worth telling somebody about, and it came twelve hours after the road sent it there. The bronze days still are one ground (the Sewer, 25 hours), with nothing a hand could buy or wear after the first night: the named weapons and the coin rows are what is missing there, not pace. At 32 the first hour in the Warrens is the steepest drop of the run (0.65 of the last), and it is back over it by the third. At 45 the Ford felt even: no hour under told after the first. Gold: 1.07M at 20, 2.36M at 32, and the summary said where (a deed and its ore). Not done here: no block bought, no House built, no second career to 45 by hand.

**Found in the play, not explained:** at 92 hours the healer's hunt ended `server` (six refused settles, 2027-05-29-forfeit-plan) in the Warrens at Level 34 and each of its next two days ended the same way while the other three hunted on. Not seen in 27 seeded hours of the same cells with the refusal reasons logged, and the PC stood at 100%. For backend: the reason is not kept on the session.

**Explained (backend, lane/qa13-server2, 2026-12-03): the play script, not the game.** The run moved time with `world.skip` alone, which moves the hunt rows back and leaves the clock on one real day, so every store buy of the 92 hours landed on one day key. The store's day cap is one food or drink every 2 s lane step for 24 hours (43,201 a hero), and the healer, who drinks every step, reached it first: each settle was then refused `too_many_buys` (`why: day`), and the sixth forfeited the hunt `server`. Replayed: four heroes over 190 skipped hours on the same chain, three seats ended `server` with exactly that code, the healer at 1,927 food and 41,274 drinks bought on one day key. In real time a hero hunts at most 12 h plus two bought blocks a day, so the cap cannot be reached. The reason is kept: the `window_forfeit` ledger row carries `code` and `detail`. Long plays cross days with `world.days(n)` (tools/qa/local-world.mjs, audit H-1).

### 22.10 Her board changes every day (BUILT and STAGED 2026-12-22, claude/project-thread-dxyp4c; `1554`, `1555`; switch `tally_daily`, off)

**How it plays:** a four opens her board in the morning. The grounds near its Level post two or three tasks, not yesterday's, and about half the grounds put their sealed cache on the pay. The first cache task finished that day pays it, so the cache is a reason to hunt this ground today and another tomorrow. A task may be taken in the middle of a hunt, counts from the next stretch of it, and is paid back in town.

**Rules.** Nine tasks join from Wickstead to the Warrens, Bellstone Cut's first among them. A ground's turning tasks sit out one a day in turn (never the same board two days running over 400 days). The Cellar's rats, the Thicket's three and the Rat King are always posted: the opening and the coach name them. Every other ground in Level order pays its cache, shifted daily; never the Cellar. Gold stays 35% of an hour's wage, three pays a day stay: what gold can't easily buy is the pick of three in the cache.

**MEASURED on the starter four** (`tests/tally-hours.mjs` TH-2 and TH-5, entry Level, floor kit, Steady; hours of one task): 12 Turncoats 0.50, 24 Glade Poachers 0.36, 35 Turncoat Bowmen 0.56, 8 Hobgoblin Foremen 0.57; 8 Orchard Boars and 8 Brook Bears about 0.5 (cut from 10, which took 0.59 and 0.63). By kills an hour (2 h x 2 seeds): 35 Barn Spiders 0.49, 50 Walking Vines 0.51, 70 Banded Deserters 0.48, 26 Pit Drowned 0.49, 50 Goblin Skulkers 0.47. Three tasks are about an hour and a half of a four's day.

**PLAYED on a local world, the switch on** (heroes jumped to the Level, gear set by SQL; the hunting is played): at Levels 10, 16 and 24 the board differs on two days running. A Level 16 four finished 24 Glade Poachers in 25 minutes and was paid 4,900 gold, a Steel Helm and a Poacher's Sack a hero. A Level 24 four took 70 Banded Deserters five minutes into Bellstone Cut and had them 40 minutes later.

**Left out:** the eight untasked grounds from Level 45 up, which no live hero reaches yet.

## 23. QA pass 14: where gold sits, the lone road's words, the start food and a gathering hour (2026-12-04, designer, lane/qa14-econ)

### 23.1 Where gold sits in the first weeks

**How it plays:** your first gold buys the House (26,000) once your first Mining and Woodcutting jobs bring its ore and logs. Each next room, chest and deed is a few hours to a day of your company's pay, so from Level 5 to 30 there is always a named thing to save for. Past that, when your purse holds 3 days of pay, the coach offers bought hunting time, and the Keep, the works and the glow wait further on.

**Found (QA pass 14 B):** 587,000 gold alone at Level 36 on day 8, a four 300,000 to 400,000 a day, and the House said 400. Its first rows were priced when the first grounds paid about 1/30 of the wage (the `homestead-tiers.js` header asked to read them again when those grounds joined the Danger scale). They have, so a Level 10 hour pays 13,400 and the whole first House cost 87,000: one morning of a four.

**The target, by stage:**
- **Hour:** the store kit and the first deed. **Day:** a room rung, a chest or a deed, half a day to a day of a four's pay, two to four days of a hero alone. **Week:** the Manor, then bought blocks (9.3's card at 3 days of pay) and Temper from 40. **Month:** the Keep, the Castle, the works and the glow (9.5).
- **The band (EL-WEEK, `tests/econ-levers.mjs`; `tools/balance-program/redesign/sinks/first-weeks.mjs`):** a company that buys its House as it opens holds at most 3 days of its net pay IDLE (no row open to it to save for) on every day of its first week: the four and each role alone. Measured on the given bar from `ground-pay.js`, the road's ground at each Level, a row bought once its tier's step is reached.

**Ruled, the dial is the House's hours** (wage hours, so the price follows the pay; materials, gates, rows and the Keep, the Castle and the fifth rungs stand):

| Row | Before | Now |
|---|---|---|
| Homestead, Farmstead, Manor deeds | 400 / 25,000 / 150,000 | 26,000 / 270,000 / 440,000 |
| Garden 1-4 | 600 / 2,500 / 9,000 / 60,000 | 13,000 / 39,000 / 78,000 / 230,000 |
| Cellar 1-4 | 1,200 / 4,000 / 12,000 / 70,000 | 80,000 / 160,000 / 400,000 / 460,000 |
| Chests | 1,500 / 6,000 / 25,000 / 90,000 | 13,000 / 39,000 / 270,000 / 350,000 |

**MEASURED (first-weeks.mjs, 10 h a hero, no blocks).** A four: day 1 (Level 1 to 14) mints 503,000, store kit 76,000, House 87,000 -> 208,000. Day 2 (14 to 18) 495,000, 62,000, House 0 -> 510,000. Day 7 (29 to 31) 428,000, 55,000, House 370,000 -> 1,020,000. Most idle purse in week one 6.3 -> 2.8 days of pay (2.35M -> 1.05M on day 6). Alone, every role: 5.5 to 7.6 -> 0 days idle (always saving for a named row; a lone melee at day 8 holds 274,000 against QA's 587,000). XP an hour does not move: no pay lever was touched. From day 10 a four idles past 3 days again; that is the block card's moment (9.3), not this band.

**EL-SINK read again.** The 180-day companies that buy their hall swing with their saving cycle: the 6 h company read 0.898 to 0.993 over days 150 to 180 before this lane, so the day-180 reading passed or failed by phase. The arm now reads the mean of days 151 to 180, and the full day with its hall reads 0.97 to 0.98 at every works price (30 to 60 h) and every plan reserve (20 to 80 h) tried, so the top is 0.98. Means before -> now: full day with hall 0.971 -> 0.972, 6 h 0.948 -> 0.948, 2 h 0.935 -> 0.937. The reference (no hall) stays on day 180, 0.855. The works at four times their price no longer leave the band (the glows carry it), so the proof plants the works and glows unsold, and a one-day reading.

**Not here:** the market (Trading paused) and shop gear at 1,500 are other owners'. The 22.8 coin rows (the Thicket 1.12 of the wage) would trim the first ten hours' gold by a tenth and are still the next balance lane's.

### 23.2 A hero alone reads the lone road

**How it plays:** alone at Level 34, the Hunts list reads "Mosslight Glade · Levels 16–31 · In range alone · Recommended" and "Coppercap Warrens · Levels 32–50 · Alone from Level 45 · Better gear". With a party the Warrens reads In range and is recommended.

**Ruled: the recommendation is right, the words were wrong.** The Warrens is built for a party (soloFrom 45, ruled 2026-11-19), and alone it pays a Level 34 to 44 0.71 to 0.97 of the Glade (a lone tank 324 against 455). So a hero alone stays on the Glade to 44 and goes to Hask's Ford at 45, as 22.9 measured. Making the Warrens out-pay the Glade alone would undo its party ruling and re-cut its numbers for every shape. `src/shell/hunt-list.js fitWords(r, level, alone, rows)`: a ground built for a party reads "Alone from Level N" to a hero alone before its soloFrom, and a ground stays "In range alone" past its band's top until the next ground the lone road opens (`loneTop`). The Party window's line reads the same advice (`advisedHunt`) before its road by Level. Guard: `tests/ground-advice.mjs` GA-LONE (every role alone, Levels 5 to 110: the recommendation reads as its own, and no party ground reads In range to it). PLAYED on a local world (a fresh account, then its hero at 34): the list and the page read as above, no console error.

### 23.3 The start food, alone (QA pass 14 A)

**Ruled: the target holds, no dial.** 22 Cooked Shrimp in 10 minutes is 132 an hour, under the 140 measured for the hungriest style (the hammer) when 150 was set (lane/b-econ2: "about an hour for the hungriest style and an hour and a half for the others"). The Cellar ends at Level 5 in 9 to 21 minutes (`LEVEL_PACE.early`), so a club's 150 carry it through the Cellar and its first Thicket hour, and the store feeds it after (a hunt never stops for food). PLAYED: a fresh club's Cellar hunt ate 31 in 12 minutes.

### 23.4 A gathering hour (QA pass 14 A)

**Ruled: every gathering hour is worth the same, and the count is how small the good is.** One rule prices them (`src/core/trades.js`): a gathered unit is 70,000 micro-hours of work in every gather job, so an hour is about 14 units and 3,232 gold of work at band 0 whatever it gathers. A unit of ore is one Copper Ore because a bar takes one. A unit of shrimp is 146 Raw Shrimp because a meal is one bite. 2,190 shrimp an hour and 20,878 turnips in 10 hours are that same hour. "15 h of hunting" is a Level 1 hero's food. No lever moves. The job line's words are lane/qa14-trades'.

### 23.5 The Homestead deed is gold alone (QA pass 15 A; designer, lane/qa15-econ, 2026-12-04)

**How it plays:** after the first party hunt the House reads "House · 26,000 gp · Buy". One press, and the Training dummy's next skill (150,000) is the next thing to save for. The night's jobs bring the logs and ore, and from day 2 the crates, then the Farmstead (ore, planks, a cooked meal and the Thicket's wolf pelts), open as their goods come in. The Garden waits for Farming's wheat.

**Found (QA pass 15 A, build 4c883f4d7c):** a four held 486,449 gold on day 1 and 1,052,364 on day 3 with nothing bought. The deed asked for 20 Copper Ore and 30 Normal Log. Every room, chest and the dummy sat behind it, and a company hunts its first day before any hero works (a hero hunts or works, never both), so day 1 had nothing open. The 23.1 model bought the whole first House on day 1 because it never asked for the goods, and it left the dummy out.

**Ruled: the door is gold, the rooms are town work.** `src/data/shops.js` `property.homestead` asks 26,000 and nothing else (`1011` regenerated, STAGED, S-56). Every other deed, room and chest keeps its goods. The model now waits a night for a row's town goods (`first-weeks.mjs` `GOODS_FROM_DAY` 2) and counts the dummy's ladder as a House row. The band tightens from 3 days to half a day of idle pay (`PURSE_DAYS_MAX` 0.5, EL-WEEK): on no day of week one does a company hold its pay with nothing open to save for. MEASURED (the model): the most idle day, every shape, 1.0 day of pay with the old deed, 0.0 now. A new EL-WEEK mutant puts the ore and logs back and turns red.

**PLAYED** (`tools/qa/local-world.mjs`, a fresh account: the Cellar to Level 5, the recruit press, the four on the advised ground, every buy pressed in the House window, the night's Mining and Woodcutting jobs, day skips; no console error). The four earns 436,000 to 471,000 a day either way.

| | Day 1 | Day 2 | Day 3 |
|---|---|---|---|
| Old deed | 0 bought, purse 443,532 (a day of pay idle) | deed, crate, dummy x3 (839,000), purse 82,700 | |
| Gold deed | deed, dummy x2 (426,000), purse 14,642 | crate, dummy (413,000), purse 72,966 | Thicketwood Chest, purse 488,614, saving for the dummy's last skill (600,000) |

With the old deed a player who runs no job (QA's, whose ore a smelt took) idles every day: 1,052,364 on day 3. With the gold deed the dummy carries days 1 to 3 on gold alone and the goods rows follow the jobs.

### 23.6 No Bronze arrow is made (QA pass 15 A)

**How it plays:** a ranger shoots Bronze Arrows for free from Level 1. Woodcrafting's first job is Normal Planks, and Fletch Iron Arrows opens at band 1 with the first arrow a shot spends.

**Found:** Fletch Bronze Arrows "Makes about 1,500" of an ammo the hunt never spends ("Bronze Arrows (loaded), never runs out").

**Ruled: free ammo ends where made ammo begins, so the free rung is never made.** Forge Bronze Arrowheads and Fletch Bronze Arrows are cut (`src/data/trades.js`) and Bronze Arrowheads leaves the items (`1063` and `1085` regenerated, STAGED; a v0.3.0 good no live hero holds). The arrow chain (two trades and a join, 09 3.3) starts at Iron. The start kit's 50 and the free rung stay. Guard: `tests/kit-recipes.mjs` KR-ROWS refuses a job whose good is an ammo with `ammoPerShot` 0, with two mutants (the job back, Iron Arrows made free). 09's first-day walk-through loses its steps 3 and 5.

### 23.7 Twenty thousand turnips (QA pass 15 A)

**Ruled: 23.4 stands.** "Makes about 20,878" Turnips in 10 hours is the same work hour as any gather hour. QA met it as a big number, not a problem: nothing it bought or made read wrong. It reopens only if play shows a stock or a price that a count this size breaks.

### 23.8 Four late-game questions (QA pass 15 B, a planted Level 100 world)

1. **"Next buy: Fang Studs (195 gp)" at Level 100. Ruled: Next buy never names a Shop piece far behind the hero.** A bare slot takes the Shop's piece only when that piece is within one gear tier of what the hero's Level wears. Past that the line is a find: the piece of the hero's Level for that slot and where it drops, the jewelry slots too. Spec for the Next buy owner: `src/shell/next-buy.js` `gearBuy` drops a pick with no `replaces` whose tier is more than one under the highest `gear-tiers.js` `MATERIAL_TIERS` row the hero's Level wears, and `findPiece` reads the earrings, ring and necklace slots as it reads armor. A real Level 100 holds earrings from drops, so the planted kit showed the hole first.
2. **The Hearth Chest at Level 100. Ruled: it scales with the key, as designed.** A key's content is its row (`src/data/chests.js` `CHEST_KEYS`: Bronze holds Cooked Shrimp and Tempering Salts, Platinum Cooked Lobster and tier 7 weapons), and a key is the Tower landing that dropped it. A Level 100 opening a Bronze Key gets a Bronze Key's loot. No change.
3. **Two gold glows. Ruled: right for this release.** The gold glows are Ember and Steel (`hall-works.js` `WEAPON_GLOW`, 9.5a). The top glows are Crowns-only (Tyler 2026-11-30), and nothing on money is built before the Security GO (S-17 a), so no Crowns store ships yet. They are designed (10-premium section 4, sink 2), not cut, and the window names no Crowns tier until that store exists.
4. **The Clan window and Temper. Ruled: Temper ships dark and is armed at release, the Clan's purse, asks and feast stay hidden.** Temper (`temper_steps`) is built, on the Security list (S-22) and off until the GO, as every money channel is (CLAUDE.md 3.3b). It is the week-two sink of 23.1. The Clan's feast, purse, upkeep and work orders belong to the Castle, which Tyler kept and let wait (2026-11-21), so they stay hidden as half-built work (CLAUDE.md 3.5). The window ships the roster, the found and the chat.

## 24. QA pass 16 player B: the first week's gold, one coach, the morning's stoppers, after the Tower, the Risk and the gear line (2026-12-04, designer, lane/qa16-design)

QA pass 16 player B played a fresh four for seven days blind (build c81f6b9891). Fun by day 4, 3, 3, 4, 2, 3, 2: the best day was chop, saw and cook buying the Farmstead, the worst two were the same morning card again.

### 24.1 Gold in the first week (P1)

**How it plays:** your first gold buys the Homestead, then the dummy's skills and each room as your night's jobs bring its goods. The morning your purse holds most of a day's pay with nothing open to buy, the coach offers bought hunting time once: [Up to 1 a day] [Up to 2 a day] [Not now]. From then the purse has three goals that never wait on each other: the next House row, the dummy, and the hours.

**Found, by play** (`.lane-scratch` script on `tools/qa/local-world.mjs`: a fresh account, the Cellar, the recruit press, the four on the advised ground 10 h a day, every House buy the window offers pressed each morning, the loot sold, the night's jobs on ore, logs, bars, planks, fish and the meal, day skips; no console error):

| Day | Levels | Earned (coin + loot) | Morning purse | Bought | Left |
|---|---|---|---|---|---|
| 1 | 5 to 15 | 454,000 | 458,000 | deed, dummy Melee and Ranged | 32,000 |
| 2 | 19 | 506,000 | 538,000 | crate, dummy Magic | 125,000 |
| 3 | 23 | 500,000 | 623,000 | Farmstead, Cellar 1, chest | 234,000 |
| 4 | 26 | 480,000 | 714,000 | dummy Defense | 114,000 |
| 5 | 28 | 468,000 | 580,000 | nothing open | 580,000 |
| 6 | 30 | 451,000 | 1,031,000 | nothing open | 1,031,000 |
| 7 | 32 | 441,000 | 1,469,000 | nothing open | 1,469,000 |

A four earns 110,000 to 126,000 a hero a day, as 23.1's model said. Play and model part on day 5, and QA's 1.51M on day 7 is this table's day 7. Three causes:
1. **Every row left waits on goods the first nights do not make.** Cellar 2 and 3 ask Oak and Willow Logs (Woodcutting 11 and 21), the strongbox Iron Bars, the Manor Iron, Oak Planks, a gem and thread, the Garden wheat and pumpkins (Farming 11 and 31). The model opened every goods row on day 2.
2. **The dummy was the model's whole gold-alone week** (1.4M of the 2.4M it spent), and QA never bought it. A player who skips it holds a day of pay idle from day 1.
3. **The block card, the designed answer to a full purse (9.3), waited for 3 days of pay**: 1.7M for a four at Level 28. Nobody reached it in week one.

**Ruled: bought hunting time is the first week's gold-alone goal beside the House.** `src/data/time-blocks.js` `STANDING.offerDays` 3 to 0.75 (lever `econ.block-rule-offer`; `1072` regenerated, STAGED): the card comes the morning the purse holds three quarters of a day of the company's pay. It is still one offer, never on by default, so a first gold is never spent for the player. Kept: the House's prices (each row half a day to a day of a four's pay, 23.1), the dummy's ladder, the block prices. The dummy's line says what it does: "Train a combat skill at home · No hourly fee · One per account" (it read "yard speed, no fee").

**Why not the other dials.** Cutting the early coin rows (22.8) trims a tenth and moves every price measured against the wage. Dearer rooms only make the same goods wait longer on a bigger pile. A dearer dummy taxes the player who wants it and does nothing for the one who never buys it, which is QA's player. Gear is no gold goal in week one (drops only, the market paused) and Temper (40, armed after the Security GO) is week two's.

**The model and the band** (`tools/balance-program/redesign/sinks/first-weeks.mjs`, EL-WEEK in `tests/econ-levers.mjs`): a row's goods wait for the nights its trades take (`tradesFor`, `goodsNights`: one hero's town day a night, a four's trades side by side, a hero alone's one after another), the block card is a named goal from the day it is offered, and a company that never buys the dummy is read beside every shape. Band: half a day of net pay idle at most (23.5), a day for the company that skips the dummy (`NO_DUMMY_DAYS_MAX`). The model buys no block, so it reads only that a goal is offered: what the player then spends is the play below. MEASURED: the four that skips the dummy 3.0 days idle with the card at 3 (red, QA's week) and 0.94 at 0.75, the card on day 2. Every other shape 0.0 to 0.8. New mutant: the card back at 3 days.

**PLAYED, after:** the same script, three more weeks. "Blocks" is the card's [Up to 1 a day], the server's own sweep buying them (`hr-time-auto`).

| A four that | Card | Day 2 | Day 3 | Day 5 | Day 7 | Level on day 7 |
|---|---|---|---|---|---|---|
| buys every row and the dummy, the card at 3 days (before) | never | 125,000 | 234,000 | 580,000 | 1,469,000 | 32 |
| skips the dummy, the card at 3 days (before; QA's player) | day 5 | 916,000 | 1,024,000 | 1,957,000 | 2,517,000 | 33 |
| skips the dummy, the card at 0.75 days (now) | day 1 | 783,000 | 745,000 | 1,359,000 | 1,897,000 | 34 |
| buys every row and the dummy, the card at 0.75 days (now) | day 1 | 126,000 | 99,000 | 272,000 | 820,000 | 34 |

Purse after the morning's buys. A block for the four is 219,000 to 232,000 (4 x 4 hours of each hero's wage). With the card taken and the House bought as it opens, the purse is the limit through day 5: on days 2 and 4 the sweep skipped the blocks because the purse stood under the reserve, so the player chose between a room, the dummy and two more hours. From day 6 the House waits on Oak, Iron and Willow again and one block a day leaves about 270,000 a day over (820,000 on day 7, against 1,469,000 before, two Levels higher). The player who refuses the dummy too holds 1.9M, against 2.5M. In both the card has offered [Up to 2 a day] once, which spends more than a four nets, so what is left is the player's choice to save, not gold with nowhere to go. Named for the House's owner: the week-two rows (Cellar 2 and 3, the strongbox, the Manor) wait on Oak, Iron and Willow, so the coach's House line should name the job that makes the missing good (24.2's deed line names only the gold). No console error in any run.

**Reconciled (lane/qa16-design2): the 1.9M of the company that skips the dummy is in band, and no dial moves.** EL-WEEK counts a purse as idle only while no row is open and the block card has not been offered. That company was offered the card on day 1 and answered [Up to 1 a day], so its pile is gold it chose to save. [Up to 2 a day] spends about 550,000 a day, more than the four nets. A dial that took that gold anyway would tax a choice the player made once. What it lacks is a second chance to choose, so the follow-up is 22.9 named (1): the card comes again each time the purse doubles (server and client, the Coordinator's to place).

### 24.2 One first-hour coach, and a morning goal (P2)

**How it plays:** in the Cellar the coach says "Hunt here to Level 5 for Meadowbrook Thicket" until Level 5, and nothing tells you to leave before the Cellar lets you go. Back in town under Level 5 nothing sends you to the Thicket. Each morning What next leads with the day's goal: the House row your purse covers, a task, the Tower, a new ground. The harvest comes after them.

**Found:** "Out to the brook" hidden with Got it let the next card through, "Cash in: Leave the hunt", at Level 2 (d1-06). At Level 3 in town "Into the Thicket → Enter" stood beside Hunts' "2 Levels under" (d1-10). What next led with "Harvest N Turnip plots" all seven mornings: the harvest sat above every goal in `nextGoal`.

**Ruled: one script, gated by Level, and the chores last.** `src/data/hunt-tutorial.js`: "Cash in", Tamsin's wolves and "Into the Thicket" wait for the Thicket's floor (`THICKET_OPEN`, the fact "Out to the brook" ends on). What next's order is now: what is wrong, a hero, stamina, the step up, the deed the purse covers, Tamsin, the Tower never climbed (new line, "Climb the Burning Tower · Town → Burning Tower"), the saving, a party, the gear, the ground, and last the harvest, the land and the skill. The Tower card is no longer a `knowledge` card: a four levels together, so "another hero past Level 5" passed it by on every hero. It shows once for the account. Guards: `tests/hunt-core/sewer.mjs` `tutorial-one-script` and `qa16-coach` (5 new mutants).

**Walk-through** (the real chain, `currentCard` on the facts of each step; every id grepped in `src/data`):

| Step | The hero holds and can reach | The card |
|---|---|---|
| 1 | Level 1, the start kit, Tamsin's rats taken, in the Cellar | Kill 15 Giant Rats (her task) |
| 2 | Level 2, the count hidden with Got it | "Hunt here to Level 5 for Meadowbrook Thicket" |
| 3 | Level 2, that hidden too | nothing (was "Cash in") |
| 4 | Level 3, left by hand, in town | "Hunt here to Level 5" again, or nothing if hidden (was "Into the Thicket") |
| 5 | Level 5, the Cellar ends itself (`endsAtLevel` 5) | Tamsin's wolves, then Into the Thicket, the Thicket's band [5, 15] |

### 24.3 The morning's stoppers (P2)

**How it plays:** a hunt that stopped on a full bag, no food or no stamina says so first on the card you come back to, with the one press that fixes it beside it. The Crier asks about the bag only when it is filling.

**Ruled and built: the Crier's bag line** keys on a bag at 80 of its spaces with Storage empty (`src/data/town-criers.js` `bag_filling`, `CRIER_BAG_FULL_PM` 800; `src/session/crier-facts.js`), never at 19 of 100. Guard: `tests/town-criers.mjs` TC-8 and a mutant.

**Spec for the client lane (Coordinator):** the away card and the summary's Back in town lead with the stopper when the hunt ended `bag_full`, `heals_out`, `ammo_out`, `runes_out` or `stamina`, above "How close it came", with one press: bag full, "Sell junk for N" (the loot plan's sale, one `vendor_sell_many`) or "Deposit N stacks"; out of food, the Cook job for that food or the store food set on the bar; out of stamina, the next bought block's price while the purse holds it. `src/shell/after-hunt.js` `NEXT` has no `bag_full` row today, so a bag-full end says nothing after it.

### 24.4 After the Tower (P2)

**How it plays:** you send the four up the Tower from the Glade. When the climb ends the four walk back to the Glade and hunt on with the stamina the day has left. You picked it once, with the Tower's Enter.

**Ruled: a Tower climb ends back on the ground the party hunted before it.** One press set both legs, in a session (CLAUDE.md section 1), so it is an itinerary and not a hunt the server started alone. The climb's "When the hunt ends" reads "Back to Mosslight Glade" by default, and Wait in town, the job and the yard stay on the list. It runs only on an automatic end (`floor_time`, a fall, the climb's own end) and only with a quarter hour of stamina left; a Leave by hand waits in town, as every hand leave does.

**Spec for backend (Coordinator; not data alone):** a fourth `AFTER_CHOICES` row `{ id: 'back', runs: 'hunt' }` (`src/data/hunt-after.js`), frozen at the Tower's start with the leader's last ground (`hunt_sessions` before it) and the seats. The end's settle starts that party hunt through the party start's own checks, journalled, and the summary names it. `AFTER_DEFAULT` for a Tower start is `back`; a normal ground keeps `job`.

### 24.5 Where the Risk is learned and changed (P2)

**How it plays:** back from your four's first hunt on the scale, the coach says "Pick a Risk · Hunts → Meadowbrook Thicket → Risk" (played, the first evening), and in Hunts "Steady is set · Bold pays more and can die" over the three buttons. In a hunt, the bar's "Risk Steady" is a press that opens that ground's page at its Risk.

**Found:** the card existed (`risk_pick`) and never showed: it was a `knowledge` card, and a four recruited together has "another hero past Level 5" from its first party hunt on, so every hero passed it by.

**Ruled and built:** `risk_pick` is a choice, not knowledge, and waits for the hero to have hunted on the scale (`THICKET_BEHIND`): once for the account, in town, until a Risk is picked or Got it. **Spec for the client lane:** the hunt top bar's Risk word (`hunt-topbar.js` `depthMark`) is a button that opens Hunts on the hunted ground with its Risk row in view, and the row's note says "from the next hunt" (the server plays a new Risk from the next hunt, 1056).

### 24.6 The gear line names what the hero can get and wield (P3)

**How it plays:** a club at Level 9 reads "Next gear at Level 10: Iron Warhammer · Mosslight Glade". Below 5 it reads "Klappa's Klub · Meadowbrook Thicket".

**Ruled and built:** `nextGoal`'s gear line keeps a weapon only of the family in the hero's hands (`wieldsLike`: the item's `weaponType`), and names the open ground that drops it (`dropGroundOf`, from `reachableSources`' door). A piece from the Shop or the kit keeps the line without a ground. Guard: `qa16-coach` and its mutant.

### 24.7 One Got it rule, the quiet visit, What next and Hunt together (lane/qa16-design3; lanes qa16-words and qa16-flow)

**How it plays:** Got it means "I have this". The card goes away for this visit (this hunt, or this stay in town) and comes back on the next one if its job is still undone. If the card was only on screen for you to read, because the game had already moved past it ("You killed your first monster" after the Level came), the card the game is on shows at once. If the card was still waiting on you, the next tip stays quiet until something changes or you come back, so three Got its never raise three tips in a minute. Got it on What next hides that line for the visit too. On a recruit's tab while your first hero hunts, "Hunt together" names him: Invite plans him in and he joins at the next Start.

**Ruled:**
1. **A held card gives way at once.** A card held past its own fact for its reading time (the server finished it) answers Got it with the card the chain is already on. Nothing new is raised, so nothing is kept quiet (`src/shell/launcher-coach.js` actCoach: the quiet applies only when the pressed card is the live pointer).
2. **A live card's Got it keeps the next tip quiet until something changes** (qa16-words' `coach.quiet`, kept). In a hunt the change is a new Level (lane/solo-town-recruit, TO-11). In town it is the player's next window opened or closed, Chat aside (the designer, 2026-12-10, TO-13): a stay in town has no Level to wait for, and the town walk is a chain of errands the player takes one window at a time.
3. **What next's Got it hides it for the visit** (qa16-flow's TO-8, kept). **The goal it named is then never named again, on any hero of the account** (2026-12-23, players on live pressed it about 12 times a hero; TO-18). No armor, recruits waiting and a running training stay. A hall work is a look, so it comes after every other goal. What next leads with the day's goal (24.2), so a hidden line is a goal the player has read.
4. **Hunt together names the first hero while he hunts** (qa16-flow's flip of sewer D5, kept). A recruit idle in town has one useful press, and the plan is remembered (1051's pending seat). The first hero does not lead from mid-hunt: whoever invites leads, and the leader's Risk is the party's.

Guards: `tests/hunt-core/sewer.mjs` coach-hold (new mutant: a held card's Got it kept quiet), tutorial-once TO-8 and TO-9, town-criers TC-7.

## 25. The first bought block and the farm's sale (2026-12-05, designer, lane/early-prices-farm)

Two money findings a new account meets: the code wiki's "the wage barely rises with Level, so a Level 1 hero's first bought hunting block is 51,724 gold, 16 times the starting purse", and Security part B's B-3 (the farm as an NPC-gold faucet). Each was verified first.

### 25.1 The first bought block: in band, no dial moves

**How it plays:** your heroes hunt their free day first. By the time a hero has spent it, the company's purse holds the day's first hunting block for every hero, and that block still costs about twice what its two hours bring back. From then the block card (9.3, 24.1) offers the hours once.

**Verified.** The number is true: block 1 at Level 1 is 4 hours of wage(1), 51,724 gold, against a 3,200 purse. The yardstick is wrong. The purse is 0.25 h of wage by design (an hour of store kit, `start-kit.js`), a hero is Level 1 for under a minute (`levelHoursOf` 0.01 h), and a block adds nothing until the free 10 h day is spent. By then a new hero stands at Level 12 to 14 and has netted 77,000 (a mage alone) to 132,000 (a hammer alone), a four 427,000 (`first-weeks.mjs`, no buys), against a first block of about 54,000.

**MEASURED on the real settle** (v0.3.0, `aa53dad54f`, before the Traits went live; `held-four.mjs` through the worker and `combat-sim`, one hour a cell, the given bar, Steady, the Level held; 78 cells, 0 deaths). Net gold a hero-hour, the better of the Sewer and the Thicket, from the hold (the Cellar from Depth 1), against the wage:

| Level | four | hammer | bow | mage | healer | tank | wage |
|---|---|---|---|---|---|---|---|
| 1 (Cellar) | 5,309 | 6,454 | 4,638 | 4,240 | 3,900 | 4,120 | 12,931 |
| 5 | 9,882 | 12,379 | 9,878 | 7,885 | 7,901 | 8,695 | 13,139 |
| 10 | 11,311 | 15,229 | 11,092 | 11,069 | 9,183 | 8,389 | 13,404 |
| 15 | 9,886 | 14,599 | 10,994 | 9,960 | 11,698 | 7,679 | 13,674 |

From Depth 1 the first hour on a new ground nets 0.35 to 0.80 of the wage (the lone tank on the Thicket at 15 the least, 4,767). Block 1 is 52,556 at Level 5, 53,616 at 10, 54,696 at 15, 55,800 at 20: 4.7 to 5.6 hours of a four's head and 6.4 to 7.3 hours of the weakest hero alone.

**Ruled: in band, no dial moves.** The dial that owns this band is the hunting block's own price, `TIME_BLOCKS.hunt.priceHourPm` (lever `econ.hunt-block`, 2.0 hours of wage a block hour, 04 section 11's band 1.5 to 2.5). (2.15 since 2026-12-23, S-266: imbuements lost their fee, 5% of the gold a company burned, and this dial took that share so EL-SINK reads inside 0.85 to 0.90 again. The first block costs 7.5% more than the figures below.) The wage's flat slope is not the cause and is not touched: from the hold the Sewer and the Thicket pay 0.6 to 1.3 of it gross at Levels 5 to 15, so the wage tracks the early pay. Only the Cellar (Levels 1 to 4, its first 10 to 20 minutes) pays 0.37 to 0.55 of it.

**The band (EL-FIRST, `tests/econ-levers.mjs`; `first-weeks.mjs firstBlockReading`):** a brand-new company of every shape, buying nothing from the starting purse, covers every hero's first hunting block within its free day (at most 10 hunted hours), and that block costs more than its own two hours earn at every Level 5 to 20 (Tyler 2026-11-22, "pretty pricey"). On the measured table it reads: the four 5.1 h (Level 11, x2.30), hammer 3.7 h (L10, x1.87), bow 4.7 h (L11, x2.35), mage 6.5 h (L12, x2.82), healer 5.1 h (L10, x2.41), tank 6.0 h (L10, x2.78). At 2.5 hours of wage the mage reads 8.3 h; at 3.0 it reads 10.2 h, off its first day (the mutant). At 1.0 the hammer's block earns back what it costs (the second mutant).

**Every other price on the curve a Level 1 to 20 hero meets** (hours of the weakest lone shape's net at its Level / of a four's head): starting purse 3,200 (0.8 / 0.6); work block 1 at 10, 13,404 (1.6 / 1.2); first paid Talent reset at 10, 6,702 (0.8 / 0.6); Blessing free under 30; store kit 9 to 28% of a Cellar hour's gross and 4 to 13% of a Sewer hour's; bag rungs 3,000 to 6,900 (0.4 to 0.9); key ring 25,000 (3.0 / 2.2); plot tiers 510 to 25,000 by Farming; the crier, powder and round 1,000 to 5,000; the yard hour at skill 10, 1,300; companions 5,000 to 25,000; the Homestead 26,000 (3.1 / 2.3); rooms and chests 900 to 80,000 (the first House is one morning of a four, 23.1); the dummy's first skill 150,000 and the Farmstead 270,000 (a day of a four, two to four alone: 23.1's Day row); the Manor 440,000 (Week); a 12 h training item 250,000 (steep by its own ruling). Recruits are a free grant. None is out of its stage, so no other price moves.

### 25.2 No plot mints NPC gold (Security part B, B-3)

**How it plays:** your farm feeds your presses and your House. Press your crops into drinks for your heroes' bars, and keep Wheat, Pumpkins, Goldenroot and Moonbloom for the Garden. The trader still takes surplus Wheat, Potatoes, Goldenroot and Moonbloom, but no harvest ever sells for more than its seed cost.

**Verified.** A Carrot's bid was its Pull job's work (1 gold, `jobCapped`), and a plot grows the same goods for a 15-gold seed and no work hour: 2 to 4 tries a harvest plus the companion's, 83 Carrots a try, a harvest every 3 h watered. 317 gold net a harvest, about 1,800 gold an hour on 17 watered plots, outside S-33's work-hour bound (Security's probe; the arithmetic on the shipped rows agrees). Every crop but the Turnip (already 0) sold its best seed for more than the seed: Tomato 1,880 gold for a 45 seed, Emberfruit 1,980 for 240, Moonbloom 510 for 420. Pressed drinks counted their crop at the Pull work too, so the farm to press to vendor road leaked the same way.

**Ruled: the cap, not "no bid".** A crop sells for at most floor(the seed's shop price / the most goods one seed grows), where the most is its harvests (one, or 1 + the vine's regrow limit) x (the roll's top + the most the server's perk stack adds) x the Farming job's set of the crop (`src/core/farm.js plotSaleBounds`, `catalogue.js vendorPriceOf`). A press counts its crop at that price. Why the cap: it is the plot's twin of the job cap already in the sale (a good sells for no more than its inputs and its work; a plot's input is its seed and its work is none), it holds for every crop and perk a later batch adds, and it lands at 0 exactly where the faucet was (every pressed crop) while Wheat, Potato and Moonbloom stay sellable surplus. "No bid for raw crops" would have left Potato, which nothing else uses, a crop the trader refuses while the bag says Sell.

**Why the farm stays worth doing.** A plot's tries are Pull work the company never spends: 17 watered Carrot plots grow about 23 tries an hour, 1.6 work-hours of Pull an hour, the input of the drinks a mage burns, which the store would sell per use. Wheat, Pumpkins, Goldenroot and Moonbloom are the Garden's rungs. Farming XP a try does not move (1123).

**MEASURED, before / after:**

| | Before | After |
|---|---|---|
| 17 watered Carrot plots at the trader | about 1,800 g an hour | 0 (Carrot bid 0) |
| The best seed of any crop, sold raw or pressed | up to 42x its seed (Tomato: 1,880 for 45; Carrot 28x) | at most its seed (Potato and Moonbloom exactly, at the top roll with the companion) |
| Crop bids | carrot 1, wheat 10, potato 13, tomato 2, pumpkin 3, goldenroot 4, emberfruit 6, moonbloom 170 | 0, 3, 6, 0, 0, 1, 0, 140 |
| Pressed drinks | carrot juice 2, tomato juice 4, cider 6, tea 8, cordial 12 | 1, 2, 3, 5, 6 (the press's own work) |
| A new hero's Cellar hour (the Giant Rat drops Wheat) | | 0.5 to 2.5% less gold (real settle, same seeds); the Sewer unchanged |

**Built and staged:** `1138-plot-sale-hunt-sessions-catalogue.generated.sql` (1069 carried whole, 13 bids, its own self-check NO PLOT MINTS NPC GOLD on the server's catalogues) and the hr-accrue deploy right after it (Security list S-71). Guard: `tests/vendor-shop-arbitrage.mjs` THE PLOT LOOP, red on the base tree with 13 violations, `--selftest` M14 to M18.

**Checked with the Coordinator's cloud run** (2026-12-05: the leak at 1,796 gold an hour; its suggestion, no bid for Carrot, Tomato, Pumpkin, Goldenroot and Emberfruit as for the Turnip, with the juices' bids halving). The cap gives that, except Goldenroot keeps 1 gold (its best seed sells 108 gold of roots for a 135 seed, so it mints nothing). **The juice side effect is intended:** a pressed drink's bid now counts its crop at the seed's cap, so carrot juice 2 to 1, tomato juice 4 to 2, cider 6 to 3, tea 8 to 5, cordial 12 to 6, which is the press's own floor work and no more. What a drink costs at the store per use (`hr_hunt_basic_supplies`, the crafted partners' list) does not move: 1138 changes only `hr_hunt_vendor_value`.

**Named, for other owners:** (1) Potato has no consumer but the trader (no press, no House row). It was approved for cutting if it found none (Tyler, 2026-11-21, cut 9): the content lane's call; done 2026-12-22 (1609, 1610; the first two Garden rungs ask 8 and 20 Wheat). (2) The market's listable rule (`hr_market_items`) refuses an item with no vendor row (`no_shop_price`). The Turnip already reads it; after 1138 the Carrot, Tomato, Pumpkin and Emberfruit do too. Trading is paused in v0.3.0, so nothing plays it, but when it opens the rule must key on the market's own floor (13-market 2.7), not on the trader buying the item, or the farm's surplus cannot reach other players.

### 25.3 The store floor's daily budget: enforce it before Early Access

**How it plays:** the store buys your town goods at its floor price, up to one hour of your top hero's pay a day for the account. Past that it says "Town goods limit reached today" and your goods wait for your own bars, the House or another player.

**Found (the Coordinator's cloud run, confirmed here):** `storeBudget` (`src/data/trades.js` `TRADE_LEVERS.store.budgetHours`, 1 h of wage an account a day; generated as `hr_trade_levers.store_budget_pm`) is a number nothing reads at a sale. 09 4.6 and 5.5 ruled that the floor exists only inside it ("the floor can exist without becoming an inflation engine, as long as it has the budget"), and 8.7 and 12-targets row 5 lean on it ("storeBudget bounds idle labor").

**COMPUTED on this tree** (`vendorPriceOf` over every job recipe: a set's goods at the trader less its inputs' sale, over the set's own work): the best jobs (bars, drinks) pay 0.10 h of wage a work-hour at the floor, the median job 0.003, 57 of 127 jobs nothing (the whole-gold floor). A four selling its whole free work day (8 h a hero) at the best jobs mints 3.2 h of wage a day, 3.2x the budget and about 8% on top of its hunting. The reference company is not hurt (it uses its goods, worth 1.5 V at the store against the floor's 0.4 V). A light company is: at 2 h hunted a hero it has about 6.4 h of idle work a hero, about 2.6 h of wage a day at the floor against 8 h of hunting minted (BEHAVIOR ASSUMED), which would take it well under 9.5's 0.85 floor. A hero alone tops out at 0.8 h, inside the budget.

**Ruled: yes, enforce it, as its own money lane before the Early Access build** (not this lane's files; it does not block 1138). The spec:
- The store floor buys at most `storeBudget` hours of wage, at the account's top hero's Level, of goods a town job makes (a face of `jobRecipes`, crops included) each server day, account-wide. Premium does not raise it (09 5.3, "No new gold from the store").
- It binds the Sell tab (`vendor_sell`, `vendor_sell_many`) and every SQL door that sells a bag or Storage stack. A hunt's own loot at Dispatch stays outside: it is the hunted hour's pay, already priced in the wage. Gear pieces stay outside (8.7). The lane must prove no road moves town goods into a hunt's loot to dodge it.
- Counted from the append-only ledger (the day's floor sales of job faces), under the account's lock, the house pattern of `2026-10-25-stamina-refill.sql`. Past it the sale is refused `store_budget` with the gold left today, and a mixed Sell-all sells up to it.
- 09 4.6's falling bid as the store's stock rises is unbuilt too; the budget alone closes the faucet, so the falling bid waits.
- Guard: a light company selling its idle work day reads inside COMPANY_BAND on the gold ledger (`sinks/ledger.mjs`), and a sale one gold past the budget is refused on the replayed chain.

**Built (lane/sec-market-1217, finished on lane/store-limit-0319, 2026-12-17, STAGED):** `1288-store-day-budget.sql`, the client that plans every sale inside it, and `tests/store-day-budget.mjs`. Row N-17 of `13-security-list.md` holds what was proven. While gold is left the line says how much: "Town goods limit: 44 gp left today". It names the goods because one sale holds others too ("Sell 3 stacks? The store buys 40 gp more today" stood over "Sell for 72 gp").

## 26. What gold buys from Level 1 to 40 (2026-12-06, designer, lane/economy-l15; a newcomer audit and a 160-hour playtest)

**How it plays:** your first gold buys the Homestead and your bags' first rungs. From Level 10 your four saves for the training dummy's skills, the Farmstead and each room your night's jobs bring the goods for. Once the purse holds most of a day's pay the coach offers extra hunting time. Something open always costs more than the purse holds, so you pick what matters. Gear is the road's: the Glade's iron and the Warrens' steel drop, and gold never skips them. Gold starts buying gear power at 40 (Temper) and 45 (imbuements, carry-over).

**Asked.** "Gold stops mattering on day one: one run had 506k gold at Level 15, and the shop's most expensive item is 1,500." A new four nets about 427,000 by Level 12 to 14 (25.1), on the curve. With Talents, Traits, carry-over, Temper, imbuements, Signatures and the company flame live, what is there to spend on at Level 10 to 25?

### 26.1 None of the seven reaches Level 10 to 25, by their own gates, and that is right

| System | Where gold first meets it | Its price there |
|---|---|---|
| Talent reset | every Level | a hero's first is free, then 0.5 h of wage (6,702 at 10), doubling that day. A decision, never a goal |
| Traits | Hask's Ford (45), the first ground with a Trait pool | nothing to own one. The store buys a Rare you won't wear (8.7) |
| Carry-over | 45, with the first Rare | 52,882 for a rank II move onto item Level 40, plus parts and work |
| Temper | rank 1 at 40 (`rankEvery`) | 19,649 gold and 18 kits a hero for a whole kit |
| Imbuements | 45 (Fire Ward's part drops on the Ford) | 6,166 a fee at band 45, plus parts, Remains and work |
| Signatures | Hask's Ford (45) and the grounds past it, and the Hearth Chests' Gold lock | no gold |
| The company flame | from the first hunt | it burns the company's own Remains. Its gold side is the stoke rule's market orders for Remains (21 section 1), and Trading is paused |

Gear power for gold starts where Steel is worn (`temper.js`: Bronze is never tempered) and where the parts drop. Moving any of them under 40 would sell the gear steps the road's drops are the chase for (Tyler 2026-11-18: paying for power lives in Temper and its kin, never a core tier behind gold). So the Temper and imbuement fees are not this stage's dial.

### 26.2 Every sink a player meets, Level 1 to 40

The server's price at the Level (`tools/balance-program/redesign/sinks/stages.mjs` and the price functions it reads). The wage is 12,931 at Level 1, 13,404 at 10, 13,674 at 15, 14,231 at 25 and 15,109 at 40.

| Sink | Opens | Price | What it buys |
|---|---|---|---|
| The Shop's Buy tab (gear, tools, seeds) | 1 | 8 to 1,500 | the starting band (23.8 (1): never a piece far behind the hero) |
| Bag rungs, each hero | 1 | 3,000 rising to 37,000, 142,200 for all ten | 20 more stacks a rung |
| Key Ring, each hero | 1 | 25,000 | keys off the bag |
| Homestead deed | 1 | 26,000, gold alone | the House, 4 plots, the dummy's home |
| Garden 1-3, Millrace Crate, Thicketwood Chest | 1 | 13,000 to 78,000, with wheat, pumpkins, logs or planks | plots, Storage |
| Weapon glow, each hero | 1 | Ember 20 h of the hero's wage (about 0.3M), then Steel at 430 h (about 6M) | a look |
| Companions | their skill gates | 5,000 to 25,000 | a companion |
| Farm plot tiers, a plot | Farming 5, 15, 25, 45 | 510, 5,000, 25,000, 100,000 | bigger harvests |
| Town shows, crier, titles, colors, rename | 1 to 10 | 1,000 to 40,000 | looks and lines |
| Training yard, an hour | 10 | 300 + 100 a skill level (1,300 at 10, 3,300 at 30) | 30,000 skill XP, Defense 4,500 (2026-12-10) |
| House dummy, a skill | 10, with the Homestead | 150,000, 250,000, 400,000, 600,000, gold alone | that skill trained at home with no fee |
| Arms Master's training items | 10 | 250,000 (12 h), 450,000 (24 h) | triple skill XP for its hours |
| Farmstead, Cellar 1-3, Ironbanded Strongbox | 10 | 80,000 to 400,000, with goods | plots, longer food and draughts, Storage |
| Bought hunting block, each hero, 2 a day | the first day | 4 then 6 h of wage: 53,616 and 80,424 at 10, 60,436 and 90,654 at 40 | 2 h of hunting |
| Bought town work, 4 a day | the first day | 1.0, 1.5, 2.25, 3.375 h of wage | 2 h of work |
| Blessing | 30 (free under it) | 1 h of wage, 14,518 at 30 | half of one death |
| Manor, Garden 4, Cellar 4, Stonecross Vault | 30 | 230,000 to 460,000, with goods | a deed, plots, Storage |
| Temper, imbuements, carry-over | 40 and 45 | 26.1 | gear power |

### 26.3 Earned and spent, measured

**The hour** (`stages.mjs`; MEASURED: `ground-pay.js` through `gold-estimate.js payPm`, the given bar, Steady, from its hold, the road's ground). Gross / the store's bill / net, gold a hero-hour. The store's bill is the only gold an hour spends.

| Level | The four, a head | A melee alone | A mage alone |
|---|---|---|---|
| 1 | 7,759 / 1,422 / 6,336 | 8,534 / 776 / 7,759 | 6,595 / 1,293 / 5,302 |
| 10 | 13,270 / 1,608 / 11,661 | 15,817 / 1,474 / 14,342 | 11,930 / 2,413 / 9,517 |
| 15 | 12,402 / 1,504 / 10,898 | 15,930 / 1,367 / 14,563 | 9,982 / 2,803 / 7,179 |
| 25 | 11,200 / 1,452 / 9,748 | 10,289 / 2,049 / 8,240 | 10,574 / 2,505 / 8,069 |
| 40 | 10,214 / 2,976 / 7,237 | 12,420 / 1,163 / 11,256 | 8,023 / 3,082 / 4,941 |

**The days, by stage** (10 h a hero a day; ASSUMED: a row is bought the day it opens and leaves the purse 2 h of wage a hero, cheapest first; a goods row waits for the nights its trades take, `first-weeks.mjs goodsNights`; the block card from the morning after it is offered, the server's sweep keeping its 20 h reserve; Temper rank 1 the day 40 comes; "bags" is each hero's ten rungs and its Key Ring). Net minted, then spent, then the purse at the stage's end in days of net pay. **Before and after this lane are the same: no price moved.**

| Company | Level 1-9 | Level 10-24 | Level 25-40 |
|---|---|---|---|
| Four, takes what each stage offers, card at 1 a day | 1 day: 427k, spent 251k (deed 26k, bags 225k), purse 0.4 d | 4 days: 1.64M, spent 1.46M (House 614k, dummy 400k, bags 444k), 0.9 d | 8 days: 2.71M, spent 2.54M (House 1.77M, dummy 400k, blocks 295k, Temper 79k), 1.8 d |
| Melee alone, the same | 132k, spent 102k, 0.2 d | 484k, spent 345k (House 130k, dummy 150k, bags 65k), 1.8 d | 1.21M, spent 1.13M (House 858k, dummy 250k, Temper 20k), 2.3 d |
| Mage alone, the same | 77k, spent 40k, 0.5 d | 298k, spent 257k (House 130k, bags 127k), 1.0 d | 712k, spent 498k (House 78k, dummy 400k, Temper 20k), 5.5 d, saving for the dummy's third skill |
| Four, buys nothing (the audit's run) | 427k, purse 1.0 d | 1.64M, purse 5.3 d | 2.64M, purse 16.3 d |
| Melee and mage alone, buy nothing | 1.0 d | 6.4 and 4.6 d | 16.3 and 20.4 d |

The card at 2 a day reads the same as at 1: the House takes the purse every evening, so the morning's sweep seldom clears its reserve. Two more shapes, read on the same model: a four that skips the dummy holds at most 1.2 days with nothing open (Levels 40 to 42, the House bought out at 37), and a four that runs no town job, so no goods row ever opens, 2.7 days at Levels 25 to 40 on the card at 1 a day (its second block, the training items and the glow stay open).

**Reading.** A company that buys what its stage offers spends 70 to 94% of its net from Level 10 to 40 on progress and capacity, and its purse holds at most 1.8 days of pay (the four) or 5.5 (a mage alone, saving for an open rung). What is open costs more than the stage earns: at Level 10 to 24 a four's goals come to about 3.5M (the dummy 1.4M, four heroes' bags and Key Rings 0.67M, the House's first rows 1.39M with their goods) against 1.64M earned, before blocks and the glow. The audit's 506k at Level 15 is the run that bought nothing. The model's four that buys nothing holds 427k at the end of day 1 (Level 14) and 860k at the end of day 2 (Level 18). The model offers it the block card on day 1 (408k at Level 14), and Back in town names a shelf buy the purse covers (`next-buy.js`) from its first return. The Shop's Buy tab, which that run read as the ceiling, sells the starting band and names none of the goals.

### 26.4 Ruled: in band, no price moves

Every stage from Level 1 to 40 has goals that cost more than the stage earns, so a player has to choose (Tyler 2026-11-18: "I want people to make choices on what is important to them"). No price gives the audit's run a goal: it bought nothing at 26,000 and would buy nothing at 52,000, and a dearer House or bag only taxes the player who wants it (24.1's reason). What that run lacked is the goal on the screen it opened. EL-FIRST and gate 7 are untouched, since no lever moved.

**Why not the dials the brief named.** The store's basics (the kit per use) are a cost on every hour, never a goal, and EL-KIT holds them at 0.2 to 0.3 of pay. House, bag and plot prices: dearer only, and the House is already a day's pay a row for a four (23.1). The block price owns EL-FIRST and gate 7's ledger, and a dearer block is no new goal. Temper and imbuement fees: gated at 40 and 45 (26.1).

**The band (EL-STAGE, `tests/econ-levers.mjs`; `stages.mjs stageReading`).** The four and each role alone, buying the House, the dummy and the bags as they open and taking the block card at 1 a day, hold at most `STAGE_IDLE_MAX` 1 day of net pay with nothing open to buy, on every day from Level 10 to 40. 0.96 for the four and 0.00 for the rest (2026-12-25, the one pay rule): the model now offers what the server sells, so the Keep is open from the Warrens (Level 32, its Seam Jasper), since no deed is gated by a hero's Level, and the farm's plot tiers and the Workstations count. Its mutants: the House at a tenth of its price (the four 2.43) and the dummy off sale (the four 1.20). EL-WEEK stays green on both, because the block card comes inside week one, so both are EL-STAGE's own catches. A lane that moves a House, dummy, bag or block price re-reads it in the same pass.

### 26.5 Specs for other owners

- **SG-1, the Shop names the goal (client; the Coordinator places it).** The Shop's Buy tab opens with one line above the gear: the account's next buy from `src/shell/next-buy.js` (`nextBuy`, the same answer as Back in town: the room, deed, chest, bag rung or dummy skill the purse covers, else the nearest with what it needs), and the next bought hunting block while the purse holds it, each with a Show press to where it's bought. "Next for your gold: Training dummy, Melee (150,000 gp)". Labels, never sentences. Display only: every price is the server's section.
- **SG-2, the block card comes back (backend and client; named in 22.9 (1) and 24.1, now ruled).** An account that answered Not now or Up to 1 a day is offered the card again when its purse first holds twice what it held at that answer, at most once in 7 server days, never on by default. `hr_time_offer_of` reads the purse and time of the last answer (`account_time_offers` keeps both), and `hr_time_offer_answer` accepts the new answer as the account's rule. The card reads as it does. On the pre-EA Security list beside the block rule (it offers a standing purchase rule; it moves no gold itself).
- **BUILT (lane/next-buy, 2026-12-06).** SG-1: the Buy tab opens with "For your gold" over the gear (`next-buy.js shopGoals`: `nextBuy`'s shelf for gold, never a find, and "Hunting block (price)" while the server sells one and the purse holds it), each row a Show link; its words are Back in town's ("Next buy: House dummy skill (150,000 gp)"), one answer in both places. `tests/hunt-summary.mjs` T11, `tests/alpha-windows-return.mjs` AW-111. SG-2: STAGED as `1174-block-card-again.sql` (Security list S-80), the two numbers (2x, 7 server days) in `hr_time_offer_of`; it also skips an account whose every hero already runs the top choice, and a choice keeps each hero's own price ceiling. `tests/time-offer-card.mjs` OC-AGAIN.

### 26.6 Found, for the next balance lane (Level 40 to 60)

The four on the card at 1 a day, past the House's 30-step rows (`stages.mjs --to 60`): with nothing open it holds 0.7 to 2.7 days of pay at Levels 47 to 61. The House waits for the Keep at 55, Temper rank 2 waits for 80, and rank 1 is 20,000 a hero. Imbuements, carry-over and Traits from 45 are not in `stages.mjs` (the ledger reads them at 4.5%, 1.1% and the piece sales of what it mints by day 180, 9.2). Add them to the model and read Levels 40 to 60. The candidate dials are the Keep's step (55), Temper's `rankEvery` (40, band 30 to 50) and its `hoursPm` (band 2 to 4 h a piece).

**Not done here.** No play run: the model is `first-weeks.mjs`'s, read against play through day 7 in 24.1. The flame's gold side waits for Trading, and no migration or edge change came from this lane.

## 27. Threat: who the monsters go after (2026-12-06, designer, lane/threat-design; Tyler: "certain skills are powerful but generate a lot of threat, instead of it being distance from the mob")

**How it plays.** Every monster remembers who has hurt it and who has kept its enemies alive. It goes after whoever it hates most. Your biggest hits and your biggest heals make the most hate. The tank's Challenge makes a lot of it at once and the tank's whole kit keeps adding more. Hit too hard too early and the pack turns on you. Heal a lot in a bad pull and it turns on your healer. A glance at the hunt tells you who is close to pulling.

### 27.1 Measured first: the healer is almost never the target

Real engine (`tests/hunt-core/fixtures/play-ground.mjs`, the settle the world tick runs, browser closed), a party of tank, melee, bow and Healer every seat at the Level, three seeds of 30 minutes each (1.5 h a ground). Share of monster swings and spell hits that landed on each hero:

| Ground, Level | Swings | Tank | Melee | Bow | Healer | Deaths |
|---|---|---|---|---|---|---|
| Millrace Sewer, 15 | 3,482 | 93.4% | 4.0% | 1.3% | 1.3% | 0 |
| Mosslight Glade, 22 | 1,608 | 98.9% | 0.4% | 0.4% | 0.4% | 0 |
| Coppercap Warrens, 40 | 3,530 | 89.0% | 5.8% | 2.6% | 2.6% | 0 |
| Krell's Hold, 90 | 1,330 | 99.1% | 0.8% | 0.1% | 0.1% | 0 |

Why. The tank auto-casts Challenge whenever an engaged monster is off him, and it holds 8 s (`CHALLENGE.holdMs`), so the pack is pinned. A peel (`peel` in `hunt-roles.js`, the Healer's 180 permille) only fires on a monster queued with no free tile beside the tank, which is rare. Bow and Healer take the SAME count on every ground, so their hits are area spells and shooters' opening shots, not choices. The farthest-hero rule (`shooters.js aimOf`) picks whoever stands back at the pull, which is a seat accident, not a decision. Today nobody's play changes who gets hit. The tank's job is a button that is always pressed, and a DPS or Healer has no reason to hold back.

### 27.2 The rules (five)

1. **Each monster keeps a threat table**, one number per hero that has done anything to it or its pack. A monster attacks the hero at the top of its table.
2. **Threat comes from what you do.** Damage dealt to the monster adds threat equal to the damage times the ability's threat weight. A heal adds threat to every monster engaged with the party, split across them, equal to the HP restored times the heal's weight. A buff or shield on an ally counts like a heal of its shield size.
3. **A monster switches only when a new hero passes the current one by 10% (in melee range) or 30% (from range).** This is the classic overtake margin. It stops ping-pong and gives a lead to whoever is close.
4. **Challenge sets the tank to the top plus 10% and forces the monster on him for 3 s.** Hold Fast keeps its rule (the lock stays while it runs) but it no longer needs to be an always-on button, because the tank's own hits carry a high weight.
5. **Threat fades.** Every table loses 2% a second of its top value from heroes the monster cannot reach, and a hero who dies or leaves is wiped from it. A fresh pack starts empty, so the first hit at a pull matters.

### 27.3 What it replaces (not layered on top)

- **Gone:** the peel dice (`peel` permille on every role), "a monster keeps its target until that target falls" (TG-05/06), the leader-pull default, and the shooter's farthest-hero aim (`shooters.js aimOf`). A shooter reads the same table as everyone else. It still stands back and shoots, but now at whoever it hates.
- **Kept:** the Target setting (who a HERO hits), surround slots, a shooter standing off, leashes, Hold Fast's lock, the one-holder-a-lap rule for two tanks (the leader's pick gets the tank weight, the second tank a reduced one).
- **The opening:** the puller gets a small flat threat on every monster in the pack (one basic hit's worth), so a pack still walks to whoever pulled. The tank pulls, so the tank starts on top.

### 27.4 Threat by ability family (weights are data, `src/data/abilities.js` gains a `threat` permille, default 1000)

| Family | Weight | Why |
|---|---|---|
| Basic attack, any role | 1000 | the baseline |
| Tank attacks (shield bash, taunting hits) | 3000 to 4000 | the tank holds by fighting, not by a timer |
| Big hits and burst spells (a DPS's top cooldowns) | 1500 to 2500 | the "powerful but loud" lever Tyler asked for |
| Damage over time, area spells | 600 to 800 a target | spreads thin, a safe opener |
| Heals | 500 of HP restored, split across engaged monsters | a big heal in a big pull is loud |
| Overheal | 0 | no threat for wasted healing |
| Shields and buffs on allies | 500 of the shield | same as a heal |
| Challenge | sets top + 10%, 3 s forced | the save button |
| Shed skills (Fade, a feign, Careful stance) | removes 30% to 50% of your threat | a DPS or Healer's out |
| Stances: Bold | x1.25 on everything you make | Bold already means risk |
| Stances: Careful | x0.75 | the safe stance is also quieter |

### 27.5 What each role decides

- **Tank.** When to spend Challenge (it is now a save, on a cooldown that matters), which monster to hit first in a mixed pack, whether to hold a second pack or let it run to the Healer. A bar rule like "Challenge when a monster is off me" still works, so the idle default stays safe.
- **Healer.** Big heal now or small heals often. Healing a tank who is about to die is loud. A healer who overheals is wasting mana, not threat. Their shed skill is their emergency.
- **DPS.** Open with the big hit or wait for the tank to build a lead. Spend the burst at the end of a pull when the monster is nearly dead. Bold for speed, Careful for safety. This is a real choice every hero makes ONCE in their bar rules and keeps (first principle: a rule like "use Big Hit when my threat is under 70% of the tank's" is saved and copied, never repeated by hand).
- **New bar condition:** `self_threat_pct` (my threat as a share of the top on my target), next to `self_hp_pct`. This is the only new rule subject.

### 27.6 The readable meter (one glance, Charcoal & Gold)

- On the hunt, each monster's health bar gets a thin gold line under it naming who it is on (the target hero's small portrait), as it does today.
- The viewed hero gets ONE threat bar on their own frame: their threat on their current target as a share of the top. Charcoal empty, gold filling. It turns the warning token at 90% and the danger token when they hold it. A tank's bar reads the other way (how far ahead they are). Label: "Threat". Nothing else.
- No per-monster table on screen. The Art Director owns the look. This is a hand-off note, not a mock.

### 27.7 Browser closed

The threat table lives on each monster unit in the instance (`PERSISTED.unit`, one compact list of [hero id, threat] pairs, at most the party's size). It is computed inside the one server settle by `src/core/combat-sim.js`, at 100 ms steps, the same path viewed or not. Nothing on the client authors it. The client draws the meter from the envelope's unit state. Integers only, no random draws, so it stays deterministic and the window-cut parity test (TICK-1) still holds.

### 27.8 Talents, Roads and Traits

- **Talents:** a tank branch node "+25% threat from attacks", a Healer node "heals make 20% less threat", a DPS node "your big hits make 15% less threat while you are under 50% of the top". All are `threat` multipliers in data rows, no code per node.
- **Roads:** a guardian Road leans on threat (Challenge cooldown shorter), a striker Road on shedding (a free Fade after a kill).
- **Traits:** gear rolls a small "threat +/- x%" trait, one per piece at most. A tank wants plus, everyone else minus.

### 27.9 Risks

- **The idle default must stay safe.** An unattended party with stock bars must not wipe more than today. Mitigation: the stock tank bar spends Challenge on a monster that leaves him, and the stock DPS bar holds burst until the tank leads by 30%.
- **Cost per hero.** A table per monster adds writes to the settle. Cap it at party size, store integers, and measure with `tests/per-player-cost.mjs` (the baseline only shrinks, so this needs a written raise or a saving elsewhere).
- **Solo hunts.** A party of one has no one to pass. The table still exists and does nothing. Fine.
- **Healers become a target.** That is the point, but Healer deaths in the first 20 levels would be a bad first week. The Sewer and Thicket use low weights (data on the ground row) until Level 15.
- **Boss calls and shooters** that were tuned to hit the back row now hit whoever leads. Their hit numbers were tuned for that and need a re-read.

### 27.10 Balance plan (bands to re-measure, on the current set)

- Party deaths an hour per ground, every tier (the risk band, `risk-table.mjs`).
- Healer and DPS share of swings taken: the target is 70% to 85% on the tank in a played party, 5% to 15% on the Healer. Today it is 89% to 99% and 0.1% to 2.6%.
- Kills an hour and Level XP an hour for parties (`party-advice-table.mjs`): a DPS that waits loses some speed, so read the level-hours band.
- Supply cost an hour (Healers heal more when damage spreads), the sink bands in section 9.
- Settle cost (`per-player-cost.mjs`).
- Dials that own these bands: the threat weights, the overtake margins (10% / 30%), the fade rate, and Challenge's cooldown.

**Not done here.** No engine or client code. The measurement script was a one-off read of the real settle (four grounds, three seeds, 30 minutes each, party of four, events tallied by target). It is not a guard.

## 28. A far ground on Careful stays a poor hour (2026-12-08, designer, lane/fg2-dial)

**How it plays:** a Level 30 who walks into Muster Barrows on Careful lives, but kills about half of what a hero at the Barrows' Level kills, so it earns less there than on its own ground and has no reason to skip ahead.

**Found:** combat-fixes-1207's way round lets melee reach the pull cleanly (correct, it stays). A Level 30 hammer at Muster Barrows on Careful then read 0.56 of an at-Level hero's kills against FG-2's 0.55; the mage read 0.55.

**Ruled:** an under-level hero on a far ground on Careful gets about half an at-Level hero's kills, never more, so FG-2 stays 0.55 and the dial moves. `POWER.underEntrySteps` 13 to 14, band now 10 to 14. Not the way round's slack: that would undo melee's reach at every Level, not only under the floor. Measured on this set (`tests/far-ground.mjs`): Level 30 hammer Careful 0.53, mage 0.49; every other row 0.41 or lower; FG-1 gold at most 0.55 against 0.8.

## 29. Coppercap Warrens pays its band; the bot's 63k was the harness (2026-12-11, designer and reliability, lane/coppercap-tune)

**How it plays:** at 32 your four walks into the Warrens in Glade iron. The first two hours pay a little under the Glade you left, then the steel drops, the four holds deeper and the Warrens pays more than the Glade did. Alone, the list keeps you on the Glade to 44 and reads "Alone from Level 45" for the Warrens.

**The claim read** (the coverage bot, 220 in-game hours, runs 47630710616 and 47651478045): "the Warrens pays 63k Level XP/h, under the Glade's 90k and half its target, so heroes stay on the Glade to 42". Both numbers are lone heroes. The 63k is ONE lone hero's ONE hour at Level 32 (70 kills), where the lone road (22.9, 23.2) sends nobody. The 90k is the lone heroes' Glade, 16 to 42, which is that road.

**The party, from its own samples** (hunted hours between two Levels over the hours table's): the Glade 16 to 32 **0.93**; the Warrens 32 to 38 **0.95** (the healer 0.88), so the Warrens paced the four faster than the Glade. Then 38 to 40 at **0.51**, in-game 174 to 212 h, where 94 of its Warrens hunts ended `server` and it restarted hunts three times as often. That is the harness. `world.wait` moves the hunt rows and never the server's day, so every store buy of the run lands on one day key. The given bar's healer buys 511 to 577 drinks a hunted hour (measured on the engine at the Glade and the Warrens), so the store's 43,201 a day falls due at 75 to 85 hunted hours of full drinking. This healer stood at 92 when the pace broke. Past the cap each settle is refused `too_many_buys` (`why: day`) and the sixth forfeits the seat: 22.8 replayed exactly that on another script. The bot kept no forfeit code then, so this is the mechanism and the timing, not a read code. In real time a hero cannot reach the cap.

**MEASURED on the real engine** (`held-four.mjs`, Steady, Level held, 2 seeds x 2 h a cell; Level XP a head an hour over the hours table):

| Company | Level | The Glade, outgrown (opens at 110) | The Warrens from its floor (25) | The Warrens from its own hold |
|---|---|---|---|---|
| Reference four (hammer, bow, mage, healer; MID, played bar) | 32 | 1.05 | 1.00 | 1.09 |
| | 36 | 1.03 | 0.95 | 1.03 |
| | 41 | 0.94 | 0.93 | 0.97 |
| | 45 | | | 0.94 |
| Starter four (shield, bow, mage, healer; given bar), arriving in iron | 32 | 0.71 | 0.55 | 0.64 |
| | 36 | 0.77 | 0.70 | 0.76 |
| | 40 | 0.73 | 0.65 | 0.72 |
| The same four in steel (the Warrens' own drop) | 32 | 0.86 | 0.75 | |
| | 36 | | 0.78 | 0.87 |
| | 40 | 0.80 | 0.79 | 0.86 |
| | 45 | | | 0.82 (holds the top, 150) |

The starter four in its own tier on the neighbours: the Glade 0.81, 0.82, 0.79 at 20, 24, 28; Hask's Ford 0.84 at 46 from its floor and 0.91 at 50 from its hold. The Warrens' 0.75 to 0.87 sits between them.

**Ruled: in band, no dial moves.** Every Coppercap number reads what its definition says. The reference four holds 79 to 83 at 32 to 41 (`refStep` 80) and kills 121 to 124 a head an hour (the default 120 it pays by). C7's 0.8 to 1.2 holds at 0.93 to 1.09. A Warrens dial set to beat the outgrown Glade's first two hours would pay a company in steel past 1.0 of the table from its hold and move C7, gold and the Ford's handover with it. No migration, no catalogue, no edge.

**The residue, and whose it is.** A company arriving at 32 to 41 earns 2 to 22% less in its first two hours in the Warrens than on the Glade it has outgrown (the steepest step of 22.8's played career, back over it by the third hour). The cause is the Glade's top, not the Warrens. A four that holds the Glade's top is paid its 70-step gap less 2 steps a Level over 23 (`PAY.levelSteps`), so 1.44x a kill at 32 and 1.27x at 40, and the Glade fades only 35 Levels past its reference (F-1, 22.7). The road sends the four on regardless: the Warrens' first two hours are 0.78 to 0.99 of the Glade's, over `NEXT_BAND_PM` 0.75, and the bot's own party went at 32. The Glade's row is on lane/d-tower-dials (the Glade re-read). The dial is the Glade's `topStep` or `PAY.levelSteps`, read across every band.

**RULED KEPT, no dial (game designer, lane/d-tower-dials, 2026-12-11; PRIORITY_BOARD 2026-12-11 item 7).** The residue is every handover's first climb, not the Glade's row. A company holding the old ground's top is paid its top gap less 2 steps a Level, and the new ground's first hunt opens at its floor, under its reference (3.1). Per kill at the next ground's entry Level: the Glade to the Warrens 1.44x against 0.77x, the Warrens to Hask's Ford 1.54x against 0.75x, the Ford to Muster Barrows 1.46x against 0.57x, Krell's Hold to Carter's Rest 1.56x against 0.57x. The Glade's 70-step top gap is the band rule's measured output and mid-pack (the first grounds 50 to 75). Its `topStep` cut to 110 would take 13% off every company's kill at the Glade's top to shorten a two-hour climb, a hand number on one ground for a shape every ground shares; `PAY.levelSteps` 3 is F-1b's measured C7 red (0.77 to 0.80 on five grounds). Read again, as one rule for every ground (the arrival start or the fade), if a handover's dip outlasts the first hunt there.

**The harness, fixed** (`tools/qa/coverage/journal.mjs` stopWhy, run.mjs; selftest C6). The party's CI job (run 47651478045) hit GitHub's 340-minute limit and left NO report: from in-game 173.4 h every 45-minute wait cost 595 s of wall, `settleUp`'s 400 fires spent on an open hunt it could not settle. The healthy run played the same 220 h in 6,811 s (24 to 41 s an in-game hour, rising with Level). A run now ends itself with its report: a stuck world (exit 2), a hunt forfeited on the store's day cap (the one server day spent, exit 0), or `--wall-min` (exit 0). A `server` end is quoted with its ledger code, so the report names what forfeited it. The workflow lives on `claude/project-thread-77n3p5`, not in smoke.yml, so CI-SHAPE does not read it. Its party job, sized from the measure: `timeout-minutes` 240 (the healthy 116 minutes of play and boot, doubled), `--wall-min 225`, and the 220 h again in place of its 120.

**Not done here:** a bot that crosses the server's day. A day skip per step settles every 90 s of server time where a wait settles once a step, about ten times the settles. A day turn (the clock on a day, every waiting stamp with it) belongs to `tools/qa/local-world.mjs`.

## 30. A newcomer's first ten Levels, and what the coverage bot read wrong (2026-12-11, designer, lane/newcomer-pace)

**How it plays:** a new four leaves the Cellar at 5 in about ten minutes, walks the Sewer to 8 and Wickstead to 10, and meets Level 10 a little after two hunted hours, the end of a first evening. From there every Level takes what the table says.

**The claims read** (the coverage bot's run 48822780971, build 511491bf; eleven heroes, about 115 hunted hours each): (a) Level 10 at 3.5 h for the four and 2.9 to 4.9 h alone, against 2.3; Level 25 at 34 to 58 h against 34.4; (b) lone heroes stay on the Glade to 42 with one hour in the Warrens, the four moves on at 32; (c) every hero banks 500k to 918k with 9 of 109 sinks bought; (d) the Shrine, Trophy Room, Forge and Kitchen refused `offer_unsupported`, the Cellar's second rung `rung_skipped` six times.

**(a) Level 10: the game's, and `LEVEL_HOURS.firstS` owns it.** MEASURED on the real engine (the four-life sim: the lead alone in the Cellar, the recruits at its Level, each chunk where `recommendedHunt` sends them, start kit and start bar, Steady): the newcomer four met Level 5 at 0.32 h, 10 at 3.62 h, 25 at 46.7 h, the bot's own shape. Its kills a head an hour against each ground's reference: the Sewer 69 at 6 (reference 120), the Thicket 93 (125), Wickstead 86 at 9 (140), so it plays Levels 5 to 9 at 0.53 to 0.65 of the table while the reference four in played kit kills 106 to 141 and reads 0.99 to 1.16. The newcomer is under the pay's floor (`PAY.refKillsHead` 120, the server's `hr_danger_level_xp_max`), so no ground row can pay it up, and the table at Levels 1 to 9 is only ever played by newcomers. **Set: `firstS` 36 -> 20** (the seconds Level 1 takes; it moves only the ramp's Levels 1 to 9, Level 10 on is the formula's and unchanged, and a kill's coin never read it). On 20 the same four meets Level 5 at **0.17 h** and Level 10 at **2.33 h** (2.31 on a second seed), inside 2.3 h ±10%; Level 25 at **45.4 h** (was 46.7; see below). The table itself now reads Level 10 at 1.46 h, the reference four's, which nobody plays that fast. Alone (`tests/early-pace.mjs`) Level 5 at 0.17 h (band 0.15 to 0.35), Level 10 at 3.58 h; the tank's tier path (`tests/start-kit-pace.mjs`, LEVEL_PACE.newPlayer 5 to 7) 6.07 h. The server twins are forward files: `1209` (danger), `1210` (the combat skills' rows only; 1069's bodies are pinned, never restated, as its Inner Flame precondition is false since the flame retired) and `1211` (level costs); Security list S-100.

**What the dial pushed, set in the same pass.** A Level 5 hero on the Thicket now levels faster through its floor hour, so it kills a little faster there: the Graypelt Cloak read 9.76 h a hero against the Rare band's 10 to 20 (10.14 before). Set: its `everyHours` 30 -> 32 (`src/data/monsters.js`, its chance derived by `tools/gen-drop-hours.mjs`), 10.41 h. The fresh-hero check of `tests/hunt-core/drop-tables.mjs` judged one seed, and that seed now realized no Apprentice Robe of an expected 5.5 (the other fresh seeds 4, 8 and 7): a slot one hunt misses is now played again on every fresh seed and must be held on each, as the Trophy band is judged, with a new mutant (the robe at a tenth) caught.

**(a) Level 25: found, not set here.** From 16 the four plays 0.73 of the table in the start kit and given bar (the Glade 0.79 to 0.82 for the starter four in its own tier, section 29). The dial is its gear step, the bronze weapons 22.9 names with no source yet, not the hours table (the reference four reads 0.93 to 1.09 on every ground from 16). A lone dual-axes or club hero reads Level 25 at 34 to 37 h, on the table.

**(b) The lone hero on the Glade to 44: KEPT, no dial.** It is the lone road (23.2: the Warrens is a party's ground, "Alone from Level 45"), and alone the Glade paid 89,309 Level XP an hour, 0.88 of the contract, the pace on the table. What the bot shows beside it is C-7 inverted: the lone hero out-earns the four's head on the Glade (89k against 54k). That is the four's slowness of (a) Level 25, not the lone hero's speed, and closes with the four's gear step.

**(c) The idle purse: the bot's.** The game's half is guarded green: EL-WEEK and EL-STAGE (`tests/econ-levers.mjs`, exit 0) hold that a company buying the House, the dummy, the bag and a block card as they open never sits on idle gold from Level 10 to 40, and Back in town and the Shop's goal row (`src/shell/next-buy.js`, 26.5 SG-1) name each of them. From set/v0.3.9 the Shop's armory is the first of them: the plain iron weapon of each way, worn from Level 10, at 21,000 gp (Security list S-98; `src/shell/next-buy.js` names it from Level 7 and saves for it). The four's purse at Level 10 in the sim above is 26,000 to 40,000 a hero, so it is in reach at the Level it opens, and no new sink was added. The bot bought gear and two deeds and nothing gold alone buys: it had no rule for the bag's rungs, the house dummy or the blocks, and its House rungs waited on logs and wheat it never kept. **Fixed in the bot:** the build rule buys the shelf's gold-alone rungs (the bag's next rung, the dummy's next skill), the cheaper first, a hunting day's spend kept back (`tools/qa/coverage/brain.mjs`, `view.mjs`, `hands.mjs`, `run.mjs`), and the buy rule buys the armory's weapon of the hero's own way once it beats the worn one at its Level (the weapon slot is never bare, so the empty-slot test alone never would). The blocks stay off: a bought block adds hunting hours a day, which every pace reading of the bot is counted in.

**(d) The refusals: the bot's, and the server is right.** The four rooms are held whole (`HELD_HOME_ROOMS`: their rungs sell nothing a reader reads), so the server refuses them by design and the House lists them nowhere; `rung_skipped` is the server refusing the Cellar's second rung over an unbought first. **Fixed in the bot:** the map no longer counts a held room as a sink (79 sinks, not 109) and the build rule climbs a ladder a rung at a time (selftest C7, each check with a planted twin; four mutants of the map and the rule caught).

**Not done here:** a bot that buys the hunting blocks, and a bot run on these rows (the next coverage job reads both the pace and the purse again).

## 31. A party pays each head more than alone, and Bold more than Steady (2026-12-11, designer, lane/party-pay)

**How it plays:** two of your heroes hunting together each level faster than either would alone on the ground built for them, and a four faster still. On Bold the party pushes deeper and earns more while you watch; its tank no longer dies in the middle of a pull every two hours.

**The claim read** (the Early Access fit bar's top fail): the coverage bot read a party's head at 54k Level XP an hour on the Glade against 89k alone, and the same on the Thicket and Wickstead; and Bold paid a party less than Steady. The bot's lone heroes were Levels 16 to 42 (29: a Level mix), so this read holds the Level: the same Level, kit and ground, from Depth 1. Section 30 (b) reads most of the bot's gap as the four's gear step at Level 25; held equal, the gap that is left is the split's: the four's head 1.10 of a hero alone (C-6 asks 1.2), the pair's 0.91.

**MEASURED on the real engine** (set/v0.3.9 82969ec, `held-four.mjs`, the given bar (start kit's bar, no talents), MID kit, Level held, 4 seeds x 2 h from Depth 1). Level XP a head an hour over the mean of the seven ways alone, before -> after:

| Ground, Level (alone) | Pair (tank, healer) | Starter four, Steady | Starter four, Bold | Mixed four, Steady | Mixed four, Bold |
|---|---|---|---|---|---|
| Thicket 10 (41.1k) | 1.02 -> 1.17 | 1.24 -> 1.42 | 1.23 -> 1.42 | 1.27 -> 1.46 | 1.32 -> 1.55 |
| Wickstead 12 (41.2k) | 0.97 -> 1.11 | 1.10 -> 1.27 | 1.09 -> 1.29 | 1.12 -> 1.29 | 1.07 -> 1.39 |
| the Glade 20 (44.7k) | 0.91 -> 1.04 | 1.10 -> 1.26 | 1.00 -> 1.32 | 0.88 -> 1.01 | 1.15 -> 1.45 |
| the Glade 26 (50.5k) | 0.90 -> 1.03 | 1.09 -> 1.26 | 1.02 -> 1.32 | 0.87 -> 1.00 | 1.05 -> 1.43 |
| the Sewer 8 (26.4k) | 1.05 -> 1.21 | 1.38 -> 1.59 | 1.21 -> 1.63 | 1.42 -> 1.63 | 1.47 -> 1.83 |
| the Warrens 36 (59.5k) | 1.24 -> 1.43 | 1.44 -> 1.66 | 1.37 -> 1.76 | 1.62 -> 1.87 | 1.90 -> 2.22 |

Bold's deaths in the two fours, a party-day: 4.0 -> 0.5 on the given bar, 1.4 -> 0.25 on a played bar (the same cells). The pair holds every ground's top on both stances, so Bold pays it what Steady does.

**What owned it.** (1) THE SHARE SPLIT. A kill pays each living hero its own Level's share / the heroes (04 section 5), and a formula pull is the heroes x `encounterPerHero` of monsters at one health, so kills a head do not fall with the party's size (the Glade 20: the starter four 92 a head an hour, the pair 69, a hero alone 63 to 86). The party's edge was to be depth (04 section 7), but the first-week grounds' tops (130 to 170) hold every lone hero and the pair, and the four on the given bar holds under them (the Glade 20: 94 against 130, each kill paid 0.78 of a lone hero's), so the four's head read 1.10 of a hero alone and the pair's, whose tank and healer kill least, 0.91. (2) THE KILL RATE AGAINST THE GROUND'S HP is sized per hero and stays so: a pull grown past its heroes makes a party slower a head, and the formula grounds are cut on it. (3) THE STANCE. No pay multiplier (27 section 4 stands). Bold lost because it never broke a pull off: the front died mid-pull at any depth, 4.0 times a party-day; fall lines of 150 and 200 moved none of it.

**A walking boss pays by its Health (Tyler, 2026-12-22, systems audit item 15).** On the four open grounds where a boss walks among the pack (the Sewer 7.1, the Warrens 8.4, Charwood 7.4, the Muster 7.6 times the share) its kill pays its Health over the ground's average, and every other kill there 0.85 to 0.90, so an hour pays what it paid: 0.98 to 1.01 over 24 hunts of 90 minutes at entry, reference and top Level. Levers: `bossXpPm`, `restXpPm` (`src/data/danger.js`).

**Ruled.** PR-1 a party pays each head at least a hero alone on the ground built for it, a four 1.2 to 1.6 the same heroes alone (C-6). Lever: `PAY.partyPay` 1.15, 04 section 7's reserve lever, Level XP only (coin keeps its depth edge, `coinBelow`), two or more living heroes at the kill, the Tower untouched. PR-2 Bold earns more a head than Steady in a party wherever Steady does not already hold the top. Lever: `RISKS.bold.lastPm` 70: Bold fights a pull on past its fall line and breaks off only when a hero is under 7% HP, the holding tank read on its own HP (its 4.9% line lost the starter four's tank: 0.96 and 0.98 of Steady). PR-3 Bold still kills (one blow past 7%): 0.5 a party-day on the given bar, inside C-4; 0.25 on the played bar, under C-4's 0.3 by less than one death in the 80 party-hours read. Both levers are data; the server's XP bound a kill (a hero alone at the gap ceiling) holds while `partyPay` is under 2 (`gen-danger` refuses past it). Measured last line 50 and 60 moved nothing; 80 left Bold under Steady in two cells.

**Bands it moved, and the dial set in the same pass.** Ground advice (`tests/ground-advice.mjs`): the four and the pair were told 0.76 to 0.85 of what they played, 10 arms red; `src/data/ground-pay.js` four and pair Level XP x 1.15 (the split pays it on the same kills at the same depth), green, `1212-party-pay-ground-pay.generated.sql` its forward file. `tests/party-pay.mjs` PP-2 (alone / the four's head, keep 0.4 to 1.0): 0.41 to 0.75, green; C-7's printed 0.5 to 0.8 is missed by the Sewer 0.41, the Warrens 0.42 and Muster 0.45, three party grounds the lone road sends nobody to at those Levels. C7 (`tests/level-curve.mjs`, a Steady mixed four on the hours table +-20%): x1.15 put Hask's Ford at 1.28 and 1.23 (Levels 45, 55) and the Flooded Wing at 1.29 (Level 160), the four holding 600 to 615 and 472 and killing 138 and 146 a head an hour against `refKillsHead` 135 and 121. The dial is the ground's `refKillsHead` (the kills a head its hour is cut over): Hask's Ford 146, with `coinPm` 6600 -> 7137 so `rowsKeptOf` leaves its coin hour where it was (the danger catalogue byte-identical; its scale drops and its Trait piece row, `1213-party-pay-trait-pieces-catalogue.generated.sql` the forward file after 1198, come 7.5% less often an hour, and its `ground-pay` Level XP rows x 135/146), the Flooded Wing 133. After: green, 0.88 to 1.18 on 32 cells (Hask's 1.18 and 1.14, the Flooded Wing 1.17 and 0.88).

**Not moved, and whose.** The mixed four (hammer, bow, mage, healer) on Steady on the given bar holds 13 to 68 on the Glade, its hammer falling back at 25% with no tank's Challenge, and reads 1.00 of a hero alone. It is the start bar's and the Glade's front (lane/newcomer-pace owns the Glade's pacing), not the split's. The deep grounds' Bold deaths (Hask's Ford, Muster, the Bone Wing, 29-tuning-pass section 7.2) were not re-read with the last line: owed to the next stance read (V2).

## 32. Two reds on set/v0.3.9, and the starter four's weapon step (2026-12-11, designer, lane/lone-gear-bands)

**How it plays:** nothing a player sees moves. A Rare's notice in chat still names its Trait and rank, and the starter four's first real weapon is the Shop's iron one at Level 10.

- **LR-2 (`tests/lone-ranged.mjs`): the test's, not the game's.** Bisected over the set's merges: green on b06e324dba, red from d989991991 (`LEVEL_HOURS.firstS` 36 -> 20, section 30). The held Level 10 mage now grows inside a 10-minute settle, so its two cuts read 0.254 and 0.260 of pay; played carried, the two cuts agree digit for digit. The hold restarts each settle at the cell's Level and skills, so it is not a path (`tests/hunt-core/fixtures/play-ground.mjs`). LR-2 now reads carried cells and LR-1 stays held. No dial: no band left its range.
- **GS-6 (`tests/gear-steps.mjs`): the drop notice's, not a band.** From fea2551b17 (lane/drop-notice-phone), `src/social/chat-lines.js` imported `gear-steps.js` and a Shop text comment named a Trait. The chat line now names a Trait through `src/render/source-names.js` `traitName`, the one door. The guard is unchanged.
- **The bronze weapon gap (22.9): closed by the armory, not fixed here.** It moves neither red. Bronze weapons are item Level 0, no step over Practice, so the four's weapon step is the Shop's iron weapon of its way at Level 10 (21,000 gp, S-98, PRIORITY_BOARD 2026-12-11 "What gold buys"). The 22.9 spec, seven named weapons as Wickstead and Sewer drops, is retired: the armory replaces it, and those names are Tower weapons now. Still open, for the drop lane: Iron Hatchets and the Oak Wand are Rare reveals at the Glade, so a dual-axes or wand hero waits for the Glade. Whether the armory lifts the starter four's 0.73 of the table from Level 16 (section 30 (a)) is the next pace read, not measured here.

## 33. Every kill's drops fit the hero who finds them (2026-12-11, backend-architect with the designer's ruling, lane/loot-way; S-104)

**How it plays:** a mage finds cloth, wands and codices, a tank plate, swords and shields, a ranger leather and bows. A piece the hero cannot wear never lands in its bag. Each piece of its own way drops as often as it always did, so a new hero still fills its set in its first few hours. The plate and leather a mage used to sell are gone, and with them about a tenth of a first-week hour's gold.

**The claim read** (Early Access fit bar): under personal loot every roller rolled every row of the kill, and each ground drops each armor slot in three weights, so two of every three armor pieces and most weapons a hero found were another way's. MEASURED on the base (`tests/personal-loot-play.mjs` PLP-7, red there on both doors): the starter four in their start kits on the Thicket at Level 5, one hour: the mage's six pieces were two Bronze Helms, two Bronze Boots, Leather Pants and Leather Boots, the tank's two a Leather Body and a club, the healer's three of four another way's. A lone mage on the Sewer: three of four.

**Ruled.**
- **LW-1 Filter, never re-weight.** A row of another way lands nothing for this hero. A piece is cut to land about once an hour for a hero (`BAND_TARGETS.scarce`, Tyler 2026-10-23) and a new hero's set within `GEAR_HOURS` 6. Moving the refused chance onto the hero's own rows would pay each of its pieces about three times as fast (three weights a slot) and fill its set in about two hours. Filtered, its pace on every piece of its way is exactly as cut.
- **LW-2 A party member of another way** gets nothing of that row, and the row passes to no other seat. Each hero still rolls its own share (1 / the rollers) of every row its way wears, so its pace on its own pieces is the same in any party as alone. Handing the refused shares to the seat they fit would pay a mixed four's one plate wearer four times its lone pace, the flood personal loot exists to stop (21 section 4.1).
- **LW-3 The way** is the sure prize's (S-97, `src/core/prize-fit.js`): the worn weapon's discipline, a shield worn, the armor weight worn most over helmet, body, legs and boots (the heavier on a tie, none worn its role's). Gloves and belts follow their weight, a codex its discipline. A cape, a ring, a material and any row that is not gear land for everyone. A hero with no weapon has no way and lands every row.
- **LW-4 The Level never filters an everyday row.** Every piece a ground drops is worn inside that ground's band (`tests/hunt-core/drop-tables.mjs` loot-structure), so one above the hero's Level is the next piece it grows into on the ground it is hunting. The sure prize asks the Level because it is one piece, once.
- **LW-5 One die a row.** A refused row draws its die like any other and lands nothing. Every roller's loot stream draws what it always drew, so what it finds on its own rows never depends on what else it wears, an armor change mid-hunt moves no later draw, and the watched and the closed hunt land the same pieces.
- **LW-6 Unfiltered, and why:** the dealt guarantees (no gear row is one, PLP-6 holds the premise on the catalogue), the hall's everyday prize (its own ruling, `src/data/grounds/krells_hold/pack.js`: a boss piece is a trade good, and a slice table filtered would shrink the day's odds), and the party roll an instance frozen dark still rolls (retired by 1140). With the Trait piece's base (8.6.1, the worn kind) and the sure prize (S-97), every gear source a hunt pays now reads the hero's way.

**What it costs, MEASURED** (each way in its own full set at the floor, personal loot on, 2 seeds x 3 h; coin plus every item at the vendor's bid, a head an hour, base -> this lane). Coin does not move. The gear a head sells falls to 22-45% of what it was:

| Ground (floor) | Reference four | Tank alone | Ranger alone | Mage alone |
|---|---|---|---|---|
| the Thicket (5) | 1,451 -> 1,229 (-15%) | 2,720 -> 2,355 (-13%) | 3,918 -> 3,242 (-17%) | 2,920 -> 2,526 (-13%) |
| the Sewer (5) | 2,845 -> 2,565 (-10%) | 3,284 -> 3,001 (-9%) | 4,432 -> 3,952 (-11%) | 3,234 -> 2,899 (-10%) |
| Wickstead (8) | 1,503 -> 1,323 (-12%) | 3,112 -> 2,855 (-8%) | 3,983 -> 3,564 (-11%) | 3,213 -> 2,887 (-10%) |
| the Glade (16) | 3,253 -> 2,909 (-11%) | 4,956 -> 4,480 (-10%) | 7,357 -> 6,515 (-11%) | 6,158 -> 5,305 (-14%) |

**Bands.** gear-pace, rare-pace and trophy-pace hold by construction (the same die at the same chance for a hero of the piece's way). gear-faucet and total-value are ceilings and a hero's gear sale falls under them. No guard reads the gold this moves: every balance harness but `personal-loot-play` and `no-flood` plays the party roll, which is unfiltered. The dial is the coin re-cut 22.8 left owed (EL-PAY, each ground's `coinPm`): its reference four read the Thicket 1.12, the Sewer 1.10 and Wickstead 1.12 of the wage, over Steady's 0.95 to 1.05, and the Glade 0.91, under it. This lane's 10-15% off the four's hour moves the first three toward the band and the Glade further under it. The re-cut must read its hour on personal loot with the way, not the party roll. Not set here: it moves the first week's gold and the danger catalogue (a migration and a Security row).

**Open, for the client lane:** the ground page's gear line (`src/shell/hunt-ground-facts.js` scarceSetOf) prints the chance a kill drops any piece of the tier, every way's rows counted. For the viewed hero it should count only its way's (it is handed the worn weight alone today), or a mage reads about three times the odds it rolls.

## 34. The coin re-cut on the hour a player is paid (2026-12-12, designer, lane/pay-bands-v039; EL-PAY, owed by 22.8 and 33; S-105)

**How it plays:** a four hunting its ground at that ground's reference Level earns about one hour of wage a head on every open ground, now that each hero's drops are its own way's. Muster Barrows, the Slake, Pyre Field and Krell's Hold paid a tenth to a fifth under it; they now pay it.

**The read.** 22.8 left the coin rows owed (the Thicket 1.12 of the wage, the Glade 0.91) and 33 took 1 to 10% off a head's hour with the way. The re-cut reads the hour on personal loot with the way, never the party roll: `tools/balance-sim/cell.mjs` and `held-four.mjs` now pass a cell's `personalLoot` to the settle. The reference company (hammer, bow, mage, healer), MID kit (its own tier on a one-tier ground), Steady, from its held start, the Level held at the ground's reference Level, 4 seeds x 3 h; coin and loot at the store's price a head over wage(refLevel):

| Ground (Level) | Party roll | Personal, the way | coinPm | After (personal, the way) |
|---|---|---|---|---|
| Muster Barrows (60) | 0.875 | 0.788 | 7,700 -> **9,900** | 0.998 |
| Hask's Ford (45) | 1.081 | 1.015 | 7,137 | 1.015 |
| the Thicket (10) | 0.955 | 0.945 | 38,800 -> **41,100** | 1.000 |
| Wickstead (13) | 0.987 | 0.976 | 18,300 | 0.976 |
| the Sewer (12) | 1.004 | 0.980 | 7,500 | 0.980 |
| the Mill Cellar (3) | 0.943 | 0.941 | 113,000 -> **120,000** | 0.998 |
| the Glade (23) | 1.033 | 1.013 | 7,900 | 1.013 |
| the Warrens (41) | 1.009 | 0.947 | 3,900 -> **4,100** | 0.993 |
| the Slake (57) | 0.905 | 0.881 | 4,900 -> **5,600** | 1.003 |
| Pyre Field (80) | 0.946 | 0.906 | 2,900 -> **3,200** | 0.988 |
| Krell's Hold (97) | 0.925 | 0.872 | 3,100 -> **3,600** | 1.004 |

Steady's band is 0.95 to 1.05 (EL-PAY): every open ground now reads 0.976 to 1.015; the four already inside it were not moved. Muster's four holds 588 against its reference 610 (C7's cells read 590), so its coin pays the 1.2% a step under the reference (`coinBelow`); that, not the way, is most of its 0.79. The staged grounds (the Catacombs, the Morrow Hills) are cut when they open.

**Bands it moved, set in the same pass.** The danger catalogue's coin ceiling a kill follows each coinPm (`1217-pay-bands-coin-danger-catalogue.generated.sql`). The printed advice (`src/data/ground-pay.js`): each re-cut ground's gold and net, both openings and both tables, x (1 + (new/old - 1) x its measured coin share of the party-roll hour), `1218-pay-bands-coin-ground-pay.generated.sql`; `tests/ground-advice.mjs` was red on Muster's new four (told 0.81 of the gold it played) and the Thicket's returning four (0.83), green after. `tests/econ-levers.mjs` green before and after (EL-PAY reads its kept Muster reading; EL-SINK, EL-WEEK, EL-FIRST and EL-STAGE read the advice's gold). Level XP is untouched, so `level-curve` C7 and its step-0 proof (Muster 0.76 and 0.79 against the 0.8 floor) do not move.

**Not here.** PP-2's solo floor (alone 0.41 to 0.45 of the four's head on the Sewer, the Warrens and Muster): dropped by the owner's ruling that retires the lone-versus-party split (PP-1, PP-2 and GA-LONE go to another lane; PP-3 stays). No dial moved for it.

## 35. The depth reading is the given four's: each band's middle and top re-cut on a four with a shield (2026-12-15, designer, lane/v0313-depth; C-10)

**Found (v0.3.12 playthrough):** both grounds played, Wickstead live and Hask's Ford on a local copy at Level 40, reached Depth 20 of 20 on Steady in the first sitting. C-10 asks a good four to reach a ground's top in 1 to 3 days of play at its top Level. The climb is what raises the Rare odds (x1 to x3), opens Trait rank III and says a ground is outgrown (3.2), so a top reached in the first hour leaves nothing to climb for.

**Measured on v0.3.12** (`v1-climb.mjs` free of the top, Steady, 4 seeds x 12 h held from hour 4; the start bar's first hours by `held-four.mjs`, 4 seeds x 3 h from the floor):
- **It reproduces with the four the game hands out.** Every account hunts as a four with a shield (`src/data/recruits.js` fills a shield, a healer and a bow round any first hero). On the start bar at Level 40 in MID kit, on Hask's Ford, both fours it makes (tank, bow, hammer, healer and tank, bow, mage, healer) reached Depth 20 in 0.8 to 1.6 h, 8 of 8 seeds, no death. At Wickstead's entry (Level 10) they held Depth 10 to 15 and touched 17 to 20 within 3 h.
- **At its reference Level in MID kit the depth four read Depth 14 to 20 on nine of the ten open grounds a four hunts**: the Ford 20, the Warrens 19, the Thicket, the Slake and the Pyre Field 18, Wickstead, the Glade and Krell's Hold 17, Muster 14 (the Sewer is the exception below).
- **The cause is the company the ruler was cut on**, not the climb's speed or the Levels. Every band's middle and top were cut on the mixed four (hammer, bow, mage, healer), which no account fields, and the depth four holds 20 to 65 steps deeper at the same Level and kit (the Ford at 46: 608.6 against 669.4; Wickstead at 13: 82 against 126.3). On the Ford the depth four held 668.8 at Level 40 and 668.3 at 46.

**Ruled: one dial, the four a band's middle and top are measured on.** `src/data/danger.js` `DEPTH_FOUR` is tank, bow, mage, healer, the deeper of the two fours the recruits make. A band's middle (`refHeld`) is that four's MID hold at the refLevel, and its top (`topStep`) its BIS hold at the top Level, held to refStep + gapMax as before. The floor (where a first hunt opens) and the pay anchors (`refStep`, `refKillsHead`, `coinPm`, C7's hours table) stay on the mixed four; the floor's margin stays one depth of the mixed four's own band (its BIS cell), so no opening step moves. A top never falls: on the Sewer the depth four tops out at 92, falling back 94 to 109 times an hour against the mixed four's 20, so its top stays 135 by hand. The Mill Cellar is the first hero's alone (its band ends under `RECRUITS.atLevel`) and keeps its cut. `tools/new-ground.mjs` plays the depth four's two cells (`held`, MID at the refLevel; `deep`, BIS at the top Level) beside the mixed four's three for every ground it cuts.

| Ground | Middle (`refHeld`) | Top (`topStep`) | Floor | Depth four held, MID / BIS | Its MID reads |
|---|---|---|---|---|---|
| Muster Barrows | 605 -> **650** | 710 -> **730** (the pay cap) | 520 | 650.2 / 734.0 | 10 |
| Hask's Ford | 610 -> **670** | 660 -> **710** (the pay cap) | 555 | 669.4 / 711.7 | 10 |
| the Thicket | 105 -> **160** | 170 -> **215** | 0 | 159.4 / 216.1 | 10 |
| the Glade | 55 -> **105** | 130 -> **160** | 0 | 107.2 / 158.7 | 10 |
| the Warrens | 75 -> **140** | 150 -> **190** | 25 | 140.8 / 189.0 | 10 |
| the Slake | 100 -> **135** | 145 -> **165** | 45 | 135.6 / 164.3 | 11 |
| the Pyre Field | 50 -> **95** | 110 -> **145** | 0 | 97.2 / 145.1 | 10 |
| Krell's Hold | 40 -> **100** | 130 -> **160** (the pay cap) | 0 | 100.9 / 196.5 | 11 |
| Wickstead | 80 -> **125** | 145 -> **190** | 35 | 126.3 / 191.0 | 8 |
| the Sewer | 65 -> **55** | 135 (by hand) | 0 | 54.7 / 92.3 | 11 |
| the Bone Wing (staged) | 500 -> **530** | 550 -> **585** | 405 | 530.2 / 585.0 | 11 |
| the Flooded Wing (staged) | 470 -> **515** | 495 -> **555** | 385 | 515.6 / 554.1 | 10 |
| Carter's Rest (staged) | 155 -> **205** | 205 -> **250** | 25 | 203.0 / 250.2 | 10 |
| the Ox Road (staged) | 95 -> **120** | 180 -> **205** | 0 | 119.2 / 204.0 | 10 |
| Wyvern Roost (staged) | 105 -> **125** | 195 -> **220** | 0 | 125.9 / 222.0 | 10 |
| Bellstone Cut (staged) | 150 -> **195** | 200 -> **245** | 110 | 193.9 / 246.7 | 10 |
| Hobb's Fell (staged) | 680 -> **715** | 770 (by hand, the depth four 768.7) | 625 | 716.7 / 768.7 | 13 |
| the Saltings (staged) | 85 -> **135** | 175 -> **195** | 45 | 135.9 / 192.8 | 18 |

"Its MID reads" is the depth on the new band; each sits within one depth of its band's share (`tests/bands.mjs` BD-9).

**After, the same start-bar hours on the re-cut bands:** at the Ford's entry (Level 40, MID kit) both fours hold Depth 8 to 10 and touch 10 to 13, never 20 in 3 h (8 of 8 seeds); at Wickstead's entry they hold 5 to 8. In its best kit at the top Level the depth four holds 11 to 15 on the Ford (one seed of four touches 20 at 1.4 h) and 19 to 20 on Wickstead (20 at 0.9 h). Gold a head an hour in MID kit is unchanged (the Ford 14,600 to 15,600 before and after). No death anywhere.

**Bands it moved, set in the same pass.** (1) The pay: a kill's gap ceiling, min(gapMax, top - ref), rises with each top, so a four that holds past the old top is paid for the steps it holds; the most coin one kill pays rises on eight open grounds (`1272-depth-four-danger-catalogue.generated.sql`). The mixed four holds under the old tops, so its pay and `level-curve` C7 do not move. (2) The drops: the Rare odds by depth read x1 where the reference company holds (`drop-rate.js depthRarePm`), so the given four, which read Depth 14 to 20 and found Rares 1.2x to 1.55x as often as the authored hours, now finds them at the hours as written, and rolls Trait rank II at its reference, III only in its best kit (`1273-depth-four-trait-pieces-catalogue.generated.sql`). (3) The fade past a band (C-11): a company that has outgrown a ground also holds to its deeper top, so one Level past the band the starter four back at its hold was told 760 on the Thicket and on Wickstead, over the Glade's 750 and 716 (`tests/ground-advice.mjs` GA-STEP asks 1.10 of it), and a lone hammer 20 Levels past Hask's Ford 1.03 of the hours table (GA-OUT asks under 1). `fadeSteps` re-set so that first Level pays what it paid on v0.3.12: the Thicket 55 -> 75 (639, was 635), Wickstead 36 -> 52 (641, was 644), Hask's Ford none -> 3 from `topLevel` 52 (the hammer 0.90, was 0.86). Two tiers past (27 F-1, `tests/hunt-core/danger.mjs` `level`: Depth 20 pays a hero two gear tiers past its band under the table) the wider gap left seven grounds over it (Muster 1.07, the Glade 1.03, the Warrens 1.09, Krell's Hold 1.10; staged, the Saltings 1.10, the Ox Road 1.04, Wyvern Roost 1.07; v0.3.12 0.82 to 0.89): each fades from its band's top Level, 0.78 to 0.83 after: at 3 a Level, but the Muster at 30 and the Glade at 18, because a ground that fades owes the next ground's step up (GA-STEP: at 3 the four back at its hold one Level past was told 975 on the Muster against the Pyre Field's 903, 730 on the Glade against the Warrens' 750). Inside every band nothing moves. (4) The printed advice (`src/data/ground-pay.js`): Wickstead's four at 20 was told 0.77 of the gold it played (GA-BACK). Re-measured (`ground-pay.mjs`, seeds 0 and 1) on the eight open grounds whose companies stood at their old tops, each shape's rows from the first Level that did, then the rows past each fading band again on its fade; every row under those, every floor and the Muster's rows to 75 stand (`1274-depth-four-ground-pay.generated.sql`); green, and the four of 15 is now told the Thicket (972 against Wickstead's 896; v0.3.12 797 and 848). All three STAGED; the hr-accrue edge bundle carries the same data and the fades, which no SQL row holds. Pre-EA Security: the pay ceiling row, the fades, and the Rare odds and Trait rank row. BD-9's Muster climb is re-measured on the depth four (`depth-budget/muster-c-four`, `muster-cplus-four`, 6 seeds x 10 h: grown 668.9, strong 718.0, Bold 748.4); its arriving four stays the floor's.

**Guards it re-aims (the designer's rulings, each proven red on the old reading).** (1) `tests/lineup-v4.mjs` V4-1: a one-style four is read against the better of the mixed four and the given four (`refOf`; the given four is the tank's mixed lineup V4-3 already counts as fronted). The deeper tops let a four of healers, which never dies and parks at the top, climb with them: it earned 1.00 to 1.02 of the one of each on five grounds (Muster, the Warrens, the Saltings, Carter's Rest, Wyvern Roost) and 0.89 to 0.996 of the given four there (Muster 289,662 against 327,007 Level XP a head an hour; Wyvern Roost 854,534 against 858,398). Two planted cases hold the new reference both ways. (2) `tests/hunt-core/first-week-bands.mjs` glade-harder, outgrown: it asked a lone mage at the Glade's top Level to reach the top in its first hour, which is the finding itself; now a mage ten Levels past the band, back at the reading's middle (105), reaches 160 and stops there (4 seeds of 4, 35 to 51 minutes). At the top Level the same mage reaches it on 3 seeds of 4; from the open step every Level from 31 to 45 stands at 135 after an hour, so the climb's speed, not the hero, is the first hour's limit. (3) `tests/new-ground.mjs` NG-3 reads the floor's margin on the mixed four's band; NG-11 asks every four-hunted pin for its `held` and `deep` cells. (4) `tests/hunt-floor-warning.mjs` G8 pinned QA's four of 15 to Wickstead; the rule it pins (the best paid) is unchanged and names the Thicket now, so the pin and its words follow.

**Found, for others.** (1) The mage seat: in a four with a shield it holds 8 to 40 steps deeper than a hammer (the Ford 669 against 630, the Thicket 159 against 143, the Slake 136 against 118), so four starts in five (tank, bow, hammer, healer) read a depth or more under the middle. A roles question; no dial moves here. (2) The depth four arriving one tier back at the entry reads about Depth 7 on the Ford (634 in LOW kit at Level 40): 3.1a's Depth 4 is the mixed four's, whose floor stands as the safe first-hunt start for any four. (3) Inside a band one gear tier wide, Levels move the hold almost nothing (the Ford's depth four 668.8 at 40, 668.3 at 46): C-2's Level half on those grounds.

## 36. A gold step at Level 15, and the Tower's first clears once an account (2026-12-22, designer; fit bar v0.3.36 C3)

**How it plays:** from Level 15 the Shop sells three rings and two pairs of earrings, one perk each. A hero wears two of the rings and one pair, so a party saves about three hours for twelve pieces and picks which hero and which perk come first. The Tower's first climbs pay a good part of an hour's gold, not an evening's.

**Found.** Three players each said gold stopped mattering from Level 11 to 19. The Shop sold nothing worn between Level 10 and 20, and EL-STAGE missed it, because it counts any open House row as a goal and nobody has bought one since December 19. The Tower was the smaller half: 145,600 gp for a party's Floors 10 to 40, about a sixth of what a four has earned by Level 20.

**Priced from the model** (`first-weeks.mjs hourOf`, the four, Steady, supplies paid; not a played run). Level 10 to 20 takes 14.8 hours.

| Level 10 to 20, a party of four | Before | After |
|---|---|---|
| Hunting, after supplies | 683,000 | 683,000 |
| Tower first clears, Floors 10 to 40 | 145,600 | 36,400 |
| New gear on sale | none | 168,000 (two rings and one pair of earrings a hero) |

**Measured** (the real rows over the Level 10 jewelry, Mosslight Glade, a Level 17 four, 3 h, 40 seeds, on v0.3.37's armor rules): 58,622 to 61,056 XP an hour a head, +4.2% (error 0.7), no death either way. The fighters wore Flint, Sickle and Anvil Studs, the casters Bellows, Sickle and Lantern Drops.

**Ruled.** (1) A landing's first clear pays an account once, every landing, at the same amounts (`1591`). It is paid in the name of the hero whose record lands first, so one hero's card shows it. (2) Five Level 15 pieces at item Level 25, perk tier 2, 14,000 gp each: Flint (Keen), Sickle (Follow-through), Bellows (Surge) Rings, Anvil Studs (Steady), Lantern Drops (Focus). No cloak: the Shop sells no tier cloak, and a Level 15 one would beat the Glade's Level 22 drop. (3) Next buy names the slot and its perks, never one piece, since the pick is the player's. The one-press party outfit does not buy them for the same reason.

**With no Work job fee** (owner, 2026-12-22: four benches, tools at full price; the Work lane's `bfd055a72` merged with this one, `town-benches.mjs`). The fee took about 25,000 gp from a full-day four between Level 10 and 20. Bought tools take about 14,000 back and the first bench is 151,000, so the stretch has less spare gold, not more: 168,000 of jewelry, a bench and the tools come to about 335,000 of the 719,000 earned. Every price here stands. The house discount moves the share of gold spent by at most 0.8 of a point (the four that buys every House row: 98.4% to 97.6% at day 180), and `econ-levers` EL-WORK and EL-STAGE are green with both lanes in. The fee may only go in the release that lights the benches: without them the reference spends 82.3%, under the 85% floor.

**Known.** The plain Level 30 Seam Jasper Band costs 1,500 gp, so a perk ring is a sidegrade past Level 30, not a rung. A healer holding the Farmhouse Crook (Surge 20%) gains nothing from the Bellows Ring, because a perk counts once a hero, and takes one of the other two.

**Not done.** Necklaces and a Level 20 off-hand step. The Ironbound Shield and Oakboard Spellbook are sold from Level 10 since 2026-12-25 (S-377), at 1 hour of wage: they drop plain from the first ground on.

## 37. A larger house makes hunting blocks cheaper (2026-12-22, designer; systems audit item 11)

**How it plays:** the Farmstead takes 10% off every hunting block for the whole account, the Manor 15%, the Keep 20%, the Castle 25%. The deed says so before the purchase, and the Shop shows the House Discount beside the block it lowers.

**Found.** A deed past the House added two farm beds and opened rooms that are off sale. Nobody had bought one since December 19, though Level 22 to 24 accounts held 610,000 to 1,050,000 gp. Hunting blocks were 64% of all gold spent in the Shop.

**Why this one.** A home never grants XP or goods (Master Design Reference 9), so a stat was out. The discount lands on the purchase players already make most, changes what they pay the same day, and needs no new system.

**Worth.** At Level 20 a party's first blocks of the day cost about 222,000 gp and its second about 333,000. The Farmstead (270,000 and goods) takes 22,000 off the first and 55,000 off both, so it pays back in about 12 days at one block a hero a day, or 5 days at two. A party that buys no blocks gains only the farm beds.

**Bounds.** The price lever's band is 1.5 to 2.5 hours of wage an hour; the largest discount leaves 1.5, so a block still costs more than it earns (Tyler 2026-11-22: "pretty pricey"). EL-FIRST, EL-WEEK, EL-STAGE and EL-SINK read green with the discount in `stages.mjs` and `ledger.mjs`.

## 38. Gear and skill, not Level, decide what an under-level hero loses (2026-12-22, designer; owner ruling)

**How it plays:** a hero below a ground's Levels fights at full strength while its gear and skills are near what that ground's first heroes bring. A hero far behind on both still lands weaker blows, heals and shields. The bonus XP and gold a ground pays its first Levels fades over the 10 Levels below it, where it used to stop at once.

**Owner, 2026-12-22:** "we shouldn't be giving people DR because their level is lower." Section 11 charged 14 steps (4.8%) a Level on Level alone, whatever the hero wore or had trained.

**Ruled.** Under the entry, a hero's middle of gear Level and skill Level is read against the middle a company starting there brings (`bands.js entryReadyPm`). Up to `POWER.underKitFree` 5 Levels short is free, each Level past them costs `POWER.underKitSteps` 40 steps, and the total is never over `underEntrySteps` 14 a Level, so no hero is weaker than before. At or over the entry nothing changes. `PAY.entryFadeLevels` 10 fades the entry bonus.

**Why not simply remove it.** With no rule, `tests/far-ground.mjs` reads 53 red cells: a Level 44 took twice its own ground's gold from Krell's Hold. At 28 steps two cells stay red (a Level 30 at Muster Barrows on Careful, 0.56 and 0.68 of an at-Level hero's kills against 0.55); at 40 they read 0.51 and 0.48 and the guard is green.

**Measured** (fours of one Level, 2 hours a cell, 2 seeds, 4 on Bold; XP an hour a hero, before to after, usual kit / strong kit):

| Ground, hero Level | Careful | Steady | Bold |
|---|---|---|---|
| Bellstone Cut, 19 (entry 24) | 34k to 53k / 55k to 81k | 47k to 67k / 63k to 83k | 40k to 70k / 59k to 83k |
| Coppercap Warrens, 27 (entry 32) | 38k to 60k / 54k to 96k | 55k to 92k / 64k to 119k | 46k to 87k / 68k to 116k |
| Muster Barrows, 50 (entry 55) | 107k to 165k / 174k to 270k | 147k to 198k / 199k to 289k | 117k to 204k / 190k to 292k |

No Careful or Steady four died. Bold read 0 to 1 deaths a cell, 0 to 3 before.

**Carried heroes** (one low hero with three Level 41s, Warrens, Steady, 2 hours, one seed): a carried Level 12 reads 44.7k XP an hour (44.2k before), a Level 20 59.1k (55.3k), a Level 5 119k both ways. The rule gives a carried hero at most 7% more here. That a Level 5 earns more than a Level 12 is older than this change and is not touched by it.

**Player text.** The ground page's "How Depth works" said a kill above your Level gives the same XP. That was already untrue at the entry and is corrected in all three languages; DC-17 now reads the depth ratio at Levels under every entry.

## 39. Nobody dies on Careful or Steady, whatever the hit (2026-12-22; owner ruling)

**How it plays:** on Careful and Steady, a hit that would kill a hero leaves it at 1 health. The party breaks off at once, falls back as it does under its line, and rests until everyone is ready. On Bold the same hit kills.

**Owner, 2026-12-22:** "yes it should guarantee it, if a huge hit occurs they don't die and just retreat and heal up." The stances broke off before a death (RD-Q3 a), so a death needed one hit from over the line to nothing; no measured hunt had one, and nothing forbade it. Boss rooms already held the rule (section 15).

**It gives no Depth away.** The save is an ordinary fall back: `CLIMB.fallSteps` down, ten fights that don't count, and the same rest. Measured with and without it, 9 parties 24 to 145 Levels under their ground (fours, one-style fours and heroes alone; Muster, Gallowgate, Krell's Hold, the Warrens, Pyre Field), Careful and Steady, 2 hours, 2 seeds: every number is the same, all stood at Depth 1, no deaths either way.

## 40. Defaults that fight well, and a Bold worth weighing (the decision audit, 2026-12-22)

**The rule.** The settings a hero starts with fight as well as a good player's own, so a player changes them to suit a ground and never to repair them. Steady is safe. Bold finds more Rares, and its monsters hit harder.

**How it plays.** The Mage casts Frost Lance and Hoarfrost whenever they are ready, the tank starts on Defensive and everyone else on Offensive. A setting a player changed stays. On Bold a Rare is 25% likelier, monsters hit 15% harder and a hero can die; after a death the hunt goes on at Steady.

| Dial | Value | Why |
|---|---|---|
| Mage's Frost Lance, Hoarfrost (`rule-subjects.js`) | no mana gate (was 70%) | the gate held back the hero's strongest casts; off, +20% to +34% XP above the Sewer |
| Starting style | tank Defensive, the rest Offensive | +14% to +20% on four grounds |
| Monster Health (`MONSTER_FORMULA.REF.dps`) | not moved (the Cellar's own dial below) | the owner, 2026-12-22: "No Health increase". A trial at x1.24 kept the Mage four at the old pace and took 20% from every hero whose settings were already good |
| The Charwood | `floorStep` 15, `topStep` 150, `coinPm` 2000 (`1622`) | a four on the new defaults holds 50 to 66 there, where the old ones held 12 to 42; its hour pays 1.015 of the wage |
| The Cellar `hpPm` | 380 (was 400) | the first hero is a tank and starts on Defensive, so Level 5 came at 0.087 h, over its 0.085 h; now 0.082 h, and Level 10 at 1.95 h (aim 2) |
| The Slake `fadeSteps`, `topLevel` | 3, 65 | a lone Mage twenty Levels past the ground still read 1.01 of the hours table (GA-OUT); inside the band nothing moves |
| `RISKS.bold.findPm`, `blowPm` | 1250, 1150 | the prize and its price |

**Measured (Steady, each ground's reference Level, 26 grounds, 3 seeds x 2 h, against set/v0.3.38 at b9cfa02e2e; no fall):**

| Company | Level XP | Net gold | Range, XP |
|---|---|---|---|
| Tank, ranger, Mage, healer on the new defaults | +22.7% | +24.0% | the Icehouse +15% to the Warrens and Wickstead +35% |
| Melee, tank, healer, ranger on the new defaults (what the recruits make) | +12.9% | +20.4% | the Sewer +3% to the Charwood +36% |
| Either four on good settings of its own (6 grounds, 2 seeds) | 0.0% | 0.0% | the same to the number |

So the first weeks run faster than the pace of record for a company that never opened its settings, and level with it for one that had. Always read both fours.

**Bold against Steady (6 grounds, both fours, 3 seeds x 3 h):** XP -2.0% and gold -4.0% with a Mage, -0.4% and -5.4% without; the melee four's Ford and Warrens read +5% and +6% XP on Bold. 8 deaths in 108 party-hours, about 0.7 a ten-hour day. An earlier trial at x1.24 Health (4 seeds x 10 h) read XP -1.6% to -6.2% and gold -4.0% to -7.5%.

**Rares (six grounds, 5 seeds x 5 h, measured in the x1.24 trial, not since):** Bold +15% over Steady, counting hunts that dropped to Steady after a death. Pity used to swallow about half of any Rare bonus, so `personal-loot.js` `pityLift` raises a pitied roll until the long run brings the whole bonus. It does the same for a ground weekend (S-187): its 25% now means 25%.

**Not moved.** Bold's thresholds, and every other ground's XP and coin rows.

## 41. Gold never falls when a party goes deeper (the systems audit, 2026-12-23)

**The rule.** A kill's gold rises with every Depth step, on every ground. An hour's gold follows the pull the four really fights, never the pull the ground was first built with.

**How it plays.** A deeper hunt always pays more a kill and more an hour than a shallower one at the same kill rate. Before, one step on 23 of 26 grounds cut the gold a kill by 15% to 33%, so the party that pushed past it earned less for harder fights.

**The cause.** Each fight's coin is shared over its monsters, so an hour pays the same however many stand in it. The share was read from the as-built pull (`pullAt`), while the four has fought the formula pull (`formulaPull`) since the monster formula landed. The two round up to one more monster at different steps. Where only the as-built one stepped, coin fell and no extra monster came.

**The fix.** `src/core/hunt/danger.js` `coinShareAt`: the share is the as-built one at the ground's reference step, moved by the fought pull from there. At the reference step nothing changes. One-monster rooms never share. Proof: `tests/hunt-core/danger.mjs` case `coin`, every scale ground, one to four heroes, floor to top.

**The re-cut.** With the fix alone, grounds whose drop sat under the usual hold paid up to 1.5x. Each ground's `coinPm` was set so its mean hour stays where it was, or rises to 1.00 of the wage where it paid under it. The mean is over 12 cells: entry, reference and top Level; a four with a Mage and one without; the first hour from the floor and two hours at the hold (2 seeds, Steady).

| Ground | `coinPm` | Mean hour, share of the wage | With a Mage, at the hold | Without, at the hold |
|---|---|---|---|---|
| Meadowbrook Thicket (Levels 8-14) | 31500 to 30500 | 1.03 to 1.00 | 1.20 to 1.17 | 0.99 to 1.01 |
| Millrace Sewer (Levels 5-9) | 7540 to 5900 | 0.96 to 0.97 | 1.12 to 1.18 | 1.00 to 1.07 |
| Wickstead (Levels 12-18) | 16100 to 12700 | 1.06 to 1.13 | 1.15 to 1.31 | 1.04 to 1.19 |
| Mosslight Glade | 9310 to 8300 | 0.83 to 0.97 | 0.89 to 1.17 | 0.80 to 0.96 |
| Coppercap Warrens | 4150 to 3650 | 0.90 to 0.96 | 1.01 to 1.13 | 0.92 to 0.97 |
| The Slake | 5600 to 5420 | 0.85 to 1.00 | 0.88 to 1.18 | 0.86 to 1.00 |
| Pyre Field | 3200 to 3100 | 0.98 to 1.00 | 1.11 to 1.15 | 1.02 to 1.05 |
| Krell's Hold | 3780 to 3650 | 0.95 to 1.00 | 1.13 to 1.23 | 0.99 to 1.06 |
| Ash Gardens | 4300 to 3000 | 1.03 to 1.02 | 1.15 to 1.19 | 1.00 to 1.04 |
| Gallowgate | 2870 to 2990 | 0.94 to 0.94 | 1.03 to 1.06 | 0.88 to 0.91 |
| The Tanyards | 4830 to 4780 | 1.05 to 1.03 | 1.21 to 1.20 | 1.06 to 1.05 |
| The Charwood | 2000 to 2330 | 0.79 to 0.91 | 0.95 to 1.07 | 0.79 to 0.87 |

**The Charwood goes over its own rule, up.** Its 12 hours paid 0.79 of the wage before and 0.81 with the share fixed, and the rule above never raises a coin rate past that. But its reference four, the one behind a shield that every other deep ground is priced on, was paid 0.85 of the wage in its first two hours (`tests/new-ground.mjs` NG-12 wants 0.95 to 1.05). At 2330 it is paid 0.96. A hammer four with a Mage goes deeper there since section 42 and is paid 1.34, where the Cobalt Delvings beside it pay the same party 1.01.

**Across the 19 open grounds:** gold an hour +4% for a four with a Mage and +2% for one without. A four with a Mage holds deeper, so it gains more. The Charwood's own raise came after and adds about half a point to both. Level XP, kills and holds are the same to the number (24 of 24 cells replayed), since no fight reads coin.

**The Glade and the Warrens stop short of 1.00 (EL-STAGE).** A four hunts both from Level 16 to 40. At 8560 and 3840 it owned everything open to it by Level 39 and held over a day of pay with nothing to buy, past the band of section 26. At 8300 and 3650, with the three early grounds at the numbers above, it holds 0.85 of a day. `stages.mjs` also buys the Level 15 rings and earrings now (section 36, 168,000 gp a party), which it never counted. With them off sale the band reads red, so that is the guard's own catch.

**The three early grounds** were cut last, at the Levels they moved to (1605, 1632 to 1638) and with the party order fix of section 42 in, which lifts what the Sewer's fours earn by 6%. Every other row was measured before both, and neither moves it: those fours keep the healer last.

**What pays less.** The first, shallow hour of a new party, because those Depths were paid over the rate their own share asked for: up to 11% in the Thicket (Level 10, with a Mage), 8% at the Sewer (9, no Mage) and 6% at Wickstead (13, no Mage). At the Sewer and Wickstead the same party makes it back at its hold; the Thicket's holds move by -5% to +5%.

**Not moved.** The other open grounds' `coinPm` (each mean within 5%).

**On v0.3.40 (2026-12-23, owner's yes).** Seven closed grounds were priced again after this re-cut was measured, so their same 12 cells were played on both rules, with the same dice. None needs a new `coinPm`: Quickthorn Maze 0.92 to 0.91 of the wage, the Greenfire Smelter 0.87 and 0.87, Hobb's Fell 1.05 to 1.09, the Saltings 1.09 to 1.07, Carter's Rest 0.88 to 0.84, the Ox Road 0.87 to 0.88, Wyvern Roost 1.10 to 1.12. Level XP is the same to the number and nobody died.

**At the Depth a night is played.** The table's mean counts shallow hours. A party that comes back to its own Depth and stays four hours (Steady, 2 seeds) earns, with a Mage and without: the Slake +40% and +30%, the Glade +28 to 31% and +11 to 31%, the Charwood +17% and +19%, Wickstead +11 to 17% and +15 to 17%, the Warrens +8 to 15% and -4 to +15%, Hask's Ford up to +12%, Krell's Hold +6% and -3%, Ash Gardens +4%, the Sewer +3 to 4%, Gallowgate +2%, the Pyre Field +1% and -3%, the Tanyards -1%, the Thicket -3%, six grounds nothing. Over the 19: +7% and +5%. Wickstead was over the wage already and stands at 1.27 to 1.47 at Levels 15 to 18: the first dial to turn if early gold runs high.

**The Thicket's first Levels (`entrySteps` 16).** At Levels 8 and 9 the Sewer paid a four more than the Thicket: 6 to 17% more Level XP and 15 to 30% more gold at the hold (4 seeds x 2 h), because the party order fix of section 42 lets its fours hold deeper there. Each early ground pays more than the one before it, so the Thicket now pays Level 8 28 steps more (about 21%) and Level 9 14 (about 10%). Level XP at the hold, of the hours table: 1.32 to the Sewer's 1.19 at 8, 1.28 to 1.25 at 9. From Level 10 up nothing moves. A party of 5 to 7 that goes there early earns 0.90 to 1.03 of the Sewer's Level XP at the hold and 0.82 to 0.94 of its gold (2 seeds x 2 h), so the Sewer stays the first ground. `tests/ground-advice.mjs` GA-ON holds it.

**The Sewer's first night.** Its fade past Level 9 is gentler now (`fadeSteps` 10), so its row above and its pay table were measured again. A 12-hour night from Level 7 (Steady, 3 seeds) brings each hero 152,990 gp with a Mage in the four and 143,424 without, 3.4% more than under the old coin rule, and the same Level XP. EL-STAGE stays at 0.85 of a day.

## 42. The order of a party never costs it (the outside combat review, 2026-12-23)

**The rule.** The order heroes are seated in never changes what a party can do. A healer stands where it can attack its target and heal the tank. A healer, Mage or bow hero never walks through the monsters round the tank to reach a better spot.

**How it plays.** Two parties with the same heroes, gear and settings earn the same, whoever was hired first.

**Cause 1, Mosslight Glade.** Followers walk behind the tank in seat order. A healer stopped at the first tile it could attack from (`roles.js` `rangedPos`, stop to shoot) and never asked whether it could see the tank from there. Between the two other followers, that tile sat behind a wall in two of the Glade's fights: the tank was out of sight 32% of the time, Greater Mend landed half as often and the party held 60 to 80 steps shallower. Every first hero but a tank or a healer gets that order with the three recruits.

**Cause 2, the Sewer and Pyre Field.** A ranged hero with a monster beside it, on its way to the best tile at its distance, took the straight way: through the tank and the ring round him. It was boxed in on his own tile, took every splash meant for him, and the party fell back one to three times an hour.

**The fix.** `HUNT_ROLES.healer.tends` and `leaderInReach`: the healer takes the best tile it can do both from, and attacks as before when a fight has none. `rangedPos` checks the way: it walks round (up to `SPOT.wayRound` 4 tiles farther), steps back to a clear tile it can attack from, or stands. It goes straight in only for a target it can't attack from any clear tile, or a tank its healer can't reach from one. (Bellstone Cut: a healer that stood for its target alone left the tank unhealed, and half the hunts fell back.) Proof: `tests/hunt-core/roles.mjs` (`no-ground-hides-the-leader-from-the-healer`, `ranged-keeps-out-of-the-ring`, `healer-leaves-its-band-to-reach-the-tank`) and `tests/hunt-core/seat-order.mjs` (whole hunts, watched and with the browser closed).

**Measured.** One hour of Steady hunting after a half-hour climb, the tank first, the six orders of the three behind it, the same dice before and after (`/mnt/project-files/systems-audit/healer-order/`). "Gap": how much more Level XP the best order earns than the worst. An hour's luck alone is worth 2% to 5%.

| Ground, Level | With a Mage: gap | mean XP | Without: gap | mean XP |
|---|---|---|---|---|
| Millrace Sewer, 7 | 20% to 3% | +10% | 25% to 13% | +3% |
| Wickstead, 14 | 2% to 3% | 0% | 3% to 3% | 0% |
| Mosslight Glade, 22 | 37% to 2% | +8% | 40% to 8% | +12% |
| Bellstone Cut, 29 | 8% to 6% | 0% | 3% to 3% | -1% |
| Coppercap Warrens, 41 | 9% to 14% | +1% | 11% to 11% | 0% |
| Muster Barrows, 60 | 8% to 4% | +1% | 6% to 5% | 0% |
| Pyre Field, 80 | 22% to 2% | +5% | 28% to 3% | +7% |

Those 84 hunts fell back 37 times before and 3 after. Nobody died. Over three sets of dice the Warrens' orders change places (5% either side of the mean before and after): luck. At the Sewer without a Mage a healer right behind the tank earns 4% less over four sets, from the stray hits the second in line takes: left as it is.

**Only behind a front.** Both rules hold while a hero of the front row lives. With nobody in front (three Mages and a healer) the pack catches whom it reaches, and that four moves as it did before. Without this line it walked clear of every pack and out-earned the best party with a front at the Saltings (1.09 of it) and Wyvern Roost (1.11), which `tests/lineup-v4.mjs` V4-3 refuses. A party with a front plays the same hunt tick for tick.

**Two kill rates re-cut (C7, `tests/level-curve.mjs`).** On most grounds a hammer four with its healer last earns what it did before (every scale ground played both ways, 3 sets of dice, 2 hours). At the Charwood it holds step 88 where it held 38, and read 1.26 of the hours table at Level 142 and 1.29 at 150 (1.08 and 1.10 before; the band is 0.8 to 1.2). The Flooded Wing, which is not open, read 1.22 at 170. `refKillsHead` 125 to 137 and 133 to 138 puts them at 1.15, 1.18 and 1.17. Not lower: a four behind a shield holds at the Charwood what it held (0.98 to 1.04 of the table at its hold with a Mage, 0.73 to 0.90 without), so it gains nothing and pays the whole cut. The Charwood's drops keep their hours (`tools/gen-drop-hours.mjs`; its row in 1635).

**Pace.** With v0.3.39's early Levels (Sewer 5 to 9, Thicket 8 to 14, Wickstead 12 to 18), a hammer or tank start reaches Level 26 in about 32 h and a Mage start in 28 (39 and 34 before, 36.7 planned). Overall pace is its own pass; nothing here is trimmed for it.

### The abilities, Talents and Traits: the pay and the depths set again (2026-12-24)

Measured with the weapon types' own abilities, the new Talents' instrument (none learned) and the heavier plate beside a shield in.

| Ground | What moved | Why |
|---|---|---|
| Quickthorn Maze | floor 125 to 150, reference hold 240 to 255 | an arriving four read Depth 7 of 20, now 3 |
| The Tanyards | floor 90 to 95, hold 165 to 180, coin 4780 to 5220 | Depth 6, now 4; first 2 h paid 0.93 of the wage |
| Gallowgate | floor 40 to 55, hold 120 to 130, coin 2990 to 2800 | Depth 6, now 2; first 2 h paid 1.08 |
| Cobalt Delvings, Charwood | coin 3260 to 3750, 2330 to 2800 | first 2 h paid 0.90 and 0.87 of the wage |
| Lime Kilns, Sallow Moss | coin 4400 to 4100, 3700 to 3450 | first 2 h paid 1.11 and 1.10 |
| Coppercap Warrens | kills a head 120 to 125, coin 3650 to 3150 | a hammer four read 1.20x the hours; at 3500 a four passing Level 40 held 1.02 days of pay with nothing to buy (at most 1) |
| Pyre Field, Ash Gardens | kills a head 150 to 156, 140 to 155 | 1.21x the hours; a lone tank earned more on the Gardens than on the Tanyards |
| Mosslight Glade | floor 0 to 10 | as its evidence cuts it |

**The Charwood again (the review, the same day).** Coin 2800 to 3030, top step 145 to 150. Same dice, first 2 h at Level 142, income over the wage: v0.3.43 paid the mixed four 1.37 and the four with a shield 1.18; the cut above left 0.98 and 0.87; now 1.04 and 0.92 (NG-12 allows 1.05). Moving the pay reference (90 to 70 or 60) did not help the shield four: it climbs past the steps that gained, and the mixed four read 1.23 of the hours table (C7). The Cobalt Delvings pay the shield four 1.19: its sword meets elementals at the Charwood, which resist it, so evening the pair is a monster change, not a pay number.

First hours: the mixed four at the reference Level, 6 seeds x 2 h from the floor, income before supplies over the wage (`tests/danger-band-pins.json` `firstHours`).

## 43. The first armor set and the first Talents are felt (2026-12-25; owner: early gear, Talents and party each worth about 10 to 15%)

**Why they were not.** XP an hour follows damage about one for one in the Sewer, and taking less damage earns nothing there. The first set is item Level 0, as an empty slot is, so it added no steps, and gear counting twice (`POWER.groundGearPm`) adds nothing to it. Six Talent points added 2 to 3% damage.

**The rule.** In the Mill Cellar and the Sewer only, a filled helmet, legs or boots slot adds 1.6, 2.1 and 1.1% damage (`src/data/amount.js` `firstBonus`), and each of the first three Road Talents on the weapon in hand 1.5% (`src/data/roads.js` `firstStepBp`). It is a bonus and never a cost: a hero with neither hits as before on every ground, and nothing changes past the Sewer, where changing weapon or leaving a slot empty costs what it always did. (The first build of 2026-12-25 took damage from empty slots and lightened the two grounds' monsters. It left some heroes below where they were, so it was replaced.)

**The sizes.** Settled on top of stronger gear and Bold to Depth 35 (950d8be512), on the party real players bring: 20 of the first 25 heroes live hunted the Sewer in a four on Steady, climbing. No live party of Levels 5 to 9 could be copied (one such hero), so the four is a made one. Sewer, 6 seeds x 2 h, XP an hour over the same four in starter gear with no Talents, as set / Talents / both:

| Four | Without this change | Half (chosen) | Twice that |
|---|---|---|---|
| Steady, climbing, Level 6 | 3 / 2 / 4% | 9 / 8 / 13% | 15 / 14 / 26% |
| Steady, climbing, Level 8 | 2 / 4 / 5% | 5 / 8 / 14% | 14 / 16 / 27% |
| Bold, climbing, Level 6 | 5 / 6 / 8% | 9 / 10 / 17% | |
| Bold, climbing, Level 8 | 6 / 9 / 10% | 11 / 16 / 21% | |
| Bold at Depth 25, Level 6 | 11 / 8 / 14% | 14 / 8 / 24% | 32 / 31 / 45% |
| Bold at Depth 25, Level 8 | 12 / 19 / 20% | 21 / 24 / 31% | 21 / 25 / 36% |

Played on the same seeds with and without the bonus, a hero in starter gear with no Talents has identical XP, gold and kills in the Sewer and the Mill Cellar, and so have starter and dressed companies in the Thicket, Mosslight Glade and Muster Barrows. A dressed four earns about 8% more in the Sewer than without it, inside the pay rule's 10%; only the Sewer's rows past Level 9, already behind, move with it (x 1.08, told by 3011).

**A lone hero in the Sewer.** On the bar it is given, a lone hammer nets 1.8 to 2.1 times the wage at Levels 5 to 9 (1.85 to 1.88 on the live rules, without this change), a mage 1.5 to 1.7, a bow 0.9, a four 1.3 to 1.4 a head; on a recorded player's bar the hammer nets 1.0 to 1.1 (4 seeds each). The stored rows told the hammer a quarter less and the bow up to a third more, so every lone role's rows from Level 5 to 60 were played again. (At 85 and past, a lone hammer really makes about 1.1 to 1.8 times its row there, but the other grounds' lone rows that far past their bands are as old: correcting the Sewer's alone would send a Level 125 back to it. They wait for one replay of every ground.) At Levels 10 and 11 a lone hammer is kept in the Sewer, and it does earn more there: 1.4 of the hours table and 1.9 net at its hold, 1.3 and 1.5 in the Thicket at its hold, 1.05 and 1.1 on arriving there. The pay stays: it is about an hour of a hero's life, some 5,000 gold once, and the small-company share would cut the bow too. GA-SOLO holds the Sewer at 2.2 of the wage and 1.8 of a four's head, judged on hours really played (it held 1.6 and 1.4 against the wrong rows).

**The party already pays.** Each hero of a four earns 1.5 to 2.2 times what it earns alone, a tank and healer 1.2 and 1.4, so nothing was added there.

## 44. A far ground is judged on the four (2026-12-26; tests/far-ground.mjs FG-2)

**How it plays:** a party far under a ground's Level kills about half of what a party at that Level kills there, with bosses met from the front as before.

**Found:** walking round to a boss's front costs a lone hammer at Muster Barrows' own Level 2.4% of its kills (105.6 to 103.0 an hour). The Level 30 hammer on Careful is no stronger (57.3 to 57.4), and reads 0.557 of it, over FG-2's 0.55. MEASURED, 24 seeds of an hour on both engines.

**The four, on both engines:** a Level 30 four on Careful reads 0.45 (tank, healer, hammer, mage, 16 seeds) and 0.51 (hammer, bow, mage, healer, 6 seeds), the same with and without the walk to within 0.002.

**Ruled:** no dial moves. FG-2 judges fours at 0.55 with no allowance, since every account hunts as a four. The lone Level 30 hammer at Muster Barrows on Careful alone may read up to 0.57; every other lone cell stays at 0.55.

**Owed, found on the way:** at Hask's Ford a Level 20 four with no tank (hammer, bow, mage, healer) on Careful reads 0.60, over FG-2 (0.597, 10 seeds, the same number on the engine without the walk). With a tank it reads 0.50. No guard read a four before, so this is older than the change. It waits for the next balance pass, whose dial is `POWER.underKitSteps`; then that four joins the test's `FOURS`.
