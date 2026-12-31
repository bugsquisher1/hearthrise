// ════════════════════════════════════════════════════════════════════════
// src/data/sounds.js — THE SOUND EFFECTS: ONE ROW PER SOUND, AND WHAT PLAYS THEM (fit bar A4, owner 2026-12-12:
// "sound effects on stuff like that better than music for now"; effects for the big moments, no music).
//
// Every sound is cut and layered from public-domain recordings (art/audio-src/, each named in assets/audio/CREDITS.md)
// by tools/audio/make-sfx.mjs, so a sound is changed there and rebuilt, never edited as a file.
//
//   SOUNDS          id -> { file, more, gapMs, gain }
//                     file   under assets/audio/sfx/
//                     more   other versions of it, played in turn after `file` (a sound heard all hunt never repeats itself)
//                     gapMs  the least time between two plays of it (a pack of eight hitting at once is one sound)
//                     gain   0..1 on top of the player's volume (the files are already levelled by loudness)
//                     late   fetched the first time it is wanted, not with the rest (the town's work: a hero hears one trade of ten)
//   SOUND_VARY      how far a sound heard over and over drifts from itself, in pitch and in loudness: two swings are never one swing twice
//   FAR             a blow by another of the party: how loud beside the viewed hero's own, the least time between two, the voices kept free of them
//   blowSoundOf     the row of a blow the viewed hero deals: its element's, else its weapon's
//   ASK_LATE_MS     an answer slower than this plays nothing: the press it belongs to is over
//   INTENT_SOUNDS   an ask's verb (src/session/intent-ledger.js) -> the sound its ACCEPTED answer plays
//   REFUSE_QUIET    the refused answers that play nothing: not the server saying no (a closed session, a bad local ask)
// The player's switch and volume and the cue event are src/data/sound-switches.js (read on the boot path; these rows load only
// with the sound watch, behind src/shell/watch-doors.js's import(), SITE-10).
//
// Display only: nothing reads these to gate or spend (CLAUDE.md §6). PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const row = (r) => Object.freeze(Object.assign({ more: [], gapMs: 60, gain: 1, late: false }, r));
export const SOUND_VARY = Object.freeze({ kinds: Object.freeze(['fight', 'place']), pitch: 0.05, loud: 0.12 });
export const FAR = Object.freeze({ near: 0.34, gapMs: 210, free: 4 });
/** One stroke of each kind of work in town (src/world/job-cues.js), the Training Yard's among them. */
const JOBS = Object.freeze(['pick', 'axe', 'hoe', 'anvil', 'bench', 'knife', 'rune', 'oven', 'stir', 'grind', 'cast', 'splash', 'dummy', 'butt', 'spell']);

/** Whose share of the volume a sound takes (Settings: Combat Sounds, Loot and Level-Up Sounds, Interface Sounds, and Background Sound for the town's
    work: `place`); any id not here is the interface's. */
export const SOUND_KIND = Object.freeze({ hit_blade: 'fight', hit_axe: 'fight', hit_blunt: 'fight', hit_fist: 'fight', hit_arrow: 'fight', hit_magic: 'fight', hit_fire: 'fight', hit_frost: 'fight', hit_poison: 'fight',
  hit: 'fight', hurt: 'fight', crit: 'fight', kill: 'fight', death: 'fight', boss: 'fight', give_back: 'fight', topple: 'fight', together: 'fight', flame_jump: 'fight', behind_me: 'fight', bleed_dry: 'fight', white_out: 'fight', let_go: 'fight', toad: 'fight', giant: 'fight', mirror: 'fight', dead_weight: 'fight', ram: 'fight', straight_through: 'fight', crossbow_set: 'fight', not_yet: 'fight', ride: 'fight', scarecrow: 'fight', keg_set: 'fight', keg_blow: 'fight', crossed: 'fight', page: 'fight', turned_back: 'fight', supper: 'fight', hammerfall: 'fight', let_it_fly: 'fight', fuses_lit: 'fight', fuse_blow: 'fight', breaking_wave: 'fight', flame_up: 'fight', bowled_over: 'fight', pin_down: 'fight', unbound: 'fight', mend: 'fight', guard: 'fight', ward: 'fight', block: 'fight', challenge: 'fight', warn: 'fight', broken: 'fight', slam: 'fight', whirl: 'fight', wave: 'fight', blast: 'fight', enrage: 'fight', boss_kneel: 'fight', boss_blade: 'fight', boss_ashes: 'fight', boss_end: 'fight',
  loot: 'loot', rare: 'loot', levelup: 'loot', find: 'loot', signature: 'loot', victory: 'loot', pillar: 'loot', ...Object.fromEntries(JOBS.map((j) => ['job_' + j, 'place'])) });

