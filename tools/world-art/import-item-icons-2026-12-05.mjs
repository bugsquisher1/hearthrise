#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/import-item-icons-2026-12-05.mjs — ITEM ICONS REDRAWN: 31 on 12-05 (the art direction pass's icon outliers, brief 48): the rings
// and earrings and the cerecloth, eelskin and samite sets, whose shipped icons read as twins of one another in the Bag. The batch's 6 wands
// and 8 bows are NOT imported: ladder-icons.mjs and step-tier-icons.mjs re-dye the crossbows and the step wands from them, and those came
// out worse (red stocks, a wand that reads as a wrench). Their picks wait in b-icons/picks for the Art Director. (2026-12-23: the
// ladder's bows are drawn from that batch's candidates by bow-icons.mjs; the crossbows have had their own art since 12-15.)
//
//   node tools/world-art/import-item-icons-2026-12-05.mjs           write assets/icons-bundle/pixel/items/<id>.png for every id
//   node tools/world-art/import-item-icons-2026-12-05.mjs --check   exit 1 when a written icon differs from a fresh one; write nothing
//
// EACH ICON IS A PIXELLAB PICK (art/world-src/gen-2026-12-05/b-icons/picks/<id>.png; the calls, the gens and every candidate in
// b-icons/note.json), finished exactly as the drop icons are (import-drop-icons-2026-11-17.mjs `finish`). An id with no pick is an error.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePNG } from './png.mjs';
import { iconOf } from './import-drop-icons-2026-11-17.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items'), SUPPLY_OUT = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'supplies');
export const PICKS = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'b-icons', 'picks');

/** The ids, by family. */
export const ITEM_PICK_IDS = Object.freeze([
  /* rings and earrings */ 'copper_ring', 'cobalt_ring', 'cobalt_earrings', 'wolfram_ring', 'wolfram_earrings', 'ember_ring', 'ember_earrings',
  'dawn_ring', 'dawn_earrings', 'dragon_gem_earrings', 'spellstone_ring',
  /* cerecloth */ 'cerecloth_helmet', 'cerecloth_body', 'cerecloth_cloak', 'cerecloth_gloves', 'cerecloth_belt', 'cerecloth_pants' /* c48 since 2026-12-24: the first pick was a cloak */, 'cerecloth_boots',
  /* eelskin */ 'eelskin_helmet', 'eelskin_body', 'eelskin_gloves', 'eelskin_belt', 'eelskin_pants', 'eelskin_boots',
  /* samite */ 'samite_helmet', 'samite_body', 'samite_cloak', 'samite_gloves', 'samite_belt', 'samite_pants', 'samite_boots',
]);

/** Batch 4 (2026-12-06, d4-icons/picks): 29 step-tier pieces (the cobalt set, the cobalt and wolfram weapons, shields, jewels, the step bows, staves, codices
    and cloaks) that shipped as re-dyes of a lower tier, each now its own drawing; step-tier-icons.mjs leaves these ids out. Held on the read: the drakehide set (drawn red, the hide is green);
    the wolfram armour (drawn teal) is batch 5's remap below. The batch's other 38 picks (salts, ladder hatchets and crossbows, job-face materials, named pieces) wait in d4-icons/picks: twin-icons, ladder-icons,
    job-face-icons and named-piece-icons draw every one of their ids, and pixel-icons' drawn selftest stands on them. */
export const PICKS_D4 = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'd4-icons', 'picks');
export const ITEM_PICK_IDS_D4 = Object.freeze(`archmage_cloak cobalt_belt cobalt_boots cobalt_gauntlets cobalt_hatchets cobalt_helm cobalt_necklace cobalt_platebody cobalt_platelegs cobalt_shield cobalt_sword cobalt_warhammer dawn_necklace dawn_shield duskweave_cloak ember_necklace juniper_bow juniper_codex juniper_crossbow juniper_staff rowan_bow rowan_codex rowan_crossbow rowan_staff wolfram_hatchets wolfram_necklace wolfram_shield wolfram_sword wolfram_warhammer`.split(/\s+/));
/** Batch 5 (d5-remap): the wolfram armour, the batch 4 picks moved by script onto the gray wolfram ramp. The drakehide set's remap was refused (flat, one
    bright green); batch 6 re-rolled it. */
