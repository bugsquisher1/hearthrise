// ════════════════════════════════════════════════════════════════════════
// src/data/world/atlas-sets.js — WHICH WORLD ART HAS SHIPPED.
//
// One row per atlas set built by tools/world-art/build.mjs. Each set is
// assets/world/atlas-<set>.png + .json (paths: atlasPaths() in
// src/data/world/art-budget.js, which also documents the manifest shape). The
// renderer reads the manifest of the town's sets (TOWN_SETS) on the World pane's first open and every
// other set's but the worn and the place ones behind it (HUNT_SETS), and a set's image when a scene that draws from it shows
// (src/world/scene-sets.js); a worn set's manifest and image come only when a hero in view
// wears one of its looks (WORN_SETS below). A sprite id that no loaded set carries is drawn
// as a stub box (src/world/stub-atlas.js), so a map can name art before it exists and a
// failed load never blanks a scene. A new set is one row here; nothing else changes.
// ════════════════════════════════════════════════════════════════════════

export const ATLAS_SETS = Object.freeze(['hunt', 'vfx', 'sewer', 'mill', 'common', 'cottage', 'homes', 'forest', 'warren', 'glade', 'havora', 'stead', 'heroes', 'farheroes', 'yard', 'march', 'ford', 'muster', 'slake', 'pyre', 'pyrefolk', 'hold', 'holdguard', 'holdkeep', 'tower', 'vaultdead', 'vaultliving', 'vault', 'bellstone', 'quarry', 'forest-floor', 'glade-floor', 'slake-floor', 'muster-floor', 'stead-floor', 'havora-floor', 'oxroad-floor', 'townlife', 'townsfolk', 'hearth', 'factionwear', 'wardrobe', 'wardrobe2', 'wardrobe3', 'wardrobe4', 'wardrobe5', 'wardrobe6', 'wardrobe7', 'wardrobe8', 'wardrobe9', 'wardrobe10', 'wardrobe11', 'wardrobe12', 'wardrobe13', 'wardrobe14', 'wardrobe15', 'wardrobe16', 'wardrobe17', 'wardrobe18', 'wardrobe19', 'wardrobe20', 'wardrobe21', 'wardrobe22', 'wardrobe23', 'wardrobe24', 'wardrobe25', 'morrowfolk', 'oxroadfolk', 'morrow', 'fellfolk', 'saltfolk', 'fell', 'saltings', 'roostfolk', 'tanfolk', 'kilnfolk', 'mossfolk', 'delvefolk', 'gallowfolk', 'charfolk', 'icefolk', 'ashfolk', 'roost', 'tanyards', 'kilns', 'moss', 'delving', 'gallows', 'char', 'icehouse', 'gardens', 'mazefolk', 'maze', 'smeltfolk', 'smelter', 'mounts', 'season', 'pup', 'cellarfolk', 'sewerfolk', 'clanboss', 'townside', 'arena']);
/* `townside` (2026-12-25, art/world-src/gen-2026-12-25-town/greens.py): Havora's trees, plants, river and street things, and the five textures its ground is
   painted from (src/world/core/ground-paint.js). */
/* `arena` (2026-12-26): the arena's painted pit (tools/world-art/arena-ground.mjs), the ground of src/data/world/maps/arena.js. */
/* `cellarfolk` and `clanboss` (2026-12-25, tools/world-art/import-first-grounds-2026-12-25.mjs): the Mill Cellar's five, drawn again for The First
   Adventure, and the Clan Boss, who wore the Sewer's Rat King. `sewerfolk` (same day): the Sewer's five drawn again at that size. */
/* `factionwear` (lane/b-farm-house-faction-art 2026-11-18): the faction outfits worn (outfit_flamebearer, outfit_emberkeeper), a hero set of
   their own because `heroes` is full (nine outfits fill 2048x1756 of ATLAS_MAX 2048x2048). A worn set (WORN_SETS): fetched only when a
   hero in view wears one of its looks. */

