#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-live.mjs — THE BROWSER'S LIVE HUNT IS THE SERVER'S HUNT, PREDICTED.
//
//   node tests/hunt-live.mjs            the rules
//   node tests/hunt-live.mjs --mutate   every planted defect must turn its rule RED
//   node tests/hunt-live.mjs --mutate --only LV-HOLD   just the mutants whose name holds that text
//   node tests/hunt-live.mjs --mutate --shard=K/N      every Nth mutant from the Kth (smoke.yml's artisan-selftest and -2)
//
// mutant-anchors: src/hunt-view/live-engine.js src/hunt-view/cast-view.js src/core/combat-sim.js supabase/functions/hr-accrue/hunt-settle.js supabase/functions/hr-accrue/accrue-hunt.js src/hunt-view/timeline.js src/core/hunt/roles.js src/core/hunt/targeting.js src/core/member.js src/core/hunt/pull-cycle.js src/core/hunt/leash.js src/core/hunt/boss-phases.js src/core/hunt/damage.js src/core/hunt/monster-spells.js src/core/hunt/marks.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/ and the edge
// mutant-rule-functions: rules
// mutant-runner-functions: mutate main
//
// Option B (Tyler 2026-10-19). The edge settles a hunt instance in commits of at
// least 15 s (accrual.js accrueHunt); the browser runs the same engine live from
// the server's start point (hunt-settle.js huntLive) with the combat seeds the
// server sends (src/hunt-view/live-engine.js).
//
//   LV-D  DETERMINISM: from the same start point and seeds, the browser's swings
//         produce byte-identical tracks and events to the server's commits, and its
//         world hash matches every commit's hunt_check, across seed refreshes, for
//         N seconds of a solo hunt and of a two-hero party (whose both heroes stand
//         in the instance for the whole run).
//   LV-L  LOOT IS NOT FORESEEABLE: the drops the browser's engine would roll (its
//         member sinks) are not the drops the server's commits paid; hunt_live
//         carries no drop-stream seed. (Mutant: drops rolled on the combat stream.)
//   LV-M  MELEE HOLDS: the engine's lone knight changes tile no more often per kill than the
//         frozen sim's (measured) and almost never steps back and forth between swings (a step out and
//         straight back with no kill between; in to pull and out once the pack is dead is not one).
//   LV-CALL A CALLED ROOM, VIEWED: the browser plays his two lines and his adds as the server's commits do, to the kill.
//   LV-DOWN EVERY PACK DOWN, THE LEADER WALKS ON (report #69): a knight that outruns the Cellar's respawn
//         never stands on the pocket it cleared, browser closed (every swing's commit) and viewed (every
//         commit matches the prediction).
//   LV-P  PARTY PRIVACY (Tyler 2026-10-20): a peer's row is exactly its frozen numbers
//         (src/core/member.js FROZEN_KEYS / FROZEN_SESSION_KEYS): no skills, gear, perks,
//         buffs, purse, premium or bestiary; the viewer's own row stays whole.
//   LV-OWN A NEW PARTY'S FIRST HUNT, VIEWED (Tyler 2026-12-29, heroes jumping): the player's own heroes come with their whole setup, so the
//         browser foresees the Levels and skills all four gain and every commit matches; another player's hero stays frozen.
//   LV-LEVEL A LEVEL IS NO CHANGED SETUP (2026-12-31, live-setup.js): a new party's start points, each hero built at its window's Level as the server
//         builds it (its start bar, auto-spend's Talents), read as the setup the prediction runs through every Level it gained itself. A Talent the
//         player learned, a setting and a Level from outside the hunt are each another setup, which restarts the view.
//   LV-K  THE LEADER CHOOSES (Tyler 2026-10-20): a party whose leader (seat 1, a peer of the
//         viewer) picked 7 and the viewer 3 runs 7 on the server, and the viewer's browser
//         predicts that pull (every commit matches): the peer's frozen hero carries `lead`.
//   LV-ROSTER THE PARTY AS IT STANDS, VIEWED (KNOWN-F1, 2026-11-18): a ranger on her default settings follows beside her tank
//         and kites from the boundary his hunt ends, on the server's commits and in her browser: every commit matches.
//   LV-B  A FULL BOX IS PULLED, VIEWED (Andy 10-20): a Thicket duo at its leader's 8 (the member never
//         picked) pulls the designer's ring of 8 from its edge and kills it; every commit matches.
//   LV-OPEN THE OPEN GROUND (Tyler + Andy 10-25: "the tank doesn't stand next to the wall"): a lone tank pulls the
//         cellar's first pack of 8 from the pack area's edge; browser closed, every server commit from 32 s has all 8
//         of his tiles held by his pack (7 before) and he stands on open ground (roles.js roomAt: all 8 tiles fed, ROOM_MAX);
//         viewed, every commit matches the prediction (same tiles, same seed).
//   LV-RING THE RING'S ROOMY SIDE (Andy #64, "tank would have wanted to stand 1 sqm above"): at the Warrens' second
//         pocket a full ring (density 8) closes round its centre and the west edge, where the party walks in, feeds 7
//         box slots; the holder walks on to an edge that feeds 8 and pulls there. Browser closed: every server commit with
//         5+ of the pull on him at rest has all of them beside him (one or two queued before). Viewed: every commit matches.
//   LV-KITE A KITER'S PULL IS FOUGHT (Tyler 10-17: kiters never kite outside the area): a lone bow at the Warrens, pull 8, runs
//         round its pack to the area's edge and stays in it. Browser closed: no pack ever resets (seven in 120 s before, the
//         first 15 s in, each healing the pack to full). Viewed: every commit matches.
//   LV-PERK  CRAFTED SUPPLIES: what a crafted drink, meal, arrow or whetstone leaves lands with the browser closed, and the browser foresees it
//   LV-H  THE LOOK-AHEAD (Tyler 2026-10-20): hunt_live sends liveSeeds (16) combat seeds,
//         one constant (src/data/hunt-tuning.js) the edge reads (a leave lands in its exit window since
//         1191-leave-one-hero.sql, no longer at the look-ahead's end).
//   LV-T  A SECOND TANK FIGHTS: with the pack on the leader, the second shield hero walks to its own
//         target and lands >= 60% of the leader's blows, never 3 s+ with nothing engaged beside it;
//         ONE tank holds a lap (the monsters swing only at the lap's holder), and over two laps
//         the browser's engine shows no mid-lap steal and the second tank taking the next lap.
//   LV-W  A RESTARTED INSTANCE (no world, swing counter kept) predicts from its first swing and
//         its first commit matches (v0.2.20: the browser asked for seed 0 of a list from 40 and
//         never started).
//   LV-S  A SETUP CHANGED MID-HUNT, BROWSER CLOSED (r10, Andy): with nobody watching, settings
//         changed while the hunt runs reach the server's next commit (the hero unit carries them);
//         every start point keeps one setup until it changes (live-engine.js sameSetup: no restart
//         per commit) and names the new one after (the viewed half: tests/hunt-scene-live.mjs LV-14).
//   LV-$  THE PLAYER'S STORE FOOD (Tyler 2026-10-19: the bar slot picks the store item,
//         never the hunt): a tank with no food of its own and an "Any food" slot naming
//         Salted Trout buys Salted Trout and nothing else, on the server's commits (the
//         browser closed) and in the browser's prediction (viewed), every commit matching.
//   LV-SHOT-SKILL a slot's ammo the hero's skill can't use yet (Mithril Arrows, three Ranged under its gate): viewed and closed, neither
//             shot nor spent, the next slot flies, every commit matches (the settle half: tests/hunt-core/ranger-bar.mjs under-skill)
//   LV-CAST   what the bar says a cast does is what it lands, and asking never moves the prediction
//   LV-WAITS  a slot's words read the engine's own test of the prediction's world (src/shell/slot-waits.js): held on a lone monster, free on two,
//             nothing to judge between pulls, and asked on every tick no commit moves
//   LV-RANGER A RANGER'S BAR (Andy 2026-10-23, Fremulon): a bow with NO ammo worn, a Copper Whetstone
//         slot ahead of its arrows: it shoots only its arrows (never the whetstone) and Precision Shot
//         casts on them, on the server's commits (browser closed) and in the prediction (viewed).
//   LV-NOFIGHT A HERO WHO CAN'T FIGHT GOES HOME (designer 10-31): a bare bow with the store shut ends no_fight at its
//         span on the server's commits; viewed, the prediction stops there too and every commit before it matches.
//   LV-NOKILLS A HUNT THAT LANDS BLOWS BUT NEVER KILLS GOES HOME (the designer's B-08): a Careful Level 1 tank in the Wyvern Roost ends
//         no_kills at its span, on 16 s commits and on one long one alike; viewed, every commit before it matches. Played on the stall as it
//         was before NK-1 (M.STALL: DANGER.woundsMs planted to 0), since a fall back that keeps the wounds lets that tank kill.
//   LV-WOUNDS A FALL BACK KEEPS THE PACK'S WOUNDS (the designer's NK-1): the same tank on the shipped rule falls back, the pack walks home
//         hurt for DANGER.woundsMs and it comes back to kill; on 16 s commits and on one long one alike; viewed, every commit matches.
//   LV-FREE-SHOT A BOW ALWAYS HAS ITS FREE ARROWS, A CROSSBOW ITS BOLTS (2027-01-01): with none in the bag, or nothing loaded, the hero fights:
//         on the server's commits (browser closed), and viewed, every commit matching.
//   LV-YARD THE YARD NEVER ENDS FOR NO BLOWS (Tyler 2026-11-16: a yard session ended no_fight at ten minutes): a bare bow (nothing
//         loaded, an empty bag and bar, the store shut) and one with forty arrows at the Ranged yard and a Mage with no runes at the Magic yard play past the
//         no-fight span. Browser closed: no end, the hero's blows land on the dummy, the skill keeps paying. Viewed: every commit matches.
//   LV-SPELL A MONSTER'S GROUP STRIKE (Tyler 2026-11-08, lane/b-area-engine): every hero of a party of four, and a lone hero, is struck
//         at every landing wherever it stands, on the server's commits (browser closed); viewed, every commit matches and the browser
//         plays the server's own marks; a frost-resisting tank (gear resistPm, carried to a peer's browser in its frozen row) takes half.
//   LV-STAGGER THE FIRST CAST'S STAGGER, BOTH PATHS (Tyler 2026-11-08, lane/d-spell-tuning's SPELL_STAGGER): a pack of casters does not open
//         with every cast at once. Browser closed: on the server's commits the casters' first casts start at different instants, and the
//         same seed gives the same casts again. Viewed: every commit matches the prediction and the browser's casts are the server's, start
//         for start (the wait is drawn on the swing's own dice, which both sides hold).
//   LV-KINDS THE KRELL'S HOLD MONSTER KINDS, BOTH PATHS (the design's engine pieces 2, 3 and 4): a Cellar wasp that shoots from range, a
//         slime that mends its pull, and two Melee heroes that name a kind first. Browser closed: the server's commits show each (most wasp
//         blows from range, mends landed, the wasp-first hero on a wasp). Viewed: every commit matches, every mend and wasp blow is the
//         browser's, and a peer's kind first reaches the browser in its frozen row. Each rule's mutants: tests/hunt-core/monster-kinds.mjs.
//   LV-AREA A HERO'S AREA ABILITY, BOTH PATHS (Tyler 2026-11-08, lane/b-area-set): a sword with Cross Cut beside a tank, watched by
//         the TANK, so the caster is the browser's frozen peer. Browser closed: the server's commits cast it and it strikes for a share of
//         the caster's own blow; a hero under its unlock level never casts it. Viewed: every commit matches the prediction both ways (the
//         peer's level and its largest blow reach the browser in its frozen row). The hammer's alone (owner
//         2026-12-23): a club at its unlock in the Thicket's full box casts it on its own rule, each cast on 3 or more, and the tank's sword
//         and shield with the same slot never does, both paths.
//   LV-TANK THE TANK RUNE SPELLS, BOTH PATHS (Tyler 2026-11-19, lane/b-tank-runes): a sword and shield with Frost Slam and Shelter on the
//         store's Plain runes in the Thicket's full box, watched by its partner (the tank is the frozen peer). Browser closed: Frost Slam
//         chills with no blow, Shelter shells both heroes. Viewed: every commit matches. Alone (party only) it casts neither, both paths.
//   LV-RR THE PARTY'S RARE ROLL IS THE SERVER'S (Tyler L8; rulings: loot rolls use a server-only
//         stream): with every monster carrying rare rows, the server's commits roll rares
//         (`rare_roll`, each Crown Shard to its winner) and the browser's prediction, which
//         runs the loot stream on a constant, never feeds a `rare_roll` of its own; and every
//         commit still matches the prediction (the roll's rotation is server-only: world-state.js
//         reconcileText leaves it out of the reconcile key, so an hourly party Rare never re-seeds).
//   LV-G  A LONG HUNT COSTS WHAT A SHORT ONE DOES: per settle, the server's input, stored world
//         and engine work in a 40-min hunt's last 10 min stay within 2x its first 10 min's; the
//         browser holds at most 2x the look-ahead in combat seeds (they grew with the hunt's age).
//   LV-Q  ONE DEATH STOPS THE PARTY: from the sub-step a hero dies nobody acts again, browser
//         closed and viewed (live v0.2.23, Andy: "2nd char starts to run away after death").
//   LV-HOLD ONE TANK HOLDS (Tyler 2026-10-22): the leader's pick holds every lap from the first, browser
//         closed (the server's commits) and viewed (every commit matches; a peer's frozen hero carries
//         `hold`); a change mid-hunt takes force at the lap boundary, never mid-lap.
//   LV-N  A RESTART NAMES WHAT IT PLACES (Andy 10-22, null sprites): a reseed drawn before the start
//         point's next swing (it runs none) still gives every unit it places a kind and a bar, and a unit
//         spawning in a catch-up's last swing after the eased instant is named too (Andy #65).
//   LV-4P ANDY'S OWN PARTY, EVERY HERO VIEWED (#64/#65, live v0.2.45 "match 0"): four heroes at
//         the Warrens on their default bars (scaled spells, store runes, food, drink; a Ranger's carried and
//         bought arrows): viewing each in turn, every commit matches the prediction; the server's commits
//         are the same with the browser closed (a peer's frozen `lv` and `shots`, src/core/member.js). Each viewed as a party of four
//         players (the other three frozen) and once as one player's own four (all whole, LV-OWN); LV-4S the same.
//   LV-4S THE SAME FOUR ON THE DANGER SCALE, EVERY HERO VIEWED (lane/viewed-caster-desync): on Steady the Warrens' swings read the ground's
//         formula rows and a peer's frozen rolls are priced against them (combat-sim.js fightRows), never the catalogue's: viewing each in
//         turn, every commit matches; the server's commits are the same with the browser closed, the casters' basic blows landing.
//   LV-PULL THE HOLDER PULLS (bug #61, Andy's party): under Take turns the lap's holder, under "One tank
//         holds" the pick, switched only when the lap ends; no tank yanks a pack, browser closed and viewed.
//         Viewed for the closed half's 1,500 s: a peer's Level or skill gained mid-hunt (Eddie's Melee 42) is named
//         by the next commits' peer keys (hunt-settle.js huntPeerKeys) and the prediction restarts on it, so every
//         commit matches (it left the server's world 150 s after the level while it kept the old row).
//   LV-TGT "STRONGEST" AND "FOLLOW" ON A MIXED PACK (Andy a08): a follower stands on the leader's monster, a
//         Strongest hero on the strongest kind engaged, browser closed (the server's boundaries) and viewed (every
//         commit matches; the browser plays their blows as the server's commits hold them).
//   LV-ROWS A DANGER STEP'S ROWS, WATCHED (re-aimed from LV-DIAL and LV-SCALE, which left with the tiers and the scaled hunts): a pair
//         three steps deep on the Muster Barrows, viewed from the member: every commit matches, and every monster the server's world
//         stands carries its ground's formula row through the step's dial (never the catalogue's row, never the ground as built).
//         (LV-TIER, a harder tier watched, left with the tiers: LV-STEPS plays the scale's dial both paths.)
//   LV-EVENT A LIVE EVENT, VIEWED (lane/c-live-events; src/core/live-events.js): a pair on the Cellar, the peer leader's account inside a
//         +25% Level XP window for 40 s of the run (the server's windows on the start point, hunt_live.instance.live_xp): every commit
//         matches, every `xp` event the server played is the browser's (the event's part `ev` included), a kill pays its dial by its own
//         time (inside the window only, the windowless viewer never), and the leader's Level XP over the window is the event's x1.25.
//   LV-R  RECONCILE: a prediction forced off the server's world is judged
//         `diverged` at the next commit, and the reseed eases every unit onto its true
//         tile with no frame moving a unit more than one tile.
//   LV-FX THE EFFECTS BESIDE THE LEVEL (owner 2026-12-23): each effect stands from its blow to its end, names the item that laid it, and the item's own wait
//   LV-HUD THE HUD BETWEEN SAVES (lane/c-settle-flush): the prediction's ledger of the viewer's Level XP between two saved points is
//         what the save reaching the second credits, window for window, and it counts the kills the viewer stood in the world for.
//   LV-CLASS PARTY LEVEL XP (Tyler 2026-10-31: better only with different classes): a mixed pair earns the table's
//         factor and a same-class pair its own smaller cell, on the server's commits (browser closed, one long settle) and
//         viewed (the prediction's own `xp` events), the same XP on every path; every commit matches. The swing the
//         prediction runs past the last commit shows what the server's next commit pays.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job artisan-selftest, step "Hunt live view"):
//  MOVED HERE FROM client-guards 2026-10-24: client-guards ran 20.3-20.9 min of
//  its 24 (87%) on runs 40034325773..40043808165, this step 500-546 s of it; this
//  job ran 2.7-3.6 min of 56. Node only, no browser, no database: any job serves.
//  client-guards ~11.8 min (49%), this job ~12.7 min (23%).
//  The live view (option B, 2026-10-19): the browser's swings are the server's (determinism over
//  commits and seed refreshes, solo and party), loot is not foreseeable from what the browser
//  holds, a divergence eases back, and a melee hero holds its tile like the sim's.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { restateSkills } from '../tools/balance-sim/skill-lines.mjs';
import { NO_FREE_SHOT } from './_no-free-shot.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FN = 'supabase/functions/hr-accrue';
const clone = (o) => JSON.parse(JSON.stringify(o));
const SECRET = '-4611686018427387904';
const T0 = Date.UTC(2026, 9, 19, 15, 33, 17, 447);

/* THE PRACTICE CELLAR: these rules are measured on two packs that come back (three rats, a slime and a wasp) on the Mill Cellar's map. The Cellar
   a player meets is five rooms in order that end with the Gnawler (The First Adventure, 2026-12-25; its own rules are tests/first-day.mjs),
   where no rule could be watched for ten minutes. So the engine runs from a copy of the tree with the ground's row planted back to the two packs. */
const PRACTICE = Object.freeze([
  "    pockets: Object.freeze([\n      /* FIVE ROOMS IN ORDER", "    respawnMs: 32000,",
  "    pockets: Object.freeze([\n      pocket([15, 5, 21, 10], ['rat', 18, 7], ['rat', 19, 6]),\n      pocket([4, 5, 10, 10], ['rat', 7, 8], ['slime', 8, 6], ['hive_wasp', 5, 6]),\n"
  + "    ]),\n    route: Object.freeze([0, 1]),\n",
]);
/* `ships`: the Cellar as it ships, over the sources of `from` (a mutant's tree) */
function practiceTree(ships = false, from = ROOT) {
  const base = mkdtempSync(join(tmpdir(), 'hr-live-'));
  cpSync(join(from, 'src'), join(base, 'src'), { recursive: true });
  cpSync(join(from, 'supabase', 'functions'), join(base, 'supabase', 'functions'), { recursive: true });
  const f = join(base, 'src/data/hunt-grounds.js');
  if (ships) { cpSync(join(ROOT, 'src/data/hunt-grounds.js'), f); return base; }
  const src = readFileSync(f, 'utf8'), a = src.indexOf(PRACTICE[0]), b = src.indexOf(PRACTICE[1], a);
  const door = /    \/\* [^\n]*\*\/\n    partyEndsAtLevel: \d+,\n/;
  if (a < 0 || b < 0 || !door.test(src)) { console.error('harness: the Mill Cellar row of hunt-grounds.js reads otherwise; plant the practice packs again'); process.exit(2); }
  writeFileSync(f, (src.slice(0, a) + PRACTICE[2] + src.slice(b)).replace(door, ''));
  return base;
}
async function load(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href);
  /* the engine's own instance of a src/** module: src/core imports src/data with the build's ?v= (CLAUDE.md §5) */
  const V = sourceQuery(base);
  return {
    ENGINE_MONSTERS: (await import(pathToFileURL(join(base, 'src/data/monsters.js')).href + V)).MONSTERS,
    /* the engine's own spell table (LV-SPELL plants a test row and takes it back) */
    ENGINE_SPELLS: (await import(pathToFileURL(join(base, 'src/data/monster-spells.js')).href + V)).MONSTER_SPELLS,
    /* the engine's own switch (the one row that turns every monster's spells on or off): LV-SPELL plays with it on, whichever way it ships */
    ENGINE_SPELL_SWITCH: (await import(pathToFileURL(join(base, 'src/data/monster-spells.js')).href + V)).SPELL_SWITCH,
    /* the engine's own first-cast stagger row (LV-STAGGER plays it as shipped) */
    ENGINE_SPELL_STAGGER: (await import(pathToFileURL(join(base, 'src/data/monster-spells.js')).href + V)).SPELL_STAGGER,
    ENGINE_ELEMENTS: await import(pathToFileURL(join(base, 'src/core/elements.js')).href + V),
    /* the engine's own dial reader, the Danger scale's dial and the ground's rows door (LV-ROWS reads a monster's health through them) */
    ENGINE_DIAL: await import(pathToFileURL(join(base, 'src/core/hunt/dial.js')).href + V),
    ENGINE_DANGER: await import(pathToFileURL(join(base, 'src/core/hunt/danger.js')).href + V),
    ENGINE_PLAY: await import(pathToFileURL(join(base, 'src/core/hunt/play-rows.js')).href + V),
    /* the engine's keyed-hall switch (rowsOf: a hall's table is no ground copy) */
    ENGINE_HALL: await import(pathToFileURL(join(base, 'src/core/hunt/hall-formula.js')).href + V),
    /* the engine's own ability rows (LV-AREA reads Sweeping Blow's unlock and share off them) */
    ENGINE_ABILITIES: (await import(pathToFileURL(join(base, 'src/data/abilities.js')).href + V)).ABILITIES,
    /* the engine's own blow and to-hit (deadlyRows builds its rows with them) */
    ENGINE_COMBAT: await import(pathToFileURL(join(base, 'src/core/combat.js')).href + V),
    HGR: await u('src/data/hunt-grounds.js'),
    base,
    AC: await u(FN + '/accrual.js'),
    HS: await u(FN + '/hunt-settle.js'),
    LE: await u('src/hunt-view/live-engine.js'),
    CV: await u('src/hunt-view/cast-view.js'),
    EV: await u('src/core/live-events.js'),
    HSD: await u('src/data/hunt-sessions.js'),
    DG: (await u('src/data/danger.js')).DANGER_GROUNDS,
    TL: await u('src/hunt-view/timeline.js'),
    HT: await u('src/core/hunt-track.js'),
    HG: await u('src/core/hunt-ground.js'),
    /* the box's room (roles.js roomAt: terrain and leash only), LV-OPEN reads the holder's tile with it */
    RO: await u('src/core/hunt/roles.js'),
    GR: await u('src/core/hunt/grid.js'),
    LS: await u('src/core/hunt/leash.js'),
    SPAWN: await u('src/core/hunt-spawn.js'),
    RD: Object.assign({}, await u('src/core/roads.js'), { disciplineOf: (await u('src/data/hunt-roles.js')).disciplineOf }),
    SB: await u('src/data/supply-basics.js'),
    XP: await u('src/core/xp.js'),
    MB: await u('src/core/member.js'),
    HR: await u('src/data/hunt-roles.js'),
    DZ: await u('src/core/hunt/danger.js'),
    TUNE: (await u('src/data/hunt-tuning.js')).HUNT_TUNING,
    CB: (await u('src/core/combat.js')).COMBAT_BALANCE,
    WS: await u('src/core/hunt/world-state.js'),
    ITEMS: (await u('src/data/items.js')).ITEMS,
    MONSTERS: (await u('src/data/monsters.js')).MONSTERS,
  };
}

/* One member's engine input, in the shape hunt-settle.js memberInput builds. */
function memberOf(M, user, seat, role, level, options = {}) {
  const basics = {};
  for (const b of M.SB.BASIC_SUPPLIES) basics[b.id] = { kind: b.kind, price: b.price, heals: b.heals || 0, mana: b.mana || 0, partner: b.partner };
  const weapon = { tank: 'bronze_sword', melee_dps: 'stone_maul', ranger: 'shortbow' }[role] || 'bronze_sword';
  const L = level || 6;
  return {
    key: user + ':0', user, slot: 0, seat, unitId: null, sessionId: 's-' + user, version: 1, huntId: 'mill_cellar',
    huntSession: { id: 's-' + user, instanceId: 'i-live', huntFromMs: T0, nextSwingAtMs: T0, swingIndex: 0, bag: { cooked_shrimp: { loaded: 30, left: 30, essential: true } },
      staminaMs: 8 * 3600000, staminaMaxMs: 8 * 3600000, basics,
      goldFloor: 0, supplySource: 'mine', onEmpty: 'switch', cover: {} },
    skills: { melee: M.XP.skillXpForLevel('melee', L), defense: M.XP.skillXpForLevel('defense', L), ranged: M.XP.skillXpForLevel('ranged', L), magic: 0, inner_flame: 0 },
    levelXp: M.XP.charXpForLevel(L), xpFrac: null, hp: 1e6, gold: 500, equipment: role === 'tank' ? { weapon, shield: 'practice_shield' } : { weapon }, inventory: {}, buffs: [], perks: null,
    deathsTodayBefore: 0, deathsLifetimeBefore: 0, hearthfindReady: false,
    /* THE PARTY'S ONE RULE said All come home (1093-party-rule.sql: the leader's line, read into every hero's leaveTogether); a partner's
       death sends nobody home since lane/bag-full-party (hunt-sessions.js ENDS_ALONE), so LV-E ends its viewer by its own stamina. */
    /* (the SHIELD makes the tank, Tyler 2026-10-23: a tank's key is the shield's, a sword alone plays Melee damage) */
    hero: M.SPAWN.heroSetup({ weaponType: role === 'ranger' ? 'ranged' : role === 'melee_dps' ? 'hammer' : 'shield', options, bar: [], partyRoles: ['tank', 'melee_dps'], leaveTogether: true }),
  };
}

/* A DEADLY CASE BUILT FROM DATA (LV-Q; tests/perf-budget.mjs's death scene). Every monster the ground of `hunt` fields,
   priced as the engine prices a blow (combat.js monsterMaxHit, monsterAccuracy): a blow of at least 1/`share` of the max
   HP of `mi` and, when `hit` is given, a to-hit of at least `hit` against its defence (member.js memberSide, the settle's own numbers). Only ever
   raised, never the rows' own numbers, so a ground the formula softens or reshapes still kills. `put()` and `back()` lift
   and restore the engine's own rows (and this harness's copy); `rows` is what to lift on another copy (the page's). */
function deadlyRows(M, hunt, mi, o) {
  const share = (o && o.share) || 6, hit = o && Number.isFinite(o.hit) ? o.hit : null;
  const side = M.MB.memberSide(mi, { items: M.ITEMS });
  const hp = side.state.playerMaxHp, def = side.member.snapshot(side.state).def;
  const kinds = [...new Set(M.HG.huntGroundOf(hunt).ground.pockets.flatMap((p) => [...(p.spawns || []), ...(p.pack || [])].map((s) => s.monster || s)))]
    .filter((k) => M.ENGINE_MONSTERS[k]);
  const C = M.ENGINE_COMBAT, rows = {}, was = {};
  for (const id of kinds) {
    const r = M.ENGINE_MONSTERS[id];
    let atk = r.atk || 1;
    while (C.monsterMaxHit({ ...r, atk }) * share < hp) atk++;
    /* the to-hit is the row's aim on the ratio (src/data/to-hit.js): raised until it lands `hit` on this defence, never past the rail */
    let aim = r.aim || 1;
    if (hit !== null) while (C.monsterAccuracy({ ...r, atk, aim }, def) < Math.min(hit, 0.97) && aim < 1e6) aim = Math.ceil(aim * 1.05) + 1;
    rows[id] = aim !== r.aim ? { atk, aim } : { atk };
    was[id] = { atk: r.atk, aim: r.aim };
  }
  const set = (list) => { for (const [id, x] of Object.entries(list)) for (const row of rowsOf(M, id)) {
    for (const [k, v] of Object.entries(x)) { if (v === undefined) delete row[k]; else row[k] = v; } } };
  return { rows, hp, def, put: () => set(rows), back: () => set(was) };
}

/* The server: the instance row and its members, settled by accrueHunt in commits. */
function server(M, mis, o) {
  /* `o` (tests/hunt-scene-live.mjs LV-9): another ground, instance id and start instant */
  const hunt = (o && o.hunt) || 'mill_cellar', t0 = (o && o.t0) || T0;
  const where = M.HG.huntGroundOf(hunt);
  /* A GROUND WITH AN EXIT (hunt-grounds.js endsAtLevel: the Mill Cellar's hunt ends `outgrown` at Level 5, lane/d-first-day-path): these rules
     stand their heroes there with skills at Level 6 to 40, so each hero's Level XP stands at the bottom of the Level under the exit, its skills
     as the rule set them (a yard-trained hero: Level XP comes from kills only), and the hunt plays as it always did. The exit is LV-OUTGROWN's
     subject (o.exit: the heroes keep the Level the rule gave them). */
  const exitAt = where && Number.isInteger(where.ground.endsAtLevel) && !(o && o.exit) ? where.ground.endsAtLevel : null;
  if (exitAt !== null) for (const mi of mis) if (M.XP.charLevelFromXp(mi.levelXp) >= exitAt) mi.levelXp = M.XP.charXpForLevel(exitAt - 1);
  const inst = { id: (o && o.id) || 'i-live', hunt, world: null, settled_to_ms: t0, next_swing_at_ms: t0, world_swing: 0, secret: SECRET };
  const drops = {}, buys = {};
  return {
    inst, drops, buys,
    live: (user, slot) => M.HS.huntLive(inst, mis, user, slot || 0),
    /* The window to `to` run and not saved, as the edge runs a confirm (hunt-settle.js confirmed): its answer and the check of the world it reached */
    peek(to) {
      const peers = M.HS.huntPeerKeys(inst, mis);
      const r = M.AC.accrueHunt({ instance: { id: inst.id, nextSwingAtMs: inst.next_swing_at_ms, world: inst.world, worldSwing: inst.world_swing },
        window: { fromMs: inst.settled_to_ms, toMs: to }, secret: SECRET, ground: where.ground, grid: where.grid, items: M.ITEMS, monsters: (o && o.monsters) || M.MONSTERS, members: mis });
      return r.accrued ? { out: r, check: M.HS.huntCheckOf(inst, r, peers) } : null;
    },
    commit(to) {
      /* `o.endsOut` (tests/perf-budget.mjs's death scene): a member whose hunt ENDED is out of the instance, as on the edge (an ended session is
         settled no more), instead of being seated again with a fresh unit at the next commit (a died tank came back and had to die twice) */
      const live = o && o.endsOut ? mis.filter((m) => !m.endedReason) : mis;
      /* the peers' keys at the window's start, read before it runs, as the edge's settleOnce reads them */
      const peers = M.HS.huntPeerKeys(inst, live);
      const r = M.AC.accrueHunt({ instance: { id: inst.id, nextSwingAtMs: inst.next_swing_at_ms, world: inst.world, worldSwing: inst.world_swing },
        window: { fromMs: inst.settled_to_ms, toMs: to }, secret: SECRET, ground: where.ground, grid: where.grid,
        items: M.ITEMS, monsters: (o && o.monsters) || M.MONSTERS, members: live });
      if (!r.accrued) return null;
      const tl = M.HT.huntTimeline(r.track, r.events, inst.settled_to_ms, r.settledTo, to, r.units);
      for (const p of r.members) {
        const mi = mis.find((x) => x.key === p.key);
        const h = p.hunt;
        mi.huntSession = Object.assign({}, mi.huntSession, { swingIndex: h.swing_to, nextSwingAtMs: Date.parse(h.next_swing_at), staminaMs: h.stamina,
          bag: Object.fromEntries(Object.entries(mi.huntSession.bag).map(([id, l]) => [id, { ...l, left: (l.left ?? l.loaded) - (h.uses[id] || 0) }])) });
        mi.unitId = h.unit_id; mi.hp = p.delta.hp;
        if (o && o.endsOut && h.ended) mi.endedReason = h.ended;
        for (const [k, v] of Object.entries(p.delta.xp || {})) mi.skills = { ...mi.skills, [k]: (mi.skills[k] || 0) + v };
        mi.levelXp += p.delta.level_xp || 0;
        mi.gold += p.delta.gold || 0;
        for (const [id, n] of Object.entries(p.delta.items || {})) drops[id] = (drops[id] || 0) + n;
        for (const [id, n] of Object.entries(h.buys || {})) buys[id] = (buys[id] || 0) + n;
      }
      inst.world = r.world; inst.settled_to_ms = r.settledTo; inst.next_swing_at_ms = r.settledTo; inst.world_swing = r.worldSwingTo;
      /* `events`: the window's every event, unbounded (the timeline keeps the last MAX_EVENTS: a long commit's is cut from the front) */
      return { tl, events: r.events, ends: r.members.map((p) => p.hunt.ended).filter(Boolean), check: M.HS.huntCheckOf(inst, r, peers) };
    },
  };
}

/* N seconds of one instance: the browser predicting swing by swing, the server committing every 16 s. */
function run(M, mis, spanMs, opt) {
  const o = opt || {};
  const srv = server(M, mis, o.server);
  /* each hero's Level XP as the server seated it (a ground's exit re-seats an unscaled hero under it): what a run's Level XP is gained from */
  const levelXp0 = mis.map((mi) => mi.levelXp);
  const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: (o.server && o.server.monsters) || M.MONSTERS });
  const startPoint = () => srv.live(o.viewer ? o.viewer.user : mis[0].user, o.viewer ? o.viewer.slot : 0);
  E.seed(startPoint());
  const fed = { steps: [], events: [] };
  const heroesSeen = new Map();
  const verdicts = [];
  /* the commits at which a peer's frozen row had moved (live-engine.js peersStale), each a restart from the start point */
  const refreshes = [];
  const every = o.commitMs || 16000;
  let starvedMs = 0;
  for (let t = T0; t <= T0 + spanMs; t += 100) {
    E.advance(t, (b) => {
      for (const s of b.track) fed.steps.push(s);
      for (const e of b.events) fed.events.push(e);
      if (o.feed) o.feed(b);
    });
    if (o.tamperAt && t === o.tamperAt) o.tamper(E, srv);
    if ((t - T0) % every === 0 && t > T0) {
      const c = srv.commit(t);
      if (c) {
        const v = E.reconcile(c.check);
        verdicts.push({ t, v, tl: c.tl });
        /* A PEER THAT FIGHTS OTHERWISE NOW (a Level or skill it gained): the page asks for a start point and restarts from it
           (live-link.js, tests/hunt-scene-live.mjs LV-37); here at once, from the server's start point at this commit. */
        if ((v === 'match' || v === 'ahead') && E.peersStale(c.check)) { refreshes.push(t); E.reseed(startPoint(), t, 0); }
        if (o.onCommit) o.onCommit({ t, v, c, E, srv });
      }
    }
    if (o.onTick) o.onTick({ t, E });
    if (!E.running()) starvedMs += 100;
  }
  return { srv, E, fed, verdicts, heroesSeen, starvedMs, refreshes, levelXp0 };
}

/* A MONSTER'S SWINGS, NEVER ITS SPELLS (lane/b-area-data: the monsters' spells on the real grounds). A spell's hits land in the
   sub-step its `spell_end` (why 'landed') closes, from its caster (monster-spells.js land: the caster swings in no sub-step of
   its windup), so `events` less every dmg and miss at that caster in that sub-step. A group spell strikes every hero by design
   (Tyler 2026-11-08): it is no swing off the lap's holder. */
/* A LAP BEGINS at the first pull of all, and at the first pull after the route's last pocket was pulled: the lap's boundary falls as that
   pocket clears (pull-cycle.js nextPocket, the holder turns there), so a pack on the way pulled before the next route[0] (pull-cycle.js
   packOnTheWay, the Sewer's bats after the King) is the new lap's, held by the new holder. Before 2026-12-06 a lap began at route[0]'s pull,
   and the bats, pulled by the second tank on his own lap, read as swings at him in the first tank's. Answers a test of one event. */
function lapCounter(route) {
  const last = route[route.length - 1];
  let prev = null;
  return (e) => {
    if (e.type !== 'pull') return false;
    const starts = prev === null || (prev === last && e.pocket !== last);
    prev = e.pocket;
    return starts;
  };
}
function swingsOnly(events) {
  const landed = new Set(events.filter((e) => e.type === 'spell_end' && e.why === 'landed').map((e) => e.u + '@' + e.atMs));
  return events.filter((e) => !((e.type === 'dmg' || e.type === 'miss') && landed.has(e.u + '@' + e.atMs)));
}

/* Run `fn` with no monster casting (the engine's own rows: LV-SPELL's table, put back after), for an arm whose subject is not
   the spells and whose party cannot live through them. */
