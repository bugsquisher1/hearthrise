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

/** STORE_ONCE: a party's read with the store's price list on its first member alone. Every member's session carries the whole list at its own
    price step (hr_hunt_member_read `basics`), 5.8 KB each and the same for all four nearly always: 17 of the 49 KB a save read (2026-12-23). A
    member at another step keeps its own. `x` is the SQL that names the read. withStore puts it back. */
export const storeOnce = (x) => `case when jsonb_typeof(${x}->'members') = 'array' and jsonb_array_length(${x}->'members') > 1 then jsonb_set(${x}, '{members}',
           (select jsonb_agg(case when m.n > 1 and m.v#>'{session,basics}' = ${x}#>'{members,0,session,basics}' then m.v #- '{session,basics}' else m.v end order by m.n)
              from jsonb_array_elements(${x}->'members') with ordinality m(v, n))) else ${x} end`;
/** The read's members, each with its list again: one whose list was left out has the first member's. */
export function withStore(members) {
  const first = members && members[0] && members[0].session ? members[0].session.basics : undefined;
  if (first !== undefined) for (const m of members) if (m.session && m.session.basics === undefined) m.session.basics = first;
}

/** The ask, one statement: `$4` is the instant asked about (a bench's; null, the server's own now). */
export const HUNT_LOOK_SQL = `
  select case when l.look->>'look' = 'read' then jsonb_set(l.look, '{inst}', ${storeOnce("(l.look->'inst')")}) else l.look end as look
    from (select public.hr_hunt_look($1::uuid, $2::int, $3::text, $4::bigint) as look offset 0) l`;
export const HUNT_LOOK_PUT_SQL = `
  select public.hr_hunt_look_put($1::uuid, $2::bigint, $3::text, $4::text, $5::bigint, $6::text::jsonb, $7::text::jsonb, $8::text) as ok`;

/** Is this ask one a look-ahead may answer: the viewed poll of a running prediction, on an edge that has it switched on? Or a save round's, which
    runs it for that poll (1815-look-rounds.sql). */
export const looks = (o, mode) => (mode === 'tick' ? o.prepare === true
  : o.look === true && o.live === true && o.confirm === true && o.watch !== false && o.project === true);
/* the bucket that names a round's ask to hr_hunt_look: no rate counter, no watched mark, never a check or a save */
const TICK_ASK = '~tick';

/** Asks the database. Null when it predates 1618 (42883): the caller settles as before. */
export async function askLook(o) {
  try {
    const [r] = await o.exec(HUNT_LOOK_SQL, [o.user, o.slot, o.prepare === true ? TICK_ASK : o.bucket || null, Number.isFinite(Number(o.atMs)) && o.atMs != null ? Math.floor(Number(o.atMs)) : null]);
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
