// ════════════════════════════════════════════════════════════════════════
// src/shell/arm-change.js — WHAT ANOTHER KIND OF WEAPON DOES TO THE HERO'S ACTION BAR (independent reviews, 2026-12-31).
//
// A Rare of another weapon type went on at one press of Equip in the Hunt Report, and four abilities of the bar were locked without a word before it.
//
//   locksOf(row, item)   the names of the bar's abilities the weapon in `item` can't use once it is on, for a row of item-verdicts.js; [] when it keeps them all
//   armAsk(row, item)    { move, locks } when putting it on changes the hero's role or locks an ability: such a press asks first; else null
//   armRows(row, item)   the Hunt Report's rows of it, [label, value, tone]: another weapon type, unless the role's own row says so, and how many abilities it locks
//   askWords(ask)        the line such a press asks with
//   wearAsk(cs, item, slot)   that line for `item` put on hero `cs` in `slot`, '' when nothing asks or in a hunt, whose own rules hold the weapon type
// Pure over the server's own sections: a slot switched Off never fires, so it is not counted.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/details.js';
import { ITEMS } from '../data/items.js';
import { disciplineOf, wornRoleKey } from '../data/hunt-roles.js';
import { settingsOf } from '../session/hunt-sections.js';
import { moveOffWeapon } from './bar-draft.js';
import { heroFacts, itemOf, roleMove, setAfter, verdictFor } from './item-verdicts.js';
import { huntGear } from './gear-gate.js';
import { abilityName } from './widgets/bits.js';
import { roleName } from './role-name.js';
import { listWords, whole } from '../render/format.js';
import { t } from '../render/player-text.js';

/** @returns {string[]} */
export function locksOf(row, item) {
  if (!row || row.slot !== 'weapon' && row.slot !== 'shield' || row.need || row.verdict === 'worn') return [];
  const set = settingsOf(row.hero.cs), then = disciplineOf(wornRoleKey(setAfter(item, row.hero, row.slot).eq, ITEMS));
  if (!set || !set.discipline || !then || then === set.discipline) return [];
  const held = set.slots.filter((/** @type {any} */ s) => s && !s.empty && s.enabled !== false && s.action.type === 'ability').map((/** @type {any} */ s) => s.action.id);
  return [...new Set(held.filter((id) => moveOffWeapon(then, id) && !moveOffWeapon(set.discipline, id)).map(abilityName))];
}

export function armAsk(row, item) {
  const move = roleMove(row), locks = locksOf(row, item);
  return move || locks.length ? { move, locks } : null;
}

export function armRows(row, item) {
  const n = locksOf(row, item).length, out = row.otherArm && row.verdict !== 'build' ? [[t('details.why_weapon'), '', 'is-loss']] : [];
  return n ? out.concat([[t('details.locks'), whole(n), 'is-loss']]) : out;
}

export const askWords = (ask) => [ask.move ? t('details.role_to', { role: roleName(ask.move.to) }) : '', ask.locks.length ? t('details.locks') + ': ' + listWords(ask.locks) : ''].filter(Boolean).join(' · ');

export function wearAsk(cs, item, slot) {
  const me = !item || huntGear(cs) ? null : heroFacts(cs), it = me && itemOf(item), ask = it && armAsk(verdictFor(it, me, slot), it);
  return ask ? askWords(ask) + '.' : '';
}
