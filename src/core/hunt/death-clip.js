// ============================================================================
// src/core/hunt/death-clip.js — THE LAST HALF MINUTE BEFORE A HERO DIED, CUT OUT OF A SAVE (Tyler 2026-12-24, "I do want it").
//
// A save's engine run holds every step and blow of its window. When a hero died in it, the part around the death is kept, packed small, and played
// back on demand by the same scene that draws a live hunt (src/shell/death-replay.js). It is what happened, recorded, never the fight run again: a
// later engine, a Level gained or a changed setting cannot change it. A hunt with no death costs one look at its members.
//
//   clipsOf(out, seats)  -> [{ from, to, at, data }]   the server's half (supabase/functions/hr-accrue/death-replay.js)
//   openClip(data, from) -> { track, events, units, endUnits, heroes }   the browser's half: timeline.js ingest's own shape
//
// WHAT A CLIP HOLDS AND NOTHING ELSE: tiles, blows, heals, casts, statuses and which hero stood in which seat with which weapon. No name, no
// account, no gold, no loot, no XP, no rule and no stock: KEPT names each event's fields, so a new one is left out until it is added here.
//
// PURE ESM, Node + Deno + browser.
// ============================================================================
import { FIELDS } from './world-state.js';

/** How much is kept before a death, and after it (the fall itself). Every death has a clip of its own, so nobody is sent the fight past their own. */
export const CLIP_LEAD_MS = 30000;
export const CLIP_TAIL_MS = 2000;
export const CLIP_VERSION = 1;

/* event type -> the fields the scene reads (src/hunt-view/scene.js onEvent, sound-cues.js) */
const BLOW = ['u', 't', 'amount', 'ability', 'element', 'crit', 'dot', 'follow'];
const KEPT = Object.freeze({
  dmg: BLOW, miss: BLOW, heal: [...BLOW, 'item'], shield: ['u', 't', 'amount'], shield_break: ['u', 't', 'by'], kill: ['u', 't'],
  cast: ['u', 't', 'ability'], shot: ['u', 't', 'item'], mark: ['u', 't'], challenge: ['u'], target: ['u', 't'],
  status_on: ['u', 't', 'status', 'stacks'], status_off: ['t', 'status'], eat: ['u', 'item'], drink: ['u', 'item'],
  spell: ['u', 't', 'spell', 'shape', 'x', 'y', 'dx', 'dy', 'r', 'len', 'ms'], spell_end: ['u', 'spell', 'why', 'hits'],
  boss_phase: ['u', 'phase'], pull: ['pocket'], respawn: ['pocket'], pack_reset: ['pocket'],
});

/** One event as a clip stores it, its instant from the clip's start; null for one the scene does not read. */
export function keptEvent(e, from) {
  const keep = KEPT[e.type];
  return keep ? [e.type, e.atMs - from, Object.fromEntries(keep.filter((k) => e[k] !== undefined && e[k] !== null).map((k) => [k, e[k]]))] : null;
}

const UNIT = Object.fromEntries(FIELDS.unit.map(([name], i) => [name, i]));
const moves = (e) => (Number.isFinite(e.amount) ? (e.type === 'heal' ? e.amount : e.type === 'dmg' ? -e.amount : 0) : 0);

/** Every hero's death in a settled window, oldest first: [{ u, at }], at the instant the database writes on its death row. */
export function deathsIn(out) {
  const all = [];
  for (const m of out.members || []) {
    const u = m.summary && m.summary.unitIdEver;
    if (Number.isInteger(u)) for (const at of (m.hunt && m.hunt.hints && m.hunt.hints.death) || []) all.push({ u, at });
  }
  return all.sort((a, b) => a.at - b.at || a.u - b.u);
}

/* EACH UNIT'S HP AT AN INSTANT OF THE WINDOW: what it had at the window's start moved by its blows and heals, and the HP no event tells of (regen)
   spread evenly up to what it had at the end: the stored world's, or 0 where it was killed (timeline.js T13, the same rule). */
