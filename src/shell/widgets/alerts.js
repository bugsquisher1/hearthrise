// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/alerts.js — THE ALERT LINES (QoL 7).
//
// The newest ALERTS_SHOWN alerts of the account's alert centre (src/shell/
// alerts.js), whichever character they are about: one line saying what
// happened, ONE button for the next action, and a close. Built once; each
// alert is a keyed row, patched in place.
//   Open the bag / Buy supplies  show that character and open the window
//   See the hunt                 show that character; its hunt over, that hunt's summary
//   Hunt Report                  a sealed Rare: the report, on its Seal (rare-square.js)
//   Rejoin party                 a fallen hero's way back (../fallen.js rejoinAndSay), the same way
//   Start again                  that character's restart INTENT; the button
//                                is off until the server answered, and the
//                                alert goes once it has. A hero in a party has
//                                none (the server's restart is a lone hero's,
//                                always refused to a seat): its line opens that
//                                hunt's summary, whose Hunt again is the party's
//   Open your party              the Party window, on the hero on screen when it
//                                sits in that party, else on the one that heard
//   Invite all                   own heroes out on one ground, each alone, become one party (../own-party.js); its close is kept for them
//   Share                        a rare find's card (src/shell/share-card.js),
//                                copied or saved; display only, no intent
//   Join / No thanks             a party invite's answer, that character's
//                                answerInvite INTENT, the same way (PARTY_SPEC
//                                §1.3: the toast reaches a player anywhere)
//   Add to bar                   a new spell (src/shell/spell-news.js): that
//                                character's ONE bar intent (bar-assign.js
//                                addMovesOrOpen), the same way; with the bar full
//                                it opens Hunt prep on that hero instead
//   Select Ammo                  a hero that cannot shoot (?ui=iron): Configure
//                                Action on that hero's ammunition
//   Configure Action             a back-row hero is cut off (../back-row-watch.js): that window on the slot of the hero that could help
//   Accept / Decline             a clan's invite (1127-clan-nudge.sql): the account's ordinary join
//                                verb, or its no (hr_clan_invite_decline, 1129-clan-review-d.sql),
//                                the same way; the server decides it afresh
//   Take / No thanks             a party tally card (1177-tally-party.sql), that hero's one answer; a No
//                                thanks is remembered 24 hours (1182-tally-decline-remembered.sql). The
//                                card also carries that hero's "Auto-accept the party leader's choices"
//                                box (hr_party_follow_set): the server's column, shown as the server
//                                sends it (followBox); the card stays for its own answer
// ════════════════════════════════════════════════════════════════════════
import { ALERTS_SHOWN, ALERT_INDEX } from '../../data/alerts.js';
import { rows, text, cls, prop, element } from '../../render/paint.js';
import { glyphSvg } from '../launcher.js';
import { refusalWords, refusalText, playCapOf, withNote } from '../intent-words.js';
import { addMovesOrOpen } from '../bar-assign.js';
import { huntOf } from '../../session/hunt-sections.js';
import { OPENS, opensHere } from '../alert-goes.js';
import { returnOf } from '../return-report.js';
import { asksFirst, askUp, dropAsk, holdAsks } from '../armed-ask.js';
import { boldJoin, friendRisk, goAskOf } from '../go-ask.js';
import { wayBackOf, rejoinAsk, rejoinAndSay } from '../fallen.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { readyAmmo, readyHelp } from './action-bar.js';
import { homeThenJoin } from '../../session/party-home.js';
import { splitOf, inviteAll, groupedLine, closeSplit, inviting } from '../own-party.js';
import { joinedWords } from '../../data/party-words.js';
import { setFollow, tallyPartyOf, answerAsk } from '../../session/tally-party.js';
import { tallyAskText } from '../tally-asks.js';
import { lateImport } from '../../utils/late-import.js';
import { itemIconHtml } from './bits.js';
import { standingOf } from '../item-standing.js';
import { isBigFind, reportWord, standingWord } from '../piece-words.js';
import { rowNeed } from '../gear-gate.js';
import { rareSquareWish } from '../rare-square.js';
import { stillOff } from '../town-news.js';
import { t } from '../../render/player-text.js';
import { uiIron } from '../../render/ui-skin.js';
import { findGroup } from '../alert-prefs.js';
import { gold } from '../../render/format.js';

