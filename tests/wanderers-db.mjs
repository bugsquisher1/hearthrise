#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/wanderers-db.mjs — THE MADE-UP PARTIES, ON THE REAL CHAIN (1386-wanderers.sql; Tyler 2026-12-20: "randomize some players online
// in live without making a bunch of accounts").
//
//   WD-WORLD  one moment reads one world, twice; every hunter is on a ground its Level fits (no Tower, training, unmarked or called
//             ground); evenings in Chicago have more on than the small hours; a Level only climbs, never past its cap; the flag off
//             empties it
//   WD-COUNT  one refresh writes the real count plus the wanderers on the line of what each does, keeps their share beside it, and the
//             poll's reader shows the sum; the flag off adds nothing
//   WD-STRIP  as PostgREST asks it: a ground's strip lists the wanderers hunting it by name, Level and party size, never a tag, a friend or
//             a clan mate, and counts them in its total; the flag off lists none
//   WD-GRANT  no client role reads the table or runs the generator, its roll or its adder
// Exit: 0 green · 1 a red arm or an escaped mutant.
//
//   node tests/wanderers-db.mjs            the guard
//   node tests/wanderers-db.mjs --mutate   each SQL mutant, planted in a live body on the booted replay, turns its own arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the booted replay (pg_get_functiondef); no tracked
//   file is patched
// ci-step: db-replay-17 | Wanderers - made-up parties in the online count and on the presence strip (1386)
// ci-run: node tests/wanderers-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/wanderers-db.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { caseMiss, caseVerdict } from './_mutant-verdict.mjs';
import { bootReplay } from './schema-replay.mjs';
import { PlayersOnline, onlineWords } from '../src/social/players-online.js';

const A = '000000c0-0000-4000-8000-0000000f1386';
const LINES = ['hunting', 'tower', 'gathering', 'crafting', 'training', 'hearth', 'town'];
const one = async (db, sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
const rows = async (db, sql, p) => (await db.query(sql, p)).rows;
const who = (db, uid) => db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, uid ? JSON.stringify({ sub: uid, role: 'authenticated' }) : '']);
async function as(db, uid, sql, p) {
  await who(db, uid);
  await db.query('delete from public.hr_rate_counters');
  await db.exec('set role authenticated');
  try { return await one(db, sql, p); } finally { await db.exec('reset role'); }
}
const flag = (db, on) => db.query("update public.hr_flags set enabled = $1 where key = 'wanderers'", [on]);
const at = (db, ts) => rows(db, 'select * from public.hr_wanderers_now($1::timestamptz) order by id', [ts]);
/* the Chicago evening (8 PM) and small hours (5 AM) of a December day, as UTC */
const evening = (d) => `2026-12-${String(21 + d).padStart(2, '0')} 02:00:00+00`;
const smallHours = (d) => `2026-12-${String(21 + d).padStart(2, '0')} 11:00:00+00`;

/** a probe player who may read the strip: an auth row and a place on the access list, no hero needed */
async function reader(db) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [A]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'wanderers-db') on conflict (user_id) do nothing", [A]);
}

