// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-summary.js — THE HUNT SUMMARY AND WHY A HERO FELL (QoL 8).
//
// Tyler 10-18: "players should spend their time making interesting decisions,
// not repeating decisions they've already made". When a hunt ends the player
// sees ONE card with what it came to and the next move at hand:
//   duration, kills, XP, gold (coin received), loot value (unsold, its own line), balance per hour (raw XP per hour: premium), top loot, supplies used (bag vs store), the end
//   reason in plain words, and the death explanation (death-explain.js);
//   Hunt again   ONE hr_hunt_enter with the same ground, action set, limits and
//                bag. The party is the server's, the checks are the server's.
//   Open bag     opens the Bag
// The last HISTORY_MAX hunts are kept per character in the display-only
// residue (`huntSummaries`) and listed under the card.
//
// The recorder (src/hunt-view/summary-recorder.js, attached when the session is
// made) keeps the newest events of the current hunt and stores the summary once
// when the session ends. Numbers come from the server's sections only. Built once, patched in place (src/render/paint.js).
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, prop, attr, element as li } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { itemName, itemIconHtml, signHtml } from '../widgets/bits.js';
import { topLoot } from '../loot-for.js';
import { itemLines, rareLines, wonOver } from './hunt-summary-lines.js';
import { isBigFind } from '../piece-words.js';
import { runIntent, refusalWords } from '../intent-words.js';
import { endedSessionOf, sanitizeSummaries, huntAgainOf, againRoute, againWord, againWithBag, endWords, reasonWords, groundTitle, goldKeptOf, roomsCleared, reserveEnd } from '../../hunt-view/summary-model.js';
import { callOfHunt } from '../../data/boss-calls.js';
import { WORLD_BOSS } from '../../data/world-boss.js';
import { CLAN_BOSS } from '../../data/clan-boss.js';
import { worldBossOf } from '../../session/world-boss.js';
import { BOSS_HALL_WORDS, roomOfHunt } from '../../data/boss-halls.js';
import { packFor } from '../hunt-list.js';
import { partyMembershipOf, huntName } from '../../session/party-sections.js';
import { startPartyHunt, warnPartyGround, dropPartyPick } from '../../session/party-intents.js';
import { ownPartyOf, againAllWords, againAll, againRiskOf } from '../carry-on.js';
import { pressJobBlock } from '../job-words.js';
import { aloneAsk, aloneBlock, goAlone } from './hunt-alone.js';
import { attach, summariesOf, liveDeaths, liveSummaryOf } from '../../hunt-view/summary-recorder.js';
import { nameOf, bagOf, bagExpandOf, blessingsOf } from '../../session/item-sections.js';
import { staminaOf, goldFloorOf } from '../../session/hunt-sections.js';
import { endCardAfter, spanWords } from '../after-hunt.js';
import { roomFinds } from '../room-finds.js';
export { roomFinds };
import '../../data/text/late/early.js';
import { resultHtml, patchResult, goldFig } from '../result-block.js';
import { partyResultHtml, partyResultRows, patchPartyResult, partySpotHead, partyTimes, mateCardsOf } from '../party-result.js';
import { afterDoneWords } from '../hunt-after.js';
import { glyphSvg } from '../launcher.js';
import { heldCard, heldStep, homeFirst, nextPressWords } from '../launcher-coach.js';
import { coachWindow, coachTab } from '../../data/hunt-tutorial.js';
import { gearRead } from '../gear-use.js';
import { townStepsOf, depositPlanned, alwaysSell, aloneWay, townAsk } from '../back-in-town.js';
import { RELIEF, bagHeroOf, crewOf, companyRows, companyPress, sellOut, raresOf } from '../company-chores.js';
import { equipUpgrades } from '../widgets/upgrade-line.js';
import { blessAll } from '../bless-all.js';
import { t } from '../../render/player-text.js';
import { moreHtml } from '../more.js';
import '../../data/text/late/boss.js';
import '../../data/text/late/tower.js';
import '../../data/text/late/catacomb.js';
import { skillWord } from '../training-words.js';
import { trainingOf as trainedBy } from '../../data/training.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { towerOf } from '../../session/tower-sections.js';
import { catacombOf } from '../../session/catacomb-sections.js';
import { TOWER_RULES, runRulesOf } from '../../data/tower.js';
import { climbEnd, wallWords } from '../tower-words.js';
import { levelOf } from '../../session/character-sections.js';
import { climbCardHtml, patchClimbCard } from './climb-card-door.js';
import { targetOf, gotoKey } from '../goto.js';
import { sideName, spanWords as standingWords } from '../faction-words.js';
import { riskHtml, rulesHtml, patchReport } from '../hunt-report.js';
import { whyHtml, patchWhy, askWhy } from '../why-died.js';
import { watchHtml, patchWatch, openWatch } from '../death-replay.js';
import { armAsk, armTold, askStands, askUp, dropAsk, holdAsks } from '../armed-ask.js';
import { goAskOf, boldJoin, friendRisk, toldWait, askedPressWords, partyWentWords, goingOwn, dryWords, yardWords } from '../go-ask.js';
import { locale } from '../../data/lang.js';
import { sinceOf } from './report-live.js';
import { kindOf, ironOn, againName, againWait, ironTown, ironResultOf, pastOf, patchIronReport, actIronReport, hoverIronReport, ironReportTitle, openedAfresh } from './hunt-summary-iron.js';
/* the Sell press's loop lives with the company's rows (../company-chores.js); its old door stays open for its readers (tests/qa11-words.mjs) */ export { sellOut };
/* A TOWN TASK THAT ASKS FIRST (../back-in-town.js townAsk): its question's key, '' for none */
const blessAskKey = (s) => (townAsk(s) || { key: '' }).key;
const blessAsked = (sc) => !!sc.asked && /^(bless|spare|room|regear):|^leave$/.test(sc.asked.key);   // or the report's foot's own: Leave Hunt, Equip and Go Back In

/* Why Hunt again has nothing to send: a room's one door (a call's fee, a hall's key, the World Boss panel), or an old hunt that kept no settings. */
export const againOffWords = (cur, cs) => {
  if (cur.hunt === WORLD_BOSS.hunt || cur.hunt === CLAN_BOSS.hunt) return cur.hunt === CLAN_BOSS.hunt ? refusalWords('clan_boss_only') : (worldBossOf(cs) || {}).live ? refusalWords('world_boss_only') : t('boss.over');
  const run = runRulesOf(cur.hunt);   // a run starts only at its own door, the Tower window's tabs
  if (run) return run.family === 'catacomb' ? t('catacomb.again_off') : t('tower.again_off');
  const room = roomOfHunt(cur.hunt);
  if (room && room.kind === 'hall') return BOSS_HALL_WORDS.again.replace('{key}', itemName(room.key));
  /* a ground this hero outgrew (its hunt ended `outgrown`): the server refuses it, and the card's Next ground row is the way on */
  if (cur.reason === 'outgrown') return t('summary.again_outgrown');
  const call = callOfHunt(cur.hunt);
  return call ? t('summary.again_call', { ground: huntName(call.from) }) : t('summary.again_unsaved');
};

