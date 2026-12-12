// ════════════════════════════════════════════════════════════════════════
// tools/qa/chaos/pg-world.mjs — THE LOCAL WORLD ON A REAL POSTGRESQL 17: true concurrency, for the races PGlite cannot play.
//
// PGlite is one backend: every call of a local world runs alone, so two presses at once never race. Here the world's database is a
// fresh clone of the chain on the scratch PostgreSQL 17 cluster tools/pg-replay.mjs runs (HR_PG_BIN; never production), behind a
// connection POOL: the REST shim's calls, the engine's transactions and the tick each take their own backend, as production's do.
//   openWorld({ boot: bootPgWorld })   (tools/qa/local-world.mjs takes the boot and the engine's own pool from here)
// What differs from the PGlite world: now() is the machine's clock, so a day skip or a day turn cannot move it (openWorld refuses
// both with a pg boot); minute skips and waits work (they move rows, not the clock).
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { bootPg } from '../../pg-replay.mjs';
import { ROOT } from '../../../tests/schema-replay.mjs';

const PORT = Number(process.env.HR_PG_PORT || 55417);
const TYPES = {
  json: { to: 114, from: [114, 3802], serialize: (x) => (typeof x === 'string' ? x : JSON.stringify(x)), parse: (x) => JSON.parse(x) },
  int8: { to: 20, from: [20], serialize: (x) => String(x), parse: (x) => { const b = BigInt(x); return b < BigInt(Number.MIN_SAFE_INTEGER) || b > BigInt(Number.MAX_SAFE_INTEGER) ? b : Number(b); } },
};

export async function bootPgWorld({ max = 24 } = {}) {
  const { db: one, name } = await bootPg();
  const conn = { TimeZone: 'UTC', application_name: 'hr-chaos' };
  const sql = postgres({ host: '127.0.0.1', port: PORT, user: 'postgres', database: name, max, prepare: false, onnotice: () => {}, types: TYPES, connection: conn, idle_timeout: 30 });
  /* the engine's own pool: postgres.js's defaults (int8 and numeric as strings), as index.ts reads them */
  const engineSql = postgres({ host: '127.0.0.1', port: PORT, user: 'postgres', database: name, max, prepare: false, onnotice: () => {}, connection: conn, idle_timeout: 30 });
  const db = {
    name,
    async query(text, params) { return { rows: Array.from(await sql.unsafe(text, params || [])) }; },
    async exec(text) { return sql.unsafe(text); },
    async transaction(fn) {
      return sql.begin(async (tx) => fn({ query: async (text, params) => ({ rows: Array.from(await tx.unsafe(text, params || [])) }), exec: (text) => tx.unsafe(text) }));
    },
    engineSql,
    async close() { await Promise.all([sql.end({ timeout: 5 }), engineSql.end({ timeout: 5 })]); },
  };
  /* what tests/schema-replay.mjs bootReplay does after the chain that tools/pg-replay.mjs does not: the quiet calendar */
  await db.exec(`do $cal$ begin
    if to_regclass('public.hr_live_event_types') is not null and to_regclass('public.hr_feature_switches') is not null then
      update public.hr_feature_switches f set scope = 'off', accounts = '{}'
       where f.scope <> 'off' and f.switch_id in (select t.switch_id from public.hr_live_event_types t);
    end if;
  end $cal$;`);
  /* then what local-world's bootDatabase does after it: open the playtest, beta premium, the platform shims */
  const { SHIM_CRYPTO, SHIM_VAULT, SHIM_NET, K_SECRET } = await import('../../../tests/world-tick-token-shims.mjs');
  const open = (await readFile(join(ROOT, 'supabase/migrations', '2027-02-10-playtest-open.sql'), 'utf8')).replace(/\r\n/g, '\n');
  await sql.begin((tx) => tx.unsafe(open));
  await db.exec(`update public.hr_flags set enabled = true where key = 'beta_premium';`);
  await db.exec(`create schema if not exists realtime;
    create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
      event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
    create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
      'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    create or replace function realtime.topic() returns text language sql stable as 'select nullif(current_setting(''realtime.topic'', true), '''')::text';
    grant usage on schema realtime to authenticated, hr_engine;
    grant select, insert on realtime.messages to authenticated, hr_engine;
    grant execute on function realtime.topic() to authenticated;` + SHIM_CRYPTO + SHIM_VAULT + SHIM_NET);
  return { db, tickSecret: K_SECRET };
}
