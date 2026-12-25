// ════════════════════════════════════════════════════════════════════════
// src/data/monster-art.js — THE CREATURES' HEADS, AND WHOSE BODY A CREATURE WEARS
// ════════════════════════════════════════════════════════════════════════

/** `<id>.png`: the picture's name and the creature id cannot disagree. */
function fileFor(id) { return String(id) + '.png'; }

/* THE 32 PX CREATURE HEADS (art briefs 15 and 18, 2026-11-12): one full-bleed bust per creature, front view, in the world's
   palette, for the small places a creature is named (the Tally's entry rows; the Monster page when it wants one). The file is derived from the id, <HEAD_DIR><id>.png, and
   tests/pixel-icons.mjs holds the folder to these two lists both ways. Shown at 32 px times the screen's one density, never larger. */
export const HEAD_DIR = 'assets/icons-bundle/pixel/heads/';
/** The 30 live creatures. */
export const HEAD_ART = Object.freeze([
  'cellar_rat', 'grain_beetle', 'cellar_spider', 'gnawler',
  'rat', 'gray_wolf', 'brook_bear', 'kobold_tosher', 'culvert_bat', 'barn_spider', 'barn_wasp', 'briarcoat_wolf', 'carrion_crow', 'cistern_spider',
  'dire_gray', 'drain_rat', 'granary_rat', 'gray_whelp', 'grayjaw', 'hive_wasp', 'orchard_boar', 'rat_king', 'chief_coppercap', 'glade_poacher',
  'goblin_digger', 'goblin_scavenger', 'goblin_skulker', 'goblin_sluicer', 'hobgoblin_foreman', 'rook_poacher', 'slime', 'sump_slime', 'turncoat', 'walking_vine']);
/** Heads drawn before their creature's row lands: Krell's six faces, the seven March bodies, the Slake's and the Pyre Field's. Move an id to HEAD_ART the day its row ships. */
export const HEAD_ART_AHEAD = Object.freeze([
  'farmhand', 'hasks_lookout', 'grave_guard', 'gatekeeper', 'lord_krell', 'pyre_priest',
  'mudlark', 'wight', 'banded_pikeman', 'bannerman', 'barrow_knight', 'captain_hask', 'fordsunk',
  /* brief 32 (2026-11-14): the Slake's three and the Pyre Field's five */
  'greened_pikeman', 'bargeman', 'color_sergeant', 'charred_pikeman', 'stoker', 'lurcher', 'pyre_wraith', 'provost',
  /* the Muster's own two, re-poured from the Ford's heads (2026-11-15) */
  'barrow_pikeman', 'cairn_wight',
  /* the Unmarked Catacombs' five (lane/a-catacomb-art 2026-11-16, tools/world-art/import-catacombs-2026-11-16.mjs) */
  'shrouded_pauper', 'vault_leech', 'bone_wall', 'night_carter', 'keeper_dunn',
  /* Carter's Rest's five trolls (lane/b-morrow-art 2026-11-19), each drawn from its finished body (art/briefs/morrow-hills-art-rules.txt 11) */
  'troll_picker', 'slate_thrower', 'troll_brewer', 'stable_troll', 'the_landlord',
  /* the Ox Road's five (lane/b-morrow-art 2026-11-19), each drawn from its finished body the same way */
  'dead_teamster', 'coal_runner', 'drover', 'wagonmaster', 'yoke_ox',
  /* Hobb's Fell's and the Saltings' ten (2026-12-14, tools/world-art/import-zones-2026-12-14.mjs) */
  'ogre_bucker', 'ogre_hurler', 'foreman_hobb', 'pitch_pine', 'camp_boar', 'salt_boiler', 'pan_priest_ancel', 'brine_spirit', 'pan_fire', 'pan_gull',
  /* Bellstone Cut's five (2026-12-15, tools/world-art/import-bellstone-2026-12-14.mjs) */
  'banded_deserter', 'cut_jackdaw', 'turncoat_bowman', 'pit_drowned', 'sergeant_brill',
  /* the Wyvern Roost's five (import-zones-2026-12-14.mjs, 2026-12-15), staged with the Roost */
  'brood_wyvern', 'bull_wyvern', 'crag_wyvern', 'ledge_wyvern', 'wyvern_fledgling',
  /* the Tanyards' five (lane/art-gen-2026-12-14 7e3e8fc, import-zones-2026-12-14.mjs), staged with the ground */
  'pit_rat', 'tanyard_flesher', 'hide_slinger', 'yard_bull', 'mother_brannock',
  /* the Lime Kilns' five (a06170e, a7aac9c), staged with the ground */
  'kiln_mote', 'lime_burner', 'chalk_golem', 'quicklime_wight', 'the_burnmaster',
  /* Sallow Moss's six (b52efeb), staged with the ground */
  'marsh_light', 'turf_imp', 'moss_hag', 'bog_soldier', 'peat_brute', 'old_sallow',
  /* the Cobalt Delvings' five drawn heads (efe6c99) and the Delver's, the sewer kobold's head re-poured grey-blue
     (delvings-kobold-delver-2026-12-15.mjs), staged with the ground */
  'kobold_lamper', 'blue_cap', 'cobalt_beetle', 'vein_creeper', 'gaffer_nibb', 'kobold_delver',
  /* Gallowgate's four drawn heads (b1f45ba), staged with the ground; the Gibbet Crow's comes with its re-poured body */
  'body_taker', 'resurrection_woman', 'gravedigger_ox', 'hangman_crale',
  /* the Gibbet Crow's head, re-poured from the carrion crow (gallowgate-gibbet-crow-2026-12-15.mjs) */
  'gibbet_crow',
  /* the Charwood's four drawn heads (f73f506), staged with the ground; the Dead Collier's comes with its re-poured body */
  'soot_devil', 'reek', 'char_oak', 'smolder',
  /* the Dead Collier's, the dead teamster's head sooted (charwood-dead-collier-2026-12-15.mjs) */
  'dead_collier',
  /* the Icehouse's five (lane 10a3fc2), staged with the ground */
  'ice_block', 'ice_cutter', 'sleet_sprite', 'frozen_pikeman', 'coldwell',
  /* the Ash Gardens' five (lane a34d18b, the Ash Carrier's f8d8980), staged with the ground */
  'ash_briar', 'seed_spitter', 'ash_sower', 'sister_marl', 'ash_carrier',
  /* Quickthorn Maze's five, re-poured (quickthorn-maze-2026-12-23.mjs), staged with the ground */
  'lost_visitor', 'quickthorn', 'rosehip', 'topiary_bull', 'sir_yew',
  /* the Greenfire Smelter's five, re-poured (greenfire-smelter-2026-12-23.mjs), staged with the ground */
  'slagling', 'goblin_coaler', 'turncoat_smelter', 'crucible', 'the_old_furnace']);