/* `wardrobe`, `wardrobe2`, `wardrobe3`, `wardrobe4` (lane/wardrobe-art 2026-12-14): the shop's sixteen wardrobe looks, four to a set (a hero set holds at most five
   outfits of 196 frames in ATLAS_MAX). Worn sets like `factionwear`: fetched only when a hero in view wears one. Nine of the sixteen take the hero's dyes (lane/wardrobe-dyes
   2026-12-15): each set has its mask set (`wardrobe-masks` and its three siblings) and a weapon key set (`wardrobe-weapons` and its three siblings).
   `wardrobe5`..`wardrobe9` (the art thread 2026-12-15, tools/world-art/skin-looks.mjs): the five all-weapon looks, one look a set, its four sprites the look's
   weapon versions (src/data/hunt-outfits.js OUTFIT_VERSIONS). Worn sets with a mask set each; their weapon keys are not drawn yet, so no weapon set. */

/* `wardrobe10` and `wardrobe11` (art/chain-scythe-hero 2026-12-24, tools/world-art/import-scythe-heroes.mjs): the Reaper, the Javelin and the Grimoire heroes; and the
   Chain Scythe versions of three all-weapon looks. Worn sets with a mask set each (the Reaper keeps its drawn colors). */

/* `wardrobe12`..`wardrobe17` (the Christmas gift 2026-12-25, tools/world-art/import-christmas-heroes.mjs): Santa, Krampus and the Snowman with every
   weapon, two sets a look so a hero fetches only the half it wears. Worn sets; the looks keep their drawn colors, so no mask set. */

/* `wardrobe18` (2026-12-27, tools/world-art/bladecaller.mjs): the Spirit Blades hero, empty-handed. A worn set; it keeps its drawn colors, so no mask set. */

/* `wardrobe19` (2026-12-31, tools/world-art/import-heroes-2026-12-31.mjs): the Veteran's Plate, a second sword-and-shield look beside the knight;
   `wardrobe20`..`wardrobe25` the starting heroes as women: knight, berserker, ranger, sorcerer, druid, javelin. Each a worn set with a mask set and a weapon set. */

/* `farheroes` (2026-12-05, brief 40): the four outfits that fight from range (outfit_ranger, outfit_sorcerer, outfit_witch, outfit_druid), a
   hero set of their own since every outfit took a drawn swing and fall and nine no longer fit ATLAS_MAX. Not a worn set: a starting hero
   may wear any of them, so every first open reads its manifest as it reads `heroes`. */

/* `morrow` (lane/b-morrow-kit 2026-11-19): the Morrow Hills' kit (the inn's props) and Carter's Rest's painted ground, staged with it. */
/* `morrowfolk` (lane/b-morrow-art 2026-11-19): the Morrow Hills' creatures (Carter's Rest's five trolls), for grounds still staged: nothing
   places them until a map row names them. */

/* `fellfolk` and `saltfolk` (thread "Build the next hunting zones" 2026-12-14, tools/world-art/import-zones-2026-12-14.mjs): Hobb's Fell's five
   (the Ogre Bucker, the Ogre Hurler, Hobb, the Pitch Pine, the Camp Boar) and the Saltings' five (the Salt Boiler, Ancel, the Brine Spirit,
   the Pan Fire, the Pan Gull). `fell` and `saltings`: their painted floors and signature pieces (zone-grounds-2026-12-14.mjs). Staged like
   morrowfolk: nothing places them until the grounds ship. */

/* `tanfolk` (the zones thread, 2026-12-15): the Tanyards' five (lane/art-gen-2026-12-14 dc33893; import-zones-2026-12-14.mjs, the Pit Rat a
   re-pour of hunt/rat by tanyards-pit-rat-2026-12-15.mjs). Staged like morrowfolk: nothing places them until the ground ships. `tanyards`: its
   painted floor (zone-grounds-2026-12-14.mjs), props and two signature pieces (import-zone-props-2026-12-14.mjs), placed by its map row. */

/* `kilnfolk`, `kilns` (the zones thread, 2026-12-15): the Lime Kilns' five (lane/art-gen-2026-12-14 a7aac9c) and its floor, props and two
   signature pieces, the Tanyards' pattern. Staged. `mossfolk`, `moss`: Sallow Moss's six (88b4d50) and its floor, props and pieces, the same.
   `delvefolk`, `delving`: Cobalt Delvings' six (3df0f4b, the Kobold Delver a re-pour of hunt/kobold_tosher by
   delvings-kobold-delver-2026-12-15.mjs) and its floor, props and pieces, the same. `gallowfolk`, `gallows`: Gallowgate's five
   (8577fac, the Gibbet Crow a re-pour of glade/carrion_crow by gallowgate-gibbet-crow-2026-12-15.mjs) and its floor, props and pieces. */