/* a row with three versions */
const turns = (f, r) => row(Object.assign({ file: f + '.mp3', more: [f + '-2.mp3', f + '-3.mp3'] }, r));
const BLOW_FILES = Object.freeze({ hit_blade: 'hit-blade', hit_axe: 'hit-axe', hit_blunt: 'hit-blunt', hit_fist: 'hit-fist', hit_arrow: 'hit-arrow', hit_magic: 'hit-magic',
  hit_fire: 'hit-fire', hit_frost: 'hit-frost', hit_poison: 'hit-poison' });
const BLOW_OF = Object.freeze({ weapon: Object.freeze({ sword: 'hit_blade', axe: 'hit_axe', hammer: 'hit_blunt', ranged: 'hit_arrow', magic: 'hit_magic', neutral: 'hit_fist', spirit_blades: 'hit_blade' }),
  element: Object.freeze({ ember: 'hit_fire', frost: 'hit_frost', poison: 'hit_poison' }),
  /* Spirit Blades' strikes, by how the blades strike: thrown, driven in, swung wide, called back (src/data/spirit-blades.js) */
  ability: Object.freeze({ there_and_back: 'hit_arrow', three_ways: 'hit_arrow', stuck_fast: 'hit_axe', wide_orbit: 'hit_blade', called_home: 'hit_magic', every_blade: 'hit_blade' }),
  /* and the casts that sound themselves: Dead Center's is the swing and the blow, 420 ms in, for the whole party */
  cast: Object.freeze({ burning_blades: 'hit_fire', frozen_blades: 'hit_frost', closed_circle: 'hit_magic', every_blade: 'hit_magic', one_for_each: 'hit_magic', crossed_blades: 'hit_blade', dead_center: 'together' }) });

/** The sound of a blow by the viewed hero: `element` the blow's own (src/data/elements.js), `weapon` the worn weapon's items.js weaponType ('spirit_blades' for those),
    `ability` the one it was struck with. Pure. */
export const blowSoundOf = (element, weapon, ability) => BLOW_OF.element[element] || BLOW_OF.ability[ability] || BLOW_OF.weapon[weapon] || 'hit';
/** The sound of a cast that has one of its own, or null. */
export const castSoundOf = (ability) => (Object.hasOwn(BLOW_OF.cast, ability) ? BLOW_OF.cast[ability] : null);

