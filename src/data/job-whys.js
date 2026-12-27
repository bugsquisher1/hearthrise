// ════════════════════════════════════════════════════════════════════════
// src/data/job-whys.js — "WHY DO THIS?" FOR EVERY TOWN JOB (lane/work-tab, Tyler 2026-12-06: optional help for new players on why a job
//   is worth their time, e.g. why cut your own runes instead of buying them).
//
// One row a job kind (src/data/trades.js KINDS; a job is its kind at a band, so Cook Shrimp and Cook Trout share the meal row). Each is the
// Job Value fold's Used For value: a short title-case term, never a sentence (CLAUDE.md §11). The numbers beside it in the Work window's card (your cost per 100 against the
// shop's price, what the shop pays, what it feeds and the hunting it covers) are computed there from the server's quote and the catalogue,
// never written here (work-why.js): a row names no count or duration (JW-NUMS). tests/job-whys.mjs fails when a job the server can run has no row, and on banned words.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const JOB_WHYS = Object.freeze({
  ore: 'Smelting Bars',
  log: 'Sawing Planks',
  fish: 'Cooking Food',
  grain: 'Pressing Juice',
  rune_stone: 'Cutting Blank Runes',
  meal: 'Hunting Food (Health)',
  roast: 'Hunting Food (Health)',
  rat_roast: 'Hunting Food (Health)',
  drink: 'Hunting Drinks (Mana)',
  bar: 'Arrowheads, Whetstones, Tempering Salts',
  honing_stone: 'Sharpening Melee Weapons',
  temper_kit: 'Tempering Gear',
  arrowhead: 'Fletching Arrows and Bolts',
  shaft: 'Arrows and Bolts',
  arrow: 'Bow Ammunition',
  bolt: 'Crossbow Ammunition',
  cut_stone: 'Chalked Runes',
  rune_fire: 'Fire Spells',
  rune_earth: 'Earth Spells',
  rune_water: 'Water Spells',
  rune_ice: 'Ice Spells',
  rune_poison: 'Poison Spells',
  rune_rupture: 'Rupture Spells',
  haft: 'Tool Crafting',
  tool_pick: 'Mining',
  tool_axe: 'Woodcutting',
  tool_rod: 'Fishing',
  tool_hoe: 'Farming',
  tool_knife: 'Cooking',
  tool_hammer: 'Smithing',
  tool_saw: 'Woodcrafting',
  tool_chisel: 'Runecutting',
  tool_graver: 'Artificing',
  imbue: 'Timed Gear Bonuses',
  fit_quick: 'Tool Fitting',
  fit_precise: 'Tool Fitting',
  fit_keen: 'Tool Fitting',
  finish: 'Stronger Gear',
});

/** The row for a job (a recipe row from src/core/trades.js jobRecipes or the server's list): its kind's, the imbuements' for an imbuement, the Masterworks' for a Masterwork. */
export const jobWhyKey = (r) => (r && (r.imbue || /^imbuement_/.test(String(r.id || ''))) ? 'imbue' : r && /^finish_/.test(String(r.kind || '')) ? 'finish' : r && r.kind) || null;
