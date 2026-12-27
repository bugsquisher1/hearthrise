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
//   actPlan(ctx, sc, repaint, action, el)  the page's presses (PLAN_ACTS: both lines and the Risk); true when the action was this pane's
//   THE STANCE  on a ground of the Danger scale (danger-sections.js onScale; Muster Barrows for now) the stance pick and the depth this hero
//               last held there stand where the tier row stands elsewhere: Careful / Steady / Bold, ONE hr_hunt_risk_set each
//               (danger-intents.js setRisk), sent before Start, marked only from the server's `danger` section. Never the raw step.
//   stanceHtml() / patchStance(det, ctx, o)   { hunt, follower, pending, die, out }: the pick, built once and patched; hidden off the scale. `die`: what a
//               death takes on Bold in the hero's range (hunt-list.js boldDieWords), '' for none; `out` its party out hunting (party-home.js partyOutOf)
// No XP or gold an hour is estimated here (owner 2026-12-22): the page says this hero's own best (hunt-list.js bestWords).
// ════════════════════════════════════════════════════════════════════════
import { text, prop, attr, cls } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { uiIron } from '../../render/ui-skin.js';
import { runIntent } from '../intent-words.js';
import { huntOf } from '../../session/hunt-sections.js';
import { huntName } from '../../session/party-sections.js';
import { companyPlanOf } from '../../session/company-sections.js';
import { setHeroPlan } from '../../session/company-intents.js';
import { dangerOf, onScale, depthOf, depthNow, STANCE_IDS } from '../../session/danger-sections.js';
import { setRisk, setDepthLimit } from '../../session/danger-intents.js';
import { partyOutOf } from '../../session/party-home.js';
import { goldEstimateLevelOf } from '../../session/gold-estimate-sections.js';
import { lootRoomOf } from '../../session/item-sections.js';
import { DEFAULT_RISK, DANGER_GROUNDS } from '../../data/danger.js';
import { deeper, limitHtml, limitNow, limitStep, pastTop, patchLimit } from './depth-limit.js';
import { asksFirst } from '../armed-ask.js';
import { lateImport } from '../../utils/late-import.js';
import { planAskOf } from '../go-ask.js';
import { trainsNow } from '../training-words.js';

/** The stance's plain word (Careful, Steady, Bold). */
export const stanceName = (id) => t('hunts.stance_' + id);

/** The Risk the plan plays on a scale ground: the server's stance, or where the plan names none the server's default (data/danger.js
    DEFAULT_RISK, Steady: 1057-danger-falls.sql hr_danger_freeze plays it with no verb first). Null until the section has come. */
const planRisk = (d) => (!d ? null : d.risk || DEFAULT_RISK);

/** One Risk's own line: what it costs and pays; `under` the ground's entry the pay is left out (patchStance). Pure. */
export const stanceWords = (id, under) => t((under ? 'hunts.stance_under_' : 'hunts.stance_line_') + id);

/** The stance pick (built once, beside the tier row; hidden off the scale). */
export function stanceHtml() {
  /* its name in view (R7 art pass: three bare words under The packs, and the line under them said "Pick a Risk" with no Risk on screen), as a
     section head like its siblings Packs and Go as (QA pass 9: an inline label under Packs read as part of Packs) */
  return '<div class="hw-stance" hidden><h4 class="hw-hd-h">' + t('hunts.head_stance') + '</h4><span class="hw-tiers is-on" role="group" aria-label="' + t('hunts.head_stance') + '">'
    /* ALL THREE SAID AT ONCE, each on its own press (2026-12-18: only the picked one's line showed, so a player had to press Bold to learn Bold can kill) */
    + '<span class="hh-segs">'
    + STANCE_IDS.map((id) => '<button type="button" class="hh-seg" data-hs-act="stance" data-risk="' + id + '"><b>' + stanceName(id) + '</b> <small></small> <small></small></button>').join('')
    + '</span></span>' + limitHtml() + '<p class="hw-stance-note"></p><p class="hw-before-line is-short hw-stance-die"></p><p class="hw-stance-depth"></p></div>';
}

/** The pick on a scale ground: the server's stance pressed, its plain line, and the depth this hero last held here. A member reads its
    leader's (the server refuses its press). Off until the section has come and while a press is out. */
