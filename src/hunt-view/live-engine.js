// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/live-engine.js — THE VIEWED CHARACTER'S HUNT, RUN LIVE IN THE BROWSER.
//
// Option B (Tyler 2026-10-19): the browser runs the SAME instance engine the edge
// settles with (src/core/combat-sim.js simulateHuntInstance over the member
// assembly src/core/member.js, on the ground src/core/hunt-ground.js), swing by
// swing as the clock reaches each boundary, and feeds what it produces into the
// character's playback timeline (src/hunt-view/timeline.js) a hair behind real
// time. The scene draws from that timeline exactly as it draws a server window:
// one renderer, one engine, no second path.
//
// PREDICTION ONLY (CLAUDE.md §1, §6). Nothing computed here is spent, credited or
// shown as owned: loot, gold and XP appear only from server envelopes. The engine
// gets the combat-swing seeds the server sends (hunt_live.seeds, domain 's') and a
// CONSTANT for the drop stream ('r'), which the server never sends, so a drop is
// not foreseeable from anything the browser holds.
//
// RECONCILE. After every swing the engine records the hash of its world
// (src/core/hunt-track.js worldHash over world-state's encoding). Each server commit
// carries the hash of the world it stored (hunt_check); a match leaves the
// prediction running, a mismatch (or a swing too old to judge) asks for a fresh
// start point (hunt_live), and reseed() replaces the prediction with the server's
// world, fast-forwards it to now, and eases every unit from where it is drawn to
// where it truly stands (timeline.rebase), never a teleport.
//
// A START POINT THIS BUILD CANNOT RUN (Sentry JAVASCRIPT-4C, release 0.2.63): the edge deploys before
// the client, so a tab still on the last build was handed worlds holding v0.2.64's Orchard Boar and
// Brook Bear; its engine threw reading the unknown kind's XP (damage.js landHit) in every frame and the
// hunt stood still until a reload. A world naming a monster, or a hunt naming a ground, this build's
// catalogues lack is not run, and a swing that throws stops the prediction: either way failed() names
// why and the live view plays the server's own windows (src/session/live-link.js). src/core is not
// touched: the server's results are the server's, this boundary only declines to predict them.
//
// PURE (no DOM). The caller owns the clock.
// ════════════════════════════════════════════════════════════════════════

import { simulateHuntInstance, fightItems } from '../core/combat-sim.js';
import { memberSide, frozenSide, frozenKey } from '../core/member.js';
import { huntGroundOf } from '../core/hunt-ground.js';
import { goneOf } from './gone-units.js';
import { huntTimeline, worldKey } from '../core/hunt-track.js';
import { encodeText as encodeWorld, decodeStored as decodeWorldRow } from '../core/hunt/world-state.js';
import { COMBAT_BALANCE } from '../core/combat.js';
import { HUNT_TUNING } from '../data/hunt-tuning.js';
import { stepCost } from '../core/hunt/grid.js';
import { SERVER_ONLY_EVENTS } from '../core/hunt/events.js';
import { holderTank, roleOf, engaged, challengeable } from '../core/hunt/targeting.js';
import { testSlot, aimsAtMonsters, ignores } from '../core/hunt/conditions.js';
import { aloneIn } from '../core/hunt/abilities.js';
import { xpMultFor, partyDmgFor } from '../core/live-events.js';
import { towerOf, towerEndsAt } from '../core/hunt/tower.js';
import { noteGains, noteEnd, noteBoss, hudGainsSince, viewerCoinPm } from './hud-ledger.js';
import { openEffects, noteEffects, effectsAt } from './effect-ledger.js';
export { worldDiff } from './live-diff.js';   // what a diverged start point differs in: loads with the engine (live-link.js)

/* How many swings of world hashes are kept to judge a server commit against. */
const KEEP_HASHES = 64;
/* How many swings of the world's own text are kept: a diverged verdict names what differs (worldAt, live-diff.js) when
   the start point that corrects it lands, a moment after a commit that lies at most one look-ahead behind. */
const KEEP_TEXTS = HUNT_TUNING.liveSeeds;
/* The most swings one call runs (a frame's advance, a catch-up): never an unbounded loop on the main thread. */
const MAX_SWINGS_PER_CALL = 64;
/* A party member's purse is withheld by the server: never let the prediction end its hunt for gold. */
const UNKNOWN_PURSE = Number.MAX_SAFE_INTEGER;

const isInt = (v) => Number.isSafeInteger(v);
/* An event drawn on the loot stream this prediction runs on a constant: never shown from here (the server's comes). */
const predicted = (ev) => !SERVER_ONLY_EVENTS.includes(ev.type);
/* WHAT EACH HERO FIGHTS WITH: every member's `hero` (heroSetup: target, stance, chase, distance, the bar,
   density, thresholds) by member key, the viewer's own, and a peer's as the key of its whole frozen row (member.js
   frozenKey: its `hero` and the numbers it fights with). The server reads them afresh at every settle, so a start
   point naming another one is a setup changed mid-hunt (r10), or a peer that gained a Level or a skill (LV-PULL). */
const setupOf = (live) => JSON.stringify(live.members.map((m) => [String(m.key), (m.frozen ? frozenKey(m.frozen) : m.hero) ?? null])
  .sort((a, b) => (a[0] < b[0] ? -1 : 1)));
