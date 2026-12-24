// ════════════════════════════════════════════════════════════════════════
// src/data/item-art.js — THE HEARTHFIRE ITEM ART MANIFEST
//
// The item-side twin of `monster-art.js`, and it exists for the same reason:
// 512 hand-written map lines is a mis-map waiting to happen, and this repo has
// already shipped a wild boar wired to `bear.png`. So the FILENAME IS DERIVED
// FROM THE ID (`fileFor`) and can never drift from it; the only hand-authored
// data here is which ids have art, and in which category folder it lives —
// and `tests/run-smoke.mjs` reconciles that against the real filesystem in
// BOTH directions, so it cannot rot and cannot be padded with wishful entries.
//
// ── WHAT SHIPPED, AND WHAT DID NOT (Art Director, 2026-08-16) ──────────────
// The generated batch delivered 512 files. All 512 are technically clean
// (1024² RGBA, real alpha, no hash-duplicates, no backdrops). They are NOT all
// correct: a review of every one of the 512 at render size, on the hearthlight
// surface, against `docs/design/item-art-prompts.md`, found 108 that depict the
// WRONG OBJECT — `yew_staff` is a woodcutting axe, `iron_ore` is a hammer,
// `slime_gel` is a pool ball, `yew_plank` is a chessboard, and `potato`,
// `gold_ore`, `granite` and `troll_hide` are humanoid FIGURES, which the
// prompt wrapper bans outright. A further 27 filenames do not resolve to a
// live item id at all (speculative Review-Book ids from the prompt sheet).
//
// Those 135 files are NOT copied into the shipped bundle and are NOT
// mapped. Their ids keep the existing painted/generated-gear/emoji fallback
// chain, exactly as before this change — a mixed shelf is a known cost, and
// it is a far smaller one than shipping a chessboard called "yew plank".
// The raws stay in `assets/art-pilot/batch-items/` (unshipped) for re-generation.
//
// ── WAVE 2 — TYLER'S HAND-GENERATED EXPORTS (Art Director, 2026-08-16) ─────
// 428 -> 473. 71 PNGs hand-made in the Recraft WEB UI (no API spend, $0.00),
// resolving to 62 ids of which 55 are live ITEMS keys. All 71 verified colour
// type 6 / 8-bit; 67 carry real alpha and FOUR were flattened exports (three
// with a baked transparency CHECKERBOARD), matted LOCALLY by
// `tools/art-wave-matte.mjs` — measured key, border flood fill, colour
// decontamination — never a paid endpoint. Every file was then judged by eye
// at three sizes: a 265 px identity sheet against `item-session-pack.txt`, a
// 420 px zoom on each marginal call, and a 38 px shelf at true render size.
// 45 wired, 10 refused, 7 good but unmappable. The ruling, with a one-line
// reason per refusal, is CODE — `tools/art-wave2-select.mjs` — not a chat log.
//
// This wave breaks two of the three classes b361 recorded as unsolved. BARS
// AND ORES: `iron_bar` was an anvil, `steel_bar` a framed landscape painting,
// `gold_ore` a golden fist — all four bars plus both ores now depict what they
// name. `potato` returned a humanoid figure three times running and is now a
// potato. STAVES AND RODS remain the hard class but are no longer a shutout:
// 4 of 6 delivered fishing rods and 4 of 7 staves read correctly, while
// `apprentice_staff`, `maple_staff` and `oak_staff` came back as the same
// short fat baton b361 documented. The lever there is still an API field.
//
// NOT FIXED, AND FOUND BY LOOKING AT THE CONTROL RATHER THAN THE NEW WORK:
// several files wired in b358/b361 depict the wrong object and nobody caught
// it, because a shipped id is never re-reviewed. `oak_plank`, `duskwood_plank`
// and `runewood_plank` are round SHIELDS (runewood_plank is a rune-carved
// disc); `bronze_bar` is a hammer on an anvil; `copper_bar` is a decorative
// sphere/orb; `copper_ore` is a WAR HAMMER — this is the one Tyler flagged
// directly ("the copper is still showing as a hammer"). They rendered that
// way in the Recipe Book AND the inventory.
//
// ── ASSET DIRECTOR PASS (2026-08-17) — UNWIRED, NOT RE-SHOT YET ───────────
// (Recraft wave 1 re-shot bronze_bar and oak_plank; both are back in SHIPPED.)
// All six ids above are now REMOVED from SHIPPED (see REJECTED_WRONG_SUBJECT
// below). Unwiring them was NOT a downgrade to a bare emoji: `legacy.js`'s
// `LOCAL_ITEM_ICON` literal (the pre-Hearthfire b217 map) already carried
// correct, on-brand art for all six via the `resources/` sprite sheet — a
// real ore chunk (`Res_15_stone.png`), a real ingot (`Res_02_cooperbar.png`)
// and a real sawn plank (`Res_04_wood.png`) — but `__applyHearthfireItemIcons()`
// UNCONDITIONALLY OVERWROTE `LOCAL_ITEM_ICON[k]` for every batch id,
// including these six wrong ones, clobbering the correct pre-existing art
// with the wrong new art. With the six ids removed from SHIPPED, the applier
// never touches these keys and the correct `resources/` art renders again.
// No PNG moved; no new art needed. They stay on the re-shoot worklist for a
// PAINTED Hearthfire replacement matching the rest of the set's style, but
// that is now a cosmetic upgrade, not a correctness bug.
//
// ── THE SIZE SPEC: 128 px LONG EDGE. The discrepancy dies here. ────────────
// `docs/design/item-art-prompts.md` said 128; the 13-image pilot shipped 256
// and argued devicePixelRatio. The pilot's argument double-counts. Measured:
// no item icon in this game renders above **64 CSS px** (the item-detail
// modal), and the inventory grid is 34 px. 64 CSS px at DPR 2 is 128 device
// px — so 128 px art is exactly 1:1 there. On a DPR 3 phone items render at
// 34–44 CSS px = 102–132 device px, so 128 is ~1:1 there too. A 128-vs-256
// A/B rendered into the real 64 px and 34 px boxes at DPR 2 is
// indistinguishable, and 256 costs 4× the bytes (47 MB vs 14 MB across the
// batch; the whole existing `assets/icons-bundle/` is 6 MB). 128 it is.
//
// ── FOLDERS ───────────────────────────────────────────────────────────────
// Four category subfolders, matching the batch layout and the pilot's
// `hearthfire/` root. The category is part of the path, so it is data here
// rather than something `pathFor` has to guess from an item's type field.
// ════════════════════════════════════════════════════════════════════════

