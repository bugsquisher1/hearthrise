// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-side.js — THE HUNT REPORT'S HEADER, ITS LEFT COLUMN AND ITS FOOT (?ui=iron; owner-approved report, 2026-12-22).
//
//   THE HEADER   Hunt Complete or Hunting Now, the ground, why it ended and at which Depth, and four figures: Duration, XP Gained, Net Profit
//                and Kills. The party's sums when every seat's card is this account's to read, else the hero on screen's own, with its name.
//   THE COLUMN   Seals (one stack a rarity, the Rares opened or found), Deaths, Loot Kept with its Deposit and a cache's Open, Net Profit, Hunt Highlights; the
//                tasks it paid, the card's own details and Hunt History stand between and under them, the same nodes with the same presses.
//   THE FOOT     its presses: Inventory, Hunt Again or the way on, Continue Hunting. Gold and Stamina are the top bar's and the HUD's.
// Display and presses only: every number is a stored summary's or a section's (the server's), and one the server never sent leaves its row out.
//
//   dressReport(root, ctx) · cardsOf(ctx, cur, mates) · patchSide(root, ctx, v) · deathsOf(cs, card) · lootKept(cards, order)
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { MONSTERS } from '../../data/monsters.js';
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { whole, gold, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { deathLogOf } from '../../session/character-sections.js';
import { nameOf, bagOf } from '../../session/item-sections.js';
import { huntBestsOf, huntOf } from '../../session/hunt-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { liveSummaryOf, summariesOf } from '../../hunt-view/summary-recorder.js';
import { goldKeptOf, sanitizeSummaries } from '../../hunt-view/summary-model.js';
import { itemName, itemIconHtml, monsterName } from '../widgets/bits.js';
import { paidHtml, patchPaid } from './report-next.js';
import { tallyOf } from '../../session/tally-sections.js';
import { cacheOpenHtml, cacheBoxHtml, patchReportCache } from './report-cache.js';
import { pieceName, standingWord } from '../piece-words.js';
import { sideName, spanWords as standingWords } from '../faction-words.js';
import { causeParts } from '../hunt-report.js';
import { HUNT_REPORT } from '../../data/hunt-report.js';
import { returnOf, awayLinesOf } from '../return-report.js';
import { askStands } from '../armed-ask.js';
import { awayNowOf } from '../away-recap.js';
import { heroesOf } from '../away-party.js';
import '../../data/text/late/early.js';

const LOOT_SOCKETS = 12, SHELF = 6;
/* two heroes' hunts of one party begin within this of each other (../party-result.js) */
const SAME_START_MS = 60000;
const fin = Number.isFinite;
const signed = (v) => (v < 0 ? '−' : '+') + gold(Math.abs(v));
/* a piece's rarity as the kit's gem: Very Rare violet, a Signature red wax */
export const gemOf = (r) => ({ rare: 'rare', very_rare: 'epic', signature: 'unique' }[r] || 'rare');

/** The header, the column's own groups and the foot's facts, put in once beside the card's nodes (hunt-summary-iron.js columns moved those). */
export function dressReport(root, ctx) {
  if (root.querySelector('.rp-head')) return;
  const cols = root.querySelector('.rr-cols'), left = cols.querySelector('.rr-left'), make = (html) => element(ctx.doc, html);
  const head = make('<header class="rp-head"><div class="rp-place"><p class="rp-kick"></p></div><dl class="rp-figs"></dl></header>');
  const place = head.firstElementChild;
  for (const q of ['.hsum-head', '.hsum-reason']) place.appendChild(left.querySelector(q));
  /* the dot after the reason is the line's own text (tests/tally-window-pure.mjs TW-18), hidden with the reason (report.css) */
  place.querySelector('.hsum-reason').after(make('<p class="rp-depth"><span class="rp-dot" aria-hidden="true">\u00b7</span><span class="rp-depth-words"></span></p>'));
  cols.before(head);
  const sec = (cls2, title, extra = '') => make('<section class="rp-grp ' + cls2 + '" hidden><h4 class="ik-sec"><span>' + title + '</span>' + extra + '</h4></section>');
  const seals = sec('rp-seals', t('summary.rp_seals'), '<button type="button" class="rr-auto" data-hs-act="rare-auto" hidden><i aria-hidden="true"></i><span>' + t('summary.rr_auto') + '</span></button>');
  seals.append(make('<ul class="rp-shelf"></ul>'), make('<div class="rp-rows"></div>'));
  const deaths = sec('rp-deaths', t('sheet.deaths'));
  deaths.append(make('<ul class="rp-falls"></ul>'), make('<div class="rp-rows rp-after"></div>'));
  const loot = sec('rp-loot', t('summary.rp_loot'), '<b class="rp-tot"></b>');
  loot.append(make('<ul class="rp-shelf"></ul>'), make('<div class="rp-act"><span><b></b><small></small></span><span class="rp-does">' + cacheOpenHtml() + '<button type="button" class="hh-tool" data-hs-act="rare-stow">' + t('controls.deposit') + '</button></span></div>'), make(cacheBoxHtml()));
  const net = sec('rp-net', t('summary.ir_fig_gold'), '<b class="rp-tot"></b>');
  net.append(make('<div class="rp-rows"></div>'));
  const tasks = sec('rp-tasks', t('early.nx_task'));
  tasks.append(make('<ul class="rp-pays"></ul>'), make('<div class="rp-rows"></div>'));
  const facts = sec('rp-facts', t('early.nx_stats'));
  facts.append(make('<div class="rp-rows"></div>'));
  const high = sec('rp-high', t('summary.rp_highlights'));
  high.append(make('<div class="rp-rows"></div>'));
  const others = sec('rp-others', t('early.wb_others'));
  others.append(make('<ul class="rp-rest"></ul>'), make('<button type="button" class="hh-tool is-link" data-hs-act="rare-away">' + t('early.wb_details') + '</button>'));
  left.append(seals, deaths, loot, net, tasks, facts, high, others);
  const actions = root.querySelector('.hsum-actions');
  const again = actions.querySelector('[data-hs-act="again"]');
  again.after(make('<button type="button" class="hh-tool is-primary rp-on" data-hs-act="rare-on" hidden>' + t('away.line_keep') + '</button>'));
  again.before(make('<button type="button" class="hh-tool rp-leave" data-hs-act="rare-leave" hidden></button>'), make('<button type="button" class="hh-tool rp-home" data-hs-act="rare-home" hidden>' + t('early.wb_town') + '</button>'));
  actions.append(make('<button type="button" class="hh-tool rp-close" data-hs-close="hunt-summary">' + t('controls.close') + '</button>'));
}

/** Each own hero's card of this hunt, by slot: the card shown, and its party's others (`mates`, ../party-result.js; a hunt still on reads each
    hero's own analyzer, whenever it joined: one that fell and came back is in it too, and one still down has the card it fell with). */
export function cardsOf(ctx, cur, mates) {
  const cs = ctx.character, out = new Map();
  if (!cur) return out;
  out.set(cs.slot, cur);
  const party = cur.live ? partyMembershipOf(cs) : null;
  if (party && party.seats.length > 1) for (const o of ctx.peers()) {
    if (o === cs || (partyMembershipOf(o) || {}).id !== party.id) continue;
    const c = liveSummaryOf(o), here = c && c.hunt === cur.hunt ? c : sanitizeSummaries(summariesOf(o)).find((x) => x.hunt === cur.hunt && Math.abs(x.at - x.ms - cur.since) < SAME_START_MS);
    if (here) out.set(o.slot, here);
  }
  for (const m of mates || []) if (m.card) out.set(m.hero.slot, m.card);
  return out;
}

/** What a hunt came to for one hero: coins, the loot's value and the supplies (the server's `balance`), else what the purse kept. */
export function netOf(card) { const k = goldKeptOf(card); return fin(card.balance) ? card.balance : k ? k.net : fin(card.gold) ? card.gold : null; }

/** HUNT HIGHLIGHTS as [label, value, tone] rows: each hero's Personal Best this hunt set (the server's `hunt_bests.latest`; the hero is named where the
 *  party's differ), the creatures killed for the first time, each once and no more than the column holds, and the standing earned. */
export function highlightsOf(cur, cards, heroes) {
  if (!cur) return [];
  const set = heroes.map((o) => [nameOf(o), (huntBestsOf(o) || {}).latest, cards.get(o.slot)]).filter(([, l, c]) => l && c && l.session === c.id);
  /* a party's heroes earn the same XP, so a best they all set is one line */
  const same = set.length > 0 && set.length === cards.size && set.every(([, l]) => l.xpH === set[0][1].xpH);
  const bests = (same ? set.slice(0, 1) : set).map(([name, l]) => [same ? t('hunts.f_best') : t('summary.rp_best_by', { name }), t('hunts.f_per_h', { n: whole(l.xpH), unit: 'XP' }), 'gold']);
  const firsts = [...new Set([...cards.values()].flatMap((c) => c.first || []))].filter((m) => MONSTERS[m]).slice(0, FIRSTS).map((m) => [t('summary.rp_first'), MONSTERS[m].name, 'gold']);
  return [...bests, ...firsts, ...retreatsOf(cur, cards.size > 1), ...(cur.standing || []).map(([side, ms]) => [t('summary.rp_standing', { side: sideName(side) }), '+' + standingWords(ms), 'gold'])];
}

/* THE RETREATS on the Danger scale (final walkthrough 2026-12-22: the report never said the party fell back): how many, the last one in the row's
   hover (hunt-report.js causeParts). None off the scale or with none. */
function retreatsOf(cur, party) {
  const d = cur.report && cur.report.depth;
  if (!d || !(d.n > 0)) return [];
  return [[t('hud.ir_retreats'), whole(d.n) + (d.n >= HUNT_REPORT.fallsMax ? '+' : ''), '', causeParts(d, party).slice(-1).join('')]];
}
const FIRSTS = 4;

/* a sum only when every card says its part */
const sumOf = (list, read) => { const v = list.map(read); return v.length && v.every(fin) ? v.reduce((a, b) => a + b, 0) : null; };

/** The deaths one card's report keeps, each with who struck it down from the account's death log. */
export function deathsOf(cs, card) {
  const kept = card && card.report && Array.isArray(card.report.deaths) ? card.report.deaths : [];
  const log = kept.length ? (deathLogOf(cs) || []).filter((d) => d.session === card.id) : [];
  return kept.map(([xp, saved, blessings], i) => ({ xp, saved, blessings, monster: (log[i] || {}).monster || null }));
}

/** The hunt's loot over its cards, one row an item: `order` the card's own (best first), then what only a mate's card has. */
export function lootKept(cards, order = []) {
  const byItem = new Map(order.map((l) => [l.it, { it: l.it, n: 0, use: [], slots: [] }]));
  for (const [slot, card] of cards) for (const [it, n] of card.loot || []) {
    const row = byItem.get(it) || { it, n: 0, use: [], slots: [] };
    row.n += n; row.slots.push(slot); byItem.set(it, row);
  }
  for (const l of order) { const row = byItem.get(l.it), w = l.what || (l.by ? '' : l.use); if (w && !row.use.includes(w)) row.use.push(w); }
  return [...byItem.values()].filter((r) => r.n > 0);
}

const factRow = (host, doc, list) => rows(host, list.filter(Boolean).map(([label, value, tone = '', title = ''], i) => ({ i, label, value, tone, title })), { key: (f) => String(f.i),
  build: () => element(doc, IK.row('', '')),
  patch: (el, f) => { text(el.firstElementChild, f.label); const b = el.lastElementChild; text(b, f.value); cls(b, 'is-loss', f.tone === 'loss'); cls(b, 'is-gold', f.tone === 'gold'); attr(el, 'title', f.title || null); } });

/* the four figures: [key, label, value, line under it, hover]. They always tell the whole hunt: every own hero's card in it, summed, whichever hero is
   on screen and whoever fell on the way (review 2026-12-23 H16: the same labels were the party's in one report and one hero's in the next). */
export function figures(list, lost) {
  const ms = Math.max(...list.map((c) => (fin(c.ms) ? c.ms : 0))), kills = Math.max(...list.map((c) => c.kills || 0));
  const sum = (read) => sumOf(list, read), many = list.length > 1, rated = list.every((c) => fin(c.xpH) && c.xpH > 0);
  const ups = sum((c) => (Number.isInteger(c.lvFrom) && Number.isInteger(c.lvTo) ? c.lvTo - c.lvFrom : null));
  const xp = sum((c) => c.xp), xpH = rated ? sum((c) => c.xpH) : null, net = sum(netOf), netH = rated ? sum((c) => c.balanceH) : null;
  const coins = sum((c) => (goldKeptOf(c) || { coins: null }).coins), spent = sum((c) => (goldKeptOf(c) || { spent: null }).spent), loot = sum((c) => c.lootValue);
  return { coins, spent, loot, net, figs: [
    ms > 0 ? ['ms', t('panes.for_how_long'), shortTime(ms), ups > 0 ? t(many ? 'summary.rp_party_levels' : 'summary.rp_levels', { count: ups }) : ''] : null,
    xp !== null ? ['xp', t(lost > 0 ? 'early.wb_net_xp' : 'summary.ir_fig_xp'), whole(xp - lost), xpH ? t('summary.ir_xp_h', { amount: whole(xpH) }) : ''] : null,
    net !== null ? ['net', t('summary.ir_fig_gold'), gold(net), fin(netH) ? t('summary.rp_gold_h', { gold: gold(netH) }) : ''] : null,
    /* a party's kills are every hero's: the count of the one there longest, never the sum */
    kills > 0 ? ['kills', t('summary.fig_kills'), whole(kills), rated && ms > 0 ? t('summary.rp_kills_h', { amount: whole(Math.round(kills * 3600000 / ms)) }) : ''] : null,
  ].filter(Boolean) };
}

/**
 * Paint the three parts. `cur` the card told (null: only Rares wait), `cards` cardsOf, `heroes` the stage's, `loot` the card's Top loot rows,
 * `newest` whether it is the last hunt, `first` the only one, `paid` its tasks paid (./report-next.js), `recruiting` whether the recruits stand on the stage, `st` the stage's state, `stacks` [{ r, n, now }] what waits (`now`: from this
 * hunt), `finds` the opened Rares on the shelf, `sealed` whether the seal is picked, `sec` the pieces section.
 */
export function patchSide(root, ctx, { cur, cards, heroes, loot, newest, first, paid = [], recruiting, st, stacks, finds, sealed, sec }) {
  const doc = ctx.doc, cs = ctx.character, q = (s) => root.querySelector(s), left = q('.rr-left');
  /* ── the header ── */
  const list = cur ? [...cards.values()] : [], lost = heroes.reduce((n, o) => n + (list.includes(cards.get(o.slot)) ? deathsOf(o, cards.get(o.slot)).reduce((m, x) => m + (x.xp || 0), 0) : 0), 0), sums = cur ? figures(list, lost) : null;
  /* a return this report tells (../return-report.js): Welcome Back and how long the player was away over the ground */
  const ret = newest ? returnOf(ctx) : null;
  prop(q('.rp-head'), 'hidden', !cur && root.classList.contains('is-bare'));
  prop(q('.rp-kick'), 'hidden', !cur);
  text(q('.rp-kick'), !cur ? '' : ret ? (ret.ms > 0 ? t('early.wb_kick', { time: shortTime(ret.ms) }) : t('early.wb_plain')) : t(cur.live ? 'summary.live_row' : first ? 'early.nx_first' : 'summary.rp_done'));
  cls(q('.rp-kick'), 'is-live', !!cur && (!!cur.live || !!ret));
  const d = cur && cur.report && cur.report.depth, deep = d ? Math.max(d.deep || 0, d.held || 0) : 0;
  /* a reason longer than the line takes its own, so nothing divides it from the Depth */
  prop(q('.rp-dot'), 'hidden', (q('.hsum-reason').textContent || '').length > 60);
  const whose = cur && heroes.length > 1 && list.length === 1 ? nameOf(cs) : '';
  text(q('.rp-depth-words'), [ret && cur.live && !(deep && whose) ? t('early.wb_still') : '', deep ? t('summary.rp_depth', { depth: deep }) : '', whose].filter(Boolean).join('  ·  '));
  rows(q('.rp-figs'), sums ? sums.figs : [], { key: (f) => f[0], build: () => element(doc, '<div><dt></dt><dd></dd><dd class="rp-sub"></dd></div>'),
    patch: (el, f) => { text(el.children[0], f[1]); text(el.children[1], f[2]); text(el.children[2], f[3]); } });
  cls(root, 'is-told', !!cur);
  /* ── Seals ── */
  const seals = left.querySelector('.rp-seals'), any = stacks.length + finds.length > 0, can = !!sec && typeof sec.autoOpen === 'boolean';
  prop(seals, 'hidden', !any && !can);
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
      const on = x.s ? sealed && st.kind === x.s.r : !sealed && st.pick === x.p.id, name = x.s ? sealWords(x.s) : pieceName(x.p);
      cls(b, 'is-sel', on); attr(b, 'aria-pressed', on ? 'true' : 'false'); attr(b, 'aria-label', name);
      attr(b, 'title', x.s ? name + '\n' + t('summary.rr_rule') : name + (x.p.stored ? '\n' + t('work.ir_stored') : ''));
      if (x.s) text(b.querySelector('.ik-q'), x.s.n > 1 ? whole(x.s.n) : '');
      else cls(b, 'is-dep', x.p.stored);
    } });
  const waits = stacks.reduce((n, s) => n + s.n, 0), now = stacks.reduce((n, s) => n + s.now, 0);
  factRow(seals.querySelector('.rp-rows'), doc, cur && waits ? [[t('summary.rp_found_now'), whole(now)], waits > now ? [t('summary.rp_found_before'), whole(waits - now)] : null] : []);
  /* ── Deaths ── */
  const falls = heroes.flatMap((o) => deathsOf(o, cards.get(o.slot)).map((x, i) => Object.assign({ k: o.slot + ':' + i, name: nameOf(o) }, x))), deaths = left.querySelector('.rp-deaths');
  prop(deaths, 'hidden', !falls.length);
  rows(deaths.querySelector('.rp-falls'), falls, { key: (x) => x.k, build: () => element(doc, '<li><p><i aria-hidden="true"></i><span></span></p><div class="rp-rows"></div></li>'),
    patch: (li, x) => {
      const by = x.monster && MONSTERS[x.monster] ? MONSTERS[x.monster].name : '';
      text(li.querySelector('p span'), by ? t('summary.rp_slain', { name: x.name, monster: by }) : t('summary.rp_died', { name: x.name }));
      factRow(li.querySelector('.rp-rows'), doc, [[t('summary.rp_xp_lost'), (x.xp ? '−' : '') + whole(x.xp) + ' XP', x.xp ? 'loss' : ''], [t('hunts.f_blessing'), x.blessings ? t('summary.rp_blessing_used', { xp: whole(x.saved) }) : t('away.ir_none')]]);
    } });
  const plays = cur && cur.live && falls.length && d && d.from && d.risk && d.from !== d.risk ? d : null;
  factRow(deaths.querySelector('.rp-after'), doc, plays ? [[t('early.dc_risk'), t('hunts.stance_' + plays.from) + ' \u2192 ' + t('hunts.stance_' + plays.risk)]] : []);
  /* ── the heroes this hunt does not name, and the full card ── */
  const others = left.querySelector('.rp-others'), rest = ret ? othersOf(ctx, [...cards.keys()]) : [];
  prop(others, 'hidden', !ret); prop(others.querySelector('h4'), 'hidden', !rest.length);
  rows(others.querySelector('.rp-rest'), rest, { key: (h) => String(h.slot), build: () => element(doc, '<li><b></b><span></span></li>'), patch: (li, h) => { text(li.firstElementChild, h.name); text(li.lastElementChild, h.said); } });
  /* ── Loot Kept ── */
  const kept = cur ? lootKept(cards, loot) : [], sec2 = left.querySelector('.rp-loot'), here = newest && !!cur;
  const holds = (r) => r.slots.map((s) => heroes.find((o) => o.slot === s)).filter((o) => o && (bagOf(o) || []).some((b) => b.id === r.it));
  prop(sec2, 'hidden', !kept.length);
  if (!kept.some((r) => r.it === st.loot)) st.loot = ((here && kept.find((r) => holds(r).length)) || kept[0] || { it: null }).it;
  const cells = [...kept.map((r) => Object.assign({ k: r.it }, r))];
  while (cells.length < (first ? SHELF : LOOT_SOCKETS) || cells.length % SHELF) cells.push({ k: 'e' + cells.length, it: '', n: 0, use: [], slots: [] });
  rows(sec2.querySelector('.rp-shelf'), cells, { key: (r) => r.k,
    build: (r) => element(doc, '<li>' + (r.it ? '<button type="button" class="ik-sock" data-hs-act="rare-loot" data-it="' + r.it + '">' + itemIconHtml(ctx.glyphs, r.it) + '<span class="ik-q"></span></button>' : IK.sock()) + '</li>'),
    patch: (li, r) => {
      if (!r.it) return;
      const b = li.firstElementChild, on = r.it === st.loot, gone = here && !cur.live && !holds(r).length;
      cls(b, 'is-sel', on); cls(b, 'is-dep', gone); attr(b, 'aria-pressed', on ? 'true' : 'false'); attr(b, 'aria-label', itemName(r.it));
      attr(b, 'title', [itemName(r.it) + (r.n > 1 ? ' ×' + whole(r.n) : ''), ...r.use, gone ? t('summary.rp_gone') : ''].filter(Boolean).join('\n'));
      text(b.querySelector('.ik-q'), r.n > 1 ? whole(r.n) : '');
    } });
  text(sec2.querySelector('.rp-tot'), sums && sums.loot > 0 ? gold(sums.loot) : '');
  const pick = kept.find((r) => r.it === st.loot), act = sec2.querySelector('.rp-act'), stow = act.querySelector('[data-hs-act="rare-stow"]'), own = pick ? holds(pick) : [], mine = here ? own : [];
  /* a cache opens as it does in the Inventory, from an older hunt's report too (./report-cache.js) */
  const box = patchReportCache(sec2, ctx, { st, pick, own, heroes, live: !!(cur && cur.live), newest: here });
  text(act.querySelector('b'), pick ? itemName(pick.it) + (pick.n > 1 ? ' ×' + whole(pick.n) : '') : '');
  text(act.querySelector('small'), !pick ? '' : box || (cur.live ? t('summary.rp_in_town') : here && !mine.length ? t('summary.rp_gone') : pick.use[0] || ''));
  attr(act.querySelector('small'), 'title', pick && pick.use.join('\n') || null);
  prop(stow, 'hidden', !here || (!mine.length && !cur.live)); prop(stow, 'disabled', st.pending || !!(cur && cur.live) || !!(st.box && st.box.sc.pending));
  st.stow = mine;
  /* ── Net Profit and what else is worth a line ── */
  const net = left.querySelector('.rp-net'), high = left.querySelector('.rp-high');
  prop(net, 'hidden', !sums || sums.coins === null);
  text(net.querySelector('.rp-tot'), sums && sums.net !== null ? gold(sums.net) : '');
  factRow(net.querySelector('.rp-rows'), doc, sums && sums.coins !== null ? [[t('ironhud.gold'), signed(sums.coins)], fin(sums.loot) ? [t('ironhud.loot'), signed(sums.loot)] : null, [t('ironhud.cost'), '−' + gold(sums.spent)]] : []);
  const lines = highlightsOf(cur, cards, heroes);
  prop(high, 'hidden', !lines.length);
  factRow(high.querySelector('.rp-rows'), doc, lines);
  /* ── the hunting tasks this hunt paid, and while the recruits stand where the hero's results were, the two figures those said ── */
  const tasks = left.querySelector('.rp-tasks'), tally = paid.length ? tallyOf(cs) : null, facts = left.querySelector('.rp-facts'), two = recruiting && cur ? [['ironhud.dealt', cur.dealt], ['ironhud.taken', cur.taken]].filter(([, n]) => Number.isInteger(n)) : [];
  prop(tasks, 'hidden', !paid.length);
  rows(tasks.querySelector('.rp-pays'), paid, { key: (x) => x.claim, build: () => element(doc, paidHtml()), patch: patchPaid });
  factRow(tasks.querySelector('.rp-rows'), doc, tally ? [[t('early.nx_today'), whole(tally.paidToday) + ' / ' + whole(tally.perDay)]] : []);
  prop(facts, 'hidden', !two.length);
  factRow(facts.querySelector('.rp-rows'), doc, two.map(([k, n]) => [t(k), whole(n)]));
  /* ── the foot ── */
  prop(q('.rp-on'), 'hidden', !cur || !cur.live);
  const leave = q('.rp-leave'), home = q('.rp-home'), again = q('[data-hs-act="again"]');
  prop(leave, 'hidden', !ret || !cur || !cur.live); prop(leave, 'disabled', st.pending); text(leave, t(askStands(st, 'leave') ? 'controls.sure' : 'early.wb_leave'));
  prop(home, 'hidden', !ret || !cur || !!cur.live); cls(home, 'is-primary', again.hidden || again.disabled);
  prop(q('.rp-close'), 'hidden', !home.hidden);   // Return to Town closes the report
}

