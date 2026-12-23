// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/services.js — THE SHOP'S SERVICES TAB: PREMIUM, STAMINA, BLESSINGS AND TEMPER (lane S2; Temper: ./temper-pane.js).
//
// Tyler 2026-10-25 ("Lets move services to the 'shop' menu"): no window of its own any more; the Shop
// (shop.js) shows this pane as its third tab, and R opens the Shop on it (src/data/shell-windows.js tabKeys).
// Two services the town sells, every number the SERVER's:
//   Stamina    the next hunting block as the server prices it (`time_blocks`,
//              1058-hunting-blocks.sql): the 2 h it adds, its gold, and how many
//              of today's are bought. Buy opens a confirmation with that price; one
//              press sends ONE hr_time_buy carrying the quoted price, which the server
//              refuses if its own price has changed. Never automatic.
//   Blessings  the three tiers (`blessings`): owned or not, each tier's price
//              at this character's level ("free until 30"), and that a death
//              uses them up. Only the next missing tier can be bought: ONE
//              hr_blessing_buy (tier, quoted price). A paid Blessing (and Bless all) asks
//              first with the server's price, as the stamina block does (audit 2026-11-29b B-10).
// A hero's name is changed on the Characters window (characters.js, a paid
// hr_hero_rename since 2026-12-04-hero-rename.sql), not here.
// Every control is off while an intent is in flight; nothing changes on
// screen until the re-read envelope says so.
// ════════════════════════════════════════════════════════════════════════
import { huntBlockOf, blessingsOf, goldOf } from '../../session/item-sections.js';
import { staminaOf, premiumOf, serverNowOf } from '../../session/hunt-sections.js';
import { homeOf } from '../../session/home-sections.js';
import { PROPERTY_TIERS } from '../../data/homestead-tiers.js';
import { timeRuleOf } from '../../session/time-sections.js';
import { premiumStatus, premiumGives } from '../premium-words.js';
import { staminaAskWords, staminaWhoWords } from '../widgets/stamina-buy.js';
import { text, cls, prop, rows, element } from '../../render/paint.js';
import { whole, gold, dayLeft, hoursWords as hoursText } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { moreHtml, showMore } from '../more.js';
import { runIntent } from '../intent-words.js';
import { t } from '../../render/player-text.js';
import { blessEveryHero, heroesToBless } from '../bless-all.js';
import { timeRuleHtml, patchTimeRule, actTimeRule } from './time-rule-pane.js';
import { holdAsks } from '../armed-ask.js';
/* Temper loads the first time the server sends its section (./temper-door.js) */
import { temperPaneHtml, patchTemperPane, actTemperPane } from './temper-door.js';

const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']);
/* A Blessing's name: "Blessing" when the server sells one, "Blessing II" among several (lane/level-costs, 2026-11-22). */
const blessName = (b, tier) => t('shop.bless_name', { count: b && b.tiers ? b.tiers.length : 0, n: ROMAN[tier] || String(tier) });
const SCRATCH = new WeakMap();
/* A CONFIRM IS THE QUESTION IT ASKED (QA pass 10 F4): `confirm` the stamina block's, in words (price and heroes), `blessAsk` { what, q }; another price, another hero
   covered, and it goes. Leaving the Shop, or this tab, ends both (armed-ask.js). */
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('shop', { confirm: null, blessAsk: null, pending: false, msg: '' }, { confirm: null, blessAsk: null }); SCRATCH.set(cs, s); } return s; };

/** The tab's skeleton (built once per opening of the Shop, inside its pane). */
export function servicesPaneHtml() {
  /* BLESSINGS FIRST (Tyler 2026-12-18 and the QoL audit: Premium, then a stamina price, stood over "Bless for free", which fell below the fold
     at 1366x657 and off a phone's first screen): what a Blessing is and its rows, then Stamina, Temper, and Premium last. Premium's lines
     are still each from the data that grants it (../premium-words.js). */
  return '<div class="hw-services">'
    + '<h3 class="hs-sub">' + t('town.blessings') + '</h3>'
    + '<p class="hw-bless-why">' + esc(t('shop.bless_why')) + '</p>'
    + '<p class="hs-note hw-bless-note"></p>'
    + '<ul class="hw-ledger hw-bless"></ul>'
    + '<div class="hw-tools"><button type="button" class="hh-tool" data-hs-act="bless-all"></button></div>'
    + '<p class="hs-note hw-bless-all-why" hidden></p>'
    + '<div class="hw-confirm hw-bless-confirm" role="alertdialog" aria-label="' + esc(t('shop.bless_confirm_label')) + '"><p class="hw-confirm-q"></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary" data-hs-act="bless-yes"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="bless-no">' + esc(t('controls.cancel')) + '</button></div></div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p>'
    + '<h3 class="hs-sub">' + t('town.stamina') + '</h3>'
    + '<p class="hs-note hw-stam-now"></p><p class="hw-stam-quote"></p><p class="hs-note hw-stam-house"></p>'
    + '<div class="hw-tools"><button type="button" class="hh-tool" data-hs-act="stam-ask"></button></div>'
    + '<div class="hw-confirm" role="alertdialog" aria-label="' + t('town.confirm_the_stamina_purchase') + '"><p class="hw-confirm-q"></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary" data-hs-act="stam-yes"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="stam-no">' + t('controls.cancel') + '</button></div></div>'
    /* THE "BUY DAILY" RULE for hunting blocks (1071-work-blocks.sql; ./time-rule-pane.js): off by default, the server buys */
    + moreHtml('<p class="hs-note hw-stam-who"></p>' + timeRuleHtml('hunt'), 'hw-stam-more')
    /* TEMPER (./temper-pane.js): the smith's crier sends a hero here; hidden while the server's temper_steps switch is off */
    + temperPaneHtml()
    + '<h3 class="hs-sub">' + esc(t('shop.premium_head')) + '</h3>'
    + '<p class="hs-note hw-premium-now"></p>'
    + moreHtml('<ul class="hw-premium-gives">' + premiumGives().map((g) => '<li>' + esc(g) + '</li>').join('') + '</ul>')
    + '</div>';
}

