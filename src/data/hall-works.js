// ════════════════════════════════════════════════════════════════════════
// src/data/hall-works.js — THE HALL'S WORKS AND THE WEAPON GLOW: TWO LOOKS GOLD BUYS, PRICED IN HOURS OF WAGE (data; game designer,
//   2026-11-30, lane/sw1-works-glow; docs/design/redesign/12-targets.md section 9.5).
//
// NOTHING HERE GIVES POWER. Both rows buy a look: the works stand at your home, the glow shows in the hunt and in town. Neither is rolled, neither trades.
//
// HALL_WORKS. Once a company holds the House deed, its home grows through works, in the order below (12-targets 9.5b: they opened on a whole
//   hall until 2026-12-12, which asked Krell's Hold parts, so days 6 to 60 had no works; 1228-works-open-with-the-house.sql). Work n (from 0)
//   costs firstPm x growth^n milli-hours of the wage at the company's top hero's Level (src/data/wage.js wagePrice), so the next work is
//   always a few weeks of saving at any Level. Past the last row there is nothing left to buy. Each row: id, name (the House window and the
//   return card: "Built the Hen Coop"), shows (what stands in the yard of your home once it is built; its pieces are house-layouts.js's).
//
// WEAPON_GLOW. A hero's weapon can glow. Bought once a hero, it shows on whatever weapon the hero wields, in the hunt view and in town, so an
//   upgrade or a swap never asks for it again (the first principle). The gold tiers are bought in order, each priced at the hero's own
//   Level; every owned color stays owned and the hero picks one (or none). Tyler 2026-11-30: "top glows for Crowns, base glow for gold":
//   the top colors and effects are Crowns-only, bound to the account and never sold for gold (10-premium section 4, sink 2); they are not
//   rows here, the Crowns store holds them.
//
// THE PRICE RULE'S SERVER TWINS: SW-2 (hr_hall_work_buy) and GL-2 (hr_weapon_glow_buy), each pricing from these rows at the server's Level.
// PURE ESM DATA. Node and Deno both.
// ════════════════════════════════════════════════════════════════════════

const work = (id, name, shows) => Object.freeze({ id, name, shows });

export const HALL_WORKS = Object.freeze({
  /* the first work: 40 hours of the top hero's wage (about a week and a half of a 2 h company's minting at its Level) */
  firstPm: 40000,
  /* each work costs this much more than the last */
  growth: 1.25,
  /* THE WORKS ON SALE, in the order a hall builds them. A work is sold only once it is DRAWN: each row has its pieces, in the same order, in
     every home template's layout (src/data/world/house-layouts.js ROOM_LAYOUTS[map].bought.works; tests/world-town-home.mjs HW-DRAWN), and
     the server's catalogue is these rows (tools/gen-hall-works.mjs), so a work with no art is never sold (audit 2026-12-17: the twenty
     works were sold for a look no code drew). Every row stands in the yard of your home on art the world already has. A new work is a row
     here, its pieces there and a regenerated catalogue. */
  rows: Object.freeze([
    work('lamp_row', 'Lamp Row', 'two iron lamps on the lane in front of the door'),
    work('woodpile', 'Woodpile', 'split logs stacked against the west wall'),
    work('hall_well', 'Hall Well', 'a stone well with a bucket and rope in the west yard'),
    work('hen_coop', 'Hen Coop', 'a timber hen coop in the east yard'),
    work('banner_poles', 'Banner Poles', 'two banner poles either side of the door'),
    work('notice_board', 'Notice Board', 'a notice board on the lane for the company'),
    work('scarecrow', 'Scarecrow', 'a scarecrow standing over the garden beds'),
    work('archery_butt', 'Archery Butt', 'a straw target in the east yard for bow practice'),
    work('gate_braziers', 'Gate Braziers', 'two iron braziers lit where the lane leaves for town'),
    work('bread_oven', 'Bread Oven', 'a domed brick oven on the lane'),
  ]),
});

export const WEAPON_GLOW = Object.freeze({
  /* Ember is the glow a hero buys on the way (20 h, 2026-12-27: at 150 h no active player owned one); Steel is the long goal (430 h), so the two
     together still cost 450 h and the gold ledger stays in its band (tests/econ-levers.mjs EL-SINK) */
  /* the gold tiers, bought in order, each in milli-hours of the hero's own wage; `color` is the art lane's palette ramp name */
  gold: Object.freeze([
    Object.freeze({ id: 'ember', name: 'Ember Glow', color: 'ember', hoursPm: 20000 }),
    Object.freeze({ id: 'steel', name: 'Steel Glow', color: 'steel', hoursPm: 430000 }),
  ]),
  /* the Crowns tiers sit above these and are never gold rows (Tyler 2026-11-30) */
  scope: 'hero',
});
