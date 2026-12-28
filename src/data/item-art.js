// ════════════════════════════════════════════════════════════════════════
// src/data/item-art.js — WHERE EACH ITEM, ABILITY, SUPPLY AND FACTION ICON IS
//
// A filename is derived from the id (`fileFor`), so the two cannot disagree. tests/pixel-icons.mjs holds every folder
// named here to its ids, both ways.
// ════════════════════════════════════════════════════════════════════════

/** `<id>.png`: the picture's name and the item id cannot disagree. */
export function fileFor(id) { return String(id) + '.png'; }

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
   tools/world-art/weapon-ability-tiles.py, and Spirit Blades' twelve by spirit-blade-icons.py). A new ability with no tile is a tests/pixel-icons.mjs finding. */
export const ABILITY_DIR = 'assets/icons-bundle/pixel/abilities/';
/* signs with no item or ability behind them: a status effect a creature lays (fx_*), a task's or a window's mark (sign_*) */
export const SIGN_DIR = 'assets/icons-bundle/pixel/signs/';
/* glyph key -> the picture drawn for it, for a row with room for 32 px (src/shell/widgets/bits.js signHtml) */
export const SIGN_OF = Object.freeze({ uiTrophy: 'sign_trophy', uiBanner: 'sign_banner', navCharacter: 'sign_hero', navProfile: 'sign_hero', uiPeople: 'sign_hero', uiKey: 'sign_key', uiSprout: 'sign_sprout',
  uiHourglass: 'sign_hourglass', uiMap: 'sign_map', navHouse: 'sign_house', uiHome: 'sign_house', uiChest: 'sign_chest', navInventory: 'sign_bag', navBounty: 'sign_scroll', navDungeons: 'sign_tower', uiFlame: 'sign_tower',
  uiWarn: 'sign_warn', uiLock: 'sign_lock', uiCrown: 'sign_crown', uiShield: 'fx_shield' });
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
  'shield_bash', 'iron_wall', 'bristle', 'rime_strike', 'shield_throw', 'give_it_back', 'topple', 'all_together', 'get_behind_me', 'bleed_them_dry', 'white_out', 'nothing_wasted', 'living_flame', 'turned_to_a_toad', 'twice_the_size', 'reflection', 'dead_weight', 'battering_ram', 'straight_through', 'sentry_turret', 'not_yet', 'dont_let_go', 'scarecrow', 'powder_keg', 'crossed_out', 'back_from_the_page', 'thrown_back', 'harvest_supper', 'hammerfall', 'let_fly', 'short_fuse', 'breaking_wave', 'bowled_over', 'tear_loose', 'loose_binding', 'slow_water', 'thorn_ward', 'nettle_field', 'held_breath',
  'there_and_back', 'burning_blades', 'called_home', 'wide_orbit', 'crossed_blades', 'stuck_fast', 'frozen_blades', 'three_ways', 'closed_circle', 'every_blade', 'dead_center', 'one_for_each',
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
  'quarry_chain',
  /* the Greenfire Smelter's (tools/world-art/bellowsmouth-icon.mjs) */
  'bellowsmouth_wand',
  /* the Chain Scythe's, the Javelin's and the Grimoire's Signatures (tools/world-art/import-signature-icons-2026-12-05.mjs PICKS_NEW_WEAPONS) */
  'hobbs_come_along', 'sowers_regret', 'gatekeepers_answer', 'old_splinter', 'next_of_kin', 'hags_long_list',
  /* Spirit Blades' (tools/world-art/spirit-blade-icons.py): the two Signatures, the tower's four in key order and the Banded Company's, before their rows land */
  'the_fourth_blade', 'lantern_moths', 'knife_grinders_blades', 'ford_lantern_blades', 'candle_bearers_blades', 'first_spark_blades', 'banded_spirit_blades']);
