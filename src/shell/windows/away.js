// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/away.js — "WHILE YOU WERE AWAY": ONE CARD FOR THE RETURN.
//
// UI audit 2026-11-18 #2: the idle game's big moment was a seven-line paragraph at the World's left edge. Then a docked card that stacked
// every hero's block, the party's analytics once a hero, the company's switches and three toasts beside it (Tyler 2026-12-07: "super
// overwhelming", "so hard to understand and read for a first glance"). Now the return is ONE centred card, a results screen
// (../away-party.js): how long the player was away, the head for the whole party ("Away 24 h", qa-mid-1211); what ended and why, said once;
// a small table, a hero a row (name, Level before and after, gold, numbers right-aligned) and the gold's total; a hero at a job a row of the
// jobs table (the job, what it made, the trade XP); the best find; whether the heroes can hunt now and for how long;
// and ONE press, the right next step (Carry on while the server's plan sends a hero, Rest while every hero is out of stamina, else the
// first hero's own next move). Everything else waits under Details: the store bill, the one Talent line, what needs the player, the
// Carry on plan, and each hero's own presses. The party's analytics (depth held, healing and damage shares, supplies an hour, the Flame)
// are the hunt summary's, never the return card's; the company's switches are the hunt page's (hunt-after-pane.js). While the card stands
// no alert line stands beside it, and closing it reads the lines it told (the hunt ended, the party came home). The summary of a hunt this
// card tells is not opened beside it; the card's Hunt summary opens it.
//
// THE LINES ARE THE ALERT CENTRE'S (../alerts.js, kind `away`): each one two server answers (../away-recap.js, ../away-work.js),
// raised once per absence, kept up to date by each envelope (awayNowOf: still hunting or ended, the stamina now). The alert
// lines widget leaves them to this card. Closing the card is reading them: every away line is dismissed. Nothing here
// counts or predicts a number; Hunt again is the server's own restart (CharacterSession.restartHunt), checked there.
// CARRY ON (Tyler RULED 27-1, 2026-11-20; ../carry-on.js): ONE press for the whole account and the server's plan for each hero; while it
// is on offer it is the card's one press, and each hero's own press (under Details) stays the way to send just that hero.
// NEEDS YOU (designer D-2 section 2.3, lane/c-company; ../needs-you.js): at most three rows that need a decision, under Details.
// ════════════════════════════════════════════════════════════════════════
import { questsOf } from '../../session/quest-sections.js';
import '../../data/text/late/crew.js';
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { partyMembershipOf, assignmentOf } from '../../session/party-sections.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { itemName, itemIconHtml, skillName, revealInWindow } from '../widgets/bits.js';
import { goldFig } from '../result-block.js';
import { withNeed } from '../gear-gate.js';
import { awayNowOf, ONE_SPAN_MS } from '../away-recap.js';
import { deathWords, blessingsMissing, deathPopupOf, seeLastDeath } from '../death-popup.js';
import { deathLogOf } from '../../session/character-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { openJobOf } from '../../session/trade-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { spanWords, staminaFreeOf, staminaShort } from '../after-hunt.js';
import { outgrownGroundOf, aloneWay } from '../back-in-town.js';
import { heldCard } from '../launcher-coach.js';
import { refusalWords, playCapOf } from '../intent-words.js';
import { summariesOf, depthFactsOf, earnRatesOf, summaryDone } from '../../hunt-view/summary-recorder.js';
import { causeLine, earnedLine, ledgerLines } from '../hunt-report.js';
import { roomOfHunt } from '../../data/boss-halls.js';
import { trainingOf as trainedBy } from '../../data/training.js';
import { runRulesOf } from '../../data/tower.js';
import { catacombOf } from '../../session/catacomb-sections.js';
import { roomsCleared } from '../../hunt-view/summary-model.js';
import { renderCarry, patchCarry, followCarry, pressCarry, carryPlanFor, carryPressOf } from '../carry-on.js';
import { renderNeeds, patchNeeds, patchDoor, rankNeeds, needsRowsOf } from '../needs-you.js';
import { needNow, pressNeed } from '../needs-you/press.js';
import { piecesFoundIn } from '../../session/piece-sections.js';
import { ruleWords } from '../item-lore.js';
import { pieceName, traitWords, standingWord, standingClass, reportWord } from '../piece-words.js';
import { flameHuntOf } from '../../session/flame-sections.js';
import { workName, loadWorksBody, lastWork } from './house-works.js';
import { asksFirst, askUp, holdAsks } from '../armed-ask.js';
import { boldJoin, friendRisk, goAskOf } from '../go-ask.js';
import { resultsOf, heroesOf, goldWords, bestOf, endedLineOf, freeLineOf, shortOfGold, nextOf, storeBillOf, awayTalentOf, tallyPaidOf, bossLineOf, rested } from '../away-party.js';
import { cookNextOf, cookLink } from '../cook-next.js'; import { lootFor, lootForWords } from '../loot-for.js';
import { targetOf } from '../goto.js'; import { awayLinesOf, goneOf, oneSpanOf, returnOf, visitOf } from '../return-report.js';
import { patchIronAway, ironAwayTitle, rowsShown } from './away-iron.js'; import { pressRareSquare } from '../rare-square.js';

/* THE COOK LINE: the shown hero first, then the card's heroes in order, the first whose bar buys store food while it holds raw food a Cook
   job takes (../cook-next.js), as { slot, job, raw, n, store }; null for none */
function cookLineOf(ctx, list) {
  const heroes = [ctx.character].concat(list.map((a) => heroOf(ctx, a))).filter(Boolean);
  for (const cs of heroes) { const c = cookNextOf(cs); if (c) return Object.assign({ slot: cs.slot, name: nameOf(cs) || t('away.your_hero') }, c); }
  return null;
}
/* The facts of one line, each a sentence (Tyler 2026-12-19: no facts strung on dots). */
const sentences = (parts) => parts.filter(Boolean).map((x) => (/[.!?…]$/.test(x) ? x : x + '.')).join(' ');

/* THE INNER FLAME'S LINE (21 section 1.5): what the hunt burned on the company's fire and the Rare chance it rolled at, both the server's
   (the `flame` section's hunt, flame-sections.js); '' when the switch is off, the section does not list the hunt, or neither moved. */
