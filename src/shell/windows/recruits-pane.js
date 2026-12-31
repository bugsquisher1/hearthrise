// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/recruits-pane.js — THE RECRUIT PRESS, IN ALL CHARACTERS (Tyler RD-Q6 a, 2026-11-22; 1053-recruits.sql).
//
// A new account plays one hero. The server's `recruits` section (recruit-sections.js recruitsOf) says what ONE press will make: the
// heroes, the Level they arrive at and the job each wears, in the slots they take. Before the first hero reaches the press's Level the
// block says when they come and the press is off with that line above it. Once ready, each recruit is a row: its way, a pick of every way a
// first hero may take with the server's suggested job chosen (1214-recruit-way-pick.sql: a Mage may be recruited; the weapon pick's
// own words, src/data/how-to-play.js STARTER_PICKS) and a name field the player may leave empty (the server names that recruit). ONE press
// sends ONE intent (recruit-intents.js recruitCompany) and stays off until the server answers; its key is kept until an answer comes, so
// a press whose answer was lost is sent again with it and the server answers its first receipt. The block goes when the section does.
//
//   recruitsHtml()                     the block (built once, in the window's skeleton)
//   patchRecruits(root, ctx)           the block as the server's section reads now
//   actRecruits(ctx, body, action, repaint)  the press; true when the action was this pane's
//   sendRecruits(ctx, o)               the press itself, for both places it stands: here, and ./recruit.js (?ui=iron)
// ════════════════════════════════════════════════════════════════════════
import { rows, text, prop, cls, element } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { sayMarked } from '../../render/coach-marks.js';
import { moreHtml } from '../more.js';
import { listWords, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { uiIron } from '../../render/ui-skin.js';
import { runIntent, refusalText } from '../intent-words.js';
import { nameOf } from '../../session/item-sections.js';
import { firstPartyOf, recruitsOf } from '../../session/recruit-sections.js';
import { startFirstHunt } from '../coach-start.js';
import { actInvite, inviteHtml, patchInvite } from './invite-row.js';
import { recruitCompany, finishSeats } from '../../session/recruit-intents.js';
import { bringOwnHeroes } from '../../session/party-intents.js';
import { noteSeats, forgetSeats } from '../../session/recruit-seats.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import '../../data/text/late/early.js';
import '../../data/text/late/roster.js';
import { STARTER_PICKS } from '../../data/how-to-play.js';

/* The press's scratch, per viewed hero: a press out, its answer in words, the key kept until the server answers. */
const SCRATCH = new WeakMap();
export const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = { pending: false, msg: '', key: null }; SCRATCH.set(cs, s); } return s; };
const PICK = new Map(STARTER_PICKS.map((p) => [p.set, p]));

/** The offer and the hero holding it: the hero on screen's section, else another open hero's (one account: the same offer). */
export function offerOf(ctx) {
  for (const cs of [ctx.character, ...(ctx.peers ? ctx.peers() : [])]) {
    const o = recruitsOf(cs);
    if (o) return { cs, o };
  }
  return null;
}

/** The way pick's options: every first-hero way (STARTER_PICKS), `chosen` selected. */
const wayOptions = (chosen) => STARTER_PICKS.map((p) => '<option value="' + esc(p.set) + '"' + (p.set === chosen ? ' selected' : '') + '>'
  + esc(p.name) + '</option>').join('');

/** A recruit row's line under its way: what that way does. */
function sayWay(li, set) {
  const p = PICK.get(set);
  text(li.querySelector('small'), p ? p.does : '');
}

/** The ways the press sends, in slot order: each row's pick. */
export const pickedWays = (body) => Array.from(body.querySelectorAll('.hw-recruits .hw-recruit-way')).map((s) => (s.hidden ? null : s.value || null));

/** The block (built once): the rows and the press first, what recruits are for under them (beta audit 2026-12-18: the guide pushed the press off
    the screen). */
export function recruitsHtml() {
  return '<section class="hw-recruits" hidden>' + inviteHtml() + '<h3 class="hw-ledger-head is-on">' + esc(t('heroes.recruits_head')) + '</h3>'
    + '<p class="hs-note hw-recruits-lead"></p><dl class="hw-recruits-facts" hidden><div><dt>' + esc(t('heroes.recruits_count')) + '</dt><dd data-recruits="count"></dd></div>'
    + '<div><dt>' + esc(t('heroes.recruits_level')) + '</dt><dd data-recruits="level"></dd></div></dl><ol class="hw-recruits-list"></ol>'
    + '<div class="hw-recruits-do"><button type="button" class="hh-tool is-primary" data-hs-act="recruit-go"></button></div>'
    + '<p class="hh-intent-msg hw-recruits-msg" role="status" aria-live="polite"></p>'
    + moreHtml('<ul class="hw-recruits-guide">' + ['why', 'roles', 'change', 'work', 'next'].map((k) => '<li>' + esc(t('heroes.recruits_' + k)) + '</li>').join('') + '</ul>') + '</section>';
}

