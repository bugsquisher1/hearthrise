// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/boss-card.js — THE CARD OF A BOSS'S FIRST FALL (?ui=iron), over the World and out of the fight's way: who fell, what he dropped, the fight's
// own numbers, the title it earned, and on a ground that the hunt goes on. One press closes it, for good (../boss-reports.js, which decides when it stands).
//
//   dropsOf(up, loot)                     [[item, count or null]] he dropped, the rarest first (pure). In his hall everything the fight paid is his. On a ground
//                                         only what no lesser monster carries, and what he drops every time: the server never says which body an item fell from
//   shownRows(fight, names, hpMax)        [[label, who, value]] of a fight this page showed whole, else none (pure)
//   tallyRows(cards, heroes, whole_)      the same for a hall, from the server's tally of each hero (pure)
//   gearFirst(drops)                      the same split: what a hero can wear, each in its own frame, and the rest in one line (pure)
//   onlySure(boss, drops)                 every one of them is what he leaves each time (pure): the title is the prize then, and they are one row of the card's facts
//   waitsFor(el)                          a first Rare on it is still to equip: it stands until it is closed (its place is .bc-rare, filled by the Rare's own file)
//   raiseCard(el)                         the banner opens and the gear comes up a piece at a time, from the start (../../styles/boss-card.css)
//   buildCard(doc, glyphs) · patchCard(el, ctx, up, gone) (`gone`: the part of its time that has run, 0 to 1) · pressCard(ctx, up, event) -> true when the press closes it
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/bossfight.js';
import { ITEMS } from '../../data/items.js';
import { MONSTERS } from '../../data/monsters.js';
import { BOSS_KILL_REPORTS } from '../../data/play-switches.js';
import { roomOfHunt } from '../../data/boss-halls.js';
import { headPathFor } from '../../data/monster-art.js';
import { rows, text, prop, cls, attr, markup, element } from '../../render/paint.js';
import { whole, shortTime, secondsWords } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { glyphSvg } from '../launcher.js';
import { IK } from '../../render/iron-kit.js';
import { analyzerOf, partyOf, serverNowOf } from '../../session/hunt-sections.js';
import { titlesOf } from '../../session/character-sections.js';
import { buyTitle, wearTitle } from '../../session/title-intents.js';
import { setSwitch } from '../../session/player-switch.js';
import { nameOf } from '../../session/item-sections.js';
import { endedSessionOf } from '../../hunt-view/summary-model.js';
import { summaryDone } from '../../hunt-view/summary-recorder.js';
import { rowNeed } from '../gear-gate.js';
import { refusalText } from '../intent-words.js';
import { itemIconHtml, itemName, itemNameFor } from '../widgets/bits.js';
import { titleBadgeHtml } from './character/title-art.js';
import { fightOf, heroesOf, titleOfCall } from '../boss-reports.js';
import { firstFind } from '../first-rare-door.js';
import { titleOf } from '../piece-words.js';
import { firstRareOf, patchRare, pressRare } from './first-rare.js';

const DROPS_SHOWN = 6, GAP = 6;
/* one card stands at a time: its title's press on the way, and what the server refused it with */
const PRESS = { pending: false, msg: '' };

const lesser = (id) => Object.values(/** @type {Record<string, any>} */ (MONSTERS)).some((m) => !m.boss && (m.drops || []).some((d) => d.id === id));
export function dropsOf(up, loot) {
  const got = (loot || []).filter((l) => l.count > 0), table = (MONSTERS[up.boss] || {}).drops || [];
  const his = up.called ? got.map((l) => [l.item, l.count])
    : table.flatMap((d) => { const l = got.find((x) => x.item === d.id); return l && !lesser(d.id) ? [[d.id, l.count]] : d.ch === 1 ? [[d.id, null]] : []; });
  const odds = (id) => { const d = table.find((x) => x.id === id); return d ? d.ch : 1; };
  return his.sort((a, b) => odds(a[0]) - odds(b[0])).slice(0, DROPS_SHOWN);
}