function flameLine(h, was) {
  if (!h) return '';
  const pct = Math.round(h.luckPm / 10);
  const units = h.units - ((was && was.n) || 0);   // what came after the stamp, as every figure here
  /* "Sell the rest" (1250-flame-sell-rest.sql): the gold since the stamp, said only from a stamp that kept it (else it would be the hunt's) */
  const sold = was && Number.isSafeInteger(was.sg) ? Math.max(0, (h.soldGold || 0) - was.sg) : 0;
  const line = units > 0 && pct > 0 ? t('away.card_flame', { n: whole(units), pct })
    : units > 0 ? t('away.card_flame_burned', { n: whole(units) }) : pct > 0 ? t('away.card_flame_luck', { pct }) : '';
  if (!sold) return line;
  return line ? line + ' ' + t('away.card_flame_sold', { gold: whole(sold) }) : t('away.card_flame_sold_only', { gold: whole(sold) });
}

/* The away lines the centre holds now, oldest hero slot first. */
/* THE HALL'S WORKS (12-targets 9.5): the work the server says was last built, when it was built after the line's stamp (both the server's
   clock), else null. Two server answers; the name is the data's (./house-works.js loads it), so "Built the Gate Arch" waits for it to load. */
export function builtWhileAway(cs, a) {
  const l = cs ? lastWork(cs) : null;
  return l && Number.isFinite(a.at) && l.atMs > a.at ? l.work : null;
}
const builtLine = (n) => { const name = n === null ? null : workName(n); return name ? t('away.built_work', { work: name }) : ''; };

const awayFor = (ms) => (ms ? t('away.card_gone', { time: spanWords(ms) }) : '');
export { oneSpanOf };
const linesOf = awayLinesOf;
const heroOf = (ctx, a) => ctx.peers().find((p) => p.slot === a.slot) || null;
/* A hunt the server can start again with its own settings: never a boss room (its one door is a paid press), a training session (its
   Start is the Training window's) or a run (a climb or a descent: the Tower window's). */
const restartable = (hunt) => !!hunt && !roomOfHunt(hunt) && !trainedBy(hunt) && !runRulesOf(hunt);
/* ...nor a ground the hero outgrew (its hunt ended `outgrown`, hunt-grounds.js endsAtLevel): the server refuses it, and the press is the next
   ground (audit 2026-11-19 L2: "Go to Meadowbrook Thicket", the summary foot's own press), else the Hunt summary */
const outgrownOf = (cs) => { const h = cs && huntOf(cs); return !!h && h.ended && h.endReason === 'outgrown'; };
/* the window a press opens, a hero's own or a Needs you row's; `train`, `work` and `farm` are the stamina-free loops too (../after-hunt.js staminaFreeOf) */
const OPENS = { hunts: 'hunts', tower: 'tower', bag: 'inventory', storage: 'storage', work: 'skills-trade', farm: 'farm', train: 'training', summary: 'hunt-summary', ground: 'hunts', bless: 'shop', prep: 'hunt-prep', get recruits() { return targetOf({ kind: 'recruits' }).win; }, talents: 'talents' };
/**
 * One hero's block as it reads now: the result (a hunt's, two server answers), the best find, the line under it, and its press.
 * `go`: 'again' (the server's restart), 'train' (the Training window), 'summary' (that hero's Hunt summary) or 'show' / 'bag' (that hero).
 */
