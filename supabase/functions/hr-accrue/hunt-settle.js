// ============================================================================
// supabase/functions/hr-accrue/hunt-settle.js — THE HUNT INSTANCE SETTLE.
//
// Ruling HR-2026-10-14 §2 ("the world tick is the only thing that settles a
// session") and HUNT_SCREEN_SPEC §1.3 (lane S1): a settle runs per INSTANCE.
// A solo hunt is a party of one. ONE implementation, reached from two doors
// that differ only in WHEN they ask:
//
//   the world tick   tick.js, for every session hr_hunt_roster leased to it
//                    (mode 'tick': no rate gate, a derived intent key)
//   hunt_settle      the player's "bring me up to date" (mode 'settle': the
//                    `accrue` rate bucket, the HUNT_SETTLE_MIN_MS floor unless
//                    a pending leave / change has come due: askOf)
// and from the collect every settle-before-mutate verb runs (set-activity.js
// collectCurrentWindow routes a hunter here, mode 'settle', so a purchase or a
// meal mid-hunt prices the hunt at the state BEFORE it — Security F1's rule).
// Hunts are idle (Tyler 2026-10-16): there is no press door.
//
// ── WHAT ONE SETTLE DOES ────────────────────────────────────────────────────
//   (1) READ, in one statement: the rate gate (player doors), the caller's open
//       session's INSTANCE and EVERY open member of it (hr_hunt_instance_read:
//       the instance clock and world, each member's session, bag, options and
//       engine inputs (hr_hunt_member_state), the instance's keyed-seed
//       secret), the server clock. The caller's envelope only when a player
//       door's early answer carries it (HUNT_STATE_SQL).
//   (2) each member's perk stack (hr_perks_of), a term of the same read (one read a settle).
//   (3) COMPUTE: accrual.js accrueHunt — the one combat loop over the instance
//       world, one HMAC-keyed seed stream per swing and domain (./hunt-seed.js).
//   (4) COMMIT, one statement: hr_hunt_apply_instance(instance, world swing,
//       the instance half, every member's halves). Postgres locks the instance,
//       then every member in (user_id, slot) order, re-proves every member's
//       window and the instance's world, and decides whether ANY of it may land
//       — all of it or none.
//   A `session_moved` (another settler won the lock) is re-read and recomputed
//   once; a clamp the degrade ladder can shrink halves the window (at most
//   HUNT_MAX_DEGRADE times). Anything else is answered as-is: the instance
//   stays where it was, owed, and the next fire offers it again.
//
// ── WHAT IT NEVER DOES ──────────────────────────────────────────────────────
//   · never writes a table (hr_engine holds none) and never calls hr_apply
//     outside hr_hunt_apply_instance — the session half and the value half of
//     every member are one;
//   · never reads a client value: the request contributes `slot` (a row the
//     caller owns) and nothing else;
//   · never consults presence, an offline cap, a return anchor or `ctx.away`
//     (TICK-2): a hunt is a hunt, watched or not.
//
// PURE ESM behind the injected `exec` seam, Node + Deno. No `?v=`.
// ============================================================================

import { accrueHunt } from './accrual.js';
import { engineInputsFromEnvelope } from './envelope.js';
import { intentIdFor } from './intents.js';
import { huntGroundOf } from '../../../src/core/hunt-ground.js';
import { huntTimeline, eventIds, worldHash } from '../../../src/core/hunt-track.js';
import { ITEMS } from '../../../src/data/items.js';
import { HUNT_TUNING } from '../../../src/data/hunt-tuning.js';
import { MONSTERS } from '../../../src/data/monsters.js';
import { wornRoleKey } from '../../../src/data/hunt-roles.js';
import { heroSetup } from '../../../src/core/hunt-spawn.js';
import { charLevelFromXp } from '../../../src/core/xp.js';
import { COMBAT_BALANCE } from '../../../src/core/combat.js';
import { fightItems, fightRows } from '../../../src/core/combat-sim.js';
import { memberSide, frozenOf, frozenKey } from '../../../src/core/member.js';
import { WORLD_VERSION, SHAPE as WORLD_SHAPE } from '../../../src/core/hunt/world-state.js';
import { seederFor } from './hunt-seed.js';
import { trainingStopMs } from '../../../src/core/hunt/training.js';
import { sessionModeOf } from '../../../src/data/session-modes.js';
import { towerOf, towerMonsters, towerRoom } from '../../../src/core/hunt/tower.js';
import { SERVER_ONLY_EVENTS } from '../../../src/core/hunt/events.js';
import { looks, askLook, lookNotes, lightOf, checkFrom, storeOnce, withStore, HUNT_LOOK_PUT_SQL } from './hunt-look.js';
import { keepDeaths } from './death-replay.js';
import { dbCodeOf, dbRetryCode, dbSkewCode, dbDataCode, scrubText } from './edge-faults.js';

/* A DEPLOY IN FLIGHT (2026-12-11-hunt-deploy-no-forfeit.sql). The read carries the server catalogue's
   world shape (hr_hunt_instance_read instance.world_shape = hr_hunt_world_shape { v, s }). When it is not
   this engine's (world-state.js WORLD_VERSION / SHAPE), the catalogue and this edge are landing seconds
   apart, in either order, and any world proposed now is one the server cannot store: every such settle
   would be a refusal the server caused, and the sixth in a row forfeits the hunt. So nothing is proposed:
   no commit, no refusal, no count. The instance keeps its owed window on its unmoved settled_to and the
   first fire after both have landed settles it whole (a stored world of the old shape restarts:
   decodeStored). A read with no shape (a database before that file) is no deploy. */
function worldShapePending(ws) {
  return ws != null && typeof ws === 'object' && (Number(ws.v) !== WORLD_VERSION || Number(ws.s) !== WORLD_SHAPE);
}

/* THE SESSION MODE (src/data/session-modes.js; 2027-04-23-session-modes.sql): frozen on the instance by the server when it started
   (hunt_instances.session_mode, from its own ground catalogue) and read back here, the ONLY place the engine takes it from: no
   intent, request or client field carries one. A read with none (a database before that file) or with a mode this engine has no
   row for (a catalogue ahead of this deploy) is the same deploy gap as another world shape: nothing is proposed, nothing refused,
   nothing counted, and the owed window settles whole once both have landed. Never a guess at the default: a guessed full-loss
   death in a mode that costs nothing is exactly what the mode is for. */
function modePending(id) {
  return typeof id !== 'string' || sessionModeOf(id) === null;
}

/* THE BURNING TOWER'S FLOOR (src/core/hunt/tower.js; 2027-04-24-tower-climb.sql): the server's own, read back here (hr_hunt_instance_read
   `tower_floor`: the run's start, or the highest floor its heroes cleared + 1), the ONLY place the engine takes it from. A climb whose read
   carries none (a database before that file) is the same deploy gap as another world shape: nothing proposed, refused or counted. Never a
   guess: a guessed floor is a forged one. Answers whether this instance must wait. */
function towerPending(where, floor) {
  return !!(where && towerOf(where.ground)) && !(Number.isInteger(floor) && floor >= 1);
}

/** The `nothing` reasons that OWE a window (a deploy in flight): a verb that settles before it mutates waits for them (set-activity.js). */
export const OWED_WINDOW_REASONS = Object.freeze(['world_shape_pending', 'mode_pending', 'tower_pending']);

/* THE LIVE VIEW (option B, Tyler 2026-10-19). The browser runs the SAME instance engine
   (src/core/combat-sim.js, the member assembly src/core/member.js) for the VIEWED character,
   display only, and the server confirms. `hunt_live` is what it needs to start from the instance's
   last settled point: the stored world (and its hash), the instance clocks, every member's engine
   input and the next LIVE_SEEDS combat-swing seeds. THE DROP STREAM ('r') IS NEVER SENT: the
   browser cannot foresee loot, and shows none until a server envelope confirms it. A party
   member's purse is withheld (null); its skills, gear and bar are sent (the shared instance needs
   them; listed for the reopen Security review in docs/design/ARCHITECTURE_CONTRACTS.md §L). Prediction
   only: nothing the browser simulates is spent or credited (CLAUDE.md §1, §6). */
/* The look-ahead is ONE data constant the browser reads too (src/data/hunt-tuning.js liveSeeds). */
export const LIVE_SEEDS = HUNT_TUNING.liveSeeds;
/** The next LIVE_SEEDS combat-swing seeds from world swing `from` (domain 's' only, never 'r'), or `past` more: the swings gone by since. */
export function liveSeeds(inst, from, past = 0) {
  const seed = seederFor(String(inst.secret || ''), String(inst.id));
  const list = [];
  for (let i = 0; i < LIVE_SEEDS + past; i++) list.push(seed('s', from + i));
  return { domain: 's', from, list };
}
/* A CHECK OLDER THAN NOW HANDS OUT THE SEEDS OF THE SWINGS SINCE (2026-12-23): a run the worker's room cut short, or the hunt's last save. Its
   sixteen seeds counted from the check's own swing, so the page got ones it had already played and its view stood still. They end where any
   check's end, 16 past the first swing boundary at or after now: inside the seed horizon every lever counts from (1052-settle-flush.sql,
   now + 2 s + 32 s). Past the swings a browser remembers (live-engine.js KEEP_HASHES) a check judges nothing, so none are added. */
const CHECK_PAST_MAX = 64;
const swingsPast = (atMs, nowMs) => {
  const n = Math.ceil((nowMs - atMs) / COMBAT_BALANCE.tickMs);
  return n > 0 && n <= CHECK_PAST_MAX ? n : 0;
};
/* WHAT A START POINT READ NOW FREEZES of `inst`: its world and the frozen row of any member (member.js frozenOf) at the instance's next
   boundary. ONE home for huntLive's peers and huntPeerKeys. `members`: the instance's, whose plan says whether the fight plays the Danger
   scale (combat-sim.js fightItems). */
function frozenAt(inst, members) {
  const world = typeof inst.world === 'string' ? inst.world : null;
  /* THE BURNING TOWER: the floor the server says stands (or stands next), the live engine's ctx.towerFloor; its table is the peers' rows */
  const ground = (huntGroundOf(String(inst.hunt)) || {}).ground;
  const run = towerOf(ground);
  const tower = run && Number.isInteger(inst.tower_floor) ? inst.tower_floor : null;
  /* a peer's frozen rolls against the rows the instance's swings read (combat-sim.js fightRows; null: member.js reads the catalogue) */
  const rows = tower !== null ? towerMonsters(tower, run) : fightRows(ground, members);
  const atMs = Number(inst.next_swing_at_ms);
  /* the kinds, read once and only for a frozen row (a lone viewer's start point parses no world for them) */
  let kinds = null;
  /* the catalogue as the instance's fight reads it (combat-sim.js fightItems: on the Danger scale every piece sized at the ground's base) */
  const items = fightItems(ITEMS, (huntGroundOf(String(inst.hunt)) || {}).ground, members);
  return { world, tower, row: (m) => frozenOf(memberSide(m, { items }), kinds || (kinds = kindsOf(inst, world, tower)), atMs, rows) };
}
/* The clan boss's Broken attacks (src/data/clan-boss.js), the read's own (hr_hunt_instance_read `broken_attacks`); null for any other hunt */
const brokenOf = (inst) => (Array.isArray(inst.broken_attacks) && inst.broken_attacks.length ? inst.broken_attacks.map(String) : null);
export function huntLive(inst, members, user, slot) {
  const from = Math.max(0, Math.floor(Number(inst.world_swing) || 0));
  const { world, tower, row } = frozenAt(inst, members);
  return {
    v: 1,
    instance: { id: String(inst.id), hunt: String(inst.hunt), world, world_hash: worldHash(world),
      settled_to_ms: Number(inst.settled_to_ms), next_swing_at_ms: Number(inst.next_swing_at_ms), world_swing: from,
      ...(tower !== null ? { tower_floor: tower } : {}),
      /* THE CLAN BOSS: his Broken attacks, so the browser's fight leaves them out as this settle does */
      ...(brokenOf(inst) ? { broken_attacks: brokenOf(inst) } : {}),
      ...(inst.boss_attacks === true ? { boss_attacks: true } : {}),
      /* A LIVE EVENT: each member's Level XP windows by member key (src/core/live-events.js), so the browser's prediction earns what the server will */
      ...(members.some((m) => m.liveXp) ? { live_xp: Object.fromEntries(members.filter((m) => m.liveXp).map((m) => [m.key, m.liveXp])) } : {}),
      /* A TAVERN ROUND: each member's bought hours by member key, so the browser's blows land what the server's will */
      ...(members.some((m) => m.roundBonus) ? { round_bonus: Object.fromEntries(members.filter((m) => m.roundBonus).map((m) => [m.key, m.roundBonus])) } : {}) },
    seeds: liveSeeds(inst, from),
    members: members.map((m) => {
      const own = String(m.user) === String(user), self = own && Number(m.slot) === Number(slot);
      /* THE PLAYER'S OWN HEROES: their full engine input, so the browser foresees the Levels and skills each gains between two saves (a new
         party was corrected at nearly every save of its first hunt: Levels 1 to 5 in two minutes). ANOTHER PLAYER'S: only its frozen numbers
         (src/core/member.js frozenOf; Tyler 2026-10-20: no skills, gear, perks, premium or bestiary). */
      if (!own) return { key: m.key, seat: m.seat, unitId: m.unitId, self, frozen: row(m) };
      return { key: m.key, seat: m.seat, unitId: m.unitId, self, huntSession: m.huntSession,
        skills: m.skills, levelXp: m.levelXp, xpFrac: m.xpFrac, hp: m.hp, gold: m.gold,
        equipment: m.equipment, buffs: m.buffs, perks: m.perks, hero: m.hero };
    }),
  };
}

