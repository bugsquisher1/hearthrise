// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-foot.js — THE HUNT REPORT'S FOOT (?ui=iron; the approved early game prototype's; review 2026-12-23 H26).
//
//   THE FACTS    at the left: Stamina Remaining (the least any hero of the hunt has, red at 0m), Bag Space once a bag is nearly full (the fullest, red at its
//                top; the two presses that make room stand in the Tasks list, ../widgets/iron-tasks.js), over a hunt still on whose ground every hero has outgrown its Levels
//                and the next ground, the Depth Limit Hunt Again plays (after a death in this hunt, where it was and a press for the lower limit), and why it is off. The line that
//                answers a press stands in their place, so the window never grows and no press moves under the pointer.
//   THE PRESSES  at the right, in one order whatever shows: Sell Spare Gear with its price, on a return Equip Upgrades (./report-gear.js), Leave Hunt, Return to Town, Hunt Again, Continue Hunting.
//                Return to Town is the main one while Hunt Again is off and no way on stands on the stage. The first report keeps Open Inventory and Close, which
//                stands nowhere another press closes the report. With the hero's bag full those two stand in Return to Town's place, Open Inventory the main
//                one, until there is room: the server keeps that hero home (1205-full-bag-stays-home.sql).
//   THE NEXT STEP  a new party's first steps lead out of the report (../iron-steps.js; owner 2026-12-23): their line stands at the left, and the press that
//                closes the report is the main one
// Display and presses only; the presses are hunt-summary.js's and report-stage.js's.
//
//   dressFoot(root, make) · patchFoot(root, ctx, v)
// ════════════════════════════════════════════════════════════════════════
import { questsOf } from '../../session/quest-sections.js';
import '../../data/text/late/character.js';
import '../../data/text/late/depth.js';
import '../../data/text/late/early.js';
import '../../data/text/late/ironhud.js';
import { text, prop, cls, attr, style } from '../../render/paint.js';
import { gold, shortTime, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { nameOf, bagRoomOf, lootRoomOf } from '../../session/item-sections.js';
import { staminaOf } from '../../session/hunt-sections.js';
import { huntName } from '../../session/party-sections.js';
import { limitWord, recordsOf } from '../../session/danger-sections.js';
import { summaryDone } from '../../hunt-view/summary-recorder.js';
import { askStands, askUp } from '../armed-ask.js';
import { townAsk, spareWords, outgrownNow } from '../back-in-town.js';
import { plannedHunt } from '../go-ask.js';
import { targetOf, gotoKey } from '../goto.js';
import { kindOf } from './report-kind.js';
import { partsOf } from './report-cards.js';
import { limitHolder, lowerAfter } from './report-last.js';
import { gearFact, gearPress, patchGear } from './report-gear.js';

/** The facts and the presses today's card has not, put in once among its own (hunt-summary.js). */
export function dressFoot(root, make) {
  const foot = root.querySelector('.hsum-foot'), actions = foot.querySelector('.hsum-actions'), again = actions.querySelector('[data-hs-act="again"]');
  foot.prepend(make('<p class="rp-guide" role="note" hidden><b></b><span></span></p>'), make('<p class="rp-purse" hidden><span class="rp-stam">' + t('ironhud.stamina_left') + ' <b></b></span><span class="rp-band is-out" hidden>' + t('early.dc_rec') + ' <b></b></span><span class="rp-next" hidden>' + t('summary.ground_up') + ' <b><span></span><button type="button" class="rb-go" hidden></button></b></span><span class="rp-bag" hidden>' + t('character.bag_space') + ' <b></b></span><span class="rp-risk">' + t('depth.limit') + ' <b></b><span class="rp-fell" hidden> <span></span> <button type="button" class="rb-go" data-hs-act="limit-lower"></button></span></span>' + gearFact() + '</p>'));
  actions.prepend(make('<button type="button" class="hh-tool rp-spare" data-hs-act="town" data-step="spare" hidden></button>'));
  /* the way on is said a moment after the hunt ends: left of the two that close the report, so neither moves under a pointer on its way to it (played 2026-12-30: a press
     on Return to Town started the hunt again) */
  const goOn = actions.querySelector('[data-hs-act="next-ground"]');
  if (goOn) again.before(goOn);
  again.before(make(gearPress()), make('<button type="button" class="hh-tool rp-leave" data-hs-act="rare-leave" hidden></button>'), make('<button type="button" class="hh-tool rp-home" data-hs-act="rare-home" hidden>' + t('early.wb_town') + '</button>'));
  again.after(make('<button type="button" class="hh-tool is-primary rp-on" data-hs-act="rare-on" hidden>' + t('away.line_keep') + '</button>'));
  /* a climb's own two (hunt-summary.js) close the row, the chest its keys open last */
  for (const act of ['tower-climb', 'tower']) { const b = actions.querySelector('[data-hs-act="' + act + '"]'); b.classList.remove('is-link'); actions.append(b); }
  actions.append(make('<button type="button" class="hh-tool rp-close" data-hs-close="hunt-summary">' + t('controls.close') + '</button>'));
}

/* the step of First Steps now on, 0 with none */
const stepOf = (cs) => (questsOf(cs) || { step: 0 }).step;

/**
 * Paint it. `cur` the card told, `newest` the last hunt's, `first` the only one, `way` whether the way on stands on the stage, `ret` the return it tells (../return-report.js),
 * `lead` the first step the report leads to ({ title, text }), `town` the Town Tasks, `sc` the card's scratch (its line answers every press here), `risk` what Hunt Again plays ({ risk, limit }, null: none to say), `heroes` this hunt's, `cards` theirs by slot.
 */
export function patchFoot(root, ctx, { cur, newest, first, end = null, way, ret, town, sc, risk, heroes, cards, lead = null }) {
  const q = (s) => root.querySelector(s), now = newest && !!cur, live = !!cur && !!cur.live, home = q('.rp-home'), again = q('[data-hs-act="again"]');
  const purse = q('.rp-purse'), left = heroes.map((o) => ({ name: nameOf(o), st: staminaOf(o) })).filter((x) => x.st), least = left.length ? Math.min(...left.map((x) => x.st.shownMs)) : null;
  const run = live && kindOf(cur) !== '';   // a climb still on: its report closes, and keeps no "Continue Hunting"
  patchGear(root, ctx, !!ret && live && !run, sc);
  cls(root, 'is-first', !!first); cls(root, 'is-leading', !!lead); cls(q('.hsum-foot'), 'is-said', !!sc.msg); cls(q('.hsum-foot'), 'is-asking', askUp(sc));   // a question stands beside the press that answers it
  const guide = q('.rp-guide');
  prop(guide, 'hidden', !lead || !lead.title); text(guide.firstElementChild, lead ? lead.title : ''); text(guide.lastElementChild, lead ? lead.text : '');
  const says = now && !first && least !== null && !lead;
  prop(purse, 'hidden', !says && q('.rp-unfit').hidden); prop(q('.rp-stam'), 'hidden', !says);
  text(q('.rp-stam b'), least === null ? '' : shortTime(least)); cls(q('.rp-stam'), 'is-out', least !== null && least < 60000);
  attr(q('.rp-stam'), 'title', left.length > 1 ? left.map((x) => x.name + '  ' + shortTime(x.st.shownMs)).join('\n') : null);
  const next = says && live && !run ? outgrownNow(ctx.character) : null;
  prop(q('.rp-band'), 'hidden', !next); text(q('.rp-band b'), next ? next.band.join('–') : ''); 
  const set = says && !live && !end ? plannedHunt(ctx.character, ctx.peers(), cur) : null;   // the ground Start Next Hunt goes to
  prop(q('.rp-next'), 'hidden', !next && !set); text(q('.rp-next b > span'), next ? '' : set ? huntName(set) : '');
  const door = q('.rp-next .rb-go'); prop(door, 'hidden', !next); text(door, next ? next.name : ''); attr(door, 'data-hs-goto', next ? gotoKey(targetOf({ kind: 'hunt', hunt: next.hunt })) : null);   // the ground to move on to opens in Hunts; a return's goals leave it to this line (./report-back.js)
  const bags = live ? [] : heroes.map((o) => ({ name: nameOf(o), r: bagRoomOf(o), l: lootRoomOf(o) })).filter((x) => x.r).sort((a, b) => b.r.used / b.r.cap - a.r.used / a.r.cap), most = bags.length && bags[0].r.near ? bags[0].r : null, shut = bags.some((x) => x.l && x.l.full);
  const usedOf = (r) => t('character.used_of', { used: whole(r.used), cap: whole(r.cap) });
  prop(q('.rp-bag'), 'hidden', !most || !says); text(q('.rp-bag b'), most ? usedOf(most) : ''); cls(q('.rp-bag'), 'is-out', shut);
  attr(q('.rp-bag'), 'title', most && bags.length > 1 ? bags.map((x) => x.name + '  ' + usedOf(x.r)).join('\n') : null);
  prop(q('.rp-risk'), 'hidden', live || !limitWord(risk) || !says); text(q('.rp-risk > b'), limitWord(risk));
  /* a hero died in this hunt under the limit Hunt Again goes back to: where, and one press for the lower limit that hunt went on under (reviewed 2026-12-30) */
  const fell = cur && risk && Number.isInteger(risk.limit) && limitHolder(ctx) ? recordsOf(heroes, cur.hunt).death : null;
  const lower = fell ? lowerAfter(fell, [...cards.values()].flatMap(partsOf), risk.limit) : null, drops = lower !== null;
  prop(q('.rp-fell'), 'hidden', !drops); text(q('.rp-fell > span'), drops ? t('depth.last_death') + ': ' + t('depth.at', { n: fell.depth }) : '');
  text(q('.rp-fell > button'), drops ? t('depth.limit_lower', { n: lower }) : ''); attr(q('.rp-fell > button'), 'data-to', drops ? String(lower) : null); prop(q('.rp-fell > button'), 'disabled', !!sc.pending);
  /* Sell Spare Gear says its price, asks first (hunt-summary.js doTown) and keeps its width while it asks */
  const spare = q('.rp-spare'), step = now && !live && !first && !end && town ? town.steps.find((s) => s.id === 'spare' && !s.done) : null, ask = step ? townAsk(step) : null, asked = !!ask && askStands(sc, ask.key);
  if (asked && spare.offsetWidth && !spare.style.minWidth) style(spare, 'min-width', spare.offsetWidth + 'px');
  if (!asked) style(spare, 'min-width', '');
  prop(spare, 'hidden', !step); text(spare, !step ? '' : asked ? t('controls.sell') : t('summary.rp_spare_for', { total: gold(step.gold) })); attr(spare, 'title', step ? spareWords(step) : null);   // every piece, before the yes
  const room = now && !live ? lootRoomOf(ctx.character) : null, full = !!room && room.full;
  const bag = q('.hsum-actions > [data-hs-act="bag"]');
  if (lead && !sc.pending) cls(again, 'is-primary', false);   // one gold press: the way the step names
  cls(root, 'is-full', full); cls(bag, 'is-primary', full); cls(bag, 'is-link', !full);
  prop(q('.rp-on'), 'hidden', !live || run);
  const leave = q('.rp-leave');
  prop(leave, 'hidden', !ret || !live || run); prop(leave, 'disabled', sc.pending); text(leave, t(askStands(sc, 'leave') ? 'controls.sure' : 'early.wb_leave'));
  /* a session at the yard ends in town, so its report closes; a climb's main press is its own */
  const goes = now && !live && !first && !full && !(end && end.kind === 'train'), seen = goes && (!!ret || summaryDone(ctx.character, cur.id) || stepOf(ctx.character) > 0);   // opened again from town: there is nowhere to return to, and First Steps' own report is read there (reviewed 2026-12-31: "Return to Town", with Havora on the screen)
  prop(home, 'hidden', !goes || seen); if (!sc.pending) cls(home, 'is-primary', !!lead || ((again.disabled || again.hidden) && !way && !end));   // a press in flight turns nothing gold
  prop(q('.rp-close'), 'hidden', !home.hidden || (live && !run)); cls(q('.rp-close'), 'is-primary', (!!lead && !lead.wait && !full) || (seen && home.classList.contains('is-primary')));   // Return to Town closes the report, and so does Continue Hunting
}
