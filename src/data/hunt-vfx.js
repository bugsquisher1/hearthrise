// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-vfx.js — WHAT PLAYS ON SCREEN FOR EACH HUNT EVENT (parity FX-05,
// FX-06, FX-07, FX-09, FX-14, VW-06, VW-09).
//
// Effects are sprites of the `vfx` atlas set (art/world/vfx, ported from the
// hunt sim by tools/world-art/port-hunt-sim.mjs). A row here names WHICH effect
// an event plays and WHERE; its frames, fps, loop and blend are the manifest's.
//
// EVENT_FX   every type of src/core/hunt/events.js EVENT_TYPES, mapped to a row
//            or to null (the event draws no effect: its float or the log says it).
//            A row: { fx, at, lift?, lifeMs?, monsterOnly?, reward? }
//              at      'u' the actor · 't' the acted-on · 'viewed' the viewed hero
//              reward  a reward's moment (a Level, a rare drop), no one's spell: the Effects sliders
//                      (src/data/fx-alpha.js) never dim it. Every other effect is its actor's
//              lift    how high on the unit it centres: a fraction of the unit's art
//                      height above its feet (0 the feet, 0.5 the chest, 1 the top of the head)
//              lifeMs  how long a LOOPING effect shows (a one-shot plays its frames once)
// HIT_FX     the effect on the target of a `dmg`: by ability, else by element, else
//            by the attacker's role (a monster's bite is the `monster` row).
// PROJECTILE what flies from the attacker before that hit lands: by ability, else by role.
// CAST_FX    the effect on the caster of a `cast`: by ability, else by role.
// GLANCE_FX  the spark of a blow that did no harm, in place of a word (Tyler 2026-11-04).
//
// A new effect is a row here plus its port; nothing else changes.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { ABILITIES } from './abilities.js';

/* Where on a unit an effect centres, as a fraction of its art height: a rat's chest is
   lower than the Rat King's, and a mark floats over whichever head it is on. */
const CHEST = 0.5, HEAD = 1, OVER = 1.4, FEET = 0;   // OVER: clear of the name plate (a raised scythe already stands that tall: 1.25)

const row = (o) => Object.freeze(o);

export const EVENT_FX = Object.freeze({
  dmg: null,   // HIT_FX, below
  status_tick: null,
  kill: row({ fx: 'fx_monster_death_poof', at: 't', lift: 0.3, monsterOnly: true }),
  cast: null,  // CAST_FX, below
  heal: null,  // HEAL_FX, below: sized to the heal
  shield: row({ fx: 'fx_arcane_barrier', at: 't', lift: CHEST, lifeMs: 600 }),
  mark: row({ fx: 'fx_hunters_mark', at: 't', lift: HEAD, lifeMs: ABILITIES.hunters_mark.durMs }),
  challenge: row({ fx: 'fx_challenge_taunt', at: 'u', lift: FEET }),
  level: row({ fx: 'fx_level_up', at: 'u', lift: FEET, reward: true }),
  rare_drop: row({ fx: 'fx_loot_sparkle', at: 'viewed', lift: CHEST, reward: true }),
  mold_found: row({ fx: 'fx_death_ember', at: 't', lift: 0.3, monsterOnly: true, reward: true }),   // the monster that held a Hearth Mold bursts into embers
  rare_roll: null,   // a party's roll: its rare_drop (same instant, the winner) plays the sparkle; the roll is a log line
  ended: null, death: null, slot_dry: null, pack_reset: null, pull: null, pack_joins: null, respawn: null, wipe: null, boss_phase: null,
  /* a monster's spell: its mark on the ground is drawn from marks.js (the server's tiles), not a sprite row here */
  spell: null, spell_end: null,
  counter: null,   // what met an attack (src/data/foe-attacks.js): its words over the monster say it
  miss: null,  // GLANCE_FX, below
  target: null, status_on: null, status_off: null,
  shield_break: null,   // a shield spent to nothing (damage.js landHit): the triggers and the report read it; the shield's own glow just ends
  floor: null,   // the Tower's stair opening: the hunt bar's floor number says it, no sprite
  danger: null,  // a pull's end on the Danger scale (src/core/hunt/danger.js): the hunt report reads it, no sprite
  eat: null, drink: null, xp: null, xp_group: null, rule_stop: null, shot: null, rule_wait: null, rule_passed: null,
});

