// ════════════════════════════════════════════════════════════════════════
// src/shell/launcher-coach.js — THE COACH: ITS CARD, ITS FOLD AND ITS RING (split out of launcher.js, FB-5 2026-11-21).
//
// One card at a time, read from what the server projects (src/session/tutorial-sections.js; ./coach-card.js) and the shell's facts (coachFactsOf).
// It is drawn under the icon row (launcher.js renderLaunchers), under the hunt top bar (widgets/hunt-topbar.js) or inside the window its
// control lives in (shell.js). Its ring marks the one control the card names (ringCoach). What the player has read, hidden and folded is
// the ACCOUNT's (src/session/account-coach.js): a lesson taught on one hero is taught for all four. Display only: gates, spends and stores nothing (§6).
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { drawnHud, ironHud, phoneStand } from './widgets/iron-door.js';
import { phoneLook } from '../render/phone-look.js';
import { pointerCardOf, goalHideOf } from '../session/tutorial-sections.js';
import { HUNT_TUTORIAL, coachIcon, coachWindow, nextActionOf } from '../data/hunt-tutorial.js';
import { tallyOf } from '../session/tally-sections.js';
import { bagOf, rulesOf, shopOf, equipmentOf, nameOf } from '../session/item-sections.js';
import { gmOf, levelOf } from '../session/character-sections.js';
import { huntOf, serverNowOf } from '../session/hunt-sections.js';
import { COACH_HID_MAX } from '../session/residue.js';
import { coachOf, taughtElsewhere } from '../session/account-coach.js';
import { TIPS } from '../data/tips.js';
import { switchOn, setSwitch } from '../session/player-switch.js';
import { uiIron } from '../render/ui-skin.js';
import { t } from '../render/player-text.js';
import { keepLastWords } from '../render/format.js';
import { lootSale, upgradeNeeds } from './bag-model.js';
import { homeOf, chestsOf } from '../session/home-sections.js';
import { upgradeOf } from './widgets/upgrade-line.js';
import { revealInWindow, underFloor } from './widgets/bits.js'; import { landing, LOOKS } from './press-ack.js';
import { draftOf, serverBar } from './bar-draft.js';
import { trackOnce } from '../net/observability.js';
import { SHELL_WINDOWS } from '../data/shell-windows.js';
import { advisedHunt } from './hunt-list.js';
import { seatedWithFriend } from '../session/party-sections.js';
import { companyPlanOf } from '../session/company-sections.js';
import { PARTY } from '../data/party.js';
import { keylessOn, coachWords } from './key-words.js';
import { pathShows } from '../session/path-sections.js';
import { outfitFact } from './coach-outfit.js'; import { OFFER, drawAgain, offerOf } from './coach-late.js';
import { cardNow } from './coach-card.js';
import { inMiddle, offBtn, pagedCard, stepFoot, turnPage } from './coach-pages.js';
import { phoneCard } from './phone-steps.js';
import { startTutorial } from './coach-start.js';
import { actQuest, lessonsPut, questCoach, questFootHtml } from './quest-door.js';
import { marked, plain } from '../render/coach-marks.js';
import { replayCard, replayPress } from './coach-replay.js';
import { noteLesson, tripLesson } from './coach-trips.js';
import { restsNow, readMs, firstHourOf, firstTownOf, pastRested, visitOf, quietKey, quietOn, pacedBehind } from './coach-rest.js';

/**
 * THE TUTORIAL POINTER (Tyler 10-18: "I'm confused right away"). One line under the icon row: the
 * hunt tutorial card the character is on (src/data/hunt-tutorial.js), read from what the server
 * projects (src/session/tutorial-sections.js), so it advances as the server reports each step done
 * and is the same after a reload. Once the guide is done it names the next goal instead ("What next":
 * the next ground and the weapon skill's next unlock, designer 2026-10-22), so a hero is never left
 * with nothing to aim at. It is drawn only while no window that takes its place is open (it would cover the
 * window's title; the card a window's control answers shows INSIDE that window instead, src/shell/shell.js coach).
 * Chat does not take its place (src/data/shell-windows.js `besideCoach`): the card and Chat show together.
 * It is not drawn here during a hunt: the hunt top bar draws it under itself
 * (src/shell/widgets/hunt-topbar.js), so it never covers Leave hunt or the analyzer. Display only.
 */
export function pointerFor(ctx, hunting) {
  const cs = ctx.character;
  if (!cs || coachCovered(ctx.wm)) return '';
  /* a decision the server is waiting on comes before any tip (time-offer-card.js: the block rule's one offer) */
  const said = offerOf(ctx), offer = said && said.offerCardHtml(cs);
  if (offer) return offer;
  const card = heldCard(ctx);
  return card ? coachHtml(cs, card, false, !!hunting && restsNow(ctx, card), keylessOn(ctx)) : '';
}

/**
 * Does the block rule's offer own the coach's box (pointerFor draws it there)? Then no ring marks the held tip's control: the ring
 * belongs to the card on screen, and the offer names no control (visual read 2026-11-26). A window over the box gives the tip back.
 */
export function offerOwnsCoach(ctx) {
  const { character: cs, wm } = ctx;
  const said = offerOf(ctx);
  return !!said && !!said.offerShown(cs) && !coachCovered(wm);
}

/** Is a window open that takes the card's place? Every window but the ones the catalogue marks `besideCoach` (Chat). */
export function coachCovered(wm) {
  const open = wm.openIds();
  if (!open.length) return false;
  const beside = new Set(wm.rows().filter((r) => r.besideCoach === true).map((r) => r.id));
  return open.some((id) => !beside.has(id));
}

/* THE COACH STANDS ASIDE IN A HUNT, how long a card is read, and in town the window that lets a quiet tip show: coach-rest.js (re-exported
   here, one door for the coach) */
export { restsNow, readMs, COACH_HUNT_OPEN_MS, noteCoachWindows } from './coach-rest.js';

/* The card up and since when, per CharacterSession: display scratch (its reading time under the hunt bar, coach-rest.js). It gates and spends nothing. */
const HELD = new WeakMap();
const ORDER = new Map(HUNT_TUTORIAL.map((r, i) => [r.id, i]));

