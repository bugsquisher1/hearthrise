// ════════════════════════════════════════════════════════════════════════
// src/shell/last-stand.js — A CLIMB IS WATCHED TO ITS LAST HERO (playtest loop 13: three climbs of five ended in town under a summary while two
// heroes of the party fought on in the Tower for up to a minute, and nobody saw it).
//
//   openEnd(ctx, wm)   the hero on screen has a freshly ended hunt: show an own hero of its party still on the same run; once the last one is
//                             down, go back to the hero that fell first, its summary open; else open this hero's own summary. On the iron page a
//                             hero that LEFT keeps an open Hunts window: its next ground is being picked there, and the gate names the last report
//   standOver(ctx)   the hero on screen was shown for another's sake and its own run is over too (also when it ended before it was on screen)
//   standOf(cs, peers, cardsOf, nowMs)   the slot of that hero, or null (pure). A hero that LEFT is watched home by nobody: the player pressed it, and with the
//                             whole party leaving the screen went to another hero for two seconds, then black, then back (town review 2026-12-23 T110)
//
// Display only: it changes which open hero is on screen and nothing else. It moves nobody who opened a window (Chat stands open by itself), who
// went to a hero of their own choice, or who comes back to a climb that ended a while ago.
// ════════════════════════════════════════════════════════════════════════
import { partyResultRows } from './party-result.js';
import { huntOf, serverNowOf } from '../session/hunt-sections.js';
import { summariesOf } from '../hunt-view/summary-recorder.js';
import { endedSessionOf } from '../hunt-view/summary-model.js';
import { LEAVES_ALONE } from '../data/hunt-sessions.js';

/* an end older than this was not on screen */
const JUST_NOW_MS = 60000;
/* by account: { home: the slot that fell first, at: the slot on screen for it } */
const WATCH = new WeakMap();

/** @param {any} cs @param {string} [id] */
const leftOf = (cs, id) => { const end = endedSessionOf(cs); return !!end && (!id || end.id === id) && LEAVES_ALONE.includes(end.reason); };

/** @param {any} cs @param {any[]} peers @param {(o: any) => any[]} cardsOf @param {number} nowMs @returns {number|null} */
export function standOf(cs, peers, cardsOf, nowMs) {
  const cur = cardsOf(cs)[0];
  if (!cur || !Number.isFinite(cur.at) || Math.abs(nowMs - cur.at) > JUST_NOW_MS) return null;
  if (leftOf(cs, cur.id)) return null;
  const on = partyResultRows(cs, cur, peers, cardsOf).find((r) => r.own && !r.self && r.spot === 'on');
  return on ? on.slot : null;
}

/** @param {any} ctx @returns {boolean} */
export function standOver(ctx) {
  const held = ctx.account ? WATCH.get(ctx.account) : null, h = held && held.at === ctx.character.slot ? huntOf(ctx.character) : null;
  return !!held && held.at === ctx.character.slot && (!h || h.ended);
}

/** @param {any} ctx @param {any} wm @param {boolean} [iron] */
export function openEnd(ctx, wm, iron = false) {
  const cs = ctx.character, key = ctx.account, held = key ? WATCH.get(key) : null;
  const watch = held && held.at === cs.slot ? held : null;
  if (key) WATCH.delete(key);
  if (wm.isOpen('away')) return;
  if (iron && wm.isOpen('hunts') && leftOf(cs)) return;
  if (key && ctx.goTo && !wm.openIds().some((id) => id !== 'chat')) {
    const next = standOf(cs, ctx.peers(), summariesOf, serverNowOf(cs) ?? Date.now());
    if (next !== null) { WATCH.set(key, { home: watch ? watch.home : cs.slot, at: next }); ctx.goTo(next, null); return; }
    if (watch && ctx.peers().some((p) => p.slot === watch.home)) { ctx.goTo(watch.home, 'hunt-summary'); return; }
  }
  wm.open('hunt-summary');
}