/* A BLOW THAT DID NO HARM (Tyler 2026-11-04: "the characters armor should 'spark' or something to show it missing,
   vs the word being on the screen"): a spark on the side the blow came from, no word; the combat log says it in words.
     hero, monster  the effect by who was struck (tools/world-art/glance-spark.mjs)
     lift           how high on the unit, as a row above
     reach          how far toward the attacker, in tiles: the edge of a body, so a full box of 8 rings the hero
                    with sparks rather than stacking them on one pixel
     gapMs          the least time between two on one unit: 8 monsters swing 4 times a second, about half of them missing a
                    fresh hero and most an overlevelled one, and 2.5 a second stays under the 3 flashes that read as flicker */
export const GLANCE_FX = row({ hero: 'fx_glance_spark', monster: 'fx_glance_scuff', lift: CHEST, reach: 0.3, gapMs: 400 });

/* A WIND-UP A HERO ENDED (`spell_end` with one of these whys): a gold ring that closes on the monster and breaks (tools/world-art/broken-fx.mjs), under the word that says it. */
export const BROKEN_FX = row({ fx: 'fx_wind_broken', lift: CHEST, why: Object.freeze(['interrupted', 'countered']) });

/* The twinkle a kill that dropped loot leaves on the body (FX-06). */
export const LOOT_FX = row({ fx: 'fx_loot_sparkle', at: 't', lift: 0.15 });

/* ...and under ?ui=iron the items themselves, falling out of it (src/hunt-view/loot-fall.js; the approved Hunting HUD). */
export const LOOT_FALL = Object.freeze({
  hopMs: 550, hopPx: 52,          // out of the body and down again
  liesMs: 2600,                   // on the ground until this age: as long as the corpse beside it (scene-timing.js corpseMs)
  goneMs: 400, risePx: 24,        // then up and away over this long
  gapMs: 150, gapTiles: 0.65,     // the next item: this much later, this far beside it
  frontTiles: 0.6,                // they land this far in front of the body, never on it
  coins: 'coins', coinsArt: 'assets/ui/iron/hud/drop-coins.png',   // the gold every kill pays, one heap a body; its amount is the Analyzer's
  most: 3,                        // items one body shows, Rares first: a save's loot falls over the next bodies, never as one heap
  boss: 5, bossMs: 12000,         // ...and a boss's own body, while his save is this fresh
  each: 6,                        // one item's pieces a save lets fall: more than that is a pile no body would show
  strayMs: 10000,                 // an item no body on screen could have held falls from any after this long
  keepMs: 120000,                 // and one nothing fell for in this long is only in the loot list
  sparkPx: 20, turnMs: 3100,      // a Rare's sparks: how far out, one turn's length
});
/* ...and a Trait piece's wax seal among them: the best first, longer on the ground than the rest, each in a light of its own rarity. */
export const SEAL_FALL = Object.freeze({
  order: Object.freeze(['signature', 'very_rare', 'rare']),
  tone: Object.freeze({ rare: 'rare', very_rare: 'epic', signature: 'unique' }),   // tokens.css --world-drop-<tone>, and its picture's name
  art: 'assets/ui/iron/report/seal-',   // + tone + .png, the Hunt Report's own seal: 40 x 48, the largest thing that falls
  longerMs: 2400,
  sparkPx: 32,                    // how far out its sparks turn
  lightMs: 200,                   // its light (MOMENT_LIGHT) starts this long after it pops, so the ring runs out as it lands
});
/* THE LIGHT A FIND OR A LEVEL STANDS IN (src/world/render/moment-light.js), by its tone, in art px and ms: how tall and how wide the column, how
   long it takes to rise and how long it stands, its motes, and the ring that runs out on the ground as it lands. The rarer the find, the taller
   and the longer: a Rare's is gone before the seal is, so a long hunt stays calm (owner 2026-12-26: a Rare seal went by unseen). It lies behind
   whoever stands there, so it never covers the fight. `gold`: a find's column is a pillar of gold in its rarity's color (Tyler 2026-12-27: "a brief golden
   pillar of light rising from the dropped item"): a Rare item or seal's is over in two seconds. */