/** Why Bless all is off, in words, or ''. Left out when the answer line already says the same words (play gate 0e9ad42 F7: one
    Blessing bought read "Blessed" twice). Pure. */
export function blessAllWhy(b, missing, sc, allShort, shown = missing >= 2) {
  const why = !b || !b.tiers.length ? '' : !missing ? t('shop.bless_all_on', { count: b.tiers.length }) : !shown ? '' : sc.pending ? t('shop.bless_all_busy') : allShort ? t('shop.bless_all_short') : '';
  return why && why === sc.msg ? '' : why;
}

/* THE QUESTION BEFORE A BLESSING, from the server's prices now: one tier's, or Bless all's over every hero it would bless ('' with nobody to bless). Free is
   said as the row says it (QA pass 10 F4: "Next costs 0 gp" under "Bless for free"); all free when every hero asked for has only free ones left. */
function blessAskWords(ctx, cs, what) {
  const b = blessingsOf(cs);
  if (what !== 'all') {
    const row = b && b.tiers.find((x) => x.tier === what);
    return row ? t('shop.bless_ask', { name: blessName(b, row.tier), price: gold(row.price) }) : '';
  }
  const want = heroesToBless(heroesOf(ctx), cs);
  if (!want.length) return '';
  const many = want.some((w) => w.cs !== cs), free = want.every((w) => w.left.every((x) => x.price === 0));
  const one = want.length === 1 && want[0].left.length === 1, price = want[0].next.price;
  const cost = free ? t('shop.bless_cost_free') : !price ? t('shop.bless_cost_next_free') : t(one ? 'shop.bless_cost_one' : 'shop.bless_cost', { price: gold(price) });
  return t(many ? 'shop.bless_heroes_ask' : 'shop.bless_all_ask', { count: want.length, cost });
}

