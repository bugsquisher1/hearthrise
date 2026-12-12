// ════════════════════════════════════════════════════════════════════════
// src/data/hall-works.js — THE HALL'S WORKS AND THE WEAPON GLOW: TWO LOOKS GOLD BUYS, PRICED IN HOURS OF WAGE (data; game designer,
//   2026-11-30, lane/sw1-works-glow; docs/design/redesign/12-targets.md section 9.5).
//
// NOTHING HERE GIVES POWER. Both rows buy a look the town and the hunt can see. Neither is rolled, neither trades.
//
// HALL_WORKS. Once a company holds the House deed, its hall grows through works, in the order below (12-targets 9.5b: they opened on a whole
//   hall until 2026-12-12, which asked Krell's Hold parts, so days 6 to 60 had no works; 1219-works-open-with-the-house.sql). Work n (from 0)
//   costs firstPm x growth^n milli-hours of the wage at the company's top hero's Level (src/data/wage.js wagePrice), so the next work is
//   always a few weeks of saving at any Level. Past the last row there is nothing left to buy. Each row: id, name (the House window and the
//   return card: "Built the Gate Tower"), shows (what changes on the hall in town; the sprite brief for the art lane).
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
  /* the order a hall builds them in; each one a visible change to the hall in the shared town */
  rows: Object.freeze([
    work('gate_arch', 'Gate Arch', 'a stone arch over the gate with the company name cut in it'),
    work('lamp_row', 'Lamp Row', 'iron lamps along the path to the door, lit at night'),
    work('training_ring', 'Training Ring', 'a fenced sand ring in the yard where idle heroes spar'),
    work('hall_well', 'Hall Well', 'a stone well with a bucket and rope in the yard'),
    work('banner_poles', 'Banner Poles', 'two tall poles beside the door flying the company banner'),
    work('herb_beds', 'Herb Beds', 'raised beds of herbs along the south wall'),
    work('stable', 'Stable', 'a timber lean-to on the east side with a horse at the rail'),
    work('slate_roof', 'Slate Roof', 'the thatch replaced with gray slate'),
    work('smokehouse', 'Smokehouse', 'a small shed behind the hall with smoke from its vent'),
    work('bell_frame', 'Bell Frame', 'a bell on a timber frame that rings when a hero comes home'),
    work('weather_vane', 'Weather Vane', 'an iron vane on the ridge cut in the company crest'),
    work('paved_yard', 'Paved Yard', 'flagstones over the dirt yard'),
    work('trophy_porch', 'Trophy Porch', 'a porch with the skull of the company\'s best kill over its door'),
    work('dovecote', 'Dovecote', 'a dovecote on a post, with doves that circle the roof'),
    work('forge_chimney', 'Forge Chimney', 'a tall brick chimney that throws sparks while the company works'),
    work('garden_wall', 'Garden Wall', 'a low stone wall around the whole grounds'),
    work('gate_tower', 'Gate Tower', 'a square stone tower beside the gate arch'),
    work('long_wing', 'Long Wing', 'a second wing on the west side, its windows lit'),
    work('hero_statue', 'Hero Statue', 'a stone statue of the top hero in its gear in the yard'),
    work('clock_face', 'Clock Face', 'a clock set into the gate tower, its hands on the server time'),
  ]),
});

export const WEAPON_GLOW = Object.freeze({
  /* the gold tiers, bought in order, each in milli-hours of the hero's own wage; `color` is the art lane's palette ramp name */
  gold: Object.freeze([
    Object.freeze({ id: 'ember', name: 'Ember Glow', color: 'ember', hoursPm: 150000 }),
    Object.freeze({ id: 'steel', name: 'Steel Glow', color: 'steel', hoursPm: 300000 }),
  ]),
  /* the Crowns tiers sit above these and are never gold rows (Tyler 2026-11-30) */
  scope: 'hero',
});
