// src/app/word-tables.js — EVERY MODULE WHOSE TABLES HOLD A WORD A PLAYER READS (generated: node tests/lang-pack.mjs --write).
// Only a page in another language loads it (src/app/in-language.js): src/data/lang.js wordsInPlace puts their words in it.
import * as core_buffs from '../core/buffs.js';
import * as core_talents from '../core/talents.js';
import * as data_abilities from '../data/abilities.js';
import * as data_alerts from '../data/alerts.js';
import * as data_auras from '../data/auras.js';
import * as data_beta_doors from '../data/beta-doors.js';
import * as data_boss_calls from '../data/boss-calls.js';
import * as data_boss_halls from '../data/boss-halls.js';
import * as data_catacomb_armor from '../data/catacomb-armor.js';
import * as data_catacomb_wings from '../data/catacomb-wings.js';
import * as data_catalogue_coherence from '../data/catalogue-coherence.js';
import * as data_champions from '../data/champions.js';
import * as data_chat_channels from '../data/chat-channels.js';
import * as data_chests from '../data/chests.js';
import * as data_combat_text from '../data/combat-text.js';
import * as data_companions from '../data/companions.js';
import * as data_condition_metrics from '../data/condition-metrics.js';
import * as data_danger from '../data/danger.js';
import * as data_drinks from '../data/drinks.js';
import * as data_fists from '../data/fists.js';
import * as data_fx_alpha from '../data/fx-alpha.js';
import * as data_gathering from '../data/gathering.js';
import * as data_gear_cuts from '../data/gear-cuts.js';
import * as data_gear_steps from '../data/gear-steps.js';
import * as data_gear_tiers from '../data/gear-tiers.js';
import * as data_glossary from '../data/glossary.js';
import * as data_gold_sinks from '../data/gold-sinks.js';
import * as data_grounds_ash_gardens_map from '../data/grounds/ash_gardens/map.js';
import * as data_grounds_ash_gardens_pack from '../data/grounds/ash_gardens/pack.js';
import * as data_grounds_bellstone_cut_map from '../data/grounds/bellstone_cut/map.js';
import * as data_grounds_bellstone_cut_pack from '../data/grounds/bellstone_cut/pack.js';
import * as data_grounds_carters_rest_map from '../data/grounds/carters_rest/map.js';
import * as data_grounds_carters_rest_pack from '../data/grounds/carters_rest/pack.js';
import * as data_grounds_charwood_map from '../data/grounds/charwood/map.js';
import * as data_grounds_charwood_pack from '../data/grounds/charwood/pack.js';
import * as data_grounds_cobalt_delvings_map from '../data/grounds/cobalt_delvings/map.js';
import * as data_grounds_cobalt_delvings_pack from '../data/grounds/cobalt_delvings/pack.js';
import * as data_grounds_gallowgate_map from '../data/grounds/gallowgate/map.js';
import * as data_grounds_gallowgate_pack from '../data/grounds/gallowgate/pack.js';
import * as data_grounds_hasks_ford_map from '../data/grounds/hasks_ford/map.js';
import * as data_grounds_hasks_ford_pack from '../data/grounds/hasks_ford/pack.js';
import * as data_grounds_hobbs_fell_map from '../data/grounds/hobbs_fell/map.js';
import * as data_grounds_hobbs_fell_pack from '../data/grounds/hobbs_fell/pack.js';
import * as data_grounds_index from '../data/grounds/index.js';
import * as data_grounds_krells_hold_map from '../data/grounds/krells_hold/map.js';
import * as data_grounds_krells_hold_pack from '../data/grounds/krells_hold/pack.js';
import * as data_grounds_lime_kilns_map from '../data/grounds/lime_kilns/map.js';
import * as data_grounds_lime_kilns_pack from '../data/grounds/lime_kilns/pack.js';
import * as data_grounds_maps from '../data/grounds/maps.js';
import * as data_grounds_muster_barrows_map from '../data/grounds/muster_barrows/map.js';
import * as data_grounds_muster_barrows_pack from '../data/grounds/muster_barrows/pack.js';
import * as data_grounds_ox_road_map from '../data/grounds/ox_road/map.js';
import * as data_grounds_ox_road_pack from '../data/grounds/ox_road/pack.js';
import * as data_grounds_pyre_field_map from '../data/grounds/pyre_field/map.js';
import * as data_grounds_pyre_field_pack from '../data/grounds/pyre_field/pack.js';
import * as data_grounds_sallow_moss_map from '../data/grounds/sallow_moss/map.js';
import * as data_grounds_sallow_moss_pack from '../data/grounds/sallow_moss/pack.js';
import * as data_grounds_the_icehouse_map from '../data/grounds/the_icehouse/map.js';
import * as data_grounds_the_icehouse_pack from '../data/grounds/the_icehouse/pack.js';
import * as data_grounds_the_saltings_map from '../data/grounds/the_saltings/map.js';
import * as data_grounds_the_saltings_pack from '../data/grounds/the_saltings/pack.js';
import * as data_grounds_the_slake_map from '../data/grounds/the_slake/map.js';
import * as data_grounds_the_slake_pack from '../data/grounds/the_slake/pack.js';
import * as data_grounds_the_tanyards_map from '../data/grounds/the_tanyards/map.js';
import * as data_grounds_the_tanyards_pack from '../data/grounds/the_tanyards/pack.js';
import * as data_grounds_unmarked_catacombs_map from '../data/grounds/unmarked_catacombs/map.js';
import * as data_grounds_unmarked_catacombs_pack from '../data/grounds/unmarked_catacombs/pack.js';
import * as data_grounds_wyvern_roost_map from '../data/grounds/wyvern_roost/map.js';
import * as data_grounds_wyvern_roost_pack from '../data/grounds/wyvern_roost/pack.js';
import * as data_hall_works from '../data/hall-works.js';
import * as data_hearth from '../data/hearth.js';
import * as data_hearthfind from '../data/hearthfind.js';
import * as data_hearthrise from '../data/hearthrise.js';
import * as data_homestead_tiers from '../data/homestead-tiers.js';
import * as data_honor_roll from '../data/honor-roll.js';
import * as data_how_to_play from '../data/how-to-play.js';
import * as data_hud_widgets from '../data/hud-widgets.js';
import * as data_hunt_hud from '../data/hunt-hud.js';
import * as data_hunt_roles from '../data/hunt-roles.js';
import * as data_hunt_sessions from '../data/hunt-sessions.js';
import * as data_hunt_tutorial from '../data/hunt-tutorial.js';
import * as data_hunts from '../data/hunts.js';
import * as data_imbue_rules from '../data/imbue-rules.js';
import * as data_imbuements from '../data/imbuements.js';
import * as data_item_descriptions from '../data/item-descriptions.js';
import * as data_items from '../data/items.js';
import * as data_jewelry from '../data/jewelry.js';
import * as data_job_faces from '../data/job-faces.js';
import * as data_job_whys from '../data/job-whys.js';
import * as data_library2_items from '../data/library2-items.js';
import * as data_live_events from '../data/live-events.js';
import * as data_loot_bands from '../data/loot-bands.js';
import * as data_monster_classes from '../data/monster-classes.js';
import * as data_monster_roles from '../data/monster-roles.js';
import * as data_monster_spells from '../data/monster-spells.js';
import * as data_monsters from '../data/monsters.js';
import * as data_outfits from '../data/outfits.js';
import * as data_party_words from '../data/party-words.js';
import * as data_privacy from '../data/privacy.js';
import * as data_recruits from '../data/recruits.js';
import * as data_refusal_words from '../data/refusal-words.js';
import * as data_report_reasons from '../data/report-reasons.js';
import * as data_rule_subjects from '../data/rule-subjects.js';
import * as data_runes from '../data/runes.js';
import * as data_server_words from '../data/server-words.js';
import * as data_settings from '../data/settings.js';
import * as data_shell_windows from '../data/shell-windows.js';
import * as data_shields from '../data/shields.js';
import * as data_shops from '../data/shops.js';
import * as data_signatures from '../data/signatures.js';
import * as data_skill_guide from '../data/skill-guide.js';
import * as data_skills from '../data/skills.js';
import * as data_slot_ladders from '../data/slot-ladders.js';
import * as data_social_menu from '../data/social-menu.js';
import * as data_social_settings from '../data/social-settings.js';
import * as data_special_attributes from '../data/special-attributes.js';
import * as data_statuses from '../data/statuses.js';
import * as data_stonecraft from '../data/stonecraft.js';
import * as data_style_gear from '../data/style-gear.js';
import * as data_supply_basics from '../data/supply-basics.js';
import * as data_talents from '../data/talents.js';
import * as data_tally_tasks from '../data/tally-tasks.js';
import * as data_temper from '../data/temper.js';
import * as data_the_path from '../data/the-path.js';
import * as data_tips from '../data/tips.js';
import * as data_titles from '../data/titles.js';
import * as data_tower_weapons from '../data/tower-weapons.js';
import * as data_tower from '../data/tower.js';
import * as data_town_criers from '../data/town-criers.js';
import * as data_town_works from '../data/town-works.js';
import * as data_trades from '../data/trades.js';
import * as data_training from '../data/training.js';
import * as data_traits from '../data/traits.js';
import * as data_wave3_uniques from '../data/wave3-uniques.js';
import * as data_work_categories from '../data/work-categories.js';
import * as data_world_hearth_moods from '../data/world/hearth-moods.js';
import * as data_world_maps_burning_tower from '../data/world/maps/burning_tower.js';
import * as data_world_maps_coppercap_warrens from '../data/world/maps/coppercap_warrens.js';
import * as data_world_maps_home_cottage from '../data/world/maps/home_cottage.js';
import * as data_world_maps_home_farmstead from '../data/world/maps/home_farmstead.js';
import * as data_world_maps_home_homestead from '../data/world/maps/home_homestead.js';
import * as data_world_maps_home_keep from '../data/world/maps/home_keep.js';
import * as data_world_maps_home_manor from '../data/world/maps/home_manor.js';
import * as data_world_maps_index from '../data/world/maps/index.js';
import * as data_world_maps_meadowbrook_thicket from '../data/world/maps/meadowbrook_thicket.js';
import * as data_world_maps_mill_cellar from '../data/world/maps/mill_cellar.js';
import * as data_world_maps_millrace_sewer from '../data/world/maps/millrace_sewer.js';
import * as data_world_maps_mosslight_glade from '../data/world/maps/mosslight_glade.js';
import * as data_world_maps_sandbox_hd64 from '../data/world/maps/sandbox_hd64.js';
import * as data_world_maps_town from '../data/world/maps/town.js';
import * as data_world_maps_town_common from '../data/world/maps/town_common.js';
import * as data_world_maps_wickstead from '../data/world/maps/wickstead.js';
import * as data_world_monster_names from '../data/world/monster-names.js';
import * as data_world_motion from '../data/world/motion.js';
import * as data_world_town_plan from '../data/world/town/plan.js';