/* `roostfolk` (the zones thread, 2026-12-15, import-zones-2026-12-14.mjs): the Wyvern Roost's five wyverns (lane/art-gen-2026-12-05 d3-b50).
   Staged like morrowfolk: nothing places them until the Roost's map names them. `roost`: its painted floor (zone-grounds-2026-12-14.mjs),
   its props and the nest-ledge signature piece (import-roost-2026-12-15.mjs), placed by the Roost's map row (staged). */

/* `oxroadfolk` (lane/b-morrow-art 2026-11-19, batch 2): the Ox Road's five (the Dead Teamster, the Coal Runner, the Drover, the
   Wagonmaster, the Yoke Ox), their own set because morrowfolk's five trolls fill 2048x1348 of ATLAS_MAX and these five would take it past
   2048. Staged like morrowfolk: nothing places them until the Ox Road's map names them. */

/* THE WORN SETS: a hero set whose looks only some heroes wear (the faction looks, earned with standing), with the sprite ids it carries.
   Nothing of one is fetched on a first open, by the sign-in roster or by the Character window: its manifest, its sheet and its mask set
   come the first time a hero drawn from it is on screen (the World: src/world/worn-sets.js; a portrait or a card:
   src/render/outfit-sprite.js; its colors: src/world/hero-dye.js), so an account that never meets one fetches none of it (v0.2.142:
   tests/client-boot.mjs B-22). Each list is the set's own sprites, held to its built manifest by tests/world-assets.mjs (hero-set). */
export const WORN_SETS = Object.freeze({
  factionwear: Object.freeze(['outfit_flamebearer', 'outfit_emberkeeper']),
  wardrobe: Object.freeze(['outfit_grave_warden', 'outfit_copper_delver', 'outfit_harvest_reeve', 'outfit_bargeman_oilskins']),
  wardrobe2: Object.freeze(['outfit_pine_feller', 'outfit_salt_boiler_garb', 'outfit_bellstone_quarryman', 'outfit_pyre_stoker']),
  wardrobe3: Object.freeze(['outfit_roost_drakehide', 'outfit_bellstone_champion', 'outfit_muster_warlord', 'outfit_glade_staghunter']),
  wardrobe4: Object.freeze(['outfit_hold_captain', 'outfit_barrow_graveknight', 'outfit_slake_corsair', 'outfit_hearth_flamewarden']),
  wardrobe5: Object.freeze(['outfit_barrow_king', 'outfit_barrow_king_twohand', 'outfit_barrow_king_bow', 'outfit_barrow_king_staff']),
  wardrobe6: Object.freeze(['outfit_bellfounder', 'outfit_bellfounder_twohand', 'outfit_bellfounder_bow', 'outfit_bellfounder_staff']),
  wardrobe7: Object.freeze(['outfit_pyre_sworn', 'outfit_pyre_sworn_twohand', 'outfit_pyre_sworn_bow', 'outfit_pyre_sworn_staff']),
  wardrobe8: Object.freeze(['outfit_mosslight_stalker', 'outfit_mosslight_stalker_twohand', 'outfit_mosslight_stalker_bow', 'outfit_mosslight_stalker_staff']),
  wardrobe9: Object.freeze(['outfit_frost_reaver', 'outfit_frost_reaver_twohand', 'outfit_frost_reaver_bow', 'outfit_frost_reaver_staff']),
  wardrobe10: Object.freeze(['outfit_reaper', 'outfit_javelin', 'outfit_grimoire']),
  wardrobe11: Object.freeze(['outfit_barrow_king_scythe', 'outfit_pyre_sworn_scythe', 'outfit_mosslight_stalker_scythe']),
  wardrobe12: Object.freeze(['outfit_santa', 'outfit_santa_twohand', 'outfit_santa_bow', 'outfit_santa_staff']),
  wardrobe13: Object.freeze(['outfit_santa_javelin', 'outfit_santa_scythe', 'outfit_santa_grimoire']),
  wardrobe14: Object.freeze(['outfit_krampus', 'outfit_krampus_twohand', 'outfit_krampus_bow', 'outfit_krampus_staff']),
  wardrobe15: Object.freeze(['outfit_krampus_javelin', 'outfit_krampus_scythe', 'outfit_krampus_grimoire']),
  wardrobe16: Object.freeze(['outfit_snowman', 'outfit_snowman_twohand', 'outfit_snowman_bow', 'outfit_snowman_staff']),
  wardrobe17: Object.freeze(['outfit_snowman_javelin', 'outfit_snowman_scythe', 'outfit_snowman_grimoire']),
  wardrobe18: Object.freeze(['outfit_bladecaller']),
  wardrobe19: Object.freeze(['outfit_veteran']),
  wardrobe20: Object.freeze(['outfit_shieldmaiden']),
  wardrobe21: Object.freeze(['outfit_wolfmane']),
  wardrobe22: Object.freeze(['outfit_wayfarer']),
  wardrobe23: Object.freeze(['outfit_stargazer']),
  wardrobe24: Object.freeze(['outfit_wildwood']),
  wardrobe25: Object.freeze(['outfit_ridgerunner']),
});