/* ── THE SHELL'S FACTS (the lane 1 / lane 2 interface, src/session/tutorial-sections.js header) ──
   What only the shell knows, computed with the SAME function its control uses, so a card and its button never
   disagree: the reads and the cards taught on another hero (the ACCOUNT's, src/session/account-coach.js), the account's heroes (the roster the server last read plus the open
   CharacterSessions, which are fresher), the slots owned and the play-at-once limit (the server's, never a fallback),
   what Sell all loot would sell (bag-model.js lootSale) and what Equip upgrades would put on (upgrade-line.js). A
   field the shell cannot know is null, and the card that needs it is passed by (never a wall). Kept per character
   while the records it read are the same objects (every envelope and residue write replaces a record) and the account's coach is unchanged. */
const FACTS = new WeakMap();
/** The cards this ACCOUNT has read (Got it, or on screen long enough, on any of its heroes), or null when this client cannot record one. */
export function coachReadOf(cs) {
  const c = coachOf(cs);
  return c ? new Set(c.read) : null;
}
/* what the account's coach holds, so a fact read on one hero is read again when another hero is taught or reads a card */
const coachKey = (cs) => { const c = coachOf(cs); return c ? c.v + ':' + c.read.size + ':' + c.taught.size : ''; };
const huntOpenOf = (c) => { const h = huntOf(c); return !!h && !h.ended; };
/** The shell's facts for `cs` (pointerCardOf's second argument). `account`: the AccountSession, or null. */
export function coachFactsOf(cs, account) {
  if (!cs) return {};
  const open = account && typeof account.characters === 'function' ? account.characters() : [];
  const memo = FACTS.get(cs);
  if (memo && cs.record && memo.record === cs.record && memo.account === account && memo.coach === coachKey(cs) && memo.open.length === open.length
    && memo.open.every((x, i) => x.cs === open[i] && x.record === open[i].record)) return memo.sh;
  const rows = account && typeof account.lastRoster === 'function' ? account.lastRoster() : null;
  let roster = null;
  if (rows || open.length) {
    const by = new Map();
    for (const r of rows || []) if (r.exists) by.set(r.slot, { slot: r.slot, level: r.level, name: r.name, open: false, hunting: null });
    for (const c of open) {
      const lv = levelOf(c);
      by.set(c.slot, { slot: c.slot, level: lv ? lv.level : (by.get(c.slot) || {}).level ?? null, name: nameOf(c) || (by.get(c.slot) || {}).name || null,
        /* `joins`: the own hero it is planned to join once both are free (the server's `company` section), a seat already promised */
        open: true, hunting: huntOpenOf(c), huntId: huntOpenOf(c) ? (huntOf(c) || {}).huntId || null : null, joins: ((companyPlanOf(c) || {}).joins || {}).slot ?? null, withFriend: seatedWithFriend(c) });
    }
    roster = Array.from(by.values()).sort((a, b) => a.slot - b.slot);
  }
  const bag = bagOf(cs), shop = shopOf(cs), eq = equipmentOf(cs);
  const sh = {
    read: coachReadOf(cs),
    /* the cards hidden with Got it are passed by in the chain, so the next card shows (hunt-tutorial.js currentCard) */
    hid: coachHidOf(cs),
    /* the cards another hero of this account was taught: passed by too (an account lesson is taught once, chapter 08 section 2.6) */
    taught: taughtElsewhere(cs, HUNT_TUTORIAL),
    roster,
    slotsOwned: rows && !rows.some((r) => r.unknown) ? rows.length : null,   // a slot the server did not answer for may hold a hero
    playLimit: account && typeof account.statedLimit === 'function' ? account.statedLimit() : null,
    sellable: bag && shop ? lootSale(bag, rulesOf(cs), shop, upgradeNeeds(homeOf(cs), chestsOf(cs))).lines.length : null,
    upgrades: bag && eq ? upgradeOf(cs).picks.map((p) => p.id) : null,
    outfit: outfitFact(cs, open, (moved) => { FACTS.delete(cs); if (moved) drawAgain(account); }),
    back: (cs.record && cs.record.residue && cs.record.residue.coach && cs.record.residue.coach.back) || null,
    lesson: tripLesson(cs, open),   // one lesson a trip to town (coach-trips.js)
    advised: advisedHunt(cs),   // the ground the Hunts window recommends this hero or its party, or null
    grouped: drawnHud()?.barSays,   // ?ui=iron: how a tip names that bar
    /* the windows the Path shows the account (lane/ux-reveal): no card points at a window the top bar does not show yet */
    shown: pathShows(open.length ? (open.includes(cs) ? open : open.concat(cs)) : [cs]),
  };
  if (cs.record) FACTS.set(cs, { record: cs.record, account, coach: coachKey(cs), open: open.map((c) => ({ cs: c, record: c.record })), sh });
  return sh;
}

/** Record `card` as read for the ACCOUNT (src/session/account-coach.js, display state): its Got it press, or a card the
    player only has to read once it has been on screen its reading time. True when written. */
export function markCoachRead(cs, card) {
  const c = coachOf(cs);
  return !!c && !!card && c.mark('read', [card.id]);
}

/* ── NO TIP IS MANDATORY (Tyler 2026-11-11) ── The player's "Show tips" switch (src/data/tips.js: one pick for every open
   hero, the newest wins, src/session/player-switch.js) and, per character, the cards a server fact finishes that the player
   pressed Got it on (residue `coach.hid`). Both display state: the tutorial's own progress is the server's. A card hidden here
   is passed by in the chain (coachFactsOf hands `hid` to hunt-tutorial.js currentCard), so the next card whose conditions hold
   shows at once (2026-11-18). A HIDE HOLDS FOR ITS VISIT (visitOf: the hunt session, in it or home; retention dive 2026-11-20 R5, Got it means later). */
const heroesOf = (ctx) => {
  const all = ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [];
  return !ctx.character || all.includes(ctx.character) ? all : all.concat(ctx.character);
};
/** Are the tips on for this player (the coach's cards here, the town criers in chat)? Never for the Game Master. */
export function tipsOn(ctx) { return !gmOf(ctx.character) && switchOn(heroesOf(ctx), TIPS); }
/** The cards this character hid with Got it on this visit (ids), or null when this client cannot record one. */
export function coachHidOf(cs) {
  if (!cs || !cs.record || typeof cs.setResidue !== 'function') return null;
  const r = cs.record.residue && cs.record.residue.coach;
  return new Set(r && Array.isArray(r.hid) && r.hidIn === visitOf(cs) ? r.hid : []);
}
/** Record `card` as hidden for this character on this visit (residue `coach.hid` and `coach.hidIn`, display state). True when written. */
export function markCoachHid(cs, card) {
  const hid = coachHidOf(cs), key = card ? goalHideOf(card) : null;
  if (!hid || !card || hid.has(key)) return false;
  const r = (cs.record.residue && cs.record.residue.coach) || {};
  return cs.setResidue('coach', Object.assign({}, r, { hid: Array.from(hid).concat(key).slice(-COACH_HID_MAX), hidIn: visitOf(cs) }));
}

