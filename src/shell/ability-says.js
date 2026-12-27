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
import { ABILITIES, ABILITY_RULES, alonePmOf } from '../data/abilities.js';
import { dec } from '../data/lang.js';
import { MONSTER_ROLES } from '../data/monster-roles.js';
import { BURST_TILES, STATUSES, SWING_MAX, slowAt, slowScaleAt } from '../data/statuses.js';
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
  const r = ABILITIES[id], self = STATUSES[r.selfStatus || r.allyStatus], left = self || STATUSES[r.status] || STATUSES[r.patch], lay = left && left.lays ? STATUSES[left.lays] : null, out = {};
  if (Number.isInteger(r.healHpPm)) out.hp = dec(r.healHpPm / 10);
  if (r.fx && r.fx.hotMs) out.over = secs(r.fx.hotMs);
  if (self && self.takenPm) out[self.takenPm < 0 ? 'cut' : 'worse'] = Math.abs(heldMorePct(self.takenPm));
  if (self) selfNumbers(self, out);
  if (left) out.secs = secs(left.durationMs);
  if (left && left.armorPm) out.armor = -left.armorPm / 10;
  if (left && left.dealtPm) out.weaker = -heldMorePct(left.dealtPm);
  if (lay && lay.slowPm) out.weaker = heldLessPct(lay.slowPm);
  if (left && left.deepens) out.stacks = left.maxStacks;
  if (left && left.linkPm) out.share = left.linkPm / 10;
  if (left && left.burstPm) { out.burst = left.burstPm / 10; out.tiles = BURST_TILES; }
  if (r.maxHits) out.max = r.maxHits;
  if (r.few) out.few = r.few.n;
  if (r.leechPm) out.leech = r.leechPm / 10;
  if (r.vsStatus) { out.more = (r.vsStatus.pm - 1000) / 10; out.window = secs(STATUSES[r.vsStatus.status].durationMs); }
  if (r.low) { out.more = (r.low.pm - 1000) / 10; out.low = r.low.pct; }
  if (r.selfStacks) out.hits = r.selfStacks;
  if (r.costHpPm) out.pay = r.costHpPm / 10;
  if (r.spreads) out.tiles = r.spreads;
  if (r.drags) out.pulls = r.drags;
  if (r.reach || r.len) out.reach = r.reach || r.len;
  if (r.hastens) out.sooner = secs(r.hastens.ms);
  if (r.stunMs || r.topplesMs) out.down = secs(r.stunMs || r.topplesMs);
  if (Number.isInteger(r.blades) || r.recalls) bladeNumbers(r, self, left, out);
  if (self && self.releases) { out.cap = self.maxStacks; out.tiles = self.releases; }
  if (r.turnsMs) { out.hold = secs(r.turnsMs); out.turns = r.turns; }
  return out;
}
/* Spirit Blades (data/spirit-blades.js): how wide the blades go, how many enemies or allies get one, the health it waits for, and what the status one leaves is worth */
function bladeNumbers(r, self, left, out) {
  const round = r.r || (self && self.circles && self.circles.r);
  if (round) out.radius = round;
  if (r.darts || r.lends) out.darts = r.darts || r.blades;
  if (r.whenBelowPct) out.below = r.whenBelowPct;
  if (self && self.fallsPm) out.last = self.fallsPm / 1000;
  if (!self && left && left.takenPm > 0) out.worse = heldMorePct(left.takenPm);
}
/* what the status a cast leaves on its own hero is worth: a faster attack, a stronger next cast, health or a shield off each enemy hit, a slower enemy */
function selfNumbers(s, out) {
  if (s.quickPm) out.faster = s.quickPm / 10;
  if (s.castPm > 0) { out.up = s.castPm / 10; out.cap = (s.castPm * s.maxStacks) / 10; }
  if (s.drinksPm) out.drink = s.drinksPm / 10;
  if (s.feedsPm || s.shellsPm) { out.each = dec((s.feedsPm || s.shellsPm) / 10); out.swing = SWING_MAX; }
  if (s.stallsMs) out.delay = secs(s.stallsMs);
}
/* (every interrupt says the boss's limit: monster-spells.js interrupt) */
export const abilitySays = (id) => t('ability.does_' + id, abilityNumbers(id)) + (ABILITIES[id].interrupts === true ? ' ' + t('ability.boss_limit', { n: ABILITY_RULES.bossInterrupts }) : '');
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
      + (s.silence ? row('ability.prevents', t('ability.enemy_abilities'), sub) : '') + (s.stuns ? row('ability.prevents', t('ability.enemy_acts'), sub) : '');
  return (r.element ? row('ability.damage_type', elementName(r.element)) : '')
    + (r.target === 'mark' ? row('ability.damage_taken', t('ability.taken_for', { pct: heldMorePct(r.bonusPct * 10), secs: secs(r.durMs) })) : '') + left
    + (r.interrupts === true ? row('ability.interrupts', t('ability.wind_up')) : '')
    + (r.blades ? row('ability.blades_sent', t('ability.blades_for', { n: r.blades, secs: secs(r.awayMs) })) : '')
    + (r.pushMs > 0 ? row('ability.delays', t('ironhud.secs', { n: secs(r.pushMs) })) : '')
    + (Array.isArray(r.prefers) ? row('ability.prefers', r.prefers.map((id) => MONSTER_ROLES[id].name).join(', ')) : '')
    + (Number.isInteger(r.aloneHitPm) ? row('ability.alone', '+' + (alonePmOf(r, true) - 1000) / 10 + '%') : '');
}
