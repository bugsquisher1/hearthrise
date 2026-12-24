// ════════════════════════════════════════════════════════════════════════
// src/data/roads.js — THE TALENTS OF EVERY WEAPON TYPE AND THE HEARTH, AS DATA ROWS (owner approved 2026-12-23).
//
// A HERO BUILDS TWO THINGS. The Hearth is every hero's: six attributes of ten ranks, enough points for three. The Roads belong to the
// weapon type in hand: three to each, twelve steps long, and a hero goes past the seventh step on one of them (a second from Level 100).
//
// A ROAD'S TWELVE STEPS (STEPS below): three ranks, a pick of two, three ranks, a pick of two, three ranks, the Vow. Each rank gives the
// Road's own `rank`. A Vow is strong and carries a cost that always bites.
//
// AN EFFECT is { k, bp, type? }: `k` a row of EFFECTS (whom it reaches, which way is good, when it holds), `bp` hundredths of a percent.
//   type     (k 'type' alone) THE KIND OF ABILITY it raises (src/data/abilities.js ABILITY_TYPES, or 'area_rune' for the two together),
//            never an ability by name: a swap on the bar inside a type never wastes a point
//
// THESE ARE THEIR OWN TOTAL (src/core/hunt/road-rows.js): plain shares beside the step ledger, never inside a Trait's or a meal's cap.
// Shares of one kind add up; own, party and monster shares multiply; LIMITS hold each.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const ROAD_RULES = Object.freeze({
  /* THE SWITCH, the server's (hr_talent_config.live): off, no hero is handed a Talent and every verb answers talents_closed. */
  live: true,
  /* the Levels that give a point, for the guides and the Path (src/data/the-path.js): every one to `steadyTo`, then fewer
     (core/roads.js pointsAt, held equal by tests/hunt-core/roads.mjs) */
  opensAt: 2,
  steadyTo: 53,
  pointLevels: Object.freeze(Array.from({ length: 999 }, (_, i) => i + 2)
    .filter((L) => L <= 53 || (L <= 61 ? L % 2 === 1 || L === 60 : L <= 200 ? L % 5 === 0 : L % 25 === 0))),
  hearthMax: 10,          // ranks an attribute holds; more on it are Bonus Ranks
  favoredLevel: 20,       // the Favored Enemy opens
  vowLevel: 30,           // the first Vow
  secondRoadLevel: 100,   // a second Road past `half`, and
  secondVowLevel: 200,    // its Vow
  half: 7,                // steps every Road may be walked; past them is a hero's main Road
  /* the points a hero of the first sixty Levels gathers: a Road Point every even Level, a Hearth Point every odd one from 3 */
  roadPoints: 26,
  hearthPoints: 30,
  /* A BONUS RANK is a point past a full line. n of them are worth top x n / (n + halfway) ranks: 1, 1.67, 2.14 ... never `bonusTop` */
  bonusTop: 5,
  bonusHalfway: 4,
  /* from `bothFrom`, one pick of two more keeps both of its Talents every hundred Levels, at most `bothMax` (Level 700) */
  bothFrom: 300,
  bothEvery: 100,
  bothMax: 5,
  /* a hero pays to MAKE a build, never to go back to one: this many new builds a weapon type are free, then each costs a reset */
  newBuildsFree: 3,
  savedBuildsMax: 32,
});

/* THE STEPS OF A ROAD, in the order they are walked */
export const STEPS = Object.freeze(['rank', 'rank', 'rank', 'c1', 'rank', 'rank', 'rank', 'c2', 'rank', 'rank', 'rank', 'vow']);

/* WHERE A CONDITION'S LINE IS (road-rows.js reads it at every blow and heal), permille of Health; crowd and pack are monsters.
   Not one sits under half Health: under 2% of the hits a hero takes land there (measured, 2026-12-23). */
export const LINES = Object.freeze({ wounded: 800, healthy: 800, low: 350, fresh: 800, mend: 700, crowd: 4, pack: 3 });

/* THE MOST TALENTS MAY DO, hundredths of a percent. The last three count every source on the party (statuses, Signatures and Talents). */
export const LIMITS = Object.freeze({ taken: 3500, healIn: 3000, mana: 5000, lowTaken: 3500, allyTaken: 2000, foeDealt: 2000, allyDealt: 1500 });

/* EVERY EFFECT: `to` whom it reaches (self; allies: the other heroes; foes: every monster in the fight), `good` the way that helps its
   hero, `as` the share an ally reads it as, `when` the condition it holds on (none: always). */
