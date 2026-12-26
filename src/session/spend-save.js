// ════════════════════════════════════════════════════════════════════════
// src/session/spend-save.js — GOLD SPENT IN TOWN NEVER ENDS A HUNT BEFORE THE PRESS.
//
// The purse is the ACCOUNT's (2026-12-15-account-gold.sql), and a hunt that buys its supplies from the store pays from it. The server saves a
// watched hunt up to 90 s behind the screen (hunt-settle.js HUNT_FLUSH_MS) and plays the unsaved stretch with the purse as it is THEN. So a
// purchase that took the purse under what the hunt spends ended it at its last save, 30 to 60 s before the purchase, and the time already
// watched was taken back.
//   SP-1 A press that spends gold first saves the account's open hunts that buy from the store: one ask a hunt (heroes of one party share it).
//   SP-2 The press waits for those saves WAIT_MS at most, and goes on whatever they answer: a save is a courtesy, never a gate.
//   SP-3 A hunt saved this way under AGAIN_MS ago is not asked again (the server's own floor between two saves), so buying ten things asks once.
// Timing only: the server prices the press and ends the hunt by its own rules, as before.
// ════════════════════════════════════════════════════════════════════════
import { huntOpenIn } from './roster-read.js';
import { settingsOf } from './hunt-sections.js';

export const SPEND_SAVE = Object.freeze({ WAIT_MS: 2500, AGAIN_MS: 15000 });

/* The presses that take gold from the purse (a new one is added here; one left out plays as it did before). */
const SPENDS = new Set([
  'shop_buy', 'unlock_buy', 'market_buy', 'market_piece_buy', 'market_list', 'market_piece_list', 'market_want_place', 'market_want_piece_place',
  'hr_bench_buy_shown', 'hr_blessing_buy', 'hr_boss_call', 'hr_cache_open', 'hr_cache_open_best', 'hr_cache_open_many', 'hr_carry_over', 'hr_clan_found', 'hr_crier_send',
  'hr_faction_swap_start', 'hr_farm_upgrade_plot', 'hr_guide_hire', 'hr_hall_work_buy', 'hr_hallmark', 'hr_hero_colors_set', 'hr_hero_rename',
  'hr_house_dummy_unlock', 'hr_imbue_apply', 'hr_jewel_reforge', 'hr_mount_buy', 'hr_offer_send', 'hr_signature_upgrade', 'hr_storage_chest_build', 'hr_talent_reset',
  'hr_temper_rank', 'hr_temper_seat', 'hr_time_buy', 'hr_title_buy', 'hr_town_show', 'hr_town_works_give', 'hr_trade_job_start', 'hr_trade_order_start',
  'hr_training_gear_buy', 'hr_training_start', 'hr_trait_reroll', 'hr_weapon_glow_buy',
]);

/** Does this verb take gold from the purse? Pure. */
export const spendsGold = (/** @type {unknown} */ verb) => SPENDS.has(String(verb));

const ASKED = new WeakMap();   // a hero's session -> when this last asked its save

/**
 * Save the open hunts a purchase could cut short; null when there is none to wait for (the press goes out in the same turn).
 * @param {Iterable<any>} chars  the account's open heroes
 * @param {unknown} verb
 * @param {{ now?: () => number, setTimer?: (fn: () => void, ms: number) => any, clearTimer?: (t: any) => void }} [o]  the account's clocks
 * @returns {Promise<void> | null}
 */
export function saveBeforeSpend(chars, verb, o = {}) {
  if (!spendsGold(verb)) return null;
  const setTimer = o.setTimer || ((fn, ms) => setTimeout(fn, ms)), clearTimer = o.clearTimer || ((t) => clearTimeout(t));
  const now = o.now ? o.now() : performance.now(), rooms = new Set(), out = [];
  for (const cs of chars) {
    const h = cs.read('hunt'), s = huntOpenIn(h) ? settingsOf(cs) : null;
    if (!s || s.supplySource !== 'store') continue;
    const room = h.instance && h.instance.id ? h.instance.id : h.session_id;
    if (rooms.has(room)) continue;
    rooms.add(room);
    if (now - (ASKED.has(cs) ? ASKED.get(cs) : -Infinity) < SPEND_SAVE.AGAIN_MS) continue;
    ASKED.set(cs, now);
    out.push(Promise.resolve(cs.hello()).catch(() => false));
  }
  if (!out.length) return null;
  return new Promise((done) => {
    const t = setTimer(() => done(), SPEND_SAVE.WAIT_MS);
    Promise.all(out).then(() => { clearTimer(t); done(); });
  });
}