function healthOf(out, ends) {
  const book = new Map();
  for (const [id, [kind, max, hp]] of Object.entries(out.units || {})) book.set(Number(id), { kind, max, hp, from: null, moved: [], end: ends.get(Number(id)) || null });
  for (const s of out.track || []) { const b = book.get(s.u); if (b && b.from === null) b.from = s.atMs; }
  for (const e of out.events || []) {
    const b = book.get(e.t);
    if (!b) continue;
    if (e.type === 'kill') b.end = [e.atMs, 0, b.max];
    const d = moves(e);
    if (d) b.moved.push([e.atMs, d]);
  }
  return (u, at) => {
    const b = book.get(u);
    if (!b) return null;
    let hp = b.hp, all = b.hp;
    for (const [t, d] of b.moved) { if (t < at) hp += d; if (!b.end || t <= b.end[0]) all += d; }
    if (b.end && b.from !== null && b.end[0] > b.from) hp += (b.end[1] - all) * Math.min(1, Math.max(0, at - b.from) / (b.end[0] - b.from));
    const dead = !!b.end && b.end[1] === 0 && at >= b.end[0];
    return [b.kind, b.max, dead ? 0 : Math.max(1, Math.min(b.max, Math.round(hp)))];
  };
}

/* The stored world's units, read off its text by place: [instant, hp, maxHp] of every one still standing. */
function endsOf(out) {
  const ends = new Map();
  if (typeof out.world === 'string') for (const r of JSON.parse(out.world).u) if (r[UNIT.alive]) ends.set(r[UNIT.id], [out.settledTo, r[UNIT.hp], r[UNIT.maxHp]]);
  return ends;
}

/**
 * The clips of a settled window (accrue-hunt.js accrueHunt's answer): none when nobody died.
 * @param {any} out
 * @param {{key: string, seat: number, _weaponType?: string, hero?: any}[]} members  the settle's members (hunt-settle.js memberInput)
 */
export function clipsOf(out, members) {
  const deaths = deathsIn(out);
  if (!deaths.length) return [];
  const track = out.track || [], events = out.events || [], start = track.length ? track[0].atMs : deaths[0].at, health = healthOf(out, endsOf(out));
  const heroes = {};
  for (const m of out.members) { const u = m.summary && m.summary.unitIdEver, who = members.find((x) => x.key === m.key); if (Number.isInteger(u) && who) heroes[u] = [who.seat, who._weaponType || null, (who.hero && who.hero.role) || null]; }
  return [...new Set(deaths.map((d) => d.at))].map((at) => {   // two that fall in one instant are one death here
    const from = Math.max(start, at - CLIP_LEAD_MS), to = Math.max(at + 1, Math.min(out.settledTo, at + CLIP_TAIL_MS));
    /* where each unit stood as the clip opens: its last step before it, unless it was dead by then */
    const stood = new Map(), steps = [], dead = new Set(), seen = new Set();
    for (const e of events) if (e.type === 'kill' && e.atMs < from) dead.add(e.t);
    for (const s of track) { if (s.atMs <= from) { if (!dead.has(s.u)) stood.set(s.u, s); } else if (s.atMs <= to) steps.push(s.u, s.x, s.y, s.atMs - from); }
    const open = [...stood.values()].flatMap((s) => [s.u, s.x, s.y, 0]);
    for (let i = 0; i < steps.length; i += 4) seen.add(steps[i]);
    for (const u of stood.keys()) seen.add(u);
    const units = {};
    for (const u of seen) { const a = health(u, from), b = health(u, to); if (a) units[u] = [a[0], a[1], a[2], b[2]]; }
    const evs = [];
    for (const e of events) {
      const kept = e.atMs >= from && e.atMs <= to ? keptEvent(e, from) : null;
      if (kept) evs.push(kept);
    }
    return { from, to, at, data: { v: CLIP_VERSION, deaths: deaths.filter((d) => d.at === at).map((d) => [d.u, at - from]), heroes, units, steps: [...open, ...steps], events: evs } };
  });
}

/** A stored clip as timeline.js ingest reads a window, its instants the server's again: null for one this build cannot read. */
export function openClip(data, from, to) {
  if (!data || data.v !== CLIP_VERSION || !Array.isArray(data.steps) || !Array.isArray(data.events) || !data.units) return null;
  const track = [];
  for (let i = 0; i + 3 < data.steps.length; i += 4) track.push({ u: data.steps[i], x: data.steps[i + 1], y: data.steps[i + 2], atMs: from + data.steps[i + 3] });
  const row = (n) => Object.fromEntries(Object.entries(data.units).map(([u, r]) => [u, [r[0], r[1], r[n]]]));
  return { track, events: data.events.map(([type, at, more]) => ({ ...more, type, atMs: from + at })), units: row(2), endUnits: row(3), fromMs: from, toMs: to,
    deaths: data.deaths.map(([u, at]) => ({ u, atMs: from + at })), heroes: data.heroes };
}