/* THE HEROES THE HUNT DOES NOT NAME, from their own away lines (Welcome Back): [{ slot, name, said }] */
function othersOf(ctx, slots) {
  const list = awayLinesOf(ctx).filter((a) => !slots.includes(a.slot)), hero = (a) => ctx.peers().find((p) => p.slot === a.slot) || null;
  /* a hero that fell and stands in town: who killed it, the server's death row */
  const slain = (a) => { const o = hero(a), h = o && huntOf(o), row = h && h.ended && h.endReason === 'died' ? (deathLogOf(o) || []).find((r) => r.session === h.sessionId) : null; return row && row.monster ? t('early.wb_slain', { monster: monsterName(row.monster) }) : ''; };
  const fell = new Map(list.map((a) => [a.slot, a.work ? '' : slain(a)]));
  return heroesOf(list, (a) => { const o = hero(a); return o && !a.work ? awayNowOf(o, a) : null; }).map((h) => ({ slot: h.slot, name: h.name, said: [fell.get(h.slot) || h.said, h.nums].filter(Boolean).join(' ') }));
}

/** A stack's name: "Rare Seal", "Very Rare Seal ×2". */
export const sealWords = (s) => t('summary.rp_seal', { count: s.n, n: whole(s.n), rarity: standingWord({ rarity: s.r }) });