/* THE WARRENS' FIVE AS THEY STOOD BEFORE 2026-11-19 (set/v0.2.141's rows, before monsters a little harder): LV-PULL's balance-blind arm plays them.
   Their XP is the rows' as the arm last passed (set/v0.2.142, before lane/d-142-rulings' XP a kill x0.88): a kill's XP moves when a Level lands,
   and a Level moves the laps, so a balance-blind arm holds it too. Their to-hit is the rows' own aim and evasion (src/data/to-hit.js, 2026-11-20): an aim
   ported to land their old baseAcc on the reference hero (50 to 86) left the pull leader off the holder at 603 of 750 commits (Take turns). */
const WARRENS_BEFORE_STEP = Object.freeze({
  goblin_scavenger: { hp: 147, atk: 18, xp: 659 }, goblin_skulker: { hp: 122, atk: 22, xp: 689 }, goblin_digger: { hp: 206, atk: 17, xp: 1079 },
  hobgoblin_foreman: { hp: 312, atk: 23, xp: 1815 }, chief_coppercap: { hp: 1096, atk: 28, xp: 6975 },
});
/* EVERY COPY OF A MONSTER'S ROW AN IN-PLACE EDIT MUST REACH: the `books` the arm names (the engine's ?v= table and the plain one the live
   engine is handed), then the engine's GROUND COPIES (play-rows.js huntPlayOf, groundDropsOn). Since every open ground carries its sealed
   cache (1438-ground-caches.sql, lane/hunt-drops-3) a monster on a ground plays that ground's copy of its row, built once a ground from the
   row as it stood: an edit of the books alone never reached the fight, and an edit in force when a ground was first played stuck there.
   Every ground's copy is built here before the first edit. A keyed hall's table (hall-formula.js) is no copy: its other rows are the
   catalogue's own, its bosses derived rows no arm edits. Distinct rows, so a relative edit (hp x10) lands once on each. */
const COPIES = new WeakMap();
function groundCopies(M) {
  if (COPIES.has(M)) return COPIES.get(M);
  const out = new Map();
  for (const g of Object.keys(M.HGR.HUNT_GROUNDS)) {
    const t = M.ENGINE_HALL.hallFormulaOn(g) ? null : M.ENGINE_PLAY.huntPlayOf(g).monsters;
    if (t) for (const [id, r] of Object.entries(t)) if (r && r !== M.ENGINE_MONSTERS[id]) { if (!out.has(id)) out.set(id, new Set()); out.get(id).add(r); }
  }
  COPIES.set(M, out);
  return out;
}
export function rowsOf(M, id, books = [M.ENGINE_MONSTERS, M.MONSTERS]) {
  return [...new Set([...books.map((b) => b && b[id]).filter(Boolean), ...(groundCopies(M).get(id) || [])])];
}

/* `fn` with these monsters' fields set on every copy of their rows (rowsOf), put back after */
function withRows(M, rows, fn) {
  const kept = Object.entries(rows).flatMap(([k, o]) => rowsOf(M, k).map((r) => [r, Object.fromEntries(Object.keys(o).map((f) => [f, r[f]]))]));
  for (const [k, o] of Object.entries(rows)) for (const r of rowsOf(M, k)) Object.assign(r, o);
  try { return fn(); } finally { for (const [r, o] of kept) Object.assign(r, o); }
}

/* THE BUG #61 PARTY'S GEAR AS IT STOOD ON 2026-10-22 (LV-PULL's balance-blind arm, like WARRENS_BEFORE_STEP): the gear formula (lane/gear-catalogue-steps,
   src/core/gear-stats.js) re-cut these pieces by a point or two (Steel Sword atk 12 -> 14, str 10 -> 11). MEASURED on those numbers (lane/live-refresh-bug):
   under "Take turns" Eddie dies at 1,044 s, and server() never ends a dead member's hunt (it seats him again as a new unit), so every closed commit from there
   reads "off the holder"; viewed, Eddie's Melee 42 lands inside its own window (624-640 s), the server counts it from the next swing (combat-sim.js
   syncUnit) and one blow lands a point harder than the browser's frozen Eddie, so that commit is diverged before any commit can name his key. The
   page restarts on it (live-link.js: a diverged commit asks for a start point); run() restarts only on a matched one, so the rest read off and
   "refreshed at none". Not a page bug. Who pulls and holds is balance-blind: the party fights on its own day's numbers. */
const PARTY_61_GEAR = Object.freeze({
  steel_sword: { atkB: 12, strB: 10 }, iron_sword: { atkB: 7, strB: 6 }, iron_helm: { defB: 5 }, steel_helm: { defB: 10 },
  bronze_platebody: { defB: 6, rangeAtkB: -2, magicAtkB: -3 }, steel_platelegs: { defB: 15, rangeAtkB: -4, magicAtkB: -8 }, bronze_boots: { defB: 2, rangeAtkB: -1, magicAtkB: -1 },
  leather_helmet: { defB: 2, rangeAtkB: 2, magicAtkB: 0, critB: 0.004 }, leather_body: { defB: 3, rangeAtkB: 3, magicAtkB: -1, critB: 0.004 }, leather_boots: { defB: 1, rangeAtkB: 1, critB: 0.004 },
});
function withGear(M, rows, fn) {
  const kept = Object.entries(rows).map(([k, o]) => [k, Object.fromEntries(Object.keys(o).map((f) => [f, M.ITEMS[k][f]]))]);
  for (const [k, o] of Object.entries(rows)) M.ITEMS[k] = { ...M.ITEMS[k], ...o };
  try { return fn(); } finally { for (const [k, o] of kept) M.ITEMS[k] = { ...M.ITEMS[k], ...o }; }
}

function withoutSpells(M, fn) {
  const kept = Object.keys(M.ENGINE_MONSTERS).flatMap((k) => rowsOf(M, k, [M.ENGINE_MONSTERS]))
    .filter((r) => Object.prototype.hasOwnProperty.call(r, 'spells')).map((r) => [r, r.spells]);
  for (const [r] of kept) delete r.spells;
  try { return fn(); } finally { for (const [r, s] of kept) r.spells = s; }
}