export function awayBlockOf(cs, a) {
  const f = a.facts || {};
  const now = cs && !a.work ? awayNowOf(cs, a) : null;
  /* a hunt's result, also when the yard took over from it (the line keeps that hunt: ../away-recap.js); a training session's is its skill */
  const hunt = !a.work && (f.tookOver === true || !(now && now.training));
  /* THE NIGHT AFTER A HUNT THAT ENDED ITSELF (../away-recap.js idle line, audit 2026-11-29 R-01): no tally, no finds, no report. That hunt's
     numbers were seen when it ended; the card is the wait, why it ended and its next press */
  const told = hunt && f.idle !== true;
  const tr = !a.work && f.train;
  const result = told ? {
    level: Number.isSafeInteger(f.lvTo) ? { name: t('summary.lv_name'), from: f.lvFrom, to: f.lvTo } : null,
    /* the skill the yard that took over trained, "Melee 28 to 34" (two server answers) */
    ups: tr && tr.to > tr.from ? [t('summary.skill_up', { skill: skillName(tr.skill), from: tr.from, to: tr.to })] : [],
    figs: [f.xp ? { key: 'xp', label: t('summary.fig_xp'), value: (f.xp < 0 ? '−' : '+') + whole(Math.abs(f.xp)), sub: netOfDeath(cs, f) } : null,
      /* The figs' Gold is THE GOLD THE PURSE KEPT (audit 2026-11-18 A6: "+6,182 gold" while the purse rose 1,843): the coins less the store's supplies, the end card's
   own reading (../result-block.js goldFig); none when the line has no store spend to set against the coins (../away-recap.js says no gold then).
   A yard that took over from the hunt billed the same purse: `yard`, out of the Gold and said under it (post-140 audit C3). */
      goldFig({ net: f.gold, coins: f.looted, spent: f.paid, yard: f.yard }, null),
      f.kills > 0 ? { key: 'kills', label: t('summary.fig_kills'), value: whole(f.kills) } : null].filter(Boolean),
  /* A YARD'S CARD HAS ITS NUMBERS (audit 2026-11-18 A22): the skill's levels and XP over the absence, the server's */
  } : tr ? { level: { name: skillName(tr.skill), from: tr.from, to: tr.to }, ups: [],
    figs: [{ key: 'xp', label: t('training.card_xp', { skill: skillName(tr.skill) }), value: '+' + whole(tr.xp) }] } : { level: null, ups: [], figs: [] };
  let why = '', when = '', stamina = '', go = a.action === 'bag' || a.action === 'work' ? a.action : 'show', label = a.button, ground = null, rest = null, atJob = now && openJobOf(cs);
  if (a.work) why = f.body || a.text;
  else if (now && now.training) {
    const yard = now.ended ? now.why : t('training.away_still');
    /* the yard took over: the hunt's end the server knows (a death) first, then the yard and where it stands */
    why = f.tookOver ? f.died || '' : yard;
    when = sentences([f.tookOver ? f.after : '', f.tookOver ? yard : '', now.ended && now.ago ? t('away.card_ended_when', { time: now.ago }) : '', now.ended ? now.next : '']);
    /* a training session is no hunt (Tyler 2026-11-16): its door is the Training window, never "See the hunt" */
    go = 'train'; label = !atJob && now.ended ? t('training.card_again') : t('training.world_open');
    /* the yard wants gold the purse lacks: a hunt earns it, loot sells for it; Train again would be refused (Tyler 2026-12-20) */
    if (!atJob && now.ended && shortOfGold(a, cs)) { const hunt = rested(cs); go = hunt ? 'hunts' : 'bag'; label = t(hunt ? 'away.go_hunt' : 'away.go_sell'); }
  } else if (now && now.ended) {
    why = now.why;
    when = sentences([now.ago ? t('away.card_ended_when', { time: now.ago }) : '', now.next]);
    stamina = now.stamina ? t('away.card_stamina', { time: now.stamina }) : '';
    ground = !atJob && outgrownOf(cs) ? outgrownGroundOf(cs) : null;
    /* a seat's next hunt is its party's to start (the server refuses its restart always), and a hero at the job its hunt's end sent it to starts none: the Hunt summary */
    if (!atJob && restartable(f.hunt) && a.session && !outgrownOf(cs) && !partyMembershipOf(cs)) { go = 'again'; label = t('controls.hunt_again'); }
    else if (ground) { go = 'ground'; label = t('summary.go_ground', { ground: ground.name }); }
    else { go = 'summary'; label = reportWord(); }
    /* gold stopped it and is still short: the loot first, Hunt again would stop at once */
    if (go === 'again' && shortOfGold(a, cs)) { go = 'bag'; label = t('away.go_sell'); }
    /* STAMINA SHORT (audit 2026-11-19 L4, the day-2 return: 1 h 9 min of 12 h and one press, Hunt again on the same ground): the loops this
       hero has open that use none, each a press (../after-hunt.js staminaFreeOf, the server's sections); its line unless the end already said them */
    if (!atJob && staminaShort(cs)) {
      const loops = staminaFreeOf(cs);
      if (loops.length) rest = { head: now.freeSaid ? '' : t('away.rest_head'), loops: loops.map((l) => ({ go: l.go, label: l.label })) };
    }
  } else if (now) why = now.stamina ? t('away.card_still_stamina', { time: now.stamina }) : t('away.card_still');
  /* it died and was sent back to the hunt (../away-recap.js cameBackFrom): the death and the return stand before what the hunt does now */
  if (f.cameBack && now) { when = sentences([f.after, why, when]); why = f.died; }
  /* THE CAUSE LINE (lane R5, ../hunt-report.js causeLine): on a Danger scale ground, where the hunt held and why it fell back, the hunt's
     own card's facts or the open hunt's read now (summary-recorder.js depthFactsOf); '' off the scale. THE EARNED LINE follows it (lane/gold-per-hour,
     ../hunt-report.js earnedLine): the server's gold an hour and supplies an hour for that session, beside the Hunts window's estimate */
  const depth = told && cs && a.session ? depthFactsOf(cs, a.session, a.at) : null, depthWords = causeLine(depth);
  const cause = depthWords ? [depthWords, earnedLine(earnRatesOf(cs, a.session), depth)].filter(Boolean).join(' ')
    : told && cs && a.session ? roomsCleared(catacombOf(cs), { id: a.session, hunt: f.hunt }) : '';   // a descent's rooms, as its end card says them
  /* THE LEDGER LINES (19-power-ledger L7, ../hunt-report.js ledgerLines) under it: healing by source, damage taken by seat, supplies by depth */
  const ledger = depthWords ? ledgerLines(depth) : [];
  /* a job's place is the job (its row under Details names it as a hunter's names its ground; its words are the card's row) */
  return { name: f.name || '', place: a.work ? f.job || '' : f.place || '', result, best: told && f.best ? f.best : null, why, cause, ledger, when, stamina, go, label,
    /* the Trait pieces the absence found (the server's `pieces` section: the rows of the stamp's hunt since, found by this hero) */
    pieces: told && cs && a.session ? piecesFoundIn(cs, a.stamp ? a.stamp.s : a.session, a.at).concat(f.cameBack ? piecesFoundIn(cs, a.session, a.at) : []) : [],   // an unopened one is the square's (away-iron.js)
    /* the Inner Flame: what this hunt burned and the Rare chance it rolled at (flameLine) */
    flame: told && cs && a.session ? flameLine(flameHuntOf(cs, a.session), a.stamp) : '',
    built: builtLine(builtWhileAway(cs, a)),
    ground: ground ? ground.hunt : null, rest,
    /* the card's foot offers the viewed hero's Hunt summary once its hunt has ended (the loot, the trip home) */
    yardOver: !!now && now.training && now.ended && f.tookOver !== true,
    summary: go === 'again' || go === 'ground' || (atJob && go === 'summary'), bless: blessOf(cs, f) };
}

/* The death the line names, the server's row, or nothing. */
const deathRowOf = (cs, f) => (cs && f.deathSession ? (deathLogOf(cs) || []).find((r) => r.session === f.deathSession) : null);

/* THE CARD'S LEVEL XP IS WHAT THE HERO KEPT (two server answers), so a death in the absence is in it; the Hunt summary's is what the hunt paid
   (QA pass 10: +53,844 here, +57,569 there, the 3,725 a death cost between them). Said under the figure, the server's row; '' with no death. */
function netOfDeath(cs, f) {
  const row = deathRowOf(cs, f);
  const cost = row && row.xpLost ? /** @type {Record<string, number>} */ (row.xpLost).level : 0;
  return cost > 0 ? t('away.card_xp_net', { xp: whole(cost) }) : '';
}

/* A DEATH DURING THE ABSENCE OFFERS ITS BLESSINGS BACK (post-patch audit 2026-11-18 B5: "3 Blessings saved 18,220 Level XP, used up" and no way
   back to them; the next hunt ran unblessed). The death popup's own press ("Bless again" once the death used them, ../death-popup.js), while the
   server says the hero lacks one; '' otherwise. The death is the server's row for the session the line names (`deathSession`). */
function blessOf(cs, f) {
  const row = deathRowOf(cs, f);
  return row && blessingsMissing(cs) === true ? deathWords(cs, { session: f.deathSession, row }).bless : '';
}

