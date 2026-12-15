// ════════════════════════════════════════════════════════════════════════
// src/shell/gear-gate.js — WHAT THE SERVER'S OWN SECTIONS ALREADY SAY ABOUT CHANGING GEAR.
//
// PURE. The screen never offers what the server refuses (CLAUDE.md §6; Tyler
// 2026-10-24, "Gear swapping isn't working": an Equip the engine refused said
// nothing). The facts the client already holds from the server decide it:
//   the hero's session open in the server's `hunt` section. At the Training Yard every equip waits for town (equip.js `hunt_open`,
//                     hr_hunt_equip `training_open`). In a HUNT (Tyler 2026-12-06) a piece from the bag goes on by the hunt's rules
//                     (1175-hunt-equip.sql hr_hunt_equip): armor freely, the weapon only for one of its type, and nothing that changes
//                     the role, the ammo slot or lowers max health or mana (huntSwapRefusal, the server's checks in its order, read
//                     over the worn set and the pieces already on their way: the `hunt_equip` section)
//   the requirement   the item's catalogue row (a skill, or the hero's Level:
//                     item-lore.js needOf) against the server's own number
// A control these turn off says why beside it. When a number is not known yet the
// press is allowed and the server's answer is shown: never a client-only guess.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { roleWeaponOf, roleKeyOf } from '../data/hunt-roles.js';
import { WEAPON_WORDS } from '../data/hunt-hud.js';
import { expandItemSlot } from '../data/gathering.js';
import { trainingOf } from '../data/training.js';
import { armourWeights } from '../core/vitals.js';
import { huntOf } from '../session/hunt-sections.js';
import { skillsOf, equipmentOf } from '../session/item-sections.js';
import { levelOf } from '../session/character-sections.js';
import { huntEquipOf } from '../session/hunt-equip-sections.js';
import { REFUSAL_VERB_WORDS, REFUSAL_WORDS } from '../data/refusal-words.js';
import { t, hasText } from '../render/player-text.js';
import { needOf } from './item-lore.js';
import { busyWords } from './training-words.js';
import { equipOps, equipSlotFor } from './bag-model.js';

/** The words beside a gear control the Training Yard turns off (one piece: the engine's own refusal line). */
export const GEAR_HUNT_WORDS = Object.freeze({
  one: REFUSAL_VERB_WORDS.equip.hunt_open,
  upgrades: 'Leave the hunt to equip',
});

/** True while the server holds this hero in an open session: its `hunt` section open and its state in combat, the two
 *  facts the engine's own check reads (equip.js), each replaced by every envelope. */
export function gearLocked(cs) {
  const h = huntOf(cs);
  const st = cs && typeof cs.read === 'function' ? cs.read('state') : null;
  return !!h && !h.ended && !!st && st.active_kind === 'combat';
}

/** True while that session is a HUNT (not the Training Yard): gear goes on by the hunt's rules then (hr_hunt_equip, session/hunt-equip-intents.js huntEquip). */
export function huntGear(cs) {
  return gearLocked(cs) && !trainingOf(huntOf(cs).huntId);
}

/** Why the open session turns gear off whole, in words ('' when it does not): the yard's while the hero trains (training-words.js busyWords,
    post-140 audit C7). A hunt turns nothing off whole: each piece says its own rule (wearBlock). `which`: 'one' a piece, 'upgrades' Equip upgrades. */
export function gearLockWhy(cs, which = 'one') {
  if (!gearLocked(cs) || huntGear(cs)) return '';
  return which === 'upgrades' ? busyWords(cs, GEAR_HUNT_WORDS.upgrades, 'training.busy_upgrades') : busyWords(cs, GEAR_HUNT_WORDS.one, 'training.busy_gear');
}

/** The worn set once every piece already on its way is on (the `hunt_equip` section over `equipment`): what the hunt's rules judge a press
    against, the server's own base (1175-hunt-equip.sql). */
