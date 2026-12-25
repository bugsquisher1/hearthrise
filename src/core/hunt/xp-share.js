// ============================================================
// src/core/hunt/xp-share.js — PER-HERO KILL XP (spec §3.5, parity XP-01..05, XP-07, AB-04)
//
// THE RULE (one place; a solo hunt is a party of one):
//   base share = monster XP / heroes alive at the kill        (XP-01)
//   hero XP    = floor(base share x party factor x that hero's multiplier)   (XP-02)
//   in a SESSION MODE that pays part of a kill (src/data/session-modes.js xpPm) the monster XP is that share of the row's before anything
//   else (inst.xpPm, world-step.js; absent, the whole kill). In the Burning Tower that is skill XP alone: Level XP is its own (tower.js)
// ON THE DANGER SCALE (src/core/hunt/danger.js levelShareXp, wave 1) a kill pays each hero a share of its OWN Level from the hours
//   table, x the depth ratio, / the heroes at the kill, x PAY.partyPay when two or more stand (12-targets 31), x its multiplier: no class
//   table, no under-floor share (04 section 7)
// THE PARTY FACTOR is the Danger scale's party pay on every path (danger.js partyPayOf: PAY.partyPay when two or more stand), read from the
// living heroes at each kill, never latched: a death or a leave changes the next kill. ONE KIND OF HUNT (Tyler 2026-12-12): the class table
// (party-class-xp.js, its solo boost and its party-vs-alone lines) is retired; a ground off the scale pays the plain share, a party its party pay.
// THE CO-OP BONUS (PAY.friendPay, owner 2026-12-22) is part of that factor: it stands while the living heroes at the kill belong to two or more
// accounts, read from their member keys (accountHook), so it is never an event's part (`ev`) and a personal best keeps it as it keeps the party pay.
// THE LEVEL SHARE (hunt-grounds.js underFloorSharePm) is read the same way: a seat
// far under both the ground's floor and its party's top Level keeps less of its
// share, and the rest is nobody's (nothing is passed to the others).
// The multiplier is read server-side and injected per hero as
// `sc.xpMultOf(heroUnit)` (bestiary mastery, boosts, later modifiers); absent,
// every hero's is 1 (XP-07, the bestiary-ready hook). "Raw" XP is the even share
// before the party factor and the multiplier both (spec §3.6 #3) and rides on
// each `xp` event as `raw`: the gap to `amount` is what they paid, or cut.
//
// "+XP" GROUPING (XP-03). Kills within HUNT_XP.groupMs of the first are ONE
// `xp_group` event: `amount` the party's XP, `by` each hero's own (the view
// shows the VIEWED hero's, XP-04), `x`/`y` the centre of the kills. The open
// group is persisted on the world (`xpGroup`), so a settle cut inside the
// window closes it exactly where one span would; `flushXpGroup` (a sub-step
// hook in world-step.js) emits it on the first sub-step at or past its close.
//
// Level-ups (XP-05) and Magic XP (AB-04) are pure helpers here; the curve is
// src/core/xp.js, the only one (XP-06).
//
// Draws nothing. PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { HUNT_XP } from '../../data/hunt-xp.js';
import { MONSTERS } from '../../data/monsters.js';
import { runRulesOf } from '../../data/tower.js';
import { towerShareXp } from './tower.js';
import { underFloorSharePm } from '../../data/hunt-grounds.js';
import { skillLevelFromXp, charLevelFromXp } from '../xp.js';
import { makeEvent } from './events.js';
import { isEnemy, isHero } from './sides.js';
import { dangerOn, levelShareXp, partyPayOf, wholePullPay, killWeight, heroCount } from './danger.js';

export const PERSISTED = Object.freeze({ unit: Object.freeze([]), world: Object.freeze([['xpGroup', 'json']]), pack: Object.freeze([]) });

/* A hero's multiplier at the kill's own combat time (`sc.atMs`: a live event's window, src/core/live-events.js), the injected hook's
   answer, refused (never clamped) when it is not a number >= 0. */
function multOf(sc, hero) {
  const f = sc && typeof sc.xpMultOf === 'function' ? sc.xpMultOf : null;
  const m = f ? f(hero, sc.atMs) : 1;
  if (typeof m !== 'number' || !Number.isFinite(m) || m < 0) throw new Error('xp-share: xpMultOf answered ' + m + ' for hero ' + (hero && hero.id));
  return m;
}

/* the fallen is a boss row (the instance's own rows first, as every rule that asks it: conditions.js) */
function isBoss(inst, dead) {
  const rows = (inst && inst.monsters) || MONSTERS;
  return !!dead && Object.prototype.hasOwnProperty.call(rows, dead.kind) && rows[dead.kind].boss === true;
}