/* THE CLAN'S INTENTS load with the Clan window (on need: the town's boot path, SITE-10). An invite's Accept asks for them by URL when it is
   pressed, the same module the window then shares (tools/lib/site-delivery.mjs RUNTIME_MODULES; lane/signin-weight). */
const CLAN_INTENTS = new URL('../../session/clan-intents.js', import.meta.url).href + new URL(import.meta.url).search;
/* ...and so does the rare find's card, on the first Share. */
const SHARE_CARD = new URL('../share-card.js', import.meta.url).href + new URL(import.meta.url).search;

/* What the line says once its card was made (src/shell/share-card.js shareCard's answer). */
const SHARE_WORDS = Object.freeze({
  copied: t('widgets.card_copied'), shared: t('widgets.card_shared'), saved: t('widgets.card_saved_to_downloads'),
  cancelled: '', card_failed: t('widgets.card_failed'),
});

/** A line whose Trait ranks stay with their names: a Trait's name and a lone "I" under it read as two things (hunting review 2026-12-23, H124). Pure. */
export const rankKept = (s) => String(s).replace(/ (?=(?:I{1,3}|IV|VI{0,3}|IX)(?:$|[ .,)]))/g, '\u00a0');

/* START AGAIN ASKS WHAT ENTER ASKS (QA pass 10 F3, go-ask.js): the ask stands on its own line of this widget, so another line, a closed one or a new
   shell (another hero on screen) holds none. The server restarts the hero alone, on the ground of the hunt that ended. */
const ASKS = new WeakMap();
const asksOf = (el) => { let s = ASKS.get(el); if (!s) { s = holdAsks('alerts', { msg: '', msgAt: null, asked: null }); ASKS.set(el, s); } return s; };
const askOf = (ctx, a) => {
  if (a.action === 'rejoin') { const o = ctx.peers().find((p) => p.slot === a.slot), ask = o ? rejoinAsk(ctx.account, o, wayBackOf(ctx.account, o)) : null; return ask && { key: ask.key + a.key, words: ask.words }; }
  const cs = a.action === 'restart' && a.session ? ctx.peers().find((p) => p.slot === a.slot) : null, h = cs ? huntOf(cs) : null;
  const ask = h && h.sessionId === a.session ? goAskOf(cs, h.huntId, { bold: boldJoin(ctx.account, cs, h.huntId) }) : null;
  return ask && { key: ask.key + a.key, words: ask.words };
};

/* A FIND JUST MADE stamps itself onto its plate (iron.css `is-new`); one drawn again (another hero on screen) only stands there. */
const STAMP_MS = 1500;
const justFound = (a) => Number.isFinite(a.born) && performance.now() - a.born < STAMP_MS;
/* SEALS OF ONE RARITY, ONE PLATE (2026-12-26): each find is a large plate now, so a long hunt's Rare seals stand as one, "Rare Seal ×3", with the heroes
   who found them; a new one is the plate's newest, so it stamps in again. A Signature always stands alone. */
function addSeal(row, a) {
  row.parts.push(a);
  row.keys.push(a.key);
  if (!row.slots.includes(a.slot)) row.slots.push(a.slot);
  const names = [...new Set(row.parts.map((p) => p.hero))], n = row.parts.length;
  row.find = { ...row.find, traits: '', name: t(a.piece.unopened ? 'summary.rp_seal' : 'summary.rp_drops', { count: n, n: String(n), rarity: standingWord(a.piece) }), lead: names.join(', ') };
  row.share = null;   // a card is one find's
  row.text = row.find.name + ' · ' + row.find.lead;
}

/* MANY HEROES, ONE LINE (QA pass 16: four heroes earning the Warden at once stood four lines over the fight): the lines of a kind that merges
   (data/alerts.js `merge`) stand as ONE where the first of them stood, saying how many heroes; its press opens the hero on screen's when it is
   one of them, else the first's, and its close closes them all. Each line is still the alert centre's, told once. */
/* "Returning to town to join…" is over once that hero sits in another party than the one it left (`leaves`, null for none; review 2026-12-28) */
function arrived(ctx, a) {
  if (a.leaves === undefined && a.kind !== 'notworn') return false;
  const cs = ctx.peers().find((p) => p.slot === a.slot);
  if (a.kind === 'notworn') return !!cs && !stillOff(cs, a.left || []).length;   // put on since
  const p = cs ? partyMembershipOf(cs) : null;
  return !!p && p.id !== a.leaves;
}

