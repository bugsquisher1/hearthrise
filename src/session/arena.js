// ═══════════════════════════════════════════════════════════
// src/session/arena.js — THE ARENA IN THE BROWSER: ONE READ AND ONE PRESS (supabase/migrations/3200-arena.sql, hr-accrue arena.js).
//
//   readArena(account)                ONE hr_arena: { ok, party, opponents, fights } or a refusal; `fights`: the last ten it began and the last ten ranked ones it was challenged to, newest first
//   readRanks(account)                ONE hr_arena_ranked: { ok, endsAt, me, top } or a refusal
//   sendFight(cs, { mode, party, foe })   ONE arena_fight: { ok, fight } or a refusal. The server draws the seed, plays it and keeps it
//   matchOf(v)                        a fight as the server tells it, checked, or null for one this build can't read; `side`: the reader's own party in it
//
// A fight is practice: nothing of a hero moves (a ranked one moves the account's rating, which readRanks reads again), so no envelope comes back and nothing here is a prediction.
// ═══════════════════════════════════════════════════════════
import { ARENA_AFTER, ARENA_HEROES, ARENA_HOUSE, ARENA_JOB_OF, ARENA_JOBS, ARENA_KITS, ARENA_MODES, ARENA_TARGETS, ARENA_TITLES } from '../data/arena.js';
import { shownName } from '../data/server-words.js';
import { readParty, treeOf } from '../core/arena/party.js';
import { refusalOf } from './refusal.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);

const personOf = (p) => ({ name: isObj(p) && typeof p.name === 'string' ? shownName(p.name).slice(0, 40) : '', outfit: isObj(p) && typeof p.outfit === 'string' ? p.outfit : null, colors: isObj(p) && isObj(p.colors) ? p.colors : {},
  glow: isObj(p) && (typeof p.glow === 'string' || typeof p.glow === 'number') ? p.glow : null });

const isTitle = (words) => ARENA_TITLES.some((x) => x.words === words);
function sideOf(p) {
  if (!isObj(p) || !Array.isArray(p.heroes) || p.heroes.length !== ARENA_HEROES || !Array.isArray(p.people) || p.people.length !== ARENA_HEROES) return null;
  if (!p.heroes.every((h) => isObj(h) && own(ARENA_KITS, h.weapon) && own(ARENA_TARGETS, h.target)) || !ARENA_AFTER.includes(p.after)) return null;
  return { heroes: p.heroes.map((h) => ({ weapon: h.weapon, target: h.target, job: ARENA_JOBS.includes(h.job) ? h.job : ARENA_JOB_OF(h.weapon), ...(treeOf(h) ? { road: h.road } : {}) })), after: p.after, people: p.people.map(personOf), house: ARENA_HOUSE.some((h) => h.id === p.house) ? p.house : null };
}

export function matchOf(v) {
  if (!isObj(v) || !own(ARENA_MODES, v.mode) || typeof v.seed !== 'string' || !count(v.ms)) return null;
  const n = ARENA_MODES[v.mode].parties, parties = list(v.parties, n).map(sideOf), heroes = n * ARENA_HEROES;
  if (parties.length !== n || parties.includes(null) || !Array.isArray(v.places) || v.places.length !== n || !Array.isArray(v.tally) || v.tally.length !== heroes) return null;
  return { id: String(v.id || ''), at: count(v.at), side: v.side === 1 ? 1 : 0, mode: v.mode, seed: v.seed, parties, ms: v.ms, winner: Number.isInteger(v.winner) && v.winner >= 0 && v.winner < n ? v.winner : null, places: v.places.map((p) => Math.min(n, Math.max(1, count(p)))),
    tally: v.tally.map((r) => ({ damage: count(r && r.damage), healing: count(r && r.healing), taken: count(r && r.taken), kills: count(r && r.kills), deaths: count(r && r.deaths), flags: count(r && r.flags) })), ranked: ARENA_MODES[v.mode].ranked && isObj(v.ranked) ? { was: count(v.ranked.was), now: count(v.ranked.now), title: isTitle(v.ranked.title) ? v.ranked.title : '' } : null, score: ARENA_MODES[v.mode].backMs ? Array.from({ length: n }, (_, i) => count(list(v.score, n)[i])) : null, left: Array.from({ length: heroes }, (_, i) => Math.min(100, count(list(v.left, heroes)[i]))) };
}

export async function readArena(account) {
  const ans = await account.server.rpc('hr_arena', {});
  const b = ans && ans.body;
  if (!ans || !ans.ok || !isObj(b) || b.ok !== true) return refusalOf(ans || {});
  const opponents = list(b.opponents, 7).filter((o) => isObj(o) && typeof o.id === 'string' && Array.isArray(o.weapons) && o.weapons.length === ARENA_HEROES && o.weapons.every((w) => own(ARENA_KITS, w)))
    .map((o) => ({ id: o.id, weapons: o.weapons, people: list(o.people, ARENA_HEROES).map(personOf) }));
  return { ok: true, party: readParty(b.party), opponents, fights: list(b.fights, 10).concat(list(b.met, 10)).map(matchOf).filter(Boolean).sort((x, y) => y.at - x.at) };
}

export async function readRanks(account) {
  const ans = await account.server.rpc('hr_arena_ranked', {});
  const b = ans && ans.body;
  if (!ans || !ans.ok || !isObj(b) || b.ok !== true || !isObj(b.me)) return refusalOf(ans || {});
  const nums = (o, keys) => Object.fromEntries(keys.map((k) => [k, count(o[k])]));
  return { ok: true, endsAt: count(b.ends), me: { ...nums(b.me, ['rating', 'won', 'lost', 'drawn', 'held', 'beaten', 'left']), rank: count(b.me.rank) || null },
    titles: list(b.titles, 9).filter((x) => isObj(x) && isTitle(x.words) && count(x.rating) > 0).map((x) => ({ words: x.words, rating: count(x.rating), held: x.held === true })),
    top: list(b.top, 50).filter((r) => isObj(r) && Array.isArray(r.weapons) && r.weapons.length === ARENA_HEROES && r.weapons.every((w) => own(ARENA_KITS, w)))
      .map((r) => ({ ...nums(r, ['rank', 'rating', 'won', 'lost']), name: typeof r.name === 'string' ? shownName(r.name).slice(0, 40) : '', weapons: r.weapons, mine: r.mine === true })) };
}

export async function sendFight(cs, arena) {
  const r = await cs.edgeIntent('arena_fight', { arena }, true);
  if (!r || !r.ok) return r || { ok: false, error: 'network' };
  const fight = matchOf(r.body.fight);
  if (fight && fight.ranked && fight.ranked.title) cs.load();   // the four heroes' titles are the envelope's
  return fight ? { ok: true, fight } : { ok: false, error: 'network' };
}
