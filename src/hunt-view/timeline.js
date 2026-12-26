// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/timeline.js — THE HUNT'S VISUAL TIMELINE, PLAYED SMOOTHLY.
//
// PURE. Two things reach the client from a hunt, and they are kept apart
// (Tyler, 2026-10-17):
//   the SNAPSHOT  the envelope sections (src/session/hunt-sections.js), REPLACED
//                 by every envelope. It always wins for numbers.
//   the TIMELINE  this module: the settle response's `hunt_track` (unit tile
//                 steps, server ms) and `hunt_events` (each with a stable `id`
//                 and a server `atMs`), merged into one buffer and played back
//                 at frame rate, a fixed delay behind the server.
//
// THE RULES
//   T1 an event is delivered once: a batch that repeats ids (the next settle
//      restating the window's tail) adds nothing.
//   T2 a track step is kept once per (unit, atMs); a unit rolls from the tile it
//      was on to the step's tile over `tileMs`, never jumping, and with no newer
//      step it HOLDS its last tile (a window gap never invents a step).
//   T3 the server→client clock offset is measured per batch but only ever
//      moves `skew` of the way to a new measurement, so a new batch or a new
//      envelope never restarts or rewinds a running animation.
//   T3c A CLOCK THAT STOOD is not skew: a measurement CLOCK_STOOD_MS or more EARLIER than the offset is taken whole. A late answer only ever
//      measures later, so an earlier one that far is a client clock that stopped (a laptop asleep: performance.now stands on macOS, Linux
//      and Android) or a server clock moved on. Eased in, the view waited on a past the server had left: 10 minutes asleep and nothing
//      moved for the 99 s it was watched (QA pass 11).
//   T4 a snapshot pose that disagrees with where the timeline left a unit adds
//      ONE walking step toward it (reconcile gently); it never teleports a unit
//      that is mid-step and never rewrites a step already played.
//   T6 the UNIT BOOK: each batch's `units` ({ id: [kind, maxHp, hp at the batch's start] },
//      the settle answer's hunt_units) names and sizes a unit (a hero too), each batch re-sizing it (a Level-up raises max HP), and its
//      bar at the instant shown is that start HP moved by the dmg / heal events at or before the
//      instant (hpAt): the HP of the moment drawn, never the snapshot's later number.
//   T7 a step that does not move the unit (an anchor on the tile it already holds) adds nothing.
//   T8 REBASE (the live view's reconcile, src/hunt-view/live-engine.js): every step and queued
//      event after the instant is dropped and each unit gets ONE step toward where it truly
//      stands, rolled over max(easeMs, its distance x EASE_MS_PER_TILE), never a teleport. Further than FADE_TILES the
//      ease is a FADE (positionAt's `fade`, the scene's alpha): out at the start, unseen across the ground, in on its tile, as
//      a straight ease drawn whole slid units through walls at ~16 tiles/s (QA 12-06 #6). A dropped
//      event is forgotten with its HP change (T1 lets the restarted prediction play it again).
//   T9 the delay can be changed (setDelay): the live view plays a hair behind real time, a
//      server-paced character a poll behind.
//   T10 ONE HUNT AT A TIME: clear() forgets every unit when the character's hunt session changes
//      (unit ids restart in every instance: a unit kept from the last hunt was drawn on the new
//      ground's walls and slid from there across the map, live v0.2.20).
//   T5 bounded: at most `maxSteps` per unit and `maxEvents` remembered ids, and
//      a unit the snapshot's pose no longer lists is forgotten once its last step
//      is `forgetMs` behind the pose (a corpse has lain; a respawn is a new id).
//   T17 A PULL (the Chain Scythe, src/core/hunt/drag.js): one step several tiles long, drawn as a quick eased slide over its own `dur`, never
//      a walk at the unit's pace and never T8's fade: the player must see who was pulled and to whom. The slide leaves from where the unit is
//      DRAWN (mid-step too) and closes on where it stands by then, so a step taken before the slide is over bends it and never cuts it short.
//      A step may `wait` before it slides (a gathered monster, until the Fireball is over it: big-moves.js).
//   T18 A HELD BLOW (big-moves.js): an event drawn later than it was settled plays at its `atMs` and keeps the engine's instant as `hitMs`. The bar keeps
//      the HP until the blow is drawn (every base after `hitMs` already has it), its monster stands until then, and a rebase drops it only by `hitMs`.
//   T11 FORGET (the live view, which reads no pose): forget(u) drops a unit the scene has
//      finished drawing (its corpse has lain), steps and book, once nothing it holds is still
//      to play (no step rolling or ahead of the instant shown, no queued event naming it).
//      Kept, a long hunt held every unit it ever spawned and the scene walked them all every
//      frame. A step or book row for it at or before the instant it was forgotten at is the
//      past restated and is refused (a finished corpse never stands up again); a newer one is
//      the server saying it stands, and is taken.
//   T12 A POSE NEVER PLACES A CORPSE: a unit the snapshot lists dead that the timeline does not hold
//      died where nothing drew it (a reload, a hero switched back to) and gets no step; placed, it
//      stood up with an empty bar (e-20261021-mobs).
//   T13 THE BAR IS THE ENGINE'S HP, NEVER LOWER (Andy 2026-11-06: "my tank at 0 hp", the server had him alive).
//      The book's events miss the HP the engine moves without one (a hero's regen, a leashed monster's reset),
//      so between two bases the HP the events do not explain is spread evenly over the span, and a batch may
//      carry its window's END (`endUnits` at `toMs`, the live engine's swing) so the next base is known at once.
//      A bleed tick is booked once: its `dmg` event carries what landed, the `status_tick` only the roll.
//      A unit alive at the instant (the base in force holds it above 0 HP and no kill naming it lies between
//      that base and the instant) reads at least 1 HP: the engine kills at 0, so a living 0 is always drift.
//   T14 THE SNAPSHOT'S HP IS A BASE (live v0.2.114: "1 / 415" for up to a minute after a reload, the hero alive and well).
//      A server window names each unit's HP at its START only. One longer than the playback delay (a hunt the server
//      settled late: the page was closed or frozen) is played from deep inside, where its blows had all landed and none
//      of its regen had, and no later base was known until the live view's start point landed: the bar sank to T13's
//      floor. The pose (the hunt section, replaced by every envelope) holds every unit's HP at `at_ms`, the instant the
//      window ends at, so reconcile() books it as a base for each unit the book holds: the window's end is known the
//      moment it lands, and a hero nobody views (plain reads, no windows) reads each read's HP, not its last viewed one.
//   T16 GONE WITH NO DEATH: a batch's `gone` ([{ u, atMs }], gone-units.js) names the monsters the world dropped without a kill (a pack
//      stood up again at another size). Each is forgotten, as T11, once the screen reaches its instant; one with a kill lies as a corpse.
//   T15 upcoming(now, aheadMs): the queued events of the next moments, read-only (a swing winds up before its blow).
//
// Rendering, simulation and persistence run on independent clocks: the caller
// asks positionAt()/advance() with its own frame clock; the server ticks at its
// own cadence; nothing here waits on the 10 s world tick.
// ════════════════════════════════════════════════════════════════════════

