// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunts.js — HUNTS: WHERE TO GO, AND THE ONE PRESS THAT GOES.
//
// Tyler's first playtest (10-18): "It's not obvious how I go to hunts; clicking the cellar does nothing." This window is the answer, one
// gesture from anywhere: its launcher is the first icon, its key is H, and a hunt's door in the World (the mill hatch) opens it with that
// hunt picked (src/app/world-pane.js turns the World's `entrance` into pickHunt + open).
//
// MASTER-DETAIL (designer plan 2026-10-22, B #1; Tyler 10-22: "the 'Hunts' page could use some work"). The list is one LINE per hunt ground
// (src/shell/hunt-list.js, from the data rows): its name, its band against the hero's Level in words and a
// tone, a solo / party glyph, this hero's best Level XP an hour there (or "No best yet"),
// and "Right for your level" on the recommendation's line. The picked ground gets ONE
// page beside it (src/shell/windows/hunt-detail.js: its theme, who lives there,
// the rare and its carrier, the hero's bests), then the pull size, and the
// window's one primary, Enter. On a phone the list comes first and a pick opens
// the page in its place, with a way back.
// Enter is ONE hr_hunt_enter; the server checks the band, the stamina and the
// stock, and the hunt shows only from the re-read envelope. A hunt above the
// character's level says what it risks (hunt-list.js rangeWords) and asks one
// confirm press; nothing refuses a Level (Tyler 2026-11-04 UTC).
//
// IN A PARTY (PARTY_SPEC.md §1.5, Tyler 10-19) the ground is chosen HERE, at
// Start: the leader's Enter reads "Enter with party" and is ONE
// hr_hunt_party_start naming the picked hunt; everyone walks in together, each
// with their own saved setup, or nobody, and the answer names who was not ready.
// A member's Enter stays off ("the leader starts the hunt"). The party size is the server's seat count.
//
// THE DEPTH LIMIT is set with the hunt, before Enter (company-pane.js: on the picked ground's page, ONE
// hr_hunt_depth_limit_set each, the page changing only from the envelope the answer carries). IN A PARTY THE LEADER CHOOSES (Tyler
// 2026-10-20): a member reads its leader's limit with the picks off, and the server refuses a member's press (not_leader).
// ════════════════════════════════════════════════════════════════════════
import { huntOf, huntBagOf, settingsOf, huntBestsOf } from '../../session/hunt-sections.js';
import { bagOf, equipmentOf, blessingsOf, nameOf } from '../../session/item-sections.js';
import { wornWeightOf } from '../hunt-ground-facts.js';
import { levelOf as levelRowOf } from '../../session/character-sections.js';
import { huntName, partyMembershipOf } from '../../session/party-sections.js';
import { startPartyHunt, settleTownActivity, inviteOwn, bringOwnHeroes, warnPartyGround, dropPartyPick } from '../../session/party-intents.js';
import { limitFirst } from '../../session/danger-intents.js';
import { wearForStart } from '../../session/carry-on-intents.js';
import { leaveOrDisband, leaveWord, LEAVE_ASK } from '../widgets/party-panel.js';
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { whole, sepHtml, withSeps, listWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemNameFor } from '../widgets/bits.js';
import { glyphSvg } from '../launcher.js';
import { runIntent, seatsWhy, ownPressWords } from '../intent-words.js';
import { heldBy } from '../setup-words.js';
import { armAsk, armTold, askStands, asksFirst, dropAsk, holdAsks } from '../armed-ask.js';
import { enterAskOf, planAskOf, askedPressWords, boldFloorWords, HOME_ASK, riskHere, limitHere, boldJoin, friendRisk, toldWait, leadPlays, wentHere, goingOwn, stakesOf, yardWords } from '../go-ask.js';
export { boldFloorWords };
import { withMates } from '../fallen.js';
import { rejoinWord } from '../../hunt-view/summary-model.js';
import { canReplay, replayEnter, startReplay } from '../coach-replay.js';
import { firstPartyFirst } from '../coach-start.js'; import { firstPickWaits } from '../../session/quest-sections.js';
import { huntRows, packWords, rangeWords, boldDieWords, heroWords, packFor, bestLine, fitWords, aboveWords, adviceOf, pickOf, recommendation, openingPick, diedOnPick, adviceTag, seatsUnder, underWords, shareWords, seatsOutgrown, outgrownWords } from '../hunt-list.js';
import { gearStep } from '../../data/hunt-tutorial.js';
import { groundTraits } from '../../render/source-names.js';
import { detailHtml, footHtml, patchGround, goHtml, patchGo, heroOf } from './hunt-detail.js';
import { setupsOf, beforeLines, dryWords, freeHeroes, FOOD_WEAK_ID, partiedHeroes, openOthers } from '../hunt-go.js';
import { splitHere, splitWhy, pressSplit } from '../own-party.js';
import { assignToBar, addWeaponMoves } from '../bar-assign.js';
import { tallyOf, heldOn, tallyLine, taskGround } from '../../session/tally-sections.js';
import { callHtml, patchBoss, actCall, callRefusal, hallHtml, actHall, hallRefusal, worldBossHtml, patchWorldBoss, actWorldBoss } from './boss-door.js';
import { callFromGround } from '../../data/boss-calls.js';
import { hallFromGround } from '../../data/boss-halls.js';
import { rowLines } from '../live-events-view.js';
import { patchParts } from '../goto.js';
import { t } from '../../render/player-text.js';
import { trainingPhrase } from '../../session/training-sections.js';
import { patchAfter, actAfter, keyAfter } from './hunt-after-pane.js';
import { heldCard, coachGround, sentGround } from '../launcher-coach.js';
import { partyJobBlock, pressJobBlock } from '../job-words.js';
import { patchHolds, yardHold, actStopJobs, HOLD_ACTS } from '../stop-jobs.js';
import { patchPlan, actPlan, PLAN_ACTS, stanceHtml, patchStance, sayFoot } from './company-pane.js';
import { riskOn } from '../../session/danger-sections.js';
import { companyPlanOf } from '../../session/company-sections.js';
import { partyOutOf, bringPartyHome } from '../../session/party-home.js';
import { moveOf } from '../party-move.js';
import { uiIron } from '../../render/ui-skin.js'; import { phoneLook } from '../../render/phone-look.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';
import { pickByKey } from './hunt-keys.js';
import { foldRows, foldWords, FOLD, showLine } from './hunt-fold.js';
import { withPays } from './ground-pays.js';
import { scratchSlot, leadCtx, coachedTab, followsAdvice } from './hunt-scratch.js';
/* THE NEW INTERFACE'S WINDOW (?ui=iron): its drawing and its stylesheet, fetched the first time the window opens with the switch on */
const stamp = new URL(import.meta.url).search;
const IRON = bodyLoader(new URL('./hunts-iron.js', import.meta.url).href + stamp, 'controls.loading',
  lazySheet(new URL('../../styles/hunts-iron.css', import.meta.url).href + stamp, 'hunts-iron'));