export function shownAlerts(ctx) {
  /* "While you were away" is its own card (windows/away.js, UI audit 2026-11-18 #2), never a line here; nor is an end the Hunt summary says (`log`).
     WHILE THE CARD STANDS NO LINE STANDS BESIDE IT (Tyler 2026-12-07: three "has ended · Out of stamina" toasts beside the card): the card is the
     moment's one read, and closing it reads the lines it told (away.js dismissAll); the rest wait in the centre and show after it */
  if (ctx.wm && typeof ctx.wm.isOpen === 'function' && (ctx.wm.isOpen('away') || (ctx.wm.isOpen('hunt-summary') && returnOf(ctx)))) return [];
  const all = ctx.alerts ? ctx.alerts.list().filter((a) => a.kind !== 'away').filter((a) => !a.log).filter((a) => !arrived(ctx, a)) : [];
  const out = [], one = new Map();
  const parties = new Map();
  for (const a of all) {
    /* ONE PARTY, ONE END LINE (party-end-lines.js partyEndFold; Tyler's playtest 2026-12-07): the end lines of one party's heroes stand as one,
       "Party ended: out of stamina", in the words of the seat whose own end it was; its press opens the Hunt summary, its close closes them all */
    if (a.fold) {
      const row = parties.get(a.fold);
      if (!row) { const r = { ...a, text: a.foldText || a.text, keys: [a.key], slots: [a.slot] }; parties.set(a.fold, r); out.push(r); continue; }
      row.keys.push(a.key);
      if (!row.slots.includes(a.slot)) row.slots.push(a.slot);
      if (a.main && !row.main) Object.assign(row, { text: a.foldText || row.text, main: true });
      row.pending = row.pending || a.pending;
      continue;
    }
    const seal = findGroup(a);
    if (seal) { if (one.has(seal)) addSeal(one.get(seal), a); else { const r = { ...a, keys: [a.key], slots: [a.slot], parts: [a] }; one.set(seal, r); out.push(r); } continue; }
    const kind = /** @type {{ merge?: string } | undefined} */ (ALERT_INDEX[a.kind]);
    /* a party tally card merges with the cards of the SAME take only (its task and taker, tally-asks.js `take`): two takes are two asks */
    const at = a.kind + (a.take ? '|' + a.take : '') + (a.page ? '|page' : '');
    const merge = kind && kind.merge, row = merge && one.get(at);
    if (!row) { const r = merge ? { ...a, keys: [a.key], slots: [a.slot], parts: [a], sum: Number.isSafeInteger(a.gold) ? a.gold : 0, caches: a.cache ? 1 : 0 } : a; if (merge) one.set(at, r); out.push(r); continue; }
    row.keys.push(a.key);
    row.parts.push(a);
    if (!row.slots.includes(a.slot)) row.slots.push(a.slot);
    /* a line that carries the server's gold (Tamsin's pay) says the merged lines' sum; a tally card lists its heroes and names who a reason holds back */
    row.sum += Number.isSafeInteger(a.gold) ? a.gold : 0;
    row.caches += a.cache ? 1 : 0;   // her sealed caches, named in the one line as they are in each hero's own
    if (row.slots.length > 1) row.text = a.take ? tallyAskText(row.parts) : t(row.caches ? 'tally.paid_heroes_cache' : merge, { count: row.slots.length, gold: gold(row.sum), caches: row.caches ? t('tally.caches_n', { count: row.caches }) : '' });
    row.pending = row.pending || a.pending;
    /* a tally card's Take is held only while it holds back every hero listed; a refusal of any of them says why on the one line */
    row.held = !!row.held && !!a.held;
    row.msg = row.msg || a.msg;
  }
  /* another player's invite stands first: it lapses, and under a hunt's one line it was "2 more" behind talent news (Fable review 2026-12-23) */
  return out.filter((a) => a.kind === 'invite').concat(out.filter((a) => a.kind !== 'invite')).slice(0, ALERTS_SHOWN);
}

/** The skeleton (built once). */
export function renderAlerts() {
  return '<section class="hw-alerts ik is-empty" aria-label="' + t('widgets.alerts') + '"><ol class="hw-alert-list" aria-live="polite"></ol><p class="hw-alerts-more"></p></section>';
}

/* Start again on a hero that sits in a party has no restart to send, and a hero home has no hunt to see ("X died", "Party came home", a low
   supply: QA pass 11): the line opens that hunt's summary. So does a run's end (the Tower's, the Catacombs': src/shell/alerts.js gives it no
   session to restart), alone or in a party (qa-mid-1211 c: a knocked-out hero off screen showed an off "Hunt summary" with no reason). */
