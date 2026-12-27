// ════════════════════════════════════════════════════════════════════════
// src/data/skill-guide.js — WHAT EACH SKILL IS FOR, AND WHERE IT IS TRAINED.
//
// One row per SKILLS_DEF skill and per shipping trade (src/data/trades.js TRADES, the company's: the bench cut, 09-crafting 4.17),
// read by the Skills window's ledger (src/shell/windows/skills.js): the glyph on its line, what raising it does for the
// player, and where it is trained. Player-facing copy in plain words
// (DESIGN_STANDARDS §3); the Game Designer owns the wording and may retune any
// line. A skill with no row here shows its name and level only, and
// tests/alpha-windows.mjs fails when a SKILLS_DEF skill has no row.
// `window`: the shell window a trade is also trained in beside the Work window's
// jobs (Farming is grown in the Farm's plots, audit 2026-11-18 A4); the row
// opens that window instead.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const row = (glyph, use, where, window) => Object.freeze({ glyph, use, where, window: window || null });

export const SKILL_GUIDE = Object.freeze({
  melee: row('uiSword', 'Melee accuracy and damage', 'Damage with swords, hatchets, hammers, clubs and scythes'),
  ranged: row('uiBow', 'Ranged accuracy and damage', 'Damage with bows, crossbows and javelins'),
  magic: row('uiStaff', 'Spell accuracy, damage and healing', 'Normal mana cost of spells cast'),
  defense: row('uiShield', 'Evasion and damage reduction', 'Hits taken in armor, counted double for a shield block'),
  /* the trades (src/data/trades.js TRADES that ship): every one is worked as jobs in the Work window */
  mining: row('uiPickaxe', 'Ore for Smithing and essence for Runecutting', 'Mine jobs in the Work window.'),
  woodcutting: row('uiAxe', 'Logs for Woodcrafting', 'Chop jobs in the Work window.'),
  fishing: row('uiRod', 'Raw fish for Cooking', 'Catch jobs in the Work window.'),
  farming: row('uiSprout', 'Crops for Cooking and for drinks', 'Plant seeds in the plots, or Pull jobs in the Work window.', 'farm'),
  cooking: row('uiPot', 'Food that heals and drinks that restore mana on a hunt', 'Cook and Press jobs in the Work window.'),
  smithing: row('uiAnvil', 'Bars, arrowheads, whetstones and tempering salts', 'Smelt, Forge, Grind and Mix jobs in the Work window.'),
  woodcrafting: row('uiHammer', 'Planks, arrows and bolts', 'Saw and Fletch jobs in the Work window.'),
  runecutting: row('uiGem', 'Runes for spells, better than the store’s', 'Cut jobs in the Work window.'),
  artificing: row('uiRing', 'Imbuements for gear', 'Imbuement jobs in the Work window.'),
});

/* WHAT A TRADE IS, in a sentence where a player first meets it (Tyler 2026-12-19, at "Needs Woodcrafting 11": "what is wood crafting?"): the
   picked job's card and each job's tooltip in the Work window (src/shell/windows/work-jobs.js). What it makes, then the jobs that raise it. */
export const TRADE_ABOUT = Object.freeze({
  mining: 'Mining digs ore for Smithing and essence for Runecutting. Train it with Mine jobs',
  woodcutting: 'Woodcutting fells trees, and the logs go to Woodcrafting. Train it with Chop jobs',
  fishing: 'Fishing brings in raw fish for Cooking. Train it with Catch jobs',
  farming: 'Farming grows the crops for Cooking and drinks. Train it with Pull jobs, where you pull up crops, and on your Farm plots',
  cooking: 'Cooking makes the food that heals you on a hunt and the drinks that restore mana. Train it with Cook, Press and Brew jobs',
  smithing: 'Smithing turns ore into bars, then arrowheads, whetstones and tempering salts. Train it with Smelt, Forge, Grind and Mix jobs',
  woodcrafting: 'Woodcrafting makes planks, arrows, bolts, brushes and Masterwork staves and bows. Train it with Saw, Fletch, Bind and Carve jobs',
  runecutting: 'Runecutting makes the runes your spells use up. Train it with Cut jobs',
  artificing: 'Artificing makes imbuements, which add a bonus to the gear you wear. Train it with Make jobs, which craft imbuements',
});