export function patchStance(det, ctx, o) {
  const box = det.querySelector('.hw-stance');
  if (!box) return;
  const on = onScale(o.hunt);
  prop(box, 'hidden', !on);
  if (!on) return;
  const d = dangerOf(ctx.character), plan = planRisk(d);
  /* QA pass 6: on the ground being hunted, the pick and the depth are the server's NOW (a Bold death notches the open hunt to Steady,
     the top bar says Steady), never the plan's; the plan shows on the note as "from next hunt" */
  /* ...and a leader home while its own heroes hunt on (newcomer audit 2026-12-11 #3): the party's open hunt is what plays now (`o.out`) */
  /* ...and a member home while its party hunts here (played 2026-12-23: a friend's party on Bold, and Steady was lit over Rejoin Party): `o.back`, with no Risk
     lit where the server says none. A friend's hunt says its Risk alone (1911-party-hunt-risk.sql), so the depth under it is this hero's own held one */
  const theirs = o.out && o.out.playing && o.out.playing.hunt === o.hunt ? o.out.playing : null;
  const live = !!d && !!d.playing && d.playing.hunt === o.hunt ? d.playing : theirs;
  const risk = live ? live.risk : o.back ? null : plan;
  for (const b of box.querySelectorAll('[data-risk]')) {
    attr(b, 'aria-pressed', String(!!risk && risk === b.getAttribute('data-risk')));
    prop(b, 'disabled', !d || o.pending || o.follower);
  }
  const later = !!live && plan !== live.risk;
  /* every reason the pick is off is said on the line under it (say-why SW-2): a member's Risk is its leader's, and before the server's
     section comes the pick is being read; a press out says Sending… on the page's line. A plan with no Risk reads the default's line (R5). */
  /* UNDER THE ENTRY NEITHER RISK'S PAY IS WHAT ITS LINE SAYS (QA pass 12: "Lower pay" on Careful, which made 2,927 an hour where Steady made 1,638;
     12-targets section 22: Careful out-earned Steady in 358 of 402 cells, and Bold dies): the line leaves the pay out, the warning says it */
  const lv = goldEstimateLevelOf(ctx.character), under = !!lv && lv < DANGER_GROUNDS[o.hunt].entryLevel;
  for (const b of box.querySelectorAll('[data-risk]')) {
    const id = b.getAttribute('data-risk'), words = stanceWords(id, under), parts = words.split(' · '), lines = b.querySelectorAll('small');
    const hot = deeper(id) && pastTop(d, o);
    /* the new interface's plates carry their own words (hunt-facts.js riskHtml); Bold's follows the Depth Limit */
    if (!lines.length) { if (deeper(id)) text(b.querySelector('.is-warn'), t(hot ? 'depth.higher_risk' : 'depth.death_possible')); continue; }
    if (hot) parts[0] = t('depth.higher_risk');
    attr(b, 'aria-label', stanceName(id) + ': ' + parts.join(' · '));
    lines.forEach((e, i) => text(e, parts[i] || ''));
  }
  text(box.querySelector('.hw-stance-note'), o.follower ? t('hunts.stance_leader') : !d ? t('hunts.stance_reading')
    : uiIron(ctx.doc) ? [live && live.from && live.from !== live.risk ? t('hunts.risk_this', { from: stanceName(live.from), to: stanceName(live.risk) }) : '', later ? t('hunts.risk_plan', { stance: stanceName(plan) }) : '', limitNow(d, live)].filter(Boolean).join(' · ')
    : [live && live.from !== live.risk ? t('hunts.stance_after') : '', later ? t('hunts.stance_next_is', { stance: stanceName(plan) }) : '', limitNow(d, live)].filter(Boolean).join(' '));
  text(box.querySelector('.hw-stance-die'), o.die || '');
  prop(box.querySelector('.hw-stance-die'), 'hidden', !o.die);
  patchLimit(det, ctx, { hunt: o.hunt, risk, live, follower: o.follower, pending: o.pending, saving: o.saving });
  const now = !!live && Number.isInteger(live.step), held = d ? now ? depthNow(live) : depthOf(o.hunt, d.held[o.hunt]) : null;
  text(box.querySelector('.hw-stance-depth'), !d ? '' : held ? t(now ? 'hunts.depth_now' : 'hunts.depth_held', held) : t('hunts.depth_new'));
}

/** The answer to a Risk press: "Risk saved: Bold", and "(from next hunt)" only while this hero or its party (`out`: party-home.js
    partyOutOf) is out hunting, since a running hunt keeps the Risk it started with (audit 2026-11-30 P4-c: it said "from next hunt" with
    no hunt running; newcomer audit 2026-12-11 #3: a leader home beside its hunting party read "Risk saved: Bold" and Rejoin went Steady). Pure. */