/* THE PEERS' KEYS (hunt_check.peers): every member's frozenKey of the row a start point read at `inst`'s next boundary freezes
   (frozenAt, huntLive's own), by member key. The browser never holds a peer's XP, so a peer's Level or skill gained mid-window is
   one it cannot foresee (LV-PULL: Eddie's Melee 42 at 600 s, then a miss in the browser where the server hit, 150 s on). A commit
   names the keys at its window's start; a prediction running another row restarts (live-engine.js peersStale). Read BEFORE the
   window runs: exactly the start point that instant hands out, never the engine's copy of a member after it ran. */
export function huntPeerKeys(inst, members) {
  const { row } = frozenAt(inst, members);
  return Object.fromEntries(members.map((m) => [String(m.key), frozenKey(row(m))]));
}

/** THE RECONCILE KEY of a commit (hunt_check): the world it stored (its swing and hash), its clock, the next combat seeds from that
    world and, when given, the peers' keys at the window's start (huntPeerKeys). `nowMs`: the instant answered (swingsPast). */
export function huntCheckOf(inst, out, peers, nowMs) {
  return { world_swing: out.worldSwingTo, settled_to_ms: out.settledTo, world_hash: worldHash(out.world),
    /* the next combat seeds from the stored world: a matching prediction runs on with them */
    seeds: liveSeeds(inst, out.worldSwingTo, swingsPast(out.settledTo, nowMs)), ...(peers ? { peers } : {}) };
}

/* THE HUNT'S LAST SAVE, as a check (2026-12-23): what a page's poll gets from a worker with no room to run the fight. The browser still holds
   that swing's world, so it judges its own play up to the save and plays on; nothing is simulated, said or saved about the time since, and the
   next poll or the tick settles it. Null when the browser cannot be told so: a pending leave or change (the poll saves), or a save older than it
   remembers. An ask that saw the hunt's end is no confirm (index.ts), so it is never answered this way. */
function savedCheck(o, plan, peers) {
  const { inst } = plan;
  const at = Number(inst.next_swing_at_ms);
  if (o.confirm !== true || plan.pending || !swingsPast(at, plan.endMs)) return null;
  const from = Math.max(0, Math.floor(Number(inst.world_swing) || 0));
  return { world_swing: from, settled_to_ms: Number(inst.settled_to_ms), world_hash: worldHash(inst.world),
    seeds: liveSeeds(inst, from, swingsPast(at, plan.endMs)), ...(peers ? { peers } : {}) };
}

/* The monster kinds a peer's rolls are frozen against: every kind the ground's pockets field, a boss's wave (`adds`) among them (on the
   Tower, the room of the floor standing: `tower`), and any standing in the stored world. Without the adds a peer's blow on one, mid-fight,
   rolled the worn fallback in the browser while the server rolled its real numbers (lane/solid-props: tests/hunt-live.mjs LV-CALL). */
function kindsOf(inst, worldText, tower) {
  const out = new Set();
  const where = huntGroundOf(String(inst.hunt));
  for (const p of (where && where.ground.pockets) || []) for (const sp of [...(p.spawns || []), ...(p.pack || []), ...(p.adds || [])]) if (sp && MONSTERS[sp.monster]) out.add(sp.monster);
  if (Number.isInteger(tower)) for (const id of towerRoom(tower, towerOf(where && where.ground)).monsters) out.add(id);
  if (worldText) for (const u of JSON.parse(worldText).u || []) for (const v of u) if (typeof v === 'string' && MONSTERS[v]) out.add(v);
  return Array.from(out).sort();
}

/* THE PLAYER DOOR'S FLOOR (hunt_settle, a hunter's accrue, a purchase's
   collect): a settle asked for inside this of the last one prices nothing and
   writes nothing — the ledger-volume fuse on a client-driven door. 15 s, below
   the 20 s mid-hunt slack (settings and bag verbs refuse `settle_first` past
   it), so "settle, then edit" always lands. A leave / change is never held
   back ONCE IT IS DUE (askOf). */
export const HUNT_SETTLE_MIN_MS = 15000;

/* WHAT AN ASK AT `nowMs` GETS from an instance settled to `fromMs` (pure):
     'settle'  the window is owed past the floor, or something in it has come due: pay it
     'floor'   settled inside the floor: a viewed ask gets the start point, anyone else nothing
     'look'    the same, asked `end`: the browser played a hunt's end or a boss's death, so the engine runs and saves only if one is there
     'early'   settled to its own now already (a commit lands on the swing boundary PAST its instant, up to a swing ahead)
   A PENDING LEAVE OR CHANGE SETTLES EARLY ONLY ONCE ITS INSTANT HAS COME (QA pass 11, the stall). leave_at is fixed at the press, 4 to
   6 s ahead (1191-leave-one-hero.sql hr_hunt_close_at), and nothing of it can land before. Held back by no floor for that whole wait, every ask of every
   viewer in the party settled and answered a commit, never a start point: a view that had differed, run out of seeds, been reloaded or
   been switched to stood still until a mate's leave landed (played: 12-22 s, 45 s with the back-off). */
export function askOf({ nowMs, fromMs, minMs, members, enabled, end }) {
  if (!(nowMs > fromMs)) return 'early';
  const come = (at) => at !== null && at !== undefined && Number(at) <= nowMs;
  const due = enabled === false || members.some((m) => come(m.session.leave_at_ms) || come(m.session.change_at_ms));
  return due || nowMs - fromMs >= minMs ? 'settle' : end === true ? 'look' : 'floor';
}

/* THE FLUSH (30-plan L12; 1052-settle-flush.sql). A viewed poll that says `confirm` (src/session/hunt-ask.js) runs the engine,
   answers the check and saves only when flushDue names a reason: the tick's 90 s flush, a cut window, a pending leave, an end, a
   death, a Level, a rare drop or roll, a find, a prize, a Tower floor, a boss killed. The engine is deterministic from the last save, so the next
   save writes exactly the frames shown. The answer holds no number, loot or event (CLAUDE.md §6); purchases save first, and every
   lever counts from 1049's seed horizon. */
export const HUNT_FLUSH_MS = 90000;
/** Does a member's hunt end in this window? Pure. */
export const endsIn = (out) => (out.members || []).some((p) => !!(p.hunt && p.hunt.ended));
const SAVE_NOW_EVENTS = Object.freeze(['death', 'ended', 'level', 'rare_drop', 'rare_roll', 'mold_found', 'floor']);
/* A BOSS KILLED IS SAVED AT ONCE (Tyler 2026-12-23: Chief Coppercap's loot came at the flush, a minute on): loot is shown only once granted. */
const bossKill = (ev, kindOf) => { const m = ev.type === 'kill' ? MONSTERS[kindOf(ev.t)] : null; return !!m && m.boss === true; };
/** Must this world event be saved at once? `kindOf`: the monster a unit is. Pure. */
export const savesNow = (ev, kindOf) => !!ev && (SAVE_NOW_EVENTS.includes(ev.type) || bossKill(ev, kindOf));
const kindIn = (out) => (u) => ((out.units && out.units[u]) || [])[0];
/** What a 'look' saves on, and nothing else: a hunt's end or a boss killed. Pure. */
export const lookDue = (out) => endsIn(out) || (out.events || []).some((e) => !!e && bossKill(e, kindIn(out)));
/* A run its worker's room stopped before the instant asked about (HUNT_RUN_CUT_MS), far enough on to be worth a save: what it played is saved
   like any cut window's. Thrown away, the next ask played the same minute again: 30 open pages on one engine spent over a third of its time so
   (2026-12-23). Under the floor it answers its check and saves nothing. */
const ranShort = (plan, out) => out.accrued === true && out.settledTo < plan.toMs && out.settledTo - plan.fromMs >= HUNT_SETTLE_MIN_MS;
/** Why an unsaved confirm must save now (a reason), or null: it may answer the check alone. Pure. */
export function flushDue(plan, out) {
  if (plan.pending) return 'pending';
  if (plan.toMs < plan.endMs) return 'cut';
  if (plan.endMs - plan.fromMs >= HUNT_FLUSH_MS) return 'flush';
  return dueIn(out) || (ranShort(plan, out) ? 'cut' : null);
}
/* What in a window must save at once, whenever it ends (a reason), or null. */
function dueIn(out) {
  for (const p of out.members || []) {
    const h = p.hunt || {}; const d = p.delta || {};
    if (h.ended) return 'ended';
    if (Array.isArray(d.deaths) && d.deaths.length) return 'death';
    if (Array.isArray(p.levelUps) && p.levelUps.length) return 'level';
    if (h.hints && Array.isArray(h.hints.rare_drop) && h.hints.rare_drop.length) return 'rare';
    if (d.hearthfind) return 'find';
    if (d.journal && d.journal.meta && d.journal.meta.prize) return 'prize';
    if (h.tower && Array.isArray(h.tower.floors) && h.tower.floors.length) return 'floor';
  }
  const ev = (out.events || []).find((e) => savesNow(e, kindIn(out)));
  return ev ? (ev.type === 'kill' ? 'boss' : ev.type) : null;
}
/* The unsaved confirm's answer: the check and the clock, and the caller's SAVED character (none when it holds that version whole). */
async function confirmed(o, plan, out, peers) {
  return confirmedAs(o, plan, huntCheckOf(plan.inst, out, peers, plan.endMs));
}
async function confirmedAs(o, plan, check) {
  const held = Number.isSafeInteger(o.have) && o.have === plan.version;
  const env = held ? { hunt_slim: true, version: o.have, now: new Date(plan.nowMs).toISOString() } : await plan.envOf();
  return { outcome: 'confirmed', reason: 'confirmed', status: 200,
    body: { ok: true, settled: false, reason: 'confirmed', ...env, hunt_server_now_ms: plan.nowMs, hunt_check: check } };
}

/* hr_apply clamps the degrade ladder can escape by asking for less. A hunt
   halves its WINDOW (fewer swings), never its rates. */
export const HUNT_DEGRADABLE = Object.freeze([
  'gold_clamp', 'item_clamp', 'xp_clamp', 'progress_clamp',
  'too_many_item_kinds', 'too_many_progress_ops', 'bank_full', 'daily_budget',
]);
export const HUNT_MAX_DEGRADE = 3;

/* THE PER-SETTLE SIMULATED SPAN, SIZED TO THE EDGE'S CPU (lane/c-tick-span, 2026-10-28; first the 546
   WORKER_RESOURCE_LIMIT fuse of P1 2026-10-20, at 15 min). A settle simulates at most this much of the instance's
   backlog, on either door; the rest stays owed on its unmoved settled_to and the next fire takes the next slice
   (2027-02-04-tick-span.sql re-offers a session whose settle landed at the very next fire). Splitting a window
   moves no outcome: the engine is cut-invariant (tests/hunt-sessions-settle.mjs TICK-1 / BOTH-PATH / PARITY,
   tests/hunt-tick-shards.mjs OUTAGE).
   WHY 3 MIN. Engine CPU grows with the simulated span and varies ~10x with the ground and the moment (measured
   2026-10-28, Node, the real grounds: 0.3-1.4 ms per simulated second, 2.5-3.5 under load; a 4-hero p95 of 6.2). At 15 min one 4-hero instance cost 1-2.3 s, so after a tick outage every
   4-instance body died on the edge's 2 s CPU limit, on every retry. 3 min clears a closed hunt's save at either
   setting of hr_tick_config.fold_windows (90 s, or 3 min: 1619-hunt-save-every-3-min.sql); its worst slice (~1.1 s) is
   held by HUNT_RUN_CUT_MS and THE WHOLE WORKER'S CPU, below. In the edge's own runtime (tools/beta-load.mjs --edge, 10
   fours, cold workers): 708 ms of engine a 3 min save, the longest 1,027, against 561 a 90 s one. */