/** Patch the tab in place (the Shop's patch, while its Services tab shows). */
export function patchServicesPane(body, ctx) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const root = body.querySelector('.hw-services');
  const purse = goldOf(cs);
  /* PREMIUM: the server's on/off and end, said */
  text(root.querySelector('.hw-premium-now'), premiumStatus(premiumOf(cs), serverNowOf(cs)) || t('shop.premium_loading'));
  /* STAMINA */
  const st = staminaOf(cs);
  const q = huntBlockOf(cs);
  text(root.querySelector('.hw-stam-now'), st ? t('town.stamina_of', { shownMs: hoursText(st.shownMs), capMs: hoursText(st.capMs) }) : t('town.loading_stamina'));
  const quote = root.querySelector('.hw-stam-quote');
  const ask = root.querySelector('[data-hs-act="stam-ask"]');
  if (!q) { text(quote, t('hud.stam_unpriced')); text(ask, t('hud.stam_buy')); }
  else if (!q.available) {
    text(quote, q.why === 'stamina_full' ? t('shop.block_full') : t('shop.block_used', { max: whole(q.perDay), left: dayLeft(serverNowOf(cs)) }));
    text(ask, t('hud.stam_buy'));
  } else {
    text(quote, t(purse !== null && purse < q.price ? 'shop.block_quote_short' : 'shop.block_quote', { hours: hoursText(q.blockMs), price: gold(q.price),
      left: whole(Math.max(0, q.perDay - q.boughtToday)), short: gold(Math.max(0, q.price - (purse || 0))) }));
    text(ask, t('hud.stam_go_plus', { hours: hoursText(q.blockMs), price: gold(q.price) }));
  }
  /* what the account's house takes off the price above (homestead-tiers.js `blockOffPm`; the server's quote already has it) */
  const home = homeOf(cs), off = ((home && PROPERTY_TIERS[home.tier]) || PROPERTY_TIERS[0]).blockOffPm / 10, house = root.querySelector('.hw-stam-house');
  text(house, off > 0 ? t('shop.block_house', { pct: off }) : '');
  prop(house, 'hidden', !(off > 0));
  text(root.querySelector('.hw-stam-who'), q && q.available ? staminaWhoWords(q) : '');
  showMore(root.querySelector('.hw-stam-more'), !!timeRuleOf(cs, 'hunt') || !!(q && q.available && staminaWhoWords(q)));
  const canStam = !!q && q.available && !sc.pending && (purse === null || purse >= q.price);
  if (sc.confirm && (!canStam || staminaAskWords(q) !== sc.confirm)) sc.confirm = null;
  prop(ask, 'disabled', !canStam || !!sc.confirm);
  const cf = root.querySelector('.hw-confirm:not(.hw-bless-confirm)');
  cls(cf, 'is-on', !!sc.confirm);
  const yes = root.querySelector('[data-hs-act="stam-yes"]');
  cls(yes, 'is-on', !!sc.confirm);
  if (sc.confirm && q) {
    text(cf.querySelector('.hw-confirm-q'), sc.confirm);
    text(yes, t('town.buy_for', { price: gold(q.price) }));
  }
  prop(yes, 'disabled', sc.pending);
  /* BLESSINGS */
  const b = blessingsOf(cs);
  text(root.querySelector('.hw-bless-note'), !b ? t('town.loading_blessings')
    : b.freeUntil ? t('shop.bless_free_until', { level: b.freeUntil }) : '');
  const next = b ? b.tiers.find((r) => !r.held) : null;
  rows(root.querySelector('.hw-bless'), b ? b.tiers : [], {
    key: (r) => String(r.tier),
    build: (r) => element(ctx.doc, '<li class="hw-line" data-tier="' + r.tier + '"><span class="hw-line-name"><b>' + esc(blessName(b, r.tier)) + '</b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="bless" data-tier="' + r.tier + '"></button></li>'),
    patch: (li, r) => {
      const short = !r.held && next && next.tier === r.tier && purse !== null && purse < r.price ? r.price - purse : 0;
      text(li.querySelector('small'), t('town.less_xp_lost', { permille: Math.round(r.permille / 10), x: r.tier > 1 ? ' ' + t('town.with', { x: r.tier > 2 ? t('town.i_and_ii') : 'I' }) : '', gold: r.held ? '' : ', ' + (r.price ? gold(r.price) : t('town.price_free')), gold2: short ? t('town.need_more_2', { short: gold(short) }) : '' }));
      const btn = li.querySelector('button');
      text(btn, r.held ? t('town.owned') : next && next.tier === r.tier ? (r.price ? t('town.bless_for', { price: gold(r.price) }) : t('town.bless_for_free')) : t('town.needs', { roman: ROMAN[r.tier - 1] }));
      prop(btn, 'disabled', r.held || !next || next.tier !== r.tier || sc.pending || (purse !== null && purse < r.price));
    },
  });
  /* BLESS ALL (designer re-read 2026-11-11: three presses to bless again after every death): shown while two or more are missing, off as the next
     tier's own button would be. No total is said: each tier is priced by the server as it is bought (../bless-all.js, the summary's Bless too). */
  const all = root.querySelector('[data-hs-act="bless-all"]');
  /* every hero on the account (QA pass 7): shown while two tiers are missing in all, or any other hero lacks one */
  const want = heroesToBless(heroesOf(ctx), cs);
  const missing = want.reduce((n, w) => n + w.missing, 0);
  const others = want.filter((w) => w.cs !== cs).length;
  const shown = missing >= 2 || others > 0;
  const first = want.length ? want[0].next : null;
  const allShort = purse !== null && !!first && purse < first.price;
  text(all, t('shop.bless_all'));
  prop(all.parentNode, 'hidden', !shown);
  prop(all, 'disabled', !shown || sc.pending || allShort);
  /* why it is off, in words on screen (phones have no hover): all on, short of gold for the next one, or a purchase under way */
  const allWhy = blessAllWhy(b, missing, sc, allShort, shown);
  text(root.querySelector('.hw-bless-all-why'), allWhy);
  prop(root.querySelector('.hw-bless-all-why'), 'hidden', !allWhy);
  /* THE BLESSING'S CONFIRMATION: the asked tier must still be the next one, priced by the server now; else the question goes */
  const what = sc.blessAsk ? sc.blessAsk.what : null;
  const askRow = what === null || !next && what !== 'all' ? null : what === 'all' ? (shown ? first : null) : (next.tier === what ? next : null);
  /* ...and in the words it asked (a purchase of its own in flight moves them: it ends by its answer) */
  if (what !== null && (!askRow || (!sc.pending && ((purse !== null && purse < askRow.price) || blessAskWords(ctx, cs, what) !== sc.blessAsk.q)))) sc.blessAsk = null;
  const bcf = root.querySelector('.hw-bless-confirm');
  cls(bcf, 'is-on', sc.blessAsk !== null);
  if (sc.blessAsk !== null) {
    text(bcf.querySelector('.hw-confirm-q'), sc.blessAsk.q);
    text(bcf.querySelector('[data-hs-act="bless-yes"]'), what === 'all' ? t('shop.bless_all') : t('shop.bless_for', { price: gold(askRow.price) }));
  }
  prop(bcf.querySelector('[data-hs-act="bless-yes"]'), 'disabled', sc.pending);
  /* THE HUNTING BLOCK'S "BUY DAILY" RULE (under the stamina block's controls) */
  patchTimeRule(root, cs, sc, 'hunt');
  /* the tab's own line (Temper keeps its own, inside its section) */
  text(root.querySelector(':scope > .hh-intent-msg'), sc.msg);
  cls(root, 'is-pending', sc.pending);
  patchTemperPane(root, ctx);
}