export function stanceSavedWords(d, risk, out = null) {
  return t((d && d.playing) || out ? 'hunts.stance_saved' : 'hunts.stance_saved_now', { stance: stanceName(risk) });
}

const ROOM_URL = new URL('../make-room.js', import.meta.url).href + new URL(import.meta.url).search;
let room = null;
/** The page's answer line: a Risk's own answer is marked, for the new page draws it beside the Hunting Risk head, and so is "Press again to go."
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

/** Every press this pane draws on a ground's page: the window routes each of them to actPlan (R7: the Risk's press was drawn here and
    never routed, so Careful, Steady and Bold did nothing in the Hunts window). */
export const PLAN_ACTS = Object.freeze(['go-as', 'plan-here', 'stance', 'limit']);

/* A PRESS WHILE A RISK OR A DEPTH LIMIT IS BEING SAVED IS KEPT (review 2026-12-23 H71: Bold, then Start Hunt within a third of a second, and the Start was
   lost without a word): the last of each pressed is saved after it, and the page's Enter, `sc.saving.enter` its ground, goes once they are. A save refused
   sends neither. */
const REST_MS = 350;
const SENDS = Object.freeze({ risk: setRisk, limit: setDepthLimit });
async function savePlan(ctx, sc, repaint, enter, key, to) {
  const cs = ctx.character, iron = uiIron(ctx.doc), busy = t('heroes.sending');
  if (sc.saving) { sc.saving[key] = to; repaint(); return; }
  if (sc.pending) return;
  /* the new page's plates and number say what is on, so the answer is only when it starts, on the head's own line (sayFoot): nothing moves under the pointer */
  const out = () => partyOutOf(ctx.account, cs), next = () => ((dangerOf(cs) || {}).playing || out() ? t('hunts.risk_next') : '');
  const held = sc.saving = { risk: null, limit: null, enter: null, [key]: to }, sent = {};
  let r = null;
  /* the Depth Limit's presses come one after another: they are sent once the hand rests, for a press still being sent takes no second one (press-ack.js) */
  if (key === 'limit') { repaint(); await new Promise((ok) => { setTimeout(ok, REST_MS); }); }
  for (let k = key; k; k = Object.keys(SENDS).find((x) => held[x] !== null && held[x] !== sent[x])) {
    sent[k] = held[k];
    if (iron) sc.risked = busy;
    r = await runIntent(sc, repaint, () => SENDS[k](ctx.account, cs, sent[k]), busy, () => {
      if (!iron) return k === 'limit' ? next() : stanceSavedWords(dangerOf(cs), sent[k], out());
      return (sc.risked = next());
    }, cs);
    if (!r.ok) break;
  }
  sc.saving = null;
  repaint();
  if (r && r.ok && held.enter) enter(held.enter);
}

/** The page's presses for the plan's two lines and the Risk. */
export function actPlan(ctx, sc, repaint, action, el, enter) {
  const cs = ctx.character;
  if (action === 'plan-here') {
    const hunt = el.getAttribute('data-hunt');
    const co = companyPlanOf(cs);
    if (!hunt || !co) return true;
    const undo = co.planHunt === hunt;
    if (!sc.pending && asksFirst(sc, undo ? null : planAskOf(cs, hunt))) { repaint(); return true; }
    runIntent(sc, repaint, () => setHeroPlan(ctx.account, cs, undo ? null : hunt), t('heroes.sending'),
      () => (undo ? t('hunts.plan_undone') : t(trainsNow(cs) ? 'hunts.plan_train_saved' : uiIron(ctx.doc) ? 'hunts.ir_plan_saved' : 'hunts.plan_saved', { ground: huntName(hunt) })), cs);
    return true;
  }
  if (action === 'stance') {
    const risk = el.getAttribute('data-risk'), d = dangerOf(cs);
    if (!d || !STANCE_IDS.includes(risk)) return true;
    if (!sc.saving && d.risk === risk) return true;
    savePlan(ctx, sc, repaint, enter, 'risk', risk);
    return true;
  }
  if (action === 'limit') {
    const d = dangerOf(cs), to = d ? limitStep(sc, d, Number(el.getAttribute('data-by'))) : null;
    if (to !== null) savePlan(ctx, sc, repaint, enter, 'limit', to);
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