export const gearFirst = (drops) => ({ gear: drops.filter(([id]) => (ITEMS[id] || {}).slot), rest: drops.filter(([id]) => !(ITEMS[id] || {}).slot) });

export const onlySure = (boss, drops) => { const table = (MONSTERS[boss] || {}).drops || []; return drops.length > 0 && drops.every(([id]) => table.some((d) => d.id === id && d.ch === 1) && !(ITEMS[id] || {}).slot); };

/* a boss falls in seconds, so its time keeps them: 1m 32s */
const fightTime = (ms) => (ms < 60000 ? '' : shortTime(Math.floor(ms / 60000) * 60000) + ' ') + secondsWords(Math.floor(ms / 1000) % 60);
const line = (label, all) => { const sum = all.reduce((n, x) => n + x.n, 0), top = all.slice().sort((a, b) => b.n - a.n)[0];
  return top && top.n > 0 ? [[t(label), top.name, all.length > 1 ? Math.round(top.n * 100 / sum) + '%' : whole(top.n)]] : []; };

export function shownRows(fight, names, hpMax) {
  const dealt = fight ? [...fight.dealt.values()].reduce((a, b) => a + b, 0) : 0;
  /* joined halfway, or a fight he healed out of: its numbers are not the whole fight's */
  if (!fight || !(hpMax > 0) || dealt < hpMax * 0.97 || dealt > hpMax * 1.25) return [];
  const of = (map) => [...names].map(([u, name]) => ({ name, n: map.get(u) || 0 }));
  return [[t('bossfight.vic_time'), '', fightTime(fight.to - fight.from)], ...line('bossfight.vic_dealt', of(fight.dealt)), ...line('bossfight.vic_taken', of(fight.taken))];
}

export function tallyRows(heroes, whole_) {
  const ms = Math.max(0, ...heroes.map((h) => h.ms || 0)), of = (k) => heroes.map((h) => ({ name: h.name, n: h.tally[k] || 0 }));
  return [...(ms > 0 ? [[t('bossfight.vic_time'), '', fightTime(ms)]] : []), ...(whole_ ? [...line('bossfight.vic_dealt', of('dealt')), ...line('bossfight.vic_taken', of('taken'))] : [])];
}

/* the hall's fight as each of the account's heroes in it has it from the server; `all`: nobody else's hero was in the party */
function hallOf(ctx, up) {
  const p = partyOf(ctx.character), heroes = heroesOf(ctx).flatMap((cs) => { const r = endedSessionOf(cs);
    return r && r.ended && r.hunt === up.run.hunt && r.tally && Math.abs((r.endedMs || 0) - (up.run.endedMs || 0)) < 5000 ? [{ name: nameOf(cs) || '', tally: r.tally, ms: r.endedMs - r.enteredMs }] : []; });
  return tallyRows(heroes, !p || p.members.length <= heroes.length);
}

function rowsOf(ctx, up) {
  if (up.called) return hallOf(ctx, up);
  const f = fightOf(ctx.character, up.boss);
  return f ? shownRows(f, f.names, f.max) : [];
}

/** The title's press now: 'claim' while a hero has it to claim, 'wear' while one holds it unworn, else null; and the heroes it is for. */
function titleStep(ctx, id) {
  const has = heroesOf(ctx).flatMap((o) => { const all = titlesOf(o), r = all && all.rows.find((x) => x.id === id); return r ? [{ o, r }] : []; });
  const owed = has.filter((x) => !x.r.held && x.r.have >= x.r.kills), bare = has.filter((x) => x.r.held && !x.r.worn);
  return { act: owed.length ? 'claim' : bare.length ? 'wear' : null, on: owed.length ? owed : bare, words: has.length ? has[0].r.words.replace(/^the /, '') : '' };
}

