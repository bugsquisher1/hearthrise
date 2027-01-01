// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/company-pane.js — THE COMPANY'S PLAN ON A GROUND'S PAGE (lane/c-company FB-6; 1051-company-start.sql; designer D-2).
//
// Two of the plan's lines live where a ground is chosen (the Hunts window's page, ./hunts.js), each ONE intent and off until the server
// answers (company-intents.js), the page changing only from the envelope the answer carries:
//   THE GROUND'S SETUP  Go as is the ground's Setup: a press on one of its rows points this ground at that Setup (hr_ground_setup_set), and the
//                       page opens on the ground's own (the server's `hunt_setup`), so the Start and Enter both go as it.
//   THE PLAN'S GROUND   "Go here at the next Start" (hr_hero_plan_set): the next Start sends this hero (or its own party) here instead of where
//                       it hunted last. Pressed again it is undone. The server's `company` section says which ground the plan holds.
//   planHtml()                        the press (built once, in the page's foot)
//   patchPlan(det, ctx, o)            { hunt, pending, armed }: its words and whether it is on; `armed` its ask stands (a ground above the hero
//                                     asks here as Enter does: go-ask.js planAskOf, QA pass 10 F3)
//   actPlan(ctx, sc, repaint, action, el)  the page's presses (PLAN_ACTS: both lines and the Depth Limit); true when the action was this pane's
//   THE DEPTH LIMIT  on a ground of the Danger scale (danger-sections.js onScale) the limit's plates and row (./depth-limit.js) and the depth this hero last
//               held there stand where the tier row stands elsewhere: ONE hr_hunt_depth_limit_set each (danger-intents.js setDepthLimit), sent before
//               Start, marked only from the server's `danger` section. Never the raw step.
//   stanceHtml() / patchStance(det, ctx, o)   { hunt, follower, pending, saving, die, out, back }: the row, built once and patched; hidden off the scale. `die`:
//               what a death takes in the hero's range (hunt-list.js boldDieWords), '' for none; `out` its party out hunting (party-home.js partyOutOf)
// No XP or gold an hour is estimated here (owner 2026-12-22): the page says this hero's own best (hunt-list.js bestWords).
// ════════════════════════════════════════════════════════════════════════
import { text, prop, attr, cls } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { uiIron } from '../../render/ui-skin.js';
import { runIntent } from '../intent-words.js';
import { huntOf } from '../../session/hunt-sections.js';
import { keepsLimit } from '../../session/quest-sections.js';
import { huntName } from '../../session/party-sections.js';
import { companyPlanOf } from '../../session/company-sections.js';
import { setHeroPlan } from '../../session/company-intents.js';
import { choseLimit, dangerOf, onScale, depthOf, depthNow, limitOn, limitWord } from '../../session/danger-sections.js';
import { limitFirst, setDepthLimit } from '../../session/danger-intents.js';
import { partyOutOf } from '../../session/party-home.js';
import { lootRoomOf } from '../../session/item-sections.js';
import { LIMIT_PLATES, limitHtml, limitNow, limitStep, limitTyped, patchLimit, platesHtml, wantOf } from './depth-limit.js';
import { asksFirst } from '../armed-ask.js';
import { lateImport } from '../../utils/late-import.js';
import { planAskOf } from '../go-ask.js';
import { trainsNow } from '../training-words.js';

/** The Depth Limit (built once, beside the tier row; hidden off the scale). */
export function stanceHtml() {
  return '<div class="hw-stance" hidden><h4 class="hw-hd-h">' + t('depth.limit') + '</h4><span class="hw-tiers is-on" role="group" aria-label="' + t('depth.limit') + '">'
    + '<span class="hh-segs">' + platesHtml('<button type="button" class="hh-seg"', 'small') + '</span></span>' + limitHtml() + '<p class="hw-stance-note"></p><p class="hw-before-line is-short hw-stance-die"></p><p class="hw-stance-depth"></p></div><button type="button" class="hh-tool hw-limit-fold" data-hs-act="limit-fold" aria-expanded="false" hidden></button>';
}

/** The pick on a scale ground: the server's Depth Limit pressed, and the depth this hero last held here. A member reads its leader's (the server refuses
    its press). Off until the section has come and while a press is out. */