export const WORD_TABLES = [
  core_buffs,
  core_talents,
  data_abilities,
  data_alerts,
  data_auras,
  data_beta_doors,
  data_boss_calls,
  data_boss_halls,
  data_catacomb_armor,
  data_catacomb_wings,
  data_catalogue_coherence,
  data_champions,
  data_chat_channels,
  data_chests,
  data_combat_text,
  data_companions,
  data_condition_metrics,
  data_danger,
  data_drinks,
  data_fists,
  data_fx_alpha,
  data_gathering,
  data_gear_cuts,
  data_gear_steps,
  data_gear_tiers,
  data_glossary,
  data_gold_sinks,
  data_grounds_ash_gardens_map,
  data_grounds_ash_gardens_pack,
  data_grounds_bellstone_cut_map,
  data_grounds_bellstone_cut_pack,
  data_grounds_carters_rest_map,
  data_grounds_carters_rest_pack,
  data_grounds_charwood_map,
  data_grounds_charwood_pack,
  data_grounds_cobalt_delvings_map,
  data_grounds_cobalt_delvings_pack,
  data_grounds_gallowgate_map,
  data_grounds_gallowgate_pack,
  data_grounds_hasks_ford_map,
  data_grounds_hasks_ford_pack,
  data_grounds_hobbs_fell_map,
  data_grounds_hobbs_fell_pack,
  data_grounds_index,
  data_grounds_krells_hold_map,
  data_grounds_krells_hold_pack,
  data_grounds_lime_kilns_map,
  data_grounds_lime_kilns_pack,
  data_grounds_maps,
  data_grounds_muster_barrows_map,
  data_grounds_muster_barrows_pack,
  data_grounds_ox_road_map,
  data_grounds_ox_road_pack,
  data_grounds_pyre_field_map,
  data_grounds_pyre_field_pack,
  data_grounds_sallow_moss_map,
  data_grounds_sallow_moss_pack,
  data_grounds_the_icehouse_map,
  data_grounds_the_icehouse_pack,
  data_grounds_the_saltings_map,
  data_grounds_the_saltings_pack,
  data_grounds_the_slake_map,
  data_grounds_the_slake_pack,
  data_grounds_the_tanyards_map,
  data_grounds_the_tanyards_pack,
  data_grounds_unmarked_catacombs_map,
  data_grounds_unmarked_catacombs_pack,
  data_grounds_wyvern_roost_map,
  data_grounds_wyvern_roost_pack,
  data_hall_works,
  data_hearth,
  data_hearthfind,
  data_hearthrise,
  data_homestead_tiers,
  data_honor_roll,
  data_how_to_play,
  data_hud_widgets,
  data_hunt_hud,
  data_hunt_roles,
  data_hunt_sessions,
  data_hunt_tutorial,
  data_hunts,
  data_imbue_rules,
  data_imbuements,
  data_item_descriptions,
  data_items,
  data_jewelry,
  data_job_faces,
  data_job_whys,
  data_library2_items,
  data_live_events,
  data_loot_bands,
  data_monster_classes,
  data_monster_roles,
  data_monster_spells,
  data_monsters,
  data_outfits,
  data_party_words,
  data_privacy,
  data_recruits,
  data_refusal_words,
  data_report_reasons,
  data_rule_subjects,
  data_runes,
  data_server_words,
  data_settings,
  data_shell_windows,
  data_shields,
  data_shops,
  data_signatures,
  data_skill_guide,
  data_skills,
  data_slot_ladders,
  data_social_menu,
  data_social_settings,
  data_special_attributes,
  data_statuses,
  data_stonecraft,
  data_style_gear,
  data_supply_basics,
  data_talents,
  data_tally_tasks,
  data_temper,
  data_the_path,
  data_tips,
  data_titles,
  data_tower_weapons,
  data_tower,
  data_town_criers,
  data_town_works,
  data_trades,
  data_training,
  data_traits,
  data_wave3_uniques,
  data_work_categories,
  data_world_hearth_moods,
  data_world_maps_burning_tower,
  data_world_maps_coppercap_warrens,
  data_world_maps_home_cottage,
  data_world_maps_home_farmstead,
  data_world_maps_home_homestead,
  data_world_maps_home_keep,
  data_world_maps_home_manor,
  data_world_maps_index,
  data_world_maps_meadowbrook_thicket,
  data_world_maps_mill_cellar,
  data_world_maps_millrace_sewer,
  data_world_maps_mosslight_glade,
  data_world_maps_sandbox_hd64,
  data_world_maps_town,
  data_world_maps_town_common,
  data_world_maps_wickstead,
  data_world_monster_names,
  data_world_motion,
  data_world_town_plan,
];