export function buildCard(doc, glyphs) {
  return element(doc, '<section class="bc" role="status"><header><span class="bc-face"><img alt="" draggable="false"></span><h3></h3></header><div class="bc-body ik-panel">'
    + '<button type="button" class="hs-close" data-bc="close" aria-label="' + t('controls.close') + '">' + glyphSvg(glyphs, 'uiClose') + '</button><p class="bc-fell">' + t('bossfight.vic_fell') + '</p>'
    + '<div class="bc-title"><i aria-hidden="true"></i><b></b><button type="button" class="hh-tool" data-bc="title"></button><em>' + t('bossfight.vic_worn') + '</em></div>'
    + '<div class="bc-rare" hidden></div><div class="bc-drops">' + IK.sec(t('bossfight.vic_drops')) + '<ul class="bc-gear"></ul><ul class="bc-rest"></ul></div><dl></dl><p class="hh-intent-msg" aria-live="polite"></p><p class="bc-on">' + t('bossfight.vic_goes_on') + '</p><button type="button" class="hh-tool is-primary bc-next" data-bc="close">' + t('bossfight.vic_report') + '</button>'
    + '<button type="button" class="hh-tool is-link bc-off" data-bc="off" title="' + t('bossfight.vic_off_tip') + '">' + t('bossfight.vic_off') + '</button><div class="bc-time" aria-hidden="true"><i></i></div></div></section>');
}

/* under the health bar of what is being fought (Tyler's picture 2026-12-30: his head stood on it), where it stands as the card opens; the sheet leaves its place free when nothing is being fought in that moment, and puts his own "Defeated" plate away */
/** Is there something on it the player has still to answer: a Rare not worn (`data-open`)? It never closes by itself then. */
export const waitsFor = (el) => { const r = el.querySelector('.bc-rare'); return !r.hidden && r.hasAttribute('data-open'); };

export function raiseCard(el) {
  el.style.top = '';
  const low = Math.max(...[...el.ownerDocument.querySelectorAll('.hi-target:not(.hs-boss)')].map((x) => x.getBoundingClientRect().bottom), 0) + GAP - el.getBoundingClientRect().top;
  if (low > 0) el.style.top = Math.ceil(el.offsetTop + low) + 'px';
  el.classList.remove('is-new'); void el.offsetWidth; el.classList.add('is-new');
}

