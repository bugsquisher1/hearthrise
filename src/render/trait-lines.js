// ════════════════════════════════════════════════════════════════════════
// src/render/trait-lines.js — WHAT A TRAIT DOES, IN ONE SENTENCE (the approved Character screen, ?ui=iron).
//
// Built from the Trait's own rule (src/data/traits.js: raises, scope, move, when) and its rank's shown percent (src/data/gear-steps.js
// shownPct), never typed a Trait at a time, so a rule that moves moves its sentence. The sentences are the language guide's
// (HEARTHRISE-LANGUAGE-GUIDE.md section 10): the unnamed subject is the hero wearing it. "Your target" is the hero's own target; an enemy with
// no "your" is the one struck or the one striking; a healing Trait raises shields too. Pure; the words are data/text/character.js.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/character.js';
import { TRAITS, GEAR_STEPS, traitSizeOf } from '../data/gear-steps.js';   // the Traits through their one door (tests/gear-steps.mjs GS-6)
import { dec } from '../data/lang.js';
import { t } from './player-text.js';

const pct = (n) => dec(n) + '%';
const DEAL = Object.freeze({ spell: 'character.tr_deal_spell', ranged: 'character.tr_deal_ranged' });
/* Each threshold's row by side, and each effect's and the boss's by way (to the struck, from the striking), named whole so every row
   read is a quoted id (tests/text-home.mjs TH-3, TH-4). A side with no row has no sentence. */
const SIDED = Object.freeze({
  target: { above: 'character.c_target_above', below: 'character.c_target_below' },
  self_hp: { above: 'character.c_self_hp_above', below: 'character.c_self_hp_below' },
  self_mana: { above: 'character.c_self_mana_above', below: 'character.c_self_mana_below' },
  party_hp: { above: 'character.c_party_hp_above', below: 'character.c_party_hp_below' },
  healer_mana: { below: 'character.c_healer_mana_below' },
  on_allies: { below: 'character.c_on_allies_below' },
  tank: { below: 'character.c_tank_below' },
  healer: { below: 'character.c_healer_below' },
});
const WAYS = Object.freeze({
  bleed: { to: 'character.c_to_bleed', from: 'character.c_from_bleed' },
  chill: { to: 'character.c_to_chill', from: 'character.c_from_chill' },
  armor_break: { to: 'character.c_to_armor_break' },
  sickness: { to: 'character.c_to_sickness', from: 'character.c_from_sickness' },
  boss: { to: 'character.c_to_boss', from: 'character.c_from_boss' },
});

/* What a Trait that does something says (traits.js `does`): its amount as it is, a count or a percent */
const ACTS = Object.freeze({ wide: 'character.tr_act_wide', linger: 'character.tr_act_linger', give_back: 'character.tr_act_give_back', overheal: 'character.tr_act_overheal',
  crust: 'character.tr_act_crust', repeat: 'character.tr_act_repeat' });

/* The condition's words, or null for one this file has no sentence for (tests/character-iron.mjs holds every Trait to one). */
function condition(w, tr) {
  const side = w.op === 'gt' || w.op === 'gte' ? 'above' : 'below', off = tr.raises === 'offense', way = off ? 'to' : 'from';
  const at = (key) => (SIDED[key][side] ? t(SIDED[key][side], { n: pct(w.value) }) : null);
  const n = pct(Number(String(w.subject).slice(6)) || 0);
  switch (w.metric) {
    case 'target_hp_pct': return at('target');
    case 'target_winding_up': return t('character.c_target_casting');
    case 'target_marked': return t('character.c_target_marked');
    case 'self_hp_pct': return at('self_hp');
    case 'self_mana_pct': return at('self_mana');
    case 'party_hp_pct': return at('party_hp');
    case 'ally_mana_pct': return w.subject === 'healer' ? at('healer_mana') : null;
    case 'allies_below': return w.op === 'eq' ? t('character.c_none_below', { n }) : w.value === 1 ? t('character.c_any_below', { n }) : t('character.c_many_below', { count: w.value, n });
    case 'ally_hp_pct':
      if (side !== 'below') return null;
      if (tr.raises === 'heal' && w.subject === 'lowest') return at('on_allies');
      return w.subject === 'tank' ? at('tank') : w.subject === 'healer' ? at('healer') : null;
    case 'enemy_casting': return w.op === 'eq' ? t('character.c_none_casting') : w.subject === 'self' ? t('character.c_casting_you')
      : w.value > 1 ? t('character.c_many_casting', { count: w.value }) : t('character.c_casting');
    case 'effect_missing': return Object.hasOwn(WAYS, w.value) && w.value !== 'boss' && WAYS[w.value][way] ? t(WAYS[w.value][way]) : null;
    case 'target_weak': return t('character.c_to_weak');
    case 'target_resists': return t('character.c_to_resists');
    case 'target_is_boss': return t(WAYS.boss[way]);
    case 'target_stacks': return w.subject === 'bleed' ? t('character.c_to_bleed_stacks', { count: w.value }) : null;
    case 'attackers': return t('character.c_attackers', { count: w.value });
    case 'front_pair': return t('character.c_front_pair');
    case 'hauled': return t('character.c_hauled');
    case 'own_shield': return t('character.c_own_shield');
    case 'on_fire': return t('character.c_to_burning');
    case 'own_alone': return t('character.c_own_alone');
    case 'item_qty': return t('character.c_ammo', { count: w.value });
    default: return null;
  }
}

/** The sentence of Trait `id` at `rank` (1 to 3), or '' for a Trait or a condition this build has no words for. */
export function traitSentence(id, rank) {
  const tr = Object.hasOwn(TRAITS, id) ? TRAITS[id] : null, shown = tr ? traitSizeOf(tr).shown[rank - 1] : undefined;
  if (!tr || shown === undefined) return '';
  const w = tr.when, p = pct(shown), party = tr.scope === 'party';
  if (tr.does) return Object.hasOwn(ACTS, tr.does) ? t(ACTS[tr.does], { p, n: dec(shown), cap: pct(tr.capPct || 0) }) : '';
  if (w.metric === 'enemies_in_aoe') return tr.move === 'area' && tr.raises === 'offense' ? t('character.tr_deal_area', { p, count: w.value }) : '';
  if (w.metric === 'target_weak' && tr.move === 'spell') return t('character.tr_deal_spell_weak', { p });
  if (tr.trade === 'heal') return t('character.tr_trade_heal', { gain: pct(GEAR_STEPS.shownPct.tradeGain[rank - 1]), p });
  if (w.metric === 'shielded' && party) return t('character.tr_deal_shielded', { p });
  const cond = condition(w, tr);
  if (cond === null) return '';
  if (tr.trade) return t('character.tr_trade', { gain: pct(GEAR_STEPS.shownPct.tradeGain[rank - 1]), p, cond });
  const from = ['effect_missing', 'target_is_boss'].includes(w.metric), ally = w.metric === 'ally_hp_pct';
  const line = tr.raises === 'heal' ? (ally && w.subject === 'lowest' ? t('character.tr_heal_on', { p, on: cond }) : t(ally ? 'character.tr_heal_tank' : 'character.tr_heal', { p, cond }))
    : tr.raises === 'offense' ? t(party ? 'character.tr_deal_party' : DEAL[tr.move] || 'character.tr_deal', { p, cond })
      : t(party ? 'character.tr_guard_party' : from ? 'character.tr_guard_from' : 'character.tr_guard', { p, cond });
  return line + (tr.startMin ? ' ' + t('character.tr_start', { n: String(tr.startMin.value) }) : '');
}
