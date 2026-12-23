// ════════════════════════════════════════════════════════════════════════
// src/shell/stop-jobs.js — ONE PRESS BESIDE "X ARE WORKING" THAT STOPS THE JOBS HOLDING ENTER (beta audit 2026-12-18).
//
// One Stop a hero, the server's, as the Work window's own (trade-intents.js stopTradeJobs): the goods made stay, the rest comes back with its
// fee, so nothing is asked first. Enter is then the player's to press.
//   patchStopJobs(det, ctx, party, held)     the press under the line, shown while a job is why Enter is off (`held`); `party`: a party's start
//   actStopJobs(ctx, sc, repaint, party)     the press
// ════════════════════════════════════════════════════════════════════════
import { jobHolders } from './job-words.js';
import { openJobOf } from '../session/trade-sections.js';
import { runIntent } from './intent-words.js';
import { text, prop } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { stopTradeJobs } from '../session/trade-intents.js';

export function patchStopJobs(det, ctx, party, held) {
  const stop = det.querySelector('[data-hs-act="stop-jobs"]'), heroes = held ? jobHolders(ctx.character, ctx.peers(), party) : [], n = heroes.length;
  /* every one of them finished: the press collects (town review: "Stop job" offered on a job already done) */
  const done = n > 0 && heroes.every((h) => openJobOf(h).due);
  prop(stop, 'hidden', !n);
  text(stop, n ? t(done ? 'work.block_collect' : 'work.block_stop', { count: n }) : '');
}

export function actStopJobs(ctx, sc, repaint, party) {
  const cs = ctx.character, heroes = jobHolders(cs, ctx.peers(), party);
  const done = heroes.length > 0 && heroes.every((h) => openJobOf(h).due);
  runIntent(sc, repaint, () => stopTradeJobs(ctx.account, heroes), t(done ? 'work.job_collecting' : 'work.job_stopping'), () => t(done ? 'work.job_collected' : 'work.job_stopped'), cs);
}