export function patchCard(el, ctx, up, gone = 0) {
  const $ = (q) => el.querySelector(q), call = up.called ? roomOfHunt(up.run.hunt) : null, face = headPathFor(up.boss) || '', an = analyzerOf(ctx.character), view = an && (an.party || an.hero);
  if ($('.bc-face > img').getAttribute('src') !== face) attr($('.bc-face > img'), 'src', face);
  text($('h3'), call ? call.Boss : MONSTERS[up.boss].name);
  /* his first Rare in its place (./first-rare.js); beside it the Bones he always leaves are not listed */
  const rare = patchRare($('.bc-rare'), ctx, firstFind(ctx) ? null : up), find = rare ? null : firstRareOf(ctx, up);   // a new account's is a drop like any other here, and has a window of its own once this card is closed (../first-rare-door.js)
  const drops = dropsOf(up, view ? view.loot : Object.entries((up.run.tally && up.run.tally.loot) || {}).map(([item, count]) => ({ item, count }))).filter((d) => !(rare || find) || d[1] !== null).concat(find ? [[find.base, 1, titleOf(find)]] : []);
  const plain = !rare && onlySure(up.boss, drops), said = (d) => (d[1] === null ? itemName(d[0]) : whole(d[1]) + ' ' + itemNameFor(d[0], d[1]));   // the first Coppercap paid "1 Big Bone" under a heading of its own (party review 2026-12-30)
  prop($('.bc-drops'), 'hidden', !drops.length || plain);
  const { gear, rest } = gearFirst(drops), build = (d) => element(ctx.doc, '<li><i>' + itemIconHtml(ctx.glyphs, d[0]) + '</i><span></span></li>'), piece = (d) => element(ctx.doc, '<li><i>' + itemIconHtml(ctx.glyphs, d[0]) + '</i><span></span><small></small></li>');
  rows($('.bc-gear'), gear, { key: (d) => d[0], build: piece, patch: (/** @type {HTMLElement} */ li, [id, n, name]) => { cls(li, 'is-rare', !!name); li.style.setProperty('--bc-n', String(gear.findIndex((d) => d[0] === id))); text(li.querySelector('span'), name || (n > 1 ? whole(n) + ' ' + itemNameFor(id, n) : itemName(id))); text(li.lastElementChild, rowNeed(ctx.character, id)); } });
  rows($('.bc-rest'), rest, { key: (d) => d[0], build, patch: (li, [id, n]) => { text(li.lastElementChild, said([id, n])); } });
  prop($('.bc-gear'), 'hidden', !gear.length); prop($('.bc-rest'), 'hidden', !rest.length);
  rows($('dl'), [...(plain ? [[t('bossfight.vic_drops'), '', drops.map(said).join(', ')]] : []), ...rowsOf(ctx, up)], { key: (r) => r[0], build: () => element(ctx.doc, '<div><dt></dt><dd><span></span><b></b></dd></div>'),
    patch: (li, r) => { text(li.firstElementChild, r[0]); text(li.querySelector('span'), r[1]); text(li.querySelector('b'), r[2]); } });
  const id = call && titleOfCall(call), step = id ? titleStep(ctx, id) : null, press = $('.bc-title > button');
  prop($('.bc-title'), 'hidden', !step);
  if (step) {
    markup($('.bc-title > i'), titleBadgeHtml(ctx.glyphs, id)); text($('.bc-title > b'), step.words);
    cls(press, 'is-primary', step.act === 'claim'); prop(press, 'hidden', !step.act); prop($('.bc-title > em'), 'hidden', !!step.act); prop(press, 'disabled', PRESS.pending);
    text(press, t(step.act === 'wear' ? 'bossfight.vic_wear' : 'bossfight.vic_claim'));
  }
  cls($('.bc-next'), 'is-primary', !(step && step.act === 'claim'));   // one lit press at a time: the title first
  prop($('.bc-on'), 'hidden', up.last || rare);
  prop($('.bc-next'), 'hidden', !up.over || summaryDone(ctx.character, up.run.id));   // the one way on: a new player's first boss left them with no lit press (Tyler 2026-12-30)
  /* what is left of its time on screen, on a hunt that goes on */
  prop($('.bc-time'), 'hidden', up.over || waitsFor(el)); cls(el, 'is-out', !up.over);
  $('.bc-time > i').style.width = Math.round((1 - gone) * 1000) / 10 + '%';
  text($('.hh-intent-msg'), PRESS.msg);
}

export function pressCard(ctx, up, e) {
  const b = e.target.closest('[data-bc]'), act = b && b.getAttribute('data-bc');
  if (act) e.stopPropagation();
  if (act === 'close') { PRESS.msg = ''; return true; }
  /* the player's own switch, also in Settings: no boss's card again (Tyler 2026-12-30) */
  if (act === 'off') { PRESS.msg = ''; setSwitch(heroesOf(ctx), BOSS_KILL_REPORTS, false, serverNowOf(ctx.character)); return true; }
  if (act === 'rare') { pressRare(ctx, up, e); return false; }
  if (act !== 'title' || PRESS.pending) return false;
  const id = titleOfCall(roomOfHunt(up.run.hunt)), step = titleStep(ctx, id);
  if (!step.act) return false;
  PRESS.pending = true; PRESS.msg = '';
  Promise.all(step.on.map(({ o, r }) => (step.act === 'claim' ? buyTitle(ctx.account, o, id, r.price) : wearTitle(ctx.account, o, id)))).then((all) => {
    const no = all.find((r) => !r.ok);
    PRESS.pending = false; PRESS.msg = no ? refusalText(no) : '';
  });
  return false;
}
