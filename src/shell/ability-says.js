// ════════════════════════════════════════════════════════════════════════
// src/shell/ability-says.js — AN ABILITY IN WORDS (Tyler's wording review, 2026-12-24): "The description explains what happens. The statistics explain how powerful it is.
// The optional italic line provides tactical guidance."
//
//   abilitySub(id)        the line under its name: the kind of ability and its weapon
//   abilitySays(id)       what a cast does (src/data/text/ability.js does_), its numbers filled from the ability's own row
//   abilityHint(id)        when to use it, or ''
//   statusRows(r, tier)   what a cast leaves on the enemy, as rows: the one set, in the tooltips and in Configure Action
// Every number is a catalogue row's. Pure strings; nothing here gates or sends.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/ability.js';
import '../data/text/late/ironhud.js';
import { ABILITIES, alonePmOf } from '../data/abilities.js';
import { dec } from '../data/lang.js';
import { MONSTER_ROLES } from '../data/monster-roles.js';
import { STATUSES, slowAt, slowScaleAt } from '../data/statuses.js';
import { heldLessPct, heldMorePct } from '../core/hunt/amount.js';
import { MINUS } from '../render/format.js';
import { IK } from '../render/iron-kit.js';
import { hasText, t } from '../render/player-text.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { tickPct } from './action-facts.js';
import { lightWords } from './status-words.js';
import { elementName } from './widgets/bits.js';

const secs = (ms) => dec(ms % 1000 ? (ms / 1000).toFixed(1) : ms / 1000);
const row = (k, v, o) => IK.row(t(k), v, o);

/** The numbers ability `id`'s line may name, off its own row (and its status's). */
export function abilityNumbers(id) {
  const r = ABILITIES[id], self = STATUSES[r.selfStatus], left = self || STATUSES[r.status] || STATUSES[r.patch], out = {};
  if (Number.isInteger(r.healHpPm)) out.hp = dec(r.healHpPm / 10);
  if (r.fx && r.fx.hotMs) out.over = secs(r.fx.hotMs);
  if (self && self.takenPm) out.cut = -heldMorePct(self.takenPm);
  if (left) out.secs = secs(left.durationMs);
  if (left && left.armorPm) out.armor = -left.armorPm / 10;
  if (r.maxHits) out.max = r.maxHits;
  if (r.few) out.few = r.few.n;
  if (r.leechPm) out.leech = r.leechPm / 10;
  if (r.vsStatus) out.more = (r.vsStatus.pm - 1000) / 10;
  return out;
}
export const abilitySays = (id) => t('ability.does_' + id, abilityNumbers(id));
export const abilityHint = (id) => (hasText('ability.hint_' + id) ? t('ability.hint_' + id) : '');
export const abilitySub = (id) => t('ability.type_' + ABILITIES[id].type) + ' · ' + ABILITIES[id].disciplines.map((d) => t('ability.arm_' + d)).join(', ');

/** The line as a paragraph, its status words lit; `on`: status-words.js, where the pointer can reach them. */
export const saysHtml = (id, c = '', on) => '<p' + (c ? ' class="' + c + '"' : '') + '>' + lightWords(esc(abilitySays(id)), on) + '</p>';
export const hintHtml = (id) => { const tip = abilityHint(id); return tip ? '<p class="ik-hint">' + esc(tip) + '</p>' : ''; };

/** What the status a cast leaves does, by its row, at the tier the cast spends; the mark, the interruption and whom it picks. */
export function statusRows(r, tier) {
  const s = r.status ? STATUSES[r.status] : null, sub = { sub: true };
  const left = r.target === 'taunt' ? row('ability.applies', t('ability.taunt')) : !s ? '' : s.parry ? row('ability.prevents', t('ability.next_attack', { secs: secs(s.durationMs) }))
    : row('ability.applies', s.durationMs ? t('ability.applies_for', { status: s.name, secs: secs(s.durationMs) }) : s.name)
      + (s.slowPm ? row('ability.enemy_damage', MINUS + heldLessPct(slowAt(s, slowScaleAt(s, tier))) + '%', sub) : s.dealtPm < 0 ? row('ability.enemy_damage', MINUS + -heldMorePct(s.dealtPm) + '%', sub) : s.takenPm ? row('ability.damage_taken', '+' + heldMorePct(s.takenPm) + '%', sub) : '')
      + (s.armorPm < 0 ? IK.row(t('ironhud.enemy_armor'), MINUS + -s.armorPm / 10 + '%', sub) : '') + (s.tick && !s.heals ? IK.row(t('ironhud.per_second'), t('ironhud.of_basic', { pct: tickPct(s, tier) }), sub) : '')
      + (s.deepens ? IK.row(t('ironhud.stacks'), t('ironhud.stacks_per_hit', { n: s.maxStacks }), sub) : '') + (s.pierces ? IK.row(t('ironhud.ignores_armor'), t('ironhud.yes'), sub) : '')
      + (s.silence ? row('ability.prevents', t('configure.enemy_abilities'), sub) : '');
  return (r.element ? row('ability.damage_type', elementName(r.element)) : '')
    + (r.target === 'mark' ? row('ability.damage_taken', t('ability.taken_for', { pct: heldMorePct(r.bonusPct * 10), secs: secs(r.durMs) })) : '') + left
    + (r.interrupts === true ? row('ability.interrupts', t('ability.wind_up')) : '')
    + (r.pushMs > 0 ? row('ability.delays', t('ironhud.secs', { n: secs(r.pushMs) })) : '')
    + (Array.isArray(r.prefers) ? row('ability.prefers', r.prefers.map((id) => MONSTER_ROLES[id].name).join(', ')) : '')
    + (Number.isInteger(r.aloneHitPm) ? row('ability.alone', '+' + (alonePmOf(r, true) - 1000) / 10 + '%') : '');
}