/** The chosen direction (Tyler, 2026-08-16). All item art lands here. */
export const HEARTHFIRE_DIR = 'assets/icons-bundle/hearthfire/';

/** Category subfolders, in the order the batch was organised. */
export const CATEGORIES = Object.freeze(['armour', 'food', 'items', 'weapons']);

/** `<id>.png` — DERIVED, so the PNG name and the item id cannot disagree. */
export function fileFor(id) { return String(id) + '.png'; }

/**
 * Ids whose art EXISTS in the repo right now, by category folder.
 *
 * Hand-maintained on purpose (the browser cannot stat a file, so "does this
 * art exist?" has to be data) but NOT trusted: `tests/run-smoke.mjs` walks
 * `assets/icons-bundle/hearthfire/**` in Node and fails if this list and the
 * filesystem disagree in either direction, and fails again if any id here is
 * not a live `ITEMS` key. 440 entries.
 */
export const SHIPPED = Object.freeze({
  armour: Object.freeze([
    'adept_belt', 'adept_body', 'adept_boots', 'adept_gloves', 'adept_helmet', 'adept_pants',
    'apprentice_belt', 'apprentice_body', 'apprentice_boots', 'apprentice_gloves',
    'apprentice_helmet', 'apprentice_pants', 'archmage_belt', 'archmage_body', 'archmage_boots',
    'archmage_gloves', 'archmage_helmet', 'archmage_pants', 'boarhide_belt', 'boarhide_body',
    'boarhide_boots', 'boarhide_gloves', 'boarhide_helmet', 'boarhide_pants', 'bronze_belt',
    'bronze_boots', 'bronze_gauntlets', 'bronze_helm', 'bronze_platebody', 'bronze_platelegs',
    'dawn_belt', 'dawn_boots', 'dawn_gauntlets', 'dawn_helm', 'dawn_platebody',
    'dawn_platelegs', 'dragonhide_belt', 'dragonhide_body', 'dragonhide_boots',
    'dragonhide_gloves', 'dragonhide_helmet', 'dragonhide_pants', 'ember_belt', 'ember_boots',
    'ember_gauntlets', 'ember_helm', 'ember_platebody', 'ember_platelegs', 'iron_belt',
    'iron_boots', 'iron_gauntlets', 'iron_helm', 'iron_platebody', 'iron_platelegs',
    'leather_belt', 'leather_body', 'leather_boots', 'leather_gloves', 'leather_helmet',
    'leather_pants', 'mithril_belt', 'mithril_boots', 'mithril_gauntlets', 'mithril_helm',
    'mithril_platebody', 'mithril_platelegs', 'rune_belt', 'rune_boots', 'rune_gauntlets',
    'rune_helm', 'rune_platebody', 'rune_platelegs', 'scholar_belt', 'scholar_body',
    'scholar_boots', 'scholar_gloves', 'scholar_helmet', 'scholar_pants',
    'duskweave_belt', 'duskweave_body', 'duskweave_boots', 'duskweave_gloves',
    'duskweave_helmet', 'duskweave_pants', 'dawnhide_belt',
    'dawnhide_body', 'dawnhide_boots', 'dawnhide_gloves', 'dawnhide_helmet', 'dawnhide_pants',
    'snakeskin_belt',
    'snakeskin_body', 'snakeskin_boots', 'snakeskin_gloves', 'snakeskin_helmet',
    'snakeskin_pants', 'sorcerer_belt', 'sorcerer_body', 'sorcerer_boots', 'sorcerer_gloves',
    'sorcerer_helmet', 'sorcerer_pants', 'steel_belt', 'steel_boots', 'steel_gauntlets',
    'steel_helm', 'steel_platebody', 'steel_platelegs', 'studded_belt', 'studded_body',
    'studded_boots', 'studded_gloves', 'studded_helmet', 'studded_pants', 'warlock_belt', 'warlock_body', 'warlock_boots',
    'warlock_gloves', 'warlock_helmet', 'warlock_pants', 'wyvernhide_belt', 'wyvernhide_body',
    'wyvernhide_boots', 'wyvernhide_gloves', 'wyvernhide_helmet', 'wyvernhide_pants',
  ]),
  food: Object.freeze([
    'burnt_food', 'carrot', 'carrot_seed',
    'cooked_frostfin', 'cooked_lobster',
    'cooked_moonfish', 'cooked_shark', 'cooked_shrimp',
    'cooked_swordfish', 'cooked_trout',
    'emberfruit', 'emberfruit_seed', 'frostfin', 'goldenroot',
    'goldenroot_seed', 'goldgill', 'lobster', 'moonbloom',
    'moonbloom_seed', 'moonfish', 'pikeperch', 'potato', 'potato_seed', 'pumpkin',
    'pumpkin_seed', 'raw_bear_meat', 'raw_wolf_meat',
    'shark', 'shrimp', 'swordfish', 'tomato',
    'tomato_seed', 'trout', 'turnip', 'turnip_seed',
    'wheat', 'wheat_seed',
  ]),
  items: Object.freeze([
    'abyssal_pearl', 'alpha_fang',
    'ancient_claw', 'ancient_rune',
    'banded_signet', 'bat_wing',
    'bear_claw', 'bear_pelt', 'big_bones', 'bone_chips', 'bones',
    'bronze_bar', 'brute_plate', 'captain_medal', 'chalked_earth_rune', 'chalked_fire_rune', 'chalked_ice_rune', 'chalked_poison_rune', 'chalked_rupture_rune', 'chalked_water_rune',
    'chitinweave_cloak', 'choirbone', 'coal', 'coarse_whetstone',
    'copper_ring', 'copper_studs', 
    'dark_sigil', 'dawn_bar', 'dawn_whetstone', 'dawnbound_amulet',
    'dawnforged_signet', 'dawnlit_mantle', 'dawnstone_ore', 'death_steel',
    'demon_shard', 'dire_fang', 'dragon_bones', 'dragon_gem',
    'dragon_gem_earrings', 'dragon_relic', 'dragon_scale',
    'duskwood_log', 'elderscale_heart', 'ember_bar',
    'emberstone_ore', 'fang_studs',
    'goblin_ear',
    'goblin_totem', 'gold_bar', 'gold_ore',
    'grave_dust', 'hell_ember', 'hollow_sigil',
    'houndskin_cloak', 'hunter_necklace', 'iron_bar', 
    'iron_ore', 'iron_whetstone', 'keystone',
    'lexarch_seal', 'lich_soul',
    'magic_essence', 'maple_log', 'maple_plank', 'mithril_bar',
    'mithril_ore', 'mithril_whetstone', 'night_fang', 'normal_log',
    'normal_plank', 'oak_log', 'oak_plank', 'plague_ichor',
    'rat_tail', 'razor_claw',
    'riftmaw_husk', 'ruby', 'ruby_signet', 'rubyfire_studs', 'rune_bar', 'rune_blank',
    'rune_frag', 'rune_whetstone', 'runewood_log', 'shadow_pelt', 'shadow_thread',
    'shadowsilk_cape', 'silk_thread', 'slagheart_core', 'slime_gel',
    'small_fang', 'spellstone_ring', 'spider_eye',
    'spidereye_studs', 'spidersilk_choker', 'steel_bar', 'steel_whetstone', 'sticky_core',
    'swarm_heart', 'traveler_cape', 'troll_hide',
    'vamp_dust', 'venom_sac', 'void_chitin',
    'void_essence', 'voidwoven_sigil',
    'war_crown', 'warband_bulwark', 'warboss_standard', 'warden_seal',
    'warlord_badge', 'warlords_torc', 'willow_log',
    'willow_plank', 'wolf_pelt', 'wolfbone_torc', 'woolen_cloak', 'wraith_veil',
    'wraithglass_drops', 'wyrm_gilding', 'wyrmgilt_mantle', 'yew_log',
    'yew_plank',
  ]),
  weapons: Object.freeze([
    'bramble_blade', 'bronze_arrows',
    'bronze_sword',
    'dawn_sword', 'dawn_warhammer',
    'dawnpoint_arrows', 'duskwood_bow',
    'duskwood_staff', 'ember_sword', 'ember_warhammer',
    'emberhead_arrows', 'iron_arrows', 'iron_sword',
    'iron_warhammer', 'lazlos_maul', 'longbow', 'maple_bow', 'mithril_arrows',
    'mithril_sword', 'mithril_warhammer', 'rat_stick',
    'rune_arrows', 'rune_sword',
    'rune_warhammer', 'runewood_bow', 'runewood_staff', 'shortbow',
    'steel_arrows',
    'steel_sword', 'steel_warhammer', 'stone_maul', 'void_censer',
    'willow_longbow', 'willow_staff', 'yew_bow', 'yew_staff',
  ]),
});

