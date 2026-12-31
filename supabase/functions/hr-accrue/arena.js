// ============================================================================
// supabase/functions/hr-accrue/arena.js — VERB: AN ARENA PRACTICE FIGHT.
//
// The caller names a mode, four of its heroes with a weapon type and a target each, and who to fight: another account's saved party by its id,
// or a house party (src/data/arena.js). The server reads the names and looks and the other parties (hr_arena_read, 3200-arena.sql), draws
// the seed, plays the fight whole (src/core/arena/fight.js) and keeps it (hr_arena_put). The page plays the same fight again from what is
// answered and shows it (src/hunt-view/arena-film.js).
//
// A RANKED FIGHT is a duel the database matches, by rating, and rates (3201-arena-ladder.sql): the caller names nobody, and neither rating is read from here.
//
// NOTHING ELSE IS AT STAKE. No gold, item or XP is read or written; the heroes fight at one Level in loaned gear.
// THE SEED IS DRAWN AFTER THE PARTY IS SENT, so a fight can't be tried at home first. The other side fights as it was saved and need not be there.
// THE COST: a duel is about 0.1 s of engine time, the longest fights about 0.4 s. It goes on the worker's meter (hunt-settle.js meteredRun): a worker with no
// room answers 503 `busy` before anything is read, and the page asks again with the same key.
// ONE PRESS, ONE FIGHT: the key the press carries is kept with its fight, and the same key is answered with that fight.
//
// PURE ESM behind the injected one-statement `exec` seam. No `?v=`.
// ============================================================================

import { ARENA_HOUSE, ARENA_KITS, ARENA_MODES } from '../../../src/data/arena.js';
import { arenaFight } from '../../../src/core/arena/fight.js';
import { arenaTally, treeOf } from '../../../src/core/arena/party.js';
import { meteredRun, workerReady } from './hunt-settle.js';
import { INTENT_ERRORS } from './intents.js';

export const VERB = 'arena_fight';
export const ARENA_READ_SQL = 'select public.hr_arena_read($1::uuid, $2::int, $3::text, $4::text::uuid, $5::text::jsonb, $6::int, $7::uuid) as r';
export const ARENA_PUT_SQL = 'select public.hr_arena_put($1::uuid, $2::text::jsonb, $3::text::jsonb, $4::uuid) as r';

const no = (status, error) => ({ status, body: { ok: false, verb: VERB, error } });
const STATUS = Object.freeze({ rate_limited: 429, closed: 403 });
/** The most engine time one fight may take, about three times the longest measured, so no saved party is too slow to be beaten. */
export const ARENA_MOST_MS = 1200;

/* a house party as a side of the fight: its heroes have names and the look their weapon gives */
const houseSide = (h) => ({ house: h.id, after: h.after, heroes: h.heroes.map((x) => ({ weapon: x.weapon, road: x.road, target: x.target })), people: h.heroes.map((x) => ({ name: x.name, outfit: null, colors: {}, glow: null })) });
/* a saved party as one: the engine's words only, never a stored slot */
const savedSide = (f) => ({ after: f.after, heroes: f.heroes.map((x) => ({ weapon: x.weapon, target: x.target, ...(x.job ? { job: x.job } : {}), ...(treeOf(x) ? { road: x.road } : {}) })), people: f.people });

/** Who else stands on the sand: the saved parties read, and house parties in the places left, begun from a place the seed picks. Pure. */
export function rivalsFor(foes, foe, count, seed) {
  const named = ARENA_HOUSE.find((h) => h.id === foe);
  const out = named ? [houseSide(named)] : foes.map(savedSide);
  const from = parseInt(seed.slice(0, 8), 16) || 0;
  for (let i = 0; out.length < count && i < ARENA_HOUSE.length; i++) {
    const h = ARENA_HOUSE[(from + i) % ARENA_HOUSE.length];
    if (h !== named) out.push(houseSide(h));
  }
  return out.slice(0, count);
}

