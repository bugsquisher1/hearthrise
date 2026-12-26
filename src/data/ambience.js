// ════════════════════════════════════════════════════════════════════════
// src/data/ambience.js — WHAT EACH PLACE SOUNDS LIKE (owner 2026-12-25: quiet background sound for each place, with its own switch; no music).
//
// A place is a mix of LAYERS, each a loop cut from public-domain recordings by tools/audio/make-ambience.mjs (assets/audio/CREDITS.md). The loops differ
// in length, so a mix does not come round the same way for minutes, and one layer serves many places, so a place costs two or three small files.
//
//   LAYERS      id -> { file, sec, wide }
//                 file   under assets/audio/ambience/
//                 sec    the loop's length. The file runs LOOP_LEAD_S x 2 longer and is the same sound come round again, so any stretch of `sec`
//                        seconds joins its own start: an mp3's own silence at the front never makes a gap
//                 wide   how far apart its two copies stand, left and right (0: one copy, in the middle)
//   PLACES      a hunting ground's id -> { layer id: loudness 0..1 }. Every ground has a row (tests/sound.mjs SND-10): a new ground is a row here
//                 water under a roof is `channel`: the brook was recorded in a forest, and its birds never come out of it whole
//   TOWN, TOWN_NIGHT, HOME, TOWER, HALL    the places that are not hunting grounds
//   AMBIENT_GAIN  the whole bed against the sound effects: under a routine hit, which is the fight's quietest sound (docs/ART_DIRECTION.md §13)
// Loaded only with the sound watch, behind src/shell/watch-doors.js's import(). Display only (CLAUDE.md §6). PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
const layer = (file, sec, wide = 0.7) => Object.freeze({ file: file + '.mp3', sec, wide });
const mix = (o) => Object.freeze(o);

export const AMBIENCE_DIR = 'assets/audio/ambience/';
export const LOOP_LEAD_S = 0.5;
export const AMBIENT_GAIN = 0.4;
/** Seconds one place's sound takes to give way to the next. */
export const FADE_S = 2.5;

export const LAYERS = Object.freeze({
  wind: layer('wind', 19), wind_low: layer('wind-low', 23), hollow: layer('hollow', 17), leaves: layer('leaves', 16), brook: layer('brook', 13),
  drips: layer('drips', 21, 0.4), fire: layer('fire', 15, 0.5), furnace: layer('furnace', 16, 0.5), birds: layer('birds', 26, 0.8), crickets: layer('crickets', 14, 0.8),
  marsh: layer('marsh', 22, 0.8), bubbles: layer('bubbles', 14, 0.6), picks: layer('picks', 24, 0), timber: layer('timber', 25, 0), ice: layer('ice', 23, 0.4),
  channel: layer('channel', 18),   // last: a loop's random numbers follow its place in this list, so a new one goes at the end
});

export const PLACES = Object.freeze({
  mill_cellar: mix({ hollow: 0.7, drips: 0.6, timber: 0.5 }),
  millrace_sewer: mix({ hollow: 0.6, channel: 0.6, drips: 0.8 }),
  goblin_warren: mix({ hollow: 0.8, fire: 0.5, picks: 0.4 }),
  coppercap_warrens: mix({ hollow: 0.8, picks: 0.8 }),
  bramble_edge: mix({ leaves: 0.7, birds: 0.6, wind: 0.4 }),
  meadowbrook_thicket: mix({ leaves: 0.6, brook: 0.5, birds: 0.6 }),
  mosslight_glade: mix({ brook: 0.8, birds: 0.5, leaves: 0.4 }),
  ridge_camp: mix({ wind: 0.8, fire: 0.6 }),
  wickstead: mix({ wind: 0.6, fire: 0.8, timber: 0.4 }),
  quickthorn_maze: mix({ leaves: 0.9, wind_low: 0.5 }),
  gallowgate: mix({ wind_low: 0.8, timber: 0.8 }),
  greenfire_smelter: mix({ furnace: 0.9, bubbles: 0.5, picks: 0.4 }),
  bellstone_cut: mix({ wind: 0.6, picks: 0.7, drips: 0.3 }),
  unmarked_catacombs: mix({ hollow: 0.9, drips: 0.5 }),
  catacomb_bone_wing: mix({ hollow: 1, timber: 0.3 }),
  catacomb_flooded_wing: mix({ hollow: 0.7, channel: 0.4, drips: 0.9 }),
  carters_rest: mix({ wind: 0.5, timber: 0.6, fire: 0.6 }),
  charwood: mix({ fire: 0.8, wind: 0.5, leaves: 0.3 }),
  cobalt_delvings: mix({ hollow: 0.8, picks: 0.6, drips: 0.5 }),
  ox_road: mix({ wind: 0.8, timber: 0.7 }),
  wyvern_roost: mix({ wind: 1, wind_low: 0.6 }),
  ash_gardens: mix({ wind_low: 0.7, leaves: 0.5, fire: 0.3 }),
  hasks_ford: mix({ brook: 0.8, wind_low: 0.6 }),
  hobbs_fell: mix({ leaves: 0.7, wind: 0.5, timber: 0.6 }),
  krells_hold: mix({ wind_low: 0.8, hollow: 0.6, fire: 0.4 }),
  lime_kilns: mix({ furnace: 0.8, wind: 0.4 }),
  muster_barrows: mix({ wind_low: 0.9, hollow: 0.5 }),
  pyre_field: mix({ fire: 0.8, wind_low: 0.7 }),
  sallow_moss: mix({ marsh: 0.8, bubbles: 0.6, wind_low: 0.3 }),
  the_icehouse: mix({ hollow: 0.7, ice: 0.9 }),
  the_saltings: mix({ bubbles: 0.8, wind: 0.5, fire: 0.4 }),
  the_slake: mix({ brook: 0.5, marsh: 0.7, wind_low: 0.3 }),
  mill_pond: mix({ brook: 0.5, leaves: 0.5, marsh: 0.4 }),
  great_drain: mix({ hollow: 0.8, channel: 0.7, drips: 0.6 }),
  the_tanyards: mix({ brook: 0.5, bubbles: 0.6, timber: 0.4 }),
});

export const TOWN = mix({ birds: 0.8, fire: 0.45, wind: 0.25 });
export const TOWN_NIGHT = mix({ fire: 0.6, crickets: 0.6, wind: 0.3 });
export const HOME = mix({ fire: 0.8 });
export const TOWER = mix({ furnace: 0.8, hollow: 0.4 });
export const HALL = mix({ hollow: 0.7, fire: 0.5 });