/** The skeleton (built once): the results screen (how long, what ended, a row a hero whatever it did, the best find), what to do next and its ONE
    press with its answer, then Details (what else needs the player, the store bill, the Talent line, a work built, each hero's own row). */
export function renderAway() {
  return '<div class="haway"><p class="haway-gone"></p><p class="haway-lead"></p>'
    /* the best find first: on a phone it lay under the fold (played 2026-12-29) */
    + '<p class="haway-find" hidden><span class="hsum-ico"></span><small>' + t('away.card_best') + '</small><em class="haway-find-rar"></em><b></b><small class="haway-find-who"></small></p>'
    + '<ul class="haway-rows"></ul><p class="haway-total" hidden></p>'
    + '<p class="haway-tally" hidden></p>'
    /* WHAT TO DO NEXT, one sentence and one press (Tyler 2026-12-20) */
    + '<p class="haway-next-head">' + t('away.next_head') + '</p><p class="haway-next"></p>'
    /* where Carry on sends each hero and what it uses, over the press that does it (QoL audit 2026-12-18: it stood under Details, unread) */
    + renderCarry()
    + '<div class="haway-acts haway-lead-acts"><p class="haway-carry-to" hidden></p><button type="button" class="hh-tool is-primary haway-lead-go" data-hs-act="away-ok"></button></div>'
    + '<p class="hh-intent-msg haway-lead-msg" role="status" aria-live="polite"></p>'
    + '<details class="haway-each"><summary class="haway-each-head">' + t('away.card_details') + '</summary>'
    /* what a player does sometimes waits here (DESIGN_STANDARDS §3): what else needs them, and the Cook job for a hero whose bar buys store food
       (../cook-next.js) */
    + renderNeeds()
    + '<p class="haway-cook" hidden><span></span><button type="button" class="hh-tool is-link" data-hs-act="away-cook"></button></p>'
    + '<p class="haway-party haway-bill" hidden></p>'
    + '<p class="haway-party haway-talent" hidden><span></span><button type="button" class="hh-tool is-link" data-hs-act="away-talents">' + t('away.card_talent_open') + '</button></p>'
    + '<p class="haway-party haway-built" hidden></p>'
    + '<ol class="haway-heroes"></ol></details>'
    + '<div class="hsum-actions haway-foot"><button type="button" class="hh-tool is-link" data-hs-act="away-summary" hidden>' + reportWord() + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="away-ok">' + t('away.card_ok') + '</button></div></div>';
}

/* A hero's own row under Details: who and where, why its hunt ended, the Trait pieces it found, its own presses. The numbers are the table's. */
function heroRow(ctx) {
  return element(ctx.doc, '<li class="haway-hero"><header class="haway-head"><h3 class="haway-name"></h3><span class="haway-place"></span></header>'
    + '<ul class="haway-pieces"></ul><p class="haway-why"></p><p class="haway-when"></p>'
    + '<div class="haway-acts"><button type="button" class="hh-tool" data-hs-act="away-go"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="away-bless" hidden></button></div>'
    /* stamina short: the loops that use none, each a press (awayBlockOf `rest`) */
    + '<div class="haway-rest" hidden><div class="haway-acts haway-rest-go"></div></div>'
    + '<p class="hh-intent-msg haway-msg" role="status" aria-live="polite"></p></li>');
}

/**
 * THE CARD'S ONE PRESS (Tyler 2026-12-07: "ONE primary next action"): Rest (the card read, the heroes rest in town) while every hero is out of
 * stamina, whatever a plan would send for minutes; else Carry on while the server's plan sends a hero; else the next move of `free`, the first hero
 * with nothing to do (../away-party.js freeLineOf: Hunt again, the next ground, a new job); else OK, everyone is busy.
 * While every hero hunts on, better gear in their bags is the press (`need`, the row of Needs You that says it), then the Burning Tower.
 * Pure: { act, a?, need?, label? }.
 */
export function leadOf(free, carry, next, need = null) {
  if (next && next.gear && need && need.label) return { act: 'away-need', need, label: need.label };   // the row's own press (../needs-you.js), which goes from Details
  if (next && Number.isInteger(next.work)) return { act: 'away-work', label: t('away.work_next'), slot: next.work };
  if (next && Number.isInteger(next.hunts)) return { act: 'away-hunts', label: t('crew.choose_ground'), slot: next.hunts };
  if (next && Number.isInteger(next.tower)) return { act: 'away-tower', label: t('away.tower_next'), slot: next.tower };
  if (next && next.rest) return { act: 'away-ok', label: t('away.lead_rest') };
  if (carry) return { act: 'away-carry' };
  return free ? { act: 'away-go', a: free } : { act: 'away-ok', label: t('away.card_ok') };
}

/* FIRST STEPS LEADS from town (reviewed 2026-12-29: "Go to The Sewer" only shut the card, since the step came first): its card stands under this one, so the press is OK */
export const freeInSteps = (quests, free, go) => (quests && quests.step && go === 'ground' ? null : free);

