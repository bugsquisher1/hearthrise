// supabase/functions/bug-digest/index.ts: the Edge entry of the daily bug report summary (2181-bug-digest.sql). Deployed with verify_jwt = true.
//
// Only the database wakes it, with a signed post ({ op, id }); no browser calls it, so there is no CORS and no user door. It answers nothing but ok or not.
// Secrets it reads: HR_ENGINE_DB_URL (the engine's own role, no table), HR_TICK_SHARED_SECRET, and ANTHROPIC_API_KEY through ../_shared/claude-call.js.
import postgres from 'npm:postgres@3.4.5';
import { spendDoors } from '../_shared/claude-call.js';
import { digestAsked, HEADER, smallBody } from './door.js';
import { asEngine, runDigest } from './digest.js';

const DB_URL = Deno.env.get('HR_ENGINE_DB_URL');
const sql = DB_URL ? asEngine(postgres(DB_URL, { max: 1, prepare: false, fetch_types: false, idle_timeout: 20, connect_timeout: 10 })) : null;
const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  const token = req.headers.get(HEADER);
  const bytes = token ? await smallBody(req) : null;
  const id = digestAsked(token, bytes, Deno.env.get('HR_TICK_SHARED_SECRET'), Date.now());
  if (id === null) return json({ ok: false, error: 'not_signed_in' }, 401);
  if (!sql) return json({ ok: false, error: 'not_configured' }, 503);
  try {
    const r = await runDigest({ id, sql, spend: spendDoors(sql) });
    return json(r, 200);
  } catch {
    /* the row times out as no_answer and its reports wait for the next run; nothing of a report is logged */
    console.error('[bug-digest] a run failed');
    return json({ ok: false, error: 'failed' }, 500);
  }
});
