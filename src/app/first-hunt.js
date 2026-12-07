// ════════════════════════════════════════════════════════════════════════
// src/app/first-hunt.js — THE FIRST MINUTE: A NEW HERO LANDS IN THE MILL CELLAR, ALREADY FIGHTING.
//
// The designer, 2026-12-07 (lane/first-minute): the first five minutes ask for nothing. Create hero's yes
// is the last press: the hero opens in the Mill Cellar with Tamsin's rat task already taken, and town is
// first seen on the Cellar's end card at Level 5. A competitor study found players stay with an onboarding
// that asks for nothing at first and shows one finish line (the hunt bar's step strip, hunt-topbar.js).
//
// NOTHING HERE IS AUTHORITY. It sends the two intents a player would press, in the order a player would:
// Tamsin's take (hr_tally_accept, in town) and then Enter (hr_hunt_enter). The server checks both as it
// checks any press; a refusal leaves the hero in town with the coach's card, as before. It runs only from
// the creation step's own yes (boot.js done), never on a reload or for a hero already made.
// ════════════════════════════════════════════════════════════════════════

import { huntOf, settingsOf } from '../session/hunt-sections.js';
import { tallyOf } from '../session/tally-sections.js';
import { takeTask } from '../session/tally-intents.js';
import { bagOf, equipmentOf } from '../session/item-sections.js';
import { wornWeightOf } from '../core/upgrade-pick.js';
import { WEIGHT_FOR_ROLE } from '../data/hunt-roles.js';
import { tallyTask } from '../data/tally-tasks.js';
import { packFor } from '../shell/hunt-list.js';

/* The first hunt and the task taken for it (src/data/tally-tasks.js; tests/first-minute.mjs holds them to the same ground). */
export const FIRST_HUNT = 'mill_cellar';
export const FIRST_TASK = 'cellar_giant_rats';

/** The armor weight Tamsin is told on the first take: what the hero wears, else what its way to fight suits. Pure. */
export function firstWeight(cs) {
  return wornWeightOf(equipmentOf(cs)) || WEIGHT_FOR_ROLE[(settingsOf(cs) || {}).role] || null;
}

/**
 * Take the rat task and enter the Cellar for a hero just made. { ok, took, entered, error? }: entered is the server's yes on
 * the hunt; a hunt already open is left alone (ok, nothing sent). The take failing never stops the hunt.
 */
export async function startFirstHunt(account, cs) {
  if (!account || !cs) return { ok: false, took: false, entered: false, error: 'no_hero' };
  const h = huntOf(cs);
  if (h && !h.ended) return { ok: true, took: false, entered: false };
  const tl = tallyOf(cs);
  let took = false;
  if (tallyTask(FIRST_TASK) && !(tl && tl.held.some((x) => x.task === FIRST_TASK))) {
    const r = await takeTask(account, cs, FIRST_TASK, tl && tl.weight ? null : firstWeight(cs));
    took = !!(r && r.ok);
  }
  const s = settingsOf(cs);
  const e = await cs.enterHunt(FIRST_HUNT, packFor(bagOf(cs)), s && Number.isInteger(s.preset) ? s.preset : 0);
  return { ok: !!(e && e.ok), took, entered: !!(e && e.ok), error: e && !e.ok ? e.error || 'refused' : undefined };
}

/* THE FIRST SCREEN NEVER WAITS ON A LOST ANSWER: past this the game opens on what the server holds (town, or the hunt if the enter landed). */
export const FIRST_WAIT_MS = 6000;

/** startFirstHunt, waited on for at most FIRST_WAIT_MS (`later(fn, ms)`: the page's timer). Never throws; null when it gave up waiting. */
export function firstHuntWithin(account, cs, later, ms = FIRST_WAIT_MS) {
  return new Promise((done) => {
    later(() => done(null), ms);
    startFirstHunt(account, cs).then(done, () => done(null));
  });
}
