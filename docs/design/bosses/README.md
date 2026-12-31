# Boss fights

Status: BUILT, SWITCHED OFF, all six bosses (2026-12-24, `claude/project-thread-p1evku`; the later five each wait on `ATTACK_SWITCH.waiting`). Nothing here is live.
Detail and test fights: [three-bosses.md](three-bosses.md). Rulings this keeps: `docs/planning/PRIORITY_BOARD.md`, 2026-12-23, and
`docs/handover/weapons-and-combat/` on `claude/project-thread-b3aj5x`. A combat designer, an economy designer and a skeptical player each
challenged the draft on 2026-12-24; what they changed is at the end.

## The idea in one line

**The boss you meet on the ground teaches you. The boss you call out tests you.** Both use the same three attacks.

## How a fight plays

1. **Meet.** The boss winds up a named attack, with a bar over its head.
2. **See.** The Hunt Report counts each attack: how often it landed and how often it was countered. It never says which ability would have worked. Finding that out is the game.
3. **Set up.** The player gives an ability a condition on the Action Bar. For Hunter's Mark that is "first on a hiding enemy". A Counter set this way is never held back in between and does not wait on its cooldown when its attack comes.
4. **Test it.** Call the boss out and read the report again.
5. **Know it.** One win on Careful, Steady and Bold each writes one Counter into the Bestiary, for the whole account.

The server runs the hunt and the Action Bar makes every move, so a fight plays the same watched, minimized or closed. The skill is in the plan, never in clicking on time.

## The rules of an attack

| Rule | Why |
|---|---|
| Three attacks a boss: one stopped by a Melee weapon, one by a Ranged, one by a Magic | Four heroes can cover all three, in many ways |
| Only its Counter stops it. Stagger, Hush and silence do nothing to it | A Counter is always worth its place |
| **A party that wins a called fight today still wins it with no Counter, more slowly** | Nobody logs in to find a fight they had is gone. Every called number is measured against this |
| It hits as hard at the end of a fight as at the start. Enrage raises the boss's swings only | A blow the party has learned should not turn into another one |
| On Careful it deals a quarter of its damage. A hiding boss still hides and a shell still holds | A softer place to learn |
| At least 1.2 seconds of warning, longer for bigger hits | An Action Bar can answer it. A watcher can read the long ones |
| No hidden bonus for knowing a Counter | The owner's ruling |

## Does every weapon type matter?

Each boss names three weapon types. Across the first five bosses and Krell, every type is asked for except Javelin and Shield, which waits for a flying boss.

| Party (called Rat King) | Today | With his attacks, nothing set up | With its Counters set |
|---|---|---|---|
| Sword and Shield, Staff, Bow, Hammer, Level 12 | 24 of 30 | 15 of 16, 81 s | 16 of 16, 73 s |
| The same with a Wand for the Bow, Level 16 (no Bow) | 29 of 30 | 20 of 20, 81 s | 20 of 20, 80 s |
| Staff, Bow, Hammer, Wand, Level 19 (no tank) | 12 of 20 | 14 of 20 | 19 of 20 |
| Two heroes: Sword and Shield, Staff, Level 16 | 10 of 10, 205 s | 10 of 10, 238 s | 12 of 12, 237 s at slightly lower numbers |
| One hero: Hammer, Level 30, Bold | 7 of 10 | 9 of 10 | no Counter of its own here |

So a missing weapon type costs seconds, not the win, and the party that gains most is the one with no tank.

## Rewards

- **Nothing new to collect.** No currency, no token, no chest. A called win pays what it pays today: his own table and the piece only he drops (Kingstooth 1%, Cauldron Lid 0.8%).
- **The reward is a series that lasts.** A series of called fights ends at the first loss. A party that loses one fight in five gets about 4 wins from a press. One that loses one in twenty gets about 19. That is what a Counter buys a player who leaves the game running overnight.
- **It is a collector's trip, not better income.** A Kingstooth takes a party of four about 100 wins: 3.3 hours of stamina for each hero. The same stamina on a hunting ground earns more gold and all the XP. The odds stay as they are.
- **Rares, Traits and Hearthforged stay out of it.** Called rooms roll no ground Rares today, boss parts are never in a mold's recipe, and a called boss should not drop molds: molds are priced for ordinary kills.

## What to build first

The Rat King only: his three attacks on the ground and called, one small trick for each regular monster of the Sewer, four conditions, and the report lines. No new window, no new item, no new currency. One switch turns all of it on or off.