/** Hunt Preparation (./hunt-ready.js) draws by the same body: true once it is here, else `then` runs when it is. */
export const ironHere = (then) => !!IRON.body || (IRON.load(then), false);
export { pickedHuntOf, huntHeroOf } from './hunt-scratch.js';

/* the window's scratch, held under it (armed-ask.js); `paged`: on a phone, the picked ground's page is open in place of the list */
export const scratchOf = (cs) => {
  const { store, key } = scratchSlot(cs);
  if (!store.has(key)) store.set(key, holdAsks('hunts', { pick: null, auto: false, pending: false, msg: '', paged: false }));
  return store.get(key);
};
/** Pick a hunt in this character's Hunts window (the World's door does, before it opens the window). */
export function pickHunt(cs, hunt) {
  const sc = cs ? scratchOf(cs) : null;
  if (sc && huntRows().some((r) => r.hunt === hunt)) { sc.pick = hunt; sc.auto = false; sc.msg = ''; sc.paged = true; sc.door = true; }
}

/* The character's Level XP as the server states it, or null (the death line's XP), and its Level (the envelope's `level` block), or null. */
function levelXpOf(cs) { const lv = levelRowOf(cs); return lv && Number.isInteger(lv.xp) ? lv.xp : null; }
function levelOf(cs) { const lv = levelRowOf(cs); return lv ? lv.level : null; }

/**
 * WHY THIS HERO'S ENTER IS OFF, or '' when it is live: a party member's belongs to its leader (the server refuses it: not_party_leader). No Level ever turns it off. Pure.
 */
export function enterOffWords(party, rejoin = null, hunt = null) {
  /* a seat home from a hunt its party is still out on (QA pass 10 F13, a member's too in QA pass 13): the server starts no other ground (party_hunting) till every seat is in */
  if (party && rejoin && rejoin !== hunt) return t('hunts.off_party_out', { ground: huntName(rejoin) });
  if (party && !party.isLeader && !rejoin) return t('hunts.off_follower', { leader: party.leaderName || t('hunts.your_leader') });
  return '';
}

/**
 * THE JOB THAT HOLDS THIS PAGE'S ENTER, or '': none while this hero hunts; a Rejoin (`back`: the ground its party hunts on without it) walks this
 * hero in alone (hr_hunt_enter judges the caller's hero only), so only its own job holds it, never its leader's (QA pass 9: Rejoin sat dim under
 * "Party leader Bramwell is working" while the server would take it); any other Enter is a party's start (job-words.js pressJobBlock). `shown`: the hero on screen. Pure.
 */
export function enterJobOf(cs, peers, now, back, shown = cs) {
  return now ? '' : pressJobBlock(cs, peers, !back, shown);
}

/**
 * THE GROUND A SEAT CAN GO BACK INTO (party audit 2026-11-29 R-09: a member who left read "Hunting: Mill Cellar" and had no way back; QA pass
 * 10 F13: a leader who left read a live "Enter with party", refused "Party still hunting"), or null: a seat, the leader's too, with no hunt of
 * its own open, whose party's ground (the server's `party.hunt`) another seat is still hunting (the server's seat `hunting`). hr_hunt_enter
 * takes it back in (2027-02-20-party-leader-starts.sql: a member joins a hunt the party is on; the leader is never held). Pure.
 */
export function rejoinOf(party, now) {
  if (!party || now || !party.hunt) return null;
  const mine = party.seats.find((s) => s.seat === party.me);
  if (mine && mine.hunting) return null;
  return party.seats.some((s) => s.seat !== party.me && s.hunting) ? party.hunt : null;
}

/* The way in's word for a seat its party hunts without: one rule, the summary's press says it too (../../hunt-view/summary-model.js). */
export { rejoinWord };

/** Why a party's hunt takes no one back in, or '': a called room and a keyed hall have one door, and it shuts behind the party (2027-04-20-boss-hall.sql
    `hall_only`). The way back in is a listed ground's own Enter. Pure. */
export const rejoinOff = (rejoin) => (rejoin && !huntRows().some((r) => r.hunt === rejoin) ? t('hunts.lead_room', { ground: huntName(rejoin) }) : '');

/**
 * THE LEAD LINE over the list, from the server's state (R-09: a hero whose leave pends read "Hunting: … Leave to switch").
 * `o`: { trains, who, now, leaving, rejoin, follower, party }; `who` names the hero that trains when another is on screen. Pure.
 */
export function leadWords(o) {
  if (o.trains) return o.who ? t('summary.crew_one', { name: o.who, words: t('training.busy_hunts', o.trains) }) : t('training.busy_hunts', o.trains);
  if (o.now && o.leaving) return t('hunts.lead_leaving', { ground: huntName(o.now.huntId) });
  /* a leader with seats beside it moves the party from this window (party-move.js), never by a Leave each */
  if (o.now && o.party && o.party.isLeader && o.party.seats.length > 1) return t('hunts.lead_party_out', { ground: huntName(o.now.huntId) });
  if (o.now) return t('hunts.lead_hunting', { ground: huntName(o.now.huntId) });
  if (o.rejoin) return rejoinOff(o.rejoin) || t(rejoinWord(o.party) === 'hunts.join' ? 'hunts.lead_join' : 'hunts.lead_rejoin', { ground: huntName(o.rejoin) });
  return o.follower ? t('hunts.lead_follower') : o.party ? t('hunts.lead_party') : t('hunts.lead_solo');
}

/* The setup Enter goes as: the one picked under Go as in this opening while the server still lists it, else the one in use, so what the player wears
   goes in. The loadout a ground was last hunted with never goes back on by itself (Tyler 2026-12-25: a hammer put back over a scythe at every Start). */
export function chosenOf(sc, setups) {
  if (!setups || !setups.length) return null;
  const p = setups.find((x) => x.preset === sc.goAs) || setups.find((x) => x.inUse) || setups[0];
  return p.preset;
}

/**
 * ENTER AS THE CHOSEN SETUP (A #1): ONE press. A town activity is settled first (what it earned is paid);
 * when the chosen setup is not the one on, ONE hr_hunt_preset_apply puts it on (the server wears its gear
 * and switches the bar) and a refusal stops there, in words; then `go()` (hr_hunt_enter, or the leader's start). `party` false: the press walks
 * this hero in alone (a member's Rejoin), so only its own job holds it (job-words.js pressJobBlock).
 */
async function asChosen(cs, sc, ctx, go, party = true) {
  if (pressJobBlock(cs, ctx.peers(), party)) return { ok: false, error: 'trade_job_open' };
  await settleTownActivity(cs);
  const s = settingsOf(cs);
  const want = chosenOf(sc, setupsOf(cs));
  if (s && Number.isInteger(want) && want !== s.preset) {
    const a = await cs.applyPreset(want);
    if (!a || !a.ok) return heldBy(a, ctx) || { ok: false, error: 'network' };
  }
  sc.goAs = null;
  return go(Number.isInteger(want) ? want : (s ? s.preset : 0));
}