/* the Gold Reserve a card's hunt kept, and that card as the new report says its end */
const floorOf = (cs, s) => (Number.isSafeInteger(s.floor) ? s.floor : goldFloorOf(cs)), toldEnd = (ctx, cs, s) => (ironOn(ctx) ? reserveEnd(s, floorOf(cs, s)) : s);
/* Every character the account opens is recorded from its first envelope by the recorder itself (../../hunt-view/summary-recorder.js), so this window can load on its first open. */
const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('hunt-summary', { pending: false, msg: '', pick: null, drawn: null, did: new Map(), sold: { id: null, bySlot: {} } }); SCRATCH.set(cs, s); } return s; };
/* The Back in town steps pressed on this card (by its session id), each with its title as pressed, so a step with nothing left reads
   Done and stays saying what it did. Display only. */
const didOf = (sc, id) => { let d = sc.did.get(id); if (!d) { d = new Map(); sc.did.clear(); sc.did.set(id, d); } return d; };
/* The junk this card's Sell took with no plan (its step's `fresh`), what "Always sell these" offers, by hero slot (a company row sells each
   hero's own). Display only: a reload forgets the offer, never a plan (the plans are the server's). */
const soldOf = (sc, id, slot) => (sc.sold.id === id && Array.isArray(sc.sold.bySlot[slot]) ? sc.sold.bySlot[slot] : []);
/* One hero's own rows, and the card's: this hero's with every other hero of the account home from its party folded in (QA pass 18 P1-1:
   the card offered only the leader's Equip and Sell while a recruit's bag filled; ../back-in-town.js companyTown). */
const ownTown = (ctx, h, sc, id, spent) => townStepsOf(h, didOf(sc, id), soldOf(sc, id, h.slot), id, spent, ctx.peers());
const townOf = (ctx, cs, sc, id) => companyRows([cs, ...crewOf(ctx.peers(), cs)], (h, spent) => ownTown(ctx, h, sc, id, spent));
/* THE REPORT OPENS FIRST, ITS SPARE GEAR IS COUNTED BEHIND IT (2026-12-27): weighing every hero's bag was over half of what held the page as the report opened. So a
   card's first paint under ?ui=iron leaves the town rows and the loot's marks out (`waits`), then a hero is weighed a task (each answer is kept: ../loot-for.js, ../upgrade-plan.js) and the card
   is painted whole. The window itself still opens in the server answer's own turn (WK-6). */
const WEIGHED = new WeakMap();
export function townIn(ctx, cs, sc, id) {
  const view = ctx.doc && ctx.doc.defaultView, had = WEIGHED.get(cs);
  if (had && had.id === id ? had.done : !ironOn(ctx) || !view || !view.requestAnimationFrame) return townOf(ctx, cs, sc, id);
  if (!had || had.id !== id) {
    const at = { id, done: false }, left = [cs, ...crewOf(ctx.peers(), cs)];
    WEIGHED.set(cs, at);
    const next = () => {
      if (WEIGHED.get(cs) !== at) return;
      const h = left.shift();
      if (h) { ownTown(ctx, h, sc, id, 0); view.setTimeout(next); return; }
      gearRead(ctx);
      at.done = true;
      view.setTimeout(() => ctx.refresh('hunt-summary'));
    };
    view.requestAnimationFrame(() => view.setTimeout(next));
  }
  return { steps: [], primary: 'again', waits: true };
}
/* ── The window ── */
/* THE DETAILS, under the presses: the hunt's balance for everyone, balance per hour once the server rates the hunt (10 minutes of it), Level
   XP per hour with no party or solo bonus (hud.an_raw_xp_h) only when the server sent it. The headline figures lead the card in the result
   block. */
/* the loot's unsold value is its own row here (the Gold figure is what the purse kept, coins less supplies; loot is not gold until it is sold) */
const STATS = Object.freeze([['lootValue', t('hud.an_loot_value'), gold], ['balance', t('hud.an_balance'), gold], ['balanceH', t('hud.an_balance_h'), gold], ['rawXpH', t('hud.an_raw_xp_h'), whole]]);

const plus = (n, fmt) => (Number.isFinite(n) && n > 0 ? '+' + fmt(n) : fmt(n));
/* A time the server measured, in the away card's words ("45 min", "6 h 2 min"), or '' when it sent none. */
const took = (ms) => (Number.isFinite(ms) && ms >= 0 ? spanWords(ms) : '');

/**
 * THE RESULT, FIRST (UI audit 2026-11-18 #1): what the card leads with, every figure the stored summary's (the server's, summary-model.js).
 * A hunt: its Level line and the skills it raised, then Level XP (an hour under it), Gold (what the purse kept, its coins and supplies under it) and Kills (the time
 * under it; a called boss counts none, so Time stands there). A TRAINING SESSION (summary-model.js trainingCard): the skill's line from
 * the server's last stop, its XP, what the yard took (the house dummy charges none) and the time, never the hunt's zeros.
 */
export function resultOf(cur) {
  const tr = cur.train;
  if (tr) {
    const skill = skillWord(tr.skill), where = trainedBy(cur.hunt);
    const fee = tr.fee !== null && !(where && where.place !== 'yard');
    return { level: tr.to !== null ? { name: skill, from: tr.from, to: tr.to } : null, ups: [],
      figs: [tr.xp !== null ? { key: 'xp', label: t('training.card_xp', { skill }), value: plus(tr.xp, whole) } : null,
        fee ? { key: 'fee', label: t('training.card_fee'), value: gold(tr.fee) } : null,
        { key: 'ms', label: t('summary.fig_time'), value: took(cur.ms) || whole(null) }].filter(Boolean) };
  }
  const called = !!callOfHunt(cur.hunt);
  return {
    level: cur.lvTo !== null ? { name: t('summary.lv_name'), from: cur.lvFrom, to: cur.lvTo } : null,
    ups: (cur.ups || []).map(([sk, from, to]) => t('summary.skill_up', { skill: skillWord(sk), from, to }))
      /* the standing the hunt earned, per side (the server's standing at its start and end: summary-model.js standingLine) */
      .concat((cur.standing || []).map(([side, ms]) => t('factions.summary_standing', { side: sideName(side), time: standingWords(ms) }))),
    figs: [
      { key: 'xp', label: t('summary.fig_xp'), value: plus(cur.xp, whole), sub: Number.isFinite(cur.xpH) && cur.xpH > 0 ? t('summary.fig_per_hour', { amount: whole(cur.xpH) }) : '' },
      /* GOLD IS WHAT THE PURSE KEPT (post-patch audit 2026-11-18: "Gold +615 gp" beside a hunt whose store food took the purse down): the
         coins less the store's supplies, both under it, the away card's own reading (../result-block.js goldFig); a record with no spend, Coins */
      goldFig(goldKeptOf(cur), cur.gold),
      /* A called boss counts no kill (src/data/boss-calls.js): the reason line says he's down, and "Kills 0" would say he isn't. */
      called ? { key: 'ms', label: t('summary.fig_time'), value: took(cur.ms) || whole(null) }
        : { key: 'kills', label: t('summary.fig_kills'), value: whole(cur.kills), sub: took(cur.ms) ? t('summary.fig_in', { time: took(cur.ms) }) : '' }, ...(cur.points === null || cur.points === undefined ? [] : [{ key: 'points', label: t('boss.points'), value: plus(cur.points, whole) }]),   // the world boss's (1796)
    ],
  };
}