export function patchStance(det, ctx, o) {
  const box = det.querySelector('.hw-stance');
  if (!box) return;
  const on = onScale(o.hunt), fold = det.querySelector('.hw-limit-fold');
  prop(box, 'hidden', !on); if (fold) { const folds = on && !fold.closest('.is-iron'); /* the older phone look alone folds it */ prop(fold, 'hidden', !folds); const shut = fold.getAttribute('aria-expanded') !== 'true'; cls(fold.parentElement, 'is-limit-shut', folds && shut); cls(fold.parentElement, 'is-limit-open', folds && !shut); }
  if (!on) return;
  const d = dangerOf(ctx.character);
  /* the plan's limit is what a press moves; what the hunt under way plays (a death lowers it) is said on the note. A leader home while its own heroes hunt on
     (newcomer audit 2026-12-11 #3) reads the party's open hunt (`o.out`), and a member home while its party hunts here (`o.back`) that hunt's own limit, or
     none where the server says none: a friend's hunt tells no limit (1911-party-hunt-risk.sql) */
  const theirs = o.out && o.out.playing && o.out.playing.hunt === o.hunt ? o.out.playing : null;
  const live = !!d && !!d.playing && d.playing.hunt === o.hunt ? d.playing : theirs;
  const limit = !d ? null : o.follower || o.back ? (live && Number.isInteger(live.limit) ? live.limit : null) : wantOf(limitOn(ctx.character, o.hunt), o.saving);
  for (const b of box.querySelectorAll('[data-to]')) {
    attr(b, 'aria-pressed', String(limit !== null && String(limit) === b.getAttribute('data-to')));
    prop(b, 'disabled', !d || o.pending || o.follower);
  }
  /* every reason the pick is off is said on the line under it (say-why SW-2): a member's limit is its leader's, and before the server's section comes it is being read */
  text(box.querySelector('.hw-stance-note'), o.follower ? (limitWord(live) ? t('hunts.limit_leader', { limit: limitWord(live) }) : t('hunts.stance_leader')) : !d ? t('hunts.stance_reading') : limitNow(d, live) || (limitOn(ctx.character, o.hunt) !== d.limit ? t('depth.limit_new', { n: limit }) : ''));
  text(box.querySelector('.hw-stance-die'), o.die || '');
  prop(box.querySelector('.hw-stance-die'), 'hidden', !o.die);
  /* a phone folds the row away (windows.css): the page under it had 26 px left (reviewed 2026-12-30) */
  if (fold) text(fold, t('depth.limit') + ' ' + (limit ?? ''));
  patchLimit(det, ctx, { hunt: o.hunt, limit, follower: o.follower, pending: o.pending });
  const now = !!live && Number.isInteger(live.step), held = d ? now ? depthNow(live) : depthOf(o.hunt, d.held[o.hunt]) : null;
  text(box.querySelector('.hw-stance-depth'), !d ? '' : held ? t(now ? 'hunts.depth_now' : 'hunts.depth_held', held) : t('hunts.depth_new'));
}

const ROOM_URL = new URL('../make-room.js', import.meta.url).href + new URL(import.meta.url).search;
let room = null;
/** The page's answer line: the Depth Limit's own answer is marked, for the new page draws it beside that head, and so is "Press again to go."
    alone, which its press says by its new words: the new page keeps it for a screen reader (hunts-iron.css). */
export function sayFoot(line, sc, ctx) {
  /* a start refused for a full bag carries the way out (../make-room.js, asked for by the first such answer) */
  const tight = sc.msg ? [] : (sc.going || []).filter((h) => (lootRoomOf(h) || {}).near);   // ...and so does a start with no room for its loot, before it is pressed
  if (!room && (tight.length || (sc.refused && sc.refused.said === sc.msg && /"bag_full"/.test(JSON.stringify(sc.refused.r))))) lateImport(ROOM_URL).then((m) => { room = m; if (line.isConnected) ctx.refresh(line.closest('.hs-win').getAttribute('data-hs-win')); }, () => {});
  if (room) room.sayWithRoom(line, sc, ctx, tight); else text(line, sc.msg);
  attr(line, 'data-of', !sc.msg ? (tight.length ? 'room' : null) : sc.risked === sc.msg ? 'risk' : sc.msg === t('hunts.enter_anyway_hint') ? 'ask' : null);
}

/** The press (built once). */
export function planHtml() {
  return '<button type="button" class="hh-tool hw-plan-here" data-hs-act="plan-here" aria-pressed="false"><span></span><small></small></button>';
}

/** Its words: "Set as Next Hunt", or, once the plan holds this ground, "✓ Next Hunt" (pressed again: undo); what it does is its tooltip. Off until the server's
    section has come, while a press is out, and while this hero hunts here already (its last hunt is what the Start repeats). */
export function patchPlan(det, ctx, o) {
  const b = det.querySelector('[data-hs-act="plan-here"]');
  if (!b) return;
  const cs = ctx.character, co = companyPlanOf(cs), h = huntOf(cs);
  const here = !!co && co.planHunt === o.hunt;
  const last = !!h && h.huntId === o.hunt;
  prop(b, 'hidden', !co || (last && !here));
  attr(b, 'data-hunt', o.hunt);
  attr(b, 'aria-pressed', here ? 'true' : 'false');
  cls(b, 'is-on', here);
  /* ONE STATE ON THE PRESS (critic audit 2026-12-21 P2-3: "Set as Next Hunt" and "Queued for Next Hunt" stood on it together): the action, or once
     set its state, pressed; what the press does is its tooltip: it plans and starts nothing (Tyler 27-1), and Carry on is the press that goes */
  text(b.querySelector('span'), here ? t('hunts.plan_is') : o.armed ? t('controls.set_anyway') : t('hunts.plan_here'));
  text(b.querySelector('small'), '');
  attr(b, 'title', t(here ? 'hunts.plan_clear_tip' : trainsNow(cs) ? 'hunts.plan_train_tip' : uiIron(ctx.doc) ? 'hunts.ir_plan_tip' : 'hunts.plan_tip'));
  prop(b, 'disabled', !co || o.pending);
}

