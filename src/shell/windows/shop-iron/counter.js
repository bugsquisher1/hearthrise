// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/counter.js — THE COUNTER (?ui=iron): Bess's stall over the panel, with nothing picked (the party's upgrades, where
// the gold goes, what it is saved for) and with a ware picked (its numbers, what it is to each hero, how many, what is left after).
//
// THE PURCHASE IS THE SHOP'S OWN (../shop.js buyOffer): one `shop_buy` at the price shown, for the hero the comparison has lit. Party Upgrades is
// ../../party-outfit.js outfitPlan, which never spends the account's Gold Reserve: the Gold bar shows that as Reserved. Every number is the server's.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/stall.js';
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { CROPS } from '../../../data/gathering.js';
import { bagOf, huntBlockOf, nameOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { goldFloorOf } from '../../../session/hunt-sections.js';
import { gold, whole } from '../../../render/format.js';
import { cls, markup } from '../../../render/paint.js';
import { longWord } from '../../../render/name-fit.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { statLines } from '../../bag-model.js';
import { statTip } from '../../stat-names.js';
import { toolEffect } from '../../item-lore.js';
import { acrossOf, lessOwned } from '../../equip-across.js';
import { fullWords, outfitHeroes, outfitPlan } from '../../party-outfit.js';
import { gearPicksOf, savingsOf } from '../../next-buy.js';
import { upgradeOf } from '../../widgets/upgrade-line.js';
import { depthsHtml } from '../../step-panels.js';
import { questsOf } from '../../../session/quest-sections.js';
import { targetOf, gotoKey } from '../../goto.js';
import { buyFacts } from '../shop.js';
import { t } from '../../../render/player-text.js';
import { askHtml, heroesOf, heroAt, faceHtml, lowCounter, pairsHtml, saidHtml, span } from './parts.js';
import { fitsOf, fitsHtml, buyerOf, wantsIt } from './compare.js';
import { typeLine, levelOfItem } from './kinds.js';
import { markedOf, ownedOf } from './shelves.js';
import { mountPicked, mountPickedHtml } from './mounts.js';
import { paintMounts } from '../../mount-picture.js';

const QTYS = Object.freeze({ gear: [1, 2], tool: [1, 5, 10, 25], seed: [1, 5, 10, 25, 50, 100] });
/** The counts a ware is sold in at the counter. Pure. */
export const qtysOf = (o) => QTYS[o.kind] || QTYS.tool;

/** The stall: the picked piece on the cloth, the till's gold on the front board, Bess and what she says. */
export function stageHtml(ctx, st, view, item) {
  return (item ? '<span class="sp-obj">' + itemIconHtml(ctx.glyphs, item) + '</span>' : '')
    + '<span class="sp-till"><i class="sp-coin"></i><b>' + (st.gold === null ? gold(null) : whole(st.gold)) + '</b></span>'
    + '<span class="sp-keep"><b>' + esc(t('stall.keeper')) + '</b><small>' + esc(t('stall.keeper_role')) + '</small></span>'
    + (view.say ? '<p class="sp-say" role="status">' + esc(view.say) + '</p>' : '');
}

/** A picked thing's head: its name in its rarity's color, what it is, and the way back to the counter. */
export const headHtml = (name, type, back, cls = '') => '<header class="sp-hd"><div><h3 class="sp-nm' + cls + '">' + esc(name) + '</h3><p class="sp-ty">' + esc(type) + '</p></div>'
  + IK.btn(back, { act: 'back' }) + '</header>';

/** What the shelves hold for the party: { plan (outfitPlan's), full (the heroes with no bag space for a piece they would wear), next: { name, slot, id, offer, gold } | null }, `next` the cheapest upgrade the plan leaves. */
export function partyWants(ctx, st) {
  const cs = ctx.character, heroes = heroesOf(ctx), read = outfitHeroes(cs, heroes.filter((h) => h !== cs)), plan = outfitPlan(read, st.gold, goldFloorOf(cs));
  const inPlan = new Set((plan ? plan.buys : []).map((b) => b.slot + ':' + b.id));
  const free = acrossOf(ctx), all = heroes.flatMap((h) => lessOwned(free, h, gearPicksOf(h, upgradeOf(h), Number.MAX_SAFE_INTEGER)).map((p) => ({ name: nameOf(h) || '', slot: h.slot, id: p.id, offer: p.offer, gold: p.gold })));
  return { plan, full: read.filter((h) => h.full).map((h) => h.name), next: all.filter((p) => !inPlan.has(p.slot + ':' + p.id)).sort((a, b) => a.gold - b.gold)[0] || null };
}

const goalHtml = (label, price, free, attrs) => '<button type="button" class="sp-goal" ' + attrs + '>'
  + IK.row(label, free >= price ? t('stall.affordable') : gold(price), { tone: free >= price ? 'gain' : 'gold' }) + IK.bar('xp', price > 0 ? free / price : 1, '', 'thin') + '</button>';

/* A hero's upgrades as sockets side by side: the counter is one width at every size, so a row holds UPGRADES_SHOWN without overlap. More than that
   shows one fewer and a count of the rest, each named on its hover (play-through fin2 5: nine icons crowded over each other and into the price) */
const UPGRADES_SHOWN = 5;
/* Extra Hunting Time is no goal of a hero below this Level: its price was the one goal in a new player's first Shop, with 5,000 gp in hand (played 2026-12-30) */
const EXTRA_FROM = 10;
/* the letters a word of a hero's name may have in the narrow column */
const NAME_FITS = 7;
const wareWords = (b) => t('stall.ware', { name: itemName(b.id), price: gold(b.gold) });
const upgradeSock = (ctx, b) => '<button type="button" class="ik-sock" data-hs-act="ware" data-offer="' + esc(b.offer) + '" data-item="' + esc(b.id) + '" data-slot="' + b.slot
  + '" title="' + esc(wareWords(b)) + '" aria-label="' + esc(wareWords(b)) + '">' + itemIconHtml(ctx.glyphs, b.id) + '</button>';
function upgradesHtml(ctx, mine) {
  const shown = mine.length > UPGRADES_SHOWN ? mine.slice(0, UPGRADES_SHOWN - 1) : mine, rest = mine.slice(shown.length);
  return shown.map((b) => upgradeSock(ctx, b)).join('')
    + (rest.length ? '<span class="sp-more" title="' + esc(rest.map(wareWords).join('\n')) + '">+' + rest.length + '</span>' : '');
}

/* THE PIECES THE LINE COUNTS, EACH HERO'S IN ITS OWN ROW, the highest Item Level first; a press puts one on the counter, where it is compared and bought
   (played through 2026-12-24: "Upgrades for Sale 9" with 1.9 million gp and no word of which nine). They compete for a slot, so no total is said. */
function choicesHtml(ctx, open) {
  const list = heroesOf(ctx), wide = list.some((h) => longWord(nameOf(h) || '', NAME_FITS)) ? ' is-long' : '';
  return open.length ? list.map((h) => {
    const mine = markedOf(ctx, open, [h]).sort((a, b) => (levelOfItem(b.item) || 0) - (levelOfItem(a.item) || 0) || b.price - a.price);
    return mine.length ? '<div class="sp-pu is-choice' + wide + '">' + faceHtml(h, 14) + '<b>' + esc(nameOf(h) || '') + '</b><span class="sp-its">'
      + upgradesHtml(ctx, mine.map((o) => ({ slot: h.slot, offer: o.offer, id: o.item, gold: o.price }))) + '</span></div>' : '';
  }).join('') : '';
}

/* is every hero's verdict on `o` short of Upgrade: Buy and Equip All leaves such a piece to the player (week audit 104: "Upgrades for Sale" over eight Trade-offs) */
const onlyTrades = (ctx, o) => !fitsOf(heroesOf(ctx), o.item).some((f) => f.verdict === 'up' || f.verdict === 'best');

/** PARTY UPGRADES, THEN WHERE THE GOLD GOES. An upgrade is affordable out of the gold over the Gold Reserve, as the goals under it count it (town
    review T123: "Affordable" at 659 gp over a goal of 180 with 159 available). Pure. */
export function restHtml(ctx, st, sc) {
  const { plan, full, next } = partyWants(ctx, st), purse = st.gold || 0, spent = plan ? plan.total : 0;
  const keep = goldFloorOf(ctx.character) || 0, kept = Math.min(keep, purse - spent), free = Math.max(0, purse - spent - keep);
  let html = IK.sec(t('stall.sec_party')) + (full.length ? '<p class="sp-full">' + esc(fullWords(full)) + '</p>' : '');
  const foot = saidHtml(sc.msg) + (plan ? '<div class="sp-acts">' + IK.btn(t('stall.buy_all', { price: gold(plan.total) }), { act: 'outfit', primary: true, off: sc.pending, cls: 'is-wide' }) + '</div>' : '');
  if (plan) {
    /* one long name gives every row the wider name column, so the upgrades stay under each other (town review, fourth check) */
    const list = heroesOf(ctx), wide = list.some((h) => longWord(nameOf(h) || '', NAME_FITS)) ? ' is-long' : '';
    html += list.map((h) => {
      const mine = plan.buys.filter((b) => b.slot === h.slot);
      return mine.length ? '<div class="sp-pu' + wide + '">' + faceHtml(h, 14) + '<b>' + esc(nameOf(h) || '') + '</b><span class="sp-its">' + upgradesHtml(ctx, mine) + '</span><b class="ik-gold">' + gold(mine.reduce((n, b) => n + b.gold, 0)) + '</b></div>' : '';
    }).join('');
  } else {
    /* the pieces that trade one stat for another are the player's to choose, so the press names none: the line counts the arrows on the shelves
       the gold covers (town review T145: "None" beside eight of them) */
    const marked = markedOf(ctx, st.shop ? st.shop.offers : []), open = marked.filter((o) => o.price <= free), n = open.length;
    html += IK.row(t(n && open.every((o) => onlyTrades(ctx, o)) ? 'stall.trades_for_sale' : 'stall.for_sale'), n ? whole(n) : t(marked.length || next ? 'stall.none_affordable' : 'stall.none')) + choicesHtml(ctx, open);
  }
  /* on First Steps' own visit: what the stronger gear is for, in place of the gold's split (../../step-panels.js) */
  const deep = depthsHtml(heroesOf(ctx), questsOf(ctx.character, heroesOf(ctx)));
  if (deep) return { pan: html + deep, foot };
  /** @type {[string, string, number][]} */
  const parts = [['a', 'upgrades', spent], ['k', 'reserved', kept], ['f', 'available', free]];
  const seg = parts.filter(([k, , v]) => v > 0 || k !== 'a');
  html += IK.sec(t('stall.sec_gold')) + '<div class="sp-split" aria-hidden="true">' + seg.map(([k, , v]) => (v > 0 ? '<i class="is-' + k + '" style="flex-grow:' + v + '"></i>' : '')).join('') + '</div>'
    + '<div class="sp-legend">' + seg.map(([k, label, v]) => '<span title="' + esc(t('stall.tip_' + label)) + '"><i class="is-' + k + '"></i>' + esc(t('stall.gold_' + label)) + '<b class="ik-gold">' + gold(v) + '</b></span>').join('') + '</div>';
  const block = huntBlockOf(ctx.character), save = savingsOf(ctx.character)[0];
  const goals = [next ? goalHtml(t('stall.goal_piece', { item: itemName(next.id), name: next.name }), next.gold, free, 'data-hs-act="ware" data-offer="' + esc(next.offer) + '" data-item="' + esc(next.id) + '" data-slot="' + next.slot + '"') : '',
    block && block.available && (levelOf(ctx.character) || { level: 0 }).level >= EXTRA_FROM ? goalHtml(t('stall.goal_stamina', { hours: span(block.blockMs) }), block.price, free, 'data-hs-act="svc" data-svc="stam"') : '',
    save ? goalHtml(save.name, save.gold, free, 'data-hs-goto="' + esc(gotoKey(targetOf(save.place)) || '') + '"') : ''].filter(Boolean);
  return { pan: html + (goals.length ? IK.sec(t('stall.sec_goals')) + goals.join('') : ''), foot };
}

/** What a purchase of `o` stands at: { n, to, total, facts (buyFacts), ready: [to] once its Inventory holds one it would put on, so Equip Upgrades never dresses another hero }. */
export function buyingOf(ctx, st, view, o, fits) {
  const qtys = qtysOf(o), n = qtys.includes(view.qty) ? view.qty : 1;
  const to = view.to !== null ? heroAt(ctx, view.to) : fits ? buyerOf(fits, ctx.character) : ctx.character;
  const ready = fits ? [to].filter((h) => wantsIt(h, o.item) && (bagOf(h) || []).some((r) => r.id === o.item)) : [];
  return { n, to, total: o.price * n, facts: buyFacts(o, n, st.gold), ready };
}

/** A gear piece's or a plain item's numbers, two to a line. */
export const statsHtml = (id, piece) => { const list = statLines(id, piece); return list.length ? pairsHtml(list.map((l) => [l.label, l.text, statTip(l.key) ? { attrs: { title: statTip(l.key) } } : undefined])) : ''; };

/* A WARE ON THE COUNTER */
function pickedHtml(ctx, st, sc, view, o) {
  const it = ITEMS[o.item] || {}, seed = o.kind === 'seed', gear = o.kind === 'gear';
  const fits = gear ? fitsOf(heroesOf(ctx), o.item) : null, b = buyingOf(ctx, st, view, o, fits), needs = o.needs || {};
  const lv = levelOfItem(o.item), held = ownedOf(ctx).get(o.item) || 0;
  let pan = headHtml(itemName(o.item), typeLine(o.item, gear && lv), t('stall.sec_party'));
  if (gear) pan += '<div class="sp-stats">' + statsHtml(o.item) + (it.reqLv > 1 ? IK.row(t('stall.required_level'), whole(it.reqLv), { tone: fits.every((f) => f.verdict === 'no') ? 'loss' : '' }) : '') + '</div>';
  if (o.kind === 'tool' && toolEffect(o.item)) pan += '<p class="sp-desc">' + esc(toolEffect(o.item)) + '</p>';
  if (seed && CROPS[it.seed]) pan += IK.row(t('stall.grows_in'), span(CROPS[it.seed].hours * 3600000)) + IK.row(t('stall.farming_level'), whole(CROPS[it.seed].req), { tone: needs.farming ? 'loss' : '' });
  if (seed && needs.plot_tier && needs.plot_tier.need) pan += IK.row(t('stall.plot_tier'), whole(needs.plot_tier.need), { tone: 'loss' });
  if (fits) pan += IK.sec(t('stall.sec_compare')) + fitsHtml(fits, b.to);
  const short = b.facts.short, name = itemName(o.item);
  let foot = IK.sec(t('stall.sec_purchase')) + '<div class="sp-qty" role="group" aria-label="' + esc(t('stall.quantity')) + '">'
    + qtysOf(o).map((n) => '<button type="button" class="hh-seg" data-hs-act="qty" data-n="' + n + '" aria-pressed="' + (n === b.n) + '">' + n + '</button>').join('') + '</div>'
    + pairsHtml([[t('stall.total'), gold(b.total), { tone: 'gold' }], short ? [t('stall.gold_needed'), gold(short), { tone: 'loss' }] : [t('stall.gold_left'), gold((st.gold || 0) - b.total)],
      [t('stall.owned'), whole(held)], gear && heroesOf(ctx).length > 1 ? [t('stall.goes_to'), nameOf(b.to) || ''] : ['', '']]);
  foot += '<div class="sp-acts">' + IK.btn(b.n > 1 ? t('stall.buy_many', { n: b.n, price: gold(b.total) }) : t('stall.buy_one', { price: gold(b.total) }), { act: 'buy', primary: !b.ready.length, off: sc.pending || b.facts.off, attrs: { 'data-offer': o.offer, 'data-off-why': b.facts.why, 'aria-label': name } })
    + (gear ? IK.btn(t('widgets.equip_upgrades'), { act: 'equip-picked', primary: b.ready.length > 0, off: sc.pending || !b.ready.length })
      : seed ? IK.btn(t('stall.open_farm'), { attrs: { 'data-hs-goto': gotoKey(targetOf({ kind: 'farm' })) } }) : '') + '</div>' + saidHtml(sc.msg);
  return { pan, foot };
}

/** The question for what the counter would buy now, or null when it would buy nothing: the picked ware, else every upgrade (`total` what it spends). */
export function buyAskOf(ctx, st, view) {
  const o = st.shop && view.pick ? st.shop.offers.find((x) => x.offer === view.pick) : null;
  const all = o ? null : partyWants(ctx, st).plan, b = o ? buyingOf(ctx, st, view, o, o.kind === 'gear' ? fitsOf(heroesOf(ctx), o.item) : null) : null;
  if (b ? b.facts.off : !all) return null;
  const total = b ? b.total : all.total, price = gold(total), rows = [[t('stall.gold_left'), gold((st.gold || 0) - total)]];
  return { key: b ? o.offer + ':' + b.n + ':' + b.to.slot : 'party', total, yes: t('stall.buy'), rows: b && o.kind === 'gear' && heroesOf(ctx).length > 1 ? rows.concat([[t('stall.goes_to'), nameOf(b.to) || '']]) : rows,
    q: b ? t(b.n > 1 ? 'stall.ask_many' : 'stall.ask_one', { item: itemName(o.item), n: b.n, price }) : t('stall.ask_all', { price }) };
}

/** Draw the counter for the Buy side. */
export function patchCounter(host, ctx, st, sc, view) {
  const o = st.shop && view.pick ? st.shop.offers.find((x) => x.offer === view.pick) : null, w = o ? null : mountPicked(ctx.character, view);
  markup(host.querySelector('.sp-stage'), stageHtml(ctx, st, view, o ? o.item : null));
  cls(host, 'is-picked', !!(o || w)); lowCounter(host);
  const { pan, foot } = o ? pickedHtml(ctx, st, sc, view, o) : w ? mountPickedHtml(ctx, st, sc, w, headHtml) : restHtml(ctx, st, sc);
  markup(host.querySelector('.sp-pan'), pan);
  const ask = !w && sc.ask && !sc.pending ? buyAskOf(ctx, st, view) : null, stands = !!ask && JSON.stringify(ask) === sc.ask.said;
  if (!w && sc.ask && !stands && !sc.pending) sc.ask = null;   // something about it moved: it is asked again
  markup(host.querySelector('.sp-foot'), stands ? askHtml(ask) : foot);
  if (w) paintMounts(host, ctx.doc);
}