/* The hunt under way: what its hunt bag holds now (the server's; Enter moved it out of the bag, Brannoc 10-22). */
function carriedWords(lines) {
  if (!lines.length) return t('hunts.bag_empty');
  return t('hunts.bag_holds', { items: lines.map((l) => whole(l.qty) + ' ' + itemNameFor(l.id, l.qty)).join(', ') });
}

/** The skeleton (built once per opening): the notes, then the list beside the picked ground's page. A fresh opening
 *  forgets an Enter the player pressed in an earlier one (its close is spent or moot), and a confirm asked in one (QA pass 9 F1). */
export function renderHunts(shown) {
  const ctx = leadCtx(shown);
  if (ctx && ctx.character) { const sc = scratchOf(ctx.character); sc.closeOnHunt = false; sc.shown = null; sc.opened = true; sc.farOpen = false; sc.linked = sc.pick; sc.goAs = null; dropAsk(sc); }
  /* the new interface builds its own window into this shell (hunts-iron.js), or says it is on its way */
  if (ctx && uiIron(ctx.doc)) return '<div class="hw-hunts is-iron"></div>';
  return '<div class="hw-hunts">'
    + '<p class="hs-note hw-hunts-now"></p>' + worldBossHtml()
    + '<div class="hw-hunts-cols"><ul class="hw-hunt-list" role="listbox" aria-label="' + t('hunts.win_list') + '"></ul>'
    /* The page scrolls in its own box and Enter stands below it (windows.css), never over the lineup or the drops. */
    + '<section class="hw-hunt-detail" aria-label="' + t('hunts.win_page') + '"><div class="hw-hd-page">' + detailHtml()
    + '<p class="hw-hunt-pack"></p>' + goHtml() + callHtml() + hallHtml() + '</div>'
    /* THE DEPTH LIMIT BESIDE ENTER (newcomer audit 2026-12-05: under Packs it sat ~1,100 px below the page's fold, so a first Enter never met it) */
    + footHtml(stanceHtml())
    + '</section></div></div>';
}

/* One ground's line: who may come, the name, the band in words, the advice and the best. Every ground takes one hero or a group
   (Tyler 2026-11-08: no ground is solo or party), so the glyph is the same on every line. */
function lineHtml(r, glyphs) {
  return '<li class="hw-hunt" role="option" data-hs-act="pick" data-hunt="' + esc(r.hunt) + '" tabindex="-1">'
    + '<span class="hw-hunt-glyph" title="' + esc(heroWords(r)) + '">' + glyphSvg(glyphs, 'uiPeople') + '</span>'
    + '<span class="hw-hunt-main"><b class="hw-hunt-name">' + esc(r.name) + '</b>'
    + '<small class="hw-hunt-band"><span class="hw-hunt-lv">' + t('hunts.level_band', { lo: r.band[0], hi: r.band[1] }) + '</span>' + sepHtml('hw-hunt-sep', true) + '<span class="hw-hunt-fit"></span></small>'
    /* a reader gets a space between the parts (it got "Level 1–8In range"); the dot never starts or ends a line (format.js sepHtml) */
    + '<small class="hw-hunt-sub"><span class="hw-hunt-fits"></span>' + sepHtml('hw-hunt-sep', true) + '<span class="hw-hunt-bestline"></span></small>'
    + '<small class="hw-hunt-tally"></small><span class="hw-hunt-events"></span></span></li>';
}

/* The Traits a Rare found on a ground may carry, in one line ("Rare bonuses: " and their names); '' where none rolls. The server's cells
   (source-names.js groundTraits): the chase is said where it drops (the newcomer audit: no hunt line ever named a Trait). Pure. */
export function traitsWords(hunt) {
  const names = groundTraits(hunt);
  return names.length ? t('hunts.traits_line', { names: names.join(', ') }) : '';
}

export { FOLD_OVER_LEVELS, foldRows, foldWords } from './hunt-fold.js';

