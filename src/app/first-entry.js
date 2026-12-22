// ════════════════════════════════════════════════════════════════════════
// src/app/first-entry.js — THE FIRST MINUTE: A NEW HERO STANDS AT THE GREAT HEARTH, ITS FIRST TASK TAKEN.
//
// The owner, 2026-12-22: a player's first entry to the game is in town, at the Hearth. The server puts the hero there
// (src/data/world/stations.js hearth_square, its front row). It replaces the first entry of 2026-12-07, which opened a
// new hero inside the Mill Cellar. What that entry was for stays: Tamsin's rat task is taken for the player, so the
// coach's first card is the hunt itself (src/data/hunt-tutorial.js `to_the_cellar`), and its kills count from the first rat.
//
// NOTHING HERE IS AUTHORITY. It sends the one intent a player would press, Tamsin's take (hr_tally_accept, in town). The
// server checks it as it checks any press; a refusal leaves her own card up first (`tamsins_rats`). It runs only from the
// creation step's own yes (boot.js done), never on a reload or for a hero already made.
// ════════════════════════════════════════════════════════════════════════

import { settingsOf } from '../session/hunt-sections.js';
import { tallyOf } from '../session/tally-sections.js';
import { takeTask } from '../session/tally-intents.js';
import { equipmentOf } from '../session/item-sections.js';
import { wornWeightOf } from '../core/upgrade-pick.js';
import { WEIGHT_FOR_ROLE } from '../data/hunt-roles.js';
import { tallyTask } from '../data/tally-tasks.js';

/* The task taken for a new hero (src/data/tally-tasks.js), hunted in the Mill Cellar (tests/first-minute.mjs). */
export const FIRST_TASK = 'cellar_giant_rats';

/** The armor weight Tamsin is told on the first take: what the hero wears, else what its way to fight suits. Pure. */
export function firstWeight(cs) {
  return wornWeightOf(equipmentOf(cs)) || WEIGHT_FOR_ROLE[(settingsOf(cs) || {}).role] || null;
}

/** Take the rat task for a hero just made: { ok, took }. A task already held asks nothing. */
export async function takeFirstTask(account, cs) {
  if (!account || !cs) return { ok: false, took: false };
  const tl = tallyOf(cs);
  if (!tallyTask(FIRST_TASK) || (tl && tl.held.some((x) => x.task === FIRST_TASK))) return { ok: true, took: false };
  const r = await takeTask(account, cs, FIRST_TASK, tl && tl.weight ? null : firstWeight(cs));
  return { ok: !!(r && r.ok), took: !!(r && r.ok) };
}

/* THE FIRST SCREEN NEVER WAITS ON A LOST ANSWER: past this the game opens on what the server holds. */
export const FIRST_WAIT_MS = 6000;

/** takeFirstTask, waited on for at most FIRST_WAIT_MS (`later(fn, ms)`: the page's timer). Never throws; null when it gave up waiting. */
export function firstTaskWithin(account, cs, later, ms = FIRST_WAIT_MS) {
  return new Promise((done) => {
    later(() => done(null), ms);
    takeFirstTask(account, cs).then(done, () => done(null));
  });
}
