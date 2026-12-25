// src/data/imbue-extend.js: which bosses' pieces add hours to a worn imbuement. The server's hr_imbue_pieces is written from it
// (tools/gen-flame-temper.mjs). Apart from imbue-rules.js, so the hunt engine the server runs never carries it. Pure ESM.
import { IMBUE } from './imbue-rules.js';

/* the bosses' pieces that add hours (hr_imbue_extend), by the tier their boss's Level is near (held by checks/imbue-rules.js) */
export const EXTEND_TIERS = Object.freeze([
  Object.freeze(['knotted_tails', 'grayjaw_whisker', 'orchard_boar_tusk', 'rooks_moss_charm', 'sluice_crust', 'yew_plume', 'brills_tally']),
  Object.freeze(['coppercaps_tallow', 'furnace_hinge', 'coldwell_key', 'hasks_coin']),
  Object.freeze(['marls_thorn_crown', 'brannocks_tallow', 'kiln_door_hinge', 'sallows_cotton', 'smolder_coal', 'nibbs_ore', 'crales_noose']),
]);
export const EXTEND_PIECES = Object.freeze(EXTEND_TIERS.flat());

/** The tier (0, 1, 2) whose pieces add hours to an imbuement of `band`. */
export const extendTierOf = (band) => IMBUE.bands.reduce((at, b, i) => (band >= b ? i : at), 0);
