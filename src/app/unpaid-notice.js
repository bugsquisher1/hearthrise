// ════════════════════════════════════════════════════════════════════════
// src/app/unpaid-notice.js — THE FIRST SCREEN OF AN ACCOUNT THAT HAS NOT BOUGHT THE GAME (403 hr_unpaid, 2141-paid-shop.sql).
//
// Hearthrise and the Founder Packs, one to pick, with what it holds and its price; the terms to accept; then the payment page's own link while the server
// waits for the payment. When the server lets the account in, the page loads again and the player makes a hero. It works in both interfaces, so it wears the
// account screens' card (app.css) and one small sheet of its own (unpaid.css). Loaded only when that answer came (boot.js showClosed): nobody else pays for it.
// Every price and state is the server's (src/session/paid-shop.js); nothing here lets anyone in.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/store.js';
import { OUTFIT_ROWS } from '../data/outfits.js';
import { NAME_COLOR_FROM_TIER, REFUND_DAYS, SHOP_TIERS, tierLooks, usd } from '../data/paid-shop.js';
import { say } from '../data/lang.js';
import { listWords, whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { storeOf } from '../session/paid-shop.js';
import { refusalWords } from '../shell/intent-words.js';
import { lazySheet } from '../shell/lazy-sheet.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { AUTH_BRAND } from './sign-in.js';

const SHEET = lazySheet(new URL('../styles/unpaid.css', import.meta.url).href + new URL(import.meta.url).search, 'unpaid');
const row = (k, v) => '<div class="buy-row"><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>';
const days = (n) => t('store.days', { count: n, n: whole(n) });

const looksWords = (n) => { const all = tierLooks(n); return all.length > 5 ? t('store.every_look', { n: whole(all.length) }) : listWords(all.map((id) => OUTFIT_ROWS[id].label), 5); };
const holds = (p) => row(t('store.premium'), days(p.days)) + (p.title ? row(t('store.title'), say(p.title)) : '') + (p.looks.length || tierLooks(p.tier).length ? row(t('store.looks'), looksWords(p.tier)) : '')
  + (p.tier >= NAME_COLOR_FROM_TIER ? row(t('store.name_color'), t('store.with_title')) : '') + (p.title ? row(t('store.stone'), t('store.stone_v')) : '');

/**
 * Draw the screen in `root`.
 * @param {HTMLElement} root
 * @param {{ account: any, discord: string, reload: () => void }} o
 */
export function renderUnpaidNotice(root, o) {
  const store = storeOf(o.account), st = { pick: 1, agree: false, busy: false, msg: '', idem: '' };
  SHEET().catch(() => {});   // unstyled, it still sells
  root.innerHTML = '<main class="auth">' + AUTH_BRAND + '<div class="auth-card" data-unpaid-notice><h1 class="auth-title">' + esc(t('store.buy_game')) + '</h1><div class="buy"></div>'
    + '<p class="auth-message" role="status" aria-live="polite"></p><p class="auth-links"><a class="auth-link" href="' + esc(o.discord) + '" rel="noopener">' + say('Join the Discord') + '</a>'
    + '<button type="button" class="auth-link" data-app="sign-out">' + say('Sign out') + '</button></p></div></main>';
  const card = root.querySelector('[data-unpaid-notice]'), box = card.querySelector('.buy'), line = card.querySelector('.auth-message');

  function draw() {
    const shop = store.shop, w = store.waiting, said = st.msg || (!shop ? (store.error ? refusalWords(store.error) : t('store.loading')) : !shop.open ? t('store.closed') : '');
    line.textContent = said;
    if (shop && !shop.must_buy) { off(); o.reload(); return; }
    const offer = (p) => (shop ? shop.products.find((x) => x.id === p.id) : null) || null;
    const on = shop && shop.open ? SHOP_TIERS.filter((p) => offer(p)) : [], p = on.find((x) => x.tier === st.pick) || on[0];
    if (!p) { box.innerHTML = ''; return; }
    const now = offer(p), test = shop.mode === 'test' ? row(t('store.test'), t('store.test_v')) : '';
    const html = '<fieldset class="buy-list"' + (w || st.busy ? ' disabled' : '') + '><legend class="buy-hide">' + esc(t('store.item')) + '</legend>' + on.map((x) => { const f = offer(x);
      return '<label class="buy-pick"><input type="radio" name="buy" value="' + x.tier + '"' + (x === p ? ' checked' : '') + (f.why ? ' disabled' : '') + '><span>' + esc(x.id === 'game' ? t('store.game') : t('store.pack_' + x.id.slice(5))) + '</span><b>' + esc(f.why ? t(f.why === 'sold_out' ? 'store.sold_out' : f.why === 'ended' ? 'store.ended' : 'store.closed') : usd(f.cents)) + '</b></label>'; }).join('') + '</fieldset>'
      + '<dl class="buy-facts">' + holds(p) + (shop.premium.used ? row(t('store.used'), '\u2212' + days(shop.premium.used)) : '') + row(t('store.tax'), t('store.tax_v')) + row(t('store.refund'), days(REFUND_DAYS)) + test + '</dl>'
      + (w ? '<dl class="buy-facts">' + row(t('store.payment'), t('store.waiting')) + '</dl><a class="hh-tool is-primary auth-submit buy-go" href="' + esc(w.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t('store.open_page')) + '</a><button type="button" class="auth-link" data-buy="stop">' + esc(t('controls.cancel')) + '</button>'
        : '<label class="buy-agree"><input type="checkbox" data-buy="agree"' + (st.agree ? ' checked' : '') + '><span>' + esc(t('store.agree', { terms: '\u0001' })).replace('\u0001', '<a href="' + esc(say('legal/TERMS_OF_SERVICE.md')) + '" target="_blank" rel="noopener noreferrer">' + esc(t('store.terms')) + '</a>') + '</span></label>'
        + '<button type="button" class="hh-tool is-primary auth-submit" data-buy="go"' + (st.agree && !st.busy && !now.why ? '' : ' disabled') + '>' + esc(st.busy ? t('store.opening') : t('store.to_payment')) + '</button>');
    if (box.innerHTML === html || box.getAttribute('data-html') === html) return;
    const held = card.contains(card.ownerDocument.activeElement) ? card.ownerDocument.activeElement : null, by = held && (held.getAttribute('data-buy') ? '[data-buy="' + held.getAttribute('data-buy') + '"]' : held.getAttribute('name') ? '[name="buy"]:checked' : '');
    box.innerHTML = html;
    box.setAttribute('data-html', html);
    if (by && box.querySelector(by)) box.querySelector(by).focus();
  }

  const off = store.subscribe(() => { if (card.isConnected) draw(); else off(); });
  card.addEventListener('change', (e) => {
    const f = /** @type {HTMLInputElement} */ (e.target);
    if (f.name === 'buy') { st.pick = Number(f.value); st.msg = ''; st.idem = ''; draw(); }
    else if (f.getAttribute('data-buy') === 'agree') { st.agree = f.checked; draw(); }
  });
  card.addEventListener('click', async (e) => {
    const hit = /** @type {Element} */ (e.target).closest('button[data-buy]'), act = hit && hit.getAttribute('data-buy');
    if (act === 'stop') { store.stopWaiting(); return; }
    if (act !== 'go' || st.busy) return;
    const p = SHOP_TIERS.find((x) => x.tier === st.pick), now = store.shop && store.shop.products.find((x) => x.id === p.id);
    if (!now || now.why || !st.agree) return;
    st.busy = true; st.msg = ''; st.idem = st.idem || globalThis.crypto.randomUUID();
    draw();
    const r = await store.buy(p.id, now.cents, true, st.idem);
    st.busy = false;
    if (!r.ok) { st.msg = refusalWords(r.error, r.verb); st.idem = ''; }
    if (card.isConnected) draw();
  });
  draw();
  store.read();
}
