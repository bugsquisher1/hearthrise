// ITEMS — extracted from hearthrise-phaseA.html

import { SUPPLY_GATES } from './core-model.js';
import { GEAR_ITEMS, MATERIAL_TIERS } from './gear-tiers.js';
import { WAVE3_ITEMS } from './wave3-uniques.js';
import { SLOT_ITEMS } from './slot-ladders.js';
import { CROPS } from './gathering.js';
import { KINDS, KIT_FACES } from './trades.js';
import { LIB2_ITEMS } from './library2-items.js';
import { STONECRAFT_ITEMS } from './stonecraft.js';
import { CHAMPION_ITEMS } from './champions.js';
import { DRINK_ITEMS } from './drinks.js';
import { IMBUE_ITEMS } from './imbuements.js';
import { IMBUE, IMBUE_RULES, imbueItemOf } from './imbue-rules.js';
import { IMBUE_JOBS, streamFaceOf } from './job-faces.js';
import { SHIELD_ITEMS } from './shields.js';
import { BANDED, bandedRowsOf } from './banded-weapons.js';
import { BANDED_PIECES, bandedArmorRowsOf } from './banded-armor.js';
import { JOURNEYMAN, JOURNEYMAN_ITEMS, JOURNEYMAN_PIECES } from './journeyman-pieces.js';
import { MASTER, MASTER_ITEMS, MASTER_PIECES } from './master-pieces.js';
import { CALL_ITEMS } from './boss-calls.js';
import { JEWELRY_ITEMS } from './jewelry.js';
import { GROUND_PACKS } from './grounds/index.js';
import { foldRows } from './grounds/shape.js';
import { TRAINING_GEAR_ITEM_ROWS } from './training.js';
import { CHEST_ITEM_ROWS, towerWeaponItems } from './chests.js';
import { CACHE_ITEMS } from './ground-caches.js';
import { FIST_LINE, FIST_ITEMS } from './fists.js';
import { catacombArmorItems, CATACOMB_ARMOR_SHIPPED } from './catacomb-armor.js';
import { worldBossItems } from './world-boss.js';
import { scaleItemLevels, tierLevel, DANGER_GROUNDS, GEAR_STEPS } from './danger.js';
import { withGearStats, GEAR_STAT_FIELDS } from './gear-profiles.js';
import { cutRowsOf } from './gear-cuts.js';

