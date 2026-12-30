// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/services.js — THE FOUR SERVICES (?ui=iron): four drawn rooms (Blessings, Extra Hunting Time, Tempering, Premium)
// and the picked one's counter beside them.
//
// Each sells for the hero picked at it, at the server's quote, by the intents today's Services tab sends (../services.js, ../temper-pane.js):
//   Blessings   hr_blessing_buy a hero, or every hero in turn (../../bless-all.js); a free one goes at the press
//   Hunting     hr_time_buy at the quoted price. While the server prices it for the whole party, the panel lists each hero it covers with that hero's
//               price and asks for none: a picker there read as a purchase for one hero and took four (review T06). The auto-buy rule is a
//               hero's own (hr_time_auto_set), so its picker stands with it
//   Tempering   hr_temper_rank / hr_temper_seat a worn slot; its reading is ../temper-pane.js temperPaneOf
//   Premium     what it gives and whether it is on (../../premium-words.js); it sells nothing here
// A paid press asks first; the question is `sc.ask`, held by what it said, so a moved price or a changed hero ends it (askOf).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/stall.js';
import { IK } from '../../../render/iron-kit.js';
import { TEMPER_STEPS } from '../../../data/temper.js';
import { PROPERTY_TIERS } from '../../../data/homestead-tiers.js';
import { blockPrice, houseBlockPrice } from '../../../core/wage.js';
import { gold, whole } from '../../../render/format.js';
import { markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { blessingsOf, huntBlockOf, nameOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { homeOf } from '../../../session/home-sections.js';
import { premiumOf, serverNowOf, staminaOf } from '../../../session/hunt-sections.js';
import { setTimeRule } from '../../../session/time-intents.js';
import { timeRuleOf } from '../../../session/time-sections.js';
import { rankTemper, seatTemper } from '../../../session/temper-intents.js';
import { blessAll, blessEveryHero, heroesToBless } from '../../bless-all.js';
import { premiumGives, premiumStatus } from '../../premium-words.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { runIntent } from '../../intent-words.js';
import { wherePlaces } from '../../item-lore.js';
import { linkHtml, targetOf } from '../../goto.js';
import { holderAmong, heldByHtml, fetchHeldBy } from '../../held-by.js';
import { temperPaneOf } from '../temper-pane.js';
import { t } from '../../../render/player-text.js';
import { askHtml, dayLeftWords, faceHtml, heroAt, heroesOf, pairsHtml, saidHtml, span, whoHtml } from './parts.js';
import { slotWord } from './compare.js';

const ROOMS = Object.freeze(['bless', 'stam', 'temper', 'prem']);
const costOf = (w) => w.left.reduce((n, x) => n + x.price, 0);
const total = (want) => want.reduce((n, w) => n + costOf(w), 0);
/* what is left after a price, or how much more it needs */
const restRow = (st, price) => (st.gold === null ? '' : st.gold >= price ? IK.row(t('stall.gold_left'), gold(st.gold - price)) : IK.row(t('stall.gold_needed'), gold(price - st.gold), { tone: 'loss' }));
const canPay = (st, price) => st.gold !== null && st.gold >= price;
const title = (words) => '<h3 class="sp-nm is-room">' + esc(words) + '</h3>';
const desc = (words) => '<p class="sp-desc">' + esc(words) + '</p>';

/* ── BLESSINGS ── */
function blessPan(ctx, st, sc) {
  const heroes = heroesOf(ctx), want = heroesToBless(heroes, st.cs), b = blessingsOf(st.cs);
  const cut = b && b.tiers.length ? Math.max(...b.tiers.map((x) => x.permille)) / 10 : null;
  const rows = heroes.map((h) => {
    const w = want.find((x) => x.cs === h), read = blessingsOf(h), lv = levelOf(h), cost = w ? costOf(w) : 0;
    const press = !read ? '' : !w ? '<span class="sp-ok"><i></i>' + esc(t('stall.blessed')) + '</span>'
      : IK.btn(cost ? t('stall.bless', { price: gold(cost) }) : t('stall.bless_free'), { act: 'bless', off: sc.pending || !canPay(st, cost), attrs: { 'data-slot': h.slot } });
    return '<div class="sp-hero">' + faceHtml(h, 14) + '<span><b>' + esc(nameOf(h) || '') + '</b><small>' + (lv ? esc(t('stall.level', { level: lv.level })) : '') + '</small></span>' + press + '</div>';
  }).join('');
  /* the free Level stands only while it is a price somebody here pays; a hero alone has its own press and no "all" */
  const sum = total(want), free = b && b.freeUntil && want.some((w) => !costOf(w)) ? b.freeUntil : null, alone = heroes.length < 2;
  const pan = title(t('stall.room_bless')) + (cut === null ? '' : desc(t('stall.bless_what', { pct: Math.round(cut) + '%' }))) + desc(t('stall.bless_bold')) + rows + (free ? IK.row(t('stall.price'), t('stall.free_until', { level: free })) : '');
  const foot = saidHtml(sc.msg) + (sum ? (alone ? '' : IK.row(t('stall.total_cost'), gold(sum), { tone: 'gold' })) + restRow(st, sum) : '')
    + (alone ? '' : '<div class="sp-acts">' + IK.btn(!want.length ? t('stall.bless_all_on') : sum ? t('stall.bless_rest', { price: gold(sum) }) : t('stall.bless_rest_free'), { act: 'bless-all', primary: want.length > 0, off: sc.pending || !want.length || !canPay(st, sum), cls: 'is-wide' }) + '</div>');
  return { pan, foot };
}

/* ── EXTRA HUNTING TIME ── */
/* Who one press buys for, as the server quotes it: { name, cs (its hero, null for another player's), price, n (its block of the day), why (not covered) } */
function coveredOf(ctx, q, h) {
  if (!q.party) return [{ name: nameOf(h) || '', cs: h, level: q.level, price: q.price, n: q.boughtToday + 1, why: null }];
  const all = heroesOf(ctx);
  return q.heroes.map((x) => ({ ...x, cs: all.find((c) => c.slot === x.slot) || null, why: null }))
    .concat(q.skipped.map((x) => ({ name: x.name, cs: x.why === 'other_player' ? null : all.find((c) => nameOf(c) === x.name) || null, level: null, price: null, n: null, why: x.why })));
}
/* What the purchase after this one costs, by the rule the server prices with (src/core/wage.js; the house's discount as the account holds it). Shown only
   while that rule also gives the price quoted now, for every hero covered: null when it does not, or when today has no later one. */
function laterPrice(h, covered) {
  const home = homeOf(h), off = home && PROPERTY_TIERS[home.tier] ? PROPERTY_TIERS[home.tier].blockOffPm : 0;
  let sum = 0;
  for (const c of covered.filter((x) => !x.why)) {
    const at = (n, o) => houseBlockPrice(blockPrice({ kind: 'hunt', level: c.level, n }), o), o = [off, 0].find((x) => at(c.n, x) === c.price);
    if (o === undefined) return null;
    sum += at(c.n + 1, o) || 0;
  }
  return sum || null;
}
const SKIPPED = Object.freeze({ stamina_full: 'stall.stam_full', block_limit: 'stall.stam_limit', other_player: 'stall.stam_other' });
const staminaWords = (h) => { const s = staminaOf(h); return s ? t('stall.stam_now', { now: span(s.shownMs), cap: span(s.capMs) }) : ''; };

function stamPan(ctx, st, sc, view, h) {
  const q = huntBlockOf(h), rule = timeRuleOf(h, 'hunt'), end = dayLeftWords(h), party = !!q && q.party, covered = q && q.available ? coveredOf(ctx, q, h) : [];
  let pan = title(t('stall.room_stam')) + (q ? desc(t('stall.stam_what', { hours: span(q.blockMs), count: q.perDay })) : '');
  if (party) {
    const rows = covered.length ? covered : heroesOf(ctx).map((c) => ({ name: nameOf(c) || '', cs: c, price: null, why: q.why }));
    pan += IK.sec(t('stall.stam_party')) + '<div class="sp-covers">' + rows.map((c) => '<div class="sp-hero">' + (c.cs ? faceHtml(c.cs, 14) : '<i></i>') + '<span><b>' + esc(c.name || '') + '</b><small>' + esc(c.cs ? staminaWords(c.cs) : '') + '</small></span>'
      + (c.why ? '<em>' + esc(t(SKIPPED[c.why] || 'stall.unavailable')) + '</em>' : '<b class="ik-gold">' + gold(c.price) + '</b>') + '</div>').join('') + '</div>';
  } else {
    const s = staminaOf(h);
    pan += whoHtml(heroesOf(ctx), h.slot);
    if (s) pan += IK.row(t('stall.stamina'), staminaWords(h)) + IK.bar('xp', s.capMs ? s.shownMs / s.capMs : 0, '', 'thin');
  }
  if (q) {
    const later = q.available ? laterPrice(h, covered) : null;
    pan += (q.available ? IK.row(t(party ? 'stall.total_cost' : 'stall.price'), gold(q.price), { tone: 'gold' }) : '') + (later === null ? '' : IK.row(t('stall.price_later'), gold(later)))
      + pairsHtml([[t('stall.bought_today'), q.boughtToday + '/' + q.perDay]].concat(end ? [[t('stall.resets_in'), end]] : []));
  }
  if (rule && q) {
    pan += IK.sec(t('stall.auto')) + (party ? whoHtml(heroesOf(ctx), h.slot) : '') + '<div class="sp-qty" role="group" aria-label="' + esc(t('stall.auto')) + '">' + Array.from({ length: rule.perDay + 1 }, (_, n) => '<button type="button" class="hh-seg" data-hs-act="auto" data-n="' + n + '" aria-pressed="' + (n === rule.upTo) + '"' + (sc.pending ? ' disabled' : '') + '>'
      + esc(n ? t('stall.auto_day', { hours: span(q.blockMs * n) }) : t('stall.auto_off')) + '</button>').join('') + '</div>' + desc(t(party ? 'stall.auto_when_party' : 'stall.auto_when'));
  }
  const ok = !!q && q.available && canPay(st, q.price), hours = q ? span(q.blockMs) : '';
  const words = !q ? t('stall.unavailable') : !q.available ? t(q.why === 'stamina_full' ? 'stall.stam_full' : q.why === 'block_limit' ? 'stall.stam_limit' : 'stall.unavailable')
    : party ? t('stall.stam_buy_party', { hours, count: q.heroes.length, price: gold(q.price) }) : t('stall.stam_buy', { hours, price: gold(q.price) });
  return { pan, foot: saidHtml(sc.msg) + (q && q.available ? restRow(st, q.price) : '') + '<div class="sp-acts">' + IK.btn(words, { act: 'stam', primary: ok, off: sc.pending || !ok, cls: 'is-wide' }) + '</div>' };
}

/* ── TEMPERING ── */
const temperRow = (h, view) => { const v = temperPaneOf(h); return v && v.rows.length ? v.rows.find((r) => r.slot === view.tslot) || v.rows[0] : null; };
/* short of the salts: where they are made or sold, each a link, as Item Details says it */
const saltsFrom = (kit) => { const at = wherePlaces(kit).slice(0, 1).map((w) => linkHtml(w.words, targetOf(w.place))).join(''); return at ? '<p class="sp-from">' + at + '</p>' : ''; };
function temperPan(ctx, st, sc, view, h) {
  const v = temperPaneOf(h), lv = levelOf(h), max = TEMPER_STEPS.ranks;
  let pan = title(t('stall.room_temper')) + (v ? '' : desc(t('stall.temper_wait'))) + (v ? whoHtml(heroesOf(ctx), h.slot) : ''), foot = saidHtml(sc.msg);
  if (!v) return { pan, foot };
  const what = desc(t('stall.temper_what', { count: TEMPER_STEPS.ilPerRank }));
  if (!v.rows.length) {
    pan += what;
    if (v.opensAt && Number.isFinite(v.opensAt)) pan += IK.sec(t('stall.sec_needs')) + IK.row(t('stall.hero_level'), (lv ? lv.level : '—') + ' / ' + v.opensAt, { tone: 'loss' }) + IK.row(t('stall.ranks_slot'), String(max)) + IK.row(t('stall.temper_cost'), t('stall.temper_pays'));
    else pan += desc(t('stall.temper_none'));
    return { pan, foot };
  }
  const r = temperRow(h, view);
  pan += '<div class="sp-tslots">' + v.rows.map((x) => '<span class="sp-tslot"><button type="button" class="ik-sock is-eq' + (x.slot === r.slot ? ' is-sel' : '') + '" data-hs-act="tslot" data-slot="' + esc(x.slot) + '" aria-pressed="' + (x.slot === r.slot) + '" aria-label="' + esc(slotWord(x.slot) + ', ' + t('stall.rank', { n: x.rank, max })) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, x.item) + '</span></button>'
    + '<span class="sp-pips" aria-hidden="true">' + Array.from({ length: max }, (_, i) => '<i' + (i < x.rank ? ' class="is-' + (x.kind === 'seat' ? 'off' : 'on') + '"' : '') + '></i>').join('') + '</span></span>').join('') + '</div>'
    + '<h4 class="sp-nm is-small">' + esc(itemName(r.item)) + '</h4><p class="sp-ty">' + esc(slotWord(r.slot) + ' · ' + t(r.kind === 'seat' ? 'stall.rank_off' : 'stall.rank', { n: r.rank, max })) + '</p>';
  const gains = (r.kind === 'seat' ? r.rank : r.kind === 'rank' || r.kind === 'owed' ? 1 : 0) * TEMPER_STEPS.ilPerRank;
  /* what the rank takes and gives stands with its button, where a short screen never scrolls it away from the reason the button is off; a line each,
     so an arrow or a long price is never cut (review T02) */
  foot += IK.row(t('stall.item_level'), gains ? r.level + ' → ' + (r.level + gains) : String(r.level)) + (r.kit ? IK.row(itemName(r.kit), whole(r.held) + ' / ' + whole(r.kits), { tone: r.held < r.kits ? 'loss' : '' }) + (r.held < r.kits ? heldByHtml(holderAmong(heroesOf(ctx), h, [{ item: r.kit, lack: r.kits - r.held }]), sc.pending, 'sp-acts') || saltsFrom(r.kit) : '') : '')
    + (r.fee === null ? '' : restRow(st, r.fee));
  if (r.kind === 'full' || r.kind === 'locked') pan += IK.row(t('stall.next_rank'), r.kind === 'full' ? t('stall.max_rank') : r.nextAt ? t('stall.needs_level', { level: r.nextAt }) : '—');
  if (r.why && !(r.kind === 'rank' && r.held < r.kits)) pan += desc(r.why);
  pan += what;   // the slots and the picked piece first: on a short screen the explanation is what scrolls (week audit 110)
  const press = r.fee !== null, ok = press && !r.why && canPay(st, r.fee);
  foot += '<div class="sp-acts">' + IK.btn(!press ? t('stall.temper_plain') : t(r.kind === 'seat' ? 'stall.restore' : 'stall.temper', { price: gold(r.fee) }), { act: 'temper', primary: ok, off: sc.pending || !ok, cls: 'is-wide', attrs: { 'data-off-why': r.why || null } }) + '</div>';
  return { pan, foot };
}

/* ── PREMIUM ── */
function premPan(ctx, st, sc) {
  const p = premiumOf(st.cs), says = premiumStatus(p, serverNowOf(st.cs));
  return { pan: title(t('stall.room_prem')) + desc(says || t('shop.premium_loading')) + IK.sec(t('stall.sec_gives')) + premiumGives().map((g) => { const at = g.indexOf(': '); return at > 0 ? IK.row(g.slice(0, at), g.slice(at + 2), { cls: 'sp-give' }) : desc(g); }).join(''),
    foot: saidHtml(sc.msg) + '<div class="sp-acts">' + IK.btn(t('shop.wd_tab'), { act: 'tab', cls: 'is-wide', attrs: { 'data-tab': 'wardrobe' } }) + '</div>' };
}

const PANS = Object.freeze({ bless: blessPan, stam: stamPan, temper: temperPan, prem: premPan });

/* the board under each room: one short fact */
function roomWords(ctx, st, h) {
  const heroes = heroesOf(ctx), blessed = heroes.filter((x) => { const b = blessingsOf(x); return b && b.tiers.length && b.tiers.every((r) => r.held); }).length;
  const q = huntBlockOf(h), v = temperPaneOf(h), p = premiumOf(st.cs);
  return { bless: t('stall.bless_count', { n: blessed, total: heroes.length }),
    stam: !q ? t('stall.unavailable') : q.available ? t(q.party && q.heroes.length > 1 ? 'stall.stam_line_party' : 'stall.stam_line', { hours: span(q.blockMs), price: gold(q.price) }) : t(q.why === 'stamina_full' ? 'stall.stam_full' : q.why === 'block_limit' ? 'stall.stam_limit' : 'stall.unavailable'),
    temper: !v ? t('stall.unavailable') : v.rows.length || !Number.isFinite(v.opensAt) ? t('stall.temper_line', { count: TEMPER_STEPS.ilPerRank }) : t('stall.temper_from', { level: v.opensAt }),
    prem: !p ? '' : p.active ? t(p.untilMs === null ? 'stall.prem_beta' : 'stall.prem_on') : t('stall.prem_off') };
}

/* THE QUESTION a paid press asks, by its key, from the server's numbers now; null when it no longer applies */
function askOf(ctx, st, view, key) {
  const [what, arg] = String(key).split(':'), left = (price) => [t('stall.gold_left'), gold((st.gold || 0) - price)];
  if (what === 'bless') {
    const h = heroAt(ctx, Number(arg)), w = heroesToBless([h], null)[0], cost = w ? costOf(w) : 0;
    return w && canPay(st, cost) ? { q: t('stall.bless_ask', { name: nameOf(h) || '', price: gold(cost) }), rows: [[t('stall.duration'), t('stall.until_death')], left(cost)], yes: t('stall.bless_verb') } : null;
  }
  if (what === 'blessall') {
    const want = heroesToBless(heroesOf(ctx), st.cs), sum = total(want);
    return want.length && canPay(st, sum) ? { q: t('stall.bless_all_ask', { count: want.length, price: gold(sum) }), rows: [[t('stall.duration'), t('stall.until_death')], left(sum)], yes: t('stall.bless_verb') } : null;
  }
  const h = heroAt(ctx, Number(arg));
  if (what === 'stam') {
    const q = huntBlockOf(h);
    return q && q.available && canPay(st, q.price) ? { q: staminaAsk(q, h), rows: [left(q.price)], yes: t('stall.buy') } : null;
  }
  const r = temperRow(h, view);
  if (!r || r.fee === null || r.why || !canPay(st, r.fee)) return null;
  return r.kind === 'seat' ? { q: t('stall.restore_ask', { slot: slotWord(r.slot), price: gold(r.fee) }), rows: [left(r.fee)], yes: t('stall.restore_verb') }
    : { q: t('stall.temper_ask', { slot: slotWord(r.slot), rank: r.rank + 1, price: gold(r.fee) }), rows: [[t('stall.item_level'), r.level + ' → ' + (r.level + TEMPER_STEPS.ilPerRank)], [itemName(r.kit), whole(r.kits)], left(r.fee)], yes: t('stall.temper_plain') };
}
const staminaAsk = (q, h) => (q.party ? t('stall.stam_ask_party', { hours: span(q.blockMs), count: q.heroes.length, price: gold(q.price) }) : t('stall.stam_ask', { hours: span(q.blockMs), name: nameOf(h) || '', price: gold(q.price) }));

/** Draw the rooms (`box`) and the picked one's counter (`host`). */
export function patchServices(box, host, ctx, st, sc, view) {
  if (!ROOMS.includes(view.svc)) view.svc = 'bless';
  const h = view.who === null ? st.cs : heroAt(ctx, view.who), words = roomWords(ctx, st, h);
  markup(box, ROOMS.map((k) => '<button type="button" class="sp-niche is-' + k + '" data-hs-act="svc" data-svc="' + k + '" aria-pressed="' + (k === view.svc) + '"' + (k === 'temper' ? ' data-hs-find="temper"' : '') + '><span class="sp-niche-b"><b>' + esc(t('stall.room_' + k)) + '</b><span>' + esc(words[k]) + '</span></span></button>').join(''));
  if (sc.ask && !sc.pending) { const now = askOf(ctx, st, view, sc.ask.key); if (!now || JSON.stringify(now) !== sc.ask.said) sc.ask = null; }
  const { pan, foot } = PANS[view.svc](ctx, st, sc, view, h);
  markup(host.querySelector('.sp-stage'), '');
  markup(host.querySelector('.sp-pan'), pan);
  markup(host.querySelector('.sp-foot'), sc.ask && !sc.pending ? askHtml(askOf(ctx, st, view, sc.ask.key)) : foot);
}

const ask = (ctx, st, sc, view, key, repaint) => { const now = askOf(ctx, st, view, key); sc.ask = now ? { key, said: JSON.stringify(now) } : null; sc.msg = ''; repaint(); };

/* the press itself, once asked (or free) */
function buyNow(ctx, st, sc, view, key, repaint) {
  const [what, arg] = String(key).split(':'), h = heroAt(ctx, Number(arg)), name = nameOf(h) || '';
  sc.ask = null;
  if (what === 'bless') return runIntent(sc, repaint, () => blessAll(h), t('town.blessing'), () => t('stall.bless_done', { name }), h);
  if (what === 'blessall') return runIntent(sc, repaint, () => blessEveryHero(heroesOf(ctx), st.cs), t('town.blessing'), (r) => t('stall.bless_all_done', { count: r.heroes || 1 }), st.cs);
  if (what === 'stam') {
    const q = huntBlockOf(h), hours = span(q.blockMs);
    return runIntent(sc, repaint, () => h.buyTime('hunt', q.price), t('hud.stam_buying'), () => (q.party ? t('stall.stam_done_party', { count: q.heroes.length, hours }) : t('stall.stam_done', { name, hours })), h);
  }
  const r = temperRow(h, view), slot = slotWord(r.slot);
  return r.kind === 'seat' ? runIntent(sc, repaint, () => seatTemper(ctx.account, h, r.slot, r.fee), t('stall.restoring'), () => t('stall.restore_done', { slot }), h)
    : runIntent(sc, repaint, () => rankTemper(ctx.account, h, r.slot, r.fee), t('stall.tempering'), () => t('stall.temper_done', { slot, rank: r.rank + 1 }), h);
}

/** The Services side's presses; true when one was its own. */
export function actServices(ctx, st, sc, view, action, el, repaint) {
  const h = view.who === null ? st.cs : heroAt(ctx, view.who);
  if (action === 'svc') { view.svc = el.getAttribute('data-svc'); sc.ask = null; sc.msg = ''; repaint(); return true; }
  if (action === 'who') { view.who = Number(el.getAttribute('data-slot')); view.tslot = null; sc.ask = null; sc.msg = ''; repaint(); return true; }
  if (action === 'tslot') { view.tslot = el.getAttribute('data-slot'); sc.ask = null; sc.msg = ''; repaint(); return true; }
  if (action === 'confirm-no') { sc.ask = null; repaint(); return true; }
  if (action === 'confirm-yes') {
    const now = sc.ask ? askOf(ctx, st, view, sc.ask.key) : null;
    if (now && JSON.stringify(now) === sc.ask.said) buyNow(ctx, st, sc, view, sc.ask.key, repaint); else { sc.ask = null; repaint(); }
    return true;
  }
  if (action === 'bless' || action === 'bless-all') {
    const one = action === 'bless' ? heroAt(ctx, Number(el.getAttribute('data-slot'))) : null, want = heroesToBless(one ? [one] : heroesOf(ctx), one ? null : st.cs), key = one ? 'bless:' + one.slot : 'blessall';
    if (!want.length) repaint();
    else if (total(want) > 0) ask(ctx, st, sc, view, key, repaint);
    else buyNow(ctx, st, sc, view, key, repaint);
    return true;
  }
  if (action === 'stam' || action === 'temper') { ask(ctx, st, sc, view, action + ':' + h.slot, repaint); return true; }
  if (action === 'held-fetch') { fetchHeldBy(ctx, heroesOf(ctx), h, sc, el, repaint); return true; }
  if (action === 'auto') {
    const n = Number(el.getAttribute('data-n'));
    runIntent(sc, repaint, () => setTimeRule(ctx.account, h, 'hunt', n), t('work.rule_setting'), () => '', h);
    return true;
  }
  return false;
}
