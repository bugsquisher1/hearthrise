// ════════════════════════════════════════════════════════════════════════
// src/session/roster-read.js — WHAT ONE hr_load ANSWER SAYS OF A HERO SLOT, AND ONE THAT SAYS NOTHING.
//
// AN ANSWER THAT DID NOT COME IS NOT "NO HERO" (QA pass 13 P1: one failed read drew a Level 12 hero as "Empty slot", Create hero
// beside it, until a reload). The server has three words for a slot: a hero, a hero to be named (needs_name), none (no_character).
// Anything else (the network, a server error, a rate limit) leaves the slot `unknown`: what it last said stands, and AskAgain
// spaces the next ask (CLAUDE.md §6: never evict on uncertainty). Pure but for AskAgain's timers.
// Two more reads of an answer the account session takes (moved from account-session.js, v0.3.36): accountLimitOf, the server's
// play-at-once limit, and huntOpenIn, whether a `hunt` section holds a hunt open.
// ════════════════════════════════════════════════════════════════════════
import { SESSION_CONFIG } from './config.js';
import { levelOf, outfitOf } from './character-sections.js';
import { heroSprite } from './hero-look.js';
import { assignmentOf } from './party-sections.js';
import { recruitsOf } from './recruit-sections.js';

/* A read the server did not answer is asked again after these, the last over and over. Waits on this page, no rule of the game. */
const AGAIN_MS = Object.freeze([1000, 2000, 4000, 8000]);
/** How many more times a hero's first read is asked before its open answers 'error'. */
export const FIRST_READ_TRIES = AGAIN_MS.length;

/** The waits between asks, each cut short when the server can be reached again (wake). */
export class AskAgain {
  /** @param {{ setTimer?: Function, clearTimer?: Function }} timers */
  constructor(timers) {
    this._set = timers.setTimer || ((fn, ms) => setTimeout(fn, ms));
    this._clear = timers.clearTimer || ((t) => clearTimeout(t));
    this._waits = new Set();
  }

  /** The wait before ask `n` (from 0). */
  wait(n) {
    return new Promise((done) => {
      const end = () => { this._clear(timer); this._waits.delete(end); done(); };
      const timer = this._set(end, AGAIN_MS[Math.min(n, AGAIN_MS.length - 1)]);
      this._waits.add(end);
    });
  }

  wake() { for (const end of Array.from(this._waits)) end(); }
}

/** A roster row's hero, from one hr_load answer: its name, Level (the server's own, the answer's `level`
    block: character-sections.js levelOf, never this build's curve), the ACCOUNT purse it read (state.gold at version state.gold_v:
    the same gold on every hero) and what it is doing when that is more than standing idle in town
    ("Hunting in Mill Cellar", "In town, fishing at the Shrimp Spot": party-sections.js assignmentOf, the
    words the character strip uses), or nulls. Pure. */
export function heroOf(body) {
  if (!body || body.ok !== true) return { name: null, level: null, gold: null, goldV: null, doing: null, look: null, recruits: undefined, said: null };
  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 40) : null;
  const st = body.state && typeof body.state === 'object' ? body.state : {};
  const read = { read: (k) => body[k] };
  const lv = levelOf(read);
  return { name, level: lv ? lv.level : null,
    gold: Number.isSafeInteger(st.gold) && st.gold >= 0 ? st.gold : null,
    goldV: Number.isSafeInteger(st.gold_v) && st.gold_v >= 0 ? st.gold_v : null,
    /* The picker said only "Level 2 · Play" for a hero mid-hunt (core-loop play 2026-10-30; board 10-28 P3). */
    doing: doingOf(body),
    /* What the hero wears, the World's own sprite and colors (hero-look.js), for its portrait on the list (UI audit 2026-11-18). */
    look: { sprite: heroSprite(read), base: (outfitOf(read) || {}).base || null },
    /* The recruit press the server offers the account (recruit-sections.js recruitsOf: the same on every hero), null when it said none,
       undefined when the answer carried no word on it: the characters screen points at the press or opens the empty slots (slot-offer.js). */
    recruits: 'recruits' in body ? recruitsOf(read) : undefined,
    /* the answer itself, for what only the new hero select reads of it (roster-visit.js) */
    said: body };
}

/* What an hr_load answer says its hero is doing, in the strip's words; null when idle in town or unread. */
function doingOf(body) {
  const read = { read: (k) => body[k] };
  const a = assignmentOf(read);
  if (a.kind === 'hunting') return a.text;
  return a.kind === 'busy' ? a.text : null;
}

/** Is this answer the server's word on a slot? */
export function saidOf(ans) {
  const b = ans && ans.ok ? ans.body : null;
  return !!b && (b.ok === true || b.error === 'no_character' || b.error === 'needs_name');
}

/** One roster row: what `ans` says of `slot`, or, when it says nothing, the row `had` before, marked unknown. */
export function rowOf(slot, ans, had) {
  if (!saidOf(ans)) return Object.assign({ slot, exists: false, unnamed: false }, heroOf(null), had, { unknown: true });
  return Object.assign({ slot, exists: ans.body.ok === true, unnamed: ans.body.error === 'needs_name' }, heroOf(ans.body));
}

/** The owned slots an envelope's `hero_slots` names, bounded to the server's range. */
export function ownedSlots(heroSlots, cfg = SESSION_CONFIG) {
  const out = new Set([0]);
  if (Array.isArray(heroSlots)) for (const s of heroSlots) if (Number.isInteger(s) && s >= 0 && s <= cfg.maxSlot) out.add(s);
  return Array.from(out).sort((a, b) => a - b);
}

/** `account.max_concurrent`, the server's concurrent-play limit, from one read key, or null when unstated. Pure. */
export function accountLimitOf(read) {
  const a = read('account');
  return a && typeof a === 'object' && Number.isInteger(a.max_concurrent) && a.max_concurrent >= 1 && a.max_concurrent <= 8 ? a.max_concurrent : null;
}

/** Does a `hunt` section say the server holds a hunt OPEN? The section names the newest session
    even after it ended (hr_hunt_section_view: `ended: true`), so its presence alone is not hunting:
    a hero back from a hunt stands in town again. Pure. */
export function huntOpenIn(h) {
  return !!h && typeof h === 'object' && typeof h.session_id === 'string' && h.ended !== true;
}
