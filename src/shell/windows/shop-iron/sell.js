// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/sell.js — THE SELL TRAY (?ui=iron): the viewed hero's Inventory laid out by kind with what the store pays under
// each, and the counter that sells it: the picked thing, how many, for how much; with nothing picked, the spare gear in one press and today's limits.
//
// Every price is the server's (the `shop` section's bids, a Rare's own `sell`), every sale one intent at it: `vendor_sell_many` for a stack
// (bag-model.js sellPlan, the server's limits in it), `hr_piece_sell` for a Rare and `hr_piece_sell_many` for several (sell-rares.js). Gear, a valuable, a Rare and every bulk sale ask first;
// a plain stack goes at the press, its count and price on the button. Locked things and what the store does not buy stand with no sale.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import '../../../data/text/late/stall.js';
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { gold, whole } from '../../../render/format.js';
import { cls, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { heroTitle } from '../../hero-title.js';
import { bagOf } from '../../../session/item-sections.js';
import { homeOf, chestsOf } from '../../../session/home-sections.js';
import { sellPiece, sellPieces, lockPieces } from '../../../session/piece-intents.js';
import { piecesOf } from '../../../session/piece-sections.js';
import { salvageRares, yieldOf } from '../../../session/salvage.js';
import { busyWords, forWords, gotWords, isSalvage } from '../../salvage-words.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { kindOf, lootSale, saleMoved, saleTerms, sellPlan, upgradeNeeds } from '../../bag-model.js';
import { spareOf } from '../../loot-for.js';
import { countWords, gearRead, useOfSquare } from '../../gear-use.js';
import { iconOf, marksHtml, paintFaces, useWords } from '../../widgets/gear-marks.js';
import { pieceName, standingWord, traitRules, levelWords, titleOf } from '../../piece-words.js';
import { playOf, signatureRuleOf } from '../../item-lore.js';
import { runIntent, storeWords } from '../../intent-words.js';
import { pieceSales, spareNames } from '../shop.js';
import { t } from '../../../render/player-text.js';
import { askHtml, dayLeftWords, heroesOf, lowCounter, pairsHtml, saidHtml } from './parts.js';
import { effectsOf } from '../inventory/item-facts.js';
import { copiesOf } from '../inventory/rare-picks.js';
import { fitsOf, fitsHtml } from './compare.js';
import { headHtml, stageHtml, statsHtml } from './counter.js';
import { groupOf, levelOfItem, typeLine, typeWords, SELL_GROUPS } from './kinds.js';
import { openRest } from '../../open-rest.js';
import { lockSaid } from '../../rule-words.js';
import { speak } from './say.js';
import { actMany, manyAsk, manyHtml, pickRare, pickedOf, rareStacks, startHtml } from './sell-rares.js';

/* a sale of these asks first: what is hard to get back */
const asksFirst = (id) => !!(ITEMS[id] || {}).slot || kindOf(id) === 'rare';
const isLocked = (st, id) => !!st.rules && st.rules.locked.has(id);

/** The amounts a stack is sold in: 1, 10, half, all, each once. Pure. */
export const amountsOf = (qty) => [...new Set([1, 10, Math.floor(qty / 2), qty].filter((n) => n >= 1 && n <= qty))].sort((a, b) => a - b);

/** One stack's sale of `n`: the plan the press sends (bag-model.js sellPlan). Pure. */
export const stackPlan = (st, id, n) => sellPlan([{ id, qty: n }], [id], saleTerms(st.rules, st.shop));

const socket = (ctx, item, given) => {
  const x = typeof item === 'string' ? { id: item } : { id: item.base, piece: item }, use = useOfSquare(gearRead(ctx), ctx.character, x), o = { ...given, x, use, marks: marksHtml(ctx, ctx.character, x, use) };
  return '<span class="sp-lot' + (o.off ? ' is-off' : '') + '"><button type="button" class="ik-sock' + (o.marks ? ' has-gm' : '') + (o.use.use === 'spare' ? ' is-spare' : '') + (o.on ? ' is-sel' : '') + '" data-hs-act="good" data-good="' + esc(o.key) + '" data-item="' + esc(o.id) + '" aria-pressed="' + o.on + '" aria-label="' + esc(o.name + useWords(o.use) + ', ' + o.tag) + '">'
  + '<span class="hw-ico">' + itemIconHtml(ctx.glyphs, iconOf(o.x)) + '</span>' + o.marks + (o.q > 1 ? '<span class="ik-q">' + (o.part ? whole(o.part) + '/' + whole(o.q) : countWords(!!o.marks, whole(o.q))) + '</span>' : '') + (o.locked ? '<i class="sp-lk"></i>' : '') + '</button><span class="sp-tag">' + esc(o.tag) + '</span></span>';
};

/** The tray: { groups: [head, html], picked } of what the hero holds. */
function trayHtml(ctx, st, view, sales) {
  const bids = st.shop ? st.shop.bids : new Map();
  const rares = rareStacks(sales).map((s) => { const n = pickedOf(view, s), p = s.head;
    return socket(ctx, p, { key: s.key, id: p.base, on: view.good ? s.all.some((x) => view.good === 'piece:' + x.piece.id) : n > 0, q: s.n, part: n < s.n ? n : 0, locked: s.locked, off: s.locked || s.price === null, name: pieceName(p) + (s.n > 1 ? ' ×' + whole(s.n) : ''), tag: s.locked ? t('stall.locked') : s.price === null ? t('stall.no_price') : gold(s.price * s.n) }); });
  const lots = SELL_GROUPS.map(([g, head]) => [t(head), st.items.filter((r) => groupOf(r.id) === g).map((r) => {
    const locked = isLocked(st, r.id), pays = bids.has(r.id);
    return socket(ctx, r.id, { key: 'item:' + r.id, id: r.id, on: view.good === 'item:' + r.id, q: r.qty, locked, off: locked || !pays, name: itemName(r.id), tag: locked ? t('stall.locked') : pays ? gold(bids.get(r.id) * r.qty) : t('stall.no_price') });
  })]);
  const html = [[t('stall.g_rares'), rares]].concat(lots).filter(([, l]) => l.length).map(([head, l]) => IK.sec(head) + '<div class="sp-lots">' + l.join('') + '</div>').join('');
  return html || '<p class="sp-note">' + esc(t(st.shop ? 'stall.empty' : 'stall.reading')) + '</p>';
}

/* the Rares' daily count only where it means something: the server works it out for an account that owns one, and sends 0 to every other (town review T39) */
const holdsRares = (cs) => { const sec = piecesOf(cs); return !!sec && sec.pieces.length + sec.sealed.length > 0; };
const limitRows = (st, sales) => (st.shop && st.shop.store ? [[t('stall.town_goods'), gold(st.shop.store.left)]] : []).concat(sales.left > 0 || holdsRares(st.cs) ? [[t('stall.g_rares'), whole(sales.left)]] : []);

/* NOTHING PICKED: the junk, the spare gear, today's limits */
function restHtml(ctx, st, sc, sales) {
  const spare = spareOf(ctx.character, st.items, st.rules, st.shop, ctx.peers && ctx.peers());
  const junk = lootSale(st.items, st.rules, st.shop, upgradeNeeds(homeOf(st.cs), chestsOf(st.cs)));
  const shown = ctx.doc.defaultView && ctx.doc.defaultView.innerHeight < 900 ? 3 : 5;   // a short screen lists fewer, so nothing below them scrolls away
  const each = spare.lines.slice(0, shown).map((l) => '<div class="sp-line"><span class="ik-sock v0"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, l.item) + '</span></span><b>' + esc(itemName(l.item)) + (l.qty > 1 ? ' ×' + whole(l.qty) : '') + '</b><span class="ik-gold">' + gold(stackPlan(st, l.item, l.qty).total) + '</span></div>').join('');
  const more = spare.lines.length - shown, end = dayLeftWords(st.cs);
  const pan = IK.sec(heroTitle(ctx, t('stall.sec_spare'))) + (each || IK.row(t('stall.sec_spare'), t('stall.none'))) + (more > 0 ? '<p class="sp-note">' + esc(t('stall.more_pieces', { count: more })) + '</p>' : '')
    + IK.row(t('stall.kept'), t('stall.kept_list'));
  /* the sale's press and its answer stand under the list, not in it: on a low screen the list scrolled it away (1366x641) */
  const acts = saidHtml(sc.msg) + '<div class="sp-acts">' + IK.btn(spare.lines.length ? t('stall.sell_spare', { price: gold(spare.total) }) : t('stall.sell_spare_none'), { act: 'sell-spare', primary: spare.lines.length > 0, off: sc.pending || !spare.lines.length, cls: 'is-wide' })
    + (junk.lines.length ? IK.btn(t('shop.sell_junk_for', { total: gold(junk.total) }), { act: 'sell-loot', off: sc.pending, cls: 'is-wide' }) : '') + startHtml(ctx, sc, sales) + '</div>';
  return { item: null, pan, foot: acts + IK.sec(t('stall.sec_left')) + limitRows(st, sales).map(([k, v]) => IK.row(k, v)).join('') + (end ? IK.row(t('stall.resets_in'), end) : '') };
}

const amountsHtml = (amounts, n, all) => '<div class="sp-qty" role="group" aria-label="' + esc(t('stall.quantity')) + '">' + amounts.map((a) => '<button type="button" class="hh-seg" data-hs-act="amt" data-n="' + a + '" aria-pressed="' + (a === n) + '">'
  + (a === all ? esc(t('stall.all')) : whole(a)) + '</button>').join('') + '</div>';

/* A STACK PICKED */
function stackHtml(ctx, st, sc, view, r) {
  const id = r.id, bids = st.shop ? st.shop.bids : new Map(), locked = isLocked(st, id), pays = bids.has(id), n = Math.max(1, Math.min(view.amt || r.qty, r.qty));
  const plan = locked || !pays ? null : stackPlan(st, id, n), take = plan && plan.lines.length ? plan.lines[0].qty : 0, lv = levelOfItem(id), gear = !!(ITEMS[id] || {}).slot;
  const pan = headHtml(itemName(id), typeLine(id, lv), t('stall.sec_spare')) + statsHtml(id) + (gear ? '' : pairsHtml(effectsOf(id)))
    + (gear ? IK.sec(t('stall.sec_compare')) + fitsHtml(fitsOf(heroesOf(ctx), id), null) : '');
  const amounts = amountsOf(r.qty);
  const why = locked ? t('stall.unlock_first') : !pays ? t('stall.nothing') : !take ? storeWords(st.shop && st.shop.store) : '';
  const foot = IK.sec(t('stall.sec_sale')) + (r.qty > 1 && plan ? amountsHtml(amounts, n, r.qty) + IK.row(t('stall.quantity'), t('stall.of', { n: whole(take || n), total: whole(r.qty) })) : '')
    + IK.row(t('stall.shop_pays'), why || gold(plan.total), { tone: why ? '' : 'gold' }) + (plan && plan.town > 0 && st.shop.store ? IK.row(t('stall.goods_left'), gold(st.shop.store.left)) : '')
    + '<div class="sp-acts">' + IK.btn(take ? t('stall.sell_for', { price: gold(plan.total) }) : t('stall.sell'), { act: 'sell', primary: take > 0, off: sc.pending || !take, attrs: { 'data-item': id, 'data-off-why': why || null } })
    + IK.btn(t(locked ? 'stall.unlock' : 'stall.lock'), { act: 'lock', off: sc.pending || !st.rules, attrs: { 'data-item': id } }) + '</div>' + saidHtml(sc.msg);
  return { item: id, pan, foot };
}

/* A RARE PICKED: its own numbers, and what each Trait or its Signature does, so nothing is sold by a name alone */
const rulesOf = (p, cs) => (p.signature ? [{ head: t('details.signature'), text: signatureRuleOf(p.base, p, playOf(cs)) }] : traitRules(p)).filter((r) => r.text);
/* `alike`: the square's Rares; more than one is sold by the amount picked, one to begin with */
function rareHtml(ctx, st, sc, view, s, alike, sales) {
  const n = Math.min(view.amt || 1, alike.length, Math.max(1, sales.left)), amounts = s.why ? [] : amountsOf(alike.length).filter((a) => a <= sales.left);
  const p = s.piece, m = Math.min(view.amt || 1, alike.length), salv = isSalvage(st.cs, [p]) ? copiesOf(alike, p).slice(-m) : [], pan = headHtml(pieceName(p), standingWord(p) + ' ' + typeWords(p.base) + (levelWords(p) ? ' · ' + levelWords(p) : ''), t('stall.sec_spare'), ' is-' + p.rarity)
    + statsHtml(p.base, p) + rulesOf(p, st.cs).map((r) => '<p class="sp-desc"><b>' + esc(r.head) + '</b> ' + esc(r.text) + '</p>').join('');
  const foot = IK.sec(t('stall.sec_sale')) + (amounts.length > 1 ? amountsHtml(amounts, n, alike.length) : '')
    + pairsHtml([[t('stall.shop_pays'), p.locked ? t('stall.unlock_first') : s.price === null ? t('stall.nothing') : gold(s.price * n), { tone: p.locked || s.price === null ? '' : 'gold' }], [t('stall.rares_left'), whole(sales.left)]])
    + '<div class="sp-acts">' + IK.btn(s.why ? t('stall.sell') : t('stall.sell_for', { price: gold(s.price * n) }), { act: 'sell-piece', primary: !s.why, cls: salv.length && !p.locked ? 'is-wide' : '', off: sc.pending || !!s.why, attrs: { 'data-piece': p.id, 'data-n': n, 'data-off-why': s.why } })
    + (salv.length && !p.locked ? IK.btn(forWords(st.cs, salv), { act: 'salvage-piece', off: sc.pending, cls: 'is-wide', attrs: { 'data-piece': p.id, 'data-n': m } }) : '')
    + IK.btn(t(p.locked ? 'stall.unlock' : 'stall.lock'), { act: 'lock', off: sc.pending, attrs: { 'data-piece': p.id } }) + '</div>' + saidHtml(sc.msg || (p.locked ? '' : s.why));
  return { item: p, pan, foot };
}

/* the question a sale asks, from the sale held (`sc.confirm`), or null when it no longer stands as asked */
function askOf(st, sc, sales) {
  const c = sc.confirm;
  if (!c) return null;
  if (c.rares) return manyAsk(c, sales, st.cs);
  if (c.piece) {
    const s = sales.pieces.find((x) => x.piece.id === c.piece);
    return s && !s.why && s.price === c.total ? { q: t('stall.sell_ask', { item: pieceName(s.piece), price: gold(c.total) }), rows: [[t('stall.rares_left'), whole(sales.left)]], yes: t('stall.sell') } : null;
  }
  if (saleMoved(c, st.items, st.shop ? st.shop.bids : new Map(), st.shop ? st.shop.store : null)) return null;
  const q = c.spare ? t('stall.spare_ask', { count: c.lines.reduce((n, l) => n + l.qty, 0), price: gold(c.total) }) : c.junk ? t('stall.junk_ask', { count: c.lines.length, price: gold(c.total) })
    : t('stall.sell_ask', { item: itemName(c.lines[0].item) + (c.lines[0].qty > 1 ? ' ×' + whole(c.lines[0].qty) : ''), price: gold(c.total) });
  return { q, note: c.spare ? spareNames(c.lines) : '', yes: t('stall.sell') };
}

/** Draw the tray (`box`) and the counter (`host`) for the Sell side. */
export function patchSell(box, host, ctx, st, sc, view) {
  const sales = pieceSales(st.cs), [kind, id] = [String(view.good || '').split(':')[0], String(view.good || '').slice(String(view.good || '').indexOf(':') + 1)];
  const piece = kind === 'piece' ? sales.pieces.find((s) => s.piece.id === id) : null, stack = kind === 'item' ? st.items.find((r) => r.id === id) : null;
  if (!piece && !stack) view.good = null;
  if (sales.pieces.length) openRest(ctx, 'shop');   // which Rares are spare is every hero's question
  const alike = piece ? rareStacks(sales).find((s) => s.all.includes(piece)).all.map((s) => s.piece) : [];
  markup(box, trayHtml(ctx, st, view, sales));
  paintFaces(box, ctx);
  const out = piece ? rareHtml(ctx, st, sc, view, piece, alike, sales) : stack ? stackHtml(ctx, st, sc, view, stack) : view.rares ? manyHtml(ctx, sc, view, sales) : restHtml(ctx, st, sc, sales);
  const ask = sc.pending ? null : askOf(st, sc, sales);
  if (!ask && !sc.pending) sc.confirm = null;
  markup(host.querySelector('.sp-stage'), stageHtml(ctx, st, view, out.item));
  cls(host, 'is-picked', !!out.item); lowCounter(host);
  markup(host.querySelector('.sp-pan'), out.pan);
  markup(host.querySelector('.sp-foot'), ask ? askHtml(ask) : out.foot);
}

/* ONE SALE: the plan as it was shown (a stack, the spare gear, the junk) or a Rare at its price */
function sellNow(ctx, st, sc, view, repaint, c) {
  const cs = st.cs;
  sc.confirm = null;
  sc.msgAt = null;
  if (c.rares) {
    const ask = manyAsk(c, pieceSales(cs), cs);
    if (!ask) { repaint(); return; }
    if (c.salvage) {
      const got = yieldOf(cs, ask.list);
      runIntent(sc, repaint, () => salvageRares(ctx.account, cs, ask.list), busyWords(), () => gotWords(got, cs), cs).then((r) => { if (r && r.ok) { view.rares = null; repaint(); } });
      return;
    }
    runIntent(sc, repaint, () => sellPieces(ctx.account, cs, ask.list), t('bag.selling'), () => t('stall.sold_all', { price: gold(c.total) }), cs)
      .then((r) => { if (r && r.ok) { view.rares = null; speak(view, 'rare', repaint); repaint(); } });
    return;
  }
  if (c.piece) {
    const s = pieceSales(cs).pieces.find((x) => x.piece.id === c.piece);
    if (!s || s.why || s.price !== c.total) { repaint(); return; }
    runIntent(sc, repaint, () => sellPiece(ctx.account, cs, s.piece), t('bag.selling'), () => t('stall.sold_one', { item: pieceName(s.piece), price: gold(s.price) }), cs)
      .then((r) => { if (r && r.ok) speak(view, 'rare', repaint); });
    return;
  }
  const one = c.lines.length === 1 && !c.spare && !c.junk ? c.lines[0] : null;
  runIntent(sc, repaint, () => cs.edgeIntent('vendor_sell_many', { lines: c.lines }), t('town.selling'), (r) => {
    const price = gold(r && Number.isSafeInteger(r.paid) ? r.paid : c.total);
    return one ? t(one.qty > 1 ? 'stall.sold_many' : 'stall.sold_one', { item: itemName(one.item), n: whole(one.qty), price }) : t('stall.sold_all', { price });
  }, cs);
}

/** The Sell side's presses; true when one was its own. */
export function actSell(ctx, st, sc, view, action, el, repaint, ev) {
  const cs = st.cs;
  if (actMany(ctx, sc, view, pieceSales(cs), action, repaint)) return true;
  if (action === 'good' && pickRare(view, rareStacks(pieceSales(cs)), el.getAttribute('data-good'), ev)) { sc.confirm = null; sc.msg = ''; repaint(); return true; }
  if (action === 'good') { const k = el.getAttribute('data-good'); view.good = view.good === k ? null : k; view.amt = null; sc.confirm = null; sc.msg = ''; repaint(); return true; }
  if (action === 'amt') { view.amt = Number(el.getAttribute('data-n')) || null; repaint(); return true; }
  if (action === 'confirm-no') { sc.confirm = null; repaint(); return true; }
  if (action === 'confirm-yes') { if (sc.confirm && askOf(st, sc, pieceSales(cs))) sellNow(ctx, st, sc, view, repaint, sc.confirm); else { sc.confirm = null; repaint(); } return true; }
  if (action === 'sell-piece') {
    const s = pieceSales(cs).pieces.find((x) => x.piece.id === el.getAttribute('data-piece'));
    /* several alike: the others first, so the counter stays on the one it shows until the last */
    const n = Number(el.getAttribute('data-n')) || 1, rares = s && n > 1 ? copiesOf(pieceSales(cs).pieces.map((x) => x.piece), s.piece).slice(0, n) : [];
    sc.confirm = !s || s.why ? null : rares.length > 1 ? { rares: rares.map((p) => p.id), total: rares.reduce((sum, p) => sum + p.sell, 0) } : { piece: s.piece.id, total: s.price };
    repaint();
    return true;
  }
  if (action === 'salvage-piece') {
    const all = pieceSales(cs).pieces.map((x) => x.piece), p = all.find((x) => x.id === el.getAttribute('data-piece')), n = Number(el.getAttribute('data-n')) || 1;
    sc.confirm = p && !p.locked && isSalvage(cs, [p]) ? { rares: copiesOf(all, p).slice(0, n).map((x) => x.id), salvage: true } : null;
    repaint();
    return true;
  }
  if (action === 'lock' && el.hasAttribute('data-piece')) {
    const s = pieceSales(cs).pieces.find((x) => x.piece.id === el.getAttribute('data-piece')), on = !!s && !s.piece.locked;
    if (s) runIntent(sc, repaint, () => lockPieces(ctx.account, cs, copiesOf(pieceSales(cs).pieces.map((x) => x.piece), s.piece), on), t(on ? 'stall.locking' : 'stall.unlocking'), () => t(on ? 'stall.locked_done' : 'stall.unlocked_done', { item: pieceName(s.piece) }), cs);
    return true;
  }
  if (action === 'lock') {
    const id = el.getAttribute('data-item'), on = !isLocked(st, id);
    runIntent(sc, repaint, () => cs.lockItem(id, on), t(on ? 'stall.locking' : 'stall.unlocking'), () => lockSaid(ctx.account, t(on ? 'stall.locked_done' : 'stall.unlocked_done', { item: itemName(id) })), cs);
    return true;
  }
  if (action === 'sell') {
    const id = el.getAttribute('data-item'), r = (bagOf(cs) || []).find((x) => x.id === id), plan = r ? stackPlan(st, id, Math.max(1, Math.min(view.amt || r.qty, r.qty))) : null;
    if (!plan || !plan.lines.length) { repaint(); return true; }
    if (asksFirst(id)) { sc.confirm = plan; repaint(); } else sellNow(ctx, st, sc, view, repaint, plan);
    return true;
  }
  if (action === 'sell-spare' || action === 'sell-loot') {
    const plan = action === 'sell-spare' ? { ...spareOf(cs, st.items, st.rules, st.shop, ctx.peers && ctx.peers()), spare: true }
      : { ...lootSale(st.items, st.rules, st.shop, upgradeNeeds(homeOf(cs), chestsOf(cs))), junk: true };
    sc.confirm = plan.lines.length ? plan : null;
    repaint();
    return true;
  }
  return false;
}