export const HUNT_SETTLE_SPAN_MS = 3 * 60000;

/* ONE ENGINE RUN ENDS HERE (2026-12-22). A run that has measured this much engine time stops at the swing it is on and what it played
   is saved; the rest stays owed like any slice's. The cut moves no outcome (the engine is cut-invariant, above), so a slow ground on a slow
   edge saves a shorter window instead of being stopped by the 2 s limit with nothing saved, on every retry. */
export const HUNT_RUN_CUT_MS = 1000;

/* THE ENGINE BUDGET, PER REQUEST (lane/c-tick-span). Measured engine time (accrueHunt is synchronous: its wall
   is its CPU), shared by every settle of one tick body and fresh for each player door call. NO ENGINE RUN STARTS
   AT OR PAST IT — a body's next instance is deferred (left owed and leased; the roster puts the most-behind
   instance first in its next body), and a settle's retry or degrade step answers its last refusal instead — so a
   request's engine CPU is at most this plus one run (HUNT_RUN_CUT_MS), under the edge's 2 s (EDGE_CPU_MS). A full
   body at the steady window (4 x ~0.19 s at the 4-hero mean) runs whole. The first run of a request always starts.
   Pacing only: where a body stops never moves an outcome. */
export const HUNT_ENGINE_BUDGET_MS = 800;
/* The edge's CPU limit per request (Supabase Edge Functions, 2 s): the bound HUNT_ENGINE_BUDGET_MS and
   HUNT_SETTLE_SPAN_MS are sized against; it is the worker's, over every request it serves (THE WHOLE WORKER'S CPU, below). tests/hunt-tick-shards.mjs OUTAGE measures a full body under it. */
export const EDGE_CPU_MS = 2000;
const perfNow = () => (globalThis.performance && typeof globalThis.performance.now === 'function'
  ? globalThis.performance.now() : Date.now());
/* THE WHOLE WORKER'S CPU (2026-12-22). The edge counts its 2 s over a worker's life, every call it serves together: it hands a worker no new
   call past about 1 s (740 workers retired so in 7 h, the highest at 1,917 ms) and stops it at 2 s with every call in it. 19 saves were
   stopped so on live between 19:52 and 20:46 UTC, two or three that landed in one worker at once, each inside its own request's budget. So
   one meter a worker, kept by index.ts (countWorkerCpu; none in a test or a bench that does not ask): WORKER_BOOT_MS, then every engine run
   and WORKER_RUN_MS of the reads and writes around it. A run is cut at the room left, and a tick's settle that finds less than
   HUNT_RUN_MIN_MS is deferred (cpu_worker): owed, its lease freed, taken by the next fire in another worker. A page's poll there
   saves nothing and answers its hero's version (eight pages far behind in one worker stopped it at 2,247 ms, the same review); a verb's own settle always runs.
   A worker handed a NEW call WORKER_RELEASE_MS after it first refused some was not retired, so it stands under WORKER_RETIRES_MS, not at
   zero: the meter goes there (at WORKER_BOOT_MS one at 950 was let run 1,550 more and stopped with 11 saves; the v0.3.38 safety review,
   on the edge's own runtime). A call already running says nothing of that and releases nothing. Pacing only, like the budget: where a run stops never moves an outcome. */
export const WORKER_SAFE_MS = 1750;
export const WORKER_BOOT_MS = 200;
export const WORKER_RUN_MS = 80;
export const WORKER_RELEASE_MS = 8000;
export const WORKER_RETIRES_MS = 1000;
export const HUNT_RUN_MIN_MS = 300;
export function workerMeter(now = perfNow) { return { cpuMs: WORKER_BOOT_MS, fullAt: null, now }; }
let liveWorker = null;
/** index.ts, once a worker: every budget made after it counts on this worker's one meter. */
export function countWorkerCpu() { liveWorker = liveWorker || workerMeter(); return liveWorker; }
const workerRoom = (b) => (b.worker ? WORKER_SAFE_MS - b.worker.cpuMs - WORKER_RUN_MS : Infinity);
/** Whether this worker has no room for another engine run (above). */
export function workerFull(b) {
  if (workerRoom(b) >= HUNT_RUN_MIN_MS) return false;
  if (b.worker.fullAt === null) b.worker.fullAt = b.worker.now();
  return true;
}
/** A verb whose engine run is not a hunt's (arena.js): has this worker room to begin one? Asked as the call comes in. */
export function workerReady(worker = liveWorker) { handedWork(worker); return !workerFull({ worker }); }
/** That run, on the worker's meter: `run(cut)` plays until `cut()` says its time is up (`mostMs`, or the room the worker has left) and answers null then;
    null and no run where calls that came in with this one have used the room since. */
export function meteredRun(run, mostMs, worker = liveWorker, tick = perfNow) {
  if (workerFull({ worker })) return null;
  const t0 = tick(), until = t0 + Math.max(HUNT_RUN_MIN_MS, Math.min(mostMs, workerRoom({ worker })));
  return timedEngine(tick, t0, worker, () => run(() => tick() >= until)).out;
}
/* a new call, handed over long after the worker was full (above) */
function handedWork(w) {
  if (!w || w.fullAt === null || w.now() - w.fullAt < WORKER_RELEASE_MS) return;
  w.cpuMs = WORKER_RETIRES_MS; w.fullAt = null;
}
/* how long the next run may play: HUNT_RUN_CUT_MS, or the room the worker has left */
const runCutMs = (b) => Math.max(HUNT_RUN_MIN_MS, Math.min(HUNT_RUN_CUT_MS, workerRoom(b)));
function charge(b, ms) {
  b.spentMs += ms; b.runs += 1; b.maxRunMs = Math.max(b.maxRunMs, ms);
}

/** One request's engine budget: `limitMs` of measured engine time, `clock` the timer of a whole run and `swingClock` of
    a run's swings (HUNT_RUN_CUT_MS), test seams both (the edge's is performance.now), `worker` the meter it counts on (this worker's own).
    `spentMs`, `runs` and `maxRunMs` are what the request's engine runs measured. */
export function engineBudget(limitMs, clock, swingClock, worker = liveWorker) {
  const lim = Number(limitMs);
  handedWork(worker);
  return { limitMs: Number.isFinite(lim) && lim >= 0 ? lim : HUNT_ENGINE_BUDGET_MS,
    clock: typeof clock === 'function' ? clock : perfNow, swingClock: typeof swingClock === 'function' ? swingClock : perfNow, worker, spentMs: 0, runs: 0, maxRunMs: 0 };
}
const budgetSpent = (b) => b.spentMs >= b.limitMs || workerFull(b);
/* Refusals that mean "someone else moved the instance under us" — or, with ONE purse per account
   (2026-12-15-account-gold.sql), "another hero of the account moved the purse under us": a store bill
   the purse no longer pays (gold_short) or a gold_out end it no longer proves (another hero's coins
   arrived). The server never clamps a bill the engine already spent; it refuses the window, and this
   re-reads at once so the window re-runs on the fresh purse. */
const RETRYABLE = Object.freeze(['session_moved', 'version_conflict', 'gold_short']);
export function retryableSettle(v) {
  if (!v || v.outcome !== 'refused') return false;
  if (RETRYABLE.includes(v.reason)) return true;
  const d = v.body && v.body.detail && v.body.detail.detail;
  return v.reason === 'end_not_proven' && !!d && d.reason === 'gold_out';
}

/* THE READ. One statement: the gate is its first term on a player door (D3:
   a call that settles nothing still spends budget), absent on the tick's.
   Each member's `state` is its ENGINE INPUTS (hr_hunt_member_state, 2027-02-02-settle-cost.sql), never its
   whole envelope, and the caller's envelope is no longer a term here: see HUNT_STATE_SQL.
   ONE READ A SETTLE (the 11-19 server audit row 10 = arch audit item 10): every member's perk stack is a term of
   this statement too (`perks`: hr_perks_of by `user:slot`, the same function tick-reads.js calls), not a statement
   a member. `r` is materialized: inlined, each r.inst ran the party read (per-player-cost party_reads_a_settle).
   `inst` leaves the database through STORE_ONCE (hunt-look.js): the store's price list once, not once a member. */
export const HUNT_READ_SQL = `
  with g as (select case when $3::text is null then true
                         else public.hr_rate_gate($1::uuid, $2::int, $3::text) end as allowed),
       r as materialized (select g.allowed, case when g.allowed then public.hr_hunt_instance_read($1::uuid, $2::int) end as inst from g)
  select r.allowed                                                                  as allowed,
         ${storeOnce('r.inst')} as inst,
         now()                                                                      as now,
         (select jsonb_object_agg((m->>'user') || ':' || (m->>'slot'), public.hr_perks_of((m->>'user')::uuid, (m->>'slot')::int))
            from jsonb_array_elements(case when jsonb_typeof(r.inst->'members') = 'array'
                                           then r.inst->'members' else '[]'::jsonb end) m) as perks
    from r`;

/* THE WATCHED STAMP (1060-watched-stamp.sql, AR-6). A viewed ask (a player door's `live` settle) marks the hero's numbers in its read
   and, when it saves, in its commit (hr_hunt_watch_note: the record it answers with), so a lost goodbye never counts watched hunting
   as away. Each is its statement plus one term: no statement more. */
export const HUNT_READ_WATCHED_SQL = HUNT_READ_SQL.replace(/\r?\n {4}from r$/, `,
         case when r.allowed then public.hr_hunt_watch_note($1::uuid, $2::int) end   as watched
    from r`);
if (HUNT_READ_WATCHED_SQL === HUNT_READ_SQL) throw new Error('hunt-settle.js: HUNT_READ_SQL no longer ends in its `from r` (the watched term has no place)');
/* A database before 1060 answers 42883 (no such function) at parse, nothing ran: the statement goes as before. 42883 and only it. */
async function orPlain(exec, text, plain, params, plainParams) {
  try {
    return await exec(text, params);
  } catch (e) {
    if (String((e && e.code) ?? '') !== '42883') throw e;
    return exec(plain, plainParams);
  }
}

/* A member's perk stack from the read's `perks` (tick-reads.js readTickPerks' rule: only an `ok` answer is a stack; none is
   null, zero perks, the under-paying direction). */
function perksOf(perksBy, user, slot) {
  const pe = perksBy && typeof perksBy === 'object' ? perksBy[String(user) + ':' + String(slot)] : null;
  return (pe && pe.ok === true) ? pe : null;
}

/* THE CALLER'S ENVELOPE ON AN EARLY ANSWER (2027-02-02-settle-cost.sql). A PLAYER door's answer that settles nothing
   (not due, below the floor, no hunt, a deploy in flight, nothing accrued) carries the caller's envelope, which the client
   applies; a settle that lands answers the commit's own projection (hr_hunt_apply_instance's), and the world tick's
   answers carry nothing (tick.js reads outcomes and reasons, never a body). So it is read only when an answer needs it,
   at most once. It was a term of HUNT_READ_SQL, built on every read (2026-10-28: 61 reads in 26 min at 440 ms
   each), read on the tick by nobody. */
export const HUNT_STATE_SQL = 'select public.hr_state_of($1::uuid, $2::int) as state';
function envReader(o) {
  let memo;
  return async () => {
    if (o.project !== true) return null;
    if (memo === undefined) {
      const [s] = await o.exec(HUNT_STATE_SQL, [o.user, o.slot]);
      memo = (s && s.state) || null;
    }
    return memo;
  };
}

/* THE COMMIT. `::text::jsonb` on every pre-stringified argument — the
   transport rule tests/delta-transport.mjs grades. */
export const HUNT_APPLY_SQL = `
  select public.hr_hunt_apply_instance($1::uuid, $2::bigint, $3::text::jsonb, $4::text::jsonb,
                                       $5::uuid, $6::int) as res`;
/* ...the world tick's commit, whose answer nobody shows: of each member only who it was and whether its hunt ended (paidAnswer), not its
   session, report and row (9 KB of the 58 a closed save took off the database, 2026-12-23). A refusal answers whole. */