/* Each peer's frozenKey by member key: what a commit's hunt_check.peers is judged against (peersStale). */
const peerKeysOf = (live) => Object.fromEntries(live.members.filter((m) => m.frozen).map((m) => [String(m.key), frozenKey(m.frozen)]));
/* The monster kinds of `world` this build's catalogue lacks (a newer server's), in first-seen order. */
const unknownKinds = (world, monsters) => [...new Set((world ? world.units : [])
  .filter((u) => u.side === 'mon' && !Object.hasOwn(monsters, u.kind)).map((u) => String(u.kind)))];
/* An engine error as the reason failed() gives. */
const reasonOf = (e) => String((e && e.message) || e).slice(0, 200);
/* THE CASTS WINDING UP in a server world at its instant `atMs` (each monster's persisted `cast`, src/core/hunt/marks.js), as the
   `spell` events that started them: a reload or a restart mid-windup draws the server's own mark again (spell-marks.js). Each
   id is its own ("cast.<unit>.<start>"): a cast is one mark per caster, whichever event brings it. */
function castsOf(world, atMs) {
  const out = [];
  for (const u of (world ? world.units : [])) {
    const c = u.side === 'mon' && u.alive && u.cast && typeof u.cast === 'object' ? u.cast : null;
    if (!c || !isInt(c.ms) || !isInt(c.left) || !isInt(atMs)) continue;
    const from = atMs - (c.ms - c.left);
    /* (a mend names the packmate it lands on: monster-spells.js begin) */
    out.push({ id: 'cast.' + u.id + '.' + from, type: 'spell', atMs: from, u: u.id, t: isInt(c.t) ? c.t : isInt(u.target) ? u.target : u.id, spell: c.s,
      shape: c.kind, x: c.x, y: c.y, dx: c.dx || 0, dy: c.dy || 0, r: c.r || 0, len: c.len || 0, ms: c.ms });
  }
  return out;
}
/*
 * THE DRAWN TIMING OF A SWING'S STEPS (display only: nothing reads it back). The engine stamps a step
 * with the 100 ms sub-step it began in, but a unit rolls continuously at its own speed (movement.js
 * MV-02: a step finished mid-sub-step rolls straight into the next), so a step that follows on truly
 * starts the instant the last one ended, and rolls for its length over the unit's speed (a diagonal
 * 1.414 times a straight one). Drawn at the stamp over one fixed tile time instead, a walk rushed its
 * diagonals and stood still at most tile boundaries (live v0.2.20 "choppy"). A unit's first sighting
 * (its spawn anchor) moves 1 ms before a step that starts on the same instant, so the timeline (one
 * step per unit and instant, timeline.js T2) keeps both and the hero never cuts two tiles at once.
 * `memo`: unit -> { x, y, end, first } across swings (the caller prunes it).
 */
export function timeSteps(steps, speedOf, memo) {
  const sub = HUNT_TUNING.stepMs;
  for (const s of steps) {
    const m = memo.get(s.u);
    if (!m) { s.stampMs = s.atMs; memo.set(s.u, { x: s.x, y: s.y, end: s.atMs, first: s }); continue; }
    if (m.x === s.x && m.y === s.y) continue;   // an anchor on the tile it is rolling to or holds
    const budget = Math.floor((Number(speedOf(s.u)) * sub) / 1000);   // movement.js stepUnit's budget
    const adjacent = Math.max(Math.abs(s.x - m.x), Math.abs(s.y - m.y)) === 1;
    if (!adjacent || !(budget > 0)) { memo.set(s.u, { x: s.x, y: s.y, end: s.atMs, first: null }); continue; }
    const start = Number.isFinite(m.end) && m.end >= s.atMs && m.end < s.atMs + sub ? m.end : s.atMs;
    const end = start + (stepCost(m.x, m.y, s.x, s.y) * sub) / budget;
    const at = Math.round(start);
    if (m.first && m.first.atMs >= at) m.first.atMs = at - 1;
    s.stampMs = s.atMs;   // the engine's own sub-step stamp (tests/hunt-live.mjs LV-D judges the swings on it)
    s.atMs = at;
    s.dur = Math.round(end) - at;
    memo.set(s.u, { x: s.x, y: s.y, end, first: null });
  }
  return steps;
}

/**
 * WHO HOLDS THE PACK, LAP BY LAP (display only; bug #59, Andy 10-22: "the lead tank doesn't hold
 * aggro"). With two or more tanks ONE holds a lap: the leader's pick every lap (Tyler 2026-10-22,
 * "One tank holds"), else the tanks take turns, less any far weaker than the strongest
 * (src/core/hunt/targeting.js holderTank, every rule). Answers Map(unit -> turn) for every living
 * tank of `world`: 'every' (holds this lap and every lap after), 'now' (this lap only),
 * 'later-every' (every lap from the next: the leader's pick waits for the lap to end), a whole
 * number (laps until its turn), 'guard' (another tank is the leader's pick) or 'weak' (out of the
 * turns: too weak). Read by asking the engine's own holderTank of this lap and of the laps after it
 * (the pending pick, world.holdNext, in force from the next), never a second copy of its rules.
 */
