# 31. Ground rules: what every new hunting ground must pass

2026-12-15, game designer. Tyler: "write up rules around building new hunting grounds to ensure they fit the game."

`24-content-pipeline.md` section 2 says HOW a ground is built (the tools and the steps). This file says WHAT a ground must be before
it is called designed, built or ready. Every rule has an id so a review can cite it. A rule marked **(new)** is this file's ruling.
Every other rule restates a ruling or a guard that already exists, with its home in brackets.

Read from: the packs in `src/data/grounds/`, `src/data/danger.js`, `monster-classes.js`, `monster-roles.js`, `loot-bands.js`,
`gear-steps.js`, `traits.js`, `12-targets.md` (3.1, 8.3, C-10, C-11), `24`, `25-factions.md`, `28-named-pieces.md`,
`docs/DESIGN_STANDARDS.md` 5, `docs/ART_DIRECTION.md` 3 to 5, the one-hunt ladder note (2026-12-12), the Bellstone Cut, Hobb's Fell
and Saltings builds and their 2026-12-14 playtest.

## 0. The four rules over everything

| Id | Rule |
|---|---|
| NG-0.1 | **Every ground is built for the company's four.** Designed, tuned, measured and played on four heroes. No number is set or read on a lone hero. No ground carries a solo or party flag, label or stat set (Tyler, 2026-12-12) |
| NG-0.2 | **A ground must earn its place.** It answers: which Levels had no new place to go, what it looks like that no other ground does, what its fight asks that its neighbors don't, and what a company hopes to bring home from it. A ground that can't answer all four is merged into a neighbor or cut (CLAUDE.md 10, purpose test) |
| NG-0.3 | **Words are honest about state.** A ground is *designed* (words and a brief), *staged* (pack and server rows, art or map owed), *built* (own art, own map, guards green), *played* (a four played it on a local world, read as page text) or *live and played* (played on production). Nobody says "ready" before *live and played* (Tyler, 2026-12-05) |
| NG-0.4 | **Quality over count.** One sample of each kind is made and looked at on its ground before any batch (CLAUDE.md 10). Five grounds are never drawn, packed or tuned as one batch: the first is finished and played, its lessons change the other four |

## 1. World and story fit