/**
 * Delivered by the batch and DELIBERATELY WITHHELD: the file depicts the
 * wrong object. Listed `category/id` so it reads against the batch folder.
 * This is the re-generation worklist — see the handoff to the Asset Director.
 * A withheld id is NOT an absent id: it keeps its old fallback art.
 */
/**
 * ONE id here does NOT come from this batch: `iron_ore`. The batch's
 * `items/iron_ore.png` is a HAMMER and must be re-generated — but the b357 pilot
 * already shipped an `iron_ore` painting, and dropping it would have been a
 * silent regression caused by this change rather than by the batch. So the
 * PILOT raw (`assets/art-pilot/hearthfire/items/iron_ore.png`) was re-run
 * through `tools/art-batch-process.mjs` at the 128 px spec and kept. It is
 * still weak at render size (the pilot's own verdict: "reads as raw meat")
 * and it is on the re-generation worklist — but it is not worse than what
 * shipped yesterday, which is the bar a wiring pass has to clear. It is
 * therefore NOT in REJECTED_WRONG_SUBJECT — that list describes files that
 * were kept OFF the shelf, and this id is on it — but it is still worklisted.
 */
export const REGENERATE_DESPITE_SHIPPING = Object.freeze(['items/iron_ore']);

/*
 * b361 — 107 became 65. What re-rolling actually taught us, kept HERE because
 * the next person to fund a batch will read this file before the picker.
 *
 * THE ONE REPRODUCIBLE FIX: a garment must be described as an OBJECT AT REST,
 * not as clothing. "an empty hooded cloak hanging flat with no one wearing it"
 * / "laid out flat with its sleeves spread, no wearer" took the cloak, cape,
 * mantle, robe, sash and leggings classes from a 73% failure rate to 15 of 17
 * correct. b360 disconfirmed that ANATOMY words ("shoulders", "hem") were the
 * fault, and this is why it was right to: the fault was never a word that was
 * present, it was a state that was absent. Every one of those lines still names
 * shoulders and collars.
 *
 * SECOND FIX: an arrow must be spelled out as three parts in reading order —
 * "a single arrow: one long straight <colour> wooden shaft, three <colour>
 * feather vanes at the lower end, and a small <material> point at the upper
 * end". Before: an axe or a ringed archery target (`steel_arrows` came back as
 * a round shield). After: 5 of 8. And a bow needs its STRING named — P-BOW says
 * "a taut thin bowstring running the whole way from upper tip to lower tip",
 * which is the one feature no other object in the batch has.
 *
 * THE CLASS THAT DOES NOT YIELD, and it is a MODEL limit rather than a prompt
 * defect: staves and fishing rods. Two funded probes, ten generations, three
 * different wrapper cuts. Removing "filling the frame" and "chunky-heroic
 * exaggerated proportions" DID kill the hammer head that had been growing on
 * every haft — so that diagnosis was correct — but the model then returns a
 * short fat baton and simply ignores an explicit eight-to-one aspect ratio.
 * Naming a canonical thin noun made it WORSE: `oak_staff` came back as a
 * signpost with the word "Quarterstaff" rendered as text on it, `yew_staff` as
 * a candy cane. Do NOT spend a fourth round re-wording this class. The lever,
 * if there is one, is a non-square canvas or a different model — an API field,
 * which is where every real lever in this programme has been.
 *
 * ALSO UNSOLVED: bars/ingots (0 of 4 — `iron_bar` is an ANVIL even when the
 * line says "solid rectangular brick-shaped block"; `mithril_bar` and
 * `death_steel` come back as dice; `steel_bar` came back as a framed landscape
 * PAINTING), raw ore and formless stone (`gold_ore` is a golden FIST), and
 * `potato`, which has now returned a humanoid figure three times running.
 */