/** A PARTY'S CLIMB SAYS ITS FIGURES ONCE (playtest loop 9: this hero's Level, XP and gold stood under the party's table again, and pushed the tower
    out of view): under the table only what it does not hold, the kills and their time. Pure. */
export function climbResult(r, crew) {
  return crew > 1 ? Object.assign({}, r, { level: null, figs: r.figs.filter((f) => f && (f.key === 'kills' || f.key === 'ms')) }) : r;
}

/** The bag is at the server's cap and the server sells a next rung. */
function bagFull(cs) {
  const g = bagExpandOf(cs), bag = bagOf(cs);
  return !!(g && g.next && bag && bag.length >= g.cap);
}

/** The skeleton (built once). */
export function renderHuntSummary() {
  return '<div class="hsum">'
    + '<p class="hs-note hsum-none">' + t('hunting.no_finished_hunts_yet') + '</p>'
    + '<section class="hsum-live"><h3 class="hw-ledger-head is-on">' + t('hunting.just_now') + '</h3><ul class="hsum-falls hsum-live-falls"></ul></section>'
    + '<section class="hsum-card">'
    + '<header class="hsum-head"><h3 class="hsum-title"></h3><p class="hsum-when"></p></header>'
    /* A BIG FIND LEADS THE CARD (played 2026-12-23: a Very Rare sat below the fold at 1440x900): a Very Rare or a Signature, over the result */
    + '<ul class="hsum-finds hsum-list"></ul>'
    /* THE RESULT, FIRST (UI audit 2026-11-18 #1): the Level line, the three figures, then why it ended (../result-block.js, the away card's block too) */
    + partyResultHtml() + resultHtml() + '<p class="hsum-reason"></p><p class="hsum-series" hidden></p><p class="hsum-loss" hidden></p>' + whyHtml(watchHtml())
    + climbCardHtml()
    /* BACK IN TOWN (UX flow audit 2026-11-11, flow C): the trip home as steps, each one press with its count and value (../back-in-town.js);
       the first open one is the card's one gold press, and a done one stays, ticked. Over Top loot (2026-12-18: under the fold at 1366x657). */
    + '<section class="hsum-town"><h4 class="hw-ledger-head hsum-h-town is-on">' + esc(t('summary.town_head')) + '</h4><ul class="hsum-steps"></ul></section>'
    /* TOP LOOT next. Each list's first class is its own: window-fit.js reads boxes of one tag and first class as rows, and dropped the whole list as one */
    + '<h4 class="hw-ledger-head hsum-h-loot">' + t('hunting.top_loot') + '</h4><ul class="hsum-list hsum-rares"></ul><ul class="hsum-loot hsum-list"></ul><ul class="hsum-mates hsum-falls"></ul>'
    /* THE HUNT REPORT'S RISK BLOCK (GR-66, FB-7; ../hunt-report.js): how close it came, after the loot and the steps home (critic 2 F24), with the details */
    + moreHtml(riskHtml()
    /* the details, quiet, right over the presses (under them they peeked from below a sticky foot, AW-66) */
    + '<dl class="hsum-stats">' + STATS.map(([k, label]) => '<div class="hsum-stat"><dt>' + label + '</dt><dd data-stat="' + k + '"></dd></div>').join('') + '</dl>'
    + rulesHtml()
    + '<h4 class="hw-ledger-head hsum-h-sup">' + t('hunting.supplies_used') + '</h4><ul class="hsum-sup hsum-list"></ul>'
    + '<h4 class="hw-ledger-head hsum-h-deaths">' + t('hunting.what_happened') + '</h4><ul class="hsum-deaths hsum-falls"></ul>', 'hsum-more')
    /* The presses and their answer stay in reach: the reason and the numbers pushed them under a 1366x768 window's fold (door panel 2026-11-04). */
    + '<div class="hsum-foot"><div class="hsum-actions">'
    /* a tutorial card's next step is a press here, never the gold one (Tyler 2026-11-11): that is the first open Back in town step, else "Hunt again" */
    + '<button type="button" class="hh-tool is-link" data-hs-act="coach-next" hidden></button>'
    + '<button type="button" class="hh-tool is-primary" data-hs-act="again">' + t('controls.hunt_again') + '</button>'
    /* Wait: the leader's other answer to "Corwenna is away", as Hunts' Enter's (go-ask.js), only while that ask stands (QA pass 16) */
    + '<button type="button" class="hh-tool" data-hs-act="again-alone" hidden>' + t('summary.again_alone') + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="ask-wait" hidden>' + t('hunts.wait') + '</button>'
    /* after a ground outgrown, the next ground in Hunt again's place: a link (../goto.js), so it is in view as the window opens (audit 2026-11-19 L2);
       shown only as the window's gold press (is-primary below), so it is never drawn as a text link */
    + '<button type="button" class="hh-tool" data-hs-act="next-ground" hidden></button>'
    + '<button type="button" class="hh-tool is-link" data-hs-act="tower" hidden>' + esc(t('tower.end_open')) + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="tower-climb" hidden>' + esc(t('tower.climb_again')) + '</button>'
    + '<button type="button" class="hh-tool is-link" data-hs-act="bag">' + t('controls.open_bag') + '</button>'
    /* a full bag (the server's cap, hr_bag_expand_view) links to Storage's Expand */
    + '<button type="button" class="hh-tool" data-hs-act="expand" hidden>' + t('controls.expand_bag') + '</button></div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>'
    + '</section>'
    + '<h4 class="hw-ledger-head hsum-h-past">' + t('hunting.earlier_hunts') + '</h4><ul class="hw-ledger hsum-past"></ul></div>';
}