export const PICKS_D5 = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'd5-remap');
/* wolfram_platelegs left this list 2026-12-15: its remap wore the cobalt legs' shape, and D15 below gives it its own */
export const ITEM_PICK_IDS_D5 = Object.freeze(['wolfram_belt', 'wolfram_boots', 'wolfram_gauntlets', 'wolfram_helm', 'wolfram_platebody']);
const D5 = new Set(ITEM_PICK_IDS_D5);
/** Batch 6 (d6-icons/picks): the drakehide set re-rolled, small scales shaded from forest green to leaf green. */
export const PICKS_D6 = join(ROOT, 'art', 'world-src', 'gen-2026-12-05', 'd6-icons', 'picks');
export const ITEM_PICK_IDS_D6 = Object.freeze(['drakehide_belt', 'drakehide_body', 'drakehide_boots', 'drakehide_gloves', 'drakehide_helmet', 'drakehide_pants']);
const D6 = new Set(ITEM_PICK_IDS_D6);
/** Batch 4's other picks (2026-12-06, read at x5 against the placeholders the drawing tools made of them): the named pieces, the job goods' bars, ores and
    tempering salts, the five imbuements, the ladder's hatchets, the Duskwood codex (the Duskwood wand stays drawn: the step wands are re-dyed from it, and a crescent staff re-dyed reads as a wrench). Each replaces a re-dye (twin-icons, ladder-icons,
    job-face-icons and named-piece-icons stop drawing these ids: withoutPicks). Held on the read, still drawn by script: the crossbows (the Oak one
    reads as a bow), the Crown Shard (a whole crown), the Kingsgrate, the bronze-rimmed shield, the Emberforged Whetstone (a bar, not a stone). */
export const ITEM_PICK_IDS_D4B = Object.freeze(`burnt_crag_leg_plates limewashed_plate keepers_leg_plates paupers_shroud watchmans_sword dunns_mallet
  cobalt_bar wolfram_bar cobalt_ore wolfram_ore rune_ore
  temper_salts fine_temper_salts mithril_temper_salts rune_temper_salts ember_temper_salts dawn_temper_salts cobalt_temper_salts wolfram_temper_salts
  imbue_brute_edge imbue_fire_edge imbue_fire_ward imbue_life_leech imbue_mana_leech
  iron_hatchets dawn_hatchets ember_hatchets rune_hatchets duskwood_codex`.split(/\s+/));
/** 2026-12-15 (gen-2026-12-14/items-own, import-list.json): OWN ART FOR ITEMS THAT WORE ANOTHER ITEM'S SHAPE (the owner: "make sure that there are
    sprites for all of the existing items ... and they look good"): the upper crossbows, spellbooks, arrowheads, wands (also the wands drawn
    as 14 px specks), rings, earrings and a dozen materials. ladder-icons, step-tier-icons, job-face-icons and arrowhead-icons stop drawing
    these ids (withoutPicks). Held on the read: the five rupture runes (flat slabs with no tier numeral beside the fire runes' tier stones),
    road_carnelian (drawn as a ring) and cobalt_platelegs (the shape's first owner keeps it). */
export const PICKS_D15 = join(ROOT, 'art', 'world-src', 'gen-2026-12-14', 'items-own', 'picks');
export const ITEM_PICK_IDS_D15 = Object.freeze(`apprentice_primer apprentice_wand cobalt_earrings cobalt_ring dawn_arrowheads den_knot duskwood_crossbow duskwood_wand ember_arrowheads ember_earrings ember_ring ember_whetstone juniper_wand kingstooth lamp_jelly maple_crossbow maple_spellbook maple_wand mithril_arrowheads mithril_hatchets mosslight_clump oak_wand pithwood queens_comb rat_kings_knot rowan_wand rune_arrowheads runewood_codex runewood_crossbow runewood_wand seam_jasper steel_arrowheads verdigris_cake void_chitin warlord_badge willow_spellbook willow_wand wolfram_platelegs wolfram_ring woolen_cloak yew_crossbow yew_spellbook yew_wand`.split(/\s+/));
const D15 = new Set(ITEM_PICK_IDS_D15);
/** 2026-12-25 (gen-2026-12-25-icons): OBVIOUS ICON PROBLEMS (the owner's rule: an upgrade shows its shape, not its paint; docs/ART_DIRECTION.md section 7): the
    scythes, hatchets, plate and leather boots and grimoires that wore one drawing in other colours, sixteen Signatures, food, and the nearly black
    icons lifted off the dark slot. sickle_ring is unchanged: it was re-dyed from the Thrower's Ring, so its old picture is kept. picks.json there says which candidate each one is; its finish.mjs writes picks/. A later batch wins over an
    earlier one, here and in the other importers (withoutPicks, PICKED). */