export const SOUNDS = Object.freeze({
  click: row({ file: 'click.mp3', gapMs: 50 }),
  buy: row({ file: 'buy.mp3' }),
  sell: row({ file: 'sell.mp3' }),
  loot: row({ file: 'loot.mp3', gapMs: 250 }),
  rare: row({ file: 'rare.mp3', gapMs: 400 }),
  find: row({ file: 'find.mp3', gapMs: 2000, gain: 0.7 }),   // a Very Rare this account found (src/shell/piece-words.js `cue`)
  signature: row({ file: 'signature.mp3', gapMs: 2000, gain: 0.8 }),   // ...and a Signature, the rarest: three tolls and a fire
  victory: row({ file: 'victory.mp3', gapMs: 2000 }),   // a boss's first fall, as its card opens (src/shell/boss-reports.js)
  levelup: row({ file: 'levelup.mp3', gapMs: 800, gain: 0.3 }),   // a chime, not a fanfare (Tyler 2026-12-21: "too loud")
  hit: row({ file: 'hit.mp3', gapMs: 90, gain: 0.6 }),   // a blow whose weapon the page does not know
  ...Object.fromEntries(Object.entries(BLOW_FILES).map(([id, f]) => [id, turns(f, { gapMs: 90, gain: 0.6 })])),
  hurt: turns('hurt', { gapMs: 200, gain: 0.6 }),   // a blow on the viewed hero, under his own
  crit: row({ file: 'crit.mp3', gapMs: 120, gain: 0.6 }),   // one blow in five or six: over a plain one, not a jolt
  kill: row({ file: 'kill.mp3', more: ['kill-2.mp3', 'kill-3.mp3'], gapMs: 150, gain: 0.8 }),
  death: row({ file: 'death.mp3', gapMs: 1500 }),
  /* the Talent Trees' own big moves, whoever in the party makes one (src/hunt-view/hunt-sounds.js) */
  give_back: row({ file: 'give-back.mp3', gapMs: 900, gain: 0.7 }), topple: row({ file: 'topple.mp3', gapMs: 900, gain: 0.7 }), together: row({ file: 'together.mp3', gapMs: 900, gain: 0.7 }),
  slam: row({ file: 'slam.mp3', gapMs: 900, gain: 0.7 }), whirl: row({ file: 'whirl.mp3', gapMs: 600, gain: 0.7 }), wave: row({ file: 'wave.mp3', gapMs: 900, gain: 0.7 }), blast: row({ file: 'blast.mp3', gapMs: 600, gain: 0.7 }),
  /* what a party does beside hitting: a heal, a shield brought up, a ward, the Challenge, a blow caught on the shield */
  mend: turns('mend', { gapMs: 700, gain: 0.7 }), guard: turns('guard', { gapMs: 700, gain: 0.7 }), ward: turns('ward', { gapMs: 700, gain: 0.7 }), challenge: row({ file: 'challenge.mp3', gapMs: 900, gain: 0.7 }), block: turns('block', { gapMs: 450, gain: 0.6 }),
  /* a heavy attack drawn back, in time to answer it, and one broken off */
  warn: turns('warn', { gapMs: 1500, gain: 0.8 }), broken: row({ file: 'broken.mp3', gapMs: 400, gain: 0.8 }),
  flame_jump: row({ file: 'flame-jump.mp3', gapMs: 600 }), behind_me: row({ file: 'behind-me.mp3', gapMs: 900 }), bleed_dry: row({ file: 'bleed-dry.mp3', gapMs: 900 }),
  white_out: row({ file: 'white-out.mp3', gapMs: 900 }), let_go: row({ file: 'let-go.mp3', gapMs: 900 }),
  toad: row({ file: 'toad.mp3', gapMs: 900 }), giant: row({ file: 'giant.mp3', gapMs: 900 }), mirror: row({ file: 'mirror.mp3', gapMs: 900 }), dead_weight: row({ file: 'dead-weight.mp3', gapMs: 900 }),
  ram: row({ file: 'ram.mp3', gapMs: 900 }), straight_through: row({ file: 'straight-through.mp3', gapMs: 900 }), crossbow_set: row({ file: 'crossbow-set.mp3', gapMs: 900 }), not_yet: row({ file: 'not-yet.mp3', gapMs: 900 }),
  ride: row({ file: 'ride.mp3', gapMs: 900 }), scarecrow: row({ file: 'scarecrow.mp3', gapMs: 900 }), keg_set: row({ file: 'keg-set.mp3', gapMs: 900 }), keg_blow: row({ file: 'keg-blow.mp3', gapMs: 900 }),
  crossed: row({ file: 'crossed.mp3', gapMs: 900 }), page: row({ file: 'page.mp3', gapMs: 900 }), turned_back: row({ file: 'turned-back.mp3', gapMs: 400 }), supper: row({ file: 'supper.mp3', gapMs: 900 }),
  hammerfall: row({ file: 'hammerfall.mp3', gapMs: 900 }), let_it_fly: row({ file: 'let-it-fly.mp3', gapMs: 900 }), fuses_lit: row({ file: 'fuses-lit.mp3', gapMs: 900 }), fuse_blow: row({ file: 'fuse-blow.mp3', gapMs: 70, gain: 0.7 }),
  breaking_wave: row({ file: 'breaking-wave.mp3', gapMs: 900 }), flame_up: row({ file: 'flame-up.mp3', gapMs: 900 }),
  bowled_over: row({ file: 'bowled-over.mp3', gapMs: 900 }), pin_down: row({ file: 'pin-down.mp3', gapMs: 900 }), unbound: row({ file: 'unbound.mp3', gapMs: 900 }),
  boss: row({ file: 'boss.mp3', gapMs: 1500 }),
  /* a boss turns, and how Captain Hask ends: to his knees, his blade let go, ashes. A light over a rare find sits under its chime */
  enrage: row({ file: 'enrage.mp3', gapMs: 1500, gain: 0.8 }), boss_kneel: row({ file: 'boss-kneel.mp3', gapMs: 1500 }), boss_blade: row({ file: 'boss-blade.mp3', gapMs: 1500, gain: 0.8 }), boss_ashes: row({ file: 'boss-ashes.mp3', gapMs: 1500, gain: 0.8 }),
  boss_end: row({ file: 'boss-end.mp3', gapMs: 1500 }),   // ...and the town's bell for him, once
  pillar: row({ file: 'pillar.mp3', gapMs: 800, gain: 0.7 }),
  work: row({ file: 'work.mp3', gapMs: 300 }),
  refuse: row({ file: 'refuse.mp3', gapMs: 300 }),
  wear: row({ file: 'wear.mp3', gapMs: 200 }), learn: row({ file: 'learn.mp3', gapMs: 400, gain: 0.7 }), open: row({ file: 'open.mp3', gapMs: 250 }), dig: row({ file: 'job-hoe.mp3', more: ['job-hoe-2.mp3', 'job-hoe-3.mp3'], gapMs: 200, late: true }),
  ...Object.fromEntries(JOBS.map((j) => ['job_' + j, turns('job-' + j, { gapMs: 150, gain: 0.45, late: true })])),
});