function rules(M) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + ': ' + msg); };
  /* the engine's own stamp: the live engine re-times each step for drawing (live-engine.js timeSteps) */
  const key = (s) => s.u + ',' + s.x + ',' + s.y + ',' + (s.stampMs ?? s.atMs);
  const ekey = (e) => JSON.stringify(e);

  const cast = { solo: () => [memberOf(M, 'a', 0, 'tank', 6)], party: () => [memberOf(M, 'a', 0, 'tank', 6), memberOf(M, 'b', 1, 'melee_dps', 6)] };
  for (const [name, mis] of [['solo', cast.solo()], ['party', cast.party()]]) {
    const r = run(M, mis, 160000);
    /* THE SHORT LOOK-AHEAD NEVER STALLS: 16 seeds (32 s) outlive a commit every 16 s, and one every 30 s. */
    const late = run(M, cast[name](), 160000, { commitMs: 30000 });
    /* the control: commits further apart than the look-ahead DO stall, so the measure can see one */
    const starved = run(M, cast[name](), 160000, { commitMs: 48000 });
    ok('LV-D', starved.starvedMs > 0, `${name}: CONTROL: commits every 48 s never ran the 32 s look-ahead dry`);
    ok('LV-D', r.starvedMs === 0 && late.starvedMs === 0, `${name}: the prediction stalled out of seeds for ${r.starvedMs} ms (16 s commits) / ${late.starvedMs} ms (30 s commits)`);
    console.log(`  LV-D ${name} look-ahead: ${M.TUNE.liveSeeds} seeds; stalled ${r.starvedMs} ms at 16 s commits, ${late.starvedMs} ms at 30 s commits (control: ${starved.starvedMs} ms at 48 s)`);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-D', r.verdicts.length >= 9 && bad.length === 0, `${name}: ${bad.length} of ${r.verdicts.length} commits did not match the prediction (${bad.slice(0, 3).map((x) => x.t - T0 + ':' + x.v).join(', ')})`);
    const fedSteps = new Set(r.fed.steps.map(key)), fedEvents = new Set(r.fed.events.map(ekey));
    let missS = 0, missE = 0, nS = 0, nE = 0;
    for (const x of r.verdicts) {
      for (const s of x.tl.hunt_track) { nS++; if (!fedSteps.has(key(s))) missS++; }
      for (const e of x.tl.hunt_events) { nE++; if (!fedEvents.has(ekey(e))) missE++; }
    }
    console.log(`  LV-D ${name}: ${r.verdicts.length} commits, ${r.verdicts.filter((x) => x.v === 'match').length} matched; server ${nS} steps / ${nE} events, browser-missing ${missS} / ${missE}`);
    ok('LV-D', nS > 50 && nE > 50 && missS === 0 && missE === 0, `${name}: of the server's ${nS} steps and ${nE} events, ${missS} steps and ${missE} events were not the browser's`);
    if (name === 'party') {
      const heroes = new Set(r.fed.steps.filter((s) => [mis[0].unitId, mis[1].unitId].includes(s.u)).map((s) => s.u));
      ok('LV-D', heroes.size === 2, `party: the browser's instance moved ${heroes.size} hero(es), want both`);
    }
    if (name === 'solo') {
      /* LV-L: what the browser's engine would have dropped is not what the server paid. */
      const live = M.HS.huntLive(r.srv.inst, mis, 'a', 0);
      ok('LV-L', !JSON.stringify(live).includes('"r"') && live.seeds.domain === 's', 'hunt_live carries a drop-stream seed');
      const E2 = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
      const srv2 = server(M, [memberOf(M, 'a', 0, 'tank', 6)]);
      E2.seed(srv2.live('a'));
      /* The same span on both sides: the whole seeded look-ahead (liveSeeds swings), the server's windows end-exclusive. */
      const SPAN = M.TUNE.liveSeeds * M.CB.tickMs;
      for (let t = T0; t < T0 + SPAN; t += 100) E2.advance(t, () => {});
      const predicted = E2.predictedDrops();
      for (let t = T0 + 16000; t <= T0 + SPAN; t += 16000) srv2.commit(t);
      const paid = srv2.drops;
      ok('LV-L', Object.keys(paid).length > 0, 'the control: the server paid no drops in ' + SPAN + ' ms');
      console.log(`  LV-L: server paid ${JSON.stringify(sorted(paid))}; the browser's engine would have dropped ${JSON.stringify(sorted(predicted))}`);
      ok('LV-L', JSON.stringify(sorted(predicted)) !== JSON.stringify(sorted(paid)), `the browser's engine foresaw the server's drops exactly (${JSON.stringify(sorted(paid))})`);
    }
  }

  { // LV-H: THE HONE, both paths (lane c-work-fixes 2026-10-22). The browser predicts the swing a whetstone
    // wears and the bonus it then loses exactly as the server settles it: one stone worn at swing 50 of 80.
    const mis = [Object.assign(memberOf(M, 'a', 0, 'tank', 30), { equipment: { weapon: 'bronze_sword', ammo: 'steel_whetstone' } })];
    mis[0].huntSession.bag.steel_whetstone = { loaded: 1, left: 1 };
    const r = run(M, mis, 160000);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-H', r.verdicts.length >= 9 && bad.length === 0, `${bad.length} of ${r.verdicts.length} commits did not match the prediction while a whetstone wore out`);
    const left = mis[0].huntSession.bag.steel_whetstone.left;
    ok('LV-H', left === 0, `the server left ${left} of 1 steel whetstone after 80 swings (one wears every fiftieth)`);
  }

  { // LV-PERK: CRAFTED SUPPLIES, both paths (Tyler 2026-12-25). A tank with a Steel Whetstone, Bear Steak and Turnip Juice beside a Ranger with
    // Mithril Arrows and Carrot Juice: each one's effect lands on the server with the browser closed, and the browser foresaw every swing of it.
    const slot = (type, id) => ({ action: { type, id }, conditions: [], join: 'and' }), stock = (o) => Object.fromEntries(Object.entries(o).map(([id, n]) => [id, { loaded: n, left: n }]));
    const mis = [memberOf(M, 'a', 0, 'tank', 20), memberOf(M, 'b', 1, 'ranger', 40)];
    Object.assign(mis[0], { equipment: { weapon: 'bronze_sword', shield: 'practice_shield', ammo: 'steel_whetstone' }, hp: 60 });
    Object.assign(mis[1], { hp: 60 });
    mis[0].huntSession.bag = stock({ steel_whetstone: 5, bear_steak: 40, turnip_juice: 40 });
    mis[1].huntSession.bag = stock({ mithril_arrows: 900, carrot_juice: 40 });
    mis[0].hero = M.SPAWN.heroSetup({ weaponType: 'shield', options: {}, partyRoles: ['tank', 'ranger'], bar: [slot('consume', 'bear_steak'), slot('consume', 'turnip_juice'), slot('ability', 'sunder_armor')] });
    mis[1].hero = M.SPAWN.heroSetup({ weaponType: 'ranged', options: {}, partyRoles: ['tank', 'ranger'], bar: [slot('consume', 'carrot_juice'), slot('ability', 'precision_shot'), slot('attack_with_item', 'mithril_arrows')] });
    const r = run(M, mis, 160000), bad = r.verdicts.filter((x) => x.v !== 'match');
    const laid = (evs) => new Set(evs.filter((e) => e.type === 'status_on').map((e) => e.status));
    const closed = laid(r.verdicts.flatMap((x) => x.tl.hunt_events)), viewed = laid(r.fed.events), want = ['thick_set', 'quick_step', 'limber', 'steel_edge', 'mithril_light'];
    console.log('  LV-PERK: the server laid ' + [...closed].sort().join(', ') + '; ' + bad.length + ' of ' + r.verdicts.length + ' commits off');
    for (const id of want) { ok('LV-PERK', closed.has(id), 'browser closed: ' + id + ' never landed'); ok('LV-PERK', viewed.has(id), 'viewed: ' + id + ' never landed'); }
    ok('LV-PERK', r.verdicts.length >= 9 && bad.length === 0, bad.length + ' of ' + r.verdicts.length + ' commits did not match the prediction with crafted supplies in use');
  }

  { // LV-X: the assembled member carries relicMult (server-side drop input; 1 when absent)
    const side = (mi) => M.MB.memberSide(mi, { items: M.ITEMS }).member;
    const a = side(Object.assign(memberOf(M, 'a', 0, 'tank', 6), { relicMults: { rat: 1.25 } }));
    const b = side(memberOf(M, 'a', 0, 'tank', 6));
    const c = side(Object.assign(memberOf(M, 'a', 0, 'tank', 6), { relicMults: { rat: 0.5, slime: 'x' } }));
    ok('LV-X', a.relicMult('rat') === 1.25 && a.relicMult('slime') === 1, `relicMult with a projection reads ${a.relicMult('rat')} / ${a.relicMult('slime')}`);
    ok('LV-X', b.relicMult('rat') === 1 && c.relicMult('rat') === 1 && c.relicMult('slime') === 1, 'an absent or invalid projection is not 1');
    const d = side(Object.assign(memberOf(M, 'a', 0, 'tank', 6), { relicMults: { rat: 3 } }));
    ok('LV-X', d.relicMult('rat') === 1.25, 'a relic multiplier over the stage-4 x1.25 is not clamped: ' + d.relicMult('rat'));
    /* the settle reads it from the member's OWN hr_state_of account_bestiary.relic_mult (never the request) */
    const src = readFileSync(join(M.base || ROOT, FN, 'hunt-settle.js'), 'utf8');
    ok('LV-X', /env\.account_bestiary\.relic_mult/.test(src), 'hunt-settle.js does not read account_bestiary.relic_mult');
  }

  { // LV-P: party privacy — a peer's row is its frozen numbers, nothing else; the viewer's own row is whole.
    const mis = [memberOf(M, 'a', 0, 'tank', 6), memberOf(M, 'b', 1, 'melee_dps', 6)];
    mis[1].perks = { rooms: { x: 1 } }; mis[1].buffs = [{ type: 'damage', until: '2030-01-01T00:00:00Z' }];
    const live = server(M, mis).live('a');
    const peer = live.members.find((m) => !m.self), own = live.members.find((m) => m.self);
    const keys = (o) => Object.keys(o || {}).sort().join(',');
    ok('LV-P', keys(peer) === 'frozen,key,seat,self,unitId', 'a peer row carries ' + keys(peer));
    ok('LV-P', keys(peer && peer.frozen) === M.MB.FROZEN_KEYS.slice().sort().join(','), 'a peer frozen row carries ' + keys(peer && peer.frozen));
    ok('LV-P', Object.keys((peer && peer.frozen && peer.frozen.session) || {}).every((k) => M.MB.FROZEN_SESSION_KEYS.includes(k)),
      'a peer session carries ' + keys(peer && peer.frozen && peer.frozen.session));
    const text = JSON.stringify(peer);
    for (const bad of ['"skills"', '"equipment"', '"perks"', '"buffs"', '"gold"', '"levelXp"', '"premium', '"relic', '"cover"', '"staminaMs"', '"xpFrac"']) {
      ok('LV-P', !text.includes(bad), 'a peer row leaks ' + bad);
    }
    ok('LV-P', !!own && !!own.skills && !!own.equipment && !!own.huntSession, "the viewer's own row is not its full setup");
    /* the frozen `lv` is the LEVEL of each skill the peer's bar reads (Andy #64), never its XP */
    const lv = (peer && peer.frozen && peer.frozen.lv) || null;
    const reads = M.MB.engineSkillsOf(mis[1].hero.slots);
    ok('LV-P', !!lv && reads.length > 0 && JSON.stringify(Object.keys(lv).sort()) === JSON.stringify(reads)
      && reads.every((k) => lv[k] === M.XP.levelOf(mis[1].skills, k)), `a peer's frozen lv is ${JSON.stringify(lv)} (want the levels of ${reads.join(', ')})`);
  }

  { // LV-OWN: four heroes of one player, viewed from the first, each a point of Level XP short of Level 2 (the practice Cellar's rats pay
    // little). Frozen, the other three levelled at the server alone and that commit was off. The control: each of those three did gain a Level.
    const four = (user) => ['melee_dps', 'tank', 'ranger', 'melee_dps'].map((role, i) => Object.assign(memberOf(M, user, i, role, 1), { key: user + ':' + i, slot: i, levelXp: M.XP.charXpForLevel(2) - 1 }));
    const mis = four('a'), r = run(M, mis, 96000);
    const off = r.verdicts.filter((x) => x.v !== 'match' && x.v !== 'ahead');
    const lv = mis.map((m) => M.XP.charLevelFromXp(m.levelXp));
    console.log(`  LV-OWN a new party's first hunt, viewed: ${off.length} of ${r.verdicts.length} commits off; Levels ${lv.join(', ')}`);
    ok('LV-OWN', lv.slice(1).every((n) => n > 1), `CONTROL: the heroes not viewed stand at Levels ${lv.slice(1).join(', ')} (want each past 1)`);
    ok('LV-OWN', r.verdicts.length >= 5 && off.length === 0, `${off.length} of ${r.verdicts.length} commits off the prediction (want 0 of 5+)`);
    const mixed = four('a').slice(0, 2).concat(Object.assign(memberOf(M, 'b', 2, 'ranger', 1), { key: 'b:1', slot: 1 }));
    const rows = server(M, mixed).live('a').members;
    ok('LV-OWN', rows.map((m) => (m.frozen ? 'frozen' : 'whole') + (m.self ? '*' : '')).join() === 'whole*,whole,frozen',
      'the rows are ' + rows.map((m) => (m.frozen ? 'frozen' : 'whole') + (m.self ? '*' : '')).join() + " (want the player's two whole, the friend's frozen, though it stands in the same slot)");
  }

  { // LV-LEVEL: LV-OWN's four, their heroes built again at every start point (hunt-settle.js heroOf), Talents on auto-spend
    const WEAPONS = ['hammer', 'shield', 'ranged', 'hammer'], hands = {};
    const mis = ['melee_dps', 'tank', 'ranger', 'melee_dps'].map((role, i) => Object.assign(memberOf(M, 'a', i, role, 1), { key: 'a:' + i, slot: i, levelXp: M.XP.charXpForLevel(2) - 1 }));
    const talents = (mi) => ({ live: true, auto: hands[mi.key] !== 'by hand', weapons: hands[mi.key] === 'by hand' ? {} : { [M.RD.disciplineOf(WEAPONS[mi.slot])]: standing(mi) }, hearth: standing(mi).hearth, favored: null, expertise: null });
    const standing = (mi) => M.RD.standingBuild(M.RD.buildOn({ auto: true }, M.RD.disciplineOf(WEAPONS[mi.slot])), M.XP.charLevelFromXp(mi.levelXp));
    const build = (extra) => { for (const mi of mis) mi.hero = M.SPAWN.heroSetup({ weaponType: WEAPONS[mi.slot], options: (extra && extra[mi.key]) || {}, bar: [], roads: talents(mi), level: M.XP.charLevelFromXp(mi.levelXp) }); };
    build();
    const same = [];
    const r = run(M, mis, 96000, { onCommit: ({ E, srv }) => { build(); same.push(E.sameSetup(srv.live('a'))); } });
    const off = r.verdicts.filter((x) => x.v !== 'match' && x.v !== 'ahead').length, lv = mis.map((m) => M.XP.charLevelFromXp(m.levelXp));
    const now = () => r.E.sameSetup(r.srv.live('a'));
    build({ 'a:1': { stance: 'defensive' } }); const setting = now();
    hands['a:1'] = 'by hand'; build(); const talent = now();
    delete hands['a:1']; build(); const back = now();
    mis[1].levelXp = M.XP.charXpForLevel(lv[1] + 1); build(); const outside = now();
    console.log(`  LV-LEVEL a new party's start points: ${same.filter(Boolean).length} of ${same.length} the setup it runs; Levels ${lv.join(', ')}; ${off} commits off`);
    ok('LV-LEVEL', lv.every((n) => n > 1) && off === 0, `CONTROL: Levels ${lv.join(', ')} (want each past 1), ${off} commits off (want 0)`);
    ok('LV-LEVEL', same.length >= 5 && same.every(Boolean) && back, `${same.filter((x) => !x).length} of ${same.length} start points read as a changed setup, for a Level alone (want 0)`);
    ok('LV-LEVEL', !setting && !talent, `a changed setting reads the same (${setting}), a Talent choice reads the same (${talent}); want both false`);
    ok('LV-LEVEL', !outside, 'a Level from outside the hunt reads as the setup the prediction runs');
  }

  { // LV-A: ARMOUR WEIGHTS, BOTH PATHS (ruling K7): the PEER tank wears a mixed set (leather dodges, a plate helm
    // absorbs, a cloth belt wards); the server's settle lands its blows through that chain and the viewer's
    // browser, which holds only the peer's frozen numbers, predicts every commit. 192 s: since lane/engine-movement the Melee hero
    // stands beside its tank, not on his tile, and 96 s held 13 blows at the peer, which a browser with no armour predicted alike;
    // 192 s holds 31, and that browser is off at two commits.
    const mis = [memberOf(M, 'a', 0, 'melee_dps', 8), memberOf(M, 'b', 1, 'tank', 8)];
    mis[1].equipment = { weapon: 'bronze_sword', shield: 'practice_shield', helmet: 'bronze_helm', body: 'leather_body', pants: 'leather_pants', belt: 'apprentice_belt' };
    let dodges = 0, peerUnit = null;
    const r = run(M, mis, 192000, { onCommit: ({ c }) => {
      peerUnit = mis[1].unitId;
      dodges += c.tl.hunt_events.filter((e) => e.type === 'miss' && e.dodge === true && e.t === peerUnit).length;
    } });
    ok('LV-A', dodges > 0, 'the armoured peer tank dodged nothing in 192 s on the server (its armour never reached the fight)');
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-A', r.verdicts.length >= 5 && bad.length === 0, `the viewer's browser did not predict the armoured peer: ${bad.length} of ${r.verdicts.length} commits diverged`);
  }

  { // LV-STEADY: THE STEADY CUT, BOTH PATHS (src/core/mitigation.js steadyPmOf; the old Tempering rungs that shared this hook retired with
    // lane/tp-im-steps): a viewer and a peer tank in Iron at the Sewer, the peer in a Houndskin Cloak. BROWSER CLOSED: the server's commits
    // land the blows at the peer through the cut. VIEWED: the viewer's browser, which holds the peer only as frozen numbers, draws the same
    // parts of a point on the same swings, so it predicts every commit.
    const mk = (cape) => {
      const mis = [memberOf(M, 'a', 0, 'melee_dps', 20), memberOf(M, 'b', 1, 'tank', 20)];
      mis[0].equipment = { weapon: 'iron_sword', body: 'iron_platebody' };
      mis[1].equipment = { weapon: 'iron_sword', shield: 'practice_shield', body: 'iron_platebody', helmet: 'iron_helm', ...(cape ? { cape: 'houndskin_cloak' } : {}) };
      for (const m of mis) m.huntId = 'millrace_sewer';
      return mis;
    };
    const fought = (cape) => {
      const mis = mk(cape), seen = [];
      let atPeer = 0;
      const r = run(M, mis, 96000, { server: { hunt: 'millrace_sewer' }, onCommit: ({ c }) => {
        for (const e of c.tl.hunt_events) { if (e.type === 'dmg' || e.type === 'heal') seen.push(e.type + e.u + e.t + e.amount); if (e.type === 'dmg' && e.t === mis[1].unitId) atPeer++; }
      } });
      return { r, seen: seen.join(), atPeer };
    };
    const plain = fought(false);
    ok('LV-STEADY', plain.seen.length > 0 && plain.atPeer > 0, 'the fixture has no fight: ' + plain.atPeer + ' blows at the peer');
    const got = fought(true);
    ok('LV-STEADY', got.seen !== plain.seen, 'the cape changed nothing on the server');
    const bad = got.r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-STEADY', got.r.verdicts.length >= 5 && bad.length === 0, `the viewer's browser did not predict a caped peer: ${bad.length} of ${got.r.verdicts.length} commits diverged`);
  }

  /* LV-JEWEL left with the bench cut (2026-11-28, src/data/jewelry.js JEWEL_PIECES is empty): no shipped piece carries Keen, Follow-through or
     Surge, so the engine reads no jewel perk to prove. Its two mutants (member.js jewelSnap, combat-sim.js followPm) went with it; those
     engine halves retire with the jewelry lane. */

  { // LV-U: THE LEVEL SHARE, BOTH PATHS (lane/c-risk-ladder; hunt-grounds.js underFloorSharePm): a Level 12 viewer behind a Level 40 peer whose browser row holds only frozen numbers: the
    // low seat's cut share is what the server pays, viewed and browser closed, and what the browser predicts.
    const SPAN = 240000;
    const heroes = () => { const mis = [memberOf(M, 'a', 0, 'melee_dps', 12), memberOf(M, 'b', 1, 'tank', 40)]; for (const mi of mis) mi.huntId = 'mosslight_glade'; return mis; };
    const closedMis = heroes(), closedFrom = closedMis.map((m) => m.levelXp);
    server(M, closedMis, { hunt: 'mosslight_glade' }).commit(T0 + SPAN);
    const closedXp = closedMis.map((m, i) => m.levelXp - closedFrom[i]);
    const viewedMis = heroes(), viewedFrom = viewedMis.map((m) => m.levelXp);
    const batches = [];
    const r = run(M, viewedMis, SPAN, { server: { hunt: 'mosslight_glade', id: 'i-live' }, feed: (b) => batches.push(b) });
    const viewedXp = viewedMis.map((m, i) => m.levelXp - viewedFrom[i]);
    /* THE PREDICTION STANDS ONE SWING PAST THE LAST COMMIT (LV-CLASS's split, lane/b-ground-formula-fix): its xp is summed over the swings that
       commit settled, and the swing past it is held to the server's next commit. With the Glade's room as built for a pair (Tyler 2026-11-11,
       lane/c-brook-bear) a kill fell in that swing, and the whole-run sum read one kill's shares over the commits'. */
    const xpBy = (evList) => { const o = {}; for (const e of evList) if (e.type === 'xp') o[e.u] = (o[e.u] || 0) + e.amount; return viewedMis.map((m) => o[m.unitId] || 0); };
    const settled = r.srv.inst.settled_to_ms;
    const shownXp = xpBy(batches.filter((b) => b.toMs <= settled).flatMap((b) => b.events));
    const ahead = batches.filter((b) => b.fromMs >= settled);
    const aheadTo = Math.max(settled, ...ahead.map((b) => b.toMs));
    const aheadXp = xpBy(ahead.flatMap((b) => b.events));
    const next = r.srv.commit(aheadTo + 16000);
    const nextXp = xpBy(next ? next.tl.hunt_events.filter((e) => e.atMs < aheadTo) : []);
    console.log('  LV-U closed ' + closedXp + ', viewed ' + viewedXp + ', prediction ' + shownXp + ' (and ' + aheadXp + ' past the last commit, next commit ' + nextXp + ')');
    ok('LV-U', closedXp[1] > 0 && closedXp[0] > 0 && closedXp[0] < closedXp[1] * 0.3, 'the low seat earned ' + closedXp[0] + ' against the top seat\'s ' + closedXp[1] + ' with the browser closed');
    ok('LV-U', viewedXp.join() === closedXp.join(), 'viewed the server paid ' + viewedXp + ', with the browser closed ' + closedXp);
    ok('LV-U', shownXp.join() === closedXp.join(), 'the prediction shows ' + shownXp + ', the server pays ' + closedXp);
    ok('LV-U', aheadXp.join() === nextXp.join(), 'the prediction past the last commit shows ' + aheadXp + ', the next commit pays ' + nextXp);
  }

  { /* LV-FX THE EFFECTS BESIDE THE LEVEL (owner 2026-12-23; src/hunt-view/effect-ledger.js): a tank in Quarry Chain. Each Guarded the hunt plays is a span
       from its blow to its end, laid by the item, with the item's own wait beside it; a start point in the middle keeps what stood; asking moves nothing */
    const mi = memberOf(M, 'a', 0, 'tank', 12), seen = [];
    mi.hero = Object.assign({}, mi.hero, { wornSignature: 'quarry_chain' });
    const r = run(M, [mi], 96000, { onTick: ({ t, E }) => { const x = E.effects(E.selfUnit(), t); if (x) seen.push({ t, sig: x.signature, on: x.list.filter((e) => e.id === 'guarded'), wait: x.list.filter((e) => e.kind === 'clock') }); } });
    const ons = r.fed.events.filter((e) => e.type === 'status_on' && e.status === 'guarded').map((e) => e.atMs), offs = r.fed.events.filter((e) => e.type === 'status_off' && e.status === 'guarded').map((e) => e.atMs);
    const stood = (t) => ons.some((a, i) => a <= t && t < (offs[i] ?? Infinity)), wrong = seen.filter((x) => (x.on.length > 0) !== stood(x.t));
    ok('LV-FX', ons.length > 1 && seen.every((x) => x.sig === 'quarry_chain'), 'CONTROL: Quarry Chain set off ' + ons.length + ' times');
    ok('LV-FX', wrong.length === 0, 'the effects say otherwise than the hunt at ' + wrong.slice(0, 4).map((x) => x.t - T0).join() + ' ms (on at ' + ons.map((x) => x - T0).join() + ')');
    ok('LV-FX', seen.every((x) => x.on.every((e) => e.src && e.src.k === 'signature' && e.src.id === 'quarry_chain' && e.by === r.E.selfUnit() && e.ms <= 4000)), 'Guarded does not name Quarry Chain: ' + JSON.stringify((seen.find((x) => x.on.length) || {}).on));
    ok('LV-FX', ons.every((a) => seen.filter((x) => x.t >= a && x.t < a + 6000).every((x) => x.wait.length === 1 && x.wait[0].from === a)), 'the item\'s own wait is not the 6 s from its blow');
    ok('LV-FX', r.verdicts.every((x) => x.v === 'match'), 'asking for the effects moved the prediction');
  }
  { // LV-HUD: THE HUD BETWEEN SAVES (lane/c-settle-flush; src/hunt-view/hud-ledger.js, src/shell/hud-predict.js): what the prediction says the
    // viewer gained between two saved points is, Level XP for Level XP, what the save that reaches the second one credits; and it counts the kills.
    const mis = [memberOf(M, 'a', 0, 'melee_dps', 12), memberOf(M, 'b', 1, 'tank', 14)];
    for (const mi of mis) mi.huntId = 'mosslight_glade';
    const pairs = [];
    let prev = T0, prevXp = mis[0].levelXp, kills = 0;
    run(M, mis, 240000, { server: { hunt: 'mosslight_glade', id: 'i-hud' }, commitMs: 30000, onCommit: ({ v, E, srv }) => {
      const at = srv.inst.settled_to_ms;
      const a = E.gainsSince(prev), b = E.gainsSince(at);
      if (v === 'match' && a && b) { pairs.push([a.lx - b.lx, mis[0].levelXp - prevXp]); kills += Object.values(a.kills).reduce((x, y) => x + y, 0) - Object.values(b.kills).reduce((x, y) => x + y, 0); }
      prev = at; prevXp = mis[0].levelXp;
    } });
    console.log('  LV-HUD the prediction between saves / the save credited: ' + pairs.map((p) => p.join('/')).join(', ') + '; ' + kills + ' kills');
    ok('LV-HUD', pairs.length >= 4 && pairs.every(([p, s]) => p === s) && pairs.some(([p]) => p > 0), 'the prediction between saves and what the save credits: ' + JSON.stringify(pairs));
    ok('LV-HUD', kills > 0, 'the ledger counted no kill the viewer stood in the world for');
  }

  { // LV-ROWS: A DANGER STEP'S ROWS, WATCHED (re-aimed from LV-DIAL, a tier's health dial, and LV-SCALE, a scaled hunt's rows, which left with
    // the tiers and the scaled hunts: lane/retire-tier-chain 2026-11-26, 12-targets 8.4 item 4). A pair on the Muster Barrows three steps deep on
    // Steady, viewed from the member (its leader a frozen peer): every commit matches the prediction, and every monster the server's world stands
    // carries the health the engine builds it with, its own ground's formula row (the instance's rows, src/core/hunt/play-rows.js swingRows)
    // through the step's dial (src/core/hunt/dial.js atTier), never the catalogue's row or the ground as built.
    const STEP = 3;
    const mk = () => ['tank', 'melee_dps'].map((role, i) => {
      const mi = memberOf(M, 'rw' + i, i, role, 60); mi.huntId = 'muster_barrows'; mi.hp = 1e9; mi.gold = 50000;
      mi.hero = Object.assign({}, mi.hero, { lead: i === 0, ...(i === 0 ? { risk: 'steady', danger: STEP } : {}) });
      /* the leader swings at Melee 5, so its to-hit reads each monster's own evasion unclamped: a frozen peer rolled against the catalogue's rows,
         not its ground's, lands other blows (LV-SCALE's trick, kept) */
      if (i === 0) mi.skills = Object.assign({}, mi.skills, { melee: M.XP.skillXpForLevel('melee', 5) });
      return mi;
    });
    /* the rows the engine builds this ground's monsters from (its one door, play-rows.js, on the scale) and the steps the world stood at */
    const HUNT = 'muster_barrows', ground = M.HG.huntGroundOf(HUNT).ground;
    const rows = M.ENGINE_PLAY.swingRows(HUNT, M.ENGINE_PLAY.huntPlayOf(HUNT), true) || M.ENGINE_MONSTERS;
    const stood = [], steps = [];
    const r = run(M, mk(), 64000, { server: { hunt: HUNT }, viewer: { user: 'rw1', slot: 0 }, onCommit: ({ srv }) => {
      if (!srv.inst.world) return;
      const w = M.WS.decode(JSON.parse(srv.inst.world));
      steps.push(w.danger);
      for (const u of w.units) if (u.side === 'mon') stood.push({ kind: u.kind, maxHp: u.maxHp });
    } });
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-ROWS', r.verdicts.length >= 3 && bad.length === 0, 'viewed: ' + bad.length + ' of ' + r.verdicts.length + ' commits did not match the prediction');
    /* every step from the lowest to the deepest the world stood at (a pull is made at the step in force as it starts), two heroes standing */
    const lo = Math.min(...steps), hi = Math.max(...steps), dials = [];
    for (let k = lo; k <= hi; k++) dials.push(M.ENGINE_DANGER.dangerDial(ground, k, 2));
    const hpOf = (kind) => new Set(dials.map((dl) => Math.max(1, M.ENGINE_DIAL.atTier(rows[kind], dl).hp || 1)));
    const own = stood.filter((x) => rows[x.kind] && M.ENGINE_MONSTERS[x.kind] && rows[x.kind].hp !== M.ENGINE_MONSTERS[x.kind].hp);
    ok('LV-ROWS', steps.length > 0 && lo > 0 && dials.every((dl) => dl.hpPm !== 1000) && own.length > 0,
      'CONTROL: the world stood at steps ' + JSON.stringify([...new Set(steps)]) + ' (dials ' + JSON.stringify(dials.map((dl) => dl.hpPm)) + ') and ' + own.length + ' monster(s) on a row of their own: the check reads nothing');
    const off = stood.filter((x) => !rows[x.kind] || !hpOf(x.kind).has(x.maxHp));
    ok('LV-ROWS', stood.length > 0 && off.length === 0, off.length + ' monster(s) the server world stood stand off their row at the step dial: ' + off.slice(0, 3).map((x) => x.kind + ' ' + x.maxHp + ' (want ' + [...hpOf(x.kind)].join('/') + ')').join(', '));
    console.log('  LV-ROWS Muster pair ' + STEP + ' steps deep on Steady, 64 s: ' + r.verdicts.length + ' commits, ' + (r.verdicts.length - bad.length) + ' matched; '
      + stood.length + ' monsters stood at steps ' + lo + '-' + hi + ', health x' + (dials[0].hpPm / 1000).toFixed(2) + ' of their rows');
  }

  { // LV-EVENT: A LIVE EVENT, VIEWED (lane/c-live-events). The peer leader's account holds a +25% Level XP window for 40 s of a 64 s run; the
    // viewer's doesn't. The browser reads both from the start point and earns, kill by kill, what the server's commits pay.
    /* 20-100 s of 128 s (was 20-60 s of 64 s): more kills judged, each on its own (below) */
    const W = [T0 + 20000, T0 + 100000, 1250];
    const pair = () => [memberOf(M, 'ev0', 0, 'tank', 6), memberOf(M, 'ev1', 1, 'melee_dps', 6)].map((mi, i) => {
      mi.hero = Object.assign({}, mi.hero, { lead: i === 0 });
      return mi;
    });
    const mis = pair(); mis[0].liveXp = [W];
    const r = run(M, mis, 128000, { viewer: { user: 'ev1', slot: 0 } });
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-EVENT', r.verdicts.length >= 3 && bad.length === 0, bad.length + ' of ' + r.verdicts.length + ' commits did not match the prediction');
    const fedEvents = new Set(r.fed.events.map(ekey));
    const xps = r.verdicts.flatMap((x) => x.tl.hunt_events).filter((e) => e.type === 'xp');
    const miss = xps.filter((e) => !fedEvents.has(ekey(e)));
    ok('LV-EVENT', xps.length > 3 && miss.length === 0, miss.length + ' of the server\'s ' + xps.length + ' xp events were not the browser\'s (' + miss.slice(0, 2).map(ekey).join(' ') + ')');
    const lead = mis[0].unitId, other = mis[1].unitId;
    const inWin = (e) => e.atMs >= W[0] && e.atMs < W[1];
    const wrong = xps.filter((e) => (e.u === lead && inWin(e) && !(e.ev > 0)) || ((e.u !== lead || !inWin(e)) && e.ev !== undefined));
    ok('LV-EVENT', xps.some((e) => e.u === lead && inWin(e)) && wrong.length === 0,
      wrong.length + ' xp event(s) pay the dial at the wrong time or to the wrong hero: ' + wrong.slice(0, 2).map(ekey).join(' '));
    const ctl = pair(), rc = run(M, ctl, 128000, { viewer: { user: 'ev1', slot: 0 } });
    const xpc = rc.verdicts.flatMap((x) => x.tl.hunt_events).filter((e) => e.type === 'xp');
    const sum = (list, u, f) => list.filter((e) => e.u === u && f(e)).reduce((a, e) => a + e.amount, 0);
    const with_ = sum(xps, lead, inWin), without = sum(xpc, lead, inWin);
    /* KILL BY KILL (lane/d-harder-monsters, 2026-11-19): a hero's paid XP is whole, so a kill paid w with no dial was w..w+1 before the floor, and with the
       dial it pays floor(1.25 x that): from floor(1.25 w) to floor(1.25 (w + 1)). The window's TOTAL read x1.17 on the Cellar's 7-13 XP kills by
       truncation alone (x1.256 on the rows before monsters a little harder, by luck), so each kill is held to its own bound on the same dice. */
    const kw = xps.filter((e) => e.u === lead && inWin(e)).sort((a, b) => a.atMs - b.atMs), kc = xpc.filter((e) => e.u === lead && inWin(e)).sort((a, b) => a.atMs - b.atMs);
    const offDial = kw.filter((e, i) => !kc[i] || kc[i].atMs !== e.atMs || e.amount < Math.floor(1.25 * kc[i].amount) || e.amount > Math.floor(1.25 * (kc[i].amount + 1)));
    ok('LV-EVENT', without > 0 && kw.length === kc.length && offDial.length === 0 && sum(xps, other, () => true) === sum(xpc, other, () => true)
      && sum(xps, lead, (e) => !inWin(e)) === sum(xpc, lead, (e) => !inWin(e)),
      'the leader earned ' + with_ + ' inside the window against ' + without + ' with none (want each kill x1.25 of its floor: ' + offDial.length + ' of ' + kw.length + ' off), the viewer ' + sum(xps, other, () => true) + ' against ' + sum(xpc, other, () => true));
    console.log('  LV-EVENT Cellar pair, +25% for the leader 20-100 s of 128 s: ' + r.verdicts.length + ' commits, ' + (r.verdicts.length - bad.length) + ' matched; '
      + xps.length + ' xp events, all the browser\'s; the leader ' + with_ + ' Level XP inside the window against ' + without + ' with none');
  }

  { // LV-ROUND: A TAVERN ROUND, VIEWED (owner 2026-12-22; 1629-round-bonus.sql). The peer's account bought party damage for 20-90 s of 96 s (20-50 of 64 until
    // packs rested round their room, 2026-12-27: every commit then read the same with the browser's round left out); the
    // viewer's bought none. Every hero of the party hits 5% harder in those seconds, the server's commits (the hunt with the browser closed) and the
    // browser's prediction alike, and exactly as before outside them. A second buyer in the party adds nothing.
    const W = [T0 + 20000, T0 + 90000, 1050], HUNT = 'muster_barrows';
    const party = (buyers) => [memberOf(M, 'rb0', 0, 'tank', 60), memberOf(M, 'rb1', 1, 'melee_dps', 60)].map((mi, i) => {
      mi.huntId = HUNT; mi.hp = 1e9; mi.gold = 50000;
      mi.hero = Object.assign({}, mi.hero, { lead: i === 0, ...(i === 0 ? { risk: 'steady', danger: 3 } : {}) }); if (buyers.includes(i)) mi.roundBonus = [W]; return mi;
    });
    const play = (buyers) => run(M, party(buyers), 96000, { server: { hunt: HUNT }, viewer: { user: 'rb1', slot: 0 } });
    const r = play([0]), both = play([0, 1]), none = play([]);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-ROUND', r.verdicts.length >= 3 && bad.length === 0, bad.length + ' of ' + r.verdicts.length + ' commits did not match the prediction');
    const all = (x) => x.verdicts.flatMap((v) => v.tl.hunt_events).map(ekey).join('\n');
    ok('LV-ROUND', all(r) === all(both), 'a second buyer in the party changed the hunt');
    const early = (x) => x.verdicts.flatMap((v) => v.tl.hunt_events).filter((e) => e.atMs < W[0]).map(ekey).join('\n');
    ok('LV-ROUND', early(r) === early(none) && early(none).length > 0 && all(r) !== all(none), 'the hunt before the round was bought changed, or the round changed nothing');
    /* THE WINDOW'S EDGES AND WHO STANDS: the hook itself, on the party handed in */
    const hook = M.EV.partyDmgFor([{ mi: { key: 'a:0', w: [W] } }, { mi: { key: 'b:0', w: null } }], (s) => s.mi.w);
    const at = (keys, ms) => hook(keys.map((key) => ({ key })), ms);
    ok('LV-ROUND', at(['a:0', 'b:0'], W[0] - 1) === 1000 && at(['a:0', 'b:0'], W[0]) === 1050 && at(['b:0', 'a:0'], W[1] - 1) === 1050 && at(['a:0', 'b:0'], W[1]) === 1000
      && at(['b:0'], W[0]) === 1000, 'the hours do not start and stop on their own instants, or cover a party the buyer has left');
    console.log('  LV-ROUND Muster pair, +5% for the party 20-90 s of 96 s: ' + r.verdicts.length + ' commits, ' + (r.verdicts.length - bad.length) + ' matched; two buyers play as one');
  }

  { // LV-K: THE LEADER CHOOSES (Tyler 2026-10-20): the peer leader's pick is the pull, on the server and in the browser.
    const pick = (mi, density, lead) => { mi.hero = Object.assign({}, mi.hero, { density, lead }); return mi; };
    const mis = [pick(memberOf(M, 'a', 0, 'tank', 6), 3, false), pick(memberOf(M, 'b', 1, 'melee_dps', 6), 7, true)];
    const r = run(M, mis, 48000);
    const w = r.srv.inst.world ? M.WS.decode(JSON.parse(r.srv.inst.world)) : null;
    ok('LV-K', !!w && w.density === 7, 'the server ran density ' + (w && w.density) + ' with the leader (seat 1) at 7 and the viewer at 3');
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-K', r.verdicts.length >= 2 && bad.length === 0, `the viewer's browser did not predict the leader's pull: ${bad.length} of ${r.verdicts.length} commits diverged`);
    const src = readFileSync(join(M.base || ROOT, FN, 'hunt-settle.js'), 'utf8');
    ok('LV-K', /_leads: m\.leads === true/.test(src) && /lead: m\._leads/.test(src), 'hunt-settle.js does not hand the engine hr_hunt_instance_read `leads`');
  }

  { // LV-ROSTER: THE PARTY AS IT STANDS, VIEWED (KNOWN-F1, tests/settle-properties.mjs 2026-11-18): a tank (the peer, his Leave
    // already pressed) and the viewer's ranger, both on settings they never set. The ranger follows beside her tank and kites
    // from the boundary his hunt ends (a party with no Melee kites: roles.js settingsOf), on the server's commits (each read
    // hands only the hunts still open, as the database does) and in her browser, which held him since its start point: every
    // commit matches. The settle's half, browser closed (the tick's windows against a player's instants): hunt-sessions-settle
    // PARTY-ROSTER.
    const LEAVE = T0 + 41000;
    const mis = [memberOf(M, 'a', 0, 'tank', 6), memberOf(M, 'b', 1, 'ranger', 6)];
    mis[0].huntSession.leaveAtMs = LEAVE;
    mis[1].hero = Object.assign({}, mis[1].hero, { leaveTogether: false });
    const ranger = (world) => { const w = world ? M.WS.decode(JSON.parse(world)) : null; const u = w && w.units.find((x) => x.side === 'hero' && x.role === 'ranger'); return u ? { chase: u.chase, tmode: u.tmode } : null; };
    const seen = [];
    let ended = null;
    const r = run(M, mis, 96000, { viewer: { user: 'b', slot: 0 }, onCommit: ({ t, c, srv }) => {
      seen.push([t, ranger(srv.inst.world)]);
      if (c.ends.length && !ended) ended = c.ends[0];
      /* the database's read: an ended hunt's session is no longer handed to the engine */
      for (let i = mis.length - 1; i >= 0; i--) if (mis[i].unitId === null && mis[i].huntSession.swingIndex > 0) mis.splice(i, 1);
    } });
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    const before = seen.filter(([t]) => t < LEAVE).map(([, s]) => s), after = seen.filter(([t]) => t > LEAVE + 2000).map(([, s]) => s);
    ok('LV-ROSTER', !!ended && ended.reason === 'left' && mis.length === 1, `CONTROL: the tank's hunt ended ${JSON.stringify(ended)}, ${mis.length} hunt(s) left open`);
    ok('LV-ROSTER', before.length > 0 && before.every((s) => s && s.chase === true && s.tmode === 'follow') && after.length > 0 && after.every((s) => s && s.chase === false && s.tmode !== 'follow'),
      `the ranger played ${JSON.stringify(before)} beside her tank and ${JSON.stringify(after)} alone (want chase on and follow, then kiting on her own target)`);
    ok('LV-ROSTER', r.verdicts.length >= 5 && bad.length === 0, `viewed: the browser's prediction left the server's world at ${bad.length} of ${r.verdicts.length} commits (${bad.map((x) => x.t - T0).join(', ')} ms) across the tank's end`);
    console.log(`  LV-ROSTER the tank leaves at +${LEAVE - T0} ms: ${r.verdicts.length} commits, ${r.verdicts.length - bad.length} matched; the ranger ${JSON.stringify(before[0])} -> ${JSON.stringify(after[0])}`);
  }

  { // LV-B: A FULL BOX IS PULLED, VIEWED (Andy 10-20): a Thicket duo, its leader at 8 and the member never picked. The
    // designer's ring of 8 walls the pull tile off; the leader pulls from the ring's edge on the server, the browser predicts it.
    const pick = (mi, density, lead) => { mi.hero = Object.assign({}, mi.hero, density === null ? { lead } : { density, lead }); return mi; };
    const mis = [pick(memberOf(M, 'a', 0, 'tank', 40), 8, true), pick(memberOf(M, 'b', 1, 'melee_dps', 40), null, false)];
    const r = run(M, mis, 160000, { server: { hunt: 'meadowbrook_thicket' } });
    const pulls = r.verdicts.flatMap((x) => x.tl.hunt_events).filter((e) => e.type === 'pull').length;
    const kills = r.verdicts.flatMap((x) => x.tl.hunt_events).filter((e) => e.type === 'kill').length;
    ok('LV-B', pulls >= 1 && kills >= 8, `the duo at the leader's 8 pulled ${pulls} time(s) and killed ${kills} in 160 s: the full box walled the leader off`);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-B', r.verdicts.length >= 9 && bad.length === 0, `the viewer's browser did not predict the full-box pull: ${bad.length} of ${r.verdicts.length} commits diverged`);
  }

  { // LV-OPEN: THE OPEN GROUND, BOTH PATHS (Tyler + Andy 2026-10-25: "fix pathing so that the tank doesn't stand next to
    // the wall. During an 8 box it ruins the whole point"). A lone tank pulls the cellar's first pack at density 8 from
    // a tile on the pack area's edge, where one tile of his box is walled in behind the others (7 of 8 before the fix:
    // tests/hunt-core/roles.mjs tank-plants-on-open-ground); the rats never die (their row's HP, the one the spawn reads,
    // raised for this run only). Browser closed: at every server commit from 32 s the holder has his pack on all 8 of
    // his tiles. Viewed: the browser's prediction matches every commit (the world hash covers every unit's tile), so
    // one seed puts every unit on the same tile in both runtimes.
    const mis = [memberOf(M, 'a', 0, 'tank', 40)];
    mis[0].hero = Object.assign({}, mis[0].hero, { density: 8, lead: true });
    const boxes = [], rooms = [];
    /* set v0.3.9 (lane/ring-dance, one claim a tile): the pull of 8 now fills the walled tile of his edge box from inside, so the box alone
       read 8 with plantOpen gone (CI 48933289250: the mutant ESCAPED, the tank planted on 17,5, room 119). The rule is the ground he holds:
       at every commit from 32 s the holder stands where all 8 of his tiles are fed (ROOM_MAX), the open ground plantOpen walks him to */
    const where = M.HG.huntGroundOf('mill_cellar');
    const rats = rowsOf(M, 'rat', [M.ENGINE_MONSTERS]), was = rats.map((x) => x.hp);
    let r;
    try {
      for (const x of rats) x.hp = 1000000;
      r = run(M, mis, 96000, { onCommit: ({ t, srv }) => {
        if (t - T0 < 32000 || !srv.inst.world) return;
        const w = M.WS.decode(JSON.parse(srv.inst.world));
        const pk = w.packs.find((p) => p.aggro && Number.isInteger(p.holder));
        const k = pk && w.units.find((u) => u.id === pk.holder);
        boxes.push(k ? w.units.filter((u) => u.side === 'mon' && u.alive && u.target === k.id && Math.max(Math.abs(u.x - k.x), Math.abs(u.y - k.y)) <= 1).length : -1);
        rooms.push(k ? M.RO.roomAt({ ground: where.ground, grid: where.grid }, w.packs.indexOf(pk), k.x, k.y) : -1);
      } });
    } finally { rats.forEach((x, i) => { x.hp = was[i]; }); }
    console.log(`  LV-OPEN cellar pull of 8: the server's commits from 32 s held ${JSON.stringify(boxes)} beside the tank on ground of room ${JSON.stringify(rooms)}; ${r.verdicts.filter((x) => x.v === 'match').length} of ${r.verdicts.length} commits matched the prediction`);
    ok('LV-OPEN', boxes.length >= 3 && boxes.every((n) => n === 8), `browser closed: the server's commits from 32 s held ${JSON.stringify(boxes)} of the pack beside the tank, want 8 at each (a full box)`);
    ok('LV-OPEN', rooms.length >= 3 && rooms.every((n) => n === M.RO.ROOM_MAX), `browser closed: the server's commits from 32 s stood the tank on ground of room ${JSON.stringify(rooms)}, want ${M.RO.ROOM_MAX} at each (open ground: all 8 tiles fed)`);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-OPEN', r.verdicts.length >= 5 && bad.length === 0, `viewed: the browser's prediction of the open-ground pull diverged at ${bad.length} of ${r.verdicts.length} commits`);
  }

  ((M) => { // LV-RING: THE RING'S ROOMY SIDE, BOTH PATHS (Andy #64, live v0.2.45 at the Warrens: "Pathing choices. In this case, tank
    // would have wanted to stand 1 sqm above"). A tank and a healer at Coppercap Warrens, density 8 (the leader's pick), L38: the second
    // pocket's ring of 8 closes round its free centre, so the tank walking at it was stopped by the ring on its west edge,
    // (35, 7), where the ground feeds 7 slots (roles.js roomAt 119) and one or two monsters queued out of his reach every
    // pull; the south and east edges feed all 8 (pull-cycle.js roomierEdge). Browser closed: every server commit (each 2 s)
    // that finds five or more of the pull on the holder at rest finds every one of them beside him (the duo kills slowly
    // enough for the whole eight to stand on him for several commits: 7 of 8 beside him at each before). Viewed: every
    // commit matches.
    // ON A PACK THAT STANDS IN THE RING (ringsOf, 2026-12-27): the open grounds' packs rest round their room now, and the ring, with this rule, is the
    // closed grounds'. Played on the Warrens as they stood then, where it was seen.
    const roles = ['tank', 'healer'];
    const gear = { tank: { weapon: 'steel_sword', shield: 'coppercap_shield', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' },
      ranger: { weapon: 'maple_bow', ammo: 'bronze_arrows', helmet: 'boarhide_helmet', body: 'boarhide_body', pants: 'boarhide_pants', boots: 'boarhide_boots' },
      mage: { weapon: 'willow_wand', shield: 'willow_spellbook', helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots' },
      healer: { weapon: 'willow_staff', helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots' } };
    const mis = roles.map((role, i) => {
      const mi = memberOf(M, 'r' + i, i, role, 38);
      mi.huntId = 'coppercap_warrens'; mi.gold = 50000; mi.hp = 1e9; mi.equipment = gear[role];
      mi.skills = { ...mi.skills, magic: M.XP.skillXpForLevel('magic', 38) };
      mi.huntSession = Object.assign({}, mi.huntSession, { bag: role === 'ranger' ? { bronze_arrows: { loaded: 60, left: 60 } } : {} });
      mi.hero = M.SPAWN.heroSetup({ weaponType: M.HR.wornRoleKey(gear[role], M.ITEMS), options: role === 'healer' ? { role: 'healer' } : {},
        bar: [], partyRoles: roles, leaveTogether: true, lead: i === 0 });
      mi.hero = Object.assign({}, mi.hero, { density: 8 });
      return mi;
    });
    const boxes = [];
    /* a monster out of his reach at two commits running (2 s apart) is queued there; one seen once is still walking round to its place (2026-12-24, the new
       abilities: the first commit caught the eighth between two steps, and every later one found all eight beside him) */
    let far = []; const queued = [];
    /* the holder's tiles while pocket 2's pull is on him (lane/sweep-reds-1211): since the way round (movement.js wayRound, 12-07) a
       ring pulled from its short side re-gathers while the holder re-plants, so the beside/on boxes read full either way (full sweep
       48671811780: the walled-pull mutant ESCAPED). Pulled from the roomy side he holds one tile for the whole pull; the mutant
       pulled at (36, 6), the ring walked 14-16 steps round and he re-planted at (38, 7). */
    const stands = new Set();
    /* 160 s: since 2026-11-08 the pair's packs carry their rows' whole HP (was 70%), so the second pocket's pull comes later */
    const r = run(M, mis, 160000, { server: { hunt: 'coppercap_warrens' }, commitMs: 2000, onCommit: ({ srv }) => {
      if (!srv.inst.world) return;
      const w = M.WS.decode(JSON.parse(srv.inst.world));
      const pk = w.packs.find((p) => p.aggro && Number.isInteger(p.holder));
      const k = pk && w.units.find((u) => u.id === pk.holder);
      const on = k ? w.units.filter((u) => u.side === 'mon' && u.alive && u.target === k.id) : [];
      if (k && w.packs.indexOf(pk) === 1) stands.add(k.x + ',' + k.y);
      if (w.packs.indexOf(pk) !== 1 || on.length < 5 || on.some((u) => u.path.length)) return;
      const out = on.filter((u) => Math.max(Math.abs(u.x - k.x), Math.abs(u.y - k.y)) > 1).map((u) => u.id);
      queued.push(...out.filter((id) => far.includes(id))); far = out;
      boxes.push((on.length - out.length) + '/' + on.length);
    } });
    console.log(`  LV-RING Warrens pocket 2 (index 1), a tank and a healer at density 8: the server's commits with the pull at rest on the holder held ${JSON.stringify(boxes)} beside him; ${r.verdicts.filter((x) => x.v === 'match').length} of ${r.verdicts.length} commits matched the prediction`);
    ok('LV-RING', boxes.length >= 3 && !far.length && !queued.length, `browser closed: the server's commits held ${JSON.stringify(boxes)} (beside / on him) of the pull at rest on the holder, want every one beside him (none queued out of reach at two commits running, or at the last; at least 3 commits with 5 or more on him)`);
    ok('LV-RING', stands.size === 1, `browser closed: the holder stood on ${JSON.stringify([...stands])} while pocket 2's pull was on him, want one tile (pulled from the ring's roomy side, never re-planted)`);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-RING', r.verdicts.length >= 30 && bad.length === 0, `viewed: the browser's prediction of the ring's pull diverged at ${bad.length} of ${r.verdicts.length} commits`);
  })(M.RINGS || M);

  { // LV-KITE: A KITER'S PULL IS FOUGHT, BOTH PATHS. A retreat's goal was always inside the pack area but its walk was not: at the
    // area's edge, with the pack on its heels, the re-plan round the monsters stepped out, the pack reset and healed to full, and the
    // kiter re-pulled at once (Warrens pocket 0, the corridor east of x = 21). The control: the kiter reaches the edge, so "stays in"
    // is not passed by standing still.
    const eq = { weapon: 'maple_bow', ammo: 'bronze_arrows', helmet: 'boarhide_helmet', body: 'boarhide_body', pants: 'boarhide_pants', boots: 'boarhide_boots' };
    const mi = memberOf(M, 'k', 0, 'ranger', 40);
    mi.huntId = 'coppercap_warrens'; mi.gold = 50000; mi.hp = 1e9; mi.equipment = eq;
    mi.huntSession = Object.assign({}, mi.huntSession, { bag: { bronze_arrows: { loaded: 60, left: 60 } } });
    mi.hero = Object.assign({}, M.SPAWN.heroSetup({ weaponType: M.HR.wornRoleKey(eq, M.ITEMS), options: {}, bar: [], partyRoles: ['ranger'], leaveTogether: true, lead: true }), { density: 8 });
    const { ground, grid } = M.HG.huntGroundOf('coppercap_warrens');
    const area = (p, x, y) => M.LS.inArea({ ground, world: {} }, p, x, y);
    const walksOut = (p, x, y) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => M.GR.walkable(grid, x + dx, y + dy) && !area(p, x + dx, y + dy)));
    const outside = []; let resets = 0, atEdge = 0, kills = 0;
    const r = run(M, [mi], 120000, { server: { hunt: 'coppercap_warrens' }, commitMs: 2000, onCommit: ({ c, srv }) => {
      for (const e of c.tl.hunt_events) { if (e.type === 'pack_reset') resets++; if (e.type === 'kill') kills++; }
      const w = srv.inst.world && M.WS.decode(JSON.parse(srv.inst.world));
      const p = w ? w.packs.findIndex((x) => x.aggro) : -1;
      if (p < 0) return;
      const k = w.units.find((u) => u.id === w.packs[p].holder);
      if (!area(p, k.x, k.y)) outside.push([k.x, k.y]);
      if (walksOut(p, k.x, k.y)) atEdge++;
    } });
    console.log(`  LV-KITE a lone bow at the Warrens, pull 8: ${resets} pack resets, ${kills} kills, ${atEdge} commits on the area's edge; ${r.verdicts.filter((x) => x.v === 'match').length} of ${r.verdicts.length} commits matched the prediction`);
    ok('LV-KITE', resets === 0 && outside.length === 0, `browser closed: ${resets} pack resets in 120 s, the holder outside its area at ${JSON.stringify(outside)}: it must fight the pack it pulled`);
    ok('LV-KITE', atEdge >= 2 && kills >= 3, `the control: ${atEdge} commits on the area's edge, ${kills} kills: the kiter must run to the edge and fight`);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    ok('LV-KITE', r.verdicts.length >= 30 && bad.length === 0, `viewed: the browser's prediction of the kite diverged at ${bad.length} of ${r.verdicts.length} commits`);
  }

  { // LV-H: the look-ahead is ONE constant (16 swings). (A leave no longer waits it out: it lands in its 4 to 6 s exit window,
    // 1191-leave-one-hero.sql, Tyler 2026-12-08; tests/hunt-sessions-settle.mjs LEAVE-VIEWED / LEAVE-CLOSED pin the close to the data.)
    const live = server(M, [memberOf(M, 'a', 0, 'tank', 6)]).live('a');
    ok('LV-H', M.TUNE.liveSeeds === 16 && M.HS.LIVE_SEEDS === M.TUNE.liveSeeds && live.seeds.list.length === M.TUNE.liveSeeds,
      `hunt_live sends ${live.seeds.list.length} seeds (LIVE_SEEDS ${M.HS.LIVE_SEEDS}, liveSeeds ${M.TUNE.liveSeeds}), not 16`);
  }

  { // LV-M: a melee hero in range holds its tile and swings (Tyler 10-19: "back and forth between mobs").
    /* THE SIM'S FIGURE, measured 2026-10-19 (prototypes/hunt-sim, a lone knight, 600 s at dt 0.1 through
       __simFast): 10.9 tile changes per kill. No melee hero of the engine may wander more than that. */
    const SIM_TILES_PER_KILL = 10.9;
    /* THE FIGHT IS BUILT FROM DATA (lane/a-v106-reds): a hero can only wander between swings if a monster outlives a swing. On the
       formula's Cellar a rat falls to a blow or two, and the stepping mutant moved a Melee 11 times in 87 kills (bar 13): escaped.
       So for this case (a what-if on the engine's own rows, put back after, as LV-CALL does) every Cellar monster has at least
       BLOWS x the hero's largest blow (member.js snapshot): BLOWS 3, the mutant reads 110 back-and-forths over 75 kills, the
       engine 0 (5: 230 and 0). Its own HP rows stay what they are everywhere else. */
    const BLOWS = 3;
    for (const role of ['tank', 'melee_dps']) {
      const mis = [memberOf(M, 'a', 0, role, 6)];
      const side = M.MB.memberSide(mis[0], { items: M.ITEMS });
      const blow = side.member.snapshot(side.state).maxHit;
      const kinds = [...new Set(M.HG.huntGroundOf('mill_cellar').ground.pockets.flatMap((p) => [...(p.spawns || []), ...(p.pack || [])].map((s) => s.monster || s)))]
        .filter((k) => M.ENGINE_MONSTERS[k]);
      const keep = kinds.flatMap((id) => rowsOf(M, id).map((r) => [r, r.hp]));
      for (const id of kinds) { const hp = Math.max(M.ENGINE_MONSTERS[id].hp, blow * BLOWS); for (const r of rowsOf(M, id)) r.hp = hp; }
      try {
        const srv = server(M, mis);
        const steps = []; const killAt = [];
        for (let t = T0 + 16000; t <= T0 + 600000; t += 16000) {
          const c = srv.commit(t);
          if (!c) continue;
          for (const st of c.tl.hunt_track) if (st.u === mis[0].unitId) steps.push(st);
          for (const e of c.tl.hunt_events) if (e.type === 'kill' && e.u === mis[0].unitId) killAt.push(e.atMs);
        }
        const kills = killAt.length;
        let moves = 0, flips = 0;
        for (let i = 1; i < steps.length; i++) if (steps[i].x !== steps[i - 1].x || steps[i].y !== steps[i - 1].y) moves++;
        /* A back-and-forth is a step out and straight back with no kill between: the hero stepping between swings. A step
           in to pull and the same step out once the pack is dead (report #69: the knight walks on to the next pocket at
           once, by the tile it came in on) spans the fight, and is not one. */
        for (let i = 2; i < steps.length; i++) {
          const back = steps[i].x === steps[i - 2].x && steps[i].y === steps[i - 2].y;
          const moved = steps[i - 1].x !== steps[i].x || steps[i - 1].y !== steps[i].y;
          const fought = killAt.some((at) => at > steps[i - 1].atMs && at <= steps[i].atMs);
          if (back && moved && !fought) flips++;
        }
        console.log(`  LV-M ${role}: ${moves} tile changes over ${kills} kills (${(moves / Math.max(1, kills)).toFixed(2)} per kill; the sim's knight ${SIM_TILES_PER_KILL}), ${flips} back-and-forth steps in 600 s`);
        ok('LV-M', kills > 20 && moves / kills <= SIM_TILES_PER_KILL, `${role}: ${(moves / Math.max(1, kills)).toFixed(2)} tile changes per kill (sim ${SIM_TILES_PER_KILL})`);
        ok('LV-M', flips <= kills * 0.15, `${role}: ${flips} back-and-forth steps over ${kills} kills (a hero stepping between swings)`);
      } finally { for (const [r, hp] of keep) r.hp = hp; }
    }
  }

  { // LV-CALL: A CALLED ROOM, THE HUNT VIEWED (Tyler 2026-11-05: "phases", src/core/hunt/boss-phases.js). His adds spawn inside a swing with no die drawn, so the browser's prediction
    // plays the same wave at the same instant: every commit matches, both lines fall once each on the screen, and the fight ends on the kill. (The closed path: tests/boss-call-db.mjs BD-BOTH.)
    const ROWS = [['rat_king_called', { hp: 2400, atk: 1, aim: 1 }], ['drain_rat_called', { hp: 60, atk: 1, aim: 1 }]];
    const keep = ROWS.flatMap(([id, row]) => rowsOf(M, id).map((r) => [r, Object.fromEntries(Object.keys(row).map((f) => [f, r[f]]))]));
    for (const [id, row] of ROWS) for (const r of rowsOf(M, id)) Object.assign(r, row);
    try {
      /* The room's last commit is the end, whose world is gone (accrual.js: no world once everyone has left), so no prediction can match it: every commit before it must, and both lines must fall before it. This harness's server (like no real one) would go on settling members that have left. */
      const ends = [];
      let over = Infinity;
      const v = run(M, [memberOf(M, 'a', 0, 'tank', 30), memberOf(M, 'b', 1, 'melee_dps', 30)], 300000,
        { server: { hunt: 'millrace_sewer_called', id: 'i-call' }, onCommit: ({ t, c }) => { if (t <= over) for (const e of c.ends) { ends.push(e.reason); over = t; } } });
      const judged = v.verdicts.filter((x) => x.t < over);
      const bad = judged.filter((x) => x.v !== 'match');
      const lastLine = Math.max(...v.fed.events.filter((e) => e.type === 'boss_phase').map((e) => e.atMs));
      const lines = v.fed.events.filter((e) => e.type === 'boss_phase').map((e) => e.phase).join();
      console.log(`  LV-CALL the King's room, viewed: ${judged.length - bad.length} of ${judged.length} commits matched; lines ${lines}; ended ${ends.join()} at ${(over - T0) / 1000} s`);
      ok('LV-CALL', lines === 'adds,enrage', `the browser played the lines as ${lines || 'nothing'}, want adds then enrage, once each`);
      ok('LV-CALL', judged.length >= 3 && bad.length === 0, `viewed: ${bad.length} of ${judged.length} commits off the prediction`);
      ok('LV-CALL', judged.some((x) => x.t > lastLine), 'CONTROL: no commit after his second line was judged');
      ok('LV-CALL', ends.join() === 'boss_felled,boss_felled', `ended ${ends.join() || 'nothing'}, want the kill for both`);
    } finally {
      for (const [r, was] of keep) Object.assign(r, was);
    }
  }

  { // LV-DOWN: EVERY PACK DOWN, THE LEADER WALKS ON, BOTH PATHS (report #69, v0.2.63: "long pauses after killing some
    // pulls", two L45s at Wickstead; the settle never fell behind, the engine stood). A lone L6 knight clears the Cellar's
    // two pockets faster than they respawn (30 s): it stood 18 s a lap on the pocket it had cleared, then walked on.
    // BROWSER CLOSED: on the server's commits, every swing for 120 s, the leader never stands two swings running away
    // from its route's pocket while every pack is down (it waits at the next one). VIEWED: every commit matches the
    // prediction (the world hash holds every unit's tile), so the browser plays the same walk on.
    const cellar = M.HG.huntGroundOf('mill_cellar').ground;
    const srv = server(M, [memberOf(M, 'a', 0, 'tank', 6)]);
    let down = 0, stood = 0, longest = 0, prev = null;
    for (let t = T0 + M.CB.tickMs; t <= T0 + 120000; t += M.CB.tickMs) {
      if (!srv.commit(t) || !srv.inst.world) break;
      const w = M.WS.decode(JSON.parse(srv.inst.world));
      const k = w.units.find((u) => u.id === w.leader);
      const all = w.packs.every((p) => !p.alive);
      const r = cellar.pockets[cellar.route[w.routeIdx % cellar.route.length]].room;
      const onRoute = k.x >= r[0] && k.y >= r[1] && k.x <= r[2] && k.y <= r[3];
      if (all) down++;
      stood = all && w.phase === 'travel' && !onRoute && prev && prev.x === k.x && prev.y === k.y ? stood + M.CB.tickMs : 0;
      longest = Math.max(longest, stood);
      prev = { x: k.x, y: k.y };
    }
    const v = run(M, [memberOf(M, 'a', 0, 'tank', 6)], 120000);
    const bad = v.verdicts.filter((x) => x.v !== 'match');
    console.log(`  LV-DOWN cellar knight, 120 s: every pack down at ${down} commits, the longest stand on a cleared pocket ${longest / 1000} s; viewed ${v.verdicts.length - bad.length} of ${v.verdicts.length} commits matched`);
    ok('LV-DOWN', down >= 5, `CONTROL: every pack was down at ${down} of the server's commits in 120 s (the knight never outran the respawn)`);
    ok('LV-DOWN', longest <= M.CB.tickMs, `closed: with every pack down the leader stood ${longest / 1000} s on the pocket it cleared (want at most one swing: it walks on to the next)`);
    ok('LV-DOWN', v.verdicts.length >= 7 && bad.length === 0, `viewed: ${bad.length} of ${v.verdicts.length} commits off the prediction`);
  }

  { // LV-STEPS: THE AMOUNT PIPELINE, BOTH PATHS (lane/stage3-pipeline; src/core/hunt/amount.js, 27 D-1 to D-8). A two-hero party on the
    // Danger scale (Muster Barrows, the leader's plan on Steady from the ground as built): every blow, spell, tick and heal goes through the
    // one step contest. BROWSER CLOSED: the server's commits play the scale (the world carries the stance) and land blows both ways. VIEWED:
    // the browser, holding only its peer's frozen row (the pipeline's reads ride it: member.js frozenOf), predicts every commit.
    const mk = () => {
      const mis = [memberOf(M, 'a', 0, 'tank', 60), memberOf(M, 'b', 1, 'melee_dps', 60)];
      mis[0].hero = { ...mis[0].hero, risk: 'steady', danger: 0 };
      return mis;
    };
    const srv = server(M, mk(), { hunt: 'muster_barrows' });
    let onScale = false, hits = 0, taken = 0;
    for (let t = T0 + 16000; t <= T0 + 96000; t += 16000) {
      const c = srv.commit(t);
      if (!c || !srv.inst.world) break;
      const w = M.WS.decode(JSON.parse(srv.inst.world));
      onScale = onScale || w.risk === 'steady';
      const heroes = new Set(w.units.filter((u) => u.side === 'hero').map((u) => u.id));
      for (const e of c.tl.hunt_events) if (e.type === 'dmg') { if (heroes.has(e.t)) taken++; else hits++; }
    }
    const v = run(M, mk(), 96000, { server: { hunt: 'muster_barrows' } });
    const bad = v.verdicts.filter((x) => x.v !== 'match');
    console.log(`  LV-STEPS Muster on Steady, 96 s: ${hits} blows landed on monsters, ${taken} on the heroes; viewed ${v.verdicts.length - bad.length} of ${v.verdicts.length} commits matched`);
    ok('LV-STEPS', onScale && hits > 10 && taken > 5, `CONTROL: closed, the scale ${onScale ? 'played' : 'never played'} with ${hits} blows at monsters and ${taken} at heroes`);
    ok('LV-STEPS', v.verdicts.length >= 5 && bad.length === 0, `viewed: ${bad.length} of ${v.verdicts.length} commits off the prediction (${bad.slice(0, 3).map((x) => x.t - T0 + ':' + x.v).join(', ')})`);
  }

  { // LV-T: A SECOND TANK FIGHTS (Andy / Tyler 10-20: "not moving to the mobs ... when he has to move after
    // initial placement"). Two shield heroes, the pack on the leader: the second walks to its own target,
    // lands at least 60% of the leader's blows (was 25-40%) and is never more than 3 s with no engaged
    // monster beside it while one lives (was 6-50 s).
    for (const [hunt, dens] of [['meadowbrook_thicket', 0], ['millrace_sewer', 7]]) {
      const mis = [memberOf(M, 'a', 0, 'tank', 19), memberOf(M, 'b', 1, 'tank', 19)];
      for (const m of mis) { m.huntId = hunt; m.hero = Object.assign({}, M.SPAWN.heroSetup({ weaponType: 'shield', options: {}, bar: [], partyRoles: ['tank', 'tank'] }), { density: dens }); }
      const srv = server(M, mis, { hunt });
      const hits = {}; let away = 0, longest = 0, lap = -1, onHolder = 0, offHolder = 0;
      const heroIds = () => [mis[0].unitId, mis[1].unitId];
      const startsLap = lapCounter(M.HG.huntGroundOf(hunt).ground.route);
      for (let t = T0 + M.CB.tickMs; t <= T0 + 120000; t += M.CB.tickMs) {
        const c = srv.commit(t);
        if (!c) break;
        for (const e of swingsOnly(c.tl.hunt_events)) {
          if (e.type === 'dmg') hits[e.u] = (hits[e.u] || 0) + 1;
          if (startsLap(e)) lap++;
          /* a monster's swing at a tank (landed or missed: what trains its Defense), on or off the lap's holder
             (the leader's tank the first lap, the next by seat the one after) */
          if ((e.type === 'dmg' || e.type === 'miss') && !heroIds().includes(e.u) && heroIds().includes(e.t) && lap >= 0) {
            if (e.t === heroIds()[lap % 2]) onHolder++; else offHolder++;
          }
        }
        /* a party whose world is gone ended (a death ends it for everyone): the two tanks did not hold 120 s */
        if (!srv.inst.world) { ok('LV-T', false, `${hunt} d${dens}: the instance ended ${(t - T0) / 1000} s in (a hero died)`); break; }
        const w = M.WS.decode(JSON.parse(srv.inst.world));
        const engaged = w.units.filter((u) => u.side === 'mon' && u.alive && Number.isInteger(u.target));
        const h = w.units.find((u) => u.id === mis[1].unitId);
        if (!h || !h.alive) break;
        const beside = engaged.some((m) => Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) <= 1);
        away = engaged.length && !beside ? away + M.CB.tickMs : 0;
        longest = Math.max(longest, away);
      }
      const a = hits[mis[0].unitId] || 0, b = hits[mis[1].unitId] || 0;
      console.log(`  LV-T ${hunt} d${dens}: leader ${a} blows, second tank ${b} (${Math.round(b / Math.max(1, a) * 100)}%), longest ${longest / 1000} s with no engaged monster beside it`);
      ok('LV-T', a > 10 && b >= a * 0.6, `${hunt} d${dens}: the second tank landed ${b} blows to the leader's ${a} (want >= 60%)`);
      ok('LV-T', longest <= 3000, `${hunt} d${dens}: the second tank stood ${longest / 1000} s with no engaged monster beside it (want <= 3 s)`);
      /* ONE HOLDER A LAP (designer 2026-10-21, Option A; live v0.2.24: "monsters are retargeting onto the
         secondary member often, until the primary uses Challenge"): the monsters swing only at the lap's holder
         (no other hero is here to overflow from). */
      console.log(`  LV-T ${hunt} d${dens}: ${lap + 1} lap(s) begun; monster swings at the lap's holder ${onHolder}, at the other tank ${offHolder}`);
      ok('LV-T', onHolder > 10 && offHolder === 0, `${hunt} d${dens}: the monsters swung ${onHolder} times at the lap's holder and ${offHolder} at the other tank (want all on the holder)`);
    }
    /* VIEWED: the browser's live engine shows the same holder (its events are the server's, LV-D) over two laps of
       the Sewer: in each lap the monsters swing at ONE tank, the leader holds the first lap and the second tank the
       next (since bug #61 the lap's holder pulls its own lap, so no Challenge yanks a pack), and every commit matches. */
    const mis = [memberOf(M, 'a', 0, 'tank', 19), memberOf(M, 'b', 1, 'tank', 19)];
    for (const m of mis) { m.huntId = 'millrace_sewer'; m.hero = Object.assign({}, M.SPAWN.heroSetup({ weaponType: 'shield', options: {}, bar: [], partyRoles: ['tank', 'tank'] }), { density: 7 }); }
    /* 600 s (was 480): since monsters a little harder (2026-11-19, balance-sheet.js STAT_FORMULA x1.1) a Sewer lap for this pair runs about 490 s, so 480 s saw one */
    const v = run(M, mis, 600000, { server: { hunt: 'millrace_sewer' } });
    const ids = [mis[0].unitId, mis[1].unitId];
    const startsLap = lapCounter(M.HG.huntGroundOf('millrace_sewer').ground.route);
    const laps = [];
    for (const e of swingsOnly(v.fed.events).sort((x, y) => x.atMs - y.atMs)) {
      if (startsLap(e)) laps.push({ swings: {}, casts: 0 });
      const lap = laps[laps.length - 1];
      if (!lap) continue;
      if ((e.type === 'dmg' || e.type === 'miss') && !ids.includes(e.u) && ids.includes(e.t)) lap.swings[e.t] = (lap.swings[e.t] || 0) + 1;
      if (e.type === 'cast' && e.ability === 'challenge') lap.casts++;
    }
    const mixed = laps.filter((l) => Object.keys(l.swings).length > 1).length;
    const unmatched = v.verdicts.filter((x) => x.v !== 'match').length;
    const words = laps.map((l) => Object.entries(l.swings).map(([u, n]) => (Number(u) === ids[0] ? 'leader ' : 'second ') + n).join('+') + ' / ' + l.casts + ' cast(s)').join(', ');
    console.log(`  LV-T viewed (browser engine, sewer d7, 600 s): ${laps.length} lap(s), monster swings and Challenges by lap [${words}], ${mixed} lap(s) with both tanks hit; ${unmatched} of ${v.verdicts.length} commits off the prediction`);
    ok('LV-T', laps.length >= 2 && mixed === 0 && unmatched === 0, `viewed: ${laps.length} lap(s), ${mixed} lap(s) with both tanks hit, ${unmatched} commits off the prediction (want 2+, 0, 0)`);
    ok('LV-T', laps.length >= 2 && (laps[0].swings[ids[0]] || 0) > 0 && (laps[1].swings[ids[1]] || 0) > 0,
      `viewed: by lap [${words}]: want the leader holding the first lap and the second tank the next`);
  }

  { // LV-HOLD: ONE TANK HOLDS, BOTH PATHS (Tyler 2026-10-22, the party's "One tank holds"). Two tanks at the Sewer
    // (d7): the viewer `a` (seat 0, the pull's leader) and the party leader `b` (seat 1), who picked ITSELF to hold
    // every lap. BROWSER CLOSED: on the server's commits every monster swing at a tank goes to `b`, from the first
    // lap (a world made with the pick holds it at once, never the leader's tank by turns) through the laps after.
    // VIEWED: the viewer's browser, which holds `b` only as frozen numbers, predicts every commit (its frozen hero
    // carries `hold`). A CHANGE MID-HUNT (b sets "Take turns") is read at the next settle and takes force only when
    // the lap ends: world.hold stays b's until world.runs moves, then it is null.
    const mk = () => {
      const mis = [memberOf(M, 'a', 0, 'tank', 19), memberOf(M, 'b', 1, 'tank', 19)];
      for (const m of mis) {
        m.huntId = 'millrace_sewer';
        m.hero = Object.assign({}, M.SPAWN.heroSetup({ weaponType: 'shield', options: {}, bar: [], partyRoles: ['tank', 'tank'], lead: m.user === 'b', hold: 1 }), { density: 7 });
      }
      return mis;
    };
    const swingsAt = (evs, ids) => {
      const out = { pick: 0, other: 0 };
      for (const e of swingsOnly(evs)) if ((e.type === 'dmg' || e.type === 'miss') && !ids.includes(e.u) && ids.includes(e.t)) out[e.t === ids[1] ? 'pick' : 'other']++;
      return out;
    };
    /* browser closed: the server's commits alone, with the change to "Take turns" at 1,000 s (two laps begun by then: since 2026-11-08 a pack carries its row's whole HP for a pair, a lap about 450 s) */
    const mis = mk();
    const srv = server(M, mis, { hunt: 'millrace_sewer' });
    const evs = []; const seen = []; let changeAt = null;
    /* to 1,600 s (was 1,400): since monsters a little harder (2026-11-19) the laps end about 490 s apart (490 s, 980 s), so the lap after the change ends near 1,470 s */
    for (let t = T0 + M.CB.tickMs; t <= T0 + 1600000; t += M.CB.tickMs) {
      if (t === T0 + 1000000) { mis[1].hero = Object.assign({}, mis[1].hero, { hold: null }); changeAt = t; }
      const c = srv.commit(t);
      if (!c) break;
      if (!srv.inst.world) { ok('LV-HOLD', false, `closed: the instance ended ${(t - T0) / 1000} s in (a hero died)`); break; }
      const w = M.WS.decode(JSON.parse(srv.inst.world));
      if (changeAt === null) for (const e of c.tl.hunt_events) evs.push(e);
      seen.push({ t, runs: w.runs, hold: w.hold, holdNext: w.holdNext });
    }
    const ids = [mis[0].unitId, mis[1].unitId];
    const before = seen.filter((s) => s.t < changeAt);
    const s = swingsAt(evs, ids);
    const lapsBefore = before.length ? before[before.length - 1].runs : 0;
    const turnsAt = seen.filter((x, i) => i > 0 && x.runs !== seen[i - 1].runs).map((x) => (x.t - T0) / 1000 + ' s');
    console.log(`  LV-HOLD closed: laps ended at [${turnsAt.join(', ')}], the change at ${(changeAt - T0) / 1000} s; monster swings at the pick ${s.pick}, at the leader's tank ${s.other} before it`);
    ok('LV-HOLD', lapsBefore >= 1 && s.pick > 10 && s.other === 0, `closed: over ${lapsBefore + 1} lap(s) the monsters swung ${s.pick} times at the picked tank and ${s.other} at the other (want 2+ laps, all on the pick)`);
    ok('LV-HOLD', before.every((x) => x.hold === ids[1] && x.holdNext === ids[1]), 'closed: before the change the pick in force was not b\'s unit at every commit: ' + JSON.stringify(before.slice(0, 3)));
    const after = seen.filter((x) => x.t >= changeAt);
    const lapAtChange = after.length ? after[0].runs : null;
    const sameLap = after.filter((x) => x.runs === lapAtChange), nextLaps = after.filter((x) => x.runs > lapAtChange);
    ok('LV-HOLD', after.length > 0 && after.every((x) => x.holdNext === null), 'closed: the settle did not read the change to "Take turns" (holdNext ' + JSON.stringify(after.map((x) => x.holdNext).slice(0, 3)) + ')');
    ok('LV-HOLD', sameLap.length > 0 && sameLap.every((x) => x.hold === ids[1]), 'closed: the change took force mid-lap: ' + JSON.stringify(sameLap.slice(0, 3)));
    ok('LV-HOLD', nextLaps.length > 0 && nextLaps.every((x) => x.hold === null), `closed: after the lap ended the pick in force is ${JSON.stringify(nextLaps.slice(0, 2))}, want null (no lap ended: ${nextLaps.length === 0})`);
    /* viewed: the browser of `a` predicts the pick's laps (b's frozen hero carries hold) */
    const vm = mk();
    const v = run(M, vm, 240000, { server: { hunt: 'millrace_sewer' } });
    const vs = swingsAt(v.fed.events, [vm[0].unitId, vm[1].unitId]);
    const unmatched = v.verdicts.filter((x) => x.v !== 'match').length;
    console.log(`  LV-HOLD viewed (browser engine, sewer d7, 240 s): monster swings at the pick ${vs.pick}, at the leader's tank ${vs.other}; ${unmatched} of ${v.verdicts.length} commits off the prediction`);
    ok('LV-HOLD', vs.pick > 10 && vs.other === 0 && unmatched === 0 && v.verdicts.length >= 9, `viewed: ${vs.pick} swings at the pick, ${vs.other} at the other tank, ${unmatched} of ${v.verdicts.length} commits off (want all on the pick, 0 off)`);
    const src = readFileSync(join(M.base || ROOT, FN, 'hunt-settle.js'), 'utf8');
    ok('LV-HOLD', /_hold: Number\.isInteger\(inst\.hold_seat\)/.test(src) && /hold: m\._hold/.test(src), 'hunt-settle.js does not hand the engine hr_hunt_instance_read `hold_seat`');
  }

  { // LV-PULL: THE HOLDER PULLS (bug #61, Andy 10-22 at the Warrens; Coordinator rulings 2026-10-22 within Tyler 10-16).
    // Andy's party as live: Eddie (seat 0, L40 sword-and-shield tank, leads) and Fremulon (seat 1, sword-and-shield tank; the
    // SHIELD makes the tank since Tyler 2026-10-23, so each carries the Practice Shield), Apollo (seat 2,
    // wand) beside them, density 5. Before: Eddie pulled every lap and the other holder's Challenge yanked the pack off
    // him (6 casts a lap). In BOTH modes the holder now makes the pull: under "Take turns" the lap's holder, under "One
    // tank holds: Fremulon" Fremulon every lap (a world opened with the pick pulls with it from its first lap).
    // BROWSER CLOSED: at every commit the pull leader is the holder (it changes only when the lap ends) and every pack in
    // a fight is held by it; the monsters swing at the holder only; the holder casts no Challenge, since nothing ever sits on
    // Apollo (the control: 0 swings at him). The other tank's groups what still runs in from round the room (group-up.js strays, 2026-12-27). VIEWED: Apollo's browser predicts every commit and plays the same laps.
    const andy = (hold) => {
      const row = (user, seat, levelXp, skills, equipment, weaponType, lead) => {
        const mi = memberOf(M, user, seat, 'tank', 6);
        /* the recorded XP was earned on the old skill curve: each hero plays the levels it held (skill-lines.mjs restateSkills; 27 P-3 moved the
           combat skills onto the Level clock, where a level near 40 costs about four times the XP), and Eddie's Melee keeps the XP still to its
           next level, so the viewed control's peer level move (his Melee 42) still comes near 600 s. FOOD FOR THE WHOLE RUN (balance-blind,
           like the rows and gear below): on 30 shrimp Eddie ate his last at about 1,000 s, and with his Melee 42 at 634 s the fight ran so that
           he died at 1,044 s under Take turns (no level move: no death). Who pulls and holds is food-blind. */
        const held = restateSkills(skills, 'geometric', M.XP);
        if (user === 'eddie') held.melee = restateSkills({ melee: skills.melee }, 'geometric', M.XP, 'toGo').melee;
        mi.huntSession = Object.assign({}, mi.huntSession, { bag: { cooked_shrimp: { loaded: 120, left: 120, essential: true } } });
        mi.huntId = 'coppercap_warrens'; mi.levelXp = levelXp; mi.skills = held; mi.equipment = equipment;
        mi.hero = Object.assign({}, M.SPAWN.heroSetup({ weaponType, options: { stance: 'offensive' }, bar: [], partyRoles: ['tank', 'tank', 'mage'], lead, hold }), { density: 5 });
        return mi;
      };
      const plate = { body: 'bronze_platebody', pants: 'steel_platelegs', boots: 'bronze_boots' };
      return [
        row('eddie', 0, 3696348, { melee: 1212343, defense: 1166560, magic: 7056, ranged: 0, inner_flame: 76422 }, { weapon: 'steel_sword', shield: 'practice_shield', helmet: 'iron_helm', ...plate }, 'shield', true),
        row('fremulon', 1, 3370870, { melee: 965112, defense: 636093, magic: 6894, ranged: 0, inner_flame: 84294 }, { weapon: 'iron_sword', shield: 'practice_shield', helmet: 'steel_helm', ...plate }, 'shield', false),
        row('apollo', 2, 1509460, { melee: 4015, defense: 267, magic: 220560, ranged: 405, inner_flame: 26451 },
          { weapon: 'practice_wand', shield: 'practice_spellbook', helmet: 'leather_helmet', body: 'leather_body', boots: 'leather_boots' }, 'wand', false),
      ];
    };
    const hunt = 'coppercap_warrens';
    const tally = (evs, ids) => {
      const laps = [];
      const startsLap = lapCounter(M.HG.huntGroundOf(hunt).ground.route);
      for (const e of evs) {
        if (startsLap(e)) laps.push({ at: {}, casts: 0, by: {} });
        const lap = laps[laps.length - 1];
        if (!lap) continue;
        if ((e.type === 'dmg' || e.type === 'miss') && !ids.includes(e.u) && ids.includes(e.t)) lap.at[e.t] = (lap.at[e.t] || 0) + 1;
        if (e.type === 'cast' && e.ability === 'challenge') { lap.casts++; lap.by[e.u] = (lap.by[e.u] || 0) + 1; }
      }
      return laps;
    };
    /* SPELLS OFF HERE (lane/b-area-data): the bug #61 party in its 10-22 gear (bronze bodies, Practice Shields, Offensive) cannot
       live 600 s through the Warrens' spells (Fremulon falls at 516 s under Take turns, and a fallen holder ends the laps this arm
       reads). Who pulls and holds is spell-blind; LV-SPELL and LV-4P play the spells on both paths. */
    /* ...AND THE WARRENS' FIVE ON THEIR ROWS BEFORE 2026-11-19 (monsters a little harder, balance-sheet.js STAT_FORMULA x1.1): on the new rows the bug #61 party
       in its 10-22 gear loses Fremulon mid-lap (Eddie holds his laps under "One tank holds", 85 packs held by another), and a fallen holder ends the laps
       this arm reads. Who pulls and holds is balance-blind; LV-4P plays the Warrens as they ship. */
    withGear(M, PARTY_61_GEAR, () => withRows(M, WARRENS_BEFORE_STEP, () => withoutSpells(M, () => {
    for (const [mode, hold] of [['Take turns', null], ['One tank holds: Fremulon', 1]]) {
      /* the holder of lap i (by `runs`): the lap's turn, or Fremulon every lap */
      const holderOf = (ids, i) => (hold === null ? ids[i % 2] : ids[1]);
      /* browser closed */
      const mis = andy(hold);
      const srv = server(M, mis, { hunt });
      const evs = []; let wrongLeader = 0, wrongHolder = 0, commits = 0;
      for (let t = T0 + M.CB.tickMs; t <= T0 + 1500000; t += M.CB.tickMs) {
        const c = srv.commit(t);
        if (!c) break;
        if (!srv.inst.world) { ok('LV-PULL', false, `${mode}, closed: the instance ended ${(t - T0) / 1000} s in (a hero died)`); break; }
        for (const e of c.tl.hunt_events) evs.push(e);
        const w = M.WS.decode(JSON.parse(srv.inst.world));
        const lapHolder = holderOf([mis[0].unitId, mis[1].unitId], w.runs);
        commits++;
        if (w.leader !== lapHolder) wrongLeader++;
        wrongHolder += w.packs.filter((pk) => pk.aggro && pk.holder !== lapHolder).length;
      }
      const ids = [mis[0].unitId, mis[1].unitId, mis[2].unitId];
      const laps = tally(evs.sort((x, y) => x.atMs - y.atMs), ids);
      const lapWords = (ls) => ls.map((l) => ['E', 'F', 'A'].map((n, i) => n + (l.at[ids[i]] || 0)).join('/') + ' c' + l.casts).join(', ');
      const offHolder = laps.reduce((n, l, i) => n + Object.entries(l.at).filter(([u]) => Number(u) !== holderOf(ids, i)).reduce((m, [, k]) => m + k, 0), 0);
      const casts = laps.reduce((n, l, i) => n + (l.by[holderOf(ids, i)] || 0), 0), onApollo = laps.reduce((n, l) => n + (l.at[ids[2]] || 0), 0);
      console.log(`  LV-PULL ${mode}, closed (Andy's party, Warrens d5, 1,500 s): ${laps.length} lap(s) [${lapWords(laps)}]; pull leader off the holder at ${wrongLeader} of ${commits} commits, ${wrongHolder} pack(s) held by another`);
      ok('LV-PULL', laps.length >= 3 && wrongLeader === 0 && wrongHolder === 0, `${mode}, closed: over ${laps.length} lap(s) the pull leader was not the holder at ${wrongLeader} of ${commits} commits and ${wrongHolder} pack(s) were held by another tank (want 3+ laps, 0, 0)`);
      ok('LV-PULL', onApollo === 0 && casts === 0 && offHolder === 0, `${mode}, closed: ${casts} Challenge cast(s), ${offHolder} monster swing(s) off the holder, ${onApollo} at Apollo (want 0, 0; control 0)`);
      /* viewed: Apollo's browser (Eddie and Fremulon are its peers: their frozen heroes), the closed half's 1,500 s. A PEER'S LEVEL OR SKILL
         GAINED MID-HUNT is one the browser cannot foresee (it never holds a peer's XP, Tyler 2026-10-20): Eddie's Melee 42, near 600 s, left
         the browser on his Melee 41 rolls, and a swing he hit on the server missed in the browser 150 s on (752 s under "One tank holds" on
         the one party table; 1,024 s before it, on the board since 11-08; the rule read 736 s for a day). Each commit names the peers' keys at
         its window's start (hunt-settle.js huntPeerKeys); a key the prediction does not run restarts it from the start point (run's refresh,
         live-link.js), so every commit matches. CONTROL: a peer's numbers do move (a refresh); never more refreshes than moves (no loop).
         0 off holds only while the level's OWN window agrees: the server counts a level from the next swing, and the first commit that names it is
         the one after (keys at the window's start). One that moves a blow first is diverged, and the page restarts on that (PARTY_61_GEAR). */
      const vm = andy(hold);
      const peerLv = () => JSON.stringify([vm[0], vm[1]].map((m) => [M.XP.charLevelFromXp(m.levelXp), M.XP.levelsOf(m.skills)]));
      let lvWas = null, moves = 0;
      const v = run(M, [vm[2], vm[0], vm[1]], 1500000, { server: { hunt }, onCommit: () => { const s = peerLv(); if (lvWas !== null && s !== lvWas) moves++; lvWas = s; } });
      const vids = [vm[0].unitId, vm[1].unitId, vm[2].unitId];
      const vlaps = tally(v.fed.events.slice().sort((x, y) => x.atMs - y.atMs), vids);
      const vOff = vlaps.reduce((n, l, i) => n + Object.entries(l.at).filter(([u]) => Number(u) !== holderOf(vids, i)).reduce((m, [, k]) => m + k, 0), 0);
      const vCasts = vlaps.reduce((n, l, i) => n + (l.by[holderOf(vids, i)] || 0), 0), unmatched = v.verdicts.filter((x) => x.v !== 'match').length;
      const firstOff = v.verdicts.find((x) => x.v !== 'match');
      /* the browser's key of each peer's row as it lands (through JSON) is the server's (a mismatch would restart it every commit) */
      const sp = v.srv.live(vm[2].user, 0), keys = M.HS.huntPeerKeys(v.srv.inst, [vm[0], vm[1], vm[2]]);
      const wire = sp.members.filter((m) => m.frozen).every((m) => M.MB.frozenKey(JSON.parse(JSON.stringify(m.frozen))) === keys[m.key]);
      console.log(`  LV-PULL ${mode}, viewed (1,500 s): ${vlaps.length} lap(s), ${vCasts} Challenge cast(s), ${vOff} swing(s) off the holder; ${unmatched} of ${v.verdicts.length} commits off the prediction${firstOff ? ' (first at ' + (firstOff.t - T0) / 1000 + ' s)' : ''}; peers' levels moved at ${moves} commit(s), refreshed at ${v.refreshes.map((t) => (t - T0) / 1000 + ' s').join(', ') || 'none'}`);
      ok('LV-PULL', vlaps.length >= 3 && vCasts === 0 && vOff === 0 && unmatched === 0 && v.verdicts.length >= 90, `${mode}, viewed: ${vlaps.length} lap(s), ${vCasts} cast(s), ${vOff} swing(s) off the holder, ${unmatched} of ${v.verdicts.length} commits off${firstOff ? ' (first at ' + (firstOff.t - T0) / 1000 + ' s)' : ''} (want 3+, 0, 0, 0)`);
      ok('LV-PULL', moves >= 1 && v.refreshes.length >= 1 && v.refreshes.length <= moves, `${mode}, viewed: the peers' levels moved at ${moves} commit(s) and the prediction restarted for them ${v.refreshes.length} time(s) (want 1+ moves; 1+ restarts, never more than the moves)`);
      ok('LV-PULL', wire, `${mode}, viewed: a peer's frozen row keys otherwise in the browser (through JSON) than on the server`);
    }
    })));
  }

  { // LV-TGT: "STRONGEST" AND "FOLLOW" ON A MIXED PACK, BOTH PATHS (Andy a08, live v0.2.33: "Strongest and Follow
    // both seem to just target the first creature"). A Glade trio at density 8 (crows, poachers, vines, a sluicer: their
    // max HP differ): `a` the tank leads on Nearest, `b` a Melee DPS on "Follow", `c` a Melee DPS on "Strongest".
    // BROWSER CLOSED: at the server's swing boundaries with 2+ monsters engaged, b stands on the leader's monster at 85%+
    // of them (before: 56%; it took the leader's LAST blow's monster, at a pull one of the pack before, so it opened on its
    // own nearest and kept it), and c on a strongest-kind monster at 80%+ of the mixed ones, 30+ points above the Nearest
    // leader (the control). VIEWED: b's browser (a and c its peers) predicts every commit and plays b's and c's blows
    // exactly as the server's commits hold them.
    const hunt = 'mosslight_glade', SPAN = 300000;
    const mk = () => [['a', 'tank', null], ['b', 'melee_dps', 'follow'], ['c', 'melee_dps', 'strongest']].map(([user, role, mode], i) => {
      const mi = memberOf(M, user, i, role, 30);
      mi.huntId = hunt;
      /* THE STEEL A LEVEL 30 HERO WEARS (Tyler's harder Glade, 2026-11-02): in the practice set the tank now dies at 8 each and the span ends */
      mi.equipment = Object.assign({}, mi.equipment, { helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' });
      mi.hero = Object.assign({}, M.SPAWN.heroSetup({ weaponType: role === 'tank' ? 'sword' : 'hammer', options: mode ? { target_mode: mode } : {},
        bar: [], partyRoles: ['tank', 'melee_dps', 'melee_dps'], lead: i === 0 }), { density: 8 });
      return mi;
    });
    const mis = mk();
    const srv = server(M, mis, { hunt });
    const n = { lead: 0, onLead: 0, walkIn: 0, mixed: 0, onTop: 0, leaderOnTop: 0 };
    let ended = null;
    for (let t = T0 + M.CB.tickMs; t <= T0 + SPAN; t += M.CB.tickMs) {
      const c = srv.commit(t);
      if (!c || !srv.inst.world) { ended = t - T0; break; }
      const w = M.WS.decode(JSON.parse(srv.inst.world));
      const eng = w.units.filter((u) => u.side === 'mon' && u.alive && Number.isInteger(u.target));
      if (eng.length < 2) continue;
      const [A, B, C] = mis.map((m) => w.units.find((u) => u.id === m.unitId));
      if (!A || !B || !C) continue;
      const on = (h) => eng.find((m) => m.id === h.target) || null;
      /* THE WALK IN (natural packs, 2026-12-27): the pack runs at the leader while he walks on into the room (roles.js walksOn), and his
         follower, with nothing in reach yet, walks behind him (RO-05): it has chosen no monster, so there is none to judge. Counted apart. */
      if (w.leader === A.id && on(A)) { if (A.path.length && !Number.isInteger(B.target)) n.walkIn++; else { n.lead++; if (B.target === A.target) n.onLead++; } }
      const top = Math.max(...eng.map((m) => m.maxHp));
      if (new Set(eng.map((m) => m.maxHp)).size > 1) {
        n.mixed++;
        if (on(C) && on(C).maxHp === top) n.onTop++;
        if (on(A) && on(A).maxHp === top) n.leaderOnTop++;
      }
    }
    const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
    console.log(`  LV-TGT closed (Glade trio, d8, ${SPAN / 1000} s): Follow on the leader's monster at ${n.onLead}/${n.lead} boundaries (${n.walkIn} more walking in); Strongest on the strongest kind at ${n.onTop}/${n.mixed} mixed ones (the Nearest leader ${n.leaderOnTop})`);
    ok('LV-TGT', ended === null, `closed: the trio's hunt ended ${ended} ms in (a death or a refusal; the rule needs the whole span)`);
    /* 90%+ (lane/refhero-recut, 2026-11-27): on the Glade's rows re-derived on the clock's REF_HERO the follower stands on the leader's monster
       at 77 of 80 (96%), and following the leader's last blow alone reads 72 of 85, 84.7%, which rounded onto the old 85% bar */
    /* 85%+ again (lane/engine-movement, 2026-12-06): no hero stops on a tile another holds now (QA #4: the Melee DPS stood on the tank's tile,
       the two drawn as one sprite), and the tank's own tile, beside his target by definition, was the follower's last free tile beside it;
       with it gone the follower hits a neighbour of the mark (roles.js closeIn's designed fallback) and reads 73 of 82 (89%) where the
       stacking read 77 of 80 (96%). The bar went 85 -> 90 (lane/refhero-recut) only for the last-blow mutant's 84.7%, which this lane
       re-reads under its own engine (tests/hunt-live.mjs --mutate --only LV-TGT, every LV-TGT mutant caught) */
    ok('LV-TGT', n.lead >= 40 && pct(n.onLead, n.lead) >= 85, `closed: "Follow" stood on the leader's monster at ${n.onLead} of ${n.lead} boundaries (want 40+ boundaries, 85%+)`);
    /* (8 of 91 read in the walk in, one a pull; more would be a follower that chooses nothing) */
    ok('LV-TGT', n.walkIn <= 12, `closed: "Follow" had chosen no monster at ${n.walkIn} boundaries while the leader walked (want 12 at most, one a pull)`);
    ok('LV-TGT', n.mixed >= 40 && pct(n.onTop, n.mixed) >= 80 && pct(n.onTop, n.mixed) >= pct(n.leaderOnTop, n.mixed) + 30,
      `closed: "Strongest" stood on the strongest kind at ${n.onTop} of ${n.mixed} mixed boundaries, the Nearest leader at ${n.leaderOnTop} (want 40+, 80%+, 30+ points above)`);
    /* viewed: b's browser */
    const vm = mk();
    const v = run(M, [vm[1], vm[0], vm[2]], SPAN, { server: { hunt } });
    const ids = [vm[1].unitId, vm[2].unitId];
    const last = v.verdicts.length ? v.verdicts[v.verdicts.length - 1].t : T0;
    const blows = (evs) => evs.filter((e) => (e.type === 'dmg' || e.type === 'miss') && ids.includes(e.u) && e.atMs < last)
      .map((e) => e.atMs + ':' + e.type + ':' + e.u + '>' + e.t).sort();
    const srvBlows = blows(v.verdicts.flatMap((x) => x.tl.hunt_events)), fedBlows = blows(v.fed.events);
    const unmatched = v.verdicts.filter((x) => x.v !== 'match').length;
    const same = srvBlows.length === fedBlows.length && srvBlows.every((x, i) => x === fedBlows[i]);
    console.log(`  LV-TGT viewed: ${unmatched} of ${v.verdicts.length} commits off the prediction; b's and c's blows: server ${srvBlows.length}, browser ${fedBlows.length}, same ${same}`);
    ok('LV-TGT', v.verdicts.length >= 15 && unmatched === 0 && srvBlows.length > 50 && same,
      `viewed: ${unmatched} of ${v.verdicts.length} commits off, ${srvBlows.length} server blows vs ${fedBlows.length} predicted (same ${same}); want 15+ commits, 0 off, 50+ blows, the same`);
  }

  { // LV-Q: ONE DEATH STOPS THE WHOLE PARTY AT ONCE (Tyler 2026-10-19; live v0.2.23, Andy: "2nd char starts to run
    // away after death"). A duo whose tank falls (Andy's was a Sewer duo at 8): from the sub-step the tank dies nobody acts again
    // for the rest of that swing (the fallen hero's hunt ends at its next boundary; the survivor hunts on from the next swing, a death
    // sends only that hero home since lane/bag-full-party). Before: the ranger, alone and targeted, kited 5 tiles away for the rest
    // of the swing and could take blows the death had already ended. BROWSER CLOSED: the server's commits; VIEWED: the live engine's
    // fed swings (LV-D: the same).
    // THE DEADLY CASE IS BUILT HERE, FROM DATA (lane/b-ground-formula-fix): the formula made the Sewer a gentle ground (no blow
    // passes 10% of its floor hero's HP, balance-sheet.js), and Andy's duo at 14 no longer fell in 10 minutes. So the rule
    // no longer leans on how hard a ground's rows hit: for this case only (a what-if on the engine's own rows, put back after,
    // as LV-CALL does) every Sewer monster's blow reaches a sixth of the tank's max HP (deadlyRows, the harness's one builder;
    // perf-budget's death scene uses it too). No to-hit floor here: at 60% the tank fell in the first pull (13.9 s), before the
    // ranger fought, and the run-on mutant had nothing to show; at 1/6 alone he falls at 170.5 s, both heroes fighting.
    const HUNT = 'millrace_sewer', SHARE = 6;
    /* the tank stands Balanced: on a tank's own default (Defensive, 1621-party-styles-role-defaults.generated.sql) it lives the 10 minutes */
    const mk = () => { const mis = [memberOf(M, 'a', 0, 'tank', 14, { stance: 'balanced' }), memberOf(M, 'b', 1, 'ranger', 14)];
      for (const m of mis) { m.huntId = HUNT; m.hero = Object.assign({}, m.hero, { density: 8 }); } return mis; };
    /* A TO-HIT FLOOR OF 28% (lane/refhero-recut, 2026-11-27): the Sewer's aims re-derived on the clock's REF_HERO land less on this tank, and with
       none the duo never fell in 10 minutes; at 28% the tank falls at 264 s, the set's fight to the tenth of a second (from 40% it falls in the
       first pull, before the ranger fights) */
    const deadly = deadlyRows(M, HUNT, mk()[0], { share: SHARE, hit: 0.28 });
    const tankHp = deadly.hp;
    deadly.put();
    try {
      /* what the party did after the death, inside the death's own swing (to the next boundary on the duo's one clock) */
      const tick = M.CB.tickMs;
      const after = (steps, events, ids) => {
        const death = events.find((e) => e.type === 'kill' && ids.includes(e.t));
        if (!death) return null;
        const end = T0 + (Math.floor((death.atMs - T0) / tick) + 1) * tick;
        const inSwing = (t) => t > death.atMs && t < end;
        return { at: death.atMs - T0, steps: steps.filter((s) => ids.includes(s.u) && inSwing(s.atMs)).length,
          blows: events.filter((e) => inSwing(e.atMs) && (ids.includes(e.u) || ids.includes(e.t))).length };
      };
      const mis = mk();
      const srv = server(M, mis, { hunt: HUNT });
      const steps = [], events = [];
      let ids = [];
      /* the first commit is one swing long, so both heroes are named before any death (a fast one fell inside a first 10 s commit, unnamed) */
      for (let t = T0 + 2000; t <= T0 + 600000 && !mis.some((m) => m.unitId === null && m.huntSession.swingIndex > 0) && !after(steps, events, ids); t += t === T0 + 2000 ? 8000 : 10000) {
        const c = srv.commit(t);
        if (!ids.length) ids = mis.map((m) => m.unitId);
        if (c) { steps.push(...c.tl.hunt_track); events.push(...c.tl.hunt_events); }
      }
      const closed = after(steps, events, ids);
      const vm = mk();
      let vids = [];
      const v = run(M, vm, closed ? closed.at + 4000 : 1000, { server: { hunt: HUNT }, commitMs: 2000,
        onCommit: () => { if (!vids.length) vids = vm.map((m) => m.unitId); } });
      const viewed = after(v.fed.steps, v.fed.events, vids);
      console.log(`  LV-Q a Sewer duo's tank falls at ${closed && closed.at} ms (blows to a 1/${SHARE} of its ${tankHp} HP): after it, closed ${closed && closed.steps} hero steps / ${closed && closed.blows} blows, viewed ${viewed && viewed.steps} / ${viewed && viewed.blows}`);
      ok('LV-Q', !!closed && !!viewed, 'the duo never lost a hero in 10 minutes (the rule needs a death)');
      ok('LV-Q', closed && closed.steps === 0 && closed.blows === 0, `browser closed: in the death's swing the party took ${closed && closed.steps} steps and ${closed && closed.blows} blows after it`);
      ok('LV-Q', viewed && viewed.steps === 0 && viewed.blows === 0, `viewed: in the death's swing the party took ${viewed && viewed.steps} steps and ${viewed && viewed.blows} blows on screen after it`);
    } finally {
      deadly.back();
    }
  }

  { // LV-E: THE HUNT ENDS IN THE BROWSER WITHOUT FREEZING IT (Andy, live v0.2.22: "crashing in Coppercap Warrens
    // when my tank dies ... both games freeze ... refresh doesn't work"). Every member of the instance left (the
    // tank died, the party's hunt with it): the engine's clock stands, and the live view must stop there, not run
    // empty swings forever. The real LiveLink frame step, VIEWED (the death played live) and on a RELOAD (a start
    // point from before the death, caught up across it), runs in a child process: a frame that never returns is
    // a timeout there, not a hung test.
    // (At Hask's Ford since 2026-12-27: the Warrens' first pack runs in one after another now, and a Level 3 tank lived through it.)
    const mis = [memberOf(M, 'a', 0, 'tank', 3), memberOf(M, 'b', 1, 'melee_dps', 30)];
    for (const m of mis) m.huntId = 'hasks_ford';
    mis[0].hp = 30;
    const where = M.HG.huntGroundOf('hasks_ford');
    const accrue = () => M.AC.accrueHunt({ instance: { id: 'i-live', nextSwingAtMs: T0, world: null, worldSwing: 0 }, window: { fromMs: T0, toMs: T0 + 16000 },
      secret: SECRET, ground: where.ground, grid: where.grid, items: M.ITEMS, monsters: M.MONSTERS, members: clone(mis) });
    /* THE VIEWER'S OWN END AT THE BOUNDARY THE TANK'S DEATH ENDS AT (a death sends only the tank home since lane/bag-full-party,
       hunt-sessions.js ENDS_ALONE): its stamina runs out exactly there, read off the same hunt with no limit */
    const fell = (accrue().members.find((p) => p.key === mis[0].key) || { hunt: {} }).hunt.ended;
    if (fell && fell.reason === 'died') mis[1].huntSession.staminaMs = Date.parse(fell.at) - T0;
    const ctl = accrue();
    const why = ctl.members.map((p) => p.hunt && p.hunt.ended && p.hunt.ended.reason).join(',');
    ok('LV-E', why === 'died,stamina', `the fixture's tank did not die with its partner's own hunt ended beside it (ends: ${why})`);
    const code = `
      import { pathToFileURL } from 'node:url';
      import { join } from 'node:path';
      const o = JSON.parse(process.env.LV_E);
      const { HARNESS: H } = await import(o.test);
      const M = await H.load(o.base);
      const { LiveLink, loadLiveEngine } = await import(pathToFileURL(join(o.base, 'src/session/live-link.js')).href);
      const mis = o.mis;
      const srv = H.server(M, mis, { hunt: 'hasks_ford' });
      const start = srv.live('b');   // the server never settles: the start point stays the one before the death
      /* THE ENGINE ON NEED (live-link.js): a start point that lands before the engine predicts nothing, and seeds it when it arrives */
      const early = new LiveLink({ timeline: M.TL.createTimeline(), now: () => o.T0, emit: () => {} });
      early.from({ hunt_live: start, hunt_server_now_ms: o.T0 });
      const idle = early.running() || early.ended();
      await loadLiveEngine();
      await null;
      const late = early.running() || early.ended();
      early.off();
      const once = (from, toMs) => {
        let clock = from;
        const link = new LiveLink({ timeline: M.TL.createTimeline(), now: () => clock, emit: () => {} });
        link.from({ hunt_live: start, hunt_server_now_ms: from });
        const ms = [];
        let swings = 0;
        for (; clock <= toMs; clock += 16) {
          const t = performance.now();
          swings += link.advance(clock);
          ms.push(performance.now() - t);
        }
        return { ms, swings, frames: ms.length, ended: link.ended(), running: link.running(), stats: link.stats };
      };
      /* A frame's cost is its FASTEST of five identical plays (the run is deterministic, frame i is the same
         work each time). Another process taking the CPU lands on a random frame of one play, never on the same
         frame of all five (2026-10-22: 67 ms under load, 29.7 and 7.8 ms alone); work the frame really does
         costs it in every play. */
      const play = (from, toMs) => {
        const runs = [0, 1, 2, 3, 4].map(() => once(from, toMs));
        const worst = Math.max(...runs[0].ms.map((_, i) => Math.min(...runs.map((r) => r.ms[i]))));
        const same = runs.every((r) => r.frames === runs[0].frames && r.swings === runs[0].swings);
        return Object.assign({}, runs[0], { ms: undefined, worst: Math.round(worst * 10) / 10, same });
      };
      const viewed = play(o.T0, o.T0 + 20000);
      const reload = play(o.T0 + 20000, o.T0 + 22000);
      console.log(JSON.stringify({ viewed, reload, early: { idle, late } }));`;
    const { spawnSync } = process.getBuiltinModule('node:child_process');
    const ch = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 20000,
      env: Object.assign({}, process.env, { LV_E: JSON.stringify({ test: import.meta.url, base: M.base || ROOT, mis, T0 }) }) });
    const line = (ch.stdout || '').trim().split('\n').pop();
    let r = null;
    try { r = JSON.parse(line); } catch { r = null; }
    if (!r) ok('LV-E', false, ch.error && ch.error.code === 'ETIMEDOUT' ? 'the live view froze: a frame step after the tank died never returned within 20 s'
      : 'the live view child failed: ' + String(ch.stderr || ch.error || '').trim().slice(0, 300));
    else {
      console.log(`  LV-E tank fell at ${fell ? Date.parse(fell.at) - T0 : null} ms, its partner's stamina ${mis[1].huntSession.staminaMs} ms: viewed ${r.viewed.frames} frames, ${r.viewed.swings} swing(s) run, slowest frame ${r.viewed.worst} ms, ended ${r.viewed.ended}; reload 20 s later: slowest frame ${r.reload.worst} ms, ended ${r.reload.ended}`);
      ok('LV-E', r.viewed.ended && !r.viewed.running && r.reload.ended && !r.reload.running,
        `after the tank died the prediction reads ended ${r.viewed.ended} / running ${r.viewed.running} (viewed), ${r.reload.ended} / ${r.reload.running} (reload), want ended and not running`);
      ok('LV-E', r.early && r.early.idle === false && r.early.late === true,
        `a start point that landed before the engine (it loads on need): ${JSON.stringify(r.early)}, want it held (no prediction) and seeding the engine when it arrives`);
      /* the swings to the boundary the two ends land on, and the one more a clock end (the viewer's stamina) met at a window's first boundary
         steps (combat-sim.js: no window is empty) */
      const most = fell ? (Date.parse(fell.at) - T0) / M.CB.tickMs + 1 : 3;
      ok('LV-E', r.viewed.swings <= most, `the viewed live view ran ${r.viewed.swings} swings for a hunt that ended at ${fell && fell.at} (${most} at most: empty swings after the end)`);
      ok('LV-E', r.viewed.same && r.reload.same, 'the five plays of one start point did not run the same frames and swings (the fastest-of-five reading needs a deterministic play)');
      ok('LV-E', r.viewed.worst < 50 && r.reload.worst < 50, `a frame step took ${r.viewed.worst} ms (viewed) / ${r.reload.worst} ms (reload), budget 50 ms`);
    }
  }

  { // LV-RR: the party's rare roll is drawn on the server's loot stream only
    /* The rare rows come FIRST, so the prediction's constant loot stream (its second draw is 0.0003) rolls a
       rare of its own on most kills: the filter, not luck, is what keeps it off the screen. */
    const rareCat = Object.fromEntries(Object.entries(M.MONSTERS).map(([id, m]) => [id,
      { ...m, drops: [...Array.from({ length: 10 }, () => ({ id: 'crown_shard', ch: 0.05 })), ...(m.drops || [])] }]));
    const mis = [memberOf(M, 'a', 0, 'tank', 6), memberOf(M, 'b', 1, 'melee_dps', 6)];
    const r = run(M, mis, 160000, { server: { monsters: rareCat } });
    const srvRolls = r.verdicts.flatMap((x) => x.tl.hunt_events.filter((e) => e.type === 'rare_roll'));
    const fedRolls = r.fed.events.filter((e) => e.type === 'rare_roll');
    console.log(`  LV-RR: the server rolled ${srvRolls.length} rare(s) over ${r.verdicts.length} commits; the browser fed ${fedRolls.length} roll(s) of its own; crown shards paid ${r.srv.drops.crown_shard || 0}`);
    ok('LV-RR', srvRolls.length > 0, 'CONTROL: the server rolled no rare in 160 s with ten 5% rows on every monster');
    ok('LV-RR', fedRolls.length === 0, `the browser's prediction fed ${fedRolls.length} rare roll(s) drawn on its constant loot stream`);
    ok('LV-RR', (r.srv.drops.crown_shard || 0) >= srvRolls.length, `the server paid ${r.srv.drops.crown_shard || 0} Crown Shards for ${srvRolls.length} rolls`);
    const off = r.verdicts.filter((x) => x.v !== 'match').length;
    ok('LV-RR', off === 0, `${off} of ${r.verdicts.length} commits off the prediction over ${srvRolls.length} server rare rolls (the rotation re-seeded the live view)`);
  }

  { // LV-G: A LONG HUNT COSTS WHAT A SHORT ONE DOES (2026-10-21, a 260-min party hunt read "freezing"). Per settle, the
    // server's input (the stored world and every member's session), its output (the world it stores) and
    // the engine's work (steps + events) in the last 10 minutes of a 40-minute Sewer duo stay within 2x the first 10
    // minutes'; the browser's held combat seeds stay within 2x the look-ahead at every commit (kept from the first seed
    // ever sent, they grew by 8 every commit and each reconcile re-copied them all).
    const mis = [memberOf(M, 'a', 0, 'tank', 30), memberOf(M, 'b', 1, 'melee_dps', 30)];
    for (const m of mis) m.huntId = 'millrace_sewer';
    const srv = server(M, mis, { hunt: 'millrace_sewer' });
    const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
    E.seed(srv.live('a'));
    const SPAN = 40 * 60000, EDGE = 10 * 60000;
    const early = { input: 0, output: 0, work: 0 }, late = { input: 0, output: 0, work: 0 };
    let held = 0, stopped = null, worldMax = 0;
    for (let t = T0 + 16000; t <= T0 + SPAN; t += 16000) {
      E.advance(t, () => {});
      const input = JSON.stringify({ w: srv.inst.world, m: mis.map((m) => m.huntSession) }).length;
      const c = srv.commit(t);
      if (!c) { stopped = t - T0; break; }
      if (E.reconcile(c.check) !== 'match') E.seed(srv.live('a'));
      held = Math.max(held, E.heldSeeds());
      worldMax = Math.max(worldMax, srv.inst.world.length);
      const output = srv.inst.world.length, work = c.tl.hunt_track.length + c.tl.hunt_events.length;
      const at = t - T0 <= EDGE ? early : t - T0 > SPAN - EDGE ? late : null;
      if (at) { at.input = Math.max(at.input, input); at.output = Math.max(at.output, output); at.work = Math.max(at.work, work); }
    }
    console.log(`  LV-G 40-min Sewer duo: per settle, input ${early.input} -> ${late.input} B, world ${early.output} -> ${late.output} B (max ${worldMax}), engine work ${early.work} -> ${late.work} steps+events; browser holds at most ${held} seeds (look-ahead ${M.TUNE.liveSeeds})`);
    ok('LV-G', stopped === null, `the settle stopped answering ${stopped} ms into the hunt (a world past worldMaxBytes is refused)`);
    for (const k of ['input', 'output', 'work']) {
      ok('LV-G', early[k] > 0 && late[k] <= 2 * early[k], `the settle's ${k} grew with the hunt's age: ${early[k]} in the first 10 min, ${late[k]} in the last`);
    }
    ok('LV-G', held <= 2 * M.TUNE.liveSeeds, `the browser holds ${held} combat seeds after 40 min, over 2x the look-ahead (${M.TUNE.liveSeeds}): they grow with the hunt's age`);
  }

  { // LV-W: a RESTARTED instance (no world, its swing counter kept: hr_hunt_start) runs live from its first swing
    const mis = [memberOf(M, 'a', 0, 'tank', 6)];
    const srv = server(M, mis);
    srv.inst.world_swing = 40;
    const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
    E.seed(srv.live('a'));
    let ran = 0;
    for (let t = T0; t <= T0 + 16000; t += 100) ran += E.advance(t, () => {});
    const c = srv.commit(T0 + 16000);
    const v = c ? E.check(c.check) : null;
    console.log(`  LV-W restarted instance (world_swing 40): ${ran} swing(s) predicted, running ${E.running()}, commit ${v}`);
    ok('LV-W', E.running() && ran >= 8 && v === 'match', `a restarted instance's prediction ran ${ran} swing(s) (running ${E.running()}) and its commit read ${v}, want 8+ and match`);
  }

  { // LV-O: a hunt left open across a deploy that moved the world's field list (its stored world is of
    // another shape) keeps running: the settle restarts the world from the stored swing instead of
    // refusing every fire (a frozen hunt), and a browser opened on it predicts the same restart.
    try {
      const mis = [memberOf(M, 'a', 0, 'tank', 6)];
      const srv = server(M, mis);
      const first = srv.commit(T0 + 16000);
      const enc = JSON.parse(srv.inst.world);
      srv.inst.world = JSON.stringify(Object.assign({}, enc, { s: (enc.s + 1) >>> 0 }));
      const swingBefore = srv.inst.world_swing;
      const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
      E.seed(srv.live('a'));
      let ran = 0;
      for (let t = T0 + 16000; t <= T0 + 32000; t += 100) ran += E.advance(t, () => {});
      const c = srv.commit(T0 + 32000);
      const v = c ? E.check(c.check) : null;
      console.log(`  LV-O stored world of another shape: settle ${c ? 'accrued' : 'did not accrue'} from swing ${swingBefore} to ${c && c.check.world_swing}, browser ran ${ran} swing(s), commit ${v}`);
      ok('LV-O', !!first && !!c && c.check.world_swing > swingBefore, 'the settle did not run on from the stored swing over a world of another shape');
      ok('LV-O', JSON.parse(srv.inst.world).s === enc.s, 'the settle did not re-save the world under the current shape');
      ok('LV-O', ran >= 8 && v === 'match', `the browser over the old-shape world ran ${ran} swing(s) and its commit read ${v}, want 8+ and match`);
      const bad = (() => { try { M.WS.decodeStored({ v: enc.v, s: enc.s, w: [], u: 'x', p: [] }); return false; } catch { return true; } })();
      ok('LV-O', bad, 'a malformed world of the current shape was read instead of refused');
    } catch (e) {
      ok('LV-O', false, 'a world of another shape threw: ' + String(e && e.message).slice(0, 120));
    }
  }

  { // LV-S: a setup changed mid-hunt with the browser closed (server commits only).
    const NEW = { stance: 'offensive', distance: 3, chase: false, target_mode: 'weakest' };
    const mis = [memberOf(M, 'a', 0, 'ranger', 6), memberOf(M, 'b', 1, 'melee_dps', 6)];   // (a Bow: a melee hero's Distance is always 1)
    const srv = server(M, mis);
    const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
    for (let t = T0 + 16000; t <= T0 + 48000; t += 16000) srv.commit(t);
    E.seed(srv.live('a'));
    const unitOf = (key) => {
      const w = srv.inst.world ? M.WS.decode(JSON.parse(srv.inst.world)) : null;
      const m = mis.find((x) => x.key === key);
      return w && m ? w.units.find((u) => u.id === m.unitId) : null;
    };
    srv.commit(T0 + 64000);
    const kept = E.sameSetup(srv.live('a'));
    /* the viewer's own hero (a) and a peer's (b, frozen in a's start point) change their settings */
    mis[0].hero = M.SPAWN.heroSetup({ weaponType: 'ranged', options: NEW, bar: [], partyRoles: ['ranger', 'melee_dps'] });
    const ownNew = !E.sameSetup(srv.live('a'));
    E.seed(srv.live('a'));
    mis[1].hero = M.SPAWN.heroSetup({ weaponType: 'hammer', options: { stance: 'defensive' }, bar: [], partyRoles: ['ranger', 'melee_dps'] });
    const peerNew = !E.sameSetup(srv.live('a'));
    srv.commit(T0 + 80000);
    const u = unitOf('a:0'), p = unitOf('b:0');
    ok('LV-S', kept, 'a start point with no setup change reads as a new setup (the browser would restart every commit)');
    ok('LV-S', ownNew && peerNew, `a start point after a setup change reads as the same setup (own ${!ownNew}, peer ${!peerNew})`);
    ok('LV-S', !!u && u.stance === NEW.stance && u.dist === NEW.distance && u.chase === NEW.chase && u.tmode === NEW.target_mode,
      `with the browser closed the next commit left the hero unit at ${JSON.stringify(u && { stance: u.stance, dist: u.dist, chase: u.chase, tmode: u.tmode })}`);
    ok('LV-S', !!p && p.stance === 'defensive', `the peer's unit after its change stands ${p && p.stance}`);
  }

  { // LV-R
    const mis = [memberOf(M, 'a', 0, 'tank', 6)];
    const tl = M.TL.createTimeline({ delayMs: 100, maxSteps: 256 });
    let clientT = 0; const OFF = 5000000;
    tl.ingest({ serverNowMs: T0 }, T0 - OFF);
    let prev = new Map(), maxStep = 0, eased = 0, verdict = null, verdictT = null;
    run(M, mis, 64000, {
      feed: (b) => tl.ingest(b, clientT),
      tamperAt: T0 + 20000,
      /* Off the server's world: the hero's HP, tile and pace in the browser's start point are not the server's. Rooted
         (speed 0), it stays off its true tile until the commit judges it: a hero that walks on with every pack down
         (report #69) walked a one-tile error off before the commit, and no unit was left to ease. */
      tamper: (E, srv) => {
        const live = srv.live('a');
        const w = M.WS.decode(JSON.parse(live.instance.world));
        const h = w.units.find((u) => u.side === 'hero');
        h.hp = Math.max(1, h.hp - 7); h.x = Math.max(1, h.x - 1); h.speed = 0;
        live.instance.world = JSON.stringify(M.WS.encode(w));
        E.seed(live);
      },
      onCommit: ({ t, v, E, srv }) => {
        if (v === 'diverged' && verdict === null) {
          verdict = v; verdictT = t;
          const res = E.reseed(srv.live('a'), t);
          /* the caller plays on what the swings run hold after the instant (live-link.js _restart) */
          const ends = new Map();
          if (res) { eased = tl.rebase(t, res.positions, 250, ends); tl.ingest({ track: res.track.filter((s) => !(ends.get(s.u) >= s.atMs)), events: res.events, units: res.units, fromMs: res.fromMs }, clientT); }
        }
      },
      onTick: ({ t, E }) => {
        clientT = t - OFF;
        for (let k = 0; k < 6; k++) {
          const now = clientT + k * 16.7;
          for (const u of tl.units()) {
            const p = tl.positionAt(u, now);
            const q = prev.get(u);
            if (p && q && verdictT !== null && t >= verdictT && t <= verdictT + 3000) maxStep = Math.max(maxStep, Math.hypot(p.x - q.x, p.y - q.y));
            if (p) prev.set(u, p);
          }
        }
      },
    });
    console.log(`  LV-R: verdict ${verdict}, ${eased} unit(s) eased, largest frame step ${maxStep.toFixed(3)} tiles`);
    ok('LV-R', verdict === 'diverged', `a tampered prediction was judged ${verdict} at the next commit, want diverged`);
    ok('LV-R', eased > 0, 'the reseed eased no unit onto the server\'s world');
    ok('LV-R', maxStep < 0.5, `a frame moved a unit ${maxStep.toFixed(2)} tiles during the reconcile (budget: under half a tile; a teleport is >= 1)`);
  }
  { /* LV-N EVERY UNIT A RESTART PLACES IS NAMED (Andy 10-22, "[hunt-scene] no sprite for unit 780 (null)"):
       the server settles to the boundary AFTER its now, so a restart drawn at now - liveDelay + ease
       (live-link.js _restart) usually lies before the start point's next swing and runs none. */
    const mis = [memberOf(M, 'a', 0, 'tank', 6)];
    const srv = server(M, mis);
    let restarts = 0, beforeNext = 0;
    const unnamed = [];
    for (let t = T0 + 16700; t <= T0 + 160700; t += 16000) {
      srv.commit(t);
      const live = srv.live('a');
      const at = t - 150, ahead = 250;
      if (at + ahead < Number(live.instance.next_swing_at_ms)) beforeNext++;
      const res = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS }).reseed(live, at, ahead);
      if (!res) continue;
      restarts++;
      for (const u of res.positions.keys()) if (!(res.units[u] && typeof res.units[u][0] === 'string')) unnamed.push((t - T0) + ':' + u);
    }
    console.log(`  LV-N: ${restarts} restart(s), ${beforeNext} before the start point's next swing; ${unnamed.length} unit(s) placed with no kind`);
    ok('LV-N', restarts >= 9 && beforeNext >= 9, `CONTROL: ${restarts} restarts, ${beforeNext} of them before the next swing (want every one)`);
    ok('LV-N', unnamed.length === 0, `a restart placed ${unnamed.length} unit(s) with no kind (the scene cannot draw them): ${unnamed.slice(0, 6).join(', ')}`);
    /* ...and a unit that SPAWNS inside the catch-up's last swing, after the instant it eases onto (its first steps
       are played on), is named too: a restart a few seconds behind a four-hero party's commits ("[hunt-scene] no
       sprite for unit 6..17 (null)", Andy #65 at a hero switch). */
    const four = ['tank', 'ranger', 'tank', 'melee_dps'].map((role, i) => memberOf(M, 'p' + i, i, role, 6));
    const srv4 = server(M, four);
    let spawned = 0;
    const unnamedSpawn = [];
    for (let t = T0 + 16000; t <= T0 + 240000; t += 16000) {
      srv4.commit(t);
      for (const lag of [1900, 9000]) {
        const res = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS }).reseed(srv4.live('p0'), t + lag - 150, 250);
        if (!res) continue;
        const first = new Set(res.track.filter((s) => !res.positions.has(s.u)).map((s) => s.u));
        spawned += first.size;
        for (const u of first) if (!(res.units[u] && typeof res.units[u][0] === 'string')) unnamedSpawn.push((t - T0) + '+' + lag + ':' + u);
      }
    }
    console.log(`  LV-N spawns inside a catch-up (a four-hero party, restarts 1.9 and 9 s behind its commits): ${spawned} unit(s) first seen after the eased instant, ${unnamedSpawn.length} with no kind`);
    ok('LV-N', spawned > 0, 'CONTROL: no restart caught a unit spawning after the instant it eases onto');
    ok('LV-N', unnamedSpawn.length === 0, `a restart played on ${unnamedSpawn.length} unit(s) spawned in its last swing with no kind: ${unnamedSpawn.slice(0, 6).join(', ')}`);
  }
  { /* LV-4P ANDY'S OWN PARTY, EVERY HERO VIEWED IN TURN (#64/#65, live v0.2.45: "match 0, diverged 26"; since v0.2.42,
       5a6e449b6: spell versions and output grow with the caster's level). Four heroes of ONE account at Coppercap
       Warrens, Level 35, each on its role's default bar (the core spell naming the store rune, food and drink from the
       store); the Ranger wears Steel Arrows (a few carried, then the store's at its share) and its bar names Iron Arrows it
       carries a dozen of, on targets above half HP (the picked ammo fires first, Tyler 2026-12-20, so the worn Steel
       fires only on the hurt ones). A peer's Fireball and Mend must land as hard in the browser as on the server (frozen `lv`), and its
       carried Iron and bought Steel shots must hit as they do there (frozen `shots`), or the prediction leaves the server's world. */
    /* `apart`: each hero another player's, so the viewer's browser holds the other three frozen (one player's own heroes come whole, LV-OWN) */
    const party = (apart) => {
      const roles = ['tank', 'ranger', 'mage', 'healer'];
      const kit = { tank: { weapon: 'steel_sword', shield: 'coppercap_shield', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' },
        ranger: { weapon: 'maple_bow', ammo: 'steel_arrows', helmet: 'boarhide_helmet', body: 'boarhide_body', pants: 'boarhide_pants', boots: 'boarhide_boots' },
        mage: { weapon: 'willow_wand', shield: 'willow_spellbook', helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots' },
        healer: { weapon: 'willow_staff', helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots' } };
      const at = (metric, value) => [{ metric, op: 'lt', value }];
      const rangerBar = [{ action: { type: 'consume', id: 'salted_shrimp' }, conditions: at('self_hp_pct', 60), join: 'and' },
        { action: { type: 'attack_with_item', id: 'iron_arrows' }, conditions: [{ metric: 'target_hp_pct', op: 'gt', value: 50 }], join: 'and' }];
      return roles.map((role, i) => {
        const mi = memberOf(M, apart ? 'andy' + i : 'andy', i, role, 35);
        mi.key = mi.user + ':' + i; mi.slot = i; mi.sessionId = 's-andy-' + i; mi.huntId = 'coppercap_warrens'; mi.gold = 50000; mi.hp = 1e9;
        mi.equipment = kit[role];
        mi.skills = { ...mi.skills, magic: M.XP.skillXpForLevel('magic', 35) };
        mi.huntSession = Object.assign({}, mi.huntSession, { id: 's-andy-' + i, bag: role === 'ranger' ? { steel_arrows: { loaded: 6, left: 6 }, iron_arrows: { loaded: 12, left: 12 } } : {} });
        mi.hero = M.SPAWN.heroSetup({ weaponType: M.HR.wornRoleKey(kit[role], M.ITEMS), options: role === 'healer' ? { role: 'healer' } : {},
          bar: role === 'ranger' ? rangerBar : [], partyRoles: roles, leaveTogether: true, lead: i === 0 });
        return mi;
      });
    };
    const SPAN = 160000;
    /* every hero viewed with three other players, then the first with its own three */
    const VIEWS = [[0, true], [1, true], [2, true], [3, true], [0, false]];
    /* BROWSER CLOSED: the server's commits alone (every hero unwatched); the prediction is display only, so a viewed run's
       commits must be these. */
    const hashesOf = (o) => { const h = []; return [h, Object.assign({ server: { hunt: 'coppercap_warrens' }, onCommit: ({ c }) => h.push(c.check.world_hash) }, o)]; };
    const [closedHashes, closedOpt] = hashesOf();
    const closedParty = party();
    const closed = run(M, closedParty, SPAN, closedOpt);
    /* (four players earn the co-op bonus, so their commits are their own) */
    const [apartHashes, apartOpt] = hashesOf();
    run(M, party(true), SPAN, apartOpt);
    const evs = closed.verdicts.flatMap((x) => x.tl.hunt_events);
    const castsBy = (id) => evs.filter((e) => e.type === 'cast' && e.ability === id).length;
    const ironShots = evs.filter((e) => e.type === 'shot' && e.item === 'iron_arrows').length, bought = closed.srv.buys.plain_steel_arrows || 0;
    const scaled = castsBy('fireball') + castsBy('greater_mend') + castsBy('mend');
    console.log(`  LV-4P closed (Andy's own party, Warrens L35, ${SPAN / 1000} s): ${closed.verdicts.length} commits; Fireball ${castsBy('fireball')}, Mend ${castsBy('greater_mend') + castsBy('mend')}, Precision Shot ${castsBy('precision_shot')}, carried Iron Arrow shots ${ironShots}, store Steel shots ${bought}`);
    ok('LV-4P', closed.verdicts.length >= 9, `CONTROL: ${closed.verdicts.length} server commits in ${SPAN / 1000} s`);
    ok('LV-4P', scaled >= 3 && ironShots >= 6 && bought >= 6, `CONTROL: in ${SPAN / 1000} s the party cast ${scaled} level-scaled spell(s), shot ${ironShots} carried Iron Arrow(s) and bought ${bought} Steel shot(s)`);
    for (const [v, apart] of VIEWS) {
      const [hashes, opt] = hashesOf({ viewer: { user: apart ? 'andy' + v : 'andy', slot: v } });
      const r = run(M, party(apart), SPAN, opt);
      const n = { match: 0, diverged: 0, unknown: 0 };
      for (const x of r.verdicts) n[x.v]++;
      const first = r.verdicts.find((x) => x.v !== 'match');
      console.log(`  LV-4P viewed hero ${v}${apart ? '' : ' with its own three'}: ${r.verdicts.length} commits, match ${n.match}, diverged ${n.diverged}, unknown ${n.unknown}${first ? ' (first off at ' + (first.t - T0) / 1000 + ' s)' : ''}`);
      ok('LV-4P', n.match > 0 && n.match === r.verdicts.length, `viewing hero ${v}: ${n.match} of ${r.verdicts.length} commits matched the prediction (diverged ${n.diverged}, unknown ${n.unknown})`);
      const alone = apart ? apartHashes : closedHashes;
      ok('LV-4P', hashes.length === alone.length && hashes.every((h, k) => h === alone[k]), `viewing hero ${v} changed the server's commits`);
    }
    /* THE PEER'S FROZEN SHOTS, read straight (the Warrens joined the Danger scale, lane/scale-grounds-2: there a shot's power is the rating,
       damage.js blow, so a carried Iron or a store Steel shot differs from the worn rolls only in its to-hit, a tenth of a percent, and the
       viewed runs above see a peer's shot table by luck): the ranger's frozen row prices every shot its lane spends as the server's own member
       does, against every kind the Warrens field, and at least one of them is not the worn rolls (else the table carries nothing to prove) */
    {
      const mi = party()[1], side = M.MB.memberSide(mi, { items: M.ITEMS });
      const kinds = [...M.HGR.monstersOn(M.HGR.HUNT_GROUNDS.coppercap_warrens)].sort();
      const peer = M.MB.frozenSide({ key: mi.key, seat: mi.seat, frozen: M.MB.frozenOf(side, kinds, T0) }).member;
      /* what a blow reads off each (damage.js blow): the max hit off the neutral foe, the to-hit, crit and answer off a monster */
      const n = (r, foe) => (!r ? null : foe ? [Number(r.accuracy) || 0, Number(r.critChance) || 0, Number(r.weak && r.weak.damageMult) || 1] : [Number(r.maxHit) || 0]);
      const worn = Object.fromEntries(kinds.map((k) => [k, JSON.stringify(n(side.member.rollsVs(M.MONSTERS[k]), true))]));
      const off = [];
      let differs = 0;
      for (const [ammo, share] of [['iron_arrows', undefined], ['steel_arrows', Math.round(M.SB.BASIC_EFFECT_SHARE * 1000)]]) {
        const at = ammo + '|' + (share || 1000), live = (r, k) => n(side.member.shotRolls(r, ammo, share), !!r);
        const froze = (r, k) => (typeof peer.shotRolls === 'function' ? n(peer.shotRolls(r, ammo, share, k), !!r) : null);
        if (JSON.stringify(live(null)) !== JSON.stringify(froze(null))) off.push(at + ' max hit ' + JSON.stringify(live(null)) + ' / ' + JSON.stringify(froze(null)));
        if (JSON.stringify(live(null)) !== JSON.stringify(n(side.member.shotRolls(null, side.member.hero.ammo), false))) differs++;
        for (const k of kinds) {
          const a = JSON.stringify(live(M.MONSTERS[k], k)), b = JSON.stringify(froze(M.MONSTERS[k], k));
          if (a !== b) off.push(at + ' vs ' + k + ' ' + a + ' / ' + b);
          if (a !== worn[k]) differs++;
        }
      }
      ok('LV-4P', differs > 0, 'CONTROL: the ranger\'s carried Iron and store Steel shots price as its worn rolls against every Warrens kind (re-aim the fixture)');
      ok('LV-4P', off.length === 0, 'viewing a peer: its frozen shots price as the server\'s member (' + off.slice(0, 3).join('; ') + ')');
    }
    /* LV-4S THE SAME FOUR ON THE DANGER SCALE (lane/viewed-caster-desync; CONFLICTS 2026-11-30 lane/nk2-heal-cap): the leader on Steady at
       the scale's first step, so every swing reads the Warrens' formula rows (play-rows.js swingRows), never the catalogue's. The start
       point prices a peer's frozen rolls against those rows (hunt-settle.js frozenAt, combat-sim.js fightRows); priced against the
       catalogue's, a caster peer's basic magic shot hit or missed otherwise in the browser, and every viewer left the server's world
       within the first commits, on every formula ground. */
    const onScale = (apart) => party(apart).map((mi) => Object.assign(mi, { hero: { ...mi.hero, risk: 'steady', danger: 0 } }));
    const [scaleHashes, scaleOpt] = hashesOf();
    const scaleParty = onScale();
    const closedScale = run(M, scaleParty, SPAN, scaleOpt);
    const [apartScale, apartScaleOpt] = hashesOf();
    run(M, onScale(true), SPAN, apartScaleOpt);
    const world = closedScale.srv.inst.world ? M.WS.decode(JSON.parse(closedScale.srv.inst.world)) : null;
    /* the casters' (seats 2 and 3) basic blows that landed on the server's commits */
    const casters = new Set(scaleParty.slice(2).map((mi) => mi.unitId).filter(Number.isInteger));
    const magic = closedScale.verdicts.flatMap((x) => x.tl.hunt_events).filter((e) => e.type === 'dmg' && e.ability === 'basic' && casters.has(e.u)).length;
    console.log(`  LV-4S closed (the four on Steady, Warrens L35, ${SPAN / 1000} s): ${closedScale.verdicts.length} commits; the casters' basic blows landed ${magic}`);
    ok('LV-4S', closedScale.verdicts.length >= 9 && M.ENGINE_DANGER.dangerOn(world) && casters.size === 2 && magic >= 10,
      `CONTROL: ${closedScale.verdicts.length} commits, the world ${M.ENGINE_DANGER.dangerOn(world) ? 'on' : 'off'} the scale, ${casters.size} caster unit(s) landed ${magic} basic blow(s)`);
    for (const [v, apart] of VIEWS) {
      const [hashes, opt] = hashesOf({ viewer: { user: apart ? 'andy' + v : 'andy', slot: v } });
      const r = run(M, onScale(apart), SPAN, opt);
      const n = { match: 0, diverged: 0, unknown: 0 };
      for (const x of r.verdicts) n[x.v]++;
      const first = r.verdicts.find((x) => x.v !== 'match');
      console.log(`  LV-4S viewed hero ${v}${apart ? '' : ' with its own three'}: ${r.verdicts.length} commits, match ${n.match}, diverged ${n.diverged}, unknown ${n.unknown}${first ? ' (first off at ' + (first.t - T0) / 1000 + ' s)' : ''}`);
      ok('LV-4S', n.match > 0 && n.match === r.verdicts.length, `viewing hero ${v}: ${n.match} of ${r.verdicts.length} commits matched the prediction (diverged ${n.diverged}, unknown ${n.unknown})`);
      const alone = apart ? apartScale : scaleHashes;
      ok('LV-4S', hashes.length === alone.length && hashes.every((h, k) => h === alone[k]), `viewing hero ${v} changed the server's commits`);
    }
  }
  { /* LV-$ the slot ORDER is the fallback, viewed and with the browser closed */
    const mi = memberOf(M, 'a', 0, 'tank', 6);
    mi.huntSession = Object.assign({}, mi.huntSession, { bag: { cooked_shrimp: { loaded: 3, left: 3, essential: true } } });
    const at95 = [{ metric: 'self_hp_pct', op: 'lt', value: 95 }];
    mi.hero = M.SPAWN.heroSetup({ weaponType: 'shield', options: {}, partyRoles: ['tank'],
      bar: [{ action: { type: 'consume', id: 'cooked_shrimp' }, conditions: at95, join: 'and' },
        { action: { type: 'consume', id: 'salted_trout' }, conditions: at95, join: 'and' }] });
    const r = run(M, [mi], 160000);
    const meals = (evs) => evs.filter((e) => e.type === 'eat').map((e) => e.item + ':' + e.source);
    const dry = (evs) => evs.filter((e) => e.type === 'slot_dry').map((e) => [e.item, e.next, e.slot].join(','));
    const closedEvs = r.verdicts.flatMap((x) => x.tl.hunt_events);
    const closed = meals(closedEvs), viewed = meals(r.fed.events);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    const order = (m) => { const k = m.findIndex((x) => x !== 'cooked_shrimp:own'); return k === 3 && m.slice(3).every((x) => x === 'salted_trout:store'); };
    console.log(`  LV-$: the server ate ${closed.length} meal(s) [${[...new Set(closed)].join(', ')}], the browser predicted ${viewed.length}; run-out ${JSON.stringify(dry(closedEvs))}; ${bad.length} of ${r.verdicts.length} commits off`);
    ok('LV-$', closed.length > 3, 'CONTROL: the tank ate ' + closed.length + ' meal(s) in 160 s, not past its 3 own shrimp');
    ok('LV-$', order(closed), 'browser closed: slot 1 (3 own shrimp) then slot 2 (Salted Trout) did not fire in order: ' + JSON.stringify(closed));
    ok('LV-$', order(viewed), 'viewed: the browser predicted ' + JSON.stringify(viewed));
    ok('LV-$', JSON.stringify(dry(closedEvs)) === JSON.stringify(['cooked_shrimp,salted_trout,2']), 'the server\'s run-out event read ' + JSON.stringify(dry(closedEvs)) + ', want slot 2 (Salted Trout) taking over');
    ok('LV-$', bad.length === 0, bad.length + ' commit(s) did not match the prediction');
  }
  { /* LV-WAITS a slot says why it isn't firing from the engine's own test of the world the prediction runs (slot-waits.js), asked on every tick */
    const mi = memberOf(M, 'a', 0, 'mage', 1);
    mi.equipment = { weapon: 'practice_wand', shield: 'practice_spellbook' };
    mi.huntSession = Object.assign({}, mi.huntSession, { bag: { chalked_fire_rune: { loaded: 200, left: 200 }, cooked_shrimp: { loaded: 30, left: 30, essential: true } } });
    const fire ={ action: { type: 'ability', id: 'fireball' }, conditions: [{ metric: 'enemies_in_aoe', op: 'gte', value: 2 }], join: 'and' };
    mi.hero = M.SPAWN.heroSetup({ weaponType: 'wand', options: {}, partyRoles: ['mage'], bar: [fire] });
    const said = { held: 0, free: 0, idle: 0 };
    const r = run(M, [mi], 96000, { onTick: ({ E }) => {
      const test = E.slotTester(E.selfUnit());
      if (!test) { said.idle++; return; }
      if (test(fire).pass) said.free++; else said.held++;
    } });
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    const casts = r.fed.events.filter((e) => e.type === 'cast' && e.ability === 'fireball').length;
    console.log('  LV-WAITS: over 96 s of a Mage\'s prediction the slot read held ' + said.held + ', free ' + said.free + ', nothing engaged ' + said.idle + ' ticks; Fireball cast ' + casts + ' times; ' + bad.length + ' of ' + r.verdicts.length + ' commits off');
    ok('LV-WAITS', said.held > 0, 'CONTROL: the prediction never read Fireball as held back: ' + JSON.stringify(said));
    ok('LV-WAITS', said.free > 0 && casts > 0, 'CONTROL: Fireball never had its two monsters: ' + JSON.stringify(said) + ', ' + casts + ' casts');
    ok('LV-WAITS', said.idle > 0, 'nothing engaged never read as nothing to judge (between pulls): ' + JSON.stringify(said));
    ok('LV-WAITS', r.verdicts.length > 0 && bad.length === 0, bad.length + ' commit(s) did not match with the slot asked every tick: asking moved the prediction');
    ok('LV-WAITS', r.E.slotTester(987654) === null, 'a unit nobody plays has a tester');
    /* the boss bar's countdown: a wait in a fight, nothing for a monster with no target, its kept interrupt count or none */
    const w = r.E.peek().st.world, u = w.units.find((x) => x.side === 'mon' && x.alive);
    const waits = u ? [[1, { t_x: 3000, '*stopped': 2 }], [null, { '*stopped': -2 }], [null, null]].map(([target, spellCds]) => {
      const was = w.units.slice(); w.units.splice(0, w.units.length, { ...u, target, spellCds, cast: null });
      const g = r.E.spellWait(u.kind, 't_x'); w.units.splice(0, w.units.length, ...was); return g && g.leftMs; }) : null;
    ok('LV-WAITS', JSON.stringify(waits) === '[3000,null,null]', 'the boss bar reads ' + JSON.stringify(waits) + ', want 3000 in the fight and nothing with no target');
  }
  { /* LV-CAST the bar's tooltip says what a cast does (owner 2026-12-22: "real calculated values throughout"): every blow the hunt lands is inside
       the range castView gave, and asking on every tick never moves the prediction */
    const mi = memberOf(M, 'a', 0, 'melee', 1);
    mi.huntSession = Object.assign({}, mi.huntSession, { bag: { cooked_shrimp: { loaded: 30, left: 30, essential: true } } });
    mi.hero = M.SPAWN.heroSetup({ weaponType: 'club', options: {}, partyRoles: ['melee'], bar: [{ action: { type: 'ability', id: 'crack_plate' }, conditions: [], join: 'and' }] });
    const views = [], reads = [], half = { conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 100 }, { metric: 'enemies_in_aoe', op: 'gte', value: 2 }], join: 'and', action: { type: 'ability', id: 'turning_cut' } };
    const r = run(M, [mi], 96000, { onTick: ({ E }) => {
      const p = E.peek(), me = p && p.st.world.units.find((x) => x.id === E.selfUnit()), c = M.CV.conditionsNow(E, E.selfUnit(), half);
      if (me && c) reads.push({ pct: 100 * me.hp / me.maxHp, hp: c[0], foes: c[1] });
      const v = M.CV.castView(E, E.selfUnit(), 'crack_plate', null, 1000); if (v) views.push({ ...v, cool: M.CV.cooldownOf(E, E.selfUnit(), 'crack_plate') }); } });
    /* the tooltip's "Current Health 86%" and "Targets in Range 1" are what the engine's own test reads */
    ok('LV-CAST', reads.length > 20 && reads.some((x) => x.pct < 95) && reads.every((x) => Math.abs(x.hp.now - x.pct) <= 1 && x.hp.held === (x.pct < 100)), 'a slot\'s condition reads another Health than the hero\'s: ' + JSON.stringify(reads.find((x) => Math.abs(x.hp.now - x.pct) > 1 || x.hp.held !== (x.pct < 100)) || reads.length));
    ok('LV-CAST', reads.every((x) => Number.isInteger(x.foes.now) && x.foes.held === (x.foes.now >= 2)), 'the targets in range do not agree with their condition: ' + JSON.stringify(reads.find((x) => x.foes.held !== (x.foes.now >= 2))));
    const felled = new Set(r.fed.events.filter((e) => e.type === 'kill').map((e) => e.t + ':' + e.atMs));
    const all = r.fed.events.filter((e) => e.type === 'dmg' && e.ability === 'crack_plate' && !e.crit);
    /* (a killing blow takes only the HP that was left, so it is held to the top alone) */
    const blows = all.map((e) => e.amount), whole = all.filter((e) => !felled.has(e.t + ':' + e.atMs)).map((e) => e.amount);
    const foe = views.map((v) => v.lands.foe).filter(Boolean), lo = Math.min(...foe.map((x) => x[0])), hi = Math.max(...foe.map((x) => x[1])), bad = r.verdicts.filter((x) => x.v !== 'match');
    console.log('  LV-CAST: Sunder Armor says ' + lo + ' to ' + hi + ' on the monster it fights (' + (views[0] && views[0].lands.span) + ' before its armor), and landed ' + blows.join() + '; ' + bad.length + ' of ' + r.verdicts.length + ' commits off');
    ok('LV-CAST', blows.length > 2 && whole.length > 0 && foe.length > 0, 'CONTROL: ' + blows.length + ' blows landed, ' + whole.length + ' of them not a kill, and ' + foe.length + ' ticks had a monster to read');
    ok('LV-CAST', blows.every((n) => n <= hi) && whole.every((n) => n >= lo), 'a Sunder Armor landed outside the range the bar says, ' + lo + ' to ' + hi + ': ' + blows.join());
    ok('LV-CAST', views.every((v) => v.cdMs === 6000 && v.cool === 6000 && v.mana > 0 && v.lands.span[0] < v.lands.span[1]), 'the cooldown, mana or range is not the move\'s: ' + JSON.stringify(views[0]));
    ok('LV-CAST', r.verdicts.length > 0 && bad.length === 0, bad.length + ' commit(s) did not match with the cast asked every tick: asking moved the prediction');
  }
  { /* LV-RANGER a Ranger's bar, viewed and with the browser closed (Andy 2026-10-23, Fremulon) */
    const mi = memberOf(M, 'a', 0, 'ranger', 10);
    /* Melee 15 meets the Copper Whetstone's own requirement. At Level 10's Melee the skill gate (abilities.js shotLocked) passes it over first, which hid whether a bow may shoot it: this rule is the weapon's (damage.js pickShot). */
    mi.skills = Object.assign({}, mi.skills, { melee: M.XP.skillXpForLevel('melee', 15) });
    mi.huntSession = Object.assign({}, mi.huntSession, { bag: { iron_arrows: { loaded: 400, left: 400 }, coarse_whetstone: { loaded: 50, left: 50 },
      cooked_shrimp: { loaded: 30, left: 30, essential: true } } });
    const slot = (type, id) => ({ action: { type, id }, conditions: [], join: 'and' });
    mi.hero = M.SPAWN.heroSetup({ weaponType: 'ranged', options: {}, partyRoles: ['ranger'],
      bar: [slot('ability', 'hunters_mark'), slot('ability', 'precision_shot'), slot('attack_with_item', 'coarse_whetstone'), slot('attack_with_item', 'iron_arrows')] });
    const r = run(M, [mi], 160000);
    const casts = (evs) => evs.filter((e) => e.type === 'cast').map((e) => e.ability);
    const shots = (evs) => evs.filter((e) => e.type === 'shot').map((e) => e.item);
    const closedEvs = r.verdicts.flatMap((x) => x.tl.hunt_events);
    /* the browser runs a swing or so past the last commit: the viewed half is judged on the committed span */
    const viewedEvs = r.fed.events.filter((e) => e.atMs < r.srv.inst.settled_to_ms);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    const bag = mi.huntSession.bag;
    const n = (list, id) => list.filter((x) => x === id).length;
    console.log(`  LV-RANGER: the server cast ${JSON.stringify(casts(closedEvs))}, shot ${shots(closedEvs).length} [${[...new Set(shots(closedEvs))].join(', ')}]; arrows ${bag.iron_arrows.left}/400, whetstones ${bag.coarse_whetstone.left}/50; the browser cast ${casts(viewedEvs).length}, shot ${shots(viewedEvs).length}; ${bad.length} of ${r.verdicts.length} commits off`);
    ok('LV-RANGER', shots(closedEvs).length >= 10, 'CONTROL: the Ranger shot ' + shots(closedEvs).length + ' time(s) in 160 s');
    ok('LV-RANGER', shots(closedEvs).every((id) => id === 'iron_arrows') && bag.coarse_whetstone.left === 50,
      'browser closed: a bow shot a whetstone (slot 3, ahead of its arrows): shots ' + JSON.stringify([...new Set(shots(closedEvs))]) + ', ' + bag.coarse_whetstone.left + ' of 50 whetstones left');
    ok('LV-RANGER', n(casts(closedEvs), 'precision_shot') >= 3 && n(casts(closedEvs), 'hunters_mark') >= 1,
      'browser closed: with no ammo worn the shot spells never cast on the bar\'s arrows: ' + JSON.stringify(casts(closedEvs)));
    ok('LV-RANGER', bag.iron_arrows.left === 400 - shots(closedEvs).length - n(casts(closedEvs), 'precision_shot'),
      'browser closed: ' + (400 - bag.iron_arrows.left) + ' arrows spent for ' + shots(closedEvs).length + ' shots + ' + n(casts(closedEvs), 'precision_shot') + ' Precision Shots');
    ok('LV-RANGER', JSON.stringify(casts(viewedEvs)) === JSON.stringify(casts(closedEvs)) && JSON.stringify(shots(viewedEvs)) === JSON.stringify(shots(closedEvs)),
      'viewed: the browser predicted casts ' + JSON.stringify(casts(viewedEvs)) + ' and ' + shots(viewedEvs).length + ' shots');
    ok('LV-RANGER', bad.length === 0, bad.length + ' commit(s) did not match the prediction');
  }
  { /* LV-SHOT-SKILL a slot's ammo under its skill, viewed and with the browser closed: the server and the browser pass over it alike */
    /* (three Ranged under Mithril's gate, read off the row: core-model.js SUPPLY_GATES, Ranged 39 since the designer's ruling 29 section 7 item 10) */
    const gate = M.ITEMS.mithril_arrows.reqLv, under = gate - 3;
    const mi = memberOf(M, 'a', 0, 'ranger', under);
    mi.huntSession = Object.assign({}, mi.huntSession, { bag: { mithril_arrows: { loaded: 400, left: 400 }, iron_arrows: { loaded: 400, left: 400 }, cooked_shrimp: { loaded: 30, left: 30, essential: true } } });
    const slot = (id) => ({ action: { type: 'attack_with_item', id }, conditions: [], join: 'and' });
    mi.hero = M.SPAWN.heroSetup({ weaponType: 'ranged', options: {}, partyRoles: ['ranger'], bar: [slot('mithril_arrows'), slot('iron_arrows')] });
    const r = run(M, [mi], 96000);
    const shots = (evs) => evs.filter((e) => e.type === 'shot').map((e) => e.item);
    const closedEvs = r.verdicts.flatMap((x) => x.tl.hunt_events);
    const viewedEvs = r.fed.events.filter((e) => e.atMs < r.srv.inst.settled_to_ms);
    const bad = r.verdicts.filter((x) => x.v !== 'match');
    const bag = mi.huntSession.bag;
    console.log('  LV-SHOT-SKILL: Ranged ' + under + ', the server shot ' + shots(closedEvs).length + ' [' + [...new Set(shots(closedEvs))].join(', ') + '], Mithril ' + bag.mithril_arrows.left + '/400; the browser shot ' + shots(viewedEvs).length);
    ok('LV-SHOT-SKILL', shots(closedEvs).length >= 10, 'CONTROL: the Ranger shot ' + shots(closedEvs).length + ' time(s) in 96 s');
    ok('LV-SHOT-SKILL', shots(closedEvs).every((id) => id === 'iron_arrows') && bag.mithril_arrows.left === 400, 'browser closed: a Ranged ' + under + ' hero shot Mithril Arrows (Ranged ' + gate + '): ' + JSON.stringify([...new Set(shots(closedEvs))]) + ', ' + bag.mithril_arrows.left + ' of 400 left');
    ok('LV-SHOT-SKILL', JSON.stringify(shots(viewedEvs)) === JSON.stringify(shots(closedEvs)), 'viewed: the browser predicted ' + shots(viewedEvs).length + ' shots of ' + JSON.stringify([...new Set(shots(viewedEvs))]));
    ok('LV-SHOT-SKILL', bad.length === 0, bad.length + ' commit(s) did not match the prediction');
  }
  /* (M.BARE: the engine without a bow's free arrows, _no-free-shot.mjs; absent only in a --mutate run of another arm) */
  if (M.BARE) ((M) => { /* LV-NOFIGHT a hero who can't fight goes home, viewed and with the browser closed */
    const SPAN = M.HSD.NO_FIGHT_END_MIN * 60000;
    const mi = memberOf(M, 'a', 0, 'ranger', 30);
    /* it stands ten minutes under the Cellar's blows: on the to-hit ratio (2026-11-20) a Level alone no longer turns them aside (a bare Level 30 bow
       died about three minutes short of the clock), so it carries a Defense the Cellar's aims mostly miss; the subject is the no-fight end, not the Cellar */
    mi.skills = { ...mi.skills, defense: M.XP.skillXpForLevel('defense', 150) };
    mi.equipment = { weapon: 'shortbow' };
    mi.huntSession = Object.assign({}, mi.huntSession, { bag: {}, supplySource: 'mine', onEmpty: 'end' });
    mi.hero = M.SPAWN.heroSetup({ weaponType: 'ranged', options: {}, partyRoles: ['ranger'], bar: [] });
    const srv = server(M, [mi]);
    const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
    E.seed(srv.live(mi.user, 0));
    const verdicts = []; let end = null;
    for (let t = T0; t <= T0 + SPAN + 32000 && !end; t += 100) {
      E.advance(t, () => {});
      if ((t - T0) % 16000 === 0 && t > T0) {
        const c = srv.commit(t);
        if (!c) continue;
        if (c.ends.length) end = c.ends[0]; else verdicts.push(E.reconcile(c.check));
      }
    }
    const off = verdicts.filter((v) => v !== 'match');
    console.log('  LV-NOFIGHT: browser closed, ' + JSON.stringify(end) + '; viewed, ' + verdicts.length + ' commits before it, ' + off.length + ' off');
    ok('LV-NOFIGHT', !!end && end.reason === 'no_fight' && Date.parse(end.at) === T0 + SPAN, 'browser closed: a bare bow ended ' + JSON.stringify(end) + ', want no_fight at +' + SPAN + ' ms');
    ok('LV-NOFIGHT', verdicts.length > 30 && off.length === 0, 'viewed: ' + off.length + ' of ' + verdicts.length + ' commits did not match the prediction');
  })(M.BARE);
  { /* LV-FREE-SHOT A BOW ALWAYS HAS ITS FREE ARROWS (2027-01-01: put in Storage, then a bow put on, the hero dealt nothing all hunt), viewed and
       with the browser closed: the bow and the crossbow, the free shot loaded with none in the bag and nothing loaded at all, the store shut. */
    for (const [weapon, ammo] of [['shortbow', 'bronze_arrows'], ['shortbow', null], ['oak_crossbow', 'bronze_bolts'], ['oak_crossbow', null]]) {
      const mi = memberOf(M, 'a', 0, 'ranger', 4);
      mi.equipment = ammo ? { weapon, ammo } : { weapon };
      mi.huntSession = Object.assign({}, mi.huntSession, { supplySource: 'mine', onEmpty: 'end' });
      mi.hero = M.SPAWN.heroSetup({ weaponType: M.HR.wornRoleKey(mi.equipment, M.ITEMS), options: {}, partyRoles: ['ranger'], bar: [] });
      const r = run(M, [mi], 96000), said = weapon + ' with ' + (ammo ? 'its ' + ammo + ' in Storage' : 'nothing loaded');
      const blows = (evs) => evs.filter((e) => e.type === 'dmg' && e.u === mi.unitId).length;
      const closed = blows(r.verdicts.flatMap((x) => x.tl.hunt_events)), viewed = blows(r.fed.events.filter((e) => e.atMs < r.srv.inst.settled_to_ms));
      const off = r.verdicts.filter((x) => x.v !== 'match').length;
      console.log('  LV-FREE-SHOT: ' + said + ': ' + closed + ' blows with the browser closed, ' + viewed + ' viewed, ' + off + ' of ' + r.verdicts.length + ' commits off');
      ok('LV-FREE-SHOT', closed >= 5, 'browser closed: a ' + said + ' landed ' + closed + ' blows in 96 s');
      ok('LV-FREE-SHOT', viewed === closed && r.verdicts.length > 3 && off === 0, 'viewed: a ' + said + ' landed ' + viewed + ' blows, ' + closed + ' on the server, ' + off + ' of ' + r.verdicts.length + ' commits off');
    }
  }
  /* (M.STALL: absent only in a --mutate run of another arm, which never reads LV-NOKILLS) */
  if (M.STALL) ((M) => { /* LV-NOKILLS A HUNT THAT LANDS BLOWS BUT NEVER KILLS GOES HOME, viewed and with the browser closed (the game designer's B-08,
       2026-11-29): a lone Level 1 tank on Careful in the Wyvern Roost swings, falls back before every kill and never dies (measured, the
       end off: no kill in 3 h). PLAYED ON THE STALL AS IT WAS BEFORE NK-1 (M.STALL, stallOf: a fall back heals the pack at once): on the
       shipped rule the pack keeps its wounds and a tank of the ground's Level kills (LV-WOUNDS); far under it this end is the net (12-targets 11). A lone hero, so the browser holds no peer row that goes stale as a partner's skills rise (a pair viewed
       from one seat diverged there, and run() restarts only on a matched commit). Browser closed: the server's 16 s commits end it
       `no_kills` at its hunt start + NO_KILL_END_MIN, never no_fight, and one long commit ends it at the same instant. Viewed: every commit
       before the end matches the prediction, and the browser's engine stops too. Fed and paid for, so no supply end comes first.
       The pair far under Krell's Hold, cut every way, is tests/hunt-core/no-kills.mjs far-under. */
    const SPAN = M.HSD.NO_KILL_END_MIN * 60000;
    const HUNT = 'wyvern_roost';
    const lone = () => {
      const mi = memberOf(M, 'a', 0, 'tank', 1);
      mi.huntId = HUNT; mi.gold = 1e9;
      mi.huntSession = Object.assign({}, mi.huntSession, { bag: { cooked_shrimp: { loaded: 5000, left: 5000, essential: true } } });
      mi.hero = Object.assign(M.SPAWN.heroSetup({ weaponType: 'shield', options: {}, bar: [], partyRoles: ['tank'] }), { lead: true, risk: 'careful', danger: 0 });
      return [mi];
    };
    const mis = lone();
    let end = null, kills = 0, blows = 0, endAt = null;
    const v = run(M, mis, SPAN + 32000, { server: { hunt: HUNT }, onCommit: ({ t, c }) => {
      for (const e of c.tl.hunt_events) { if (e.type === 'kill') kills++; if (e.type === 'dmg' && e.u === mis[0].unitId) blows++; }
      if (c.ends.length && end === null) { end = c.ends[0]; endAt = t; }
    } });
    const before = v.verdicts.filter((x) => endAt === null || x.t < endAt);
    const off = before.filter((x) => x.v !== 'match');
    const long = server(M, lone(), { hunt: HUNT }).commit(T0 + SPAN + 32000);
    const longEnd = long && long.ends.length ? long.ends[0] : null;
    console.log('  LV-NOKILLS: browser closed, ' + JSON.stringify(end) + ' (' + kills + ' kills, ' + blows + ' blows; one long commit: ' + JSON.stringify(longEnd) + '); viewed, '
      + before.length + ' commits before it, ' + off.length + ' off, the browser ended ' + v.E.ended());
    ok('LV-NOKILLS', !!end && end.reason === 'no_kills' && Date.parse(end.at) === T0 + SPAN && kills === 0 && blows > 0,
      "browser closed: a Careful Level 1 tank in the Wyvern Roost ended " + JSON.stringify(end) + ' with ' + kills + ' kills and ' + blows + ' blows, want no_kills at +' + SPAN + ' ms, no kill, blows landed');
    ok('LV-NOKILLS', !!longEnd && JSON.stringify(longEnd) === JSON.stringify(end), 'browser closed: one long commit ended ' + JSON.stringify(longEnd) + ', 16 s commits ' + JSON.stringify(end));
    ok('LV-NOKILLS', before.length > 30 && off.length === 0 && v.E.ended(), 'viewed: ' + off.length + ' of ' + before.length + ' commits did not match the prediction (' + off.slice(0, 3).map((x) => (x.t - T0) + ':' + x.v).join(', ') + '), the browser ended ' + v.E.ended());
  })(M.STALL);
  { /* LV-WOUNDS A FALL BACK KEEPS THE PACK'S WOUNDS, viewed and with the browser closed (the game designer's NK-1, 2026-11-30;
       docs/design/redesign/12-targets.md section 10): LV-NOKILLS' tank on the shipped rule, at the ground's entry Level (under it its blows land weaker, 12-targets 11:
       a Level 1 there kills nothing). It falls back every minute or two; the pack it broke
       off walks home holding its HP until DANGER.woundsMs after (pull-cycle.js breakOff, the pack's persisted woundsUntil) and the tank
       comes back to finish it, so it kills (on the stall it killed nothing in 3 h). Browser closed: the server's 16 s commits see fall backs
       that hold the wounds (a pack_reset naming `until`) and kills, and one long commit kills the same. Viewed: every commit matches the
       prediction, each held window crossing several commits. The closed-path cases and the acceptance lines are tests/hunt-core/fall-back-wounds.mjs. */
    /* (20 min since 2026-12-23, 12 before: the sword and shield's Stand Fast spares it some of its fall backs) */
    const SPAN = 20 * 60000;
    const HUNT = 'wyvern_roost';
    const lone = () => {
      const mi = memberOf(M, 'a', 0, 'tank', M.DG[HUNT].entryLevel);
      mi.huntId = HUNT; mi.gold = 1e9;
      mi.huntSession = Object.assign({}, mi.huntSession, { bag: { cooked_shrimp: { loaded: 5000, left: 5000, essential: true } } });
      mi.hero = Object.assign(M.SPAWN.heroSetup({ weaponType: 'shield', options: {}, bar: [], partyRoles: ['tank'] }), { lead: true, risk: 'careful', danger: 0 });
      return [mi];
    };
    const kills = (c) => c.tl.hunt_events.filter((e) => e.type === 'kill').length;
    let killed = 0, held = 0;
    const v = run(M, lone(), SPAN, { server: { hunt: HUNT }, onCommit: ({ c }) => {
      killed += kills(c);
      held += c.tl.hunt_events.filter((e) => e.type === 'pack_reset' && Number.isInteger(e.until)).length;
    } });
    const off = v.verdicts.filter((x) => x.v !== 'match');
    const long = server(M, lone(), { hunt: HUNT }).commit(T0 + SPAN);
    /* counted off the window's every event: the long commit's timeline is bounded (hunt-track.js MAX_EVENTS) and drops its first kills
       once 12 min of fall backs pass the bound (lane/cloud-company-flame: the flat regen made 2194 events, the 54 s kill cut) */
    const longKills = long ? long.events.filter((e) => e.type === 'kill').length : -1;
    console.log('  LV-WOUNDS: browser closed, ' + held + ' fall backs held their wounds and ' + killed + ' kills (one long commit: ' + longKills + '); viewed, '
      + v.verdicts.length + ' commits, ' + off.length + ' off');
    ok('LV-WOUNDS', held >= 3 && killed > 0, 'browser closed: a Careful tank at the Wyvern Roost, its entry Level, held the wounds of ' + held + ' fall backs and killed ' + killed + ' in ' + SPAN / 60000 + ' min, want 3+ held and a kill');
    ok('LV-WOUNDS', longKills === killed, 'browser closed: one long commit killed ' + longKills + ', the 16 s commits ' + killed);
    ok('LV-WOUNDS', v.verdicts.length > 30 && off.length === 0, 'viewed: ' + off.length + ' of ' + v.verdicts.length + ' commits did not match the prediction (' + off.slice(0, 3).map((x) => (x.t - T0) + ':' + x.v).join(', ') + ')');
  }
  { /* LV-OUTGROWN THE MILL CELLAR ENDS ITS HUNT AT LEVEL 5, viewed and with the browser closed (the board's 2026-11-19 complete balance look,
       change 1; hunt-grounds.js endsAtLevel): a lone tank twenty rats under the exit. Browser closed: the server's 16 s commits end it `outgrown`
       with the hero at the exit's Level, and one ten-minute commit ends it at the same instant (the XP is stored, so a cut between the kill
       and the end moves nothing). Viewed: every commit before the end matches the prediction, and the browser's engine stops there too. */
    const exit = M.HG.huntGroundOf('mill_cellar').ground.endsAtLevel;
    const hero = () => Object.assign(memberOf(M, 'a', 0, 'tank', exit - 1), { levelXp: M.XP.charXpForLevel(exit) - 20 * M.MONSTERS.rat.xp });
    const mi = hero();
    const srv = server(M, [mi], { exit: true });
    const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
    E.seed(srv.live(mi.user, 0));
    const verdicts = []; let end = null, lv = null;
    for (let t = T0; t <= T0 + 20 * 60000 && !end; t += 100) {
      E.advance(t, () => {});
      if ((t - T0) % 16000 === 0 && t > T0) {
        const c = srv.commit(t);
        if (!c) continue;
        if (c.ends.length) { end = c.ends[0]; lv = M.XP.charLevelFromXp(mi.levelXp); } else verdicts.push(E.reconcile(c.check));
      }
    }
    const one = hero(), longSrv = server(M, [one], { exit: true }), long = longSrv.commit(T0 + 20 * 60000);
    const longEnd = long && long.ends.length ? long.ends[0] : null;
    const off = verdicts.filter((v) => v !== 'match');
    console.log('  LV-OUTGROWN: browser closed, ' + JSON.stringify(end) + ' at Level ' + lv + ' (one long commit: ' + JSON.stringify(longEnd) + '); viewed, '
      + verdicts.length + ' commits before it, ' + off.length + ' off, the browser ended ' + E.ended());
    ok('LV-OUTGROWN', !!end && end.reason === 'outgrown' && lv >= exit, 'browser closed: a tank twenty rats under Level ' + exit + ' in the Cellar ended ' + JSON.stringify(end) + ' at Level ' + lv + ', want outgrown at ' + exit);
    ok('LV-OUTGROWN', !!end && !!longEnd && longEnd.reason === end.reason && longEnd.at === end.at, 'browser closed: one long commit ended ' + JSON.stringify(longEnd) + ', 16 s commits ' + JSON.stringify(end));
    ok('LV-OUTGROWN', verdicts.length >= 3 && off.length === 0 && E.ended(), 'viewed: ' + off.length + ' of ' + verdicts.length + ' commits did not match the prediction, the browser ended ' + E.ended());
  }
  { /* LV-OUTGROWN-TWO TWO FRIENDS IN THE CELLAR LEAVE TOGETHER (friends playthrough 2026-12-22 F3: the first to Level 5 ended the hunt for both after
       80 s; combat-sim.js readLevels levelNow), viewed and with the browser closed: one hero twenty rats under the exit, a friend further back.
       The hunt runs on past the first one's Level 5 and ends `outgrown` for both once the last is there, at one instant however the commits are cut. */
    const exit = M.HG.huntGroundOf('mill_cellar').ground.endsAtLevel;
    const two = () => [['a', 0, 'tank', 20], ['b', 1, 'healer', 60]].map(([u, seat, role, rats]) =>
      Object.assign(memberOf(M, u, seat, role, exit - 1), { levelXp: M.XP.charXpForLevel(exit) - rats * M.MONSTERS.rat.xp }));
    const lvOf = (m) => M.XP.charLevelFromXp(m.levelXp);
    const pair = two(), srv = server(M, pair, { exit: true });
    const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
    E.seed(srv.live(pair[0].user, 0));
    const verdicts = []; let ends = [], apart = 0;
    for (let t = T0; t <= T0 + 40 * 60000 && !ends.length; t += 100) {
      E.advance(t, () => {});
      if ((t - T0) % 16000 === 0 && t > T0) {
        const c = srv.commit(t);
        if (!c) continue;
        if (c.ends.length) ends = c.ends; else { verdicts.push(E.reconcile(c.check)); if (lvOf(pair[0]) >= exit && lvOf(pair[1]) < exit) apart++; }
      }
    }
    const cut = two(), long = server(M, cut, { exit: true }).commit(T0 + 40 * 60000);
    const brief = (l) => JSON.stringify(l.map((e) => [e.reason, e.at]));
    const off = verdicts.filter((v) => v !== 'match');
    console.log('  LV-OUTGROWN-TWO: browser closed, ' + brief(ends) + ' at Levels ' + pair.map(lvOf).join(' and ') + ', ' + apart + ' commits with one friend past the exit (one long commit: '
      + brief(long ? long.ends : []) + '); viewed, ' + verdicts.length + ' commits before it, ' + off.length + ' off');
    ok('LV-OUTGROWN-TWO', ends.length === 2 && ends.every((e) => e.reason === 'outgrown' && e.at === ends[0].at) && pair.every((m) => lvOf(m) >= exit),
      'browser closed: two friends in the Cellar ended ' + brief(ends) + ' at Levels ' + pair.map(lvOf).join(' and ') + ', want both outgrown at one instant, both Level ' + exit);
    ok('LV-OUTGROWN-TWO', apart > 0, 'browser closed: no commit saw one friend past the exit and the other under it, so nothing here was tested');
    ok('LV-OUTGROWN-TWO', !!long && brief(long.ends) === brief(ends), 'browser closed: one long commit ended ' + brief(long ? long.ends : []) + ', 16 s commits ' + brief(ends));
    /* a browser's peer carries no Level XP (member.js frozenSide), so it hunts on until the server's settle says both are home: never ended early */
    ok('LV-OUTGROWN-TWO', verdicts.length >= 3 && off.length === 0 && !E.ended(), 'viewed: ' + off.length + ' of ' + verdicts.length + ' commits did not match the prediction, the browser ended by itself: ' + E.ended());
  }
  if (M.SHIPS) { /* LV-FIRST-FIGHT a new account's first hunt (Tyler 2026-12-26): four heroes at Level 1 walk into the Cellar as it ships, its rooms in order, and the
       browser draws the rats the server has, from the first step into the second room */
    const S = M.SHIPS, party = [['a', 0, 'tank'], ['b', 1, 'healer'], ['c', 2, 'ranger'], ['d', 3, 'melee_dps']].map(([u, seat, role]) => memberOf(S, u, seat, role, 1));
    const srv = server(S, party, { exit: true }), E = S.LE.createLiveEngine({ items: S.ITEMS, monsters: S.MONSTERS }), verdicts = [], rooms = new Set();
    E.seed(srv.live(party[0].user, 0));
    for (let t = T0; t <= T0 + 32000; t += 100) { E.advance(t, () => {}); if (t > T0 && (t - T0) % 4000 === 0) { const c = srv.commit(t); verdicts.push(E.reconcile(c.check)); for (const e of c.tl.hunt_events) if (e.type === 'pull') rooms.add(e.pocket); } }
    console.log('  LV-FIRST-FIGHT: rooms ' + [...rooms].join(', ') + '; ' + verdicts.join(', '));
    ok('LV-FIRST-FIGHT', verdicts.length === 8 && verdicts.every((v) => v === 'match'), 'viewed: a new party of four in the Cellar, the first commits read ' + verdicts.join(', '));
  }
  { /* LV-YARD the yard never ends for no blows (Tyler 2026-11-16), viewed and with the browser closed */
    const SPAN = (M.HSD.NO_FIGHT_END_MIN + 2) * 60000;
    for (const [hunt, role, skill, weapon, ammo] of [['training_yard_ranged', 'ranger', 'ranged', 'shortbow'], ['training_yard_ranged', 'ranger', 'ranged', 'shortbow', 'iron_arrows'], ['training_yard_magic', 'mage', 'magic', 'apprentice_wand']]) {
      const mi = memberOf(M, 'a', 0, role, 30);
      mi.huntId = hunt;
      mi.equipment = { weapon };
      /* nothing loaded, nothing carried, no runes, no food, an empty bar, and the store shut; or forty arrows, which the yard never spends: a hunt out of them ends */
      if (ammo) mi.equipment.ammo = ammo;
      mi.huntSession = Object.assign({}, mi.huntSession, { bag: ammo ? { [ammo]: { loaded: 40, left: 40, essential: true } } : {}, supplySource: 'mine', onEmpty: 'end' });
      mi.hero = M.SPAWN.heroSetup({ weaponType: M.HR.wornRoleKey(mi.equipment, M.ITEMS), options: {}, partyRoles: [role], bar: [] });
      const srv = server(M, [mi], { hunt });
      const E = M.LE.createLiveEngine({ items: M.ITEMS, monsters: M.MONSTERS });
      E.seed(srv.live(mi.user, 0));
      const verdicts = [], ends = [];
      let blows = 0, lateXp = 0;
      for (let t = T0; t <= T0 + SPAN; t += 100) {
        E.advance(t, () => {});
        if ((t - T0) % 16000 === 0 && t > T0) {
          const was = mi.skills[skill] || 0;
          const c = srv.commit(t);
          if (!c) continue;
          for (const e of c.ends) ends.push(e);
          verdicts.push(E.reconcile(c.check));
          blows += c.tl.hunt_events.filter((e) => e.type === 'dmg' && e.u === mi.unitId && e.t !== mi.unitId).length;
          if (t - T0 > M.HSD.NO_FIGHT_END_MIN * 60000) lateXp += (mi.skills[skill] || 0) - was;
        }
      }
      const off = verdicts.filter((v) => v !== 'match');
      console.log(`  LV-YARD ${skill}: browser closed, ${blows} blows on the dummy, ${lateXp} ${skill} XP after the no-fight span, ends ${JSON.stringify(ends)}; viewed, ${off.length} of ${verdicts.length} commits off`);
      ok('LV-YARD', ends.length === 0, `${skill}: browser closed: a ${role} with nothing to shoot ended its training ${JSON.stringify(ends)}`);
      ok('LV-YARD', blows > 30, `${skill}: browser closed: a ${role} with nothing loaded landed ${blows} blows on the dummy in ${SPAN / 60000} min`);
      ok('LV-YARD', lateXp > 0, `${skill}: browser closed: the yard paid ${lateXp} ${skill} XP past the no-fight span`);
      ok('LV-YARD', verdicts.length > 40 && off.length === 0, `${skill}: viewed: ${off.length} of ${verdicts.length} commits did not match the prediction`);
    }
  }
  { /* LV-CLASS PARTY LEVEL XP, both paths: ONE KIND OF HUNT (Tyler 2026-12-12; the class table, party-class-xp.js, retired): a Melee and a Ranger,
       and a Melee and a Melee, in the Cellar both earn the one party pay over the even share (danger.js partyPayOf). The same swings pay the same XP
       viewed and browser closed. */
    const SPAN = 240000;
    const cast = { mixed: ['tank', 'ranger'], same: ['tank', 'melee_dps'] };
    for (const [name, roles] of Object.entries(cast)) {
      const heroes = () => roles.map((r, i) => memberOf(M, 'ab'[i], i, r, 4));   // under the Cellar's exit at 5 (server's own note)
      /* BROWSER CLOSED: one long settle, nobody watching. */
      const closedMis = heroes();
      const closed = server(M, closedMis);
      const before = closedMis.map((m) => m.levelXp);
      const c = closed.commit(T0 + SPAN);
      const closedXp = closedMis.map((m, i) => m.levelXp - before[i]);
      const evs = c.tl.hunt_events.filter((e) => e.type === 'xp');
      const paid = evs.reduce((s, e) => s + e.amount, 0), raw = evs.reduce((s, e) => s + e.raw, 0);
      /* VIEWED: the browser predicting swing by swing beside the server's 16 s commits. A swing plays once its START is
         reached (live-engine.js advance), so the prediction stands one swing past the last commit: its `xp` is summed over
         the swings that commit settled, and the swing past it is held to the server's next commit (lane/b-ground-formula-fix:
         the formula's Cellar rows put two kills in that swing, and the whole-run sum read 436 against the commit's 420). */
      const viewedMis = heroes();
      const v0 = viewedMis.map((m) => m.levelXp);
      const batches = [];
      const r = run(M, viewedMis, SPAN, { feed: (b) => batches.push(b) });
      const viewedXp = viewedMis.map((m, i) => m.levelXp - v0[i]);
      const xpBy = (evList) => { const o = {}; for (const e of evList) if (e.type === 'xp') o[e.u] = (o[e.u] || 0) + e.amount; return viewedMis.map((m) => o[m.unitId] || 0); };
      const settled = r.srv.inst.settled_to_ms;
      const shownXp = xpBy(batches.filter((b) => b.toMs <= settled).flatMap((b) => b.events));
      const ahead = batches.filter((b) => b.fromMs >= settled);
      const aheadTo = Math.max(settled, ...ahead.map((b) => b.toMs));
      const aheadXp = xpBy(ahead.flatMap((b) => b.events));
      const next = r.srv.commit(aheadTo + 16000);
      const nextXp = xpBy(next ? next.tl.hunt_events.filter((e) => e.atMs < aheadTo) : []);
      const off = r.verdicts.filter((x) => x.v !== 'match').length;
      console.log('  LV-CLASS ' + name + ': closed ' + closedXp + ', viewed ' + viewedXp + ', prediction ' + shownXp + ' (and ' + aheadXp + ' in the ' + ahead.length + ' swing(s) past the last commit, next commit ' + nextXp + '), ' + (raw ? (paid / raw).toFixed(3) : '-') + 'x the even share, ' + off + ' commits off');
      ok('LV-CLASS', evs.length >= 8 && closedXp.every((x) => x > 0), name + ': the fixture earned ' + closedXp + ' on ' + evs.length + ' paid shares');
      ok('LV-CLASS', closedXp.join() === viewedXp.join(), name + ': viewed the server paid ' + viewedXp + ', with the browser closed ' + closedXp);
      ok('LV-CLASS', shownXp.join() === closedXp.join(), name + ': the prediction shows ' + shownXp + ', the server pays ' + closedXp);
      ok('LV-CLASS', !!next && aheadXp.join() === nextXp.join(), name + ': the prediction past the last commit shows ' + aheadXp + ', the next commit pays ' + nextXp);
      ok('LV-CLASS', off === 0, name + ': ' + off + ' of ' + r.verdicts.length + ' commits did not match the prediction');
      /* Whole shares floor: the party pay moves each share before its floor, and the event's raw is the even share floored too (xp-share.js), so a
         kill of odd XP split two ways hides a half: the paid sum sits between the pay on the floored shares and the pay on those shares plus the
         hidden (n-1)/n. Both casts read the same pay (read from the engine's own rule, never typed): classes no longer move it. */
      const cell = Math.round(1000 * M.DZ.partyPayOf(roles.length));
      const want = evs.reduce((s, e) => s + Math.floor((e.raw * cell) / 1000 + 1e-9), 0);
      const most = evs.reduce((s, e) => s + Math.floor(((e.raw + (roles.length - 1) / roles.length) * cell) / 1000 + 1e-9), 0);
      ok('LV-CLASS', paid >= want && paid <= most && paid > raw, name + ': ' + paid + ' Level XP on ' + raw + ' even shares (the cell ' + cell + ', ' + want + '-' + most + ' on the whole shares)');
    }
    /* LV-COOP THE CO-OP BONUS, both paths (owner 2026-12-22; PAY.friendPay): the same pair on the Danger scale, of two accounts and of one.
       Viewed and with the browser closed each pays the same, every commit matches, and two accounts earn what the bonus says over one. */
    const duo = (one) => ['tank', 'ranger'].map((r, i) => {
      const mi = memberOf(M, one ? 'a' : 'ab'[i], i, r, 4);
      if (one) Object.assign(mi, { key: 'a:' + i, slot: i, sessionId: 's-a' + i });
      mi.hero = Object.assign({}, mi.hero, { lead: i === 0, ...(i === 0 ? { risk: 'steady', danger: 0 } : {}) });
      return mi;
    });
    const coop = {};
    for (const one of [false, true]) {
      const who = one ? 'one account' : 'two accounts';
      const cm = duo(one), c0 = cm.map((m) => m.levelXp), cs = server(M, cm), out = cs.commit(T0 + 60000);
      const seen = [], vm = duo(one), v0 = vm.map((m) => m.levelXp), r = run(M, vm, 60000, { feed: (b) => seen.push(...b.events.filter((e) => e.type === 'xp')) });
      const evs = out.tl.hunt_events.filter((e) => e.type === 'xp');
      const till = r.srv.inst.settled_to_ms;
      const closedXp = cm.map((m, i) => m.levelXp - c0[i]), viewedXp = vm.map((m, i) => m.levelXp - v0[i]);
      const off = r.verdicts.filter((x) => x.v !== 'match').length;
      coop[who] = evs.length ? evs[0].amount / evs[0].raw : 0;
      console.log('  LV-COOP ' + who + ': closed ' + closedXp + ', viewed ' + viewedXp + ' to ' + (till - T0) + ' ms, first share x' + coop[who].toFixed(3) + ', ' + off + ' commits off');
      ok('LV-COOP', seen.length > 0 && seen[0].amount === evs[0].amount, who + ': the browser showed a first share of ' + (seen[0] || {}).amount + ', the server paid ' + evs[0].amount);
      ok('LV-COOP', evs.length > 0 && closedXp.every((x) => x > 0), who + ': the fixture earned ' + closedXp);
      ok('LV-COOP', r.verdicts.length > 0 && off === 0, who + ': ' + off + ' of ' + r.verdicts.length + ' commits did not match the prediction');
      ok('LV-COOP', till !== cs.inst.settled_to_ms || closedXp.join() === viewedXp.join(), who + ': viewed the server paid ' + viewedXp + ', with the browser closed ' + closedXp);
    }
    const near = (x, y) => Math.abs(x - y) < 0.02;
    ok('LV-COOP', near(coop['two accounts'], M.DZ.partyPayOf(2, 2)) && near(coop['one account'], M.DZ.partyPayOf(2)),
      'a share pays ' + JSON.stringify(coop) + ', want ' + M.DZ.partyPayOf(2, 2) + ' and ' + M.DZ.partyPayOf(2));
    /* A PARTY'S DEFAULT PULL (designer 2026-11-01), both paths: a Thicket pair with no pick stands at 3 each in the server's world
       and in the browser's, every commit matching; the same XP viewed and with the browser closed. */
    const pair = () => ['tank', 'ranger'].map((r, i) => memberOf(M, 'ab'[i], i, r, 6));
    const opt = { hunt: 'meadowbrook_thicket', id: 'i-pull' };
    const closedMis = pair(), c0 = closedMis.map((m) => m.levelXp);
    const closed = server(M, closedMis, opt);
    closed.commit(T0 + SPAN);
    const viewedMis = pair(), v0 = viewedMis.map((m) => m.levelXp);
    const r = run(M, viewedMis, SPAN, { server: opt });
    const closedXp = closedMis.map((m, i) => m.levelXp - c0[i]), viewedXp = viewedMis.map((m, i) => m.levelXp - v0[i]);
    const off = r.verdicts.filter((x) => x.v !== 'match').length;
    const pullOf = (s) => M.WS.decodeStored(JSON.parse(s.inst.world)).density;
    const closedPull = pullOf(closed), viewedPull = pullOf(r.srv);
    console.log('  LV-CLASS pull: density ' + closedPull + ' / ' + viewedPull + ', XP closed ' + closedXp + ', viewed ' + viewedXp + ', ' + off + ' commits off');
    /* ONE PACK ON NORMAL (Tyler 2026-11-11): a pair with no pick stands as built, as a hero alone does, on both doors */
    ok('LV-CLASS', closedPull === 0 && viewedPull === 0, 'pull: a Thicket pair with no pick stands at density ' + closedPull + ' closed, ' + viewedPull + ' viewed, want the room as built (0)');
    ok('LV-CLASS', closedXp.join() === viewedXp.join() && closedXp.every((x) => x > 0), 'pull: viewed the server paid ' + viewedXp + ', with the browser closed ' + closedXp);
    ok('LV-CLASS', off === 0, 'pull: ' + off + ' of ' + r.verdicts.length + ' commits did not match the prediction');
  }

  { // LV-SPELL: A MONSTER'S GROUP STRIKE, BOTH PATHS (Tyler 2026-11-08: "for the full group to take some damage"; lane/b-area-engine).
    // Every Cellar monster casts a group frost strike (a test row planted on the engine's own table, put back after): every
    // hero of a party of four, and a lone hero, is struck at every landing wherever it stands. The tank wears frost resistance
    // (a test resistPm on its shield) and takes at most half of what the others can. Browser closed: the server's commits.
    // Viewed: every commit matches the prediction, the marks (spell / spell_end) the browser plays are the server's, and the
    // tank's resistance reaches the browser through its frozen row (a peer's in the party).
    /* THE FIRST CAST IS STAGGERED over the cooldown (SPELL_STAGGER, lane/d-spell-tuning) and plays here as shipped: a four fells a Cellar pack in seconds, so the row's
       warning and cooldown are short enough that some casts start before their caster falls (at 2 s and 6 s the four saw none in 96 s). */
    const SPELL = { n: 'Test Squall', shape: 'group', range: 6, windupMs: 1200, cdMs: 2400, hitPm: 2000, element: 'frost' }, SID = 'lv_squall';
    const kinds = [...new Set(M.HG.huntGroundOf('mill_cellar').ground.pockets.flatMap((p) => [...(p.spawns || []), ...(p.pack || [])].map((s) => s.monster || s)))]
      .filter((k) => M.ENGINE_MONSTERS[k]);
    const rows = kinds.map((k) => rowsOf(M, k));   // every copy of each row once (rowsOf)
    const keep = rows.map((rs) => rs.map((r) => [Object.prototype.hasOwnProperty.call(r, 'spells'), r.spells]));
    const shield = M.ITEMS.practice_shield, hadResist = Object.prototype.hasOwnProperty.call(shield, 'resistPm'), oldResist = shield.resistPm;
    M.ENGINE_SPELLS[SID] = SPELL;
    const wasLive = M.ENGINE_SPELL_SWITCH.live;
    M.ENGINE_SPELL_SWITCH.live = true;
    /* ...and stand ten times their health: since one Normal pack for every group (lane/c-brook-bear) a four fells the Cellar's in seconds and one cast landed in 96 s */
    const keepHp = rows.map((rs) => rs.map((r) => r.hp));
    for (const rs of rows) for (const r of rs) { r.spells = [SID]; r.hp *= 10; }
    /* asked 50%, worn at the 40% cap (data/elements.js HERO_RESIST_PM) */
    shield.resistPm = { frost: 500 };
    try {
      for (const [name, mis] of [['four', [memberOf(M, 'a', 0, 'tank', 6), memberOf(M, 'b', 1, 'melee_dps', 6), memberOf(M, 'c', 2, 'ranger', 6), memberOf(M, 'd', 3, 'melee_dps', 6)]],
        ['lone', [memberOf(M, 'a', 0, 'tank', 6)]]]) {
        const r = run(M, mis, 96000, { viewer: { user: mis[mis.length - 1].user, slot: 0 } });
        const server = r.verdicts.flatMap((x) => x.tl.hunt_events);
        const ends = server.filter((e) => e.type === 'spell_end' && e.why === 'landed');
        const heroes = mis.map((m) => m.unitId);
        /* (two casters may land in one instant: each landing is its own caster's hits) */
        const hitAt = (at, u) => server.filter((e) => e.type === 'dmg' && e.ability === SID && e.atMs === at && e.u === u).map((e) => e.t).sort((a, b) => a - b);
        const missed = ends.filter((e) => e.hits !== heroes.length || JSON.stringify(hitAt(e.atMs, e.u)) !== JSON.stringify(heroes.slice().sort((a, b) => a - b)));
        console.log(`  LV-SPELL ${name}: ${ends.length} group strikes landed on the server's commits, ${missed.length} missed a hero; ${r.verdicts.filter((x) => x.v === 'match').length} of ${r.verdicts.length} commits matched`);
        ok('LV-SPELL', ends.length >= 3, `${name}: browser closed: ${ends.length} group strikes landed in 96 s (the rule needs some)`);
        ok('LV-SPELL', missed.length === 0, `${name}: browser closed: a group strike missed a hero of ${heroes.length} at ${missed.map((e) => e.atMs - T0)}`);
        const off = r.verdicts.filter((x) => x.v !== 'match');
        ok('LV-SPELL', r.verdicts.length >= 5 && off.length === 0, `${name}: viewed: ${off.length} of ${r.verdicts.length} commits did not match the prediction`);
        const fed = new Set(r.fed.events.filter((e) => e.type === 'spell' || e.type === 'spell_end').map((e) => JSON.stringify(e)));
        const marks = server.filter((e) => e.type === 'spell' || e.type === 'spell_end');
        ok('LV-SPELL', marks.length > 0 && marks.every((e) => fed.has(JSON.stringify(e))), `${name}: viewed: ${marks.filter((e) => !fed.has(JSON.stringify(e))).length} of the server's ${marks.length} marks were not the browser's`);
        /* the tank's resistance: its hits stay inside the capped share of the strike's top (balanced stance, no armor worn), the others' go past it */
        const tank = mis[0].unitId;
        const amounts = (pred) => server.filter((e) => e.type === 'dmg' && e.ability === SID && pred(e.t)).map((e) => e.amount);
        const T = amounts((t) => t === tank), O = amounts((t) => t !== tank);
        const top = Math.max(...kinds.map((k) => Math.floor((M.ENGINE_COMBAT.monsterMaxHit(M.ENGINE_MONSTERS[k]) * SPELL.hitPm) / 1000)));
        const cap = Math.floor((top * M.ENGINE_ELEMENTS.heroElementPermille({ frost: 500 }, 'frost')) / 1000);
        ok('LV-SPELL', T.length > 0 && Math.max(...T) <= cap && (name === 'lone' || Math.max(...O) > cap), `${name}: the frost-resisting tank took ${Math.max(...T, 0)} at most (cap ${cap} of the top ${top}), the rest ${Math.max(...O, 0)}`);
      }
    } finally {
      delete M.ENGINE_SPELLS[SID];
      M.ENGINE_SPELL_SWITCH.live = wasLive;
      rows.forEach((rs, i) => rs.forEach((r, j) => { const [had, v] = keep[i][j]; if (had) r.spells = v; else delete r.spells; r.hp = keepHp[i][j]; }));
      if (hadResist) shield.resistPm = oldResist; else delete shield.resistPm;
    }
  }

  { // LV-STAGGER: THE FIRST CAST'S STAGGER, BOTH PATHS (Tyler 2026-11-08: a pack must not open with every cast at once; lane/d-spell-tuning's
    // SPELL_STAGGER, played as shipped). Every Cellar monster casts a weak group spell on a long cooldown at a lone tank it cannot fell, so
    // each caster's FIRST cast is its drawn wait. Browser closed: the server's commits. Viewed: the prediction, cast for cast.
    const SPELL = { n: 'Test Drizzle', shape: 'group', range: 6, windupMs: 1200, cdMs: 8000, hitPm: 100, element: null }, SID = 'lv_drizzle';
    const kinds = [...new Set(M.HG.huntGroundOf('mill_cellar').ground.pockets.flatMap((p) => [...(p.spawns || []), ...(p.pack || [])].map((s) => s.monster || s)))]
      .filter((k) => M.ENGINE_MONSTERS[k]);
    const rows = kinds.map((k) => rowsOf(M, k));   // every copy of each row once (rowsOf)
    const keep = rows.map((rs) => rs.map((r) => [Object.prototype.hasOwnProperty.call(r, 'spells'), r.spells]));
    const wasLive = M.ENGINE_SPELL_SWITCH.live;
    M.ENGINE_SPELLS[SID] = SPELL;
    M.ENGINE_SPELL_SWITCH.live = true;
    for (const rs of rows) for (const r of rs) r.spells = [SID];
    try {
      ok('LV-STAGGER', Number.isInteger(M.ENGINE_SPELL_STAGGER.spanPm) && M.ENGINE_SPELL_STAGGER.spanPm > 0, 'the stagger ships off (SPELL_STAGGER.spanPm ' + M.ENGINE_SPELL_STAGGER.spanPm + '): the rule has nothing to play');
      const play = () => run(M, [memberOf(M, 'a', 0, 'tank', 6)], 240000, { viewer: { user: 'a', slot: 0 } });
      const casts = (r) => r.verdicts.flatMap((x) => x.tl.hunt_events).filter((e) => e.type === 'spell' && e.spell === SID);
      const r = play();
      const server = casts(r);
      /* each caster's first cast, and how many different instants they start at: a pack that opens at once shares one */
      const first = new Map();
      for (const e of server) if (!first.has(e.u)) first.set(e.u, e.atMs);
      const instants = new Set(first.values());
      console.log(`  LV-STAGGER: ${first.size} casters' first casts start at ${instants.size} different instants on the server's commits; ${r.verdicts.filter((x) => x.v === 'match').length} of ${r.verdicts.length} commits matched`);
      ok('LV-STAGGER', first.size >= 4 && instants.size * 5 >= first.size * 4, `browser closed: ${first.size} casters' first casts start at only ${instants.size} different instants (a pack opened at once)`);
      ok('LV-STAGGER', JSON.stringify(casts(play())) === JSON.stringify(server), 'browser closed: the same seed played twice gave different casts');
      const off = r.verdicts.filter((x) => x.v !== 'match');
      ok('LV-STAGGER', r.verdicts.length >= 5 && off.length === 0, `viewed: ${off.length} of ${r.verdicts.length} commits did not match the prediction`);
      const fed = r.fed.events.filter((e) => e.type === 'spell' && e.spell === SID).map((e) => e.u + '@' + e.atMs);
      const want = server.map((e) => e.u + '@' + e.atMs);
      ok('LV-STAGGER', want.every((k) => fed.includes(k)), `viewed: ${want.filter((k) => !fed.includes(k)).length} of the server's ${want.length} casts were not the browser's, start for start`);
    } finally {
      delete M.ENGINE_SPELLS[SID];
      M.ENGINE_SPELL_SWITCH.live = wasLive;
      rows.forEach((rs, i) => rs.forEach((r, j) => { const [had, v] = keep[i][j]; if (had) r.spells = v; else delete r.spells; }));
    }
  }

  { // LV-KINDS: THE KRELL'S HOLD MONSTER KINDS, BOTH PATHS (the design's engine pieces 2, 3 and 4; tests/hunt-core/monster-kinds.mjs holds each
    // rule and its mutants). The Cellar's Hive Wasp SHOOTS (a row `range` of 4: src/core/hunt/shooters.js), its Slime MENDS its pull (a 'mend'
    // row: monster-spells.js), and two Melee heroes name a KIND FIRST (`target_kind`, hunt-spawn.js heroSetup): `c` the wasp, `b` the rat.
    // Every Cellar monster stands ten times its health so the fight lasts. Viewed by `c`, so b's kind reaches the browser only through its
    // frozen peer row (on "Follow", b would mostly be on the leader's slime: naming the rat moves its blows). BROWSER CLOSED: on the server's
    // commits the wasp shoots from range, the slime mends a packmate and `c` is on the wasp whenever one is engaged. VIEWED: every commit
    // matches the prediction, and every mend and every wasp blow the server played is the browser's, instant for instant.
    const SID = 'lv_mend', SPELL = { n: 'Test Mend', shape: 'mend', range: 4, windupMs: 1200, cdMs: 4000, hitPm: 1000, element: null };
    const kinds = ['rat', 'slime', 'hive_wasp'];
    const rows = kinds.map((k) => rowsOf(M, k));   // every copy of each row once (rowsOf)
    const had = (r, f) => [Object.prototype.hasOwnProperty.call(r, f), r[f]];
    const keep = rows.map((rs) => rs.map((r) => ({ hp: r.hp, range: had(r, 'range'), spells: had(r, 'spells') })));
    const wasLive = M.ENGINE_SPELL_SWITCH.live;
    M.ENGINE_SPELLS[SID] = SPELL;
    M.ENGINE_SPELL_SWITCH.live = true;
    kinds.forEach((k, i) => { for (const r of rows[i]) { r.hp *= 10; if (k === 'hive_wasp') r.range = 4; if (k === 'slime') r.spells = [SID]; } });
    try {
      const mk = () => [['a', 'tank', null], ['b', 'melee_dps', 'rat'], ['c', 'melee_dps', 'hive_wasp']].map(([user, role, kind], i) => {
        const mi = memberOf(M, user, i, role, 6);
        mi.hero = M.SPAWN.heroSetup({ weaponType: role === 'tank' ? 'shield' : 'hammer', options: kind ? { target_kind: kind } : {},
          bar: [], partyRoles: ['tank', 'melee_dps', 'melee_dps'], lead: i === 0, leaveTogether: true });
        return mi;
      });
      const mis = mk();
      const n = { cWith: 0, cOnWasp: 0 };
      const r = run(M, mis, 96000, { viewer: { user: 'c', slot: 0 }, commitMs: 2000, onCommit: ({ srv }) => {
        if (!srv.inst.world) return;
        const w = M.WS.decode(JSON.parse(srv.inst.world));
        const at = (id) => w.units.find((u) => u.id === id);
        const wasps = w.units.filter((u) => u.side === 'mon' && u.alive && u.kind === 'hive_wasp' && Number.isInteger(u.target));
        const C = at(mis[2].unitId);
        if (wasps.length && C && Number.isInteger(C.target)) { n.cWith++; if ((at(C.target) || {}).kind === 'hive_wasp') n.cOnWasp++; }
      } });
      const server = r.verdicts.flatMap((x) => x.tl.hunt_events);
      const mends = server.filter((e) => e.type === 'heal' && e.spell === SID);
      /* each unit's kind, from the commits' unit books (hunt-track.js huntTimeline hunt_units: { id: [kind, maxHp, hp] }) */
      const kindOf = new Map();
      for (const x of r.verdicts) for (const [id, row] of Object.entries(x.tl.hunt_units || {})) kindOf.set(Number(id), row[0]);
      const waspBlows = server.filter((e) => (e.type === 'dmg' || e.type === 'miss') && kindOf.get(e.u) === 'hive_wasp');
      /* where each unit stood at a blow: the last step it began by then on the commits' tracks (every window anchors each standing unit
         on its tile, combat-sim.js ANCHORS; a unit swings only at rest) */
      const steps = r.verdicts.flatMap((x) => x.tl.hunt_track);
      const tileAt = (u, at) => { let p = null; for (const st of steps) if (st.u === u && st.atMs <= at) p = st; return p; };
      const fromRange = waspBlows.filter((e) => { const a = tileAt(e.u, e.atMs), b = tileAt(e.t, e.atMs); return a && b && Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) > 1; });
      const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
      console.log(`  LV-KINDS closed: ${mends.length} mends, ${waspBlows.length} wasp blows (${fromRange.length} from range), the Melee hero on a wasp at ${n.cOnWasp}/${n.cWith} boundaries; ${r.verdicts.filter((x) => x.v === 'match').length} of ${r.verdicts.length} commits matched`);
      ok('LV-KINDS', mends.length >= 2, `browser closed: ${mends.length} mends landed in 96 s (want 2+)`);
      /* (a hero that walks up to a shooter is shot from beside, as it should be: c walks to the wasp, so not every blow is from range) */
      ok('LV-KINDS', fromRange.length >= 5 && pct(fromRange.length, waspBlows.length) >= 50, `browser closed: the wasp shot ${waspBlows.length} times, ${fromRange.length} of them from range (want 5+ from range, half or more)`);
      ok('LV-KINDS', n.cWith >= 10 && pct(n.cOnWasp, n.cWith) >= 80, `browser closed: the Melee hero naming the wasp first was on one at ${n.cOnWasp} of ${n.cWith} boundaries (want 10+, 80%+)`);
      const off = r.verdicts.filter((x) => x.v !== 'match');
      ok('LV-KINDS', r.verdicts.length >= 20 && off.length === 0, `viewed: ${off.length} of ${r.verdicts.length} commits did not match the prediction`);
      const last = r.verdicts.length ? r.verdicts[r.verdicts.length - 1].t : 0;
      const key = (e) => e.type + ':' + e.atMs + ':' + e.u + '>' + e.t + ':' + (e.amount ?? '');
      const fed = new Set(r.fed.events.map(key));
      const want = mends.concat(waspBlows).filter((e) => e.atMs < last);
      ok('LV-KINDS', want.length > 0 && want.every((e) => fed.has(key(e))), `viewed: ${want.filter((e) => !fed.has(key(e))).length} of the server's ${want.length} mends and wasp blows were not the browser's`);
    } finally {
      delete M.ENGINE_SPELLS[SID];
      M.ENGINE_SPELL_SWITCH.live = wasLive;
      rows.forEach((rs, i) => rs.forEach((r, j) => {
        const was = keep[i][j];
        r.hp = was.hp;
        for (const f of ['range', 'spells']) { const [h, v] = was[f]; if (h) r[f] = v; else delete r[f]; }
      }));
    }
  }

  { // LV-AREA: A HERO'S AREA ABILITY, BOTH PATHS (Tyler 2026-11-08: "our heros some more aoe spells"; lane/b-area-set). A hammer
    // with Sweeping Blow on its bar (a ring round the hero: each monster struck for a share of the hero's own largest blow, unlocked at a
    // level in its skill) beside a tank, WATCHED BY THE TANK: the caster is the browser's frozen peer, so its level (the unlock) and its
    // largest blow (the share) reach the prediction only through its frozen row (member.js frozenOf: lv, snap.maxHit).
    // (the club's Sweeping Blow opens at Level 1 since the Mill Cellar teaches it, 2026-12-25, so the unlock is proven on Spirit Blades' own ring, Wide Orbit)
    const row = M.ENGINE_ABILITIES.wide_orbit;
    const slot = { action: { type: 'ability', id: 'wide_orbit' }, conditions: [], join: 'and' };
    const pair = (level) => {
      const a = memberOf(M, 'a', 0, 'tank', level), b = memberOf(M, 'b', 1, 'melee_dps', level);
      b.equipment = { weapon: 'practice_spirit_blades' };
      b.skills.magic = M.XP.skillXpForLevel('magic', level);   // (the blades' own skill)
      b.hero = M.SPAWN.heroSetup({ weaponType: M.HR.roleWeaponOf(M.ITEMS.practice_spirit_blades), options: {}, bar: [slot], partyRoles: ['tank', 'melee_dps'], leaveTogether: true });
      return [a, b];
    };
    ok('LV-AREA', row && Number.isInteger(row.unlock) && row.unlock > 2 && row.target === 'ring' && Number.isInteger(row.hitPm), 'Wide Orbit is no longer a ring with an unlock and a share: ' + JSON.stringify(row));
    for (const [name, level, casts] of [['at its unlock', row.unlock, true], ['under its unlock', row.unlock - 1, false]]) {
      const mis = pair(level);
      const r = withoutSpells(M, () => run(M, mis, 96000, { viewer: { user: 'a', slot: 0 } }));
      const server = r.verdicts.flatMap((x) => x.tl.hunt_events);
      const caster = mis[1].unitId;
      const cast = server.filter((e) => e.type === 'cast' && e.ability === 'wide_orbit' && e.u === caster);
      const hits = server.filter((e) => e.type === 'dmg' && e.ability === 'wide_orbit' && e.u === caster);
      const off = r.verdicts.filter((x) => x.v !== 'match');
      console.log(`  LV-AREA ${name} (Level ${level} in its skill): ${cast.length} Wide Orbits on the server's commits, ${hits.length} monsters struck; ${r.verdicts.length - off.length} of ${r.verdicts.length} commits matched`);
      if (casts) ok('LV-AREA', cast.length >= 3 && hits.length >= cast.length, `${name}: browser closed: ${cast.length} casts struck ${hits.length} monsters in 96 s (the rule needs some)`);
      else ok('LV-AREA', cast.length === 0 && hits.length === 0, `${name}: browser closed: a hero at ${level} in its skill cast Wide Orbit ${cast.length} time(s) under its unlock ${row.unlock}`);
      ok('LV-AREA', r.verdicts.length >= 5 && off.length === 0, `${name}: viewed: ${off.length} of ${r.verdicts.length} commits did not match the prediction (first at +${off.length ? off[0].t - T0 : 0} ms)`);
    }
    // THE CLUB AND THE TANK (Sweeping Blow is the hammer's alone, owner 2026-12-23): a Practice Club at Melee 5, with Sweeping Blow on the rule a new slot starts with (2 or more beside it since Cleave merged into it, Tyler 2026-11-21, 32-2), and the tank's sword and shield with the same
    // slot, in the Thicket's full box (8 a pull), watched by the TANK (the club is the browser's frozen peer). Browser closed: the club casts
    // it and every cast strikes 2 or more; the tank never casts it. Viewed: every commit matches the prediction.
    const CLUB_LV = 5;
    const rule = { action: { type: 'ability', id: 'turning_cut' }, conditions: [{ metric: 'enemies_in_aoe', op: 'gte', value: 2 }], join: 'and' };
    const box = () => {
      const a = memberOf(M, 'a', 0, 'tank', 40), b = memberOf(M, 'b', 1, 'melee_dps', CLUB_LV);
      b.equipment = { weapon: 'practice_club' };
      a.hero = M.SPAWN.heroSetup({ weaponType: 'shield', options: {}, bar: [rule], partyRoles: ['tank', 'melee_dps'], leaveTogether: true });
      b.hero = M.SPAWN.heroSetup({ weaponType: M.HR.roleWeaponOf(M.ITEMS.practice_club), options: {}, bar: [rule], partyRoles: ['tank', 'melee_dps'], leaveTogether: true });
      for (const m of [a, b]) { m.huntId = 'meadowbrook_thicket'; m.hp = 1e9; m.hero = Object.assign({}, m.hero, { density: 8 }); }
      return [a, b];
    };
    const mis = box();
    const r = withoutSpells(M, () => run(M, mis, 96000, { viewer: { user: 'a', slot: 0 } }));
    const server = r.verdicts.flatMap((x) => x.tl.hunt_events);
    const castBy = (u) => server.filter((e) => e.type === 'cast' && e.ability === 'turning_cut' && e.u === u);
    const struck = castBy(mis[1].unitId).map((c) => server.filter((e) => e.type === 'dmg' && e.ability === 'turning_cut' && e.u === c.u && e.atMs === c.atMs).length);
    const off = r.verdicts.filter((x) => x.v !== 'match');
    console.log(`  LV-AREA a club (Melee ${CLUB_LV}) beside a sword and shield: ${struck.length} Sweeping Blows striking ${JSON.stringify(struck)}, the tank ${castBy(mis[0].unitId).length}; ${r.verdicts.length - off.length} of ${r.verdicts.length} commits matched`);
    ok('LV-AREA', struck.length >= 2 && struck.every((n) => n >= 2), `a club at Melee ${CLUB_LV}: browser closed: ${struck.length} Sweeping Blows striking ${JSON.stringify(struck)} (want some, each on 2 or more)`);
    ok('LV-AREA', castBy(mis[0].unitId).length === 0, `a sword and shield: browser closed: cast Sweeping Blow ${castBy(mis[0].unitId).length} time(s)`);
    ok('LV-AREA', r.verdicts.length >= 5 && off.length === 0, `a club beside a sword and shield: viewed: ${off.length} of ${r.verdicts.length} commits did not match the prediction (first at +${off.length ? off[0].t - T0 : 0} ms)`);
  }

  { // LV-TANK: THE TANK RUNE SPELLS, BOTH PATHS (Tyler 2026-11-19: "tanks should have rune spells that are tank spells", "Tank spells should be
    // party only I think"; lane/b-tank-runes). A sword and shield at Melee 20 with Frost Slam (a ring that strikes and chills) and Shelter (a shell on
    // every hero near it) on the store's Plain runes, in the Thicket's full box (8 a pull), WATCHED BY ITS PARTNER: the tank is the browser's
    // frozen peer, so its level (both unlocks, the rune versions) and its runes reach the prediction only through its frozen row. Browser
    // closed: both spells cast, every Frost Slam strikes and chills, Shelter shells both heroes. Viewed: every commit matches the prediction.
    // ALONE (party only): the same tank, viewed by itself, casts neither on the server's commits, and every commit matches.
    const slam = M.ENGINE_ABILITIES.frost_slam, shell = M.ENGINE_ABILITIES.shelter;
    ok('LV-TANK', slam && shell && slam.party === true && shell.party === true && slam.target === 'ring' && slam.hitPm > 0 && shell.target === 'party' && shell.shieldPm > 0,
      'the tank rune spells are no longer a party-only striking chill ring and party shell: ' + JSON.stringify([slam, shell]));
    const bar = [{ action: { type: 'ability', id: 'frost_slam', store: 'plain_ice_rune' }, conditions: slam.trigger || [{ metric: 'enemies_in_aoe', op: 'gte', value: 2 }], join: 'and' },
      { action: { type: 'ability', id: 'shelter', store: 'plain_earth_rune' }, conditions: [], join: 'and' }];
    const tankOf = (seat, partyRoles) => {
      const k = memberOf(M, seat ? 'b' : 'a', seat, 'tank', shell.unlock);
      k.hero = M.SPAWN.heroSetup({ weaponType: 'shield', options: {}, bar, partyRoles, leaveTogether: true });
      return k;
    };
    const into = (ms) => { for (const m of ms) { m.huntId = 'meadowbrook_thicket'; m.hp = 1e9; m.hero = Object.assign({}, m.hero, { density: 8 }); } return ms; };
    const look = (r, tank) => {
      const server = r.verdicts.flatMap((x) => x.tl.hunt_events);
      const castBy = (id) => server.filter((e) => e.type === 'cast' && e.ability === id && e.u === tank);
      const chills = server.filter((e) => e.type === 'status_on' && e.status === 'chill').length;
      const blows = server.filter((e) => e.type === 'dmg' && e.ability === 'frost_slam').length;
      const shelled = new Set(server.filter((e) => e.type === 'shield' && e.u === tank).map((e) => e.t));
      return { slams: castBy('frost_slam').length, shelters: castBy('shelter').length, chills, blows, shelled: shelled.size, off: r.verdicts.filter((x) => x.v !== 'match') };
    };
    const pair = into([memberOf(M, 'a', 0, 'melee_dps', shell.unlock), tankOf(1, ['melee_dps', 'tank'])]);
    const rp = run(M, pair, 96000, { viewer: { user: 'a', slot: 0 } });
    const t = look(rp, pair[1].unitId);
    console.log(`  LV-TANK beside a partner (Melee ${shell.unlock}): ${t.slams} Frost Slams, ${t.chills} chills, ${t.blows} blows; ${t.shelters} Shelters, shells on ${t.shelled} hero(es); ${rp.verdicts.length - t.off.length} of ${rp.verdicts.length} commits matched`);
    ok('LV-TANK', t.slams >= 3 && t.chills >= t.slams && t.blows >= t.slams, `a tank beside a partner: browser closed: ${t.slams} Frost Slams landing ${t.chills} chills and ${t.blows} blows in 96 s (want some, each striking and chilling)`);
    ok('LV-TANK', t.shelters >= 1 && t.shelled === 2, `a tank beside a partner: browser closed: ${t.shelters} Shelters shelled ${t.shelled} hero(es), want both`);
    ok('LV-TANK', rp.verdicts.length >= 5 && t.off.length === 0, `a tank beside a partner: viewed: ${t.off.length} of ${rp.verdicts.length} commits did not match the prediction (first at +${t.off.length ? t.off[0].t - T0 : 0} ms)`);
    const lone = into([tankOf(0, [])]);
    const rl = run(M, lone, 96000, { viewer: { user: 'a', slot: 0 } });
    const l = look(rl, lone[0].unitId);
    console.log(`  LV-TANK alone: ${l.slams} Frost Slams, ${l.shelters} Shelters; ${rl.verdicts.length - l.off.length} of ${rl.verdicts.length} commits matched`);
    ok('LV-TANK', l.slams === 0 && l.shelters === 0, `a tank alone: browser closed: cast Frost Slam ${l.slams} and Shelter ${l.shelters} time(s) (party only)`);
    ok('LV-TANK', rl.verdicts.length >= 5 && l.off.length === 0, `a tank alone: viewed: ${l.off.length} of ${rl.verdicts.length} commits did not match the prediction`);
  }
  return fails;
}
const sorted = (o) => Object.fromEntries(Object.entries(o).sort());

