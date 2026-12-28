// ============================================================================
// src/data/temper.js — TEMPER ON STEPS, AS DATA: WHAT THE TOWN'S SMITH SELLS (systems, lane/flame-temper-build, 2026-11-22; the old rungs
// retired and the kit named by the game designer, lane/tp-im-steps, 2026-11-26; docs/design/redesign/21-flame-temper-imbue-loot.md section 2,
// 19-power-ledger.md L11, 20-v030-the-roads.md lane TP).
//
// THE RULE. The smith tempers a hero's GEAR SLOT, never a piece: five ranks a slot, each +4 item Levels (ilPerRank) on whatever the slot
// wears, slot-weighted inside the gear part (src/core/hunt/danger.js gearPartPm, src/core/hunt/amount.js defenseGearPm; GEAR_STEPS.slotPm),
// so a whole kit at rank 5 is +20 steps, one tier, and never more (src/data/power-ledger.js temperGearStepsMax: a rank past 5 counts 5,
// src/core/temper-steps.js temperLevelsOn). Rank 1 opens at firstAt (15), rank r at rankEvery x r (50, 75, 100, 125: 21 D-2), never x ramp. It
// never counts for the wear check. A rank never leaves the hero: not on a death, a sale, a swap or a listing.
// SEATED ON A TIER. A slot's ranks sit on the tier they were bought or re-seated on. A piece of a HIGHER tier in that slot leaves them
// unseated (they count 0) until re-seated for carryPm x the ranks' full price at the new item step (D-3); the same or a lower tier keeps
// them seated. The plan's `Re-seat Temper` rule re-seats at the next town stop under its price cap, so nobody presses it (first principle).
// THE PRICE, in hours of wage at the worn piece's item Level (src/data/wage.js wage): a full slot is hoursPm x 13 slots x slotPm / 1000
// (a whole kit 39 hours, the weapon's and a ring's by their slotPm); rank r takes r / 15 of it (1 + 2 + 3 + 4 + 5). kitSharePm of it is Temper Kits, the
// rest a fee in gold, burned (12-targets section 9 counts it as a sink in wage hours).
// THE KIT is a K1 kit trade: Smithing's `temper_kit` kind (src/data/trades.js KINDS, three bars of its band), one face a band (KIT_FACES
// temper_kit: the Tempering Salts, Iron to Dawnsteel). A kit is kitHoursPm of wage (0.1 h: its 0.4 work-hours x townWageShare), and a rank
// on a piece of item Level iL takes the kits of that piece's band (src/core/trades.js temperKitAt), so a cheap band's kit can never
// pay for a dear band's rank. The server sells it from hr_temper_kits, one row a band written from TEMPER_KITS (tools/gen-flame-temper.mjs,
// lane/tp-server-1): a band with no row, or whose kit is no item yet (Dawnsteel's until the job slice makes it), is refused `kits_owed`.
// No rank is ever sold for gold alone. The kits come from the hero's bag, then the account's Storage (1071-tp-im-server.sql).
// THE VALUES: ilPerRank 4 (band 2 to 6), rankEvery 25 (15 to 50; at 20 the reference company burns past gate 7, econ-levers EL-WORK), hoursPm 3000 (2 to 4 hours a piece), kitSharePm 500 (300 to 700), carryPm 350
// (250 to 500). THE PRICE STAYS (Tyler, 2026-12-27: "Lets not lower the cost, they are permanent upgrades"): a rank gives more, never costs less.
// The server's catalogue (hr_temper_rules, hr_temper_slots, hr_temper_kits) is written from this by tools/gen-flame-temper.mjs. Behind
// the hr_flags switch `temper_steps` (off at apply).
//
// PURE ESM, no imports, no I/O. Node, Deno and the browser read it verbatim.
// ============================================================================

/* THE TEMPER KIT A BAND (the K1 kit trade's faces, src/data/trades.js KIT_FACES temper_kit reads them here): the Tempering Salts the smith
   already sells, Iron (band 1) to Emberforged (band 5), and Dawnsteel's, a new good (TEMPER_KIT_NEW: not an item until the job slice makes it).
   Band 0 has none: Bronze is never tempered (rank 1 opens at Level 40, where Steel is worn). Cobalt's and Wolfram's (bands 7 and 8) are new
   goods too, three Cobalt or Wolfram Bars each (the designer, lane/kit-bands-6-9, 09 4.16), so a rank on a Wyvern Roost or Catacomb piece is
   never owed a kit nobody can make. */
export const TEMPER_KITS = Object.freeze([null, 'temper_salts', 'fine_temper_salts', 'mithril_temper_salts', 'rune_temper_salts', 'ember_temper_salts', 'dawn_temper_salts',
  'cobalt_temper_salts', 'wolfram_temper_salts']);
export const TEMPER_KIT_NEW = Object.freeze({ dawn_temper_salts: 'Dawnsteel Tempering Salts', cobalt_temper_salts: 'Cobalt Tempering Salts',
  wolfram_temper_salts: 'Wolfram Tempering Salts' });

export const TEMPER_STEPS = Object.freeze({
  ranks: 5,
  /* 4 since 2026-12-25 (owner: "make it all worth crafting"; 2 before): seven real parties on Bold at Depth 25 could not tell a whole kit's
     rank 1 at 2 from no Temper */
  ilPerRank: 4,
  rankEvery: 25,
  /* RANK 1 FROM LEVEL 15 (lane/temper-early, 2026-12-21; the middle-game plan Tyler OK'd: the Shop sells nothing between Iron at 10 and Banded at
     20, and playtests banked 100k-400k gold there): rank 1 opens at firstAt, rank r >= 2 at rankEvery x r (50, 75, 100, 125) */
  firstAt: 15,
  hoursPm: 3000,
  kitSharePm: 500,
  carryPm: 350,
  kitHoursPm: 100,
});