/** THE ACCOUNT HOOK (`sc.accountOf(unitId)`) over a swing's members ({ key } by unit id): the account in the server's member key, `user:slot`
    (hunt-settle.js memberInput), the same key the browser's start point carries, so both paths count the same accounts. A key of any other
    shape (a bench's lone hero) names none. */
export const accountHook = (byUnit) => (id) => {
  const m = byUnit.get(id), key = m ? /^(.+):\d+$/.exec(String(m.key)) : null;
  return key ? key[1] : null;
};

/* How many accounts `heroes` belong to: each named one once, no name no account. */
function accountsOf(sc, heroes) {
  if (!sc || typeof sc.accountOf !== 'function') return 0;
  return new Set(heroes.map((h) => sc.accountOf(h.id)).filter((a) => a !== null)).size;
}

const xpOf = (kill) => {
  const xp = kill && kill.xp !== undefined ? kill.xp : 0;
  if (!Number.isSafeInteger(xp) || xp < 0) throw new Error('xp-share: kill xp must be an integer >= 0, got ' + xp);
  return xp;
};

/**
 * THE SPLIT. `heroes` are the living heroes (objects with an integer `id`, a `role` and, on a settled hunt, `heroLv`), `ground` the ground fought on.
 * Answers { [id]: { xp, raw, ev } }; nobody alive is nobody paid. `ev`: the part of `xp` the hero's multiplier added (a live event's, its
 * only user), so a personal best can leave it out (hunt_session_tally.xp_event); 0 when the multiplier is 1.
 */
function splitKillXp(xp, heroes, sc, ground, xpPm = 1000, world = null, boss = false) {
  const out = {};
  if (!heroes.length || xp <= 0) return out;
  if (world && dangerOn(world)) return depthSplit(heroes, sc, ground, world.danger, heroCount(world), boss);
  /* A RUN GROUND (the Burning Tower, a Catacomb wing) pays by the one pay rule at its floor (tower.js towerShareXp): each hero its own Level's
     share at the floor's gap, the kill shared evenly. No party table and no class mix (04 section 7: the party's edge is the floors it reaches). */
  const run = ground ? runRulesOf(ground.id) : null;
  if (run && world && Number.isInteger(world.towerFloor)) return towerSplit(heroes, sc, run, world.towerFloor);
  /* THE MODE'S SHARE of the kill, first (never multiplied at 1000: a hunt's split is the same arithmetic it always was) */
  const raw = (xpPm === 1000 ? xp : (xp * xpPm) / 1000) / heroes.length;
  const party = Math.round(1000 * partyPayOf(heroes.length, accountsOf(sc, heroes)));
  const top = heroes.reduce((m, h) => (Number.isInteger(h.heroLv) && h.heroLv > m ? h.heroLv : m), 0);
  for (const h of heroes) {
    const paid = (raw * party * multOf(sc, h)) / 1000;
    const seat = underFloorSharePm(ground, h.heroLv, top);
    const at = (p) => Math.floor((seat === 1000 ? p : (p * seat) / 1000) + 1e-9);
    const amount = at(paid), plain = (raw * party) / 1000;
    out[h.id] = { xp: amount, raw: Math.floor(raw + 1e-9), ev: paid === plain ? 0 : Math.max(0, amount - at(plain)) };
  }
  return out;
}

/* THE DANGER SCALE'S SPLIT: each hero's own Level share at the step the kill fell at, the kill shared evenly (danger.js levelShareXp), a
   party of two or more paid PAY.partyPay of its share (danger.js partyPayOf; 12-targets 31), and a company under four its share of the four's
   pull (danger.js wholePullPay, by the heroes its pull was sized to, `company`: the fallen too). A boss that walks a ground pays by its Health
   and the rest of that ground a little under (danger.js killWeight). */
function depthSplit(heroes, sc, ground, step, company, boss) {
  const whole = wholePullPay(ground, step, company) * killWeight(ground, boss);
  return shareSplit(heroes, sc, (h) => levelShareXp(h.heroLv, step, ground) * whole, partyPayOf(heroes.length, accountsOf(sc, heroes)));
}
/* THE TOWER'S SPLIT: the same, at the floor the kill fell on (tower.js towerShareXp), with no party pay (its edge is the floors it reaches).
   Its rooms weigh the same for one hero as for four, so a kill is split by run.pay.splitMin heroes at least. */