export function tankTurnsOf(world) {
  const out = new Map();
  if (!world || !Array.isArray(world.units)) return out;
  const tanks = world.units.filter((u) => u.alive && roleOf(u) && roleOf(u).tank);
  const runs = isInt(world.runs) && world.runs > 0 ? world.runs : 0;
  const laps = [];
  for (let lap = 0; lap <= tanks.length; lap++) {
    const h = holderTank({ world: lap === 0 ? world : Object.assign({}, world, { runs: runs + lap, hold: world.holdNext }) });
    laps.push(h ? h.id : null);
  }
  const later = laps.slice(1);
  const picked = tanks.some((u) => u.id === world.holdNext);
  for (const u of tanks) {
    const now = laps[0] === u.id, every = later.length > 0 && later.every((id) => id === u.id), next = later.indexOf(u.id);
    out.set(u.id, now && every ? 'every' : now ? 'now' : every ? 'later-every' : next >= 0 ? next + 1 : picked ? 'guard' : 'weak');
  }
  return out;
}

/**
 * DOES TANK `unit` HOLD THE PACK (display only; bug #61, Andy 10-22: "Challenge never procs")? Every engaged
 * foe of it (targeting.js engaged: in a hunt, every engaged monster) of `world` is on it, so its Challenge has nothing to take (the engine's own challengeable, the
 * reach the auto-cast and the bar slot share). False with nothing engaged, or for a hero that is no tank.
 */
export function holdsPackOf(world, unit) {
  const inst = { world };
  const u = world && Array.isArray(world.units) ? world.units.find((x) => x.id === unit) : null;
  if (!u || !u.alive || !roleOf(u) || !roleOf(u).tank) return false;
  const on = engaged(inst, u);
  return on.length > 0 && on.every((m) => m.target === unit) && challengeable(inst, u).length === 0;
}

/**
 * THE ENGINE'S OWN TEST OF A BAR SLOT (display only; SAY WHY, Tyler 2026-10-25: a slot that isn't firing says which of its
 * conditions holds it back). For `member`'s hero in `world`, a function slot -> { pass, mask, ignored }: conditions.js testSlot,
 * the one test the settle walks, so the words can't disagree with the fight. It writes nothing to the world, so asking can never
 * move the prediction's hash. Null while the hero is down or no monster is engaged: between pulls every attack waits, and that
 * is not this slot's doing. `atMs` is the instant that world stands at (a Mark is read against it).
 */
export function slotTesterOf(world, grid, member, items, atMs) {
  const u = world && Array.isArray(world.units) ? world.units.find((x) => x.id === member.unitId) : null;
  const inst = { world, grid };
  if (!u || !u.alive || !engaged(inst, u).length) return null;
  const h = { hs: member.hs, range: member.hero.range, ammo: member.hero.ammo, arm: member.hero.arm || null, items };
  const target = world.units.find((x) => x.id === u.target) || null;
  return (slot) => {
    const t = testSlot(inst, u, h, slot, atMs);
    return { pass: t.pass, mask: t.mask, ignored: aimsAtMonsters(slot) && ignores(slot, target) };
  };
}

/** THE ENGINE AS ITS LINK DRIVES IT: this engine and the link's stand-in before it loads (live-link.js IDLE) share it. The rest
 * (heroUnits, tower, spellWait, gainsSince) its readers test with `typeof` first, so the stand-in leaves them out.
 * @typedef {{ running: () => boolean, ended: () => boolean, stalled: () => boolean, failed: () => (string | null), end: () => ({ at: number, shown: number } | null), bossFell: () => (number | null),
 *   seededUntil: () => (number | null), seed: (live: any) => boolean, stop: () => void, catchingUp: () => boolean,
 *   behindMs: (serverNowMs: number) => number, openCasts: () => object[], sameSetup: (live: any) => boolean, peersStale: (hc: any) => boolean,
 *   reconcile: (hc: any) => string, check: (hc: any) => string, worldAt: (swingIndex: number) => (string | null), selfUnit: () => (number | null),
 *   catchUpSlice: (serverNowMs: number, aheadMs: number, more: () => boolean) => any, advance: (serverNowMs: number, feed: (b: any) => void) => number,
 *   reseed: (live: any, serverNowMs: number, aheadMs: number) => any }} LiveEngine */

/**
 * @param {{items: object, monsters: object}} o  the catalogues the edge prices with
 */
