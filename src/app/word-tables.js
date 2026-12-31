// src/app/word-tables.js — EVERY TABLE THAT HOLDS A WORD A PLAYER READS (generated: node tests/lang-pack.mjs --write).
// Only a page in another language loads it (src/app/in-language.js): src/data/lang.js wordsInPlace puts their words in it.
import { BUFFS_DEF as core_buffs_BUFFS_DEF } from '../core/buffs.js';
import { ABILITIES as data_abilities_ABILITIES, RETIRED_MOVES as data_abilities_RETIRED_MOVES } from '../data/abilities.js';
import { ALERT_INDEX as data_alerts_ALERT_INDEX } from '../data/alerts.js';
import { AURAS as data_auras_AURAS } from '../data/auras.js';
import { BANDED_ARMOR_DESC as data_banded_armor_BANDED_ARMOR_DESC } from '../data/banded-armor.js';
import { BANDED_DESC as data_banded_weapons_BANDED_DESC } from '../data/banded-weapons.js';
import { DOORS_TEXT as data_beta_doors_DOORS_TEXT } from '../data/beta-doors.js';
import { BOSS_CALLS as data_boss_calls_BOSS_CALLS, BOSS_CALL_WORDS as data_boss_calls_BOSS_CALL_WORDS, CALL_ITEMS as data_boss_calls_CALL_ITEMS, CALL_ITEM_DESC as data_boss_calls_CALL_ITEM_DESC } from '../data/boss-calls.js';
import { BOSS_HALLS as data_boss_halls_BOSS_HALLS, BOSS_HALL_WORDS as data_boss_halls_BOSS_HALL_WORDS } from '../data/boss-halls.js';
import { CATACOMB_ARMOR as data_catacomb_armor_CATACOMB_ARMOR, CATACOMB_ATTRS as data_catacomb_armor_CATACOMB_ATTRS, WING_LEAN as data_catacomb_armor_WING_LEAN } from '../data/catacomb-armor.js';
import { CATACOMB_WING_HUNTS as data_catacomb_wings_CATACOMB_WING_HUNTS } from '../data/catacomb-wings.js';
import { ITEMS as data_catalogue_coherence_ITEMS, MONSTERS as data_catalogue_coherence_MONSTERS, SHOP_OFFERS as data_catalogue_coherence_SHOP_OFFERS, SKILLS_DEF as data_catalogue_coherence_SKILLS_DEF } from '../data/catalogue-coherence.js';
import { CHAMPION_DESC as data_champions_CHAMPION_DESC, CHAMPION_ITEMS as data_champions_CHAMPION_ITEMS } from '../data/champions.js';
import { CHAT_TABS as data_chat_channels_CHAT_TABS, COMMAND_WORDS as data_chat_channels_COMMAND_WORDS, CRIER as data_chat_channels_CRIER } from '../data/chat-channels.js';
import { CATACOMB_KEYS as data_chests_CATACOMB_KEYS, CHESTS as data_chests_CHESTS, CHEST_ITEM_DESC as data_chests_CHEST_ITEM_DESC, CHEST_ITEM_ROWS as data_chests_CHEST_ITEM_ROWS, CHEST_KEYS as data_chests_CHEST_KEYS, CHEST_OUTFITS as data_chests_CHEST_OUTFITS, KEY_FAMILIES as data_chests_KEY_FAMILIES } from '../data/chests.js';
import { CLAN_BOSS_HUNTS as data_clan_boss_CLAN_BOSS_HUNTS, CLAN_BOSS_MONSTERS as data_clan_boss_CLAN_BOSS_MONSTERS } from '../data/clan-boss.js';
import { FLOAT_TYPES as data_combat_text_FLOAT_TYPES, LOG_TYPES as data_combat_text_LOG_TYPES } from '../data/combat-text.js';
import { COMPANIONS as data_companions_COMPANIONS } from '../data/companions.js';
import { ACTION_TYPES as data_condition_metrics_ACTION_TYPES, ATTACK_KINDS as data_condition_metrics_ATTACK_KINDS, METRICS as data_condition_metrics_METRICS, OPERATORS as data_condition_metrics_OPERATORS } from '../data/condition-metrics.js';
import { TRAITS as data_danger_TRAITS } from '../data/danger.js';
import { DRINK_DESC as data_drinks_DRINK_DESC, DRINK_ITEMS as data_drinks_DRINK_ITEMS } from '../data/drinks.js';
import { FIST_ELEMENTS as data_fists_FIST_ELEMENTS, FIST_ITEMS as data_fists_FIST_ITEMS } from '../data/fists.js';
import { FOE_ATTACKS as data_foe_attacks_FOE_ATTACKS, FOE_ATTACK_SPELLS as data_foe_attacks_FOE_ATTACK_SPELLS } from '../data/foe-attacks.js';
import { FX_ALPHA as data_fx_alpha_FX_ALPHA } from '../data/fx-alpha.js';
import { FX_SETS as data_fx_sets_FX_SETS } from '../data/fx-sets.js';
import { CROPS as data_gathering_CROPS, EQUIP_SLOT_META as data_gathering_EQUIP_SLOT_META } from '../data/gathering.js';
import { CUT_WORDS as data_gear_cuts_CUT_WORDS } from '../data/gear-cuts.js';
import { TRAITS as data_gear_steps_TRAITS } from '../data/gear-steps.js';
import { ARMOUR_SLOTS as data_gear_tiers_ARMOUR_SLOTS, GEAR_ITEMS as data_gear_tiers_GEAR_ITEMS, MATERIAL_TIERS as data_gear_tiers_MATERIAL_TIERS, SPELLBOOKS as data_gear_tiers_SPELLBOOKS, WEAPON_FAMILIES as data_gear_tiers_WEAPON_FAMILIES } from '../data/gear-tiers.js';
import { GLOSSARY as data_glossary_GLOSSARY } from '../data/glossary.js';
import { SHOW_FLAMES as data_gold_sinks_SHOW_FLAMES } from '../data/gold-sinks.js';
import { CACHE_ITEMS as data_ground_caches_CACHE_ITEMS, CACHE_ITEM_DESC as data_ground_caches_CACHE_ITEM_DESC, GROUND_CACHES as data_ground_caches_GROUND_CACHES } from '../data/ground-caches.js';
import { default as data_grounds_ash_gardens_map_default } from '../data/grounds/ash_gardens/map.js';
import { default as data_grounds_ash_gardens_pack_default } from '../data/grounds/ash_gardens/pack.js';
import { default as data_grounds_bellstone_cut_map_default } from '../data/grounds/bellstone_cut/map.js';
import { default as data_grounds_bellstone_cut_pack_default } from '../data/grounds/bellstone_cut/pack.js';
import { default as data_grounds_carters_rest_map_default } from '../data/grounds/carters_rest/map.js';
import { default as data_grounds_carters_rest_pack_default } from '../data/grounds/carters_rest/pack.js';
import { default as data_grounds_charwood_map_default } from '../data/grounds/charwood/map.js';
import { default as data_grounds_charwood_pack_default } from '../data/grounds/charwood/pack.js';
import { default as data_grounds_cobalt_delvings_map_default } from '../data/grounds/cobalt_delvings/map.js';
import { default as data_grounds_cobalt_delvings_pack_default } from '../data/grounds/cobalt_delvings/pack.js';
import { default as data_grounds_gallowgate_map_default } from '../data/grounds/gallowgate/map.js';
import { default as data_grounds_gallowgate_pack_default } from '../data/grounds/gallowgate/pack.js';
import { default as data_grounds_greenfire_smelter_map_default } from '../data/grounds/greenfire_smelter/map.js';
import { default as data_grounds_greenfire_smelter_pack_default } from '../data/grounds/greenfire_smelter/pack.js';
import { default as data_grounds_hasks_ford_map_default } from '../data/grounds/hasks_ford/map.js';
import { default as data_grounds_hasks_ford_pack_default } from '../data/grounds/hasks_ford/pack.js';
import { default as data_grounds_hobbs_fell_map_default } from '../data/grounds/hobbs_fell/map.js';
import { default as data_grounds_hobbs_fell_pack_default } from '../data/grounds/hobbs_fell/pack.js';
import { GROUND_PACKS as data_grounds_index_GROUND_PACKS } from '../data/grounds/index.js';
import { default as data_grounds_krells_hold_map_default } from '../data/grounds/krells_hold/map.js';
import { default as data_grounds_krells_hold_pack_default } from '../data/grounds/krells_hold/pack.js';
import { default as data_grounds_lime_kilns_map_default } from '../data/grounds/lime_kilns/map.js';
import { default as data_grounds_lime_kilns_pack_default } from '../data/grounds/lime_kilns/pack.js';
import { PACK_MAPS as data_grounds_maps_PACK_MAPS } from '../data/grounds/maps.js';
import { default as data_grounds_muster_barrows_map_default } from '../data/grounds/muster_barrows/map.js';
import { default as data_grounds_muster_barrows_pack_default } from '../data/grounds/muster_barrows/pack.js';
import { default as data_grounds_ox_road_map_default } from '../data/grounds/ox_road/map.js';
import { default as data_grounds_ox_road_pack_default } from '../data/grounds/ox_road/pack.js';
import { default as data_grounds_pyre_field_map_default } from '../data/grounds/pyre_field/map.js';
import { default as data_grounds_pyre_field_pack_default } from '../data/grounds/pyre_field/pack.js';
import { default as data_grounds_quickthorn_maze_map_default } from '../data/grounds/quickthorn_maze/map.js';
import { default as data_grounds_quickthorn_maze_pack_default } from '../data/grounds/quickthorn_maze/pack.js';
import { default as data_grounds_sallow_moss_map_default } from '../data/grounds/sallow_moss/map.js';
import { default as data_grounds_sallow_moss_pack_default } from '../data/grounds/sallow_moss/pack.js';
import { default as data_grounds_the_icehouse_map_default } from '../data/grounds/the_icehouse/map.js';
import { default as data_grounds_the_icehouse_pack_default } from '../data/grounds/the_icehouse/pack.js';
import { default as data_grounds_the_saltings_map_default } from '../data/grounds/the_saltings/map.js';
import { default as data_grounds_the_saltings_pack_default } from '../data/grounds/the_saltings/pack.js';
import { default as data_grounds_the_slake_map_default } from '../data/grounds/the_slake/map.js';
import { default as data_grounds_the_slake_pack_default } from '../data/grounds/the_slake/pack.js';
import { default as data_grounds_the_tanyards_map_default } from '../data/grounds/the_tanyards/map.js';
import { default as data_grounds_the_tanyards_pack_default } from '../data/grounds/the_tanyards/pack.js';
import { default as data_grounds_unmarked_catacombs_map_default } from '../data/grounds/unmarked_catacombs/map.js';
import { default as data_grounds_unmarked_catacombs_pack_default } from '../data/grounds/unmarked_catacombs/pack.js';
import { default as data_grounds_wyvern_roost_map_default } from '../data/grounds/wyvern_roost/map.js';
import { default as data_grounds_wyvern_roost_pack_default } from '../data/grounds/wyvern_roost/pack.js';
import { HALL_WORKS as data_hall_works_HALL_WORKS, WEAPON_GLOW as data_hall_works_WEAPON_GLOW } from '../data/hall-works.js';
import { PART_TYPES as data_hearth_molds_PART_TYPES } from '../data/hearth-molds.js';
import { FLAMES as data_hearth_FLAMES } from '../data/hearth.js';
import { HEARTHFIND_SET_TITLE as data_hearthfind_HEARTHFIND_SET_TITLE, HEARTHFIND_TROPHIES as data_hearthfind_HEARTHFIND_TROPHIES } from '../data/hearthfind.js';
import { FIRE_WORDS as data_hearthrise_FIRE_WORDS } from '../data/hearthrise.js';
import { PROPERTY_TIERS as data_homestead_tiers_PROPERTY_TIERS, ROOM_RUNGS as data_homestead_tiers_ROOM_RUNGS, STORAGE_CHESTS as data_homestead_tiers_STORAGE_CHESTS } from '../data/homestead-tiers.js';
import { HONOR_BOARDS as data_honor_roll_HONOR_BOARDS } from '../data/honor-roll.js';
import { HELP_NOTES as data_how_to_play_HELP_NOTES, HOW_YOU_FIGHT as data_how_to_play_HOW_YOU_FIGHT, STARTER_PICKS as data_how_to_play_STARTER_PICKS } from '../data/how-to-play.js';
import { HUD_WIDGETS as data_hud_widgets_HUD_WIDGETS } from '../data/hud-widgets.js';
import { HOTKEYS as data_hunt_hud_HOTKEYS, USE_LINES as data_hunt_hud_USE_LINES, WEAPON_WORDS as data_hunt_hud_WEAPON_WORDS } from '../data/hunt-hud.js';
import { HUNT_ROLES as data_hunt_roles_HUNT_ROLES } from '../data/hunt-roles.js';
import { END_CARD_COPY as data_hunt_sessions_END_CARD_COPY, END_REASON_COPY as data_hunt_sessions_END_REASON_COPY, EVENT_COPY as data_hunt_sessions_EVENT_COPY, TIMELINE_COPY as data_hunt_sessions_TIMELINE_COPY } from '../data/hunt-sessions.js';
import { HUNT_TUTORIAL as data_hunt_tutorial_HUNT_TUTORIAL, ROLE_WORDS as data_hunt_tutorial_ROLE_WORDS } from '../data/hunt-tutorial.js';
import { CALLED_HUNTS as data_hunts_CALLED_HUNTS, HALL_HUNTS as data_hunts_HALL_HUNTS, HUNTS as data_hunts_HUNTS, HUNT_INDEX as data_hunts_HUNT_INDEX } from '../data/hunts.js';
import { IMBUE_RULES as data_imbue_rules_IMBUE_RULES } from '../data/imbue-rules.js';
import { IMBUE_DESC as data_imbuements_IMBUE_DESC, IMBUE_ITEMS as data_imbuements_IMBUE_ITEMS } from '../data/imbuements.js';
import { ITEM_DESC as data_item_descriptions_ITEM_DESC } from '../data/item-descriptions.js';
import { LIB2_DESC as data_item_lines_LIB2_DESC, SLOT_DESC as data_item_lines_SLOT_DESC } from '../data/item-lines.js';
import { ITEMS as data_items_ITEMS } from '../data/items.js';
import { JEWEL_PERKS as data_jewelry_JEWEL_PERKS } from '../data/jewelry.js';
import { IMBUE_JOBS as data_job_faces_IMBUE_JOBS } from '../data/job-faces.js';
import { JOB_WHYS as data_job_whys_JOB_WHYS } from '../data/job-whys.js';
import { JOURNEYMAN_DESC as data_journeyman_pieces_JOURNEYMAN_DESC, JOURNEYMAN_ITEMS as data_journeyman_pieces_JOURNEYMAN_ITEMS } from '../data/journeyman-pieces.js';
import { LIB2_ITEMS as data_library2_items_LIB2_ITEMS } from '../data/library2-items.js';
import { LIVE_EVENTS as data_live_events_LIVE_EVENTS, WORDS as data_live_events_WORDS } from '../data/live-events.js';
import { LOOT_GROUPS as data_loot_bands_LOOT_GROUPS } from '../data/loot-bands.js';
import { MASTER_DESC as data_master_pieces_MASTER_DESC, MASTER_ITEMS as data_master_pieces_MASTER_ITEMS } from '../data/master-pieces.js';
import { MONSTER_CLASSES as data_monster_classes_MONSTER_CLASSES } from '../data/monster-classes.js';
import { MONSTER_ROLES as data_monster_roles_MONSTER_ROLES } from '../data/monster-roles.js';
import { MONSTER_SPELLS as data_monster_spells_MONSTER_SPELLS } from '../data/monster-spells.js';
import { MONSTERS as data_monsters_MONSTERS } from '../data/monsters.js';
import { MOUNTS as data_mounts_MOUNTS } from '../data/mounts.js';
import { OUTFIT_ROWS as data_outfits_OUTFIT_ROWS, REGION_LABEL as data_outfits_REGION_LABEL, REGION_PIECE as data_outfits_REGION_PIECE } from '../data/outfits.js';
import { PARTY_NOTICE_WORDS as data_party_words_PARTY_NOTICE_WORDS } from '../data/party-words.js';
import { REPLAY as data_privacy_REPLAY } from '../data/privacy.js';
import { RECRUIT_FAMILY as data_recruits_RECRUIT_FAMILY, RECRUIT_GIVEN as data_recruits_RECRUIT_GIVEN } from '../data/recruits.js';
import { REFUSAL_FAMILIES as data_refusal_words_REFUSAL_FAMILIES, REFUSAL_VERB_WORDS as data_refusal_words_REFUSAL_VERB_WORDS, REFUSAL_WORDS as data_refusal_words_REFUSAL_WORDS } from '../data/refusal-words.js';
import { REPORT_REASONS as data_report_reasons_REPORT_REASONS } from '../data/report-reasons.js';
import { ROAD_SAYS as data_road_says_ROAD_SAYS } from '../data/road-says.js';
import { EXPERTISE as data_roads_EXPERTISE, FAVORED as data_roads_FAVORED, HEARTH as data_roads_HEARTH, ROADS as data_roads_ROADS } from '../data/roads.js';
import { HUNT_STANCES as data_rule_subjects_HUNT_STANCES, TARGET_MODES as data_rule_subjects_TARGET_MODES } from '../data/rule-subjects.js';
import { RUNE_FAMILIES as data_runes_RUNE_FAMILIES, RUNE_TIERS as data_runes_RUNE_TIERS } from '../data/runes.js';
import { CLAN_LINES as data_server_words_CLAN_LINES, HERO_LINES as data_server_words_HERO_LINES, NOTICE_NAMES as data_server_words_NOTICE_NAMES, PAST_LINES as data_server_words_PAST_LINES, TOWN_LINES as data_server_words_TOWN_LINES } from '../data/server-words.js';
import { ROWS as data_settings_iron_ROWS } from '../data/settings-iron.js';
import { SETTINGS as data_settings_SETTINGS, SETTING_CATEGORIES as data_settings_SETTING_CATEGORIES } from '../data/settings.js';
import { LAUNCHER_GROUPS as data_shell_windows_LAUNCHER_GROUPS, SHELL_WINDOWS as data_shell_windows_SHELL_WINDOWS } from '../data/shell-windows.js';
import { SHIELD_DESC as data_shields_SHIELD_DESC, SHIELD_ITEMS as data_shields_SHIELD_ITEMS } from '../data/shields.js';
import { SHOP_OFFERS as data_shops_SHOP_OFFERS, SUPPLY_PRICE_LIST as data_shops_SUPPLY_PRICE_LIST } from '../data/shops.js';
import { SIGNATURES as data_signatures_SIGNATURES } from '../data/signatures.js';
import { SKILL_GUIDE as data_skill_guide_SKILL_GUIDE, TRADE_ABOUT as data_skill_guide_TRADE_ABOUT } from '../data/skill-guide.js';
import { SKILLS_DEF as data_skills_SKILLS_DEF } from '../data/skills.js';
import { SLAYER_TITLES as data_slayer_titles_SLAYER_TITLES } from '../data/slayer-titles.js';
import { SLOT_ITEMS as data_slot_ladders_SLOT_ITEMS } from '../data/slot-ladders.js';
import { MENU_ENTRIES as data_social_menu_MENU_ENTRIES } from '../data/social-menu.js';
import { SOCIAL_SETTINGS as data_social_settings_SOCIAL_SETTINGS } from '../data/social-settings.js';
import { SPECIAL_SAMPLE as data_special_attributes_SPECIAL_SAMPLE } from '../data/special-attributes.js';
import { BLADE_ABILITIES as data_spirit_blades_BLADE_ABILITIES, BLADE_STATUSES as data_spirit_blades_BLADE_STATUSES } from '../data/spirit-blades.js';
import { STATUSES as data_statuses_STATUSES } from '../data/statuses.js';
import { STONECRAFT_ITEMS as data_stonecraft_STONECRAFT_ITEMS } from '../data/stonecraft.js';
import { STYLE_GEAR_DESC as data_style_gear_STYLE_GEAR_DESC } from '../data/style-gear.js';
import { BASIC_INDEX as data_supply_basics_BASIC_INDEX } from '../data/supply-basics.js';
import { TALLY_KEEPER as data_tally_tasks_TALLY_KEEPER, TALLY_TASKS as data_tally_tasks_TALLY_TASKS } from '../data/tally-tasks.js';
import { TEMPER_KIT_NEW as data_temper_TEMPER_KIT_NEW } from '../data/temper.js';
import { SHOW_EVERY_WINDOW as data_the_path_SHOW_EVERY_WINDOW, STACK_WINDOWS as data_the_path_STACK_WINDOWS, THE_PATH as data_the_path_THE_PATH } from '../data/the-path.js';
import { TIPS as data_tips_TIPS } from '../data/tips.js';
import { TITLES as data_titles_TITLES } from '../data/titles.js';
import { TOWER_WEAPONS as data_tower_weapons_TOWER_WEAPONS, TOWER_WEAPON_DESC as data_tower_weapons_TOWER_WEAPON_DESC } from '../data/tower-weapons.js';
import { CATACOMB_WINGS as data_tower_CATACOMB_WINGS, RUN_GROUNDS as data_tower_RUN_GROUNDS } from '../data/tower.js';
import { TOWN_CRIERS as data_town_criers_TOWN_CRIERS } from '../data/town-criers.js';
import { TOWN_WORKS as data_town_works_TOWN_WORKS } from '../data/town-works.js';
import { IMBUE_JOBS as data_trades_IMBUE_JOBS, KIT_BATCHES as data_trades_KIT_BATCHES, NEW_FACES as data_trades_NEW_FACES, TRADES as data_trades_TRADES, WORK_BENCHES as data_trades_WORK_BENCHES } from '../data/trades.js';
import { TRAINING_GEAR as data_training_TRAINING_GEAR, TRAINING_GEAR_DESC as data_training_TRAINING_GEAR_DESC, TRAINING_GEAR_ITEM_ROWS as data_training_TRAINING_GEAR_ITEM_ROWS } from '../data/training.js';
import { TRAITS as data_traits_TRAITS } from '../data/traits.js';
import { TRIAL_BOSSES as data_trials_TRIAL_BOSSES } from '../data/trials.js';
import { SPORK_ITEMS as data_tuning_spork_SPORK_ITEMS } from '../data/tuning-spork.js';
import { WAVE3_DESC as data_wave3_uniques_WAVE3_DESC, WAVE3_ITEMS as data_wave3_uniques_WAVE3_ITEMS } from '../data/wave3-uniques.js';
import { WORK_CATEGORIES as data_work_categories_WORK_CATEGORIES } from '../data/work-categories.js';
import { WORLD_BOSS_CLOAK_CUTS as data_world_boss_WORLD_BOSS_CLOAK_CUTS, WORLD_BOSS_HUNTS as data_world_boss_WORLD_BOSS_HUNTS, WORLD_BOSS_MONSTERS as data_world_boss_WORLD_BOSS_MONSTERS, WORLD_BOSS_SPELLS as data_world_boss_WORLD_BOSS_SPELLS, WORLD_BOSS_TROPHY as data_world_boss_WORLD_BOSS_TROPHY } from '../data/world-boss.js';
import { CHEST_FLAMES as data_world_hearth_moods_CHEST_FLAMES } from '../data/world/hearth-moods.js';
import { default as data_world_maps_arena_default } from '../data/world/maps/arena.js';
import { default as data_world_maps_arena_flags_default } from '../data/world/maps/arena_flags.js';
import { default as data_world_maps_arena_great_default } from '../data/world/maps/arena_great.js';
import { default as data_world_maps_burning_tower_default } from '../data/world/maps/burning_tower.js';
import { default as data_world_maps_coppercap_warrens_default } from '../data/world/maps/coppercap_warrens.js';
import { default as data_world_maps_home_cottage_default } from '../data/world/maps/home_cottage.js';
import { default as data_world_maps_home_farmstead_default } from '../data/world/maps/home_farmstead.js';
import { default as data_world_maps_home_homestead_default } from '../data/world/maps/home_homestead.js';
import { default as data_world_maps_home_keep_default } from '../data/world/maps/home_keep.js';
import { default as data_world_maps_home_manor_default } from '../data/world/maps/home_manor.js';
import { STAGED_MAPS as data_world_maps_index_STAGED_MAPS, WORLD_MAPS as data_world_maps_index_WORLD_MAPS } from '../data/world/maps/index.js';
import { default as data_world_maps_meadowbrook_thicket_default } from '../data/world/maps/meadowbrook_thicket.js';
import { default as data_world_maps_mill_cellar_default } from '../data/world/maps/mill_cellar.js';
import { default as data_world_maps_millrace_sewer_default } from '../data/world/maps/millrace_sewer.js';
import { default as data_world_maps_mosslight_glade_default } from '../data/world/maps/mosslight_glade.js';
import { default as data_world_maps_sandbox_hd64_default } from '../data/world/maps/sandbox_hd64.js';
import { TOWN_MAPS as data_world_maps_town_maps_TOWN_MAPS } from '../data/world/maps/town-maps.js';
import { default as data_world_maps_town_common_default } from '../data/world/maps/town_common.js';
import { default as data_world_maps_wickstead_default } from '../data/world/maps/wickstead.js';
import { MONSTER_NAMES as data_world_monster_names_MONSTER_NAMES } from '../data/world/monster-names.js';
import { IDLE_MOTION as data_world_motion_IDLE_MOTION } from '../data/world/motion.js';

