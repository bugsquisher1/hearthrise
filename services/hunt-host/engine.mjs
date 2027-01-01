// ============================================================================
// services/hunt-host/engine.mjs — THE LIVE ENGINE'S OWN FILES, LOADED INTO A PROGRAM THAT NEVER STOPS.
//
// supabase/functions/hr-accrue is imported as it stands: one set of combat rules, one door, the bytes `pack-edge --hash` names. Three
// things of the edge host are stood in for here and nothing else: `Deno.env.get`, `Deno.serve` (the handler is kept, not served) and the
// `npm:postgres` name. The edge counts a worker's CPU over its life and refuses work past 2 s (hunt-settle.js THE WHOLE WORKER'S CPU); this
// program is never retired, so its meter stands still.
// ============================================================================
import { registerHooks } from 'node:module';

const NAMES = ['HR_ENGINE_DB_URL', 'SUPABASE_URL', 'HR_HUNT_FLUSH', 'HR_HUNT_LOOK', 'HR_CLOSED_GATE', 'HR_TICK_SHARED_SECRET'];

/** { handler, HS, exec, sql }: the function's own request handler, its hunt-settle.js, and a transaction as the engine's role. */
export async function loadEngine(env = process.env) {
  registerHooks({ resolve: (spec, ctx, next) => next(/^npm:postgres@/.test(spec) ? 'postgres' : spec, ctx) });
  let handler = null;
  /* only the names the function needs. The scheduler's secret is set where the database is on this machine too (services/one-machine: town work comes
     that way); unset, its door answers 401 to everyone */
  globalThis.Deno = { env: { get: (k) => (NAMES.includes(k) ? env[k] : undefined) }, serve: (h) => { handler = h; } };
  const edge = new URL('../../supabase/functions/hr-accrue/', import.meta.url);
  await import(new URL('index.ts', edge).href);
  if (typeof handler !== 'function') throw new Error('hunt-host: hr-accrue registered no handler');
  const HS = await import(new URL('hunt-settle.js', edge).href);
  const { PAYLOAD_SHA256 } = await import(new URL('payload-hash.js', edge).href);
  const { MAX_INTENT_BYTES } = await import(new URL('request.js', edge).href);
  const { MAX_BODY_BYTES } = await import(new URL('tick.js', edge).href);
  Object.defineProperty(HS.countWorkerCpu(), 'cpuMs', { get: () => HS.WORKER_BOOT_MS, set: () => {} });
  const { default: postgres } = await import('postgres');
  const sql = engineSql(postgres, env.HR_ENGINE_DB_URL, 2);
  return { handler, HS, sql, exec: engineExec(sql), hash: PAYLOAD_SHA256, maxBody: MAX_INTENT_BYTES, maxTick: MAX_BODY_BYTES };
}

/** A pool with index.ts's own settings (transaction pooling: no prepared names). */
export const engineSql = (postgres, url, max) => postgres(url, { max, prepare: false, fetch_types: false, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} });
/** index.ts's execTick: one statement, one transaction, the engine's role. */
export const engineExec = (sql) => (text, params) => sql.begin(async (tx) => { await tx`set local role hr_engine`; return tx.unsafe(text, params); });
