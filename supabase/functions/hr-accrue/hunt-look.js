// ════════════════════════════════════════════════════════════════════════
// supabase/functions/hr-accrue/hunt-look.js — A WATCHED HUNT IS SIMULATED ONCE BETWEEN SAVES (1618-hunt-look-ahead.sql)
//
// A viewed hunt asks for a check every 16 s and saves every 90 s (hunt-settle.js HUNT_FLUSH_MS). Each check used to replay the hunt from
// the last save. The engine is deterministic from that save, so the first check after it runs the engine ONCE, to the next save: 90 s on,
// or the first thing that must save at once (flushDue: a death, a Level, an end, a rare drop, a boss killed). What that run found is kept in the database:
//   light     the check of every swing nothing due has touched: its clock and its world's hash, the peers' keys, the combat seeds
//   proposal  the save for the end of the span, exactly what commitHuntSettle would send
//   answer    the timeline that save's answer shows
// The next checks read `light` and run no engine; the save hands `proposal` to hr_hunt_apply_instance once the database has proved every
// input the engine was given is unchanged (hr_hunt_look). Anything else (a setting changed, a leave pending, a hero's version moved, a
// missing row) answers the whole read and the hunt settles as it always did.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_TUNING } from '../../../src/data/hunt-tuning.js';
import { COMBAT_BALANCE } from '../../../src/core/combat.js';
import { worldKey } from '../../../src/core/hunt-track.js';
import { seederFor } from './hunt-seed.js';

/** The ask, one statement: `$4` is the instant asked about (a bench's; null, the server's own now). */
export const HUNT_LOOK_SQL = 'select public.hr_hunt_look($1::uuid, $2::int, $3::text, $4::bigint) as look';
export const HUNT_LOOK_PUT_SQL = `
  select public.hr_hunt_look_put($1::uuid, $2::bigint, $3::text, $4::text, $5::bigint, $6::text::jsonb, $7::text::jsonb, $8::text) as ok`;

/** Is this ask one a look-ahead may answer: the viewed poll of a running prediction, on an edge that has it switched on? */
export const looks = (o, mode) => o.look === true && mode === 'settle' && o.live === true && o.confirm === true && o.watch !== false && o.project === true;

/** Asks the database. Null when it predates 1618 (42883): the caller settles as before. */
export async function askLook(o) {
  try {
    const [r] = await o.exec(HUNT_LOOK_SQL, [o.user, o.slot, o.bucket || null, Number.isFinite(Number(o.atMs)) && o.atMs != null ? Math.floor(Number(o.atMs)) : null]);
    return (r && r.look) || null;
  } catch (e) {
    if (String((e && e.code) ?? '') !== '42883') throw e;
    return null;
  }
}

/** The hook the engine calls after every swing (combat-sim.js ctx.onSwing, through accrue-hunt.js watching), and what it noted. It ends the run at the first swing that is
    past `nowMs` once something due was seen, so a save never leaves the instant asked about behind (`savesNow`: hunt-settle.js). */
export function lookNotes(savesNow, nowMs) {
  const steps = [];
  let seen = 0; let due = false;
  return {
    steps,
    onSwing({ world, atMs, events, ending, gained }) {
      const kindOf = (id) => (world.units.find((u) => u.id === id) || {}).kind;
      for (; !due && seen < events.length; seen++) due = savesNow(events[seen], kindOf);
      due = due || ending || gained;
      if (!due) steps.push([atMs, worldKey(world), world.swing]);
      return due && atMs >= nowMs;
    },
    due: () => due,
  };
}

/** The checks to keep: the noted steps with every combat seed they hand out and the save's own check (`end`, huntCheckOf's). Null when they
    are not one a swing (nothing to look up by the clock). */
export function lightOf(inst, steps, end, peers) {
  if (!steps.length || steps.some(([at, , swing], i) => at !== steps[0][0] + i * COMBAT_BALANCE.tickMs || swing !== steps[0][2] + i)) return null;
  const [at, , swing] = steps[0];
  const seed = seederFor(String(inst.secret || ''), String(inst.id));
  const seeds = Array.from({ length: steps.length + HUNT_TUNING.liveSeeds }, (_, i) => seed('s', swing + i));
  return { v: 1, at, swing, hashes: steps.map((s) => s[1]), seeds, peers, end };
}

/** The check a poll at `nowMs` gets, in huntCheckOf's shape: the first swing boundary at or past it, where a run to `nowMs` would end. */
export function checkFrom(light, nowMs) {
  const i = Math.max(0, Math.ceil((nowMs - light.at) / COMBAT_BALANCE.tickMs));
  if (!(i < light.hashes.length)) return null;
  return { world_swing: light.swing + i, settled_to_ms: light.at + i * COMBAT_BALANCE.tickMs, world_hash: light.hashes[i],
    seeds: { domain: 's', from: light.swing + i, list: light.seeds.slice(i, i + HUNT_TUNING.liveSeeds) }, peers: light.peers };
}
