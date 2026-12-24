# New weapon types and the combat work: handover

Written 2026-12-24 for the account that has taken the work over. A handover only: nothing here is live and nothing was built or tested to write it. Do not merge this folder to `main`.

Building is paused on the owner's word (2026-12-23 20:38Z: "hold on everything except for the New UI release"). Each release also needs the owner's own yes, after playing it, before it goes live.

## Where everything is

| What | State | Where |
|---|---|---|
| The fifteen first abilities, eight Counters | BUILT, joined with release 1 and v0.3.41 | `claude/project-thread-b3aj5x`, 1931 to 1939, S-272. You already moved it on to 1bc8214a8e |
| Two-handed crossbow | BUILT, **only in `lab/joined/abilities.bundle`** | `refs/save/crossbow` 62a4f7866d, 1940 and 1941 |
| The 29 late abilities | BUILT, **only in the bundle**, never pushed as a branch | `refs/save/late-rest` 997968d1c4, 1950 to 1952 (temporary numbers) |
| Javelin and Shield | FIRST ENGINE HALF, **only in the bundle** | `refs/save/javelin` f9ae837fd2 |
| Grimoire | DESIGNED and test-hunted in a lab engine. No game code | `lab/new-weapons/lab6.patch`, never merge it |
| War Banner | DESIGNED and test-hunted in a lab engine. No game code | the same patch |
| The new Talents | BUILT, their own branch | `claude/project-thread-yk2wwe`, 1945 and 1946 |
| Gear stats, weaknesses, imbuements, Bold to Depth 25 (release 1) | BUILT | `claude/project-thread-djrvqr` 8ae1063dbe, already inside b3aj5x |
| Boss attacks | BUILT for the Rat King and the Sewer, paused | `claude/project-thread-vf72nq` e82dfec4ac |

**To get the code out of the bundle**, in any clone that has `claude/project-thread-b3aj5x`:

```
git fetch docs/handover/weapons-and-combat/lab/joined/abilities.bundle 'refs/save/*:refs/save/*'
```

`refs/save/javelin` holds all of it: the crossbow, the 29 late abilities and the javelin half, in that order, on 5bbe48c12a. To take one part, use the ref named for it. All of them were cut before v0.3.41 joined, so expect to regenerate every generated file (catalogues, levers, graph, edge bundle size) instead of merging it by hand.

## The owner's rulings (2026-12-23, UTC)

| Time | Ruling |
|---|---|
| 01:40 | Bell-Ringer, Fire-Tender and Lamplighter are out: "I don't love any of the 3 weapons or names" |
| 03:50 | More spread in XP from gear and party. XP should follow kill speed |
| 03:52 | More spells for every weapon type, some of one "type" so only one can be picked. Say **weapon types**, never classes |
| 04:00 | No borrowed skills in Talents. A couple of support weapons. Another reason to train Ranged, since bow and crossbow play alike |
| 04:09, 04:13 | No weapon types share skills. Each one that did gets its own |
| 04:14 | A great party earns about 25% more than an average one, as a guide |
| 04:16 | Do not balance everything level: "Perfect balance is boring as hell" |
| 04:22, 04:25 | Bosses get attacks to figure out, some stopped by one weapon type only. The Bestiary explains them after a win |
| 04:48 | First batch approved. Sword for few monsters and single targets, Axes for dense groups by bleeding and self-sustain. No blanket damage. Icons drawn by hand while the quality holds |
| 04:50 | Javelin and Shield: medium range and damage, high survival, an off-tank. No new ammunition |
| 05:04 | Keep Talents and rare Traits in mind while building these |
| 05:11 to 05:13 | Order: new UI, then skills and Talents, then bosses. The move that stops a boss attack is called its **Counter** |
| 05:37 | The three new weapon types get their first Talent Roads. Nothing redundant, no pair a party must bring |
| 13:47 | All Talent changes approved |
| 13:48 | Second batch approved: "Yes, but keep testing the War Banner" |
| standing | Depth past 20 on Bold only. No PixelLab spending before January 14, and then only after a yes to the amount |

## Counters: one a weapon type

A Counter is never in a pick-one pair, sits on every starting bar, is useful in an ordinary fight, and no other weapon type has it. The Wand is the exception: its Counter is whichever element the boss does not throw back, so Ember Dart and Hailfall count.