const dayTime = (at) => (at === null ? '' : new Date(at).toLocaleString(locale(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));

function lines(host, doc, items) {
  rows(host, items.map((row, i) => ({ t: row, i })), {
    key: (x) => String(x.i), build: () => li(doc, '<li></li>'), patch: (el, x) => text(el, x.t),
  });
}

renderHuntSummary.patch = function patchHuntSummary(body, ctx) {
  const cs = ctx.character;
  const a = attach(cs);
  const sc = scratchOf(cs);
  const root = openedAfresh(ctx, sc, body.querySelector('.hsum'));
  /* THE HUNT ON NOW LEADS (UI audit 2026-11-18: Summary pressed in a hunt showed the hunt before it): its card from the server's analyzer
     (summary-recorder.js liveSummaryOf), the stored ones after it */
  const now = liveSummaryOf(cs);
  /** @type {Array<ReturnType<typeof sanitizeSummaries>[number] & { live?: boolean, since?: number|null }>} */
  const list = [...(now ? [now] : []), ...sanitizeSummaries(summariesOf(cs))];
  const cur = list.find((s) => s.id === sc.pick) || list[0] || null;
  const open = endedSessionOf(cs);
  const huntOpen = !!open && !open.ended;
  let againWhy = '';
  const bare = !cur && !!patchIronReport(root, ctx, { cur: null, sc });   // no hunt to tell, and still a Rare to open
  cls(root, 'is-bare', bare);

  const live = huntOpen ? liveDeaths(a).deaths.slice(-2) : [];
  const liveHost = root.querySelector('.hsum-live');
  cls(liveHost, 'is-on', live.length > 0);
  lines(root.querySelector('.hsum-live-falls'), ctx.doc, live.flatMap((f) => f.lines));

  const card = root.querySelector('.hsum-card');
  cls(card, 'is-on', !!cur || bare);
  cls(root, 'is-empty', !cur && !bare);
  if (cur) {
    const title = root.querySelector('.hsum-title'), won = ironOn(ctx) ? wonOver(cur) : '', ground = won ? t('boss.won', { boss: won }) : groundTitle(cur); text(title, ground); cls(title, 'is-won', !!won);
    text(root.querySelector('.hsum-when'), cur.live ? (cur.since ? (ironOn(ctx) && kindOf(cur) ? dayTime(cur.since) : t('summary.live_when', { time: dayTime(sinceOf(ctx, cur)) })) : ironOn(ctx) ? '' : t('summary.live_row')) : cur.at ? dayTime(cur.at) : '');
    const st = cur === list[0] && !huntOpen ? staminaOf(cs) : null;
    /* the newest hunt, none open: what the hero did after it, from the server's pointer (../after-hunt.js), or what came of the choice the hunt carried (a training session it opened is a hunt of its own, so this one is said either way) */
    /* (the new interface keeps what the hero did after, and leaves the stamina's refill to the Hunt Summary's Next Hunt and the HUD: no standing instruction on a report) */
    const after = cur.live || homeFirst(ctx) ? '' : afterDoneWords(cs, cur.id, nameOf(cs)) || (cur === list[0] && !huntOpen && !ironOn(ctx) ? endCardAfter(cs, cur.id) : '');
    /* A CLIMB (the Burning Tower) is drawn on the tower with its label rows and keys (./climb-card-door.js, ../tower-words.js climbEnd):
       spat out, never died; the reason line keeps only what the hero did after */
    const tw = towerOf(cs);
    const climb = climbEnd(tw, cur, TOWER_RULES.hunt);
    /* ...and a climb's card names how it ended at its head like every other card (QA pass 15 B: a death on Floor 69 read only "New best", the
       "Spat out" row sat below the fold): its end in the run's own words ("Spat out, no XP lost", as a descent's "Carried up, no XP lost"),
       and the floor it ended on from the climb's own end row */
    const out = climb && climb.rows.find((r) => r.id === 'out');
    const wall = ironOn(ctx) ? '' : wallWords(climb, nameOf(cs), (levelOf(cs) || {}).level);
    const why = cur.live ? '' : won ? groundTitle(cur) : climb ? [reasonWords(cur, nameOf(cs), null, null), wall || (!ironOn(ctx) && cur.reason === 'died' && out && out.v)].filter(Boolean).map((x, k, all) => (all.length > 1 && !/[.!?…]$/.test(x) ? x + '.' : x)).join(' ') : [reasonWords(toldEnd(ctx, cs, cur), nameOf(cs), st && !ironOn(ctx) ? st.shownMs : null, floorOf(cs, cur)), roomsCleared(catacombOf(cs), cur)].filter(Boolean).map((x, k, all) => (all.length > 1 && !/[.!?…]$/.test(x) ? x + '.' : x)).join(' ');
    /* two sentences: the reason may end on a label ("Stamina now: 17 min"), so it takes its full stop before what came after (v0.2.141 gate) */
    text(root.querySelector('.hsum-reason'), [why && after && !/[.!?…]$/.test(why) ? why + '.' : why, after].filter(Boolean).join(' '));
    prop(root.querySelector('.hsum-reason'), 'hidden', !why && !after);
    patchClimbCard(root.querySelector('.hsum-climb'), cs, tw, ironOn(ctx) ? null : climb, () => ctx.refresh('hunt-summary'));
    /* its presses: Open chest when it earned keys, Climb again (the Tower window's own door) */
    const toTower = root.querySelector('[data-hs-act="tower"]'), toClimb = root.querySelector('[data-hs-act="tower-climb"]');
    prop(toTower, 'hidden', !climb || !tw || !climb.keys.length);
    /* ...and a descent's card (the Catacombs) has its own door too, the Tower window's Catacombs tab (QA pass 15 B: a greyed gold Hunt again
       stood there reading "Hunt again off"): the same press, in the descent's word */
    const run = runRulesOf(cur.hunt);
    const descent = !climb && !cur.live && !!run && run.family === 'catacomb' && !!catacombOf(cs);
    prop(toClimb, 'hidden', (!(climb && tw) && !descent) || (!!cur.live && ironOn(ctx)));   // no Climb Again beside a climb still on (H108)
    text(toClimb, t(descent ? 'catacomb.descend_again' : 'tower.climb_again'));
    /* A Call out series: how many fights the server counted, how many were won, what it charged (hunt-view/boss-loss.js seriesLine). */
    text(root.querySelector('.hsum-series'), cur.live ? '' : cur.series || '');   // a fight still on is not lost yet
    prop(root.querySelector('.hsum-series'), 'hidden', !!cur.live || !cur.series);
    /* A lost called fight: where it was lost and what answers it (hunt-view/boss-loss.js). */
    text(root.querySelector('.hsum-loss'), cur.loss || '');
    prop(root.querySelector('.hsum-loss'), 'hidden', !cur.loss);
    const crew = cur.live ? [] : partyResultRows(cs, cur, ctx.peers(), summariesOf);   // A PARTY HUNT NAMES THE WHOLE PARTY at the card's top (../party-result.js)
    patchPartyResult(root.querySelector('.hsum-party'), ctx.doc, crew, partySpotHead(cur.hunt), partyTimes(cs, cur, ctx.peers(), summariesOf));
    /* THE NEW INTERFACE (?ui=iron): the same figures in the genre's words, each with its unit (./hunt-summary-iron.js) */
    patchResult(root.querySelector('.hres'), climb ? climbResult(resultOf(cur), crew.length) : ironOn(ctx) && !cur.train ? ironResultOf(resultOf(cur), cur) : resultOf(cur));
    /* the hunt report, the hunt before this one on the same ground for its change line (the list runs newest first); a party's, live or ended, names this hero (qa-late-1211 d) */
    patchReport(root, ctx.doc, cur, list.slice(list.indexOf(cur) + 1).find((x) => x.hunt === cur.hunt && x.report) || null, nameOf(cs) || '', crew.length > 1);
    /* the details: each only when the server sent it, and none on a training card */
    for (const [k, , fmt] of STATS) {
      const dd = root.querySelector('[data-stat="' + k + '"]');
      text(dd, fmt(cur[k]));
      prop(dd.parentNode, 'hidden', !!cur.train || cur[k] === null || cur[k] === undefined);
    }
    cls(root.querySelector('.hsum-stats'), 'is-empty', !!cur.train || STATS.every(([k]) => cur[k] === null || cur[k] === undefined));
    /* WHO EACH FIND IS FOR (../loot-for.js lootFor), on the newest card only, read against what the company wears now */
    const heroes = cur === list[0] ? [cs, ...crewOf(ctx.peers(), cs)] : [];
    const mates = cur.live ? [] : mateCardsOf(cs, cur, ctx.peers(), summariesOf, ironOn(ctx));   // a party's own heroes' finds, each saying whose (playtest 2026-12-20)
    const loot = topLoot(heroes, cur.loot, mates, nameOf(cs) || '', ironOn(ctx) ? cs.slot : null);
    const finds = roomFinds(ctx, cs, cur, mates.map((m) => m.hero));
    /* THE RARES IT FOUND (QA pass 18 P2-5): first under Top loot, each with what its Traits do (../company-chores.js raresOf); the big finds at the card's head */
    const all = raresOf(ctx.peers(), cs, cur, cur === list[0] && !huntOpen), rares = all.filter((x) => !isBigFind(x.p));
    rareLines(root.querySelector('.hsum-finds'), ctx, all.filter((x) => isBigFind(x.p)));
    cls(root.querySelector('.hsum-h-loot'), 'is-on', loot.length + finds.length + rares.length > 0);
    rareLines(root.querySelector('.hsum-rares'), ctx, rares);
    itemLines(root.querySelector('.hsum-loot'), ctx, loot);
    lines(root.querySelector('.hsum-mates'), ctx.doc, finds);
    const sup = cur.supplies.map(([it, src, n]) => ({ it, n, from: src === 'store' ? 'store' : 'bag' }));
    cls(root.querySelector('.hsum-h-sup'), 'is-on', sup.length > 0);
    itemLines(root.querySelector('.hsum-sup'), ctx, sup);
    cls(root.querySelector('.hsum-h-deaths'), 'is-on', cur.deaths.length > 0);
    lines(root.querySelector('.hsum-deaths'), ctx.doc, cur.deaths);
    const parts = [cur, ...mates.map((m) => m.card).filter(Boolean)];
    patchWhy(root, cur, parts);
    patchWatch(ctx, root, cur, parts);
    /* a climb or a descent starts only at its own door, the Tower window: Hunt again has nothing to send for one */
    const again = runRulesOf(cur.hunt) ? null : huntAgainOf(cur);
    const route = again ? againRoute(partyMembershipOf(cs), again.hunt) : null;
    const go = root.querySelector('[data-hs-act="again"]');
    /* a training card's press opens the Training window on its Start (its own door, hr_training_start) */
    const trainAgain = !!cur.train;
    /* THE LEADER OF A PARTY THE ACCOUNT FILLS ALONE: "Hunt again, all four" is Carry on for that party's heroes (21-combat change 9, ../carry-on.js) */
    /* ...and A MEMBER of that party: the player owns its leader too, so every hero's card has the party's one press (playtest 2026-12-07) */
    const own = route && (route.how === 'party' || route.led) ? ownPartyOf(ctx, cs) : null;
    /* A MEMBER OF ANOTHER PLAYER'S PARTY: its leader picks the hunt; Go alone leaves the party and hunts this ground in one press */
    const alone = !own && !!route && route.led === true && !!again;
    prop(root.querySelector('[data-hs-act="again-alone"]'), 'hidden', !alone || huntOpen || trainAgain);
    /* an ask of Hunt again's stands while the server's record still makes it (go-ask.js); the party's own (a bill, the plan's heroes) is judged by its press */
    const ask = again && route && route.how && !own ? againAsk(ctx, cs, again.hunt, route.how) : null;
    /* ...and Go alone's, by its own rule (aloneAsk) */
    const aloneNow = alone ? aloneAsk(cs, again.hunt) : null, aloneUp = !!aloneNow && askStands(sc, aloneNow.key);
    if (sc.asked && !sc.pending && !own && !blessAsked(sc) && !aloneUp && !(ask && ask.key === sc.asked.key)) dropAsk(sc);
    text(root.querySelector('[data-hs-act="again-alone"]'), t(aloneUp ? 'controls.enter_anyway' : 'summary.again_alone'));
    /* ...an ask that leaves a seat in town reads Go without it (1127-party-start-leaves-away.sql); back into the hunt its party is still on, the seat's own word, Rejoin or Join, never Hunt again (QA pass 15) */
    const armed = ask && askStands(sc, ask.key) ? ask : null;
    text(go, trainAgain ? t('training.card_again') : askUp(sc) && !blessAsked(sc) && !aloneUp ? askedPressWords(armed) : againName(ctx, cs, cur, route, own, own ? againAllWords(own.length, againRiskOf(ctx, cs, again.hunt)) : t(againWord(partyMembershipOf(cs), route))));
    prop(root.querySelector('[data-hs-act="ask-wait"]'), 'hidden', trainAgain || !(armed && armed.without));
    /* a hero at a job goes nowhere (job-words.js): its own, or an own hero's in the party this press would start; a member's press back into its
       party's hunt walks it in alone, so only its own (pressJobBlock, QA pass 9) */
    const job = huntOpen || trainAgain ? '' : pressJobBlock(cs, ctx.peers(), !route || route.how === 'party' || !!own) || againWait(ctx, cs, cur, route, own);
    prop(go, 'disabled', sc.pending || huntOpen || !again || !(route.how || own) || !!job);
    /* ...only opens a window, which says itself whether Start can go (a session running, out hunting, the purse): never off for a rule */
    if (trainAgain) prop(go, 'disabled', sc.pending);
    attr(go, 'title', trainAgain ? t('training.card_again_title') : huntOpen ? t('hunting.a_hunt_is_already_running') : !again ? againOffWords(cur, ctx.character) : (!own && route.why) || t('hunting.same_ground_bar_and_limits'));
    /* Hunt again off says why on the line under it, not only in a title (say-why). */
    againWhy = trainAgain ? '' : huntOpen ? t('hunting.hunt_again_off_a_hunt_is_already') : !again ? (roomOfHunt(cur.hunt) ? againOffWords(cur, ctx.character) : t('summary.again_off', { why: againOffWords(cur, ctx.character) })) : route.why && !own ? t('hunting.hunt_again_off', { why: route.why }) : job ? t('summary.again_off', { why: job }) : '';
    /* the steps are about the bag NOW: the newest hunt's card only, with no hunt running */
    const town = ironTown(ctx, cur === list[0] && !huntOpen ? townIn(ctx, cs, sc, cur.id) : { steps: [], primary: 'again' });
    if (blessAsked(sc) && !/^(leave$|regear:)/.test(sc.asked.key) && !sc.pending && !town.steps.some((s) => !s.done && blessAskKey(s) === sc.asked.key)) dropAsk(sc);   // the question stands at the price it asked
    patchTown(root, ctx, sc, town);
    /* the new interface's report: its header, column, stage and foot (./hunt-summary-iron.js); nothing with the switch off. Its shelf holds the big finds too,
       first (playtest 2026-12-24: a hunt that found 3 Signatures and 8 Rares read "Found This Hunt 11", then 8 once it ended) */
    patchIronReport(root, ctx, { cur, climb, name: nameOf(cs) || '', rares: all.filter((x) => isBigFind(x.p)).concat(rares), mates, loot, newest: cur === list[0], town, sc, risk: again && own ? againRiskOf(ctx, cs, again.hunt) : null, first: list.length === 1 && !!cur && cur.lvFrom === 1 });
    cls(go, 'is-primary', town.primary === 'again');
    /* ...but a press that cannot go is never the window's gold one (QA pass 15 B: a greyed Hunt again drawn as the primary) */
    if (root.classList.contains('is-full') || (!trainAgain && (huntOpen || !again || !(route.how || own) || !!job))) cls(go, 'is-primary', false);
    /* A GROUND OUTGROWN (audit 2026-11-19 L2, played at 1440x900: the window led with a greyed Hunt again and "Hunt again off: Ground
       outgrown", the Next ground row under the sticky foot): the foot's gold press is that ground, Show's own link, and Hunt again goes */
    /* ...and so is Recruit your party (FB-5, art review 2026-11-21 #2; Tyler RD-Q6 a): its press is the foot's, a link to All characters, where
       the one recruit press is (../goto.js `recruits`) */
    const home = cur === list[0] && !huntOpen && town.primary !== 'party' && homeFirst(ctx);   // a phone's new party cooks, spends its Talent Points and takes its task first: the tip beside the sheet says so. An account of one hero makes its party before any of it
    const way = !home && (town.primary === 'ground' || town.primary === 'party') ? town.steps.find((s) => s.id === town.primary) : null;
    const toGround = root.querySelector('[data-hs-act="next-ground"]');
    text(toGround, way ? (way.id === 'party' ? way.verb : t('summary.go_ground', { ground: way.name })) : '');
    attr(toGround, 'data-hs-goto', way ? gotoKey(targetOf(way.place)) : null);
    prop(toGround, 'hidden', !way);
    cls(toGround, 'is-primary', !!way);
    /* a phone's stacked sheet puts the foot above the steps then (summary.css), so the press is in view as it opens */
    cls(root.querySelector('.hsum-card'), 'is-onward', !!way);
    if ((way && !town.beside) || home) againWhy = '';
    /* ...and a seat its leader moves reads who picks the next ground, never a dead Hunt again beside the leader's live one (friends playthrough 2026-12-22) */
    const seat = partyMembershipOf(cs), follows = !way && !huntOpen && !trainAgain && cur === list[0] && cur.reason === 'outgrown' && !!seat && !seat.isLeader;
    if (follows) againWhy = seat.leaderName ? t('hunts.off_follower', { leader: seat.leaderName }) : t('hunts.lead_follower');
    /* the Next line never argues with a gold way or a Rejoin ("Next: Sell junk" beside Recruit your party, audit v0.3.10) */
    const back = !trainAgain && !own && !!route && againWord(partyMembershipOf(cs), route) !== 'controls.hunt_again';
    const card = huntOpen || way || back || home ? null : heldStep(ctx), next = root.querySelector('[data-hs-act="coach-next"]');
    prop(next, 'hidden', !card); text(next, nextPressWords(card));
    /* A CLIMB'S CARD: its next move is the Tower window (the chest when it gave keys), so that is the card's press; no Hunt again */
    if (climb) {
      prop(go, 'hidden', true);
      cls(toTower, 'is-primary', town.primary === 'again' && climb.keys.length > 0);
      cls(toClimb, 'is-primary', town.primary === 'again' && !climb.keys.length);
      againWhy = '';
    } else if (descent) {
      prop(go, 'hidden', true);
      cls(toClimb, 'is-primary', town.primary === 'again');
      againWhy = '';
    } else prop(go, 'hidden', !!cur.live || (!!way && !town.beside) || follows || home);
    /* the hunt on now has no Hunt again: it is the hunt */
    if (cur.live) againWhy = '';
    for (const b of root.querySelectorAll('.hsum-actions button:not([data-hs-act="again"], .rp-gear)')) prop(b, 'disabled', sc.pending);
    /* Go alone is off while the server would refuse the hunt it starts: it leaves the party first, and there would be no way back but an invitation */
    const stay = alone && !huntOpen && !trainAgain ? aloneBlock(cs) : '';
    if (stay) { prop(root.querySelector('[data-hs-act="again-alone"]'), 'disabled', true); againWhy = [againWhy, stay].filter(Boolean).map((s) => (/[.!?…]$/.test(s) ? s : s + '.')).join(' '); }
    prop(root.querySelector('[data-hs-act="expand"]'), 'hidden', !bagFull(cs) || town.list.some((s) => s.id === 'room'));
  }
  /* THE ANSWER IS THE PRESS'S (party panel 2026-11-03: "Setting out." still up with the hero home from that hunt): a hunt that opens or ends makes it old. */
  const huntNow = open ? open.id + (open.ended ? ':over' : '') : '';
  if (sc.huntNow !== huntNow) { if (!sc.pending) sc.msg = ''; sc.huntNow = huntNow; }
  text(root.querySelector('.hh-intent-msg'), sc.msg || againWhy);

  const past = pastOf(ctx, list, cur);
  cls(root.querySelector('.hsum-h-past'), 'is-on', past.length > 0);
  rows(root.querySelector('.hsum-past'), past, {
    key: (s) => s.id,
    build: (s) => li(ctx.doc, '<li class="hw-line"><span class="hw-line-name"><b></b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="pick" data-id="' + s.id.replace(/[^a-z0-9-]/gi, '') + '">' + t('controls.show') + '</button></li>'),
    patch: (el, s) => {
      text(el.querySelector('b'), groundTitle(s));
      text(el.querySelector('small'), [s.live ? t('summary.live_row') : dayTime(s.at), s.kills !== null && !(callOfHunt(s.hunt) && !s.kills) ? t('hunting.kills', { count: s.kills, kills: whole(s.kills) }) : ''].filter(Boolean).join(', ') + (s.reason ? '. ' + endWords(toldEnd(ctx, cs, s).reason, s.forfeit, s.by, nameOf(cs), s.why, s.hunt).split('. ')[0].replace(/\.$/, '') : ''));
    },
  });
};

/* The Back in town rows, patched in place: the icon is the first stack's (a tick once done), the count and value its title, the plan's
   words under it, its one press at the right (gold when it is the first open step). */
function patchTown(root, ctx, sc, town) {
  cls(root.querySelector('.hsum-town'), 'is-on', town.list.length > 0);
  rows(root.querySelector('.hsum-steps'), town.list, {
    key: (s) => s.id,
    build: (s) => li(ctx.doc, '<li class="hsum-step" data-step="' + s.id + '"><span class="hsum-ico"></span><span class="hsum-step-name"><b></b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="town" data-step="' + s.id + '"></button><span class="hsum-done" hidden></span></li>'),
    patch: (el, s) => {
      cls(el, 'is-done', s.done);
      const ico = el.querySelector('.hsum-ico');
      const want = s.done ? 'done' : s.icon ? 'item:' + s.icon : s.glyph || 'shield';
      if (ico.getAttribute('data-ico') !== want) { ico.setAttribute('data-ico', want); ico.innerHTML = s.done ? glyphSvg(ctx.glyphs, 'uiCheck') : s.icon ? itemIconHtml(ctx.glyphs, s.icon) : signHtml(ctx.glyphs, s.glyph || 'uiShield'); }
      text(el.querySelector('b'), s.title);
      text(el.querySelector('small'), s.words); attr(el, 'title', s.tip || null);   // a step's explanation is its hover (Bless: what one does)
      const btn = el.querySelector('button');
      prop(btn, 'hidden', s.done);
      prop(btn, 'disabled', sc.pending);
      text(btn, blessAskKey(s) && askStands(sc, blessAskKey(s)) ? t('controls.sure') : s.verb);
      /* THE NEXT BUY's Show is a link (goto.js): it opens the window where the buy is made, on its row, and sends nothing */
      attr(btn, 'data-hs-goto', s.place && !s.town && bagHeroOf(s, ctx.character.slot) === null ? gotoKey(targetOf(s.place)) : null);
      /* ...never the next ground's Show: the foot carries that press (Go to <ground>), so the window keeps one gold press */
      cls(btn, 'is-primary', town.primary === s.id && s.id !== 'ground' && s.id !== 'party');
      const done = el.querySelector('.hsum-done');
      prop(done, 'hidden', !s.done);
      text(done, t('summary.done'));
    },
  });
}

/* ONE press per step, the existing intent each: the plan's `equip` (upgrade-line.js), the loot plan's sale as ONE vendor_sell_many, the
   Deposit stacks as ONE hr_bank_move_many (back-in-town.js depositPlanned), the Services tab's Bless all. An answer that went marks the step pressed
   on this card, so a step with nothing left reads Done; the answer's words land on the summary's own line. The Tasks list presses here too, `cur` { id: null }. */
export function doTown(ctx, cs, sc, repaint, cur, step) {
  const town = townOf(ctx, cs, sc, cur.id);
  const s = town.steps.find((x) => x.id === step && !x.done);
  if (!s || sc.pending) return;
  if (s.town) { aloneThroughTown(ctx, s); return; }
  const at = bagHeroOf(s, cs.slot);
  if (at !== null) { if (ctx.goTo) ctx.goTo(at, 'inventory'); return; }
  const mark = (r) => { if (r && (r.ok || r.moved > 0)) { didOf(sc, cur.id).set(step, s.title); repaint(); } };
  /* THE QUESTION FIRST, a company's row too (review 2026-12-23 H31: one press sold four heroes' 53 pieces unasked) */
  const ask = townAsk(s);
  if (ask && !askStands(sc, ask.key)) { armAsk(sc, ask.key, ask.words); repaint(); return; }
  if (ask) dropAsk(sc);
  /* A COMPANY ROW (../back-in-town.js companyTown, its per list): every hero's own intent for its own step; a nearly full bag's two rows go that way for one hero too */
  const per = Array.isArray(s.per) ? s.per : [{ slot: cs.slot, step: s }];
  if (RELIEF.includes(step) || per.some((p) => p.slot !== cs.slot)) {
    companyPress(ctx, cs, sc, repaint, { ...s, per }, (h, id) => (ownTown(ctx, h, sc, cur.id).steps.find((x) => x.id === id && !x.done) || {}).lines).then((r) => {
      /* the junk each hero's sale took with no plan is what its own "Always sell these" offers next, once the server has taken the sale */
      if (r && r.ok && Object.keys(r.fresh).length) sc.sold = { id: cur.id, bySlot: r.fresh };
      mark(r);
    });
    return;
  }
  if (step === 'equip') { equipUpgrades(cs, sc, repaint, { ops: s.ops, wear: s.wear }, ctx.account).then(mark); return; }
  /* Sell, and Sell spare gear (the outgrown pieces: nothing to plan after, a piece is never junk), each sold on until its stacks are gone */
  if (step === 'sell' || step === 'spare') {
    const lines = s.lines, fresh = s.fresh || [];
    runIntent(sc, repaint, () => sellOut((ls) => cs.edgeIntent('vendor_sell_many', { lines: ls }), () => (ownTown(ctx, cs, sc, cur.id).steps.find((x) => x.id === step && !x.done) || {}).lines, lines), t('summary.selling'),
      (r) => (r && Number.isSafeInteger(r.paid) ? t('summary.sold', { gold: gold(r.paid) }) : t('summary.sold_plain')), cs).then((r) => {
      /* the junk it sold with no plan is what "Always sell these" offers next, once the server has taken the sale */
      if (r && r.ok && fresh.length) sc.sold = { id: cur.id, bySlot: { [cs.slot]: fresh.slice() } };
      mark(r);
    });
    return;
  }
  /* ALWAYS SELL THESE: the plan Sell on each, one hr_loot_rule_set an item; the row reads the re-read plans, so it is done when the server says Sell */
  if (step === 'always') {
    const items = s.items || [];
    runIntent(sc, repaint, () => alwaysSell(cs, items), t('summary.always_busy'), (r) => t('summary.always_done', { count: r.set }), cs).then(mark);
    return;
  }
  if (step === 'deposit') {
    const lines = s.lines;
    runIntent(sc, repaint, () => depositPlanned(ctx.account, cs, lines), t('summary.depositing'), (r) => t('summary.deposited', { count: r && Number.isSafeInteger(r.moved) ? r.moved : lines.length }), cs).then(mark);
    return;
  }
  if (step === 'bless') {
    runIntent(sc, repaint, () => blessAll(cs), t('shop.bless_all_busy'), () => { const b = blessingsOf(cs); return b ? t('shop.bless_all_done', { count: b.tiers.length }) : ''; }, cs).then(mark);
  }
}

/* the window's name under the new interface ("Hunt Report", the prototype's); null keeps the row's */
renderHuntSummary.title = (ctx) => ironReportTitle(ctx, () => { const { pick } = scratchOf(ctx.character), list = sanitizeSummaries(summariesOf(ctx.character)); return list.find((s) => s.id === pick) || liveSummaryOf(ctx.character) || list[0]; });
renderHuntSummary.events = Object.freeze(['mouseover', 'mouseout']);   // over what a hero wears: ../pair-view.js
renderHuntSummary.act = function actHuntSummary(ctx, body, action, ev, el) {
  if (hoverIronReport(ctx, action, ev, el) || ev.type !== 'click') return false;
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const repaint = () => renderHuntSummary.patch(body, ctx);
  if (actIronReport(ctx, body, action, el, repaint, ev, sc)) return true;
  if (action === 'why') { askWhy(ctx, body, () => ctx.refresh('hunt-summary')); return true; }
  if (action === 'watch') { openWatch(ctx, el); return true; }
  if (action === 'pick') { sc.pick = el.getAttribute('data-id'); sc.msg = ''; repaint(); return true; }
  if (action === 'town') {
    const list = sanitizeSummaries(summariesOf(cs));
    const cur = list.find((s) => s.id === sc.pick) || list[0];
    if (cur && cur === list[0]) doTown(ctx, cs, sc, repaint, cur, el.getAttribute('data-step'));
    return true;
  }
  /* the card's next step: the summary closes and the card's window opens on its tab (its card and ring are there),
     or, for a card on the bar or the town, the summary closes and the card stands under the icon row */
  if (action === 'coach-next') {
    const card = heldStep(ctx);
    ctx.wm.close('hunt-summary');
    const win = card ? coachWindow(card) : null;
    if (win && ctx.wm.row(win) && ctx.wm.row(win).launcher !== false) {
      if (coachTab(card)) ctx.wm.openTab(win, coachTab(card)); else ctx.show(win);
    }
    return true;
  }
  if (action === 'bag') { ctx.show('inventory'); return true; }
  /* a climb's card: the Tower window, on the Chest (Open chest) or the Climb (Climb again) */
  if (action === 'tower' || action === 'tower-climb') {
    const list = sanitizeSummaries(summariesOf(cs));
    const cur = list.find((s) => s.id === sc.pick) || list[0];
    if (towerOf(cs) && climbEnd(towerOf(cs), cur, TOWER_RULES.hunt)) ctx.wm.openTab('tower', action === 'tower' ? 'chest' : 'climb');
    /* ...or a descent's: the Catacombs tab, its own door */
    else if (action === 'tower-climb' && cur && (runRulesOf(cur.hunt) || {}).family === 'catacomb' && catacombOf(cs)) ctx.wm.openTab('tower', 'catacomb');
    return true;
  }
  if (action === 'expand') { ctx.show('storage'); return true; }
  /* Wait: the leader keeps the party in town for the seat that is away; nothing is sent, the ask goes */
  if (action === 'ask-wait') { dropAsk(sc); repaint(); return true; }
  if (action === 'again-alone') { goAlone(cs, sc, repaint); return true; }
  if (action === 'again') {
    const list = summariesOf(cs);
    const cur = list.find((s) => s.id === sc.pick) || list[0];
    if (cur && cur.train) { ctx.show('training'); return true; }
    const args = huntAgainOf(cur);
    const route = args ? againRoute(partyMembershipOf(cs), args.hunt) : null;
    const how = route ? route.how : null;
    const own = route && (how === 'party' || route.led) ? ownPartyOf(ctx, cs) : null;
    if ((how || own) && pressJobBlock(cs, ctx.peers(), how === 'party' || !!own)) { repaint(); return true; }
    if (own) againAll(ctx, cs, sc, repaint, own);
    else if (how === 'party') leadAgain(ctx, cs, sc, repaint, args.hunt);
    else if (how === 'enter' && !askedFirst(ctx, cs, sc, repaint, args.hunt, how)) runIntent(sc, repaint, () => cs.huntAgain({ ...againWithBag(args, packFor(bagOf(cs))), risk: friendRisk(ctx.account, cs, args.hunt) }), t('hunting.setting_out'), () => t('hunting.setting_out'), cs);
    return true;
  }
  return false;
};


/* HUNT AGAIN ASKS WHAT ENTER ASKS (QA pass 10 F3, P1: one press walked a dead Level 6 back into the Pyre Field): the one rule (go-ask.js), its words
   carrying the facts this card has no page for. A lone hero, a party's leader (its Start), or a seat going back into the hunt its party is on. */
function againAsk(ctx, cs, hunt, how) {
  /* ...and the Stamina and the supplies of the heroes it sends (go-ask.js goingOwn) */
  const party = partyMembershipOf(cs), rejoining = !!party && how === 'enter', heroes = goingOwn(ctx.peers(), cs, party, rejoining);
  return goAskOf(cs, hunt, { party, rejoining, heroes, risk: rejoining ? againRiskOf(ctx, cs, hunt) : null, bold: how === 'enter' && boldJoin(ctx.account, cs, hunt), dry: dryWords(heroes, hunt), yard: yardWords(heroes) });
}

/* The first press asks (a leader's other seats under the floor hear it first), the next goes while those words still stand (armed-ask.js). True while
   this press only asked. */
function askedFirst(ctx, cs, sc, repaint, hunt, how) {
  if (sc.pending) return true;
  const ask = againAsk(ctx, cs, hunt, how);
  if (!ask || askStands(sc, ask.key)) { dropAsk(sc); return false; }
  if (ask.tell) runIntent(sc, repaint, () => warnPartyGround(ctx.account, cs, hunt), t('hunts.telling'), () => ask.words, cs).then((r) => { armTold(sc, ask, r, cs, () => dropPartyPick(ctx.account, cs)); repaint(); });
  else { armAsk(sc, ask.key, ask.words); repaint(); }
  return true;
}

/* GO ON ALONE PASSES THROUGH TOWN (the designer's 2026-12-10 re-read): as the party path's Recruit your party leaves the hero in town, the card
   closes and the coach's town cards lead (Tamsin's wolves, Sell, Bless) to the ground's own Enter. Sends nothing. With no card up (tips off) or
   the card already the ground's Enter, Hunts opens on the ground, the way it went before. */
function aloneThroughTown(ctx, s) {
  if (aloneWay(heldCard(ctx)) === 'town') { ctx.wm.close('hunt-summary'); return; }
  const g = targetOf(s.place);
  if (g && ctx.wm.goTo(g.win, g) && typeof ctx.refresh === 'function') ctx.refresh(g.win);
}

/* THE LEADER'S HUNT AGAIN is the party's Start, as Enter's is (hunts.js). */
function leadAgain(ctx, cs, sc, repaint, hunt) {
  if (askedFirst(ctx, cs, sc, repaint, hunt, 'party')) return;
  runIntent(sc, repaint, () => startPartyHunt(ctx.account, cs, hunt, toldWait(sc, repaint)), t('hunting.gathering_the_party_for', { hunt: huntName(hunt) }), (res) => partyWentWords(hunt, res), cs);
}
