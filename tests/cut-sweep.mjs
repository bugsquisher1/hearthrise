#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/cut-sweep.mjs — A CUT ITEM'S GOOD WAITING TO BE DELIVERED NEVER REACHES A PLAYER, AND EVERY PLACE ONE CAN REST IS CLASSIFIED
//   (lane/cut-sweep-pending, backend-architect, 2026-12-09; tools/lib/cut-places.mjs; tools/gen-catalogues.mjs pendingGoodsBlock;
//   supabase/migrations/1196-cut-sweep-pending-items-catalogue.generated.sql; docs/design/redesign/13-security-list.md S-92)
//
//   node tests/cut-sweep.mjs            the guard (the replayed chain end)
//   node tests/cut-sweep.mjs --mutate   every planted defect must turn its named arm red
//
// mutant-anchors: tools/gen-catalogues.mjs tools/lib/cut-places.mjs
// mutant-writes-tree: no — every mutant is planted in memory (the generated block's text, a copy of the registry) and runs in a rolled-back transaction
//
// ci-step: economy-selftests-2 | Cut sweep - a cut item's pending good (a carry, a piece, a key, a tally material, a job, a Trait piece) is cleared, journalled, and never delivered
// ci-run: node tests/cut-sweep.mjs
// ci-run: node tools/mutant-gate.mjs node tests/cut-sweep.mjs --mutate
//
// THE GAP (the 12-06 follow-up, 13-security-list.md S-83 OPEN). 1085's held-goods block clears seven places; a good of a cut item also
// waits where it does not look, and each of those places delivers it later with no catalogue read. The blocks run here are the text of
// the LAST chain file that carries them (what the chain end ran), on a probe hero, with `cut_probe_gone` planted as the cut item.
//   CS-PLACES   every text/jsonb/array column whose name reads as an item, monster or task, in every table holding a player's rows, is in
//               tools/lib/cut-places.mjs once (held, pending, refused or exempt with a reason); no entry names a column the chain end lacks;
//               a refused column's foreign key stands and refuses (no action); the file's pending block has a step and a predicate for
//               every pending place, and its held block's seven places are HELD
//   CS-QUIET    a chain end with no cut item: the pending block writes no row and moves no version
//   CS-JOB-FACE / CS-JOB-INPUT  an open Cook Shrimp job, three quarters run, whose goods (or input) are the cut item: the block stops it
//               through its own settle (end 'stop', ONE trade_jobs row naming the cut id), the held block removes every unit of the cut
//               item that settle credited (Storage and the company's stock, journalled, units equal to what it made or handed back), and a
//               later settle of the hero's work delivers none
//   CS-CARRY    a carry on its way into an open hunt (hunt_bag_pending): the cut line goes, ONE row (the session in meta, never
//               session_id), a kept line stays, carry_at is the kept line's, the session's version moved; the hunt settled past both
//               (the browser closed: the landing trigger) lands only the kept line, and its end brings home no cut item
//   CS-EQUIP    a piece on its way (hunt_equip_pending): the cut piece goes, ONE row, a take-off stays and is the carry_at; the hunt's own
//               view (hr_hunt_equip_view, the hunt viewed) shows no cut piece; settled past it and ended, the worn set and the bag hold none
//   CS-RING     the key ring's cut key goes, ONE row of its units; a kept key stays
//   CS-TALLY    a done tally task whose frozen material is the cut item: the task stays (count, target, gold), the material is cleared,
//               ONE row of its units; the terms trigger is enabled after and still refuses a writer; the claim pays the task's gold and
//               its pick as the catalogue reads it, never the cut item, and no sealed cache that was cut since the take (1555)
//   CS-PIECE    a Trait piece of a cut base goes, free or worn (the worn one's base leaves the worn set in the held block): ONE row each
//   CS-MOLD     a Hearth Mold with parts in it (a piece row whose base is no item) stays through a whole items list, its parts too
//   CS-RETRY    each of the above: a second run of the block finds nothing and writes nothing
//   CS-STRANDED the post-replace verify refuses a cut item left in each pending place, naming it
//   CS-FK       A MONSTER: a held tally task's catalogue row (its monster) cannot be removed while a hero holds it (23503); one no hero
//               holds can. That is the refusal tools/lib/cut-places.mjs REFUSED records
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 harness.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// A column whose name does not read as an item, monster or task (ID_COLUMN) is not seen: the registry's limit, stated there. TRUE
// CONCURRENCY (PGlite is one backend): the job's stop runs under the hero's lock (hr_hunt_lock) as every settle does; the other places
// delete under their row locks, as 1085's block does. A real content cut: the plant is a row naming an id the catalogue does not land,
// which is exactly what a cut leaves behind.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isMain } from './_is-main.mjs';
import { caseMiss, caseVerdict, cleanControl } from './_mutant-verdict.mjs';
import { bootReplay, chainFiles } from './schema-replay.mjs';
import * as REG from '../tools/lib/cut-places.mjs';

const CUT = 'cut_probe_gone';
const U = '000000c0-0000-4000-a000-0000c0193001';
const PENDING_HEAD = "-- ── THE CUT'S PENDING GOODS LEAVE TOO";
const HELD_HEAD = "-- ── THE CUT'S HELD GOODS LEAVE";
const VERIFY_HEAD = '-- ── NOTHING PENDING STRANDED, VERIFIED';
const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 260);
const harness = (m) => Object.assign(new Error(m), { harness: true });