const HEAD_SET = new Set(HEAD_ART.concat(HEAD_ART_AHEAD));
/** The head's path for a creature id, or null when the set has none (the caller draws nothing). Its own head first; a called or a clan's boss is
    that creature; and one drawn as another (HUNT_ART_ALIAS below: a pack body that wears a kit body) wears that one's head. The drawing's name comes
    LAST: the Sewer's five were redrawn under new names on 2026-12-25 and every one lost its face while it came first. */
export function headPathFor(id) {
  const own = String(id).replace(/_(called|clan)$/, '');
  const worn = Object.prototype.hasOwnProperty.call(HUNT_ART_ALIAS, id) ? HUNT_ART_ALIAS[id] : id;
  const head = [id, own, worn].find((x) => HEAD_SET.has(x));
  return head ? HEAD_DIR + fileFor(head) : null;
}

/* THE HUNT WALK ART (2026-10-18): which PixelLab style-1 unit each hunt-ground monster
   is drawn with in the world pane, the key of `units` in
   prototypes/hunt-sim-assets/manifest.json (8 directions, a 6-frame walk; the Rat King
   is the 64 px canvas with an 8-frame walk). A monster with no row was ported straight
   into a world atlas and needs its own walk there (tests/hunt-core/sewer.mjs). */
export const HUNT_WALK_ART = Object.freeze({
  rat: 'giant_rat', slime: 'slime', culvert_bat: 'giant_bat',
  cistern_spider: 'venom_spider', kobold_tosher: 'kobold', rat_king: 'rat_king', rat_king_called: 'rat_king',
});

/* A CALLED BOSS WEARS HIS OWN ART (Call out, src/data/boss-calls.js): a row with no sprite of its own draws as the row it copies. The scene's one reader (hunt-view/scene.js spriteOf). */
export const HUNT_ART_ALIAS = Object.freeze({ rat_king_called: 'rat_king_clan', chief_coppercap_called: 'chief_coppercap', drain_rat_called: 'sewer_rat', goblin_digger_called: 'goblin_digger',
  /* A PACK BODY WHOSE ID IS NOT ITS SPRITE'S: the Ford's Ledger Wight is drawn as the March kit's wight (art/world/march). */
  ledger_wight: 'wight',
  /* The Muster Barrows' Barrow Knight is the Muster set's (art/world/muster). Its Barrow Pikeman and Cairn Wight wear their own
     drawings (re-poured from the Ford's, tools/world-art/import-barrow-2026-11-14.mjs): a second wearer of one drawing is a [twin]. */
  muster_knight: 'barrow_knight',
  /* Krell's Hall (src/data/grounds/krells_hold `hall`): Captain Hask stands up as himself. His row is the hall's own (he pays there); the
     drawing is the body everyone already met. Lord Krell wears his own. The two officers who stand up out of the hall floor are the Hold's
     Grave Guard (art/world/holdguard). */
  hall_hask: 'captain_hask', hall_grave_guard: 'grave_guard',
  /* The Cellar's second room and every rat poured from it (art/world/cellarfolk). */
  rat: 'giant_rat',
  /* The Sewer's, drawn again at the new size (art/world/sewerfolk), and its king in the drawing the Clan Boss wears: he is the same rat. */
  drain_rat: 'sewer_rat', culvert_bat: 'sewer_bat', sump_slime: 'sewer_slime', kobold_tosher: 'sewer_kobold', cistern_spider: 'sewer_spider', rat_king: 'rat_king_clan',
  /* The world boss wears the Brook Bear until his own art lands (src/data/world-boss.js), his poachers the Glade's. */
  mossback: 'brook_bear', mossback_poacher: 'glade_poacher', drain_rat_clan: 'sewer_rat' });
