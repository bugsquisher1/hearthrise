/* The sample party: real catalogue items on four made-up heroes, Levels 13 and 14, just back from Meadowbrook Thicket. The Signature is the one from the
   audit (Klappa's Klub for the club hero). 'item' is a plain item, 'item*n' a stack, R a Rare, SG a Signature. */
const R = (base, il, traits) => ({ base, il, rarity: 'rare', traits: Object.entries(traits).map(([id, rank]) => ({ id, rank })) });
const SG = (signature, base, il) => ({ base, il, rarity: 'signature', signature, traits: [] });
window.PARTY = {
  heroes: [
    { name: 'Aldric', level: 14, sheet: 'outfit_knight', eq: { helmet: 'iron_helm', cape: 'graypelt_cloak', body: 'iron_platebody', belt: 'bronze_belt', pants: 'bronze_platelegs', boots: 'iron_boots', necklace: 'wolfbone_torc', earrings: 'copper_studs', gloves: 'iron_gauntlets', ring1: 'copper_ring', ammo: 'coarse_whetstone*60', weapon: 'iron_sword', shield: 'bronze_rimmed_shield' } },
    { name: 'Isa', level: 14, sheet: 'outfit_brute', eq: { helmet: 'bronze_helm', cape: 'graypelt_cloak', body: 'iron_platebody', belt: 'iron_belt', pants: 'iron_platelegs', boots: 'bronze_boots', necklace: 'wolfbone_torc', earrings: 'copper_studs', gloves: 'bronze_gauntlets', ring1: 'copper_ring', ammo: 'coarse_whetstone*60', weapon: 'practice_club' } },
    { name: 'Maela', level: 13, sheet: 'outfit_dawnward', eq: { helmet: 'apprentice_helmet', cape: 'graypelt_cloak', body: 'adept_body', belt: 'apprentice_belt', pants: 'apprentice_pants', boots: 'apprentice_boots', earrings: 'copper_studs', gloves: 'adept_gloves', ring1: 'copper_ring', ammo: 'chalked_water_rune*120', weapon: 'apprentice_staff' } },
    { name: 'Corin', level: 13, sheet: 'outfit_sweeps_coat', eq: { helmet: 'leather_helmet', cape: 'graypelt_cloak', body: 'studded_body', belt: 'leather_belt', pants: 'studded_pants', boots: 'leather_boots', necklace: 'wolfbone_torc', gloves: 'leather_gloves', ring1: 'copper_ring', ammo: 'bronze_arrows*160', weapon: 'shortbow' } },
  ],
  gold: 86420, cap: 440, storageCap: 100, storageUsed: 38,
  pieces: [SG('klappas_club', 'klappas_club', 38), R('adept_helmet', 33, { scatter_the_pack: 1 }), R('studded_gloves', 33, { scorched_grip: 1 }), R('iron_platelegs', 33, { sluice_rush: 1 })],
  finds: ['oak_staff', 'studded_belt', 'iron_belt', 'cache_meadowbrook_thicket*14', 'tower_key_bronze*2', 'wolf_pelt*36', 'hive_wasp_stinger*22', 'bones*214', 'small_fang*16'],
  bag: ['oak_staff', 'longbow', 'studded_belt', 'studded_helmet', 'iron_warhammer', 'iron_belt', 'bronze_sword', 'cooked_trout*240', 'cooked_shrimp*310', 'goldenroot_tea*18', 'iron_arrows*480', 'bronze_arrows*900', 'scored_water_rune*260', 'chalked_water_rune*400', 'iron_whetstone*150',
    'cache_millrace_sewer*9', 'cache_meadowbrook_thicket*14', 'cache_wickstead*5', 'tower_key_bronze*5', 'tower_key_silver*2', 'wolf_pelt*36', 'giant_rat_hide*88', 'silk_thread*41', 'bones*214', 'hive_wasp_stinger*22', 'barn_wasp_sting*31', 'orchard_boar_tusk*19', 'culvert_bat_fang*27', 'sump_membrane*12',
    'wheat*64', 'temper_salts*6', 'copper_ore*120', 'iron_ore*44', 'normal_log*75', 'raw_rat_meat*58', 'lamp_jelly*17', 'rat_tail*42', 'small_fang*16'],
  friend: { gold: 21900, cap: 400, storageCap: 100, storageUsed: 12, bag: ['cooked_trout*40', 'cooked_shrimp*35', 'bronze_arrows*620', 'chalked_water_rune*380', 'bronze_sword', 'cache_millrace_sewer*4', 'tower_key_bronze*3', 'giant_rat_hide*52', 'bones*96', 'rat_tail*21', 'copper_ore*30', 'normal_log*12', 'silk_thread*8'] },
  /* the kills the Hunting tabs play, in order: [the hero who found it, the item] */
  kills: [[0, 'wolf_pelt*2'], [3, 'oak_log*3'], [2, 'hive_wasp_stinger*4'], [1, SG('klappas_club', 'klappas_club', 38)], [2, 'bones*6'], [0, 'cache_meadowbrook_thicket'], [3, R('adept_helmet', 33, { scatter_the_pack: 1 })], [1, 'pit_rat_tail*2'], [0, 'kobold_scale*3'], [2, 'eggshell*2'], [3, 'oak_log*2'], [1, 'iron_ore*5']],
};