const ARMS = {
  'WD-WORLD': async (db) => {
    const p = [];
    await flag(db, true);
    let eve = 0, night = 0;
    for (let d = 0; d < 7; d++) {
      const a = await at(db, evening(d)), b = await at(db, evening(d));
      if (JSON.stringify(a) !== JSON.stringify(b)) p.push('one moment read two worlds: ' + evening(d));
      eve += a.length;
      night += (await at(db, smallHours(d))).length;
      for (const w of a) {
        if (!LINES.includes(w.kind) || w.kind === 'tower' || (w.kind === 'hunting') !== (w.hunt_id !== null)) p.push(`${w.name} reads ${w.kind}/${w.hunt_id}`);
        if (w.kind !== 'hunting') continue;
        const fits = await one(db, `select exists (select 1 from public.hr_hunts h join public.hr_hunt_grounds g on g.hunt_id = h.hunt_id
            where h.hunt_id = $1 and $2 between h.band_min and h.band_max and h.hunt_id <> 'the_burning_tower' and h.hunt_id !~ '^unmarked_'
              and h.hunt_id !~ '_called$' and not exists (select 1 from public.hr_training_grounds t where t.hunt_id = h.hunt_id))`, [w.hunt_id, w.level]);
        if (!fits) p.push(`${w.name} (Level ${w.level}) hunts ${w.hunt_id}, a ground it does not fit`);
      }
    }
    if (eve < 20 || eve > 100 || night * 2 >= eve) p.push(`a week of evenings had ${eve} on and of small hours ${night}; want 20..100 and under half`);
    /* a Level climbs with the days and stops at its cap: everyone kept on for the read */
    await db.query('update public.hr_wanderers set keen = 1');
    const lv = async (ts) => Object.fromEntries((await rows(db, `select w.id, (select x.level from public.hr_wanderers_now($1::timestamptz) x where x.id = w.id) lv
        from public.hr_wanderers w`, [ts])).map((r) => [r.id, r.lv]));
    const caps = Object.fromEntries((await rows(db, 'select id, level0, level_cap from public.hr_wanderers')).map((r) => [r.id, r]));
    const later = await lv('2027-02-20 02:00:00+00');
    for (const [id, l] of Object.entries(later)) if (l !== null && (l <= caps[id].level0 || l > caps[id].level_cap)) p.push(`wanderer ${id} is Level ${l} two months on (from ${caps[id].level0}, cap ${caps[id].level_cap})`);
    if (!Object.values(later).some((l) => l !== null)) p.push('HARNESS: nobody on two months later');
    await flag(db, false);
    if ((await at(db, evening(0))).length) p.push('the flag off still reads wanderers');
    return p;
  },
  'WD-COUNT': async (db) => {
    const p = [];
    await flag(db, true);
    await db.query('update public.hr_wanderers set keen = 1');
    await db.query('update public.hr_tick_config set enabled = false where id');
    await db.query('select public.hr_players_online_refresh()');
    const row = (await db.query('select * from public.hr_players_online_cache where id')).rows[0];
    const real = await one(db, 'select public.hr_players_online_counts(null)');
    const on = await rows(db, 'select * from public.hr_wanderers_now(now())');
    const heroes = on.reduce((a, w) => a + w.heroes, 0);
    if (!on.length) p.push('HARNESS: no wanderer on at this moment with every one keen');
    if (row.wanderer_players !== on.length || row.wanderer_heroes !== heroes) p.push(`the share written is ${row.wanderer_players}/${row.wanderer_heroes}, want ${on.length}/${heroes}`);
    if (row.players !== real.players + on.length || row.n !== real.n + heroes) p.push(`the row holds ${row.players} players of ${row.n} heroes, want ${real.players + on.length} of ${real.n + heroes}`);
    for (const l of LINES) {
      const want = real[l] + on.filter((w) => w.kind === l).reduce((a, w) => a + w.heroes, 0);
      if (row[l] !== want) p.push(`the ${l} line is ${row[l]}, want ${want}`);
    }
    const o = new PlayersOnline({ slots: () => [] });
    o.take({ online: row.n, online_players: row.players, online_by: Object.fromEntries(LINES.map((l) => [l, row[l]])) });
    if (onlineWords(o.shown()) !== onlineWords(real.players + on.length)) p.push('the reader shows ' + onlineWords(o.shown()));
    await flag(db, false);
    await db.query('select public.hr_players_online_refresh()');
    const off = (await db.query('select * from public.hr_players_online_cache where id')).rows[0];
    if (off.wanderer_players !== 0 || off.wanderer_heroes !== 0 || off.players !== real.players || off.n !== real.n) p.push('the flag off still adds ' + JSON.stringify([off.players, off.n, off.wanderer_players]));
    return p;
  },
  'WD-STRIP': async (db) => {
    const p = [];
    await flag(db, true);
    await db.query('update public.hr_wanderers set keen = 1, late = false');
    await reader(db);
    const on = await rows(db, "select * from public.hr_wanderers_now(now()) where kind = 'hunting' order by id");
    if (!on.length) { await db.query('update public.hr_wanderers set late = true'); on.push(...await rows(db, "select * from public.hr_wanderers_now(now()) where kind = 'hunting' order by id")); }
    if (!on.length) return ['HARNESS: nobody hunting at this moment with every one keen, early or late'];
    const grounds = [...new Set(on.map((w) => w.hunt_id))];
    for (const g of grounds) {
      const here = on.filter((w) => w.hunt_id === g);
      const v = await as(db, A, 'select public.hr_ground_presence(0, $1)', [g]);
      if (!v || v.ok !== true || v.total !== here.length) { p.push(`${g}: the strip reads ${JSON.stringify(v)}, want ${here.length} parties`); continue; }
      for (const w of here.slice(0, 6)) {
        const r = v.parties.find((x) => x.name === w.name);
        if (!r) p.push(`${g}: ${w.name} is not on the strip`);
        else if (r.level !== w.level || r.size !== w.heroes || r.tag !== null || r.friend || r.clan) p.push(`${g}: ${w.name} reads ${JSON.stringify(r)}`);
      }
    }
    await flag(db, false);
    const v = await as(db, A, 'select public.hr_ground_presence(0, $1)', [grounds[0]]);
    if (!v || v.total !== 0 || v.parties.length) p.push('the flag off still lists ' + JSON.stringify(v && v.parties));
    return p;
  },
  'WD-GRANT': async (db) => {
    const p = [];
    for (const role of ['anon', 'authenticated', 'service_role']) {
      for (const fn of ['public.hr_wanderers_now(timestamptz)', 'public.hr_wanderers_add(jsonb)', 'public.hr_wanderer_roll(text,smallint,bigint)']) {
        if (await one(db, "select has_function_privilege($1, $2, 'execute')", [role, fn])) p.push(role + ' runs ' + fn);
      }
      for (const right of ['select', 'insert', 'update', 'delete']) {
        if (await one(db, "select has_table_privilege($1, 'public.hr_wanderers', $2)", [role, right])) p.push(role + ' can ' + right + ' the wanderers');
      }
    }
    return p;
  },
};