const toSummary = (ctx, a) => {
  if (a.action !== 'restart' && a.action !== 'show') return false;
  if (a.action === 'restart' && !a.session) return true;
  const cs = ctx.peers().find((p) => p.slot === a.slot), h = huntOf(cs);
  return a.action === 'restart' ? !!partyMembershipOf(cs) : !!h && h.ended;
};

/** A line's button: its words, whether it is off (while its press is in flight, or a tally card's Take the server says it can't take yet:
    `held`, tally-asks.js, the line saying why) and whether it is hidden (a line with no next action: a standing tally take, which the server
    lands, only No thanks the player's). A restart with no session opens the summary. Pure. */
export function alertDoor(ctx, a, armed) {
  return { words: a.pending ? t('widgets.sending') : toSummary(ctx, a) ? reportWord(ctx.doc) : armed ? t('controls.enter_anyway') : a.button,
    off: !!a.pending || !!a.held, hidden: !a.button };
}

/**
 * A party tally card's "Auto-accept the party leader's choices" (1177-tally-party.sql hero_party_follow): the hero's own server column,
 * read from the `tally_party` section the hero holds now (never a copy kept on the line), so the box says what the server says.
 * Shown only on a tally card whose hero has the section; never on a standing take (1203-tally-own-take.sql: the account's own take, which
 * follows no leader). Pure: { shown, checked, label }.
 */
export function followBox(ctx, a) {
  const cs = a && a.action === 'tallytake' && !a.ownTake && ctx && typeof ctx.peers === 'function' ? ctx.peers().find((p) => p.slot === a.slot) : null;
  const party = cs ? tallyPartyOf(cs) : null;
  return { shown: !!party, checked: !!party && party.follow, label: party ? t('tally.follow') : '' };
}

function alertRow(ctx) {
  return element(ctx.doc, '<li class="hw-alert"><span class="hw-alert-glyph" aria-hidden="true"></span>'
    + '<p class="hw-alert-text"></p>'
    + '<label class="hw-alert-follow" hidden><input type="checkbox" data-hs-act="alert-follow"><span></span></label>'
    + '<button type="button" class="hh-tool hw-alert-do" data-hs-act="alert-do"></button>'
    + '<button type="button" class="hh-tool hw-alert-no" data-hs-act="alert-no" hidden></button>'
    + '<button type="button" class="hh-tool hw-alert-share" data-hs-act="alert-share" hidden></button>'
    + '<button type="button" class="hs-close hw-alert-x" data-hs-act="alert-x" aria-label="' + t('widgets.dismiss') + '">' + glyphSvg(ctx.glyphs, 'uiClose') + '</button></li>');
}