const light = (o) => Object.freeze(o);
export const MOMENT_LIGHT = Object.freeze({
  rare: light({ tall: 118, wide: 11, riseMs: 340, holdMs: 1200, motes: 6, ring: 26, gold: true }),
  level: light({ tall: 88, wide: 17, riseMs: 320, holdMs: 1500, motes: 8, ring: 34 }),
  epic: light({ tall: 132, wide: 13, riseMs: 440, holdMs: 4600, motes: 6, ring: 30, gold: true }),
  unique: light({ tall: 150, wide: 15, riseMs: 600, holdMs: 4600, motes: 8, ring: 36, gold: true }),
});
export const MOMENT_FADE_MS = 500, MOMENT_RING_MS = 560;

export const HIT_FX = Object.freeze({
  ability: Object.freeze({
    /* ONE HIT, ONE ABILITY (2026-12-27; tests/world-assets.mjs [own-hit]): no two abilities share a picture. 46 shared nine of them. The fx_hit_ rows
       here are drawn from the ability's own icon by tools/world-art/ability-hits.mjs; the older ones stay with the ability they were drawn for */
    power_strike: 'fx_power_strike', shield_bash: 'fx_shield_blow', cross_cut: 'fx_x_slash', flame_volley: 'fx_flame_volley_puff', reap: 'fx_scythe_cut',
    fireball: 'fx_fire_rune_burst', frost_lance: 'fx_frost_lance_shatter', green_sickness: 'fx_natures_wrath',
    flame_strike: 'fx_hit_flame_strike', rime_strike: 'fx_hit_rime_strike', shield_throw: 'fx_hit_shield_throw', give_it_back: 'fx_hit_give_it_back', frost_slam: 'fx_hit_frost_slam',
    lunge: 'fx_hit_lunge', kindled_edge: 'fx_hit_kindled_edge', reprisal: 'fx_hit_reprisal', press_on: 'fx_hit_press_on', rimed_edge: 'fx_hit_rimed_edge', half_moon: 'fx_hit_half_moon',
    turning_cut: 'fx_hit_sweeping_blow', crack_plate: 'fx_hit_sunder_armor', anvil_drop: 'fx_hit_anvil_drop', quake_line: 'fx_hit_quake_line', topple: 'fx_hit_topple', stagger: 'fx_hit_stagger',
    rend: 'fx_hit_rend', gash: 'fx_hit_gash', harrow: 'fx_hit_harrow', red_harvest: 'fx_hit_red_harvest', butchers_cut: 'fx_hit_butchers_cut', windrow: 'fx_hit_windrow',
    precision_shot: 'fx_hit_precision_shot', raking_shot: 'fx_hit_raking_shot', barbed_arrow: 'fx_hit_barbed_arrow', arrowfall: 'fx_hit_arrowfall', rime_volley: 'fx_hit_rime_volley', all_together: 'fx_hit_all_together',
    siege_bolt: 'fx_hit_siege_bolt', skewer: 'fx_hit_skewer', firepot: 'fx_hit_firepot', caltrops: 'fx_hit_caltrops', limepot: 'fx_hit_limepot',
    full_circle: 'fx_hit_full_circle', far_hook: 'fx_hit_far_hook', harvest_ring: 'fx_hit_harvest_ring',
    ember_dart: 'fx_hit_ember_dart', hailfall: 'fx_hit_hailfall', ember_bed: 'fx_hit_ember_bed', hoarfrost: 'fx_hit_hoarfrost', nettle_field: 'fx_hit_nettle_field',
    /* the Ultimate Abilities (Tyler's yes 2026-12-28) */
    white_out: 'fx_hit_white_out', bleed_them_dry: 'fx_hit_bleed_them_dry', nothing_wasted: 'fx_hit_nothing_wasted', dead_weight: 'fx_hit_dead_weight',
    battering_ram: 'fx_hit_battering_ram', hammerfall: 'fx_hit_hammerfall', straight_through: 'fx_hit_straight_through', short_fuse: 'fx_hit_short_fuse', sentry_turret: 'fx_hit_sentry_turret',
    powder_keg: 'fx_hit_powder_keg', bowled_over: 'fx_hit_bowled_over', dont_let_go: 'fx_hit_dont_let_go', tear_loose: 'fx_hit_tear_loose', scarecrow: 'fx_hit_scarecrow',
    crossed_out: 'fx_hit_crossed_out', loose_binding: 'fx_hit_loose_binding', living_flame: 'fx_hit_living_flame',
    /* the new weapons' own (tools/world-art/import-weapon-fx-2026-12-24.mjs) */
    pinning_throw: 'fx_pinning_throw', impale: 'fx_impale', spear_volley: 'fx_spear_volley', hunters_resolve: 'fx_hunters_resolve',
    finishing_throw: 'fx_finishing_throw', barbed_spear: 'fx_barbed_spear',
    long_cut: 'fx_long_cut',
    ink_lash: 'fx_ink_lash', unwrite: 'fx_unwrite', slow_rot: 'fx_slow_rot', turn_the_page: 'fx_turn_the_page', kindling_page: 'fx_kindling_page', last_page: 'fx_last_page',
  }),
  /* a curse's picture shows as it lands; its ticks (a `dot` of the same id) show their element's spark only */
  once: new Set(['slow_rot', 'kindling_page', 'barbed_spear']),
  /* a spark per damage type (import-hit-fx-2026-12-07.mjs) */
  element: Object.freeze({ ember: 'fx_hit_fire', frost: 'fx_hit_frost', poison: 'fx_hit_poison' }),
  /* A SKILL BLOW with no row of its own above (Tyler 12-07: "skills should read as special"): its role's signature
     trail, the dual hatchets' cross-slash; a basic swing keeps the role's plain one below. */
  skill: Object.freeze({ melee_dps: 'fx_x_slash', tank: 'fx_power_strike' }),
  role: Object.freeze({
    tank: 'fx_weapon_trail', skirmisher: 'fx_hit_pierce', melee_dps: 'fx_weapon_trail', ranger: 'fx_crossbow_bolt_impact',
    mage: 'fx_wand_bolt_impact', healer: 'fx_staff_bolt_impact', monster: 'fx_hit_physical',
  }),
  /* THE VIEWED HERO'S PLAIN BLOW BY ITS WEAPON (lane/art-gen-1209-combat, tools/world-art/import-combat-fx-2026-12-09.mjs): the
     worn weapon's items.js weaponType (none: bare hands), in place of its role's row. Only the viewed hero: the client knows its own
     weapon, not its party's, and the others keep their role's. A blade cuts, a hammer or a fist thuds, a bow's arrow pierces. */
  weapon: Object.freeze({ sword: 'fx_melee_slash', axe: 'fx_melee_slash', hammer: 'fx_hit_blunt', neutral: 'fx_hit_blunt', ranged: 'fx_hit_pierce' }),
  /* a crit with no ability effect, and a boss's blow */
  crit: 'fx_hit_crit',
  boss: 'fx_boss_impact',
  lift: CHEST,
});

