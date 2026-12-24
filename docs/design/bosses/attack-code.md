# The attacks with a Counter, in the code

The three files ship inside the hunt engine, comments and all, so their long notes live here.

```text
src/data/foe-attacks.js — THE ATTACKS PLAYERS FIGURE OUT (owner 2026-12-23: "maybe there is a mechanic that ONLY a xbow can interrupt
otherwise the party takes big damage ... Make them figure it out and when they beat the boss, the bestiary explains what weapon /
skill stops their attacks"; design: docs/planning/PRIORITY_BOARD.md "2026-12-23 Attacks with a Counter")

A boss has three attacks, a regular monster one. Each has ONE COUNTER: the ability that stops it (the owner's word, 2026-12-23). No other
ability does: Stagger does not end its wind-up and a Parry does not turn it (they show No Effect). An attack is a monster's spell
(src/data/monster-spells.js, src/core/hunt/monster-spells.js): the same wind-up, name, cooldown and staggered first cast, so a viewed hunt
and a closed one play it alike. Its row says more than a spell's:

  counter   the ability id (src/data/abilities.js) that stops it
  shape     a spell's shape, or 'strike' (one hero, no ground marked: the caster's target, with `aim: 'front'` the party's tank while one
            stands, so the hero who can brace is the one it swings at, with `aim: 'weak'` the hero who is not a tank with
            the least of its Health left as it starts, or with `aim: 'back'` a hero who is not a tank, drawn as it lands), or 'self' (nobody is struck: it lays its status on the caster)
  lays      the statuses.js row its landing puts on every hero it reaches ('self': on the caster). The Counter takes it off
  tickPm    how much one tick of `lays` deals: permille of the caster's biggest normal blow
  healPm    how much one tick of `lays` heals the caster: permille of its max health
  hides     true: the caster can't be hit while it winds up, and heroes turn to the rest of the pull while any of it stands
  bracePm   the permille of the hit each hero it reaches takes while one of them holds the Counter's own status (a crushing blow and
            Stand Fast: the tank takes it for the heroes beside)
  belowPm   it starts only while the caster is under this permille of its max health; `abovePm` only while over it
  calls     the monster that joins the fight as it lands, `count` of them, as a boss's adds (they pay as adds do and leave on a reset).
            `alone: true`: not again while one of them stands. A creature that calls is a CALLER, which is how leash.js knows an add
            on a ground that names none
  turns     true: ATTACKS.gateMs pass before another monster of the fight starts one of these, so a pull of eight never does all eight

FOE_ATTACKS lists each creature's attacks in the order the Bestiary shows them, with what teaches the Counter: `risk`, one win at that Risk
(a boss: one attack a Risk), or `kills`, that many of it by one hero (a regular monster). What one hero learns, the account knows.
THE KILL NUMBERS are set by how often a normal party meets the creature: 1,000 for most, 200 for the rarest, below Level 40.

A MIRROR is a status (statuses.js `mirrors`: an element): an ability of that element does its wearer nothing and comes back at the caster for
`tickPm` of the wearer's blow. A basic attack, a tick and any other element land. Its Counter goes through.

THE WAND'S TWO: Hailfall and Fireball share a slot, and so do Ember Dart and Frost Lance (abilities.js `pair`), so each counts as the other's
Counter: a hero never carries both.

ATTACK_SWITCH.waiting: the bosses who stay as they were when the switch goes on. Take one off the list to turn him on.
A boss's three attacks replace his role's own wind-up on the ground, his room's spells when called, and in a Hall every spell he doesn't mark
on the floor (hall-formula.js).

A NEW ATTACK IS A ROW HERE, NOT CODE. Every number is the designer's, measured with test hunts (the board's section).

PURE ESM. Data only.
```

```text
src/core/hunt/foe-attacks.js — THE ATTACKS WITH A COUNTER, IN THE FIGHT (src/data/foe-attacks.js holds the rows and says what each field is)

monster-spells.js runs an attack as it runs any spell: its cooldown, its first cast's wait, its wind-up and its landing. This file holds
what only an attack does:
  placed        what its cast carries: the Counter (`counter`), the hero a strike is aimed at (`t`), and `hide` while it can't be hit
  meets         is this ability the Counter asked for: that one, or the other half of its pair
  ready         may it start now: its health lines (`belowPm`, `abovePm`), and nobody it called still standing (`alone`)
  thrownBack    an ability of a mirror's element: nothing to the wearer, a blow back at the caster
  takeTurn      one `turns` attack at a time in a fight: a start puts ATTACKS.gateMs on every other one's wait, whoever holds it
  struckBy      whom a strike lands on: the hero it was aimed at (`aim: 'front'`: the tank), or (`aim: 'back'`) one who is not a tank, drawn as it lands
  attackHit     the biggest blow its damage is a share of: the caster's, less where the Risk softens attacks (danger.js RISKS attackPm: Careful)
  layAttack     the status its landing leaves, on every hero it reached or on its caster
  bracedAgainst does hero h brace it: it holds its Counter's own status (Stand Fast's), so every hero the blow reaches takes the share
  counterLands  a hero's cast reached a monster: the Counter ends the attack it is winding up, or takes its status off
  counterLifts  a hero's cast reached the party: the Counter takes the party's status off, every hero's at once
  answers       would this cast stop an attack now? Then its cooldown does not hold it back: a Counter is always ready for its own attack
  noEffect      the wrong ability met an attack (Stagger at its wind-up, a Parry under its blow): it changes nothing, and says so
Every one is a `counter` event (events.js), so the fight, the log and the Hunt Report read one line.

NOTHING NEW IS PERSISTED: a wind-up is the caster's `cast`, a wait its `spellCds`, a state a row of `statuses`, all on the world already, so a
viewed hunt and a closed one play the same attack and a settle cut never repeats or loses one.

DICE: one `sc.rng.int` for a strike at the back row, as it lands. Nothing else draws.

PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
```

```text
src/core/attack-lore.js — WHAT A PLAYER HAS LEARNED OF A CREATURE'S ATTACKS (owner 2026-12-23; the attacks: src/data/foe-attacks.js)

A BOSS teaches one attack a Risk: "you learn the bosses secret for beating it one time in easy, one time in steady and one time in bold". A
win is his fall in a hunt on that Risk, at any Depth, counted for every hero of the party (countKill's own rule), each its own row of
player_progress: `ev:boss_win:<risk>:<boss>`, kind 'stat', for good. A REGULAR MONSTER teaches its one attack at its kill count, off the
kill counter the settle already keeps (goals.js bestiaryKey).

THE WHOLE ACCOUNT LEARNS. The server's read (hr_boss_lore) gives an account's wins, a hero's most and never a sum: a party's one win is a row
on each of its heroes. A regular monster's kills are likewise the hero's with the most. Nothing here pays anything: it is what the Bestiary
may name, and a Counter works whether or not it is learned.

Pure: no DOM, no clock, no rng. The counter is fed by the kill (hunt-rewards.js). The page that names what is learned is not built: it asks each attack's `risk` or `kills`
(foe-attacks.js) against these rows.
```
