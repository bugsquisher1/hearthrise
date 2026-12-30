// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-equip.js — THE AMMO OR WHETSTONE WINDOW OF THE NEW ACTION BAR (?ui=iron; owner 2026-12-22: "clicked equipment, and it took me
// to fish"): what stands in the bar's last socket and what the hero carries that fits it. The socket and this window are named by the hero's weapon
// (owner 2026-12-23): Ammo with a Bow or a Crossbow, Whetstone with a melee weapon (iron-supplies.js lastSlotOf). A Wand or a Staff has no socket.
//
//   Equipped     the ammunition or whetstone worn in the ammo slot
//   Rules        a shooter's ammunition on the bar's own slots, in the order it is used (iron-supplies.js ruleHtml)
//   Available    what one press puts in use, the strongest first (Tyler 2026-12-24: "i want to switch what i want to use to something better, but
//                there is no option here"): what the hero carries, what the account's Storage holds (the press takes it out and equips it), and
//                the Shop's ammunition, paid per shot, where it beats a shot that is free (the press puts it on the bar). In a hunt the slot itself is fixed (gear-gate.js), so a
//                shooter's press puts the ammunition on the bar, and Storage and a whetstone wait for town
//   Not Owned    the best the hero can use and the next its skill opens, each with the job that makes it and the Market
//
// THE ONE PRESSED IS THE ONE USED: the bar's ammunition is used before what is worn (conditions.js attackOrder), so a press also takes the place of
// the bar's own pick (bar-assign.js pickShot); a slot with a condition stays the player's. One it is under the skill for says what it needs where its
// press would stand. Display and intents only: the server judges every press.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import '../../data/text/late/details.js';
import { ITEMS } from '../../data/items.js';
import { BASIC_INDEX, BASIC_EFFECT_SHARE, sheafOfStore } from '../../data/supply-basics.js';
import { HUNT_ROLES, shootsItem } from '../../data/hunt-roles.js';
import { ammoPerShot, honeOf } from '../../core/ammo.js';
import { bankOf, equipmentOf, skillsOf } from '../../session/item-sections.js';
import { IK } from '../../render/iron-kit.js';
import { gold, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { attr, text } from '../../render/paint.js';
import { dec } from '../../data/lang.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { huntGear, wearBlock } from '../gear-gate.js';
import { needOf, shortOf, wherePlaces } from '../item-lore.js';
import { pickShot } from '../bar-assign.js';
import { serverBar, storeOf } from '../bar-draft.js';
import { linkHtml, targetOf } from '../goto.js';
import { settingsOf } from '../../session/hunt-sections.js';
import { itemIconHtml, itemName } from './bits.js';
import { statusRow, line } from './iron-waits.js';
import { ammoKindName, lastSlotName, needRow, patchBody, ruleHtml, ruleSec, whereRows } from './iron-supplies.js';

const strOf = (it) => Number(it.rangeStrB || it.strB) || 0;

/** Can a hero of `role` use item `id` in the ammo slot: a shot its weapon (`arm`: hunt-roles.js shotArmOf) looses, or a whetstone for its blade? Pure. */
export function fitsSlot(role, id, arm = null) {
  const it = ITEMS[id];
  return !!it && (shootsItem(role, it, arm) || (!!HUNT_ROLES[role] && HUNT_ROLES[role].melee && honeOf({ ammo: id }, ITEMS) === id));
}

/** What the hero carries for the slot beside what it wears, the weakest first: [{ id, n, short }]. `short`: what it still asks (item-lore.js shortOf), or null. Pure. */
export function carriedFor(role, bag, worn, skills, arm = null) {
  return (bag || []).filter((r) => r.qty > 0 && r.id !== worn && fitsSlot(role, r.id, arm)).map((r) => ({ id: r.id, n: r.qty, short: shortOf(r.id, skills, null) }))
    .sort((a, b) => strOf(ITEMS[a.id]) - strOf(ITEMS[b.id]) || (a.id < b.id ? -1 : 1));
}

/* the ids the ammo slot takes, whoever wears it */
const LADDER = Object.freeze(Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'ammo'));
/* How many one press takes out of Storage: about ten minutes of a hero's shots, or of a whetstone's wear. A start and a running hunt draw the rest
   from Storage by themselves (1176-hunt-restock-storage.sql), so what stays there is every hero's. */
const TAKE_SHOTS = 500;
export const takeOf = (id, n) => Math.min(n, Math.max(1, Math.ceil(TAKE_SHOTS * (ammoPerShot(ITEMS[id]) || 1))));

/**
 * What the window offers beside what is worn: { list, get }. `list` ("Available"), the strongest first and one above the hero's skill last:
 * [{ id, from: 'bag' | 'storage' | 'shop', n, short, store (the Shop's row, for 'shop') }]. `get` ("Not Owned"): the best the hero can use and the
 * next its skill opens, when the account holds none: [{ id, short }]. `n`: { role, arm, bag, bank, worn, skills, set (hunt_settings), hunting, onBar
 * (the ids its rules name) }. Pure over the server's sections.
 */