const DEFAULTS = Object.freeze({ delayMs: 600, tileMs: 312, skew: 0.1, maxSteps: 64, maxEvents: 4096, forgetMs: 15000 });

const isInt = (v) => Number.isSafeInteger(v);
/* T3c: past any answer's lateness the offset could hold (a first answer 5 s late eases in as before). */
const CLOCK_STOOD_MS = 8000;
/* T8: an eased unit rolls at most this fast (a tile in 60 ms is a quarter tile a 60 fps frame). */
const EASE_MS_PER_TILE = 60;
/* T8: a rebase further than this (tiles) fades the unit out and in instead of drawing it sliding across the ground */
const FADE_TILES = 1.5;
/* T8: the share of a far ease at each end the unit is still (or already) seen in; between them it is drawn unseen */
const FADE_EDGE = 0.1;
/* T2b: a walk step that followed its previous one within this many of that step's tile times is part of a walk: its
   pace (the unit's speed; a diagonal 1.414 x) is the one measured from that previous step */
const STRIDE_SLACK = 2;
/* T17: no pull slides longer than this, so the look for one under way ends here */
const SLIDE_WITHIN_MS = 1000;

/** How long an ended wind-up is said (castOf). */
const CAST_BROKEN_MS = 1800;

/** The id an event is de-duplicated by: the server's, or one derived from its fields. */
function eventKey(ev) {
  if (ev && (typeof ev.id === 'string' || isInt(ev.id))) return 'i:' + ev.id;
  return 'f:' + [ev.type, ev.atMs, ev.u, ev.t, ev.amount, ev.item, ev.ability, ev.status].join('|');
}