| Weapon type | Counter | Boss attack it stops |
|---|---|---|
| Sword and Shield | Stand Fast | A crushing blow |
| Sword | Parry | An aimed blow |
| Hammer | Crack Plate | A hard shell |
| Axes | Rend | A boss healing itself |
| Bow | Hunter's Mark | A boss that hides |
| Crossbow | Siege Bolt | A charge on the whole party |
| Wand | The opposite element | An element thrown back |
| Staff | Clear Spring | Poison or a curse |
| War Banner (designed) | Roll Call | Fear on the party |
| Grimoire (designed) | Unwrite | A boss making itself stronger |
| Javelin and Shield (half built) | Pinning Throw | A flying monster, brought down |

Boss attacks with a Counter must ignore silence, or Hush becomes a second answer. Agreed, not built: first item for the bosses.

## The new weapon types

### Two-handed crossbow (built, in the bundle)
The crossbow fills both hands, so the shield belongs to the javelin. Party XP against the Bow: +1.1% beside a Mage, -0.5% beside a Hammer. One live hero carried a crossbow when it was checked (December 23), without a shield. 20 of 22 tests pass. The two reds: drop-tables (it came from the join, see "Tests") and hunt-sessions-settle (`combat-sim.js` line count).

### Javelin and Shield (first half built, in the bundle)
Trains Ranged. Throws from 4 tiles, can stand in front when the party has no Sword and Shield. Its own role: `skirmisher`, shown as Off-Tank. The javelin is never used up, and a whetstone is its crafted boost.

| Job | Ability | What it does | Skill Level |
|---|---|---|---|
| Primary | Impale | Two monsters in a line, bleeding | 1 |
| Area | Volley of Spears | A small group at range | 5 |
| Control, Counter | Pinning Throw | Slows the monster | 1 |
| Recovery | Hunter's Resolve | Heals for half of its damage | 1 |
| Protection | Shield Brace | A short strong guard, used late | 12 |
| Finisher | Finishing Throw | Far harder under 35% Health | 18 |
| Primary, pick one with Impale | Barbed Spear | One monster, bleeds harder | 25 |
| Protection, pick one with Shield Brace | Hold Ground | A longer guard, used early | 40 |

Party XP with it in front, against a Sword and Shield in front (Steady, 1 hour):

| Ground | Beside a Hammer | Beside a Mage | In plate, Hammer | In plate, Mage |
|---|---|---|---|---|
| Coppercap Warrens | +7.3% | -8.7% | +2.0% | -6.9% |
| Muster Barrows | +7.1% | -20.5% | +2.7% | -4.7% |
| Pyre Field | +15.4% | -4.0% | +8.7% | -12.1% |
| Wyvern Roost (weak to Ranged) | +29.5% | +17.6% | not run | not run |

Older papers here say it is "12% behind". That was a fault in the test: the Hammer took the hits, not the javelin. **These numbers replace it.** The spread is still too wide.

Built: the role, eight abilities, their statuses, nine javelins from Iron to Wolfram and a practice one, whetstones. **Not built:** damage a little down and its hold beside a Mage up; tests behind a Sword and Shield and on 8 hours of Bold; then every other place a weapon type is listed: monster-roles, prize-fit, style-gear, start-kit, tower-weapons, item-uses, hunt-hud words, how-to-play, Traits, chests, item-facts, loadouts, chest-model, basic-setups, hunt-vfx, Talents, the server's role lists and `hr_hunt_role_defaults`, iron-slots and action-facts, the `entry.ability_*` lines in three languages, icons, item sources, first Roads.

### Grimoire (design and lab hunts only)
Trains Magic. Writes a curse on one monster and spreads it. Party XP: +4% in the Bow's place, +8% in the Hammer's (Steady).

| Job | Ability | What it does |
|---|---|---|
| Primary | Ink Lash | One hit with no element |
| Curse, Counter | Unwrite | The monster loses its element and weapon resistances for 8 seconds |
| Affliction, pick one | Slow Rot or Kindling Page | Poison or fire over 6 seconds |
| Spread | Turn the Page | Copies the Affliction to every monster near the target |
| Finisher | Last Page | Marks a monster. When it dies, everything near it takes damage |
| Recovery | Blood Ledger | Heals for a share of the damage its Afflictions do |