export const HUNT_APPLY_TICK_SQL = `
  with a as materialized (select public.hr_hunt_apply_instance($1::uuid, $2::bigint, $3::text::jsonb, $4::text::jsonb,
                                                               $5::uuid, $6::int) as res)
  select case when a.res->>'ok' = 'true' and jsonb_typeof(a.res->'members') = 'array'
              then a.res || jsonb_build_object('members', (select jsonb_agg(jsonb_build_object('user', m.v->'user', 'slot', m.v->'slot',
                     'hunt_settle', jsonb_build_object('ended', m.v->'hunt_settle'->'ended')) order by m.n) from jsonb_array_elements(a.res->'members') with ordinality m(v, n)))
              else a.res end as res from a`;
/* ...a viewed ask's commit: the apply first (materialized), then the mark of the viewer ($7, $8) once it landed */
export const HUNT_APPLY_WATCHED_SQL = `
  with a as materialized (select public.hr_hunt_apply_instance($1::uuid, $2::bigint, $3::text::jsonb, $4::text::jsonb,
                                                               $5::uuid, $6::int) as res)
  select a.res as res, case when a.res->>'ok' = 'true' then public.hr_hunt_watch_note($7::uuid, $8::int) end as watched from a`;
/** Every statement a save commits with (the tests tell a commit by them). */
export const HUNT_APPLIES = Object.freeze([HUNT_APPLY_SQL, HUNT_APPLY_TICK_SQL, HUNT_APPLY_WATCHED_SQL]);

/* "Is a hunt open?" — the cheap read the accrue and collect paths make so the
   old pricing never runs for a hunter. 42883 (no such function) reads "no". */
export const HUNT_OPEN_SQL = 'select public.hr_hunt_open_of($1::uuid, $2::int) as session';
export async function huntOpenOf(exec, user, slot) {
  try {
    const [r] = await exec(HUNT_OPEN_SQL, [user, slot]);
    return (r && typeof r.session === 'string') ? r.session : null;
  } catch (e) {
    if (String((e && e.code) ?? '') === '42883') return null;
    throw e;
  }
}

/** Does this envelope's hero train? A training session is a hunt session, and its hero stands in town (Tyler 2026-12-24; 2730-training-in-town.sql):
    the town verbs (equip, eat) ask huntOpenOf only of a hero this answers false for. An envelope with no `training` section: false, refused as before. */
export const trainsIn = (env) => !!(env && env.training && env.training.run);

const num = (v) => (v === null || v === undefined || v === '') ? null : Number(v);

/**
 * A MID-HUNT CARRY LANDS AT ITS HORIZON (1129-carry-horizon.sql; Security review 2026-12-04 C-1): the instant a settle of the instance
 * settled to `fromMs` must stop at, the earliest `carry_at_ms` of its members' sessions (hr_hunt_member_read: the next pending carry's
 * lands_at, the server's hr_hunt_lever_at at the press), or Infinity. The commit that reaches it lands the carry (the trigger
 * hr_hunt_carry_land, on the session's settled_to), so the next window plays it from its first swing, the same however the windows were cut.
 * A carry the window already stands on cuts nothing. NEVER A STALL: lands_at is past the carrying session's own next swing + 32 s at the
 * press, and every window short of it plays that session's swings before it, so a cut window always walks. Pure; never a client value.
 */
export function carryStopMs(members, fromMs) {
  let stop = Infinity;
  for (const m of members || []) {
    const at = num(m && m.session && m.session.carry_at_ms);
    if (Number.isFinite(at) && at > Math.floor(Number(fromMs)) && at < stop) stop = Math.floor(at);
  }
  return stop;
}

/** The engine-shape session input of one member (newHuntSession builds it). Field by field. */
export function huntSessionFromRead(h, instanceId) {
  return {
    id: String(h.id),
    instanceId: String(instanceId),
    huntFromMs: num(h.hunt_from_ms),
    nextSwingAtMs: num(h.next_swing_at_ms),
    swingIndex: num(h.swing_index),
    bag: h.bag || {},
    hoursLimit: num(h.hours_limit),
    /* A TRAINING SESSION'S TARGET LEVEL (hunt_sessions.stop_level, hr_training_start p_stop); absent or null = none. */
    stopLevel: num(h.stop_level),
    leaveAtMs: num(h.leave_at_ms),
    changeAtMs: num(h.change_at_ms),
    /* THE KILL SWITCH ends the hunt at its first boundary ('server', END_ORDER
       last), which hr_hunt_settle_session re-proves from hr_hunt_config. */
    stopAtMs: h.enabled === false ? num(h.settled_to_ms) : null,
    /* THE STAMINA POOL AT THE WINDOW START and the cap it rests to — the
       database's own hr_stamina_of / hr_stamina_cap, never a client value. */
    staminaMs: num(h.stamina_ms),
    staminaMaxMs: num(h.stamina_max_ms),
    /* A TRAINING SESSION'S ITEM HOURS (2027-04-23-training-gear.sql hr_hunt_member_read train_boost_ms): the ms of the trained skill
       this window may play at the item's rate, the server's own bank and the sealed items in the bag; absent = none. */
    trainBoostMs: num(h.train_boost_ms),
    /* THE STORE (hr_hunt_basic_supplies) — catalogue rows; newHuntSession keeps
       well-formed ones. The hero's bar slots choose the row a use buys. */
    basics: (h.basics && typeof h.basics === 'object') ? h.basics : {},
    /* THE SHEAF's uses in hand (1097-charge-sheaf.sql); none before it */
    carry: (h.carry && typeof h.carry === 'object') ? h.carry : {},
    /* THE HERO'S SUPPLY SETTING, gold floor and the loot sell-to-cover may sell. */
    goldFloor: num(h.gold_floor),
    supplySource: typeof h.supply_source === 'string' ? h.supply_source : null,
    onEmpty: typeof h.on_empty === 'string' ? h.on_empty : null,
    cover: (h.cover && typeof h.cover === 'object') ? h.cover : {},
  };
}

const refusal = (status, error, extra) => ({ status, body: { ok: false, error, ...(extra || {}) } });

/** The hero a member input plays as (hunt-spawn.js heroSetup), the settle's and the talent build test's (./talent-test.js): null with no role. */
export const heroOf = (m) => heroSetup({ weaponType: m._weaponType, options: m._options, bar: m._bar, leaveTogether: m._leaveTogether, fallTogether: m._fallTogether, back: m._back,
  wornTraits: m._wornTraits, wornSignature: m._wornSignature, wornImbues: m._wornImbues, readAtMs: m._readAtMs,
  roads: m._roads, level: charLevelFromXp(m.levelXp), lead: m._leads, hold: m._hold });

/**
 * ONE SETTLE OF THE INSTANCE THE CALLER'S OPEN SESSION HUNTS IN.
 *
 * @param o.exec      the one-statement seam (index.ts / tick.js)
 * @param o.user      the VERIFIED subject (player doors) or a roster selector (tick)
 * @param o.slot      the character slot
 * @param o.mode      'tick' | 'settle'
 * @param o.bucket    the rate bucket (player doors), null on the tick
 * @param o.session   the session the caller expects (tick roster), or null
 * @param o.project   answer with the caller's post-settle envelope (player doors)
 * @param o.live      a viewed ask: its read marks what the player watched (HUNT_READ_WATCHED_SQL; `o.watch: false`: not again)
 * @param o.poll      a page's own 16 s poll, not a verb: in a worker with no CPU left it answers the hunt as it stands
 * @param o.confirm   a viewed hunt's poll whose browser runs a prediction: save only when flushDue says so (HUNT_FLUSH_MS)
 * @param o.end       its browser played a hunt's end or a boss's death: inside the floor, look for it (askOf 'look', lookDue)
 * @param o.minWindowMs  the floor below which nothing is settled
 * @param o.grounds   test seam: { [huntId]: { ground, grid } } instead of huntGroundOf
 * @param o.atMs     test seam: end the window here instead of at the server's now
 *                    (clamped to it; production passes none)
 * @param o.worldMaxBytes  test seam: a TIGHTER world bound (accrual.js accrueHunt
 *                    takes the smaller; production passes none)
 * @param o.budget    the request's engineBudget (tick.js shares one across a body and admits a settle only
 *                    while it is unspent); absent = a fresh HUNT_ENGINE_BUDGET_MS for this call. This
 *                    settle's FIRST engine run always starts; its retry and degrade steps start only
 *                    while the budget is unspent.
 * @returns {{ outcome: 'paid'|'nothing'|'none'|'refused'|'limited', reason?, status, body, ended?, behindMs? }}
 *          A player door's paid body carries `hunt_behind_ms`: how far the instance still is behind the server's now
 *          (0 = caught up), and `hunt_slices` when it took more than one.
 */
export async function settleHunt(o) {
  const mode = o.mode === 'settle' ? 'settle' : 'tick';
  const budget = o.budget && typeof o.budget === 'object' ? o.budget : engineBudget();
  const first = await reportFault(o.exec, mode, await settleRetried(o, mode, budget));
  /* A FAILED SETTLE ON THE PLAYER DOOR answers as it always did, from index.ts (a 500, or db_busy on a transient error),
     once the report above has counted it: the viewed poll counts like the tick, never faster (one count per 25 s). */
  if (mode === 'settle' && first.error) throw first.error;
  /* THE TICK SETTLES ONE SLICE AN INSTANCE A FIRE (tick.js `covered`, fair across a body); the next fire takes the next. */
  if (mode !== 'settle' || first.outcome !== 'paid') return first;
  /* THE PLAYER DOOR CATCHES UP (lane/c-tick-span). After a tick outage the hunt can be minutes behind, and every
     settle-before-mutate verb and settings edit refuses `settle_first` until it is not. So a player's own settle (the
     hunt re-read, a verb's collect) takes slice after slice, oldest first, while the instance is still behind and ITS
     OWN budget (fresh a call) is unspent, at most HUNT_PLAYER_SLICES_MAX: one 2-min slice each, every one its own read,
     engine run and commit, exactly the windows the tick would have cut (the engine is cut-invariant). A later slice's
     refusal or early answer leaves the landed ones landed and the rest owed; the answer is the LAST commit's envelope. */
  const slices = [first];
  while (slices.length < HUNT_PLAYER_SLICES_MAX && !slices[slices.length - 1].ended
         && slices[slices.length - 1].behindMs > 0 && !budgetSpent(budget)) {
    const v = await reportFault(o.exec, mode, await settleRetried({ ...o, bucket: null, watch: false }, mode, budget));
    if (v.outcome !== 'paid') break;
    slices.push(v);
  }
  return caughtUp(slices, o);
}

/* The most slices one player call settles (16 min of hunt): the call's DB work stays bounded (one read and one commit
   a slice) whatever its engine budget leaves; the hunt re-read (16 s) and the tick take the rest. */
export const HUNT_PLAYER_SLICES_MAX = 8;

/* One settle with its one retry on a race (RETRYABLE), never a retry past the budget. */
async function settleRetried(o, mode, budget) {
  let last = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    /* A retry is another read and another engine run: never one past the budget (its refusal stands, owed). */
    if (attempt > 0 && budgetSpent(budget)) return last;
    const v = await settleOnce(o, mode, budget);
    if (!retryableSettle(v)) return v;
    last = v;
  }
  return last;
}

/* A player door's answer over its slices: the last commit's envelope, how far behind it leaves the hunt, and (viewed)
   ONE timeline from the first slice's start to the last's end — tracks and events in order (an event's id is its
   instant's, the same however the windows were cut), each monster as it stood when it first appeared. */
async function caughtUp(slices, o) {
  const last = slices[slices.length - 1];
  const extra = { hunt_behind_ms: last.behindMs, ...(slices.length > 1 ? { hunt_slices: slices.length } : {}) };
  if (slices.length > 1 && o.project === true) {
    const tl = slices.map((s) => s.timeline);
    const units = {};
    for (let i = tl.length - 1; i >= 0; i--) Object.assign(units, tl[i].units || {});
    Object.assign(extra, huntTimeline(tl.flatMap((t) => t.track || []), tl.flatMap((t) => t.events || []), tl[0].fromMs,
      tl[tl.length - 1].toMs, tl[tl.length - 1].nowMs, units));
  }
  /* the last landed slice was cut short (the budget or the slice cap stopped the catch-up): its commit built no
     envelope, so the caller's is read once (HUNT_STATE_SQL), under the answer's own keys */
  const env = o.project === true && !last.projected ? await envReader(o)() : null;
  return { ...last, body: { ...(env || {}), ...last.body, ...extra } };
}

async function settleOnce(o, mode, budget) {
  const look = looks(o, mode) ? await askLook(o) : null;
  if (look && (look.look === 'check' || look.look === 'paid')) return lookAnswer(o, look);
  const plan = await readHuntSettle(o, mode, look && { ...look, now: look.now_ms });
  if (plan.answer) return plan.answer;
  try {
    return await settlePlan(o, mode, budget, plan);
  } catch (e) {
    return faultOf(e, plan);
  }
}