renderAway.patch = function patchAway(body, ctx) {
  const root = body.querySelector('.haway');
  const list = linesOf(ctx);
  const own = (a) => heroOf(ctx, a);
  /* Carry on, while on offer, is the card's one press (../carry-on.js); its plan stands over the press */
  const plan = root.querySelector('.haway-carry'), carry = patchCarry(plan, ctx);
  /* what needs a decision, from the heroes' envelopes and the server's Carry on plan: each row's words, and its press only where the card's one press is not the same move (needs-you.js pressHeld) */
  const blocks = new Map(list.map((a) => [a, awayBlockOf(own(a), a)]));
  const idle = ctx.peers().filter((p) => assignmentOf(p).kind === 'idle').map((p) => ({ slot: p.slot, name: nameOf(p) || t('away.your_hero') }));
  const needCtx = { doc: ctx.doc, peers: () => ctx.peers(), plan: carryPlanFor(ctx), wearOn: !!(carryPlanFor(ctx) || {}).wearOn }, ranked = rankNeeds(needsRowsOf(needCtx)), first = ranked.shown[0] || null;
  const next = nextOf(list, own, idle, first ? first.text : '', !!first && first.kind === 'gear_choice'), free = freeLineOf(list, own), lead = leadOf(freeInSteps(questsOf(ctx.character, ctx.peers()), free, free ? blocks.get(free).go : ''), carry, next, first), held = lead.a ? [blocks.get(lead.a).go + ':' + lead.a.slot] : lead.need ? [lead.need.go + ':' + lead.need.slot] : [];
  /* the plan stands only over its own press (playtest loop 8: a paragraph a hero on what to pack, over a press that went nowhere) */
  const carrying = lead.act === 'away-carry';
  cls(root, 'is-carry', carrying);
  if (carry && !carrying) prop(plan, 'hidden', true);
  /* a hero's press: its words ("Sending…" while its ask is out), its go */
  const pressOf = (el, a) => {
    text(el, a.pending ? t('heroes.sending') : againArmed(ctx, a) ? t('controls.enter_anyway') : blocks.get(a).label);
    attr(el, 'data-go', blocks.get(a).go);
    attr(el, 'data-hunt', blocks.get(a).ground);
    attr(el, 'data-alert', a.key);
    prop(el, 'disabled', !!a.pending);
  };
  const asked = Object.assign({}, needNow(ctx), { held }, { ranked });
  patchNeeds(root.querySelector('.haway-needs'), needCtx, asked);
  /* THE RESULTS (../away-party.js): how long (the party's, one head), what ended, the tables, the best find, can they hunt now */
  const one = oneSpanOf(list);
  text(root.querySelector('.haway-gone'), awayFor(one));
  text(root.querySelector('.haway-lead'), endedLineOf(list, own));
  /* a row a hero, hunters and workers alike (../away-party.js heroesOf): what it is doing now, then what the absence changed */
  /* ...then the heroes no line tells: in town with nothing to do when the player left, and still (review 2026-12-31: three heroes idle for nine hours read "Ready") */
  const stood = idle.filter((p) => !list.some((a) => a.slot === p.slot)).map((p) => ({ slot: p.slot, key: 'idle:' + p.slot, name: p.name, said: t('away.now_idle'), nums: '', more: true }));
  rows(root.querySelector('.haway-rows'), rowsShown(ctx, list, heroesOf(list, (a) => { const cs = own(a); return cs ? awayNowOf(cs, a) : null; }, own)).concat(stood), {
    key: (r) => r.key,
    build: () => element(ctx.doc, '<li class="haway-row"><b></b><span class="haway-said"></span><small class="haway-nums"></small></li>'),
    patch: (li, r) => { text(li.querySelector('b'), r.name); text(li.querySelector('.haway-said'), r.said); text(li.querySelector('.haway-nums'), r.nums); },
  });
  /* two hunters or more: the gold summed, never the Levels, which are each hero's own (qa-mid-1211, "Party +20" in the Level column) */
  const res = resultsOf(list, own), totalEl = root.querySelector('.haway-total');
  text(totalEl, res.total && res.total.gold !== null ? t('away.total_gold', { gold: goldWords(res.total.gold) }) : '');
  prop(totalEl, 'hidden', !totalEl.textContent);
  /* a Trait piece the absence found leads it, its standing in that standing's ink, its Traits and who found it (blind newcomer audit v0.3.10) */
  /* ...else the find a hero of the account can use, or one that sells high, never a copy of what they wear (../loot-for.js lootFor) */
  const heroes = [ctx.character].concat(ctx.peers().filter((p) => p !== ctx.character)).filter(Boolean);
  const best = bestOf(list, (a) => blocks.get(a).pieces, (id) => lootFor(heroes, id)), find = root.querySelector('.haway-find'), ico = find.querySelector('.hsum-ico');
  prop(find, 'hidden', !best);
  for (const s of ['is-very_rare', 'is-signature']) cls(find, s, !!(best && best.piece) && standingClass(best.piece) === s);
  const icoKey = best ? (best.piece ? best.piece.id : best.id) : '';
  if (ico.getAttribute('data-ico') !== icoKey) { ico.setAttribute('data-ico', icoKey); ico.innerHTML = best ? itemIconHtml(ctx.glyphs, best.piece || best.id) : ''; }
  text(find.querySelector('.haway-find-rar'), best && best.piece ? standingWord(best.piece) : '');
  /* ...and what it asks of the hero who found it, while they are short (QA pass 13 QX-NEED: every item row says its need) */
  const finder = best ? heroOf(ctx, best.a) : null;
  text(find.querySelector('b'), !best ? '' : best.piece ? pieceName(best.piece) + (traitWords(best.piece) ? ' · ' + traitWords(best.piece) : '')
    : finder ? withNeed(finder, best.id, itemName(best.id)) : itemName(best.id));
  /* who it is for ("Upgrade for Orla"), else who found it */
  text(find.querySelector('.haway-find-who'), best && best.use ? lootForWords(best.use) : best && best.a.facts.name ? best.a.facts.name : '');
  const paid = [bossLineOf(list, own), tallyPaidOf(list, own)].filter(Boolean).join(' '), tallyEl = root.querySelector('.haway-tally');
  text(tallyEl, paid);
  prop(tallyEl, 'hidden', !paid);
  text(root.querySelector('.haway-next'), next ? next.text : '');
  const cook = cookLineOf(ctx, list), cookEl = root.querySelector('.haway-cook'), cookGo = cookEl.querySelector('button');
  prop(cookEl, 'hidden', !cook);
  text(cookEl.querySelector('span'), cook ? t('away.cook_why', { name: cook.name, item: itemName(cook.store) }) : '');
  text(cookGo, cook ? cookLink(cook).words : '');
  attr(cookGo, 'data-slot', cook ? String(cook.slot) : null);
  attr(cookGo, 'data-job', cook ? cook.job : null);
  /* THE ONE PRESS, and what it answered */
  const go = root.querySelector('.haway-lead-go'), cp = carryPressOf(ctx), to = root.querySelector('.haway-carry-to');
  /* where the press sends whom, beside it whatever the card is scrolled to */
  text(to, carrying ? cp.to : '');
  prop(to, 'hidden', !carrying || !cp.to);
  attr(go, 'data-hs-act', lead.act);
  attr(go, 'data-slot', lead.act === 'away-work' || lead.act === 'away-hunts' || lead.act === 'away-tower' ? String(lead.slot) : null);
  if (!lead.need) attr(go, 'data-slots', null);
  if (lead.a) pressOf(go, lead.a);
  else if (lead.need) { attr(go, 'data-alert', null); patchDoor(go, lead.need, asked); }
  else {
    for (const k of ['data-go', 'data-hunt', 'data-alert']) attr(go, k, null);
    text(go, lead.act === 'away-carry' ? cp.label : lead.label);
    prop(go, 'disabled', carryPressOf(ctx).pending);   // Carry on's own press out (it is the lead only while its plan sends a hero)
  }
  text(root.querySelector('.haway-lead-msg'), lead.act === 'away-carry' ? cp.msg : lead.a ? (againArmed(ctx, lead.a) ? againAsks(ctx).msg : lead.a.msg || '') : root.querySelector('.haway-each').open ? '' : asked.msg || '');   // a row's answer, while Details that holds its own line is shut
  /* the foot's OK is the card's way out; while the one press is Rest it is the same press, so it goes */
  prop(root.querySelector('.haway-foot [data-hs-act="away-ok"]'), 'hidden', lead.act === 'away-ok');
  /* DETAILS: the party's lines once (the store bill, one Talent line for every hero, a work built), never a line a hero */
  const bill = storeBillOf(list), billEl = root.querySelector('.haway-bill');
  text(billEl, bill);
  prop(billEl, 'hidden', !bill);
  const talent = awayTalentOf(list, own), tal = root.querySelector('.haway-talent');
  text(tal.querySelector('span'), talent ? talent.text : '');
  attr(tal.querySelector('button'), 'data-slot', talent ? String(talent.slot) : null);
  prop(tal, 'hidden', !talent);
  const builtBy = list.find((a) => builtWhileAway(own(a), a) !== null), built = builtBy ? builtLine(builtWhileAway(own(builtBy), builtBy)) : '';
  if (builtBy && !built) loadWorksBody(() => { if (body.isConnected !== false) renderAway.patch(body, ctx); });
  text(root.querySelector('.haway-built'), built);
  prop(root.querySelector('.haway-built'), 'hidden', !built);
  const mine = ctx.character ? list.find((a) => a.slot === ctx.character.slot && blocks.get(a).summary) : null;
  const sum = root.querySelector('[data-hs-act="away-summary"]');
  prop(sum, 'hidden', !mine);
  attr(sum, 'data-alert', mine ? mine.key : null);
  /* each hunter's reason is the card's what-ended line when they share it, so its row says it only when they differ (a job is no hunt) */
  const hunters = list.filter((a) => !a.work), shared = hunters.length > 1 && new Set(hunters.map((a) => blocks.get(a).why)).size < 2;
  rows(root.querySelector('.haway-heroes'), list, {
    key: (a) => a.key,
    build: (a) => { const li = heroRow(ctx); for (const b of li.querySelectorAll('button')) b.setAttribute('data-alert', a.key); return li; },
    patch: (li, a) => {
      const b = blocks.get(a);
      text(li.querySelector('.haway-name'), b.name);
      text(li.querySelector('.haway-place'), [b.place, goneOf(a) - one >= ONE_SPAN_MS ? awayFor(goneOf(a)) : ''].filter(Boolean).join(' · '));
      rows(li.querySelector('.haway-pieces'), b.pieces, {
        key: (p) => p.id,
        build: (p) => element(ctx.doc, '<li class="haway-best ' + standingClass(p) + '"><span class="hsum-ico">' + itemIconHtml(ctx.glyphs, p) + '</span><span class="haway-best-name"><small></small><b></b><span class="hsum-rule"></span></span></li>'),
        /* ...and what its Traits do (QA pass 18 P2-5: the effect stood only in the bag's tooltip) */
        patch: (el, p) => { text(el.querySelector('small'), standingWord(p)); text(el.querySelector('b'), pieceName(p) + (traitWords(p) ? ' · ' + traitWords(p) : '')); text(el.querySelector('.hsum-rule'), ruleWords(p, own(a))); },
      });
      /* ...and a job's words are its row in the jobs table, never said again here */
      /* ...nor the yard's end, which the head says whole ("Training ended (no gold for the next hour)" read as a third answer) */
      text(li.querySelector('.haway-why'), a.work || shared || b.yardOver ? '' : b.why);
      /* what it does now and since when (a yard that took over, still training; ended so long ago), its own */
      text(li.querySelector('.haway-when'), b.when);
      const go = li.querySelector('[data-hs-act="away-go"]');
      pressOf(go, a);
      /* the one press is the card's: the hero it belongs to keeps no second copy here */
      prop(go, 'hidden', lead.a === a);
      const bless = li.querySelector('[data-hs-act="away-bless"]');
      text(bless, b.bless);
      prop(bless, 'hidden', !b.bless);
      const rest = li.querySelector('.haway-rest');
      prop(rest, 'hidden', !b.rest);
      /* the loops that use no stamina are presses alone: the sentence that explained them is the hunt summary's (Tyler 2026-12-07: no mechanic explained on a results card) */
      rows(rest.querySelector('.haway-rest-go'), b.rest ? b.rest.loops : [], {
        key: (l) => l.go,
        build: () => { const btn = element(ctx.doc, '<button type="button" class="hh-tool" data-hs-act="away-free"></button>'); btn.setAttribute('data-alert', a.key); return btn; },
        patch: (el, l) => { text(el, l.label); attr(el, 'data-go', l.go); prop(el, 'disabled', !!a.pending); },
      });
      /* the lead hero's answer is the one press's, under it */
      text(li.querySelector('.haway-msg'), lead.a === a ? '' : againArmed(ctx, a) ? againAsks(ctx).msg : a.msg || '');
    },
  });
  patchIronAway(root, ctx, { list, best });   // the new interface's moment and Next Hunt (./away-iron.js); hidden with the switch off
  foldCue(body, root);
  showAnswer(body);
};
renderAway.title = ironAwayTitle;   // the window's name under the new interface ("Hunt Summary"); null keeps the row's