/** The house party a ranked fight falls to where no saved one is near: one of the two nearest the rating, never the last one met. Pure. */
export function houseNear(rating, last, seed) {
  const near = ARENA_HOUSE.filter((h) => h.id !== last).sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating));
  return near[(parseInt(seed.slice(0, 8), 16) || 0) % 2];
}

/**
 * THE VERB.
 * @param o.exec   (text, params) => Promise<rows[]>
 * @param o.user   the VERIFIED JWT subject. Never a request field.
 * @param o.slot   the hero on screen
 * @param o.arena  request.js readArena: { mode, party, foe }, or null
 * @param o.intentId  the press's key, required
 * @param o.seed   test seam: the fight's seed
 * @param o.worker test seam: the worker's meter
 */
export async function runArenaFight(o) {
  if (!o.arena) return no(400, INTENT_ERRORS.BAD_ARENA);
  if (!o.intentId) return no(400, INTENT_ERRORS.MISSING_INTENT_ID);
  const { mode, party } = o.arena, ranked = ARENA_MODES[mode].ranked === true, foe = ranked ? null : o.arena.foe, count = ARENA_MODES[mode].parties - 1, house = ARENA_HOUSE.some((h) => h.id === foe);
  /* one against one is against the one picked */
  if (count === 1 && foe === null && !ranked) return no(400, INTENT_ERRORS.BAD_ARENA);
  if (!workerReady(o.worker)) return no(503, 'busy');
  const [row] = await o.exec(ARENA_READ_SQL, [o.user, o.slot, mode, house ? null : foe, JSON.stringify(party.heroes), house || foe !== null ? 0 : count, o.intentId]);
  const read = row && row.r;
  if (!read || read.ok !== true) { const why = (read && read.error) || 'closed'; return no(STATUS[why] || 409, why); }
  if (read.again) return { status: 200, body: { ok: true, verb: VERB, fight: read.again } };
  /* a party saved with a weapon the game no longer has (the sword alone) meets nobody until its account saves it again: the fight has no kit for it */
  read.foes = read.foes.filter((f) => f.heroes.every((h) => Object.hasOwn(ARENA_KITS, h.weapon)));
  if (count === 1 && !ranked && !house && !read.foes.length) return no(409, 'no_opponent');
  const seed = o.seed || crypto.randomUUID();
  const drawn = ranked && !read.foes.length ? houseNear(read.rating, read.last, seed) : null;
  const parties = [{ after: party.after, heroes: party.heroes.map((h) => ({ weapon: h.weapon, road: h.road, target: h.target, job: h.job })), people: read.me }, ...rivalsFor(read.foes, drawn ? drawn.id : foe, count, seed)];
  const f = meteredRun((cut) => arenaFight({ mode, parties, seed, cut }), ARENA_MOST_MS, o.worker);
  if (!f) return no(503, 'busy');
  const fight = { mode, ...(ranked ? { ranked: drawn ? { house: drawn.id, rating: drawn.rating } : { foe: read.foes[0].id } } : {}), seed, parties, winner: f.winner, places: f.places, ms: f.ms, why: f.why, tally: arenaTally(f), ...(f.score ? { score: f.score } : {}), left: f.heroes.map((h) => (h.alive ? Math.max(1, Math.round((h.hp / h.maxHp) * 100)) : 0)) };
  const [kept] = await o.exec(ARENA_PUT_SQL, [o.user, JSON.stringify(party), JSON.stringify(fight), o.intentId]);
  if (!kept || !kept.r || kept.r.ok !== true) return no(409, (kept && kept.r && kept.r.error) || 'closed');
  if (kept.r.again) return { status: 200, body: { ok: true, verb: VERB, fight: kept.r.again } };
  return { status: 200, body: { ok: true, verb: VERB, fight: { ...fight, ...(ranked ? { ranked: kept.r.ranked } : {}), id: kept.r.id, at: kept.r.at } } };
}
