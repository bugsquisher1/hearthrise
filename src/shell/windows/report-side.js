// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-side.js — THE HUNT REPORT'S HEADER, ITS LEFT COLUMN AND ITS FOOT (?ui=iron; owner-approved report, 2026-12-22).
//
//   THE HEADER   Hunt Complete or Hunting Now, the ground, why it ended and at which Depth, and four figures: Duration, XP Gained, Net Profit
//                and Kills. The party's sums when every seat's card is this account's to read, else the hero on screen's own, with its name.
//                On a return, what it brought and what is next under them (./report-back.js).
//   THE COLUMN   Seals (one stack a rarity, the Rares opened or found), Deaths, Loot Kept with its Deposit and a cache's Open, Net Profit, Hunt Highlights; the
//                card's own details and Hunt History stand between and under them, the same nodes with the same presses.
//   THE FOOT     its facts and presses (./report-foot.js).
// Display and presses only: every number is a stored summary's or a section's (the server's), and one the server never sent leaves its row out.
//
//   dressReport(root, ctx) · patchSide(root, ctx, v) · lootKept(cards, order) · lootPick(st, kept, held)   (whose cards: ./report-cards.js)
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { ITEMS } from '../../data/items.js';
import { MONSTERS } from '../../data/monsters.js';
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { whole, gold, lengthWords } from '../../render/format.js';
import { leftEarly } from '../hunt-times.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { deathLogOf, gmOf } from '../../session/character-sections.js';
import { nameOf, bagOf } from '../../session/item-sections.js';
import { fateOf } from '../../session/item-fates.js';
import { groundsSeenOf, huntBestsOf, huntOf } from '../../session/hunt-sections.js';
import { worldBossOf } from '../../session/world-boss.js';
import { goldKeptOf } from '../../hunt-view/summary-model.js';
import { ranDry } from '../supply-dry.js';
import { itemName, itemIconHtml, monsterName, glyphSvg } from '../widgets/bits.js';
import { markSquare, patchView } from '../widgets/gear-marks.js';
import { dressFoot, patchFoot } from './report-foot.js';
import { deathsOf, depthOf, depthSaid, idsOf } from './report-cards.js';
import { cacheOpenHtml, cachesLeft, patchReportCache } from './report-cache.js';
import { cacheGroundOf } from '../../data/ground-caches.js';
import { isFirst } from '../iron-steps.js';
import { rarePlans, wearPress, whyOn, wornBy, itemSays } from './report-wear.js';
import { pieceName, rareTitle, standingWord } from '../piece-words.js';
import { sideName, spanWords as standingWords } from '../faction-words.js';
import { causeParts } from '../hunt-report.js';
import { HUNT_REPORT } from '../../data/hunt-report.js';
import { returnOf, awayLinesOf } from '../return-report.js';
import { awayNowOf } from '../away-recap.js';
import { spanWords } from '../after-hunt.js';
import { heroesOf } from '../away-party.js';
import { leadPlays } from '../go-ask.js';
import { placesOpened } from '../next-unlock.js';
import { runsOn } from '../party-end-lines.js';
import { trainFigures } from './report-ends.js';
import { kindOf } from './report-kind.js';
import { assignmentOf } from '../../session/party-sections.js';
import { lastLines } from './report-last.js';
import { backHtml, patchBack } from './report-back.js';
import { bossWon, wonOver } from './hunt-summary-lines.js';
import '../../data/text/late/early.js';
import '../../data/text/late/details.js';
import '../../data/text/late/boss.js';
import '../../data/text/late/farm.js';

const LOOT_SOCKETS = 12, SHELF = 6, FIRST_SEALS = 3;
/** Is what a Seal is still to be said: Seals wait, and the hero has opened three at most. Pure. */
export const sealsSaid = (waits, sec) => waits > 0 && !!sec && sec.pieces.length <= FIRST_SEALS;
const ON = Object.freeze({ train: 'hud.an_tab_training', climb: 'summary.party_climbing', descent: 'summary.party_descending' });   // one still on, where "Hunting Now" is not its name
const DONE = Object.freeze({ train: 'early.re_done_train', climb: 'early.re_done_climb', descent: 'early.re_done_descent' });   // a card that is no hunt (./report-ends.js)
const fin = Number.isFinite;
const signed = (v) => (v < 0 ? '−' : v > 0 ? '+' : '') + gold(Math.abs(v));   // nothing has no sign: "0 gp", never "−0 gp"
/* a piece's rarity as the kit's gem: Very Rare violet, a Signature red wax */
export const gemOf = (r) => ({ rare: 'rare', very_rare: 'epic', hearthforged: 'legendary', signature: 'unique' }[r] || 'rare');

