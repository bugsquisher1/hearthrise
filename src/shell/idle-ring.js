// ════════════════════════════════════════════════════════════════════════
// src/shell/idle-ring.js — THE HUNTS BUTTON GLOWS WHILE A NEW PLAYER STANDS IDLE (Tyler 2026-12-26: "you need like a glowing square if
// you're just sitting idle"). A player who pressed every tip away stood in town with nothing lit and nothing said.
//
//   noteIdle(ctx, card, ring)   on the shell's coach pass: is it lit now? True when that changed, so the icon row is drawn again
//   idleLit(cs)                 what the icon row draws (launcher.js)
// One lit thing at a time: while a tip rings a control this one is dark. With tips off it still lights. Display scratch per
// character: it gates, spends and stores nothing.
// ════════════════════════════════════════════════════════════════════════
import { huntOf, staminaOf } from '../session/hunt-sections.js';
import { openJobOf } from '../session/trade-sections.js';
import { bossEnding } from '../session/boss-hold.js';
import { firstTownOf } from './coach-rest.js';
import { coachCovered, offerOwnsCoach } from './launcher-coach.js';

/** How long nothing may be lit before Hunts is: with no tip up, and with one up that is still being read. */
export const IDLE_MS = 3000, IDLE_READING_MS = 20000;
/* the least stamina a hunt is worth starting on */
const STAMINA_MS = 30 * 60000;
/** @type {WeakMap<object, { since: number, tip: string, lit: boolean }>} */
const SEEN = new WeakMap();

const hunts = (cs) => { const h = huntOf(cs); return !!h && !h.ended; };
/** Has the player on screen nothing going on: a new hero in town with stamina to hunt, no job, none of the player's heroes out, and no Hunt Report about to
    open on the boss that just fell? */
export function idleNow(ctx) {
  const cs = ctx.character, st = cs ? staminaOf(cs) : null;
  return !!st && st.shownMs >= STAMINA_MS && firstTownOf(cs) && !openJobOf(cs) && !ctx.peers().some(hunts)
    && !bossEnding(cs, Date.now()) && !coachCovered(ctx.wm) && !offerOwnsCoach(ctx);
}

export const idleLit = (cs) => !!(cs && (SEEN.get(cs) || {}).lit);

export function noteIdle(ctx, card, ring) {
  const cs = ctx.character;
  if (!cs) return false;
  const was = SEEN.get(cs), wasLit = idleLit(cs), now = ctx.now(), tip = card ? card.id : '';
  if (ring || !idleNow(ctx)) { SEEN.delete(cs); return wasLit; }
  const s = was && was.tip === tip ? was : { since: now, tip, lit: false };
  s.lit = now - s.since >= (card ? IDLE_READING_MS : IDLE_MS);
  SEEN.set(cs, s);
  return s.lit !== wasLit;
}