export const WORD_TABLES = [
  core_buffs_BUFFS_DEF,
  data_abilities_ABILITIES, data_abilities_RETIRED_MOVES,
  data_alerts_ALERT_INDEX,
  data_auras_AURAS,
  data_banded_armor_BANDED_ARMOR_DESC,
  data_banded_weapons_BANDED_DESC,
  data_beta_doors_DOORS_TEXT,
  data_boss_calls_BOSS_CALLS, data_boss_calls_BOSS_CALL_WORDS, data_boss_calls_CALL_ITEMS, data_boss_calls_CALL_ITEM_DESC,
  data_boss_halls_BOSS_HALLS, data_boss_halls_BOSS_HALL_WORDS,
  data_catacomb_armor_CATACOMB_ARMOR, data_catacomb_armor_CATACOMB_ATTRS, data_catacomb_armor_WING_LEAN,
  data_catacomb_wings_CATACOMB_WING_HUNTS,
  data_catalogue_coherence_ITEMS, data_catalogue_coherence_MONSTERS, data_catalogue_coherence_SHOP_OFFERS, data_catalogue_coherence_SKILLS_DEF,
  data_champions_CHAMPION_DESC, data_champions_CHAMPION_ITEMS,
  data_chat_channels_CHAT_TABS, data_chat_channels_COMMAND_WORDS, data_chat_channels_CRIER,
  data_chests_CATACOMB_KEYS, data_chests_CHESTS, data_chests_CHEST_ITEM_DESC, data_chests_CHEST_ITEM_ROWS, data_chests_CHEST_KEYS, data_chests_CHEST_OUTFITS, data_chests_KEY_FAMILIES,
  data_clan_boss_CLAN_BOSS_HUNTS, data_clan_boss_CLAN_BOSS_MONSTERS,
  data_combat_text_FLOAT_TYPES, data_combat_text_LOG_TYPES,
  data_companions_COMPANIONS,
  data_condition_metrics_ACTION_TYPES, data_condition_metrics_ATTACK_KINDS, data_condition_metrics_METRICS, data_condition_metrics_OPERATORS,
  data_danger_TRAITS,
  data_drinks_DRINK_DESC, data_drinks_DRINK_ITEMS,
  data_fists_FIST_ELEMENTS, data_fists_FIST_ITEMS,
  data_foe_attacks_FOE_ATTACKS, data_foe_attacks_FOE_ATTACK_SPELLS,
  data_fx_alpha_FX_ALPHA,
  data_fx_sets_FX_SETS,
  data_gathering_CROPS, data_gathering_EQUIP_SLOT_META,
  data_gear_cuts_CUT_WORDS,
  data_gear_steps_TRAITS,
  data_gear_tiers_ARMOUR_SLOTS, data_gear_tiers_GEAR_ITEMS, data_gear_tiers_MATERIAL_TIERS, data_gear_tiers_SPELLBOOKS, data_gear_tiers_WEAPON_FAMILIES,
  data_glossary_GLOSSARY,
  data_gold_sinks_SHOW_FLAMES,
  data_ground_caches_CACHE_ITEMS, data_ground_caches_CACHE_ITEM_DESC, data_ground_caches_GROUND_CACHES,
  data_grounds_ash_gardens_map_default,
  data_grounds_ash_gardens_pack_default,
  data_grounds_bellstone_cut_map_default,
  data_grounds_bellstone_cut_pack_default,
  data_grounds_carters_rest_map_default,
  data_grounds_carters_rest_pack_default,
  data_grounds_charwood_map_default,
  data_grounds_charwood_pack_default,
  data_grounds_cobalt_delvings_map_default,
  data_grounds_cobalt_delvings_pack_default,
  data_grounds_gallowgate_map_default,
  data_grounds_gallowgate_pack_default,
  data_grounds_greenfire_smelter_map_default,
  data_grounds_greenfire_smelter_pack_default,
  data_grounds_hasks_ford_map_default,
  data_grounds_hasks_ford_pack_default,
  data_grounds_hobbs_fell_map_default,
  data_grounds_hobbs_fell_pack_default,
  data_grounds_index_GROUND_PACKS,
  data_grounds_krells_hold_map_default,
  data_grounds_krells_hold_pack_default,
  data_grounds_lime_kilns_map_default,
  data_grounds_lime_kilns_pack_default,
  data_grounds_maps_PACK_MAPS,
  data_grounds_muster_barrows_map_default,
  data_grounds_muster_barrows_pack_default,
  data_grounds_ox_road_map_default,
  data_grounds_ox_road_pack_default,
  data_grounds_pyre_field_map_default,
  data_grounds_pyre_field_pack_default,
  data_grounds_quickthorn_maze_map_default,
  data_grounds_quickthorn_maze_pack_default,
  data_grounds_sallow_moss_map_default,
  data_grounds_sallow_moss_pack_default,
  data_grounds_the_icehouse_map_default,
  data_grounds_the_icehouse_pack_default,
  data_grounds_the_saltings_map_default,
  data_grounds_the_saltings_pack_default,
  data_grounds_the_slake_map_default,
  data_grounds_the_slake_pack_default,
  data_grounds_the_tanyards_map_default,
  data_grounds_the_tanyards_pack_default,
  data_grounds_unmarked_catacombs_map_default,
  data_grounds_unmarked_catacombs_pack_default,
  data_grounds_wyvern_roost_map_default,
  data_grounds_wyvern_roost_pack_default,
  data_hall_works_HALL_WORKS, data_hall_works_WEAPON_GLOW,
  data_hearth_molds_PART_TYPES,
  data_hearth_FLAMES,
  data_hearthfind_HEARTHFIND_SET_TITLE, data_hearthfind_HEARTHFIND_TROPHIES,
  data_hearthrise_FIRE_WORDS,
  data_homestead_tiers_PROPERTY_TIERS, data_homestead_tiers_ROOM_RUNGS, data_homestead_tiers_STORAGE_CHESTS,
  data_honor_roll_HONOR_BOARDS,
  data_how_to_play_HELP_NOTES, data_how_to_play_HOW_YOU_FIGHT, data_how_to_play_STARTER_PICKS,
  data_hud_widgets_HUD_WIDGETS,
  data_hunt_hud_HOTKEYS, data_hunt_hud_USE_LINES, data_hunt_hud_WEAPON_WORDS,
  data_hunt_roles_HUNT_ROLES,
  data_hunt_sessions_END_CARD_COPY, data_hunt_sessions_END_REASON_COPY, data_hunt_sessions_EVENT_COPY, data_hunt_sessions_TIMELINE_COPY,
  data_hunt_tutorial_HUNT_TUTORIAL, data_hunt_tutorial_ROLE_WORDS,
  data_hunts_CALLED_HUNTS, data_hunts_HALL_HUNTS, data_hunts_HUNTS, data_hunts_HUNT_INDEX,
  data_imbue_rules_IMBUE_RULES,
  data_imbuements_IMBUE_DESC, data_imbuements_IMBUE_ITEMS,
  data_item_descriptions_ITEM_DESC,
  data_item_lines_LIB2_DESC, data_item_lines_SLOT_DESC,
  data_items_ITEMS,
  data_jewelry_JEWEL_PERKS,
  data_job_faces_IMBUE_JOBS,
  data_job_whys_JOB_WHYS,
  data_journeyman_pieces_JOURNEYMAN_DESC, data_journeyman_pieces_JOURNEYMAN_ITEMS,
  data_library2_items_LIB2_ITEMS,
  data_live_events_LIVE_EVENTS, data_live_events_WORDS,
  data_loot_bands_LOOT_GROUPS,
  data_master_pieces_MASTER_DESC, data_master_pieces_MASTER_ITEMS,
  data_monster_classes_MONSTER_CLASSES,
  data_monster_roles_MONSTER_ROLES,
  data_monster_spells_MONSTER_SPELLS,
  data_monsters_MONSTERS,
  data_mounts_MOUNTS,
  data_outfits_OUTFIT_ROWS, data_outfits_REGION_LABEL, data_outfits_REGION_PIECE,
  data_party_words_PARTY_NOTICE_WORDS,
  data_privacy_REPLAY,
  data_recruits_RECRUIT_FAMILY, data_recruits_RECRUIT_GIVEN,
  data_refusal_words_REFUSAL_FAMILIES, data_refusal_words_REFUSAL_VERB_WORDS, data_refusal_words_REFUSAL_WORDS,
  data_report_reasons_REPORT_REASONS,
  data_road_says_ROAD_SAYS,
  data_roads_EXPERTISE, data_roads_FAVORED, data_roads_HEARTH, data_roads_ROADS,
  data_rule_subjects_HUNT_STANCES, data_rule_subjects_TARGET_MODES,
  data_runes_RUNE_FAMILIES, data_runes_RUNE_TIERS,
  data_server_words_CLAN_LINES, data_server_words_HERO_LINES, data_server_words_NOTICE_NAMES, data_server_words_PAST_LINES, data_server_words_TOWN_LINES,
  data_settings_iron_ROWS,
  data_settings_SETTINGS, data_settings_SETTING_CATEGORIES,
  data_shell_windows_LAUNCHER_GROUPS, data_shell_windows_SHELL_WINDOWS,
  data_shields_SHIELD_DESC, data_shields_SHIELD_ITEMS,
  data_shops_SHOP_OFFERS, data_shops_SUPPLY_PRICE_LIST,
  data_signatures_SIGNATURES,
  data_skill_guide_SKILL_GUIDE, data_skill_guide_TRADE_ABOUT,
  data_skills_SKILLS_DEF,
  data_slayer_titles_SLAYER_TITLES,
  data_slot_ladders_SLOT_ITEMS,
  data_social_menu_MENU_ENTRIES,
  data_social_settings_SOCIAL_SETTINGS,
  data_special_attributes_SPECIAL_SAMPLE,
  data_spirit_blades_BLADE_ABILITIES, data_spirit_blades_BLADE_STATUSES,
  data_statuses_STATUSES,
  data_stonecraft_STONECRAFT_ITEMS,
  data_style_gear_STYLE_GEAR_DESC,
  data_supply_basics_BASIC_INDEX,
  data_tally_tasks_TALLY_KEEPER, data_tally_tasks_TALLY_TASKS,
  data_temper_TEMPER_KIT_NEW,
  data_the_path_SHOW_EVERY_WINDOW, data_the_path_STACK_WINDOWS, data_the_path_THE_PATH,
  data_tips_TIPS,
  data_titles_TITLES,
  data_tower_weapons_TOWER_WEAPONS, data_tower_weapons_TOWER_WEAPON_DESC,
  data_tower_CATACOMB_WINGS, data_tower_RUN_GROUNDS,
  data_town_criers_TOWN_CRIERS,
  data_town_works_TOWN_WORKS,
  data_trades_IMBUE_JOBS, data_trades_KIT_BATCHES, data_trades_NEW_FACES, data_trades_TRADES, data_trades_WORK_BENCHES,
  data_training_TRAINING_GEAR, data_training_TRAINING_GEAR_DESC, data_training_TRAINING_GEAR_ITEM_ROWS,
  data_traits_TRAITS,
  data_trials_TRIAL_BOSSES,
  data_tuning_spork_SPORK_ITEMS,
  data_wave3_uniques_WAVE3_DESC, data_wave3_uniques_WAVE3_ITEMS,
  data_work_categories_WORK_CATEGORIES,
  data_world_boss_WORLD_BOSS_CLOAK_CUTS, data_world_boss_WORLD_BOSS_HUNTS, data_world_boss_WORLD_BOSS_MONSTERS, data_world_boss_WORLD_BOSS_SPELLS, data_world_boss_WORLD_BOSS_TROPHY,
  data_world_hearth_moods_CHEST_FLAMES,
  data_world_maps_arena_default,
  data_world_maps_arena_flags_default,
  data_world_maps_arena_great_default,
  data_world_maps_burning_tower_default,
  data_world_maps_coppercap_warrens_default,
  data_world_maps_home_cottage_default,
  data_world_maps_home_farmstead_default,
  data_world_maps_home_homestead_default,
  data_world_maps_home_keep_default,
  data_world_maps_home_manor_default,
  data_world_maps_index_STAGED_MAPS, data_world_maps_index_WORLD_MAPS,
  data_world_maps_meadowbrook_thicket_default,
  data_world_maps_mill_cellar_default,
  data_world_maps_millrace_sewer_default,
  data_world_maps_mosslight_glade_default,
  data_world_maps_sandbox_hd64_default,
  data_world_maps_town_maps_TOWN_MAPS,
  data_world_maps_town_common_default,
  data_world_maps_wickstead_default,
  data_world_monster_names_MONSTER_NAMES,
  data_world_motion_IDLE_MOTION,
];
