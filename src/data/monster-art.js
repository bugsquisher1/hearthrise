// ════════════════════════════════════════════════════════════════════════
// src/data/monster-art.js — THE MONSTER PORTRAIT MANIFEST
//
// WHY THIS FILE EXISTS (three defects it closes, all of them measured)
//
//  1. THE MIS-MAP. `assets/icons-bundle/painted/monsters/bear.png` is a wild
//     BOAR, and `dragon.png` is a pale humanoid VAMPIRE bust — both wired to
//     ids they do not depict, both live for months. The art pilot then parked
//     three portraits it had no home for on borrowed ids ON PURPOSE
//     (hellhound -> lesser_demon, grim_reaper -> wraith, elk_king -> bear),
//     marked PILOT PREVIEW ONLY. Those three ids now EXIST, so this manifest
//     binds each portrait to the monster it actually depicts. There is no
//     park left in the system, and `EXPECTED` is the contract the art batch
//     is generated against, so a mis-named delivery is caught by a test
//     rather than by a player.
//
//  2. THE MISSING FILE. 80 of the 111 monsters have no portrait yet (the
//     batch runs separately). A mapped-but-absent path renders a broken
//     image and a 404. So `wiredIconMap()` emits an entry ONLY for an id in
//     `SHIPPED` — every renderer already falls back to the glyph atlas and
//     then the emoji when `_monsterIcon[id]` is absent, so a missing
//     portrait degrades silently and correctly. Art lands => add the id to
//     `SHIPPED` => it appears. One line per delivery.
//
//  3. THE THREE-PLACE RENAME. An id used to appear in the PNG filename,
//     `HR_MONSTER_GLYPHS`, and `LOCAL_MONSTER_ICON` in legacy.js, with only
//     the last enforced. The filename is now DERIVED from the id, so those
//     two can no longer disagree.
//
// TWO FOLDERS, ON PURPOSE. The 31 pre-wave portraits live in `painted/` in
// the retired art direction; new work lands in `hearthfire/` (the lane Tyler
// chose 2026-08-16). Until batch M0 regenerates the old 31 the bestiary is a
// mixed shelf — representable here, and the mix is visible in one place
// rather than inferred from a path prefix scattered across a 16k-line file.
//
// NOTE — a doc disagreement, flagged not silently resolved:
// `docs/design/monster-art-prompts.md` §0 says new portraits go to
// `assets/icons-bundle/painted/monsters/` ("no new subfolders"); the shipped
// art pilot put them in `assets/icons-bundle/hearthfire/`. This file follows
// the pilot because that is what exists on disk, and `HEARTHFIRE_DIR` is the
// one line to change if the sheet wins.
// ════════════════════════════════════════════════════════════════════════

import { MONSTERS } from './monsters.js';

/** The retired direction — the 30 portraits that shipped before the wave. */
export const PAINTED_DIR = 'assets/icons-bundle/painted/monsters/';
/** The chosen direction. All new generation lands here. */
export const HEARTHFIRE_DIR = 'assets/icons-bundle/hearthfire/monsters/';

/**
 * Ids whose portrait is still the OLD direction. Everything else is expected
 * in HEARTHFIRE_DIR. As batch M0 regenerates one, delete it from this set —
 * that is the whole migration, one line at a time.
 */
/* b362 — TWO IDS LEFT THIS LIST WITHOUT A RESHOOT, because the fold audit gave
   them one. `barn_rat` merged into `rat` and `cultist` into `dark_wizard`
   (MONSTER_ALIAS, docs/design/combat-screen-rework.md §7.2), and in both pairs
   the MERGED-AWAY monster owned the newer hearthfire portrait while the survivor
   was still on the retired painted direction. Deleting the better art to keep
   the worse one would have been the wrong half of the merge, so the hearthfire
   file was renamed onto the surviving id (`hearthfire/barn_rat.png` ->
   `rat.png`, `hearthfire/cultist.png` -> `dark_wizard.png`) and the superseded
   painted files were removed. Net: two of the legacy-30 are already reshot, and
   the batch-M0 worklist is two shorter. */
export const LEGACY_ART_IDS = Object.freeze([
  'slime', 'goblin', 'weak_skeleton', 'small_wolf',
  'giant_bat', 'hobgoblin', 'wolf', 'skeleton',
  'venom_spider', 'goblin_brute', 'dire_wolf', 'zombie', 'warlock',
  'plague_swarm', 'goblin_warlord', 'bear', 'wraith', 'lesser_demon',
  'shadow_creeper', 'warband_captain', 'panther', 'death_knight', 'archmage',
  'void_parasite', 'war_king', 'ancient_bear', 'lich', 'dragon',
]);