renderHunts.patch = function patchHunts(body, shown) {
  const ctx = leadCtx(shown), cs = ctx.character;
  const sc = scratchOf(cs);
  const root = body.querySelector('.hw-hunts'), iron = uiIron(ctx.doc);
  if (iron && !root.querySelector('.hw-hunts-cols')) {
    if (!IRON.body) { text(root, IRON.words()); IRON.load(() => ctx.refresh('hunts')); return; }
    IRON.body.buildIron(root, { foot: footHtml(IRON.body.limitFootHtml()), event: worldBossHtml() });
  }
  /* a link that named a ground (src/shell/goto.js: "Dropped by Rat at Mill Cellar") picks it */
  const want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('hunts') : null;
  if (want) { pickHunt(cs, want); sc.linked = sc.sent = want; sc.tab = 'overview'; }
  const list = huntRows();
  const h = huntOf(cs);
  const now = h && !h.ended ? h : null;
  /* THE WAY IN, CLEARED (designer playtest 2026-10-24: after Enter this window stayed over the hunt, on the phone the
     whole sheet, and the two cards that explain the fight were never seen): once the SERVER's hunt section says the
     hero is hunting after an Enter pressed here, the window closes and the hunt is in view. Opening it again while
     hunting keeps it open (it says where the hero is). */
  /* ...AND THE WINDOW WHOSE LINK OPENED IT (QA audit 2026-11-18 N12: the Tally stayed over the hunt after Enter from its link): its work is done once the hunt runs. */
  /* ?ui=iron: it stays, as the press left it, until the answer is in and the World shows the ground (../../world/scene-turn.js): the town never stands bare in between */
  if (iron && now && !sc.nowShown && !sc.opened && (sc.pending || ctx.doc.querySelector('#panel-world[data-coming]'))) return;
  sc.nowShown = !!now;   // the page has said this hunt is on: its presses in it paint at once
  if (sc.closeOnHunt && now) {
    sc.closeOnHunt = false;
    const by = typeof ctx.wm.backTo === 'function' ? ctx.wm.backTo('hunts') : null;
    /* never Chat at its home (a crier's link): it is the player's corner, not a step on the way, and its close would be their pick */
    /* ...and Tamsin's board, however it was opened: the coach rings it before the first Enter, and it lay over the hero (QA pass 13) */
    queueMicrotask(() => { ctx.wm.close('hunts'); if (by && by !== 'hunts' && !(ctx.wm.row(by) || {}).home) ctx.wm.close(by); ctx.wm.close('tally'); if (ctx.wm.clearWay) ctx.wm.clearWay(); });
  }
  /* ...and one over before it was seen takes its answer down (playtest loop 17: a called Rat King lost in 18 s, "party on the way" stood after) */
  if (sc.closeOnHunt && h && h.ended && h.sessionId !== sc.pressedOn) { sc.closeOnHunt = false; sc.msg = ''; }
  const level = levelOf(cs);
  const party = partyMembershipOf(cs);
  const size = party ? party.seats.length : 1;
  const follower = !!party && !party.isLeader;
  /* This hero's personal bests, the server's (hunt_bests); null = the server sent none, the lines stay empty. */
  const bests = huntBestsOf(cs);
  /* THE ONE RECOMMENDATION (hunt-list.js): the server's levels, and the pay it sends for this company on every ground */
  const rec = adviceOf(cs, list) || { ...recommendation([], list), levels: [], fresh: null };
  /* Until the player picks a line by hand the pick FOLLOWS the advice (lane/b-first-hour: the Cellar, picked for a
     Level 1 hero, stayed picked at Level 5 for the rest of the session while the coach sent the hero to the Thicket). */
  /* QA pass 15: a line picked by hand in an earlier opening (the Cellar at Level 1) that the company has since outgrown gives way to the advice
     as the window opens again, never Enter off on it; a door or a link that named a ground for this opening keeps it */
  if (sc.opened && !sc.auto && !sc.door) { const was = list.find((x) => x.hunt === sc.pick); if (was && seatsOutgrown(was, follower ? null : party, level).length) sc.auto = true; }
  if (sc.opened && !sc.door && diedOnPick(sc, h)) sc.auto = true;   // nor the ground it has just died on, until picked by hand again (played 2026-12-24)
  const tip = heldCard(shown);
  coachedTab(sc, coachGround(tip));
  sc.paged = sc.paged || (sc.opened && phoneLook(ctx.doc)); sc.opened = false; sc.door = false;   // a phone opens on the recommended ground's page; Back leads to the others
  if (followsAdvice(sc) && list.length) { sc.pick = openingPick(rec, list, h ? { huntId: h.huntId, endReason: h.ended ? h.endReason : null } : null, sentGround(tip), level, taskGround(tallyOf(cs), list, level)).hunt; sc.auto = true; } if (iron && sc.auto && !phoneLook(ctx.doc) && firstPickWaits(cs, ctx.peers ? ctx.peers() : [cs])) sc.pick = null;
  /* a member its party is still out without opens on the party's ground, Rejoin under it */
  const rejoin = rejoinOf(party, now);
  if (rejoin && sc.auto && list.some((x) => x.hunt === rejoin)) sc.pick = rejoin;
  const tally = tallyOf(cs);
  /* "On the way to …" is the intent's answer, not the hunt's state: once the server's hunt section
     says the hero is hunting (or the hunt is over), the line below speaks for it (Tyler 10-19). */
  if (sc.msg && sc.msg === sc.enterMsg && (now || (h && h.ended))) { sc.msg = ''; sc.enterMsg = null; }
  const nowEl = root.querySelector('.hw-hunts-now');
  /* a hero at the yard is training, not hunting there (post-140 audit C7: "Hunting in Training Yard. Leave to switch hunts"): its press is Stop */
  const trains = now ? trainingPhrase(now.huntId) : null;
  const leaving = !!now && typeof cs.leaveAt === 'function' && cs.leaveAt() !== null;
  const lead = leadWords({ trains, who: cs === shown.character ? '' : nameOf(cs), now, leaving, rejoin, follower, party });
  if (!iron) text(nowEl, lead);
  patchWorldBoss(root, ctx, { pending: sc.pending });
  /* The how-to (not a running hunt) gives its room to the ground's page on the phone sheet. */
  cls(nowEl, 'is-hint', !now && !rejoin);
  /* The advice's two tags: the ground that pays most, and the one whose gear beats it. */
  const step = gearStep(list, Math.min(...rec.levels), rec.said && rec.row ? (rec.fresh || pickOf(rec)).hunt : null);
  /* WHAT STAYS OUT OF THE FOLD: the advice and the gear step, the ground the window opened on, the plan's, where the hero or its party is or was,
     every ground it holds a record on, and a held tally's. A line pressed here never moves: the pick alone is no reason, it only stays shown */
  const plan = companyPlanOf(cs), kept = new Set([sc.linked, plan && plan.planHunt, h && h.huntId, party && party.hunt,
    ...Object.keys(bests ? bests.grounds : {}), ...list.filter((r) => heldOn(tally, r.hunt).length).map((r) => r.hunt)]);
  if (iron) {
    IRON.body.patchGrounds(root, ctx, sc, { list, level, rec, tally, bests, size, lead: trains ? '' : rejoin && !rejoinOff(rejoin) ? t('hunts.party_at', { ground: huntName(rejoin) }) : lead, busy: !!now || !!rejoin || follower, current: now && !trains && !leaving ? now.huntId : null, next: plan && plan.planHunt });
  } else {
    const { near, far } = foldRows(list, level, kept, new Set([rec.row && pickOf(rec).hunt, rec.fresh && rec.fresh.hunt, step && step.hunt])), shut = !sc.farOpen;
    rows(root.querySelector('.hw-hunt-list'), [...near, ...(far.length ? [FOLD, ...far] : [])], {
      key: (r) => r.hunt,
      build: (r) => r === FOLD ? element(ctx.doc, '<li class="hw-hunt-fold" role="presentation"><button type="button" class="hw-fold-go" data-hs-act="far"></button></li>') : withPays(element(ctx.doc, lineHtml(r, ctx.glyphs)), r.hunt),
      patch: (li, r) => {
        if (r === FOLD) { const b = li.firstElementChild; text(b, foldWords(far, !shut)); attr(b, 'aria-expanded', String(!shut)); return; }
        prop(li, 'hidden', r.hunt !== sc.pick && shut && far.includes(r));
        const on = sc.pick === r.hunt;
        cls(li, 'is-picked', on);
        attr(li, 'aria-selected', String(on));
        /* the list is ONE Tab stop, the picked line, and H puts the focus there (window-focus.js data-hs-first; keys-2: 15 Tabs to Enter) */
        attr(li, 'tabindex', on ? '0' : '-1');
        attr(li, 'data-hs-first', on);
        const fit = fitWords(r, level);
        const band = li.querySelector('.hw-hunt-fit');
        text(band, fit ? fit.words : '');
        attr(band, 'data-tone', fit ? fit.tone : null);
        prop(band.previousElementSibling, 'hidden', !fit || !fit.words);
        const tag = adviceTag(r, rec, step), best = bestLine(bests, r.hunt);
        text(li.querySelector('.hw-hunt-fits'), tag);
        text(li.querySelector('.hw-hunt-bestline'), best);
        prop(li.querySelector('.hw-hunt-sub .hw-hunt-sep'), 'hidden', !tag || !best);
        /* Tamsin's tallies held on this ground, the server's count ("Gray Wolves 112/200"). */
        patchParts(li.querySelector('.hw-hunt-tally'), withSeps(heldOn(tally, r.hunt).map(tallyLine)));
        /* A live event on this ground or its boss, the server's (live-events-view.js rowLines): Open Halls frees its call out. */
        rows(li.querySelector('.hw-hunt-events'), rowLines(cs, r.hunt), {
          key: (l) => l.id,
          build: () => element(ctx.doc, '<small class="hw-hunt-event"><b></b></small>'),
          patch: (s, l) => text(s.querySelector('b'), l.words),
        });
      },
    });
  }
  /* The line the window opens on stands in view: it can be the last on the list (openingPick). */
  if (sc.shown !== sc.pick) { sc.shown = sc.pick; showLine(root, sc.pick, iron); }
  const r = list.find((x) => x.hunt === sc.pick) || null;
  cls(root, 'is-paged', sc.paged && !!r);
  const det = root.querySelector('.hw-hunt-detail');
  prop(det, 'hidden', !r);
  if (r) patchPage(det, ctx, sc, { r, level, size, party, follower, now, bests, rejoin, shown });
  if (r && iron) IRON.body.patchDepth(root, ctx, sc, { r, level, party, bests, shown });
  cls(root, 'is-pending', sc.pending);
  sayFoot(root.querySelector('.hh-intent-msg'), sc, ctx);
};

