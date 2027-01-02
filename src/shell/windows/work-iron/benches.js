// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/benches.js — THE WORKSTATIONS (1502-work-benches.sql; the owner's approved Work screen, 2026-12-22): one bench a
// making trade (Kitchen, Forge, Workshop, Library), bought tier by tier for the whole account, each tier faster than the one before. The panel
// lies over the board: every tier of every bench drawn, owned ones lit, the next one with the server's price and its Buy, the rest with the
// Level that opens them. A Buy asks first; the yes sends ONE hr_bench_buy_shown of that tier at the shown price and materials (trade-intents.js buyBench).
// While the benches are dark (the jobs read carries no `work`) every bench stands at its first tier with no price and no Buy.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/bench.js';
import { text, cls, attr, prop, markup } from '../../../render/paint.js';
import { whole, gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { TRADES, WORK_BENCHES } from '../../../data/trades.js';
import { buyBench } from '../../../session/trade-intents.js';
import { askAgain } from '../../../session/job-quotes.js';
import { goldOf, heldOf } from '../../../session/item-sections.js';
import { itemNameFor } from '../../widgets/bits.js';
import { runIntent } from '../../intent-words.js';
import { holderAmong, heldByHtml, fetchHeldBy } from '../../held-by.js';
import { feeShort, benchName, usableWords } from '../../job-words.js';
import { goodsRows, goodsHtml } from '../work-bench.js';
import { askHtml } from '../shop-iron/parts.js';

/** The item each trade's tool is (src/data/trades.js TRADES[].tool, src/data/items.js). */
export const TOOL_ITEMS = Object.freeze({ pick: 'pickaxe', axe: 'woodcutters_axe', rod: 'fishing_rod', hoe: 'hoe', knife: 'kitchen_knife', hammer: 'smithing_hammer', saw: 'handsaw', chisel: 'stone_chisel', graver: 'graver' });
/* the benches in the prototype's order, and how many tiers each is drawn with (assets/ui/iron/work/<bench>-<tier>.png) while the server is dark */
const BENCHES = Object.freeze(['cooking', 'smithing', 'woodcrafting', 'runecutting']);
const DRAWN = Object.freeze({ cooking: 5, smithing: 5, woodcrafting: 4, runecutting: 3 });
/* a workstation's picture goes by its trade, never by its name on screen (in Portuguese and Polish the file "kuchnia-1.png" was asked for) */
const PICTURE = Object.freeze({ cooking: 'kitchen', smithing: 'forge', woodcrafting: 'workshop', runecutting: 'library' });
export const benchArt = (trade, tier) => new URL('../../../../assets/ui/iron/work/' + PICTURE[trade] + '-' + tier + '.png', import.meta.url).href;
const opensAt = (tier) => 1 + (tier - 1) * WORK_BENCHES.levelSpan;
const pct = (pacePm) => Math.round((pacePm - 1000) / 10);

/** A making trade's workstation as the jobs read holds it: { tier, top, next, later, lit } (`lit`: the benches are open and priced); null for a trade
    that works with a tool alone. While dark every bench stands at its first tier with no price. Pure over the read. */
export function benchOf(st, trade) {
  if (!WORK_BENCHES.trades[trade]) return null;
  const w = st.list.work, b = w ? w.benches.find((x) => x.trade === trade) : null;
  return { tier: b ? b.tier : 1, top: Math.min(b ? b.top : DRAWN[trade], DRAWN[trade]), next: b ? b.next : null, later: b ? b.later : [], lit: !!w };
}
const GATHERING = Object.freeze(['mining', 'fishing', 'farming', 'woodcutting', 'artificing']);
const place = (trade) => new URL('../../../../assets/ui/iron/work/place-' + trade + '.png', import.meta.url).href;

/** The panel's skeleton: the note, a row a bench, the gathering row, the benches standing in the House. Its ask stands apart (tiersAskHtml). */
export function tiersHtml() {
  return '<div class="wk-tiers" hidden><div class="wk-tiers-head">' + IK.sec(t('bench.stations')) + IK.btn(t('bench.tiers_close'), { act: 'wtiers-close' }) + '</div>'
    + '<p class="wk-tiers-note">' + esc(t('bench.stations_note', { pct: whole(Math.round(WORK_BENCHES.speedStep * 100)) })) + '</p>'
    + BENCHES.map((tr) => '<div class="wk-bench" data-trade="' + tr + '"><div class="wk-bench-n"><b>' + esc(t('bench.bench_' + tr)) + '</b><small class="wk-bench-lv"></small></div><div class="wk-tcs"></div></div>').join('')
    + '<div class="wk-bench is-gather"><div class="wk-bench-n"><b>' + esc(t('bench.gathering')) + '</b><small>' + esc(t('bench.no_tiers')) + '</small></div><div class="wk-tcs">'
    + GATHERING.map((tr) => '<div class="wk-tc is-own"><span class="wk-tc-art" style="background-image:url(' + place(tr) + ')"><i class="wk-tc-chk" aria-hidden="true"></i></span>'
      + '<b>' + esc(t('bench.place_' + tr)) + '</b><small>' + esc(t('bench.tool_only')) + '</small><span class="wk-tc-state">' + esc(t('bench.tier_owned')) + '</span></div>').join('') + '</div></div>'
    + '<div class="wk-house"><b>' + esc(t('bench.in_house')) + '</b><div class="wk-house-f"></div></div></div>';
}

/** THE UPGRADE QUESTION'S ROOM: outside the page's scroll, at the window's foot, so it never floats over a tier row (town review T86) */
export const tiersAskHtml = () => '<div class="wk-tiers-ask" hidden></div>';

/* one tier's card: its picture (a check when owned, a lock when its Level is not reached), its name, what it gives, its state: Owned, the
   Upgrade press at the server's price, or the Level that opens it with that price (the next tier's Materials open the same question, its yes off) */
function tierHtml(trade, tier, b, lv) {
  const owned = tier <= b.tier, next = b.next && b.next.tier === tier ? b.next : null, row = next || b.later.find((x) => x.tier === tier), opens = row ? row.opens : opensAt(tier);
  const reached = lv !== null && lv >= opens, press = !owned && !!next && next.open && b.lit;
  const tierBtn = (words, tone) => IK.btn(words, { act: 'wtier', cls: 'wk-tc-state' + tone, attrs: { 'data-trade': trade, 'data-tier': tier, 'data-price': next.price } });
  const upTo = tier < DRAWN[trade] ? opensAt(tier + 1) - 1 : null;
  const speed = tier > 1 ? t('bench.tier_speed', { pct: whole(row ? pct(row.pacePm) : Math.round(WORK_BENCHES.speedStep * 100 * (tier - 1))) }) : '';
  const recipes = upTo ? t('bench.tier_recipes', { from: whole(opens), to: whole(upTo) }) : t('bench.tier_recipes_up', { from: whole(opens) });
  /* a price never breaks inside itself ("1,600,000" over "gp": town review T87) */
  const nw = (g) => '<span class="wk-nw">' + esc(g) + '</span>';
  /* a locked tier's Level and its price stand a line each: joined, "Cooking 61 ·" ended a line on its dot at 1366 */
  const needs = esc(t('bench.tier_needs', { trade: TRADES[trade].name, level: whole(opens) }));
  /* a tier whose recipes wait for a hunting ground says how many work today; its question names the ground */
  const now = usableWords(next);
  const state = owned ? esc(t('bench.tier_owned')) : press ? '' : row && b.lit ? needs + '<br> ' + nw(gold(row.price)) : needs;
  return '<div class="wk-tc' + (owned ? ' is-own' : press ? ' is-next' : reached ? '' : ' is-lock') + '" data-tier="' + tier + '">'
    + '<span class="wk-tc-art" style="background-image:url(' + benchArt(trade, tier) + ')">' + (owned ? '<i class="wk-tc-chk" aria-hidden="true"></i>' : !reached ? '<i class="wk-tc-pad" aria-hidden="true"></i>' : '') + '</span>'
    + '<b>' + esc(t('bench.tier_label', { tier: whole(tier), name: t('bench.tier_' + tier) })) + '</b><small' + (speed ? ' title="' + esc(speed) + '"' : '') + '>'
    + (speed ? '<span class="wk-tc-speed">' + esc(speed) + ' </span>' : '') + esc(recipes) + (now ? '<span class="wk-tc-now" title="' + esc(now.why) + '">' + esc(now.n) + '</span>' : '') + '</small>'
    /* the next tier: its price on a line, then Upgrade, each inside the card's column (T87: "Upgrade · 530,000 gp" overran into the next tier) */
    + (press ? '<span class="wk-tc-state is-price">' + nw(gold(next.price)) + '</span>' + tierBtn(t('bench.upgrade'), ' is-gold')
      : '<span class="wk-tc-state">' + state + '</span>' + (next && b.lit && Object.keys(next.goods).length ? tierBtn(t('work.bench_goods'), '') : ''))
    + '</div>';
}

/* why the next tier can't be bought now: its Level, then the purse, then the first material short; '' when it can */
function whyOff(cs, trade, next, goods) {
  const purse = goldOf(cs), lack = goods.find((g) => g.missing > 0);
  if (!next.open) return t('bench.tier_needs_why', { trade: TRADES[trade].name, level: whole(next.opens) });
  if (purse !== null && purse < next.price) return feeShort(cs, next.price);
  return lack ? t('work.job_short_of', { need: whole(lack.need), item: itemNameFor(lack.id, lack.need), have: whole(lack.have) }) : '';
}

/* the question at the window's foot: the tier's gold and materials (Required, Owned over the bag and Storage, Missing; 1676-bench-goods.sql), then
   its answers. Gold is the table's first row, so a purse that falls short says by how much (town review: only materials said so) */
function askTierHtml(ctx, st, ask, next) {
  const cs = st.cs;
  const goods = goodsRows(next, heldOf(cs)), name = benchName(ask.trade, ask.tier), purse = goldOf(cs);
  const goldRow = goods.length && purse !== null ? '<tr data-item="gold"><th scope="row">' + esc(t('work.bench_gold')) + '</th><td>' + whole(next.price) + '</td><td>' + whole(purse) + '</td><td'
    + (purse < next.price ? ' class="is-off"' : '') + '>' + whole(Math.max(0, next.price - purse)) + '</td></tr>' : '';
  const now = usableWords(next), today = now ? '<p class="wk-now">' + esc(now.n) + ' · ' + esc(now.why) + '</p>' : '';
  const table = goods.length ? goodsHtml(goods) : '', i = table.indexOf('</tr>') + 5;
  return (goods.length ? '<table class="wk-goods">' + table.slice(0, i) + goldRow + table.slice(i) + '</table>' : '') + today
    /* a mate in town has enough of a material: who, and the press that puts it in Storage */
    + (next.open ? heldByHtml(holderAmong(ctx, cs, goods.map((g) => ({ item: g.id, lack: g.missing })), 'skills-trade'), st.sc.pending, 'wk-held') : '')
    + askHtml({ q: t(goods.length ? 'bench.tier_ask_goods' : 'bench.tier_ask', { name, gold: gold(next.price) }), yes: t('bench.tier_buy', { gold: gold(next.price) }), off: whyOff(cs, ask.trade, next, goods) });
}

/** Draw the panel from the jobs read's `work` (null while dark). */
export function patchTiers(panel, ctx, st, view, trade) {
  prop(panel, 'hidden', !view.tiers);
  if (!view.tiers) { prop(panel.parentElement.querySelector('.wk-tiers-ask'), 'hidden', true); cls(panel.parentElement, 'is-tier-ask', false); return; }
  const house = [], w = st.list.work;
  prop(panel.querySelector('.is-gather'), 'hidden', !!w && !w.tool);   // that row only says each needs its tool, and the server has none (4113-tools-off.sql)
  for (const row of panel.querySelectorAll('.wk-bench[data-trade]')) {
    const tr = row.getAttribute('data-trade'), b = benchOf(st, tr), lv = st.jobs && st.jobs.trades[tr] ? st.jobs.trades[tr].level : null;
    text(row.querySelector('.wk-bench-lv'), lv !== null ? t('bench.trade_level', { trade: TRADES[tr].name, level: whole(lv) }) : '');
    cls(row, 'is-on', tr === trade);
    markup(row.querySelector('.wk-tcs'), Array.from({ length: b.top }, (_, i) => tierHtml(tr, i + 1, b, lv)).join(''));
    house.push('<span class="wk-house-p" style="background-image:url(' + benchArt(tr, b.tier) + ')" title="' + esc(t('bench.tier_label', { tier: whole(b.tier), name: t('bench.bench_' + tr) })) + '"></span>');
  }
  markup(panel.querySelector('.wk-house-f'), house.join(''));
  const ask = view.ask && view.ask.kind === 'tier' ? view.ask : null, next = ask ? (benchOf(st, ask.trade) || {}).next : null;
  const room = panel.parentElement.querySelector('.wk-tiers-ask'), asking = !!next && next.tier === ask.tier;
  markup(room, asking ? askTierHtml(ctx, st, ask, next) : '');
  prop(room, 'hidden', !asking);
  cls(panel.parentElement, 'is-tier-ask', asking);
  /* the pressed tier stays in view above the question, once a question (the list shortens under it) */
  if (asking && !ask.seen) { ask.seen = true; const card = panel.querySelector('.wk-bench[data-trade="' + ask.trade + '"] .wk-tc[data-tier="' + ask.tier + '"]'); if (card && card.scrollIntoView) card.scrollIntoView({ block: 'nearest' }); }
}

/** The panel's presses; true when one was taken. */
export function actTiers(ctx, st, view, action, el, repaint) {
  const sc = st.sc;
  if (action === 'wtier') {
    const price = Number(el.getAttribute('data-price')), tier = Number(el.getAttribute('data-tier')), trade = el.getAttribute('data-trade');
    view.ask = { kind: 'tier', trade, tier, price };
    sc.msg = '';
    repaint();
    return true;
  }
  if (action === 'held-fetch') { fetchHeldBy(ctx, st.cs, sc, el, repaint); return true; }
  if (action === 'confirm-no' && view.ask && view.ask.kind === 'tier') { view.ask = null; repaint(); return true; }
  if (action === 'confirm-yes' && view.ask && view.ask.kind === 'tier') {
    const a = view.ask, next = (benchOf(st, a.trade) || {}).next;   // the question's materials are drawn from it
    view.ask = null;
    if (!next || next.tier !== a.tier) { repaint(); return true; }
    /* bought: the jobs read carries the benches, so it is asked again at once and the new tier lights as soon as it answers */
    runIntent(sc, repaint, async () => {
      const r = await buyBench(ctx.account, st.cs, a.trade, a.tier, a.price, next.goods);
      if (!r.ok) askAgain(st.cs);   // a refusal was made on an old list
      return r;
    }, t('bench.tier_buying'),
      () => { askAgain(st.cs); return t('bench.tier_bought', { tier: t('bench.tier_' + a.tier), bench: t('bench.bench_' + a.trade) }); }, st.cs);
    return true;
  }
  return false;
}
