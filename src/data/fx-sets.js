// ════════════════════════════════════════════════════════════════════════
// src/data/fx-sets.js — COMBAT EFFECTS IN ONE PICK (Settings > Effects): Full, Reduced and Minimal, each a value for every effect setting.
//
// The pick is not kept: it is read off the settings it writes, so a slider moved by hand makes it Custom and the two can never disagree
// (src/shell/settings-model.js, bind { store: 'set' }). Danger marks and Flashing Effects are in no set: a warning is never turned down by
// a press about looks, and flashes are a player's own need. PURE ESM. Data only, display only (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { FX_ALPHA_ROW } from './fx-alpha.js';
import { FX_BASIC, FX_BITS, FX_PARTY } from './play-switches.js';

const set = (id, self, peer, monster, party, basic, bits) => Object.freeze({ id, picks: Object.freeze([
  [FX_ALPHA_ROW.self, self], [FX_ALPHA_ROW.peer, peer], [FX_ALPHA_ROW.monster, monster], [FX_PARTY, party], [FX_BASIC, basic], [FX_BITS, bits]].map(Object.freeze)) });

export const FX_SETS = Object.freeze([
  set('full', 100, 100, 100, 'all', true, 'full'),
  set('less', 100, 60, 80, 'strong', true, 'less'),
  set('min', 60, 30, 50, 'strong', false, 'off'),
]);
/** What the pick reads when the settings are none of the sets: shown, never pressed. */
export const FX_CUSTOM = 'custom';
