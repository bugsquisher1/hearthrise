// ════════════════════════════════════════════════════════════════════════
// src/data/clan-boss.js — THE CLAN BOSS: ONE HEALTH BAR A WHOLE CLAN EMPTIES, EACH MEMBER'S PARTY IN ITS OWN ROOM (owner 2026-12-24).
//
// The Rat King comes out of the Great Drain once a week when a clan's leader or officer calls him. Each member sends its own party when it suits
// them; the hunt runs with the game closed. Every countered attack counts for the whole clan, and an attack countered often enough is BROKEN:
// no party of that clan meets it again this week. When he falls, the pieces he leaves are claimed, and two who want one roll for it.
// The server alone writes a point, a Broken attack, a roll or a piece (supabase/migrations/2785-clan-boss.sql, tests/clan-boss-db.mjs holds
// its rule row equal to this one).
//
// HIS ROOM is an event room on the Danger scale as the world boss's is (src/data/world-boss.js joins it to WORLD_BOSS_GROUNDS; danger.js
// EVENT_GROUNDS), so a party finds its own step at any Level, and a fall is worth points by the same rule.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const freeze = Object.freeze;
const rows = (...list) => freeze(list.map(([monster, x, y]) => freeze({ monster, x, y })));

export const CLAN_BOSS = freeze({
  switch: 'clan_boss', hunt: 'great_drain', monster: 'rat_king_clan', mode: 'clan_boss', of: 'rat_king',
  minLevel: 10,
  /* how long he stays, and how long before he goes no new member may join the fight (it would add health they can't help remove). Once he has fallen his room stays
     open to the last hour and anyone may still join: the time earns caches and a claim, and the Spoils are laid at the end, so who plays late misses nothing */
  hours: 72, joinCloseHours: 24,
  /* a party hour is 1,050 points: what a four with nothing set for him makes (1,065 and 1,050 measured, tank or bow, Levels 12, 40 and 80, once combat skills counted for more).
     With each Counter set for its sign it makes 1,600 to 1,800 (tools/balance-program/clan-boss.mjs) */
  pointsPartyHour: 1050, fallPoints: 22,
  /* his health grows by this many party hours for each member's full party as it first joins */
  hoursEach: 3, partyFull: 4,
  /* ...and by what a smaller party can remove, not by its number of heroes: a party of one, two, three and four, in thousandths of a hero (a full party is 4,000).
     Measured at Levels 12, 40 and 80, with and without a Counter set (tools/balance-program/clan-boss.mjs): a hero alone makes 80 to 200 points an hour, two
     220 to 720, three 700 to 1,165, four 915 to 1,640. Simulated clans of 4 and 10 whose members play 1 to 4 hours, half with Counters set, win 58 and 63%
     with full parties, 53 and 60% with one hero each, 54 and 60% mixed; at 2 to 8 hours nearly always, whatever they bring */
  partyWeight: freeze([400, 1300, 2700, 4000]),
  /* ...and builds up over that member's first so many minutes of fighting, so a party that enters and leaves adds next to nothing */
  weighMinutes: 60,
  /* ...and never under the clan that called him: this much, in thousandths of a hero, for each member beside the caller with a hero of his Level that hunted in the
     last week. So the first party of the week can't empty him before the rest have come; one full party still can, inside its eight hours, for a clan of eleven */
  rosterEach: 1000,
  /* the most one member may fight; the time that earns a claim on the Spoils, and one sealed cache each time it passes again (with claimFalls more falls) */
  capHours: 8, rewardHours: 2,
  /* a claim also needs this many falls of him by the member's own party, before the clan's fall or after it: a hero alone makes about 12 in the two hours */
  claimFalls: 6,
  /* the times each attack must be countered to be Broken, for each full party in the fight: a little over an hour each if every party counters it */
  breakEach: freeze({ drain_ambush: 150, sewer_fever: 150, crushing_lash: 250 }),
  /* THE SPOILS: `of` pieces for every `per` full parties among the members who earned a claim, rounded down (a member alone takes caches), on the table claimHours.
     A member's first hero counts heroFirst and each further one heroNext: every hero counts the same, so six heroes among the claimers are a piece, however they are split.
     Simulated clans of 4 whose members play 2 to 8 hours leave 2.0 pieces with full parties and 1.2 mixed, clans of 10 leave 6.0, 3.8, and 1.0 with one hero each. A hero
     counts for the Health it put in before he fell; one that came later counts once the clan's points after the fall reach that Health */
  spoils: freeze({ of: 2, per: 3, heroFirst: 1, heroNext: 1, claimHours: 24 }),
  /* a roll is 1 to rollMax; each lost one adds luckEach to the next, until a win */
  rollMax: 100, luckEach: 20,
  /* the pieces are Very Rare, two Traits each (a weapon or shield: one). One in this many is a Signature instead, off a ground open to that fighter */
  signatureOneIn: 4,
});

