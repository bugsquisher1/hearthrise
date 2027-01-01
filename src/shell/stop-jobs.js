// ════════════════════════════════════════════════════════════════════════
// src/shell/stop-jobs.js — WHY A HUNT CAN'T START, EACH REASON WITH THE PRESS THAT ENDS IT (beta audit 2026-12-18; owner 2026-12-23).
//
// The Hunts page's foot says it right over Start: a hero in training with Stop Training, heroes at jobs with Stop Job. A job's Stop is one a hero,
// the server's, as the Work window's own (trade-intents.js stopTradeJobs): the goods made stay, the rest comes back with its fee. Training's is
// the hunt's own leave, as the Training window's (training-intents.js stopTraining, kept off the first load). Neither asks first there, nor here. Start is then the player's to press.
//   holdsHtml()                              the lines (built once, in the foot)
//   yardHold(cs, hunt)                       "Fingerguns is training. Stop the training first.", or ''; with `hunt` set as its next hunt, that it starts after. Pure
//   patchHolds(det, ctx, v)                  v: { only (a reason no press here ends: said alone), yard, job, party (a party's start), pending, held (startHeld), boss (its Boss tab is open:
//                                            no Start Without, which starts the ground's own hunt: review 2026-12-31) }
//   stopJobWords(cs, peers, party)          the Stop Job press's words for another door held by a job (Training, the Tower, the Catacombs), or '' with no own job to end. Pure
//   doorHolds(cs, peers)                     the same for a door that takes every hero of the party or none (the Tower, the Catacombs): a line a reason, naming every own hero it holds. Pure
//   actStopYard(ctx, sc, repaint)            its Stop Training: every one of them
//   stopAtDoor(ctx, act, run)                a line's press by its `act`, through a window's own door `run(send, busy, done)` (the World Boss, the Clan Boss)
//   actStopJobs(ctx, sc, repaint, party) / actStopTraining(ctx, sc, repaint)     the presses
//   stopHeroJob(account, cs, run)            the same press for one hero, sent through a window's own door `run(send, busy, done)` (Carry Over)
//   startsWithout(cs, heroes)                the heroes a leader's party can start without: at jobs, the leader free; else none. Pure
//   actStartWithout(ctx, sc, repaint, go)    THE OTHER WAY OUT (four-hero review 2026-12-24: two at work kept two from hunting unless each left the party by hand, ten presses):
//                           those heroes leave the party, their jobs run on, and `go` presses Start for the rest, with its own asks. Invite All forms the party again
// ════════════════════════════════════════════════════════════════════════
import { jobHolders, leaderJobHolds, ownSeats, partyJobBlock } from './job-words.js';
import { outHunting, trainsNow } from './training-words.js';
import { openJobOf } from '../session/trade-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { companyPlanOf } from '../session/company-sections.js';
import { nameOf } from '../session/item-sections.js';
import { runIntent, startHeld } from './intent-words.js';
import { andWords } from '../data/party-words.js';
import { text, prop, attr, cls } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { trainingOf } from '../data/training.js';
import { stopTradeJobs } from '../session/trade-intents.js';
import { stopTraining } from '../session/training-intents.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { leaveAtJobs } from '../session/party-intents.js';

export const holdsHtml = () => '<div class="hw-enter-holds" hidden>' + ['stop-training', 'stop-jobs'].map((act) => '<div hidden><p class="hw-enter-why"></p><button type="button" class="hh-tool" data-hs-act="' + act + '" hidden></button>' + (act === 'stop-jobs' ? '<button type="button" class="hh-tool" data-hs-act="start-without" title="' + t('work.block_without_tip') + '" hidden></button>' : '') + '</div>').join('') + '</div>';

const leaves = (cs) => typeof cs.leaveAt === 'function' && cs.leaveAt() !== null;

export function yardHold(cs, hunt) {
  const co = companyPlanOf(cs);
  return !trainsNow(cs) ? '' : leaves(cs) ? t('training.busy_stop') : co && hunt && co.planHunt === hunt ? t('training.hold_next', { name: nameOf(cs) || t('away.your_hero') })
    : t('training.hold', { count: 1, list: nameOf(cs) || t('away.your_hero') });
}

export function startsWithout(cs, heroes) {
  const mine = partyMembershipOf(cs);
  return !!mine && mine.isLeader && !heroes.includes(cs) ? heroes : [];
}

const allDone = (heroes) => heroes.length > 0 && heroes.every((h) => openJobOf(h).due);
const pressWords = (heroes) => (heroes.length ? t(allDone(heroes) ? 'work.block_collect' : 'work.block_stop', { count: heroes.length }) : '');
export const stopJobWords = (cs, peers, party) => pressWords(jobHolders(cs, peers, party));

function line(box, words, press) {
  const b = box.children[1];
  prop(box, 'hidden', !words);
  text(box.firstElementChild, words);
  prop(b, 'hidden', !press);
  text(b, press);
}

