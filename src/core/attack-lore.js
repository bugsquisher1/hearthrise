// src/core/attack-lore.js — WHAT A PLAYER HAS LEARNED OF A CREATURE'S ATTACKS: a boss's fall on a Risk counts once for every hero of the
// party, `ev:boss_win:<risk>:<boss>` (docs/design/bosses/attack-code.md). It pays nothing. Pure: no DOM, no clock, no rng.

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