/* THE MOUNT SET (2026-12-22, tools/world-art/import-mounts-2026-12-22.mjs): the four town mounts and the neck-and-head of each drawn over its
   rider. In no scene's sheets and never read on a first open: it comes with the first rider in view in a town (src/world/worn-sets.js ride). */
const MOUNT_IDS = ['bellstone_ram', 'mosslight_elk', 'hold_charger', 'war_bull'];
export const MOUNT_SETS = Object.freeze({ mounts: Object.freeze(MOUNT_IDS.flatMap((id) => ['mount_' + id, 'mount_' + id + '_front'])) });
/** The mount set sprite `id` is in, or null. */
export const mountSetOf = (id) => Object.keys(MOUNT_SETS).find((s) => MOUNT_SETS[s].includes(id)) || null;

/* THE SEASON SET (2026-12-23, tools/world-art/season-art.mjs): the square's Christmas tree and its presents. Never read on a first open: it comes with
   the first town frame inside its dates (src/data/world/season.js, src/world/worn-sets.js props). */
export const SEASON_SETS = Object.freeze({ season: Object.freeze(['season_tree', 'season_gifts']) });

/* THE PUP'S SET (2026-12-29, tools/world-art/pup-art.mjs): the daily reward's wolf pup at its three sizes. It comes with the first one in view
   (src/world/pups.js). */
export const PUP_SETS = Object.freeze({ pup: Object.freeze(['pup_1', 'pup_2', 'pup_3']) });

/* THE PLACE SETS (lane/bigger-homes 2026-12-17): a set only the maps it names draw from, so nothing of it is fetched until one of them is
   entered: its manifest joins the book and its sheet loads with that scene (src/world/world-boot.js placeSets). `homes`: the painted
   grounds and yard pieces of every home past the cottage. Its own set because the town draws from `cottage`, which every sign-in fetches. */
export const PLACE_SETS = Object.freeze({
  homes: Object.freeze(['home_homestead', 'home_farmstead', 'home_manor', 'home_keep', 'quickthorn_maze']),
});
/** The place sets map `id` draws from (none for most maps). */
export const placeSetsOf = (id) => Object.keys(PLACE_SETS).filter((s) => PLACE_SETS[s].includes(id));
/* A home that borrows a piece of a hunting ground's set: the Keep's gatehouse is Krell's Hold's. The set comes with the home, not with the town
   (TOWN_SETS) nor when the hunting grounds do: the home can open first. Every home borrows `stead` for the Hall Works it stands (house-layouts.js
   bought.works: the hen coop, the scarecrow and their kin are Wickstead's pieces), so the town does not wait for it (lane/levels-19-31). */
const STEAD = Object.freeze(['stead']);
const BORROWED_SETS = Object.freeze({ home_cottage: STEAD, home_homestead: STEAD, home_farmstead: STEAD, home_manor: STEAD, home_keep: Object.freeze(['hold', 'stead']) });
/** Every set whose manifest map `id` needs in the book before it compiles, past the town's and its own ground's. */
export const entrySetsOf = (id) => [...placeSetsOf(id), ...(BORROWED_SETS[id] || [])];

/** Every base-grid set but the worn, the mount, the season, the pup's and the place ones: the sets of the town's scenes and of the hunting grounds. */
export const FIRST_OPEN_SETS = Object.freeze(ATLAS_SETS.filter((s) => !Object.hasOwn(WORN_SETS, s) && !Object.hasOwn(MOUNT_SETS, s) && !Object.hasOwn(SEASON_SETS, s) && !Object.hasOwn(PUP_SETS, s) && !Object.hasOwn(PLACE_SETS, s)));