/* A TIP HOLDS UNTIL ITS SITUATION CHANGES (QA pass 16 A: each Got it raised the next tip at once, three in a minute). The card a Got it would raise is
   kept quiet (residue coach.quiet / quietIn, display state) and shows once the chain moves to another card, the Level moves, or on the next visit. */
/** After a Got it on `cs` (its hide or read written): keep the card it would raise quiet for this visit at this Level. True when written. */
export function markCoachQuiet(cs, account) {
  if (!cs || !cs.record || typeof cs.setResidue !== 'function') return false;
  const next = pointerCardOf(cs, coachFactsOf(cs, account || null)), r = Object.assign({}, (cs.record.residue && cs.record.residue.coach) || {});
  delete r.quiet; delete r.quietIn;
  return cs.setResidue('coach', next ? Object.assign(r, { quiet: next.id, quietIn: quietKey(cs) }) : r);
}

/* A card a read finishes (read on sight, or its Got it): the player may close it, which records the read. A card that
   finishes on a server fact cannot be closed by a click (CLAUDE.md §6: its done is the server's); it only folds. */
const readable = (card) => !!card && !!card.done && (card.done.kind === 'read'
  || (card.done.kind === 'any' && card.done.of.some((d) => d.kind === 'read')));
/* A card read on sight: it finishes on its read and has no Got it (you ate, you drank, stamina is low). */
const readOnSight = (card) => readable(card) && !card.gotIt;
const SIGHT = new WeakMap();
/** Whether `card` is on screen in any of `roots`, open OR folded to its tab: a folded read-on-sight card is read on
 *  its tab too, or it would sit there forever (Tyler 2026-10-28, "Your hero just drank" stuck folded). */
export function coachOnScreen(roots, card) {
  return !!card && roots.some((r) => !!r && !!r.querySelector('.hs-pointer[data-tutorial="' + card.id + '"]') && !r.querySelector('.is-coach-waiting'));   // ?ui=iron: one that waits for room (iron-tip.js) is not read
}
/**
 * The display tick's read-on-sight clock: `onScreen` = the card is on screen now, open or folded (coachOnScreen). A
 * read-on-sight card that has stayed on screen its reading time is recorded read (markCoachRead) and gives way.
 * True when written.
 */
export function noteCoachSight(ctx, card, onScreen) {
  const cs = ctx.character;
  const now = typeof ctx.now === 'function' ? ctx.now() : null;
  if (!cs || now === null || !readOnSight(card) || !onScreen) { if (cs) SIGHT.delete(cs); return false; }
  const s = SIGHT.get(cs);
  if (!s || s.id !== card.id) { SIGHT.set(cs, { id: card.id, since: now }); return false; }
  if (now - s.since < readMs(card)) return false;
  SIGHT.delete(cs);
  return markCoachRead(cs, card);
}

/* a "What next" goal comes after every card */
const rankOf = (c) => (ORDER.has(c.id) ? ORDER.get(c.id) : HUNT_TUTORIAL.length);
/* TELEMETRY (display only, each once per hero and card in a page load): the coach moved to `to`. A card of the tutorial is
   `shown` as it appears; the one it gave way to is `done` when `to` comes AFTER it (going back is not progress). */
function noteCard(cs, from, to) {
  const slot = cs.slot;
  /* a card this hero moved past is taught for the account: every other hero passes it by (account-coach.js taughtElsewhere) */
  if (from && ORDER.has(from.id) && rankOf(to) > rankOf(from) && coachOf(cs)) coachOf(cs).mark('taught', [from.id]);
  if (from && ORDER.has(from.id) && rankOf(to) > rankOf(from)) trackOnce('tutorial_card', { slot, card: from.id, state: 'done' }, slot + ':' + from.id + ':done');
  if (ORDER.has(to.id)) trackOnce('tutorial_card', { slot, card: to.id, state: 'shown' }, slot + ':' + to.id + ':shown');
}

/** The summary's Next press for a held step (heldStep): its ACTION ("Next: Equip upgrades"), never what happened (src/data/hunt-tutorial.js nextActionOf). '' with none. */
export const nextPressWords = (card) => (card ? t('summary.coach_next', { action: nextActionOf(card) }) : '');

/** The held card when it is a STEP to take (the summary's Next press), null for a tip: a knowledge card only teaches, and
    "Next: Every weapon is a style" named nothing to do (first-30 play 2026-11-12). */
export function heldStep(ctx) {
  const c = ctx.character ? heldCard(ctx) : null;
  return c && c.done && !c.knowledge ? c : null;
}

/* The card the coach shows now, where it stands over the windows open: ?ui=iron ./iron-steps.js, else ./phone-steps.js, after its pages */
const standNow = (ctx, c) => { const hud = c && ironHud(ctx.doc); return pagedCard(ctx, hud ? hud.stepCard(ctx, c) : phoneCard(ctx, c)); };
export const heldCard = (ctx) => replayCard(ctx) || questCoach(ctx, { tips: tipsOn(ctx), stand: standNow, usual: serverCard });   // a new account's quest first (./quest-door.js)
/** Does the phone's report leave the next step to that tip? */
export const homeFirst = (ctx) => { const c = ironHud(ctx.doc) ? null : heldCard(ctx); return !!c && c.win === 'hunt-summary' && c.id !== 'go_below'; };
function serverCard(ctx) {
  const cs = ctx.character;
  /* tips off: nothing shown and nothing rung (the server's chain still moves on its own facts) */
  if (cs && !tipsOn(ctx)) { HELD.delete(cs); const must = cardNow(ctx, cs, coachFactsOf(cs, ctx.account || null)); return must && must.start ? { ...must, aside: true } : null; }   // but the tutorial's own button, at the side with its dash
  /* a card hidden with Got it is never the pointer's, nor HELD for its reading time: a press always acts ("Fights on its own" ignored Got it, 2026-11-20) */
  let sh = cs ? coachFactsOf(cs, ctx.account || null) : undefined; const put = cs && lessonsPut(cs); if (put) sh = { ...sh, hid: new Set([...(sh.hid || []), ...put]) };
  const without = (past) => pointerCardOf(cs, { ...sh, hid: new Set([...((sh && sh.hid) || []), ...past]) }), card = pastRested(ctx, cardNow(ctx, cs, sh), without);
  if (card && quietOn(cs, card)) { HELD.delete(cs); return pacedBehind(cs, card, without); }
  const now = typeof ctx.now === 'function' ? ctx.now() : null;
  if (!cs || now === null) return card;
  const had = HELD.get(cs);
  const show = (c, since) => { if (!had || had.card.id !== c.id) noteCard(cs, had ? had.card : null, c); HELD.set(cs, { card: c, since }); if (!had || had.card.id !== c.id) noteLesson(cs, c, ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : []); return c; };
  if (!card) { HELD.delete(cs); return null; }
  if (!had || had.card.id === card.id) return show(card, had ? had.since : now);
  return show(card, now);
}