/* What flies `flightMs` from the shooter to the target before a `dmg` lands (the hit, its number and
   its recoil land on arrival): by ability (null: it strikes where it stands), else by the attacker's
   role (a role not listed strikes in place). A basic hit carries no element today (no weapon binds
   one), so a caster's bolt is its weapon's: the wand's frost-blue orb, the staff's green mote. Area
   spells land where they are aimed; their burst is the hit. */
const BOLT = Object.freeze({ ranger: 'fx_crossbow_bolt_projectile', skirmisher: 'fx_thrown_spear', mage: 'fx_wand_bolt', healer: 'fx_staff_bolt' });
export const PROJECTILE = Object.freeze({
  ability: Object.freeze({ fireball: null, green_sickness: null, all_together: null, sentry_turret: null, powder_keg: null, crossed_out: null, back_from_the_page: null, thrown_back: null,   // (its arrow is drawn by big-moves.js, held until the party's blows land with it)
   
    ink_lash: null, unwrite: null, slow_rot: null, turn_the_page: null, kindling_page: null, last_page: null }),   // a Grimoire writes on its target: no wand orb flies
  role: BOLT,
  /* THE VIEWED HERO'S ARROW BY ITS WORN AMMO (lane/art-gen-1209-combat): an arrow tier flies its own head; bolts and a party's
     shots keep the role's crossbow bolt */
  ammo: Object.freeze({
    bronze_arrows: 'fx_arrow_bronze', iron_arrows: 'fx_arrow_iron', steel_arrows: 'fx_arrow_steel', mithril_arrows: 'fx_arrow_mithril',
    rune_arrows: 'fx_arrow_rune', emberhead_arrows: 'fx_arrow_emberhead', dawnpoint_arrows: 'fx_arrow_dawnpoint',
  }),
  /* A MONSTER'S SHOT (Tyler 12-06: the Sewer kobolds threw from range and nothing flew): by its kind (`kind`), else its row's `role`,
     flown only when the blow comes from beyond the next tile (thrown art: tools/world-art/import-vfx-2026-12-06.mjs) */
  monster: Object.freeze({ shooter: 'fx_thrown_spear', caster: 'fx_wand_bolt' }),
  kind: Object.freeze({
    kobold_tosher: 'fx_thrown_spear_kobold', goblin_skulker: 'fx_throwing_knife', turncoat: 'fx_rusty_javelin', slate_thrower: 'fx_thrown_rock',
    hasks_lookout: 'fx_thrown_hatchet', ledge_wyvern: 'fx_poison_spit', night_carter: 'fx_sling_stone',
    rat_king: 'fx_poison_spit', chief_coppercap: 'fx_fire_pot', troll_brewer: 'fx_slime_glob', ledger_wight: 'fx_bone_spear', keeper_dunn: 'fx_bone_dart',
    coal_runner: 'fx_ember_bolt', pyre_wraith: 'fx_ember_bolt', crag_wyvern: 'fx_thrown_rock',
  }),
  /* THE WAY A SHOT'S ART POINTS, in radians (0 east, the bolts'): the thrown art is drawn pointing up and right, a glob falling
     upward; a round shot (null) is never turned, so a rock or a pot's flame stays upright */
  heading: Object.freeze({
    fx_thrown_spear: -Math.PI / 4, fx_thrown_spear_kobold: -Math.PI / 4, fx_throwing_knife: -Math.PI / 4, fx_rusty_javelin: -Math.PI / 4,
    fx_thrown_hatchet: -Math.PI / 4, fx_poison_spit: -Math.PI / 4, fx_bone_spear: -Math.PI / 4, fx_bone_dart: -Math.PI / 4, fx_ember_bolt: -Math.PI / 4,
    fx_slime_glob: -Math.PI / 2,
    fx_arrow_bronze: 0, fx_arrow_iron: 0, fx_arrow_steel: 0, fx_arrow_mithril: 0, fx_arrow_rune: 0, fx_arrow_emberhead: 0, fx_arrow_dawnpoint: 0, fx_thrown_rock: null, fx_sling_stone: null, fx_fire_pot: null,
  }),
  flightMs: 220,
  lift: CHEST,
});