/** `<id>.png` — the filename is DERIVED, so it can never drift from the id. */
export function fileFor(id) { return String(id) + '.png'; }

/** The full expected path for a monster id. */
export function pathFor(id) {
  return (LEGACY_ART_IDS.indexOf(id) >= 0 ? PAINTED_DIR : HEARTHFIRE_DIR) + fileFor(id);
}

/**
 * THE MANIFEST the art batch is generated against: every monster id -> the
 * exact path its portrait must be written to. 111 entries.
 * `tests/run-smoke.mjs` reconciles this against the filesystem.
 */
export const EXPECTED = Object.freeze(
  Object.keys(MONSTERS).reduce((acc, id) => { acc[id] = pathFor(id); return acc; }, {}),
);

/**
 * Ids whose file EXISTS in the repo right now.
 *
 * This is a hand-maintained allowlist ON PURPOSE: the browser cannot stat a
 * file, so "does this art exist?" has to be data. It is not trusted data —
 * `tests/run-smoke.mjs` walks both art folders in Node and fails if this list
 * and the filesystem disagree in either direction. So it cannot rot, and it
 * cannot be padded with wishful entries.
 *
 * `mountain_troll` is deliberately absent: it is the one live monster that
 * has never had a portrait (it falls back to a glyph today, and still does).
 */
export const SHIPPED = Object.freeze([
  'slime', 'rat', 'goblin', 'weak_skeleton', 'small_wolf',
  'giant_bat', 'hobgoblin', 'wolf', 'skeleton', 'dark_wizard',
  'venom_spider', 'goblin_brute', 'dire_wolf', 'zombie', 'warlock',
  'plague_swarm', 'goblin_warlord', 'bear', 'wraith', 'lesser_demon',
  'shadow_creeper', 'warband_captain', 'panther', 'death_knight', 'archmage',
  'void_parasite', 'war_king', 'ancient_bear', 'lich', 'dragon',
  /* HEARTHFIRE WAVE 0 — the 13-image pilot Tyler approved 2026-08-16. These
     five are the first portraits in the new lane and they live in
     `hearthfire/`, so the bestiary is a mixed shelf until batch M0 reshoots
     the 30 above. `barn_rat` and `winter_wolf` are NEW-roster ids; the other
     three were the pilot's temporary stand-ins and now own their real rows.
     b362: `barn_rat` is gone from this list because the id is gone — its
     portrait now serves `rat`, which it always depicted. */
  'winter_wolf', 'hellhound', 'grim_reaper', 'elk_king',
  /* HEARTHFIRE WAVE 1 — 69 portraits, hand-generated by Tyler in the Recraft
     web UI (the API path is a documented NO-GO for monsters, see the art
     director's log for 2026-08-16). 73 arrived; 4 are withheld below. Matted
     from flattened JPEG exports by `tools/art-wave-matte.mjs` and staged by
     `tools/art-wave1-select.mjs`, which also records the two dupe picks. */
  'adept', 'ashwing', 'astrologer', 'bandit_lord', 'barrow_knight',
  'bog_vine', 'broodmother', 'carnivorous_plant', 'carrion_swarm', 'cave_wyrm',
  /* b362: `cultist` is gone from this list because the id is gone — its
     portrait now serves `dark_wizard`, the caster it merged into. */
  'centipede', 'chained_demon', 'clay_golem', 'conjurer',
  'cutpurse', 'deserter', 'draconia', 'drake', 'drowned_dead',
  'dryad', 'earth_elemental', 'fire_devil', 'fire_elemental', 'frost_giant',
  'fury', 'gargoyle', 'ghoul', 'giant_boar', 'giant_spider',
  'gnoll', 'grave_banshee', 'hive_wasp', 'ice_elemental', 'imp',
  'iron_colossus', 'kobold', 'locust_swarm', 'lynx', 'magma_elemental',
  'mammoth', 'mandrake', 'minotaur', 'mountain_ram', 'mountain_troll',
  'necromancer', 'nightmare', 'ogre', 'revenant', 'rock_troll',
  'salamander', 'scarecrow', 'shrieker', 'stag', 'starhusk',
  'stonejaw', 'stone_golem', 'storm_elemental', 'the_silence', 'the_unlit',
  'treant', 'vampire_bride', 'vharek', 'watchknight', 'water_elemental',
  'wight', 'wild_boar', 'witchs_apprentice', 'wyvern',
  /* RECRAFT WAVE 1 — the two T1-T2 gaps that rendered a glyph. `ooze`
     was a wave-1 reject (a diseased man); this one is the floating mouth. */
  'air_elemental', 'ooze',
]);