/* GOT IT GIVES THE SHEET BACK (panel 2026-11-01: the Shop's next card landed at once, 40 px of list left): the card a Got it would raise
   waits for its own moment (quietOn, QA pass 16 A), on every screen. The card whose other goals are showing, per character (display only): the row repaints from its html, so the open state can't live in the DOM alone. */
const ALSO_OPEN = new WeakMap();

/** The coach box for `card` (folded to its title, or open), the same wherever it is drawn. Open, its words are their
 *  own box (.hs-coach-text): on a phone a long card scrolls there, under its title and its dash (shell.css). `inWin`:
 *  drawn inside the window the card points into, where it says its words for there (card.textIn: "Press Enter",
 *  never "Open Hunts" over the open Hunts, board 2026-10-25 #20). */
export function coachHtml(cs, card, inWin, rest, keyless) {
  card = coachWords(card, inWin, keyless, typeof document !== 'undefined' && uiIron(document));
  const folded = coachFoldOf(cs, card);
  const fresh = folded.fresh, min = folded.min || !!rest;
  /* Close (x): only where a read finishes the card and this client can record it; it records the read. */
  const close = readable(card) && coachReadOf(cs) ? '<button type="button" class="hs-coach-close" data-hs-act="coach-close" aria-label="'
    + esc(t('coach.close_card', { title: card.title })) + '" title="' + esc(t('coach.close')) + '"></button>' : '';
  /* data-coach: what the box shows (the card, folded or not, marked or not); the hunt bar redraws when it changes. */
  /* ONE LINE INSIDE A WINDOW (newcomer panel 2026-11-01: at 1366x768 a window under its card showed 1 to 3 rows): the ring shows the
     control, the words run to the line's end, and More (fitCoachLine: only when they don't fit) opens the whole card for that window's stay. */
  const line = !!inWin && !min && !card.whole;
  const head = '<p class="hs-pointer' + (min ? ' is-min' : '') + (line ? ' is-line' : '') + (card.door && !card.page && !min ? ' is-door' : '') + (inMiddle(card, inWin) && !min ? ' is-middle' : '') + (close ? ' has-close' : '') + '" role="note" data-tutorial="' + esc(card.id) + '" data-coach="'
    + esc(card.id + (card.part ? ':' + card.part : '') + (min ? (fresh ? ':new' : ':min') : '')) + '"' + (card.anchor ? ' data-anchor="' + esc(card.anchor) + '"' : '') + '>';
  if (min) {
    return head + '<button type="button" class="hs-coach-tab" data-hs-act="coach-open" aria-expanded="false" aria-label="'
      + esc(t(fresh ? 'coach.show_new' : 'coach.show', { title: card.title })) + '">' + esc(card.title)
      + (fresh ? '<i class="hs-coach-new" aria-hidden="true"></i>' : '') + '</button>' + close + '</p>';
  }
  /* NO TIP IS MANDATORY (Tyler 2026-11-11): every card has a Got it and a "Don't show tips". Got it finishes a card that
     teaches (residue `coach.read`, markCoachRead) and hides one a server fact finishes (residue `coach.hid`, markCoachHid:
     the chain's progress stays the server's). Don't show tips turns the player's switch off (src/data/tips.js). Both are
     offered only where this client can record the press, so neither is ever a button that does nothing. */
  /* (a `door` card, one beside the press it asks for, has no foot) */
  const foot = card.quest && !card.page && !card.shuts ? questFootHtml(card) : card.page || (card.start && (!inWin || card.startIn)) ? stepFoot(card) : card.door || (card.stays && !card.shuts) ? ''
    : coachReadOf(cs) ? '<span class="hs-coach-foot">' + offBtn(card)
    + '<button type="button" class="hs-coach-got" ' + (card.shuts ? 'data-hs-close="' + card.shuts + '">' + esc(t('coach.close')) : 'data-hs-act="coach-got">' + esc(card.got || t('coach.got_it'))) + '</button></span>' : '';
  /* WHAT NEXT IS ONE GOAL: the others stay one press away, under More, and shut again with each new goal. */
  const also = Array.isArray(card.also) && card.also.length ? card.also : null;
  const open = !!also && ALSO_OPEN.get(cs) === card.id;
  return head + '<button type="button" class="hs-coach-min" data-hs-act="coach-min" aria-expanded="true" aria-label="'
    /* the switch off keeps the open card's cross (play-through 2026-12-22); ?ui=iron hides it (iron play-test P2-7: Got It and the dash, iron.css) */
    + esc(t('coach.minimize_card', { title: card.title })) + '" title="' + esc(t('coach.minimize')) + '"></button>' + close + '<b class="hs-coach-title">' + esc(keepLastWords(card.title)) + '</b> <span class="hs-coach-text"' + (line ? ' title="' + esc(plain(card.text)) + '"' : '') + '>' + marked(card.text) + '</span>'
    + (line ? ' <button type="button" class="hs-coach-more" data-hs-act="coach-more" aria-expanded="false" hidden>' + esc(t('coach.more')) + '</button>' : '')
    + (also ? ' <button type="button" class="hs-coach-more" data-hs-act="coach-more" aria-expanded="' + open + '">' + esc(t(open ? 'coach.less' : 'coach.more')) + '</button><span class="hs-coach-also"' + (open ? '' : ' hidden') + '>'
      + also.map((g) => '<span class="hs-coach-goal">' + esc(g) + '</span>').join('') + '</span>' : '')
    + foot + '</p>';
}