/* A status that lands with no blow of its own, on whoever takes it (`status_on`): both ends of a Shackle show the chain. */
export const STATUS_FX = Object.freeze({ shackled: row({ fx: 'fx_shackle', lift: CHEST }) });

export const CAST_FX = Object.freeze({
  ability: Object.freeze({
    circle_of_renewal: row({ fx: 'fx_circle_of_renewal', lift: FEET, lifeMs: 1400 }),
    /* over the caster's name, so the hero stays in view; a brace is on the chest and a stand at the feet */
    blood_ledger: row({ fx: 'fx_blood_ledger', lift: OVER }), gather_in: row({ fx: 'fx_gather_in', lift: 1.25 }),
    tangle: row({ fx: 'fx_tangle', lift: 1.25 }), last_sheaf: row({ fx: 'fx_last_sheaf', lift: 1.25 }),
    shield_brace: row({ fx: 'fx_shield_brace', lift: CHEST }), hold_ground: row({ fx: 'fx_hold_ground', lift: FEET }),
  }),
  role: Object.freeze({
    tank: row({ fx: 'fx_cast_knight_shield_bash', lift: CHEST }),
    skirmisher: row({ fx: 'fx_cast_knight_shield_bash', lift: CHEST }),
    ranger: row({ fx: 'fx_cast_ranger_aim_glint', lift: CHEST }),
    mage: row({ fx: 'fx_cast_sorcerer_runes', lift: FEET, lifeMs: 700 }),
    healer: row({ fx: 'fx_cast_druid_motes', lift: FEET, lifeMs: 700 }),
    melee_dps: null,
  }),
  /* A cast's effect never outstays the swing it opens (the sim's 0.7 s). */
  maxMs: 700,
});