/** The tab's presses (the Shop routes its clicks here first); true when handled. */
export function actServicesPane(ctx, body, action, ev, el) {
  if (ev.type !== 'click') return false;
  if (actTemperPane(ctx, body, action, ev, el)) return true;
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const repaint = () => patchServicesPane(body, ctx);
  if (action === 'time-rule') return actTimeRule(ctx, action, el, sc, repaint);
  if (action === 'stam-ask') { const q = huntBlockOf(cs); if (q && q.available) { sc.confirm = staminaAskWords(q); sc.msg = ''; repaint(); } return true; }
  if (action === 'stam-no') { sc.confirm = null; repaint(); return true; }
  if (action === 'stam-yes' && sc.confirm) {
    const q = huntBlockOf(cs), asked = sc.confirm;
    sc.confirm = null;
    if (!q || !q.available || staminaAskWords(q) !== asked) { repaint(); return true; }
    runIntent(sc, repaint, () => cs.buyTime('hunt', q.price), t('hud.stam_buying'), () => t('hud.stam_done'));
    return true;
  }
  if (action === 'bless-no') { sc.blessAsk = null; repaint(); return true; }
  if (action === 'bless' || action === 'bless-yes') {
    const b = blessingsOf(cs);
    const asked = sc.blessAsk;
    if (action === 'bless-yes' && (!asked || blessAskWords(ctx, cs, asked.what) !== asked.q)) { sc.blessAsk = null; repaint(); return true; }
    const tier = action === 'bless' ? Number(el.getAttribute('data-tier')) : asked.what;
    if (action === 'bless-yes' && tier === 'all') { sc.blessAsk = null; return blessAllNow(sc, repaint, cs, ctx); }
    const row = b && b.tiers.find((x) => x.tier === tier);
    if (!row || row.held) { sc.blessAsk = null; repaint(); return true; }
    /* a paid tier asks first (audit B-10); a free one, or the confirmation's own press, buys */
    if (action === 'bless' && row.price > 0) { sc.blessAsk = { what: tier, q: blessAskWords(ctx, cs, tier) }; sc.msg = ''; repaint(); return true; }
    /* the question stays up while it is in flight and after a refusal (its button carries the pending and refused marks); a success closes it */
    runIntent(sc, repaint, () => cs.buyBlessing(tier, row.price), t('town.blessing'), () => (sc.blessAsk = null, t('shop.bless_gained', { count: b.tiers.length, name: blessName(b, tier) })));
    return true;
  }
  if (action === 'bless-all') {
    const want = heroesToBless(heroesOf(ctx), cs);
    const next = want.length ? want[0].next : null;
    if (want.some((w) => w.next.price > 0) || want.length > 1) { sc.blessAsk = { what: 'all', q: blessAskWords(ctx, cs, 'all') }; sc.msg = ''; repaint(); return true; }
    if (!next) { repaint(); return true; }
    return blessAllNow(sc, repaint, cs, ctx);
  }
  return false;
}

const heroesOf = (ctx) => (ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : []);

function blessAllNow(sc, repaint, cs, ctx) {
  let heroes = 1;
  runIntent(sc, repaint, () => blessEveryHero(heroesOf(ctx), cs).then((r) => ((heroes = (r && r.heroes) || 1), r)), t('shop.bless_all_busy'), () => {
    const b = blessingsOf(cs);
    return heroes > 1 ? t('shop.bless_heroes_done', { count: heroes }) : b ? t('shop.bless_all_done', { count: b.tiers.length }) : '';
  });
  return true;
}