/* lines still under the fold: a phone's card fades into its press until it is read to the end (summary.css; played 2026-12-29: nothing said it scrolls) */
const CUED = new WeakSet();
function foldCue(body, root) {
  const cue = () => cls(root, 'is-more', body.scrollTop + body.clientHeight < body.scrollHeight - 12);
  if (!CUED.has(root) && body.addEventListener) { CUED.add(root); body.addEventListener('scroll', cue, { passive: true }); }
  cue();
}

/* A HERO'S OWN PRESSES ASK WHAT ENTER ASKS (QA pass 10 F3, ../go-ask.js): its Hunt again on its own row, Equip upgrades and go back in on the card's
   line, each said once and answered by the next press while the words stand. */
const AGAIN = new WeakMap();
const againAsks = (ctx) => { let s = AGAIN.get(ctx); if (!s) { s = holdAsks('away', { msg: '', msgAt: null }); AGAIN.set(ctx, s); } return s; };
const againArmed = (ctx, a) => { const s = againAsks(ctx); return s.msgAt === a.key && askUp(s); };
function againAsked(ctx, a) {
  const cs = heroOf(ctx, a), h = cs ? huntOf(cs) : null;
  const ask = h && h.sessionId === a.session ? goAskOf(cs, h.huntId, { bold: boldJoin(ctx.account, cs, h.huntId) }) : null;
  return asksFirst(againAsks(ctx), ask && { key: ask.key + a.key, words: ask.words }, a.key);
}
/* A PRESS AND WHAT IT ANSWERED, BOTH IN VIEW (QA pass 11 B: in a short card the armed question lay on the Enter anyway press it asked for). The
   card's lines stand in its flow under their press (summary.css), never stuck over it; the paint that writes the pressed row's line (a question at
   once, else the server's answer) moves the body just enough to show it whole above the foot. The one press answers under itself. */
