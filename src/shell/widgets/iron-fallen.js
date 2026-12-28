// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-fallen.js — A SLAIN HERO UNDER ?ui=iron (the approved early-game prototype, 2026-12-22): it has left the fight, so its card
// leaves the party's and stands under Your Heroes, Slain, with where it is now and Rejoin Party. party-panel.js finds the slain heroes
// (../fallen.js) and owns the press; the death card (windows/death-iron.js) carries the same press while it is open (early.css).
//
//   fallenHtml()                     the heading and its list, in the panel's skeleton
//   patchFallenCards(ul, list, v)    one card a slain hero; v: { ctx, pending, asked(row), said(row) }
//   notFallen(members, list, ctx, selfSeat)   the seats still in the fight
//   whereNow(cs)                     "Havora · Idle", or "Havora · Returns in 12m" while a hero slain on Bold waits to go back (3579-hero-back.sql)
//   returnsIn(cs, back)              "12m", then "<1m" (the server's sweep goes once a minute): the server's own time, on its clock
//   rejoinIronAsk(account, cs, way)  what Rejoin Party asks first, one fact a sentence; the button beside it turns to Rejoin Anyway
//   patchWayBack(el, ctx)            back in town while its party hunts on, the place plate names that hunt, never a "Last Hunt", with Rejoin Party
//   actWayBack(ctx, el, repaint)     beside Report (hunt-topbar.js; hunting review H70); the ask stands under the plate
// Every fact is the server's.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { timeLeft, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { heroSprite, heroDye } from '../../session/hero-look.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { heroBackOf } from '../../session/hunt-after-sections.js';
import { stayInTown } from '../../session/danger-intents.js';
import { huntName } from '../../session/party-sections.js';
import { openSeats } from '../../session/join-read.js';
import { levelOf } from '../../session/character-sections.js';
import { blessingsOf, nameOf } from '../../session/item-sections.js';
import { openJobOf } from '../../session/trade-sections.js';
import { trainingOf } from '../../data/training.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { TOWN_NAME } from '../../data/world/town/plan.js';
import { rejoinAsk, rejoinAndSay, outOf, outTogether } from '../fallen.js';
import { asksFirst, askUp, holdAsks } from '../armed-ask.js';
import { boldJoin, leadPlays } from '../go-ask.js';
import { dieWords, huntRows } from '../hunt-list.js';
import { refusalWords, runIntent } from '../intent-words.js';
import { FACE, ownHeroOf, paintBust, sizeName } from './iron-party.js';

const BESIDE = 11;   // letters of a name that leave room for the word beside it, in all three languages

/** What a slain hero's card says, its own hero's here and a party seat's (party-panel.js). */
export const slainWord = () => t('ironhud.slain');

export const fallenHtml = () => '<p class="hp-your" hidden>' + t('ironhud.your_heroes') + '</p><ul class="hp-fallen is-cards" hidden></ul>';

const cardHtml = () => '<li class="hp-m hp-fell is-card ik ik-panel" data-hs-act="hero">'
  + '<button type="button" class="hp-portrait"><canvas width="' + FACE + '" height="' + FACE + '" aria-hidden="true"></canvas><span class="hp-lv"></span></button>'
  + '<div class="hp-main"><div class="hp-line"><b class="hp-name"></b><span class="hp-state"></span></div>'
  + '<p class="hp-fell-now"></p><p class="hp-fell-full"></p>' + IK.btn('', { act: 'fallen-back', cls: 'is-primary' }) + IK.btn(t('ironhud.stay'), { act: 'fallen-stay', link: true }) + '<p class="hh-intent-msg hp-fell-msg" role="status"></p></div></li>';

/** How long until the slain hero `cs` goes back to its hunt by itself (`back`: hunt-after-sections.js heroBackOf). */
export function returnsIn(cs, back) {
  const ms = back.atMs - serverNowOf(cs);
  return ms > 60000 ? timeLeft(ms) : t('ironhud.returns_soon');
}

