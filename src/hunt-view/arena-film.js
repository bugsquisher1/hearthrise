// ═══════════════════════════════════════════════════════════
// src/hunt-view/arena-film.js — AN ARENA FIGHT AS THE WORLD PLAYS IT.
//
// The server judged the fight from its parties and a seed and keeps those; the page fights it again with the same engine
// (src/core/arena/fight.js) and shows that. `sameFight` says whether the page's own fight ended as the server's did: a page on another
// build shows the server's report and no film.
//
//   filmOf(match, o)  -> { film, fight }   film: death-playback.js createPlayback, the whole fight
//
// `match`: { mode, parties, seed, winner, ms }, a party as the fight takes it with `people`, one a hero: { name, outfit, colors, glow }.
// The first party is the viewer's: its names are green, the others' red, blue and gold (scene.js `rival`).
// ═══════════════════════════════════════════════════════════
import { ARENA_FIELDS, ARENA_MODES } from '../data/arena.js';
import { arenaFight } from '../core/arena/fight.js';
import { createPlayback } from './death-playback.js';

/* the last blow stays on the picture this long */
const AFTER_MS = 2500;

export const sameFight = (match, fight) => match.winner === fight.winner && match.ms === fight.ms;

export function filmOf(match, o) {
  const fight = arenaFight({ mode: match.mode, parties: match.parties, seed: match.seed, keep: true });
  const people = match.parties.flatMap((p) => p.people), picks = match.parties.flatMap((p) => p.heroes), heroes = {}, units = {}, endUnits = {};
  fight.heroes.forEach((h, i) => { heroes[h.id] = [i, picks[i].weapon, h.role]; units[h.id] = [h.role, h.maxHp, h.maxHp]; endUnits[h.id] = [h.role, h.maxHp, h.hp]; });
  const clip = { track: fight.track, events: fight.events, units, endUnits, fromMs: fight.fromMs, toMs: fight.fromMs + fight.ms + AFTER_MS, deaths: [], heroes };
  const seats = people.map((p, i) => ({ seat: i, name: p.name, outfit: p.outfit, colors: p.colors || null, glow: p.glow || null, viewed: i === 0, mine: fight.heroes[i].party === 0 }));
  const foes = fight.heroes.filter((h) => h.party > 0).map((h) => [h.id, h.party]);
  return { fight, film: createPlayback({ hunt: ARENA_FIELDS[ARENA_MODES[match.mode].field].map, whole: true, died_ms: clip.toMs, seats, foes }, [clip], o) };
}