export const REJECTED_WRONG_SUBJECT = Object.freeze([
  'armour/chitinweave_chaps', 'armour/chitinweave_helm', 'armour/watchknight_sabatons',
  'items/demoncaller_staff',
  'weapons/apprentice_staff',
  'weapons/deathsteel_ingot', 'weapons/maple_rod', 'weapons/maple_staff',
  'weapons/oak_staff', 'weapons/rune_needle',
  'weapons/void_chitin_weave', 'weapons/willow_rod', 'weapons/yew_rod',
  /* Asset Director, 2026-08-17 — b361 control sweep. See the comment near the
     top of this file for what each file actually depicts. */
  /* `bronze_bar` and `oak_plank` left this list — Recraft wave 1 painted
     the right objects at the same derived paths (a bronze ingot, a plank stack). */
  'items/copper_ore', 'items/copper_bar',
  'items/duskwood_plank', 'items/runewood_plank',
]);

/**
 * Delivered filenames that do not resolve to any live `ITEMS` key. These come
 * from the prompt sheet's speculative Review-Book section, where the `File`
 * column proposed an id the implementation later named differently. They are
 * NOT guessed into place — several are genuinely ambiguous (`fletchers_knife_t1`
 * against `bone_fletching_knife`/`steel_fletching_knife`/`dawn_fletching_knife`
 * is a tier-order guess, not a fact). Renaming is an Asset Director task.
 */