const eff = (to, good, o) => Object.freeze({ to, good, ...(o || {}) });
export const EFFECTS = Object.freeze({
  dealt: eff('self', 1), taken: eff('self', -1), crit: eff('self', 1), hp: eff('self', 1),
  heal: eff('self', 1), healLow: eff('self', 1, { when: 'mend' }), healIn: eff('self', 1), shield: eff('self', 1), recov: eff('self', 1),
  mana: eff('self', -1), food: eff('self', 1), counter: eff('self', -1),
  type: eff('self', 1), basic: eff('self', 1), bleed: eff('self', 1),
  high: eff('self', 1, { when: 'healthy' }), mid: eff('self', 1, { when: 'wounded' }), shielded: eff('self', 1, { when: 'shielded' }),
  exec: eff('self', 1, { when: 'low' }), fresh: eff('self', 1, { when: 'fresh' }), armored: eff('self', 1, { when: 'armored' }),
  bleeding: eff('self', 1, { when: 'bleeding' }), slowed: eff('self', 1, { when: 'slowed' }), finisher: eff('self', 1, { when: 'finisher' }),
  /* the Grimoire's: its own Afflictions' damage, a monster it has Unwritten, a blow the monster's armor against it would cut, and how strong a copied curse lands */
  affliction: eff('self', 1, { when: 'affliction' }), cursed: eff('self', 1, { when: 'cursed' }), resisting: eff('self', 1, { when: 'resisting' }), spread: eff('self', 1), crowd: eff('self', 1, { when: 'crowd' }),
  /* the Chain Scythe's: a monster just pulled (status-effects.js wasPulled) */
  pulled: eff('self', 1, { when: 'pulled' }),
  /* on the abilities of a type: how long a Control ability's effect lasts, how much a Protection ability's guard takes off, and the share of that
     guard the ally with the lowest Health gets too (road-rows.js moveMods) */
  control: eff('self', 1), guard: eff('self', 1), cover: eff('self', 1),
  lowTaken: eff('self', -1, { when: 'wounded' }), packTaken: eff('self', -1, { when: 'pack' }),
  allyTaken: eff('allies', -1), allyDealt: eff('allies', 1),
  allyLowTaken: eff('allies', -1, { as: 'lowTaken' }), allyHealIn: eff('allies', 1, { as: 'healIn' }), allyExec: eff('allies', 1, { as: 'exec' }),
  allyFresh: eff('allies', 1, { as: 'fresh' }), allyFood: eff('allies', 1, { as: 'food' }), allyHp: eff('allies', 1, { as: 'hp' }),
  foeDealt: eff('foes', -1),
});

/* WHICH ABILITY TYPES AN EFFECT'S `type` READS, and the lasting damage that counts as its caster's type: a burn (the Sword's Kindled
   Edge) and a pot's fire (the Crossbow's Firepot) are the Rune Attack that lit them. */
export const TYPE_READS = Object.freeze({
  primary: Object.freeze(['primary']), rune: Object.freeze(['rune']), area: Object.freeze(['area']), area_rune: Object.freeze(['area', 'rune']),
  control: Object.freeze(['control']),
});
export const LASTING_TYPE = Object.freeze({ burning: 'rune', pot_fire: 'rune' });
/* the monsters a hero of the Breach pierces: the two roles in armor (src/data/monster-roles.js) */
export const ARMORED_ROLES = Object.freeze(['brute', 'warder']);

/* ── builders ── */
const fx = (k, bp, type) => Object.freeze({ k, bp, ...(type ? { type } : {}) });
const opt = (id, n, effects) => Object.freeze({ id, n, fx: Object.freeze(effects) });
const vow = (id, n, effects, cost) => Object.freeze({ id, n, fx: Object.freeze(effects), cost: Object.freeze(cost) });
/* `picks`, `hearth`: what auto-spend takes beside this Road (the pick of each pair, 0 or 1; the three attributes, in the order they fill) */
const road = (id, weapon, n, focus, rank, c1, c2, v, picks, hearth) => Object.freeze({ id, weapon, n, focus, rank: Object.freeze(rank), c1: Object.freeze(c1), c2: Object.freeze(c2),
  vow: v, picks: Object.freeze(picks), hearth: Object.freeze(hearth) });