export function createLiveEngine(o) {
  const items = o.items, monsters = o.monsters;
  let st = null;
  /* Why the last start point or swing could not run (failed()), or null. */
  let failure = null;
  const fail = (why) => { failure = why; st = null; return null; };
  /* A catch-up run in slices (catchUpSlice): forward()'s run, kept for the prediction it steps. */
  let job = null;

  function start(live) {
    failure = null;
    if (!live || live.v !== 1 || !live.instance || !live.seeds || !Array.isArray(live.members)) return null;
    const where = huntGroundOf(String(live.instance.hunt));
    if (!where) return fail('no ground for the hunt ' + String(live.instance.hunt).slice(0, 60));
    const text = typeof live.instance.world === 'string' ? live.instance.world : null;
    let world, sides, fight;
    /* THE BURNING TOWER (src/core/hunt/tower.js): the floor the server read for this start point (hunt_live.instance.tower_floor, the
       edge's ctx.towerFloor), and the ground's own session mode (hunt-grounds.js `mode`, the same row the server froze the instance's
       from), so the prediction plays the climb the settle will. A climb with no floor is a start point this build can't read. */
    const tf = live.instance.tower_floor;
    const towerFloor = Number.isSafeInteger(tf) && tf >= 1 ? tf : null;
    try {
      if (towerOf(where.ground) && towerFloor === null) throw new Error('tower_floor');
      world = text ? decodeWorldRow(JSON.parse(text)) : null;
      /* the catalogue as this fight reads it (combat-sim.js fightItems: on the Danger scale every piece at the ground's base), the server's own */
      fight = fightItems(items, where.ground, live.members);
      sides = live.members.slice().sort((a, b) => (a.key < b.key ? -1 : 1))
        .map((mi) => (mi.frozen ? frozenSide(mi)
          : memberSide(Object.assign({}, mi, { gold: isInt(mi.gold) ? mi.gold : UNKNOWN_PURSE }), { items: fight })));
    } catch (e) { return fail('a start point this build cannot read: ' + reasonOf(e)); }
    const unknown = unknownKinds(world, monsters);
    if (unknown.length) return fail('unknown monster ' + unknown.join(', ').slice(0, 120));
    /* A LIVE EVENT and A TAVERN ROUND (hunt_live.instance.live_xp, .round_bonus): each member's windows by key, the server's own */
    const [lx, rb] = [live.instance.live_xp, live.instance.round_bonus].map((w) => (w && typeof w === 'object' ? w : null));
    const s = {
      towerFloor, sessionMode: typeof where.ground.mode === 'string' ? where.ground.mode : undefined,
      instance: String(live.instance.id),
      world, next: Number(live.instance.next_swing_at_ms), where, sides, items: fight,
      /* A restarted instance's fresh world counts on from its stored swing (combat-sim.js worldSwing):
         the server passes it, so must the browser, or its first swing asks for a seed index never sent. */
      worldSwing: Math.max(0, Math.floor(Number(live.instance.world_swing) || 0)),
      seeds: { from: Number(live.seeds.from), list: live.seeds.list.slice() },
      hashes: new Map(), texts: new Map(), starved: false, drawn: new Map(), end: null, boss: null,
      /* THE HUD'S LEDGER (src/shell/hud-predict.js; display only): the viewer's Level XP and kills this prediction played, by swing end */
      gains: [{ at: Number(live.instance.next_swing_at_ms), lx: 0, kills: {}, share: {} }],
      /* what stands on each hero, from when to when (./effect-ledger.js; display only) */
      effects: openEffects(world, Number(live.instance.next_swing_at_ms), st && st.instance === String(live.instance.id) ? st.effects : null),
      self: (live.members.find((m) => m.self) || {}).unitId ?? null,
      setup: setupOf(live), peers: peerKeysOf(live),
      /* a hero's Level XP and the party's damage at an instant (src/core/live-events.js), null when no window */
      xpMultOf: lx ? xpMultFor(sides, (sd) => lx[String(sd.mi.key)]) : null, dmgPmOf: rb ? partyDmgFor(sides, (sd) => rb[String(sd.mi.key)]) : null,
    };
    s.hashes.set(Number(live.instance.world_swing), live.instance.world_hash);
    if (text !== null) s.texts.set(Number(live.instance.world_swing), text);
    return s;
  }

  /* The swing a prediction runs next (the index the next world it computes is judged by follows it). */
  const swingOf = (s) => (s.world ? s.world.swing : s.worldSwing);

  /* Does the prediction hold the combat seed of its next swing? Asked BEFORE the swing runs: the sim
     moves its members' sessions on before it draws the seed, so a swing that starved half-way would
     leave a world the next seed can no longer replay. */
  const seeded = (s) => isInt(s.seeds.list[(s.world ? s.world.swing : s.worldSwing) - s.seeds.from]);

  /* One swing of the instance, from the engine's next boundary. */
  function swing(s) {
    const seed = (domain, index) => {
      if (domain !== 's') return 0;   // the drop stream is the server's alone
      const v = s.seeds.list[index - s.seeds.from];
      if (!isInt(v)) { const e = new Error('live: no combat seed for swing ' + index); e.starved = true; throw e; }
      return v;
    };
    if (!seeded(s)) { const e = new Error('live: no combat seed for the next swing'); e.starved = true; throw e; }
    const at = s.next, speeds = new Map(), before = s.world ? s.world.units.slice() : [];
    for (const u of before) speeds.set(u.id, u.speed);
    const sim = simulateHuntInstance({ world: s.world, nextSwingAtMs: at, members: s.sides.map((x) => x.member),
      worldSwing: s.worldSwing },
    { toMs: at + 1, tickMs: COMBAT_BALANCE.tickMs, seed, ground: s.where.ground, grid: s.where.grid, monsters, items: s.items,
      ...(s.xpMultOf ? { xpMultOf: s.xpMultOf } : {}), ...(s.dmgPmOf ? { dmgPmOf: s.dmgPmOf } : {}), ...(s.sessionMode ? { sessionMode: s.sessionMode } : {}),
      ...(s.towerFloor !== null ? { towerFloor: s.towerFloor } : {}) });
    /* THE INSTANCE HAS ENDED (every member left: a death and the party's end with it, a leave, stamina):
       the engine runs no swing and its clock stands. A prediction that kept calling it never caught up:
       64 empty swings a frame, then a catch-up whose loop never ended (live v0.2.22, Andy: the tab froze
       when the tank died, and again on every reload until the server closed the hunt). It stops here and
       holds its world until the server's answer ends the hunt (live-link.js off). */
    if (!(sim.nextSwingAtMs > at)) { s.ended = true; const e = new Error('live: the instance has ended'); e.ended = true; throw e; }
    s.world = sim.world;
    s.next = sim.nextSwingAtMs;
    noteEnd(s, sim, at); noteBoss(s, sim, monsters);
    noteGains(s, sim, monsters, viewerCoinPm(s));   // the swing's coin multiple for the HUD's gold line, display only
    noteEffects(s.effects, s.world, before, sim.events, s.next);
    if (s.world) {
      const text = encodeWorld(s.world);
      s.hashes.set(s.world.swing, worldKey(s.world));
      if (s.hashes.size > KEEP_HASHES) s.hashes.delete(s.hashes.keys().next().value);
      s.texts.set(s.world.swing, text);
      if (s.texts.size > KEEP_TEXTS) s.texts.delete(s.texts.keys().next().value);
    }
    /* THE SWING'S END (timeline.js T13): every unit's HP at the next boundary, so the bar carries the HP the events
       do not (a hero's regen) and never reads below the engine's. The next swing's own book restates it. */
    /** @type {Record<number, [string, number, number]>} */
    const endUnits = {};
    for (const u of (s.world ? s.world.units : [])) endUnits[u.id] = [u.kind, u.maxHp, u.hp];
    const tl = Object.assign(huntTimeline(sim.track, sim.events.filter(predicted), at, sim.nextSwingAtMs, at, sim.units), { endUnits, gone: /** @type {{u: number, atMs: number}[]} */ ([]) });
    tl.gone = goneOf(before, s.world ? s.world.units : [], tl.hunt_track, tl.hunt_events, s.next);
    const alive = new Set();
    for (const u of (s.world ? s.world.units : [])) { if (!speeds.has(u.id)) speeds.set(u.id, u.speed); alive.add(u.id); }
    timeSteps(tl.hunt_track, (id) => speeds.get(id), s.drawn);
    for (const id of s.drawn.keys()) if (!alive.has(id)) s.drawn.delete(id);
    return tl;
  }

  /*
   * CATCH UP. Run every swing whose boundary lies at or before `until` (= the server's now plus the
   * ease the caller draws over) WITHOUT playing the past, and answer the state AT `until`, not at the
   * end of the last swing run (that lay up to a swing in the future: every unit was eased onto where it
   * would stand at the next boundary and then stood there until it came, live v0.2.21 "choppy"):
   *   positions/alive  every unit standing at `until` (spawned and not killed by then) and its tile
   *   units            { id: [kind, maxHp, hp at `until`] } (the bars carry on from the true HP)
   *   track/events     what the swings run hold AFTER `until`: played on as usual, nothing skipped
   *   spells           the monsters' spells still winding up at `until` (their `spell` events): the screen marks them, never missing one
   *                    whose start it skipped (a reload or a restart mid-windup)
   *   kills/fallen     the deaths at or before `until` (and each victim's book row at 0 HP): a monster killed inside the skipped span is
   *                    drawn falling, never left standing at its last tile (live v0.2.21 "the kobold
   *                    was still standing at the end"); their ids are the engine's, so a death the
   *                    screen already played is not played twice (timeline.js T1)
   * A RUN IN SLICES (catchUpSlice): forward() is that run kept between calls; run(more) asks `more()` after
   * each swing whether this call may run another, and answers true when done, false while swings remain,
   * null when one threw. The same swings, the same `until`, the same answer as one call (fastForward).
   */
  function forward(serverNowMs, aheadMs) {
    const until = serverNowMs + Math.max(0, Math.floor(Number(aheadMs) || 0));
    const pos = new Map(), killed = new Set(), hp = {}, kills = [], track = [], events = [];
    /* the spells winding up at `until`: those of the world it starts from, then each the skipped span starts or ends */
    const open = new Map(castsOf(st.world, st.next).map((ev) => [ev.u, ev]));
    /* Every unit the start point's world holds is named and sized from that world, as combat-sim's own
       unit book is at a window's start: a restart whose instant lies before the start point's next
       boundary runs NO swing (the server settles to the boundary after its now, up to a swing ahead of
       the instant drawn), and its units were placed with no kind; the scene could not draw them
       ("[hunt-scene] no sprite for unit 780 (null)", Andy 10-22) until a later swing named them. */
    for (const u of (st.world ? st.world.units : [])) {
      if (u.alive) pos.set(u.id, [u.x, u.y]);
      hp[u.id] = [u.kind, u.maxHp, u.hp];
    }
    const of = st;
    let n = 0;
    /* The last swing run (the one `until` falls in): its span, each unit's HP at its start, the HP its events move, and at its end. */
    let last = null;
    const due = () => st.next <= until && n < MAX_SWINGS_PER_CALL;
    function run(more) {
      while (due()) {
        let tl;
        try { tl = swing(st); } catch (e) { if (e && e.starved) st.starved = true; if (e && (e.starved || e.ended)) return true; return fail(reasonOf(e)); }
        n++;
        for (const [k, v] of Object.entries(tl.hunt_units || {})) hp[k] = v.slice();
        for (const s of tl.hunt_track) { if (s.atMs <= until) pos.set(s.u, [s.x, s.y]); else track.push(s); }
        const moved = {};
        for (const ev of tl.hunt_events) {
          /* a bleed tick is booked once, by its dmg event (timeline.js T13) */
          const d = Number.isFinite(ev.amount) && (ev.type === 'dmg' || ev.type === 'heal') ? (ev.type === 'heal' ? ev.amount : -ev.amount) : null;
          if (d !== null) moved[ev.t] = (moved[ev.t] || 0) + d;
          if (ev.atMs > until) { events.push(ev); continue; }
          if (ev.type === 'kill' && isInt(ev.t)) { killed.add(ev.t); kills.push(ev); }
          if (ev.type === 'spell') open.set(ev.u, ev);
          else if (ev.type === 'spell_end') open.delete(ev.u);
          const r = hp[ev.t];
          if (r && d !== null) r[2] = Math.max(0, Math.min(r[1], r[2] + d));
        }
        for (const g of tl.gone) pos.delete(g.u);   // not in the world any more: never placed again (a killed one lies by its kill)
        last = { from: tl.hunt_from_ms, to: st.next, start: tl.hunt_units || {}, moved, end: tl.endUnits || {} };
        if (more && !more()) return !due();
      }
      return true;
    }
    /* A unit's book row at `until` (timeline.js T13): the HP the last swing moved without an event (regen) spread to the
       instant, and a living unit never below 1 HP (the engine kills at 0). */
    const rowAt = (u) => {
      const r = hp[u].slice();
      const s0 = last && last.start[u], e = last && last.end[u];
      if (s0 && e && last.to > last.from) {
        const f = Math.min(1, Math.max(0, (until - last.from) / (last.to - last.from)));
        r[2] += Math.round((e[2] - s0[2] - (last.moved[u] || 0)) * f);
      }
      r[2] = Math.max(1, Math.min(r[1], r[2]));
      return r;
    };
    function result() {
      const positions = new Map(), alive = new Set(), units = {}, fallen = {};
      for (const u of killed) if (hp[u]) fallen[u] = [hp[u][0], hp[u][1], 0];
      for (const [u, xy] of pos) {
        if (killed.has(u)) continue;
        positions.set(u, xy); alive.add(u);
        if (hp[u]) units[u] = rowAt(u);
      }
      /* a unit that first appears after `until` (a respawn) is alive too: its steps are played on, and it is
         named and sized from the swing that spawned it (the run's unit book), or the scene cannot draw it until
         the next swing names it ("[hunt-scene] no sprite for unit 6..17 (null)", Andy #65 at a switch) */
      for (const s of track) { alive.add(s.u); if (!units[s.u] && !killed.has(s.u) && hp[s.u]) units[s.u] = rowAt(s.u); }
      return { positions, alive, units, fallen, fromMs: until, track, events, kills, spells: [...open.values()] };
    }
    return { of, run, result };
  }
  function fastForward(serverNowMs, aheadMs) {
    const f = forward(serverNowMs, aheadMs);
    return f.run(null) ? f.result() : null;
  }

  return {
    /** Begin from a server start point (hunt_live). Answers false when it cannot run it. */
    seed(live) { st = start(live); return !!st; },
    /**
     * Does a start point carry the setups this prediction runs (setupOf)? One that does not was changed
     * mid-hunt: the server settles from its world with the new one, so the prediction must restart from it.
     */
    sameSetup: (live) => !!st && !!live && Array.isArray(live.members) && setupOf(live) === st.setup,
    /** The monsters' spells winding up in the world the prediction starts from, as `spell` events (castsOf): a fresh start draws them. */
    openCasts: () => (st && st.world ? castsOf(st.world, st.next) : []),
    /** Is a prediction running? */
    running: () => !!st && !st.starved && !st.ended,
    /** Did the prediction run to the instance's end (every member left)? It holds its world and runs nothing more. */
    ended: () => !!st && st.ended === true,
    /** The newest end it played, of any hero (hud-ledger.js noteEnd), or null: the page asks the server then (live-link.js _noteEnd). */
    end: () => (st ? st.end : null),
    bossFell: () => (st ? st.boss : null),   // the newest boss kill it played (its instant, ms), or null (hud-ledger.js noteBoss)
    /**
     * Why the prediction could not run (a start point naming a monster or ground this build lacks, one it cannot
     * read, a swing that threw), or null. It holds no world then: running(), stalled() and ended() are all false.
     */
    failed: () => failure,
    /** The viewed character's unit in the instance (null before the first swing places it). */
    selfUnit: () => (st ? (st.sides.find((x) => x.mi && x.mi.self) || {}).member?.unitId ?? st.self : null),
    /** Every hero of the instance: [{ unit, seat, self, role }] (unit null before its first swing). */
    heroUnits: () => (st ? st.sides.map((x) => ({ unit: Number.isInteger(x.member.unitId) ? x.member.unitId : null,
      seat: x.mi.seat, self: x.mi.self === true, role: x.member.hero.role })) : []),
    /** The tanks' turns at holding the pack (tankTurnsOf) in the world this prediction runs: the server's
        start point, judged against every server commit and replaced on a mismatch. Null when none runs. */
    tankTurns: () => (st && st.world && !st.ended ? tankTurnsOf(st.world) : null),
    /** Does tank `unit` hold every engaged monster in the world this prediction runs (holdsPackOf)? False when none runs. */
    holdsPack: (unit) => !!st && !!st.world && !st.ended && holdsPackOf(st.world, unit),
    /** Does hero `unit` hunt alone in the world this prediction runs (the engine's own aloneIn: an alone spell's gate)? Null when none runs. */
    alone(unit) {
      const u = st && st.world && !st.ended ? st.world.units.find((x) => x.id === unit) : null;
      return u ? aloneIn(st.world, u) : null;
    },
    /** The engine's test of a bar slot for hero `unit`, in the world this prediction runs (slotTesterOf). Null when none runs. */
    slotTester(unit) {
      const side = st && st.world && !st.ended ? st.sides.find((x) => x.member.unitId === unit) : null;
      return side ? slotTesterOf(st.world, st.where.grid, side.member, st.items, st.next) : null;
    },
    peek: () => (st && st.world && !st.ended ? { st, monsters } : null),   // to read, never to write (cast-view.js); null when none runs
    /**
     * THE CLIMB in the world this prediction runs (the Burning Tower): { floor (the room standing, or about to), endsAtMs (the instant its
     * time runs out: tower.js towerEndsAt), atMs (the instant that world stands at) }, or null off the Tower or with none running. The hunt
     * bar reads it: display only, and every server start point replaces the floor it counts from.
     */
    tower() {
      if (!st || st.ended || st.towerFloor === null) return null;
      const w = st.world;
      if (!w || !Number.isSafeInteger(w.towerFloor)) return { floor: st.towerFloor, endsAtMs: null, atMs: st.next };
      return { floor: w.towerFloor, endsAtMs: towerEndsAt(w, towerOf(st.where.ground)), atMs: st.next };
    },
    /** What stands on hero `unit` at server instant `t` (./effect-ledger.js effectsAt), and the Signature it wears: { list, signature }. Null when none runs. */
    effects(unit, t) {
      const u = st && st.world && !st.ended ? st.world.units.find((x) => x.id === unit) : null;
      return u ? { list: effectsAt(st.effects, unit, t), signature: u.signature || null } : null;
    },
    /** The server instant of the next swing boundary (null when not running). */
    nextAt: () => (st ? st.next : null),
    /**
     * A standing monster of `kind` and its spell `spell` in the world this prediction runs (monster-spells.js PERSISTED): { leftMs (its
     * wait before it may start again, 0 ready), casting (its windup's ms left, or null), atMs (the instant that world stands at) }, or
     * null when none runs, none stands or it is not in a fight yet (its first casts not drawn). The boss bar's countdown reads it: display only.
     */
    spellWait(kind, spell) {
      const u = st && st.world && !st.ended ? st.world.units.find((x) => x.side === 'mon' && x.alive && x.kind === kind) : null;
      if (!u || !u.spellCds) return null;
      return { leftMs: Math.max(0, Number(u.spellCds[spell]) || 0), casting: u.cast && u.cast.s === spell ? Math.max(0, u.cast.left) : null, atMs: st.next };
    },
    /**
     * Run every swing whose boundary the server clock has reached; each one's playback batch goes to
     * `feed` (timeline.ingest's shape). Answers how many swings ran.
     */
    advance(serverNowMs, feed) {
      if (!st || st.starved || st.ended || !Number.isFinite(serverNowMs)) return 0;
      let n = 0;
      while (st.next <= serverNowMs && n < MAX_SWINGS_PER_CALL) {
        let tl;
        try { tl = swing(st); } catch (e) { if (e && e.starved) st.starved = true; if (e && (e.starved || e.ended)) break; fail(reasonOf(e)); return n; }
        n++;
        feed({ track: tl.hunt_track, events: tl.hunt_events, units: tl.hunt_units, fromMs: tl.hunt_from_ms, endUnits: tl.endUnits, toMs: st.next, gone: tl.gone });
      }
      return n;
    },
    /**
     * Judge a server commit (hunt_check { world_swing, world_hash }): 'match', 'diverged', 'ahead' (a swing a
     * running prediction will reach on the seeds it holds: the server settles to its own now, and the clock this
     * prediction runs on is measured from answers that took time to arrive, so this says nothing about the world) or
     * 'unknown' (a swing it no longer remembers, or one it can never reach: out of seeds, or ended before it).
     */
    check(hc) {
      if (!st || !hc || !isInt(hc.world_swing)) return 'unknown';
      const h = st.hashes.get(hc.world_swing);
      if (h === undefined) {
        const reach = !st.starved && !st.ended && hc.world_swing > swingOf(st) && hc.world_swing <= st.seeds.from + st.seeds.list.length;
        return reach ? 'ahead' : 'unknown';
      }
      return h === hc.world_hash ? 'match' : 'diverged';
    },
    /**
     * A server commit's check (hunt_check, with the next seeds): on a match, or a swing still ahead, the
     * prediction runs on with the new seeds (and resumes if it had run out); answers check()'s verdict.
     */
    reconcile(hc) {
      const v = this.check(hc);
      if ((v === 'match' || v === 'ahead') && hc.seeds && isInt(hc.seeds.from) && Array.isArray(hc.seeds.list)) {
        const from = hc.seeds.from, list = hc.seeds.list;
        /* A seed below the prediction's next swing is never read again (swing() reads its own index and up),
           so it is dropped: kept from the first seed ever sent, the list and this merge grew with the hunt's
           age, every commit (tests/hunt-live.mjs LV-G). */
        const keepFrom = Math.max(Math.min(st.seeds.from, from), st.world ? st.world.swing : st.worldSwing);
        const merged = [];
        for (let i = keepFrom; i < from + list.length; i++) {
          merged.push(i >= from ? list[i - from] : st.seeds.list[i - st.seeds.from]);
        }
        st.seeds = { from: keepFrom, list: merged };
        st.starved = false;
      }
      return v;
    },
    /**
     * Does a commit name a peer that fights otherwise than the frozen row this prediction runs (hunt_check.peers, member.js
     * frozenKey: a Level or skill it gained, a buff run out, a setup changed)? The world may still agree, but the prediction
     * runs on stale numbers from here: the caller asks for a start point, which restarts it (sameSetup). False with no
     * prediction or no keys (an older edge); a key only the commit names (a member who joined) is the world hash's to judge.
     */
    peersStale(hc) {
      if (!st || !hc || !hc.peers || typeof hc.peers !== 'object') return false;
      for (const [k, v] of Object.entries(hc.peers)) if (Object.hasOwn(st.peers, k) && st.peers[k] !== v) return true;
      return false;
    },
    /**
     * Replace the prediction with a server start point and fast-forward it to `serverNowMs` + `aheadMs`
     * (fastForward's answer, for the caller to ease the drawing onto: timeline.rebase), or null when it
     * cannot run it. The past it ran is not played (that time is already on screen) except its deaths.
     */
    reseed(live, serverNowMs, aheadMs) {
      const s = start(live);
      if (!s) { st = null; return null; }
      st = s;
      return fastForward(serverNowMs, aheadMs);
    },
    /** A prediction that holds a world but cannot step it (out of seeds: restart it eased, never fed; or ended). */
    stalled: () => !!st && (st.starved || st.ended === true),
    /** The swing the prediction runs next (null without one): read by a hang report, never by the hunt. */
    swingIndex: () => (st ? (st.world ? st.world.swing : st.worldSwing) : null),
    /** How far (ms) the prediction's next boundary lies behind `serverNowMs` (0 when it is up to date or not running). */
    behindMs: (serverNowMs) => (st && !st.starved && !st.ended && Number.isFinite(serverNowMs) ? Math.max(0, serverNowMs - st.next) : 0),
    /**
     * A prediction more than a swing behind (a background tab's paused frame loop): its missed swings are
     * already in the past, so they are run without being played and the caller eases onto the result
     * (reseed's answer shape), instead of feeding them and drawing their end at once.
     */
    catchUp(serverNowMs, aheadMs) { return st && !st.starved && !st.ended ? fastForward(serverNowMs, aheadMs) : null; },
    /**
     * catchUp IN SLICES (a tab back from the background: up to MAX_SWINGS_PER_CALL swings as one task of 213-259 ms):
     * the same run, `more()` asked after each swing whether this call may run another. Answers catchUp's answer
     * once the run is done, undefined while swings remain (call again: the run keeps the instants of its first
     * call), null when no prediction runs (or a swing threw: failed()). A restart (seed, reseed) drops the run.
     */
    catchUpSlice(serverNowMs, aheadMs, more) {
      if (!st || st.starved || st.ended) { job = null; return null; }
      if (!job || job.of !== st) job = forward(serverNowMs, aheadMs);
      const done = job.run(more);
      if (done === false) return undefined;
      const j = job; job = null;
      return done === null ? null : j.result();
    },
    /** Is a sliced catch-up under way (catchUpSlice answered undefined) for the prediction running now? */
    catchingUp: () => !!job && !!st && job.of === st,
    /**
     * The server instant the look-ahead runs out: the boundary of the first swing it holds no combat
     * seed for (null when not running). The session asks for more before it comes (live-link.js
     * refillDelayMs), so the prediction never stands waiting for seeds.
     */
    seededUntil() {
      if (!st || st.starved || st.ended) return null;
      const swing = st.world ? st.world.swing : st.worldSwing;
      return st.next + (st.seeds.from + st.seeds.list.length - swing) * COMBAT_BALANCE.tickMs;
    },
    /** The viewer's gains this prediction played after server instant atMs (a save's settled point; hudGainsSince), or null. */
    gainsSince(atMs) { return st && st.gains ? hudGainsSince(st.gains, atMs) : null; },
    /** What the prediction's member sinks would have dropped (inert: it proves drops are NOT foreseen). */
    predictedDrops() {
      const out = {};
      for (const x of (st ? st.sides : [])) for (const [id, n] of Object.entries(x.itemDelta || {})) out[id] = (out[id] || 0) + n;
      return out;
    },
    /** How many combat seeds the prediction holds (tests: bounded by the look-ahead, never by the hunt's age). */
    heldSeeds: () => (st ? st.seeds.list.length : 0),
    /** The hash of the prediction's world at a swing (tests). */
    hashAt: (swingIndex) => (st ? st.hashes.get(swingIndex) ?? null : null),
    /** The prediction's world text at a recent swing, or null (a diverged verdict names what differs: live-diff.js). */
    worldAt: (swingIndex) => (st ? st.texts.get(swingIndex) ?? null : null),
    stop() { st = null; failure = null; job = null; },
  };
}