/* THE TOWN'S SETS (lane/town-perf-1217): the ones the town and a home draw from besides a place set (src/world/scene-sets.js), whose manifests the World
   reads before its first frame. The other thirty-odd, the hunting grounds' (HUNT_SETS), are read behind the town, or first when the hero
   is already in a hunt (src/world/hunt-door.js): they were 165 KB in 34 requests ahead of the town's own art. A town or home row that
   names a sprite of another set adds that set here: tests/world-core.mjs A4 says which. */
export const TOWN_SETS = Object.freeze(['heroes', 'farheroes', 'common', 'cottage', 'mill', 'yard', 'sewer', 'townlife', 'townsfolk', 'hearth', 'havora', 'havora-floor', 'townside']);
export const HUNT_SETS = Object.freeze(FIRST_OPEN_SETS.filter((s) => !TOWN_SETS.includes(s)));

const WORN_OF = Object.freeze(Object.fromEntries(Object.entries(WORN_SETS).flatMap(([set, ids]) => ids.map((id) => [id, set]))));
/** The worn set sprite `id` is drawn from, or null: a sprite of a set every first open reads. */
export const wornSetOf = (id) => (Object.hasOwn(WORN_OF, id) ? WORN_OF[id] : null);

/* THE SETS OF ANOTHER ART GRID (src/data/world/art-budget.js GRIDS), by grid. They are not loaded
   on the pane's first open: the first scene drawn on that grid loads them into a book of their own
   (src/world/sandbox-scene.js), so no player outside it downloads them and no id is shared with
   the base grid's book. */
export const GRID_SETS = Object.freeze({ hd64: Object.freeze(['sandbox64']) });

/** Every set the renderer can load, on any grid (the art guards read this list). */
export const LOADED_SETS = Object.freeze(ATLAS_SETS.concat(...Object.values(GRID_SETS)));

/* THE REGION-MASK SETS (dyes): mask set -> the set whose sprites it masks. Never drawn and never loaded on the
   pane's first open: the dye code loads one on first need (src/world/atlas.js loadAtlasSet). Its sprite
   `<id>_mask` is sprite <id>'s frames keyed by region (src/data/outfits.js MASK_COLOURS), built unpalette-locked by
   tools/world-art/build.mjs, written by tools/world-art/outfit-masks.mjs and held to <id> by tests/outfit-masks.mjs. */
export const MASK_SETS = Object.freeze({ 'hunt-masks': 'heroes', 'farheroes-masks': 'farheroes', 'factionwear-masks': 'factionwear', 'wardrobe-masks': 'wardrobe', 'wardrobe2-masks': 'wardrobe2', 'wardrobe3-masks': 'wardrobe3', 'wardrobe4-masks': 'wardrobe4', 'wardrobe5-masks': 'wardrobe5', 'wardrobe6-masks': 'wardrobe6', 'wardrobe7-masks': 'wardrobe7', 'wardrobe8-masks': 'wardrobe8', 'wardrobe9-masks': 'wardrobe9', 'wardrobe10-masks': 'wardrobe10', 'wardrobe11-masks': 'wardrobe11', 'wardrobe19-masks': 'wardrobe19', 'wardrobe20-masks': 'wardrobe20', 'wardrobe21-masks': 'wardrobe21', 'wardrobe22-masks': 'wardrobe22', 'wardrobe23-masks': 'wardrobe23', 'wardrobe24-masks': 'wardrobe24', 'wardrobe25-masks': 'wardrobe25' });

/* THE WEAPON-KEY SETS (lane/glow-weapon-masks 2026-11-30): set -> the hero set whose weapons it keys. Its sprite `<id>_weapon` is sprite <id>'s frames
   with the weapon the hero holds painted src/data/outfits.js WEAPON_KEY, written by tools/world-art/outfit-masks.mjs (authored in weapon-masks.mjs)
   and read by the weapon glow (src/world/weapon-glow.js). A set of its own because `hunt-masks` is full (ATLAS_MAX). Loaded like a mask set, on
   first need, never at first open. `heroes` and `farheroes` have one each: the faction looks carry no weapon. */
