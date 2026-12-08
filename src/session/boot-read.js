// ════════════════════════════════════════════════════════════════════════
// src/session/boot-read.js — WHAT ONE hr_boot ANSWER SAYS (supabase/migrations/1183-boot-one-read.sql).
//
// hr_boot(p_slots, p_view, p_roster) is the page's start read (the roster, every open hero whole, the social snapshot) and a return's
// read (the heroes back on screen). It answers { ok, now, hero_slots, account, heroes: { "<slot>": <hr_load's answer for it> },
// seeded: { "<slot>": version }, social? }. bootOf turns it into what the roster and the heroes already read: ONE hr_load-shaped server
// answer a slot ({ ok, status, body }), so roster-read.js judges every row as it judged hr_load's, and the slots whose answer is now
// their push's base (seeded: CharacterSession.seed). An answer that is not the server's word (the network, a refusal, a rate limit) is
// no boot: null, and every slot stays what it last was (roster-read.js `unknown`, CLAUDE.md §6). Pure.
// ════════════════════════════════════════════════════════════════════════
import { SESSION_CONFIG } from './config.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** One slot the boot did not answer for: no word on it (roster-read.js saidOf is false), never "no hero". */
const UNANSWERED = Object.freeze({ ok: false, status: 0, error: 'unanswered', body: null });

/**
 * The boot answer read, or null when the server did not answer with one.
 * @param {{ ok: boolean, status?: number, body?: any }} ans  the server link's answer to hr_boot
 * @returns {null | { heroSlots: any, account: object|null, heroes: Map<number, object>, seeded: Map<number, number>, social: object|null,
 *   answerOf: (slot: number) => { ok: boolean, status: number, body: any } }}
 */
export function bootOf(ans, cfg = SESSION_CONFIG) {
  const b = ans && ans.ok && isObj(ans.body) ? ans.body : null;
  if (!b || b.ok !== true || !isObj(b.heroes)) return null;
  const heroes = new Map(), seeded = new Map();
  for (const [k, v] of Object.entries(b.heroes)) {
    const slot = Number(k);
    if (Number.isInteger(slot) && slot >= 0 && slot <= cfg.maxSlot && isObj(v)) heroes.set(slot, v);
  }
  /* seeded only at the version its own answer carries: anything else names no copy this page holds */
  if (isObj(b.seeded)) for (const [k, v] of Object.entries(b.seeded)) {
    const slot = Number(k);
    if (heroes.has(slot) && Number.isSafeInteger(v) && heroes.get(slot).ok === true && heroes.get(slot).version === v) seeded.set(slot, v);
  }
  const status = Number.isInteger(ans.status) ? ans.status : 200;
  return { heroSlots: b.hero_slots, account: isObj(b.account) ? b.account : null, heroes, seeded, social: isObj(b.social) ? b.social : null,
    answerOf: (slot) => (heroes.has(slot) ? { ok: true, status, body: heroes.get(slot) } : UNANSWERED) };
}