export const ITEMS={
  /* b215: the generated tier ladder (7 material tiers × every armour slot ×
     four weapon families) is spread FIRST, so any hand-authored entry below
     with the same id wins and keeps its historical stats/values. */
  ...GEAR_ITEMS,

  /* b247 (Wave 3): 14 curated unique items that route ~26 orphan boss/mid
     drops into real gear. New ids only — no collision with hand entries. */
  ...WAVE3_ITEMS,

  /* b343: the four structurally-incomplete equipment lanes — ammo (1 item),
     earrings (0), cape (holes at 5 of 7 tiers) and jewelry (no capstone).
     New ids only. See src/data/slot-ladders.js for the stat rationale. */
  ...SLOT_ITEMS,
  /* CRAFTED JEWELRY (src/data/jewelry.js): each Fine and Hallmarked grade of a crafted piece, its own row, built from the plain
     piece above it. New ids only. */
  ...JEWELRY_ITEMS,

  /* b356: the approved review-book catalogue (Library 2 — every surviving
     ITEM-NEW-* card and every ITEM-PLAN-* group). New ids only; spread here
     with the other generated blocks so a hand-authored entry below could still
     override one. See src/data/library2-items.js for the derivation, the three
     landing states, and the power-budget accounting. */
  ...LIB2_ITEMS,
  /* Runecrafting: rune essence, blank runes, the 7-tier rune ladder and the
     7-tier whetstone ladder (smithed since Stonemason was cut, 2026-10-14).
     New ids only. See src/data/stonecraft.js for every ruling behind them. */
  ...STONECRAFT_ITEMS,
  /* W0 (2026-10-10): the five field champions' relics (src/data/champions.js). New ids only. The three
     boss-forged body pieces were cut with the old dungeons whole (Tyler 2026-11-20, plan L10). */
  ...CHAMPION_ITEMS,
  /* The six mana drinks (src/data/drinks.js), live with the hunt's mana engine (lane S2, 2026-10-18). */
  ...DRINK_ITEMS,
  /* The imbuement slot's items, one per monster (src/data/imbuements.js, designer 2026-10-21). New ids only. */
  ...IMBUE_ITEMS,
  /* the ground caches (src/data/ground-caches.js): one sealed cache an open ground */
  ...CACHE_ITEMS,
  /* The five shields (src/data/shields.js, Tyler 2026-10-23): the Shop's, two made, a drop and its reforge. New ids only. */
  ...SHIELD_ITEMS,
  /* The fist line's wraps, tiers 1 and 2 (src/data/fists.js): HIDDEN, in the catalogue only while its sample is live. New ids only. */
  ...(FIST_LINE.live ? FIST_ITEMS : {}),
  /* The training items (src/data/training.js, Tyler 2026-11-14): one a combat skill in 12 and 24 hours, the Arms Master's for gold and the Crowns store's bound copy. New ids only. */
  ...TRAINING_GEAR_ITEM_ROWS,
  /* The Burning Tower's chest (src/data/chests.js, Tyler 2026-11-14): the four keys a landing mints and the Hearth Cinders the chest pays. Bound to the account. New ids only. */
  ...CHEST_ITEM_ROWS,
  /* The call-only pieces (src/data/boss-calls.js, Tyler 2026-11-14): a called boss's win drops them, nothing else. New ids only. */
  ...CALL_ITEMS,

  bones:{n:'Bones',icon:'🦴',v:1},big_bones:{n:'Big Bones',icon:'🦴',v:3},
  dragon_bones:{n:'Dragon Bones',icon:'🦴',v:10},
  /* THE GREAT HEARTH'S FUELS (src/data/hearth.js; Tyler 2026-10-25). The family fuels are a boneless
     creature's bones (worth a bone at the trader, burned like one); the named fuels are the five super-rare
     ones that colour the square's flame (a burn or a sale: the trader pays a little, the Hearth a lot). */
  lamp_jelly:{n:'Lamp Jelly',icon:'🟡',v:1},dry_husk:{n:'Dry Husk',icon:'🪲',v:1},pithwood:{n:'Pithwood',icon:'🪵',v:1},
  queens_comb:{n:"Queen's Comb",icon:'🍯',v:60},den_knot:{n:'Den Knot',icon:'🪵',v:90},
  rat_kings_knot:{n:"Rat King's Knot",icon:'🪢',v:150},mosslight_clump:{n:'Mosslight Clump',icon:'🌿',v:180},
  verdigris_cake:{n:'Verdigris Cake',icon:'🟩',v:300},
  slime_gel:{n:'Slime Gel',icon:'🟢',v:5},goblin_ear:{n:'Goblin Ear',icon:'👂',v:8},
  bat_wing:{n:'Bat Wing',icon:'🦇',v:12},wolf_pelt:{n:'Wolf Pelt',icon:'🐺',v:35},
  troll_hide:{n:'Troll Hide',icon:'🟤',v:80},vamp_dust:{n:'Vampire Dust',icon:'💜',v:120},
  demon_shard:{n:'Demon Shard',icon:'🔴',v:200},dragon_scale:{n:'Dragon Scale',icon:'🐲',v:500},
  lich_soul:{n:'Lich Soul',icon:'☠️',v:800},magic_essence:{n:'Magic Essence',icon:'✨',v:50},
  rune_frag:{n:'Rune Fragment',icon:'🔷',v:30},ancient_rune:{n:'Ancient Rune',icon:'🔮',v:300},
  dragon_gem:{n:'Dragon Gem',icon:'💎',v:2000},ruby:{n:'Ruby',icon:'❤️',v:400},
  /* THE T2 JEWEL'S GEM (src/data/jewelry.js JEWEL_TIERS): a carnelian, the old signet-ring stone, robbed on the Thicket road, so Wickstead's
     Turncoat carries it, the one rare that replaced his Banded Signet. A gem roll and the Hallmark step spend it; raw, so the shop pays a fifth.
     Not a garnet (designer 2026-11-05): the mined Heartgarnet is a red gem too, and a player holding both would set the wrong one. */
  road_carnelian:{n:'Road Carnelian',icon:'🟠',v:200},
  /* THE T3 JEWEL'S GEM (src/data/jewelry.js JEWEL_TIERS, lane/d-jewelry-sample 2026-11-18): a red-brown jasper the Warrens' diggers break out of
     the copper seams and pocket, so the Goblin Digger carries it as a Rare. A gem roll, the Hallmark step and a reforge to tier 3 spend it. */
  seam_jasper:{n:'Seam Jasper',icon:'🟤',v:500},
  rat_tail:{n:'Rat Tail',icon:'🐀',v:6},
  /* The Rat King's shard (15%, ~3 an hour for a full party): sold, the sewer's profit. No "Crown" in its name, which would read as the
     paid Crowns (10-premium.md); the id stays. */
  crown_shard:{n:'Grate-Iron Sliver',icon:'👑',v:150},small_fang:{n:'Small Fang',icon:'🦷',v:15},
  bone_chips:{n:'Bone Chips',icon:'🦴',v:10},goblin_totem:{n:'Goblin Totem',icon:'🗿',v:120},
  night_fang:{n:'Night Fang',icon:'🦇',v:90},dark_sigil:{n:'Dark Sigil',icon:'🔯',v:180},venom_sac:{n:'Venom Sac',icon:'🟣',v:75},
  silk_thread:{n:'Silk Thread',icon:'🧵',v:55},spider_eye:{n:'Spider Eye',icon:'👁️',v:220},brute_plate:{n:'Brute Plate',icon:'🛡️',v:130},
  dire_fang:{n:'Dire Fang',icon:'🦷',v:150},alpha_fang:{n:'Alpha Fang',icon:'🦷',v:450},grave_dust:{n:'Grave Dust',icon:'⚱️',v:95},
  /* Mosslight Glade's rare (lane c-ground-16-31): Rook the Poacher, the ground's one carrier. */
  rooks_whistle:{n:'Rook\'s Whistle',icon:'🎶',v:500},
  /* The Orchard Boar's bristles (lane b-unsourced-items): trader's goods, like the wolves' fangs. */
  boar_bristle:{n:'Boar Bristle',icon:'🐗',v:5},
  /* The bosses' Trophies (designer 2026-10-23): each boss's one named prize, about every 140 h, tradeable. */
  rat_kings_crown:{n:'Rat King\'s Crown',icon:'👑',v:4000,type:'trophy',tag:'trophy',rarity:'legendary'},
  coppercaps_cauldron:{n:'Coppercap\'s Cauldron',icon:'🥘',v:7500,type:'trophy',tag:'trophy',rarity:'legendary'},
  /* Old Grayjaw's Rare (loot redesign 2026-10-23): a cape for any build, more guard than the Traveler Cape and a
     little crit, at the Woollen Cloak's gate, short of the Houndskin Cloak (slot-ladders.js); the tier-2 cape value. */
  grayjaws_ruff:{n:'Grayjaw\'s Ruff',icon:'🦸',v:310,type:'armor',slot:'cape',armourClass:'cape',steadyPm: 20,tier:2,rarity:'uncommon',reqSkill:'level',reqLv:12},
  plague_ichor:{n:'Plague Ichor',icon:'🧪',v:180},swarm_heart:{n:'Swarm Heart',icon:'💚',v:650},
  warlord_badge:{n:'Warlord Badge',icon:'🎖️',v:350},bear_pelt:{n:'Bear Pelt',icon:'🐻',v:260},bear_claw:{n:'Bear Claw',icon:'爪',v:180},
  wraith_veil:{n:'Wraith Veil',icon:'👻',v:420},hell_ember:{n:'Hell Ember',icon:'🔥',v:600},shadow_thread:{n:'Shadow Thread',icon:'🧵',v:320},
  void_chitin:{n:'Void Chitin',icon:'🪲',v:800},captain_medal:{n:'Captain Medal',icon:'🏅',v:700},shadow_pelt:{n:'Shadow Pelt',icon:'🐈‍⬛',v:480},
  razor_claw:{n:'Razor Claw',icon:'爪',v:360},death_steel:{n:'Death Steel',icon:'⚙️',v:550},
  hollow_sigil:{n:'Hollow Sigil',icon:'🔯',v:1400},war_crown:{n:'War Crown',icon:'👑',v:2500},
  ancient_claw:{n:'Ancient Claw',icon:'爪',v:1600},
  /* defB 2 -> 1, its ladder value: at 2 the tier-2 Studded Boots stopped no more damage (balance ruling 2026-10-25 §9; tests/hunt-core/first-week-bands.mjs armor-rungs).
     v 90 -> 35, its ladder value (gear-tiers.js leather boots, tier 1): at 90 it outsold the tier-2 Studded Boots (75). */
  leather_boots:{n:'Leather Boots',icon:'🥾',v:35,type:'armor',slot:'boots'},
  /* THE SEVEN LAST UNGATED EQUIPPABLES. The 2026-09-12 sweep closed the 34 rows that
     carried a `tier`; these seven carry none, so neither reader had anything to
     gate on — `gearWieldReq` returned null AND `hr_items.req_lv` was NULL, which
     is the ungated-on-BOTH-sides shape the tier-8 uniques had. Five of the seven
     are TRADEABLE drops or storefront rows, so the market could sell them to a
     level-1 account. Ruling 2026-09-12 (game-designer, final), reqLv read off
     the STAT rather than a tier, because these rows never sat on the tier
     ladder; since Tyler 2026-10-24 the number is the hero's LEVEL, like every
     piece of gear (gear-tiers.js LEVEL_REQ; it was Defense):
       alpha_cloak / gold_ring / gold_amulet → 30 (cut 2026-11-23, 28-named-pieces.md; were defB 5 / atkB+strB 3 / atkB 4
         +defB 2 — steel's rung, the strongest non-tier cape and jewelry shipped);
       copper_ring / hunter_necklace / traveler_cape → 1. reqLv 1 restricts
         nobody (the gate is `level < req_lv`); it is what keeps the column NON-NULL across the whole slot
         so the server reads ONE shape instead of two (same reasoning as
         `iron_arrows` above).
     The seventh, the Fox Companion (the one `type:'companion'` row and the only
     user of the companion equipment slot), was cut with the slot (Tyler,
     2026-10-22). */
  traveler_cape:{n:'Traveler Cape',icon:'🦸',v:150,type:'armor',slot:'cape',steadyPm: 10,reqSkill:'level',reqLv:1},
  copper_ring:{n:'Copper Ring',icon:'💍',v:120,type:'jewelry',slot:'ring',reqSkill:'level',reqLv:1},
  hunter_necklace:{n:'Hunter Necklace',icon:'📿',v:180,type:'jewelry',slot:'necklace',reqSkill:'level',reqLv:1},
  /* Wave 4 (audit fix): Gold ore/bar was a near dead-end — an entire mining tier
     with one necklace as its only sink. These give gold_bar real demand and flesh
     out the thin jewelry lane. Stats are read by getEquipmentStats (real combat). */
  leather_gloves:{n:'Leather Gloves',icon:'🧤',v:80,type:'armor',slot:'gloves'},
  bronze_belt:{n:'Bronze Belt',icon:'🟫',v:110,type:'armor',slot:'belt'},
  /* No piece sells under its lower-tier twin (drop-tables sale-ladder): the outfitter's belt and gloves carry their Shop book,
     so these undropped twins are lifted to match (ladder 105 / 65 / 245); the backfill below fills their other fields. */
  iron_belt:{n:'Iron Belt',icon:'🛡️',v:110},studded_gloves:{n:'Studded Leather Bracers',icon:'🎽',v:80},boarhide_gloves:{n:'Boarhide Bracers',icon:'🎽',v:290},
  /* ⚠ v:1, NOT v:60 — DO NOT "RESTORE" THE OLD NUMBER (2026-08-18, reported as
     "you get 500-ish arrows per craft"; the arrows were fine, this was not).

     `iron_arrows` predates the b343 ammo ladder in src/data/slot-ladders.js and
     its book value was never rebased when that ladder priced every arrow at
     v 1-12 (bronze 1, barbed 1, steel 2 ... dawnpoint 12). It sat at **60** —
     five times the price of the tier-7 mythic arrow, on a rung that gates at
     level 20.

     That is not cosmetic, because `vendorPriceOf` (supabase/functions/hr-accrue/
     catalogue.js) pays FULL BOOK VALUE for a non-raw item — arrows are crafted,
     so `raw` is false and the vendor paid 60g each. `craft_iron_arrows` turns
     180g of input into 50 arrows every 3.5 s:

         3,000 g gross / 180 g input  =  16.7x   (house median 2.14x)
         2,820 g net x 1,029 actions/hr  =  ~2.9 MILLION gold/hour
         one player exhausts the 25,000,000/day server-wide gross-inflow
         budget (hr_day_budget_check) in 8.6 hours, through the
         SERVER-AUTHORITATIVE `vendor_sell` verb — no client forgery needed.

     v:1 is ladder parity with every tier-2 rung (iron-tier, made at 15). `ammoPerShot: 1` matches every tier-2+ rung so
     this stopped being the one arrow in the game with no sink the day the
     combat loop started spending (E1, 2026-08-31, src/core/ammo.js). Both are
     enforced by the ammo-ladder guard in tests/recipe-yield-guard.mjs.

     b542: every ammo row carries a gate, so hr_items.req_lv is never NULL and the ammo guard can read one shape. */
  /* Iron Bolts: against Iron Arrows (3/3) a bolt misses more and hits harder (1/4). `firedBy`: a crossbow fires bolts only and a bow arrows
     only (Tyler 2026-12-23; hunt-roles.js shootsItem); the other bolts are src/data/slot-ladders.js's. */
  iron_bolts:{n:'Iron Bolts',icon:'🏹',v:1,type:'ammo',slot:'ammo',tier:2,rarity:'uncommon',rangeAtkB:1,rangeStrB:4,ammoPerShot:1,firedBy:'crossbow',reqSkill:'ranged',reqLv:SUPPLY_GATES.ranged[1],madeLv:15},
  /* THE ARROW LADDER'S RUNG 2 (the bench cut, 09-crafting 4.13): band 1's arrow is its metal's, the Fletch Iron Arrows job's face, so it
     takes the rung the Barbed Arrows held (cut with the bench as a second arrow at one band): the rung's stats AND its gate (09 4.18 call 5;
     tests/bands.mjs BD-10 holds every arrow's gate to its rung's). Under it a bow shoots the free Bronze
     Arrows and a crossbow the free Bronze Bolts (hunt-roles.js shootsItem), so no new Ranger buys a shot it does not need. */
  iron_arrows:{n:'Iron Arrows',icon:'🏹',v:1,type:'ammo',slot:'ammo',tier:2,rarity:'uncommon',rangeAtkB:3,rangeStrB:3,ammoPerShot:1,firedBy:'bow',reqSkill:'ranged',reqLv:SUPPLY_GATES.ranged[1],madeLv:15},
  iron_ore:{n:'Iron Ore',icon:'⬜',v:10},
  normal_log:{n:'Normal Log',icon:'🪵',v:8},oak_log:{n:'Oak Log',icon:'🪵',v:10},
  willow_log:{n:'Willow Log',icon:'🪵',v:15},maple_log:{n:'Maple Log',icon:'🪵',v:15},
  yew_log:{n:'Yew Log',icon:'🪵',v:45},
  copper_ore:{n:'Copper Ore',icon:'🟤',v:5},coal:{n:'Coal',icon:'⬛',v:10},
  gold_ore:{n:'Gold Ore',icon:'🟡',v:25},mithril_ore:{n:'Mithril Ore',icon:'🔵',v:40},
  shrimp:{n:'Raw Shrimp',icon:'🦐',v:5,heals:36},trout:{n:'Raw Trout',icon:'🐟',v:15,heals:84},
  lobster:{n:'Raw Lobster',icon:'🦞',v:25,heals:144},shark:{n:'Raw Shark',icon:'🦈',v:100,heals:240},
  turnip:{n:'Turnip',icon:'🥕',v:20,heals:24},carrot:{n:'Carrot',icon:'🥕',v:35,heals:36},
  wheat:{n:'Wheat',icon:'🌾',v:50,heals:12},potato:{n:'Potato',icon:'🥔',v:65,heals:60},
  tomato:{n:'Tomato',icon:'🍅',v:90,heals:48},pumpkin:{n:'Pumpkin',icon:'🎃',v:150,heals:96},
  turnip_seed:{n:'Turnip Seed',icon:'🌱',v:5,seed:'turnip'},carrot_seed:{n:'Carrot Seed',icon:'🌱',v:10,seed:'carrot'},
  wheat_seed:{n:'Wheat Seed',icon:'🌱',v:15,seed:'wheat'},potato_seed:{n:'Potato Seed',icon:'🌱',v:20,seed:'potato'},
  tomato_seed:{n:'Tomato Seed',icon:'🌱',v:30,seed:'tomato'},pumpkin_seed:{n:'Pumpkin Seed',icon:'🌱',v:50,seed:'pumpkin'},
  bronze_sword:{n:'Bronze Sword',icon:'⚔️',v:50,type:'weapon',slot:'weapon',weaponType:'sword'},
  // The premium login reward (premium.js): weaker than Bronze, v:1 so it sells for 1 gp like the practice kit (Tyler 2026-12-20; no gear binds: Tyler 2026-10-23).
  oak_practice_blade:{n:'Oak Practice Blade',icon:'🗡️',v:1,type:'weapon',slot:'weapon',weaponType:'sword',reqSkill:'level',reqLv:1},
  /* THE PRACTICE KIT (Tyler 2026-10-20: every new hero starts with all six starter sets, so
     every role can be tried on day one). Granted ONLY by the start kit (src/data/start-kit.js).
     Worth 1 gp a piece (Tyler 2026-12-20: "allow players to sell the practice items for 1 gp each"), so a new character mints at most a
     handful of gold. A Sell loot plan still refuses the kit (hr_loot_plan_refusal 'start_kit'): it sells by hand only.
     Not bound (Tyler 2026-10-23: no gear binds). Stats are the tier-1 rung of each family (Bronze Sword, Stone Maul,
     Shortbow, Apprentice Wand / Primer / Staff), so the first purchase is a sidegrade with a
     sell value, never a downgrade. The role is the weapon's (hunt-roles.js WEAPON_ROLES). */
  practice_sword:{n:'Practice Sword',icon:'⚔️',v:1,type:'weapon',slot:'weapon',weaponType:'sword',tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_shield:{n:'Practice Shield',icon:'🛡️',v:1,type:'offhand',slot:'shield',offhand:'shield',tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_hatchets:{n:'Practice Hatchets',icon:'🪓',v:1,type:'weapon',slot:'weapon',weaponType:'axe',twoHanded:true,tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_club:{n:'Practice Club',icon:'🏏',v:1,type:'weapon',slot:'weapon',weaponType:'hammer',twoHanded:true,tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_bow:{n:'Practice Bow',icon:'🏹',v:1,type:'weapon',slot:'weapon',weaponType:'ranged',twoHanded:true,tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_crossbow:{n:'Practice Crossbow',icon:'🏹',v:1,type:'weapon',slot:'weapon',weaponType:'ranged',discipline:'crossbow',twoHanded:true,tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_javelin:{n:'Practice Javelin',icon:'🔱',v:1,type:'weapon',slot:'weapon',weaponType:'ranged',discipline:'javelin',tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_wand:{n:'Practice Wand',icon:'🪄',v:1,type:'weapon',slot:'weapon',weaponType:'magic',discipline:'destruction',tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_spellbook:{n:'Practice Spellbook',icon:'📕',v:1,type:'offhand',slot:'shield',offhand:'spellbook',discipline:'destruction',tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_scythe:{n:'Practice Scythe',icon:'⛓️',v:1,type:'weapon',slot:'weapon',weaponType:'axe',discipline:'scythe',twoHanded:true,tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_grimoire:{n:'Practice Grimoire',icon:'📓',v:1,type:'weapon',slot:'weapon',weaponType:'magic',discipline:'grimoire',twoHanded:true,tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  practice_staff:{n:'Practice Staff',icon:'🔮',v:1,type:'weapon',slot:'weapon',weaponType:'magic',discipline:'restoration',twoHanded:true,tier:1,rarity:'common',reqSkill:'level',reqLv:1},
  /* Klappa's Klub (Tyler 2026-11-03, the tribute to Andy; style-gear.js holds the reforge): the club hero's rung between the Practice Club and the
     Iron Warhammer: the formula's club at its own Level 5, between the two (tests/style-gear.mjs SG-7; it was the Iron Warhammer's damage with
     its accuracy three under, an offset the redesign retired, docs/design/redesign/28-named-pieces.md). */
  klappas_club:{n:'Klappa\'s Klub',icon:'🏏',v:100,type:'weapon',slot:'weapon',weaponType:'hammer',twoHanded:true,tier:1,rarity:'uncommon',reqSkill:'level',reqLv:5},
  /* WICKSTEAD'S TWO NAMED FINDS (docs/design/redesign/28-named-pieces.md section 11): a bronze piece to the number, each with one rule. The bane
     is 7%, the most one conditional gain lands on a hunting ground (hunt/amount.js holds it to 20 steps), so the card and the blow agree.
     Surge is the jewelry's rule (jewelry.js JEWEL_PERKS), the larger one worn counting. */
  wasp_sting:{n:'Wasp Sting',icon:'🪄',v:55,type:'weapon',slot:'weapon',weaponType:'magic',discipline:'destruction',tier:1,rarity:'uncommon',reqSkill:'level',reqLv:1,step:0,
    bane:{class:'vermin',mult:1.07},effects:['bane']},
  farmhouse_crook:{n:'Farmhouse Crook',icon:'🔮',v:80,type:'weapon',slot:'weapon',weaponType:'magic',discipline:'restoration',twoHanded:true,tier:1,rarity:'uncommon',reqSkill:'level',reqLv:1,step:0,
    jewelPerks:{surge:200}},
  iron_sword:{n:'Iron Sword',icon:'⚔️',v:200,type:'weapon',slot:'weapon',weaponType:'sword'},
  steel_sword:{n:'Steel Sword',icon:'⚔️',v:800,type:'weapon',slot:'weapon',weaponType:'sword'},
  rune_sword:{n:'Rune Sword',icon:'⚔️',v:5000,type:'weapon',slot:'weapon',weaponType:'sword'},
  apprentice_staff:{n:'Apprentice Staff',icon:'🔮',v:80,type:'weapon',slot:'weapon',weaponType:'magic'},
  /* v: the ladder's generated value (designer 2026-10-22, style-gear.js SG-4: a made piece sells for no more than its inputs' book). */
  oak_staff:{n:'Oak Staff',icon:'🪄',v:130,type:'weapon',slot:'weapon',weaponType:'magic'},
  shortbow:{n:'Shortbow',icon:'🏹',v:90,type:'weapon',slot:'weapon',weaponType:'ranged',twoHanded:true},
  longbow:{n:'Longbow',icon:'🏹',v:135,type:'weapon',slot:'weapon',weaponType:'ranged',twoHanded:true},
  stone_maul:{n:'Stone Maul',icon:'🔨',v:110,type:'weapon',slot:'weapon',weaponType:'hammer'},
  iron_warhammer:{n:'Iron Warhammer',icon:'🔨',v:145,type:'weapon',slot:'weapon',weaponType:'hammer'},
  iron_helm:{n:'Iron Helm',icon:'⛑️',v:150,type:'armor',slot:'helmet'},
  steel_helm:{n:'Steel Helm',icon:'⛑️',v:600,type:'armor',slot:'helmet'},
  iron_platebody:{n:'Iron Platebody',icon:'🦺',v:400,type:'armor',slot:'body'},
  steel_platebody:{n:'Steel Platebody',icon:'🦺',v:1500,type:'armor',slot:'body'},

  /* ── Recipe outputs: cooking ──
     Each cooked food heals more than its raw form AND grants a stacking buff
     when eaten via the Eat Now flow. Buff durations scale with tier so the
     player invests cooking XP for longer effects.

     b220 — `foodClass` (crafting-cooking-taxonomy §5): every cooked food is
     either a PROVISION (`healing`) or a FEAST/DRAUGHT (`buff`). The split is by
     ROLE, not by "has a buff", because every cooked food carries one:
       • healing — the staple you eat to get HP back. This is the ONLY pool
         auto-eat may draw from (auto-eat = heal only, design law).
       • buff    — a prepared dish or drink you time deliberately, like a
         potion. Auto-eat must never burn one.
     Cooking's two sub-tabs (Provisions / Feasts & Draughts) are derived from
     this field — see foodClassOf() at the bottom of this file. */
  /* ── THE ROWS THE LOCAL SHOP SELLS (Designer ruling 2026-09-08; pack 9) ─
     Cooked Shrimp, Trout and Lobster are the only cooked food an NPC counter
     stocks (`SEED_SHOP`, src/legacy.js — the "Supplies" tab). Measured live on
     b524: a Combat 14 character with 10,290 gold and an empty bag was knocked
     out 45 minutes with no legal move — recovery refuses every payable kind so
     fishing and the fire were both shut, the Market was empty, and the Premium
     Store sells no food. Gold that cannot buy the consumable the combat loop
     runs on is a score, not a currency.

     ⚠ THE PRICES ARE PINNED TO THESE `v` VALUES AND MAY NOT BE READ ALONE.
       Cooked food is not `raw`, so `vendorPriceOf` pays the FULL `v` back.
       The shop prices (150 / 450 / 2000 per 5 shrimp / trout / lobster) sit
       ~40% above the buyback (90 / 275 / 1200): raising `v` past 30 / 90
       turns the counter into an infinite gold faucet, and
       cooked_lobster.v must stay < 400 (price 2000/5). The b526 smoke
       regression asserts price > buyback as a rule rather than as literals,
       so it bites whichever side moves.
       Buying is also deliberately worse than cooking — you forgo the Fishing
       and Cooking XP — which is what keeps the fire the standard answer and
       the counter the emergency one. */
  cooked_shrimp: {
    n:'Cooked Shrimp', icon:'🍤', v:2, heals:96, foodTier:1, foodClass:'healing',
    buff:{type:'gather_speed', magnitude:1,  durationMs:120000},
  },
  cooked_trout: {
    n:'Cooked Trout', icon:'🐠', v:5, heals:168, foodTier:2, foodClass:'healing',
    buff:{type:'all_xp', magnitude:2,  durationMs:180000},
  },
  cooked_lobster: {
    n:'Cooked Lobster', icon:'🦞', v:10, heals:300, foodTier:3, foodClass:'healing',
    buff:{type:'drop_rate', magnitude:3,  durationMs:300000},
  },
  cooked_shark: {
    n:'Cooked Shark', icon:'🍣', v:29, heals:528, foodTier:4, foodClass:'healing',
    buff:{type:'damage', magnitude:4, durationMs:360000},
  },

  /* ── Recipe outputs: smithing (bars) ── */
  iron_bar:    {n:'Iron Bar',    icon:'⬛', v:30},
  gold_bar:    {n:'Gold Bar',    icon:'🟨', v:80},
  mithril_bar: {n:'Mithril Bar', icon:'🟦', v:250},

  /* ══════════════════════════════════════════════════════════════════
     "DEEP SEAM" — THE STEEL→MITHRIL BRIDGE (game-designer, 2026-09-13)
     Nine rows: three mined materials, one bar, and the five pieces the bar
     forges. They close the measured hole in the Mining 36-56 / Smithing 42-52
     band (see the ROCKS note in src/data/gathering.js) and, with it, the
     WIELD hole underneath it: every armour rung in the game gates at a
     MATERIAL_TIERS level (the hero's Level since 2026-10-24), so the wield ladder read
     30 (Steel) → 45 (Mithril) with nothing in between. These pieces gate at
     38 (the set) and 42 (the maul).

     WHY THIS IS NOT A NEW `MATERIAL_TIERS` ROW, and that is a ruling: an
     eighth tier there generates 18 armour pieces × 3 archetype lines + 4
     weapon families and RE-INDEXES every `tier` number and per-tier stat
     array in gear-tiers.js — a 60-item batch and a save-visible renumber, to
     fill one band. Verdite is authored by hand for the same reason the
     Watchknight's deathsteel is (src/data/library2-items.js): a BRIDGE is a
     handful of pieces, not a full ladder. It is deliberately INCOMPLETE as a
     set — helm, body, legs, a sword and a maul; boots, gauntlets and belt
     stay Steel or Mithril, so the band is a MIX-AND-MATCH decision rather
     than a free full-set upgrade.

     THE STATS ARE INTERPOLATION, NOT INVENTION. Every number sits strictly
     between the Steel and Mithril rung of the same slot, and the plate
     accuracy penalties keep ARMOUR_LINES' own expression (rangeAtkB =
     -round(def × 0.25), magicAtkB = -round(def × 0.5)) so the combat triangle
     still reads verdite as heavy armour:
        slot   steel → VERDITE → mithril      value  steel → VERDITE → mithril
        helm     10  →   13    →   16           600  →  1080  →  1800
        body     22  →   28    →   34          1500  →  2700  →  4500
        legs     15  →   19    →   24          1100  →  1980  →  3300
        sword  12/10 →  15/12  →  18/15         800  →   900  →  1500
        maul    9/19 →  11/23  →  14/28         550  →   990  →  1650
     Values are the slot's own vmul × 9, the geometric midpoint of the Steel
     (5) and Mithril (15) economic multipliers — the same expression
     gear-tiers.js uses, so nothing here is a hand-guessed price.
     `tier: 4` with `rarity: 'rare'` is honest about both halves: it shares
     Mithril's tier band (it is what the tier drives — art, borders, drop
     routing) and is one rarity notch under it.
     ══════════════════════════════════════════════════════════════════ */
  verdite_helm: {n:'Verdite Helm', icon:'⛑️', v:1080, type:'armor', slot:'helmet',
    armourClass:'plate', rarity:'rare', tier:4,
    reqSkill:'level', reqLv:38},
  verdite_platebody: {n:'Verdite Platebody', icon:'🦺', v:2700, type:'armor', slot:'body',
    armourClass:'plate', rarity:'rare', tier:4,
    reqSkill:'level', reqLv:38},
  verdite_platelegs: {n:'Verdite Platelegs', icon:'👖', v:1980, type:'armor', slot:'pants',
    armourClass:'plate', rarity:'rare', tier:4,
    reqSkill:'level', reqLv:38},
  verdite_blade: {n:'Verdite Blade', icon:'⚔️', v:900, type:'weapon', slot:'weapon',
    weaponType:'sword', rarity:'rare', tier:4,
    reqSkill:'level', reqLv:38},
  /* The band's capstone, and the only sink for the gem: a Heartgarnet is one
     swing at the Mining-56 geode, so the best weapon before Mithril asks a
     smith to have MINED for it rather than to have bought bars. */
  heartgarnet_maul: {n:'Heartgarnet Maul', icon:'🔨', v:990, type:'weapon', slot:'weapon',
    weaponType:'hammer', twoHanded:true, rarity:'epic', tier:4,
    reqSkill:'level', reqLv:42},

  /* ── Recipe outputs: crafting (planks) ── */
  normal_plank: {n:'Normal Plank', icon:'🪵', v:18},
  oak_plank:    {n:'Oak Plank',    icon:'🪵', v:30},
  willow_plank: {n:'Willow Plank', icon:'🪵', v:50},
  maple_plank:  {n:'Maple Plank',  icon:'🍁', v:65},
  yew_plank:    {n:'Yew Plank',    icon:'🌲', v:135},

  /* ══════════════════════════════════════════════════════════════════
     b215 — LATE-GAME RESOURCE TIERS (levels 75-90)
     Every gathering skill used to stop dead around level 60 while the XP
     table runs to 99, so the last third of the game had nothing new to
     collect. These two tiers — Emberforged and Dawnsteel, plus the woods,
     waters and crops that feed them — carry every ladder to the cap.
     ══════════════════════════════════════════════════════════════════ */
  /* Mining (75 / 90) */
  emberstone_ore: {n:'Emberstone Ore', icon:'🔶', v:55},
  dawnstone_ore:  {n:'Dawnstone Ore',  icon:'🌟', v:95},
  /* Smithing outputs */
  ember_bar: {n:'Emberforged Bar', icon:'🟧', v:500},
  dawn_bar:  {n:'Dawnsteel Bar',   icon:'🟪', v:1050},
  /* Woodcutting (75 / 90) */
  runewood_log: {n:'Runewood Log', icon:'🪵', v:60},
  duskwood_log: {n:'Duskwood Log', icon:'🪵', v:100},
  /* Crafting outputs */
  runewood_plank: {n:'Runewood Plank', icon:'🪵', v:250},
  duskwood_plank: {n:'Duskwood Plank', icon:'🪵', v:250},
  /* Fishing gap-fillers (10 / 66) */
  frostfin:        {n:'Raw Frostfin', icon:'❄️', v:70, heals:216},
  cooked_frostfin: {n:'Frostfin Supper', icon:'🍲', v:21, heals:456, foodTier:4, foodClass:'healing',
    buff:{type:'defense', magnitude:5, durationMs:360000}},
  /* ── "Reed & Tide" (game-designer ruling, 2026-09-13) ─────────────────
     The four fish that close the Trout(20)→Lobster(40) silence, their cooked
     forms, and the two multi-input dishes that give late cooking a reason to
     want river crops. `raw` is NOT tagged here: RAW_MATERIAL_IDS derives it
     from `FISH_SPOTS[*].prod`, so the vendor bids these four the 20% raw rate
     automatically (and the two dishes full book value, as cooked goods).
     Every cooked row carries an explicit `foodClass` because the taxonomy guard
     refuses an implicitly-classified cooking output, and four of the five
     healing rows sit between Cooked Trout (14) and Cooked Lobster (25) so the
     auto-eat pool gains rungs rather than a cliff. `river_chowder` heals 30
     and `fishers_pie` is the one Feast of the batch (foodClass 'buff'). */
  pikeperch:             {n:'Raw Pikeperch', icon:'🐟', v:15, heals:96},
  cooked_pikeperch:      {n:'Grilled Pikeperch', icon:'🐠', v:5, heals:192, foodTier:2, foodClass:'healing',
    buff:{type:'gather_speed', magnitude:2, durationMs:180000}},
  /* THE ROASTS (lane/hunt-drops-2, 2026-12-20): what Cooking makes of the two hunted meats. Each heals a quarter more than its band's fish
     (Cooked Shrimp 96, Cooked Trout 168), so a wolf hunt feeds the next one */
  /* the Mill Cellar's and The Sewer's meat (Tyler 2026-12-25: "we can just make meat drop from the rats or something always"): a new party's first meal, a quarter over the Shop's shrimp */
  roast_rat:             {n:'Roast Rat', icon:'🍖', v:2, heals:120, foodTier:1, foodClass:'healing'},
  roast_wolf:            {n:'Roast Wolf', icon:'🍖', v:2, heals:120, foodTier:1, foodClass:'healing'},
  bear_steak:            {n:'Bear Steak', icon:'🍖', v:2, heals:210, foodTier:2, foodClass:'healing'},
  goldgill:              {n:'Raw Goldgill', icon:'🐟', v:20, heals:132},
  cooked_goldgill:       {n:'Goldgill Steak', icon:'🍣', v:10, heals:276, foodTier:3, foodClass:'healing',
    buff:{type:'drop_rate', magnitude:2, durationMs:300000}},
  /* Fishing (55 / 90) — swordfish also fills the old 40→76 dead zone.
     ── "DEEP WATERS" HEAL CLIMB (game-designer ruling, content pack 8) ──────
     A higher fish is better food: Lobster 25 < Swordfish 32 < Frostfin 38
     < Shark 44 < Moonfish 50 (was 22 / 28 / 42 / 38, so a Fishing-55 fish
     healed less than a Fishing-40 one). Healing per fishing-hour at the named
     spots now climbs 7,031 / 7,200 / 7,435 / 7,615 / 8,036. The same numbers
     live in hr_items.heals and hr_feast_foods (2026-09-26-deep-waters.sql).
     RULED, STATED HONESTLY (the pack's "stays under" claim was false):
     (i)  Cooked Moonfish 50: only Void Banquet 60 stays above it (the gated
          cookbook feasts at 45 and 50 were cut 2026-11-18). It is the top
          auto-eatable healing Provision (above Moonbloom Elixir 40). The
          ceiling is 50 for a foodClass 'healing' item — pinned by DEEPWATERS-4.
     (ii) The auto-eat fallback (biggest healer, when nothing covers the
          deficit) now eats Cooked Moonfish (2,100 g, 42 g/HP) instead of
          Cooked Shark (900 g, 20.5 g/HP); the mid-tier fallback moves from
          River Chowder to Cooked Swordfish. Accepted: a late-game auto-eater
          who stocks Moonfish pays more per meal for fewer meals; the chooser
          still prefers the CHEAPEST food that covers the deficit first.
     v / foodTier / foodClass / buff are unchanged. */
  swordfish:        {n:'Raw Swordfish', icon:'🐠', v:40, heals:168},
  cooked_swordfish: {n:'Swordfish Steak', icon:'🍥', v:13, heals:384, foodTier:3, foodClass:'healing',
    buff:{type:'damage', magnitude:3, durationMs:300000}},
  moonfish:         {n:'Raw Moonfish', icon:'🌙', v:110, heals:288},
  cooked_moonfish:  {n:'Moonfish Fillet', icon:'🍣', v:32, heals:600, foodTier:4, foodClass:'healing',
    buff:{type:'all_xp', magnitude:3, durationMs:420000}},
  /* Farming (62 / 75 / 88) */
  goldenroot:      {n:'Goldenroot', icon:'🥕', v:260, heals:144},
  goldenroot_seed: {n:'Goldenroot Seed', icon:'🌱', v:90,  seed:'goldenroot'},
  emberfruit:      {n:'Emberfruit', icon:'🔥', v:480, heals:192},
  emberfruit_seed: {n:'Emberfruit Seed', icon:'🌱', v:160, seed:'emberfruit'},
  moonbloom:       {n:'Moonbloom', icon:'🌸', v:850, heals:240},
  moonbloom_seed:  {n:'Moonbloom Seed', icon:'🌱', v:280, seed:'moonbloom'},



  /* ══════════════════════════════════════════════════════════════════
     b225 — BURNT FOOD, the open fire's failure state.

     The campfire ruling (Tyler, 2026-08-08; homestead-deepening.md §2
     PRODUCT-OWNER AMENDMENT) makes cooking possible from the tier-1 camp
     with a burn chance. A burn consumes the ingredients honestly and hands
     back this, one generic item for every ruined dish.

     ONE item rather than 27 `burnt_<food>` variants, deliberately: a burnt
     shrimp and a burnt shark are the same object — carbon — and 27 of them
     would pad the bag, the Collection Log and the market with content that
     says nothing. If the Designer ever wants tier-graded ash, this id stays
     the fallback.

     Why the fields are exactly these:
       • no `heals`, no `foodClass` → foodClassOf() answers null, so auto-eat
         can NEVER spend one (auto-eat may only take 'healing'), it never
         appears in the combat food picker, and it never lands in the cooking
         screen's Provisions / Feasts sub-tabs.
       • no `buff`, no `type`  → nothing equips or drinks it.
       • `v:1` → vendor trash. It is worth carrying to town and nothing more;
         at 1g it can never become a gold strategy no matter how badly you
         cook.
       • `note` is read by the inventory detail modal (legacy.js), so the
         flavour has an actual reader rather than being a dead field.        */
  burnt_food: {
    n:'Burnt Food', icon:'🔥', v:1,
    note:'You burned this one. Nobody\'s going to eat it, so sell it and keep cooking until you get better.',
  },


  raw_rat_meat:     {n:'Raw Rat Meat',     icon:'🍖', v:2,  cookedFrom:null},
  raw_wolf_meat:    {n:'Raw Wolf Meat',    icon:'🍖', v:5,  cookedFrom:null},
  raw_bear_meat:    {n:'Raw Bear Meat',    icon:'🍖', v:15, cookedFrom:null},
  bronze_bar: {n:'Bronze Bar', icon:'🟫', v:25},
  steel_bar:  {n:'Steel Bar',  icon:'⬜', v:125},
  rune_bar:   {n:'Rune Bar',   icon:'🔷', v:500},


  /* ── Bind-on-Pickup high-tier rewards ──────────────────────────
     These come from raids / world bosses and gate cosmetic / power
     content. Cannot be flipped on the player market. */
  dragon_relic: {
    n:'Dragon Relic', icon:'🐲', v:5000, bop:true,
    rarity:'legendary', tag:'cosmetic',
  },
  void_essence: {
    n:'Void Essence', icon:'🌌', v:3000, bop:true,
    rarity:'epic', tag:'crafting-mat',
  },
  /* The Hearth Token (the old premium bond: tradeable, worth 25,000, bid on by the Shop) was cut 2026-11-20
     (Tyler, economy dive 24-5, plan L10): a premium item the Shop buys for gold is the house printing gold for
     money. Crowns come later as a number on the account, never an item. */

  /* ══════════════════════════════════════════════════════════════════
     b222 — CASTLE STORES (clan-overhaul.md v2 §4.3)

     The four goods the Clan Seat's Storehouse accepts. They exist because of
     the spec's second pillar: **the castle refuses raw gathered materials.**
     Logs, ore, fish and crops are never accepted — they must be refined
     first, which means a gatherer permanently needs a crafter.

     `tag:'castle'` is the ONE field everything derives from:
       • the artisan taxonomy's "Castle Stores" lane (recipes.js
         recipeCategory) — derived, never authored per-recipe,
       • the Storehouse deposit filter (server-side, once the migration runs).

     `tier` is the material tier from gear-tiers.js MATERIAL_TIERS and is read
     by the contribution formula (§3.4: CP = ceil(v/10) × tier_mult × demand).
     It is NOT a gear tier — these carry no `type`, so nothing equips them.

     None of them heal or buff, so foodClassOf() returns null and they can
     never pollute Provisions / Feasts & Draughts or be eaten by auto-eat.

     No `rarity`: every other bulk material in Hearthrise (iron_bar, slime_gel,
     yew_plank) is border-less, and a legendary frame on a stack of 200
     building blocks would read as loot rather than as stores.

     Icons are the last-resort emoji glyph every item carries; the real art is
     an Art/Asset hand-off (assets/icons-bundle/), and until it lands
     itemGlyphKey() answers with a gilt uiChest/uiOre glyph, not the emoji.

     Asset pass (b224): three of the four got a genuinely fitting painted icon
     promoted from _archive/reserve-art (wired in LOCAL_ITEM_ICON, bottom of
     legacy.js) — a squared aged plank for the beam, a baked loaf for the
     ration, a cast-iron cog for the fitting. `keystone` stays on its gilt
     atlas glyph: nothing in reserve-art reads as a carved/cut masonry block
     (only raw ore-pile chunks and polished gems exist there) — a good glyph
     beats a wrong painting. */
  keystone:     {n:'Keystone',     icon:'🧱', v:3000, tier:5, tag:'castle'},

  /* TEMPERING'S MATERIAL (Tyler 2026-11-05: "require some sort of crafting in order to temper gear"; src/data/temper.js). Bulk goods: the shop
     bids a fifth of book, under what goes into it (7 g against 8 g, 12 g against 13 g), so a mix sold back to the shop loses money. Tradeable: the Weighhouse is the
     fighter's way to them, and a smith's market. */
  temper_salts: {n:'Tempering Salts', icon:'🧂', v:35, tag:'temper'},
  fine_temper_salts: {n:'Fine Tempering Salts', icon:'🧂', v:60, tag:'temper'},
  /* Tiers 4 to 6 (designer 2026-11-15, lane/d-audit-balance-2): each bids just under what the forge's inputs bid, as the two above do; the
     workbench's planks ask a little more (recipes.js pack_*_temper_salts). The inputs' bids are the INCOME DIAL's (src/data/loot-sale.js, x0.7
     from the Glade up: Grave Dust 13, Magic Essence 7), so the forge's inputs bid 21, 28 and 37 and the salts 20, 27 and 36 (v0.2.135). */
  mithril_temper_salts: {n:'Mithril Tempering Salts', icon:'🧂', v:100, tag:'temper'},
  rune_temper_salts: {n:'Rune Tempering Salts', icon:'🧂', v:135, tag:'temper'},
  ember_temper_salts: {n:'Ember Tempering Salts', icon:'🧂', v:180, tag:'temper'},
  /* THE JOB SLICE'S NEW FACES (lane/k1-job-slice, backend-architect, 2026-11-26; src/data/trades.js NEW_FACES): each an item with the verb
     that makes it (hr_trade_job_start), never before (W0). Dawnsteel's salts are band 6's Temper kit (21 section 2.2), made from three
     Dawnsteel Bars, the ladder's next book step (JUDGMENT, under its three bars). */
  dawn_temper_salts: {n:'Dawnsteel Tempering Salts', icon:'🧂', v:230, tag:'temper'},
  /* band 1's head (09 4.13): half an arrow (09 3.3), forged from one Iron Bar, booked under it so a forged head sold back loses money */
  iron_arrowheads: {n:'Iron Arrowheads', icon:'🔺', v:25},
  /* bands 2 and 3's heads (lane/kit-bands-2-3, 09 4.14): forged from one Steel or one Mithril Bar, booked under it the same way */
  steel_arrowheads: {n:'Steel Arrowheads', icon:'🔺', v:100},
  mithril_arrowheads: {n:'Mithril Arrowheads', icon:'🔺', v:200},
  /* band 4's rock and head (lane/kit-bands-4-5, 09 4.15): Rune Ore smelts to one Rune Bar, booked between Mithril Ore's 40 and Emberstone Ore's 55; the head
     is forged from one Rune Bar and booked under it the same way */
  rune_ore: {n:'Rune Ore', icon:'🔷', v:50},
  rune_arrowheads: {n:'Rune Arrowheads', icon:'🔺', v:400},
  /* band 5's head (09 4.15): forged from one Emberforged Bar, booked under it the same way */
  ember_arrowheads: {n:'Emberforged Arrowheads', icon:'🔺', v:400},
  /* band 6's head (lane/kit-bands-6-9, 09 4.16): forged from one Dawnsteel Bar, booked under it the same way */
  dawn_arrowheads: {n:'Dawnsteel Arrowheads', icon:'🔺', v:800},
  /* bands 7 and 8's rock, bar and Temper kit (09 4.16): the Cobalt and Wolfram tiers (gear-tiers.js STEP_TIERS) had gear and no metal a
     smith could work, so a Temper rank on their pieces was owed a kit nobody made. Each is Dawnsteel's ore, bar and salts carried up the
     wage curve to its item Level (wage.js: x1.083 at 140, x1.173 at 160), as the step tiers' gear is booked */
  cobalt_ore: {n:'Cobalt Ore', icon:'🔷', v:103},
  cobalt_bar: {n:'Cobalt Bar', icon:'🟦', v:1140},
  cobalt_temper_salts: {n:'Cobalt Tempering Salts', icon:'🧂', v:250, tag:'temper'},
  wolfram_ore: {n:'Wolfram Ore', icon:'🪨', v:111},
  wolfram_bar: {n:'Wolfram Bar', icon:'⬛', v:1230},
  /* THE TOOLS (09 4.19): a haft from four Oak Planks, a tool from four Iron Bars and a haft, each booked under its inputs so one sold back loses
     money. No job asks for one as an input: a start takes its trade's (src/data/trades.js toolItemOf, 1522-work-tools.sql) */
  tool_haft: {n:'Tool Haft', icon:'🪵', v:55},
  pickaxe: {n:'Pickaxe', icon:'⛏️', v:110, tag:'tool'},
  woodcutters_axe: {n:"Woodcutter's Axe", icon:'🪓', v:110, tag:'tool'},
  fishing_rod: {n:'Fishing Rod', icon:'🎣', v:110, tag:'tool'},
  hoe: {n:'Hoe', icon:'🌾', v:110, tag:'tool'},
  kitchen_knife: {n:'Kitchen Knife', icon:'🔪', v:110, tag:'tool'},
  smithing_hammer: {n:'Smithing Hammer', icon:'🔨', v:110, tag:'tool'},
  handsaw: {n:'Handsaw', icon:'🪚', v:110, tag:'tool'},
  stone_chisel: {n:'Stone Chisel', icon:'🪨', v:110, tag:'tool'},
  graver: {n:'Graver', icon:'✒️', v:110, tag:'tool'},
  /* THE FITTINGS (09 4.20): one goes on a trade's tool. Booked as a tool is, far under the hunted parts each takes */
  buckled_grip: {n:'Buckled Grip', icon:'🔩', v:110, tag:'tool'},
  copper_gauge: {n:'Copper Gauge', icon:'📏', v:110, tag:'tool'},
  marking_brush: {n:'Marking Brush', icon:'🖌️', v:110, tag:'tool'},
  wolfram_temper_salts: {n:'Wolfram Tempering Salts', icon:'🧂', v:270, tag:'temper'},

  /* ══════════════════════════════════════════════════════════════════
     b223 — THE HUNT: SIGNATURE MATERIALS + THE HUNT-FORGED KIT
     (docs/design/clan-boss-events.md §3.4, §5.4; CONFLICTS 2026-08-08
     "six new boss signature materials need recipes at ship")

     Each of the six tiered Hunt bosses drops ONE signature material. The spec
     is blunt about why they cannot ship alone: "a boss material with no use is
     worse than no drop at all, because it teaches the player that boss loot is
     meaningless." The live orphan set was recounted at 34 in b222 and routed
     into castle demand; adding six unrouted boss drops would reopen, in one
     commit, the exact problem that work closed.

     So all six land WITH a recipe, and the recipes are one coherent thing —
     the HUNT-FORGED kit, six pieces sitting one rung above Dawnsteel (the top
     of gear-tiers.js). It is the only gear in Hearthrise that solo play cannot
     EARN at any level — the clan's combat pillar is the only road to making
     one. (Designer ruling, clan-boss-events.md §3.4a: the pieces are NOT
     bind-on-pickup, so a soloist may still buy one on the market at a price a
     clan sets. That is a deliberate gold sink and a reason for clans to hunt;
     the positioning is "cannot earn", never "cannot obtain".)

     Note the deliberate hole: there is no Hunt-forged BOOTS. Six signature
     materials buy six pieces and the sixth went to the cape, which had two
     entries in the whole game (defB 1 and 5). Dawnsteel Boots are therefore
     best-in-slot forever — the Hunt crowns your smithing, it does not replace
     it. Do not "complete the set" without re-reading §3.4a.

     `hollow_sigil` is the sixth signature material and already exists (it is
     also a castle tier-bundle spoil, clan-seat.js SPOILS_ROUTES) — two sinks
     for one drop is health, not conflict, so it is left at its historical value
     and simply gains a recipe below.

     Material tiers 6-7 feed the castle contribution curve if the Designer ever
     catalogues them; they carry no `type`, so nothing equips them and nothing
     eats them (foodClassOf → null).                                       */
  slagheart_core: {n:'Slagheart Core',  icon:'🔥', v:3200, tier:6},
  abyssal_pearl:  {n:'Abyssal Pearl',   icon:'🫧', v:3400, tier:6},
  choirbone:      {n:'Choirbone',       icon:'🦴', v:3800, tier:6},
  warden_seal:    {n:"Warden's Seal",   icon:'🔱', v:4400, tier:7},
  wyrm_gilding:   {n:'Wyrm Gilding',    icon:'✨', v:5200, tier:7},

  /* The cape ladder's tier-8 rung (a cloak's rule is its Steady armor; tests/hunt-core/steady-cut.mjs a-cape-steps-like-armor). */
  wyrmgilt_mantle:       {n:'Wyrmgilt Mantle',     icon:'🦸', v:90000,  type:'armor', slot:'cape',   steadyPm: 50, rarity:'unique', tier:8, reqSkill:'level', reqLv:88},

  /* The five other tier-8 "Hunt-forged" pieces and the five dungeon boss weapons were CUT (the designer, lane/named-pieces 2026-11-23,
     docs/design/redesign/28-named-pieces.md (d)): their sources are gone and each was its tier's piece plus a stat bump. The dungeon
     trophies and materials below stay where their own fates say (catalogue-coherence.js). */
  // goblin_warcamp — Grimtusk, the Broken-Tusk Warlord (Lv 35)
  warboss_standard: {n:'Warboss Standard', icon:'🚩', v:1200,  type:'trophy', tag:'cosmetic', rarity:'epic'},

  // haunted_archive — The Pale Archivist (Lv 45)
  lexarch_seal:     {n:'Archivist Seal',   icon:'🔖', v:2200,  type:'trophy', tag:'cosmetic', rarity:'epic'},

  // voidbringer — The Riftmaw (Lv 80)
  voidwoven_sigil:  {n:'Voidwoven Sigil',  icon:'🕸️', v:5000,  type:'trophy', tag:'cosmetic', rarity:'legendary'},
  riftmaw_husk:     {n:'Riftmaw Husk',     icon:'🐚', v:4200,  tag:'crafting-mat', rarity:'epic'},


  // ancient_wyrm — Elderscale, the Great Wyrm (Lv 95 capstone)
  elderscale_heart: {n:'Elderscale Heart', icon:'💠', v:9000,  tag:'crafting-mat', rarity:'legendary'},


  /* ── THE FOUR HEARTHFINDS (Feature Slate §2; Designer ruling 2026-09-08) ──
     The set is named "The Four Hearthfinds" (HEARTHFIND_SET_NAME in
     src/data/hearthfind.js). The rarest things in the game: authored as an
     EXPECTED-HOURS target (100–400 h at the source's own action rate) and
     turned into per-roll odds by tools/gen-hearthfind.mjs. Rolled by the ONE
     engine and granted ONLY by hr_apply's `hearthfind` arm.

     `hearthfind:true` is the SERVER-SIDE ALLOWLIST KEY. tools/gen-hearthfind.mjs
     mirrors exactly these ids into hr_hearthfind_items, and hr_apply refuses a
     `hearthfind` delta naming anything else (`bad_hearthfind`). It ALSO refuses
     these ids inside the ordinary `items` delta, so there is exactly ONE door
     through which a trophy can be minted and it is the one that journals.

     bop:true and v:0, both load-bearing rather than flavour:
       · bop  — never reaches the player market, so the rarest event in the game
                cannot become a gold bridge.
       · v:0  — never reaches the vendor, so a find mints ZERO gold. Together
                they are what makes tests/hearthfind-mint-guard.mjs a proof:
                a hearthfind pays one untradeable, unsellable trophy and nothing
                else — never gold, gems or hearth_token.
     Which sources pay which trophy is src/data/hearthfind.js. */
  emberheart:        {n:'Emberheart',         icon:'❤️‍🔥', v:0, bop:true, rarity:'mythic', tag:'trophy', type:'trophy', hearthfind:true},
  worldroot_seed:    {n:'Worldroot Seed',     icon:'🌰',   v:0, bop:true, rarity:'mythic', tag:'trophy', type:'trophy', hearthfind:true},
  deepvein_lodestar: {n:'Deepvein Lodestar',  icon:'💎',   v:0, bop:true, rarity:'mythic', tag:'trophy', type:'trophy', hearthfind:true},
  tidecallers_pearl: {n:"Tidecaller's Pearl", icon:'🫧',   v:0, bop:true, rarity:'mythic', tag:'trophy', type:'trophy', hearthfind:true},
};

/* GROUND PACKS (src/data/grounds): each pack's NEW items join the table, a copy each. An id already taken is refused: a pack adds. */
for (const [id, row] of Object.entries(foldRows('item', {}, GROUND_PACKS, (p) => p.items))) {
  if (Object.prototype.hasOwnProperty.call(ITEMS, id)) throw new Error('ground pack: item ' + id + ' is already taken; a pack only adds');
  ITEMS[id] = { ...row };
}

/* THE MADE IMBUEMENTS (lane/k1-job-slice, backend-architect, 2026-11-26; src/data/trades.js IMBUE_JOBS, 21 section 3.2): one good an
   imbuement, `imbue_<id>`, made by Artificing from its part and its band's Remains, spent by hr_imbue_apply onto the worn piece. Derived,
   never typed: its name is the row's, its book value the book value of the set it is made from, raw like its inputs, so selling it to the
   vendor never pays more than selling the set (the job fee is burned on top). After the packs: a part is a pack's item.
   A RETIRED one (src/data/imbue-rules.js) stays an item at the value it had, for the ones players hold: no job makes it. */
for (const j of IMBUE_JOBS) {
  if (Object.prototype.hasOwnProperty.call(ITEMS, j.face)) throw new Error('made imbuement ' + j.face + ' is already an item');
  const set = [...Object.entries(j.inputs), [streamFaceOf('remains', j.band), IMBUE.remains]];
  /* a whole-catalogue generator may read a view with some ground packs left out (tools/pack/whole.mjs): no part there, no item there. In the
     game itself every pack is in, and validateImbues refuses a part on no open ground (tests/imbue.mjs IM-3) */
  if (set.some(([id]) => !ITEMS[id])) continue;
  ITEMS[j.face] = { n: IMBUE_RULES[j.imbue].name, icon: '🔮', v: set.reduce((a, [id, n]) => a + n * (ITEMS[id].v || 0), 0), raw: true, tag: 'imbue' };
}
const RETIRED_IMBUE_VALUE = Object.freeze({ fire_edge: 1120, brute_edge: 1080, small_brute_edge: 134, swarm_edge: 104, fire_ward: 504, brute_ward: 114, life_leech: 524, small_life_leech: 154,
  mana_leech: 604, small_mana_leech: 224 });
for (const [id, v] of Object.entries(RETIRED_IMBUE_VALUE)) ITEMS[imbueItemOf(id)] = { n: IMBUE_RULES[id].name, icon: '🔮', v, raw: true, tag: 'imbue' };

/* b215: backfill tier + rarity onto the hand-authored pieces that sit on the
   generated ladder (bronze_sword, iron_warhammer, shortbow, oak_staff …).
   Those entries predate the tier system and override their generated twin
   wholesale, so without this they'd be the only rungs with no rarity border —
   a visibly inconsistent ladder. Their stats and values are left untouched.

   ⚠ b542 — reqSkill/reqLv ARE PART OF THE SAME BACKFILL, and leaving them out
   for 27 builds was a real hole rather than an omission of polish. The generated
   twin carries the tier's gate (gear-tiers.js: every piece → the hero's Level at
   mat.level, LEVEL_REQ since 2026-10-24), the hand-authored override does not, and the two
   readers disagree about what that means:
     · the CLIENT (legacy.js `gearWieldReq`) falls back to `_TIER_WIELD_LV[tier]`
       when `reqLv` is absent, so it gated these 17 anyway — invisibly, from a
       second copy of the ladder;
     · the SERVER (hr_items.req_lv, mirrored by tools/gen-catalogues.mjs) reads
       ONLY this field, so hr_apply §EQUIPMENT saw NULL and refused nothing.
   A client-only gate is not a gate (§1: nothing is authored by the client), and
   `_TIER_WIELD_LV` has no index 8 — so the six hand-authored tier-8 rows below
   (regent_helm … wyrmgilt_mantle, all tradeable) were ungated on BOTH sides and
   a level-1 buyer could wear a 120-def platebody straight off the market.
   Copying the twin's two fields fixes the 17 that HAVE a twin; the other 14 are
   hand-authored at their own rung beside their stats, since a jewelry or cape id
   the ladder never generated has no twin to copy from. Game-designer ruling
   2026-09-12: tier 1/2/3/4/5/6/7/8 → 1/15/30/45/60/75/88/88 (tier 8 shares 88
   rather than opening a new rung — two shipped tier-8 rows already sit at 82/88
   and raising it would nerf a live wearer); the requirement names the hero's
   Level (LEVEL_REQ, Tyler 2026-10-24). `== null` only: a hand-authored gate always wins. */
Object.keys(GEAR_ITEMS).forEach((id) => {
  const generated = GEAR_ITEMS[id];
  const live = ITEMS[id];
  if (!live || live === generated) return;
  /* EVERY field of the generated rung the hand-authored row leaves unset (2026-10-21);
     the row's own values always win. A field-by-field list forgot armourClass (vitals.js
     reads it: iron plate gave LESS max HP than bronze) and the style fields (plate's
     rangeAtkB/magicAtkB penalty, leather's rangeAtkB/critB). tests/catalogue-coherence.mjs
     C8 holds every rung to its line. */
  for (const k of Object.keys(generated)) {
    if (live[k] == null && generated[k] != null) live[k] = generated[k];
  }
});

/* THE BANDED STEP (src/data/banded-weapons.js, banded-armor.js) between Iron and Steel, each its Iron piece's shape. New ids only. */
for (const [id, row] of Object.entries({ ...bandedRowsOf(ITEMS), ...bandedArmorRowsOf(ITEMS) })) {
  if (Object.prototype.hasOwnProperty.call(ITEMS, id)) throw new Error('banded piece ' + id + ' is already an item');
  ITEMS[id] = row;
}
/* THE LEVEL 15 STEP (src/data/journeyman-pieces.js): the Shop's rings and earrings with a perk each. New ids only. */
for (const [id, row] of Object.entries(JOURNEYMAN_ITEMS)) {
  if (Object.prototype.hasOwnProperty.call(ITEMS, id)) throw new Error('journeyman piece ' + id + ' is already an item');
  ITEMS[id] = { ...row };
}
/* THE LEVEL 30 STEP (src/data/master-pieces.js): the same five slots and perks, a tier up. New ids only. */
for (const [id, row] of Object.entries(MASTER_ITEMS)) {
  if (Object.prototype.hasOwnProperty.call(ITEMS, id)) throw new Error('master piece ' + id + ' is already an item');
  ITEMS[id] = { ...row };
}

/* EVERY PIECE'S STATS ARE DERIVED (lane/gear-catalogue-steps, 2026-11-22; src/data/gear-profiles.js, src/core/gear-stats.js): the rows
   above and the ground packs' carry no base stat by hand and no offset (28-named-pieces.md); tools/gen-gear.mjs writes
   each one's stats and they land here (the item modules spread above already carry theirs). The copies below take them from their base. */
/* THE CUTS (src/data/gear-cuts.js, 30-gear-cuts.md): every plain ladder armor piece and weapon in its two other shapes, each its base's row
   with the cut; item Level and wear its base's (`statsAs`, ITEM_LEVELS), stats its base's moved by the cut (gear-cuts.js cutStatsOf: no table of
   cut rows ships). New ids only. */
for (const [id, row] of Object.entries(cutRowsOf(ITEMS, GEAR_STAT_FIELDS))) {
  if (Object.prototype.hasOwnProperty.call(ITEMS, id)) throw new Error('cut ' + id + ' is already an item');
  ITEMS[id] = row;
}
for (const [id, row] of Object.entries(withGearStats(ITEMS))) ITEMS[id] = row;

/* THE TOWER WEAPONS (src/data/chests.js towerWeaponItems, src/data/tower-weapons.js; Tyler 2026-11-14): each the standard weapon of its
   key's rank as the ladder stands NOW (after the backfill above: a hand-authored rung's own numbers), its own name and its +skill. New
   ids only, the Hearth Chest's. */
for (const [id, row] of Object.entries(towerWeaponItems(ITEMS))) {
  if (Object.prototype.hasOwnProperty.call(ITEMS, id)) throw new Error('tower weapon ' + id + ' is already an item');
  ITEMS[id] = row;
}

/* THE CATACOMB ARMOR (src/data/catacomb-armor.js catacombArmorItems; Tyler 2026-11-16, the descent): each the standard helmet or boots of its
   slot, weight and key tier as the ladder stands NOW, its own name and its one attribute. The pieces that ship (CATACOMB_ARMOR_SHIPPED: Bronze,
   Silver, Gold and Platinum). New ids only, the Hearth Chest's Catacomb keys'. */
for (const [id, row] of Object.entries(catacombArmorItems(ITEMS, CATACOMB_ARMOR_SHIPPED))) {
  if (Object.prototype.hasOwnProperty.call(ITEMS, id)) throw new Error('catacomb armor ' + id + ' is already an item');
  ITEMS[id] = row;
}

/* THE WORLD BOSS'S REWARDS (src/data/world-boss.js worldBossItems): Mossback's Claw and his cloaks, each its rung's plain cloak plus one attribute.
   New ids only; the one door that pays them is hr_world_boss_claim (1562-world-boss.sql), behind its switch. */
for (const [id, row] of Object.entries(worldBossItems(ITEMS))) {
  if (Object.prototype.hasOwnProperty.call(ITEMS, id)) throw new Error('world boss reward ' + id + ' is already an item');
  ITEMS[id] = row;
}

/* THE ITEM LEVEL OF A SCALE GROUND'S DROP (src/data/danger.js scaleItemLevels; lane/r10-more-grounds, 12-targets.md 3.3 and 8): every piece a
   Danger-scale ground drops carries that ground's base item Level as `iL`, the one number the power step reads there. Off the scale nothing
   reads it. The ladder's rows and a ground's own pieces only; a piece no scale ground drops keeps none (its reqLv stands in). */
/* (exported: tools/gen-gear.mjs reads a piece's item Level from here or its reqLv, never from the iL the table wrote back) */
export const SCALE_ITEM_LEVELS = Object.freeze(scaleItemLevels(
  Object.fromEntries(Object.keys({ ...GEAR_ITEMS, ...SLOT_ITEMS, ...SHIELD_ITEMS }).map((id) => [id, ITEMS[id]])), ITEMS));
for (const [id, iL] of Object.entries(SCALE_ITEM_LEVELS)) ITEMS[id] = { ...ITEMS[id], iL };

/* THE ITEM LEVEL OF A LADDER PIECE (src/data/gear-tiers.js MATERIAL_TIERS, one material a tier: the designer's 12-targets 8.3, lane/gear-phase-b):
   every piece of a tier carries its `step` and its item Level is tierLevel(step) wherever it drops, worn from it less wearAhead. A scale
   ground that drops one stamps its own base (above) and the two agree; two numbers for one piece throw (one base, one number), with one
   exception that keeps the stamp, worn from it less wearAhead: a ground whose rows still drop another tier's pieces until they are
   re-pointed (12-targets 8.3 c, the grounds' lane; tests/gear-stats.mjs GSF-9 names each one and reds it the day it agrees). A named
   Catacomb piece carries its twin's step (the metal it is cut from: its Temper kit is that band's, src/core/temper-steps.js temperKitAt) and
   that step's item Level: no wing drops it (12-targets 8.6.1). ITEM_LEVELS is every item Level a row is given here: tools/gen-gear.mjs sizes each piece
   at it, never at the iL its own table wrote back. */
const STAMPED_ELSEWHERE = new Set(Object.values(DANGER_GROUNDS).filter((g) => Number.isInteger(g.ladderTier) && MATERIAL_TIERS[g.ladderTier - 1]
  && MATERIAL_TIERS[g.ladderTier - 1].iL !== g.gearLevel).map((g) => g.ladderTier));
export const ITEM_LEVELS = (() => {
  const out = { ...SCALE_ITEM_LEVELS, ...Object.fromEntries(BANDED_PIECES.map((id) => [id, BANDED.iL])),
    ...Object.fromEntries(JOURNEYMAN_PIECES.map((id) => [id, JOURNEYMAN.iL])), ...Object.fromEntries(MASTER_PIECES.map((id) => [id, MASTER.iL])) };
  for (const [id, it] of Object.entries(ITEMS)) {
    if (!it || !Number.isInteger(it.step)) continue;
    const iL = tierLevel(it.step), stamp = out[id];
    if (stamp !== undefined && stamp !== iL) {
      if (!STAMPED_ELSEWHERE.has(it.tier)) throw new Error('items.js: ' + id + ' is step ' + it.step + ' (item Level ' + iL + ') and a scale ground drops it at ' + stamp);
      ITEMS[id] = { ...it, iL: stamp, reqLv: Math.max(1, stamp - GEAR_STEPS.wearAhead) };
      continue;
    }
    out[id] = iL;
    ITEMS[id] = { ...it, iL };
  }
  /* A TWIN (`statsAs`: a named piece that is another row's piece to the number, 12-targets 8.3 "every named twin stamped to a tier") is worn
     as its base is: its step, its item Level and its wear, whatever stamp the base carries. A twin that states no tier or book value is its
     base's there too (28-named-pieces.md 2.7: a named piece is its tier's piece plus its rule, so its tier and book are never typed twice) */
  for (const [id, it] of Object.entries(ITEMS)) {
    const b = it && typeof it.statsAs === 'string' ? ITEMS[it.statsAs] : null;
    if (!b) continue;
    ITEMS[id] = { ...it, reqLv: b.reqLv, ...(Number.isInteger(b.step) ? { step: b.step } : {}), ...(Number.isInteger(b.iL) ? { iL: b.iL + (it.levelsUp || 0) } : {}),
      ...(it.tier === undefined && b.tier !== undefined ? { tier: b.tier } : {}), ...(it.v === undefined && b.v !== undefined ? { v: b.v } : {}) };
    /* a Fine piece (src/data/gear-cuts.js) stands `levelsUp` item Levels over its base at the base's wear */
    if (Number.isInteger(b.iL)) out[id] = b.iL + (it.levelsUp || 0);
  }
  return Object.freeze(out);
})();

/* ══════════════════════════════════════════════════════════════════════
   b220 — foodClassOf(item): the single answer to "what is this food FOR?"

   Pure, DOM-free, no globals. Two consumers depend on it:
     • the Cooking screen's Provisions / Feasts & Draughts sub-tabs,
     • auto-eat, which may consume ONLY 'healing' (design law: auto-eat
       heals, it never spends a timed buff).

   Derivation, in order:
     1. an explicit `foodClass` on the item wins (all 27 cooked foods carry
        one — see the cooking block above),
     2. anything else that heals is implicitly 'healing'. That covers the raw
        ingredients a player eats straight out of the bag (Raw Shrimp, Potato,
        Goldenroot…). They never appear on the cooking screen, so hand-tagging
        them would be authoring with no reader — but auto-eat must still be
        allowed to eat them, and an early player often has nothing else.
     3. everything else is not food at all → null.

   The rule that matters is therefore "auto-eat never touches a 'buff' item",
   expressed positively so a new buff food is safe the moment it is authored.
   ══════════════════════════════════════════════════════════════════════ */
export function foodClassOf(item) {
  if (!item || typeof item !== 'object') return null;
  if (item.foodClass === 'healing' || item.foodClass === 'buff') return item.foodClass;
  return item.heals ? 'healing' : null;
}

/* Convenience for the engine: is this item legal for auto-eat? */
export function isAutoEatable(item) {
  return foodClassOf(item) === 'healing';
}

/* ══════════════════════════════════════════════════════════════════════
   b226 — `raw: true`: which items are UNPROCESSED MATERIAL.
   (docs/design/pacing-overhaul.md §6.1.)

   The NPC vendor pays VENDOR_RAW_RATE (0.20) × v for these and full v for
   everything else. `v` itself is untouched — it stays the book value that
   market listings, recipe costing, chest payouts and the collection log all
   read. Only what the vendor BIDS changes, and only for raws.

   Why it matters: gathering throughput is roughly flat (~300 items/h at
   every tier) while `v` climbs 2.77× per material tier, so a maxed miner
   selling Dawnstone out-earned the King renown reward — 300,000 gold, the
   eleventh of twelve ranks — every 32 minutes, while asleep. This puts the
   three systems back in their correct economic roles: gathering is the
   MATERIAL faucet (its "artisan skills are the GOLD path" is superseded: BULK_GOODS below), and the player
   market becomes the best price for raws, because another player will pay
   more than 20% for something they actually need.

   DERIVED, NOT HAND-TAGGED, for everything a gathering job produces: the face of every gather-stage kind at every band (src/data/trades.js
   KINDS and KIT_FACES: Mine, Chop, Catch, Pull, Mine Rune Essence) and the `prod` of every crop IS the definition of "unprocessed". A
   future band's raw good cannot be added without being raw, which is exactly the class of omission that makes an economy fix rot.
   Monster/boss materials are listed explicitly below because nothing structural marks them.
   ══════════════════════════════════════════════════════════════════════ */
const RAW_GATHERED = [
  ...Object.keys(KINDS).filter((k) => KINDS[k].stage === 'gather').flatMap((k) => Object.values(KIT_FACES[k] || {})).filter(Boolean),
  ...Object.values(CROPS).map((c) => c.prod),
];

/* Unprocessed monster/boss drops — hide, bone, ore-in-the-rough, essence.
   NOT listed (and so NOT raw): anything a player crafted, cooked or smithed,
   every gear piece, seeds (a bought input, not a gathered output), gems and
   trophy curios that are authored payouts rather than throughput. */
const RAW_DROPS = [
  'bones', 'big_bones', 'dragon_bones', 'slime_gel', 'goblin_ear', 'bat_wing',
  'wolf_pelt', 'troll_hide', 'vamp_dust', 'demon_shard', 'dragon_scale',
  'lich_soul', 'magic_essence', 'rune_frag', 'rat_tail', 'small_fang',
  'bone_chips', 'venom_sac', 'silk_thread', 'grave_dust', 'plague_ichor',
  'bear_pelt', 'bear_claw', 'dire_fang', 'shadow_pelt', 'razor_claw',
  'shadow_thread', 'void_chitin', 'death_steel', 'brute_plate',
  'raw_rat_meat', 'raw_wolf_meat', 'raw_bear_meat',
  /* the gems monsters carry for the jeweler (src/data/jewelry.js) */
  'road_carnelian', 'seam_jasper',
];

/* BULK GOODS (designer 2026-11-01, lane/c-craft-economy; the measured table is on the priority board). A shop buys a
   refined stack the way it buys a gathered one, at the raw rate. Measured on the real settle and sale at v0.2.79: a
   Copper Bar paid 35 g from 2 g of ore at Smithing 1 and an Iron Bar 90 g from 5 g, so a hero who did both halves made
   14,600 to 27,000 g/h against 2,000 to 4,000 g/h hunting at the same hours, and every forged piece sold below its own
   metal. The book value stays what it means elsewhere (market ceiling, the bench's SG-4 rule, the tool's shop price);
   only what the shop bids moves. The player market is the better price for all of these. Food and ammo are not here:
   a raw flag would take them off the supply lists (supplies.js supplyKindOf), so their `v` is the bid itself.
   THE RULE, PROVISIONAL until an economy sim says otherwise: per hero-hour, sold raw about half of the hunting at the same
   hours played, gather plus refine about two thirds, the whole chain to a finished piece about four fifths, and never above
   hunting, because a resting hero skills for free (tests/craft-wages.mjs). */
const BULK_GOODS = [
  'bronze_bar', 'iron_bar', 'gold_bar', 'steel_bar', 'mithril_bar', 'rune_bar', 'ember_bar', 'dawn_bar',
  'normal_plank', 'oak_plank', 'willow_plank', 'maple_plank', 'yew_plank', 'runewood_plank', 'duskwood_plank',
  'rune_blank', 'keystone', 'temper_salts', 'fine_temper_salts', 'mithril_temper_salts', 'rune_temper_salts', 'ember_temper_salts',
  'dawn_temper_salts', 'iron_arrowheads', 'steel_arrowheads', 'mithril_arrowheads', 'rune_ore', 'rune_arrowheads', 'ember_arrowheads',
  'dawn_arrowheads', 'cobalt_ore', 'cobalt_bar', 'cobalt_temper_salts', 'wolfram_ore', 'wolfram_bar', 'wolfram_temper_salts',
  'tool_haft', 'pickaxe', 'woodcutters_axe', 'fishing_rod', 'hoe', 'kitchen_knife', 'smithing_hammer', 'handsaw', 'stone_chisel', 'graver',
  'buckled_grip', 'copper_gauge', 'marking_brush',
];

export const RAW_MATERIAL_IDS = [...new Set([...RAW_GATHERED, ...RAW_DROPS, ...BULK_GOODS])];
for (const id of RAW_MATERIAL_IDS) { if (ITEMS[id]) ITEMS[id].raw = true; }