/** Is the press on screen? Only once the server says the offer is ready: before that the line says when (live audit 2026-12-07: an
    off Recruit 3 heroes beside Join when ... reaches Level 5 read as a live press). Pure. */
export const recruitPressShown = (o) => !!o && o.ready === true;

/** The block as the server's section reads now. Hidden with no offer, except while the press's answer is still said. */
export function patchRecruits(root, ctx) {
  const el = root.querySelector('.hw-recruits');
  if (!el) return;
  const x = offerOf(ctx);
  const sc = scratchOf(ctx.character);
  patchInvite(el, ctx);
  prop(el, 'hidden', !x && !sc.msg);
  if (uiIron(ctx.doc)) cls(el, 'is-done', !x);
  text(el.querySelector('.hw-recruits-msg'), sc.msg);
  prop(el.querySelector('.hw-recruits-do'), 'hidden', !recruitPressShown(x ? x.o : null));
  const o = x ? x.o : null;
  const first = o ? [ctx.character, ...(ctx.peers ? ctx.peers() : [])].find((cs) => cs && cs.slot === o.first) : null;
  const name = (first && nameOf(first)) || t('away.your_hero');
  const count = o ? o.slots.length : 0;
  /* the line above the press says why it is off until the first hero reaches the Level (say-why) */
  const start = !!x && !!firstPartyOf(x.cs);   // a new player's first screen (src/app/first-entry.js): its press starts the first hunt too
  sayMarked(el.querySelector('.hw-recruits-lead'), start ? t('early.rc_first') : !o || o.ready ? '' : t('heroes.recruits_wait', { count, name, at: o.at }));
  /* ready: two rows, never a dot chain (iron play-test P1-4) */
  prop(el.querySelector('.hw-recruits-facts'), 'hidden', !(o && o.ready) || start);
  text(el.querySelector('[data-recruits="count"]'), o && o.ready ? whole(count) : '');
  text(el.querySelector('[data-recruits="level"]'), o && o.ready ? whole(o.level) : '');
  /* EACH RECRUIT'S WAY (1214-recruit-way-pick.sql; the newcomer audit: no Mage could be recruited): every way a first hero may pick, the
     server's suggestion (the job the company lacks) chosen until the player picks another. Before the press is ready the way is said, not picked. */
  rows(el.querySelector('.hw-recruits-list'), o && !uiIron(ctx.doc) ? o.slots.map((slot, i) => ({ slot, set: o.sets[i] })) : [], {
    key: (r) => r.slot + ':' + r.set,
    build: (r) => {
      const li = element(ctx.doc, '<li class="hw-recruit"><span class="hw-recruit-job"><b></b>'
        + '<select class="hh-select hw-recruit-way">' + wayOptions(r.set) + '</select> <small></small></span>'
        + '<input type="text" class="hh-num hw-recruit-name" maxlength="20" autocomplete="off" spellcheck="false" placeholder="' + esc(t('heroes.recruits_name')) + '"></li>');
      const way = li.querySelector('.hw-recruit-way');
      way.addEventListener('change', () => sayWay(li, way.value));
      return li;
    },
    patch: (li, r) => {
      const way = li.querySelector('.hw-recruit-way');
      const pick = o.ready;
      prop(way, 'hidden', !pick);
      prop(way, 'disabled', sc.pending);
      const set = pick ? way.value : r.set;
      const p = PICK.get(set);
      text(li.querySelector('b'), pick ? '' : (p ? p.name : r.set));
      way.setAttribute('aria-label', t('heroes.recruits_way'));
      sayWay(li, set);
      const input = li.querySelector('.hw-recruit-name');
      input.setAttribute('aria-label', t('heroes.recruits_name') + (p ? ', ' + p.name : ''));
      prop(input, 'disabled', sc.pending || !o.ready);
    },
  });
  const go = el.querySelector('[data-hs-act="recruit-go"]');
  text(go, sc.pending ? t('heroes.recruiting') : start ? t('coach.start_sewer_go') : t(uiIron(ctx.doc) ? 'roster.recruits_go' : 'heroes.recruits_go', { count }));
  prop(go, 'disabled', sc.pending || !o || !o.ready);
}

/** MAY THE PRESS SEAT ITS RECRUITS beside the hero holding the offer, whose party (partyMembershipOf) is `party`? Only in no party (the
    first seat makes one it leads) or in one it LEADS (fast-forward round 3, pass I: a friend's own Recruit press filled the other friend's
    party, 4 of 4, and that friend's recruits found no seat). Seats split per account: in another's party the recruits are made, unseated. Pure. */
export const seatsRecruits = (party) => !party || party.isLeader === true;