/** THE ROADS, three a weapon type (`weapon`: a DISCIPLINES id), in the order its window lays them. */
export const ROADS = Object.freeze([
  /* ── Sword & Shield ── */
  road('gatehouse', 'shield', 'Gatehouse', 'Staying Power', [fx('taken', -100)],
    [opt('narrow_gate', 'Narrow Gate', [fx('packTaken', -800)]), opt('deep_breath', 'Deep Breath', [fx('healIn', 1500)])],
    [opt('thick_oak', 'Thick Oak', [fx('hp', 1000)]), opt('raised_shield', 'Raised Shield', [fx('shield', 3000)])],
    vow('hold_fast', 'Hold Fast', [fx('taken', -1000)], [fx('dealt', -500)]), [0, 0], ['guard', 'health', 'healing']),
  road('vanguard', 'shield', 'Vanguard', 'Damage', [fx('dealt', 50), fx('taken', 50)],
    [opt('driving_strike', 'Driving Strike', [fx('type', 2000, 'primary')]), opt('hot_iron', 'Hot Iron', [fx('type', 1500, 'rune')])],
    [opt('fresh_legs', 'Fresh Legs', [fx('high', 800)]), opt('cornered', 'Cornered', [fx('mid', 1000)])],
    vow('first_in', 'First In', [fx('dealt', 1200)], [fx('taken', 2000)]), [0, 0], ['crit', 'health', 'guard']),
  road('shieldwall', 'shield', 'Shieldwall', 'Party Protection', [fx('allyTaken', -80)],
    [opt('close_ranks', 'Close Ranks', [fx('allyLowTaken', -1200)]), opt('ready_guard', 'Ready Guard', [fx('counter', -2000)])],
    [opt('steady_line', 'Steady Line', [fx('allyDealt', 200)]), opt('shared_flask', 'Shared Flask', [fx('allyHealIn', 1500)])],
    vow('bodyguard', 'Bodyguard', [fx('allyTaken', -800)], [fx('taken', 500)]), [0, 0], ['health', 'guard', 'provisions']),
  /* ── Sword ── */
  road('duel', 'sword', 'Duel', 'Single Target', [fx('dealt', 40)],
    [opt('long_reach', 'Long Reach', [fx('type', 2500, 'primary')]), opt('hot_edge', 'Hot Edge', [fx('type', 1800, 'rune')])],
    [opt('opening_cut', 'Opening Cut', [fx('fresh', 2600)]), opt('ready_blade', 'Ready Blade', [fx('counter', -2000)])],
    vow('single_combat', 'Single Combat', [fx('type', 4500, 'primary')], [fx('type', -1500, 'area')]), [0, 0], ['crit', 'health', 'guard']),
  road('crosswind', 'sword', 'Crosswind', 'Area Damage', [fx('type', 200, 'area')],
    [opt('wide_stance', 'Wide Stance', [fx('type', 1600, 'area')]), opt('turning_step', 'Turning Step', [fx('taken', -500)])],
    [opt('flat_of_the_blade', 'Flat of the Blade', [fx('foeDealt', -200)]), opt('back_cut', 'Back Cut', [fx('basic', 900)])],
    vow('light_harness', 'Light Harness', [fx('dealt', 800)], [fx('hp', -1500)]), [0, 1], ['crit', 'guard', 'health']),
  road('blood_debt', 'sword', 'Blood Debt', 'Self-Healing', [fx('taken', -60), fx('recov', 200)],
    [opt('second_breath', 'Second Breath', [fx('recov', 2500)]), opt('turned_edge', 'Turned Edge', [fx('lowTaken', -1500)])],
    [opt('cut_for_cut', 'Cut for Cut', [fx('mid', 1600)]), opt('iron_stomach', 'Iron Stomach', [fx('food', 2000)])],
    vow('paid_in_full', 'Paid in Full', [fx('mid', 2500)], [fx('healIn', -2000)]), [0, 0], ['health', 'guard', 'healing']),
  /* ── Hammer ── */
  road('siege', 'club', 'Siege', 'Single Target', [fx('dealt', 40)],
    [opt('full_swing', 'Full Swing', [fx('type', 2000, 'primary')]), opt('follow_through', 'Follow Through', [fx('basic', 600)])],
    [opt('last_blow', 'Last Blow', [fx('exec', 1200)]), opt('opening_blow', 'Opening Blow', [fx('fresh', 2600)])],
    vow('heavy_hand', 'Heavy Hand', [fx('dealt', 700)], [fx('taken', 2000)]), [0, 0], ['crit', 'health', 'guard']),
  road('landslide', 'club', 'Landslide', 'Area Damage', [fx('type', 200, 'area')],
    [opt('loose_stone', 'Loose Stone', [fx('foeDealt', -200)]), opt('falling_rock', 'Falling Rock', [fx('type', 1400, 'area')])],
    [opt('in_the_thick', 'In the Thick', [fx('crowd', 600)]), opt('ready_swing', 'Ready Swing', [fx('counter', -2000)])],
    vow('quake', 'Quake', [fx('foeDealt', -400)], [fx('basic', -400)]), [1, 1], ['crit', 'guard', 'mana']),
  road('anvil', 'club', 'Anvil', 'Staying Power', [fx('taken', -100)],
    [opt('gritted_teeth', 'Gritted Teeth', [fx('lowTaken', -1500)]), opt('deep_breath', 'Deep Breath', [fx('healIn', 1500)])],
    [opt('thick_oak', 'Thick Oak', [fx('hp', 1000)]), opt('answering_blow', 'Answering Blow', [fx('mid', 1600)])],
    vow('braced', 'Braced', [fx('taken', -1000)], [fx('dealt', -300)]), [0, 0], ['guard', 'health', 'crit']),
  /* ── Axes ── */
  road('bloodletting', 'dual_axe', 'Bloodletting', 'Bleeding', [fx('bleed', 120)],
    [opt('deep_cut', 'Deep Cut', [fx('bleed', 1200)]), opt('salted_wounds', 'Salted Wounds', [fx('bleeding', 700)])],
    [opt('weak_grip', 'Weak Grip', [fx('foeDealt', -200)]), opt('ready_axes', 'Ready Axes', [fx('counter', -2000)])],
    vow('let_it_run', 'Let It Run', [fx('bleed', 2200)], [fx('basic', -1000)]), [0, 0], ['crit', 'health', 'guard']),
  road('thresher', 'dual_axe', 'Thresher', 'Area Damage', [fx('type', 200, 'area')],
    [opt('wide_swing', 'Wide Swing', [fx('type', 1800, 'area')]), opt('quick_haft', 'Quick Haft', [fx('basic', 1000)])],
    [opt('in_the_thick', 'In the Thick', [fx('crowd', 600)]), opt('clean_stroke', 'Clean Stroke', [fx('exec', 1200)])],
    vow('bare_arms', 'Bare Arms', [fx('crowd', 1000)], [fx('taken', 2000)]), [0, 0], ['crit', 'guard', 'health']),
  road('old_scars', 'dual_axe', 'Old Scars', 'Staying Power', [fx('taken', -100), fx('recov', 150)],
    [opt('red_meal', 'Red Meal', [fx('recov', 2500)]), opt('scar_tissue', 'Scar Tissue', [fx('lowTaken', -1500)])],
    [opt('thick_skull', 'Thick Skull', [fx('hp', 1000)]), opt('answering_blow', 'Answering Blow', [fx('mid', 1600)])],
    vow('last_one_up', 'Last One Up', [fx('taken', -1000), fx('recov', 2000)], [fx('dealt', -200)]), [0, 0], ['guard', 'health', 'healing']),
  /* ── Bow ── */
  road('long_shot', 'ranged', 'Long Shot', 'Single Target', [fx('dealt', 40)],
    [opt('drawn_breath', 'Drawn Breath', [fx('fresh', 1500)]), opt('clean_kill', 'Clean Kill', [fx('exec', 1200)])],
    [opt('quick_hands', 'Quick Hands', [fx('basic', 700)]), opt('broadhead', 'Broadhead', [fx('type', 2000, 'primary')])],
    vow('long_range', 'Long Range', [fx('dealt', 700)], [fx('mana', 3000)]), [1, 0], ['crit', 'provisions', 'health']),
  road('arrow_storm', 'ranged', 'Arrow Storm', 'Area Damage', [fx('type', 120, 'area_rune')],
    [opt('twin_quiver', 'Twin Quiver', [fx('type', 1200, 'rune')]), opt('long_furrow', 'Long Furrow', [fx('type', 1800, 'area')])],
    [opt('light_quiver', 'Light Quiver', [fx('mana', -2000)]), opt('keen_eye', 'Keen Eye', [fx('counter', -2000)])],
    vow('hail_of_arrows', 'Hail of Arrows', [fx('type', 1800, 'area_rune')], [fx('type', -1500, 'primary')]), [0, 0], ['crit', 'mana', 'health']),
  road('pathfinder', 'ranged', 'Pathfinder', 'Party Damage', [fx('allyDealt', 25)],
    [opt('called_shot', 'Called Shot', [fx('allyExec', 500)]), opt('warning_cry', 'Warning Cry', [fx('allyTaken', -400)])],
    [opt('fresh_tracks', 'Fresh Tracks', [fx('allyFresh', 600)]), opt('trail_rations', 'Trail Rations', [fx('allyFood', 2000)])],
    vow('marked_prey', 'Marked Prey', [fx('allyDealt', 400)], [fx('dealt', -400)]), [0, 0], ['crit', 'health', 'mana']),
  /* ── Crossbow ── */
  road('breach', 'crossbow', 'Breach', 'Armored Targets', [fx('dealt', 40)],
    [opt('heavy_bolts', 'Heavy Bolts', [fx('type', 1500, 'primary')]), opt('plate_piercer', 'Plate Piercer', [fx('armored', 1000)])],
    [opt('clean_kill', 'Clean Kill', [fx('exec', 1200)]), opt('quick_crank', 'Quick Crank', [fx('counter', -2000)])],
    vow('slow_and_heavy', 'Slow and Heavy', [fx('type', 3000, 'primary')], [fx('basic', -800)]), [0, 0], ['crit', 'health', 'mana']),
  road('firing_line', 'crossbow', 'Firing Line', 'Area Damage', [fx('type', 120, 'area_rune')],
    [opt('through_and_through', 'Through and Through', [fx('type', 2800, 'area')]), opt('pitch_pots', 'Pitch Pots', [fx('type', 1000, 'rune')])],
    [opt('steady_aim', 'Steady Aim', [fx('high', 400)]), opt('pinning_fire', 'Pinning Fire', [fx('foeDealt', -200)])],
    vow('field_of_fire', 'Field of Fire', [fx('type', 2500, 'rune')], [fx('mana', 2000)]), [0, 0], ['crit', 'mana', 'health']),
  road('long_watch', 'crossbow', 'Long Watch', 'Low Supply Cost', [fx('mana', -160)],
    [opt('spare_string', 'Spare String', [fx('mana', -1200)]), opt('packed_crates', 'Packed Crates', [fx('allyFood', 2000)])],
    [opt('pavise', 'Pavise', [fx('shield', 3000)]), opt('from_cover', 'From Cover', [fx('shielded', 1000)])],
    vow('field_kitchen', 'Field Kitchen', [fx('food', 4000), fx('allyFood', 4000)], [fx('dealt', -300)]), [0, 0], ['mana', 'provisions', 'health']),
  /* ── Javelin & Shield ── (its Protection abilities are guards, not shields: the design's shield Talents raise the guard) */
  road('long_throw', 'javelin', 'Long Throw', 'Single Target', [fx('dealt', 40)],
    [opt('heavy_spear', 'Heavy Spear', [fx('type', 2000, 'primary')]), opt('first_spear', 'First Spear', [fx('fresh', 2000)])],
    [opt('strong_finish', 'Strong Finish', [fx('finisher', 2500)]), opt('clear_field', 'Clear Field', [fx('high', 700)])],
    vow('slung_shield', 'Slung Shield', [fx('dealt', 800)], [fx('guard', -4000)]), [0, 0], ['crit', 'health', 'guard']),
  road('pinned_down', 'javelin', 'Pinned Down', 'Control', [fx('slowed', 60)],
    [opt('long_barb', 'Long Barb', [fx('control', 2000)]), opt('quick_throw', 'Quick Throw', [fx('counter', -2000)])],
    [opt('weak_knees', 'Weak Knees', [fx('foeDealt', -200)]), opt('falling_spears', 'Falling Spears', [fx('type', 1600, 'area')])],
    vow('no_way_out', 'No Way Out', [fx('slowed', 1000)], [fx('mana', 2000)]), [0, 0], ['crit', 'guard', 'mana']),
  road('rear_guard', 'javelin', 'Rear Guard', 'Party Protection', [fx('guard', 200)],
    [opt('broad_rim', 'Broad Rim', [fx('guard', 2500)]), opt('firm_ground', 'Firm Ground', [fx('packTaken', -800)])],
    [opt('shared_cover', 'Shared Cover', [fx('cover', 3000)]), opt('caught_breath', 'Caught Breath', [fx('healIn', 1500)])],
    vow('covering_arm', 'Covering Arm', [fx('cover', 5000)], [fx('dealt', -500)]), [0, 0], ['guard', 'health', 'healing']),
  /* ── Chain Scythe ── */
  road('harvest', 'scythe', 'Harvest', 'Area Damage', [fx('type', 200, 'area')],
    [opt('long_blade', 'Long Blade', [fx('type', 2000, 'primary')]), opt('wide_swath', 'Wide Swath', [fx('type', 1600, 'area')])],
    [opt('in_the_thick', 'In the Thick', [fx('crowd', 600)]), opt('back_swing', 'Back Swing', [fx('basic', 700)])],
    vow('bare_field', 'Bare Field', [fx('type', 3000, 'area')], [fx('type', -1500, 'primary')]), [1, 0], ['crit', 'guard', 'health']),
  road('short_chain', 'scythe', 'Short Chain', 'Control', [fx('pulled', 60)],
    [opt('quick_reel', 'Quick Reel', [fx('counter', -2000)]), opt('rough_landing', 'Rough Landing', [fx('pulled', 800)])],
    [opt('heavy_links', 'Heavy Links', [fx('control', 2000)]), opt('tired_arms', 'Tired Arms', [fx('foeDealt', -200)])],
    vow('no_slack', 'No Slack', [fx('pulled', 1000)], [fx('mana', 2000)]), [0, 0], ['crit', 'health', 'mana']),
  road('full_barn', 'scythe', 'Full Barn', 'Party Healing', [fx('recov', 200)],
    [opt('good_season', 'Good Season', [fx('recov', 2500)]), opt('strong_back', 'Strong Back', [fx('hp', 1000)])],
    [opt('shared_table', 'Shared Table', [fx('allyHealIn', 1200)]), opt('even_load', 'Even Load', [fx('packTaken', -800)])],
    vow('last_load', 'Last Load', [fx('recov', 3500)], [fx('dealt', -500)]), [0, 1], ['health', 'guard', 'healing']),
  /* ── Staff ── */
  road('hearthkeeper', 'restoration', 'Hearthkeeper', 'Healing', [fx('heal', 150)],
    [opt('close_call', 'Close Call', [fx('healLow', 1500)]), opt('kept_embers', 'Kept Embers', [fx('mana', -1500)])],
    [opt('warm_hands', 'Warm Hands', [fx('allyHp', 500)]), opt('running_water', 'Running Water', [fx('counter', -2000)])],
    vow('watchful_healing', 'Watchful Healing', [fx('heal', 1500)], [fx('dealt', -300)]), [0, 0], ['healing', 'mana', 'health']),
  road('reckoning', 'restoration', 'Reckoning', 'Damage', [fx('dealt', 50)],
    [opt('heavy_staff', 'Heavy Staff', [fx('basic', 700)]), opt('kindled_anger', 'Kindled Anger', [fx('high', 500)])],
    [opt('last_word', 'Last Word', [fx('exec', 1200)]), opt('first_word', 'First Word', [fx('fresh', 2000)])],
    vow('battle_healer', 'Battle Healer', [fx('dealt', 1200)], [fx('heal', -2000)]), [0, 0], ['crit', 'healing', 'mana']),
  road('withering', 'restoration', 'Withering', 'Weakening', [fx('foeDealt', -30)],
    [opt('heavy_limbs', 'Heavy Limbs', [fx('foeDealt', -200)]), opt('thin_blood', 'Thin Blood', [fx('type', 2500, 'area')])],
    [opt('creeping_rot', 'Creeping Rot', [fx('foeDealt', -200)]), opt('dull_claws', 'Dull Claws', [fx('allyLowTaken', -500)])],
    vow('famine', 'Famine', [fx('foeDealt', -400)], [fx('heal', -1500)]), [0, 0], ['mana', 'healing', 'crit']),
  /* ── Wand ── */
  road('wildfire', 'destruction', 'Wildfire', 'Damage', [fx('dealt', 35)],
    [opt('spreading_flame', 'Spreading Flame', [fx('type', 800, 'area')]), opt('white_heat', 'White Heat', [fx('type', 1800, 'primary')])],
    [opt('burn_out', 'Burn Out', [fx('exec', 1100)]), opt('flashpoint', 'Flashpoint', [fx('fresh', 1100)])],
    vow('fire_focus', 'Fire Focus', [fx('dealt', 600)], [fx('taken', 4000), fx('mana', 2500)]), [0, 0], ['crit', 'mana', 'health']),
  road('deep_frost', 'destruction', 'Deep Frost', 'Control', [fx('foeDealt', -30)],
    [opt('numb_hands', 'Numb Hands', [fx('foeDealt', -200)]), opt('brittle_frost', 'Brittle Frost', [fx('type', 1400, 'primary')])],
    [opt('black_ice', 'Black Ice', [fx('type', 3000, 'control')]), opt('long_winter', 'Long Winter', [fx('foeDealt', -200)])],
    vow('cold_focus', 'Cold Focus', [fx('foeDealt', -400)], [fx('dealt', -300)]), [0, 1], ['mana', 'crit', 'health']),
  road('still_water', 'destruction', 'Still Water', 'Barrier & Mana', [fx('mana', -160)],
    [opt('thick_barrier', 'Thick Barrier', [fx('shield', 5000)]), opt('glass_calm', 'Glass Calm', [fx('shielded', 600)])],
    [opt('clear_mind', 'Clear Mind', [fx('counter', -2000)]), opt('even_flow', 'Even Flow', [fx('mana', -1200)])],
    vow('barrier_mage', 'Barrier Mage', [fx('shield', 5000), fx('shielded', 800)], [fx('healIn', -2000)]), [0, 1], ['mana', 'health', 'crit']),
  /* ── Grimoire ── */
  road('spreading_ink', 'grimoire', 'Spreading Ink', 'Curse Damage', [fx('affliction', 200)],
    [opt('heavy_ink', 'Heavy Ink', [fx('affliction', 1400)]), opt('loose_leaves', 'Loose Leaves', [fx('spread', 2500)])],
    [opt('margin_notes', 'Margin Notes', [fx('crowd', 600)]), opt('quick_reader', 'Quick Reader', [fx('counter', -2000)])],
    vow('running_ink', 'Running Ink', [fx('affliction', 2200)], [fx('type', -1500, 'primary')]), [0, 0], ['crit', 'mana', 'health']),
  road('broken_seals', 'grimoire', 'Broken Seals', 'Resistant Enemies', [fx('cursed', 50)],
    [opt('plain_reading', 'Plain Reading', [fx('resisting', 1000)]), opt('long_curse', 'Long Curse', [fx('control', 2500)])],
    [opt('final_chapter', 'Final Chapter', [fx('exec', 1200)]), opt('opening_line', 'Opening Line', [fx('fresh', 1800)])],
    vow('read_aloud', 'Read Aloud', [fx('cursed', 800)], [fx('taken', 2000)]), [0, 0], ['crit', 'health', 'mana']),
  road('red_ledger', 'grimoire', 'Red Ledger', 'Self-Healing', [fx('recov', 200)],
    [opt('interest_owed', 'Interest Owed', [fx('recov', 2500)]), opt('fine_quill', 'Fine Quill', [fx('mana', -1200)])],
    [opt('shared_page', 'Shared Page', [fx('allyHealIn', 1200)]), opt('hard_cover', 'Hard Cover', [fx('hp', 1000)])],
    vow('open_vein', 'Open Vein', [fx('recov', 3500)], [fx('hp', -1200)]), [0, 1], ['health', 'mana', 'healing']),
]);

