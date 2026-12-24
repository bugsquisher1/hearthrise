// ════════════════════════════════════════════════════════════════════════
// src/shell/ammo-plan.js — WHAT A SHOOTER WILL SPEND, IN THE ENGINE'S ORDER (pure).
//
// Tyler 2026-12-20: "Shouldn't I just click into the ammo slot to configure what ammo I'm using and when?" The ammo the player picks
// is the ammo the hero shoots (src/core/hunt/conditions.js attackOrder, damage.js pickShot): the bar's ammo slots with conditions,
// then the bar's other ammo, then the worn ammo, each on what the hero carries of it and then its store partner before the next.
// A row with no condition that can fire is the last one anything flies from: a free stack never runs out, and a priced one falls to
// the store behind it. Read by Before you go's ammo line (hunt-go.js) and the bar's Ammo socket (widgets/vitals-hub.js).
// The ammo slot's red ! is no main shot, in both looks (noShot, and patchAmmo in place).
// No DOM, no clock, no state.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { shootsItem } from '../data/hunt-roles.js';
import { attackOrder, DEFAULT_ATTACK_ROW } from '../core/hunt/conditions.js';
import { ammoPerShot } from '../core/ammo.js';
import { storeOf } from './bar-draft.js';
import { shortOf } from './item-lore.js';

/**
 * The steps a shooter's shots walk: `set` the server's hunt_settings (its slots, role, store rows and supply setting), `worn` the
 * equipment's ammo, `carried` what the hero carries now ([{ id, qty }]), `skills` the server's. Answers
 * { steps: [{ id, ruled, n, free, store }], locked: [{ id, text }] }: `n` how many it carries, `free` a free stack, `store` the store
 * row behind it (storeOf) or null. Steps end at the first one with no condition that can fire. An ammo the hero's skill can't use yet
 * is passed over (abilities.js shotLine) and listed in `locked` with its words. A set whose weapon shoots nothing has no steps.
 */
export function shotPlan(set, worn, carried, skills) {
  const rows = (set.slots || []).filter((sl) => sl && !sl.empty && sl.enabled !== false && sl.action.type === 'attack_with_item').map((sl) => ({ rule: sl.id, slot: sl }));
  const order = [], locked = [];
  for (const r of attackOrder(rows.concat([DEFAULT_ATTACK_ROW]))) {
    const id = r.slot.action.id === 'loaded' ? worn : r.slot.action.id;
    if (!id || !shootsItem(set.role, ITEMS[id], set.arm)) continue;
    const short = shortOf(id, skills, null);
    if (short) { if (!locked.some((l) => l.id === id)) locked.push({ id, text: short.text }); continue; }
    const ruled = (r.slot.conditions || []).length > 0, seen = order.find((o) => o.id === id);
    if (seen) seen.ruled = seen.ruled && ruled;
    else order.push({ id, ruled });
  }
  const storeOn = set.supplySource === 'store' || set.onEmpty === 'switch';
  const steps = [];
  for (const o of order) {
    const n = ((carried || []).find((r) => r.id === o.id) || {}).qty || 0;
    const free = n > 0 && ammoPerShot(ITEMS[o.id]) === 0;
    const store = !free && storeOn ? storeOf({ type: 'attack_with_item', id: o.id }, set.store) : null;
    if (n > 0 || store) steps.push({ id: o.id, ruled: o.ruled, n, free, store });
    if ((n > 0 || store) && !o.ruled) break;
  }
  return { steps, locked };
}

/** The step a shot takes when no condition holds (the plan's last), or null: nothing to shoot. */
export const mainShot = (plan) => (plan.steps.length && !plan.steps[plan.steps.length - 1].ruled ? plan.steps[plan.steps.length - 1] : null);

/** Does the hero's weapon shoot with nothing it can fire (Tyler 2026-12-23: "need a red ! point on the ammo slot")? The engine's own rule, so a
    whetstone left on after a sword is swapped for a bow is marked, arrows left on for a crossbow are, and ammo that does fire never is. False until the bag has come. */
export const noShot = (set, worn, carried, skills) => !!set && !!carried && shootsItem(set.role, { slot: 'ammo', reqSkill: 'ranged' }) && !mainShot(shotPlan(set, worn, carried, skills));