export const PICKS_D25 = join(ROOT, 'art', 'world-src', 'gen-2026-12-25-icons', 'picks');
export const ITEM_PICK_IDS_D25 = Object.freeze(`adept_belt adept_body adept_boots adept_gloves adept_pants apprentice_belt apprentice_boots apprentice_gloves apprentice_pants apprentice_staff archmage_belt
  archmage_body archmage_boots archmage_cloak archmage_gloves archmage_pants banded_belt banded_boots banded_gauntlets banded_grimoire banded_hatchets banded_helm
  banded_javelin banded_leather_belt banded_leather_body banded_leather_gloves banded_leather_helmet banded_leather_pants banded_platebody banded_robe_belt
  banded_robe_gloves banded_scythe banded_staff banded_sword banded_warhammer bannermans_pavise bargemans_pole barrow_knights_blade bear_pelt bear_steak
  bierguard_sword boarhide_belt boarhide_boots boarhide_gloves bog_oak_root boxwood_horn brannocks_hornbow brewers_apron brills_crossbow bronze_belt bronze_boots
  bronze_gauntlets bronze_helm bronze_platebody bronze_platelegs bronze_sword brood_bracers bulls_tooth burnmasters_maul burnmasters_tally burnt_crag_leg_plates
  cairn_belt camp_boar_tusk carrot carrot_juice catacomb_shroud cerecloth_belt cerecloth_gloves chandlers_wand char_oak_knot charred_sabre chitin_belt chitin_gloves
  churchyard_scythe coal_runners_bow coalbearers_sword coarse_whetstone cobalt_belt cobalt_boots cobalt_gauntlets cobalt_hatchets cobalt_helm cobalt_javelin cobalt_ore
  cobalt_platebody cobalt_platelegs cobalt_scythe cobalt_sword cobalt_warhammer collier_rake_tine colliers_hood convoy_bell cooked_frostfin cooked_goldgill
  cooked_lobster cooked_moonfish cooked_pikeperch cooked_shark cooked_shrimp cooked_swordfish cooked_trout copper_studs cordwood_hatchets crales_drop cranemans_helm
  dawn_belt dawn_boots dawn_earrings dawn_gauntlets dawn_hatchets dawn_helm dawn_javelin dawn_platebody dawn_platelegs dawn_scythe dawn_sword dawn_warhammer
  dawnhide_belt dawnhide_gloves dawnstone_ore death_roll_grimoire demon_shard dire_hackle dragon_gem_earrings dragonhide_belt dragonhide_body dragonhide_boots
  dragonhide_gloves drakehide_belt drakehide_boots drakehide_gloves drovers_hat drowned_signet dunns_mallet duskweave_belt duskweave_gloves duskwood_grimoire
  duskwood_staff eelskin_belt eelskin_gloves eelwater_javelin ember_belt ember_boots ember_gauntlets ember_hatchets ember_helm ember_javelin ember_platebody
  ember_platelegs ember_scythe ember_sword ember_warhammer emberfruit_cordial fang_studs ferry_pennies ferrymans_bow first_harvest_scythe first_keepers_staff
  firstfell_hatchets fledgling_claw fleshers_strop floodwater_hatchets fordmark_javelin furnace_hinge gatekeepers_plate gibbet_feather goblin_ear gold_ore
  goldenroot_tea grave_guards_mail grave_lantern graypelt_cloak greened_bracers greenfire_wand hall_fire_wand hawthorn_sprig heartgarnet_maul hearth_masons_cloak
  hearth_masons_maul hobbs_crosscut hodmans_boots houndskin_cloak hunter_necklace imbue_life_leech iron_belt iron_boots iron_gauntlets iron_hatchets iron_helm
  iron_javelin iron_platebody iron_platelegs iron_scythe iron_sword iron_warhammer iron_whetstone juniper_grimoire juniper_staff kiln_door_hinge kobold_idol
  lamplighters_robe lantern_drops last_bearer_javelin lead_rein leather_belt leather_boots leather_gloves ledgehide_breeches ledger_ring lock_keepers_chain
  lurchers_collar lychgate_crossbow lychgate_leggings maple_grimoire maple_staff marls_billhooks maze_ticket mirewort_drops mithril_belt mithril_boots
  mithril_gauntlets mithril_hatchets mithril_helm mithril_javelin mithril_ore mithril_platebody mithril_platelegs mithril_scythe mithril_sword mithril_warhammer
  mithril_whetstone mourners_staff nibbs_pickblade night_carters_boots nose_ring oak_grimoire oak_staff oilskin_scarf old_ash_rake passing_bell_hammer peat_brick
  pike_ferrule pikemans_gauntlets pikemans_tabard pit_silt plumb_line_javelin practice_grimoire practice_hatchets practice_javelin practice_scythe practice_staff
  provosts_longbow pumpkin_cider pyre_priests_hood quarry_chain quarry_maul raftwright_hatchets ratcatchers_grimoire raw_bear_meat raw_wolf_meat riverstone_earrings
  road_carnelian roast_wolf rowan_grimoire rowan_staff rubyfire_studs rune_belt rune_boots rune_gauntlets rune_hatchets rune_helm rune_javelin rune_platebody
  rune_platelegs rune_scythe rune_sword rune_warhammer runewood_grimoire runewood_staff sallows_wreath samite_gloves scholar_belt scholar_body scholar_boots
  scholar_pants sergeant_spur sergeants_sash sewermans_boots sextons_wand shadowsilk_cape shrimp sickle_ring sir_yews_sword slake_waders smelters_tongs smolder_coal
  smolders_poker snakeskin_belt snakeskin_boots snakeskin_gloves soot_knot sootbound_grimoire sorcerer_belt sorcerer_body sorcerer_boots sorcerer_gloves sorcerer_pants
  sowers_apron split_rosehip stable_trolls_maul steel_belt steel_boots steel_gauntlets steel_hatchets steel_helm steel_javelin steel_platebody steel_platelegs
  steel_scythe steel_warhammer steeplejacks_bow stokers_ring studded_belt studded_boots studded_gloves swarm_heart teamsters_mitts thatchers_scythe the_cellar_key
  the_cold_candle the_wood_book throwers_ring tinkers_kettle tollkeepers_sword tomato_juice traveler_cape troll_hide troll_pickers_hooks turnip_juice vault_leech_ring
  vigil_bow void_censer void_chitin warlock_belt warlock_body warlock_boots warlock_gloves warlock_helmet warlock_pants warlords_torc wasp_sting watchknight_belt
  watchknight_boots watchknight_gloves watchmans_sword weir_scythe well_wardens_grimoire westwood_hatchets willow_grimoire willow_staff wolfram_belt wolfram_boots
  wolfram_earrings wolfram_gauntlets wolfram_hatchets wolfram_helm wolfram_javelin wolfram_ore wolfram_platebody wolfram_platelegs wolfram_scythe wolfram_sword
  wolfram_warhammer wraithglass_drops wyvern_barb_crossbow wyvernhide_belt wyvernhide_body wyvernhide_boots wyvernhide_gloves yew_bow yew_grimoire yew_plume yew_staff`.split(/\s+/));
