// ════════════════════════════════════════════════════════════════════════
// tools/qa/chaos/fuzz.mjs — THE CHAOS BOT'S FUZZER: EVERY RPC A SIGNED-IN PLAYER MAY CALL, WITH RANDOM ARGUMENTS.
//
// The catalogue is read from the database itself (pg_proc: every public function `authenticated` may EXECUTE), so a new RPC is
// fuzzed with no edit here. Arguments are drawn per parameter from its name and type: mostly plausible (the caller's own slot, a
// fresh key, an item it holds, a ground that exists), sometimes hostile (another account's slot, a negative or huge number, null,
// an empty or very long string, quotes, a replayed key). Each draw says whether it was plausible, so the classifier can tell a
// refusal of a bad argument (expected) from an exception (a finding).
// PURE except catalogue(db), which only reads.
// ════════════════════════════════════════════════════════════════════════
import { randomUUID } from 'node:crypto';

/** Every public function a signed-in player may execute: [{ name, args: [{ name, type, hasDefault }], ret }]. */
export async function catalogue(db) {
  const { rows } = await db.query(`select p.proname as name, p.pronargs as n, p.pronargdefaults as defaults,
      coalesce(p.proargnames[1:p.pronargs], '{}') as names,
      (select coalesce(array_agg(format_type(t, null) order by i), '{}') from unnest(p.proargtypes::oid[]) with ordinality a(t, i)) as types,
      p.prorettype::regtype::text as ret
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('authenticated', p.oid, 'execute')
      and p.prorettype <> 'trigger'::regtype and p.proname like 'hr\\_%'
    order by 1`);
  return rows.map((r) => ({ name: r.name, ret: r.ret,
    args: r.names.map((nm, i) => ({ name: nm, type: r.types[i], hasDefault: i >= r.n - r.defaults })) }))
    /* an unnamed argument cannot be called by name (PostgREST's rule): skip it */
    .filter((f) => f.args.every((a) => a.name));
}

const pick = (rng, xs) => xs[Math.floor(rng() * xs.length)];
const HOSTILE_TEXT = ['', ' ', 'x'.repeat(5000), "'; drop table player_state; --", '\u0000', '🔥🔥', 'null', '../../etc', '%s%s%n', 'NaN', '-1'];
const HOSTILE_INT = [-1, 0, 2147483647, -2147483648, 99, 7];
const HOSTILE_BIG = [-1, 0, 9007199254740991, -9007199254740991, 1e15];

/**
 * One argument for parameter `a`. `ctx` holds what the caller knows: { slot, slots, otherSlot, otherUser, items, hunts, recipes,
 * offers, risks, names, inviteIds, idems, uid, sessionIds }. Returns { value, hostile }.
 */
export function argFor(a, ctx, rng, hostileRate = 0.2) {
  const d = argFor0(a, ctx, rng, hostileRate);
  /* a plausible value must fit its column's type (a name heuristic once sent an item id to an integer p_from): else draw by type */
  if (!d.hostile && d.value !== null && !fits(a.type, d.value)) return { value: byType(a.type, ctx, rng), hostile: false };
  return d;
}
const INT = /^(integer|bigint|smallint|numeric|real|double precision)$/;
function fits(t, v) {
  if (INT.test(t)) return typeof v === 'number';
  if (t === 'uuid') return typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v);
  if (t === 'boolean') return typeof v === 'boolean';
  if (t.endsWith('[]')) return Array.isArray(v);
  if (t === 'text') return typeof v === 'string';
  return true;
}
function byType(t, ctx, rng) {
  if (INT.test(t)) return Math.floor(rng() * 5);
  if (t === 'uuid') return randomUUID();
  if (t === 'boolean') return rng() < 0.5;
  if (t === 'text[]') return [ctx.items && ctx.items[0] || 'bones'];
  if (t.endsWith('[]')) return [];
  if (t === 'jsonb' || t === 'json') return {};
  return 'x';
}
function argFor0(a, ctx, rng, hostileRate) {
  const hostile = rng() < hostileRate;
  const n = a.name, t = a.type;
  const any = (xs) => (xs && xs.length ? pick(rng, xs) : null);
  if (hostile) {
    if (/int|numeric|bigint|smallint/.test(t)) return { value: pick(rng, t === 'bigint' ? HOSTILE_BIG : HOSTILE_INT), hostile };
    if (t === 'uuid') return { value: pick(rng, [randomUUID(), null, ctx.otherUser || randomUUID(), any(ctx.idems) || randomUUID()]), hostile };
    if (t === 'boolean') return { value: null, hostile };
    if (t === 'jsonb' || t === 'json') return { value: pick(rng, [null, {}, [], { x: 'y'.repeat(2000) }, 'not json', 12, { item: -5, qty: -5 }]), hostile };
    if (t.endsWith('[]')) return { value: pick(rng, [[], [null], Array.from({ length: 300 }, () => 'x'), null]), hostile };
    return { value: pick(rng, HOSTILE_TEXT), hostile };
  }
  /* plausible: named parameters first */
  if (n === 'p_slot' || n === 'p_pay_slot') return { value: ctx.slot, hostile };
  if (n === 'p_other_slot' || n === 'p_target_slot') return { value: any(ctx.slots.filter((s) => s !== ctx.slot)) ?? ctx.slot, hostile };
  if (n === 'p_slots') return { value: ctx.slots, hostile };
  if (n === 'p_idem' || n === 'p_key') return { value: rng() < 0.1 && ctx.idems.length ? any(ctx.idems) : randomUUID(), hostile: false };
  if (/^p_(hunt|ground)$/.test(n)) return { value: any(ctx.hunts), hostile };
  if (/^p_(item|item_id|from|gem|fuel)$/.test(n)) return { value: any(ctx.items) || 'bones', hostile };
  if (/^p_(qty|count|n|amount)$/.test(n)) return { value: 1 + Math.floor(rng() * 5), hostile };
  if (/^p_(price|fee|gold|shown|cost)$/.test(n)) return { value: Math.floor(rng() * 500), hostile };
  if (/risk|stance/.test(n)) return { value: any(ctx.risks), hostile };
  if (/^p_(dir)$/.test(n)) return { value: pick(rng, ['deposit', 'withdraw']), hostile };
  if (/^p_(name|title|new_name)$/.test(n)) return { value: any(ctx.names), hostile };
  if (/^p_(invite|invite_id)$/.test(n)) return { value: any(ctx.inviteIds) || randomUUID(), hostile };
  if (/^p_(target|user|user_id|friend|other)$/.test(n) && t === 'uuid') return { value: ctx.otherUser || randomUUID(), hostile };
  if (/^p_(recipe|job)$/.test(n)) return { value: any(ctx.recipes), hostile };
  if (/^p_(offer|offer_id)$/.test(n)) return { value: any(ctx.offers), hostile };
  if (/^p_(session|session_id)$/.test(n)) return { value: any(ctx.sessionIds) || randomUUID(), hostile };
  if (/plot/.test(n)) return { value: Math.floor(rng() * 4), hostile };
  if (/^p_(preset|tier|seat|index|idx|rank|level|stage)$/.test(n)) return { value: Math.floor(rng() * 4), hostile };
  /* then by type */
  if (t === 'boolean') return { value: rng() < 0.5, hostile };
  if (/int|numeric|smallint|bigint/.test(t)) return { value: Math.floor(rng() * 5), hostile };
  if (t === 'uuid') return { value: randomUUID(), hostile };
  if (t === 'jsonb' || t === 'json') return { value: {}, hostile };
  if (t === 'text[]') return { value: [any(ctx.items) || 'bones'], hostile };
  if (t.endsWith('[]')) return { value: [], hostile };
  if (t === 'date') return { value: new Date().toISOString().slice(0, 10), hostile };
  if (/timestamp/.test(t)) return { value: new Date().toISOString(), hostile };
  return { value: any(ctx.items) || 'x', hostile };
}