export function patchHolds(det, ctx, v) {
  const box = det.querySelector('.hw-enter-holds'), [first, second] = box.children, cs = ctx.character, stood = box.hidden ? 0 : box.offsetHeight;
  const yard = v.only ? '' : v.yard, heroes = !v.only && v.job ? jobHolders(cs, ctx.peers(), v.party) : [];
  /* every one of them finished: the press collects (town review: "Stop job" offered on a job already done) */
  const done = allDone(heroes);
  line(first, v.only || yard, yard && !leaves(cs) ? t('training.press_stop') : '');
  line(second, v.only ? '' : v.job, pressWords(heroes));
  const rest = v.party && !v.boss && !done ? startsWithout(cs, heroes) : [], without = second.lastElementChild, who = (h) => nameOf(h) || t('away.your_hero');
  if (rest.length) text(second.firstElementChild, t('work.block_without_why', { count: rest.length, list: andWords(rest.map(who)) }));   // two ways on, so no "Stop their jobs first"
  cls(second, 'is-two', rest.length > 0);
  prop(without, 'hidden', !rest.length);
  text(without, rest.length ? t('work.block_without', { count: rest.length, name: who(rest[0]) }) : '');
  /* the yard's hour is paid up front, the house dummy's is free */
  attr(first.children[1], 'title', yard && (trainingOf(huntOf(cs).huntId) || {}).place === 'yard' ? t('training.stop_tip') : null);
  for (const b of box.querySelectorAll('button')) prop(b, 'disabled', b === without ? !!v.held || !!yard : !!v.pending);   // training is ended first
  const none = first.hidden && second.hidden;
  if (none && stood && !box.style.minHeight) keepRoom(det, box, stood);
  if (!none && box.style.minHeight) box.style.minHeight = '';
  prop(box, 'hidden', none && !box.style.minHeight);
}

/* The press went and Bold came up under the pointer (2026-12-27, 23): its row keeps its room until the pointer leaves the ground's side. */
function keepRoom(det, box, px) {
  if (!det.matches(':hover')) return;
  box.style.minHeight = px + 'px';
  det.addEventListener('pointerleave', () => { box.style.minHeight = ''; prop(box, 'hidden', Array.from(box.children).every((e) => e.hidden)); }, { once: true });
}

function actStopTraining(ctx, sc, repaint) {
  runIntent(sc, repaint, () => ctx.character.leaveHunt(), t('training.busy_stop'), () => '', ctx.character);
}

/* Tyler 2026-12-27, "tower doesn't tell me why i can't join it": the door read the hero on screen alone and named nobody. */
const names = (heroes) => andWords(heroes.map((h) => nameOf(h) || t('away.your_hero')));
export function doorHolds(cs, peers) {
  const own = ownSeats(cs, peers), out = own.filter(outHunting), yard = own.filter(trainsNow), stay = yard.filter((h) => !leaves(h)), job = partyJobBlock(cs, peers), holds = [];
  if (out.length) holds.push({ words: t('tower.hold_hunting', { count: out.length, list: names(out) }) });
  if (yard.length) holds.push(stay.length ? { words: t('training.hold', { count: stay.length, list: names(stay) }), act: 'stop-training', press: t('training.press_stop') } : { words: t('training.busy_stop') });
  if (job) holds.push({ words: job, act: 'stop-jobs', press: stopJobWords(cs, peers, true), leave: leaderJobHolds(cs, peers, job) });
  return holds;
}
const endYard = (cs, peers, run) => {
  const heroes = ownSeats(cs, peers).filter((h) => trainsNow(h) && !leaves(h));
  if (heroes.length) run(async () => { const all = await Promise.all(heroes.map(stopTraining)); return all.find((r) => !r.ok) || { ok: true }; }, t('training.busy_stop'), () => '');
};
export const actStopYard = (ctx, sc, repaint) => endYard(ctx.character, ctx.peers(), (send, busy, done) => runIntent(sc, repaint, send, busy, done, ctx.character));

const endJobs = (account, heroes, run) => {
  const done = allDone(heroes);
  run(() => stopTradeJobs(account, heroes), t(done ? 'work.job_collecting' : 'work.job_stopping'), () => t(done ? 'work.job_collected' : 'work.job_stopped'));
};
export function stopAtDoor(ctx, act, run) {
  const cs = ctx.character, peers = ctx.peers();
  if (act === 'stop-training') endYard(cs, peers, run); else endJobs(ctx.account, jobHolders(cs, peers, true), run);
}
export const stopHeroJob = (account, cs, run) => { if (openJobOf(cs)) endJobs(account, [cs], run); };

export function actStopJobs(ctx, sc, repaint, party) {
  const cs = ctx.character;
  endJobs(ctx.account, jobHolders(cs, ctx.peers(), party), (send, busy, done) => runIntent(sc, repaint, send, busy, done, cs));
}

/* `from`: the hero on screen at the press. One that waited for a save does nothing once another is shown. */
function actStartWithout(ctx, sc, repaint, go, from = ctx.character) {
  if (ctx.character !== from) return;
  if (sc.saving && !sc.pending) { sc.saving.go = () => actStartWithout(ctx, sc, repaint, go, from); return; }   // the Depth Limit just picked is saved first
  if (sc.pending) { if (!startHeld(sc)) { sc.next = () => actStartWithout(ctx, sc, repaint, go, from); repaint(); } return; }   // it goes once the small change is saved (intent-words.js runQuick)
  const cs = ctx.character, heroes = startsWithout(cs, jobHolders(cs, ctx.peers(), true));
  if (heroes.length) runIntent(sc, repaint, () => leaveAtJobs(ctx.account, cs, heroes), t('hunts.moving'), () => '', cs).then((r) => { if (r && r.ok) go(true); });
}

/** The holds' other presses by their act: each takes (ctx, sc, repaint, go), `go` the start itself. */
export const HOLD_ACTS = Object.freeze({ 'stop-training': actStopTraining, 'start-without': actStartWithout });