/** The held card as it stands inside the window it points into. */
export const windowCoachHtml = (ctx, card) => coachHtml(ctx.character, card, true, false, keylessOn(ctx));

/* A one-line card shows at least this much of its words (px), or it is no line: the card stands whole. */
const LINE_WORDS_MIN_PX = 120;

/** A window's one-line card offers More only when its words do not fit. Reads one element's width, writes only a change.
    A LINE WITH NO ROOM FOR ITS WORDS IS NO LINE (post-140 audit C12: in the Farm window the title, More and Got it took the whole
    line, "Press Plant on each empty plot" had 0 px, and More opened a card that only said those words): when the line would show
    less than LINE_WORDS_MIN_PX of words it cannot show whole, the card stands whole for this window's stay, with no More. */
export function fitCoachLine(slot) {
  const p = slot.querySelector(':scope > .hs-pointer');
  const more = p && p.querySelector(':scope > .hs-coach-more');
  if (!more) return;
  if (p.getAttribute('data-fit') === 'whole') { if (!more.hidden) more.hidden = true; return; }
  const words = p.querySelector(':scope > .hs-coach-text');
  if (p.classList.contains('is-line') && words.clientWidth < Math.min(words.scrollWidth, LINE_WORDS_MIN_PX)) {
    p.setAttribute('data-fit', 'whole');
    p.classList.remove('is-line');
    more.hidden = true;
    return;
  }
  const off = p.classList.contains('is-line') && words.scrollWidth <= words.clientWidth;
  if (more.hidden !== off) more.hidden = off;
}

/**
 * THE COACH FOLDS (Tyler 2026-10-24: "need an option to minimize"). The residue `coach` (a display preference,
 * per character: src/session/residue.js) holds { min, seen }: folded, the line is its title alone, a tab the player
 * presses to open it again; `seen` is the card the player last had in front of them, so a NEW card (the next
 * tutorial step, a new goal) marks the folded tab without opening it. Gates and spends nothing.
 */
export function coachFoldOf(cs, card) {
  const r = cs && cs.record && cs.record.residue ? cs.record.residue.coach : null;
  const min = !!r && r.min === true;
  return { min, fresh: min && !!card && r.seen !== card.id };
}

/**
 * The coach as a child of a built-once box (the hunt top bar): redrawn only when what it shows changes (data-coach
 * names the card AND its fold, so a fold, an open or a new card redraws it; a display tick never does).
 */
export function placeCoach(el, html) {
  const have = el.querySelector(':scope > .hs-pointer');
  const key = (/data-coach="([a-z0-9_:]+)"/.exec(html) || [])[1] || null;
  if (have && have.getAttribute('data-coach') !== key) have.remove();
  if (key && !(have && have.getAttribute('data-coach') === key)) el.insertAdjacentHTML('beforeend', html);
  else if (key) sameCardWords(have, html);
}

/* The same card on screen keeps its box, and its words follow the server's numbers: "You have 19 left" stood over a bar
   reading 6 for the whole hunt (door panel 2026-11-04). Only a changed card is read, so a display tick does no work.
   ITS TITLE FOLLOWS TOO, open or folded, with every label that names it (play-fix-state 2026-11-28: the Depth card's title
   read "Depth 1 of 20" beside the top bar's "Depth 5 of 20" for the whole party hunt; a reload drew it again at 5). */
const SAID = new WeakMap();
const firstText = (el) => (el ? Array.from(el.childNodes).find((n) => n.nodeType === 3) || null : null);
function sameCardWords(have, html) {
  if (SAID.get(have) === html) return;
  SAID.set(have, html);
  const tpl = have.ownerDocument.createElement('template');
  tpl.innerHTML = html;
  const p = tpl.content.querySelector('.hs-pointer');
  if (!p) return;
  const head = have.querySelector(':scope > b'), headNow = p.querySelector(':scope > b');
  if (head && headNow && head.textContent !== headNow.textContent) head.textContent = headNow.textContent;
  const tab = firstText(have.querySelector(':scope > .hs-coach-tab')), tabNow = firstText(p.querySelector(':scope > .hs-coach-tab'));
  if (tab && tabNow && tab.data !== tabNow.data) tab.data = tabNow.data;
  const named = have.querySelectorAll('[aria-label]'), namedNow = p.querySelectorAll('[aria-label]');
  if (named.length === namedNow.length) namedNow.forEach((n, i) => { const v = n.getAttribute('aria-label'); if (named[i].getAttribute('aria-label') !== v) named[i].setAttribute('aria-label', v); });
  const was = have.querySelector(':scope > .hs-coach-text'); if (!was) return;   // folded to its title: no words to follow
  const now = p.querySelector(':scope > .hs-coach-text');
  if (now && was.textContent !== now.textContent) was.innerHTML = now.innerHTML;
  /* the goals behind More follow the same numbers, open or shut */
  const said = have.querySelectorAll(':scope > .hs-coach-also > .hs-coach-goal'), goals = tpl.content.querySelectorAll('.hs-pointer > .hs-coach-also > .hs-coach-goal');
  if (said.length === goals.length) goals.forEach((g, i) => { if (said[i].textContent !== g.textContent) said[i].textContent = g.textContent; });
}

/** The coach's fold, open, Got it and close presses, from wherever it is drawn (this row, the hunt top bar, a window).
 *  Close records the read of a card a read finishes; any other card it only folds. True when handled. */