/* ── A SETTLE THAT RAN AND COULD NOT COMMIT (lane/hunt-recovery; engine audit 2026-12-17 findings 1 and 2) ────────────────
   The engine threw on every window the ladder and the budget allowed, the commit failed with a database error, or the engine
   refused its window past the ladder. Nothing was written. The answer names the instance's members (`faultCovers`: tick.js
   runs none of them again this fire) and, for a defect, the committed point the failed read saw (`fault`): reportFault
   counts it in the database (1275-hunt-engine-fault.sql), whose fuse restarts the world and then ends the hunt from its last
   commit, and holds while many instances fail at once. A transient database error (a timeout, a lock wait, a lost
   connection: a clean retry) and deploy skew (class 42) are never counted: the next fire tries again. */
function faultOf(e, plan) {
  const retry = dbRetryCode(e);
  const skew = retry ? null : dbSkewCode(e);
  const state = dbCodeOf(e);
  const reason = retry ? 'db_retry:' + retry
    : skew ? 'db_skew:' + skew
      : 'error:' + scrubText(e && typeof e === 'object' && 'message' in e ? e.message : e).slice(0, 64);
  const v = { outcome: 'refused', reason, ...refusal(retry ? 503 : 500, retry ? 'db_busy' : 'hunt_fault'), error: e };
  /* the code names the defect, not only its kind, so the hold can tell one defect hitting many hunts (1275 §2 THE HOLD) */
  return retry || skew ? { ...v, faultCovers: coversOf(plan) } : faultMark(v, plan, (state ? 'db:' + state : 'throw') + ':' + reason.slice(6).replace(/\d+/g, 'n').trim());
}
const coversOf = (plan) => (plan.members || []).map((m) => String(m.user).toLowerCase() + ':' + Number(m.slot));
/* An answer that is a fault to count: the instance and the committed point its read saw. */
function faultMark(v, plan, code) {
  const inst = plan.inst;
  return { ...v, faultCovers: coversOf(plan), fault: { code: String(code).toLowerCase().replace(/[^a-z0-9_:]/g, '_').slice(0, 48),
    instance: String(inst.id), settledToMs: Number(inst.settled_to_ms), worldSwing: Number(inst.world_swing) || 0 } };
}

/* THE REPORT (1275-hunt-engine-fault.sql hr_hunt_engine_fault), one statement, after a fault only. Its answer rides on the
   outcome (`faultReport`); a seat it ended marks the outcome ended. A database before 1275 answers 42883: held, as the
   report itself would be. A report that fails changes nothing: the next failed settle reports again. */
const HUNT_FAULT_SQL = 'select public.hr_hunt_engine_fault($1::uuid, $2::bigint, $3::bigint, $4::text, $5::text) as r';
async function reportFault(exec, mode, v) {
  if (!v || !v.fault) return v;
  const f = v.fault;
  let a = null;
  try {
    const [row] = await exec(HUNT_FAULT_SQL, [f.instance, Math.ceil(f.settledToMs), Math.floor(f.worldSwing), f.code, mode]);
    a = row && row.r && typeof row.r === 'object' ? row.r : null;
  } catch (e) {
    a = { ok: false, why: 'report_failed', code: dbCodeOf(e) };
  }
  const ended = a && (a.action === 'ended' || a.action === 'left' || Number(a.left) > 0) ? 'server' : null;
  return { ...v, faultReport: a, ...(ended ? { ended } : {}) };
}

/* A throwing engine run carries the time it ran (proposeHuntSettle), so its budget is charged like any other run. */
function withEngineMs(e, ms) {
  const err = e instanceof Error ? e : new Error(String(e));
  try { err.engineMs = ms; } catch { /* a frozen error object: charged as 0 */ }
  return err;
}
const engineMsOf = (e) => (e && Number.isFinite(e.engineMs) ? Math.max(0, e.engineMs) : 0);
/* The run is on the worker's meter the moment it returns, before any await: another call's settle may be next in line (WORKER_SAFE_MS). */
function timedEngine(tick, t0, worker, run) {
  let ms = 0;
  try {
    const out = run();
    ms = Math.max(0, tick() - t0);
    return { out, engineMs: ms };
  } catch (e) {
    ms = Math.max(0, tick() - t0);
    throw withEngineMs(e, ms);
  } finally {
    if (worker) worker.cpuMs += ms + WORKER_RUN_MS;
  }
}

async function settlePlan(o, mode, budget, plan) {
  const { user, slot } = o;
  const { envOf, fromMs } = plan;
  /* the peers' keys at this window's start, before the engine runs (huntPeerKeys): only an answer that judges a prediction carries them */
  const peers = o.live === true ? huntPeerKeys(plan.inst, plan.members) : null;
  let toMs = plan.toMs;
  let degraded = 0;
  let ownMs = 0;   // the engine time THIS settle ran, apart from its body's other hunts
  /* The refusal a degrade step answers to: the one it would have escaped, were the budget not spent. */
  let pending = null;
  /* ASK FOR LESS: half the window, so fewer swings and a smaller delta (or another
     world). The instance clock still only moves by what is settled; the rest is owed. */
  const shorter = (err, detail) => {
    const half = fromMs + Math.floor((toMs - fromMs) / 2);
    pending = { outcome: 'refused', reason: err, ...refusal(409, err, detail) };
    if (degraded >= HUNT_MAX_DEGRADE || !(half > fromMs)) return pending;
    toMs = half;
    degraded++;
    return null;
  };
  /* A BUDGET THE BODY'S OTHER HUNTS SPENT IS NO VERDICT (Security S-121 change 2): the ladder was stopped, not exhausted, and the
     shorter window might have committed. Answered unmarked (not counted), its party skipped this fire; the next fire tries again.
     A settle that spent a whole budget by itself is counted: no later fire would give it more. */
  const starved = () => budgetSpent(budget) && ownMs < budget.limitMs;
  /* THE LOOK-AHEAD (hunt-look.js): the first check after a save runs the engine to the next one and keeps what it found */
  let ahead = plan.sig ? await lookAhead(o, plan, budget, peers) : null;
  if (ahead && ahead.answer) return ahead.answer;
  for (;;) {
    /* NO DEGRADE STEP PAST THE BUDGET (lane/c-tick-span): this settle's first run was admitted by its caller (tick.js
       checks the body's shared budget; a player door's is fresh); a halved window is another engine run, so a spent
       budget answers the refusal it would have escaped. Nothing is written; the next fire tries the instance again. */
    if (degraded > 0 && budgetSpent(budget)) return pending;
    /* the worker filled while this settle read its hunt (another call's run): the tick's is deferred, tick.js frees its lease */
    if (mode === 'tick' && !degraded && !ahead && workerFull(budget)) return { outcome: 'nothing', reason: 'cpu_worker' };
    /* and a page's poll plays on from its hunt's last save (savedCheck): its next poll, or the tick, saves the hunt. Where that says nothing it
       is told its hero's version and no more: the page reads the character itself when that version is newer than its own
       (character-session.js _helloOnce) and drops one sent here, which was the largest share of the database's time with 140 hunts open
       (2026-12-23). A verb's own settle still runs (THE WHOLE WORKER'S CPU). A look-ahead that filled the worker itself has its run in hand
       (`ahead`): it is saved, not thrown away for want of room to run it again. */
    if (o.poll === true && !degraded && !ahead && workerFull(budget)) {
      const check = savedCheck(o, plan, peers);
      if (check) return await confirmedAs(o, plan, check);
      return { outcome: 'nothing', reason: 'cpu_worker', status: 200,
        body: { ok: true, settled: false, reason: 'cpu_worker', version: plan.version, now: new Date(plan.nowMs).toISOString() } };
    }
    let p = ahead && ahead.p;
    let thrown = null;
    try {
      if (!p) p = await proposeHuntSettle(plan, toMs, degraded, budget.clock, null, budget.swingClock, runCutMs(budget), budget.worker);
    } catch (e) {
      thrown = e;
    } finally {
      /* EVERY ENGINE RUN IS CHARGED, a throwing one too (engine audit finding 2: a throw skipped the charge, so a poisoned
         party ran its engine once a member, uncharged, beside its body's other hunts under the edge's 2 s). */
      const ms = ahead ? 0 : p ? p.engineMs : engineMsOf(thrown);   // the look-ahead charged its own run
      if (!ahead) charge(budget, ms);
      ahead = null;
      ownMs += ms;
    }
    if (!p) {
      /* THE ENGINE THREW: ask for less, like a refusal, so the part of the window before the fault commits (a death the
         browser foresaw among it). Past the ladder or the budget the throw is the answer: settleOnce makes it a fault. */
      if (shorter('engine_fault', null)) throw thrown;
      if (starved()) return { ...pending, faultCovers: coversOf(plan) };
      if (budgetSpent(budget)) throw thrown;
      continue;
    }
    if (!p.out.accrued && p.out.refused) {
      /* THE ENGINE REFUSED THE WINDOW (accrual.js HUNT_REFUSE): nothing was
         proposed and nothing is committed. Past the whole ladder it refuses every window it can ask for: a fault to count
         (faultMark). A budget that stopped the ladder is not a verdict (the loop's head answers that refusal unmarked). */
      const err = String(p.out.reason);
      const stop = shorter(err, { detail: { world_bytes: p.out.worldBytes, world_max_bytes: p.out.worldMaxBytes } });
      if (stop) return faultMark(stop, plan, 'refused:' + err);
      continue;
    }
    if (!p.out.accrued) {
      return { outcome: 'nothing', reason: String(p.out.reason || 'nothing'), status: 200,
        body: { ok: true, settled: false, reason: String(p.out.reason || 'nothing'), ...(await envOf()) } };
    }
    /* A LOOK inside the floor that found no end and no boss killed writes nothing: the check, as a confirm's. */
    if (plan.look && !lookDue(p.out)) return confirmed(o, plan, p.out, peers);
    /* THE FLUSH: a viewed hunt's confirm that nothing makes due answers the check and saves nothing (flushDue). */
    if (o.confirm === true && mode === 'settle' && !degraded && flushDue(plan, p.out) === null) {
      return confirmed(o, plan, p.out, peers);
    }
    /* A player door's slice the span cap cut short is not its answer (the catch-up takes the next): it builds no
       envelope (settle-cost's rule); the answer reads the caller's once, after the last (caughtUp). */
    const projected = o.project === true && !(mode === 'settle' && plan.toMs < plan.endMs);
    let res;
    try {
      res = await commitHuntSettle(o.exec, { ...p.commit, project: projected ? { user, slot } : null,
        watch: mode === 'settle' && o.live === true ? { user, slot } : null, tick: mode === 'tick' });
    } catch (e) {
      /* THE COMMIT FAILED (its statement rolled back whole). A transient error or deploy skew stops here (faultOf: a clean
         retry, never counted). A value the database refused (class 22, 23: an overflow, a constraint) is the answer at once: a
         payout past a bound is never paid in halves (Security S-121 finding 3). Any other defect asks for less like a refusal. */
      if (dbRetryCode(e) || dbSkewCode(e) || dbDataCode(e) || shorter('commit_fault', null)) throw e;
      if (starved()) return { ...pending, faultCovers: coversOf(plan) };
      if (budgetSpent(budget)) throw e;
      continue;
    }
    if (res && res.ok === true) {
      if (res.stage !== 'replayed' && p.out.faults) noteFaults(plan.inst, p.out.faults);
      if (res.stage !== 'replayed') await keepDeaths(o.exec, plan, p.out);
      return paidAnswer(o, res, { projected, degraded, behindMs: Math.max(0, plan.endMs - p.out.settledTo), nowMs: plan.nowMs, fromMs, toMs: p.out.settledTo,
        ...shownOf(o, p.out), check: o.live === true ? huntCheckOf(plan.inst, p.out, peers, plan.endMs) : null });
    }
    const err = String((res && res.error) || 'apply_failed');
    if (HUNT_DEGRADABLE.includes(err) && degraded < HUNT_MAX_DEGRADE) {
      const stop = shorter(err, { detail: res ?? null });
      if (stop) return stop;
      continue;
    }
    return { outcome: 'refused', reason: err, ...refusal(409, err, { detail: res ?? null, stage: res && res.stage }) };
  }
}