/* `fn`: the live body, one change. The arm that must go red. */
const MUTANTS = [
  { arm: 'WD-WORLD', fn: 'public.hr_wanderers_now(timestamptz)', why: 'the flag is never read', find: "if not public.hr_flag_on('wanderers') then return; end if;", repl: '' },
  { arm: 'WD-WORLD', fn: 'public.hr_wanderers_now(timestamptz)', why: 'a hunter takes any ground', find: 'where v_lv between h.band_min and h.band_max and', repl: 'where' },
  { arm: 'WD-WORLD', fn: 'public.hr_wanderers_now(timestamptz)', why: 'every hour is an evening', find: 'c_hour[v_h + 1]', repl: '.38' },
  { arm: 'WD-WORLD', fn: 'public.hr_wanderers_now(timestamptz)', why: 'a Level never stops', find: 'least(r.level_cap, r.level0', repl: 'greatest(r.level_cap, r.level0' },
  { arm: 'WD-COUNT', fn: 'public.hr_players_online_refresh()', why: 'the refresh leaves the wanderers out', find: 'v := public.hr_wanderers_add(v);', repl: "v := v || jsonb_build_object('w_players', 0, 'w_heroes', 0);" },
  { arm: 'WD-COUNT', fn: 'public.hr_wanderers_add(jsonb)', why: 'every wanderer stands on the town line, whatever it does', find: "w.kind, (v->>w.kind)::int + w.heroes,", repl: "'town', (v->>'town')::int + w.heroes," },
  { arm: 'WD-STRIP', fn: 'public.hr_ground_presence(integer,text)', why: 'the strip leaves the wanderers out', find: "w.kind = 'hunting' and w.hunt_id = p_hunt", repl: 'false' },
  { arm: 'WD-STRIP', fn: 'public.hr_ground_presence(integer,text)', why: 'the strip does not count them', find: 'select (select count(*)::int from ranked)', repl: 'select (select count(*)::int from ranked where k !~ \'^w\')' },
  { arm: 'WD-GRANT', ddl: 'grant execute on function public.hr_wanderers_now(timestamptz) to authenticated', why: 'a client reads who is made up' },
];

async function runArm(db, arm, mu) {
  await db.query('begin');
  try {
    if (mu && mu.ddl) await db.exec(mu.ddl);
    if (mu && mu.fn) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [mu.fn])).replaceAll('\r', '');
      if (def.split(mu.find).length !== 2) throw Object.assign(new Error('the anchor is not in ' + mu.fn + ' exactly once: ' + mu.find), { harness: true });
      await db.exec(def.replace(mu.find, () => mu.repl));
    }
    return await ARMS[arm](db);
  } finally { await db.query('rollback'); }
}

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(1); }
  let bad = 0;
  for (const arm of Object.keys(ARMS)) {
    let p;
    try { p = await runArm(db, arm, null); } catch (e) { console.error(`✗ ${arm}: HARNESS threw: ${String(e && e.message).slice(0, 300)}`); bad++; continue; }
    for (const m of p) console.error(`✗ ${arm}: ${m}`);
    if (p.length) bad++; else console.log('✓ ' + arm);
  }
  if (!process.argv.includes('--mutate') || bad) {
    console.log(bad ? `wanderers-db: ${bad} arm(s) red` : `wanderers-db: green, ${Object.keys(ARMS).length} arms`);
    process.exit(bad ? 1 : 0);
  }
  let missed = 0;
  for (const mu of MUTANTS) {
    /* a throw is HARNESS, never a catch (tests/_mutant-verdict.mjs) */
    const v = await caseVerdict(async () => (await runArm(db, mu.arm, mu)).filter((x) => !x.startsWith('HARNESS')), mu.arm), miss = caseMiss(mu.why, mu.arm, v);
    if (miss) { console.error('✗ ' + miss); missed++; } else console.log(`✓ ${mu.arm} catches: ${mu.why} — ${v.why.slice(0, 120)}`);
  }
  console.log(missed ? `wanderers-db --mutate: ${missed} missed` : `wanderers-db --mutate: all ${MUTANTS.length} mutants caught`);
  process.exit(missed ? 1 : 0);
}

if (isMain(import.meta.url)) main();