/**
 * Delivered, correct, and STILL withheld because something better already
 * ships for that id. Empty since W0 (2026-10-10): its one entry, the Rally
 * Seal, was cut with the currency.
 */
export const WITHHELD_BESPOKE_ART = Object.freeze([]);

export const UNRESOLVED_FILES = Object.freeze([
  'armour/chitinweave_belt', 'armour/chitinweave_body', 'armour/chitinweave_boots',
  'armour/chitinweave_chaps', 'armour/chitinweave_helm', 'armour/chitinweave_vambraces',
  'armour/watchknight_cuirass', 'armour/watchknight_gauntlets', 'armour/watchknight_girdle',
  'armour/watchknight_greaves', 'armour/watchknight_helm', 'armour/watchknight_sabatons',
    'items/rune_of_blight',
  'weapons/deathsteel_ingot',     'weapons/void_chitin_weave',
]);

/** The full path for an id, or '' if this id has no hearthfire art. */
export function pathFor(id) {
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    if (SHIPPED[c].indexOf(id) >= 0) return HEARTHFIRE_DIR + c + '/' + fileFor(id);
  }
  return '';
}

/**
 * The map wired into `window._itemPath`: every id with real art on disk.
 * An id absent from here gets NO entry, so the existing painted / generated-
 * gear / emoji fallback chain takes over — no 404, no broken image.
 */
