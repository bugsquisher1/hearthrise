// ════════════════════════════════════════════════════════════════════════
// src/shell/stop-jobs.js — WHY A HUNT CAN'T START, EACH REASON WITH THE PRESS THAT ENDS IT (beta audit 2026-12-18; owner 2026-12-23).
//
// The Hunts page's foot says it right over Start: a hero in training with Stop Training, heroes at jobs with Stop Job. A job's Stop is one a hero,
// the server's, as the Work window's own (trade-intents.js stopTradeJobs): the goods made stay, the rest comes back with its fee. Training's is
// the hunt's own leave, as the Training window's (training-intents.js stopTraining, kept off the first load). Neither asks first there, nor here. Start is then the player's to press.
//   holdsHtml()                              the lines (built once, in the foot)
//   yardHold(cs, hunt)                       "Fingerguns is training. Stop the training first.", or ''; with `hunt` set as its next hunt, that it starts after. Pure
//   patchHolds(det, ctx, v)                  v: { only (a reason no press here ends: said alone), yard, job, party (a party's start), pending }
//   actStopJobs(ctx, sc, repaint, party) / actStopTraining(ctx, sc, repaint)     the presses
// ════════════════════════════════════════════════════════════════════════
import { jobHolders } from './job-words.js';
import { trainsNow } from './training-words.js';
import { openJobOf } from '../session/trade-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { companyPlanOf } from '../session/company-sections.js';
import { nameOf } from '../session/item-sections.js';
import { runIntent } from './intent-words.js';
import { text, prop, attr } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { trainingOf } from '../data/training.js';
import { stopTradeJobs } from '../session/trade-intents.js';

export const holdsHtml = () => '<div class="hw-enter-holds" hidden>' + ['stop-training', 'stop-jobs'].map((act) => '<div hidden><p class="hw-enter-why"></p><button type="button" class="hh-tool" data-hs-act="' + act + '" hidden></button></div>').join('') + '</div>';

const leaves = (cs) => typeof cs.leaveAt === 'function' && cs.leaveAt() !== null;

export function yardHold(cs, hunt) {
  const co = companyPlanOf(cs);
  return !trainsNow(cs) ? '' : leaves(cs) ? t('training.busy_stop') : co && hunt && co.planHunt === hunt ? t('training.hold_next', { name: nameOf(cs) || t('away.your_hero') })
    : t('training.hold', { count: 1, list: nameOf(cs) || t('away.your_hero') });
}

function line(box, words, press) {
  prop(box, 'hidden', !words);
  text(box.firstElementChild, words);
  prop(box.lastElementChild, 'hidden', !press);
  text(box.lastElementChild, press);
}

export function patchHolds(det, ctx, v) {
  const box = det.querySelector('.hw-enter-holds'), [first, second] = box.children, cs = ctx.character;
  const yard = v.only ? '' : v.yard, heroes = !v.only && v.job ? jobHolders(cs, ctx.peers(), v.party) : [], n = heroes.length;
  /* every one of them finished: the press collects (town review: "Stop job" offered on a job already done) */
  const done = n > 0 && heroes.every((h) => openJobOf(h).due);
  line(first, v.only || yard, yard && !leaves(cs) ? t('training.press_stop') : '');
  line(second, v.only ? '' : v.job, n ? t(done ? 'work.block_collect' : 'work.block_stop', { count: n }) : '');
  /* the yard's hour is paid up front, the house dummy's is free */
  attr(first.lastElementChild, 'title', yard && (trainingOf(huntOf(cs).huntId) || {}).place === 'yard' ? t('training.stop_tip') : null);
  for (const b of [first, second]) prop(b.lastElementChild, 'disabled', !!v.pending);
  prop(box, 'hidden', first.hidden && second.hidden);
}

export function actStopTraining(ctx, sc, repaint) {
  runIntent(sc, repaint, () => ctx.character.leaveHunt(), t('training.busy_stop'), () => '', ctx.character);
}

export function actStopJobs(ctx, sc, repaint, party) {
  const cs = ctx.character, heroes = jobHolders(cs, ctx.peers(), party);
  const done = heroes.length > 0 && heroes.every((h) => openJobOf(h).due);
  runIntent(sc, repaint, () => stopTradeJobs(ctx.account, heroes), t(done ? 'work.job_collecting' : 'work.job_stopping'), () => t(done ? 'work.job_collected' : 'work.job_stopped'), cs);
}
