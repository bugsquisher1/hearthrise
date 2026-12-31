// ════════════════════════════════════════════════════════════════════════
// src/data/text/item.js — WHAT AN ITEM IS, WHERE IT COMES FROM, WHAT IT IS FOR
// (src/shell/item-lore.js: the tooltip, the short "where to get it" line, a
// requirement, who won't buy it).
//
// One row per sentence or label, read by t('item.<key>'). The tooltip lists
// sources and uses as separate lines; a kind line is labels joined by " · ".
// ════════════════════════════════════════════════════════════════════════

export const ITEM_TEXT = Object.freeze({
  /* The kind line. A piece that stands out names its step after the kind (src/shell/item-standing.js): plain gear names none. */
  rarity_rare: 'Rare',
  rarity_very_rare: 'Very Rare',
  rarity_hearthforged: 'Hearthforged',
  forged_by: 'Forged By',
  part_type: 'Part Type',
  rarity_signature: 'Signature',
  rarity_mold: 'Mold',
  hearth_mold: 'Hearth Mold',
  /* a Trait piece's facts (piece-words.js) */
  piece_item_level: 'Item Level {level}',
  /* a card's item Level, a worn slot's Temper and imbuement (src/shell/windows/item-tip.js; fast-forward playtest 2026-12-06 B) */
  item_level: 'Item Level',
  rarity_bonus: 'Rarity Bonus',
  rarity_bonus_of: '+{n} Item Levels',
  temper: 'Temper',
  temper_of: '{rank} of {cap}',
  temper_unseated: '{rank} / {cap}, inactive',
  imbued: 'Imbued',
  imbue_left: '{name} · {left} left',
  piece_found_depth: '{ground}, Depth {depth}',
  standing_name: '{standing} {name}',
  piece_found_for: '{standing} for {hero}: {name}',
  /* the same find still under its seal (?ui=iron): its name is what opening it tells */
  piece_sealed_for: '{standing} Seal for {hero}',
  /* a Rare a friend gave this hero (piece-words.js pieceNewsOf; 1267-piece-give.sql) */
  piece_given_by: '{standing} from {by} for {hero}: {name}',
  /* the tooltip's head over a Signature's one fixed rule (src/data/signatures.js tip) */
  sig_rule: 'Effect',
  /* ...and the line under it: one Signature a group of slots (SIGNATURE_RULES.groups, 3633-signature-groups.sql); `sig_full`: a second one of a group
     refused, {item} the one in the way */
  sig_limit: 'Limit',
  sig_one_weapons: '1 across weapon and off-hand',
  sig_one_accessories: '1 across cape, belt, rings, necklace and earrings',
  sig_one_armor: '1 across helmet, body armor, gloves, leg armor and boots',
  sig_full: 'Unequip {item} first. These slots share one Signature.',
  /* the ability a Signature's rule starts from and the weapon that plays it (item-lore.js signatureNeedOf): red when this hero can't play it */
  sig_needs: 'Requires',
  sig_needs_on: '{ability} ({weapon})',
  sig_or: ' or ',
  sig_any_shield: 'Any ability that casts a shield',
  /* a rule any spell, heal or shield of one rune can start (item-lore.js sigNeedOf): what it does, then the rune's family */
  sig_rune_cast_rupture: 'Any Rupture rune spell',
  sig_rune_cast_poison: 'Any Poison rune spell',
  sig_rune_heal_water: 'Any Water rune heal',
  sig_rune_shell_earth: 'Any shield spell with an Earth rune',
  sig_rune_then_ice: 'Any Ice rune spell, then any Fire rune spell',
  sig_off_bar: '{needs}. Missing from the action bar',
  sig_replaced: '{needs}. Replaced by {ability}',
  sig_on_shield: 'Sword and Shield',
  sig_on_sword: 'Sword',
  sig_on_dual_axe: 'Hatchets',
  sig_on_club: 'Hammer',
  sig_on_ranged: 'Bow',
  sig_on_crossbow: 'Crossbow',
  sig_on_javelin: 'Javelin and Shield',
  sig_on_destruction: 'Wand',
  sig_on_grimoire: 'Grimoire',
  sig_on_spirit_blades: 'Spirit Blades',
  sig_on_scythe: 'Scythe',
  sig_on_restoration: 'Staff',
  type_weapon: 'Weapon',
  type_armor: 'Armor',
  type_jewelry: 'Jewelry',
  type_tool: 'Tool',
  type_trophy: 'Trophy',
  type_training: 'Training Item',
  type_gear: 'Gear',
  type_item: 'Item',
  tier: 'Tier {tier}',
  /* A plain crafted jewel's card (src/shell/windows/item-tip.js): the perks a gem set in it at its bench can add (post-140 audit C11). */
  perks_possible: 'Possible Perks',
  /* a perk's rows, under its name (src/shell/perk-rows.js) */
  perk_per_ability: 'Chance per Ability',
  perk_power: 'Damage, Healing and Shields',
  perk_per_attack: 'Chance per Basic Attack',
  perk_targets: 'Extra Targets',
  perk_misses: 'Basic Attack Miss Chance',
  perk_mana_kill: 'Mana per Kill',
  perk_of_mana: '{pct} of Max Mana',
  kind_drink: 'Drink that restores {mana} mana',
  kind_rune: 'Rune',
  kind_whetstone: 'Whetstone',
  kind_ammo: 'Ammo',
  kind_food: 'Food that heals {heals} health',
  kind_junk: 'Junk',
  kind_material: 'Material',
  /* a made imbuement (src/data/items.js tag 'imbue'; 21-flame-temper-imbue-loot.md 3.6): the slot it goes on, what it does for this hero */
  kind_imbue: 'Imbuement, {slot}',
  imbue_effect: 'Effect',
  kind_rare: 'Valuable',

  /* A piece's resistance, one stat line a kind (src/shell/bag-model.js statLines): {element} is the monster page's own word for it
     (monster.el_ember "Fire", monster.el_physical "Physical"), and the number beside it is how much less the wearer takes. */
  resist_taken: '{element} Damage Taken',

  /* A piece's bane, one stat line a kind (src/shell/bag-model.js statLines and compare): {kind} is the Bestiary's name for it, and the
     number beside it is how much more the wearer deals (src/core/bane.js, the engine's clamped multiplier). */
  stat_bane: 'Damage to {kind} Monsters',
  /* A bane weapon: its damage against one kind of monster (src/core/bane.js), in Equip upgrades' words (src/shell/upgrade-plan.js). */
  bane_more: '+{pct}% damage to {kind} monsters',
  /* The piece on the hero's ground (src/shell/item-lore.js groundEdgeWords): its bane and its element resistance against the monsters
     there. The line's head is the ground's name. {names} lists the monsters, or ground_every when it is all of them. */
  ground_bane: '+{pct}% damage vs {names}',
  ground_resist: '−{pct}% {element} damage from {names}',
  ground_every: 'every monster here',

  /* Where it comes from. */
  grown_with: 'Grown with {skill}',
  grown_with_level: 'Grown with {skill} {level}',
  gathered_with: 'Gathered with {skill}',
  gathered_with_level: 'Gathered with {skill} {level}',
  made_with: 'Made with {skill}',
  made_with_level: 'Made with {skill} {level}',
  sold_at_shop: 'Sold at the shop',

  /* A tool, and who won't buy it. */
  tool_effect: '{skill} {speed} faster, {xp} more XP, {extra} extra yield',
  own_use: 'Cannot Be Sold',
  kit_unlisted: 'Shop Only',
  qty_item: '{qty} {item}',
  sells_rares: 'Sells rare finds: {items}',

  /* What it is for. */
  used_in: 'Used in {skill}: {items}',
  worn_in: 'Worn in the {slot} slot',
  eat_heals: 'Eat to heal {heals} health',
  drink_restores: 'Drink to restore {mana} mana',
  burn_remains: 'Great Hearth: burn for luck',
  burn_flame: 'Great Hearth: luck burst, fire {flame} for Havora',
  cook_it: 'Cookable (requires {skill} {level})',
  plant_it: 'Plant it on the Farm',
  cache_open: 'Open in town: keep 1 of {count}',
  train_open: 'Open in Training: {hours}h of 300% {skill} XP',
  outfit_unlocks: 'Unlocks the {outfit} outfit for this hero',
  house_asks: 'Used to build the House',
  temper_asks: 'Used to temper gear',
  carry_asks: 'Used for Move Trait',
  bench_asks: 'Used to upgrade workstations',
  /* a crafted hand tool, and a tool fitting (1523-work-tools.sql, 1693-tool-fittings.sql) */
  tool_use: 'Lasts {hours} of work in {skill} jobs',
  fit_use: 'Tool Fitting: {effect} for {hours} of work',
  imbue_use: 'Imbues the {slot} slot for {hours}h of hunting. Applied in town.',
  imbue_more: 'Use {n} to add {hours}h to a Tier {tier} imbuement, like {name}, on a worn item.',
  /* The bag's picked line: what spends it and where to get more, each a link to its window (src/shell/goto.js). */
  way_used_in: 'Used in {place}',
  place_house: 'the House',
  place_tempering: 'Tempering',
  place_bench: 'Workstations',
  sell_it: 'Sell it at the shop',
  keep_only: 'Cannot be sold to the shop',
  kept_part: 'Kept by Sell All Junk',
  ammo_rune: 'Used by spells',
  ammo_whetstone: 'Ammo slot: sharpens a melee weapon, wears out every {swings} swings',
  /* a crossbow fires bolts only, a bow arrows only (items.js firedBy) */
  ammo_shot_bow: 'Bow ammo. Each shot uses one.',
  ammo_shot_crossbow: 'Crossbow ammo. Each shot uses one.',
  ammo_endless_bow: 'Bow ammo that never runs out',
  ammo_endless_crossbow: 'Crossbow ammo that never runs out',

  /* A requirement, against the server's number, in the genre's label (audit 2026-11-18 A18: "Requires Level 12", the Tower's door and a
     bench row's own words). */
  need_level: 'Requires Level {level}',
  locked_unlock_first: '{item} is locked',
  need_level_have: 'Requires Level {level}, now {have}',
  need_skill: 'Requires {skill} {level}',
  need_skill_have: 'Requires {skill} {level}, now {have}',

  /* ONE of an item named in the plural, for a count beside it (src/shell/widgets/bits.js itemNameFor): "1 Bone", never
     "1 Bones" (live v0.2.135). One row per countable stack whose name is plural. A pair (Iron Boots) and a mass (Tempering
     Salts, Coal Tongs) keep their name, so they have none. tests/alpha-windows.mjs TK-8b asks every other plural stack for its row. */
  one_bones: 'Bone',
  /* the job slice's part (lane/k1-job-slice): one head of an arrow */
  one_iron_arrowheads: 'Iron Arrowhead',
  one_steel_arrowheads: 'Steel Arrowhead',
  one_mithril_arrowheads: 'Mithril Arrowhead',
  one_rune_arrowheads: 'Rune Arrowhead',
  one_ember_arrowheads: 'Emberforged Arrowhead',
  one_dawn_arrowheads: 'Dawnsteel Arrowhead',
  one_big_bones: 'Big Bone',
  one_dragon_bones: 'Dragon Bone',
  one_bone_chips: 'Bone Chip',
  one_tower_cinders: 'Hearth Cinder',
  one_knotted_tails: 'Knotted Tail',
  one_bronze_arrows: 'Bronze Arrow',
  one_barbed_arrows: 'Barbed Arrow',
  one_iron_arrows: 'Iron Arrow',
  one_steel_arrows: 'Steel Arrow',
  one_mithril_arrows: 'Mithril Arrow',
  one_rune_arrows: 'Rune Arrow',
  one_emberhead_arrows: 'Emberhead Arrow',
  one_dawnpoint_arrows: 'Dawnpoint Arrow',
  one_iron_bolts: 'Iron Bolt',
  one_bronze_bolts: 'Bronze Bolt',
  one_steel_bolts: 'Steel Bolt',
  one_mithril_bolts: 'Mithril Bolt',
  one_rune_bolts: 'Rune Bolt',
  one_emberhead_bolts: 'Emberhead Bolt',
  one_dawnpoint_bolts: 'Dawnpoint Bolt',
  one_plain_iron_arrows: 'Plain Iron Arrow',
  one_plain_barbed_arrows: 'Plain Barbed Arrow',
  one_plain_steel_arrows: 'Plain Steel Arrow',
  one_plain_mithril_arrows: 'Plain Mithril Arrow',
  one_plain_rune_arrows: 'Plain Rune Arrow',
  one_plain_emberhead_arrows: 'Plain Emberhead Arrow',
  one_plain_dawnpoint_arrows: 'Plain Dawnpoint Arrow',
  one_plain_iron_bolts: 'Plain Iron Bolt',
  one_plain_steel_bolts: 'Plain Steel Bolt',
  one_plain_mithril_bolts: 'Plain Mithril Bolt',
  one_plain_rune_bolts: 'Plain Rune Bolt',
  one_plain_emberhead_bolts: 'Plain Emberhead Bolt',
  one_plain_dawnpoint_bolts: 'Plain Dawnpoint Bolt',
});