renderAlerts.patch = function patchAlerts(el, ctx) {
  const list = shownAlerts(ctx);
  cls(el.querySelector('.hw-alerts'), 'is-empty', !list.length);
  const asks = asksOf(el);
  if (asks.asked && !list.some((a) => a.key === asks.msgAt)) dropAsk(asks);
  const waits = list.length - (Number(el.getAttribute('data-shown')) || 1);   // a phone shows one line; a short column the ones it fits (hud-room.js)
  text(el.querySelector('.hw-alerts-more'), waits > 0 ? t('widgets.more', { waits }) : '');
  rows(el.querySelector('.hw-alert-list'), list, {
    key: (a) => a.key,
    build: (a) => {
      const li = alertRow(ctx);
      /* a Trait piece's line wears its standing's color, and a big find (piece-words.js isBigFind) the piece itself in its frame, or its Seal */
      const std = a.piece ? standingOf(a.piece) : null, big = !!a.find && isBigFind(a.piece), plate = big || (!!a.find && uiIron(ctx.doc));   // the new interface draws every find as a plate, a big one larger
      li.querySelector('.hw-alert-glyph').innerHTML = !plate ? glyphSvg(ctx.glyphs, a.glyph) : a.piece.unopened ? '<i class="hw-find-seal"></i>' : itemIconHtml(ctx.glyphs, a.piece);
      li.setAttribute('data-kind', a.kind);
      if (std) li.setAttribute('data-std', std);
      cls(li, 'is-big', big);
      cls(li, 'is-find', plate);
      cls(li, 'is-new', plate && justFound(a));
      if (plate) li.querySelector('.hw-alert-text').innerHTML = '<small class="hw-find-lead"></small> <b class="hw-find-name"></b> <span class="hw-find-traits"></span> <span class="hw-find-note"></span>';
      for (const b of li.querySelectorAll('button, input')) b.setAttribute('data-alert', a.key);
      return li;
    },
    patch: (li, a) => {
      const armed = asks.msgAt === a.key && askUp(asks), msg = armed ? asks.msg : a.msg;
      const line = li.querySelector('.hw-alert-text');
      if (li.classList.contains('is-find')) { for (const k of ['lead', 'name', 'traits']) text(line.querySelector('.hw-find-' + k), a.find[k]); text(line.querySelector('.hw-find-note'), msg || rowNeed(ctx.peers().find((p) => p.slot === a.slot), a.piece.base)); }
      else text(line, uiIron(ctx.doc) ? rankKept(withNote(a.text, msg)) : withNote(a.text, msg));
      const go = li.querySelector('.hw-alert-do'), { words, off, hidden } = alertDoor(ctx, a, armed);
      text(go, words);
      prop(go, 'hidden', hidden);
      prop(go, 'disabled', off);
      const no = li.querySelector('.hw-alert-no');
      prop(no, 'hidden', !a.decline);
      text(no, a.decline || '');
      prop(no, 'disabled', a.pending);
      const share = li.querySelector('.hw-alert-share');
      prop(share, 'hidden', !a.item || !a.share);
      text(share, a.share || '');
      prop(share, 'disabled', a.pending);
      const fb = followBox(ctx, a), follow = li.querySelector('.hw-alert-follow'), box = follow.querySelector('input');
      prop(follow, 'hidden', !fb.shown);
      text(follow.querySelector('span'), fb.label);
      prop(box, 'checked', fb.checked);
      prop(box, 'disabled', a.pending);
    },
  });
};

/*
 * An alert's intent for its character: the line's buttons go off at once (the
 * widget repaints here: the shell paints widgets on a character's change, not
 * on an alert's), and the line goes only once the server said yes.
 */
async function settle(ctx, el, a, send) {
  const cs = ctx.peers().find((p) => p.slot === a.slot);
  if (!cs) return;
  ctx.alerts.mark(a.key, true, '');
  renderAlerts.patch(el, ctx);
  const from = partyMembershipOf(cs), leaves = from ? from.id : null;
  let r;
  try { r = await send(cs); } catch (e) { r = { ok: false, error: 'network' }; }
  if (r.ok) ctx.alerts.dismiss(a.key);
  const why = r.ok || playCapOf(r) ? '' : a.action === 'join' ? refusalText({ ...r, verb: 'party_join' }, cs) : refusalWords(r.error);
  const up = r.ok ? null : ctx.alerts.mark(a.key, false, why);
  /* A JOIN ALWAYS SAYS WHAT CAME OF IT (first-hour audit 2026-12-18: a refused Join's line just went). The server drops a dead invite, so the
     refusal's own re-read took the line down before its reason was on it: the reason stands on a line of its own. A Join that worked says who
     joined, as the Party window does, or that the hero is still walking home for it. */
  const said = a.action !== 'join' ? '' : up === false ? why && withNote(a.text, why) : !r.ok ? '' : r.pending ? t('party.join_coming_home') : Array.isArray(r.joined) ? joinedWords(r) : '';
  if (said) ctx.alerts.say(cs, { id: 'joinsaid:' + a.invite + ':' + Date.now(), kind: 'party', session: null, transient: true, text: said, ...(r.ok && r.pending ? { leaves } : {}) });
  renderAlerts.patch(el, ctx);
}

/* HUNT TOGETHER: the line stays up, its button off, while they walk home and go out again; what came of it is a line of its own. */
async function group(ctx, el, a) {
  const s = splitOf(ctx.account), key = a.key;
  if (!s || s.id !== a.split || inviting(ctx.account)) return;
  a.text = t('party.split_going');
  ctx.alerts.mark(key, true, '');
  renderAlerts.patch(el, ctx);
  const r = await inviteAll(ctx.account);
  ctx.alerts.dismiss(key);
  const line = groupedLine(r.c, r, r.ok ? '' : refusalText(r, s.lead), uiIron(ctx.doc));
  if (line) ctx.alerts.say(s.lead, line);
  renderAlerts.patch(el, ctx);
}