export const WEAPON_SETS = Object.freeze({ 'hunt-weapons': 'heroes', 'farheroes-weapons': 'farheroes', 'wardrobe-weapons': 'wardrobe', 'wardrobe2-weapons': 'wardrobe2', 'wardrobe3-weapons': 'wardrobe3', 'wardrobe4-weapons': 'wardrobe4', 'wardrobe19-weapons': 'wardrobe19', 'wardrobe20-weapons': 'wardrobe20', 'wardrobe21-weapons': 'wardrobe21', 'wardrobe22-weapons': 'wardrobe22', 'wardrobe23-weapons': 'wardrobe23', 'wardrobe24-weapons': 'wardrobe24', 'wardrobe25-weapons': 'wardrobe25' });
/** Every region-keyed set (the dye masks and the weapon keys): built unpalette-locked, never drawn, held to its keys. */
export const KEY_SETS = Object.freeze({ ...MASK_SETS, ...WEAPON_SETS });

/* THE HERO SETS: every set a worn outfit's sheet (src/data/hunt-outfits.js OUTFITS) may be in, in the order the Character window, the
   roster and creation load them (src/render/outfit-sprite.js outfitArt). `heroes` is full at ATLAS_MAX (law, never raised), so the
   faction looks are in `factionwear` (lane/c-faction-outfit-path 2026-11-18), a worn set: loaded only for a sprite drawn from it
   (heroSetsFor). Each has its mask set above (the dyes), but a set of looks that keep their drawn colors; the World finds a hero's set from its sprite id (src/world/scene-sets.js).
   tests/world-assets.mjs holds every OUTFITS sprite to one of these. */
export const HERO_SETS = Object.freeze(['heroes', 'farheroes', 'factionwear', 'wardrobe', 'wardrobe2', 'wardrobe3', 'wardrobe4', 'wardrobe5', 'wardrobe6', 'wardrobe7', 'wardrobe8', 'wardrobe9', 'wardrobe10', 'wardrobe11', 'wardrobe12', 'wardrobe13', 'wardrobe14', 'wardrobe15', 'wardrobe16', 'wardrobe17', 'wardrobe18', 'wardrobe19', 'wardrobe20', 'wardrobe21', 'wardrobe22', 'wardrobe23', 'wardrobe24', 'wardrobe25']);
/* The sprites of a hero set that is neither `heroes` nor worn, held to its built manifest by tests/world-assets.mjs (hero-set). */
export const FAR_HEROES = Object.freeze(['outfit_ranger', 'outfit_sorcerer', 'outfit_witch', 'outfit_druid']);

const MASK_OF = Object.freeze(Object.fromEntries(Object.entries(MASK_SETS).map(([mask, base]) => [base, mask])));
/** The hero sets drawing `sprites` takes, in HERO_SETS order: every hero set that is not worn, and the worn sets of those sprites. */
export function heroSetsFor(sprites) {
  const worn = new Set((sprites || []).map(wornSetOf).filter(Boolean));
  return HERO_SETS.filter((s) => !Object.hasOwn(WORN_SETS, s) || worn.has(s));
}
/* THE ONE-SHEET SETS (lane/atlas-split 2026-12-06): a set read whole as ONE image by src/world/atlas.js loadAtlasSet (the outfit
   previews, the dyes' masks, the weapon glow, another grid's art) never spills onto a second page (art-budget.js MANIFEST `pages`):
   tools/world-art/build.mjs refuses one that would, so a full hero set is split by hand into a set of its own, as `farheroes` and
   `factionwear` were. Every other set (the grounds, their floors, the town, the effects) is drawn through the book, page by page. */
export const ONE_SHEET_SETS = Object.freeze(Array.from(new Set([...HERO_SETS, ...Object.keys(KEY_SETS), ...Object.values(GRID_SETS).flat()])));

/** Their mask sets (the dyes): one per hero set heroSetsFor names. */
export const maskSetsFor = (sprites) => heroSetsFor(sprites).map((s) => MASK_OF[s]).filter(Boolean);
const WEAPON_OF = Object.freeze(Object.fromEntries(Object.entries(WEAPON_SETS).map(([set, base]) => [base, set])));
/** The weapon-key set carrying sprite `id`'s weapon (its hero set's), or null: a sprite of a hero set with none (the faction looks). */
export const weaponSetOf = (id) => WEAPON_OF[wornSetOf(id) || (FAR_HEROES.includes(id) ? 'farheroes' : 'heroes')] || null;