/**
 * @param {object} [o]  overrides of DEFAULTS
 */
export function createTimeline(o) {
  const cfg = Object.assign({}, DEFAULTS, o || {});
  let offset = null;                 // clientMs - serverMs
  let lastM = null;                  // T3b: the latest measurement, unsmoothed
  const steps = new Map();           // unit -> [{x, y, atMs}] ascending
  const seen = new Set();            // event keys, insertion order (bounded)
  const queue = [];                  // events not yet played, ascending atMs
  const listeners = new Set();
  const arrivals = new Set();        // told of each NEW event at ingest (the alerts), before playback
  const book = new Map();            // unit -> { kind, maxHp, maxAt, bases: [[atMs, hp, maxHp]], deltas: [[atMs, d]], kills: [atMs] } (T6, T13)
  const gone = new Map();            // T11: unit -> the server instant it was forgotten at (bounded: maxEvents)
  const leaves = new Map();          // T16: unit -> the server instant it left the world at
  /* T11: is this (unit, server instant) the past of a unit already forgotten? */
  const past = (u, atMs) => gone.has(u) && atMs <= gone.get(u);

  function measure(serverNowMs, clientNowMs) {
    if (!isInt(serverNowMs) || !Number.isFinite(clientNowMs)) return;
    const m = clientNowMs - serverNowMs;
    lastM = m;
    if (offset !== null && m <= offset - CLOCK_STOOD_MS) offset = null;   // T3c
    offset = offset === null ? m : offset + (m - offset) * cfg.skew;
  }

  /** The server instant the screen shows at client time `now`. */
  function serverAt(now) { return offset === null ? null : now - offset - cfg.delayMs; }
  /** The server's clock now (no playback delay), or null before the first measurement. */
  function serverNowAt(now) { return offset === null ? null : now - offset; }
  /** T3b: the server's clock now by its LATEST answer, unsmoothed: for a stamp that pairs a time with the numbers that same answer carried
      (away-recap.js). The eased offset is for playback; after a clock jump (a device clock set, a QA day skip) it lags for minutes. */
  function serverClockAt(now) { return lastM === null ? null : now - lastM; }

  /* Each step carries the unit's ODOMETER `d` (tiles walked up to the end of this step)
     and its HEADING (hx, hy: the last step that moved, this one included), both derived
     from the steps alone, so a walk cycle and a facing are functions of time that a
     later batch can extend but never rewind. Recomputed from an out-of-order insert on;
     trimming the oldest steps keeps every kept step's values. */
  function derive(a, from) {
    for (let k = Math.max(0, from); k < a.length; k++) {
      const s = a[k], p = a[k - 1];
      const dx = p ? s.x - p.x : 0, dy = p ? s.y - p.y : 0;
      s.d = (p ? p.d : 0) + Math.hypot(dx, dy);
      const moved = dx !== 0 || dy !== 0;
      s.hx = moved ? dx : p ? p.hx : 0;
      s.hy = moved ? dy : p ? p.hy : 1;
    }
  }

  function addStep(u, x, y, atMs, dur, far, pull, wait) {
    if (![u, x, y, atMs].every(isInt)) return false;
    let a = steps.get(u);
    if (!a) { if (past(u, atMs)) return false; a = []; steps.set(u, a); }
    if (a.some((s) => s.atMs === atMs)) return false;
    let i = a.length;
    while (i > 0 && a[i - 1].atMs > atMs) i--;
    if (i > 0 && a[i - 1].x === x && a[i - 1].y === y) return false;   // T7: holds its tile already
    a.splice(i, 0, isInt(dur) && dur > 0 ? { x, y, atMs, d: 0, hx: 0, hy: 1, dur } : { x, y, atMs, d: 0, hx: 0, hy: 1 });
    if (far) a[i].far = true;   // T8: a far ease, drawn as a fade
    if (pull) { a[i].pull = true; a[i].wait = isInt(wait) && wait > 0 ? wait : 0; }   // T17: dragged, not walked
    derive(a, i);
    if (a.length > cfg.maxSteps) a.splice(0, a.length - cfg.maxSteps);
    return true;
  }

  function remember(key) {
    seen.add(key);
    if (seen.size > cfg.maxEvents) seen.delete(seen.values().next().value);
  }

  /**
   * One settle response's timeline.
   * @param {{track?: object[], events?: object[], gone?: {u: number, atMs: number}[], serverNowMs?: number}} batch
   * @param {number} clientNowMs  the caller's clock
   * @returns {{steps: number, events: number}} what was new
   */
  function noteUnits(units, fromMs) {
    if (!units || typeof units !== 'object' || !isInt(fromMs)) return;
    for (const [k, v] of Object.entries(units)) {
      const u = Number(k);
      if (!isInt(u) || !Array.isArray(v) || typeof v[0] !== 'string' || !isInt(v[1]) || v[1] <= 0) continue;
      let r = book.get(u);
      if (!r && (past(u, fromMs) || (gone.has(u) && v[2] === 0))) continue;   // T11: the engine lists a corpse longer than the screen draws it
      if (!r) { r = { kind: v[0], maxHp: v[1], maxAt: fromMs, bases: [], deltas: [], kills: [], held: [] }; book.set(u, r); }
      /* Max HP is each batch's, never the first one's: a Level-up mid-hunt raises it (Brannoc 10-22:
         150/150 in the hunt through Level 5 while the server held 190). The newest batch sizes the bar. */
      if (fromMs >= r.maxAt) { r.maxHp = v[1]; r.maxAt = fromMs; }
      if (isInt(v[2]) && !r.bases.some((x) => x[0] === fromMs)) {
        r.bases.push([fromMs, Math.max(0, Math.min(v[1], v[2])), v[1]]);
        r.bases.sort((x, y) => x[0] - y[0]);
        if (r.bases.length > 8) r.bases.splice(0, r.bases.length - 8);
      }
    }
    if (book.size > cfg.maxEvents) for (const u of book.keys()) { if (book.size <= cfg.maxEvents) break; if (!steps.has(u)) book.delete(u); }
  }
  function noteDelta(ev) {
    const r = book.get(ev.t);
    if (!r) return;
    const hit = isInt(ev.hitMs) ? ev.hitMs : ev.atMs;
    if (hit < ev.atMs && r.held.length < 512) r.held.push([hit, ev.atMs, ev.type === 'dmg' && Number.isFinite(ev.amount) ? ev.amount : 0]);   // T18
    if (ev.type === 'kill') { if (r.kills.length < 8) r.kills.push(hit); return; }   // T13: a unit dies once (a restart may hand it back)
    if (!Number.isFinite(ev.amount)) return;
    const d = ev.type === 'heal' ? ev.amount : -ev.amount;
    r.deltas.push([hit, d]);
    if (r.deltas.length > 512) r.deltas.splice(0, r.deltas.length - 512);
  }

  function ingest(batch, clientNowMs) {
    const b = batch && typeof batch === 'object' ? batch : {};
    measure(b.serverNowMs, clientNowMs);
    noteUnits(b.units, b.fromMs);
    noteUnits(b.endUnits, b.toMs);   // T13: the window's end, the next base known at once
    let ns = 0, ne = 0;
    /* a step may carry its roll's own duration (`dur`, the live engine's drawn timing); else it rolls over tileMs */
    for (const s of Array.isArray(b.track) ? b.track : []) if (s && addStep(s.u, s.x, s.y, s.atMs, s.dur, false, s.pull, s.wait)) ns++;
    for (const ev of Array.isArray(b.events) ? b.events : []) {
      if (!ev || typeof ev.type !== 'string' || !isInt(ev.atMs)) continue;
      const k = eventKey(ev);
      if (seen.has(k)) continue;
      remember(k);
      let i = queue.length;
      while (i > 0 && queue[i - 1].atMs > ev.atMs) i--;
      const fresh = Object.freeze(Object.assign({ key: k }, ev));
      queue.splice(i, 0, fresh);
      if (ev.type === 'dmg' || ev.type === 'heal' || ev.type === 'kill') noteDelta(fresh);   // T13: not status_tick (its dmg books it)
      ne++;
      for (const fn of Array.from(arrivals)) fn(fresh);
    }
    for (const g of b.gone || []) { const r = book.get(g.u); if (steps.has(g.u) && !(r && r.kills.length)) leaves.set(g.u, g.atMs); }   // T16
    return { steps: ns, events: ne };
  }

  /**
   * Where unit `u` stands at client time `now`, or null: {x, y, moving} in tiles, plus
   * `d` (its odometer, tiles walked: a walk cycle's frame is a function of it) and
   * (hx, hy), the heading of its latest move (a held unit keeps facing that way), and `since`, the server
   * instant that move began (what it acted on before it is behind it: scene.js facing); moving, (tx, ty) is the tile it rolls to.
   * On a pull (T17), `pull` is the server instant it was caught at.
   */
  function positionAt(u, now) {
    const a = steps.get(u);
    const t = serverAt(now);
    return !a || !a.length || t === null ? null : placeAt(a, t, a.length - 1);
  }
  /* The place at server instant `t` by the steps a[0..top]. */
  function placeAt(a, t, top) {
    let i = top;
    while (i > 0 && a[i].atMs > t) i--;
    const p = walkAt(a, t, i);
    /* T17: the newest pull still sliding: from where the unit was drawn as it was caught, onto its place now */
    let j = i;
    const slides = (s) => s.pull && t < s.atMs + s.wait + s.dur;
    while (j > 0 && !slides(a[j]) && t - a[j].atMs < SLIDE_WITHIN_MS) j--;
    if (j === 0 || !slides(a[j])) return p;
    const s = a[j], from = placeAt(a, s.atMs, j - 1), k = Math.max(0, t - s.atMs - s.wait) / s.dur, f = k * k * (3 - 2 * k);
    return Object.assign({ tx: p.x, ty: p.y }, p, { until: s.atMs + s.wait + s.dur, x: from.x + (p.x - from.x) * f, y: from.y + (p.y - from.y) * f, moving: true, pull: s.atMs });
  }
  /* The same with every pull landed at once: the unit's own steps. */
  function walkAt(a, t, i) {
    const cur = a[i];
    if (cur.atMs > t || i === 0 || cur.pull) return { x: cur.x, y: cur.y, moving: false, d: cur.d, hx: cur.hx, hy: cur.hy, since: cur.atMs };
    const prev = a[i - 1];
    const roll = rollMs(a, i);
    const k = Math.min(1, (t - cur.atMs) / roll), f = k;
    const moving = f < 1 && (cur.x !== prev.x || cur.y !== prev.y);
    /** @type {{x:number,y:number,moving:boolean,d:number,hx:any,hy:any,since:number,until:number,tx:number,ty:number,fade?:number}} */
    const out = { x: prev.x + (cur.x - prev.x) * f, y: prev.y + (cur.y - prev.y) * f, moving,
      d: prev.d + (cur.d - prev.d) * f, hx: cur.hx, hy: cur.hy, since: cur.atMs, until: cur.atMs + roll, tx: cur.x, ty: cur.y };
    if (cur.far && f < 1) out.fade = Math.max(0, 1 - Math.min(f, 1 - f) / FADE_EDGE);
    return out;
  }

  /**
   * T2b: how long step a[i] rolls. Its own `dur` (the live engine's timing, a rebase) when it carries one; else, from the
   * track itself: the unit's pace per tile measured from its previous step (its speed) x this step's length (a diagonal
   * 1.414 x), else tileMs per tile. It reads only steps before it, so a later batch never re-times a roll in play (T3).
   * A fixed tileMs rushed a slow monster's tile and stood at each boundary, and rushed every diagonal (QA 12-06 #8).
   */
  function rollMs(a, i) {
    const cur = a[i];
    if (cur.dur) return cur.dur;
    const len = Math.hypot(cur.x - a[i - 1].x, cur.y - a[i - 1].y) || 1;
    const prev = i >= 2 ? a[i - 1] : null;
    if (prev && !prev.dur) {
      const g = cur.atMs - prev.atMs, l = Math.hypot(prev.x - a[i - 2].x, prev.y - a[i - 2].y);
      if (l > 0 && g > 0 && g <= l * cfg.tileMs * STRIDE_SLACK) return Math.round((g / l) * len);
    }
    return Math.round(cfg.tileMs * len);
  }

  /** The client time a server instant plays at (null before the first batch). */
  function clientAt(serverMs) { return offset === null || !Number.isFinite(serverMs) ? null : serverMs + offset + cfg.delayMs; }

  /**
   * The snapshot's pose: every unit whose timeline ends somewhere else gets one
   * step toward the pose, after its last step (T4).
   * A pose unit is hr_hunt_section's row (2026-10-27-core-bodies.sql), built from the packed world
   * through jsonb_strip_nulls: `hp`, `hp_max` and `alive` are packed for every unit (WORLD_SHAPE.unit:
   * int, int, bool) but a null one is stripped, so each is optional here. A unit missing `hp` or
   * `hp_max` books no base (T14 never invents a number); one missing `alive` is read as standing,
   * as the snapshot reads it (src/session/hunt-sections.js unitsOf).
   * @param {{at_ms: number, units: {u:number, x:number, y:number, hp?:number, hp_max?:number, alive?:boolean}[]}} pose
   */
  function reconcile(pose) {
    if (!pose || !isInt(pose.at_ms) || !Array.isArray(pose.units)) return 0;
    /* T14: the pose's HP is a base at its instant, for every unit the book already holds */
    const rows = {};
    for (const p of pose.units) { const r = p && book.get(p.u); if (r && isInt(p.hp) && isInt(p.hp_max)) rows[p.u] = [r.kind, p.hp_max, p.hp]; }
    noteUnits(rows, pose.at_ms);
    let n = 0;
    const listed = new Set(pose.units.map((p) => p && p.u));
    for (const [u, a] of steps) if (!listed.has(u) && a[a.length - 1].atMs < pose.at_ms - cfg.forgetMs) steps.delete(u);
    for (const p of pose.units) {
      if (!p || ![p.u, p.x, p.y].every(isInt)) continue;
      const a = steps.get(p.u);
      if (!a && p.alive === false) continue;   // T12
      const last = a && a[a.length - 1];
      if (last && last.x === p.x && last.y === p.y) continue;
      const at = last ? Math.max(pose.at_ms, last.atMs + cfg.tileMs) : pose.at_ms;
      if (addStep(p.u, p.x, p.y, at)) n++;
    }
    return n;
  }

  /** Deliver every queued event whose time has come, once, to the subscribers. */
  function advance(now) {
    const t = serverAt(now);
    if (t === null) return 0;
    let n = 0;
    while (queue.length && queue[0].atMs <= t) {
      const ev = queue.shift();
      n++;
      noteCast(ev);
      for (const fn of Array.from(listeners)) fn(ev);
    }
    for (const [u, at] of leaves) if (at <= t) drop(u, at);   // T16
    return n;
  }

  /**
   * T8: drop everything after server instant `atMs` and roll each unit in `positions` (unit -> [x, y])
   * from where it stands onto its true tile. Answers how many units were eased.
   */
  function rebase(atMs, positions, easeMs, ends) {
    if (!isInt(atMs) || !(positions instanceof Map)) return 0;
    for (const [u, a] of steps) {
      while (a.length > 1 && a[a.length - 1].atMs > atMs) a.pop();
      if (a.length === 1 && a[0].atMs > atMs && !positions.has(u)) steps.delete(u);
    }
    /* A dropped event is FORGOTTEN, not just unqueued: its id stays the engine's ("<atMs>.<k>"), so the
       restarted prediction hands the same event back and it must play then (kept in `seen`, a death
       dropped here was never drawn and the monster stood at its last tile, its bar emptied by the
       dmg the book had already counted: live v0.2.21). Its HP change leaves the book with it. */
    for (let i = queue.length - 1; i >= 0; i--) if ((queue[i].hitMs ?? queue[i].atMs) > atMs) { seen.delete(queue[i].key); queue.splice(i, 1); }
    for (const r of book.values()) {
      for (let i = r.deltas.length - 1; i >= 0; i--) if (r.deltas[i][0] > atMs) r.deltas.splice(i, 1);
      for (let i = r.bases.length - 1; i > 0; i--) if (r.bases[i][0] > atMs) r.bases.splice(i, 1);
      r.kills = r.kills.filter((k) => k <= atMs); r.held = r.held.filter((h) => h[0] <= atMs);
    }
    for (const [u, at] of leaves) if (at > atMs || positions.has(u)) leaves.delete(u);   // T16: the restarted prediction says again
    let n = 0;
    for (const [u, xy] of positions) {
      const a = steps.get(u);
      const last = a && a[a.length - 1];
      const dist = last ? Math.hypot(xy[0] - last.x, xy[1] - last.y) : 0;
      const dur = Math.max(easeMs || 250, Math.ceil(dist * EASE_MS_PER_TILE));
      if (addStep(u, xy[0], xy[1], atMs + 1, dur, dist > FADE_TILES)) { n++; if (ends instanceof Map) ends.set(u, atMs + 1 + dur); }
    }
    return n;
  }

  /**
   * T11: forget unit `u` (the scene has finished drawing it) at client time `now`, unless something
   * it holds is still to play. Answers whether it was forgotten.
   */
  function forget(u, now) {
    const a = steps.get(u);
    const t = serverAt(now);
    if (!a || t === null) return false;
    const last = a[a.length - 1];
    if (last.atMs + (last.dur || cfg.tileMs) > t) return false;
    for (const ev of queue) if (ev.u === u || ev.t === u) return false;
    drop(u, t);
    return true;
  }
  function drop(u, atMs) {
    steps.delete(u); book.delete(u); leaves.delete(u);
    gone.delete(u);
    gone.set(u, atMs);
    if (gone.size > cfg.maxEvents) gone.delete(gone.keys().next().value);
  }

  /**
   * T15 THE NEXT MOMENTS: the queued events (not yet played) whose instant is at most `aheadMs` past the instant shown
   * at client time `now`, oldest first. Read-only: a swing's wind-up is drawn from them (clip-hook.js), so a blow a
   * rebase drops (T8) takes its wind-up with it, and nothing plays that the timeline does not hold.
   */
  function upcoming(now, aheadMs) {
    const t = serverAt(now);
    const out = [];
    if (t === null || !(aheadMs > 0)) return out;
    for (const ev of queue) { if (ev.atMs > t + aheadMs) break; out.push(ev); }
    return out;
  }

  /** The unit's kind from the book (T6), or null. */
  function kindOf(u) { const r = book.get(u); return r ? r.kind : null; }
  const heldOf = (r, t) => r.held.filter((h) => h[0] <= t && t < h[1]);
  /** T18: has a blow on unit `u` been settled that the screen has yet to show at client time `now`? */
  function heldAt(u, now) { const r = book.get(u), t = serverAt(now); return !!r && t !== null && heldOf(r, t).length > 0; }
  /** { hp, maxHp } of a booked unit at the server instant shown at client time `now` (T6), or null. */
  function hpAt(u, now) {
    const r = book.get(u);
    const t = serverAt(now);
    if (!r || t === null || !r.bases.length) return null;
    let k = -1;
    for (let i = 0; i < r.bases.length; i++) if (r.bases[i][0] <= t) k = i;
    const base = r.bases[Math.max(0, k)];
    const next = k >= 0 ? r.bases[k + 1] : undefined;
    let hp = base[1];
    for (const [at, d] of r.deltas) if (at >= base[0] && at <= t) hp += d;
    /* T13: the HP no event explains between this base and the next (regen), spread evenly over the span. */
    if (next) {
      let explained = base[1];
      for (const [at, d] of r.deltas) if (at >= base[0] && at < next[0]) explained += d;
      /* A NEW MAX IS NO WOUND (playtest loop 2026-12-20: an untouched Rat King read 97% in an empty room): the next base's HP is read on this base's
         max, so a unit resized between them (a monster at another depth step keeps its share of a full bar) moves by its share alone */
      const ends = next[2] > 0 && base[2] > 0 && next[2] !== base[2] ? (next[1] * base[2]) / next[2] : next[1];
      hp += Math.round(((ends - explained) * (t - base[0])) / (next[0] - base[0]));
    }
    /* The max of the batch the instant falls in (its base), so a raise shows from the batch that made it. */
    const max = base[2] || r.maxHp;
    const held = heldOf(r, t);
    for (const h of held) hp += h[2];   // T18: not landed on screen yet
    const alive = held.length > 0 || (base[1] > 0 && !r.kills.some((at) => at >= base[0] && at <= t));
    /* THE DEAD HOLD NO HP (playtest loop 3, 2026-12-20: "Rat King 15%" nine seconds after he fell): the next base is full again, and the climb to it
       was drawn across his corpse */
    return { hp: alive ? Math.max(1, Math.min(max, hp)) : 0, maxHp: max };
  }

  /* T17 A WIND-UP AS IT IS SHOWN: the booked caster's own `spell` as it plays, and what ended it. A caster has one at a time. */
  function noteCast(ev) {
    if (ev.type !== 'spell' && ev.type !== 'spell_end') return;
    const r = book.get(ev.u);
    if (r) r.cast = ev.type === 'spell' ? { spell: ev.spell, atMs: ev.atMs, ms: ev.ms } : { spell: ev.spell, atMs: ev.atMs, why: ev.why };
  }
  /** Unit `u`'s wind-up at the instant shown at client time `now`: { spell, pm (permille wound), broken: false }, or for CAST_BROKEN_MS after a hero
      ended it { spell, pm: 0, broken: true }, else null. A wind-up whose end was lost (a restart) stops a second past its landing. */
  function castOf(u, now) {
    const c = (book.get(u) || {}).cast, t = serverAt(now);
    if (!c || t === null || t < c.atMs) return null;
    if (c.why) return (c.why === 'interrupted' || c.why === 'countered') && t < c.atMs + CAST_BROKEN_MS ? { spell: c.spell, pm: 0, broken: true } : null;
    return c.ms > 0 && t < c.atMs + c.ms + 1000 ? { spell: c.spell, pm: Math.min(1000, Math.round(((t - c.atMs) * 1000) / c.ms)), broken: false } : null;
  }

  /** T10: a new hunt session is a new instance whose unit ids start again at 1: forget every step,
      queued event and book entry (the clock offset is kept: it is the server's, not the hunt's). */
  function clear() { steps.clear(); queue.length = 0; book.clear(); gone.clear(); leaves.clear(); }

  return {
    ingest, reconcile, advance, positionAt, clientAt, kindOf, hpAt, heldAt, castOf, serverNowAt, serverClockAt, rebase, clear, forget, upcoming,
    /** T9: play `ms` behind the server from now on. */
    setDelay(ms) { if (Number.isFinite(ms) && ms >= 0) cfg.delayMs = ms; },
    delayMs: () => cfg.delayMs,
    /** How long a unit takes to roll one tile (ms): the walk speed the playback assumes. */
    tileMs: cfg.tileMs,
    units: () => Array.from(steps.keys()),
    /** T11: is what a snapshot of server instant `atMs` says of unit `u` older than its corpse's end? Such a row still holds the last save's HP. */
    past,
    /** For tests: how many units the steps and the book hold. */
    held: () => ({ steps: steps.size, book: book.size }),
    pending: () => queue.length,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** fn(event) once per NEW event as it ARRIVES (T1 de-duplicated), whether or not anything plays it. */
    onArrive(fn) { arrivals.add(fn); return () => arrivals.delete(fn); },
  };
}
