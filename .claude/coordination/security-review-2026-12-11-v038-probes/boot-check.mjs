// boot-check: replay the chain in this tree once and report what landed (the reviewer's harness check, not a probe)
import { bootReplay, closeReplays } from '../../../tests/schema-replay.mjs';
const t0 = Date.now();
const b = await bootReplay();
console.log('booted', b.applied?.length ?? '?', 'files; failures', JSON.stringify(b.failures || []).slice(0, 400), 'cache', JSON.stringify(b.cache), 'ms', Date.now() - t0);
const r = await b.db.query('select count(*) n from public.hr_piece_fixed');
console.log('hr_piece_fixed rows', r.rows[0].n);
const r2 = await b.db.query(`select to_regclass('public.hr_role_weights') is not null as rw,
  (select count(*) from public.hr_training_grounds where xp_per_hour = 4500) as def,
  (select name from public.hr_items where item_id = 'crown_shard') as shard,
  position('FULL-BAG-STAYS-HOME' in (select prosrc from pg_proc where oid = 'public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)'::regprocedure)) > 0 as fullbag`);
console.log(JSON.stringify(r2.rows[0]));
await closeReplays();