export function actCoach(ctx, el, action, ev) {
  if (OFFER.body && OFFER.body.actTimeOffer(ctx, el, action, ev, (id) => markCoachRead(ctx.character, { id }))) return true;
  if (actQuest(ctx, action, ev)) return true;
  if (action === 'coach-start') { if (ev.type === 'click') startTutorial(ctx, heldCard(ctx), el); return true; }
  if (action !== 'coach-min' && action !== 'coach-open' && action !== 'coach-got' && action !== 'coach-close' && action !== 'coach-more' && action !== 'coach-off') return false;
  if (ev.type !== 'click') return true;
  /* the whole card, or its one line again: this box only (a new card or a new opening starts as one line) */
  if (action === 'coach-more') {
    const p = el.querySelector('.hs-pointer'), b = p && p.querySelector(':scope > .hs-coach-more');
    const also = p && p.querySelector(':scope > .hs-coach-also');
    if (b) {
      const open = also ? (also.hidden = !also.hidden, !also.hidden) : p.classList.toggle('is-line') === false;
      b.textContent = t(open ? 'coach.less' : 'coach.more');
      b.setAttribute('aria-expanded', String(open));
      if (also && ctx.character) { if (open) ALSO_OPEN.set(ctx.character, p.getAttribute('data-tutorial')); else ALSO_OPEN.delete(ctx.character); }
    }
    return true;
  }
  const cs = ctx.character;
  const card = cs && heldCard(ctx);
  if (card && card.replay) { replayPress(ctx, action); return true; }
  if (card && card.page && action === 'coach-got') { turnPage(ctx, card); return true; }
  if (!card || typeof cs.setResidue !== 'function') return true;
  if (action === 'coach-open' && el.ownerDocument) revealInWindow(el.ownerDocument.querySelector('[data-coach-ring]'));   // the player's press on the coach is what scrolls a report
  if (action === 'coach-got') {
    /* THE PRESS ANSWERS THE CARD IT WAS DRAWN ON: the box redraws on a paint or the display tick, so the next card may already be the held one
       under a box still showing the last, and its Got it would finish a card nobody read (a skipped step, QA 2026-11-04). */
    const on = ev.target && ev.target.closest ? ev.target.closest('.hs-pointer') : null;
    if (on && on.getAttribute('data-tutorial') !== card.id) return true;
    /* ONE GOT IT RULE (12-targets 24.7): a card HELD past its own fact for its reading time gives way at once to the card the chain is already
       on (a press always acts, 2026-11-20); a LIVE card's Got it keeps the tip it would raise quiet for the visit (QA pass 16 A) */
    const live = pointerCardOf(cs, coachFactsOf(cs, ctx.account || null));
    /* a card that teaches is read; one a server fact finishes is hidden until that fact (Tyler 2026-11-11: never mandatory) */
    if (card.gotIt || readable(card)) markCoachRead(cs, card); else markCoachHid(cs, card);
    if (card.readKey) markCoachRead(cs, { id: card.readKey });   // ...and a What next goal is never named again on this account (nextGoal `read`)
    if (!firstHourOf(cs) && !firstTownOf(cs) && (!live || live.id === card.id)) markCoachQuiet(cs, ctx.account);   // the first hour talks (coach-rest.js firstHourOf): a Got it there quiets nothing
    return true;
  }
  /* DON'T SHOW TIPS: the player's switch off, into every open hero (src/data/tips.js); Settings > Interface turns it back on */
  if (action === 'coach-off') { setSwitch(heroesOf(ctx), TIPS, false, serverNowOf(cs)); return true; }
  if (action === 'coach-close') { if (readable(card)) { markCoachRead(cs, card); return true; } action = 'coach-min'; }
  const doc = el.ownerDocument;
  const hadFocus = !!doc && !!doc.activeElement && el.contains(doc.activeElement);
  /* Opening clears the mark: the card the player now sees is the one they have seen. The reads are the account's and do not move. */
  /** @type {{ back?: string, backAt?: number, hid?: string[], hidIn?: string, quiet?: string, quietIn?: string, lesson?: string, lessonIn?: string }} */
  const keep = {};
  const r = cs.record && cs.record.residue && cs.record.residue.coach;
  if (r && r.back) { keep.back = r.back; if (Number.isSafeInteger(r.backAt)) keep.backAt = r.backAt; }
  if (r && Array.isArray(r.hid) && r.hid.length && typeof r.hidIn === 'string') { keep.hid = r.hid.slice(); keep.hidIn = r.hidIn; } // a fold keeps this visit's hides
  for (const k of ['quiet', 'quietIn', 'lesson', 'lessonIn']) if (r && typeof r[k] === 'string') keep[k] = r[k];   // ...its quiet card, and this trip's lesson
  cs.setResidue('coach', Object.assign(action === 'coach-min' ? { min: true, seen: card.id } : { seen: card.id }, keep));
  /* The box is redrawn on the residue change (one repaint per task): keep the keyboard on the coach's control. */
  if (hadFocus) queueMicrotask(() => { const b = el.querySelector('[data-hs-act^="coach-"]'); if (b) b.focus(); });
  return true;
}

/** The icon the coach rings in the icon row (coachIcon of the held card). `open`: the windows open now. */
export function rowRing(ctx, open) {
  /* NO RING WITHOUT ITS WORDS (audit 2026-11-29 R-04): a window over the coach's box hides the card, so the icon it would ring says nothing */
  const wm = ctx.wm;
  if (!ctx.character || offerOwnsCoach(ctx) || coachCovered(wm)) return null;
  const card = heldCard(ctx);
  return card && !card.rings ? coachIcon(card, (id) => open.has(id)) : null;
}
/* The group a window's icon lives in, or null (its icon stands in the row): the ring's way reaches a grouped window through it. */
const groupOfWindow = (id) => { const r = SHELL_WINDOWS.find((w) => w.id === id); return r && 'group' in r && r.group ? r.group : null; };

/** The ground a Hunts card names: the one it enters, or the one its words name (ring.hunt: the first Risk pick); null for another card. */
export const coachGround = (card) => (card && card.anchor === 'hunt_picker' ? (card.done && card.done.hunt) || (card.ring && card.ring.hunt) || null : null);
/** ...and the ground it SENDS the party to, which Hunts opens on. A card about something else never moves the pick: the Rat King's opened a Level 29 party on The Sewer, and Start Hunt took it there (2026-12-26). */
export const sentGround = (card) => (card && card.ring && (card.ring.boss || card.ring.any) ? null : coachGround(card));

/* ── THE COACH'S GOLD RING (designer playtest 2026-10-24, 5/10 desktop, 4/10 phone: no card rang a real control) ──
   Huntera's quick start (memory `huntera-tutorial-model`, mechanics only) rings the very control the card names.
   ONE control on screen carries `data-coach-ring` (src/styles/shell.css: a pixel gold ring, no glow): the deepest step of the card's way that is on screen now, e.g. Hunts' icon -> the Mill Cellar's line -> Enter. The icon row draws its own ring (renderLaunchers,
   coachIcon). A card whose controls live in a window shows inside it (shell.js, coachWindow). Display only: gates, spends and stores nothing (§6). */
const inWin = (id, q) => '[data-hs-win="' + id + '"] ' + q, TALENTS_DOOR = '.hs-launchers [data-hs-open="talents"]';

/**
 * THE RING'S WAY: the selectors of the controls `card` names, deepest first (the first one on screen is ringed).
 * `at`: { open(id) the window is open, configuring: the bar slot Configure action has open (or null), weight: the
 * armor weight Tamsin pays in is chosen (the server's), or null when unknown }. Pure. [] = nothing to ring.
 */