const PRESSED = new WeakMap();
function showAnswer(body) {
  const el = PRESSED.get(body), own = el && (el.closest('.haway-lead-acts') ? body.querySelector('.haway') : el.closest('.haway-carry, .haway-needs, .haway-hero') || body.querySelector('.haway-hero'));
  const line = own && own.querySelector('.hh-intent-msg:not(:empty)');
  if (line) { PRESSED.delete(body); revealInWindow(line); revealInWindow(el); }
}

/* Where hero `slot`'s next ground press goes: 'town' or 'hunts', by the card its own coach holds (the viewed hero's ctx, or a copy for another). */
function groundWay(ctx, slot, own) {
  const cs = own ? ctx.character : ctx.peers().find((p) => p.slot === slot);
  return cs ? aloneWay(heldCard(own ? ctx : Object.assign({}, ctx, { character: cs }))) : 'hunts';
}

/* A press that leaves the card: `go`'s window, that hero's (another hero's is shown first, as the hero rows do); the hero on screen's Bless opens the
   Shop on Services, its next ground Hunts on that ground. */
function openFor(ctx, slot, go, el) {
  const own = ctx.character && ctx.character.slot === slot, hunt = el.getAttribute('data-hunt');
  ctx.wm.close('away');
  /* THE NEXT GROUND PASSES THROUGH TOWN, as the end card's Go on alone does (../back-in-town.js aloneWay): while that hero's coach holds a town card
     (Tamsin's wolves, Sell junk) the card closes on town, another hero shown first; else Hunts opens on the ground */
  if (go === 'ground' && groundWay(ctx, slot, own) === 'town') { if (!own) ctx.goTo?.(slot, null); }
  else if (go === 'ground' && own && hunt) ctx.wm.goTo('hunts', { tab: hunt, find: null });
  else if (go === 'bless' && own) ctx.wm.openTab('shop', 'services');
  else ctx.goTo?.(slot, OPENS[go] || null);
}

/* THE LINES THE CARD TOLD (Tyler 2026-12-07: three toasts stood beside it, each a hero's "has ended · Out of stamina"): while it stands none shows
   (widgets/alerts.js), and closing it reads them with its own, for the heroes it told. */
const TOLD_KINDS = Object.freeze(['ended', 'party', 'trained', 'low', 'talent', 'tally']);
/* The lines the card told for these heroes' slots, read. */
function readTold(ctx, slots) {
  for (const a of ctx.alerts.list().slice()) if (TOLD_KINDS.includes(a.kind) && slots.includes(a.slot)) ctx.alerts.dismiss(a.key);
}
/* Every away line is read: the card closing (OK, the close, Esc) or a press that leaves it. `report`: the hunt report told them, and a death's own card is still to come. */
/** Is every line old news: its hunt over and the Hunt Report that tells it closed since? That report tells the whole party of the hero it was read on. Pure but for the cards. */
export function allRead(ctx, list) {
  const done = (a) => { const o = ctx.peers().find((p) => p.slot === a.slot); return !!o && !!a.session && a.ended === true && summaryDone(o, a.session); }, read = list.filter(done);
  return read.length > 0 && list.every((a) => done(a) || (!a.work && a.ended === true && read.some((r) => r.facts.hunt === a.facts.hunt)));
}
function dismissAll(ctx, report = false) {
  readTold(ctx, linesOf(ctx).map((a) => a.slot));
  for (const a of linesOf(ctx)) ctx.alerts.dismiss(a.key);
  /* its Needs you death row too, once read (QA pass 6) */
  for (const cs of ctx.peers()) if (!report || !deathPopupOf(cs)) seeLastDeath(cs);
}

