// ═══════════════════════════════════════════════════════════
// src/hunt-view/death-playback.js — A STORED DEATH, PLAYED BACK (Tyler 2026-12-24).
//
// The server keeps the half minute before a hero died (2700-death-replay.sql, src/core/hunt/death-clip.js). This makes of it a character the World can
// show: its own record, its own timeline and a clock that pauses, slows and moves. The World draws it as it draws a live hunt, and nothing here
// touches the real hero, its timeline or the server.
//
//   readClips(answer)            hr_death_replay's answer, unpacked: [{ track, events, units, endUnits, fromMs, toMs, deaths, heroes }]
//   createPlayback(answer, clips, o)  the character and its clock
//
// Pure but for `o.clock` (ms, the page's) and the browser's own unzip.
// ═══════════════════════════════════════════════════════════
import { openClip, CLIP_LEAD_MS, CLIP_TAIL_MS } from '../core/hunt/death-clip.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { createTimeline } from './timeline.js';
import { markPulls } from './pulls.js';

/* Blows are handed over this far ahead of the picture: a swing winds up before it lands (timeline.js T15). Steps come at their own moment, so a
   monster that stands up during the clip is not drawn before it does. */
const AHEAD_MS = 1500;
/* A page that slept is not a clip that played: one read of the clock moves it at most this far. */
const STALL_MS = 250;
/* The preferences the scene reads off a hero (floating text, effects, zoom): the viewer's own, copied, so nothing pressed here is saved. */
const prefsOf = (cs) => Object.assign({}, cs && cs.record && cs.record.residue);

export async function unzip(base64) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}

/** The answer's clips, oldest first; none this build cannot read. */
export async function readClips(answer) {
  const out = [];
  for (const c of answer.clips) { const clip = openClip(await unzip(c.clip), c.from, c.to); if (clip) out.push(clip); }
  return out.sort((a, b) => a.fromMs - b.fromMs);
}

/**
 * @param {any} answer  hr_death_replay: { hunt, died_ms, whole?, seats: [{ seat, name, mine, viewed, died, outfit, colors, glow }] }
 * @param {any[]} clips  readClips
 * @param {{ clock: () => number, like?: any }} o  like: the real hero whose display preferences it takes
 */
export function createPlayback(answer, clips, o) {
  const all = answer.whole === true;   // an arena fight plays from its first step to its last (arena-film.js)
  const from = all ? clips[0].fromMs : Math.max(clips[0].fromMs, answer.died_ms - CLIP_LEAD_MS);
  const to = all ? clips[clips.length - 1].toMs : Math.max(answer.died_ms + 1, Math.min(clips[clips.length - 1].toMs, answer.died_ms + CLIP_TAIL_MS));
  const length = to - from, diedAt = answer.died_ms - from;
  const unitOf = new Map(), heldBy = new Map();
  for (const c of clips) for (const [u, [seat, weapon, role]] of Object.entries(c.heroes)) { unitOf.set(seat, Number(u)); heldBy.set(seat, { weapon, role_pick: role }); }
  const seats = answer.seats.filter((s) => unitOf.has(s.seat));
  const fell = seats.find((s) => s.died) || seats.find((s) => s.viewed) || seats[0];

  /* the clips as one run of rows. Two saves share no instant, so no row is told twice; an id each keeps two equal blows of one instant apart */
  const steps = [], events = [];
  for (const c of clips) { markPulls(c.track, c.events); steps.push(...c.track); for (const e of c.events) events.push({ ...e, id: events.length + 1 }); }

  let at = 0, last = o.clock(), playing = true, rate = 1, runs = 0, si = 0, ei = 0, ci = 0;
  const data = {
    state: { active_kind: 'combat', active_id: answer.hunt }, name: fell.name,
    outfit: { worn: fell.outfit, base: fell.colors, owned: [] }, weapon_glow: { shown: fell.glow },
    party: { self_seat: fell.seat, self: unitOf.get(fell.seat), members: seats.map((s) => ({ seat: s.seat, unit: unitOf.get(s.seat), name: s.name, outfit: s.outfit, ...heldBy.get(s.seat) })) },
    party_people: seats.map((s) => ({ seat: s.seat, user: '00000000-0000-4000-8000-' + String(s.seat).padStart(12, '0'), name: s.name, colors: s.colors, glow: s.glow })),
    hunt: null, arena_foes: answer.foes || null,
  };
  const cs = {
    uid: null, slot: null, timeline: null, record: { data, residue: prefsOf(o.like) },
    read: (key) => data[key],
    setResidue(key, value) { cs.record.residue[key] = value; },
    now() {
      const t = o.clock();
      if (playing) at = Math.min(length, at + Math.min(STALL_MS, Math.max(0, t - last)) * rate);
      last = t;
      if (at >= length) playing = false;
      return at;
    },
    /** The World asks for this before each frame: the rows whose moment has come. */
    liveAdvance(now) {
      const t = from + now, batch = { track: [], events: [] };
      while (ci < clips.length && clips[ci].fromMs <= t + AHEAD_MS) { const c = clips[ci++]; cs.timeline.ingest({ units: c.units, fromMs: c.fromMs, endUnits: c.endUnits, toMs: c.toMs }, now); }
      while (si < steps.length && steps[si].atMs <= t) batch.track.push(steps[si++]);
      while (ei < events.length && events[ei].atMs <= t + AHEAD_MS) batch.events.push(events[ei++]);
      if (batch.track.length || batch.events.length) cs.timeline.ingest(batch, now);
    },
  };
  /* A NEW RUN is a new hunt to the scene (world-boot.js: one scene a session), so nothing drawn in the last one stays: a timeline only goes forward */
  function begin(ms) {
    at = Math.max(0, Math.min(length, ms)); last = o.clock(); si = ei = ci = 0; runs += 1;
    cs.timeline = createTimeline({ delayMs: 0, maxSteps: 4096, maxEvents: 16384 });
    cs.timeline.ingest({ serverNowMs: from }, 0);
    data.hunt = { session_id: 'replay-' + runs, hunt_id: answer.hunt, ended: false, session: {}, hero: { unit: unitOf.get(fell.seat), name: fell.name } };
  }
  begin(0);

  const hunt = HUNT_INDEX[answer.hunt], scratch = {};
  const view = { _world: scratch, _huntId: hunt || all ? answer.hunt : null, activeMonster: (hunt && hunt.spawns && hunt.spawns[0] && hunt.spawns[0].monster) || (all ? answer.hunt : null), _huntAnalyzer: null, playerName: fell.name, playerTitle: null };
  return {
    character: cs, view: () => view, length, diedAt, fell: fell.name,
    /** Where the picture stands (ms from the start), and is it moving. */
    at: () => at, playing: () => playing, rate: () => rate,
    play() { if (at >= length) begin(0); last = o.clock(); playing = true; },
    pause() { cs.now(); playing = false; },
    /** Moved on the line: a replay that had ended plays on from there. */
    seek(ms) { if (at >= length && ms < length) playing = true; if (ms < at) begin(ms); else { at = Math.min(length, ms); last = o.clock(); } },
    setRate(r) { cs.now(); rate = r; },
  };
}