/** The header, the column's own groups and the foot's facts, put in once beside the card's nodes (hunt-summary-iron.js columns moved those). */
export function dressReport(root, ctx) {
  if (root.querySelector('.rp-head')) return;
  const cols = root.querySelector('.rr-cols'), left = cols.querySelector('.rr-left'), make = (html) => element(ctx.doc, html);
  const head = make('<header class="rp-head"><div class="rp-place"><p class="rp-kick"></p></div><dl class="rp-figs"></dl>' + backHtml() + '</header>');
  const place = head.firstElementChild;
  for (const q of ['.hsum-head', '.hsum-reason']) place.appendChild(left.querySelector(q));
  /* the dot after the reason is the line's own text (tests/tally-window-pure.mjs TW-18), hidden with the reason (report.css) */
  place.querySelector('.hsum-reason').after(make('<p class="rp-depth"><span class="rp-dot" aria-hidden="true">\u00b7</span><span class="rp-depth-words"></span></p>'), make('<p class="rp-gone rp-fell-back" hidden></p>'), make('<p class="rp-gone rp-early" hidden></p>'));
  cols.before(head);
  const sec = (cls2, title, extra = '') => make('<section class="rp-grp ' + cls2 + '" hidden><h4 class="ik-sec"><span>' + title + '</span>' + extra + '</h4></section>');
  const seals = sec('rp-seals', t('summary.rp_seals'), '<button type="button" class="rr-auto" data-hs-act="rare-auto" hidden><i aria-hidden="true"></i><span>' + t('summary.rr_auto') + '</span></button>');
  seals.append(make('<ul class="rp-shelf"></ul>'), make('<div class="rp-rows"></div>'), make('<p class="rp-seals-what" hidden></p>'));
  const deaths = sec('rp-deaths', t('sheet.deaths'));
  deaths.append(make('<ul class="rp-falls"></ul>'), make('<div class="rp-rows rp-after"></div>'), left.querySelector('.hsum-why'));
  const loot = sec('rp-loot', t('summary.rp_loot'), '<b class="rp-tot"></b>');
  loot.append(make('<ul class="rp-shelf"></ul>'), make('<div class="rp-act"><span><b></b><small></small><small class="rp-held"></small></span><span class="rp-does">' + cacheOpenHtml() + '<button type="button" class="hh-tool" data-hs-act="rare-don" hidden>' + t('controls.equip') + '</button><button type="button" class="hh-tool" data-hs-act="rare-stow">' + t('controls.deposit') + '</button></span></div>'));
  loot.append(make('<div class="rp-rows rp-stored"></div>'), make('<div class="rp-more"><button type="button" class="hh-tool" data-hs-act="rare-don-all" hidden>' + t('details.equip_all') + '</button><button type="button" class="hh-tool rp-ups" hidden></button></div>'));
  const net = sec('rp-net', t('summary.ir_fig_gold'), '<b class="rp-tot"></b>');
  net.append(make('<div class="rp-rows"></div>'));
  const facts = sec('rp-facts', t('early.nx_stats'));
  facts.append(make('<div class="rp-rows"></div>'));
  const high = sec('rp-high', t('summary.rp_highlights'));
  high.append(make('<div class="rp-rows"></div>'));
  const others = sec('rp-others', t('early.wb_others'));
  others.append(make('<ul class="rp-rest"></ul>'));
  const boss = sec('rp-boss', t('widgets.the_boss'));
  boss.append(make('<div class="rp-rows"></div>'));
  left.append(boss, seals, deaths, loot, net, facts, high, others);
  dressFoot(root, make);
}

/** What a hunt came to for one hero: coins, the loot's value and the supplies (the server's `balance`), else what the purse kept. */
export function netOf(card) { const k = goldKeptOf(card); return fin(card.balance) ? card.balance : k ? k.net : fin(card.gold) ? card.gold : null; }

/** HUNT HIGHLIGHTS as [label, value, tone] rows: each hero's Personal Best this hunt set (the server's `hunt_bests.latest`; the hero is named where the
 *  party's differ), the creatures killed for the first time (a boss before the rest), each once and no more than the column holds, in one order whoever is on screen, and the standing earned. */
export function highlightsOf(cur, cards, heroes) {
  if (!cur) return [];
  const set = heroes.map((o) => [nameOf(o), (huntBestsOf(o) || {}).latest, cards.get(o.slot)]).filter(([, l, c]) => l && c && idsOf(c).includes(l.session));
  /* a party's heroes earn the same XP, so a best they all set is one line */
  const same = set.length > 0 && set.length === cards.size && set.every(([, l]) => l.xpH === set[0][1].xpH);
  const bests = (same ? set.slice(0, 1) : set).map(([name, l]) => [same ? t('hunts.f_best') : t('summary.rp_best_by', { name }), t('hunts.f_per_h', { n: whole(l.xpH), unit: 'XP' }), 'gold']);
  const firsts = [...new Set([...cards].sort(([a], [b]) => a - b).flatMap(([, c]) => c.first || []))].filter((m) => MONSTERS[m]).sort((a, b) => Number(!!MONSTERS[b].boss) - Number(!!MONSTERS[a].boss)).slice(0, FIRSTS).map((m) => [t('summary.rp_first'), MONSTERS[m].name, 'gold']);
  /* a hunting ground is open before its Levels, so it is new to try, never "Unlocked" nor the "Next" one, which is the advice's (back-in-town.js), and one these heroes hunted is no news (review 2026-12-28) */
  const seen = new Set(heroes.flatMap((o) => [...groundsSeenOf(o)]));
  const opened = placesOpened(cur.lvFrom, cur.lvTo).filter((p) => !p.hunt || !seen.has(p.hunt)).slice(0, 2).map((p) => [p.hunt ? t('early.nu_reached') : t('early.nu_opened'), p.name, 'gold']);
  const won = [...new Set([...cards.values()].flatMap((c) => c.loot || []).map(([it]) => it))].filter(isTrophy).map((it) => [t('item.type_trophy'), itemName(it), 'gold']);
  return [...won, ...opened, ...bests, ...firsts, ...retreatsOf(depthOf(cur, cards), cards.size > 1), ...ranDry(cards, heroes), ...(cur.standing || []).map(([side, ms]) => [t('summary.rp_standing', { side: sideName(side) }), '+' + standingWords(ms), 'gold'])];
}

/* THE BOSS'S FIGHT, ROW BY ROW: his attacks an interrupt stopped, of all he began (the engine's count, ../../core/hunt/report.js `countered`; no row where it kept none), the heroes
   lost, what the party took and the upgrades it found */
function wonRows(boss, list, heroes, cards, ups) {
  const own = new Set(MONSTERS[boss].spells || []), counts = list.map((c) => ((c.report && c.report.depth && c.report.depth.attacks) || []).filter((a) => own.has(a[0]))).find((a) => a.length) || [];
  const stopped = counts.reduce((n, a) => n + a[2], 0), all = counts.reduce((n, a) => n + a[1] + a[2], 0), lost = heroes.reduce((n, o) => n + deathsOf(o, cards.get(o.slot)).length, 0);   // no Damage Taken: the report counts the whole hunt's, and it stood here as the boss's (a fresh player, 2026-12-31)
  return [all > 0 ? [t('boss.won_stopped'), whole(stopped) + ' / ' + whole(all), stopped > 0 ? 'gold' : ''] : null, [t('boss.won_lost'), whole(lost), lost > 0 ? 'loss' : 'gold'],
    ups > 0 ? [t('boss.won_upgrades'), whole(ups), 'gold'] : null].filter(Boolean);
}