/** THE PICKED GROUND'S PAGE: its facts (hunt-detail.js), the warning, the pull size, what it carries, Enter. `v.ready`: Hunt Preparation (hunt-ready.js) asks
    for its warning, its Risk and its Start alone, by the same rules. */
export function patchPage(det, ctx, sc, v) {
  const { r, level, size, party, follower, now, rejoin } = v;
  const cs = ctx.character, iron = uiIron(ctx.doc), page = iron ? IRON.body : null;
  if (!v.ready) (page ? page.patchIronGround : patchGround)(det, ctx, r, { level, size, bests: v.bests, worn: wornWeightOf(equipmentOf(cs) || {}), equipment: equipmentOf(cs) || null, allLoot: sc.allLoot === r.hunt, repaint: () => ctx.refresh('hunts') });
  /* the floor is a warning (Tyler 2026-11-04 UTC): this hero's own gap, and a leader's every seat's too. The first press of Enter arms the one confirm (renderHunts.act). */
  const under = party && !follower ? seatsUnder(r, party, level).under : [];
  /* the death line says the share a death would really take with the Blessings the server says are on (designer re-read 2026-11-11) */
  const blessed = blessingsOf(cs);
  const risk = riskHere(ctx, cs, r.hunt, rejoin), limit = limitHere(ctx, cs, r.hunt, rejoin);
  /* THE LEADER'S PARTY OUT (newcomer audit 2026-12-11 #3): another ground, or a Depth Limit its hunt does not play, is one press (party-move.js) */
  const out = party && !follower ? partyOutOf(ctx.account, cs) : null, move = moveOf({ party, follower, out, hunt: r.hunt, limit });
  const stakes = stakesOf(goingOwn(ctx.peers(), cs, party, !!rejoin && rejoin === r.hunt), cs);
  /* a member home while its party hunts here: the Risk that hunt plays (go-ask.js leadPlays), unsaid where the server says none */
  const theirs = follower && rejoin === r.hunt, plays = theirs ? leadPlays(ctx.account, cs.slot, r.hunt) : null;
  if (page) page.ironFacts(det, ctx, { r, level, party, risk, unsaid: theirs && !plays, cut: blessed ? blessed.permille : 0, levelXp: levelXpOf(cs), stakes });
  /* under ?ui=iron the danger is a box of its own and the share a row (hunt-facts.js) */
  text(det.querySelector('.hw-hunt-warn'), [page ? '' : rangeWords(r, level, blessed ? blessed.permille : 0, risk, levelXpOf(cs), stakes), page ? '' : underWords(r, under, risk), page ? '' : shareWords(r, party, level), boldFloorWords(r, risk, party, level, !!page)].filter(Boolean).join('\n'));
  /* a safe stance far under the floor is said beside the stance picker it is about (play gate 0e9ad42 F4) */
  /* While a hunt runs, its own page says what its hunt bag holds (in town, Before you go says what the bar spends). */
  const carried = now ? huntBagOf(cs) : null;
  if (!page) text(det.querySelector('.hw-hunt-pack'), now && now.huntId === r.hunt && carried ? carriedWords(carried) : '');
  /* GO AS, BEFORE YOU GO, WITH A PARTY: the server's setups, bar, stamina and gold, and this account's open heroes. */
  const setups = setupsOf(cs);
  const chosen = chosenOf(sc, setups);
  const other = (setups || []).find((p) => p.preset === chosen && !p.inUse);
  const going = goingOwn(ctx.peers(), cs, party, !!rejoin && rejoin === r.hunt);
  const before = now || page ? [] : beforeLines(cs, { hunt: r.hunt, other: other ? other.name : null, going });
  const free = freeHeroes(cs, ctx.peers()), split = splitHere(ctx.account, cs, r.hunt); sc.going = page && !now && !follower ? going.concat(party ? [] : ctx.peers().filter((o) => free.some((f) => f.slot === o.slot && !f.job))) : [];   // sayFoot's
  if (!page) patchGo(det, ctx, {
    setups, chosen, off: sc.pending || !!now || follower,
    /* Withdraw is this hero's own bag, never the party's plan: a member's is on as the leader's is (QA pass 9 F3) */
    before, pending: sc.pending,
    /* ONE KIND OF HUNT (Tyler 2026-12-12): every ground's page offers the way to a four, to a hero alone or its party's leader */
    partyBlock: !follower && (!party || party.isLeader) ? {
      why: split ? splitWhy(split) : party ? t('hunts.party_lead', { count: party.seats.length }) : heroWords(r),
      invite: t('hunts.party_invite'),
      split: !!split, bring: free, away: partiedHeroes(cs, ctx.peers()), others: openOthers(cs, ctx.peers()), full: !!party && party.full,
    } : null,
  });
  const working = partyJobBlock(cs, ctx.peers()), yard = yardHold(cs, r.hunt);   // its boss before its tabs: the new page is measured with its rows in
  if (!v.ready) patchBoss(det, ctx, { hunt: r.hunt, party, now, pending: sc.pending || !!working, other: !!other, tab: sc.tab, out: !!out, job: working, yard });
  if (page && !v.ready) page.patchTabs(det, sc.tab, { warn: !now && page.anyShort(cs, going, r.hunt, other ? other.name : null), boss: !!callFromGround(r.hunt) || !!hallFromGround(r.hunt) });
  /* WHEN THE HUNT ENDS: each hero's own choice, a party member's too (the leader picks the hunt, never where a friend goes after it). */
  patchAfter(det, v.shown || ctx, { off: sc.pending, now: !!now, road: true });
  /* an ask is this page's while the server's record still makes it: another ground, another seat, and its words go with it (Enter's, and Set as next hunt's) */
  const back = !!rejoin && rejoin === r.hunt && !move, sends = goingOwn(ctx.peers(), cs, party, back);
  const ask = now && !move ? null : enterAskOf({ r, party, level, risk, free, own: page ? going.length : 0, gap: page && IRON.body.gapWords, compared: !!move && sc.versus === r.hunt + ':' + limit, rejoining: back, bold: boldJoin(ctx.account, cs, r.hunt), dry: dryWords(sends, r.hunt), yard: yardWords(sends) }), plan = planAskOf(cs, r.hunt);
  if (sc.asked && !sc.pending && ![LEAVE_ASK, HOME_ASK].includes(sc.asked.key) && ![ask, plan].some((a) => a && a.key === sc.asked.key)) dropAsk(sc);
  patchPlan(det, ctx, { hunt: r.hunt, pending: sc.pending, armed: !!plan && askStands(sc, plan.key) });
  /* THE DEPTH LIMIT on a ground of the Danger scale, and the depth this hero last held there (company-pane.js). */
  /* ...with what a death takes past the last safe Depth, beside the pick (under the entry the warning above has said it) */
  patchStance(det, ctx, { hunt: r.hunt, follower, pending: sc.pending && !sc.saving, saving: sc.saving, out: theirs ? { playing: plays && { ...plays, hunt: r.hunt } } : out, back: theirs, die: boldDieWords(r, risk, level, blessed ? blessed.permille : 0, levelXpOf(cs), stakes) });
  const enter = det.querySelector('.hw-hunt-enter');
  attr(enter, 'data-hunt', r.hunt);
  const armed = !!ask && askStands(sc, ask.key);
  text(enter, page && back ? page.backWords(party, armed) : armed ? askedPressWords(ask) : move ? (page && !move.same ? t('hunts.move_party') : move.words) : back ? t(rejoinWord(party)) : page ? t('hunts.enter_party') : party && !follower ? t('controls.enter_with_party') : t('controls.enter'));
  prop(det.querySelector('[data-hs-act="ask-wait"]'), 'hidden', !(armed && ask.without));
  prop(det.querySelector('[data-hs-act="enter-alone"]'), 'hidden', !(armed && ask.bring));   // the lit press brings the rest (go-ask.js)
  /* Enter (Go as, Find a party and Bring are patchGo's: off for a member too) and the foot's own presses: the Risk pick's stand in it too and are patchStance's (a member's stay off, HS-14) */
  for (const b of det.querySelectorAll('.hw-hd-foot > button')) prop(b, 'disabled', (((sc.pending && b.getAttribute('data-hs-act') !== 'limit-fold') || (b === enter && sc.saving && sc.saving.enter)) && !(b === enter && sc.saving && !sc.saving.enter)) || (!!now && !(move && b === enter) && !['party-home', 'limit-fold', yard ? 'plan-here' : ''].includes(b.getAttribute('data-hs-act'))));
  /* ENTER OFF SAYS WHY, BESIDE IT (midgame panel 2026-11-01: a hero sent home by a friend's death, left in the party, read "the game is broken"), with the way out.
     ...and a ground this hero or a seat has outgrown (blind playthrough 2026-11-19, P1: a Level 5 leader's Enter with party stayed on for the
     Cellar and the refusal blamed the friend), by the server's Levels */
  const grown = follower ? [] : seatsOutgrown(r, party, level);
  /* ...and an own hero of the party at a job (1073 hr_trade_job_busy), by name: over a party's cards "Your job" was nobody's (owner 2026-12-23) */
  const trains = !!yard && !move, job = enterJobOf(cs, ctx.peers(), trains ? null : now, back, null);
  /* what no Stop would mend comes alone (another's lead, a party out, a ground outgrown); a hero that trains beside its party's hunt can go back in */
  const seat = trains && follower ? rejoinOf({ ...party, seats: party.seats.map((s) => (s.seat === party.me ? { ...s, hunting: false } : s)) }, null) : rejoin;
  const hunts = !!now && !trains, first = move ? move.off : hunts ? (!page || now.huntId === r.hunt ? '' : follower ? enterOffWords(party) : typeof cs.leaveAt === 'function' && cs.leaveAt() !== null ? t('hunts.lead_leaving', { ground: huntName(now.huntId) }) : t('work.block_hunt')) : enterOffWords(party, seat, r.hunt);
  const again = !now && !sc.pending && canReplay(ctx, r, grown), only = first || ((hunts && !move) || again ? '' : outgrownWords(r, grown, party));
  if (only || trains || job) prop(enter, 'disabled', true); replayEnter(enter, again);
  patchHolds(det, ctx, { only, yard: trains ? yard : '', job, party: !back, pending: sc.pending });
  prop(det.querySelector('[data-hs-act="leave-party"]'), 'hidden', now || !follower || back);
  text(det.querySelector('[data-hs-act="leave-party"]'), leaveWord(sc));
  prop(det.querySelector('[data-hs-act="party-home"]'), 'hidden', !out || !out.own.length || (!!page && hunts)); cls(det, 'is-out', !!page && hunts);   // the hunt's own bar has Leave Hunt
  if (page) return page.homeWords(det, askStands(sc, HOME_ASK));   // its packs and Traits are its own tabs' (hunt-iron-page.js, hunt-loot.js)
  text(det.querySelector('.hw-hunt-facts'), packWords(r, null));
  text(det.querySelector('.hw-hunt-traits'), traitsWords(r.hunt));
}