### War Banner (design and lab hunts only, built last)
Trains Melee. Stands beside the tank. One banner, three Standards designed, one raised at a time. The third, Harvest, earned nothing in 16 hunts and was cut, so two are left.

| Job | Ability | What it does |
|---|---|---|
| Primary | Long Pole | Two monsters in a line (126% in the last test) |
| Area | Wide Sweep | Everything around the hero, softly (63%) |
| Standard, pick one | Ember or Iron | The party deals 8% more, or takes 15% less. Always on |
| Rally, Counter | Roll Call | Every hero's Primary is ready 2 seconds sooner |
| Recovery | Take Heart | A small heal for the party |
| Emergency | Rally to Me | A shield on the party, once a minute |

Steady: level with the Bow, +4% against the Hammer. It earns its place on **Bold without a Sword and Shield**: 24 hunts of 8 hours at Depth 25, a hero died in 8 with Iron, 20 with Ember, 22 with a Bow instead. Two supports in one party cost 16% (older test). The owner wants it tested further before it is built.

## The fifteen first abilities (built, on the branch)

| Weapon type | Abilities |
|---|---|
| Sword and Shield | Stand Fast |
| Sword | Kindled Edge, Lunge, Cross Cut, Reprisal |
| Hammer | Crack Plate, Dig In |
| Axes | Harrow, Red Harvest |
| Bow | Bind Wounds |
| Crossbow | Siege Bolt, Skewer, Firepot, Take Cover |
| Staff | Clear Spring |

Mend is gone. A saved Staff bar shows Clear Spring in its slot; a Wand's Mend slot is crossed out. They raise party XP about 6 to 11% over release 1. On 8 hours of Bold, party XP against a Hammer in the same seat: Sword +0.8%, Axes +4.0%, Bow +8.6%, Crossbow +10.6%. On Steady beside a Mage: Sword +0.2%, Axes +1.9%, Bow +3.9%, Crossbow +6.2%, a second Mage +9.8%.

Small Signatures, party XP: Convoy Bell with Lead Rein +7.0% (at 20% and 5%), Bargeman's Pole +4.9%, Ferry Pennies +2.5%, Night Carter's Boots +2.0%, The Cellar Key +0.9%.

## The 29 late abilities (built, in the bundle)

Each pairs with an early one. A hero learns both and only one of a pair can be on the Action Bar. They share one cooldown, and a Talent, Signature or condition that names one works for both (`pair` in `src/data/abilities.js`).

| Weapon type | Skill 25 | Skill 35 | Skill 50 | Skill 60 |
|---|---|---|---|---|
| Sword and Shield | Shield Bash / Power Strike | Iron Wall / Shelter | Bristle / Frost Slam | Rime Strike / Flame Strike |
| Sword | Press On / Lunge | Rimed Edge / Kindled Edge | Half Moon / Cross Cut | Measured Guard / Reprisal |
| Hammer | Anvil Drop / Stagger | Quake Line / Turning Blow | Grudge / Dig In | none |
| Axes | Butcher's Cut / Gash | Windrow / Harrow | Red Wager / Red Harvest | none |
| Bow | Barbed Arrow / Precision Shot | Arrowfall / Raking Shot | Rime Volley / Flame Volley | Slip Away / Bind Wounds |
| Crossbow | Caltrops / Skewer | Limepot / Firepot | none | Dug In / Take Cover |
| Wand | Ember Dart / Frost Lance | Hailfall / Fireball | Ember Bed / Hoarfrost | Hush / Arcane Barrier |
| Staff | Slow Water / Greater Mend | Thorn Ward / Protective Ward | Nettle Field / Green Sickness | Held Breath / Spring Tide |

(late / early.) What each one does: `design/abilities-first-and-second-set.md`. That document also names Knell, Last Furrow and Last Bolt; those three were **not** built.

