// ════════════════════════════════════════════════════════════════════════
// src/data/traits.js — THE 40 TRAITS (designer, lane/traits-20, 2026-11-22; Tyler picked all 40 of
// docs/design/redesign/14-trait-candidates.md: "Sadly I like them all").
//
// A Trait is a RULE on a Rare piece: while its `when` holds, its rank's steps (src/data/gear-steps.js GEAR_STEPS.traitSteps, the
// sizing of record, 04-math-strategy.md section 10) raise one thing:
//   offense  what the hero's blows and spells land        defense  what reaches the hero is lighter        heal  what the hero's heals restore
// `when` is ONE of the bar's own conditions (src/data/condition-metrics.js METRICS, OPERATORS), or one of the Traits' own five
// (src/core/hunt/trait-rules.js: attackers, own_shield, shielded, on_fire, own_alone).
//   key      no stacking (04 guard 3): Traits of one key on a hero, or a party-wide Trait across a party, count the larger. Every pair
//            or group the candidates doc calls similar shares one key, so they never stack (Tyler: keep them all, they won't stack)
//   scope    'self', or 'party': every hero in the party gains it, and only one copy in a party counts
//   size     optional: what a rank is worth, where it is not the plain size (gear-steps.js traitSizes): 'synergy' for one that waits on a party
//            member or an ability, 'rarely' for one that is seldom on
//   move     optional: only that kind of move ('area', 'spell', 'ranged'), else every blow or heal of its kind
//   source   the ground it rolls on (its pool, traitPool). The two Catacomb wings are 12-targets section 7's grounds.
//            A Rare rolls its slot first (the piece that dropped), then one Trait of its (ground, slot) cell (GEAR_STEPS.traitRoll), so a
//            Trait rolls only where its home DROPS its slot (tests/content-coherence.mjs CC-8). RE-HOMED (the designer, lane/band-floor
//            2026-11-22, 24-content-pipeline.md G4: Hask's Ford was on the scale with no Trait, and of the scale grounds' 17 only 7 sat on a
//            slot their ground drops): to Hask's Ford, Hask's Bargain (the toll Hask took at this ford), Slack Water (a river's still
//            water), Numbed (cold ford water), Goaded (teams driven across) and Carter's Flight (the flight across the water); to Muster
//            Barrows, Snuffed (barrow candles) and Long Rite (the officers' burial rite; Pyre Field keeps its twin, Pyre Tender); Keeper's
//            Carry to the Flooded Wing, Keeper Dunn's own. The Bone Wing's helmet cell held three, over traitRoll.cellMax.
//            RE-HOMED AGAIN (the designer, lane/designer-reads-1123 2026-11-23, 29-tuning-pass.md 7.8): the Slake joins the scale with no
//            pool, so Slack Water (the Slake is where the river goes slack) and Numbed (its cold bilge water) move there from Hask's Ford.
//            The Slake drops both slots (pants on the Bargeman, belts as its Rares) and serves two seats (ranger, tank); the Ford keeps
//            three Traits on two seats (melee, healer), over traitRoll.seatsMin
//   best     the seat (src/data/hunt-roles.js HUNT_ROLES) and ground it is sized on (04 guard 1)
//   tip      the tooltip, in the doc's genre style: {pct} is the rank's shown percent (GEAR_STEPS.shownPct.rank), {gain} a trade's (shownPct.tradeGain)
//   trade    a gain with a cost (#37): offense rises by GEAR_STEPS.tradeSteps and defense FALLS by traitSteps while `when` holds.
//            Net it is never over one rank's budget (tests/gear-steps.mjs GS-4). 'heal': its healing and shields fall instead
//   fixedOn  optional: { itemId: rank } for a named piece that always carries this Trait in place of a roll (the designer, lane/named-pieces
//            2026-11-23, docs/design/redesign/28-named-pieces.md outcome (b)); the item is its slot's plain piece. tests/gear-stats.mjs GSF-8
//            THE TOWER WEAPONS (the designer, lane/d-tower-chests 2026-12-10, 28-named-pieces.md section 7): every Hearth Chest weapon
//            carries its family's Trait (sword and hatchets Worrier, warhammer, bow, crossbow and wand File Breaker, staff Snuffed) at the
//            rank its key's first landing rolls (gear-steps.js maxRankAt(key.from): Bronze and Silver II, Gold and Platinum III; the floor's
//            Level is its number). tests/hunt-core/tower-weapons-play.mjs `trait` holds the rule on every row
//   does     optional: what the Trait DOES, for one that is no percent on a blow (src/core/hunt/trait-acts.js says each). Its `amounts` are the ranks'
//            sizes, shown as they are, `capPct` the most a shield of it holds, percent of max health; `when` is always and unread. What a rank
//            is worth for a carry's price is still its size's steps (gear-steps.js traitSizeOf)
//   users    optional: the seats that can use it at all (src/core/trait-roll.js), where its move and what it raises do not say
//   startMin a floor on the stock the hero STARTED THE HUNT with, for a Trait whose `when` reads running low (#36): a Trait that pays
//            for few arrows left counts only when the hunt began with at least twice that many, so packing 50 arrows never keeps it on
//
//            RE-HOMED FOR EARLY RARES (the designer, lane loot-choices 2026-12-12, /mnt/project-files/loot-choices/design-note.md): every
//            ground rolls a Rare from Level 1 (gear-steps.js rankFrom), so the six grounds under Level 45 take twelve homes, two each on
//            two seats or more: seven from the shut grounds (each keeps two seats for when it opens) and five from the open deep grounds
//            (Muster Barrows keeps six, Krell's Hold three, Pyre Field two). Mill Cellar Full Wick and Keeper's Carry (the miller's
//            candle, the cellar keeper), Millrace Sewer Floodmark and Tarred Through (the flood line, the tarred sluice gates),
//            Meadowbrook Thicket Ledge Footing and Scorched Grip, Wickstead Empty Wagon and First Rank (the hamlet's carts and its
//            watch), Mosslight Glade Soft Scale and Behind the Bar, Coppercap Warrens Barred Door and Ram's Head (the mine's doors)
//   movesTo  optional: the STAGED ground this Trait moves to the day that ground opens (the designer, lane/v0312-grounds-design
//            2026-12-14). Until then `source` stays the open ground it rolls on today, so a ground still waiting on its art never takes a
//            Trait away from the grounds players hunt. The lane that opens the ground moves the row (`source` becomes the `movesTo`, the
//            field goes): tests/content-coherence.mjs CC-9 is red the day a `movesTo` names an open ground, and CC-1 judges each staged
//            ground's pool and each home's pool as they will stand once the moves land
//            BELLSTONE CUT (the designer, 2026-12-13, one-hunt-ladder.md section 4; MOVED 2026-12-17, lane/levels-19-31, the day it opened): the new iron ground at 24-35
//            takes three of Muster Barrows' six, on the slots it drops: Last File (the shield; the deserters' last stand at the top of
//            the cut), Banded Oath (a ring made with the Cut's parts; the company's ring) and Snuffed (a weapon; the pit's lamps went
//            out when it flooded). Muster keeps File Breaker, Long Rite and Captain's Due, three seats
//            HOBB'S FELL (the designer, 2026-12-14; moves when it opens): the mithril weapon ground at 62-69 takes Early Start from the
//            Ox Road (a necklace made with the Fell's parts; the crew starts at first light) and Bailey Stand from Krell's Hold (the
//            shield; the camp's stockade), two seats (melee and tank). The Ox Road keeps Banked Coals and Bolting Team (mage, melee),
//            Krell's Hold Raised Colors and Lookout's Promise (melee, ranger)
//            THE SALTINGS (the designer, 2026-12-14; moves when it opens): the rune caster's ground at 77-88 takes File Breaker from the
//            Muster Barrows (a weapon; the priests' spirits break a file of men) and Goaded from Hask's Ford (the legs; the boilers are
//            driven at the pans), two seats (mage and melee). The Muster keeps Long Rite and Captain's Due (healer, melee), the Ford
//            Carter's Flight and Hask's Bargain (healer, melee)
//            TEN CONDITIONS THAT NEVER HELD (systems audit item 17, 2026-12-22): nine waited for a party close to death or two casters at once
//            and held on 0.0 to 2% of their seat's own blows or heals at home. Their lines moved to hold on 9 to 25% there (Steady, the
//            ground's own Level: tests/hunt-core/trait-rules.mjs home). The tenth, Bailey Stand, reads a boss: it works in Krell's Hall
//            since the old formula reads Traits (amount.js chainSteps)
// TRAITS ROLL IN v0.3.0 (lane/traits-live): the rows homed on an open ground roll as Rares (src/core/trait-roll.js); no drop table names
// them. The engine PLAYS a worn Trait (src/core/hunt/trait-rules.js: each row a rule on a conditional step of the gear slice), but only on a
// hero the server's read hands one (tests/hunt-core/trait-rules.mjs live); the Lab and the tests do too. tests/gear-steps.mjs GS-6 holds
// that only src/data/gear-steps.js imports this file (and re-exports it).
// THE VERY RARE PAIR RULE (12-targets section 8.1) is the roller's (wave 4): GEAR_STEPS.traitSlots, GEAR_STEPS.veryRareBanned and the
// keys here are its data, and GS-5 proves every slot can roll a pair of two keys.
//
// PURE ESM. Data only. Imports nothing.
// ════════════════════════════════════════════════════════════════════════