/** A random call of `fn`: { args, hostile } (arguments with a default are sometimes left out). */
export function callFor(fn, ctx, rng, hostileRate) {
  const args = {};
  let hostile = false;
  for (const a of fn.args) {
    if (a.hasDefault && rng() < 0.3) continue;
    const d = argFor(a, ctx, rng, hostileRate);
    args[a.name] = d.value;
    hostile = hostile || d.hostile;
  }
  return { args, hostile };
}

/* ── THE CLASSIFIER ─────────────────────────────────────────────────────── */
/* SQLSTATEs a hostile argument may fairly raise at the cast PostgREST does before the body runs: a bad number, uuid, json or text. */
const CAST_STATES = new Set(['22P02', '22003', '22007', '22008', '22021', '22023', '22P05', '2202E', '54000', '22001', '42883', 'PGRST202']);

/**
 * What an answer means: 'ok' | 'refused' (a JSON refusal, the server's own word) | 'denied' (auth: 42501, 401, 403) |
 * 'cast' (a hostile argument the cast refused) | 'error' (an exception: a FINDING) | 'gm-leak' (a GM call that succeeded).
 */
export function classify({ name, status, body, hostile }) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  if (status >= 200 && status < 300) {
    if (b && b.ok === false) return { kind: 'refused', reason: String(b.error || b.reason || 'refused') };
    if (/^hr_gm_/.test(name) && !(b && b.ok === false)) return { kind: 'gm-leak', reason: 'a GM call answered ' + status };
    return { kind: 'ok' };
  }
  /* the engine answers a refusal with a 4xx and its own word ({ ok:false, error }): a refusal, not an exception */
  if (status >= 400 && status < 500 && b && b.ok === false) return { kind: 'refused', reason: String(b.error || 'refused') };
  const code = b && (b.code || b.error_code) ? String(b.code || b.error_code) : 'http_' + status;
  const msg = b ? String(b.message || b.msg || b.error || '') : '';
  if (status === 401 || status === 403 || code === '42501') return { kind: 'denied', reason: code + ' ' + msg.slice(0, 80) };
  if (code === 'P0001' || /^PT\d/.test(code) || code === 'PGRST') return { kind: 'refused', reason: (msg || code).slice(0, 120) };
  if (hostile && CAST_STATES.has(code)) return { kind: 'cast', reason: code };
  /* a raise the server writes on purpose with its own code is a refusal; anything else is an exception */
  if (/^P0\d{3}$/.test(code) || /^HR/.test(code)) return { kind: 'refused', reason: (code + ' ' + msg).slice(0, 120) };
  return { kind: 'error', reason: code + ' ' + msg.split('\n')[0].slice(0, 200) };
}

/** A finding's signature (dedupe): the call and the error's shape with numbers and ids blanked. */
export function signatureOf(name, reason) {
  return name + ' :: ' + String(reason).replace(/"[^"]*"/g, '"…"').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '<id>').replace(/\d+/g, 'N').slice(0, 200);
}

/** A seeded PRNG (mulberry32), so a run's choices repeat from its seed. */
export function rngOf(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
