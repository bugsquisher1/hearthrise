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
  const people = match.parties.flatMap((p) => p.people), picks = match.parties.flatMap((p) => p.heroes);
  /* a hero that comes back is a new unit, so each life sits in a seat of its own (death-playback.js), and each return starts a clip */
  const lives = fight.lives || fight.heroes.map((h, hero) => ({ id: h.id, hero })), start = fight.fromMs;
  const within = (list, from, to) => list.filter((x) => x.atMs >= from && x.atMs < to);
  const clips = fight.snaps.slice(0, -1).map((s, i) => {
    const next = fight.snaps[i + 1], last = i === fight.snaps.length - 2, from = start + s.ms, to = last ? start + next.ms + AFTER_MS : start + next.ms;
    return { track: within(fight.track, from, to), events: within(fight.events, from, to), units: s.units, endUnits: Object.fromEntries(Object.entries(next.units).filter(([u]) => s.units[u])), fromMs: from, toMs: to, deaths: [],
      heroes: Object.fromEntries(lives.flatMap((l, seat) => (s.units[l.id] ? [[l.id, [seat, picks[l.hero].weapon, fight.heroes[l.hero].role]]] : []))) };
  });
  const seats = lives.map((l, i) => { const p = people[l.hero]; return { seat: i, name: p.name, outfit: p.outfit, colors: p.colors || null, glow: p.glow || null, viewed: i === 0, mine: fight.heroes[l.hero].party === 0 }; });
  const foes = lives.filter((l) => fight.heroes[l.hero].party > 0).map((l) => [l.id, fight.heroes[l.hero].party]);
  return { fight, film: createPlayback({ hunt: ARENA_FIELDS[ARENA_MODES[match.mode].field].map, whole: true, died_ms: clips[clips.length - 1].toMs, seats, foes }, clips, o) };
}

/** What each party had put down `ms` into the film of a fight that keeps a score. */
export function scoreAt(fight, ms) {
  const party = new Map(fight.lives.map((l) => [l.id, fight.heroes[l.hero].party])), out = fight.score.map(() => 0);
  for (const e of fight.events) if (e.type === 'kill' && e.atMs - fight.fromMs <= ms) { const by = party.get(e.u); if (by !== undefined && by !== party.get(e.t)) out[by]++; }
  return out;
}