/* A MONSTER'S DEATH BURST, in place of EVENT_FX.kill's poof: by its kind, else its family (src/data/monsters.js) */
export const DEATH_FX = row({
  kind: Object.freeze({ slime: 'fx_death_slime', sump_slime: 'fx_death_slime', ooze: 'fx_death_slime', fire_elemental: 'fx_death_ember',
    magma_elemental: 'fx_death_ember', salamander: 'fx_death_ember', pyre_wraith: 'fx_death_ember' }),
  family: Object.freeze({ Undead: 'fx_death_wisp', Demon: 'fx_death_ember', Mammal: 'fx_death_dust', Humanoid: 'fx_death_dust', Human: 'fx_death_dust', Troll: 'fx_death_dust',
    /* lane/art-gen-1209-combat: every other family bursts its own way */
    Vermin: 'fx_death_vermin', Construct: 'fx_death_construct', Plant: 'fx_death_plant', Dragon: 'fx_death_dragon', Elemental: 'fx_death_elemental',
    'Extra Dimensional': 'fx_death_wisp' }),
});

/* What hangs over a monster's head for seconds, and how many of its frame's rows are drawn, from the top: a number stays under it, never on it (canvas-backend.js). */
export const HEAD_SIGNS = new Map([[EVENT_FX.mark.fx, 15]]);

/* A BLOW'S WEIGHT (ART_DIRECTION §11): a hero's critical hit prints gold, `scale` times a hit's size, with a `popMs` pop to `pop` and back; so
   does, in its own red, a blow that took a hero at least `heavyShare` of its max HP (combat-juice.js weightOf). One that
   took a monster under `faintShare` of its max HP prints a size smaller at `faintAlpha`, a critical one still gold, and goes first when there are too many numbers. */
export const HIT_WEIGHT = row({ heavyShare: 0.25, scale: 1.35, pop: 1.2, popMs: 120, faintShare: 0.03, faintAlpha: 0.7 });

/* THE SCREEN'S KICK (lane/visual-alive-1211, Tyler's visual program item 3, impact): a heavy blow (HIT_WEIGHT) on the viewed
   hero jolts the World `taken` art px, one the viewed hero deals `dealt`, along `steps` (one per `stepMs`), dying out over
   `lifeMs`. Whole art px only, so a pixel never lands between two; reduced motion shows none. */
export const SCREEN_KICK = row({ taken: 2, dealt: 1, stepMs: 40, lifeMs: 200,
  steps: Object.freeze([[1, 0], [-1, 1], [1, -1], [-1, 0], [0, 1]].map((q) => Object.freeze(q))) });

/* WHAT FLIES OFF A LANDED BLOW: `n` single pixels thrown from the chest, out `reach` art px over `lifeMs` and falling `drop`,
   in the palette tone (--world-chip-*) of the blow's element, else of who was struck (a monster bleeds, a hero's armor sparks). */
export const IMPACT_CHIPS = row({
  element: Object.freeze({ ember: 'ember', frost: 'frost', poison: 'venom' }),
  monster: 'blood', hero: 'spark', n: 5, reach: 7, drop: 3, lifeMs: 240,
});