const HERO_ACTS = ['seat', 'to-ready'];
/** A boss room's refusal, and who held the party back when the server names the seats. Pure. */
export const roomRefused = (said, r) => { const why = seatsWhy(r); return why ? [said + ' ' + why + '.', ownPressWords(r.seats, true)].filter(Boolean).join(' ') : said; };
/** `repaint`: another window's own, whose presses these are too (Hunt Preparation, hunt-ready.js). */
renderHunts.act = function actHunts(shown, body, action, ev, el, repaint = () => renderHunts.patch(body, shown)) {
  const ctx = leadCtx(shown);
  /* THE LIST BY KEY (keys-2): Up and Down, Home and End pick a ground as a press does; Enter on the line presses the page's Enter.
     Every other key is the control's own or the shell's. */
  if (ev.type === 'keydown') return action === 'pick' ? pickByKey(body, ev, el) : keyAfter(shown, action, ev, el);
  /* Completion Settings: the page's one select (its change, not a click) and the switches under it (hunt-after-pane.js). */
  if (action === 'after' || action.startsWith('after-')) {
    const sc0 = scratchOf(shown.character);
    return actAfter(shown, action, ev, el, (send) => runIntent(sc0, repaint, send, t('away.saving'), () => '', shown.character));
  }
  const cs = ctx.character, sc = scratchOf(cs);
  if (IRON.body && uiIron(ctx.doc) && IRON.body.actStart(shown, ctx, sc, body, action, ev, el, repaint)) return true;   // Hunt Preparation over the map (hunt-start.js)
  /* Presses; the Depth Limit typed, once it is done (its `change`); and the Call out slider, which answers as it moves (an `input` a step, a `change` on release: boss-call-pane.js). */
  if (action === 'limit-typed' ? ev.type !== 'change' : ev.type !== 'click' && !(action === 'call-fights' && (ev.type === 'input' || ev.type === 'change'))) return false;
  const alone = action === 'enter-alone', hunt = alone ? scratchOf(ctx.character).pick : el.getAttribute('data-hunt');
  if (alone) action = 'enter'; else if (el.hasAttribute('data-replay')) return startReplay(ctx);
  if (action === 'enter' && firstPartyFirst(ctx, hunt)) return true;   // the first hunt is the party's, never one hero's
  /* To a ground's page and back: the header's Back follows the page AT ONCE (the shell's refresh paints both), not on its next display tick. */
  const repage = () => (typeof ctx.refresh === 'function' ? ctx.refresh('hunts') : repaint());
  if (action === 'pick') {
    /* Another ground's page opens at its top, not where the last one was scrolled to. */
    const page = body.querySelector('.hw-hd-page');
    if (sc.pick !== hunt && page && page.scrollTop) page.scrollTop = 0;
    if (uiIron(ctx.doc) && el.classList.contains('hw-hunt')) sc.shown = hunt;
    sc.pick = hunt; sc.auto = false; sc.msg = ''; sc.paged = true; sc.chartRegion = null; repage();
    return true;
  }
  /* a region's tab turns the map and keeps the ground picked (week audit 124: a look at another region left the party set for its Level 136 ground) and brings the region's best ground into view; with no map on a squat screen, it opens the region's best ground (hunts-iron.js regionPick) */
  if (action === 'chart-region') {
    sc.chartRegion = el.getAttribute('data-region');
    const map = body.querySelector('.hmap-frame'), best = IRON.body && IRON.body.regionPick(cs, huntRows(), sc.chartRegion);
    if (best && !(map && map.getClientRects().length)) { sc.pick = best; sc.auto = false; sc.msg = ''; }
    repage(); if (best) showLine(body, best, true);
    return true;
  }
  if (action === 'far' || action === 'hd-tab') { if (action === 'far') sc.farOpen = !sc.farOpen; else sc.tab = el.getAttribute('data-tab'); repaint(); return true; }
  if (action.startsWith('depth-')) return IRON.body.actDepth(body.querySelector('.hw-hunts'), ctx, sc, action, el, repage);
  if (action === 'back') { sc.paged = false; repage(); return true; }
  if (action === 'loot-more') { sc.allLoot = sc.pick; repaint(); return true; }   // "+N more" under a ground's loot: the rest of its rows
  /* the page's Enter as pressed, for a press that waited on another (own heroes brought in, a Risk being saved): with its own asks, on the ground still shown.
     `left`: the party's heroes at jobs went first (Start Without), and one of them may be the hero on screen: the page turns to the leader, whose Start it is */
  const enterOn = (hunt, left) => {
    const go = left ? Object.assign(ctx.doc.createElement('button'), { className: 'hw-hunt-enter' }) : body.querySelector('.hw-hunt-enter');
    if (left) { go.setAttribute('data-hunt', hunt); pickHunt(cs, hunt); if (shown.character !== cs && ctx.goTo) ctx.goTo(cs.slot, 'hunts'); renderHunts.act(ctx, body, 'enter', ev, go, repaint); } else if (ctx.character === cs && sc.pick === hunt && go && !go.disabled && go.getAttribute('data-hunt') === hunt) renderHunts.act(ctx, body, 'enter', ev, go, repaint);
  };
  /* Go as is the ground's Setup, "Go here at the next Start" the plan's ground, and the Risk on a Danger scale ground (company-pane.js): one intent each. */
  if (PLAN_ACTS.includes(action)) return actPlan(ctx, sc, repaint, action, el, enterOn);
  if (action === 'party-invite') { ctx.show('hunt-party'); return true; }   // Invite a player: the Party window, whose name box sends the invite (there is no party finder: GR-69, FB-12).
  if (HERO_ACTS.includes(action)) { IRON.body.pressHero(ctx, shown.character, action, el, sc, repaint); return true; }   // the party's cards and the Preparation press (hunt-iron-acts.js)
  if (action === 'hunt-bless') { ctx.wm.openTab('shop', 'services'); return true; }   // Bless beside the Death Penalty's Blessings (hunt-facts.js): the Shop's Blessings, every hero's
  if (action === 'go-prep') { ctx.wm.open('hunt-prep'); return true; }   // Hunt prep (the door under Go as), opened from here so its Back comes back to this ground (window-manager.js from)
  /* WITHDRAW (QA pass 7): a food or drink the bar names that only the account's Storage holds, into this hero's bag, by the Storage
     window's own door (ONE hr_bank_move; the server checks the stack and the bag's room). The count is the server's last `bank`. */
  if (action === 'take-storage') {
    const item = el.getAttribute('data-item'), qty = Number(el.getAttribute('data-qty')), to = heroOf(ctx, cs, el);
    runIntent(sc, repaint, () => to.moveStorage(item, qty, 'withdraw'), t('bag.store_taking'),
      () => t('bag.store_took', { n: whole(qty), item: itemNameFor(item, qty) }), to);
    return true;
  }
  /* PUT ON THE BAR (fast-forward round 3, pass G): an own food or drink the bag carries and no slot names, ONE bar intent (bar-assign.js
     assignToBar: ahead of the store's slot), so the hunt eats it before it buys; with no item, the worn weapon's abilities (addWeaponMoves) */
  if (action === 'before-bar') {
    const item = el.getAttribute('data-item'), to = heroOf(ctx, cs, el);
    runIntent(sc, repaint, () => (item ? assignToBar(to, item) : addWeaponMoves(to)), t(item ? 'prep.putting_on_bar' : 'prep.saving'), () => '', to);
    return true;
  }
  if (action === 'bring-all') {
    const free = freeHeroes(cs, ctx.peers());
    if (free.length) {
      runIntent(sc, repaint, () => bringOwnHeroes(ctx.account, cs, free.map((x) => x.slot)), t('hunts.bringing_all'),
        () => t('hunts.joined_all', { names: listWords(free.map((x) => x.name), 4) }), cs);
    }
    return true;
  }
  if (action === 'group-own') return pressSplit(ctx.account, cs, sc, repaint, uiIron(ctx.doc));
  if (action === 'bring') {
    const slot = Number(el.getAttribute('data-slot'));
    const who = freeHeroes(cs, ctx.peers()).find((x) => x.slot === slot);
    if (who) runIntent(sc, repaint, () => inviteOwn(ctx.account, cs, slot), t('hunts.bringing', { name: who.name }), () => t('hunts.joined', { name: who.name }), cs);
    return true;
  }
  /* An Enter the server took closes this window once its hunt section shows the hunt (patchHunts). */
  const was = (huntOf(cs) || {}).sessionId, thenClose = (r) => { if (r && r.ok) { sc.closeOnHunt = true; sc.pressedOn = was; repaint(); } }, told = toldWait(sc, repaint);   // (a friend hears of Bold first: go-ask.js)
  if (actWorldBoss(ctx, action, repaint, (send, busy, done, close) => runIntent(sc, repaint, () => send(told), busy, done, cs).then(close ? thenClose : undefined))) return true;
  /* A CONFIRM OPENS IN VIEW (QA audit 2026-11-18 N3: the call-out's warning opened under the press, below the page's fold and cut by the
     Enter foot): the press brings it in view, its buttons at least (press-ack.js askToView, one rule for every window's question). */
  /* Call out: its section's presses, run as the setup Go as chose; its refusals read the designer's words. */
  const called = callFromGround(sc.pick);
  if (actCall(ctx, action, repaint, (send, busy, done) => runIntent(sc, repaint, () => asChosen(cs, sc, ctx, () => send(told)), busy, done, cs).then((r) => {
    const said = r && !r.ok && called ? callRefusal(r, called) : null;
    if (said) { sc.msg = roomRefused(said, r); repaint(); }
    thenClose(r);
    return r;
  }), el)) return true;
  /* A keyed hall: its section's presses, the same way; its refusals read its own words, with the key's name. */
  const hall = hallFromGround(sc.pick);
  if (actHall(ctx, action, repaint, (send, busy, done) => runIntent(sc, repaint, () => asChosen(cs, sc, ctx, () => send(told)), busy, done, cs).then((r) => {
    const said = r && !r.ok && hall ? hallRefusal(r, hall) : null;
    if (said) { sc.msg = roomRefused(said, r); repaint(); }
    thenClose(r);
    return r;
  }), el)) return true;
  if (action === 'leave-party') { leaveOrDisband(ctx, cs, sc, repaint, 'leave'); return true; }
  /* the leader's party home, ONE press: each own hero's Leave, then home by the server's reads (party-home.js) */
  if (action === 'party-home') {
    if (!sc.pending && uiIron(ctx.doc) && asksFirst(sc, { key: HOME_ASK, words: t('hunts.enter_anyway_hint') })) repaint();
    else if (!sc.pending) runIntent(sc, repaint, () => bringPartyHome(ctx.account, cs), t('hunts.moving'), () => t('hunts.party_home_done'), cs);
    return true;
  }
  if (Object.hasOwn(HOLD_ACTS, action)) { const on = sc.pick; HOLD_ACTS[action](ctx, sc, repaint, (left) => enterOn(on, left)); return true; }
  if (action === 'stop-jobs') { actStopJobs(ctx, sc, repaint, rejoinOf(partyMembershipOf(cs), null) !== sc.pick); return true; }
  /* Wait: the leader keeps the party in town for the seat that is away; nothing is sent, the ask goes */
  if (action === 'ask-wait') { dropAsk(sc); repaint(); return true; }
  /* a member going back into its party's running hunt enters as a hero does (hr_hunt_enter takes a member into a hunt the party is on) */
  const live = huntOf(cs), lead0 = partyMembershipOf(cs);
  const out0 = rejoinOf(lead0, live && !live.ended ? live : null), risk = hunt ? riskHere(ctx, cs, hunt, out0) : null, limit = hunt ? limitHere(ctx, cs, hunt, out0) : null;
  const moving = action === 'enter' && !!hunt && !!moveOf({ party: lead0, follower: !!lead0 && !lead0.isLeader, out: lead0 ? partyOutOf(ctx.account, cs) : null, hunt, limit });
  const rejoining = action === 'enter' && !!hunt && !moving && out0 === hunt;
  if (action === 'enter') {
    if (sc.pending || sc.saving) { if (sc.saving && !sc.saving.enter) { sc.saving.enter = hunt; repaint(); } return true; }   // one Enter in flight at a time (live audit 2026-12-07: double-click)
    if (moving && uiIron(ctx.doc) && IRON.body.heldBack(sc, el, hunt, limit, ev)) { sc.guide = false; repage(); return true; }   // the hunts side by side first
    sc.pick = hunt;
    const lead = partyMembershipOf(cs);
    if (lead && !lead.isLeader && !rejoining) return true;
    /* THE ONE CONFIRM (a ground above the hero or a seat, or own heroes staying behind): the first press asks and arms "Enter anyway", the second goes
       (panel 2026-11-01, designer's list), and only while the ask still stands on screen (armed-ask.js, QA pass 9 F1). */
    const row = huntRows().find((x) => x.hunt === hunt) || null, sends = goingOwn(ctx.peers(), cs, lead, rejoining);
    const ask = enterAskOf({ r: row, party: lead, level: levelOf(cs), risk, free: freeHeroes(cs, ctx.peers()), own: IRON.body && uiIron(ctx.doc) ? sends.length : 0, gap: IRON.body && IRON.body.gapWords, compared: moving && !!sc.versus, rejoining, bold: boldJoin(ctx.account, cs, hunt), dry: dryWords(sends, hunt), yard: yardWords(sends) });
    if (ask && !askStands(sc, ask.key)) {
      if (ask.tell) runIntent(sc, repaint, () => warnPartyGround(ctx.account, cs, hunt), t('hunts.telling'), () => ask.words, cs).then((r) => { armTold(sc, ask, r, cs, () => dropPartyPick(ctx.account, cs)); repaint(); });
      else { armAsk(sc, ask.key, ask.words); repaint(); }
      return true;
    }
    dropAsk(sc); sc.versus = null;
    if (ask && ask.bring && !alone) {
      runIntent(sc, repaint, () => bringOwnHeroes(ctx.account, cs, ask.bring.map((x) => x.slot)), t('hunts.bringing_all'), () => '', cs).then((r) => {
        if (r.ok) enterOn(hunt);   // then the party's own Enter, with its own asks
      });
      return true;
    }
    /* "Wear upgrades" on this page is kept by its Enter too (carry-on-intents.js wearForStart): the going heroes are dressed first */
    if (lead && !rejoining) {
      /* a party out elsewhere, or under another Depth Limit, comes home first (party-move.js): the same Start then goes as a party in town does */
      const home = () => (moving ? bringPartyHome(ctx.account, cs) : Promise.resolve({ ok: true }));
      runIntent(sc, repaint, () => home().then((h) => (h && h.ok ? asChosen(cs, sc, ctx, () => wearForStart(ctx.account, cs, goingOwn(ctx.peers(), cs, lead, false)).then(() => startPartyHunt(ctx.account, cs, hunt, told))) : h)),
        moving ? t('hunts.on_way', { ground: huntName(hunt) }) : t('hunts.gathering', { ground: huntName(hunt) }), (res) => wentHere(sc, hunt, res), cs).then(thenClose);
      return true;
    }
    /* What the hunt carries is the bag's own supplies, read after any setup change has landed; the Risk it names is the one on screen at the press. */
    const shown = friendRisk(ctx.account, cs, hunt);
    runIntent(sc, repaint, () => withMates(ctx.account, cs, sends, hunt, () => asChosen(cs, sc, ctx, (preset) => wearForStart(ctx.account, cs, [cs]).then(() => (rejoining ? null : limitFirst(ctx.account, cs, hunt))).then((kept) => (kept && !kept.ok ? kept : cs.enterHunt(hunt, packFor(bagOf(cs)), preset, shown))), !rejoining)), t('hunts.setting_off', { ground: huntName(hunt) }), (res) => { sc.enterMsg = t('hunts.on_way', { ground: huntName(hunt) }) + (res && res.belowRange && row ? '. ' + aboveWords(row, levelOf(cs), riskOn(cs, hunt)) : ''); return sc.enterMsg; }, cs)
      .then(thenClose);
    return true;
  }
  return false;
};

/* The DOM events beyond click and change: the Call out series' slider follows the thumb (boss-call-pane.js; shell.js onExtra routes only
   the types a renderer names); a key on the list's line. */
renderHunts.events = Object.freeze(['input', 'keydown']);
/* The header's Back (src/shell/window-head.js): on a phone, a ground's page goes back to the list. */
renderHunts.inner = (ctx, body) => (ctx.isPhone() && body.querySelector('.is-paged') ? 'back' : null);