**Before it opens:** measure XP, gold and supplies on the ground with starting Action Bars at Levels 5 to 7 (only Level 8 was measured: 5 to 6% less XP on starting bars, about 1% less with Counters set). If the loss is over 2%, pay it back in the Sewer's pay, never in monster Health. Also: Clear Spring unlocks at Level 8 and the Sewer starts at 5, so a new Staff can't answer Sewer Fever for three Levels.

Then play it. Rook, Coppercap, Hask and Smolder follow one at a time. Krell comes last.

## What the challengers changed

- The first numbers for the called Rat King made two heroes drop from 10 wins of 10 to 1. They were cut until nobody lost a fight they win today.
- His ambush in the called fight is 4 seconds, not 8. He could not be hit for a third of the fight.
- Enrage no longer raises these attacks. A Tail Lash near the end could have felled a healthy hero.
- The reward was first written as "60% more tries an hour". That compared against the new, slower start instead of today, and stamina is what runs out, not time.
- Krell's three attacks were rewritten: one had no way to be stopped, and "stop the Colors first" was wrong by the numbers.
- Not taken: "teach a Counter the first time it works" (the owner chose wins; since boss fights lost their Risk it is the first, second and third win), and "cut the regular monsters' tricks" (already approved and built; they share the switch and can wait if the owner prefers).

## Built 2026-12-24: the other five, and what was measured

A party on starting bars, then with its Counters set. XP an hour a hero on Steady, 2 seeds, so read 3% as noise. "Missing" is a party with none of his Counters.

| Boss | Attacks and Counters | Today | Starting bars | Counters set | Missing: today, then with his attacks |
|---|---|---|---|---|---|
| Rook, the Glade, Level 26 | Moss Dressing (Rend), Dipped Arrows (Clear Spring), The Whistle (Siege Bolt) | 58,595 | 57,915 | 59,600 | 49,017, 49,617 |
| Coppercap, the Warrens, Level 42 | Slag Crust (Crack Plate), Polished Cauldron (Fireball or Hailfall), Slag Pour (Siege Bolt) | 120,333 | 116,133 | 121,005 | 109,924, 108,066 |
| Hask, the Muster Barrows, Level 72 (measured again on v0.3.49's math) | Behind the File (Hunter's Mark), Hask's Price (Clear Spring), Officer's Cut (Parry) | 389,276 | 384,911 | 419,421 | 445,541, 437,905 |
| Smolder, the Charwood, Level 146 | White Heat (Frost Lance or Ember Dart), Turf Slam (Stand Fast), Drawn Breath (Siege Bolt) | 665,232 | 634,756 | 656,052 | 518,308, 525,648 |

**Again on v0.3.49's combat math and skill rule (2026-12-24).** Hask cost 14% on starting bars, his cut and his curse made parties fall back, so both are halved: Officer's Cut 3,000 to 1,500, Hask's Price 10% more damage and 25% less healing. Rook (75,560 today, 76,147 starting bars, 75,366 set), Coppercap (185,969, 178,656, 186,935) and Smolder (841,424, 823,821, 844,355) are unchanged. The called Coppercap at Level 38 is won at least as often as today (12 tries).
Krell at Levels 85, 90 and 98, 10 tries each, all won with and without his attacks: Chain Scythe, Crossbow and Grimoire 242, 220 and 204 s today, 236, 210 and 198 s set; no Counters 296, 262 and 244 s today, 304, 262 and 248 s with his attacks.

**Krell, his Hall, Level 98** (6 tries a row, all won): 220 s today; 238 s with none of his Counters; with a Chain Scythe, Crossbow and Grimoire 160 s on starting bars and 148 s set.

**The called Coppercap, Level 38** (12 tries a row; Slag Pour 1,050): Sword, Staff, Crossbow, Hammer won 11 today, 12 with his attacks, 12 with Counters set. Staff, Wand, Crossbow, Hammer (no tank) 7, 8 and 12. No Counters 11 and 12, 94 s then 110 s.
At 1,200 the party with no tank fell from 7 to 1 of 8, so 1,050 is as high as it goes.

**The Rat King at Levels 5 to 7** (6 seeds x 1.5 h, low gear), against today: starting bars lose 5% XP and about 5% gold on Careful, 10 to 11% XP on Steady for a four with a Bow, up to 5% without one, about 20% for two heroes. With Counters set a four on Steady earns 15 to 19% more XP. No deaths.
Over the 2% line, so the switch-on also moves the Sewer's XP fit from 0.9 to 0.95 (written beside `ATTACK_SWITCH`). Gold is left alone: a Counter set earns it back.
