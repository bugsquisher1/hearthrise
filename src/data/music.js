// ════════════════════════════════════════════════════════════════════════
// src/data/music.js — THE MUSIC: A FEW CALM TRACKS, FAR APART (owner 2026-12-25: chill background music under the birds).
//
//   TRACKS      id -> { file, gain }: under MUSIC_DIR; `gain` brings each to one loudness. Public domain (CC0), named in assets/audio/CREDITS.md and
//               on the Credits page (src/data/credits.js MUSIC)
//   PLAYLISTS   where the hero stands -> the tracks played there, in turn
//   FIRST_S     how long a place is heard by itself before its first track
//   REST_S      the rest after a track, picked between the two: a hunt runs for hours, and a tune that comes round at once wears thin
//   MUSIC_GAIN  the music against the sound effects: under the birds and the wind, never over them
// Loaded only with the sound watch, behind an import(). Display only (CLAUDE.md §6). PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
export const MUSIC_DIR = 'assets/audio/music/';

export const TRACKS = Object.freeze({
  new_town: Object.freeze({ file: 'a-new-town.mp3', gain: 1 }),
  tower_inn: Object.freeze({ file: 'the-old-tower-inn.mp3', gain: 1 }),
  exploration: Object.freeze({ file: 'exploration.mp3', gain: 1 }),
});

export const PLAYLISTS = Object.freeze({
  town: Object.freeze(['new_town', 'tower_inn']),
  home: Object.freeze(['tower_inn', 'new_town']),
  hunt: Object.freeze(['exploration', 'new_town', 'tower_inn']),
});

export const FIRST_S = 45;
export const REST_S = Object.freeze({ town: Object.freeze([180, 360]), home: Object.freeze([180, 360]), hunt: Object.freeze([360, 720]) });
export const MUSIC_GAIN = 0.35;
