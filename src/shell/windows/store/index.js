// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/store/index.js — THE STORE: what real money buys (src/data/paid-shop.js), under the new interface.
//
// Five tabs: Founder Packs (./packs.js), Looks (./looks.js), and here Premium, the Founders' Stone and Purchases. Everything drawn is the server's last
// answer (src/session/paid-shop.js); it is read again each time the window opens, and while a payment is being waited for.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/store.js';
import '../../../data/text/late/annex.js';
import { NAME_COLOR_FROM_TIER, PREMIUM_START_DAYS, SHOP_LOOKS, SHOP_PREMIUM, SHOP_TIERS, usd } from '../../../data/paid-shop.js';
import { OUTFITS } from '../../../data/hunt-outfits.js';
import { STAMINA_MAX_MS } from '../../../data/hunt-sessions.js';
import { storeOf } from '../../../session/paid-shop.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, markup, text } from '../../../render/paint.js';
import { localDay, whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { refusalWords, runIntent, sayOff } from '../../intent-words.js';
import { TURN } from '../wardrobe.js';
import { days, nameOf, offerOf, sellHtml, termsRows } from './parts.js';
import { packsHtml, patchPacks, stage, stageHtml } from './packs.js';
import { looksHtml, patchLooks, pickedOf } from './looks.js';

const TABS = Object.freeze(['packs', 'looks', 'premium', 'stone', 'log']);
const BLOCK = SHOP_PREMIUM[0];
const SCRATCH = new WeakMap();   // the shell's window manager -> what the window shows: { tab, pack, look, dir, ask, agree, pending, msg }
const scratch = (ctx) => { let s = SCRATCH.get(ctx.wm); if (!s) { s = { tab: 'packs', pack: 0, look: '', dir: 0, ask: null, agree: false, pending: false, msg: '', stone: null }; SCRATCH.set(ctx.wm, s); } return s; };
const key = () => globalThis.crypto.randomUUID();

/* ── PREMIUM ── */
const startable = (p) => (p.days >= 2 * PREMIUM_START_DAYS ? PREMIUM_START_DAYS : p.days);
function premiumHtml(store, sc) {
  const shop = store.shop, p = shop.premium, hours = (ms) => t('store.hours', { n: ms / 3600000 }), offer = offerOf(shop, BLOCK.id), n = startable(p);
  const status = p.free_now ? t('store.free_now') : p.until ? t('store.active_until', { date: localDay(Date.parse(p.until)) }) : t('store.not_active');
  return '<div class="st-page-two"><div>' + IK.sec(t('store.premium')) + IK.row(t('store.status'), status, { tone: p.until || p.free_now ? 'gain' : '', cls: 'is-long' }) + IK.row(t('store.unstarted'), days(p.days)) + (p.used ? IK.row(t('store.used'), '\u2212' + days(p.used)) : '')
    + (n > 0 && !p.free_now ? '<div class="st-acts">' + IK.btn(t('store.start', { count: n, n: whole(n) }), { act: 'st-start', primary: true, off: sc.pending }) + '</div>' : '') + '</div>'
    + '<div>' + IK.sec(t('store.includes')) + IK.row(t('store.stamina'), hours(STAMINA_MAX_MS.premium)) + IK.row(t('store.store_looks'), t('store.all_looks')) + IK.row(t('store.analyzer'), t('store.analyzer_v')) + IK.row(t('store.used_by'), t('store.every_hero')) + '</div>'
    + (offer ? '<div>' + IK.sec(nameOf(BLOCK.id)) + (asking(store, sc) ? '' : IK.row(t('store.price'), usd(offer.cents), { tone: 'gold' }) + termsRows()) + '<div class="st-foot">' + sellHtml(store, sc, BLOCK.id, t('store.buy', { price: usd(offer.cents) })) + '</div></div>' : '') + '</div>';
}
/* the looks an active Premium lets every hero wear, round the hearth */
const SHOWN = SHOP_LOOKS.map((l) => OUTFITS[l.look]);
const asking = (store, sc) => (sc.ask && sc.ask.id === BLOCK.id) || (store.waiting && store.waiting.product === BLOCK.id);
function patchPremium(page, ctx, store, sc, again) {
  markup(page, '<div class="st-band">' + stageHtml('') + '</div><div class="st-under"></div>');
  markup(page.querySelector('.st-under'), premiumHtml(store, sc));
  stage(page, ctx, sc, SHOP_TIERS.length, SHOWN, again);
}

/* ── THE FOUNDERS' STONE: the names their owners put there, cut under each pack, the highest first ── */
function stoneHtml(sc) {
  if (!sc.stone) return '<p class="st-none">' + esc(t('store.loading')) + '</p>';
  const by = SHOP_TIERS.filter((r) => r.title).reverse().map((r) => ({ r, names: sc.stone.filter((x) => x.tier === r.tier) })).filter((g) => g.names.length);
  return '<div class="st-slab"><div class="st-cut">' + (by.map(({ r, names }) => '<section><h3>' + esc(nameOf(r.id)) + '</h3><p>' + names.map((x) => '<span' + (r.tier >= NAME_COLOR_FROM_TIER ? ' data-founder="' + r.tier + '"' : '') + '>' + esc(x.name) + '</span>').join('') + '</p></section>').join('')
    || '<p class="st-none">' + esc(t('store.stone_none')) + '</p>') + '</div></div>';
}

/* ── PURCHASES ── */
const STATES = Object.freeze({ paid: 'store.paid', refunded: 'store.refunded', disputed: 'store.disputed', unusable: 'store.returned' });
function logHtml(shop) {
  if (!shop.log.length) return '<p class="st-none">' + esc(t('store.log_none')) + '</p>';
  return '<table class="st-log"><thead><tr>' + ['store.date', 'store.item', 'store.price', 'store.state'].map((k) => '<th scope="col">' + esc(t(k)) + '</th>').join('') + '</tr></thead><tbody>'
    + shop.log.map((r) => '<tr data-state="' + esc(r.status) + '"><td>' + esc(localDay(Date.parse(r.at))) + '</td><td>' + esc(nameOf(r.product)) + '</td><td>' + esc(usd(r.cents)) + '</td><td>' + esc(STATES[r.status] ? t(STATES[r.status]) : '') + '</td></tr>').join('') + '</tbody></table>';
}

/* ── THE WINDOW ── */
export function renderStore() {
  return '<div class="st"><div class="st-top">' + IK.tabs(TABS.map((k) => IK.tab(t('store.tab_' + k), { act: 'st-tab', attrs: { 'data-tab': k } })).join('')) + '</div><div class="st-page"></div><p class="st-said" role="status" aria-live="polite"></p></div>';
}

renderStore.patch = function patchStore(body, ctx) {
  const root = body.querySelector('.st'), sc = scratch(ctx), again = () => ctx.refresh('store');
  if (!root || !ctx.account || !ctx.character) return;
  const store = storeOf(ctx.account);
  if (!root.hasAttribute('data-live')) {
    attr(root, 'data-live', '');
    const off = store.subscribe(() => { if (root.isConnected) again(); else off(); });
    store.read();
  }
  for (const b of root.querySelectorAll('.ik-tab')) { const on = b.getAttribute('data-tab') === sc.tab; b.classList.toggle('is-on', on); attr(b, 'aria-selected', String(on)); }
  attr(root, 'data-tab', sc.tab);
  const page = root.querySelector('.st-page'), shop = store.shop;
  if (sc.ask) { const o = offerOf(shop, sc.ask.id); if (!o || o.why || o.cents !== sc.ask.cents) sc.ask = null; }
  if (!shop) markup(page, '<p class="st-none">' + esc(store.error ? refusalWords(store.error) : t('store.loading')) + '</p>');
  else if (sc.tab === 'packs') { markup(page, packsHtml()); patchPacks(page, ctx, store, sc, again); }
  else if (sc.tab === 'looks') { markup(page, looksHtml()); patchLooks(page, ctx, store, sc, again); }
  else if (sc.tab === 'premium') patchPremium(page, ctx, store, sc, again);
  else if (sc.tab === 'stone') {
    if (sc.stoneAt !== shop.version) { sc.stoneAt = shop.version; store.stone().then((names) => { sc.stone = names || sc.stone || []; again(); }); }
    markup(page, stoneHtml(sc));
  } else markup(page, logHtml(shop));
  text(root.querySelector('.st-said'), sc.msg);
};

renderStore.events = Object.freeze(['input', 'pointerdown']);
renderStore.act = function actStore(ctx, body, action, ev, el) {
  const sc = scratch(ctx), again = () => ctx.refresh('store'), cs = ctx.character;
  if (!ctx.account || !cs) return false;
  const store = storeOf(ctx.account), shop = store.shop;
  if (ev.type === 'pointerdown') { const why = el.disabled && !sc.pending ? el.getAttribute('data-off-why') : null; if (why) sayOff(sc, again, why); return false; }
  if (ev.type === 'input') { if (action === 'st-agree') { sc.agree = el.checked; again(); } return false; }
  if (ev.type !== 'click' || action === 'st-agree') return false;
  const leaveAsk = () => { sc.ask = null; sc.agree = false; sc.msg = ''; };
  if (action === 'st-tab') { sc.tab = el.getAttribute('data-tab'); leaveAsk(); again(); return true; }
  if (!shop || sc.pending) return false;
  if (action === 'st-pack') { sc.pack = Number(el.getAttribute('data-tier')); leaveAsk(); again(); return true; }
  if (action === 'st-look') { sc.look = el.getAttribute('data-id'); leaveAsk(); again(); return true; }
  if (action === 'st-turn') { sc.dir = (sc.dir + 1) % TURN.length; again(); return true; }
  if (action === 'st-back') { leaveAsk(); again(); return true; }
  if (action === 'st-stop') { store.stopWaiting(); return true; }
  if (action === 'st-buy') { const o = offerOf(shop, el.getAttribute('data-id')); leaveAsk(); if (o && !o.why) sc.ask = { id: o.id, cents: o.cents, idem: key() }; again(); return true; }
  if (action === 'st-pay') {
    const ask = sc.ask;
    if (!ask || !sc.agree) return true;
    runIntent(sc, again, () => store.buy(ask.id, ask.cents, true, ask.idem), t('store.opening'), () => '', cs).then((r) => { if (r.ok) { sc.ask = null; sc.agree = false; again(); } });
    return true;
  }
  if (action === 'st-start') { runIntent(sc, again, () => store.startPremium(cs, key()), '', () => t('store.started'), cs); return true; }
  if (action === 'st-show') { const what = el.getAttribute('data-what'), on = el.getAttribute('data-on') === '1'; runIntent(sc, again, () => store.show(cs, what, on, key()), '', () => t('store.saved'), cs); return true; }
  if (action === 'st-wear' || action === 'st-off') {
    const p = pickedOf(ctx, store, sc), on = action === 'st-wear';
    if (!(on ? p.facts.canEquip : p.facts.canTakeOff)) return true;
    runIntent(sc, again, () => cs.saveOutfit(on ? p.row.look : null), '', () => t(on ? 'store.equipped' : 'store.removed', { look: p.facts.label }), cs);
    return true;
  }
  return false;
};