/** Every press this pane draws on a ground's page: the window routes each of them to actPlan. */
export const PLAN_ACTS = Object.freeze(['go-as', 'plan-here', 'limit', 'limit-typed', 'limit-fold']);

/* A PRESS WHILE A DEPTH LIMIT IS BEING SAVED IS KEPT (review 2026-12-23 H71: a limit, then Start Hunt within a third of a second, and the Start was lost
   without a word): the last one pressed is saved after it, and the page's Enter, `sc.saving.enter` its ground, goes once it is. A save refused sends neither. */
const REST_MS = 350;
async function saveLimit(ctx, sc, repaint, enter, to) {
  const cs = ctx.character, iron = uiIron(ctx.doc), busy = t('heroes.sending');
  choseLimit(cs, sc.pick);
  if (sc.saving) { sc.saving.limit = to; repaint(); return; }
  if (sc.pending) return;
  /* the plates and the number say what is on, so the answer is only when it starts, on the head's own line (sayFoot): nothing moves under the pointer */
  const next = () => ((dangerOf(cs) || {}).playing || partyOutOf(ctx.account, cs) ? t('hunts.risk_next') : '');
  const held = sc.saving = { limit: to, enter: null, go: null };
  let r = null, sent = null;
  /* presses come one after another: they are sent once the hand rests, for a press still being sent takes no second one (press-ack.js) */
  repaint();
  await new Promise((ok) => { setTimeout(ok, REST_MS); });
  while (held.limit !== sent) {
    sent = held.limit;
    if (iron) sc.risked = busy;
    r = await runIntent(sc, repaint, () => setDepthLimit(ctx.account, cs, sent), busy, () => (iron ? (sc.risked = next()) : next()), cs);
    if (!r.ok) break;
  }
  sc.saving = null;
  repaint();
  if (r && r.ok && held.go) held.go(); else if (r && r.ok && held.enter) enter(held.enter);
}

/** The page's presses for the plan's two lines and the Depth Limit. */
export function actPlan(ctx, sc, repaint, action, el, enter) {
  const cs = ctx.character;
  if (action === 'plan-here') {
    const hunt = el.getAttribute('data-hunt');
    const co = companyPlanOf(cs);
    if (!hunt || !co) return true;
    const undo = co.planHunt === hunt;
    if (!sc.pending && asksFirst(sc, undo ? null : planAskOf(cs, hunt))) { repaint(); return true; }
    runIntent(sc, repaint, async () => { const kept = undo ? null : await limitFirst(ctx.account, cs, hunt); return kept && !kept.ok ? kept : setHeroPlan(ctx.account, cs, undo ? null : hunt); }, t('heroes.sending'),
      () => (undo ? t('hunts.plan_undone') : t(trainsNow(cs) ? 'hunts.plan_train_saved' : uiIron(ctx.doc) ? 'hunts.ir_plan_saved' : 'hunts.plan_saved', { ground: huntName(hunt) })), cs);
    return true;
  }
  if (action === 'limit-fold') { attr(el, 'aria-expanded', String(el.getAttribute('aria-expanded') !== 'true')); repaint(); return true; }
  if (action === 'limit') {
    const now = limitOn(cs, sc.pick), set = Number(el.getAttribute('data-to')), to = now === null ? null : LIMIT_PLATES.includes(set) ? set : limitStep(sc, now, Number(el.getAttribute('data-by')));
    if (to !== null && (to !== wantOf(now, sc.saving) || (!sc.saving && keepsLimit(cs)))) saveLimit(ctx, sc, repaint, enter, to);
    return true;
  }
  if (action === 'limit-typed') {
    const now = limitOn(cs, sc.pick), to = now === null ? null : limitTyped(el.value);
    if (now !== null) el.value = String(to === null ? wantOf(now, sc.saving) : to);
    if (to !== null && (to !== wantOf(now, sc.saving) || (!sc.saving && keepsLimit(cs)))) saveLimit(ctx, sc, repaint, enter, to);
    return true;
  }
  if (action === 'go-as') {
    const preset = Number(el.getAttribute('data-preset'));
    if (sc.pending || !Number.isInteger(preset)) return true;
    sc.goAs = preset;   // for this Enter alone: the hunt after it goes as the hero stands then
    sc.msg = '';
    repaint();
    return true;
  }
  return false;
}