/** THE HEARTH: what one rank of each attribute gives. */
const attribute = (id, n, effect) => Object.freeze({ id, n, fx: effect });
export const HEARTH = Object.freeze([
  attribute('crit', 'Critical Chance', fx('crit', 100)),
  attribute('health', 'Health', fx('hp', 150)),
  attribute('guard', 'Damage Reduction', fx('taken', -70)),
  attribute('healing', 'Healing Power', fx('heal', 150)),
  attribute('mana', 'Mana Efficiency', fx('mana', -100)),
  attribute('provisions', 'Food & Drink', fx('food', 300)),
]);

/** THE FAVORED ENEMY: one of three, more damage to its monster roles. Free, no point; changed in town. */
const favored = (id, n, roles, bp) => Object.freeze({ id, n, roles: Object.freeze(roles), bp });
export const FAVORED = Object.freeze([
  favored('swarm', 'Swarms', ['swarm'], 1000),
  favored('brutes', 'Brutes & Warders', ['brute', 'warder'], 1200),
  favored('hunters', 'Shooters, Stalkers & Casters', ['shooter', 'stalker', 'caster'], 1100),
]);

/** THE ROAD A NEW HERO of each weapon type is first offered. */
export const FIRST_ROAD = Object.freeze({ shield: 'gatehouse', sword: 'duel', club: 'siege', dual_axe: 'bloodletting', ranged: 'pathfinder', crossbow: 'breach', javelin: 'long_throw', scythe: 'harvest',
  restoration: 'hearthkeeper', destruction: 'wildfire', grimoire: 'spreading_ink' });