export function ammoOffers(n) {
  const qty = (rows, id) => ((rows || []).find((r) => r.id === id) || { qty: 0 }).qty, storeOn = !!n.set && (n.set.supplySource === 'store' || n.set.onEmpty === 'switch');
  const list = carriedFor(n.role, n.bag, n.worn, n.skills, n.arm).map((r) => ({ ...r, from: 'bag', store: null })), get = [];
  /* a shot that is never spent (Bronze) and hits as hard is not worth the Shop's gold */
  const free = Math.max(0, ...list.concat(n.worn ? [{ id: n.worn, short: null }] : []).filter((r) => !r.short && fitsSlot(n.role, r.id, n.arm) && ammoPerShot(ITEMS[r.id]) === 0).map((r) => shotOf(r.id).str));
  for (const id of LADDER) {
    if (!fitsSlot(n.role, id, n.arm) || qty(n.bag, id) > 0) continue;
    const short = shortOf(id, n.skills, null), stored = qty(n.bank, id);
    if (stored > 0) list.push({ id, n: stored, short, from: 'storage', store: null });
    const store = storeOn && !short && !n.onBar.has(id) && (n.hunting || !stored) ? storeOf({ type: 'attack_with_item', id }, n.set.store) : null;
    if (store && shotOf(store.id).str > free) list.push({ id, n: 0, short: null, from: 'shop', store });
    if (!stored && ammoPerShot(ITEMS[id]) > 0) get.push({ id, short });
  }
  const str = (r) => shotOf(r.store ? r.store.id : r.id).str, up = (a, b) => str(a) - str(b);
  const best = get.filter((r) => !r.short).sort(up).pop(), next = get.filter((r) => r.short).sort(up)[0];
  return { list: list.sort((a, b) => Number(!!a.short) - Number(!!b.short) || up(b, a)), get: [best, next].filter((r) => !!r) };
}

export const equipHtml = () => IK.win('<div class="hi-rules"></div><p class="hi-sup-msg" role="status" aria-live="polite"></p>',
  { title: lastSlotName('ammo'), cls: 'hi-supwin is-equip', cells: [{ kind: 'close', act: 'hi-sup-close', label: t('controls.close') }], attrs: { role: 'dialog' } });   // named by patchEquip

/** What one of `id` gives: { str, acc, crit, per (how many a shot spends) }, or null for no ammunition. A Shop shot has no item row: it is its crafted
    partner's basic version (supply-basics.js BASIC_EFFECT_SHARE), so a rule bought from the Shop is read from there. Pure. */
export function shotOf(id) {
  const plain = Object.hasOwn(ITEMS, id) ? null : BASIC_INDEX[id], it = ITEMS[plain ? plain.partner : id], share = plain ? BASIC_EFFECT_SHARE : 1;
  return it ? { str: strOf(it) * share, acc: (Number(it.rangeAtkB) || 0) * share, crit: plain ? 0 : Number(it.critB) || 0, per: ammoPerShot(it) } : null;
}

/* how fast it is spent, in words */
function spentWords(id) {
  const { per } = shotOf(id);
  return per === 0 ? t('ironhud.never_spent') : per < 1 ? t('ironhud.per_swings', { n: Math.round(1 / per) }) : t('ironhud.per_shot');
}
const givesHtml = (id) => '<span class="hi-gives">' + (shotOf(id) ? '<b>' + t('ironhud.gives', { n: dec(shotOf(id).str), what: t('ironhud.damage') }) + '</b><small>' + spentWords(id) + '</small>' : '') + '</span>';

/** The tooltip of an item for the slot. `n`: how many the hero has in all, or in Storage (`stored`: none in the bag); `shop`: what the Shop asks for it, in words, for one bought there. */
export function equipTipHtml(ctx, id, n, shop = '', stored = false) {
  const s = shotOf(id);
  return IK.tip({ name: itemName(id), sub: ammoKindName(id) }, (s ? IK.row(t('ironhud.damage'), '+' + dec(s.str)) + (s.acc ? IK.row(t('ironhud.accuracy'), '+' + dec(s.acc)) : '') + (s.crit ? IK.row(t('ironhud.crit'), '+' + dec((s.crit * 100).toFixed(1).replace(/\.0$/, '')) + '%') : '')
    + IK.row(t('ironhud.spent'), spentWords(id)) : '') + needRow(ctx.character, id), shop || stored ? IK.row(t(shop ? 'ironhud.shop_price' : 'bag.store_in_storage'), shop || whole(n)) : whereRows(ctx.character, { id, n }, null, false));
}

