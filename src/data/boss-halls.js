// ════════════════════════════════════════════════════════════════════════
// src/data/boss-halls.js — A KEYED HALL: A BOSS ROOM OPENED WITH A KEY THAT DROPS ON ITS GROUND, AND IT PAYS (the Krell's Hold design's
// engine piece 5, PRIORITY_BOARD "2026-11-10 Krell's Hold" §3; lane/b-barrow-boss-room).
//
// A hero alone, or a party's leader, spends one Hall Key on the hall's ground page and fights the hall's boss in one room. The key is the
// door: the server takes it on entry, journalled, win or lose (supabase/migrations/2027-04-20-boss-hall.sql hr_boss_hall_enter). The fight
// is a called room's (src/core/hunt/boss-room.js): one fight, a limit, his kill ends it, a death ends it for everyone, nothing resets.
// UNLIKE A CALLED ROOM, A HALL PAYS: its boss and his adds are paying rows, so a kill gives Level XP, coin and drops like any ground. The
// called room's money line (src/data/boss-calls.js: a called row pays nothing; tests/boss-call.mjs) is untouched: a hall row is never
// `called`, and a called row never stands in a hall.
//
// THE ROW: `id` the ground whose page carries the press and whose key opens it (the key item's `opens`), and where the party stands after;
// `hunt` the hall's hunt and ground, `<id>_hall` (hunts.js HALL_HUNTS, hunt-grounds.js HALL_GROUNDS, whose ONE spawn is the boss); `key` the
// item spent; `boss` / `Boss` how a sentence names him. Postgres reads it as hr_boss_halls (tools/gen-hunt-sessions.mjs hallRows).
// `formula` (true, or absent): THE HALL'S SWITCH, its bosses on the stat formula at their kind (src/core/hunt/hall-formula.js; lane/hall-formula).
// A NAMED ADD (piece 6): an `adds` row whose monster row is `boss` and `add` both (Captain Hask standing up for Lord Krell): a boss with his
// own kit, his spells and his own enrage line, who never brings a wave of his own or hides behind one (no addsPm, no guardPm), and who
// shields the hall's boss while he stands like any add (core/hunt/boss-guard.js guardPmOf).
// A SPELL THAT SPEEDS UP UNDER HIS LINE (piece 7): the boss row's `phases.hasten` { spell, cdPm } (core/hunt/boss-phases.js spellCdOf):
// at his enrage line that spell's wait is cdPm/1000 of its row's, so the Hall Fire flares twice as often at a quarter (cdPm 500).
//
// THE ROWS ARE A GROUND PACK'S `hall` (src/data/grounds/shape.js), folded here and into HALL_HUNTS, HALL_GROUNDS and MONSTERS: Krell's Hall
// (src/data/grounds/krells_hold) is the first. A STAGED PACK'S HALL IS SERVED NOWHERE: its room's hunt is `staged` (hunts.js), so the server
// catalogue leaves it out (OPEN_BOSS_HALLS: hr_boss_halls holds open halls only, and hr_boss_hall_enter refuses the rest `hall_unknown`) and no
// ground page shows its door (hallFromGround). The engine and the tests still play it by hunt (groundOfHunt), as they play a staged ground.
// tests/boss-hall.mjs holds the engine on its own fixture hall, and the generator's rules on every hall in the data as if it were open.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { BOSS_CALLS } from './boss-calls.js';
import { HUNT_INDEX } from './hunts.js';
import { HALL_GROUNDS } from './hunt-grounds.js';
import { MONSTERS } from './monsters.js';
import { GROUND_PACKS } from './grounds/index.js';
import { joinWords } from './lang.js';

export const BOSS_HALL_RULES = Object.freeze({
  /* The fight's limit from the first swing, the called rooms' ten minutes (the design: "a 10 minute limit"). */
  limitMs: 10 * 60000,
});

/* Every pack's hall (see the header), staged or open. A row: Object.freeze({ id, hunt: id + '_hall', key, boss, Boss }). */
export const BOSS_HALLS = Object.freeze(Object.fromEntries(GROUND_PACKS.filter((p) => p.hall).map((p) => [p.id,
  Object.freeze({ id: p.id, hunt: p.id + '_hall', key: p.hall.key, boss: p.hall.words.boss, Boss: p.hall.words.Boss,
    ...(p.hall.storeFloor ? { storeFloor: p.hall.storeFloor } : {}), ...(p.hall.words.bars ? { bars: p.hall.words.bars } : {}),
    ...(p.hall.formula === true ? { formula: true } : {}) })])));
/** The halls a player can open: every row whose room is not `staged` (its pack is open). The server catalogue reads these. */
export const OPEN_BOSS_HALLS = Object.freeze(Object.fromEntries(Object.entries(BOSS_HALLS).filter(([, h]) => !(HUNT_INDEX[h.hunt] && HUNT_INDEX[h.hunt].staged === true))));

const rows = () => Object.values(BOSS_HALLS);

/** The hall whose room is hunt `huntId`, or null. */
export function hallOfHunt(huntId) { return rows().find((h) => h.hunt === huntId) || null; }
/** The hall opened from ground `huntId`'s page, or null: an OPEN hall's door only (a staged pack's hall has none: the server holds no row for it). */
export function hallFromGround(huntId) { return Object.values(OPEN_BOSS_HALLS).find((h) => h.id === huntId) || null; }

/** A hall ground's boss: its one spawn (boss-room.js reads the same), or null. */
export function hallBossOf(ground) {
  const s = ground && ground.hall && ground.pockets && ground.pockets[0] && ground.pockets[0].spawns && ground.pockets[0].spawns[0];
  return s ? s.monster : null;
}

/** Is monster row `row` a NAMED ADD (a boss and an add both, piece 6)? The bar and the log name him; the rules read the same. */
export const isNamedAdd = (row) => !!row && row.boss === true && row.add === true;

/** A hall's wave as the log names it: { names (its named adds, in the room's order), others (plain adds come too) }, or null with none named. */
export function namedWaveOf(huntId) {
  const g = HALL_GROUNDS[huntId];
  const adds = g ? g.pockets.flatMap((p) => p.adds || []) : [];
  const names = [...new Set(adds.filter((s) => isNamedAdd(MONSTERS[s.monster])).map((s) => MONSTERS[s.monster].name))];
  if (!names.length) return null;
  return { names: joinWords(names), others: adds.some((s) => !isNamedAdd(MONSTERS[s.monster])) };
}

/**
 * THE BOSS ROOM hunt `huntId` is, for every screen that shows a room's fight (the boss bar, the combat log, the losing line, the end card):
 * { kind: 'call' | 'hall', id, hunt, monster, boss, Boss }, or null on any other hunt. A called room is BOSS_CALLS's, a hall BOSS_HALLS's.
 * The call alone pays nothing: a screen that says what a room pays asks `kind`.
 */
export function roomOfHunt(huntId) {
  const c = Object.values(BOSS_CALLS).find((x) => x.hunt === huntId);
  if (c) return { kind: 'call', id: c.id, hunt: c.hunt, monster: c.monster, boss: c.boss, Boss: c.Boss };
  const h = hallOfHunt(huntId);
  const monster = h ? hallBossOf(HALL_GROUNDS[h.hunt]) : null;
  return h && monster ? { kind: 'hall', id: h.id, hunt: h.hunt, monster, boss: h.boss, Boss: h.Boss, key: h.key } : null;
}