/* THE BLOCKS THE CHAIN END RAN: the last chain file carrying the pending block, each block from its header to its `end $$;` */
async function blocksOf() {
  const files = (await chainFiles()).filter(([, p]) => readFileSync(p, 'utf8').includes(PENDING_HEAD));
  if (!files.length) throw harness('no chain file carries "' + PENDING_HEAD + '"');
  const [name, path] = files[files.length - 1];
  const text = readFileSync(path, 'utf8').replace(/\r/g, '');
  const cut = (head) => {
    const s = text.indexOf(head), a = text.indexOf('do $$', s), z = text.indexOf('end $$;', a);
    if (s < 0 || a < 0 || z < 0) throw harness('no "' + head + '" block in ' + name);
    return text.slice(a, z + 'end $$;'.length);
  };
  const order = text.indexOf(PENDING_HEAD) < text.indexOf(HELD_HEAD) ? ['pending', 'held'] : ['held', 'pending'];
  /* the files after it that add item rows (a ground pack, tools/pack.mjs), for chainEndVerify */
  const all = await chainFiles();
  const later = all.slice(all.findIndex(([n]) => n === name) + 1).map(([, p]) => readFileSync(p, 'utf8')).filter((t) => /insert into public\.hr_items\b/.test(t));
  return { file: name, pending: cut(PENDING_HEAD), held: cut(HELD_HEAD), verify: cut(VERIFY_HEAD), order, later };
}

/* THE VERIFY AT THE CHAIN END. The block pins the exact item list ITS file landed, and a ground pack after that file adds items, so at the
   chain end its digest is re-pinned to the list there. Only ADDED items are allowed, each named by a later file that inserts item rows: a
   kept item gone, or an item no file adds, is refused here. Every predicate stays the block's own text. */
async function chainEndVerify(db, B) {
  const list = /c_keep[^;]*?:=\s*([\s\S]*?);/.exec(B.pending);
  const kept = new Set(list ? [...list[1].matchAll(/[a-z0-9_]+/g)].map((m) => m[0]) : []);
  const now = (await db.query('select item_id from public.hr_items order by item_id collate "C"')).rows.map((r) => r.item_id);
  const digest = (a) => createHash('md5').update([...a].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)).join(',')).digest('hex');
  const pin = /expected digest ([0-9a-f]{32})/.exec(B.verify);
  if (!pin) throw harness('the verify names no digest');
  const before = now.filter((id) => kept.has(id)), added = now.filter((id) => !kept.has(id));
  if (digest(before) !== pin[1]) throw harness('the chain end lost an item ' + B.file + ' kept, or its kept list was not read (' + before.length + ' ids)');
  const loose = added.filter((id) => !B.later.some((t) => t.includes("'" + id + "'")));
  if (loose.length) throw harness('items at the chain end that no later file adds: ' + js(loose));
  return { ...B, verify: B.verify.split(pin[1]).join(digest(now)) };
}

/* ── the probe hero and its helpers, inside the arm's transaction ── */
function kit(db) {
  const q = async (sql, a = []) => (await db.query(sql, a)).rows;
  const one = async (sql, a = []) => { const r = await q(sql, a); return r.length ? Object.values(r[0])[0] : null; };
  const as = async (sql, a = []) => {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [U]);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [U]);
    try { return await one(sql, a); } finally { await db.query("select set_config('request.jwt.claim.sub', '', true)"); }
  };
  /* a block's text, in a savepoint: null, or the refusal's first line */
  const run = async (sql) => {
    await db.query('savepoint blk');
    try { await db.exec(sql); await db.query('release savepoint blk'); return null; }
    catch (e) { await db.query('rollback to savepoint blk'); return String(e.message).split('\n')[0].slice(0, 240); }
  };
  /* the file's two sweeps in the file's order (a mutant may swap them) */
  const sweep = async (B) => { for (const k of B.order) { const r = await run(B[k]); if (r) return k + ' block refused: ' + r; } return null; };
  const led = (source) => q(`select item_id i, qty::bigint n, slot, session_id::text sid, meta from public.player_ledger
                             where user_id = $1 and kind = 'admin' and intent = 'bench_cut_removed' and meta->>'source' = $2 order by id`, [U, source]);
  const ledAll = () => one("select count(*)::int from public.player_ledger where kind = 'admin' and intent = 'bench_cut_removed'");
  const version = () => one('select version::text from public.player_state where user_id = $1 and slot = 0', [U]);
  /* every place a player holds a good, for the cut id */
  const holds = () => q(`select 'bag' w, qty::bigint n from public.player_inventory where user_id = $1 and item_id = $2
                    union all select 'storage', qty from public.account_bank where user_id = $1 and item_id = $2
                    union all select 'stock', qty from public.company_stock where user_id = $1 and item_id = $2
                    union all select 'worn', 1 from public.player_equipment where user_id = $1 and item_id = $2
                    union all select 'hunt_bag', qty_left from public.hunt_bag where user_id = $1 and item_id = $2
                    union all select 'ring', qty from public.player_key_ring where user_id = $1 and item_id = $2`, [U, CUT]);
  const enter = async () => {
    const e = await as("select public.hr_hunt_enter(0, 'mill_cellar', '[]'::jsonb, 0, null, gen_random_uuid())");
    if (!e || e.ok !== true) throw harness('hr_hunt_enter refused the probe hero: ' + js(e));
    const s = await q('select id::text id, version::text v from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [U]);
    if (s.length !== 1) throw harness('no one open session after the enter: ' + js(s));
    return s[0];
  };
  const close = (sid) => one("select public.hr_hunt_close($1::uuid, 'left', now(), true)", [sid]);
  return { q, one, as, run, sweep, led, ledAll, version, holds, enter, close };
}