/* THE RETREATS on the Danger scale (final walkthrough 2026-12-22: the report never said the party fell back): how many, the last one in the row's
   hover (hunt-report.js causeParts). None off the scale or with none. */
function retreatsOf(d, party) {
  if (!d || !(d.n > 0)) return [];
  return [[t('hud.ir_retreats'), whole(d.n) + (d.n >= HUNT_REPORT.fallsMax ? '+' : ''), '', causeParts(d, party).slice(-1).join('')]];
}
const FIRSTS = 4;

/* a sum only when every card says its part */
const sumOf = (list, read) => { const v = list.map(read); return v.length && v.every(fin) ? v.reduce((a, b) => a + b, 0) : null; };

/** The hunt's loot over its cards, one row an item: a trophy first (review 2026-12-31: the Rat King's Crown, 1 in 676, was the 25th tile of 26 and named nowhere), then
    `order` the card's own (best first), then what only a mate's card has.
    `sent`: how many of it a full bag sent to Storage (the server's tally `stored`).
    `told`: a running hunt's own counts (./report-live.js), which replace the cards'. */
export function lootKept(cards, order = [], told = null) {
  /** @type {Map<string, {it: string, n: number, use: string[], slots: any[], to?: any, sent?: number}>} */
  const byItem = new Map(order.map((l) => [l.it, { it: l.it, n: 0, use: [], slots: [] }]));
  for (const [slot, card] of cards) for (const [it, n] of card.loot || []) {
    const row = byItem.get(it) || { it, n: 0, use: [], slots: [] };
    row.n += n; row.slots.push(slot); byItem.set(it, row);
  }
  for (const card of cards.values()) for (const [it, n] of card.stored || []) { const row = byItem.get(it); if (row) row.sent = (row.sent || 0) + n; }
  for (const l of told || []) { const row = byItem.get(l.item) || { it: l.item, n: 0, use: [], slots: [] }; row.n = l.count; byItem.set(l.item, row); }
  for (const l of order) { const row = byItem.get(l.it), w = l.what || (l.by ? '' : l.use); if (w && !row.use.includes(w)) row.use.push(w); if (row && l.to) row.to = l.to; }
  return [...byItem.values()].filter((r) => r.n > 0).sort((a, b) => Number(isTrophy(b.it)) - Number(isTrophy(a.it)));
}
export const isTrophy = (id) => (ITEMS[id] || {}).type === 'trophy';

/* the mark on the square of an item no hero carries any more */
const FATE = Object.freeze({ worn: 'uiCheck', sold: 'uiCoinStack', stored: 'uiChest', given: 'uiGift', listed: 'uiClock' });

/* a find's name or use of more letters than these takes two lines beside its press ("Trade-off for Jory: +1 Medium armor") */
/* a piece that goes on takes its press with it and View Upgrades slides into its place: it takes no press for this long, so a double click opens nothing (played with a Staff, 2026-12-31) */
export const STEADY_MS = 1800;
const NAME_CHARS = 26, USE_CHARS = 30, NAME_ON_PRESS = 10;

/** LOOT KEPT'S PICK: the player's while the hunt kept it, else the first find a hero still has (`held`), else the first. Writes and returns st.loot;
    st.lootLed says it was picked for the player, so it starts over with the report (./report-stage.js stagePick). Pure but for `st`. */
export function lootPick(st, kept, held) {
  if (!kept.some((r) => r.it === st.loot)) st.loot = st.lootLed = (kept.find(held) || kept[0] || { it: null }).it;
  return st.loot;
}

const factRow = (host, doc, list) => rows(host, list.filter(Boolean).map(([label, value, tone = '', title = ''], i) => ({ i, label, value, tone, title })), { key: (f) => String(f.i),
  build: () => element(doc, IK.row('', '')),
  patch: (el, f) => { text(el.firstElementChild, f.label); const b = el.lastElementChild; text(b, f.value); cls(b, 'is-loss', f.tone === 'loss'); cls(b, 'is-gold', f.tone === 'gold'); attr(el, 'title', f.title || null); } });

/* the figures, the Levels gained first when there are any: [key, label, value, line under it, hover]. They always tell the whole hunt: every own hero's card in it, summed, whichever hero is
   on screen and whoever fell on the way (review 2026-12-23 H16: the same labels were the party's in one report and one hero's in the next); the hourly XP says so,
   for every other place gives one hero's (Fable review 2026-12-23 A3: 830,664 XP/h over a Personal Best of 207,666). `list`: a running hunt's own sums (./report-live.js),
   else the cards; the Levels gained are always the cards'. */