export function ringPlan(card, at) {
  if (!card || card.rings) return (card && card.rings) || [];
  const g = card.ring || {};
  const open = (id) => !!at && typeof at.open === 'function' && at.open(id);
  const icon = coachIcon(card, open);
  if (icon) {
    /* A CARD ABOUT THE RETURN RINGS ITS ROW ON THE OPEN HUNT SUMMARY (UX flow audit 2026-11-11, flow C: "Sell what only pays coin" rings the
       summary's Sell step, never the summary's gold press and not the Shop's icon while that row is on screen): of the card's hooks, those
       inside a window that is OPEN come before the icon of the closed window its way starts in, deepest first. */
    /* a grouped window's icon is an item of its group's menu (that item while the menu is open, else the group's icon). ?ui=iron gives Talents a socket
       (play-through 2026-12-22 P1): a Talents card rings it, Character only in a row without it (switch off); the Talents window open, neither */
    const near = (card.hooks || []).filter((q) => { const m = /^\[data-hs-win="([a-z0-9-]+)"\]/.exec(q); return !!m && open(m[1]); }).reverse(), group = groupOfWindow(icon);
    const way = card.anchor === 'talents' && icon === 'character' ? (open('talents') ? [] : [TALENTS_DOOR]).concat(['.hs-launchers:not(:has(' + TALENTS_DOOR.slice(14) + ')) [data-hs-open="character"]']) : ['.hs-launchers [data-hs-open="' + icon + '"]'];
    return near.concat(way, group ? ['.hs-launchers [data-hs-group="' + group + '"]'] : []);
  }
  switch (card.anchor) {
    case 'hunt_picker': {
      /* a card naming no ground rings nothing in the window */
      const hunt = coachGround(card);
      /* a card whose press is on the ground's page and is not Enter (Hunt together's Bring all): that press first, else the ground's line */
      if (card.hooksFirst) {
        return (card.hooks || []).concat(hunt ? [inWin('hunts', '.hw-hunt[data-hunt="' + hunt + '"]'), '[data-hs-win="hunts"]:not(:has([data-hs-act="bring-all"], [data-hs-act="bring"])) .hs-win-head .hs-back'] : []);
      }
      if (!hunt) return [];
      const line = [inWin('hunts', '.hw-hunt[data-hunt="' + hunt + '"]'), '[data-hs-win="hunts"]:not(:has(.hw-hunt-enter[data-hunt="' + hunt + '"])) .hs-win-head .hs-back'], page = '[data-hs-win="hunts"]:has(.hw-hunt-enter[data-hunt="' + hunt + '"]) ';
      /* a boss's fight is on its page's Boss tab, never the ground's Start Hunt; the Risk's card is about whichever ground is picked */
      if (g.boss) return ['.bf-go:not([disabled])', '.hw-call-press:not([disabled])', '.hw-hd-tab[data-tab="boss"][aria-selected="false"]'].map((q) => page + q).concat(line);
      if (g.any) return [inWin('hunts', '.hw-hunt-enter:not([disabled])')].concat(line);
      /* Enter while the ground is the picked one and on screen; else its line (a phone shows the list first); on a phone showing ANOTHER ground's page, the way back */
      return [page + '.hw-hunt-enter:not([disabled])', page + '.hw-enter-holds > div:not([hidden]) [data-hs-act="stop-jobs"]:not([disabled])'].concat(line);   // a hero at work: its Stop (played 2026-12-30: the ring stayed on the picked ground)
    }
    case 'hunt_topbar': return ['[data-hs-widget="hunt-topbar"] [data-hs-act="leave"]:not([disabled])'];
    case 'action_bar': {
      if (!Number.isInteger(card.barSlot)) return [];
      if (!(open('configure-action') && at.configuring === card.barSlot)) return ['[data-hs-widget="action-bar"] .hi-menu.is-open[data-slot="' + card.barSlot + '"] [data-x="edit"]', '[data-hs-widget="action-bar"] .hb-slot[data-slot="' + card.barSlot + '"]:not(.is-empty)'].concat(drawnHud()?.barSays.ring(card) || [], '[data-hs-widget="action-bar"] .hb-slot[data-slot="' + card.barSlot + '"]');   // both groups' free cell is the same slot: the bar says which side
      /* Inside Configure action on the card's slot: the control the card names (its hooks: the store rune to pick, the
         HP condition's −) until the player has changed the slot as the words ask (down to the card's goal HP: "press −
         until it reads 50%"), then Save. A card that only teaches rings nothing. */
      /* a rule the words ask for and the slot has not (the Gnawler's wind-up): Add Condition, then the condition's own list */
      if (card.needs && (at.edited || card.held) && !(at.tests || []).includes(card.needs)) return at.tests.length ? [inWin('configure-action', '[data-cond="0"] select')] : [inWin('configure-action', '[data-x="add"]')];
      /* ...and alone: any other condition would have to be true in the same moment */
      if (card.needs && at.edited && at.tests.length > 1) return [inWin('configure-action', '[data-x="drop"][data-i="' + (at.tests[at.tests.length - 1] === card.needs ? 0 : at.tests.length - 1) + '"]')];
      const save = inWin('configure-action', '[data-x="save"]:not([disabled], [data-idle])');
      if (at.edited && !(Number.isFinite(card.goal) && Number.isFinite(at.cond0) && at.cond0 > card.goal)) return [save];
      const hooks = card.hooks || [];
      return hooks.length ? hooks.concat(save) : card.gotIt || readOnSight(card) ? [] : [save];
    }
    case 'farm':
      return [inWin('farm', '.hw-seeds .hw-line[data-crop="' + g.crop + '"] [data-hs-act="sow"]:not([disabled])'),
        inWin('farm', '.hw-plot.is-empty [data-hs-act="plant"]')];
    case 'crafting':
      /* A JOB (09-crafting 4.17: the Work window's Jobs list is the town work): the card's job's Start while the server's quote opens it
         (once it runs, nothing: the card moves on), else its row, else the Jobs tab. `ring.job` names the job (src/data/trades.js). */
      if (card.hooks && card.hooks.length) return card.hooks.slice().reverse();
      /* a finished job: its Collect (job_due) */
      if (g.collect === true) return [inWin('skills-trade', '[data-hs-act="tjob-collect"]:not([disabled])')];
      return typeof g.job !== 'string' ? [] : [inWin('skills-trade', '.hw-work-row[data-id="' + g.job + '"] [data-hs-act="work-go"]:not([disabled])'),
        inWin('skills-trade', '.hw-jobs-line[data-id="' + g.job + '"]:not(.is-picked)'),
        /* the Jobs board (work-jobs.js): the job's category while another shows, then its line in the list */
        inWin('skills-trade', '.hw-jobs-cat[aria-pressed="false"][data-jobs~="' + g.job + '"]'), inWin('skills-trade', '.hw-tab[data-tab="jobs"][aria-selected="false"]')];
    case 'tally':
      /* Her window asks for the weight that suits on a first visit (tally.js suggestedWeight), so Take is rung while it can fire; off (the server has not said the role), the picker,
         or the Change press over her board that opens it while it is folded (the picker sits behind Change since the 11-11 ledger) */
      return [inWin('tally', '[data-hs-act="take"][data-task="' + g.task + '"]:not([disabled])'),
        ...(at.weight === false ? [inWin('tally', '.ht-weights'), inWin('tally', '[data-hs-act="to-weight"]:not([hidden])')] : [])];
    /* Every other anchor rings the card's own hooks (src/data/hunt-tutorial.js, tokens written by cardFor). They are
       written in the order the player meets them, so the deepest that is on screen comes first: the Shop's Sell tab ->
       Sell all loot -> its confirmation's Sell; Characters -> Create hero. */
    default: return (card.hooks || []).slice().reverse();
  }
}