/* WHAT A SAVE'S ANSWER SHOWS of its window. A confirm rides only while the browser plays the hunt itself (src/session/live-link.js confirming):
   it draws none of the window's steps and takes from it only what it cannot foresee (character-session.js _play, SERVER_ONLY_EVENTS), so that
   is all it is sent (90 KB a save, measured 2026-12-22). Every other ask gets the whole window. */
function shownOf(o, out) {
  return o.confirm === true ? { track: [], events: eventIds(out.events || []).filter((e) => SERVER_ONLY_EVENTS.includes(e.type)), units: {} }
    : { track: out.track, events: out.events, units: out.units };
}

/* A SAVE THAT LANDED, answered: `res` is hr_hunt_apply_instance's, `a` the window it settled as this settle ran it, or as the look-ahead did. */
function paidAnswer(o, res, a) {
  const own = (res.members || []).find((x) => String(x.user) === String(o.user) && Number(x.slot) === Number(o.slot)) || {};
  const ended = own.hunt_settle && own.hunt_settle.ended ? String(own.hunt_settle.ended) : null;
  const replayed = res.stage === 'replayed';
  return {
    outcome: replayed ? 'nothing' : 'paid',
    reason: replayed ? 'replayed' : null,
    ended,
    /* THE MEMBERS THIS COMMIT SETTLED (2027-02-02-settle-cost.sql): ONE settle an instance a fire. tick.js skips
       a later selector of any of them in the same fire: caught up, its read would settle nothing, or, a few seconds
       into a slow body, one swing (a whole commit for two seconds of hunt; measured 2026-10-28: 61 reads and 35
       commits for one party); behind (the span cap, a halved window), it would simulate the NEXT slice in the same
       body, so a lagging party cost one slice per member — the body's engine CPU (2 s a request) multiplied by
       its party size exactly when it is already behind. The rest is owed to the next fire (2027-02-04-tick-span.sql
       re-offers a landed session at once: HUNT_SETTLE_SPAN_MS a fire, 12x real time at a 10 s tick). */
    covers: replayed ? null : (res.members || []).map((x) => String(x.user).toLowerCase() + ':' + Number(x.slot)),
    /* how far this commit leaves the instance behind the instant it was asked to reach (the span cap, a halved
       window): the player door's catch-up reads it; the slice's own timeline, for one merged answer */
    behindMs: replayed ? 0 : a.behindMs,
    projected: a.projected,
    timeline: o.project === true ? { track: a.track, events: a.events, units: a.units, fromMs: a.fromMs, toMs: a.toMs, nowMs: a.nowMs } : null,
    status: 200,
    body: { ...(res.state || {}), ok: true, settled: !replayed, hunt_settle: own.hunt_settle || null,
      session: own.session || null, instance: res.instance || null,
      ...(o.project === true ? huntTimeline(a.track, a.events, a.fromMs, a.toMs, a.nowMs, a.units) : {}),
      /* THE RECONCILE KEY of the world this commit stored: the live view compares its own. */
      ...(a.check ? { hunt_check: a.check } : {}),
      ...(a.degraded ? { degraded: a.degraded } : {}) },
  };
}

/* ── THE LOOK-AHEAD (hunt-look.js, 1618-hunt-look-ahead.sql) ─────────────────────────────────────────────────────────────
   What the database answered without a read: a check of the stored run, or the save it just landed. A save a poll finds due ends at the
   swing the look-ahead stopped at, at most a poll behind the ask: inside LOOK_SLACK_MS it is caught up (the next poll's look-ahead starts
   there; settings and bag verbs allow 20 s), past it the caller's catch-up takes the rest like any other. */
export const LOOK_SLACK_MS = 20000;
/* the save's own check, its seeds ending where a check's at `nowMs` end (the row holds LOOK_SLACK_MS more of them) */
function endCheck(end, nowMs) {
  const n = LIVE_SEEDS + swingsPast(Number(end.settled_to_ms), nowMs);
  return { ...end, seeds: { ...end.seeds, list: end.seeds.list.slice(0, n) } };
}
async function lookAnswer(o, k) {
  const nowMs = Number(k.now_ms);
  if (k.look === 'check') return confirmedAs(o, { version: Number(k.version), nowMs, envOf: envReader(o) }, checkFrom(k.light, nowMs));
  const a = JSON.parse(k.answer);
  const behindMs = Math.max(0, nowMs - a.toMs);
  return paidAnswer(o, k.res, { ...a, projected: true, nowMs, behindMs: behindMs > LOOK_SLACK_MS ? behindMs : 0, check: endCheck(k.light.end, nowMs) });
}
/* The run: { answer } (the check, kept for the next asks), { p } (something in it is due by now: the caller saves it), or null (this ask is
   not one a look-ahead serves, or its run answers nothing a stored row could: settle as before). */
async function lookAhead(o, plan, budget, peers) {
  const saveAt = Math.min(plan.fromMs + HUNT_FLUSH_MS, plan.stopMs);
  if (plan.pending || plan.look || !(plan.toMs === plan.endMs && plan.endMs < saveAt)) return null;
  if (workerFull(budget)) return null;
  const notes = lookNotes(savesNow, plan.endMs);
  let p = null;
  try {
    p = await proposeHuntSettle(plan, saveAt, 0, budget.clock, notes.onSwing, budget.swingClock, runCutMs(budget), budget.worker);
  } catch (e) {
    charge(budget, engineMsOf(e));
    return null;   // the ordinary settle meets the throw at its own, shorter window
  }
  charge(budget, p.engineMs);
  /* a display fault, or something due that the notes did not date: not kept */
  if (!p.out.accrued || p.out.faults || (dueIn(p.out) !== null && !notes.due())) return null;
  const last = notes.steps[notes.steps.length - 1];
  if (!last || last[0] < plan.endMs) return notes.due() || ranShort(plan, p.out) ? { p } : null;
  /* A RUN CUT AT THE ROOM ITS WORKER HAD LEFT (2026-12-23) is kept like any other, for the shorter time it reaches: its save lands then. With
     16 pages on one engine two of three checks met a worker past its first run, and each replayed the fight from its last save on a read of its
     own. One that ends before the next check is not worth a save of its own: it answers this ask and the next looks ahead again. */
  const keep = notes.due() || p.out.settledTo >= saveAt || last[0] - plan.endMs >= LOOK_SLACK_MS;
  const light = lightOf(plan.inst, notes.steps, huntCheckOf(plan.inst, p.out, peers, p.out.settledTo + LOOK_SLACK_MS), peers);
  if (!light) return null;
  const answer = JSON.stringify({ ...shownOf(o, p.out), fromMs: plan.fromMs, toMs: p.out.settledTo });
  if (keep) try {
    await o.exec(HUNT_LOOK_PUT_SQL, [plan.inst.id, p.commit.worldSwingFrom, plan.sig, plan.digest, last[0], JSON.stringify(light),
      JSON.stringify({ settle: p.commit.settle, members: p.commit.members }), answer]);
    await keepDeaths(o.exec, plan, p.out);   // that save lands with no engine run: a death in it is kept now, shown once it is on record
  } catch (e) {
    console.warn('[hr-accrue] look_put ' + String(dbCodeOf(e) || 'error'));   // the next check looks ahead again
  }
  return { answer: await confirmedAs(o, plan, checkFrom(light, plan.endMs)) };
}

/* ── THE THREE PIECES OF ONE SETTLE, EXPORTED ────────────────────────────────
   settleOnce composes exactly these; tests/hunt-sessions-settle.mjs composes the
   same three against a replayed chain (and may tamper the proposal between the
   second and the third), so the guard grades the bytes that deploy.

   (1) THE READ: the gate, the instance and its members, the server clock, and
       every early answer (rate-limited, no hunt, not due, below the floor, no
       ground, no role). Answers { answer } or the plan { envOf, inst, members,
       where, fromMs, toMs, nowMs } (envOf: the caller's envelope, read on first ask
       and only for a player door). */
export async function readHuntSettle(o, mode, got = null) {
  const { exec, user, slot } = o;
  const args = [user, slot, mode === 'tick' ? null : (o.bucket || null)];
  const [read] = got ? [got] : await (mode === 'settle' && o.live === true && o.watch !== false
    ? orPlain(exec, HUNT_READ_WATCHED_SQL, HUNT_READ_SQL, args, args) : exec(HUNT_READ_SQL, args));
  if (!read || read.allowed !== true) {
    return { answer: { outcome: 'limited', reason: 'rate_limited', ...refusal(429, 'rate_limited') } };
  }
  const envOf = envReader(o);
  const r = read.inst;
  if (!r || r.open !== true) {
    /* No open hunt. A player door says which: no character at all, or none hunting (with its envelope). */
    const env = await envOf();
    if (env && env.ok !== true) {
      return { answer: { outcome: 'none', reason: 'no_character', ...refusal(409, env.error || 'no_character') } };
    }
    return { answer: { outcome: 'none', reason: 'no_hunt', ...refusal(409, 'no_hunt', { ...env, ok: false }) } };
  }
  const mine = (r.members || []).find((m) => String(m.user) === String(user) && Number(m.slot) === Number(slot));
  if (!mine || (o.session && String(o.session) !== String(mine.session.id))) {
    /* The roster named a session that is no longer the open one. Not this fire's. */
    return { answer: { outcome: 'none', reason: 'session_changed', ...refusal(409, 'session_changed') } };
  }
  if (!mine.state || mine.state.ok !== true) {
    return { answer: { outcome: 'none', reason: 'no_character', ...refusal(409, (mine.state && mine.state.error) || 'no_character') } };
  }
  withStore(r.members);
  const inst = r.instance;
  if (worldShapePending(inst.world_shape)) {
    return { answer: { outcome: 'nothing', reason: 'world_shape_pending', status: 200,
      body: { ok: true, settled: false, reason: 'world_shape_pending', ...(await envOf()) } } };
  }
  if (modePending(inst.session_mode)) {
    return { answer: { outcome: 'nothing', reason: 'mode_pending', status: 200,
      body: { ok: true, settled: false, reason: 'mode_pending', ...(await envOf()) } } };
  }
  /* The server clock, floored to the engine's millisecond. */
  const nowMs = Math.floor(new Date(read.now).getTime());
  const fromMs = Number(inst.settled_to_ms);
  const pending = r.members.some((m) => m.session.leave_at_ms != null || m.session.change_at_ms != null)
    || inst.enabled === false;
  const notDue = async () => ({ answer: { outcome: 'nothing', reason: 'not_due', status: 200,
    body: { ok: true, settled: false, reason: 'not_due', ...(await envOf()) } } });
  const minMs = Number.isFinite(Number(o.minWindowMs)) ? Math.max(0, Number(o.minWindowMs))
    : (mode === 'settle' ? HUNT_SETTLE_MIN_MS : 0);
  const ask = askOf({ nowMs, fromMs, minMs, members: r.members, enabled: inst.enabled, end: o.end === true && o.live === true });
  /* EARLY, a viewed ask of a hunt under way gets the start point too (its world stands at the boundary ahead): answered nothing, the ask a
     commit's "you differ" sends 0.3 s later spent three or four of the hero's engine asks before one landed. A hunt with no world yet (the
     walk in) has none to start from. */
  if (ask === 'early' && !(o.live === true && typeof inst.world === 'string')) return notDue();
  const below = ask === 'floor' || ask === 'early';
  if (below && o.live !== true) {
    return { answer: { outcome: 'nothing', reason: 'below_min_span', status: 200,
      body: { ok: true, settled: false, reason: 'below_min_span', ...(await envOf()) } } };
  }
  const where = (o.grounds && o.grounds[inst.hunt]) || huntGroundOf(inst.hunt);
  if (!where) return { answer: { outcome: 'refused', reason: 'no_ground', ...refusal(409, 'no_ground') } };
  if (towerPending(where, inst.tower_floor)) {
    return { answer: { outcome: 'nothing', reason: 'tower_pending', status: 200,
      body: { ok: true, settled: false, reason: 'tower_pending', ...(await envOf()) } } };
  }
  const members = [];
  for (const m of r.members) members.push(memberInput(m, inst, perksOf(read.perks, m.user, m.slot)));
  /* EACH HERO AS ITS OWN CHARACTER READS (heroSetup): never the party this read saw. A setting the player left unset is the
     role's default for the party standing in the world at each boundary, the engine's to read (KNOWN-F1, 2026-11-18). */
  for (const m of members) {
    m.hero = heroOf(m);
    if (!m.hero) return { answer: { outcome: 'refused', reason: 'no_role', ...refusal(409, 'no_role') } };
  }
  /* Below the floor a player door that asked for the live view gets the instance's start point
     instead of a settle: nothing is priced or written. */
  if (below) {
    /* THE FLOOR ANSWER WITHOUT THE CHARACTER THE CLIENT HOLDS (lane/c-watched-settle-cost, 2026-11-10: this exit rebuilt
       the whole character, 43 ms and 75 KB, 4,904 times in ten days for clients that already held it). The ask says which
       version its client holds whole (`have`, request.js readHave); when the row this read just saw is at EXACTLY that
       version, the answer is the start point, the clock and that version, marked hunt_slim. Any other `have` (behind,
       ahead, absent, an older client) gets the whole character as before: a client is never left on an old version.
       WHILE A LEAVE OR CHANGE PENDS it is always whole: a leave moves the session's version, not the hero's, so a held hero may not
       hold the leave the screen counts down to. */
    const held = Number.isSafeInteger(o.have) && o.have === Number(mine.state.version);
    const env = held && !pending ? { hunt_slim: true, version: o.have, now: new Date(read.now).toISOString() } : await envOf();
    const reason = ask === 'early' ? 'not_due' : 'below_min_span';
    return { answer: { outcome: 'nothing', reason, status: 200,
      body: { ok: true, settled: false, reason, ...env, hunt_live: huntLive(inst, members, user, slot) } } };
  }
  const endMs = Number.isFinite(Number(o.atMs)) ? Math.min(nowMs, Math.floor(Number(o.atMs))) : nowMs;
  const toMs = Math.min(endMs, fromMs + HUNT_SETTLE_SPAN_MS);
  /* A YARD SESSION STOPS AT ITS NEXT UNPAID HOUR (src/core/hunt/training.js trainingStopMs): the commit that lands there pays it or ends the session `gold_out`.
     A WINDOW STOPS AT A MEMBER'S NEXT CARRY (carryStopMs, 1129-carry-horizon.sql): the commit that reaches it lands the carry. */
  const stopMs = Math.min(trainingStopMs(where.ground, mine.session, fromMs), carryStopMs(r.members, fromMs));
  const paidTo = Math.min(toMs, stopMs);
  if (!(paidTo > fromMs)) return notDue();
  return { envOf, inst, members, where, fromMs, toMs: paidTo, endMs, nowMs, pending, look: ask === 'look', stopMs, sig: got && got.sig, digest: got && got.digest, version: Number(mine.state.version), worldMaxBytes: o.worldMaxBytes };
}

