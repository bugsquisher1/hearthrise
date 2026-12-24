// ════════════════════════════════════════════════════════════════════════
// src/core/attack-lore.js — WHAT A PLAYER HAS LEARNED OF A CREATURE'S ATTACKS (owner 2026-12-23; the attacks: src/data/foe-attacks.js)
//
// A BOSS teaches one attack a Risk: "you learn the bosses secret for beating it one time in easy, one time in steady and one time in bold". A
// win is his fall in a hunt on that Risk, at any Depth, counted for every hero of the party (countKill's own rule), each its own row of
// player_progress: `ev:boss_win:<risk>:<boss>`, kind 'stat', for good. A REGULAR MONSTER teaches its one attack at its kill count, off the
// kill counter the settle already keeps (goals.js bestiaryKey).
//
// THE WHOLE ACCOUNT LEARNS. The server's read (hr_boss_wins) gives an account's wins, a hero's most and never a sum: a party's one win is a row
// on each of its heroes. A regular monster's kills are likewise the hero's with the most. Nothing here pays anything: it is what the Bestiary
// may name, and a Counter works whether or not it is learned.
//
// Pure: no DOM, no clock, no rng. `learnedAttacks` is the one rule the page asks; the counter is fed by the kill (hunt-rewards.js).
// ════════════════════════════════════════════════════════════════════════
import { attacksOf } from '../data/foe-attacks.js';
import { castsOf } from '../data/monster-spells.js';
import { RISKS } from '../data/danger.js';
import { MAX_GOAL_ADD } from './goals.js';

/** The kill seam's event for a boss beaten on a Risk (`{ target: <boss>, risk }`). */
export const BOSS_WIN_EVENT = 'boss_win';
export const BOSS_WIN_PREFIX = 'ev:boss_win:';
/* (the longest key stays inside player_progress's 64: the prefix, 'careful:', and a monster id) */
const ID_RE = /^[a-z0-9_]{1,40}$/;
const isRisk = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(RISKS, id);

/** Does the fall of `kind`, played as `row`, teach an attack by Risk? Only where he used them: a Hall's Rat King plays another list. */
export function winTeaches(kind, row) {
  const list = attacksOf(kind);
  if (!list.length || !list.some((a) => a.risk !== undefined)) return false;
  const casts = castsOf(row);
  return list.every((a) => casts.includes(a.id));
}

/** The counter of one hero's wins in a window, fed off `fx.updateQuest` beside the Bestiary's. */
export function makeWinCounter() {
  const wins = Object.create(null);
  return {
    record(type, amt, meta) {
      if (type !== BOSS_WIN_EVENT || !meta || !isRisk(meta.risk) || !ID_RE.test(String(meta.target))) return;
      const n = Math.floor(Number(amt) || 0), key = meta.risk + ':' + meta.target;
      if (n > 0) wins[key] = (wins[key] || 0) + n;
    },
    counts() { return { ...wins }; },
  };
}

/** The window's wins as `progress` ops for the delta (accrue-hunt.js), in key order. */
export function bossWinOps(counter) {
  const wins = counter ? counter.counts() : {};
  return Object.keys(wins).sort().map((key) => ({ kind: 'stat', key: BOSS_WIN_PREFIX + key, period: '', add: Math.min(MAX_GOAL_ADD, wins[key]), state: 'active' }));
}

/**
 * The attacks of `creature` with what is left to learn each, in the Bestiary's order.
 * @param kills the account's best hero's kills of it
 * @param wins  hr_boss_wins's row for it: { careful, steady, bold } (absent: none)
 * @returns [{ id, learned, risk, need, have }]: `risk` a boss's (null for a regular monster), `have` of `need` kills or wins
 */
export function learnedAttacks(creature, kills, wins) {
  const nat = (v) => Math.max(0, Math.floor(Number(v)) || 0);
  return attacksOf(creature).map((a) => {
    const need = a.risk === undefined ? a.kills : 1;
    const have = Math.min(need, a.risk === undefined ? nat(kills) : nat(wins && wins[a.risk]));
    return { id: a.id, learned: have >= need, risk: a.risk === undefined ? null : a.risk, need, have };
  });
}
