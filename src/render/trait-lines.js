// ════════════════════════════════════════════════════════════════════════
// src/render/trait-lines.js — WHAT A TRAIT DOES, IN ONE SENTENCE (the approved Character screen, ?ui=iron).
//
// Built from the Trait's own rule (src/data/traits.js: raises, scope, move, when) and its rank's shown percent (src/data/gear-steps.js
// shownPct), never typed a Trait at a time, so a rule that moves moves its sentence. "Your target" is the hero's own target; an enemy with
// no "your" is the one struck or the one striking; a healing Trait raises shields too. Pure; the words are data/text/character.js.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/character.js';
import { TRAITS } from '../data/traits.js';
import { GEAR_STEPS } from '../data/gear-steps.js';
import { dec } from '../data/lang.js';
import { t } from './player-text.js';

const pct = (n) => dec(n) + '%';
const KIND = Object.freeze({ spell: 'character.kind_spell', ranged: 'character.kind_ranged', area: 'character.kind_area' });
const EFFECTS = Object.freeze(['bleed', 'chill', 'sickness']);

/* The condition's words, or null for one this file has no sentence for (tests/iron-character.mjs holds every Trait to one). */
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
      if (tr.raises === 'heal') return w.subject === 'lowest' ? at('c_on_allies') : w.subject === 'tank' ? at('c_on_tanks') : null;
      return w.subject === 'tank' ? at('c_tank') : w.subject === 'healer' ? at('c_healer') : null;
    case 'enemy_casting': return w.op === 'eq' ? t('character.c_none_casting') : w.subject === 'self' ? t('character.c_casting_you')
      : w.value > 1 ? t('character.c_many_casting', { count: w.value }) : t('character.c_casting');
    case 'effect_missing': return EFFECTS.includes(w.value) ? t('character.c_' + way + '_' + w.value) : null;
    case 'target_weak': return t('character.c_to_weak');
    case 'target_resists': return t('character.c_to_resists');
    case 'target_is_boss': return t('character.c_' + way + '_boss');
    case 'enemies_in_aoe': return t('character.c_aoe', { count: w.value });
    case 'item_qty': return t('character.c_ammo', { count: w.value });
    default: return null;
  }
}

/** The sentence of Trait `id` at `rank` (1 to 3), or '' for a Trait or a condition this build has no words for. */
export function traitSentence(id, rank) {
  const tr = Object.hasOwn(TRAITS, id) ? TRAITS[id] : null, shown = GEAR_STEPS.shownPct.rank[rank - 1];
  if (!tr || shown === undefined) return '';
  const cond = condition(tr.when, tr), p = pct(shown), party = tr.scope === 'party';
  if (cond === null) return '';
  if (tr.trade) return t('character.tr_trade', { gain: pct(GEAR_STEPS.shownPct.tradeGain[rank - 1]), p, cond });
  const from = ['effect_missing', 'target_is_boss'].includes(tr.when.metric);
  const line = tr.raises === 'heal' ? t('character.tr_heal', { p, cond })
    : tr.raises === 'offense' ? t(party ? 'character.tr_deal_party' : 'character.tr_deal', { p, kind: t(KIND[tr.move] || 'character.kind_any'), cond })
      : t(party ? 'character.tr_guard_party' : from ? 'character.tr_guard_from' : 'character.tr_guard', { p, cond });
  return line + (tr.startMin ? ' ' + t('character.tr_start', { n: String(tr.startMin.value) }) : '');
}
