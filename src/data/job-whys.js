// ════════════════════════════════════════════════════════════════════════
// src/data/job-whys.js — "WHY DO THIS?" FOR EVERY TOWN JOB (lane/work-tab, Tyler 2026-12-06: optional help for new players on why a job
//   is worth their time, e.g. why cut your own runes instead of buying them).
//
// One row a job kind (src/data/trades.js KINDS; a job is its kind at a band, so Cook Shrimp and Cook Trout share the meal row). `why` is one
// plain sentence, said like a player telling a friend. The numbers beside it in the Work window's card (your cost per 100 against the
// shop's price, what the shop pays, what it feeds and the hunting it covers) are computed there from the server's quote and the catalogue,
// never written here (work-why.js): a row names no count or duration (JW-NUMS). tests/job-whys.mjs fails when a job the server can run has no row, and on banned words.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const JOB_WHYS = Object.freeze({
  ore: 'Ore is what every bar starts as. Mine your own and your smithing never waits on the market.',
  log: 'Logs become planks, and planks become the shafts for your arrows and bolts.',
  fish: 'Raw fish is what you cook into food. Catch it yourself and your meals cost you almost nothing.',
  grain: 'Turnips and the like get pressed into drinks. A free crop is the cheapest way to keep drinks on your bar.',
  rune_stone: 'Rune essence is the raw stone for every rune you will ever cut. No essence, no runes.',
  meal: 'Food keeps your heroes going on a hunt. Cooking it yourself beats the shop price, and the card shows how long a stack lasts.',
  roast: 'Wolves and bears drop meat while you hunt. Cooked, it heals your heroes and saves you the shop price.',
  drink: 'Drinks fill the same slot as food, so cooking both lets you hunt longer between trips to town.',
  bar: 'Bars feed everything a smith makes. Arrowheads, whetstones and tempering salts all start here.',
  honing_stone: 'Whetstones are the charges your melee heroes burn while they hunt. Grinding your own is much cheaper than buying them.',
  temper_kit: 'Tempering salts are what you spend to temper your gear a step up. Make them and you are not stuck waiting to buy them.',
  arrowhead: 'Arrowheads are half of every arrow and bolt. Forge them so your fletching never stops.',
  shaft: 'Planks are the other half of an arrow. Sawing them is quick and keeps your fletcher busy.',
  arrow: 'Arrows are what your bow heroes shoot. Making your own costs a fraction of the shop and lets you hunt as long as you like.',
  bolt: 'Bolts are what your crossbow heroes shoot. Make them yourself and you never run dry halfway through a hunt.',
  cut_stone: 'Blank runes are the base every chalked rune is cut from. A little essence turns into a pile of blanks.',
  rune_fire: 'Fire runes are what your mages cast with. Cutting your own is far cheaper than buying runes at the shop.',
  rune_earth: 'Earth runes power your earth spells. Cut your own and your mage never runs short.',
  rune_water: 'Water runes power your water spells. Buying them adds up fast, cutting them does not.',
  rune_ice: 'Ice runes power your ice spells. Make a stack before a long hunt so you never run out.',
  rune_poison: 'Poison runes power your poison spells. They come from the same blanks as every other rune.',
  rune_rupture: 'Rupture runes power your rupture spells. Cut them yourself and save your gold for gear.',
  haft: 'Tool Hafts are the handles for hand tools. Every tool a smith makes needs a haft.',
  tool_pick: 'Mining jobs wear out Pickaxes. Crafted ones last longer than bought ones.',
  tool_axe: 'Woodcutting jobs wear out Woodcutter\'s Axes. Crafted ones last longer than bought ones.',
  tool_rod: 'Fishing jobs wear out Fishing Rods. Crafted ones last longer than bought ones.',
  tool_hoe: 'Farming jobs wear out Hoes. Crafted ones last longer than bought ones.',
  tool_knife: 'Cooking jobs wear out Kitchen Knives. Crafted ones last longer than bought ones.',
  tool_hammer: 'Smithing jobs wear out Smithing Hammers. Crafted ones last longer than bought ones.',
  tool_saw: 'Woodcrafting jobs wear out Handsaws. Crafted ones last longer than bought ones.',
  tool_chisel: 'Runecutting jobs wear out Stone Chisels. Crafted ones last longer than bought ones.',
  tool_graver: 'Artificing jobs wear out Gravers. Crafted ones last longer than bought ones.',
  fit_quick: 'A Buckled Grip makes a tool work faster. Best on jobs that never fail.',
  fit_precise: 'A Copper Gauge means fewer failed batches. Best on jobs you just unlocked.',
  fit_keen: 'A Marking Brush makes a job earn more trade XP. Best while you level a trade.',
  imbue: 'Imbuements add a lasting bonus to a gear slot. They use parts you pick up while hunting, so they turn loot into power.',
});

/** The row for a job (a recipe row from src/core/trades.js jobRecipes or the server's list): its kind's, the imbuements' for an imbuement. */
export const jobWhyKey = (r) => (r && (r.imbue || /^imbuement_/.test(String(r.id || ''))) ? 'imbue' : r && r.kind) || null;