renderAlerts.act = async function actAlerts(ctx, el, action, ev, btn) {
  if (ev.type !== 'click' || !ctx.alerts) return;
  const key = btn.getAttribute('data-alert');
  const a = shownAlerts(ctx).find((x) => x.key === key);
  if (!a) return;
  const close = () => { for (const k of a.keys || [key]) ctx.alerts.dismiss(k); };
  if (action === 'alert-x') { if (a.split) closeSplit(ctx.account, a.split); close(); return; }
  /* A rare find's card: made here, copied or saved; the line stays (the player may share it again). */
  if (action === 'alert-share') {
    if (!a.item || a.pending) return;
    ctx.alerts.mark(a.key, true, '');
    renderAlerts.patch(el, ctx);
    const r = await lateImport(SHARE_CARD).then((m) => m.shareCard(ctx.doc, m.cardFacts(a))).catch(() => ({ ok: false, error: 'card_failed' }));
    ctx.alerts.mark(a.key, false, SHARE_WORDS[r.ok ? r.how : r.error] || SHARE_WORDS.card_failed);
    renderAlerts.patch(el, ctx);
    return;
  }
  /* A tally card's "Auto-accept the party leader's choices": that hero's setting, the server's to keep (hr_party_follow_set). The box is read
     before the repaint puts back the server's value; the line's controls are off until the answer, whose envelope says the new value. The card
     stays for its own Take or No thanks; a refusal says why on the line. */
  if (action === 'alert-follow') {
    const on = !!btn.checked, cs = ctx.peers().find((p) => p.slot === a.slot);
    if (!cs || !followBox(ctx, a).shown || a.pending) return;
    ctx.alerts.mark(a.key, true, '');
    renderAlerts.patch(el, ctx);
    let r;
    try { r = await setFollow(ctx.account, cs, on); } catch (e) { r = { ok: false, error: 'network' }; }
    ctx.alerts.mark(a.key, false, r.ok ? '' : refusalWords(r.error));
    renderAlerts.patch(el, ctx);
    return;
  }
  if ((action !== 'alert-do' && action !== 'alert-no') || a.pending) return;
  /* A party invite: Join / No thanks, that character's one answer. */
  /* Join brings the account's share of the four (1238-party-join-with.sql); No thanks is the hero's own decline. */
  if (a.action === 'join') { if (a.invite) await settle(ctx, el, a, (cs) => (action === 'alert-do' ? homeThenJoin(ctx.account, cs, a.invite) : cs.answerInvite(a.invite, false))); return; }
  /* A tally task the party took (1177-tally-party.sql): Take / No thanks, that hero's one answer; the card goes once the server said yes. */
  /* ...and the party's one card for several own heroes (live audit 2026-12-07: a stacked toast each) answers for each of them, one intent a hero.
     The answer is all it sends: the server picks the armor weight a take goes in (1203-tally-own-take.sql). A standing take has no Take,
     and a Take never answers for a hero the server says can't take it yet (`held`: hunting, no room): that card stays, saying why. */
  if (a.action === 'tallytake') {
    if (action === 'alert-do' && !a.button) return;
    const each = (a.keys ? ctx.alerts.list().filter((x) => a.keys.includes(x.key)) : [a]).filter((x) => action !== 'alert-do' || !x.held);
    for (const x of each) if (x.ask) await settle(ctx, el, x, (cs) => answerAsk(ctx.account, cs, x.ask, action === 'alert-do'));
    return;
  }
  /* A clan's invite: Accept is the ACCOUNT's join (no hero's intent), the server's to decide (the clan may be full, or the invite withdrawn);
     Decline is the account's no (hr_clan_invite_decline, 1129-clan-review-d.sql: that clan can't ask again for a while). A refusal reads in
     the clan's own words */
  if (a.action === 'clanjoin') {
    if (!a.clanId) return;
    const yes = action === 'alert-do';
    ctx.alerts.mark(a.key, true, '');
    renderAlerts.patch(el, ctx);
    const r = await lateImport(CLAN_INTENTS).then((m) => (yes ? m.join(ctx.account, a.clanId) : m.decline(ctx.account, a.clanId))).catch(() => ({ ok: false, error: 'network' }));
    if (r.ok) ctx.alerts.dismiss(a.key); else ctx.alerts.mark(a.key, false, refusalWords(r.error, 'clan'));
    renderAlerts.patch(el, ctx);
    return;
  }
  if (action !== 'alert-do') return;
  if (a.action === 'group') { await group(ctx, el, a); return; }
  /* A new spell: that character's ONE bar intent; with no empty slot for it, Hunt prep opens on that hero's bar instead. */
  if (a.action === 'addspell') { await settle(ctx, el, a, (cs) => addMovesOrOpen(cs, a.spells, () => { if (ctx.goTo) ctx.goTo(a.slot, 'hunt-prep'); })); return; }
  /* a party's one end line opens the summary of the hero on screen when it is one of the party's, else the first's */
  if (toSummary(ctx, a)) {
    const at = a.fold && ctx.character && (a.slots || []).includes(ctx.character.slot) ? ctx.character.slot : a.slot;
    if (a.fold) close(); else ctx.alerts.dismiss(key);
    if (ctx.goTo) ctx.goTo(at, 'hunt-summary');
    return;
  }
  if (a.action !== 'restart' && a.action !== 'rejoin') {
    close();
    /* a private message opens on its own conversation */
    if (a.tab && ctx.account && ctx.account.social) ctx.account.social.want(a.tab);
    /* a sealed Rare: the Hunt Report opens on a Seal of its rarity */
    if (a.action === 'seal' && a.piece.unopened) rareSquareWish(ctx.account, a.piece.rarity);
    /* a title earned: the Character window on its Titles tab for the hero on screen, else that hero and its Character window */
    if (a.action === 'titles' && ctx.wm && ctx.character && (a.slots || [a.slot]).includes(ctx.character.slot)) { ctx.wm.openTab('character', 'titles'); return; }
    /* a Slayer title to claim (./iron-slayer.js): its creature's page, for the hero on screen; another hero's Book opens on it by itself */
    const part = a.action === 'book' && ctx.character ? (a.parts || [a]).find((x) => x.slot === ctx.character.slot) : null;
    if (part && part.page && ctx.wm) { ctx.wm.goTo('wiki', { tab: 'bestiary', find: part.page }); return; }
    /* a trade offer: the Market on its Trade tab, on the hero on screen (an offer is the account's: every hero's tab lists it) */
    if (a.action === 'offers' && ctx.wm) { ctx.wm.openTab('market', 'offers'); return; }
    /* the clan's boss: the account's, on its own tab */
    if (a.action === 'clanboss' && ctx.wm) { ctx.wm.openTab('clan', 'boss'); return; }
    /* a friend request: the account's own, so the hero stays, on the tab that lists it (town review T142) */
    if (a.kind === 'friend' && ctx.wm && uiIron(ctx.doc)) { ctx.wm.openTab('friends', 'requests'); return; }
    /* a friend's Bold pick on an unblessed hero: Shop on Services, for the hero on screen when it is one the line names */
    if (a.action === 'bless' && ctx.wm && ctx.character && (a.slots || [a.slot]).includes(ctx.character.slot)) { ctx.wm.openTab('shop', 'services'); return; }
    /* a hero with nothing to shoot: Configure Action on that hero's ammunition; with no slot free for it, Preparation */
    if (a.action === 'ammo') { const cs = ctx.peers().find((p) => p.slot === a.slot); if (cs && ctx.goTo) ctx.goTo(a.slot, readyAmmo(cs) ? 'configure-action' : 'hunt-prep'); return; }
    if (a.action === 'helpbar') { const cs = ctx.peers().find((p) => p.slot === a.slot); if (cs && ctx.goTo) ctx.goTo(a.slot, readyHelp(cs) ? 'configure-action' : 'hunt-prep'); return; }
    /* the party's line is said once, by whichever own hero heard it: it never takes a party mate off the screen (QA pass 10), nor does a mate's Seal */
    const here = !!ctx.character && !!ctx.account && opensHere(a, ctx.character, ctx.account.character(a.slot));
    /* a pair that stepped out for a friend: its leader's Hunts (`go`, party-end-lines.js steppedOutOf) */
    if (ctx.goTo) ctx.goTo(here ? ctx.character.slot : Number.isInteger(a.go) ? a.go : a.slot, OPENS[a.action] || null);
    return;
  }
  if (asksFirst(asksOf(el), askOf(ctx, a), a.key)) { renderAlerts.patch(el, ctx); return; }
  await settle(ctx, el, a, (cs) => (a.action === 'rejoin' ? rejoinAndSay(ctx, cs) : cs.restartHunt(a.session, friendRisk(ctx.account, cs, (huntOf(cs) || {}).huntId))));
};