const ARMS = {
  async 'CS-PLACES'(db, B, k, reg) {
    const p = [];
    const keys = [...reg.HELD.map((t) => t + '.item_id'), ...reg.PENDING.flatMap((x) => x.cols.map((c) => x.table + '.' + c)),
      ...Object.keys(reg.REFUSED), ...Object.keys(reg.EXEMPT)];
    const twice = keys.filter((x, i) => keys.indexOf(x) !== i);
    if (twice.length) p.push('classified twice: ' + js(twice));
    const known = new Set(keys);
    const cols = await k.q(`select c.table_name t, c.column_name c, c.data_type d from information_schema.columns c
        join information_schema.tables b on b.table_schema = c.table_schema and b.table_name = c.table_name and b.table_type = 'BASE TABLE'
       where c.table_schema = 'public' and c.data_type in ('text', 'jsonb', 'ARRAY')
         and exists (select 1 from information_schema.columns o where o.table_schema = 'public' and o.table_name = c.table_name and o.column_name = any ($1))
       order by 1, 2`, [reg.OWNER_COLUMNS]);
    const all = await k.q("select table_name || '.' || column_name k from information_schema.columns where table_schema = 'public'");
    const exists = new Set(all.map((r) => r.k));
    const seen = cols.filter((r) => reg.ID_COLUMN.test(r.c)).map((r) => r.t + '.' + r.c);
    const loose = seen.filter((x) => !known.has(x));
    if (loose.length) p.push('a player column that can name an item, monster or task is in no list of tools/lib/cut-places.mjs: ' + js(loose));
    const stale = keys.filter((x) => !exists.has(x));
    if (stale.length) p.push('tools/lib/cut-places.mjs names a column the chain end lacks: ' + js(stale));
    for (const [col, ref] of Object.entries(reg.REFUSED)) {
      const [t, c] = col.split('.');
      const fk = await k.q(`select f.confdeltype d from pg_constraint f join pg_attribute a on a.attrelid = f.conrelid and a.attnum = any (f.conkey)
                             where f.contype = 'f' and f.conrelid = ('public.' || $1)::regclass and a.attname = $2 and f.confrelid = ('public.' || $3)::regclass`, [t, c, ref.references]);
      if (!fk.length || !fk.every((r) => r.d === 'a' || r.d === 'r')) p.push(col + ': no foreign key to ' + ref.references + ' that refuses a removal (' + js(fk) + ')');
    }
    for (const x of reg.PENDING) {
      if (!B.pending.includes(`  -- (${x.step}) ${x.table}: `) || !B.pending.includes(`'source', '${x.table}'`)) p.push(B.file + ': the pending block has no step (' + x.step + ') for ' + x.table);
      const lit = `'${x.table}', '${x.pred.replace(/'/g, "''")}'`;
      if (!B.pending.includes(lit) || !B.verify.includes(lit)) p.push(B.file + ': the census or the verify does not read ' + x.table + ' by its registry predicate');
    }
    if (!B.held.includes(`c_tabs constant text[] := array[${reg.HELD.map((t) => `'${t}'`).join(', ')}];`)) p.push(B.file + ': the held block\'s places are not HELD');
    if (B.order[0] !== 'pending') p.push(B.file + ': the pending block runs after the held block (a stopped job\'s goods would be left in Storage)');
    return p;
  },

  async 'CS-QUIET'(db, B, k) {
    const v0 = await k.version(), n0 = await k.ledAll();
    const r = await k.run(B.pending);
    if (r) return ['the pending block refused a chain end with no cut item: ' + r];
    const p = [];
    if (await k.ledAll() !== n0) p.push('the pending block journalled ' + ((await k.ledAll()) - n0) + ' row(s) with nothing cut');
    if (await k.version() !== v0) p.push('the pending block moved the hero\'s version with nothing cut');
    return p;
  },

  'CS-JOB-FACE': (db, B, k) => jobArm(db, B, k, 'face'),
  'CS-JOB-INPUT': (db, B, k) => jobArm(db, B, k, 'input'),

  async 'CS-CARRY'(db, B, k) {
    const p = [];
    const s = await k.enter();
    const food = await k.one("select item_id from public.hr_items where heals > 0 order by item_id limit 1");
    await k.q(`insert into public.hunt_bag_pending (session_id, user_id, slot, item_id, qty, lands_at, intent_id)
               values ($1, $2, 0, $3, 3, now() + interval '10 minutes', gen_random_uuid()), ($1, $2, 0, $4, 2, now() + interval '20 minutes', gen_random_uuid())`, [s.id, U, CUT, food]);
    await k.q("update public.hunt_sessions set carry_at = now() + interval '10 minutes' where id = $1", [s.id]);
    const sv0 = await k.one('select version::text from public.hunt_sessions where id = $1', [s.id]);
    const r = await k.sweep(B);
    if (r) return [r];
    const left = await k.q('select item_id i, qty::int n from public.hunt_bag_pending where session_id = $1 order by item_id', [s.id]);
    if (js(left) !== js([{ i: food, n: 2 }])) p.push('on its way after the sweep: ' + js(left) + ', want only the kept ' + food);
    const rows = await k.led('hunt_bag_pending');
    if (rows.length !== 1 || rows[0].i !== CUT || Number(rows[0].n) !== -3 || rows[0].sid !== null || rows[0].meta.session !== s.id) {
      p.push('journalled ' + js(rows) + ', want ONE row of -3 ' + CUT + ' with the session in meta and none in session_id'); }
    const st = await k.q("select (carry_at = now() + interval '20 minutes') ok, version::text v from public.hunt_sessions where id = $1", [s.id]);
    if (!st[0].ok) p.push('carry_at is not the kept line\'s lands_at after the sweep');
    if (st[0].v === sv0) p.push('the session\'s version did not move (a settle proposed before the cut is not stale)');
    /* THE HUNT VIEWED: the envelope the page renders names no cut item */
    if (JSON.stringify(await k.one('select public.hr_state_of($1, 0)', [U])).includes(CUT)) p.push('the envelope still names the cut item');
    if ((await k.run(B.pending)) || (await k.led('hunt_bag_pending')).length !== 1) p.push('a retry refused or journalled again');
    /* THE BROWSER CLOSED: the hunt settles past both lines (the landing trigger), then ends; no cut item reaches the hunt bag or home */
    await k.q("update public.hunt_sessions set settled_to = now() + interval '30 minutes' where id = $1", [s.id]);
    const bag = await k.q('select item_id i from public.hunt_bag where session_id = $1 and item_id in ($2, $3) order by 1', [s.id, CUT, food]);
    if (js(bag.map((x) => x.i)) !== js([food])) p.push('the landing put ' + js(bag) + ' in the hunt bag, want only ' + food);
    await k.close(s.id);
    const h = await k.holds();
    if (h.length) p.push('after the hunt\'s end the hero holds the cut item: ' + js(h));
    return p;
  },

  async 'CS-EQUIP'(db, B, k) {
    const p = [];
    const s = await k.enter();
    await k.q(`insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, lands_at, intent_id)
               values ($1, $2, 0, 'helmet', $3, now() + interval '10 minutes', gen_random_uuid()),
                      ($1, $2, 0, 'gloves', null, now() + interval '15 minutes', gen_random_uuid())`, [s.id, U, CUT]);
    await k.q("update public.hunt_sessions set carry_at = now() + interval '10 minutes' where id = $1", [s.id]);
    const r = await k.sweep(B);
    if (r) return [r];
    const left = await k.q('select equip_slot e, item_id i from public.hunt_equip_pending where session_id = $1 order by 1', [s.id]);
    if (js(left) !== js([{ e: 'gloves', i: null }])) p.push('on its way after the sweep: ' + js(left) + ', want only the take-off');
    const rows = await k.led('hunt_equip_pending');
    if (rows.length !== 1 || rows[0].i !== CUT || Number(rows[0].n) !== -1 || rows[0].sid !== null || rows[0].meta.equip_slot !== 'helmet') {
      p.push('journalled ' + js(rows) + ', want ONE row of -1 ' + CUT + ' (helmet, the session in meta)'); }
    if (!(await k.one("select carry_at = now() + interval '15 minutes' from public.hunt_sessions where id = $1", [s.id]))) p.push('carry_at is not the take-off\'s');
    /* THE HUNT VIEWED: the envelope the page renders (its hunt_equip section, hr_hunt_equip_view) */
    const env = await k.one('select public.hr_state_of($1, 0)', [U]);
    if (!env || !JSON.stringify(env).includes('"gloves"')) p.push('CONTROL: the envelope shows no take-off on its way: ' + js(env && env.hunt_equip));
    if (JSON.stringify(env).includes(CUT)) p.push('the envelope still shows the cut piece on its way');
    if ((await k.run(B.pending)) || (await k.led('hunt_equip_pending')).length !== 1) p.push('a retry refused or journalled again');
    await k.q("update public.hunt_sessions set settled_to = now() + interval '30 minutes' where id = $1", [s.id]);
    await k.close(s.id);
    const h = await k.holds();
    if (h.length) p.push('settled past the piece and ended, the hero holds the cut item: ' + js(h));
    return p;
  },

  async 'CS-RING'(db, B, k) {
    const p = [];
    const key = await k.one('select item_id from public.hr_chest_keys order by key_id limit 1');
    await k.q('insert into public.player_key_ring (user_id, slot, item_id, qty) values ($1, 0, $2, 2), ($1, 0, $3, 1)', [U, CUT, key]);
    const r = await k.sweep(B);
    if (r) return [r];
    const left = await k.q('select item_id i from public.player_key_ring where user_id = $1 order by 1', [U]);
    if (js(left.map((x) => x.i)) !== js([key])) p.push('the ring holds ' + js(left) + ', want only the kept ' + key);
    const rows = await k.led('player_key_ring');
    if (rows.length !== 1 || rows[0].i !== CUT || Number(rows[0].n) !== -2) p.push('journalled ' + js(rows) + ', want ONE row of -2 ' + CUT);
    if ((await k.run(B.pending)) || (await k.led('player_key_ring')).length !== 1) p.push('a retry refused or journalled again');
    return p;
  },

  async 'CS-TALLY'(db, B, k) {
    const p = [];
    const t = (await k.q(`select t.task_id, t.target, t.gold::text gold from public.hr_tally_tasks t
                           where exists (select 1 from public.hr_tally_materials m where m.task_id = t.task_id) order by t.ord limit 1`))[0];
    if (!t) throw harness('no tally task with a material');
    await k.q(`insert into public.hero_tally_tasks (user_id, slot, place, task_id, kills, target, done_at) values ($1, 0, 1, $2, $3, $3, now())`, [U, t.task_id, t.target]);
    /* the plant: the material and the sealed cache frozen at the take are an item the catalogue no longer lands */
    await k.q('alter table public.hero_tally_tasks disable trigger hr_tally_task_terms');
    await k.q('update public.hero_tally_tasks set reward_item = $2, reward_qty = 4, cache_item = $2 where user_id = $1', [U, CUT]);
    await k.q('alter table public.hero_tally_tasks enable trigger hr_tally_task_terms');
    const r = await k.sweep(B);
    if (r) return [r];
    const row = (await k.q('select kills, target, gold::text gold, reward_item ri, reward_qty rq, done_at is not null done from public.hero_tally_tasks where user_id = $1', [U]))[0];
    if (!row || row.kills !== t.target || row.target !== t.target || row.gold !== t.gold || !row.done || row.ri !== null || row.rq !== null) {
      p.push('the held task after the sweep is ' + js(row) + ', want its count ' + t.target + ', gold ' + t.gold + ', done, no material'); }
    const rows = await k.led('hero_tally_tasks');
    if (rows.length !== 1 || rows[0].i !== CUT || Number(rows[0].n) !== -4 || rows[0].meta.task !== t.task_id) p.push('journalled ' + js(rows) + ', want ONE row of -4 ' + CUT + ' naming the task');
    if ((await k.one("select tgenabled from pg_trigger where tgrelid = 'public.hero_tally_tasks'::regclass and tgname = 'hr_tally_task_terms'")) !== 'O') p.push('the terms trigger is not enabled after the sweep');
    const w = await k.run("update public.hero_tally_tasks set reward_item = 'shrimp', reward_qty = 1 where user_id = '" + U + "'");
    if (!w || !/HRT22|its take/.test(w)) p.push('a writer moved a held task\'s term after the sweep: ' + js(w));
    if ((await k.run(B.pending)) || (await k.led('hero_tally_tasks')).length !== 1) p.push('a retry refused or journalled again');
    /* THE CLAIM: the task's gold and its pick as the catalogue reads it, never the cut item */
    const pay = await k.one('select public.hr_tally_claim($1, 0, null)', [U]);
    const paid = (pay && pay.paid) || [];
    if (paid.length !== 1 || 'cache' in paid[0] || paid[0].item === CUT || !paid[0].item || String(paid[0].gold) !== t.gold) p.push('the claim answered ' + js(pay) + ', want the task\'s ' + t.gold + ' gold and a catalogue pick');
    const h = await k.holds();
    if (h.length) p.push('after the claim the hero holds the cut item: ' + js(h));
    return p;
  },

  async 'CS-PIECE'(db, B, k) {
    const p = [];
    const ins = (worn) => k.one(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, kill_unit, at_ms,
                                   instance_id, session_id, worn_slot, worn_equip_slot, worn_at)
                                 values ($1, 0, $2, 'weapon', 1, 'rare', '["x"]'::jsonb, 'mill_cellar', 0, 1, 0, 1, gen_random_uuid(), gen_random_uuid(),
                                         $3, $4, $5) returning id::text`,
      [U, CUT, worn ? 0 : null, worn ? 'weapon' : null, worn ? new Date() : null]);
    const free = await ins(false), worn = await ins(true);
    await k.q("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', $2) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [U, CUT]);
    const r = await k.sweep(B);
    if (r) return [r];
    const left = await k.q('select id::text from public.trait_pieces where user_id = $1 and base = $2', [U, CUT]);
    if (left.length) p.push('a Trait piece of the cut base is left: ' + js(left));
    const rows = await k.led('trait_pieces');
    if (rows.length !== 2 || js(rows.map((x) => x.meta.piece).sort()) !== js([free, worn].sort()) || rows.some((x) => Number(x.n) !== -1)) p.push('journalled ' + js(rows) + ', want ONE row of -1 for each piece');
    if ((await k.led('player_equipment')).length !== 1) p.push('the worn piece\'s base was not journalled leaving the worn set');
    const h = await k.holds();
    if (h.length) p.push('after the sweep the hero holds the cut item: ' + js(h));
    if ((await k.run(B.pending)) || (await k.led('trait_pieces')).length !== 2) p.push('a retry refused or journalled again');
    return p;
  },

  async 'CS-MOLD'(db, B, k) {
    const p = [], real = await k.one("select to_regclass('public.hearth_molds') is not null");   // before 2672-hearth-molds.sql: a row with that base
    const id = await k.one(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, kill_unit, at_ms, instance_id)
                            values ($1, 0, 'hearth_mold', $2, 1, $3, $4::jsonb, 'mill_cellar', 0, 1, 0, 1, gen_random_uuid()) returning id::text`,
      [U, real ? 'mold' : 'weapon', real ? 'mold' : 'rare', real ? '[]' : '["x"]']);
    if (real) await k.q("insert into public.hearth_molds (piece_id, band, main, second, named, parts) select $1, m.band, m.type, 'beast', m.item_id, jsonb_build_object(m.item_id, 40) from public.hr_mold_parts m where m.named order by m.item_id limit 1", [id]);
    const parts = () => k.one('select parts::text from public.hearth_molds where piece_id = $1', [id]);
    const had = real ? await parts() : null, before = await k.ledAll(), v = await k.version();
    const r = (await k.sweep(B)) || (await k.run(B.verify));
    if (r) return [r];
    if (!(await k.q('select 1 from public.trait_pieces where id = $1', [id])).length) p.push('an items list took a Hearth Mold');
    if (real && (!had || await parts() !== had)) p.push('the parts in it were ' + had + ', now ' + await parts());
    if (await k.ledAll() !== before || await k.version() !== v) p.push('the list journalled or moved a version for a mold it leaves alone');
    return p;
  },

  async 'CS-STRANDED'(db, B, k) {
    const p = [];
    const clean = await k.run(B.verify);
    if (clean) return ['CONTROL: the verify refuses a clean chain end: ' + clean];
    const t = await k.one('select task_id from public.hr_tally_tasks order by ord limit 1');
    /* each place's plant, inside its own savepoint (a town job cannot start in a hunt, so a hunt is entered only where one is needed) */
    const plants = {
      trade_jobs: async () => {
        if (!(await startJob(k))) throw harness('the Cook Shrimp job did not start');
        await k.q('update public.trade_jobs set face = $2 where user_id = $1 and settled_at is null', [U, CUT]);
      },
      hunt_bag_pending: async () => k.q(`insert into public.hunt_bag_pending (session_id, user_id, slot, item_id, qty, lands_at, intent_id)
                                         values ($1, $2, 0, $3, 1, now(), gen_random_uuid())`, [(await k.enter()).id, U, CUT]),
      hunt_equip_pending: async () => k.q(`insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, lands_at, intent_id)
                                           values ($1, $2, 0, 'helmet', $3, now(), gen_random_uuid())`, [(await k.enter()).id, U, CUT]),
      player_key_ring: () => k.q('insert into public.player_key_ring (user_id, slot, item_id, qty) values ($1, 0, $2, 1)', [U, CUT]),
      hero_tally_tasks: async () => {
        await k.q('insert into public.hero_tally_tasks (user_id, slot, place, task_id, kills, target) values ($1, 0, 2, $2, 0, 5)', [U, t]);
        await k.q('alter table public.hero_tally_tasks disable trigger hr_tally_task_terms');
        await k.q('update public.hero_tally_tasks set reward_item = $2, reward_qty = 1 where user_id = $1', [U, CUT]);
        await k.q('alter table public.hero_tally_tasks enable trigger hr_tally_task_terms');
      },
      trait_pieces: () => k.q(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, kill_unit, at_ms,
                                 instance_id, session_id)
                               values ($1, 0, $2, 'weapon', 1, 'rare', '["x"]'::jsonb, 'mill_cellar', 0, 1, 0, 1, gen_random_uuid(), gen_random_uuid())`, [U, CUT]),
    };
    for (const x of REG.PENDING) {
      if (!plants[x.table]) { p.push('CONTROL: no plant for the pending place ' + x.table); continue; }
      await db.query('savepoint plant');
      try {
        await plants[x.table]();
        const got = await k.run(B.verify);
        if (!got || !got.includes('public.' + x.table) || !/VERIFY/.test(got)) p.push(x.table + ': the verify answered ' + js(got) + ' with a cut item left there');
      } finally { await db.query('rollback to savepoint plant'); }
    }
    return p;
  },

  async 'CS-FK'(db, B, k) {
    const p = [];
    const [held, free] = (await k.q('select task_id from public.hr_tally_tasks order by ord limit 2')).map((r) => r.task_id);
    await k.q('insert into public.hero_tally_tasks (user_id, slot, place, task_id, kills, target) values ($1, 0, 1, $2, 0, 5)', [U, held]);
    const a = await k.run(`delete from public.hr_tally_tasks where task_id = '${held}'`);
    if (!a || !/foreign key|violates/.test(a)) p.push('a held task\'s catalogue row (its monster) was removed: ' + js(a));
    const b = await k.run(`delete from public.hr_tally_tasks where task_id = '${free}'`);
    if (b) p.push('CONTROL: a task no hero holds could not be removed: ' + b);
    return p;
  },
};

/* An open Cook Shrimp job of two sets, from the bag, at the server's quote; true when it started. */
async function startJob(k) {
  const per = Number(await k.one("select (inputs->>'shrimp')::bigint from public.hr_trade_recipes where recipe = 'meal_b0'"));
  if (!(per > 0)) throw harness('Cook Shrimp (meal_b0) takes no Raw Shrimp');
  await k.q("update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = $1 and slot = 0", [U]);
  await k.q("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'shrimp', $2) on conflict (user_id, slot, item_id) do update set qty = excluded.qty", [U, per * 2]);
  await k.q('insert into public.account_wallet as w (user_id, gold) values ($1, 100000000) on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1', [U]);
  const quote = await k.one("select public.hr_trade_job_quote($1, 0, 'meal_b0', 2)", [U]);
  if (!quote || quote.ok !== true) throw harness('Cook Shrimp is not quoted: ' + js(quote));
  const r = await k.as("select public.hr_trade_job_start(0, 'meal_b0', 2, $1::bigint, gen_random_uuid())", [quote.fee]);
  return !!(r && r.ok === true);
}

async function jobArm(db, B, k, what) {
  const p = [];
  if (!(await startJob(k))) throw harness('the Cook Shrimp job did not start');
  /* three quarters run: the stop at now() has made a set */
  await k.q(`update public.trade_jobs set started_at = now() - (ends_at - started_at) * 0.75, ends_at = now() + (ends_at - started_at) * 0.25
              where user_id = $1 and settled_at is null`, [U]);
  /* the plant: the job's goods, or its input, are an item the catalogue no longer lands */
  if (what === 'face') await k.q('update public.trade_jobs set face = $2 where user_id = $1 and settled_at is null', [U, CUT]);
  else await k.q("update public.trade_jobs set inputs = jsonb_build_object($2::text, inputs->'shrimp') where user_id = $1 and settled_at is null", [U, CUT]);
  const r = await k.sweep(B);
  if (r) return [r];
  const job = (await k.q('select settled_at is not null settled, end_reason e, result from public.trade_jobs where user_id = $1 order by started_at desc limit 1', [U]))[0];
  const stop = await k.led('trade_jobs');
  if (!job.settled || job.e !== 'stop') p.push('the job naming the cut item is ' + js(job && { settled: job.settled, end: job.e }) + ', want stopped through its own settle');
  if (stop.length !== 1 || !stop[0].meta.stopped || js(stop[0].meta.cut) !== js([CUT])) p.push('journalled ' + js(stop) + ', want ONE trade_jobs row naming ' + CUT);
  /* what that settle credited of the cut item, every unit removed in the held block, journalled there */
  const res = (job && job.result) || {};
  const credited = what === 'face' ? Number(res.plain || 0) + Number(res.fine || 0) + Number(res.master || 0) : Number((res.back && res.back.storage && res.back.storage[CUT]) || 0);
  if (!(credited > 0)) p.push('CONTROL: the stop credited no unit of the cut item (' + js(res) + '), so its removal is not proven');
  const gone = [...await k.led('account_bank'), ...await k.led('company_stock')].filter((x) => x.i === CUT).reduce((a, x) => a - Number(x.n), 0);
  if (gone !== credited) p.push('the held block removed ' + gone + ' unit(s) of the cut item, the stop credited ' + credited);
  if ((await k.run(B.pending)) || (await k.led('trade_jobs')).length !== 1) p.push('a retry refused or journalled again');
  /* A LATER SETTLE OF THE HERO'S WORK (the sweep's, the browser closed) delivers no cut item */
  await k.one('select public.hr_hunt_lock($1, 0)', [U]);
  await k.one("select public.hr_trade_job_close($1, 0, now() + interval '2 days', false)", [U]);
  const h = await k.holds();
  if (h.length) p.push('the hero holds the cut item: ' + js(h));
  return p;
}

/* ── the defects ── each [arm, name, how]: a text mutant on one block, a registry copy, a block order, or SQL run before the arm */
const sub = (block, find, repl) => ({ block, find, repl });
const P1_LOOP = "            where j.settled_at is null and (j.face <> all (c_keep) or exists";
const SELF_OFF = "    if v_n <> 0 then raise exception 'VERIFY: % pending row(s) of public.% still name a cut item after the sweep'";
const LED_OFF = '    if v_n - (v_led->>v_t)::bigint <> (v_cut->>v_t)::bigint then';
const off = [sub('pending', SELF_OFF, SELF_OFF.replace('if v_n <> 0', 'if false')), sub('pending', LED_OFF, '    if false then')];
const MUTANTS = [
  ['CS-JOB-FACE', 'P1 skipped (the block\'s own §4 catches it)', [sub('pending', P1_LOOP, P1_LOOP.replace('where j.settled_at is null', 'where false'))]],
  ['CS-JOB-FACE', 'P1 skipped and the block\'s §4 off (a later settle hands the cut goods to Storage)', [sub('pending', P1_LOOP, P1_LOOP.replace('where j.settled_at is null', 'where false')), ...off]],
  ['CS-JOB-INPUT', 'P1 reads the goods only, never an input', [sub('pending', P1_LOOP + " (select 1 from jsonb_object_keys(j.inputs) k where k <> all (c_keep)))", P1_LOOP.replace(' or exists', ')')), ...off]],
  ['CS-JOB-FACE', 'P1\'s journal row names another place', [sub('pending', "jsonb_build_object('source', 'trade_jobs', 'job', r.id", "jsonb_build_object('source', 'trade_jobz', 'job', r.id"), ...off]],
  ['CS-JOB-FACE', 'the pending block runs after the held block', 'swap'],
  ['CS-CARRY', 'P2 skipped and the §4 off (the landing puts the cut line in the hunt bag)', [sub('pending', 'from public.hunt_bag_pending p where p.item_id <> all (c_keep) order by 1, 2 loop',
    'from public.hunt_bag_pending p where false loop'), ...off]],
  ['CS-CARRY', 'P2 journals the session in session_id', [sub('pending', "    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)\n    select d.user_id, d.slot, 'admin', 'bench_cut_removed', d.item_id, -d.qty,\n           jsonb_build_object('source', 'hunt_bag_pending'",
    "    insert into public.player_ledger (session_id, user_id, slot, kind, intent, item_id, qty, meta)\n    select d.session_id, d.user_id, d.slot, 'admin', 'bench_cut_removed', d.item_id, -d.qty,\n           jsonb_build_object('source', 'hunt_bag_pending'")]],
  ['CS-CARRY', 'carry_at and the session\'s version stay', [sub('pending', '   where s.id = any (v_sids) and s.ended_at is null;', '   where false;')]],
  ['CS-EQUIP', 'P3 skipped and the §4 off (the piece goes on, or home at the end)', [sub('pending', 'from public.hunt_equip_pending e where e.item_id <> all (c_keep) order by 1, 2 loop',
    'from public.hunt_equip_pending e where false loop'), ...off]],
  ['CS-EQUIP', 'P3 takes the take-off too', [sub('pending', 'with d as (delete from public.hunt_equip_pending e where e.user_id = r.user_id and e.slot = r.slot and e.item_id <> all (c_keep)',
    'with d as (delete from public.hunt_equip_pending e where e.user_id = r.user_id and e.slot = r.slot and (e.item_id is null or e.item_id <> all (c_keep))'), ...off]],
  ['CS-RING', 'P4 skipped and the §4 off', [sub('pending', 'for r in select distinct k.user_id from public.player_key_ring k where k.item_id <> all (c_keep) loop',
    'for r in select distinct k.user_id from public.player_key_ring k where false loop'), ...off]],
  ['CS-TALLY', 'P5 skipped and the §4 off (the claim pays the cut item)', [sub('pending', "  if (v_cut->>'hero_tally_tasks')::bigint > 0 then", '  if false then'), ...off]],
  ['CS-TALLY', 'P5 moves the task\'s gold too', [sub('pending', 'set reward_item = null, reward_qty = null', 'set reward_item = null, reward_qty = null, gold = 1')]],
  ['CS-TALLY', 'the claim pays a held task\'s cut cache', { sql: `do $m$ declare v text; w text; begin
    select pg_get_functiondef('public.hr_tally_claim(uuid,integer,uuid)'::regprocedure) into v;
    w := replace(v, '(select i.item_id from public.hr_items i where i.item_id = t.cache_item) as cache_item', 't.cache_item');
    if w = v then raise exception 'HARNESS: the claim has no cache read to break'; end if; execute w; end $m$` }],
  ['CS-TALLY', 'P5 leaves the terms trigger off', [sub('pending', '    alter table public.hero_tally_tasks enable trigger hr_tally_task_terms;\n', '')]],
  ['CS-PIECE', 'P6 skipped and the §4 off', [sub('pending', 'for r in select distinct t.user_id from public.trait_pieces t where t.base <> all (c_keep) and t.base <> all (' + REG.OWN_BASES_SQL + ') loop',
    'for r in select distinct t.user_id from public.trait_pieces t where false loop'), ...off]],
  ['CS-PIECE', 'P6 takes only a free piece', [sub('pending', 'with d as (delete from public.trait_pieces t where t.user_id = r.user_id and t.base <> all (c_keep)',
    'with d as (delete from public.trait_pieces t where t.user_id = r.user_id and t.base <> all (c_keep) and t.worn_slot is null'), ...off]],
  ['CS-MOLD', 'P6 takes a Hearth Mold as a cut base', [
    sub('pending', "      'trait_pieces', 'h.base <> all ($1) and h.base <> all (" + REG.OWN_BASES_SQL.replace(/'/g, "''") + ")'", "      'trait_pieces', 'h.base <> all ($1)'"),
    sub('pending', 'from public.trait_pieces t where t.base <> all (c_keep) and t.base <> all (' + REG.OWN_BASES_SQL + ') loop', 'from public.trait_pieces t where t.base <> all (c_keep) loop'),
    sub('pending', 't.user_id = r.user_id and t.base <> all (c_keep) and t.base <> all (' + REG.OWN_BASES_SQL + ')', 't.user_id = r.user_id and t.base <> all (c_keep)')]],
  ['CS-QUIET', 'the block bumps every hero it can see', [sub('pending', 'where s.user_id = any (v_users);', 'where s.user_id = any (v_users) or true;')]],
  ['CS-STRANDED', 'the post-replace verify never refuses', [sub('verify', "    if v_n <> 0 then raise exception 'VERIFY: % pending row(s) of public.% name an item", "    if false then raise exception 'VERIFY: % pending row(s) of public.% name an item")]],
  ['CS-STRANDED', 'the verify reads no Trait piece', [sub('verify', "      'trait_pieces', 'h.base <> all ($1) and h.base <> all (" + REG.OWN_BASES_SQL.replace(/'/g, "''") + ")'", "      'trait_pieces', 'false'")]],
  ['CS-PLACES', 'a pending place leaves the registry', { reg: (r) => ({ ...r, PENDING: r.PENDING.filter((x) => x.table !== 'hunt_equip_pending') }) }],
  ['CS-PLACES', 'an exempt reason leaves the registry', { reg: (r) => { const e = { ...r.EXEMPT }; delete e['hero_tally_asks.task_id']; return { ...r, EXEMPT: e }; } }],
  ['CS-PLACES', 'the registry names a column that is gone', { reg: (r) => ({ ...r, EXEMPT: { ...r.EXEMPT, 'hunt_bag.loot_line': 'x' } }) }],
  ['CS-PLACES', 'a refused column\'s foreign key cascades', { sql: 'alter table public.hero_tally_tasks drop constraint hero_tally_tasks_task_id_fkey; alter table public.hero_tally_tasks add constraint hero_tally_tasks_task_id_fkey foreign key (task_id) references public.hr_tally_tasks(task_id) on delete cascade' }],
  ['CS-FK', 'the held task\'s foreign key is gone (a cut monster\'s task leaves unpaid)', { sql: 'alter table public.hero_tally_tasks drop constraint hero_tally_tasks_task_id_fkey' }],
];

function planted(B, how) {
  if (how === 'swap') return { B: { ...B, order: [...B.order].reverse() } };
  if (!Array.isArray(how)) return { B, reg: how.reg, sql: how.sql };
  const out = { ...B };
  for (const m of how) {
    const n = out[m.block].split(m.find).length - 1;
    if (n !== 1) return { anchor: m.block + ' block: anchor matched ' + n + ' times: ' + m.find.slice(0, 70) };
    out[m.block] = out[m.block].replace(m.find, () => m.repl);
  }
  return { B: out };
}

async function play(db, name, B, { reg = REG, sql = null } = {}) {
  await db.query('begin');
  try {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [U]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'cut-sweep') on conflict (user_id) do nothing", [U]);
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [U]);
    const c = (await db.query('select public.hr_create_character(0) r')).rows[0].r;
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    if (!c || c.ok !== true) throw harness('hr_create_character refused: ' + js(c));
    if (sql) await db.exec(sql);
    return await ARMS[name](db, B, kit(db), reg);
  } catch (e) { if (e.harness) throw e; return ['threw: ' + String(e.message).split('\n')[0].slice(0, 300)]; }
  finally { await db.query('rollback'); }
}

async function main() {
  let db, B;
  try { ({ db } = await bootReplay()); B = await chainEndVerify(db, await blocksOf()); }
  catch (e) { console.error('cut-sweep: HARNESS ' + String(e.message).split('\n')[0]); process.exit(2); }
  try {
    if (!process.argv.includes('--mutate')) {
      let red = 0;
      for (const name of Object.keys(ARMS)) {
        const p = await play(db, name, B); red += p.length ? 1 : 0;
        console.log((p.length ? '✗ ' : '✓ ') + name + (p.length ? ': ' + p.join(' | ') : ''));
      }
      console.log('cut-sweep (' + B.file + '): ' + (red ? red + ' arm(s) RED'
        : 'green: every pending good of a cut item is cleared and journalled, none is delivered after, and every place one can rest is classified'));
      process.exit(red ? 1 : 0);
    }
    const clean = await cleanControl(async () => {
      const f = [];
      for (const name of Object.keys(ARMS)) { const p = await play(db, name, B); if (p.length) f.push(name + ': ' + p[0]); }
      return f;
    });
    console.log(clean.line);
    if (clean.code) process.exit(clean.code);
    let bad = 0;
    for (const [arm, name, how] of MUTANTS) {
      const m = planted(B, how);
      if (m.anchor) { bad++; console.log('✗ HARNESS ' + name + ': ' + m.anchor); continue; }
      const v = await caseVerdict(() => play(db, arm, m.B, { reg: m.reg ? m.reg(REG) : REG, sql: m.sql }), arm);
      const miss = caseMiss(name, arm, v);
      bad += miss ? 1 : 0;
      console.log(miss ? '✗ ' + miss : '  caught  ' + arm + ': ' + name + ' (' + v.why.slice(0, 120) + ')');
      /* --why: every rule the mutant turned red, not only the first (which checks bite behind the first) */
      if (process.argv.includes('--why')) for (const x of await play(db, arm, m.B, { reg: m.reg ? m.reg(REG) : REG, sql: m.sql })) console.log('            ' + x.slice(0, 200));
    }
    console.log('cut-sweep --mutate: ' + (bad ? bad + ' failure(s)' : 'all ' + MUTANTS.length + ' caught, each by its named arm'));
    process.exit(bad ? 1 : 0);
  } catch (e) { console.error('cut-sweep: HARNESS ' + String(e.stack || e.message).slice(0, 400)); process.exit(2); }
}
if (isMain(import.meta.url)) await main();