export function figures(cards, lost, list = cards) {
  const ms = Math.max(...list.map((c) => (fin(c.ms) ? c.ms : 0))), kills = Math.max(...list.map((c) => c.kills || 0));
  const sum = (read) => sumOf(list, read), many = cards.length > 1, has = (c) => fin(c.xpH) && c.xpH > 0, rated = list.some(has);
  /* the hourly figures stand once a hero is rated. One whose own part was too short for a rate (it rejoined just before the end) adds what that part came to, over the hunt's length
     (review 2026-12-23 H176: 34m and 12,749 XP with no XP/h at all) */
  const hourly = (h, part) => (rated ? sum((c) => (has(c) ? h(c) : fin(part(c)) ? Math.round(part(c) * 3600000 / ms) : null)) : null);
  const ups = sumOf(cards, (c) => (Number.isInteger(c.lvFrom) && Number.isInteger(c.lvTo) ? c.lvTo - c.lvFrom : null));
  /* the rate is of the number over it, a death's loss taken off both (review 2026-12-23 H160: "Net XP Gained −730,069" over "406,673 XP/h") */
  const xp = sum((c) => c.xp), gained = hourly((c) => c.xpH, (c) => c.xp), xpH = gained && lost > 0 ? Math.round(gained * (xp - lost) / xp) : gained, net = sum(netOf), netH = hourly((c) => c.balanceH, netOf);
  const coins = sum((c) => (goldKeptOf(c) || { coins: null }).coins), spent = sum((c) => (goldKeptOf(c) || { spent: null }).spent), loot = sum((c) => c.lootValue);
  return { coins, spent, loot, net, figs: [
    /* what a night is remembered by leads, large and gold: it stood in small gray under the Duration (review 2026-12-31) */
    ups > 0 ? ['levels', t('early.re_levels'), '+' + whole(ups), ''] : null,
    ms > 0 ? ['ms', t('panes.for_how_long'), lengthWords(ms), ''] : null,
    xp !== null ? ['xp', t(lost > 0 ? 'early.wb_net_xp' : 'summary.ir_fig_xp'), whole(xp - lost), xpH ? t(many ? 'summary.rp_party_xp_h' : 'summary.ir_xp_h', { amount: whole(xpH) }) : ''] : null,
    net !== null ? ['net', t('summary.ir_fig_gold'), gold(net), fin(netH) ? t('summary.rp_gold_h', { gold: gold(netH) }) : ''] : null,
    /* a party's kills are every hero's: the count of the one there longest, never the sum */
    kills > 0 ? ['kills', t('summary.fig_kills'), whole(kills), rated && ms > 0 ? t('summary.rp_kills_h', { amount: whole(Math.round(kills * 3600000 / ms)) }) : ''] : null,
  ].filter(Boolean) };
}

const HELD = new WeakMap();
/** THE HUNT JUST LEFT KEEPS THE FIGURES IT SHOWED (play reviews 2026-12-29: Leave Hunt turned XP, Net Profit and Kills to dashes for a second or more): `sums` of a running hunt
    are kept on `at`, and stand until its party is home and the final ones are in. Null for another hunt. Pure but for `at`. */
export const heldSums = (at, cur, sums, coming) => {
  if (cur && cur.live) HELD.set(at, { id: cur.id, sums });
  const had = HELD.get(at);
  return coming && had && cur && had.id === cur.id ? had.sums : null;
};
/** `figures`'s answer for a hunt whose figures were not on screen before, while a hero of the party is still on its way home: how long it was stands, and every sum is a dash until that hero's part is in. */
export const uncounted = (sums) => Object.assign(sums, { net: null, loot: null, figs: sums.figs.map(([k, name, v]) => [k, name, k === 'ms' ? v : '\u2014', '']) });

/** THE LEFT COLUMN ENDS WHERE THE REPORT'S FOOT BEGINS: on a low screen the report rolls as a whole, and the presses of the item picked in Loot Kept lay under the
 *  foot (2026-12-27, 33). It takes what is seen of the two columns, and stands while the stage beside it rolls (report.css --rr-seen). */
export function seenColumn(root) {
  const cols = root.querySelector('.rr-cols'), box = cols && cols.closest('.hs-win-body'), view = root.ownerDocument.defaultView;
  const left = cols && cols.querySelector('.rr-left');
  if (left) moreBelow(left);
  if (!box || SEEN.has(cols) || !view || typeof view.ResizeObserver !== 'function') return;
  SEEN.add(cols);
  const fit = () => { const px = seenPx(cols.offsetHeight, box.scrollHeight - box.clientHeight); if (cols.style.getPropertyValue('--rr-seen') !== px) cols.style.setProperty('--rr-seen', px); };
  if (left) left.addEventListener('scroll', () => moreBelow(left), { passive: true });
  const eye = new view.ResizeObserver(() => { fit(); if (left) moreBelow(left); });
  eye.observe(cols); eye.observe(box); if (left) eye.observe(left);
}
/* rows left under its end fade out, so half a row reads as more to come and not as a fault (played 2026-12-31) */
const moreBelow = (left) => cls(left, 'is-more', left.scrollHeight - left.scrollTop - left.clientHeight > 4);
const SEEN = new WeakSet(), SEEN_LEAST_PX = 200;
/** The column's height for columns `full` px tall in a report `over` px taller than its window. Pure. */
export const seenPx = (full, over) => (over > 0 && full > SEEN_LEAST_PX ? Math.max(SEEN_LEAST_PX, full - over) + 'px' : '100%');

/**
 * Paint the three parts. `cur` the card told (null: only Rares wait), `cards` cardsOf, `heroes` the stage's, `kept` Loot Kept's rows (lootKept), `told` a running hunt's own sums (./report-live.js), `coming` a hero of the party still on its way home, so nothing is summed yet, `side` whose pick is ringed (./report-find.js),
 * `newest` whether it is the last hunt, `first` the only one, `way` whether the way on stands on the stage, `town`, `sc` and `risk` the foot's (./report-foot.js), `recruiting` whether the recruits stand on the stage, `st` the stage's state, `stacks` [{ r, n, now }] what waits (`now`: from this
 * hunt), `found` the Rares this hunt found, opened or not, `finds` the opened Rares on the shelf, `sealed` whether the seal is picked,
 * `folded` whether the Seals stand on one line (./report-stage.js stagePick), `sec` the pieces section.
 */