/** The first of the typed names that repeats one before it (a name is one whatever its case), or -1. Pure. */
export function sameTyped(names) {
  const seen = names.map((n) => String(n || '').trim().toLowerCase());
  return seen.findIndex((n, i) => n !== '' && seen.indexOf(n) < i);
}

/** WHICH OF THE NAMES a refusal is about (the server's `index`): "Brannoc: Name taken", its words alone with no name typed there. Pure. */
export function nameRefusal(r, names) {
  const typed = r && !r.ok && Number.isInteger(r.index) ? String(names[r.index] || '').trim() : '';
  return typed ? typed + ': ' + refusalText(r) : null;
}

/** The load after a press cut short: the seats it owes are taken; a refused one is a Party line on the lead, whose press opens the party. */
export async function finishRecruits(account, alerts) {
  const r = await finishSeats(account);
  if (!r.ok) alerts.say(r.lead, { id: 'seats:' + Date.now(), kind: 'party', session: null, text: refusalText(r, r.lead) });
}

/** The press: ONE intent with the typed names (empty: the server names that recruit) and the kept key. */
export function actRecruits(ctx, body, action, repaint) {
  if (action !== 'recruit-go') return actInvite(ctx, action, { type: 'click' }, 'characters');
  /* the new interface picks the weapons and names in the Recruit Heroes window (./recruit.js) */
  if (uiIron(ctx.doc)) { ctx.show('recruit'); return true; }
  const x = offerOf(ctx);
  const sc = scratchOf(ctx.character);
  if (!x || !x.o.ready || sc.pending) return true;
  const start = !!firstPartyOf(x.cs);
  const fields = Array.from(body.querySelectorAll('.hw-recruits .hw-recruit-name'));
  /* one name typed twice is this press's own clash, said before it is sent: the server would answer name_taken, as for another player's hero */
  const again = sameTyped(fields.map((f) => f.value));
  if (again >= 0) {
    sc.msg = t('heroes.recruits_same', { name: fields[again].value.trim() });
    fields[again].focus();
    repaint();
    return true;
  }
  sendRecruits(ctx, { x, sc, typed: fields.map((f) => f.value), ways: pickedWays(body), repaint, refused: (i) => { if (fields[i]) fields[i].focus(); } })
    .then((r) => { if (r && r.ok && start) { ctx.wm.close('characters'); startFirstHunt(ctx, body); } });
  return true;
}

/** The one press, sent once: `typed` the names, `ways` the weapon sets and `looks` the outfits picked (none: each weapon's own), in the offer's slot order; `refused(i)` when the server refuses
    name i. Resolves with the server's answer. */
export function sendRecruits(ctx, { x, sc, typed, ways, looks, repaint, refused }) {
  if (!sc.key) sc.key = globalThis.crypto.randomUUID();
  let ans = null, seated = null;
  /* RECRUIT YOUR PARTY MEANS A PARTY (02-architecture 8b.1 finding 1: four heroes stood in town with no party and no next step): once the
     server has made them, the same press seats each recruit beside the hero who earned them, by the server's own invite intent (bringOwnHeroes).
     A seat refused leaves the recruits made and says so; the ground page's Bring all does the rest. Only in a party the hero leads, or
     none (seatsRecruits): never into another account's party. */
  const names = () => listWords((ans && ans.ok ? ans.heroes : []).map((h) => h.name).filter(Boolean), 4);
  const send = async () => {
    /* the seats it will owe, written down first: a reload between the calls finishes them on the next load (recruit-intents.js finishSeats) */
    if (seatsRecruits(partyMembershipOf(x.cs))) noteSeats(ctx.account.userId, x.cs.slot, x.o.slots);
    ans = await recruitCompany(ctx.account, x.cs, typed, sc.key, ways, looks);
    if (ans && ans.ok && ans.heroes.length && seatsRecruits(partyMembershipOf(x.cs))) seated = await bringOwnHeroes(ctx.account, x.cs, ans.heroes.map((h) => h.slot));
    if (seated && !seated.ok) seated = { ok: true, joined: seated.joined.concat((await finishSeats(ctx.account)).joined) };
    else if (ans && !ans.ok && ans.answered) forgetSeats(ctx.account.userId);
    return ans;
  };
  return runIntent(sc, repaint, send, t('heroes.recruiting'),
    () => t(seated && seated.ok && seated.joined.length === ans.heroes.length ? 'heroes.recruits_partied' : 'heroes.recruits_done', { names: names() }), x.cs).then(() => {
    /* a lost answer keeps the key (the retry replays it); an answer, yes or no, ends it */
    if (ans && (ans.ok || ans.answered)) sc.key = null;
    const which = nameRefusal(ans, typed);
    if (which) { sc.msg = which; repaint(); }
    if (ans && !ans.ok && Number.isInteger(ans.index)) refused(ans.index);
    return ans;
  });
}