/**
 * WAVE 1 REJECTS — delivered, reviewed, and deliberately NOT wired.
 *
 * A portrait that does not depict its own id is worse than no portrait: the
 * renderer already falls back to the glyph atlas cleanly, whereas a wrong
 * painting is a lie the player has no way to check. This repo shipped a wild
 * boar labelled `bear` for months and that is the defect class this list
 * exists to stop repeating. Each entry is a REGENERATION BRIEF, not a note.
 *
 * The suite reconciles `SHIPPED` against the filesystem in both directions, so
 * these ids being absent from `SHIPPED` also means their PNGs must be absent
 * from the folder — the rejects are not on disk, and cannot be quietly
 * re-added without the guard below noticing.
 */
export const WAVE1_REJECTED = Object.freeze({
  cyclops: 'two eyes. The id, the name and the subject line all say one.',
  void_mote: 'a heavy goggled humanoid in a headscarf, but the subject is a small hovering hole in the world.',
  elder_cinder: 'no coals, no ash, no core glow. A plain gray brute, indistinguishable at render size from ogre / rock_troll / mountain_troll, all of which ship.',
});


/**
 * The map that is actually wired into `window._monsterIcon`: the manifest,
 * filtered to what exists. An unshipped monster gets NO entry, so the
 * renderer's existing glyph/emoji fallback takes over — no 404, no broken
 * image, no console noise.
 */
export function wiredIconMap() {
  const out = {};
  SHIPPED.forEach((id) => { if (EXPECTED[id]) out[id] = EXPECTED[id]; });
  return out;
}

/**
 * The art batch's worklist: every id still owed a portrait, with the exact
 * filename and folder it must be delivered as. Sorted by tier then id so the
 * batch runs in the order players meet the monsters.
 */
export function pendingArt() {
  const shipped = new Set(SHIPPED);
  return Object.keys(EXPECTED)
    .filter((id) => !shipped.has(id))
    .map((id) => ({ id, tier: MONSTERS[id].tier, cls: MONSTERS[id].cls, path: EXPECTED[id] }))
    .sort((a, b) => a.tier - b.tier || a.id.localeCompare(b.id));
}

/* THE 32 PX CREATURE HEADS (art briefs 15 and 18, 2026-11-12): one full-bleed bust per creature, front view, in the world's
   palette, for the small places a creature is named (the Tally's entry rows; the Monster page when it wants one). They are their
   own set and never stand in for the painted portraits above. The file is derived from the id, <HEAD_DIR><id>.png, and
   tests/pixel-icons.mjs holds the folder to these two lists both ways. Shown at 32 px times the screen's one density, never larger. */
export const HEAD_DIR = 'assets/icons-bundle/pixel/heads/';
/** The 30 live creatures. */
export const HEAD_ART = Object.freeze([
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
/** The head's path for a creature id, or null when the set has none (the caller draws nothing). A creature drawn as another
    (HUNT_ART_ALIAS below: a pack body that wears a kit body, a called boss) wears that one's head too: one face a sprite. */
export function headPathFor(id) {
  const worn = Object.prototype.hasOwnProperty.call(HUNT_ART_ALIAS, id) ? HUNT_ART_ALIAS[id] : id;
  return HEAD_SET.has(worn) ? HEAD_DIR + fileFor(worn) : null;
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
export const HUNT_ART_ALIAS = Object.freeze({ rat_king_called: 'rat_king', chief_coppercap_called: 'chief_coppercap', drain_rat_called: 'drain_rat', goblin_digger_called: 'goblin_digger',
  /* A PACK BODY WHOSE ID IS NOT ITS SPRITE'S: the Ford's Ledger Wight is drawn as the March kit's wight (art/world/march). */
  ledger_wight: 'wight',
  /* The Muster Barrows' Barrow Knight is the Muster set's (art/world/muster). Its Barrow Pikeman and Cairn Wight wear their own
     drawings (re-poured from the Ford's, tools/world-art/import-barrow-2026-11-14.mjs): a second wearer of one drawing is a [twin]. */
  muster_knight: 'barrow_knight',
  /* Krell's Hall (src/data/grounds/krells_hold `hall`): Captain Hask stands up as himself. His row is the hall's own (he pays there); the
     drawing is the body everyone already met. Lord Krell wears his own. The two officers who stand up out of the hall floor are the Hold's
     Grave Guard (art/world/holdguard). */
  hall_hask: 'captain_hask', hall_grave_guard: 'grave_guard',
  /* The world boss wears the Brook Bear until his own art lands (src/data/world-boss.js), his poachers the Glade's. */
  mossback: 'brook_bear', mossback_poacher: 'glade_poacher' });