const BY_ID = new Map(ROADS.map((r) => [r.id, r]));
const BY_WEAPON = new Map();
for (const r of ROADS) BY_WEAPON.set(r.weapon, Object.freeze([...(BY_WEAPON.get(r.weapon) || []), r]));
export const roadOf = (id) => BY_ID.get(id) || null;
/** The three Roads of weapon type `weapon`; none for one that has no Roads. */
export const roadsOf = (weapon) => BY_WEAPON.get(weapon) || Object.freeze([]);
export const attributeOf = (id) => HEARTH.find((h) => h.id === id) || null;
export const favoredOf = (id) => FAVORED.find((f) => f.id === id) || null;

/** Every problem with the rows (or `d`, tables of the same shape: a test plants a defective one), as strings. Empty = valid.
    `known` { weapons, roles } (ids, src/data/abilities.js and monster-roles.js) is handed in: this module imports nothing. */
export function validate(d = {}, known = {}) {
  const roads = d.roads || ROADS, hearth = d.hearth || HEARTH, enemies = d.favored || FAVORED;
  const out = [], ids = new Set(), perWeapon = new Map();
  const isId = (s) => typeof s === 'string' && /^[a-z][a-z_]{1,31}$/.test(s);
  const effects = (list, at) => {
    if (!Array.isArray(list) || !list.length) { out.push(at + 'names no effect'); return; }
    for (const e of list) {
      if (!Object.prototype.hasOwnProperty.call(EFFECTS, e.k)) { out.push(at + 'effect ' + e.k + ' is not one the engine reads'); continue; }
      if (!Number.isInteger(e.bp) || e.bp === 0 || Math.abs(e.bp) > 5000) out.push(at + e.k + ' is a whole number of hundredths of a percent, at most 50%');
      if ((e.k === 'type') !== (e.type !== undefined)) out.push(at + 'a type goes with the effect that reads it');
      if (e.type !== undefined && !Object.prototype.hasOwnProperty.call(TYPE_READS, e.type)) out.push(at + 'type ' + e.type + ' is not one an ability has');
    }
  };
  const helps = (e) => EFFECTS[e.k] && Math.sign(e.bp) === EFFECTS[e.k].good;
  for (const r of roads) {
    const at = 'road ' + (r && r.id) + ': ';
    if (!r || !isId(r.id)) { out.push(at + 'an id of [a-z_]'); continue; }
    if (ids.has(r.id)) out.push(at + 'listed twice');
    ids.add(r.id);
    if (known.weapons && !known.weapons.includes(r.weapon)) out.push(at + r.weapon + ' is not a weapon type');
    perWeapon.set(r.weapon, (perWeapon.get(r.weapon) || 0) + 1);
    effects(r.rank, at + 'its rank ');
    const picks = new Set();
    for (const c of ['c1', 'c2']) {
      if (!Array.isArray(r[c]) || r[c].length !== 2) { out.push(at + c + ' offers two Talents'); continue; }
      for (const o of r[c]) {
        if (!isId(o.id) || picks.has(o.id)) out.push(at + 'Talent ' + o.id + ' needs an id of its own');
        picks.add(o.id);
        effects(o.fx, at + o.id + ' ');
        if (Array.isArray(o.fx) && !o.fx.every(helps)) out.push(at + o.id + ' only helps: a cost is a Vow\'s');
      }
    }
    if (!r.vow || !isId(r.vow.id)) { out.push(at + 'ends in a Vow'); continue; }
    effects(r.vow.fx, at + r.vow.id + ' ');
    effects(r.vow.cost, at + r.vow.id + ' cost ');
    if (Array.isArray(r.vow.fx) && !r.vow.fx.every(helps)) out.push(at + r.vow.id + ' gives what helps');
    if (!Array.isArray(r.picks) || r.picks.length !== 2 || r.picks.some((p) => p !== 0 && p !== 1)) out.push(at + 'auto-spend picks one of each pair');
    if (!Array.isArray(r.hearth) || new Set(r.hearth).size !== 3 || r.hearth.some((h) => !hearth.some((x) => x.id === h))) out.push(at + 'auto-spend fills three attributes');
    if (Array.isArray(r.vow.cost) && r.vow.cost.some(helps)) out.push(at + r.vow.id + ' has a cost that always bites');
  }
  for (const [w, n] of perWeapon) if (n !== 3) out.push('weapon type ' + w + ' has ' + n + ' Roads, not 3');
  if (known.weapons) for (const w of known.weapons) if (!perWeapon.has(w)) out.push('weapon type ' + w + ' has no Roads');
  if (!d.roads) for (const w of perWeapon.keys()) if (!BY_ID.has(FIRST_ROAD[w]) || BY_ID.get(FIRST_ROAD[w]).weapon !== w) out.push('weapon type ' + w + ' is offered one of its own Roads first');
  for (const h of hearth) { effects([h.fx], 'attribute ' + h.id + ': '); if (!helps(h.fx)) out.push('attribute ' + h.id + ' helps'); }
  if (hearth.length * ROAD_RULES.hearthMax !== 2 * ROAD_RULES.hearthPoints) out.push('the Hearth Points fill half the Hearth');
  const roles = enemies.flatMap((f) => f.roles);
  if (new Set(roles).size !== roles.length) out.push('a monster role is one Favored Enemy');
  if (known.roles) for (const r of roles) if (!known.roles.includes(r)) out.push('role ' + r + ' is not a monster role');
  return out;
}
