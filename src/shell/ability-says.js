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
import { ALWAYS_ON, COVER, DASH, FLAME, SAVED, SUPPER } from '../data/roads.js';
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
  if (r.rams) out.len = r.len;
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
  if (left && left.coversPm) { out.share = left.coversPm / 10; out.low = r.whenBelowPct; out.turns = COVER.turns; }
  if (r.tree && r.patch) out.secs = secs(STATUSES[r.patch].durationMs);   // (the storm's own time, not the Chill's)
  if (r.drains) { out.more = (r.drains - 1000) / 10; out.tiles = r.r; }
  if (r.spendsSaved) { out.more = r.spendsSaved / r.hitPm * 10; out.need = r.savedLeast / 10; out.cap = SAVED.most / 10; }
  if (r.hexes) out.worse = heldMorePct(left.takenPm);
  if (self && self.sweeps) out.tiles = self.sweeps;
  if (r.slams) { out.tiles = r.slams.r; out.others = secs(r.slams.knocksMs); out.hold = secs(r.slams.turnsMs); }
  if (r.carries) out.tiles = r.carries;
  if (r.rides) out.hold = secs(r.rides);
  if (r.lures) { out.tiles = r.lures.r; out.secs = secs(STATUSES.scarecrow.burstsMs); }
  if (r.kegs) { out.tiles = r.kegs.r; out.share = left.storesPm / 10; out.secs = secs(left.burstsMs); }
  if (left && left.endsPm) out.low = left.endsPm / 10;
  if (self && self.shotMs) { out.every = secs(self.shotMs); out.push = self.shoves; }
  if (r.pins) { out.secs = secs(left.tornMs); out.sooner = secs(r.pins.soonerMs); }
  if (r.feeds) { const s = STATUSES[SUPPER.status]; out.kills = r.fills; out.back = r.feeds / 10; out.faster = s.quickPm / 10; out.secs = secs(s.durationMs); }
  if (self && self.bitesPm) out.back = self.bitesPm / 10;
  if (r.tree) bigNumbers(r, self, out);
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
/** The numbers an Ultimate Ability's line may name besides (abilities.js `tree`). */
function bigNumbers(r, self, out) {
  if (r.fells) out.rest = r.fells.restPm / 10;
  if (r.calls) out.strikes = r.calls;
  if (r.drinksPm) out.back = r.drinksPm / 10;
  if (r.leap) { const g = STATUSES[r.patch], on = STATUSES[g.lays]; Object.assign(out, { tiles: r.leap.r, rest: r.leap.sharePm / 10, secs: secs(g.durationMs), weaker: heldLessPct(on.slowPm) }); }
  if (r.fuses) out.secs = secs(STATUSES[r.status].burstsMs);
  if (r.wave) Object.assign(out, { near: r.radius, tiles: r.wave.r, far: r.wave.far });
  if (r.blazes) Object.assign(out, { secs: secs(STATUSES[r.blazes].durationMs), every: secs(FLAME.everyMs), most: FLAME.most, tiles: FLAME.r });
  if (self && self.whirlsMs) Object.assign(out, { secs: secs(self.durationMs - self.durationMs % self.whirlsMs), tiles: self.sweepsWide, less: (1000 - self.barePm) / 10 });
}
/** The sword's own (roads.js ALWAYS_ON): no button, a new form of Cross Cut. None while the sword alone is archived. */
const always = ALWAYS_ON.crosswind;
const alwaysSays = () => t('ability.does_' + always.id, { share: always.fx[0].bp / 100, move: ABILITIES[DASH.of].n, tiles: DASH.r, secs: secs(DASH.clockMs) });
export const abilitySays = (id) => (always && id === always.id ? alwaysSays() : t('ability.does_' + id, abilityNumbers(id)));
export const abilityHint = (id) => (hasText('ability.hint_' + id) ? t('ability.hint_' + id) : '');
export const abilitySub = (id) => t('ability.type_' + ABILITIES[id].type) + ' · ' + ABILITIES[id].disciplines.map((d) => t('ability.arm_' + d)).join(', ');

/** The line as a paragraph, its status words lit; `on`: status-words.js, where the pointer can reach them. */
export const saysHtml = (id, c = '', on) => '<p' + (c ? ' class="' + c + '"' : '') + '>' + lightWords(esc(abilitySays(id)), on) + '</p>';
export const hintHtml = (id) => { const tip = abilityHint(id); return tip ? '<p class="ik-hint">' + esc(tip) + '</p>' : ''; };

/** What the status a cast leaves does, by its row, at the tier the cast spends; the mark, the interruption and whom it picks. */
export function statusRows(r, tier) {
  const s = r.status ? STATUSES[r.status] : null, sub = { sub: true };
  const left = r.target === 'taunt' ? row('ability.applies', t('ability.taunt')) : !s ? '' : s.parry ? row('ability.prevents', t('ability.next_attack', { secs: secs(s.durationMs) }))
    : row('ability.applies', s.durationMs ? t('ability.applies_for', { status: s.name, secs: secs(s.burstsMs || s.durationMs) }) : s.name)
      + (s.slowPm ? row('ability.enemy_damage', MINUS + heldLessPct(slowAt(s, slowScaleAt(s, tier))) + '%', sub) : s.dealtPm < 0 ? row('ability.enemy_damage', MINUS + -heldMorePct(s.dealtPm) + '%', sub) : s.takenPm ? row('ability.damage_taken', '+' + heldMorePct(s.takenPm) + '%', sub) : '')
      + (s.armorPm < 0 ? IK.row(t('ironhud.enemy_armor'), MINUS + -s.armorPm / 10 + '%', sub) : '') + (s.tick && !s.heals ? IK.row(t('ironhud.per_second'), t('ironhud.of_basic', { pct: tickPct(s, tier) }), sub) : '')
      + (s.deepens ? IK.row(t('ironhud.stacks'), t('ironhud.stacks_per_hit', { n: s.maxStacks }), sub) : '') + (s.pierces ? IK.row(t('ironhud.ignores_armor'), t('ironhud.yes'), sub) : '')
      + (s.silence ? row('ability.prevents', t('ability.enemy_abilities'), sub) : '') + (s.stuns ? row('ability.prevents', t('ability.enemy_acts'), sub) : '');
  return (r.element ? row('ability.damage_type', elementName(r.element)) : '')
    + (r.target === 'mark' ? row('ability.damage_taken', t('ability.taken_for', { pct: heldMorePct(r.bonusPct * 10), secs: secs(r.durMs) })) : '') + left
    + (r.interrupts === true ? row('ability.interrupts', t('ability.wind_up')) + row('ability.boss_limit', t('ability.boss_times', { n: ABILITY_RULES.bossInterrupts }), sub) : '')
    + (r.blades ? row('ability.blades_sent', t('ability.blades_for', { n: r.blades, secs: secs(r.awayMs) })) : '')
    + (r.pushMs > 0 ? row('ability.delays', t('ironhud.secs', { n: secs(r.pushMs) })) : '')
    + (Array.isArray(r.prefers) ? row('ability.prefers', r.prefers.map((id) => MONSTER_ROLES[id].name).join(', ')) : '')
    + (Number.isInteger(r.aloneHitPm) ? row('ability.alone', '+' + (alonePmOf(r, true) - 1000) / 10 + '%') : '');
}