/** The tooltip of the socket with nothing in it. `of`: 'ammo' or 'whetstone'; `arm`: the weapon that shoots ('bow' or 'crossbow'), named alone; `dry`: the hero's weapon has nothing it can fire (the red !). */
export const emptySocketTip = (of, dry = false, arm = null) => IK.tip({ name: lastSlotName(of), sub: t('ironhud.none') }, (dry ? statusRow(t('ironhud.st_miss'), 'loss') + line(t('hud.ammo_none_title')) : '') + IK.row(t('ironhud.used_with'), t('ironhud.fits_' + (arm || of))), IK.row(t('ironhud.click'), t('ironhud.change_' + of)));

/** The Shop's kind a shooter fires in the worn kind's place, or null: the worn one has run out and no rule of the bar names what flies. `p`: the ammunition's
    supplyPlan, `held` how many of the worn kind the hero has in all. Pure. */
export const firingFor = (p, worn, held) => (worn && !held && p.next && p.next.slot === null && p.next.price !== null && !p.next.hone && p.next.id !== worn ? p.next : null);

/**
 * Patch the open window. `n`: { plan (the ammunition's supplyPlan), role, arm (the weapon's kind), set (its hunt settings), bag (what the hero carries: [{ id, qty }]), all (what it can spend, Storage counted) } as the bar last read it; `msg`: its answer line.
 */
export function patchEquip(pane, ctx, n, msg) {
  const cs = ctx.character, p = n.plan, worn = /** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo || null, qty = (id) => ((n.all || n.bag || []).find((r) => r.id === id) || { qty: 0 }).qty;
  const hunting = huntGear(cs), shoots = shootsItem(n.role, { slot: 'ammo', reqSkill: 'ranged' }), onBar = new Set(p.rules.map((r) => r.sl.action.id));
  /* `go`: { x, say } of a row that is one press, picture to count (owner 2026-12-24: press the thing itself, its picture too), lit whole under the pointer */
  const row = (id, from, under, stock, end, go = null) => { const key = ' data-x="' + (go && go.x) + '" data-n="' + from + ':' + esc(id) + '" data-id="' + esc(go && go.id) + '" data-from="' + from + '"';
    return '<li class="hi-rule" data-hs-act="hi-item" data-kind="ammo" data-id="' + esc(id) + '" data-from="' + from + '">'
      + (go ? '<button type="button" tabindex="' + (end ? -1 : 0) + '" class="hi-r-edit" data-hs-act="hi-rule"' + key + ' aria-label="' + esc(go.say) + '">' : '<span class="hi-r-edit">')
      + '<span class="hi-r-ico">' + itemIconHtml(ctx.glyphs, id) + '</span><span class="hi-r-name"><b>' + esc(itemName(id)) + '</b>' + (under ? '<small>' + under + '</small>' : '') + '</span>' + givesHtml(id) + (stock ? '<span class="hi-stock"><b>' + stock[0] + '</b><small>' + stock[1] + '</small></span>' : '')
      + (go ? '</button>' : '</span>') + '<span class="hi-eq-end">' + end + '</span></li>'; };
  const need = (id) => '<small class="hi-eq-need">' + esc(needOf(id, skillsOf(cs), null).brief) + '</small>', town = '<small class="hi-eq-need">' + esc(t('details.why_town')) + '</small>';
  /* what a press on an available one does, or null: in a hunt a whetstone and Storage wait for town, and one the bar has is in use */
  const goOf = (r) => (r.short || (hunting && (!shoots || r.from === 'storage' || onBar.has(r.id))) ? null : { x: 'wear', id: r.id, word: t(hunting || r.store ? 'ironhud.use' : 'ironhud.equip') });
  const offer = (r) => { const sheaf = r.store ? sheafOfStore(r.store) : 1, shown = r.store ? r.store.id : r.id, go = goOf(r), say = go && go.word + ': ' + itemName(shown);
    const end = r.short ? need(r.id) : go ? IK.btn(go.word, { act: 'hi-rule', attrs: { 'data-x': 'wear', 'data-id': r.id, 'data-from': r.from, 'aria-label': say } }) : !shoots || r.from === 'storage' ? town : '';
    return row(shown, r.from, onBar.has(r.id) ? t('ironhud.on_bar') : '', r.store ? [gold(r.store.price), sheaf > 1 ? t('ironhud.shop_shots', { n: sheaf }) : t('ironhud.shop_each')] : r.from === 'storage' ? [whole(r.n), t('bag.store_in_storage')] : [whole(qty(r.id)), t('ironhud.can_use') + stored(r.id)], end, go && { ...go, say }); };
  /* where to get one: the job that makes it, then the Market on it */
  const ways = (id) => wherePlaces(id).map((p) => linkHtml(p.words, targetOf(p.place))).concat(linkHtml(t('panes.market'), { ...targetOf({ kind: 'market' }), find: id })).join('');
  const shop = firingFor(p, worn, qty(worn)), { list: offered, get } = ammoOffers({ role: n.role, arm: n.arm, bag: n.bag, bank: bankOf(cs), worn, skills: skillsOf(cs), set: n.set, hunting, onBar }), list = offered.filter((r) => !shop || !r.store || r.store.id !== shop.id), none = (w) => '<p class="hi-rule-none">' + w + '</p>';
  /* the rest of it waits in Storage: 2 Carried in red over a list that left out 2,013 read as lost (play review, 2026-12-28) */
  const stored = (id) => { const n = ((bankOf(cs) || []).find((r) => r.id === id) || { qty: 0 }).qty; return n > 0 ? '</small><small class="hi-more">' + t('prep.plus_storage', { n: whole(n) }) : ''; };
  const uses = !!worn && !!p.next && p.next.id === worn;
  /* THE SHOP'S ARROWS FLYING FOR A WORN KIND THAT RAN OUT (played through 2026-12-24: "Steel Arrows, 0 Carried" while Plain Steel Arrows flew): what is shot
     stands first, with its price, and the kind it stands in for under it, None Left */
  const flies = shop ? row(shop.id, 'shop', t('ironhud.used_first'), [gold(shop.price), shop.sheaf > 1 ? t('ironhud.shop_shots', { n: shop.sheaf }) : t('ironhud.shop_each')], '') : '';
  const html = IK.sec(t('ironhud.worn')) + (worn ? '<ol class="is-eq">' + flies + row(worn, 'bag', !fitsSlot(n.role, worn, n.arm) ? t('ironhud.wrong_weapon') : shop ? t('ironhud.none_left') : p.rules.length ? t(uses ? 'ironhud.used_first' : 'ironhud.backup') : '', [whole(qty(worn)), t('ironhud.can_use') + stored(worn)], '', list.some(goOf) ? { x: 'choose', id: worn, say: itemName(worn) + ': ' + t('ironhud.fits_slot') } : null) + '</ol>' : none(t('ironhud.none')))
    + (p.rules.length ? ruleSec(t('ironhud.ammo_rules'), p.rules.length) + '<ol>' + p.rules.map((r, i) => ruleHtml(ctx, p, r, i, givesHtml(r.id))).join('') + '</ol>' : '')
    + (list.length || !get.length ? IK.sec(t('ironhud.fits_slot')) + (list.length ? '<ol class="is-eq is-pick">' + list.map(offer).join('') + '</ol>' : none(t('ironhud.no_' + p.of))) : '')
    + (get.length ? IK.sec(t('ironhud.not_owned')) + '<ol class="is-eq is-get">' + get.map((r) => row(r.id, 'none', '', null, r.short ? need(r.id) : ways(r.id))).join('') + '</ol>' : '');
  attr(pane, 'aria-label', lastSlotName(p.of));
  text(pane.querySelector('.ik-plate'), lastSlotName(p.of));
  patchBody(pane, ctx, html, msg);
}