const D25 = new Set(ITEM_PICK_IDS_D25);
/** The same batch's Shop supplies (salted food, thin drinks): not items, so they are written to the supplies folder. */
export const SUPPLY_PICK_IDS = Object.freeze(['salted_shrimp', 'salted_trout', 'salted_lobster', 'salted_swordfish', 'salted_shark', 'thin_turnip_juice', 'thin_carrot_juice',
  'thin_tomato_juice', 'thin_pumpkin_cider', 'thin_goldenroot_tea', 'thin_emberfruit_cordial']);
export const supplyPick = (id) => iconOf(id, PICKS_D25);
export const PICKED = new Set([...ITEM_PICK_IDS_D25, ...ITEM_PICK_IDS, ...ITEM_PICK_IDS_D4, ...ITEM_PICK_IDS_D4B, ...ITEM_PICK_IDS_D5, ...ITEM_PICK_IDS_D6, ...ITEM_PICK_IDS_D15]);
/** A drawing tool's table without the ids a pick replaced (it no longer draws them, so its `drawn` rule holds nothing of them). Frozen. */
export const withoutPicks = (draw) => Object.freeze(Object.fromEntries(Object.entries(draw).filter(([id]) => !PICKED.has(id))));
const D4 = new Set([...ITEM_PICK_IDS_D4, ...ITEM_PICK_IDS_D4B]);

/** One item's icon from its pick, finished and checked. */
export const itemPick = (id) => iconOf(id, D25.has(id) ? PICKS_D25 : D15.has(id) ? PICKS_D15 : D6.has(id) ? PICKS_D6 : D5.has(id) ? PICKS_D5 : D4.has(id) ? PICKS_D4 : PICKS);

function main() {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const id of [...PICKED, ...SUPPLY_PICK_IDS]) {
    const supply = SUPPLY_PICK_IDS.includes(id), png = encodePNG(supply ? supplyPick(id) : itemPick(id)), file = join(supply ? SUPPLY_OUT : OUT, id + '.png');
    if (check) { const cur = existsSync(file) ? readFileSync(file) : null; if (!cur || !cur.equals(png)) { console.error('stale: ' + id + '.png'); stale++; } }
    else writeFileSync(file, png);
  }
  const tail = ' (' + (PICKED.size + SUPPLY_PICK_IDS.length) + ' item icons)';
  if (check) { console.log((stale ? 'import-item-icons --check: ' + stale + ' stale' : 'import-item-icons --check: fresh') + tail); process.exit(stale ? 1 : 0); }
  console.log('import-item-icons: wrote' + tail);
}

if (isMain(import.meta.url)) {
  try { main(); } catch (e) { console.error('import-item-icons: ' + (e && e.message || e)); process.exit(2); }
}