/** Where a hero is, and what it does there, by the server's sections. */
export function whereNow(cs) {
  const h = huntOf(cs), out = !!h && !h.ended, train = out && !!trainingOf(h.huntId), back = out ? null : heroBackOf(cs);
  if (back) return TOWN_NAME + ' · ' + t('ironhud.returns_in', { time: returnsIn(cs, back) });
  const what = train ? 'training' : out ? 'hunting' : openJobOf(cs) ? 'working' : 'idle';
  return (out && !train ? huntName(h.huntId) : TOWN_NAME) + ' · ' + t('ironhud.now_' + what);
}

/** The seats still in the fight: a hero listed under Your Heroes is not one of them. */
export function notFallen(members, list, ctx, selfSeat) {
  if (!list.length) return members;
  const slots = new Set(list.map((x) => x.slot));
  return members.filter((m) => { const own = ownHeroOf(ctx, m, selfSeat); return !own || !slots.has(own.slot); });
}

export function patchFallenCards(ul, list, v) {
  prop(ul, 'hidden', !list.length); prop(ul.previousElementSibling, 'hidden', !list.length);
  rows(ul, list, { key: (x) => x.slot, build: () => element(v.ctx.doc, cardHtml()), patch: (li, x) => {
    const lv = levelOf(x.cs), face = li.querySelector('.hp-portrait'), shown = x.cs === v.ctx.character;
    paintBust(v.ctx.doc, face.firstElementChild, heroSprite(x.cs), heroDye(x.cs));
    text(li.querySelector('.hp-lv'), lv ? String(lv.level) : '');
    const name = li.querySelector('.hp-name');
    text(name, x.name); sizeName(name, x.name);
    cls(li, 'is-two', x.name.length > BESIDE);   // the word stands on the place's line, the name has its own (iron-hud.css; review A8: "Aldric Va…", and no Slain at all)
    /* one that went off to hunt or train by itself is there now, no longer the slain one */
    const h = huntOf(x.cs);
    text(li.querySelector('.hp-state'), h && !h.ended ? '' : slainWord());
    attr(li.querySelector('.hp-line'), 'title', [x.how, x.why].filter(Boolean).join('\n') || null);
    text(li.querySelector('.hp-fell-now'), whereNow(x.cs));
    text(li.querySelector('.hp-fell-full'), x.back ? '' : refusalWords('party_full'));
    /* a press on the card shows that hero, as a seat's does (iron-party.js actHero) */
    attr(face, 'data-app', shown ? null : 'open-hero'); attr(face, 'data-slot', shown ? null : String(x.slot));
    prop(face, 'disabled', shown); attr(face, 'aria-label', shown ? x.name : t('party.show_hero', { name: x.name }));
    cls(li, 'is-own', !shown); cls(li, 'is-self', shown);
    const b = li.querySelector('[data-hs-act="fallen-back"]');
    attr(b, 'data-slot', String(x.slot)); prop(b, 'disabled', v.pending || !x.back);
    text(b, t(v.asked(x) ? 'ironhud.rejoin_anyway' : 'ironhud.rejoin'));
    const stay = li.querySelector('[data-hs-act="fallen-stay"]');
    attr(stay, 'data-slot', String(x.slot)); prop(stay, 'hidden', !heroBackOf(x.cs)); prop(stay, 'disabled', v.pending);
    text(li.querySelector('.hp-fell-msg'), v.said(x));
  } });
}

export function rejoinIronAsk(account, cs, way) {
  const ask = rejoinAsk(account, cs, way);
  if (!ask) return null;
  const lv = levelOf(cs), row = HUNT_INDEX[way.hunt], gap = lv && row ? row.band[0] - lv.level : 0, b = blessingsOf(cs);
  const risk = (leadPlays(account, (way.mate || cs).slot, way.hunt) || {}).risk;
  const words = [boldJoin(account, way.mate || cs, way.hunt) ? t('hunts.join_bold') : '', gap > 0 ? t('ironhud.rejoin_gap', { count: gap, name: nameOf(cs) || t('away.your_hero') }) : '',
    gap > 0 && risk === 'bold' ? dieWords(lv.level, b ? b.permille : 0, lv.xp) : ''].filter(Boolean);
  return words.length ? Object.assign({}, ask, { words: words.join(' ') }) : ask;
}

