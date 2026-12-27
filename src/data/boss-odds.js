// ════════════════════════════════════════════════════════════════════════
// src/data/boss-odds.js — THE LEVEL A PARTY NEEDS TO HAVE A CHANCE AT A CALLED BOSS, as played in the balance sim (2026-12-26).
//
// The page called a fight "likely lost" whenever one hero was under the boss's Level, whatever the party: the owner's Level 9 four, with a tank and a
// healer, was told so and won with 59% health to spare. Each number is the lowest hero's Level from which parties of that shape won at least one fight
// in four (`tools/balance-sim/boss-call-table.mjs`'s room and rules, 12 fights a row: heroes in the gear of their Level, food on every bar, the
// starting action bar, no Talent spent). A party in better gear, or with Talents, does better, so the page is careful in one direction only.
// Under its number a fight is said to have a low chance; over it nothing is said. DISPLAY ONLY: it warns, never refuses, and the server reads none of it.
//
//   full  a tank, a healer and four heroes   ·   small  the two of them, two or three heroes   ·   noHealer · noTank · neither   ·   alone  one hero
//   bold  a fight to the end   ·   safe  Careful and Steady, where the party retreats (played on Steady)
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
const row = (full, small, noHealer, noTank, neither, alone) => Object.freeze({ full, small, noHealer, noTank, neither, alone });
/* no Level played won one in four (Chief Coppercap, alone, to Level 75) */
const NEVER = Infinity;

export const BOSS_ODDS = Object.freeze({
  rat_king: Object.freeze({ bold: row(5, 8, 10, 10, 10, 11), safe: row(9, 10, 10, 17, 18, 13) }),
  chief_coppercap: Object.freeze({ bold: row(32, 40, 50, 50, 50, NEVER), safe: row(40, 46, 55, 62, 70, NEVER) }),
});
/** What a hero with no food on its bar costs, in Levels (Rat King, Steady: one hungry hero of four won what a full four won a Level lower). */
export const HUNGRY_LEVELS = 1;
