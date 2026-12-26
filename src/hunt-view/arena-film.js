// ═══════════════════════════════════════════════════════════
// src/hunt-view/arena-film.js — AN ARENA FIGHT AS THE WORLD PLAYS IT.
//
// The server judged the fight from two parties and a seed and keeps those three; the page fights it again with the same engine
// (src/core/arena/fight.js) and shows that. `sameFight` says whether the page's own fight ended as the server's did: a page on another
// build shows the server's report and no film.
//
//   filmOf(match, o)  -> { film, fight }   film: death-playback.js createPlayback, the whole fight
//
// `match`: { left, right, seed, winner, ms, people: { left: [person], right: [person] } }, a person { name, outfit, colors, glow }.
// ═══════════════════════════════════════════════════════════
import { arenaFight } from '../core/arena/fight.js';
import { createPlayback } from './death-playback.js';

/* the last blow stays on the picture this long */
const AFTER_MS = 2500;

export const sameFight = (match, fight) => match.winner === fight.winner && match.ms === fight.ms;

export function filmOf(match, o) {
  const fight = arenaFight({ left: match.left, right: match.right, seed: match.seed, keep: true });
  const people = [...match.people.left, ...match.people.right], picks = [...match.left, ...match.right], heroes = {}, units = {}, endUnits = {};
  fight.heroes.forEach((h, i) => { heroes[h.id] = [i, picks[i].weapon, h.role]; units[h.id] = [h.role, h.maxHp, h.maxHp]; endUnits[h.id] = [h.role, h.maxHp, h.hp]; });
  const clip = { track: fight.track, events: fight.events, units, endUnits, fromMs: fight.fromMs, toMs: fight.fromMs + fight.ms + AFTER_MS, deaths: [], heroes };
  const seats = people.map((p, i) => ({ seat: i, name: p.name, outfit: p.outfit, colors: p.colors || null, glow: p.glow || null, viewed: i === 0, mine: i < match.left.length }));
  const foes = fight.heroes.filter((h) => h.side === 'right').map((h) => h.id);
  return { fight, film: createPlayback({ hunt: 'arena', whole: true, died_ms: clip.toMs, seats, foes }, [clip], o) };
}