const PLATE = new WeakMap();   // the plate -> what its press asked and heard
const SAID = new WeakMap();   // the plate -> the line it wrote, so a leave's own line is never wiped
export const wayBackHtml = () => '<button type="button" class="hh-tool is-link" data-hs-act="way-back" hidden></button>';

/* The Burning Tower and the Catacombs take nobody back in (the server answers tower_only): the plate keeps its name and its Report there, and offers no
   press that does nothing (played 2026-12-23). A listed ground's own Enter is the way back in, as hunts.js rejoinOff reads. */
const takesBack = (hunt) => huntRows().some((r) => r.hunt === hunt);

const OPENED = new WeakSet();
export function patchWayBack(el, ctx) {
  const cs = ctx.character, way = outOf(ctx.account, cs), b = el.querySelector('[data-hs-act="way-back"]'), sc = PLATE.get(el);
  prop(b, 'hidden', !way || !takesBack(way.hunt));
  if (way && !OPENED.has(el)) { OPENED.add(el); openSeats(ctx.account, cs).catch(() => {}); }   // one Rejoin takes them all, so they are read before it asks
  /* what the press asked or heard, else why it is off: a full party has no seat to come back to */
  const line = !way ? '' : (sc && sc.msg) || (way.full ? refusalWords('party_full') : '');
  if (line !== (SAID.get(el) || '')) { text(el.querySelector('.hh-intent-msg'), line); SAID.set(el, line); }
  if (!way) {
    /* the whole party down, or a hero hunting alone: the hunt it goes back to by itself (its Stay in Town stands on the death card) */
    const back = heroBackOf(cs);
    if (back) text(el.querySelector('.ht-name'), t('ironhud.returns_to', { ground: huntName(back.hunt), time: returnsIn(cs, back) }));
    return;
  }
  text(el.querySelector('.ht-name'), t('ironhud.party_out', { ground: huntName(way.hunt) }));
  text(b, t(sc && askUp(sc) ? 'ironhud.rejoin_anyway' : 'ironhud.rejoin'));
  prop(b, 'disabled', way.full || !!(sc && sc.pending));
}

/* one after another, the one on screen first; a refusal (the party filled on the way) stops them and is the answer */
async function backTogether(ctx, all, way) {
  for (const o of all) {
    const r = await rejoinAndSay(ctx, o, o === all[0] ? way : outOf(ctx.account, o));
    if (!r || !r.ok) return r;
  }
  return { ok: true };
}

export function actWayBack(ctx, el, repaint) {
  const cs = ctx.character, way = outOf(ctx.account, cs);
  let sc = PLATE.get(el);
  if (!sc) PLATE.set(el, sc = holdAsks('hunt-topbar', { pending: false, msg: '' }));
  if (!way || sc.pending) return;
  /* one press for everyone of this account that is out of it (audit 86: only the hero on screen went back) */
  const all = outTogether(ctx.account, cs, way), asks = all.map((o) => rejoinIronAsk(ctx.account, o, outOf(ctx.account, o) || way)).filter(Boolean);
  const ask = asks.length > 1 ? Object.assign({}, asks[0], { words: [...new Set(asks.map((a) => a.words))].join(' ') }) : asks[0] || null;
  if (asksFirst(sc, ask)) { repaint(); return; }
  runIntent(sc, repaint, () => backTogether(ctx, all, way), t('death.going_back', { name: all.map((o) => nameOf(o) || t('away.your_hero')).join(', ') }), null, cs);
}

/** STAY IN TOWN, on the card of a slain hero waiting to go back (`x`: fallen.js fallenOf's row). */
export function stayAct(ctx, sc, repaint, x) {
  if (!x || sc.pending) return;
  sc.fellAt = x.slot;
  runIntent(sc, repaint, () => stayInTown(ctx.account, x.cs), '', null, x.cs);
}
