/* The sample party: real catalogue items on four made-up heroes, Levels 47 to 54. Traits, stats, prices and verdicts all come from the game's own rules (rules.entry.js).
   'item' is a plain item, 'item*n' a stack, { base, il, traits, signature } a Rare. The bags are seeded so that several upgrades sit with the wrong hero. */
const R = (base, il, traits, rarity) => ({ base, il, rarity: rarity || 'rare', traits: Object.entries(traits).map(([id, rank]) => ({ id, rank })) });
const SG = (signature, base, il) => ({ base, il, rarity: 'signature', signature, traits: [] });

window.PARTY = {
  gold: 214380,
  heroes: [
    { name: 'Aldric', level: 52, sheet: 'outfit_berserker', hp: .82, mp: .64, cap: 100,
      eq: { helmet: 'steel_helm', cape: 'houndskin_cloak', body: 'mithril_platebody', belt: 'steel_belt', pants: 'steel_platelegs', boots: R('steel_boots', 43, { hue_and_cry: 2 }), necklace: 'spidersilk_choker',
        earrings: 'spidereye_studs', gloves: 'steel_gauntlets', ring1: 'seam_jasper_band', ring2: 'flint_ring', ammo: 'mithril_whetstone*140', weapon: 'mithril_hatchets' },
      imbue: { helmet: ['life_leech', 11.4] },
      bag: ['chitin_gloves', 'mithril_faced_shield', 'mithril_belt', 'maple_spellbook', 'warlock_boots', 'steel_warhammer', 'steel_hatchets', 'scholar_belt', 'cooked_shark*86', 'cooked_lobster*40', 'goldenroot_tea*12', 'mithril_whetstone*300',
        'imbue_life_leech*2', 'imbue_swarm_edge', 'mithril_bar*34', 'coal*212', 'pitch_knot*7', 'camp_boar_tusk*11', 'big_bones*58', 'ruby*2', 'den_knot*3', 'mithril_temper_salts*9'] },
    { name: 'Brannoc', level: 54, sheet: 'outfit_knight', hp: .57, mp: .88, cap: 120,
      eq: { helmet: 'mithril_helm', cape: 'warband_bulwark', body: R('mithril_platebody', 58, { first_rank: 2 }), belt: 'mithril_belt', pants: 'mithril_platelegs', boots: 'mithril_boots', necklace: 'wolfbone_torc',
        earrings: 'spidereye_studs', gloves: 'mithril_gauntlets', ring1: 'seam_jasper_band', ring2: 'seam_jasper_band', ammo: 'steel_whetstone*90', weapon: 'mithril_sword', shield: 'steelgrate' },
      imbue: { body: ['fire_ward', 2.6] },
      bag: ['warlock_helmet', 'mithril_platelegs', 'snakeskin_boots', 'chitin_helmet', 'mithril_warhammer', 'willow_longbow', 'steel_sword', 'coppercap_shield', 'steel_platebody', 'cooked_shark*140', 'cooked_lobster*22', 'goldenroot_tea*8',
        'imbue_fire_ward', 'imbue_brute_ward*2', 'silk_thread*26', 'mithril_bar*12', 'big_bones*120', 'pitch_knot*3', 'camp_boar_tusk*19', 'cache_muster_barrows*2', 'ruby', 'coal*96'] },
    { name: 'Maela', level: 51, sheet: 'outfit_dawnward', hp: .94, mp: .41, cap: 100,
      eq: { helmet: 'scholar_helmet', cape: 'woolen_cloak', body: 'warlock_body', belt: 'scholar_belt', pants: 'warlock_pants', boots: 'scholar_boots', necklace: 'spidersilk_choker', earrings: 'spidereye_studs',
        gloves: 'scholar_gloves', ring1: 'seam_jasper_band', ring2: 'banded_signet', ammo: 'carved_water_rune*410', weapon: R('maple_staff', 57, { damped_down: 2 }) },
      imbue: {},
      bag: ['mithril_helm', 'mithril_gauntlets', 'wraithglass_drops', 'snakeskin_pants', 'boarhide_gloves', 'willow_staff', 'maple_wand', 'cooked_shark*61', 'goldenroot_tea*31', 'etched_water_rune*220', 'imbue_mana_leech',
        'silk_thread*88', 'big_bones*14', 'camp_boar_tusk*4', 'den_knot', 'coal*40', 'steel_arrows*350', 'mithril_temper_salts*4', 'shark*52'] },
    { name: 'Corin', level: 47, sheet: 'outfit_sweeps_coat', hp: .71, mp: .77, cap: 100,
      eq: { helmet: 'boarhide_helmet', cape: 'houndskin_cloak', body: 'boarhide_body', belt: 'boarhide_belt', pants: 'boarhide_pants', boots: 'boarhide_boots', necklace: 'wolfbone_torc', earrings: 'spidereye_studs',
        gloves: 'boarhide_gloves', ring1: 'packlord_band', ring2: 'copper_ring', ammo: 'steel_arrows*620', weapon: 'willow_longbow' },
      imbue: {},
      bag: ['warlords_torc', 'mithril_boots', 'warlock_gloves', 'scholar_helmet', 'mithril_arrows*480', 'willow_crossbow', 'steel_belt', 'cooked_lobster*75', 'cooked_shark*18', 'goldenroot_tea*5', 'pitch_knot*12', 'camp_boar_tusk*6',
        'big_bones*33', 'mithril_bar*5', 'silk_thread*17', 'sweeps_coat_bundle', 'ruby'] },
  ],
  rares: [
    R('mithril_faced_shield', 59, { barred_door: 2 }), R('warlock_belt', 56, { long_rite: 2 }), R('steel_platelegs', 44, { goaded: 2 }), R('boarhide_gloves', 45, { slate_hand: 2, seam_sense: 1 }, 'very_rare'),
    R('snakeskin_body', 57, { covering_shot: 2 }), R('warlock_helmet', 58, { keepers_carry: 3 }), R('spidereye_studs', 42, { bolting_team: 2 }), SG('cairn_belt', 'mithril_belt', 60), SG('pikemans_gauntlets', 'mithril_gauntlets', 60),
    SG('riverstone_earrings', 'spidereye_studs', 44),
  ],
  storage: ['cooked_shark*420', 'cooked_lobster*260', 'mithril_bar*188', 'coal*1450', 'silk_thread*310', 'big_bones*640', 'mithril_arrows*2200', 'carved_water_rune*1800', 'mithril_whetstone*900', 'goldenroot_tea*64', 'imbue_swarm_edge*3', 'imbue_brute_edge', 'imbue_life_leech',
    'mithril_temper_salts*41', 'ruby*9', 'den_knot*14', 'snakeskin_belt', 'mithril_sword', 'maple_bow', 'steel_helm', 'cache_muster_barrows*3'],
  storageCap: 200,
  /* the Key Ring is each hero's own; null: not bought yet */
  keys: [['tower_key_bronze*3', 'waterlogged_key_silver'], ['tower_key_silver*2', 'bone_key_gold'], ['tower_key_bronze'], null],
};