renderAway.act = function actAway(ctx, body, action, ev, el) {
  if (ev.type !== 'click') return false;
  if (body) PRESSED.set(body, el);
  if (action === 'rare-square') { pressRareSquare(ctx, el && el.getAttribute('data-r')); return true; }   // the squares of unopened Rares (away-iron.js)
  if (action === 'away-ok') { ctx.wm.close('away'); return true; }
  /* Carry on: the account's one press; each hero that went has its away line read, and the card goes once none is left */
  if (action === 'away-carry') {
    pressCarry(ctx, () => { if (ctx.wm.isOpen('away')) renderAway.patch(body, ctx); }, (slots) => {
      readTold(ctx, slots);
      for (const a of linesOf(ctx)) if (slots.includes(a.slot)) ctx.alerts.dismiss(a.key);
      if (!linesOf(ctx).length) ctx.wm.close('away');
    });
    return true;
  }
  /* a Needs you row's press: the window that decides it, the hero it names first (another hero's is shown first, as the hero rows do) */
  if (action === 'away-need') {
    const go = el.getAttribute('data-go');
    /* a press that stays on the card (../needs-you/press.js): Bless all, Equip upgrades, Equip upgrades and go back in */
    if (pressNeed(ctx, go, (el.getAttribute('data-slots') || '').split(',').filter(Boolean).map(Number), () => { if (ctx.wm.isOpen('away')) renderAway.patch(body, ctx); })) return true;
    openFor(ctx, Number(el.getAttribute('data-slot')), go, el);
    return true;
  }
  /* the Cook line (../cook-next.js): Work on that job, for the hero it names (the shown one opens on the job's row) */
  if (action === 'away-cook') {
    const slot = Number(el.getAttribute('data-slot')), job = el.getAttribute('data-job');
    ctx.wm.close('away');
    if (ctx.character && ctx.character.slot === slot) ctx.wm.goTo('skills-trade', targetOf({ kind: 'job', job }));
    else ctx.goTo?.(slot, 'skills-trade');
    return true;
  }
  /* a job for the idle hero the card names (../away-party.js nextOf `work`) */
  if (action === 'away-work') { openFor(ctx, Number(el.getAttribute('data-slot')), 'work', el); return true; }
  /* ...or Hunts, while the day's Work Time is gone */
  if (action === 'away-hunts') { openFor(ctx, Number(el.getAttribute('data-slot')), 'hunts', el); return true; }
  /* ...or the Burning Tower, for the hero it waits for */
  if (action === 'away-tower') { openFor(ctx, Number(el.getAttribute('data-slot')), 'tower', el); return true; }
  /* the party's Talent line (../away-party.js awayTalentOf): the Talents of the hero it names first */
  if (action === 'away-talents') { openFor(ctx, Number(el.getAttribute('data-slot')), 'talents', el); return true; }
  /* away-free: a stamina-free loop's press (its own act: a phone hides the first hero's row copy of away-go, summary.css) */
  if (action !== 'away-go' && action !== 'away-summary' && action !== 'away-bless' && action !== 'away-free') return false;
  const a = linesOf(ctx).find((x) => x.key === el.getAttribute('data-alert'));
  if (!a || a.pending) return true;
  const go = action === 'away-bless' ? 'bless' : action === 'away-summary' ? 'summary' : el.getAttribute('data-go');
  if (go === 'again') { if (againAsked(ctx, a)) renderAway.patch(body, ctx); else restart(ctx, body, a); return true; }
  openFor(ctx, a.slot, go, el);
  return true;
};

/* Hunt again: that hero's ONE restart intent; the press goes off until the server answers. The line goes once the new hunt is the hero's
   (awayLineNow: another session), and the card with it once no line is left. A refusal is said on the hero's own line. */
async function restart(ctx, body, a) {
  const cs = heroOf(ctx, a);
  if (!cs) return;
  ctx.alerts.mark(a.key, true, '');
  renderAway.patch(body, ctx);
  let r;
  try { r = await cs.restartHunt(a.session, friendRisk(ctx.account, cs, (huntOf(cs) || {}).huntId)); } catch (e) { r = { ok: false, error: 'network' }; }
  if (r && r.ok) { readTold(ctx, [a.slot]); ctx.alerts.dismiss(a.key); if (!linesOf(ctx).length) ctx.wm.close('away'); }
  else ctx.alerts.mark(a.key, false, playCapOf(r) ? '' : refusalWords(r && r.error));
  if (ctx.wm.isOpen('away')) renderAway.patch(body, ctx);
}

/**
 * The shell's mount: open the card when the centre raises an away line it has not shown, and keep it to its lines. The summary of the
 * viewed hero's hunt this card tells is not opened beside it (the card is the return's one notice), and a death's popup goes first.
 * Returns the unsubscribe.
 */
renderAway.follow = function followAway(ctx, refresh) {
  const centre = ctx.alerts;
  if (!centre || typeof centre.subscribe !== 'function') return () => {};
  const shown = new Set(), visit = visitOf(ctx);
  /* `at`: the window this return is told in, the card or (?ui=iron) the hunt report of the hunt it tells (../return-report.js); the card opened over it leads back to it */
  let open = false, busy = false, at = 'away', behind = false;   // `behind`: the report is what the card's Back returns to
  const step = () => {
    if (open && at !== 'away' && ctx.wm.isOpen('away')) { const was = at; at = 'away'; behind = true; ctx.wm.close(was); }
    const up = ctx.wm.isOpen(at);
    if (open && !up && behind) { behind = false; queueMicrotask(() => { if (!ctx.wm.isOpen('hunt-summary') || !returnOf(ctx)) { dismissAll(ctx); return; } at = 'hunt-summary'; open = true; refresh(at); }); }
    else if (open && !up) { dismissAll(ctx, at !== 'away'); at = 'away'; }
    open = up;
    const list = linesOf(ctx);
    const told = !shown.size && visit.shut();   // closed while it still loaded: read, as any report the player closes
    if (!up && list.length && told) { for (const a of list) shown.add(a.key); dismissAll(ctx, true); return; }
    /* a hunt that was over before the player left, its report closed: nothing is new, so the return is read (review 2026-12-31: it opened again after a day of Work) */
    if (!up && allRead(ctx, list)) { for (const a of list) shown.add(a.key); dismissAll(ctx, true); return; }
    if (!up && list.some((a) => !shown.has(a.key)) && !ctx.wm.isOpen('death') && !visit.busy()) {
      for (const a of list) shown.add(a.key);
      open = true;
      at = returnOf(ctx) ? 'hunt-summary' : 'away';
      ctx.wm.open(at);
      /* ...over the summary of the same hunt if that opened first (shell.js opens none while the card is up); one the player opens later stays */
      const cs = ctx.character, top = cs ? summariesOf(cs)[0] : null;
      if (at === 'away' && ctx.wm.isOpen('hunt-summary') && top && list.some((a) => a.slot === cs.slot && a.session === top.id)) ctx.wm.close('hunt-summary');
    }
    if (!open) return;
    if (at !== 'away') { refresh(at); return; }
    if (!list.length) { ctx.wm.close('away'); return; }
    followCarry(ctx, () => refresh('away'), !up);
    refresh('away');
  };
  /* the window manager and the centre both call back while a step opens or closes: one step at a time, then once more for what it moved */
  let again = false;
  const sync = () => {
    if (busy) { again = true; return; }
    busy = true;
    try { for (let n = 0; n < 4; n++) { again = false; step(); if (!again) break; } } finally { busy = false; }
  };
  const offAlerts = centre.subscribe(sync), offWm = ctx.wm.subscribe(sync);
  sync();
  return () => { offAlerts(); offWm(); };
};
