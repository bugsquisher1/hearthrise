// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-equip.js — THE AMMO OR WHETSTONE WINDOW OF THE NEW ACTION BAR (?ui=iron; owner 2026-12-22: "clicked equipment, and it took me
// to fish"): what stands in the bar's last socket and what the hero carries that fits it. The socket and this window are named by the hero's weapon
// (owner 2026-12-23): Ammo with a Bow or a Crossbow, Whetstone with a melee weapon (iron-supplies.js lastSlotOf). A Wand or a Staff has no socket.
//
//   Equipped     the ammunition or whetstone worn in the ammo slot
//   Rules        a shooter's ammunition on the bar's own slots, in the order it is used (iron-supplies.js ruleHtml)
//   Available    everything carried that this hero's weapon can use, the weakest first. In town a press equips it (ONE `equip` intent); in a hunt
//                the slot itself is fixed (gear-gate.js), so a shooter's press puts the ammunition on the bar and a whetstone waits for town
//
// One it is under the skill for says what it needs where its press would stand. Display and intents only: the server judges both presses.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import '../../data/text/late/details.js';
import { ITEMS } from '../../data/items.js';
import { BASIC_INDEX, BASIC_EFFECT_SHARE } from '../../data/supply-basics.js';
import { HUNT_ROLES, shootsItem } from '../../data/hunt-roles.js';
import { ammoPerShot, honeOf } from '../../core/ammo.js';
import { equipmentOf, skillsOf } from '../../session/item-sections.js';
import { IK } from '../../render/iron-kit.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { attr, text } from '../../render/paint.js';
import { dec } from '../../data/lang.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gearLocked, wearBlock } from '../gear-gate.js';
import { needOf, shortOf } from '../item-lore.js';
import { assignToBar } from '../bar-assign.js';
import { itemIconHtml, itemName } from './bits.js';
import { statusRow, line } from './iron-waits.js';
import { ammoKindName, lastSlotName, needRow, patchBody, ruleHtml, ruleSec } from './iron-supplies.js';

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

/** The tooltip of an item for the slot. `n`: how many are carried; `shop`: what the Shop asks for it, in words, for one bought there. */
export function equipTipHtml(ctx, id, n, shop = '') {
  const s = shotOf(id);
  return IK.tip({ name: itemName(id), sub: ammoKindName(id) }, (s ? IK.row(t('ironhud.damage'), '+' + dec(s.str)) + (s.acc ? IK.row(t('ironhud.accuracy'), '+' + dec(s.acc)) : '') + (s.crit ? IK.row(t('ironhud.crit'), '+' + dec((s.crit * 100).toFixed(1).replace(/\.0$/, '')) + '%') : '')
    + IK.row(t('ironhud.spent'), spentWords(id)) : '') + needRow(ctx.character, id), IK.row(t(shop ? 'ironhud.shop_price' : 'hud.ir_carried'), shop || whole(n)));
}

/** The tooltip of the socket with nothing in it. `of`: 'ammo' or 'whetstone'; `arm`: the weapon that shoots ('bow' or 'crossbow'), named alone; `dry`: the hero's weapon has nothing it can fire (the red !). */
export const emptySocketTip = (of, dry = false, arm = null) => IK.tip({ name: lastSlotName(of), sub: t('ironhud.none') }, (dry ? statusRow(t('ironhud.st_miss'), 'loss') + line(t('hud.ammo_none_title')) : '') + IK.row(t('ironhud.used_with'), t('ironhud.fits_' + (arm || of))), IK.row(t('ironhud.click'), t('ironhud.change_' + of)));

/**
 * Patch the open window. `n`: { plan (the ammunition's supplyPlan), role, arm (the weapon's kind), bag (what the hero carries: [{ id, qty }]) } as the bar last read it; `msg`: its answer line.
 */
export function patchEquip(pane, ctx, n, msg) {
  const cs = ctx.character, p = n.plan, worn = /** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo || null, qty = (id) => ((n.bag || []).find((r) => r.id === id) || { qty: 0 }).qty;
  const hunting = gearLocked(cs), shoots = shootsItem(n.role, { slot: 'ammo', reqSkill: 'ranged' }), onBar = new Set(p.rules.map((r) => r.sl.action.id));
  const line = (id, count, under, end) => '<li class="hi-rule" data-hs-act="hi-item" data-kind="ammo" data-id="' + esc(id) + '"><span class="hi-r-ico">' + itemIconHtml(ctx.glyphs, id) + '</span><span class="hi-r-edit"><b>' + esc(itemName(id)) + '</b>' + (under ? '<small>' + under + '</small>' : '') + '</span>'
    + givesHtml(id) + '<span class="hi-stock"><b>' + whole(count) + '</b><small>' + t('hud.ir_carried') + '</small></span><span class="hi-eq-end">' + end + '</span></li>';
  const press = (id) => (hunting && !shoots ? '<small class="hi-eq-need">' + esc(t('details.why_town')) + '</small>' : hunting && onBar.has(id) ? '' : IK.btn(t(hunting ? 'ironhud.use' : 'ironhud.equip'), { act: 'hi-rule', attrs: { 'data-x': 'wear', 'data-id': id, 'aria-label': t(hunting ? 'ironhud.use' : 'ironhud.equip') + ': ' + itemName(id) } }));
  const list = carriedFor(n.role, n.bag, worn, skillsOf(cs), n.arm), none = (w) => '<p class="hi-rule-none">' + w + '</p>';
  const uses = !!worn && !!p.next && p.next.id === worn;
  const html = IK.sec(t('ironhud.worn')) + (worn ? '<ol class="is-eq">' + line(worn, qty(worn), !fitsSlot(n.role, worn, n.arm) ? t('ironhud.wrong_weapon') : p.rules.length ? t(uses ? 'ironhud.used_first' : 'ironhud.backup') : '', '') + '</ol>' : none(t('ironhud.none')))
    + (p.rules.length ? ruleSec(t('ironhud.ammo_rules'), p.rules.length) + '<ol>' + p.rules.map((r, i) => ruleHtml(ctx, p, r, i, givesHtml(r.id))).join('') + '</ol>' : '')
    + IK.sec(t('ironhud.fits_slot')) + (list.length ? '<ol class="is-eq">' + list.map((r) => line(r.id, r.n, onBar.has(r.id) ? t('ironhud.on_bar') : '', r.short ? '<small class="hi-eq-need">' + esc(needOf(r.id, skillsOf(cs), null).brief) + '</small>' : press(r.id))).join('') + '</ol>'
      : none(t('ironhud.no_' + p.of)));
  attr(pane, 'aria-label', lastSlotName(p.of));
  text(pane.querySelector('.ik-plate'), lastSlotName(p.of));
  patchBody(pane, ctx, html, msg);
}

/** The press on an available item: worn in town, on the bar in a hunt. The session's answer, or { ok: false, words } when the server's own sections already refuse it. */
/* (iron-bar.js actSupplies says a refusal on the window's own line) */
export async function wearAmmo(cs, id) {
  if (gearLocked(cs) && !shootsItem('ranger', ITEMS[id])) return { ok: false, words: t('details.why_town') };
  if (gearLocked(cs)) return assignToBar(cs, id);
  const why = wearBlock(cs, id, 'ammo');
  if (why) return { ok: false, words: why };
  return cs.edgeIntent('equip', { equip: { ammo: id } });
}