const shown = (el) => el.getClientRects().length > 0 && !el.closest('[hidden]');   // on screen: laid out, and not inside anything hidden

/* The bar slot Configure action has open (src/shell/bar-draft.js), and whether the player has changed it from the
   server's slot (its action or conditions): { configuring, edited }. */
function barEditOf(cs) {
  const d = cs ? draftOf(cs) : null;
  if (!d || !Number.isInteger(d.open) || !d.draft) return { configuring: null, edited: false, cond0: null, tests: [] };
  const bar = serverBar(cs);
  const cur = bar ? bar[d.open] : null;
  const say = (s) => JSON.stringify([s.action || null, s.conditions || [], s.store || null]);
  const c0 = Array.isArray(d.draft.conditions) && d.draft.conditions[0] ? d.draft.conditions[0].value : null;
  return { configuring: d.open, edited: cur ? say(cur) !== say(d.draft) : !!(d.draft.action && d.draft.action.id), cond0: Number.isFinite(c0) ? c0 : null, tests: (d.draft.conditions || []).map((c) => c.metric) };
}

/**
 * Ring `card`'s control in `roots` (the shell's boxes: the World shell, the screen layer, and the screen around them:
 * the character strip): the first selector of its way that is on screen gets `data-coach-ring`, and every other
 * element loses it. Answers the ringed element or null.
 */
export function ringCoach(ctx, card, roots) {
  const cs = ctx.character;
  const tl = cs && tallyOf(cs);
  const bar = barEditOf(cs);
  /* the offer in the coach's box rings nothing (offerOwnsCoach): every ring the held tip set goes */
  /* NO RING WITHOUT ITS WORDS (audit 2026-11-29 R-04: Leave hunt rang under an open Tally window that hid the card, so a new player left a
     first night's hunt at 30 minutes on a ring that said nothing): only a card on screen, open or folded to its tab, rings its control. Off
     screen, only a control inside an OPEN window still rings: the return's own step rows on the hunt summary, which say the step themselves */
  const all = offerOwnsCoach(ctx) ? [] : ringPlan(card, { open: (id) => ctx.wm.isOpen(id), configuring: bar.configuring, edited: bar.edited, cond0: bar.cond0, tests: bar.tests, weight: tl ? !!tl.weight : null });
  const plan = !all.length || (card && (card.door || card.quest)) || coachOnScreen(roots, card) || (phoneLook(ctx.doc) && !ctx.doc.documentElement.hasAttribute('data-ph-page')) ? all : all.filter((q) => { const m = /^\[data-hs-win="([a-z0-9-]+)"\]/.exec(q); return !!m && ctx.wm.isOpen(m[1]); });
  let target = null;
  for (const q of plan) {
    for (const r of roots) { const el = r.querySelector(q), at = el && (shown(el) ? el : phoneStand(ctx.doc, el)); if (at) { target = at; break; } }
    if (target) break;
  }
  for (const r of roots) for (const el of r.querySelectorAll('[data-coach-ring]')) if (el !== target) el.removeAttribute('data-coach-ring');
  /* a ring that lands below a window's fold (Tamsin's Take under her weight row, a ground low in the list) is scrolled
     into view inside its window as it lands, and while a window just opened still grows (the Rat King's Take, 1366x768): only the window's own scroll box moves, never the page or the World */
  if (target && !target.hasAttribute('data-coach-ring')) { target.setAttribute('data-coach-ring', ''); LANDED.set(target, landing(target, phoneLook(ctx.doc))); }
  const land = target && !onReport(target) ? LANDED.get(target) : null;
  if (land && !land.hand && scrollOf(target) !== land.at) land.ends = 0;   // the player scrolled: the list is theirs (the Shop's sale list went back to its top on a phone, 2026-12-26)
  if (land && (Date.now() < land.ends || land.looks > 0)) { land.looks = revealInWindow(target) && land.hand ? LOOKS : land.looks - 1; land.at = scrollOf(target); }
  return target;
}

/* A CARD THAT REPORTS IS READ FROM ITS TOP (QA pass 11 B: "Next: Equip upgrades" rang the end card's Equip row, and the card opened 258 px down:
   its ground, Level, XP, gold and why it ended off the top). On these the ring lands where its control stands; only a press on the coach scrolls to it. A press just under the edge comes up all the same: at 1280x593 the first report said Press Equip All, and it lay behind the foot (played 2026-12-30). */
const LANDED = new WeakMap(), SETTLES_MS = 1500;   // a ringed control -> until when it is kept in view, and how far its window stood scrolled
const scrollOf = (el) => { let px = 0; for (let p = el.parentElement; p && !p.hasAttribute('data-hs-win'); p = p.parentElement) px += p.scrollTop; return px; };
const REPORTS = Object.freeze(['hunt-summary', 'away', 'death']);
const onReport = (el) => REPORTS.includes(el.closest('[data-hs-win]')?.getAttribute('data-hs-win')) && underFloor(el) > 72;