Measured XP by ground: `lab/late-eight/README.md` (Wand, Bow) and `lab/sword-axes/README.md` (Sword, Axes). The rest, party XP against the early ability, three readings each (which party and ground each reading was is not recorded any more, so measure again before relying on one): Shield Bash -1.0 / -0.8 / -0.9, Thorn Ward +2.5 / +1.8 / +2.7, Nettle Field +1.7 / +4.0 / +5.8, Caltrops +0.5 / +0.9 / +4.6, Limepot -3.2 / +2.8 / +5.7, Dug In +3.0 / +2.6 / +3.3. Averages: Iron Wall +0.6, Anvil Drop +3.3 on Steady. A gap under 3% means nothing.

Owed: rebase onto the branch, regenerate, renumber, `schema-drift --write`, a fresh reader for 4 new player lines, run-smoke, a play check.

## Tests

| Where | Result |
|---|---|
| Branch at 5bbe48c12a (this account's last) | run-smoke green but for the live-server check, which had no network. drop-tables 12 red, forest-cave 1 red. live-hash-drift red as expected (Coordinator's file). About 105 page tests not played |
| Branch at 1bc8214a8e (yours) | Your commits say: danger-db green both ways, the six grounds measured again and open, content-coherence green, twelve drop rows changed with drop-tables waiting for GitHub. Still owed there: gen-gold-estimate on the Charwood, Level pay, and BD-9 red on three arriving parties until the final measurement |
| Two-handed crossbow | 20 of 22, see above |
| Late abilities | Their own tests green when built. Not run on the joined branch |
| Javelin and Shield | Hunts only. No test written yet |

## What's next, in order

1. Finish the branch: GitHub's drop-tables answer, the Charwood's gold estimate, Level pay, the page tests. `lab/joined/README.md` has the older list; its steps 1 and 2 are done.
2. Two-handed crossbow onto the branch (1940, 1941), and into the Talents branch.
3. Release 2 is the fifteen abilities and the new Talents together. Then the checks in `plan/build-order.md`: weapon against weapon, every Signature and Trait still fires (`other/fires-check/`), the pay pass, and whether the Bold Depth Limit starts at 20 or 25 (`plan/depth-start/`).
4. Release 3: the 29 late abilities, Javelin and Shield, Grimoire, then War Banner last.
5. Release 4: bosses. Their 1810 to 1812 must be renumbered above everything else.

**On apply day:** hunts stand still from 1931 until the new hr-accrue is deployed. Deploy it within minutes. Nothing is lost.

## Rejected or settled, do not reopen

- Bell-Ringer, Fire-Tender, Lamplighter. Class names. Borrowed skills. Blanket damage. Perfect parity.
- Sword and Shield hits x1.5: becomes the best front. x1.25 stays in reserve.
- Staff heals that Embolden the party. The Harvest Standard. Knell, Last Furrow, Last Bolt.
- A new kind of ammunition for the javelin.
- A second Wand wins on Steady and the Staff on Bold. That is meant to stay.
- Frost Slam deals 30% of the hero's largest blow and stays off the starting bar. Stand Fast is 15% for 8 mana.

## Traps that cost time

- Compare hunts of the same length only, with a Mage and without, on Steady and on 8 hours of Bold, more than one seed.
- Ground bands are pinned by hand (`lab/javelin/pinband.py`), never with `--write`: that rewrites the row's pay.
- After a `refKillsHead` change: gen-drop-hours `--write`, then gen-trait-pieces.
- What names an ability, and what to regenerate after adding one: `plan/what-names-an-ability.md`.
- Every extra mana drink is a ledger row (`tests/per-player-cost.mjs`).

## In this folder

- `notes/`: twelve project notes in full, as they stood on 2026-12-24. They were written at different hours, so where a note and this page differ, this page is newer. Paths under `/mnt/project-files/` and links to `claude.ai/artifact/` may not open for you; the files that matter are copied here.
- `design/`: four design documents as text. The ability document holds the first and the second set. Pictures did not come along.
- `plan/`: how the builds join, Signature sizes, the Depth start test, patch-note lines.
- `lab/`: the bundle, the test-hunt scripts, the War Banner and Grimoire lab engine, late-ability icons and unread lines.
- `other/`: scripts and notes the twelve notes point at: fires check, boss attacks, party swaps, Talents, pay pass, grounds.

Left out for size: raw hunt rows (over 100 MB) and three old patches whose content is in the branch or the bundle.
