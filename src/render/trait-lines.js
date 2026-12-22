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
const EFFECTS = Object.freeze({
  bleed: ['character.c_to_bleed', 'character.c_from_bleed'], chill: ['character.c_to_chill', 'character.c_from_chill'],
  sickness: ['character.c_to_sickness', 'character.c_from_sickness'],
});

/* The condition's words, or null for one this file has no sentence for (tests/character-iron.mjs holds every Trait to one). */
function condition(w, tr) {
  const side = w.op === 'gt' || w.op === 'gte' ? 'above' : 'below', off = tr.raises === 'offense';
  const v = { n: pct(w.value) };
  const n = pct(Number(String(w.subject).slice(6)) || 0);
  switch (w.metric) {
    case 'target_hp_pct': return t('character.c_target_' + side, v);
    case 'target_winding_up': return t('character.c_target_casting');
    case 'target_marked': return t('character.c_target_marked');
    case 'self_hp_pct': return t('character.c_self_hp_' + side, v);
    case 'self_mana_pct': return t('character.c_self_mana_' + side, v);
    case 'party_hp_pct': return t('character.c_party_hp_' + side, v);
    case 'ally_mana_pct': return w.subject === 'healer' && side === 'below' ? t('character.c_healer_mana_' + side, v) : null;
    case 'allies_below': return w.op === 'eq' ? t('character.c_none_below', { n }) : w.value === 1 ? t('character.c_any_below', { n }) : t('character.c_many_below', { count: w.value, n });
    case 'ally_hp_pct':
      if (side !== 'below') return null;
      if (tr.raises === 'heal' && w.subject === 'lowest') return t('character.c_on_allies_' + side, v);
      return w.subject === 'tank' ? t('character.c_tank_' + side, v) : w.subject === 'healer' ? t('character.c_healer_' + side, v) : null;
    case 'enemy_casting': return w.op === 'eq' ? t('character.c_none_casting') : w.subject === 'self' ? t('character.c_casting_you')
      : w.value > 1 ? t('character.c_many_casting', { count: w.value }) : t('character.c_casting');
    case 'effect_missing': return EFFECTS[w.value] ? t(EFFECTS[w.value][off ? 0 : 1]) : null;
    case 'target_weak': return t('character.c_to_weak');
    case 'target_resists': return t('character.c_to_resists');
    case 'target_is_boss': return t(off ? 'character.c_to_boss' : 'character.c_from_boss');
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
