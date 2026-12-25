#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/fastforward/midgame.mjs — A MID-GAME PARTY OVER A ready.mjs WORLD: worn sets with holes, full bags, Storage, Talents and a ripe farm.
//
//   node tools/qa/fastforward/midgame.mjs 8787             the port ready.mjs was given; then reload the page
//
// For the play session before a release (docs/QUALITY_CHECKLIST.md §4): a jump to a Level leaves tidy heroes, and a real player's are not. The numbers are made up
// in the shape of a real mid-game account, rounded. It writes only to the local world's own database through its door (serve.mjs /sql).
// mutant-anchors: none — a manual QA tool, no guard
// ════════════════════════════════════════════════════════════════════════
const port = Number(process.argv[2] || 8787);
const sql = async (q, p = []) => { const r = await fetch(`http://127.0.0.1:${port + 1}/sql`, { method: 'POST', body: JSON.stringify({ q, p }) }); const j = await r.json(); if (j && j.error) { console.log('!!', j.error, q.slice(0, 90)); return []; } return j; };
const uid = (await sql("select user_id from character_names where name='Aldric'"))[0].user_id;
const XP = [12000000, 10000000, 12000000, 12000000];
const SK = [{ defense: 380000, magic: 49000, melee: 5900000 }, { magic: 180000, melee: 2400000, defense: 4500000 }, { magic: 5800000, defense: 250000 }, { magic: 3000000, defense: 160000 }];
const W = (s) => Object.fromEntries(s.split(' ').map((x) => x.split('=')));
const EQ = [
 'weapon=steel_warhammer body=iron_platebody helmet=steel_helm_reinforced boots=steel_boots_reinforced pants=steel_platelegs_fine cape=warband_bulwark ring1=seam_jasper_band ring2=seam_jasper_band earrings=fang_studs necklace=wolfbone_torc belt=steel_belt_fitted gloves=studded_gloves',
 'weapon=steel_sword_fine body=steel_platebody_fitted boots=steel_boots helmet=steel_helm_fine belt=iron_belt pants=steel_platelegs_fine cape=warband_bulwark ring1=sickle_ring ring2=sickle_ring gloves=boarhide_gloves earrings=fang_studs necklace=wolfbone_torc shield=coppercap_shield',
 'weapon=willow_wand body=scholar_body_fine boots=apprentice_boots helmet=adept_helmet pants=apprentice_pants ring1=seam_jasper_band ring2=seam_jasper_band gloves=scholar_gloves necklace=spidersilk_choker cape=warband_bulwark earrings=fang_studs belt=scholar_belt_fitted shield=oak_spellbook',
 'weapon=willow_wand shield=willow_spellbook body=scholar_body_fine helmet=adept_helmet boots=scholar_boots_fine pants=scholar_pants_fine cape=warband_bulwark ring1=smelters_ring ring2=bellows_ring earrings=fang_studs necklace=spidersilk_choker gloves=scholar_gloves_fine belt=scholar_belt_fine'].map(W);
const BAG = [
 'shrimp=290 wheat=2 copper_ore=71 magic_essence=350 coal=180 bones=430 big_bones=32 ledger_leaf=22 crucible_handle=28 smelters_tongs=14 slag_glass=96 coalers_scarf=41 grave_dust=190 ford_weed=42 pike_band=84 toll_token=8 crown_shard=1 cache_greenfire_smelter=2 cache_bellstone_cut=12 cache_coppercap_warrens=5 cache_hasks_ford=4 steel_platelegs_fitted=2 scholar_helmet_reinforced=1 scholar_body_fitted=1 steel_platebody_fitted=2 boarhide_body_reinforced=1 scholar_pants=2 steel_helm_fine=3 boarhide_boots_fine=2 scholar_body_reinforced=4 steel_gauntlets_fine=1 steel_gauntlets_reinforced=1 steel_platebody_reinforced=4 steel_platelegs_reinforced=5 steel_boots_reinforced=5 steel_platelegs_fine=8 steel_platelegs=4 steel_helm_reinforced=2 sickle_ring=1',
 'coal=170 crucible_handle=32 magic_essence=360 slag_glass=69 copper_ore=88 turnip=730 bones=430 big_bones=28 coalers_scarf=37 ford_weed=41 grave_dust=200 pike_band=120 ledger_leaf=32 toll_token=11 fine_temper_salts=3 cache_greenfire_smelter=9 cache_coppercap_warrens=10 cache_bellstone_cut=13 cache_hasks_ford=1 coppercap_shield=12 steel_platebody=4 steel_platelegs_fitted=4 scholar_body_reinforced=4 boarhide_pants_reinforced=4 steel_platelegs_reinforced=5 steel_helm_reinforced=3 steel_platebody_fitted=5 steel_boots_reinforced=2 steel_helm_fine=5 steel_platebody_reinforced=6 steel_platelegs_fine=4',
 'coal=190 turnip=1300 magic_essence=370 copper_ore=69 coalers_scarf=45 slag_glass=80 crucible_handle=37 ledger_leaf=31 ford_weed=45 bones=410 big_bones=33 pike_band=89 grave_dust=200 smelters_tongs=15 toll_token=11 war_crown=1 cache_greenfire_smelter=3 cache_bellstone_cut=12 cache_coppercap_warrens=4 cache_hasks_ford=2 scholar_pants_fine=10 scholar_pants_reinforced=6 scholar_boots_reinforced=2 scholar_boots_fine=3 scholar_body_fine=5 scholar_body_reinforced=4 scholar_body_fitted=7 bellows_ring=2 steel_platebody_reinforced=3 scholar_helmet_reinforced=1',
 'coal=180 turnip=1300 magic_essence=340 coalers_scarf=41 slag_glass=79 crucible_handle=27 smelters_tongs=10 pike_band=83 grave_dust=190 bones=400 big_bones=33 ledger_leaf=27 ford_weed=35 toll_token=11 cache_greenfire_smelter=3 cache_coppercap_warrens=8 cache_bellstone_cut=16 cache_hasks_ford=5 scholar_helmet_reinforced=2 scholar_body_reinforced=4 scholar_pants_reinforced=5 scholar_body_fitted=6 scholar_pants=8 scholar_helmet_fitted=5 wolfbone_torc=1 houndskin_cloak=1'].map(W);
