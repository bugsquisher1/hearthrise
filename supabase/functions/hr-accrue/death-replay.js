// ============================================================================
// supabase/functions/hr-accrue/death-replay.js — A DEATH'S LAST HALF MINUTE IS KEPT (2700-death-replay.sql; src/core/hunt/death-clip.js)
//
// Called once a save has landed (hunt-settle.js), and where a watched hunt's look-ahead stored a save that holds a death: that save lands later
// with no engine run, and the database shows no replay before its death is on record. Its own statement, never the save's: a replay that fails, or a
// database without the file (42883), costs the replay and nothing else. ~5 KB a party's death. A window with no death returns at once.
// ============================================================================
import { clipsOf } from '../../../src/core/hunt/death-clip.js';
import { dbCodeOf } from './edge-faults.js';

export const DEATH_REPLAY_SQL = 'select public.hr_death_replay_put($1::uuid, $2::text::jsonb) as n';

export async function pack(data) {
  const zip = new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(zip).arrayBuffer());
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/** Keeps every death of a settled window (`out`). Never throws. A climb (the Tower, a Catacomb) ends knocked out, never in a death: none is kept. */
export async function keepDeaths(exec, plan, out) {
  if (Number.isInteger(plan.inst.tower_floor)) return;
  try {
    const clips = clipsOf(out, plan.members);
    if (!clips.length) return;
    const rows = await Promise.all(clips.map(async (c) => ({ from: c.from, to: c.to, at: c.at, clip: await pack(c.data) })));
    await exec(DEATH_REPLAY_SQL, [plan.inst.id, JSON.stringify(rows)]);
  } catch (e) {
    const code = String(dbCodeOf(e) || 'error');
    if (code !== '42883') console.warn('[hr-accrue] death_replay ' + code);
  }
}