/* THE VIEWED HERO'S TARGET (lane/art-gen-1209-combat): a ring under the feet of the monster its plain blow turns to, `lifeMs`
   long and once a monster; an area attack sets none (owner 2026-12-18). Its own, never a party member's. */
export const TARGET_FX = row({ fx: 'fx_target_lock', lift: FEET, lifeMs: 1600 });

/* The Chain Scythe (src/render/reap-marks.js), beside each hit's own cut: the abilities that throw the chain, and those that swing the blade round the hero. */
export const HOOKS = new Set(['reap', 'far_hook']);
export const SWEEPS = new Set(['full_circle', 'harvest_ring']);

/* A MONSTER'S AIM (Tyler 12-06): a small pointer over each standing monster toward the hero the engine says it attacks,
   `--world-plate-self` when that is you, `--world-plate-peer` for anyone else; `lift` art px over its bar or head. */
export const AIM_MARK = row({ lift: 5 });

/* A HEAL SIZED TO THE HEAL (Tyler 2026-12-07: "the healing animation might be a bit overdone; maybe minor healers
   shouldn't have such a big animation, perhaps just something under their feet"). The frequent small ones stay on the
   ground so the big ones read. A heal's tier is its ability's row, else its source's (an item: food or drink), else
   `minor` (a Mending or regen tick, a leech, a monster's mend). A surge (`crit`) plays one tier up.
     minor  fx_heal_glyph: a ring under the feet, 250 ms (tools/world-art/heal-glyphs.mjs)
     mid    fx_heal_rise: the ring and two motes lifting, 500 ms
     big    fx_nature_heal_motes: the full burst, kept for the big heals only */
export const HEAL_FX = Object.freeze({
  tiers: Object.freeze({
    minor: row({ fx: 'fx_heal_glyph', lift: FEET }),
    mid: row({ fx: 'fx_heal_rise', lift: FEET }),
    big: row({ fx: 'fx_nature_heal_motes', lift: FEET }),
  }),
  order: Object.freeze(['minor', 'mid', 'big']),
  ability: Object.freeze({ stand_fast: 'mid', dig_in: 'mid', bind_wounds: 'mid', clear_spring: 'mid', circle_of_renewal: 'mid', greater_mend: 'big', spring_tide: 'big' }),
  item: 'minor',
  fallback: 'minor',
});

/** The heal row heal event `ev` plays (HEAL_FX). */
export function healFxOf(ev) {
  const base = (ev && Object.hasOwn(HEAL_FX.ability, ev.ability) && HEAL_FX.ability[ev.ability]) || (ev && ev.item ? HEAL_FX.item : HEAL_FX.fallback);
  const i = Math.min(HEAL_FX.order.length - 1, HEAL_FX.order.indexOf(base) + (ev && ev.crit ? 1 : 0));
  return HEAL_FX.tiers[HEAL_FX.order[i]];
}

/** Every effect sprite id this table names (the world-assets guard requires each in the vfx set). */
export function effectIds() {
  const out = new Set();
  const add = (r) => { if (r && r.fx) out.add(r.fx); };
  Object.values(EVENT_FX).forEach(add);
  add(LOOT_FX);
  out.add(GLANCE_FX.hero);
  out.add(GLANCE_FX.monster);
  out.add(HIT_FX.crit);
  out.add(HIT_FX.boss);
  add(TARGET_FX);
  Object.values(HEAL_FX.tiers).forEach(add);
  for (const t of [HIT_FX.ability, HIT_FX.element, HIT_FX.skill, HIT_FX.role, HIT_FX.weapon, PROJECTILE.ability, PROJECTILE.ammo, PROJECTILE.role, PROJECTILE.monster, PROJECTILE.kind, DEATH_FX.kind, DEATH_FX.family]) for (const v of Object.values(t)) if (v) out.add(v);
  Object.values(STATUS_FX).forEach(add);
  Object.values(CAST_FX.ability).forEach(add);
  Object.values(CAST_FX.role).forEach(add);
  return Array.from(out).sort();
}