export const SOUND_DIR = 'assets/audio/sfx/';

/** Background Sound: the place's own (src/data/ambience.js), its switch and its share of the volume. Here, not in ./sound-switches.js: only Settings and the watch read them, both behind an import(). */
export const AMBIENT_ON = Object.freeze({ field: 'ambOn', defaultOn: true });
export const AMBIENT_VOLUME = Object.freeze({ field: 'ambVol', min: 0, max: 100, step: 10, initial: 100 });
/** Music's share (src/data/music.js); 0 is no music, and none is fetched. */
export const MUSIC_VOLUME = Object.freeze({ field: 'musVol', min: 0, max: 100, step: 10, initial: 100 });

export const INTENT_SOUNDS = Object.freeze({
  shop_buy: 'buy', blessing_buy: 'buy', unlock_buy: 'buy', training_gear_buy: 'buy', market_buy: 'buy', market_piece_buy: 'buy', time_buy: 'buy',
  vendor_sell_many: 'sell', piece_sell: 'sell', market_list: 'loot', market_piece_list: 'loot',   // a listing is no sale yet
  trade_job: 'work', storage_chest_build: 'work', bench_buy: 'work', temper_rank: 'work', temper_seat: 'work', signature_upgrade: 'work', mold_fill: 'work',
  tally_collect: 'loot', cache_pick: 'loot',
  equip: 'wear', hunt_equip: 'wear', piece_wear: 'wear', company_wear: 'wear',
  talent_learn: 'learn', talent_use: 'learn', talent_reset: 'learn', talent_expertise: 'learn',
  cache_open: 'open', cache_open_best: 'open', cache_open_many: 'open', piece_open: 'open',
  farm_plant: 'dig', farm_replant: 'dig', farm_harvest: 'dig', farm_clear: 'dig', farm_upgrade_plot: 'dig',
});

export const ASK_LATE_MS = 1500;

export const REFUSE_QUIET = Object.freeze(['closed', 'bad_intent']);
