// Security review part C, probe 04: hr_hunt_apply_member reads hr_danger_bound AFTER hr_apply credited the window's level_xp, so the
// Level XP ceiling a kill (hr_danger_level_xp_max at the hero's Level and the two under it) is read at the POST-credit Level.
// This computes, for a scale ground's kill bound, the largest credit that passes that way against the one read at the pre-credit Level.
import { bootReplay, closeReplays } from '../../../../tests/schema-replay.mjs';
const { db } = await bootReplay({});
const one = async (s, p) => { const r = (await db.query(s, p)).rows; return r[0] ? Object.values(r[0])[0] : undefined; };
const h = Number(await one(`select public.hr_hunt_limit('value_headroom')`));
const grounds = (await db.query(`select g.hunt_id, hg.spawns, hg.pockets, hg.respawn_ms, d.pull_max, d.respawn_ms d_respawn
  from public.hr_danger_grounds g join public.hr_hunt_grounds hg on hg.hunt_id = g.hunt_id
  cross join lateral (select r.pull_max, r.respawn_ms from public.hr_danger_rules r where r.id) d order by 1`)).rows;
console.log('headroom', h, 'scale grounds', grounds.map((g) => g.hunt_id).join(','));
const dmax = Number(await one(`select public.hr_hunt_limit('density_max')`));
const lxm = async (L) => Number(await one(`select public.hr_danger_level_xp_max($1)`, [L]));
const xpFor = async (L) => Number(await one(`select public.hr_char_xp_for_level($1)`, [L]));
const lvOf = async (x) => Number(await one(`select public.hr_char_level($1::bigint)`, [x]));
const ceilAt = async (L) => Math.max(await lxm(L), await lxm(Math.max(1, L - 1)), await lxm(Math.max(1, L - 2)));
for (const g of grounds.slice(0, 3)) {
  const pass = Number(g.spawns) + Number(g.pockets) * Math.max(dmax, Number(g.pull_max));
  const respawn = Math.min(Number(g.respawn_ms), Number(g.d_respawn));
  const k = pass * (Math.floor(90000 / respawn) + 2);
  for (const L0 of [5, 20, 60, 150]) {
    const x0 = await xpFor(L0);
    const honest = k * (await ceilAt(L0)) * h;            // the ceiling read before the credit (the hero's own Level)
    // the largest X that passes when the ceiling is read at level(x0 + X): walk X upward by doubling, then bisect on the predicate
    const passes = async (X) => X <= k * (await ceilAt(await lvOf(x0 + X))) * h;
    let lo = Math.floor(honest), hi = lo;
    while (await passes(hi * 2) && hi < 1e15) hi *= 2;
    hi *= 2;
    // the predicate is not monotone in general; scan the doubling ladder for the largest passing X
    let best = lo;
    for (let X = lo; X <= hi; X = Math.ceil(X * 1.05) + 1) if (await passes(X)) best = X;
    const L1 = await lvOf(x0 + best);
    console.log(`${g.hunt_id} k=${k} L0=${L0}: ceiling before credit ${honest} XP (to L${await lvOf(x0 + honest)}); after-credit read admits ${best} XP (to L${L1}), x${(best / honest).toFixed(2)}`);
  }
}
await db.close?.(); await closeReplays?.();