| Id | Rule | Why |
|---|---|---|
| NG-1.1 | **Name the region and stand inside it.** Greenhaven (Havora and its outskirts, what is under it), the Barrow March (Hask's and Krell's war, river to hold), the Morrow Hills (Gault's road north). A new region is a design note of its own first, never a side effect of a ground | The region sets the tile kit, the mood and who can be there |
| NG-1.2 | **Say why these enemies are here, in one paragraph a wiki could print.** Who they are, who pays or drives them, what they make or take, and where it goes. Each fact ties to something that already exists (the Fell cuts the wood the Pyre Field burns and Hobb is paid in the Saltings' salt) | DESIGN_STANDARDS 1: a creature lives somewhere for a reason |
| NG-1.3 | **Walk in, walk out.** The story names the road in from the ground before it and the road out to the next. A company moving up the ladder is following one road, not opening a menu | The ladder reads as a journey |
| NG-1.4 | **Obey the world's one hard rule.** In Greenhaven and the March the dead rest only if they are burned at the Great Hearth. A ground with unburned dead explains why they don't walk, or lets them walk. A ground with a new kind of thing (demons, constructs) says where it comes from in this world's terms (the Hearth, the coal, the rite), not "something came up" **(new)** | The Pit Drowned, the Ford and the Kilns all lean on this rule. One ground that ignores it breaks the others |
| NG-1.5 | **True in a shared world.** The story never assumes this company did something (killed Krell, picked a side). Krell's hall is still fought by the company behind you | Online, shared, no personal phasing |
| NG-1.6 | **The enemy reads as dangerous as its Level.** By Level 90 a plain tradesman with a knife is not a believable match for a four that has killed Lord Krell. Give the body a visible reason (size, kit, numbers, what it has become) **(new)** | ART_DIRECTION 4: size class says how dangerous it reads |
| NG-1.7 | **Morrow Hills grounds name a side.** `standingFor` is set, and the region keeps as many grounds for the First Flame as for the Last Ember (`tests/faction-ground-balance.mjs` FG-EVEN). A Hills ground with no partner stays staged until its partner exists | 25-factions 3 |
| NG-1.8 | **Naming.** A working trade's or a place's words (feller, bucker, skid, flume). The naming voice is written in the pack header before any name. People get one short name. No filler words (Shadow, Void, Ancient, Eternal, Dark, Forgotten). Nothing from Tibia or Huntera. No two bodies in the game share a head noun and a job (a second "ox") unless they are one family on purpose | DESIGN_STANDARDS 2 |

## 2. Place on the Level ladder

| Id | Rule | Check |
|---|---|---|
| NG-2.1 | **A new ground every 5 to 10 Levels.** Its entry Level is 5 to 10 over the entry before it and 5 to 10 under the entry after it. The only allowed pair closer than 5 is a faction pair (one ground a side) or a second choice (NG-2.7) | The ladder table in the design note, entries in order |
| NG-2.2 | **A band is 9 to 13 Levels long.** Shorter is a hallway, longer swallows its neighbors | `hunt.band` |
| NG-2.3 | **No dead Levels and no way back.** The ground's top Level is at or over the next ground's entry Level, with 0 to 4 Levels of overlap. A company at the top never has to go back to an older ground to keep earning **(new, from the ladder note's bands)** | Top against the next entry |
| NG-2.4 | **Fix the neighbors in the same lane.** An older ground whose band covers the new one gets its top cut to the handover and a fade row (`topLevel`, `fadeSteps`), and is measured again. A new ground dropped inside an old 25-Level band with no re-cut is not designed yet | The Glade 16-31 became 16-27 when the Cut opened at 24 |
| NG-2.5 | **Base tier by the rule of record:** `floor(refLevel / 20) x 20`, never above the reference Level, and wearable at the entry Level (item Level less 10). If the tier you want fails this, the Levels move, not the tier (`12-targets.md` 8.3 b) | `tests/content-coherence.mjs` CC-1, the pack's `gearLevel` and `refLevel` |
| NG-2.6 | **Two grounds on one tier split it.** One is the weapon ground (every weapon family's rung and the shield about hourly), the other the armor ground. Helmets and boots, bodies and legs are divided so a company wants both. Say which half this ground is | The Slake and the Ford (steel), the Glade and the Cut (iron), the Muster and the Fell (mithril) |
| NG-2.7 | **A second choice may share a neighbor's Levels** when a company at those Levels has one ground to hunt. It starts 2 to 5 Levels from its partner, wears the same item tier, and pays within 20% of its partner in XP and in gold at the bottom, middle and top of the shared Levels. The reason to pick it is who lives there and what drops: another creature family and weakness, and Traits in slots the partner doesn't roll. A second choice that only pays more or less is not one **(new, 2026-12-23)** | A pay run of both grounds, fours, same kits. Quickthorn Maze (18 to 27) beside the Glade and Greenfire Smelter (36 to 46) beside the Warrens |

## 3. Creatures: families, roles, seats

| Id | Rule | Check |
|---|---|---|
| NG-3.1 | **Four bodies and a boss.** The common body stands at the band's floor Level, the others about +2, +4 and +6, the boss a few Levels over the top. The boss is a rare spawn in the last pocket (weight 1) | The pack's `monsters` and `hunt.spawns` |
| NG-3.2 | **Spawn weights are the head counts a four meets** (each pocket's first four rows, summed). The rarity words on the card are read from the same counts | `tests/hunt-core/forest-cave.mjs` spawn-mix. Playtest P2-D |
| NG-3.3 | **Each body is a role, and the mix is the question the ground asks.** Roles are the six in `monster-roles.js` (brute, shooter, caster, swarm, stalker, warder). The pack header states the question in one line ("kill the foreman first or his crew rallies"). At least three roles among the four bodies, and at least one that reaches the back row | `tests/hunt-core/monster-roles.mjs` |
| NG-3.4 | **Never the same question as a neighbor.** The role line-up differs from the ground before and the ground after by at least one role, and no two grounds anywhere share class line-up, role line-up and boss weapon together **(new)** | Read the three packs side by side |
| NG-3.5 | **One lead seat, and a job for a second.** The majority class makes the ground one weapon seat's ground (table below). At least one body, 15% or more of the heads, is weak to a different axis. No axis is resisted by more than 60% of the heads, so no seat of the four idles **(new numbers, the Fell's rule)** | Classes against `monster-classes.js` |
| NG-3.6 | **Seats take turns.** The ground does not lead with the same axis as the ground before it on the road. Counting every ground, each of the four axes leads at least once in any five entries in a row **(new)** | The ladder table with a Lead column |
| NG-3.7 | **No re-skins.** A body is not an older body with bigger numbers. A re-pour of shipped art (cheap and good) still gets its own role, drops and reason. No more than one body in a ground repeats a silhouette the road already has | DESIGN_STANDARDS 5 |
| NG-3.8 | **Stats come from the formula.** `monsters: 'formula'`, one stat set, `pack.mjs propose --write`. No hand stat lines, no `forParty`, `soloFrom` or party stat set | `tests/ground-pack.mjs`, `tests/hunt-core/monster-formula.mjs` |
| NG-3.9 | **No dogs as enemies (Tyler, 2026-12-15: "I don't wanna kill dogs").** No hound, mastiff, lurcher or any other dog is a body a company fights, in a new ground or a re-pour. A camp or a yard that would keep dogs gets another guard animal or none. The dogs already in the data (the Pyre Field's Lurcher, live, and the Fell Hound, staged) are replaced when their grounds are next touched. Wolves in the early grounds are fine (Tyler, the same day). The rule is domestic dogs | Read the body table. No `hound` class body on a ground |

Which class makes whose ground (`monster-classes.js`):

| Axis (seat) | Weak classes | Classes that resist it |
|---|---|---|
| Sword | humanoid, plant, extradimensional | elemental, dragon |
| Hammer | undead, vermin, construct | none |
| Ranged (bow, crossbow) | human, mammal, dragon | vermin, plant, construct |
| Magic | demon, elemental | human, mammal |

## 4. Pay ladder

All of it is measured on the Steady four with held Levels: hammer, bow, mage, healer in mid kits, 3 seeds x 3 hours, read from the
third hour (the C7 four). A second run uses a geared four with a melee damage seat (tank, healer, bow, club).

| Id | Rule | Check |
|---|---|---|
| NG-4.1 | **Moving up pays.** At the handover Levels (entry to entry + 3) the new ground pays a head at least **1.10x the Level XP** and **1.10x the gold, net of supplies,** of the ground before it at the same Level and gear | `tests/ground-advice.mjs` GA-STEP, the payrun script |
| NG-4.2 | **And it gets passed in turn.** One Level past this ground's top the next ground pays at least 1.10x. `fadeSteps` on this ground's row is the dial | GA-STEP, `MOVE_ON_PM` |
| NG-4.3 | **Pay stays on the table.** At the entry, the reference and the top Level the four earns 0.8 to 1.2 of the hours table. If a 1.10x step would break 1.2, cool the ground under it in the same pass. Never skip the step | `tests/level-curve.mjs` C7 |
| NG-4.4 | **`refKillsHead` is measured and sits over 120.** It is the MID four's kills a head an hour at its hold. A hand value carries its reason in the row's comment and the pin | CC-1, `tests/danger-band-pins.json` |
| NG-4.5 | **If the ground underpays, change the fight first.** Fewer heavies and quicker bodies raise real kills. Only then set `refKillsHead` near the ceiling. A dial can't fix a slow ground | The Fell's first cut paid 1.02x the Muster's |
| NG-4.6 | **Coin.** The reference hour (coin plus loot at the store's price) is 0.95 to 1.05 of the wage at `refLevel`. `coinPm` is the ground's own lever and is linear on coin. `gpFit` is 0.7 like every ground from the Glade on | EL-PAY, `tools/new-ground.mjs` |
| NG-4.7 | **The band fits real companies.** A fresh four in last tier's kit holds Depth 1 to 3 at the entry Level (`BAND_RULE`). A geared four at the top Level is not pinned at Depth 20 of 20 (raise `topStep`) | `new-ground.mjs` LOW, MID and BIS cells |
| NG-4.8 | **Nobody dies on Steady** in any Lab cell, and every hero of the four works: the melee seat's damage is not under half the next seat's (bodies must live long enough for the last hero in the file to reach them) | Lab report, the playtest's damage table |
| NG-4.9 | **The Level curve is the pace dial, never a ground.** A new ground does not move the hours to Level 50 or 100. If the road got faster, the curve is re-fit once | `tests/level-curve.mjs` |

## 5. Drops

| Id | Rule | Check |
|---|---|---|
| NG-5.1 | **Five bands, authored in hours** (`everyHours`, the generator writes `ch`). Common: over 15% a kill, bones and creature parts. Uncommon: 5 to 15%, the body's own part. Scarce: each piece every 0.75 to 1.5 h. Rare: every 10 to 20 h. Trophy: 100 to 150 h, bosses only | `tests/drop-formula.mjs` DF-1, `tests/hunt-core/drop-tables.mjs` |
| NG-5.2 | **One part a body.** Its own imbuement material, book value 2 gold a Level of its dropper, with item text that says what it is and one line tied to the place. Every part has a use | `tests/catalogue-coherence.mjs` C1, C2, C11 |
| NG-5.3 | **One base tier.** Scarce rows are the ground's tier in all three armor weights and the weapons its bodies carry. A body carries at most two armor slots and one Scarce weapon, and each slot has one home a player can learn | `SLOT_LIMITS`, `tests/hunt-core/danger.mjs` |
| NG-5.4 | **Gloves and belts are the boss's Rares** (about 20 h each), with any jewelry the ground homes | The Cut, the Fell, the Saltings |
| NG-5.5 | **A named weapon on the boss, about every 15 h.** Never a Trait base. If it carries a bane (x1.4), the bane answers the NEXT ground on the road for a seat that has no mark there. The bane class is decided in the design note, not "when built" | 28-named-pieces |
| NG-5.6 | **Named weapons take turns too.** Don't give a weapon family its next named piece while another family the same seat uses has none. Today no healer staff, spellbook or second hatchet is named, and bows and crossbows have the most **(new)** | The uniques list |
| NG-5.7 | **Two chases, two seats, one off the boss.** Besides the boss's weapon, the ground homes one more named piece or Signature (armor or jewelry) on a body that is not the boss, for a different seat. A company comes home hoping for more than one thing **(new, Tyler's 2026-12-12 loot vision)** | The uniques list shows none below the Ford and none on the new grounds |
| NG-5.8 | **Trait homes: two or more Traits, on two or more seats, at most two in a slot.** Each Trait sits on a slot this ground drops as a plain piece (a named necklace does not count). A Trait taken from another ground leaves that ground two Traits on two seats | CC-1, CC-8, `GEAR_STEPS.traitRoll`. Playtest P2-C |
| NG-5.9 | **Count the Traits before promising them.** There are 40 and every one has a home. A new ground whose Traits can't be taken under NG-5.8 needs new Traits written first: inside the gear slice, on an existing `when` condition, a sample of five before a batch **(new)** | `traits.js` homes per ground |
| NG-5.10 | **The bag is stated.** `bagGuide` names food, mana and ammo of the ground's tier for melee, ranged and magic, and a four's stock lasts the hunting day or the store's refill is priced into NG-4.1's net gold | The Fell: arrows ran dry at 2.5 h |

## 6. Map

| Id | Rule | Check |
|---|---|---|
| NG-6.1 | **Its own walk.** Six pockets, each a full box of 8 round a clear 3x3 pull tile, a route, a narrowest row (`checks.bridge`). The pockets are named places in the story, in walking order, ending at the boss's | `tests/hunt-core/forest-cave.mjs`, `pack.mjs check` |
| NG-6.2 | **Borrowed walks never open.** A ground may be staged on another ground's grid. It does not open until its own map is drawn **(new)**. Three staged grounds stand on the Ford's walk today | The pack header's own "the grid is the Ford's walk" line is the flag |
| NG-6.3 | **A landmark you fight beside.** The two signature pieces stand where the route passes, not in a corner. At least one pocket's fight is shaped by the place (a ledge the shooters hold, a bridge, a pit edge) | The screenshot |

## 7. Art brief (`art/briefs/ground-<id>.txt`)

Budget: **about 450 generations a ground, re-rolls included.** If the list can't fit, cut pieces, never the sample step.

| Piece | Rule | Usual cost |
|---|---|---|
| The one screenshot | The brief's first paragraph says what this ground shows that no other does, in one line ("the only white-and-fire ground"), and its light: dim (floor luminance 0.015 to 0.03) or bright (about 0.24), never between | |
| Tiles | A new family in the region's kit (`region-kits.js`). 3 to 4 pro tilesets, every pair chained on one base tile so the floor paints from the pairs. Any body's inner ring reads 3:1 on the floor | 80-100 |
| Signature pieces | Exactly 2, front-on like the shipped buildings, placed by this ground and no other | 30-50 |
| Props | 10, a sample of 5 first. One value step under the actors. Some are flat decals for wear | 40-60 |
| Bodies | 5, with class and size from `art-budget.js` (character 36-40 px, vermin 28-40, flier 20-32, hound 34-44, brute 41-52). The common body reads at x1 among eight. The boss is picked out at x1 among eight by size or silhouette, never by kit colour alone. One accent hue a family on at most 15% of its pixels. Attacks need no projectile sprite. Name every re-pour of shipped art that fits | 120-180 |
| Heads and icons | 5 heads. One icon a part and one a named piece, in one icons call each | 20-30 |
| Reject on sight | Names the two or three shipped grounds it must not look like, and the usual: no smooth or blurred pixels, style 1, the one palette | |
| After import | `anim-audit --check`, idle-legs, hunt-scene, `tests/world-assets.mjs` (kit, ring), `pack.mjs art` owes 0, then the map is drawn on the new family | |

## 8. Checks before each word (NG-0.3)

**Designed.** A design note with: the four answers (NG-0.2), the ladder table with this ground and both neighbors (entry, top, tier, lead
seat, roles), the story paragraph, the body table (class, role, weak to, Level, art source), the drop table in hours, the named pieces
with their banes, the Trait homes with their donors, the neighbor re-cuts, and the art list. A plain "how it plays" paragraph comes first.

**Staged.** `pack.mjs check`. `new-ground.mjs` verdict OPEN and the pin written. The payrun table for NG-4.1 to 4.3. `gen-drop-hours`,
`gen-danger`, `gen-trait-pieces`, `gen-gold-estimate` and `ground-pay.mjs --measure` rows exist for the ground (the ship step once
left three of these out, and the ground paid half and dropped no Trait). `content-coherence`, `ground-pack`, `catalogue-coherence`,
`level-curve`, `ground-advice`, `faction-ground-balance`, `schema-drift`, with exit codes. Security list rows for named pieces,
Trait moves and pay.

**Built.** Own art imported and own map drawn (section 6, 7). Screenshot at desktop size and at 922x423 read by someone who did not
make it.

**Played.** A four on a local world (`tools/qa/local-world.mjs`): two hours Steady and one Bold at the entry Level, one hour at the
top, one Level past the top. Read as page text: the header shows Risk and Depth, Bold differs from Steady, the Hunts list recommends
the ground in its band and moves the company on past it, every body's rarity word matches the fight, at least one Trait Rare and the
named piece can drop, the end card's loot matches the card's promise, and the pay table against both neighbors meets section 4.

**Live and played.** The same hunt on production after the release, by the Coordinator and then Tyler. Only then "ready".

## 9. The pass sheet

Copy into the design note and fill every line. An empty line is a "no".

```
Ground / region / side:            Entry-top / ref / tier:            Gap to entries before, after:
Why here (4 answers, NG-0.2):
Road in, road out:                 World rule (burned or walking):    Shared-world check:
Bodies (class, role, weak to):     Lead seat:      Second seat (% heads):      Most-resisted axis (% heads):
Question the fight asks:           Differs from neighbors by:
Tier half (weapons or armor):      Named weapon + bane answers:       Second chase (body, slot, seat):
Traits (slot, seat, donor left with):
Neighbor re-cuts:                  XP x / gold x over previous:       C7 at entry, ref, top:       Steady deaths:
Own map (pockets):                 One-screenshot line:               Art budget:       Re-pours:
State: designed / staged / built / played / live and played
```