export function huntBase(cs) {
  const base = Object.assign({}, equipmentOf(cs) || {});
  for (const p of huntEquipOf(cs)) { if (p.item === null) delete base[p.slot]; else base[p.slot] = p.item; }
  return base;
}

/** The slots whose piece is still on its way. */
export const huntPendingSlots = (cs) => huntEquipOf(cs).map((p) => p.slot);

/** The press's delta in a hunt: `id` into `slot` with the off-hand off beside a two-handed weapon (bag-model.js equipOps, no ammo: the ammo
    slot stays as it is in a hunt), or `{ slot: null }` to take it off. */
export function huntOps(slot, id, base) {
  const ops = id ? equipOps(slot, id, base) : { [slot]: null };
  delete ops.ammo;
  return ops;
}

/**
 * THE HUNT'S RULES (1175-hunt-equip.sql hr_hunt_equip, Tyler 2026-12-06), PURE: the server's refusal of putting `ops` ({ slot: id | null })
 * on over `base` (huntBase), in its order, as { error, ... }, or null when it would go on. `pending`: the slots still on their way. The
 * server re-checks every one (and the Level, which needOf words); this only keeps the screen from offering what it refuses.
 */
export function huntSwapRefusal(base, ops, pending = [], items = ITEMS) {
  const b = base || {}, o = ops || {};
  const eff = {};
  for (const k of Object.keys(o).sort()) {
    if (k === 'ammo') return { error: 'hunt_ammo', equip_slot: k };
    if (pending.includes(k)) return { error: 'equip_pending', equip_slot: k };
    const id = o[k];
    if (id === null) {
      const w = typeof o.weapon === 'string' ? items[o.weapon] : null;
      if (k !== 'shield' || !w || w.twoHanded !== true) return { error: 'hunt_take_off', equip_slot: k };
      if (b[k]) eff[k] = null;
      continue;
    }
    const it = items[id];
    if (!it || !expandItemSlot(it.slot).includes(k)) return { error: 'wrong_slot', item_id: id, equip_slot: k };
    if (b[k] !== id) eff[k] = id;
  }
  if (!Object.keys(eff).length) return { error: 'no_change' };
  const after = Object.assign({}, b);
  for (const k of Object.keys(eff)) { if (eff[k] === null) delete after[k]; else after[k] = eff[k]; }
  const of = (id) => (id ? items[id] || null : null);
  /* (1) the weapon's type (hr_hunt_weapons.weapon_type: roleWeaponOf), (2) the role key (the shield arm), (3) two hands, (4) max HP and mana */
  const wk0 = roleWeaponOf(of(b.weapon)), wk1 = roleWeaponOf(of(after.weapon));
  if (wk1 !== wk0) return { error: 'hunt_weapon_type', wears: wk0, item_id: after.weapon || null };
  const rk0 = roleKeyOf(of(b.weapon), of(b.shield)), rk1 = roleKeyOf(of(after.weapon), of(after.shield));
  if (rk1 !== rk0) return { error: 'hunt_role', wears: rk0, would: rk1 };
  if (of(after.weapon) && of(after.weapon).twoHanded === true && after.shield) return { error: 'two_handed', equip_slot: 'shield' };
  const w0 = armourWeights(b, items), w1 = armourWeights(after, items);
  if (w1.heavy < w0.heavy || w1.light < w0.light) return { error: 'hunt_vitals', lost: w1.heavy < w0.heavy ? 'health' : 'mana' };
  return null;
}