const W = (metric, op, value, subject) => Object.freeze(subject === undefined ? { metric, op, value } : { metric, op, value, subject });
const on = (effect) => W('effect_missing', 'has_effect', effect, 'target');
/* an act's rule holds always (the header's `does`) */
const ALWAYS = W('in_fight', 'eq', true);
const A = (...list) => Object.freeze(list);
/** @param {{n: number, name: string, slot: string, raises: string, key: string, source: string, seat: string, tip: string, scope?: string,
    move?: string, size?: string, trade?: boolean | 'heal', when: {metric: string, op: string, value: any, subject?: string}, fixedOn?: Record<string, number>,
    startMin?: {subject: string, value: number}, movesTo?: string, does?: string, amounts?: readonly number[], capPct?: number, users?: readonly string[]}} row  the header's fields */
const T = ({ seat, ...o }) => Object.freeze({ scope: 'self', ...o, best: Object.freeze({ seat, ground: o.source }) });

/* In the candidates doc's order (its numbers in the comments). */
export const TRAITS = Object.freeze({
  /* weapon */
  file_breaker: T({ n: 1, name: 'File Breaker', slot: 'weapon', raises: 'offense', move: 'area', key: 'crowd', source: 'muster_barrows', movesTo: 'the_saltings', seat: 'mage',
    when: W('enemies_in_aoe', 'gte', 3), tip: '+{pct}% area damage when hitting 3+ enemies',
    fixedOn: Object.freeze({ millwrights_mallet: 2, quarry_maul: 2, passing_bell_hammer: 3, hearth_masons_maul: 3,
      orchard_keepers_crossbow: 2, drovers_crossbow: 2, lychgate_crossbow: 3, flue_watch_crossbow: 3,
      fowling_bow: 2, ferrymans_bow: 2, vigil_bow: 3, steeplejacks_bow: 3,
      eelwater_javelin: 2, fordmark_javelin: 2, last_bearer_javelin: 3, plumb_line_javelin: 3,
      thatchers_scythe: 2, weir_scythe: 2, churchyard_scythe: 3, first_harvest_scythe: 3,
      knife_grinders_blades: 2, ford_lantern_blades: 2, candle_bearers_blades: 3, first_spark_blades: 3,
      lamplighters_wand: 2, chandlers_wand: 2, sextons_wand: 3, kindling_wand: 3 }) }),
  soft_scale: T({ n: 2, name: 'Soft Scale', slot: 'weapon', raises: 'offense', key: 'weakness', source: 'mosslight_glade', seat: 'ranger',
    when: W('target_weak', 'eq', true), tip: '+{pct}% damage vs targets weak to your attack' }),
  /* (measured 2026-12-23 with weapon types resisted, ten grounds, Steady) the mage's: a resisted hit is 30 to 80% of a mage's on eight of the ten, 17 to
     91% of a ranger's on nine, and 0% of a hammer's on eight. Its home asks it of the tank's sword alone */
  rams_head: T({ n: 3, name: 'Ram\'s Head', slot: 'weapon', raises: 'offense', key: 'weakness', source: 'coppercap_warrens', seat: 'mage',
    when: W('target_resists', 'eq', true), tip: '+{pct}% damage vs targets that resist your attack',
    fixedOn: Object.freeze({ ratcatchers_grimoire: 2, well_wardens_grimoire: 2, death_roll_grimoire: 3, sootbound_grimoire: 3 }) }),
  worrier: T({ n: 4, name: 'Worrier', slot: 'weapon', raises: 'offense', key: 'bleed', source: 'pyre_field', seat: 'melee_dps',
    when: on('bleed'), tip: '+{pct}% damage vs bleeding targets',
    fixedOn: Object.freeze({ westwood_hatchets: 2, raftwright_hatchets: 2, cordwood_hatchets: 3, firstfell_hatchets: 3 }) }),
  snuffed: T({ n: 5, name: 'Snuffed', slot: 'weapon', raises: 'offense', key: 'chill', scope: 'party', source: 'bellstone_cut', seat: 'melee_dps',
    when: on('chill'), tip: 'Party: +{pct}% damage vs chilled targets',
    fixedOn: Object.freeze({ bonesetters_staff: 2, old_ash_rake: 2, mourners_staff: 3, first_keepers_staff: 3 }) }),
  /* shield */
  last_file: T({ n: 6, name: 'Last File', slot: 'shield', raises: 'defense', key: 'low_hp', size: 'rarely', source: 'bellstone_cut', seat: 'tank',
    when: W('self_hp_pct', 'lt', 70), tip: '−{pct}% damage taken below 70% health' }),
  bailey_stand: T({ n: 7, name: 'Bailey Stand', slot: 'shield', raises: 'defense', key: 'boss_guard', source: 'hobbs_fell', seat: 'tank',
    when: W('target_is_boss', 'eq', true), tip: '−{pct}% damage taken vs bosses' }),
  barred_door: T({ n: 8, name: 'Barred Door', slot: 'shield', raises: 'defense', key: 'party_hurt', source: 'coppercap_warrens', seat: 'tank',
    when: W('allies_below', 'gte', 2, 'under_80'), tip: '−{pct}% damage taken while 2+ party members are below 80% health' }),
  /* body */
  tarred_through: T({ n: 9, name: 'Tarred Through', slot: 'body', raises: 'defense', key: 'casting', size: 'rarely', source: 'millrace_sewer', seat: 'melee_dps',
    when: W('enemy_casting', 'gte', 1, 'any'), tip: '−{pct}% damage taken while an enemy is casting' }),
  first_rank: T({ n: 10, name: 'First Rank', slot: 'body', raises: 'defense', key: 'fresh', source: 'wickstead', seat: 'tank',
    when: W('target_hp_pct', 'gt', 70), tip: '−{pct}% damage taken while your target is above 70% health' }),
  pyre_tender: T({ n: 11, name: 'Pyre Tender', slot: 'body', raises: 'heal', key: 'mass_heal', source: 'pyre_field', seat: 'healer',
    when: W('allies_below', 'gte', 2, 'under_70'), tip: '+{pct}% healing while 2+ party members are below 70% health',
    fixedOn: Object.freeze({ sowers_apron: 2 }) }),
  /* legs */
  empty_wagon: T({ n: 12, name: 'Empty Wagon', slot: 'pants', raises: 'heal', key: 'dry_heal', source: 'wickstead', seat: 'healer',
    when: W('self_mana_pct', 'lt', 25), tip: '+{pct}% healing below 25% mana' }),
  slack_water: T({ n: 13, name: 'Slack Water', slot: 'pants', raises: 'offense', key: 'unhurt', source: 'the_slake', seat: 'ranger',
    when: W('party_hp_pct', 'gt', 95), tip: '+{pct}% damage while the party\'s total health is above 95%' }),
  goaded: T({ n: 14, name: 'Goaded', slot: 'pants', raises: 'offense', key: 'rally', source: 'hasks_ford', movesTo: 'the_saltings', seat: 'melee_dps',
    when: W('allies_below', 'gte', 2, 'under_70'), tip: '+{pct}% damage while 2+ party members are below 70% health' }),
  /* helmet */
  keepers_carry: T({ n: 15, name: 'Keeper\'s Carry', slot: 'helmet', raises: 'heal', key: 'rescue', source: 'mill_cellar', seat: 'healer',
    when: W('ally_hp_pct', 'lt', 65, 'lowest'), tip: '+{pct}% healing on targets below 65% health',
    /* fixed on the Charwood's Collier's Hood (28-named-pieces.md (b), 2026-12-15) */
    fixedOn: Object.freeze({ colliers_hood: 3, rose_wreath: 2 }) }),
  full_wick: T({ n: 16, name: 'Full Wick', slot: 'helmet', raises: 'offense', move: 'spell', key: 'mana', size: 'rarely', source: 'mill_cellar', seat: 'mage',
    when: W('self_mana_pct', 'gt', 80), tip: '+{pct}% spell damage above 80% mana' }),
  paupers_share: T({ n: 17, name: 'Pauper\'s Share', slot: 'helmet', raises: 'defense', key: 'dry_healer', source: 'catacomb_bone_wing', seat: 'tank',
    when: W('ally_mana_pct', 'lt', 30, 'healer'), tip: '−{pct}% damage taken while your healer is below 30% mana' }),
  /* boots */
  floodmark: T({ n: 18, name: 'Floodmark', slot: 'boots', raises: 'defense', key: 'casting', size: 'rarely', source: 'millrace_sewer', seat: 'tank',
    when: W('enemy_casting', 'gte', 1, 'self'), tip: '−{pct}% damage taken while an enemy is casting on you' }),
  ledge_footing: T({ n: 19, name: 'Ledge Footing', slot: 'boots', raises: 'offense', key: 'unhurt', size: 'rarely', source: 'meadowbrook_thicket', seat: 'ranger',
    when: W('allies_below', 'eq', 0, 'under_90'), tip: '+{pct}% damage while no party member is below 90% health' }),
  carters_flight: T({ n: 20, name: 'Carter\'s Flight', slot: 'boots', raises: 'defense', key: 'retreat', source: 'hasks_ford', seat: 'healer',
    when: W('party_hp_pct', 'lt', 75), tip: '−{pct}% damage taken while the party\'s total health is below 75%' }),
  /* gloves */
  scorched_grip: T({ n: 21, name: 'Scorched Grip', slot: 'gloves', raises: 'offense', key: 'desperate', size: 'rarely', source: 'meadowbrook_thicket', seat: 'melee_dps',
    when: W('self_hp_pct', 'lt', 70), tip: '+{pct}% damage below 70% health' }),
  slate_hand: T({ n: 22, name: 'Slate Hand', slot: 'gloves', raises: 'offense', key: 'caster_hunt', source: 'carters_rest', seat: 'ranger',
    when: W('enemy_casting', 'gte', 1, 'any'), tip: '+{pct}% damage while an enemy is casting',
    fixedOn: Object.freeze({ cutters_mitts: 1 }) }),
  behind_the_bar: T({ n: 23, name: 'Behind the Bar', slot: 'gloves', raises: 'heal', key: 'self_mend', size: 'rarely', source: 'mosslight_glade', seat: 'healer',
    when: W('self_hp_pct', 'lt', 75), tip: '+{pct}% healing while below 75% health' }),
  /* belt */
  banked_coals: T({ n: 24, name: 'Banked Coals', slot: 'belt', raises: 'offense', move: 'spell', key: 'mana', source: 'ox_road', seat: 'mage',
    when: W('self_mana_pct', 'lt', 30), tip: '+{pct}% spell damage below 30% mana' }),
  numbed: T({ n: 25, name: 'Numbed', slot: 'belt', raises: 'defense', key: 'status_guard', source: 'the_slake', seat: 'tank',
    when: on('chill'), tip: '−{pct}% damage taken from chilled enemies' }),
  long_rite: T({ n: 26, name: 'Long Rite', slot: 'belt', raises: 'heal', key: 'mass_heal', source: 'muster_barrows', seat: 'healer',
    when: W('party_hp_pct', 'lt', 80), tip: '+{pct}% healing while the party\'s total health is below 80%' }),
  /* cape */
  captains_due: T({ n: 27, name: 'Captain\'s Due', slot: 'cape', raises: 'offense', key: 'boss', source: 'muster_barrows', seat: 'melee_dps',
    when: W('target_is_boss', 'eq', true), tip: '+{pct}% damage vs bosses',
    /* a named piece that always carries it, at this rank (docs/design/redesign/28-named-pieces.md (b)): the Barrow-King's Mantle */
    fixedOn: Object.freeze({ barrowking_mantle: 1 }) }),
  raised_colors: T({ n: 28, name: 'Raised Colors', slot: 'cape', raises: 'offense', key: 'boss', scope: 'party', source: 'krells_hold', seat: 'melee_dps',
    when: W('target_is_boss', 'eq', true), tip: 'Party: +{pct}% damage vs bosses' }),
  crag_shelter: T({ n: 29, name: 'Crag Shelter', slot: 'cape', raises: 'defense', key: 'dry_guard', source: 'wyvern_roost', seat: 'healer',
    when: W('self_mana_pct', 'lt', 30), tip: '−{pct}% damage taken below 30% mana' }),
  /* necklace */
  lime_pit: T({ n: 30, name: 'Lime Pit', slot: 'necklace', raises: 'offense', key: 'poison', source: 'catacomb_flooded_wing', seat: 'mage',
    when: on('sickness'), tip: '+{pct}% damage vs Sick targets' }),
  dunns_warning: T({ n: 31, name: 'Dunn\'s Warning', slot: 'necklace', raises: 'heal', key: 'forewarn', source: 'catacomb_bone_wing', seat: 'healer',
    when: W('enemy_casting', 'gte', 1, 'any'), tip: '+{pct}% healing while an enemy is casting' }),
  early_start: T({ n: 32, name: 'Early Start', slot: 'necklace', raises: 'offense', key: 'fresh', source: 'hobbs_fell', seat: 'melee_dps',
    when: W('target_hp_pct', 'gt', 70), tip: '+{pct}% damage vs targets above 70% health' }),
  /* ring */
  banded_oath: T({ n: 33, name: 'Banded Oath', slot: 'ring', raises: 'defense', key: 'party_hurt', size: 'synergyParty', scope: 'party', source: 'bellstone_cut', seat: 'tank',
    when: W('allies_below', 'gte', 1, 'under_70'), tip: 'Party: −{pct}% damage taken while any party member is below 70% health' }),
  lookouts_promise: T({ n: 34, name: 'Lookout\'s Promise', slot: 'ring', raises: 'offense', key: 'cover', source: 'krells_hold', seat: 'ranger',
    when: W('ally_hp_pct', 'lt', 70, 'tank'), tip: '+{pct}% damage while your tank is below 70% health' }),
  full_cellar: T({ n: 35, name: 'Full Cellar', slot: 'ring', raises: 'heal', key: 'mana', source: 'carters_rest', seat: 'healer',
    when: W('self_mana_pct', 'gt', 80), tip: '+{pct}% healing above 80% mana' }),
  bottom_of_the_quiver: T({ n: 36, name: 'Bottom of the Quiver', slot: 'ring', raises: 'offense', move: 'ranged', key: 'quiver', source: 'wyvern_roost', seat: 'ranger',
    when: W('item_qty', 'lte', 50, 'ammo'), startMin: Object.freeze({ subject: 'ammo', value: 100 }),
    tip: '+{pct}% ranged damage with 50 or fewer arrows left, if you started the hunt with 100+' }),
  hasks_bargain: T({ n: 37, name: 'Hask\'s Bargain', slot: 'ring', raises: 'offense', key: 'bargain', source: 'hasks_ford', seat: 'melee_dps', trade: true,
    when: W('self_hp_pct', 'lt', 90), tip: '+{gain}% damage below 90% health, but +{pct}% damage taken' }),
  /* earrings */
  stair_bearer: T({ n: 38, name: 'Stair Bearer', slot: 'earrings', raises: 'heal', key: 'rescue', source: 'catacomb_bone_wing', seat: 'healer',
    when: W('ally_hp_pct', 'lt', 50, 'tank'), tip: '+{pct}% healing on your tank below 50% health' }),
  bolting_team: T({ n: 39, name: 'Bolting Team', slot: 'earrings', raises: 'offense', key: 'rally', source: 'the_icehouse', movesTo: 'ox_road', seat: 'melee_dps',
    when: W('party_hp_pct', 'lt', 85), tip: '+{pct}% damage while the party\'s total health is below 85%' }),
  sour_vault: T({ n: 40, name: 'Sour Vault', slot: 'earrings', raises: 'defense', key: 'status_guard', source: 'catacomb_flooded_wing', seat: 'tank',
    when: on('sickness'), tip: '−{pct}% damage taken from Sick enemies' }),
  /* THE ICEHOUSE (the designer, 2026-12-15, next-grounds-2026-12-15.md section 2): the steel ground at 45-54 drops helmets and boots, so
     its two are a tank's boots and a mage's helmet. Packed ice holds until it cracks; a clear head is one no monster is casting at */
  packed_ice: T({ n: 41, name: 'Packed Ice', slot: 'boots', raises: 'defense', key: 'whole', source: 'the_icehouse', seat: 'tank',
    when: W('self_hp_pct', 'gt', 90), tip: '−{pct}% damage taken while above 90% health' }),
  clear_head: T({ n: 42, name: 'Clear Head', slot: 'helmet', raises: 'offense', key: 'clear', source: 'the_icehouse', seat: 'mage',
    when: W('enemy_casting', 'eq', 0, 'self'), tip: '+{pct}% damage while no monster is casting at you' }),
  /* THE ASH GARDENS (the designer, 2026-12-15, next-grounds-2026-12-15.md section 3): the rune ground at 90-99 drops bodies, legs, swords and
     hatchets, so its two are a sword's weapon and a tank's legs. A pruning cut finishes what is already cut back; deep roots hold while the
     party is hurt */
  pruning_cut: T({ n: 43, name: 'Pruning Cut', slot: 'weapon', raises: 'offense', key: 'prune', source: 'ash_gardens', seat: 'melee_dps',
    when: W('target_hp_pct', 'lt', 50), tip: '+{pct}% damage vs targets below 50% health',
    /* the Tower's swords (2026-12-23; they carried Worrier): no sword ability bleeds, so Worrier waited on a hatchets hero in the party, and the
       starting party has none. Half of every fight is under half health, in any party */
    fixedOn: Object.freeze({ palisade_sword: 2, tollkeepers_sword: 2, bierguard_sword: 3, coalbearers_sword: 3 }) }),
  deep_roots: T({ n: 44, name: 'Deep Roots', slot: 'pants', raises: 'defense', key: 'rooted', source: 'ash_gardens', seat: 'tank',
    when: W('allies_below', 'gte', 1, 'under_70'), tip: '−{pct}% damage taken while any party member is below 70% health' }),
  /* THE FIVE GROUNDS FOR THE LAST ART POOL (the designer, 2026-12-15; the rules review: all 40 were homed and 17 grounds sat at two, so
     each new ground gets two new Traits on slots its tier base drops, on two seats). Staged with their grounds */
  long_draw: T({ n: 45, name: 'Long Draw', slot: 'weapon', raises: 'offense', move: 'ranged', key: 'fresh', source: 'the_tanyards', seat: 'ranger',
    when: W('target_hp_pct', 'gt', 70), tip: '+{pct}% ranged damage vs targets above 70% health' }),
  liquor_soak: T({ n: 46, name: 'Liquor Soak', slot: 'boots', raises: 'defense', key: 'soak', source: 'the_tanyards', seat: 'tank',
    when: W('last_move', 'eq', 'challenge'), tip: '−{pct}% damage taken between Challenge and your next ability' }),
  slaked_lime: T({ n: 47, name: 'Slaked Lime', slot: 'gloves', raises: 'offense', move: 'spell', key: 'weakness', source: 'lime_kilns', seat: 'mage',
    when: W('target_weak', 'eq', true), tip: '+{pct}% spell damage vs targets weak to it' }),
  kiln_watch: T({ n: 48, name: 'Kiln Watch', slot: 'helmet', raises: 'heal', key: 'mass_heal', source: 'lime_kilns', seat: 'healer',
    when: W('party_hp_pct', 'lt', 87), tip: '+{pct}% healing while the party\'s total health is below 87%' }),
  bog_footing: T({ n: 49, name: 'Bog Footing', slot: 'pants', raises: 'defense', key: 'low_hp', source: 'sallow_moss', seat: 'tank',
    when: W('self_hp_pct', 'lt', 70), tip: '−{pct}% damage taken below 70% health' }),
  drowned_oath: T({ n: 50, name: 'Drowned Oath', slot: 'belt', raises: 'offense', key: 'rally', source: 'sallow_moss', seat: 'melee_dps',
    when: W('allies_below', 'gte', 1, 'under_65'), tip: '+{pct}% damage while any party member is below 65% health' }),
  candle_stub: T({ n: 51, name: 'Candle Stub', slot: 'body', raises: 'heal', key: 'rescue', source: 'cobalt_delvings', seat: 'healer',
    when: W('ally_hp_pct', 'lt', 65, 'lowest'), tip: '+{pct}% healing on targets below 65% health' }),
  seam_sense: T({ n: 52, name: 'Seam Sense', slot: 'gloves', raises: 'offense', key: 'execute', source: 'cobalt_delvings', seat: 'ranger',
    when: W('target_hp_pct', 'lt', 30), tip: '+{pct}% damage vs targets below 30% health' }),
  hangmans_knot: T({ n: 53, name: 'Hangman\'s Knot', slot: 'shield', raises: 'defense', key: 'party_hurt', source: 'gallowgate', seat: 'tank',
    when: W('allies_below', 'gte', 1, 'under_70'), tip: '−{pct}% damage taken while any party member is below 70% health' }),
  short_drop: T({ n: 54, name: 'Short Drop', slot: 'body', raises: 'offense', key: 'desperate', source: 'gallowgate', seat: 'melee_dps',
    when: W('self_hp_pct', 'lt', 75), tip: '+{pct}% damage while below 75% health' }),
  /* THE THREE GROUNDS AFTER (the designer, 2026-12-15, next-grounds-2026-12-15.md: six new Traits, two a ground, on slots each ground
     drops, no moves). THE CHARWOOD's two. The first weapon Trait that raises healing: Smolder's Poker carries it fixed (a healer's
     staff, review row 11), and a healer's plain staff rolls it there. Collier's Hood, the second chase, carries the Mill Cellar's
     rescue rule fixed at its top rank */
  damped_down: T({ n: 55, name: 'Damped Down', slot: 'weapon', raises: 'heal', key: 'forewarn', source: 'charwood', seat: 'healer',
    when: W('enemy_casting', 'gte', 1, 'any'), tip: '+{pct}% healing while an enemy is casting',
    fixedOn: Object.freeze({ smolders_poker: 3 }) }),
  ash_walker: T({ n: 56, name: 'Ash Walker', slot: 'boots', raises: 'defense', key: 'last_embers', source: 'charwood', seat: 'tank',
    when: W('target_hp_pct', 'lt', 20), tip: '−{pct}% damage taken while your target is below 20% health' }),
  /* ONE TRAIT A SEAT ON THE SIX GROUNDS UNDER LEVEL 40 (the designer, lane/hunt-drops 2026-12-20, Tyler's approved drops redesign): each
     ground held two, so three of a four's heroes found nothing of their own there for their first weeks. Eighteen new rules fill the empty
     seats: Mill Cellar, Meadowbrook Thicket, Millrace Sewer, Wickstead, Mosslight Glade and Bellstone Cut each hold five. Every condition is
     one a party of that Level meets, and none is the resting state of a healthy party */
  low_beam: T({ n: 57, name: 'Low Beam', slot: 'helmet', raises: 'defense', key: 'last_blows', source: 'mill_cellar', seat: 'tank',
    when: W('target_hp_pct', 'lt', 50), tip: '−{pct}% damage taken while your target is below 50% health' }),
  rat_catcher: T({ n: 58, name: 'Rat Catcher', slot: 'helmet', raises: 'offense', key: 'execute', source: 'mill_cellar', seat: 'melee_dps',
    when: W('target_hp_pct', 'lt', 40), tip: '+{pct}% damage vs targets below 40% health' }),
  held_stair: T({ n: 59, name: 'Held Stair', slot: 'helmet', raises: 'offense', key: 'cover', size: 'synergy', source: 'mill_cellar', seat: 'ranger',
    when: W('ally_hp_pct', 'lt', 70, 'tank'), tip: '+{pct}% damage while your tank is below 70% health' }),
  /* (2026-12-23: two under 80% read 4% of a tank's hits once every weapon type had its own heal or shield, one under 70% reads 16 to 21%) */
  den_watch: T({ n: 60, name: 'Den Watch', slot: 'body', raises: 'defense', key: 'pack_loose', size: 'synergy', source: 'meadowbrook_thicket', seat: 'tank',
    when: W('allies_below', 'gte', 1, 'under_70'), tip: '−{pct}% damage taken while any party member is below 70% health' }),
  scatter_the_pack: T({ n: 61, name: 'Scatter the Pack', slot: 'helmet', raises: 'offense', move: 'spell', key: 'fresh', source: 'meadowbrook_thicket', seat: 'mage',
    when: W('target_hp_pct', 'gt', 60), tip: '+{pct}% spell damage vs targets above 60% health' }),
  briar_salve: T({ n: 62, name: 'Briar Salve', slot: 'pants', raises: 'heal', key: 'rescue', source: 'meadowbrook_thicket', seat: 'healer',
    when: W('ally_hp_pct', 'lt', 70, 'tank'), tip: '+{pct}% healing on your tank below 70% health' }),
  sluice_rush: T({ n: 63, name: 'Sluice Rush', slot: 'pants', raises: 'offense', key: 'rally', source: 'millrace_sewer', seat: 'melee_dps',
    when: W('party_hp_pct', 'lt', 90), tip: '+{pct}% damage while the party\'s total health is below 90%' }),
  down_the_drain: T({ n: 64, name: 'Down the Drain', slot: 'helmet', raises: 'offense', move: 'spell', key: 'execute', source: 'millrace_sewer', seat: 'mage',
    when: W('target_hp_pct', 'lt', 50), tip: '+{pct}% spell damage vs targets below 50% health' }),
  high_and_dry: T({ n: 65, name: 'High and Dry', slot: 'body', raises: 'heal', key: 'dry_heal', source: 'millrace_sewer', seat: 'healer',
    when: W('self_mana_pct', 'lt', 40), tip: '+{pct}% healing below 40% mana' }),
  hue_and_cry: T({ n: 66, name: 'Hue and Cry', slot: 'boots', raises: 'offense', key: 'rally', size: 'synergy', source: 'wickstead', seat: 'melee_dps',
    when: W('allies_below', 'gte', 1, 'under_70'), tip: '+{pct}% damage while any party member is below 70% health' }),
  hayloft: T({ n: 67, name: 'Hayloft', slot: 'helmet', raises: 'offense', key: 'mark', size: 'synergy', source: 'wickstead', seat: 'ranger',
    when: W('target_marked', 'eq', true), tip: '+{pct}% damage vs marked targets' }),
  low_lamp: T({ n: 68, name: 'Low Lamp', slot: 'belt', raises: 'offense', move: 'spell', key: 'mana', source: 'wickstead', seat: 'mage',
    when: W('self_mana_pct', 'lt', 50), tip: '+{pct}% spell damage below 50% mana' }),
  stand_between: T({ n: 69, name: 'Stand Between', slot: 'shield', raises: 'defense', key: 'party_hurt', size: 'synergy', source: 'mosslight_glade', seat: 'tank',
    when: W('allies_below', 'gte', 1, 'under_70'), tip: '−{pct}% damage taken while any party member is below 70% health' }),
  last_light: T({ n: 70, name: 'Last Light', slot: 'boots', raises: 'offense', key: 'dry_healer', source: 'mosslight_glade', seat: 'melee_dps',
    when: W('ally_mana_pct', 'lt', 50, 'healer'), tip: '+{pct}% damage while your healer is below 50% mana' }),
  spore_dust: T({ n: 71, name: 'Spore Dust', slot: 'helmet', raises: 'offense', key: 'poison', size: 'synergy', source: 'mosslight_glade', seat: 'mage',
    when: on('sickness'), tip: '+{pct}% damage vs Sick targets' }),
  covering_shot: T({ n: 72, name: 'Covering Shot', slot: 'body', raises: 'offense', key: 'cover', size: 'synergy', source: 'bellstone_cut', seat: 'ranger',
    when: W('ally_hp_pct', 'lt', 75, 'tank'), tip: '+{pct}% damage while your tank is below 75% health' }),
  first_blast: T({ n: 73, name: 'First Blast', slot: 'helmet', raises: 'offense', move: 'spell', key: 'fresh', source: 'bellstone_cut', seat: 'mage',
    when: W('target_hp_pct', 'gt', 70), tip: '+{pct}% spell damage vs targets above 70% health' }),
  field_dressing: T({ n: 74, name: 'Field Dressing', slot: 'pants', raises: 'heal', key: 'rescue', size: 'synergy', source: 'bellstone_cut', seat: 'healer',
    when: W('ally_hp_pct', 'lt', 65, 'tank'), tip: '+{pct}% healing on your tank below 65% health' }),
  /* QUICKTHORN MAZE's five (the designer, 2026-12-23), one a seat as every ground under Level 40, in a gardener's words. Three sit on
     jewelry (the ring, the necklace, the earrings), which no ground under Level 24 gives a home, so a hero of 18 finds a first blue one here */
  first_bloom: T({ n: 75, name: 'First Bloom', slot: 'ring', raises: 'offense', key: 'fresh', source: 'quickthorn_maze', seat: 'ranger',
    when: W('target_hp_pct', 'gt', 65), tip: '+{pct}% damage vs targets above 65% health' }),
  evergreen: T({ n: 76, name: 'Evergreen', slot: 'necklace', raises: 'heal', key: 'mass_heal', size: 'synergy', source: 'quickthorn_maze', seat: 'healer',
    when: W('allies_below', 'gte', 2, 'under_80'), tip: '+{pct}% healing while 2+ party members are below 80% health' }),
  deadheading: T({ n: 77, name: 'Deadheading', slot: 'gloves', raises: 'offense', key: 'execute', source: 'quickthorn_maze', seat: 'melee_dps',
    when: W('target_hp_pct', 'lt', 30), tip: '+{pct}% damage vs targets below 30% health' }),
  high_hedge: T({ n: 78, name: 'High Hedge', slot: 'belt', raises: 'defense', key: 'fresh', source: 'quickthorn_maze', seat: 'tank',
    when: W('target_hp_pct', 'gt', 60), tip: '−{pct}% damage taken while your target is above 60% health' }),
  hard_frost: T({ n: 79, name: 'Hard Frost', slot: 'earrings', raises: 'offense', move: 'spell', key: 'execute', source: 'quickthorn_maze', seat: 'mage',
    when: W('target_hp_pct', 'lt', 40), tip: '+{pct}% spell damage vs targets below 40% health' }),
  /* THE GREENFIRE SMELTER's five (the designer, 2026-12-23), one a seat, in a foundry's words */
  quench: T({ n: 80, name: 'Quench', slot: 'necklace', raises: 'offense', move: 'spell', key: 'chill', source: 'greenfire_smelter', seat: 'mage',
    when: on('chill'), tip: '+{pct}% spell damage vs chilled targets' }),
  slag_skin: T({ n: 81, name: 'Slag Skin', slot: 'cape', raises: 'defense', key: 'low_hp', source: 'greenfire_smelter', seat: 'tank',
    when: W('self_hp_pct', 'lt', 75), tip: '−{pct}% damage taken below 75% health' }),
  strike_hot: T({ n: 82, name: 'Strike Hot', slot: 'ring', raises: 'offense', key: 'fresh', source: 'greenfire_smelter', seat: 'melee_dps',
    when: W('target_hp_pct', 'gt', 65), tip: '+{pct}% damage vs targets above 65% health',
    fixedOn: Object.freeze({ smelters_ring: 2 }) }),
  rising_heat: T({ n: 83, name: 'Rising Heat', slot: 'boots', raises: 'offense', key: 'caster_hunt', source: 'greenfire_smelter', seat: 'ranger',
    when: W('enemy_casting', 'gte', 1, 'any'), tip: '+{pct}% damage while an enemy is casting' }),
  long_burn: T({ n: 84, name: 'Long Burn', slot: 'gloves', raises: 'heal', key: 'rescue', source: 'greenfire_smelter', seat: 'healer',
    when: W('ally_hp_pct', 'lt', 65, 'lowest'), tip: '+{pct}% healing on targets below 65% health' }),
  /* EIGHT FOR LEVELS 32 TO 50 (the designer, 2026-12-23; the owner's words: "these synergy traits ... should naturally have a higher weighted
     bonus"), each for one build: a weapon type's own ability, a party member's, or a hero left to its own target */
  red_vein: T({ n: 85, name: 'Red Vein', slot: 'gloves', raises: 'offense', key: 'bleed', size: 'synergy6', source: 'coppercap_warrens', seat: 'melee_dps',
    when: W('target_stacks', 'gte', 2, 'bleed'), tip: '+{pct}% damage vs targets with 2+ Bleed stacks' }),
  cracked_ore: T({ n: 86, name: 'Cracked Ore', slot: 'boots', raises: 'offense', key: 'broken', size: 'synergy7', source: 'coppercap_warrens', seat: 'ranger',
    when: on('armor_break'), tip: '+{pct}% damage vs targets with Armor Break' }),
  pit_prop: T({ n: 87, name: 'Pit Prop', slot: 'pants', raises: 'offense', key: 'shielded', size: 'synergyParty', scope: 'party', source: 'coppercap_warrens', seat: 'healer',
    when: W('shielded', 'eq', true), tip: 'Party: +{pct}% damage while Shielded' }),
  crowded_ford: T({ n: 88, name: 'Crowded Ford', slot: 'shield', raises: 'offense', key: 'held_crowd', size: 'synergy7Late', source: 'hasks_ford', seat: 'tank',
    when: W('attackers', 'gte', 6), tip: '+{pct}% damage while attacked by 6+ enemies' }),
  pike_wall: T({ n: 89, name: 'Pike Wall', slot: 'necklace', raises: 'offense', key: 'shielded', size: 'synergy7Late', source: 'hasks_ford', seat: 'mage',
    when: W('own_shield', 'eq', true), tip: '+{pct}% damage while protected by your own shield spell' }),
  thaw: T({ n: 90, name: 'Thaw', slot: 'pants', raises: 'offense', key: 'burn', size: 'synergy6Late', source: 'the_icehouse', seat: 'melee_dps',
    when: W('on_fire', 'eq', true), tip: '+{pct}% damage vs burning targets' }),
  clean_break: T({ n: 91, name: 'Clean Break', slot: 'body', raises: 'offense', key: 'alone', size: 'synergy5Late', source: 'the_icehouse', seat: 'ranger',
    when: W('own_alone', 'eq', true), tip: '+{pct}% damage vs your target while no ally attacks it' }),
  thin_ice: T({ n: 92, name: 'Thin Ice', slot: 'body', raises: 'offense', key: 'thin', source: 'the_icehouse', seat: 'healer', trade: 'heal',
    when: W('in_fight', 'eq', true), tip: '+{gain}% damage, but −{pct}% healing' }),
  /* EIGHT THAT CHANGE HOW A FIGHT PLAYS (the owner, 2026-12-24, from the audit of 17). Six DO something in place of raising a blow; the two that raise
     one are synergy Traits: a second hero in the front row, and a monster the party's tank hauled in. MEASURED before they were written: a
     whole extra tile at 92% damage was worth 26 to 40% to Axes, so the outer tile takes a share instead */
  shoulder_to_shoulder: T({ n: 93, name: 'Shoulder to Shoulder', slot: 'body', raises: 'defense', key: 'front_pair', size: 'synergy', source: 'krells_hold', seat: 'tank',
    users: A('tank', 'melee_dps', 'skirmisher'), when: W('front_pair', 'eq', true), tip: '−{pct}% damage taken while another hero stands in the front row with you' }),
  haul_in: T({ n: 94, name: 'Haul In', slot: 'gloves', raises: 'offense', key: 'haul', size: 'synergyParty', scope: 'party', source: 'the_slake', seat: 'tank',
    users: A('tank', 'melee_dps'), when: W('hauled', 'eq', true), tip: 'Party: +{pct}% damage vs enemies you Challenged or pulled in the last 4s' }),
  brimful: T({ n: 95, name: 'Brimful', slot: 'body', raises: 'defense', key: 'overheal', source: 'the_slake', seat: 'healer',
    does: 'overheal', amounts: A(8, 12, 16), when: ALWAYS, tip: 'Healing past full health becomes a shield of up to {pct}% max health' }),
  spare_bolt: T({ n: 96, name: 'Spare Bolt', slot: 'weapon', raises: 'offense', move: 'ranged', key: 'repeat', source: 'krells_hold', seat: 'ranger',
    does: 'repeat', amounts: A(12, 9, 7), when: ALWAYS, tip: 'After every {pct} basic shots that hit, fires an extra shot that also uses ammo' }),
  crust_of_ice: T({ n: 97, name: 'Crust of Ice', slot: 'boots', raises: 'defense', key: 'crust', source: 'the_icehouse', seat: 'melee_dps',
    does: 'crust', amounts: A(5, 7.5, 10), capPct: 5, when: ALWAYS, tip: '{pct}% of damage dealt becomes a shield of up to 5% max health' }),
  wide_embers: T({ n: 98, name: 'Wide Embers', slot: 'gloves', raises: 'offense', move: 'area', key: 'wide', source: 'pyre_field', seat: 'mage',
    does: 'wide', amounts: A(10, 15, 20), when: ALWAYS, tip: 'Area abilities also deal {pct}% of their damage 1 tile farther out' }),
  lingering_wounds: T({ n: 99, name: 'Lingering Wounds', slot: 'pants', raises: 'offense', key: 'linger', source: 'the_tanyards', seat: 'melee_dps',
    users: A('melee_dps', 'ranger', 'skirmisher'), does: 'linger', amounts: A(15, 20, 25), when: ALWAYS, tip: 'Bleeds, burns and poisons last {pct}% longer' }),
  reciprocity: T({ n: 100, name: 'Reciprocity', slot: 'necklace', raises: 'heal', key: 'give_back', source: 'lime_kilns', seat: 'healer',
    does: 'give_back', amounts: A(4, 5, 6), when: ALWAYS, tip: 'Healing or shielding another hero heals you for {pct}% of it' }),
  /* SIXTEEN FOR THE EIGHT GROUNDS THAT STOPPED AT TWO (the designer, 2026-12-24): from the Pyre Field to Gallowgate a pool held two Traits, so a
     cache or a night's Rares gave the same two over and over, and two of a four's heroes found nothing of their own. Two each, for the seats
     each ground left out. No new condition: every rule is one an earlier Trait already taught, on a slot its seat could not chase before */
  smoke_sight: T({ n: 101, name: 'Smoke Sight', slot: 'earrings', raises: 'offense', move: 'ranged', key: 'execute', source: 'pyre_field', seat: 'ranger',
    when: W('target_hp_pct', 'lt', 50), tip: '+{pct}% ranged damage vs targets below 50% health' }),
  ash_collar: T({ n: 102, name: 'Ash Collar', slot: 'necklace', raises: 'defense', key: 'retreat', source: 'pyre_field', seat: 'tank',
    when: W('party_hp_pct', 'lt', 75), tip: '−{pct}% damage taken while the party\'s total health is below 75%' }),
  fresh_ash: T({ n: 103, name: 'Fresh Ash', slot: 'boots', raises: 'offense', move: 'spell', key: 'fresh', source: 'ash_gardens', seat: 'mage',
    when: W('target_hp_pct', 'gt', 70), tip: '+{pct}% spell damage vs targets above 70% health' }),
  watering_round: T({ n: 104, name: 'Watering Round', slot: 'ring', raises: 'heal', key: 'mass_heal', source: 'ash_gardens', seat: 'healer',
    when: W('allies_below', 'gte', 2, 'under_70'), tip: '+{pct}% healing while 2+ party members are below 70% health' }),
  spent_liquor: T({ n: 105, name: 'Spent Liquor', slot: 'cape', raises: 'offense', move: 'spell', key: 'mana', source: 'the_tanyards', seat: 'mage',
    when: W('self_mana_pct', 'lt', 50), tip: '+{pct}% spell damage below 50% mana' }),
  stitched_hide: T({ n: 106, name: 'Stitched Hide', slot: 'belt', raises: 'heal', key: 'rescue', source: 'the_tanyards', seat: 'healer',
    when: W('ally_hp_pct', 'lt', 65, 'tank'), tip: '+{pct}% healing on your tank below 65% health' }),
  walled_in: T({ n: 107, name: 'Walled In', slot: 'shield', raises: 'defense', key: 'fresh', source: 'lime_kilns', seat: 'tank',
    when: W('target_hp_pct', 'gt', 60), tip: '−{pct}% damage taken while your target is above 60% health' }),
  chalk_line: T({ n: 108, name: 'Chalk Line', slot: 'belt', raises: 'offense', key: 'cover', source: 'lime_kilns', seat: 'ranger',
    when: W('ally_hp_pct', 'lt', 70, 'tank'), tip: '+{pct}% damage while your tank is below 70% health' }),
  going_under: T({ n: 109, name: 'Going Under', slot: 'ring', raises: 'offense', move: 'spell', key: 'execute', source: 'sallow_moss', seat: 'mage',
    when: W('target_hp_pct', 'lt', 40), tip: '+{pct}% spell damage vs targets below 40% health' }),
  throw_line: T({ n: 110, name: 'Throw Line', slot: 'boots', raises: 'heal', key: 'rescue', source: 'sallow_moss', seat: 'healer',
    when: W('ally_hp_pct', 'lt', 65, 'lowest'), tip: '+{pct}% healing on targets below 65% health' }),
  green_wood: T({ n: 111, name: 'Green Wood', slot: 'pants', raises: 'offense', move: 'spell', key: 'fresh', source: 'charwood', seat: 'mage',
    when: W('target_hp_pct', 'gt', 60), tip: '+{pct}% spell damage vs targets above 60% health' }),
  splitting_wedge: T({ n: 112, name: 'Splitting Wedge', slot: 'belt', raises: 'offense', key: 'execute', source: 'charwood', seat: 'melee_dps',
    when: W('target_hp_pct', 'lt', 40), tip: '+{pct}% damage vs targets below 40% health' }),
  timbered_back: T({ n: 113, name: 'Timbered Back', slot: 'cape', raises: 'defense', key: 'party_hurt', source: 'cobalt_delvings', seat: 'tank',
    when: W('allies_below', 'gte', 1, 'under_70'), tip: '−{pct}% damage taken while any party member is below 70% health' }),
  thin_seam: T({ n: 114, name: 'Thin Seam', slot: 'shield', raises: 'offense', move: 'spell', key: 'execute', source: 'cobalt_delvings', seat: 'mage',
    when: W('target_hp_pct', 'lt', 50), tip: '+{pct}% spell damage vs targets below 50% health' }),
  night_work: T({ n: 115, name: 'Night Work', slot: 'earrings', raises: 'offense', key: 'rally', source: 'gallowgate', seat: 'mage',
    when: W('allies_below', 'gte', 1, 'under_70'), tip: '+{pct}% damage while any party member is below 70% health' }),
  cut_down: T({ n: 116, name: 'Cut Down', slot: 'necklace', raises: 'heal', key: 'rescue', source: 'gallowgate', seat: 'healer',
    when: W('ally_hp_pct', 'lt', 65, 'lowest'), tip: '+{pct}% healing on targets below 65% health' }),
  last_muster: T({ n: 117, name: 'Last Muster', slot: 'necklace', raises: 'offense', move: 'ranged', key: 'execute', source: 'muster_barrows', seat: 'ranger',
    when: W('target_hp_pct', 'lt', 50), tip: '+{pct}% ranged damage vs targets below 50% health' }),
  burial_detail: T({ n: 118, name: 'Burial Detail', slot: 'gloves', raises: 'defense', key: 'last_blows', source: 'muster_barrows', seat: 'tank',
    when: W('target_hp_pct', 'lt', 50), tip: '−{pct}% damage taken while your target is below 50% health' }),
});

/** The Traits that roll on `source` (a ground's pool, 02 package 2: "chasing a Trait means choosing a ground"). */
export const traitPool = (source) => Object.freeze(Object.keys(TRAITS).filter((id) => TRAITS[id].source === source));