export function wiredIconMap() {
  const out = {};
  CATEGORIES.forEach((c) => {
    SHIPPED[c].forEach((id) => { out[id] = HEARTHFIRE_DIR + c + '/' + fileFor(id); });
  });
  return out;
}

// ── THE PIXEL ITEM SET (Tyler, 2026-10-14) ────────────────────────────────
// Every item in ITEMS has a 32x32 pixel-world icon, locked to the world palette
// (art/world/palette.json), under assets/icons-bundle/pixel/items/<id>.png. The
// filename is DERIVED from the id, so there is no list to drift: tests/pixel-icons.mjs
// requires one file per ITEMS key, no orphan files, 32x32, on-palette, binary alpha.
//
// The painted set is retired: tools/build-site.mjs (SITE-6) refuses a build with
// `ITEM_ART_SET` set to anything but 'pixel'.
export const ITEM_ART_SET = 'pixel';
export const PIXEL_DIR = 'assets/icons-bundle/pixel/items/';

/* THE ABILITY ICONS: 32x32 pixel tiles, one per ability, under assets/icons-bundle/pixel/abilities/<id>.png
   (ported from the hunt sim's set, the same 32 px grid as the items; Rend, Protective Ward, Frost Slam,
   Shelter, Stagger, Parry, Gash, Sweeping Blow and Power Strike are drawn in that family by tools/world-art/ability-tiles.mjs, the last forty-four, each weapon's own of 2026-12-23, by
   tools/world-art/weapon-ability-tiles.py). A new ability with no tile is a tests/pixel-icons.mjs finding. */
export const ABILITY_DIR = 'assets/icons-bundle/pixel/abilities/';
export const ABILITY_ART = Object.freeze(['challenge', 'flame_strike', 'power_strike', 'stagger', 'rend', 'hunters_mark', 'flame_volley', 'precision_shot',
  'fireball', 'frost_lance', 'arcane_barrier', 'greater_mend', 'circle_of_renewal', 'green_sickness', 'protective_ward', 'hoarfrost', 'raking_shot', 'turning_cut', 'spring_tide',
  'frost_slam', 'shelter', 'parry', 'gash',
  'stand_fast', 'lunge', 'kindled_edge', 'cross_cut', 'reprisal', 'crack_plate', 'dig_in', 'harrow', 'red_harvest', 'bind_wounds', 'siege_bolt', 'skewer', 'firepot', 'take_cover', 'clear_spring',
  'barbed_arrow', 'arrowfall', 'rime_volley', 'slip_away', 'ember_dart', 'hailfall', 'ember_bed', 'hush',
  'press_on', 'rimed_edge', 'half_moon', 'measured_guard', 'butchers_cut', 'windrow', 'red_wager',
  'anvil_drop', 'quake_line', 'grudge', 'caltrops', 'limepot', 'dug_in',
  'pinning_throw', 'impale', 'spear_volley', 'hunters_resolve', 'shield_brace', 'finishing_throw', 'barbed_spear', 'hold_ground',
  'reap', 'long_cut', 'full_circle', 'shackle', 'gather_in', 'far_hook', 'harvest_ring', 'tangle', 'last_sheaf',
  'ink_lash', 'unwrite', 'slow_rot', 'turn_the_page', 'blood_ledger', 'last_page', 'kindling_page',
  'shield_bash', 'iron_wall', 'bristle', 'rime_strike', 'slow_water', 'thorn_ward', 'nettle_field', 'held_breath',
  'mend']);   // no weapon casts Mend (2026-12-23), but its Road is on the Talents map until the new Talents replace it

/* THE SHOP'S BASIC SUPPLIES (salted food, thin drinks, plain ammo) are not items, so they are not under
   items/: one 32x32 pixel icon per row of src/data/supply-basics.js BASIC_SUPPLIES, <id>.png, same
   palette and density as the items. tests/pixel-icons.mjs requires one file per row and no orphan. */
export const SUPPLY_DIR = 'assets/icons-bundle/pixel/supplies/';
/* Supply icons drawn before their BASIC_SUPPLIES row lands (the store rune for Flame Strike). Delete the id here
   the day its row ships: the row itself then carries it. tests/pixel-icons.mjs requires the file for each. */
