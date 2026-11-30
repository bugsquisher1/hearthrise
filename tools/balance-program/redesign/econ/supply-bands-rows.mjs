// tools/balance-program/redesign/econ/supply-bands-rows.mjs — THE SUPPLY BANDS' ROWS, [Level, ground]: one list for the tool that prints them
// (supply-bands.mjs, which plays on import) and the guard that holds the lone styles' half (tests/lone-ranged.mjs).
export const ROWS = Object.freeze([[10, 'meadowbrook_thicket'], [20, 'mosslight_glade'], [32, 'coppercap_warrens'], [44, 'coppercap_warrens']].map((r) => Object.freeze(r)));