/* THE ROOM: the Rat King's own hall on the Sewer's map, until the Great Drain has its art. */
export const CLAN_BOSS_GROUNDS = freeze({
  [CLAN_BOSS.hunt]: freeze({
    id: CLAN_BOSS.hunt, hunt: CLAN_BOSS.hunt, map: 'millrace_sewer', worldBoss: true, mode: CLAN_BOSS.mode,
    start: freeze([freeze([51, 23]), freeze([51, 22]), freeze([51, 24]), freeze([50, 23])]),
    pockets: freeze([freeze({ room: freeze([51, 17, 57, 29]), spawns: rows([CLAN_BOSS.monster, 55, 23]),
      adds: rows(['drain_rat_clan', 56, 18], ['drain_rat_clan', 56, 28]) })]),
    route: freeze([0]), respawnMs: 15000, pullDist: 1.5, groupFit: 'both',
  }),
});
export const CLAN_BOSS_HUNTS = freeze([freeze({
  id: CLAN_BOSS.hunt, region: 'greenhaven', name: 'The Great Drain', theme: 'Clan Boss',
  worldBoss: true, band: freeze([CLAN_BOSS.minLevel, 200]), spawns: freeze([freeze({ monster: CLAN_BOSS.monster, w: 1 })]),
  family: 'Vermin', art: 'rat_king', travelS: 0, pull: 1, respawnMs: 15000 })]);

/* HIS ROWS (monsters.js folds them in), on the formula as the world boss's are. He drops coin, about half what a
   normal hunt pays an hour (tools/balance-program/clan-boss.mjs), and no items: the caches and the Spoils are the rest.
   `worldBoss` keeps them out of the Bestiary; his rats pay nothing. His attacks: src/data/foe-attacks.js CALL_ATTACKS. */
const quiet = freeze({ formation: true, worldBoss: true, gp: freeze([0, 0]), drops: freeze([]) });
export const CLAN_BOSS_MONSTERS = freeze({
  rat_king_clan: freeze({ name: 'Rat King', icon: '👑', tier: 3, level: 41, cls: 'vermin', family: 'Vermin', ...quiet, boss: true, role: 'brute',
    elements: freeze({ ember: 25, frost: -15, poison: 50 }),
    gp: freeze([90, 110]), hp: 6000, atk: 60, aim: 60, evasion: 30, def: 10, xp: 1000, speed: 2800,
    phases: freeze({ addsPm: 500, enragePm: 250, enrageAtkPm: 1400, guardPm: 1000 }) }),
  drain_rat_clan: freeze({ name: 'Drain Rat', icon: '🐀', tier: 2, level: 41, cls: 'vermin', family: 'Vermin', ...quiet, add: true, role: 'stalker',
    hp: 260, atk: 24, aim: 60, evasion: 24, def: 5, xp: 0, speed: 3400 }),
});