export function patchSide(root, ctx, { cur, cards, heroes, account = heroes, kept, told, coming = false, side, newest, first, end = null, way, step = null, town, sc, risk, recruiting, st, stacks, found = 0, finds, sealed, folded = false, sec }) {
  const doc = ctx.doc, cs = ctx.character, q = (s) => root.querySelector(s), left = q('.rr-left');
  seenColumn(root);
  /* ── the header ── */
  const list = cur ? [...cards.values()] : [], lost = heroes.reduce((n, o) => n + (list.includes(cards.get(o.slot)) ? deathsOf(o, cards.get(o.slot)).reduce((m, x) => m + (x.xp || 0), 0) : 0), 0), read = cur ? figures(list, lost, told.list) : null, held = heldSums(root, cur, read, coming), sums = held || read, blank = coming && !held;
  if (blank) uncounted(sums);
  /* a return this report tells (../return-report.js): Welcome Back and how long the player was away over the ground */
  const ret = newest ? returnOf(ctx) : null;
  /* a run another hero of the party still fights on (awkward moments B11: "Descent Complete" and Descend Again over a hero in the Catacombs) */
  const goesOn = newest && !!end && end.kind !== 'train' && !cur.live && runsOn(cs);
  cls(root, 'is-run-on', goesOn);
  prop(q('.rp-head'), 'hidden', !cur && root.classList.contains('is-bare'));
  prop(q('.rp-kick'), 'hidden', !cur);
  text(q('.rp-kick'), !cur ? '' : ret ? (ret.ms > 0 ? t('early.wb_kick', { time: spanWords(ret.ms) }) : t('early.wb_plain')) : t(cur.live ? ON[kindOf(cur)] || 'summary.live_row' : goesOn ? 'early.re_out' : end ? DONE[end.kind] : first ? 'early.nx_first' : 'summary.rp_done'));
  cls(q('.rp-kick'), 'is-live', !!cur && (!!cur.live || !!ret));
  const deep = depthSaid(depthOf(cur, cards), !!cur && !!cur.live);
  const whose = cur && heroes.length > 1 && list.length === 1 ? nameOf(cs) : '';
  text(q('.rp-depth-words'), [ret && cur.live && !(deep.now + deep.deep && whose) ? t(ON[kindOf(cur)] || 'early.wb_still') : '', deep.now ? t('summary.rp_depth', { depth: deep.now }) : '', deep.deep ? t('early.rd_deepest') + ' ' + deep.deep : '', whose].filter(Boolean).join('  ·  '));
  /* why it fell back, in the header: the row in Hunt Highlights lay under the fold at 1440x900 (reviewed 2026-12-30) */
  const fellBack = q('.rp-fell-back'), dep = cur ? depthOf(cur, cards) : null, cause = dep && dep.n > 0 ? causeParts(dep, cards.size > 1).slice(-1).join('') : '';
  text(fellBack, cause); prop(fellBack, 'hidden', !cause);
  const early = leftEarly(cur, list);
  text(q('.rp-early'), early); prop(q('.rp-early'), 'hidden', !early);
  rows(q('.rp-figs'), end && end.kind === 'train' ? trainFigures(cur) : sums ? sums.figs : [], { key: (f) => f[0], build: (f) => element(doc, '<div data-k="' + f[0] + '"><dt></dt><dd></dd><dd class="rp-sub"></dd></div>'),
    patch: (el, f) => { text(el.children[0], f[1]); text(el.children[1], f[2]); text(el.children[2], f[3]); } });
  cls(q('.rp-figs'), 'is-five', q('.rp-figs').childElementCount > 4);
  patchBack(q('.rp-back'), ctx, { ret, cur, cards, heroes, first, way });
  cls(root, 'is-told', !!cur);
  /* ── the world boss's Event Points this hunt earned the account, so far or in all; else a boss's fight: what it came to, what it cost and what answers it, each a row (today's card says them as loose lines) ── */
  const fight = cur && !cur.live ? [...(cur.series || '').split('. '), ...(cur.loss || '').split('\n')].map((x) => x.replace(/\.$/, '')).filter(Boolean).map((x) => { const at = x.indexOf(': '); return at > 0 ? [x.slice(0, at), x.slice(at + 2)] : [x, '']; }) : [], boss = left.querySelector('.rp-boss'), event = !!cur && cur.points !== null && cur.points !== undefined;
  /* ...and that a reward waits, which only his panel in Hunts said (played 2026-12-23) */
  if (event) fight.unshift([t('boss.points'), (cur.points > 0 ? '+' : '') + whole(cur.points), 'gold'], ...((worldBossOf(cs) || {}).due > 0 ? [[t('boss.rewards'), t('boss.ready'), 'gold']] : []));
  /* ── Seals ── */
  const seals = left.querySelector('.rp-seals'), any = stacks.length + finds.length + st.hold.size > 0, can = !!sec && typeof sec.autoOpen === 'boolean';
  cls(seals, 'is-folded', folded);
  prop(seals, 'hidden', !any && !st.shelf && (folded || !found));   // no empty Seal section (owner's early game report; H03); it keeps its room while the last Seals open
  /* everything found has its place: the count stays, without a row of empty squares, but a row that empties while it is looked at keeps its room, so
     nothing below moves under the pointer */
  st.shelf = st.shelf || any;
  prop(seals.querySelector('.rp-shelf'), 'hidden', !st.shelf);
  const auto = seals.querySelector('.rr-auto');
  prop(auto, 'hidden', !can); prop(auto, 'disabled', st.pending);
  attr(auto, 'aria-pressed', can && sec.autoOpen ? 'true' : 'false'); attr(auto, 'title', t('summary.rr_auto_tip'));
  const slots = [...stacks.map((s) => ({ k: 's:' + s.r, s })), ...finds.map((p) => ({ k: p.id, p }))];
  while (slots.length < SHELF) slots.push({ k: 'e' + slots.length });
  rows(seals.querySelector('.rp-shelf'), slots, { key: (x) => x.k,
    build: (x) => element(doc, '<li>' + (x.s ? '<button type="button" class="ik-sock rr-kind" data-hs-act="rare-square" data-r="' + x.s.r + '"><i class="rr-wax" data-r="' + gemOf(x.s.r) + '"></i><span class="ik-q"></span></button>'
      : x.p ? '<button type="button" class="ik-sock r-' + gemOf(x.p.rarity) + '" data-hs-act="rare-show" data-piece="' + x.p.id + '">' + itemIconHtml(ctx.glyphs, x.p) + '</button>' : IK.sock()) + '</li>'),
    patch: (li, x) => {
      const b = li.firstElementChild;
      if (!x.s && !x.p) return;
      const on = side === 'seal' && (x.s ? sealed && st.kind === x.s.r : !sealed && st.pick === x.p.id), name = x.s ? sealWords(x.s) : (rareTitle(x.p) ? rareTitle(x.p) + ', ' : '') + pieceName(x.p);
      cls(b, 'is-sel', on); attr(b, 'aria-pressed', on ? 'true' : 'false'); attr(b, 'aria-label', name);
      attr(b, 'title', x.s ? name + '\n' + t('summary.rr_rule') : name + (x.p.stored ? '\n' + t('work.ir_stored') : ''));
      if (x.s) text(b.querySelector('.ik-q'), x.s.n > 1 ? whole(x.s.n) : '');
      else cls(b, 'is-dep', x.p.stored);
    } });
  const waits = stacks.reduce((n, s) => n + s.n, 0), now = stacks.reduce((n, s) => n + s.now, 0);
  factRow(seals.querySelector('.rp-rows'), doc, cur && (waits || found) ? [found || !end ? [t('summary.rp_found_now'), whole(found)] : null, waits > now ? [t('summary.rp_found_before'), whole(waits - now)] : null] : []);
  /* what a Seal is, until the first few have been opened (blind newcomers, 2026-12-25: three of three pressed Open All without knowing) */
  const what = seals.querySelector('.rp-seals-what');
  prop(what, 'hidden', gmOf(cs) || (!sealsSaid(waits, sec) && what.hidden));   // once said it keeps its room while the report is open: Loot Kept never jumps as Open All opens them
  text(what, t(waits ? 'summary.rp_seals_what' : 'summary.rp_seals_none'));   // none left: nothing to open (a fresh player, 2026-12-31)
  /* ── Deaths ── */
  const falls = heroes.flatMap((o) => deathsOf(o, cards.get(o.slot)).map((x, i) => Object.assign({ k: o.slot + ':' + i, name: nameOf(o) }, x))), deaths = left.querySelector('.rp-deaths');
  prop(deaths, 'hidden', !falls.length);
  rows(deaths.querySelector('.rp-falls'), falls, { key: (x) => x.k, build: () => element(doc, '<li><p><i aria-hidden="true"></i><span></span></p><div class="rp-rows"></div></li>'),
    patch: (li, x) => {
      const by = x.monster && MONSTERS[x.monster] ? MONSTERS[x.monster].name : '';
      text(li.querySelector('p span'), by ? t('summary.rp_slain', { name: x.name, monster: by }) : t('summary.rp_died', { name: x.name }));
      factRow(li.querySelector('.rp-rows'), doc, [[t('summary.rp_xp_lost'), (x.xp ? '−' : '') + whole(x.xp) + ' XP', x.xp ? 'loss' : ''], [t('hunts.f_blessing'), x.blessings ? t('summary.rp_blessing_used', { xp: whole(x.saved) }) : t('hunts.f_none')], x.back ? [t('summary.rp_returned'), t('summary.rp_returned_after', { time: lengthWords(x.back) })] : null]);
    } });
  /* the running hunt's Depth Limit after a death: the server's playing hunt */
  const plays = cur && cur.live && falls.length ? leadPlays(ctx.account, cs.slot, cur.hunt) : null;
  factRow(deaths.querySelector('.rp-after'), doc, plays && Number.isInteger(plays.limit) ? [[t('depth.limit'), String(plays.limit)]] : []);
  /* ── the heroes this hunt does not name ── */
  const others = left.querySelector('.rp-others'), rest = ret ? othersOf(ctx, [...cards.keys()]) : [];
  prop(others, 'hidden', !rest.length);
  rows(others.querySelector('.rp-rest'), rest, { key: (h) => String(h.slot), build: () => element(doc, '<li><b></b><span></span></li>'), patch: (li, h) => { text(li.firstElementChild, h.name); text(li.lastElementChild, h.said); } });
  /* ── Loot Kept ── */
  const sec2 = left.querySelector('.rp-loot'), here = newest && !!cur;
  const holds = (r) => [...r.slots, ...(st.given.get(r.it) || [])].map((s) => account.find((o) => o.slot === s)).filter((o) => o && (bagOf(o) || []).some((b) => b.id === r.it));
  const holderOf = (r) => { const l = here && r.to ? holds(r).map((o) => nameOf(o) || '') : []; return l.length && !l.includes(r.to) ? t('summary.rp_held', { name: l.join(', ') }) : ''; };
  /* NO HERO CARRIES IT: the hunt's record keeps the find and says what became of it, { how, words }, or null. A running hunt's can still be on its way to
     a bag, so there only what is known of it is said. */
  /* over the whole account: the hero it went to need not have been in this hunt (played 2026-12-25: loot of a hero alone, given to a recruit) */
  const wentTo = (r) => {
    if (!here || holds(r).length) return null;
    const f = fateOf(account, r.it), given = !!f && f.how === 'given', on = f && !given ? null : wornBy(account, r.it), to = given ? account.find((o) => o.slot === f.to) : null;
    if (on) return { how: 'worn', words: [t('summary.rr_worn'), account.length > 1 ? nameOf(on) : ''].filter(Boolean).join(' · ') };
    if (to) return { how: 'given', words: t('bag.iv_given_to', { name: nameOf(to) || '' }) };
    if (f && f.how === 'sold') return { how: 'sold', words: t('summary.sold_plain') };
    if (f && f.how === 'listed') return { how: 'listed', words: t('summary.rp_listed') };
    if (r.sent || (f && f.how === 'stored')) return { how: 'stored', words: t('farm.harvested_stored') };
    if (cur.live) return null;
    const by = account.find((o) => (bagOf(o) || []).some((b) => b.id === r.it));   // a reload forgets it was given
    return { how: '', words: by ? t('summary.rp_held', { name: nameOf(by) || '' }) : t('summary.rp_gone') };
  };
  /* a cache opened is one fewer (H84); an older hunt's with none left keeps the count it found */
  const count = (r) => (cur.live ? r.n : cachesLeft(r, holds(r)) || (here ? 0 : r.n));
  prop(sec2, 'hidden', !kept.length);
  attr(sec2, 'data-first', st.looked ? null : '1');
  /* (every hero of the account: the columns beside it change with the pick, and Equip All must not) */
  st.plans = () => (here && !cur.live ? kept.map((r) => wearPress(holds(r), account, r.it, r.to)).filter(Boolean) : []);
  st.rares = here && !cur.live ? rarePlans(ctx, finds.map((p) => p.id)) : [];
  const plans = new Map(st.plans().map((p) => [p.item, p]));
  /* A BOSS BEATEN FOR THE FIRST TIME (Tyler 2026-12-25: "the boss victory needs a bigger payoff"): what the party did to him, each number the server's own */
  const beat = !fight.length && list.map(bossWon).find(Boolean), named = !!beat && list.some(wonOver);
  /* (an upgrade put on is still one he gave) */
  if (beat && (!st.won || st.won.id !== cur.id)) st.won = { id: cur.id, ups: 0 };
  if (beat) fight.push(...wonRows(beat, list, heroes, cards, st.won.ups = Math.max(st.won.ups, plans.size)));
  cls(boss, 'is-won', !!beat);
  text(boss.querySelector('.ik-sec span'), beat ? (named ? t('boss.won_fight') : t('boss.won', { boss: MONSTERS[beat].name })) : t(event ? 'boss.heading' : 'widgets.the_boss'));
  prop(boss, 'hidden', !fight.length);
  factRow(boss.querySelector('.rp-rows'), doc, fight);
  /* a new player's first find waits for its press, so the press is what shows the upgrade (Tyler 2026-12-25) */
  if (plans.size && !st.loot && !st.looked && isFirst(ctx.character)) st.loot = null;
  else lootPick(st, kept, (r) => here && holds(r).length > 0);
  const cells = [...kept.map((r) => Object.assign({ k: r.it }, r))];
  while (cells.length < (first ? SHELF : LOOT_SOCKETS) || cells.length % SHELF) cells.push({ k: 'e' + cells.length, it: '', n: 0, use: [], slots: [] });
  rows(sec2.querySelector('.rp-shelf'), cells, { key: (r) => r.k,
    build: (r) => element(doc, '<li>' + (r.it ? '<button type="button" class="ik-sock" data-hs-act="rare-loot" data-it="' + r.it + '">' + itemIconHtml(ctx.glyphs, r.it) + '<span class="rp-went"></span><span class="ik-q"></span></button>' : IK.sock()) + '</li>'),
    patch: (li, r) => {
      if (!r.it) return;
      const b = li.firstElementChild, on = side === 'loot' && r.it === st.loot, gone = wentTo(r), n = r.sent ? r.n : count(r);
      cls(b, 'is-sel', on); cls(b, 'is-dep', !!gone); attr(b, 'data-up', plans.has(r.it) ? '1' : null); attr(b, 'aria-pressed', on ? 'true' : 'false'); attr(b, 'aria-label', itemName(r.it));
      attr(b, 'title', [itemName(r.it) + (n > 1 ? ' ×' + whole(n) : ''), ...(gone ? [gone.words] : plans.has(r.it) ? [t('summary.for_upgrade', { name: nameOf(plans.get(r.it).hero) || '' })] : [...r.use, holderOf(r)])].filter(Boolean).join('\n'));
      if (attr(b, 'data-went', (gone && gone.how) || null)) b.querySelector('.rp-went').innerHTML = gone && gone.how ? glyphSvg(ctx.glyphs, FATE[gone.how]) : '';
      text(b.querySelector('.ik-q'), n > 1 ? whole(n) : '');
      const has = here && holds(r)[0] || null, to = plans.get(r.it);
      if (!town || !town.waits) markSquare(b, ctx, has, { id: r.it, eq: !!gone }, to && !gone ? { use: to.hero === has ? 'up' : 'who', hero: to.hero } : null);   // a piece that went is no upgrade here, nor spare
    } });
  text(sec2.querySelector('.rp-tot'), sums && sums.loot > 0 ? gold(sums.loot) : ''); cls(sec2, 'is-cached', kept.some((r) => !!cacheGroundOf(r.it))); cls(sec2, 'is-long', kept.some((r) => itemName(r.it).length > NAME_CHARS || (r.use[0] || '').length > USE_CHARS));
  const pick = kept.find((r) => r.it === st.loot), act = sec2.querySelector('.rp-act'), stow = act.querySelector('[data-hs-act="rare-stow"]'), own = pick ? holds(pick) : [], mine = here ? own : [], many = pick ? (pick.sent ? pick.n : count(pick)) : 0, sent = kept.filter((r) => r.sent);
  /* a cache opens as it does in the Inventory, from an older hunt's report too (./report-cache.js) */
  const gone = pick ? wentTo(pick) : null;
  const box = patchReportCache(sec2, ctx, { st, pick: gone ? null : pick, own, heroes, live: !!(cur && cur.live), newest: here });
  cls(act, 'is-away', side !== 'loot');   // the sheet is on a Rare: its own presses stand under it
  text(act.querySelector('b'), pick ? itemName(pick.it) + (many > 1 ? ' ×' + whole(many) : '') : '');
  /* an upgrade goes on from here, for the hero who holds it, or into the bag of the hero it is for; Deposit is for the rest (T103) */
  const on = pick && !box ? plans.get(pick.it) || null : null;
  /* (the press names the hero, so the line says why it is theirs: never the name's upgrade a second time) */
  const why = on ? whyOn(on, account) : '';
  st.wear = on;
  text(act.querySelector('small'), !pick ? '' : box || (gone ? gone.words : cur.live ? t('summary.rp_in_town') : on ? why || t('summary.for_upgrade', { name: nameOf(on.hero) }) : pick.use[0] || (here ? itemSays(heroes, pick.it) : '')));
  attr(act.querySelector('small'), 'title', pick && !gone && pick.use.join('\n') || null);
  /* a piece for one hero in another's bag, and no press for it: who has it (hunting review H135: "Upgrade for Jory" over a lone Deposit) */
  text(act.querySelector('.rp-held'), pick && !box && !cur.live && !on ? holderOf(pick) : '');
  cls(sec2, 'is-held', !cur || cur.live ? false : kept.some((r) => (plans.has(r.it) ? !!whyOn(plans.get(r.it), account) : !!holderOf(r))));
  cls(sec2, 'is-tall', kept.some((r) => plans.has(r.it) && (nameOf(plans.get(r.it).hero) || '').length > NAME_ON_PRESS));
  prop(act.querySelector('[data-hs-act="rare-don"]'), 'hidden', !on); prop(act.querySelector('[data-hs-act="rare-don"]'), 'disabled', st.pending || sc.pending);
  if (on) text(act.querySelector('[data-hs-act="rare-don"]'), account.length > 1 ? t('summary.don_on', { name: nameOf(on.hero) || '' }) : t('controls.equip'));
  const all = sec2.querySelector('[data-hs-act="rare-don-all"]');
  /* all put on: the button keeps its place and says so. Gone, View Upgrades slid under the pointer and a second click opened All Heroes over the whole screen (played with a Bow, 2026-12-31) */
  const worn = !plans.size && !!cur && st.wornIn === cur.id;
  prop(all, 'hidden', !worn && plans.size + (plans.size ? st.rares.length : 0) < 2); prop(all, 'disabled', worn || st.pending || sc.pending); cls(all, 'is-worn', worn);
  text(all, t(worn ? 'summary.rr_worn' : 'details.equip_all'));
  patchView(sec2.querySelector('.rp-ups'), ctx, here && !!cur && !cur.live && !(town && town.waits));
  prop(sec2.querySelector('.rp-ups'), 'disabled', st.pending || sc.pending || Date.now() - (st.wornAt || 0) < STEADY_MS);
  prop(stow, 'hidden', !here || !pick || !!on || !!gone); prop(stow, 'disabled', st.pending || sc.pending || !!(cur && cur.live));
  st.stow = mine;
  factRow(sec2.querySelector('.rp-stored'), doc, sent.length ? [[t('farm.harvested_stored'), whole(sent.reduce((n, r) => n + r.sent, 0)), '', sent.map((r) => itemName(r.it) + ' ×' + whole(r.sent)).join('\n')]] : []);
  /* ── Net Profit and what else is worth a line ── */
  const net = left.querySelector('.rp-net'), high = left.querySelector('.rp-high');
  prop(net, 'hidden', !sums || sums.coins === null || (!!end && end.kind === 'train'));
  text(net.querySelector('.rp-tot'), blank ? '\u2014' : sums && sums.net !== null ? gold(sums.net) : '');
  factRow(net.querySelector('.rp-rows'), doc, !blank && sums && sums.coins !== null ? [[t('ironhud.gold'), signed(sums.coins)], fin(sums.loot) ? [t('ironhud.loot'), signed(sums.loot)] : null, [t('ironhud.cost'), signed(-sums.spent)]] : []);
  /* (the boss the report is headed by is no second line) */
  const lines = [...(end ? [] : lastLines(ctx, cur ? heroes.filter((o) => cards.has(o.slot)).map((o) => ({ cs: o, card: cards.get(o.slot) })) : [], () => ctx.refresh('hunt-summary'))), ...highlightsOf(cur && (cards.get(cs.slot) || cur), cards, heroes)].filter(([, name]) => !beat || name !== MONSTERS[beat].name);
  prop(high, 'hidden', !lines.length);
  factRow(high.querySelector('.rp-rows'), doc, lines);
  /* ── while the recruits stand where the hero's results were, the figures those said (H165: a healer's Healing Done too) ── */
  const facts = left.querySelector('.rp-facts'), two = recruiting && cur ? [['ironhud.dealt', cur.dealt], ['ironhud.healed', cur.healed || null], ['ironhud.taken', cur.taken]].filter(([, n]) => Number.isInteger(n)) : [];
  prop(facts, 'hidden', !two.length);
  factRow(facts.querySelector('.rp-rows'), doc, two.map(([k, n]) => [t(k), whole(n)]));
  patchFoot(root, ctx, { cur, newest, first, end, way, lead: step, ret, town, sc, risk, heroes, cards });
}