const MUTANTS = [
  ['a crafted shot leaves nothing (LV-PERK)', 'src/core/hunt/damage.js', 'if (line) grantShot(', 'if (false) grantShot(', /^LV-PERK: browser closed: (steel_edge|mithril_light)/],
  /* LV-STEPS (lane/stage3-pipeline): the browser's peer fights on the pipeline's reads from its frozen row */
  ["the browser's peer drops its weapon's top (LV-STEPS)", 'src/core/worn-effects.js', 'WORN_EFFECTS.map((r) => [r.name, snap', "WORN_EFFECTS.filter((r) => r.name !== 'blowBp').map((r) => [r.name, snap", /^LV-STEPS: viewed/],
  ["the browser's peers drop their Defense in the first hunt (LV-FIRST-FIGHT)", 'src/core/member.js', 'def: snap.def, level: snap.level }', 'def: 0, level: snap.level }', /^LV-FIRST-FIGHT/],
  ['the first friend to the exit ends the hunt for both (LV-OUTGROWN-TWO)', 'src/core/combat-sim.js', 'levelNow: lowest });', 'levelNow: endsAt === null ? null : charLevelFromXp(m.state.levelXp) });', /^LV-OUTGROWN-TWO: browser closed/],
  ['a party-only spell casts alone (LV-TANK)', 'src/core/hunt/abilities.js', "    if (solo && partyOnly(row, hero.role)) continue;\n", '', /^LV-TANK: a tank alone: browser closed/],
  ['an effect ends when its length says, never when it goes (LV-FX)', 'src/hunt-view/effect-ledger.js', "    if (was) was.to = ev.atMs;\n", '', /^LV-FX: the effects say otherwise/],
  ['an effect names no source (LV-FX)', 'src/hunt-view/effect-ledger.js', "{ k: 'signature', id: ids[0] } : null;", 'null : null;', /^LV-FX: Guarded does not name/],
  ['a Signature shows no wait (LV-FX)', 'src/hunt-view/effect-ledger.js', "  readClocks(book, units, at);\n", '', /^LV-FX: the item's own wait/],
  /* LV-HUD (lane/c-settle-flush): the HUD's ledger, each half planted away */
  ['the HUD ledger never counts the viewer\'s Level XP (LV-HUD)', 'src/hunt-view/hud-ledger.js', "lx: me && typeof me.levelGained === 'function' ? Math.floor(me.levelGained()) : last.lx", 'lx: last.lx', /^LV-HUD: the prediction between saves/],
  ['the HUD ledger counts no kill (LV-HUD)', 'src/hunt-view/hud-ledger.js', "      const row = ev.type === 'kill' && sim.units ? sim.units[ev.t] : null;", "      const row = null;", /^LV-HUD: the ledger counted no kill/],
  ['a party shell reaches nobody but its caster (LV-TANK)', 'src/core/hunt/abilities.js', "        if (!(a === u || dist2(a, u) <= row.radius * row.radius)) continue;\n", "        if (a !== u) continue;\n", /^LV-TANK: a tank beside a partner: browser closed: \d+ Shelters shelled/],
  ['the browser drops the bought hours (LV-ROUND)', 'src/hunt-view/live-engine.js', 'dmgPmOf: rb ? partyDmgFor(sides, (sd) => rb[String(sd.mi.key)]) : null,', 'dmgPmOf: null,', /^LV-ROUND: \d+ of \d+ commits/],
  ['the settle sets no party damage (LV-ROUND)', 'supabase/functions/hr-accrue/accrue-hunt.js', 'const dmgPmOf = partyDmgFor(sides, (sd) => sd.mi.roundBonus);', 'const dmgPmOf = null;', /^LV-ROUND: /],
  ['a round covers a party its buyer has left (LV-ROUND)', 'src/core/live-events.js', 'live.has(String(m.key)) ? pmAt(live.get(String(m.key)), atMs) : 1000', 'pmAt([...live.values()][0], atMs)', /^LV-ROUND: the hours/],
  ['the browser drops the live event windows (LV-EVENT)', 'src/hunt-view/live-engine.js', 'xpMultOf: lx ? xpMultFor(sides, (sd) => lx[String(sd.mi.key)]) : null,', 'xpMultOf: null,', /^LV-EVENT: \d+ of the server's/],
  ['a kill reads its dial with no time (LV-EVENT)', 'src/core/hunt/xp-share.js', 'const m = f ? f(hero, sc.atMs) : 1;', 'const m = f ? f(hero) : 1;', /^LV-EVENT: (\d+ xp event|the leader earned)/],
  ['the start point drops the windows (LV-EVENT)', 'supabase/functions/hr-accrue/hunt-settle.js', '...(members.some((m) => m.liveXp) ?', '...(false ?', /^LV-EVENT: \d+ of the server's/],
  /* LV-ROWS (re-aimed from LV-SCALE, lane/retire-tier-chain): a ground's own rows through the step's dial. The scaled hunt's kill-pay mutants left
     with it: no ground's own rows move a kill's XP or coin (a hall's keep the catalogue's, a formula ground's pay through its dial), and the
     swing's row is damage.mjs a-tier-is-the-monsters-stats'. The frozen peer's rows (hunt-settle.js frozenAt `rows`) are the catalogue on every
     ground but the Tower since the scaled rows left, so that mutant is equivalent here (proved escaped on LV-ROWS, 2026-11-26): the Tower's
     viewed peer is a named follow-up (HANDOFFS lane/retire-tier-chain) */
  ['a spawn reads the catalogue row (LV-ROWS)', 'src/core/hunt/pull-cycle.js', 'const row = (inst.monsters || MONSTERS)[s.monster];', 'const row = MONSTERS[s.monster];', /^LV-ROWS: \d+ monster/],
  ['the prediction never answers why a slot waits (LV-WAITS)', 'src/hunt-view/live-engine.js', 'return side ? slotTesterOf(st.world, st.where.grid, side.member, st.items, st.next) : null;', 'return null;', /^LV-WAITS: CONTROL: the prediction never read/],
  ['the tooltip forgets the monster\'s armor and the hero\'s stance (LV-CAST)', 'src/hunt-view/cast-view.js', '  return r.dmg + (r.absorbed || 0);', '  return 3 * r.dmg;', /^LV-CAST: a Sunder Armor landed outside/],
  ['the tooltip\'s blow lands on the real monster (LV-CAST)', 'src/hunt-view/cast-view.js', 'b = Object.assign(structuredClone(foe), { hp: 1e9, maxHp: 1e9 });', 'b = foe;', /^LV-CAST/],
  ['the tooltip\'s current value is a step off (LV-CAST)', 'src/hunt-view/cast-view.js', '  let [lo, hi] = range;', '  let [lo, hi] = [range[0], range[1] / 2];', /^LV-CAST: a slot's condition reads/],
  ['a boss with no target reads as ready to cast (LV-WAITS)', 'src/hunt-view/live-engine.js', ' || !(u.cast || isInt(u.target))) return null;', ') return null;', /^LV-WAITS: the boss bar reads/],
  ['asking why a slot waits moves the prediction (LV-WAITS)', 'src/hunt-view/live-engine.js', '    const t = testSlot(inst, u, h, slot, atMs);\n', '    const t = testSlot(inst, u, h, slot, atMs);\n    u.mana -= 1;\n', /^LV-WAITS: \d+ commit/],
  ['the engine shoots ammo under its skill (LV-SHOT-SKILL)', 'src/core/hunt/abilities.js', "function shotLocked(h, id) {\n", "function shotLocked(h, id) {\n  if (h) return false;\n", /^LV-SHOT-SKILL: browser closed/],
  ["the peer's Level stays out of its frozen row, so the browser predicts the low seat a full share (LV-U)", 'src/core/member.js', 'def: snap.def, level: snap.level }', 'def: snap.def }', /^LV-U: the prediction/],
  ['the browser reads one account for every hero, so its prediction pays no co-op bonus (LV-COOP)', 'src/hunt-view/live-engine.js', 'members: s.sides.map((x) => x.member),', "members: s.sides.map((x, i) => Object.assign(x.member, { key: 'a:' + i })),", /^LV-COOP: two accounts/],
  ['the co-op bonus is never paid (LV-COOP)', 'src/core/combat-sim.js', ' accountOf: accountHook(byUnit),', '', /^LV-COOP: a share/],
  ['the party factor is not paid (LV-CLASS)', 'src/core/hunt/xp-share.js', '(raw * party * multOf(sc, h))', '(raw * 1000 * multOf(sc, h))', /^LV-CLASS: mixed/],
  ["the browser's prediction fights on a ground it cannot name (LV-CLASS, viewed)", 'src/hunt-view/live-engine.js',
    '    const where = huntGroundOf(String(live.instance.hunt));\n',
    "    const real = huntGroundOf(String(live.instance.hunt));\n    const where = real && { grid: real.grid, ground: Object.assign({}, real.ground, { id: 'nowhere' }) };\n", /^LV-CLASS: mixed: (the prediction|\d+ of)/],
  /* (re-aimed, lane/c-brook-bear: the server's party pull is retired, so the plant gives the browser's prediction a bigger pack of its own:
     every pocket's first four rows as built, where the server spawns the room as built) */
  ["the browser's prediction draws a bigger pack than the server (LV-CLASS, viewed)", 'src/hunt-view/live-engine.js',
    '    const where = huntGroundOf(String(live.instance.hunt));\n',
    '    const real = huntGroundOf(String(live.instance.hunt));\n    const where = real && { grid: real.grid, ground: Object.assign({}, real.ground, { pockets: real.ground.pockets.map((p) => Object.assign({}, p, { spawns: (p.pack || p.spawns).slice(0, 4) })) }) };\n', /^LV-CLASS: pull: \d+ of/],
  /* ('a shield Melee and a Melee count as two classes (LV-CLASS)' RETIRED 2026-12-12 with the class table it planted into, Tyler's decision card:
     one kind of hunt, no class mix moves a party's pay.) */
  /* A real per-frame slowdown: every 100th frame step does 60 ms of work, in every play (LV-E budget). */
  ['a frame step stalls 60 ms every 100 frames (LV-E budget)', 'src/session/live-link.js', '  advance(clientNow) {\n',
    '  advance(clientNow) {\n    this.__n = (this.__n || 0) + 1;\n    if (this.__n % 100 === 0) { const t = performance.now(); while (performance.now() - t < 60); }\n', /^LV-E: a frame step took/],
  ['the yard\'s bow waits for arrows (LV-YARD)', 'src/core/hunt/damage.js', '      if (yard) return yard;\n', '', /^LV-YARD/],
  ['a bow with no arrows in the bag never fires (LV-FREE-SHOT)', NO_FREE_SHOT[0], NO_FREE_SHOT[1], NO_FREE_SHOT[2], /LV-FREE-SHOT: browser closed/],
  ['the no_fight end never fires (LV-NOFIGHT)', 'src/core/action-rules.js', '  no_fight: (hs, t) => Number.isInteger(hs.fightAtMs) && t - Math.max(hs.fightAtMs, Number(hs.huntFromMs) || 0) >= NO_FIGHT_END_MIN * 60000,', '  no_fight: () => false,', /^LV-NOFIGHT/],
  ['the no_kills end never fires (LV-NOKILLS)', 'src/core/action-rules.js', '  no_kills: (hs, t) => Number.isInteger(hs.killAtMs) && t - Math.max(hs.killAtMs, Number(hs.huntFromMs) || 0) >= NO_KILL_END_MIN * 60000,', '  no_kills: () => false,', /^LV-NOKILLS/],
  ['a fall back heals the pack at once (LV-WOUNDS)', 'src/core/hunt/pull-cycle.js', '  for (let p = 0; p < w.packs.length; p++) if (w.packs[p].aggro) resetPack(inst, p, sc, sc.atMs + DANGER.woundsMs);',
    '  for (let p = 0; p < w.packs.length; p++) if (w.packs[p].aggro) resetPack(inst, p, sc);', /^LV-WOUNDS: browser closed/],
  ['the no-kill clock does not survive a commit (LV-NOKILLS)', 'src/core/hunt/pull-cycle.js', "    ['density', 'int'], ['killAt', 'int']]),", "    ['density', 'int']]),", /^LV-NOKILLS/],
  ['drops rolled on the combat stream (LV-L)', 'src/core/combat-sim.js', "rng: createRng(seedOf(ctx, 'r', sw))", "rng: createRng(seedOf(ctx, 's', sw))", /^LV-L/],
  ['the prediction shows its own rare rolls (LV-RR)', 'src/hunt-view/live-engine.js', 'sim.events.filter(predicted)', 'sim.events', /^LV-RR/],
  ['the rare roll\'s rotation back in the reconcile key (LV-RR)', 'src/core/hunt/world-state.js', '(partySplit.SERVER_ONLY.world.includes(name) ? [i, kind] : null)', '(null)', /^LV-RR/],
  ['the reseed teleports (LV-R)', 'src/hunt-view/timeline.js', 'const dur = Math.max(easeMs || 250, Math.ceil(dist * EASE_MS_PER_TILE));', 'const dur = 1;', /^LV-R/],
  ['a restart before the next swing places units with no kind (LV-N, Andy 10-22)', 'src/hunt-view/live-engine.js', '      hp[u.id] = [u.kind, u.maxHp, u.hp];\n', '', /^LV-N/],
  ['every commit reads as a match (LV-R)', 'src/hunt-view/live-engine.js', "return h === hc.world_hash ? 'match' : 'diverged';", "return 'match';", /^LV-R/],
  ['a called boss crosses no lines (LV-CALL)', 'src/core/hunt/boss-phases.js', "sc.emit(makeEvent('boss_phase', sc.atMs, { u: t.id, phase: 'adds' }));", '', /^LV-CALL/],
  ['every pack down, the leader stands on the pocket it cleared (LV-DOWN, report #69)', 'src/core/hunt/pull-cycle.js',
    '    else awaitPack(inst, k, p);\n', '', /^LV-DOWN: closed/],
  ['a melee hero beside its target steps to another side every repath (LV-M)', 'src/core/hunt/roles.js',
    '  if (cheb(h, tgt) <= 1 && atRest(h) && !heroHolds(inst, h, h.x, h.y)) { clearGoal(h); return; }\n  if (h.aiMs > 0) return;\n  h.aiMs = AI_REPATH_MS.melee;\n  const beside = (list) => (x, y) => list.some((m) => cheb(m, { x, y }) <= 1 && (m.x !== x || m.y !== y) && standable(inst, h, m.pocket, x, y));',
    '  if (h.aiMs > 0) return;\n  h.aiMs = AI_REPATH_MS.melee;\n  const beside = (list) => (x, y) => list.some((m) => cheb(m, { x, y }) <= 1 && (m.x !== x || m.y !== y) && standable(inst, h, m.pocket, x, y)) && (x !== h.x || y !== h.y);', /^LV-M/],
  ['a non-holder steals from the holder (LV-T, live v0.2.24)', 'src/core/hunt/targeting.js', ' && (holds || onNonTank(m)));', ');', /^LV-T/],
  ['the holder never rotates (LV-T)', 'src/core/hunt/targeting.js', 'return tanks[runs % tanks.length];', 'return tanks[0];', /^LV-T/],
  ['a peer row carries its full setup (LV-P)', 'supabase/functions/hr-accrue/hunt-settle.js', '      if (!own) return', '      if (false) return', /^LV-P/],
  ['a Level reads as a changed setup (LV-LEVEL)', 'src/hunt-view/live-setup.js', '  heroAtLevel(h, level);', '', /^LV-LEVEL: \d+ of/],
  ["a Level's Talents read as a changed setup (LV-LEVEL)", 'src/hunt-view/live-setup.js', 'h.roads = standingBuild(h.roads, level);', 'h.roads = h.roads;', /^LV-LEVEL: \d+ of/],
  ['a Level from outside the hunt is not seen (LV-LEVEL)', 'src/hunt-view/live-setup.js', 'levelOf(String(m.key)) >= level', 'true', /^LV-LEVEL: a Level from/],
  ["the player's other heroes come frozen (LV-OWN)", 'supabase/functions/hr-accrue/hunt-settle.js', '      if (!own) return', '      if (!self) return', /^LV-OWN: \d+ of/],
  ["a friend's hero in the viewer's other slot comes whole (LV-OWN)", 'supabase/functions/hr-accrue/hunt-settle.js', 'const own = String(m.user) === String(user),', 'const own = String(m.user) === String(user) || Number(m.slot) > 0,', /^LV-OWN: the rows/],
  ['the look-ahead is its own number at the edge (LV-H)', 'supabase/functions/hr-accrue/hunt-settle.js', 'export const LIVE_SEEDS = HUNT_TUNING.liveSeeds;', 'export const LIVE_SEEDS = 64;', /^LV-H/],
  /* (two doors hold "kiters never kite outside the area": the kite's tiles, all inside it, and the walk's leash; since lane/engine-movement
     the kite walks a short clear way to a tile inside, so the leash alone no longer moves this hunt (hunt-core/leash.mjs proves each door,
     only-the-holder-is-leashed-in-a-fight and kite-stays-in-area) and the both-paths arm reads them falling together: 108 resets in 120 s) */
  ['the holder walks out of its pack area (LV-KITE)', 'src/core/hunt/leash.js', 'return held < 0 || inArea(inst, held, x, y);', 'return true;', /^LV-KITE: browser closed/,
    [['src/core/hunt/movement.js', '    && inArea(inst, pocket, x, y) && !(claims ? claimed(claims, x, y) : taken(inst, hero, x, y));', '    && !(claims ? claimed(claims, x, y) : taken(inst, hero, x, y));']]],
  ['a walled pull stays on short ground (LV-RING, Andy #64)', 'src/core/hunt/pull-cycle.js', '    if (walled && !arrived && roomierEdge(inst, k, p, Math.round(c.x), Math.round(c.y))) return;\n', '', /^LV-RING: browser closed/],
  ['the tank plants wherever the pull leaves him (LV-OPEN, Tyler + Andy 10-25)', 'src/core/hunt/roles.js', '  if (plantOpen(inst, h, onMe, near, zone)) return;\n', '', /^LV-OPEN: browser closed/],
  ["the browser's pack area is not the server's (LV-OPEN, viewed)", 'src/hunt-view/live-engine.js',
    '    const where = huntGroundOf(String(live.instance.hunt));\n',
    '    const real = huntGroundOf(String(live.instance.hunt));\n    const where = real && { grid: real.grid, ground: Object.assign({}, real.ground, { leashMargin: 0 }) };\n', /^LV-OPEN: viewed/],
  ['a second tank holds where it stands (LV-T)', 'src/core/hunt/roles.js', "  if (!onMe.length) { h.spot = null; closeIn(inst, h, unitById(inst, h.target) || nearestTo(mons, h)); return; }\n", '', /^LV-T/],
  ['a pack opens with every cast at once (LV-STAGGER)', 'src/core/hunt/monster-spells.js', '    if (!u.spellCds) u.spellCds = firstCasts(sc, list, mrow);', '    if (!u.spellCds) u.spellCds = {};', /^LV-STAGGER: browser closed: \d+ casters/],
  ['every caster waits the same, the wait is not drawn (LV-STAGGER)', 'src/core/hunt/monster-spells.js', 'const wait = steps > 0 ? sc.rng.int(0, steps) * sc.dtMs : 0;', 'const wait = steps > 0 ? Math.floor(steps / 2) * sc.dtMs : 0;', /^LV-STAGGER: browser closed: \d+ casters/],
  ['a frozen peer row drops the levels its abilities read (LV-AREA)', 'src/core/member.js', '  for (const k of engineSkillsOf(m.hero.slots)) lv[k] = levelOf(m.state.skills, k);\n', '', /^LV-AREA: at its unlock: viewed/],
  ["Sweeping Blow a sword alone's again (LV-AREA)", 'src/data/abilities.js', "disciplines: ['club'], lane: 'offense', cdMs: 8000, mana: 8, target: 'ring', maxHits: 8, hitPm: 600", "disciplines: ['sword'], lane: 'offense', cdMs: 8000, mana: 8, unlock: 10, target: 'ring', maxHits: 8, hitPm: 600", /^LV-AREA: a club at Melee \d+: browser closed/],
  ["Sweeping Blow the tank's too (LV-AREA)", 'src/data/abilities.js', "disciplines: ['club'], lane: 'offense', cdMs: 8000, mana: 8, target: 'ring', maxHits: 8, hitPm: 600", "disciplines: ['shield', 'club'], lane: 'offense', cdMs: 8000, mana: 8, unlock: 10, target: 'ring', maxHits: 8, hitPm: 600", /^LV-AREA: a sword and shield: browser closed/],
  ['an ability casts under its unlock (LV-AREA)', 'src/core/hunt/abilities.js', "    if (row.unlock && h.skills && skillLevel(h, row) < row.unlock) return { why: 'level' };\n", '', /^LV-AREA: under its unlock: browser closed/],
  ['a frozen peer row drops its kind first (LV-KINDS)', 'src/core/member.js', '    shield: m.shield === true, hero: m.hero, session, lv, shots };',
    '    shield: m.shield === true, hero: Object.assign({}, m.hero, { settings: m.hero.settings && Object.assign({}, m.hero.settings, { tkind: undefined }) }), session, lv, shots };', /^LV-KINDS: viewed/],
  ['a shooter shoots only from beside its target (LV-KINDS)', 'src/core/hunt/shooters.js', '  return r ? inShot(inst, m.x, m.y, t, r) : cheb(m, t) <= 1;', '  return cheb(m, t) <= 1;', /^LV-KINDS: browser closed: the wasp/],
  ['a mender never mends (LV-KINDS)', 'src/core/hunt/monster-spells.js', '  if (mends(sp)) return mendable(inst, u, sp);\n', '  if (mends(sp)) return null;\n', /^LV-KINDS: browser closed: \d+ mends/],
  ['a frozen peer row drops its resistance (LV-SPELL)', 'src/core/worn-effects.js', 'WORN_EFFECTS.map((r) => [r.name, snap', "WORN_EFFECTS.filter((r) => r.name !== 'resistPm').map((r) => [r.name, snap", /^LV-SPELL: four: viewed/],
  ['a group strike lands only on its target (LV-SPELL)', 'src/core/hunt/shapes.js', "    case 'group': return true;", "    case 'group': return d === 0;", /^LV-SPELL: four: browser closed/],
  ['gear never sums its resistance (LV-SPELL)', 'src/core/combat.js', '  if (resist) Object.assign(s, { resistPm: resist });\n', '', /^LV-SPELL: four: the frost-resisting tank/],
  ['the swing runs on after a hero dies (LV-Q, live v0.2.23)', 'src/core/hunt/world-step.js', '    if (heroes.some((u) => !u.alive)) break;\n', '', /^LV-Q/],
  ['an ended instance keeps the prediction swinging (LV-E)', 'src/hunt-view/live-engine.js', 'if (!(sim.nextSwingAtMs > at)) {', 'if (false) {', /^LV-E/],
  ['a fresh world counts from 0, not the instance swing (LV-W)', 'src/hunt-view/live-engine.js', '      worldSwing: s.worldSwing },', '      worldSwing: 0 },', /^LV-W/],
  ['the settle refuses a stored world of another shape (LV-O)', 'supabase/functions/hr-accrue/accrue-hunt.js',
    "import { encodeText, decodeStored as decodeWorldRow } from '../../../src/core/hunt/world-state.js';",
    "import { encodeText, decode as decodeWorldRow } from '../../../src/core/hunt/world-state.js';", /^LV-O/],
  ['the browser refuses a stored world of another shape (LV-O)', 'src/hunt-view/live-engine.js',
    'decodeStored as decodeWorldRow }', 'decode as decodeWorldRow }', /^LV-O/],
  ['a member keeps the unit id of a world that is gone (LV-O)', 'src/core/combat-sim.js',
    '  if (!world) for (const m of members) m.unitId = null;\n', '', /^LV-O/],
  ['members run in another order than the server (LV-D)', 'src/hunt-view/live-engine.js', '.slice().sort((a, b) => (a.key < b.key ? -1 : 1))', '.slice().reverse()', /^LV-D/],
  ['a setup change is not written onto a standing hero (LV-S)', 'src/core/combat-sim.js', 'u.stance = s.stance;', 'void 0;', /^LV-S/],
  ['the party defaults read every member the read handed in, not the party standing (KNOWN-F1, LV-ROSTER)', 'src/core/combat-sim.js',
    '    const roles = rolesOf(inWorld(members)), round = roundPmAt(ctx, members, atMs);', '    const roles = rolesOf(members), round = roundPmAt(ctx, members, atMs);', /^LV-ROSTER/],
  ['every start point reads as the setup already run (LV-S)', 'src/hunt-view/live-engine.js', '&& sameHeroes(st.members,', '&& true || sameHeroes(st.members,', /^LV-S/],
  ['an empty own slot buys its store partner instead of falling to slot 2 (LV-$)', 'src/core/action-rules.js',
    "  if (c && c.source === 'own') return leftOf(hs, want) > 0 ? { id: want, source: 'own', price: 0 } : { why: 'none' };",
    "  if (c && c.source === 'own' && !(leftOf(hs, want) > 0) && shopShotFor(hs, want)) return { id: shopShotFor(hs, want).id, source: 'store', price: shopShotFor(hs, want).price };\n  if (c && c.source === 'own') return leftOf(hs, want) > 0 ? { id: want, source: 'own', price: 0 } : { why: 'none' };", /^LV-\$/],
  ['a bow shoots the whetstone an attack slot names (LV-RANGER, Andy 10-23)', 'src/core/hunt/damage.js',
    '    if (!shootsItem(u.role, itemRow(h, id), h.arm)) return null;\n', '', /^LV-RANGER/, [['src/core/hunt/conditions.js', 'SHOOTERS.some((r) => shootsItem(r, ITEMS[id]))', "!!ITEMS[id] && ITEMS[id].reqSkill !== 'magic'"]]],
  ['a shot ability reads only the worn ammo (LV-RANGER, Andy 10-23)', 'src/core/hunt/abilities.js',
    "    const id = slot.action.id === 'loaded' ? h.ammo : slot.action.id;", '    const id = h.ammo;', /^LV-RANGER/],
  ['the browser keeps every combat seed since the hunt began (LV-G)', 'src/hunt-view/live-engine.js',
    'const keepFrom = Math.max(Math.min(st.seeds.from, from), st.world ? st.world.swing : st.worldSwing);', 'const keepFrom = Math.min(st.seeds.from, from);', /^LV-G/],
  ['corpses are never cleared from the stored world (LV-G)', 'src/core/hunt/pull-cycle.js', 'if (u.deadMs >= HUNT_TUNING.corpseMs) gone = true;', 'if (false) gone = true;', /^LV-G/],
  ['the browser drops the leader flag of a peer (LV-K)', 'src/core/member.js', '    hero: f.hero || {},', '    hero: Object.assign({}, f.hero, { lead: false }),', /^LV-K/],
  ["a spawn ignores the step's health (LV-ROWS)", 'src/core/hunt/pull-cycle.js', 'const hp = Math.max(1, atTier(row, inst.tier).hp || 1);', 'const hp = Math.max(1, row.hp || 1);', /^LV-ROWS: \d+ monster/],
  ["a peer's frozen numbers drop its steady cut (LV-STEADY)", 'src/core/worn-effects.js', 'WORN_EFFECTS.map((r) => [r.name, snap', "WORN_EFFECTS.filter((r) => r.name !== 'armorPm').map((r) => [r.name, snap", /^LV-STEADY/],
  ['the settle never puts the steady cut on the hero (LV-STEADY)', 'src/core/worn-effects.js', 'for (const r of ON_UNIT) u[r.name]', "for (const r of ON_UNIT) if (r.name !== 'armorPm') u[r.name]", /^LV-STEADY/],
  ["a peer's frozen numbers drop its armour (LV-A)", 'src/core/worn-effects.js', 'WORN_EFFECTS.map((r) => [r.name, snap', "WORN_EFFECTS.filter((r) => r.name !== 'armour').map((r) => [r.name, snap", /^LV-A/],
  ['the settle never puts the armour on the hero (LV-A)', 'src/core/worn-effects.js', 'for (const r of ON_UNIT) u[r.name]', "for (const r of ON_UNIT) if (r.name !== 'armour') u[r.name]", /^LV-A/],
  ['the pull leader is back to role order (LV-PULL, bug #61)', 'src/core/hunt/pull-cycle.js', '  return holderTank(inst).id;\n', '  return byRole;\n', /^LV-PULL/],
  /* a peer's Level or skill gained mid-hunt (LV-PULL viewed, lane/d-flat-party-xp): the commit names the peers' keys, the browser judges them */
  ['the commit names no peer keys (LV-PULL)', 'supabase/functions/hr-accrue/hunt-settle.js',
    'seeds: liveSeeds(inst, out.worldSwingTo, swingsPast(out.settledTo, nowMs)), ...(peers ? { peers } : {}) };', 'seeds: liveSeeds(inst, out.worldSwingTo, swingsPast(out.settledTo, nowMs)) };', /^LV-PULL: .*viewed/],
  ["the browser never judges a commit's peer keys (LV-PULL)", 'src/hunt-view/live-engine.js',
    'Object.hasOwn(st.peers, k) && st.peers[k] !== v);', 'false);', /^LV-PULL: .*viewed/],
  ["a peer's key is its setup alone (LV-PULL)", 'src/core/member.js',
    'FROZEN_KEYS.filter((k) => !FROZEN_STATE_KEYS.includes(k))', "['hero']", /^LV-PULL: .*viewed/],
  ["a peer's key holds its HP: a restart every commit (LV-PULL)", 'src/core/member.js',
    "const FROZEN_STATE_KEYS = Object.freeze(['hp', 'session']);", "const FROZEN_STATE_KEYS = Object.freeze(['session']);", /^LV-PULL: .*restarted for them/],
  ['the "One tank holds" pick does not pull (LV-PULL)', 'src/core/hunt/pull-cycle.js', '  if (pick) return pick.id;\n', '  if (pick) return pickLeader(inst.world.units);\n', /^LV-PULL/],
  ['a world opened with a pick is pulled by role order its first lap (LV-PULL)', 'src/core/combat-sim.js',
    'world.hold = world.holdNext; world.leader = pullLeader({ world }); fresh = false;', 'world.hold = world.holdNext; fresh = false;', /^LV-PULL/],
  ["the settle never reads the leader's hold pick (LV-HOLD)", 'src/core/combat-sim.js',
    'world.holdNext = holdPick(members.filter((m) => !m.left && m.unitId !== null));', 'world.holdNext = null;', /^LV-HOLD/],
  ['a fresh world waits a lap for the pick (LV-HOLD)', 'src/core/combat-sim.js', '      if (fresh) { world.hold = world.holdNext; world.leader = pullLeader({ world }); fresh = false; }\n', '', /^LV-HOLD/],
  ['a change to the pick takes force mid-lap (LV-HOLD)', 'src/core/combat-sim.js',
    '      if (fresh) { world.hold = world.holdNext; world.leader = pullLeader({ world }); fresh = false; }', '      world.hold = world.holdNext; world.leader = pullLeader({ world }); fresh = false;', /^LV-HOLD/],
  ['the assembled hero loses the hold pick (LV-HOLD)', 'src/core/member.js', '        hold: Number.isInteger(h.hold) ? h.hold : null,\n', '', /^LV-HOLD/],
  ['the browser drops the hold pick of a peer (LV-HOLD)', 'src/core/member.js', '    hero: f.hero || {},', '    hero: Object.assign({}, f.hero, { hold: null }),', /^LV-HOLD/],
  ['the settle drops hr_hunt_instance_read hold_seat (LV-HOLD)', 'supabase/functions/hr-accrue/hunt-settle.js', 'lead: m._leads, hold: m._hold });', 'lead: m._leads });', /^LV-HOLD/],
  ["Follow reads only the leader's last blow (LV-TGT, Andy a08)", 'src/core/hunt/targeting.js',
    "return on && on.alive && isEnemy(u, on) ? on.id : isPlaced(u) ? null : inst.world.leaderLast;", 'return inst.world.leaderLast;', /^LV-TGT: closed: "Follow"/],
  ['a melee follower keeps the monster it fights (LV-TGT, Andy a08)', 'src/core/hunt/targeting.js',
    "const STEADY_MODES = Object.freeze(['strongest', 'follow']);", 'const STEADY_MODES = Object.freeze([]);', /^LV-TGT: closed: "Follow"/],
  ['"Strongest" ranks nothing (LV-TGT)', 'src/core/hunt/targeting.js', '  strongest: () => (a, b) => b.maxHp - a.maxHp,', '  strongest: () => () => 0,', /^LV-TGT: closed: "Strongest"/],
  /* Andy #64/#65 (live v0.2.45, match 0): a peer the browser draws carries every input the engine reads, as a number. */
  ['a peer is frozen without its skill levels: its spells cast at level 1 (LV-4P)', 'src/core/member.js', '  for (const k of engineSkillsOf(m.hero.slots)) lv[k] = levelOf(m.state.skills, k);\n', '', /^LV-4P: viewing/],
  ['a frozen peer swings every shot on its worn rolls (LV-4P)', 'src/core/member.js', '    shotRolls: (m, ammo, sharePm, kind) => {', '    wornOnly: (m, ammo, sharePm, kind) => {', /^LV-4P: viewing/],
  ['a frozen peer\'s store shot hits as a carried one (LV-4P)', 'src/core/member.js', '      for (const pm of [1000, STORE_SHOT_PM]) {', '      for (const pm of [1000]) {', /^LV-4P: viewing/],
  /* lane/viewed-caster-desync: on the Danger scale the start point priced a peer's frozen rolls against the catalogue, not the swings' formula rows */
  ['the start point prices a peer against the catalogue on the scale (LV-4S)', 'supabase/functions/hr-accrue/hunt-settle.js',
    ': fightRows(ground, members);', ': null;', /^LV-4S: viewing hero [0-3]: \d+ of/],
  ['a unit spawned in a catch-up\'s last swing has no kind (LV-N, Andy #65)', 'src/hunt-view/live-engine.js',
    'for (const s of track) { alive.add(s.u); if (!units[s.u] && !killed.has(s.u) && hp[s.u]) units[s.u] = rowAt(s.u); }', 'for (const s of track) alive.add(s.u);', /^LV-N: a restart played on/],
];

async function mutate() {
  let escaped = 0;
  /* `--only <text>`: just the mutants whose name holds <text> (a lane proves its own rule without the whole sweep) */
  const at = process.argv.indexOf('--only');
  const picked = at > 0 ? MUTANTS.filter(([name]) => name.includes(String(process.argv[at + 1] || ''))) : MUTANTS;
  /* --shard=K/N (lane/ci-speed, 2026-11-18: --mutate took 31 of artisan-selftest's 40 min on the full sweep 44144849725): every
     Nth mutant from the Kth, as tests/client-boot.mjs does. A malformed shard is the harness's fault: exit 2 before any copy. */
  const sh = process.argv.find((x) => x.startsWith('--shard'));
  const m = sh && /^--shard=(\d+)\/(\d+)$/.exec(sh);
  if (sh && (!m || +m[1] < 1 || +m[1] > +m[2])) { console.error(`  HARNESS: bad ${sh} (want --shard=K/N, 1 <= K <= N)`); process.exit(2); }
  const list = m ? picked.filter((_, i) => i % +m[2] === +m[1] - 1) : picked;
  if (m) console.log(`  shard ${m[1]}/${m[2]}: ${list.length} of ${picked.length} mutants`);
  /* `more`: further [file, from, to] edits one mutant plants with its first (a rule two doors hold). */
  for (const [name, file, from, to, arm, more] of list) {
    const base = practiceTree();
    try {
      for (const [fl, a, b] of [[file, from, to]].concat(more || [])) {
        const f = join(base, fl);
        const src = readFileSync(f, 'utf8');
        if (src.split(a).length !== 2) { console.error(`harness: anchor for "${name}" not found once`); process.exit(2); }
        writeFileSync(f, src.replace(a, b));
      }
      let fails, st = null, ships = null, rings = null;
      try {
        const M = await load(base);
        /* (the stall copy, of this mutant's tree, only for an arm LV-NOKILLS judges: every other arm never reads it) */
        if (arm.test('LV-NOKILLS')) { st = await stallOf(base); M.STALL = st.M; }
        if (arm.test('LV-NOFIGHT')) { st = await copyOf(base, ...NO_FREE_SHOT); M.BARE = st.M; }
        if (arm.test('LV-FIRST-FIGHT')) { ships = practiceTree(true, base); M.SHIPS = await load(ships); }
        if (arm.test('LV-RING: browser closed')) { rings = await ringsOf(base); M.RINGS = rings.M; }
        fails = rules(M);
      } catch (e) { fails = ['threw: ' + e.message]; } finally { if (st) st.done(); if (rings) rings.done(); if (ships) rmSync(ships, { recursive: true, force: true }); }
      const hit = fails.some((x) => arm.test(x));
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${name}${hit ? '' : ' (' + fails.join(' | ').slice(0, 160) + ')'}`);
      if (!hit) escaped++;
    } finally { rmSync(base, { recursive: true, force: true }); }
  }
  console.log(escaped ? `hunt-live --mutate: ${escaped} ESCAPED` : `hunt-live --mutate: ${list.length}/${list.length} caught`);
  process.exit(escaped ? 1 : 0);
}

/* THE STALL AS IT PLAYED BEFORE NK-1 (LV-NOKILLS): a copy of `base` (src and the edge) whose fall back heals the pack at once
   (src/data/danger.js DANGER.woundsMs planted to 0, leash.js resetPack's reset as it was). Answers { M, done }. */
const stallOf = (base) => copyOf(base, 'src/data/danger.js', '  woundsMs: 60000,', '  woundsMs: 0,');
/* A copy of `base` (src and the edge) with one edit, loaded: { M, done }. */
async function copyOf(base, file, anchor, to) {
  const b = mkdtempSync(join(tmpdir(), 'hr-live-stall-'));
  cpSync(join(base, 'src'), join(b, 'src'), { recursive: true });
  cpSync(join(base, 'supabase', 'functions'), join(b, 'supabase', 'functions'), { recursive: true });
  const f = join(b, file);
  const src = readFileSync(f, 'utf8');
  if (src.split(anchor).length !== 2) { rmSync(b, { recursive: true, force: true }); throw new Error('HARNESS: ' + file + ' does not hold ' + JSON.stringify(anchor) + ' once'); }
  writeFileSync(f, src.replace(anchor, to));
  return { M: await load(b), done: () => rmSync(b, { recursive: true, force: true }) };
}

/* THE WARRENS' PACKS IN THE RING THEY STOOD IN (LV-RING): a copy of `base` without the Warrens' row of src/data/grounds/dens.js. Answers { M, done }. */
async function ringsOf(base) {
  const b = practiceTree(true, base), f = join(b, 'src/data/grounds/dens.js');
  cpSync(join(base, 'src/data/hunt-grounds.js'), join(b, 'src/data/hunt-grounds.js'));
  const src = readFileSync(f, 'utf8'), row = /^  coppercap_warrens: '[^']+',\n/m;
  if (!row.test(src)) { rmSync(b, { recursive: true, force: true }); throw new Error('HARNESS: dens.js has no Coppercap Warrens row'); }
  writeFileSync(f, src.replace(row, ''));
  return { M: await load(b), done: () => rmSync(b, { recursive: true, force: true }) };
}

/* For tests/hunt-scene-live.mjs: the same members, server and start point; for tests/hunt-core/mend-cap.mjs (its viewed half): the run. */
export const HARNESS = Object.freeze({ T0, load, memberOf, server, deadlyRows, rowsOf, run, practiceTree });

async function main() {
  if (process.argv.includes('--mutate')) return mutate();
  const base = practiceTree(), M = await load(base);
  const st = await stallOf(base);
  M.STALL = st.M;
  const bare = await copyOf(base, ...NO_FREE_SHOT);
  M.BARE = bare.M;
  const rings = await ringsOf(base);
  M.RINGS = rings.M;
  const ships = practiceTree(true, base);
  M.SHIPS = await load(ships);
  let fails;
  try { fails = rules(M); } finally { st.done(); bare.done(); rings.done(); rmSync(ships, { recursive: true, force: true }); rmSync(base, { recursive: true, force: true }); }
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? `hunt-live: ${fails.length} rule(s) RED` : 'hunt-live: the browser\'s swings are the server\'s, loot is not foreseeable, a divergence eases back');
  process.exit(fails.length ? 1 : 0);
}
if (isMain(import.meta.url)) main().catch((e) => { console.error(e); process.exit(2); });
