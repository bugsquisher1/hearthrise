/* WHAT A WORKSTATION TIER TAKES BESIDES ITS GOLD (09-crafting.md 4.19; the owner 2026-12-23: "Build all of it, in order"), from tier 2 up, by trade.
   Bars and planks a tier behind the one bought, so no tier waits on itself, about 9, 16, 25 and 35 work-hours in all (a bar or a plank is 0.098
   from its ore or log), and one part a party of four finds in about a day's hunting (4 to 10 h) on a ground it reaches before it can pay the gold.
   The second tier also takes the first band's goods (4.23; the owner 2026-12-24, early goods that go useless): bronze and normal planks in place of
   part of the iron and oak, at the same work, and for the Kitchen ten batches each of Turnip Juice and Cooked Shrimp.
   Read by tools/gen-work-benches.mjs, which writes the server's catalogue (hr_bench_tiers.goods). Apart from WORK_BENCHES (./trades.js), which the
   edge ships: the edge never reads these. */
export const WORK_BENCH_GOODS = Object.freeze({
  cooking: Object.freeze([{ iron_bar: 25, bronze_bar: 20, oak_plank: 25, normal_plank: 20, silk_thread: 120, turnip_juice: 1460, cooked_shrimp: 1460 }, { steel_bar: 80, willow_plank: 80, dented_copper_pot: 60 },
    { rune_bar: 130, yew_plank: 130, ice_shard: 200 }, { dawn_bar: 180, duskwood_plank: 180, pike_ferrule: 180 }].map(Object.freeze)),
  smithing: Object.freeze([{ iron_bar: 35, bronze_bar: 25, oak_plank: 15, normal_plank: 15, wolf_pelt: 150 }, { steel_bar: 110, willow_plank: 50, bear_pelt: 40 },
    { rune_bar: 175, yew_plank: 85, cutters_tongs: 150 }, { dawn_bar: 240, duskwood_plank: 120, rake_tine: 60 }].map(Object.freeze)),
  woodcrafting: Object.freeze([{ iron_bar: 15, bronze_bar: 15, oak_plank: 35, normal_plank: 25, snare_wire: 60 }, { steel_bar: 50, willow_plank: 110, bowmans_fletching: 80 },
    { rune_bar: 85, yew_plank: 175, barge_nail: 90 }].map(Object.freeze)),
  runecutting: Object.freeze([{ iron_bar: 15, bronze_bar: 15, oak_plank: 35, normal_plank: 25, crow_quill: 120 }, { steel_bar: 50, willow_plank: 110, magic_essence: 200 }].map(Object.freeze)),
});

/** Every item some workstation tier takes. */
export const BENCH_GOODS = Object.freeze([...new Set(Object.values(WORK_BENCH_GOODS).flatMap((tiers) => tiers.flatMap((g) => Object.keys(g))))]);

/* THE LEVEL A COMPANY'S TOOLS START TO WEAR AT, its highest hero's (09-crafting 4.19). Under it a job wears none, so a company is never billed for one. Four
   heroes at work on their first night wore out three tools of one trade, 15,000 gp, for a purse near 4,000. Read on live over ten companies, 2026-12-23:
   the poorest purse at Level 10 was 14,700 gp, at 12 it was 18,100 and at 15 it was 173,600, about 8 to 18 hours after the first kill. */
export const TOOL_WEARS_FROM = 15;