/* (2) THE PROPOSAL: the engine over [fromMs, toMs) and every member's keyed
       share. Answers { out, commit } — `commit` is commitHuntSettle's input. */
export async function proposeHuntSettle(plan, toMs, attempt, clock, onSwing, swingClock = perfNow, cutMs = HUNT_RUN_CUT_MS, worker = null) {
  const { inst, members, where, fromMs } = plan;
  /* THE ENGINE, TIMED (lane/c-tick-span): accrueHunt is synchronous, so its wall is its CPU (GC included, which the
     edge's limit counts too). `clock` is the request budget's timer (engineBudget); absent, performance.now. */
  const tick = typeof clock === 'function' ? clock : perfNow;
  const t0 = tick();
  const s0 = swingClock();
  /* THE TRAIT ROLL (1071-trait-pieces.sql): handed only when the server's read says it is on; the engine rolls it on the scale alone */
  const drops = traitDropsOf(inst, members);
  /* THE HEARTH MOLD (2672-hearth-molds.sql): handed only when the server's read says its switch is on */
  const molds = moldDropsOf(inst, members);
  /* THE SIGNATURE ROLL (1157-signature-drops.sql): handed only when the server's read says its switch is on; the engine rolls it on a home */
  const sigs = signatureDropsOf(inst);
  /* THE INNER FLAME (1074-inner-flame-luck.sql): the note of the window's Remains, handed only when the server's read says the fire is lit */
  const flame = flameDropsOf(inst);
  /* a run that throws carries the time it ran (withEngineMs): settlePlan charges it like any other */
  const { out, engineMs } = timedEngine(tick, t0, worker, () => accrueHunt({
    instance: { id: String(inst.id), nextSwingAtMs: Number(inst.next_swing_at_ms), world: inst.world || null,
      worldSwing: Number(inst.world_swing) || 0 },
    window: { fromMs, toMs }, secret: String(inst.secret || ''),
    ground: where.ground, grid: where.grid, items: ITEMS, monsters: MONSTERS, members,
    worldMaxBytes: plan.worldMaxBytes,
    /* the instance's frozen mode, the read's own (readHuntSettle proposes nothing without one this engine knows) */
    sessionMode: inst.session_mode,
    /* the Tower's floor, the read's own (readHuntSettle proposes nothing on the Tower without one) */
    ...(towerOf(where.ground) ? { towerFloor: inst.tower_floor } : {}),
    ...(brokenOf(inst) ? { broken: brokenOf(inst) } : {}),
    /* THE ATTACKS WITH A COUNTER, for a hunt with an account that has them early (3410-boss-attacks-early.sql) */
    ...(inst.boss_attacks === true ? { attacks: true } : {}),
    ...(drops ? { traitDrops: drops } : {}),
    ...(molds ? { moldDrops: molds } : {}),
    ...(sigs ? { signatureDrops: sigs } : {}),
    ...(flame ? { flameDrops: flame } : {}),
    /* PERSONAL LOOT (1076-personal-loot.sql): the instance's own rule, frozen by the server when its hunt began (hunt_instances.personal_loot
       through the read); each hero that took part in a kill rolls its own drops (src/core/hunt-rewards.js payPersonal). Never a client value */
    ...(inst.personal_loot === true ? { personalLoot: true } : {}),
    ...(onSwing ? { onSwing: (at) => onSwing(at) || swingClock() - s0 >= cutMs } : { stopRun: () => swingClock() - s0 >= cutMs }),
  }));
  if (!out.accrued) return { out, commit: null, engineMs };
  const payload = [];
  for (const p of out.members) {
    const m = members.find((x) => x.key === p.key);
    const traits = traitsFor(drops, m.key, sigs), mold = moldFor(molds, m.key);
    payload.push({ user: m.user, slot: m.slot, session: m.sessionId, version: m.version,
      intent: await intentIdFor({ user: m.user, slot: m.slot, watermark: huntWatermarkLabel(inst, m),
        version: m.version, salt: String(inst.secret || ''), attempt: attempt || 0 }),
      delta: p.delta, hunt: p.hunt, analyzer: p.analyzer, ...(traits ? { traits } : {}), ...(mold ? { mold } : {}), ...(flame ? { flame: flameFor(flame, m.key) } : {}) });
  }
  return { out, engineMs, commit: { instanceId: String(inst.id), worldSwingFrom: out.worldSwingFrom,
    settle: { to: new Date(out.settledTo).toISOString(), world_swing: out.worldSwingTo, world: out.world },
    members: payload } };
}

/* the member read's `talents` while the switch is on, else null */
const talentsOf = (env) => (env && env.talents && typeof env.talents === 'object' && env.talents.live === true ? env.talents : null);
/* ONE MEMBER'S ENGINE INPUT, from the instance read. Field by field: the
   envelope spread is ./envelope.js's ONE field list. */
export function memberInput(m, inst, perks) {
  const env = m.state || {};
  const nowMs = Math.floor(Number(m.session.settled_to_ms) || 0);
  const e = engineInputsFromEnvelope(env, nowMs);
  /* The ROLE key of the worn set (hunt-roles.js wornRoleKey: the weapon, a magic one by its discipline, and the
     shield beside it: Tyler 2026-10-23, the SHIELD makes the tank), the same key hr_hunt_weapon_of reads; the
     combat style stays equipmentStats' weaponType in the engine. */
  const weaponType = wornRoleKey(e.equipment, ITEMS);
  const options = (m.session.options && typeof m.session.options === 'object') ? m.session.options : {};
  const tl = talentsOf(env);
  return {
    key: String(m.user) + ':' + String(m.slot),
    user: String(m.user), slot: Number(m.slot), seat: Number(m.seat) || 0,
    unitId: Number.isInteger(m.unit_id) ? m.unit_id : null,
    sessionId: String(m.session.id), version: env.version, huntId: String(inst.hunt),
    /* KICKED (hr_hunt_instance_read `kicked`, 2026-12-18-party-leave-together.sql): a member the leader removed; its end
       sends nobody home (Coordinator ruling 2026-10-23). */
    huntSession: { ...huntSessionFromRead(m.session, inst.id), kicked: m.kicked === true },
    skills: e.skills, levelXp: e.levelXp, xpFrac: e.xpFrac, hp: e.hp, gold: e.gold,
    equipment: e.equipment, inventory: e.inventory, buffs: e.buffs,
    /* THE BAG'S CAP (1094-bag-full-ends-hunt.sql: hr_hunt_member_state's `state.bank_cap`, hr_state_of's own column), in kinds: the engine
       lands no new kind past it and ends the hunt bag_full (src/core/member.js THE BAG'S ROOM). A read without it (a database before that
       file, whose hr_apply lets a hunt's loot past the cap) is no cap. Never a client value. */
    bagCap: Number.isSafeInteger(env.state && env.state.bank_cap) && env.state.bank_cap >= 0 ? env.state.bank_cap : null,
    deathsLifetimeBefore: e.deathsLifetimeBefore,
    hearthfindReady: e.hearthfindReady, perks,
    /* THE ACCOUNT BESTIARY's relic multipliers, from this member's OWN hr_state_of
       (account_bestiary.relic_mult: { monster kind: mult }), never from the request */
    relicMults: env.account_bestiary && typeof env.account_bestiary === 'object' && env.account_bestiary.relic_mult
      && typeof env.account_bestiary.relic_mult === 'object' ? env.account_bestiary.relic_mult : null,
    _weaponType: weaponType, _options: options, _bar: m.session.bar,
    /* THE TALENTS (hr_hunt_member_state's `talents`, hr_talents_live_of: 1946-talent-roads.sql; held through a hunt's seeds shown by
       hr_talents_engine_of): what the hero learned on every weapon type, its Hearth, its Favored Enemy and whether auto-spend is on; null while
       the switch is off. The engine grants the build of the weapon in hand at every boundary, auto-spend's points placed from the swing a Level
       arrives (src/core/roads.js buildOn, standingBuild), the ones the commit that credits the Level writes (hr_talent_standing) */
    _roads: tl && tl.weapons && typeof tl.weapons === 'object' && !Array.isArray(tl.weapons) ? tl : null,
    /* THE PARTY LEADER (hr_hunt_instance_read `leads`, 2026-11-01-party-leader-density.sql): its density is the pull. */
    _leads: m.leads === true,
    /* WHO HOLDS THE PACK (Tyler 2026-10-22): the party's hold seat (hr_hunt_instance_read `hold_seat`, the server's
       hunt_parties.hold_seat, set by the leader's hr_party_hold_set); null = the tanks take turns. */
    _hold: Number.isInteger(inst.hold_seat) ? inst.hold_seat : null,
    /* THE PARTY'S ONE RULE (1093-party-rule.sql): All come home, the party leader's line (hr_hunt_instance_read `leave_together`,
       one value a party). A read without it (an older server) is off. */
    _leaveTogether: m.leave_together === true,
    /* ...and its answer for a death or a full bag (1913-party-fall-together.sql); a server without the key sends nobody home for one */
    _fallTogether: m.fall_together === true,
    /* ...and whether it stands up in the hunt it fell from (hero-back.sql): the hunt's own Risk plays again */
    _back: m.back === true,
    /* A LIVE EVENT (2027-03-22-live-events.sql hr_live_xp_windows, through hr_hunt_instance_read `live_xp`): this member's own Level XP
       windows [[fromMs, toMs, pm], ...] over the span, already switched per account, summed and capped by the server; none, null. */
    liveXp: Array.isArray(m.live_xp) && m.live_xp.length ? m.live_xp : null,
    /* A GROUND WEEKEND (1583-ground-weekends.sql hr_live_find_windows, `live_finds`): this member's own Rare find windows, the same shape; none,
       null. The browser is never handed them: it predicts no drop */
    liveFinds: Array.isArray(m.live_finds) && m.live_finds.length ? m.live_finds : null,
    /* A TAVERN ROUND (1629-round-bonus.sql hr_round_windows, `round_bonus`): the party damage this member's account bought, the same shape; none, null. */
    roundBonus: Array.isArray(m.round_bonus) && m.round_bonus.length ? m.round_bonus : null,
    /* A KEYED HALL'S DAILY PRIZE (2027-04-25-boss-daily.sql hr_boss_prize_left, through hr_hunt_instance_read `prize_left`): true when the
       server's own day table holds no row of this hero's for today on the hall's boss. A read without it (an older server, any other
       ground) is no roll: the engine never rolls a prize the database has not said is there to take. */
    prizeLeft: m.prize_left === true,
    /* ...and whether that roll is this hero's first on the boss, ever (hr_boss_prize_first, `prize_first`): the engine makes it a sure one */
    prizeFirst: m.prize_first === true,
    /* THE PIECES IT WEARS (1071-trait-pieces.sql, hr_hunt_instance_read `worn_traits` / `worn_signature`): the Traits of the server's own
       trait_pieces rows the hero wears, [{ id, rank }], and the Signature of the first one it put on; null while each switch is off. heroSetup
       drops an unknown id or rank (trait-rules.js wornTraitsOf, signature-rules.js wornSignatureOf); a read without them wears nothing */
    _wornTraits: Array.isArray(m.worn_traits) && m.worn_traits.length ? m.worn_traits : null,
    _wornSignature: typeof m.worn_signature === 'string' && m.worn_signature ? m.worn_signature : null,
    /* THE IMBUEMENTS IT WEARS (1077-worn-imbues.sql, hr_hunt_instance_read `worn_imbues`): the server's own hero_worn_imbue rows on a worn
       piece, [{ id, band, msLeft }], null while dark. msLeft counts from this session's settled_to (`_readAtMs`): heroSetup makes it the
       instant it runs out (src/core/imbue.js wornImbuesOf), the same on both doors */
    _wornImbues: Array.isArray(m.worn_imbues) && m.worn_imbues.length ? m.worn_imbues : null,
    _readAtMs: nowMs,
    /* WHAT ITS TRAIT ROLL READS (hr_hunt_instance_read `drops`, hr_trait_drops_of): its pity by rarity and its company flame's luck as its
       hunt began (frozen per hunt, 1074-inner-flame-luck.sql); null while trait_drops is off (traitDropsOf hands the engine no roll) */
    _drops: m.drops && typeof m.drops === 'object' ? m.drops : null,
    /* what its Hearth Mold roll reads (`mold`: { pity, room }, 2672-hearth-molds.sql); null while the switch is off */
    _mold: m.mold && typeof m.mold === 'object' ? m.mold : null,
  };
}