function towerSplit(heroes, sc, run, floor) {
  return shareSplit(heroes, sc, (h) => towerShareXp(h.heroLv, floor, run), 1, run.pay.splitMin);
}
/* `raw` the even share, before the party's pay and the multiplier both; `ev` the multiplier's part alone, as on the tier path */
function shareSplit(heroes, sc, shareOf, party, atLeast = 1) {
  const out = {}, by = Math.max(heroes.length, atLeast);
  for (const h of heroes) {
    const even = shareOf(h) / by, plain = party === 1 ? even : even * party;
    const paid = plain * multOf(sc, h);
    const amount = Math.floor(paid + 1e-9), base = Math.floor(plain + 1e-9);
    out[h.id] = { xp: amount, raw: Math.floor(even + 1e-9), ev: paid === plain ? 0 : Math.max(0, amount - base) };
  }
  return out;
}

/**
 * Per-hero XP for one kill: base share x that hero's own multiplier.
 * `kill` = { t: the dead monster's unit id, u: the killer, xp: the monster
 * row's XP }. Emits one `xp` event per paid hero and folds the kill into the
 * open "+XP" group. Answers { [heroId]: xp }.
 */
export function shareKillXp(inst, kill, sc) {
  const xp = xpOf(kill);
  const units = (inst && inst.world && inst.world.units) || [];
  /* (a kill pays the side that won it: the living heroes not on the fallen's side, sides.js; a bare caller naming no unit of
     the world pays every living hero) */
  const dead = units.find((u) => u.id === kill.t) || null;
  const living = units.filter((u) => isHero(u) && u.alive === true && (!dead || isEnemy(dead, u)));
  const paid = splitKillXp(xp, living, sc, inst && inst.ground ? inst.ground : null,
    inst && Number.isInteger(inst.xpPm) ? inst.xpPm : 1000, inst && inst.world ? inst.world : null, isBoss(inst, dead));
  const ids = Object.keys(paid);
  const answer = {};
  if (!ids.length) return answer;
  if (inst && inst.world) flushXpGroup(inst, sc);
  for (const id of ids) {
    answer[id] = paid[id].xp;
    sc.emit(makeEvent('xp', sc.atMs, { u: Number(id), amount: paid[id].xp, raw: paid[id].raw, ...(paid[id].ev > 0 ? { ev: paid[id].ev } : {}) }));
  }
  if (inst && inst.world) {
    /* kills = every kill in the group; n / sx / sy = the ones with a tile, for the centre. */
    const g = inst.world.xpGroup || { at: sc.atMs, kills: 0, n: 0, sx: 0, sy: 0, by: {} };
    g.kills += 1;
    if (dead) { g.n += 1; g.sx += dead.x; g.sy += dead.y; }
    for (const id of ids) g.by[id] = (g.by[id] || 0) + paid[id].xp;
    inst.world.xpGroup = g;
  }
  return answer;
}

/** Sub-step hook: emit the open "+XP" group once its window has closed. */
export function flushXpGroup(inst, sc) {
  const g = inst.world.xpGroup;
  if (!g || sc.atMs < g.at + HUNT_XP.groupMs) return;
  inst.world.xpGroup = null;
  const by = {};
  let amount = 0;
  for (const id of Object.keys(g.by).sort((a, b) => a - b)) { by[id] = g.by[id]; amount += g.by[id]; }
  /* The centre of the kills is where the number shows (display only, never persisted). */
  const centre = g.n > 0 ? { x: g.sx / g.n, y: g.sy / g.n } : {};
  sc.emit(makeEvent('xp_group', sc.atMs, { amount, by, kills: g.kills, ...centre }));
}

/** The `level` events of `skill` going from `xpBefore` to `xpBefore + gained` (XP-05);
    `skill` 'level' is the character's Level (src/core/xp.js charLevelFromXp). */
export function levelUps(u, skill, xpBefore, gained, atMs) {
  const lvOf = (x) => (skill === 'level' ? charLevelFromXp(x) : skillLevelFromXp(skill, x));
  const from = lvOf(xpBefore);
  const to = lvOf(xpBefore + gained);
  const out = [];
  for (let lv = from + 1; lv <= to; lv++) out.push(makeEvent('level', atMs, { u, skill, level: lv }));
  return out;
}

/** Magic XP for `mana` spent by an ability whose own multiplier is `abilityMult` (AB-04). */
export function magicXpFor(mana, abilityMult) {
  if (!Number.isSafeInteger(mana) || mana < 0) throw new Error('xp-share: mana must be an integer >= 0, got ' + mana);
  const m = abilityMult === undefined ? 1 : abilityMult;
  if (typeof m !== 'number' || !Number.isFinite(m) || m < 0) throw new Error('xp-share: ability multiplier ' + m + ' is not a number >= 0');
  return Math.floor((mana * HUNT_XP.magicXpPermillePerMana * m) / 1000 + 1e-9);
}
