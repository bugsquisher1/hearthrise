// ════════════════════════════════════════════════════════════════════════
// src/render/trait-lines.js — WHAT A TRAIT DOES, IN ONE SENTENCE (the approved Character screen, ?ui=iron).
//
// Built from the Trait's own rule (src/data/traits.js: raises, scope, move, when) and its rank's shown percent (src/data/gear-steps.js
// shownPct), never typed a Trait at a time, so a rule that moves moves its sentence. The sentences are the language guide's
// (HEARTHRISE-LANGUAGE-GUIDE.md section 10): the unnamed subject is the hero wearing it. "Your target" is the hero's own target; an enemy with
// no "your" is the one struck or the one striking; a healing Trait raises shields too. Pure; the words are data/text/character.js.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/character.js';
import { TRAITS } from '../data/traits.js';
import { GEAR_STEPS } from '../data/gear-steps.js';
import { dec } from '../data/lang.js';
import { t } from './player-text.js';

const pct = (n) => dec(n) + '%';
const DEAL = Object.freeze({ spell: 'character.tr_deal_spell', ranged: 'character.tr_deal_ranged' });
const EFFECTS = Object.freeze(['bleed', 'chill', 'sickness']);

/* The condition's words, or null for one this file has no sentence for (tests/character-iron.mjs holds every Trait to one). */
function condition(w, tr) {
  const side = w.op === 'gt' || w.op === 'gte' ? 'above' : 'below', off = tr.raises === 'offense', way = off ? 'to' : 'from';
  const at = (key) => t('character.' + key + '_' + side, { n: pct(w.value) });
  const n = pct(Number(String(w.subject).slice(6)) || 0);
  switch (w.metric) {
    case 'target_hp_pct': return at('c_target');
    case 'target_winding_up': return t('character.c_target_casting');
    case 'target_marked': return t('character.c_target_marked');
    case 'self_hp_pct': return at('c_self_hp');
    case 'self_mana_pct': return at('c_self_mana');
    case 'party_hp_pct': return at('c_party_hp');
    case 'ally_mana_pct': return w.subject === 'healer' && side === 'below' ? at('c_healer_mana') : null;
    case 'allies_below': return w.op === 'eq' ? t('character.c_none_below', { n }) : w.value === 1 ? t('character.c_any_below', { n }) : t('character.c_many_below', { count: w.value, n });
    case 'ally_hp_pct':
      if (side !== 'below') return null;
      if (tr.raises === 'heal' && w.subject === 'lowest') return at('c_on_allies');
      return w.subject === 'tank' ? at('c_tank') : w.subject === 'healer' ? at('c_healer') : null;
    case 'enemy_casting': return w.op === 'eq' ? t('character.c_none_casting') : w.subject === 'self' ? t('character.c_casting_you')
      : w.value > 1 ? t('character.c_many_casting', { count: w.value }) : t('character.c_casting');
    case 'effect_missing': return EFFECTS.includes(w.value) ? t('character.c_' + way + '_' + w.value) : null;
    case 'target_weak': return t('character.c_to_weak');
    case 'target_resists': return t('character.c_to_resists');
    case 'target_is_boss': return t('character.c_' + way + '_boss');
    case 'item_qty': return t('character.c_ammo', { count: w.value });
    default: return null;
  }
}

/** The sentence of Trait `id` at `rank` (1 to 3), or '' for a Trait or a condition this build has no words for. */
export function traitSentence(id, rank) {
  const tr = Object.hasOwn(TRAITS, id) ? TRAITS[id] : null, shown = GEAR_STEPS.shownPct.rank[rank - 1];
  if (!tr || shown === undefined) return '';
  const w = tr.when, p = pct(shown), party = tr.scope === 'party';
  if (w.metric === 'enemies_in_aoe') return tr.move === 'area' && tr.raises === 'offense' ? t('character.tr_deal_area', { p, count: w.value }) : '';
  if (w.metric === 'target_weak' && tr.move === 'spell') return t('character.tr_deal_spell_weak', { p });
  const cond = condition(w, tr);
  if (cond === null) return '';
  if (tr.trade) return t('character.tr_trade', { gain: pct(GEAR_STEPS.shownPct.tradeGain[rank - 1]), p, cond });
  const from = ['effect_missing', 'target_is_boss'].includes(w.metric), ally = w.metric === 'ally_hp_pct';
  const line = tr.raises === 'heal' ? (ally && w.subject === 'lowest' ? t('character.tr_heal_on', { p, on: cond }) : t(ally ? 'character.tr_heal_tank' : 'character.tr_heal', { p, cond }))
    : tr.raises === 'offense' ? t(party ? 'character.tr_deal_party' : DEAL[tr.move] || 'character.tr_deal', { p, cond })
      : t(party ? 'character.tr_guard_party' : from ? 'character.tr_guard_from' : 'character.tr_guard', { p, cond });
  return line + (tr.startMin ? ' ' + t('character.tr_start', { n: String(tr.startMin.value) }) : '');
}