const RARITIES = Object.freeze(['rare', 'very_rare']);
const wholeOr0 = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);

/** THE TRAIT ROLL THIS WINDOW HANDS THE ENGINE (src/core/trait-roll.js traitSwing's `drops`), or null: only when the server's read says the
    switch is on (hr_hunt_instance_read instance `trait_drops`, 1071-trait-pieces.sql), each member's pity and luck from its own read. Built
    afresh for every proposal, so a degraded retry rolls from the window's start again. Never a client value: the read is the server's. */
export function traitDropsOf(inst, members) {
  if (!inst || inst.trait_drops !== true) return null;
  const luckPm = {}, pity = {}, seen = {}, accounts = {};
  for (const m of members) {
    const d = m._drops || {};
    /* WHAT THE ACCOUNT FOUND ON THIS GROUND LATELY (2320-rare-rounds.sql hr_rare_seen_of), one object for all its heroes here: a find by one
       is seen by the next. A server without the file sends none, and the roll is as it was */
    if (d.seen && typeof d.seen === 'object') {
      const who = m.key.slice(0, m.key.lastIndexOf(':'));
      seen[m.key] = accounts[who] || (accounts[who] = { n: wholeOr0(d.seen.n), last: Array.isArray(d.seen.last) ? d.seen.last.filter((x) => typeof x === 'string') : [] });
    }
    luckPm[m.key] = wholeOr0(d.luck_pm);
    const p = d.pity && typeof d.pity === 'object' ? d.pity : {};
    pity[m.key] = Object.fromEntries(RARITIES.map((r) => [r, wholeOr0(p[r])]));
  }
  return { luckPm, pity, ...(Object.keys(seen).length ? { seen } : {}), found: [], start: JSON.parse(JSON.stringify(pity)) };
}

/** ONE MEMBER'S `traits` FOR THE COMMIT (hr_trait_pieces_land re-proves every field): the pieces its kills made, in the server's words, and
    its pity after the window; with `sigs` (signatureDropsOf) its Signature pieces after them, in the land's Signature words. None when the
    window found nothing and its pity stood still. With no Trait roll (trait_drops off) a Signature carries no pity: `pity` is {}. */
export function traitsFor(drops, key, sigs = null) {
  const named = sigs ? sigs.found.filter((f) => f.key === key).map((f) => ({
    rarity: 'signature', signature: f.signature, slot: f.slot, base: f.base, ground: f.ground, mon: f.mon,
    step: f.step, depth: f.depth, il: f.iL, at_ms: f.atMs, kill: f.kill })) : [];
  if (!drops) return named.length ? { found: named, pity: {} } : null;
  const found = drops.found.filter((f) => f.key === key).map((f) => ({
    rarity: f.rarity, slot: f.slot, base: f.base, traits: f.traits.map((t) => ({ id: t.id, rank: t.rank })),
    ground: f.ground, step: f.step, depth: f.depth, il: f.iL, at_ms: f.atMs, kill: f.kill }));
  const after = Object.fromEntries(RARITIES.map((r) => [r, wholeOr0((drops.pity[key] || {})[r])]));
  const moved = RARITIES.some((r) => after[r] !== (drops.start[key] || {})[r]);
  return found.length || moved || named.length ? { found: [...found, ...named], pity: after } : null;
}

/** THE HEARTH MOLD ROLL THIS WINDOW HANDS THE ENGINE (src/core/mold-roll.js), or null: only when the server's read says its switch is on
    (hr_hunt_instance_read instance `hearth_molds`, 2672-hearth-molds.sql). Each member's own pity and room are the read's (`mold`), its Luck the
    Trait roll's. A member the read says nothing of rolls nothing. Built afresh for every proposal, as the Trait roll is. */
export function moldDropsOf(inst, members) {
  if (!inst || inst.hearth_molds !== true) return null;
  const luckPm = {}, pity = {}, full = {};
  for (const m of members) {
    const d = m._mold || {};
    luckPm[m.key] = wholeOr0((m._drops || {}).luck_pm);
    pity[m.key] = wholeOr0(d.pity);
    full[m.key] = d.room !== true;
  }
  return { luckPm, pity, full, found: [], start: { ...pity } };
}

/** ONE MEMBER'S `mold` FOR THE COMMIT (hr_mold_land re-proves every field): the molds its kills dropped and its pity after the window; null when
    it found none and its pity stood still. The recipe is the server's to draw. */
export function moldFor(molds, key) {
  if (!molds) return null;
  const found = molds.found.filter((f) => f.key === key).map((f) => ({ ground: f.ground, step: f.step, depth: f.depth, at_ms: f.atMs, kill: f.kill }));
  return found.length || molds.pity[key] !== molds.start[key] ? { found, pity: molds.pity[key] } : null;
}

/** THE SIGNATURE ROLL THIS WINDOW HANDS THE ENGINE (src/core/signature-roll.js signatureSwing's `drops`), or null: only when the server's
    read says the switch is on (hr_hunt_instance_read instance `signature_drops`, the `signatures` switch, 1157-signature-drops.sql). Built
    afresh for every proposal, so a degraded retry rolls from the window's start again. Carries none of the Lab's dials (`hours`). */
export function signatureDropsOf(inst) {
  if (!inst || inst.signature_drops !== true) return null;
  return { found: [] };
}

/** THE INNER FLAME'S NOTE THIS WINDOW HANDS THE ENGINE (src/core/hunt-rewards.js giveDrop pushes onto it), or null: only when the server's
    read says the fire is lit (hr_hunt_instance_read instance `flame`, 1074-inner-flame-luck.sql: the server's own Remains items, its
    hr_flame_fuel, so what counts as fuel is the catalogue's alone). Built afresh for every proposal, so a degraded retry notes from the
    window's start again. { fuel: Set, list: [{ at, seq, key, item, qty }], seq } */
export function flameDropsOf(inst) {
  if (!inst || !Array.isArray(inst.flame)) return null;
  return { fuel: new Set(inst.flame.filter((i) => typeof i === 'string')), list: [], seq: 0 };
}

/** ONE MEMBER'S `flame` CLAIM FOR THE COMMIT (hr_flame_settle re-proves it and walks the fire from it): every Remains it picked up this
    window, [[at_ms, seq, item, qty], ...] in the engine's order; [] when none (the server still walks the fire down). */
export function flameFor(fd, key) {
  return fd.list.filter((d) => d.key === key).map((d) => [d.at, d.seq, d.item, d.qty]);
}

/** The derived intent label of one member's share of an instance window: the
    instance, the world swing the window starts at, the member's session and
    the swing it starts at (with the version and the secret salt, intentIdFor). */
export function huntWatermarkLabel(inst, m) {
  return 'hunt:' + String(inst.id) + ':' + String(inst.world_swing ?? 0) + ':' + String(m.sessionId)
    + ':' + String(m.huntSession.swingIndex);
}

/* (3) THE COMMIT: one statement, hr_hunt_apply_instance. An HR000 that escaped
       its own handler is still a named refusal; anything else is a defect and
       propagates. */
export async function commitHuntSettle(exec, c) {
  try {
    const args = [c.instanceId, c.worldSwingFrom, JSON.stringify(c.settle),
      JSON.stringify(c.members), c.project ? c.project.user : null, c.project ? c.project.slot : null];
    /* `c.watch` ({ user, slot }): a viewed ask's commit, which marks what it answers with (HUNT_APPLY_WATCHED_SQL) */
    const [r] = await (c.watch ? orPlain(exec, HUNT_APPLY_WATCHED_SQL, HUNT_APPLY_SQL, [...args, c.watch.user, c.watch.slot], args)
      : exec(c.tick && !c.project ? HUNT_APPLY_TICK_SQL : HUNT_APPLY_SQL, args));
    return r && r.res;
  } catch (e) {
    if (String((e && e.code) ?? '') !== 'HR000') throw e;
    return { ok: false, error: String((e && e.message) || 'hunt_settle_refused'), stage: 'raise' };
  }
}

/** A DISPLAY FAULT A LANDED SETTLE SURVIVED (accrue-hunt.js displayOnly): one function_logs line a window, counted by
    tools/hunt-health.local.mjs. No player id. */
export const SETTLE_FAULT_TAG = '[hr-accrue] settle_fault';
export function noteFaults(inst, faults, log = console.warn) {
  const parts = {};
  for (const f of faults) parts[f.part] = (parts[f.part] || 0) + 1;
  log(SETTLE_FAULT_TAG + ' ' + JSON.stringify({ instance: String(inst.id), hunt: String(inst.hunt || ''), parts, why: faults[0].why }));
}

/* ── THE TICK'S SELECTORS ────────────────────────────────────────────────────
   `hunts` in the driver's body: (user_id, slot, session_id) and NOTHING else is
   read — the instance, its members and their characters are re-read in this
   request. A malformed row is dropped, not refused. Null-prototype, field by
   field (parseTickBody's discipline). */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_HUNTS = 500;
export function parseHunts(raw) {
  const out = [];
  if (!Array.isArray(raw)) return out;
  const seen = new Set();
  for (const row of raw) {
    if (out.length >= MAX_HUNTS) break;
    if (!row || typeof row !== 'object') continue;
    const userId = typeof row.user_id === 'string' && UUID_RE.test(row.user_id) ? row.user_id.toLowerCase() : null;
    const slot = Number.isInteger(row.slot) && row.slot >= 0 && row.slot < 100 ? row.slot : null;
    const session = typeof row.session_id === 'string' && UUID_RE.test(row.session_id) ? row.session_id.toLowerCase() : null;
    if (userId === null || slot === null || session === null) continue;
    const key = userId + ':' + slot;
    if (seen.has(key)) continue;
    seen.add(key);
    const sel = Object.create(null);
    sel.userId = userId;
    sel.slot = slot;
    sel.session = session;
    out.push(sel);
  }
  return out;
}

/* ── THE PLAYER DOOR (index.ts) ──────────────────────────────────────────────
   `hunt_settle`. The body is `{status, body}`; the envelope on a success is the
   caller's post-settle hr_state_of plus `session` (hr_hunt_view) and the
   window's timeline (./hunt-track.js huntTimeline: hunt_track, hunt_events, hunt_server_now_ms). */
export async function runHuntVerb(o) {
  const v = await settleHunt({
    exec: o.exec, user: o.user, slot: o.slot, mode: 'settle', bucket: o.bucket, project: true, live: true,
  });
  return { status: v.status, body: { ...v.body, verb: o.verb } };
}
