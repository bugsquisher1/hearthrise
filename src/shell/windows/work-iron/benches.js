// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/benches.js — THE WORKSTATIONS (1502-work-benches.sql; the owner's approved Work screen, 2026-12-22): one bench a
// making trade (Kitchen, Forge, Workshop, Library), bought tier by tier for the whole account, each tier faster than the one before. The panel
// lies over the board: every tier of every bench drawn, owned ones lit, the next one with the server's price and its Buy, the rest with the
// Level that opens them. A Buy asks first; the yes sends ONE hr_bench_buy of that tier at the shown price (trade-intents.js buyBench).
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
import { runIntent, sayOff, refusalWords } from '../../intent-words.js';
import { askHtml } from '../shop-iron/parts.js';

/** The item each trade's tool is (src/data/trades.js TRADES[].tool, src/data/items.js). */
export const TOOL_ITEMS = Object.freeze({ pick: 'pickaxe', axe: 'woodcutters_axe', rod: 'fishing_rod', hoe: 'hoe', knife: 'kitchen_knife', hammer: 'smithing_hammer', saw: 'handsaw', chisel: 'stone_chisel', graver: 'graver' });
/* the benches in the prototype's order, and how many tiers each is drawn with (assets/ui/iron/work/<bench>-<tier>.png) while the server is dark */
const BENCHES = Object.freeze(['cooking', 'smithing', 'woodcrafting', 'runecutting']);
const DRAWN = Object.freeze({ cooking: 5, smithing: 5, woodcrafting: 4, runecutting: 3 });
const art = (trade, tier) => new URL('../../../../assets/ui/iron/work/' + WORK_BENCHES.trades[trade].toLowerCase() + '-' + tier + '.png', import.meta.url).href;
const opensAt = (tier) => 1 + (tier - 1) * WORK_BENCHES.levelSpan;
const pct = (pacePm) => Math.round((pacePm - 1000) / 10);

/** The panel's skeleton: the note, a row a bench, and the ask's room. */
export function tiersHtml() {
  return '<div class="wk-tiers" hidden><div class="wk-tiers-head">' + IK.sec(t('bench.stations')) + IK.btn(t('bench.tiers_close'), { act: 'wtiers-close' }) + '</div>'
    + '<p class="wk-tiers-note">' + esc(t('bench.stations_note', { pct: whole(Math.round(WORK_BENCHES.speedStep * 100)) })) + '</p>'
    + BENCHES.map((tr) => '<div class="wk-bench" data-trade="' + tr + '"><div class="wk-bench-n"><b>' + esc(t('bench.bench_' + tr)) + '</b><span>' + esc(TRADES[tr].name) + '</span><small class="wk-bench-lv"></small></div><div class="wk-tcs"></div></div>').join('')
    + '<div class="wk-tiers-ask"></div></div>';
}

/* one tier's card: its picture, its name, its state */
function tierHtml(trade, tier, b, lit) {
  const owned = tier <= (b ? b.tier : 1), next = b && b.next && b.next.tier === tier ? b.next : null;
  const state = owned ? t('bench.tier_owned') : next && next.open && lit ? t('bench.tier_buy', { gold: gold(next.price) }) : t('bench.tier_opens', { level: whole(next ? next.opens : opensAt(tier)) });
  const speed = tier > 1 ? t('bench.tier_speed', { pct: whole(next && next.tier === tier ? pct(next.pacePm) : Math.round(WORK_BENCHES.speedStep * 100 * (tier - 1))) }) : '';
  const press = !owned && next && next.open && lit;
  return '<' + (press ? 'button type="button" data-hs-act="wtier" data-trade="' + trade + '" data-tier="' + tier + '" data-price="' + next.price + '"' : 'div') + ' class="wk-tc' + (owned ? ' is-own' : '') + (press ? ' is-next' : '') + '">'
    + '<span class="wk-tc-art" style="background-image:url(' + art(trade, tier) + ')"></span><b>' + esc(t('bench.tier_' + tier)) + '</b><small>' + esc(speed) + '</small><span class="wk-tc-state' + (press ? ' is-gold' : '') + '">' + esc(state) + '</span>'
    + '</' + (press ? 'button' : 'div') + '>';
}

/** Draw the panel from the jobs read's `work` (null while dark). */
export function patchTiers(panel, ctx, st, view, trade) {
  const w = st.list.work;
  prop(panel, 'hidden', !view.tiers);
  if (!view.tiers) return;
  for (const row of panel.querySelectorAll('.wk-bench')) {
    const tr = row.getAttribute('data-trade'), b = w ? w.benches.find((x) => x.trade === tr) : null, top = b ? b.top : DRAWN[tr];
    const lv = st.jobs && st.jobs.trades[tr];
    text(row.querySelector('.wk-bench-lv'), lv ? t('bench.rack_level', { level: whole(lv.level) }) : '');
    cls(row, 'is-on', tr === trade);
    markup(row.querySelector('.wk-tcs'), Array.from({ length: Math.min(top, DRAWN[tr]) }, (_, i) => tierHtml(tr, i + 1, b, !!w)).join(''));
  }
  const ask = view.ask;
  markup(panel.querySelector('.wk-tiers-ask'), ask ? askHtml({ q: t('bench.tier_ask', { tier: t('bench.tier_' + ask.tier), bench: t('bench.bench_' + ask.trade), gold: gold(ask.price) }), yes: t('bench.tier_buy', { gold: gold(ask.price) }) }) : '');
  cls(panel, 'is-asking', !!ask);
}

/** The panel's presses; true when one was taken. */
export function actTiers(ctx, st, view, action, el, repaint) {
  const sc = st.sc;
  if (action === 'wtier') {
    const price = Number(el.getAttribute('data-price')), tier = Number(el.getAttribute('data-tier')), trade = el.getAttribute('data-trade');
    if (st.gold !== null && price > st.gold) { sayOff(sc, repaint, refusalWords('insufficient_gold', 'bench_buy')); return true; }
    view.ask = { trade, tier, price };
    sc.msg = '';
    repaint();
    return true;
  }
  if (action === 'confirm-no') { view.ask = null; repaint(); return true; }
  if (action === 'confirm-yes' && view.ask) {
    const a = view.ask;
    view.ask = null;
    /* bought: the jobs read carries the benches, so it is asked again at once and the new tier lights as soon as it answers */
    runIntent(sc, repaint, () => buyBench(ctx.account, st.cs, a.trade, a.tier, a.price), t('bench.tier_buying'),
      () => { askAgain(st.cs); return t('bench.tier_bought', { tier: t('bench.tier_' + a.tier), bench: t('bench.bench_' + a.trade) }); }, st.cs);
    return true;
  }
  return false;
}
