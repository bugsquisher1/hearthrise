// ════════════════════════════════════════════════════════════════════════
// src/data/ground-pay.js — WHAT A PARTY EARNS ON EACH GROUND, MEASURED: THE ONE MEASURE EVERY RECOMMENDATION READS (the designer, lane/qa11-design2,
// 2026-12-02; 12-targets 21; QA pass 11 A10: the Hunts list recommended the Sewer, "Needs you" said Ready for Wickstead and the coach said Next step up:
// Mosslight Glade, and the two paid a Level 14 to 16 four less).
//
//   GROUND_PAY      a ground's pay to a party of 2 and of 4 at its band's floor, middle and top Level, permille: half its Level XP an hour a head over
//                   the hours table's, half its net gold over wage(Level) (coin and sold loot less the store's bill). 1000 is the reference hour.
//   groundPay(hunt, size, level)   the row read straight between its Levels and held past its ends; a party of three or more reads the four's. Null
//                   for a hero alone, or a ground with no row
//   TIE_PM          two grounds this close pay the same (the measure's own noise): the higher floor is the pick, then the ground built for a party
//   MOVE_ON_PM      a party is sent off a ground that still takes it only where the next pays this much of it, permille (12-targets C-11: moving on
//                   pays 1.1x, never a pay cut)
//   ALONE_GOLD_PM   a lone hero's gold an hour over the Hunts window's estimate there (src/data/gold-estimate.js, a four's), the mean of four styles
//
// MEASURED (the real settle, tools/balance-program/redesign/held-four.mjs, 2 seeds x 1 h a cell, Steady from its held start, MID kit, the Level held, each
// store use at the server's price; the four the starter tank, bow, mage and staff, the pair the tank and the staff; alone each of hammer, bow, mage and
// staff from the band's floor). tests/ground-advice.mjs plays three cells of it again. A PRINTED ADVICE ONLY: no fight, purse or gate reads it.
//
// PURE ESM. Data and one pure reader.
// ════════════════════════════════════════════════════════════════════════
const row = (two, four) => Object.freeze({ 2: Object.freeze(two), 4: Object.freeze(four) });
export const GROUND_PAY = Object.freeze({
  mill_cellar: row([[2, 920], [4, 900]], [[2, 1020], [4, 1040]]),
  millrace_sewer: row([[5, 570], [12, 680], [19, 670]], [[5, 710], [12, 930], [19, 960]]),
  meadowbrook_thicket: row([[5, 720], [10, 840], [15, 840]], [[5, 740], [10, 1010], [15, 1040]]),
  wickstead: row([[8, 660], [13, 750], [18, 740]], [[8, 840], [13, 960], [18, 980]]),
  mosslight_glade: row([[16, 590], [24, 590], [31, 630]], [[16, 820], [24, 790], [31, 880]]),
  coppercap_warrens: row([[32, 660], [41, 650], [50, 680]], [[32, 740], [41, 750], [50, 790]]),
  hasks_ford: row([[45, 620], [53, 660], [60, 670]], [[45, 760], [53, 840], [60, 830]]),
  the_slake: row([[50, 710], [58, 710], [65, 710]], [[50, 850], [58, 830], [65, 840]]),
  muster_barrows: row([[55, 520], [65, 600], [75, 710]], [[55, 860], [65, 890], [75, 950]]),
  pyre_field: row([[70, 730], [80, 700], [90, 680]], [[70, 880], [80, 850], [90, 880]]),
  krells_hold: row([[85, 690], [98, 680], [110, 720]], [[85, 940], [98, 960], [110, 1000]]),
  carters_rest: row([[110, 810], [118, 910], [125, 890]], [[110, 1040], [118, 1240], [125, 1250]]),
  ox_road: row([[112, 530], [121, 580], [130, 600]], [[112, 810], [121, 790], [130, 860]]),
  wyvern_roost: row([[128, 640], [139, 700], [150, 750]], [[128, 740], [139, 800], [150, 860]]),
  catacomb_flooded_wing: row([[150, 750], [160, 740], [170, 730]], [[150, 810], [160, 860], [170, 850]]),
  catacomb_bone_wing: row([[165, 760], [175, 780], [185, 720]], [[165, 890], [175, 850], [185, 870]]),
});
export const TIE_PM = 60;
export const MOVE_ON_PM = 1100;
const ALONE_GOLD_PM = Object.freeze({
  mill_cellar: 520, millrace_sewer: 610, meadowbrook_thicket: 620, wickstead: 450, mosslight_glade: 570, coppercap_warrens: 530,
  hasks_ford: 630, the_slake: 600, muster_barrows: 490, pyre_field: 670, krells_hold: 720, carters_rest: 750, ox_road: 560, wyvern_roost: 570,
  catacomb_flooded_wing: 680, catacomb_bone_wing: 640,
});

/** What ground `hunt` pays a party of `size` at `level`, permille of the reference hour, or null. Pure. */
export function groundPay(hunt, size, level) {
  const n = Number(size) || 1, r = Object.hasOwn(GROUND_PAY, hunt) ? GROUND_PAY[hunt] : null;
  if (n < 2 || !r || !Number.isInteger(level)) return null;
  const p = r[n > 2 ? 4 : 2];
  if (level <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (level > p[i][0]) continue;
    const [a, x] = p[i - 1], [b, y] = p[i];
    return Math.round(x + ((y - x) * (level - a)) / (b - a));
  }
  return p[p.length - 1][1];
}
/** THE PICK: of `rows` ({ hunt, name, band, groupFit }) the one that pays a party of `size` most at `level`, a tie (TIE_PM) to the higher floor, then to the
    ground built for a party, then by name; null for none. The Hunts list's advice and the coach's next ground (one rule, one place). Pure. */
export function bestPaid(rows, size, level) {
  const pay = (r) => groundPay(r.hunt, size, level) || 0, top = Math.max(...rows.map(pay));
  return rows.filter((r) => pay(r) >= top - TIE_PM).sort((x, y) => y.band[0] - x.band[0] || Number(y.groupFit === 'party') - Number(x.groupFit === 'party') || ((x.name || x.hunt) < (y.name || y.hunt) ? -1 : 1))[0] || null;
}
/** A lone hero's gold over the estimate on `hunt`, permille, or null with none measured. Pure. */
export const aloneGoldPm = (hunt) => (Object.hasOwn(ALONE_GOLD_PM, hunt) ? ALONE_GOLD_PM[hunt] : null);