/* The bar with `id` as its ammunition, sent when that changes it. `add`: put it on a bar that names none (one worn needs no slot). */
async function useOnBar(cs, id, add) {
  const bar = serverBar(cs);
  if (!bar) return { ok: false, error: 'no_bar' };
  const next = pickShot(bar, id, add);
  if (next === null) return { ok: false, error: 'bar_full' };
  if (next === bar) return { ok: true };
  return cs.setHuntOptions(settingsOf(cs).preset, { slots: next });
}

/**
 * The press on an available item, `from` where it stands ('bag', 'storage' or 'shop'): worn in town (out of Storage first), on the bar in a hunt or
 * when the Shop sells it by the shot, and in place of the bar's own pick. The session's answer, or { ok: false, words } when the server's own sections
 * already refuse it.
 */
/* (iron-bar.js actSupplies says a refusal on the window's own line) */
export async function wearAmmo(cs, id, from = 'bag') {
  const shot = shootsItem('ranger', ITEMS[id]), out = huntGear(cs);
  if (out && (!shot || from === 'storage')) return { ok: false, words: t('details.why_town') };
  if (out || from === 'shop') return useOnBar(cs, id, true);
  const why = wearBlock(cs, id, 'ammo');
  if (why) return { ok: false, words: why };
  if (from === 'storage') {
    const held = (bankOf(cs) || []).find((r) => r.id === id);
    const took = await cs.moveStorage(id, takeOf(id, held ? held.qty : 1), 'withdraw');
    if (!took || !took.ok) return took;
  }
  if (/** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo !== id) {
    const worn = await cs.edgeIntent('equip', { equip: { ammo: id } });
    if (!worn || !worn.ok || !shot) return worn;
  }
  if (!shot) return { ok: true };
  return useOnBar(cs, id, false);
}