/* THE HEROES THE HUNT DOES NOT NAME, from their own away lines (Welcome Back): [{ slot, name, said }] */
export function othersOf(ctx, slots) {
  const list = awayLinesOf(ctx).filter((a) => !slots.includes(a.slot)), hero = (a) => ctx.peers().find((p) => p.slot === a.slot) || null;
  /* a hero that fell and stands in town: who killed it, the server's death row */
  const slain = (a) => { const o = hero(a), h = o && huntOf(o), row = h && h.ended && h.endReason === 'died' ? (deathLogOf(o) || []).find((r) => r.session === h.sessionId) : null; return row && row.monster ? t('early.wb_slain', { monster: monsterName(row.monster) }) : ''; };
  const fell = new Map(list.map((a) => [a.slot, a.work ? '' : slain(a)]));
  const told = heroesOf(list, (a) => { const o = hero(a); return o && !a.work ? awayNowOf(o, a) : null; }, hero).map((h) => ({ slot: h.slot, name: h.name, said: [fell.get(h.slot) || h.said, h.nums].filter(Boolean).map((x, i, l) => (i < l.length - 1 && /[^.!?…]$/.test(x) ? x + '.' : x)).join(' ') }));   // a time left ends in no period of its own
  /* one that stood in town all the while has no line, and was never named (2026-12-29: the player's first hero, left behind after cooking) */
  const idle = ctx.peers().filter((o) => o && !slots.includes(o.slot) && !told.some((h) => h.slot === o.slot) && assignmentOf(o).kind === 'idle');
  return told.concat(idle.map((o) => ({ slot: o.slot, name: nameOf(o) || '', said: t('link.idle') }))).sort((a, b) => a.slot - b.slot);
}

/** A stack's name: "Rare Seal", "Very Rare Seal ×2". */
export const sealWords = (s) => t('summary.rp_seal', { count: s.n, n: whole(s.n), rarity: standingWord({ rarity: s.r }) });