const BANK = W('copper_ore=2800 iron_ore=630 bronze_bar=400 dented_copper_pot=160 crow_quill=390 snare_wire=140 big_bones=480 bear_pelt=88 willow_log=130 glowing_copper_fleck=270 silk_thread=140 rune_blank=7200 coal=1300 deserters_buckle=660 iron_bar=110 temper_salts=3 jackdaw_hoard=550 bowmans_fletching=340 turnip_seed=12 grave_dust=970 pit_silt=300 bones=9700 seam_jasper=6 fine_temper_salts=3 oak_spellbook=8 cistern_venom_gland=18 normal_plank=360 wolf_pelt=4000 skulkers_shiv=180 mosslight_tendril=160');
const T = [
 [{ crit: 10, guard: 1, health: 10 }, 'swarm', { club: { both: [], bonus: {}, picks: { 'siege.c1': 'full_swing', 'siege.c2': 'last_blow', 'landslide.c1': 'loose_stone' }, steps: { anvil: 3, siege: 12, landslide: 7 } } }],
 [{ guard: 10, health: 10 }, 'brutes', { shield: { both: [], bonus: {}, picks: { 'vanguard.c1': 'driving_strike', 'gatehouse.c1': 'narrow_gate', 'gatehouse.c2': 'thick_oak' }, steps: { vanguard: 7, gatehouse: 12, shieldwall: 2 }, follow: 'gatehouse' } }],
 [{ crit: 10, mana: 10, health: 1 }, 'swarm', { destruction: { both: [], bonus: {}, picks: { 'wildfire.c1': 'spreading_flame', 'wildfire.c2': 'burn_out', 'deep_frost.c1': 'numb_hands' }, steps: { wildfire: 12, deep_frost: 7, still_water: 3 } } }],
 [{ crit: 11, mana: 10, health: 1 }, 'brutes', { destruction: { both: [], bonus: { deep_frost: 2 }, picks: { 'wildfire.c1': 'white_heat', 'deep_frost.c1': 'brittle_frost', 'deep_frost.c2': 'black_ice' }, steps: { wildfire: 7, deep_frost: 12, still_water: 1 }, follow: 'deep_frost' } }]];
await sql('delete from player_inventory where user_id=$1', [uid]); await sql('delete from account_bank where user_id=$1', [uid]);
for (const s of [0, 1, 2, 3]) {
  await sql('update player_state set level_xp=$3, stamina_ms=36000000, stamina_at=now(), talent_auto=false where user_id=$1 and slot=$2', [uid, s, XP[s]]);
  for (const [k, x] of Object.entries(SK[s])) await sql('insert into player_skills(user_id,slot,skill_id,xp) values($1,$2,$3,$4) on conflict(user_id,slot,skill_id) do update set xp=excluded.xp', [uid, s, k, x]);
  await sql('delete from player_equipment where user_id=$1 and slot=$2 and equip_slot<>$3', [uid, s, 'ammo']);
  for (const [k, i] of Object.entries(EQ[s])) await sql('insert into player_equipment(user_id,slot,equip_slot,item_id) values($1,$2,$3,$4)', [uid, s, k, i]);
  for (const [i, n] of Object.entries(BAG[s])) await sql('insert into player_inventory(user_id,slot,item_id,qty) values($1,$2,$3,$4)', [uid, s, i, n]);
  await sql(`insert into hero_talents(user_id,slot,hearth,favored,weapons) values($1,$2,$3::jsonb,$4,$5::jsonb) on conflict(user_id,slot) do update set hearth=excluded.hearth,favored=excluded.favored,weapons=excluded.weapons`, [uid, s, JSON.stringify(T[s][0]), T[s][1], JSON.stringify(T[s][2])]);
}
for (const [i, n] of Object.entries(BANK)) await sql('insert into account_bank(user_id,item_id,qty,updated_at) values($1,$2,$3,now())', [uid, i, n]);
await sql('update account_wallet set gold=1200000 where user_id=$1', [uid]);
for (let i = 0; i < 4; i++) await sql(`insert into account_farm_plots(user_id,plot_idx,crop_id,planted_at,waterings,planted_by,regrow_count,per_try) values($1,$2,'turnip',now()-interval '20 hours',array[now()-interval '20 hours'],2,0,146) on conflict do nothing`, [uid, i]);
console.log('LAID: four heroes at Level 42 to 44. Reload the page.');