/** A hunt refusal (huntSwapRefusal's, or the server's answer) in words, naming the weapon type where it can; '' for none. */
export function huntSwapWords(r) {
  if (!r || !r.error) return '';
  if (r.error === 'hunt_weapon_type') {
    if (r.wears === 'neutral') return t('bag.hunt_weapon_town');
    const type = hasText('bag.hunt_type_' + r.wears) ? t('bag.hunt_type_' + r.wears) : String(WEAPON_WORDS[r.wears] || r.wears).toLowerCase();
    return t('bag.hunt_weapon_only', { type });
  }
  if (r.error === 'hunt_vitals') return t(r.lost === 'mana' ? 'bag.hunt_vitals_mana' : 'bag.hunt_vitals_health');
  const key = { hunt_role: 'bag.hunt_role', hunt_take_off: 'bag.hunt_take_off', hunt_ammo: 'bag.hunt_ammo', equip_pending: 'bag.hunt_pending' }[r.error];
  if (key) return t(key);
  return REFUSAL_VERB_WORDS.hunt_equip[r.error] || REFUSAL_WORDS[r.error] || '';
}

/** In a hunt: why putting `id` into `slot` (null: the slot its item goes in), or taking `slot`'s piece off (`id` null), would be refused
    by the hunt's rules, in words, or ''. '' outside a hunt. */
export function huntWearWhy(cs, slot, id) {
  if (!huntGear(cs)) return '';
  const base = huntBase(cs);
  const k = slot || (id ? equipSlotFor(id, base) : null);
  if (!k) return '';
  return huntSwapWords(huntSwapRefusal(base, huntOps(k, id, base), huntPendingSlots(cs)));
}

/** "Equip upgrades" in a hunt: the plan (upgrade-plan.js) cut to what the hunt's rules let on, each op kept only beside the ones kept before
    it; the plan whole outside a hunt. */
export function huntPlan(cs, plan) {
  if (!plan || !huntGear(cs)) return plan;
  const base = huntBase(cs), pending = huntPendingSlots(cs), ops = {};
  for (const k of Object.keys(plan.ops || {})) {
    const next = Object.assign({}, ops, { [k]: plan.ops[k] });
    if (!huntSwapRefusal(base, next, pending)) ops[k] = plan.ops[k];
  }
  /* a free Rare goes on in town only (hr_piece_wear refuses a hunt): none is in a hunt's plan; a tie is one press a piece (upgrade-plan.js
     choicePress) only where the hunt takes every piece of it, by the same refusal */
  const choices = (plan.choices || []).map((c) => (c.held && c.ids.some((id) => huntSwapRefusal(base, { [c.slot]: id }, pending)) ? Object.assign({}, c, { held: false }) : c));
  return Object.assign({}, plan, { ops, picks: plan.picks.filter((p) => !p.piece && ops[p.slot] === p.id), wear: [], choices });
}

/** The hero's requirement for `id` in words against the server's numbers: { text, short }, or null (none). */
function gearNeed(cs, id) {
  const lv = levelOf(cs);
  return needOf(id, skillsOf(cs), lv ? lv.level : null);
}

/** What a ROW that lists `id` says when this hero is under what it asks ("Requires Level 10"), else '' (QA pass 13: a Level 5 hero paid for two
    Level 10 pieces, the Shop said it on hover alone). Buying, listing and keeping stay allowed: the engine refuses the wearing only. */
export function rowNeed(cs, id) {
  const need = id ? gearNeed(cs, id) : null;
  return need && need.short ? need.brief : '';
}
/** A row's words with that after them. */
export const withNeed = (cs, id, words = '') => [words, rowNeed(cs, id)].filter(Boolean).join(' · ');

/**
 * Why putting `id` on (or, with no id, taking a piece off) would be refused, in words, or '' when the server's
 * sections say nothing against it (or do not know yet). `slot`: the slot the press names (none: the one `id` goes in).
 */
export function wearBlock(cs, id, slot) {
  if (gearLocked(cs) && !huntGear(cs)) return gearLockWhy(cs);
  const hunt = gearLocked(cs) ? huntWearWhy(cs, slot || null, id || null) : '';
  if (hunt) return hunt;
  const need = id ? gearNeed(cs, id) : null;
  return need && need.short ? need.text + '.' : '';
}