export const SUPPLY_ART_AHEAD = Object.freeze([]);   // plain_fire_rune's row landed (supply-basics.js)

/* THE FACTIONS' ICONS are not items either: each side's mark (src/data/grounds/shape.js STANDING_SIDES) and each piece standing buys
   (src/data/factions.js FACTION_OUTFITS), one 32x32 pixel icon per id under assets/icons-bundle/pixel/factions/<id>.png. PixelLab picks
   (art/world-src/gen-2026-11-18/faction-icons) finished by tools/world-art/faction-icons.mjs. The ids are listed here, not read from
   factions.js, which the page never imports; tests/pixel-icons.mjs holds this list to exactly the sides and the pieces, a file for each. */
export const FACTION_DIR = 'assets/icons-bundle/pixel/factions/';
export const FACTION_ART = Object.freeze(['first_flame', 'last_ember',
  'flamebearer', 'flamebearer_shield', 'flamebearer_light', 'emberkeeper', 'emberkeeper_lantern', 'emberkeeper_coal']);

/* ICONS DRAWN BEFORE THEIR ITEM ROW LANDS (the Krell's Hold, Muster Barrows and Hask's Ford drops, the Pyre Field's shroud pin),
   imported from art/world-src/gen-2026-11-12 by tools/world-art/import-heads-icons-2026-11-12.mjs. They sit under items/ like
   every item icon; tests/pixel-icons.mjs requires the file for each and does not call it an orphan. Delete an id here the day its
   row ships (the row carries it). The tier 7 dawnhide and duskweave sets' rows landed with the rename (gear-tiers.js).
   The Pyre Field's other four (pike_ferrule, rake_tine, warrant_seal, kennel_tag) are art/world-src/gen-2026-11-14/31-pyre-icons, copied as is.
   The Key Warden's bundle (art/world-src/gen-2026-11-16/04-sweeps-coat icon 02c7d52a) left this list with its row (src/data/chests.js
   CHEST_OUTFITS, lane/c-sweeps-coat-drop). */
export const ITEM_ART_AHEAD = Object.freeze([
  'hall_key', 'farmhands_tag', 'lookouts_whistle', 'barrow_nail', 'priests_cord', 'gatekeepers_chain', 'coffin_nail', 'urn_shard', 'toll_token', 'shroud_pin',
  'pike_ferrule', 'rake_tine', 'warrant_seal', 'kennel_tag',
  /* the 46 Signatures (src/data/signatures.js; the id is the piece's item id): PixelLab picks finished by
     tools/world-art/import-signature-icons-2026-12-05.mjs (art/world-src/gen-2026-12-05/a1-batch) before S1's ITEMS rows land */
  'cairn_belt', 'barrow_knights_blade', 'lurchers_collar', 'the_wood_book', 'brewers_apron', 'ossuary_helm', 'grave_guards_mail', 'charred_sabre',
  'pikemans_gauntlets', 'floodwater_hatchets', 'coal_runners_bow', 'provosts_longbow', 'wyvern_barb_crossbow', 'hall_fire_wand', 'catacomb_shroud',
  'lamplighters_robe', 'bargemans_pole', 'drovers_hat', 'ferry_pennies', 'bannermans_pavise', 'lock_keepers_chain', 'greened_bracers',
  'slake_waders', 'stokers_ring', 'throwers_ring', 'the_cold_candle', 'fledgling_claw', 'riverstone_earrings', 'vault_leech_ring', 'the_cellar_key',
  'teamsters_mitts', 'drowned_signet', 'night_carters_boots', 'bulls_tooth', 'ledger_ring', 'sergeants_sash', 'gatekeepers_plate',
  'lychgate_leggings', 'hearth_masons_cloak', 'brood_bracers', 'pyre_priests_hood', 'convoy_bell', 'lead_rein', 'stable_trolls_maul',
  'ledgehide_breeches', 'troll_pickers_hooks',
  /* batch 6, the last-pool grounds' five (re-dyed placeholders: tools/world-art/last-pool-part-icons.mjs) */
  'fleshers_strop', 'burnmasters_tally', 'sallows_wreath', 'kobold_idol', 'grave_lantern',
  /* batch 7, Bellstone Cut's */
  'quarry_chain']);
