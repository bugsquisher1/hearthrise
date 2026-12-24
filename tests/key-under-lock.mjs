#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/key-under-lock.mjs — A SECOND PRESS OF ONE KEY ANSWERS THE FIRST, EVEN WHEN IT WAITED ON THE HERO'S LOCK
//   (supabase/migrations/2027-04-19-key-under-lock.sql; lane/c-audit-db-fixes, 2026-11-13: the whole-game audit's P1).
//
//   node tests/key-under-lock.mjs            the guard
//   node tests/key-under-lock.mjs --mutate   every planted defect must turn its arm red
//
// THE HOLE. A verb that reads its key (hr_intent_replay) only BEFORE it takes the hero's lock, pays through hr_apply on that key, and
// writes its effect itself after hr_apply. Two presses of one key: the second's read runs while the first still holds the lock (no row),
// it waits, then re-quotes under the lock and calls hr_apply with the now-decided key; hr_apply answers { ok, replayed } and charges
// nothing, and the verb writes its effect again. Measured on the replayed chain before the fix: hr_scaled_hunt_buy banked 12 h with no
// gold and no ledger row.
// HOW A ONE-BACKEND DATABASE PLAYS IT. PGlite has no second connection, so the second press is played as what it RUNS after the lock it
// waited on: the live body with its key read before the lock cut out (that read ran before the first press committed and saw nothing),
// installed as a throwaway function inside the arm's rolled-back transaction, called on the same key after the first press.
//
// ARMS (the real replayed chain, PGlite)
//   (KL-SCALED, hr_scaled_hunt_buy's second press, left with the scaled hunts: 1072-retire-tier-chain.sql drops the verb; KL-AGAIN still
//    reads its body at FILE's own place, where it stands)
//   KL-HEARTH   hr_hearth_burn: press A burns a named fuel (two in the bag); the second press after the lock lights no flame, writes no
//               square line, keeps the second fuel and pays no Inner Flame XP
//   KL-TIME     hr_time_buy (1058-hunting-blocks.sql, the money verb that replaced the stamina refill and copies its house pattern) on a
//               FLAT table (growth_num = growth_den, a row hr_time_blocks accepts; the x1.5 price would hide the hole): the second press
//               after the lock adds no stamina and charges nothing. (KL-STAMINA, the refill's own arm, retired with the refill's client
//               grant in 1058: its body stays owner-only for 1009's self-check, and KL-CLASS still reads its shape while it exists.)
//   KL-CLASS    every SECURITY DEFINER function on the chain that reads its key before its first lock and pays through hr_apply after it
//               reads the key again between that lock and hr_apply, or is on SAFE_BY_STATE with the check, after the lock, that refuses
//               a second press before hr_apply (that check still in its body); a SAFE_BY_STATE entry that no longer has the shape is stale.
//               A verb with no lock before hr_apply must end on hr_apply's `replayed` answer instead.
//   KL-AGAIN    a second apply of the file AT ITS OWN PLACE in the chain (a boot up to it: 1058-hunting-blocks.sql later revokes the
//               refill this file grants, so a chain-end re-apply re-grants a retired door) is byte-identical (schema, the three bodies
//               and grants, hr_companion_grant's ACL, the client baseline), and its §0 pins refuse a body another file moved
//   KL-BANK     hr_bank_move and hr_bank_move_many (1129-press-keys-hold.sql; the pre-EA Security review 2026-12-04 Part A F3): no hr_apply,
//               the same hole by another road. Each read its key only before the hero's row and wrote its decision `on conflict do
//               nothing` after the move, so the second press after the lock moved the stack again (100 more ore into Storage) and the
//               bulk one answered `insufficient_item` for a press that had landed. The second press after the lock moves nothing (bag,
//               Storage, journal) and answers the first press's decision, word for word
//   KL-KEYED    THE CLASS, DERIVED FROM THE CHAIN END (1130-keys-under-lock.sql; lane/keys-under-lock, 2026-12-04). F3 was one verb of 56
//               that read their key through hr_intent_replay only before their first lock (or took none), acted, and wrote their decision
//               `on conflict do nothing`. 1130 makes the helper CLAIM the key's own lock before it reads, with a try (KEY-HOLD): a key
//               another open press holds answers intent_in_flight at once, so every such read is made with the key held and nothing
//               ever waits on a key (a WAIT in the helper is red here too: it would let a client stall the server's never-wait sweeps).
//               The census reads every function on the chain end that reads a key (a call of hr_intent_replay, or a select from
//               player_intents), triggers aside, and needs each to be one of:
//                 HELD        its first key read is the helper's, the helper claims the key before it reads, and the body STOPS on
//                             that read's answer (returns or raises when it is not null: the in-flight refusal must end the press)
//                 CLAIMS      it (or a function it hands its key to) claims the key atomically after its first read: insert ...
//                             on conflict do nothing / if not found, or hr_apply, which claims under its lock
//                 UNDER_LOCK  it reads its key again after its first lock (2027-04-19-key-under-lock.sql's house rule)
//                 READ_ONLY   it writes nothing (hr_press_decided: the edge's early answer)
//                 IN_CALLER   no client or engine role may call it, and every caller calls it after that caller's own first lock
//               anything else is red, and a helper that no longer holds the key is red with the list of verbs it exposes (the same
//               census with the hold taken out: the class before 1130). A census that reads nothing, or that no longer finds the
//               KL-RACE verbs in the class, is a CONTROL red. `--census` prints every verdict.
//   KL-RACE     THE RACED PRESS, GENERALISED FROM KL-BANK, on verbs of the class that move gold or goods: hr_farm_upgrade_plot (gold),
//               hr_farm_harvest (crops to the bag), hr_farm_plant (a seed spent), hr_login_claim (a reward item). Press A; this backend
//               then holds A's key (pg_locks: a press of the key while A is open cannot claim it). Press B, the one that raced A, is the
//               body as the helper lets it run, derived from the helper's own text (raced()): with the try, its FIRST key read answers
//               what the helper answers for a held key (that answer read from the helper's body); with a wait, it ran after A
//               committed, whole; with neither, every key read before the verb's own first lock ran before A committed and answers
//               nothing. B moves nothing (plots, tier, bag, Storage, purse, company XP, progress, versions, journal, keys) and answers
//               the held-key refusal (or, waiting, A's decision); then B's re-ask, the whole body after A, answers A's stored decision
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-11, step "Key under lock — a second press of one key moves nothing (scaled hours, the Hearth, stamina) and the class census"):
//  A SECOND PRESS OF ONE KEY ANSWERS THE FIRST, UNDER THE LOCK (2027-04-19-key-under-lock.sql, lane/c-audit-db-fixes): the audit's P1.
//  hr_scaled_hunt_buy, hr_hearth_burn and hr_stamina_refill read their key only before hr_hunt_lock, so a second press that waited on
//  the lock reached hr_apply with a decided key (ok, replayed, nothing charged) and banked hours / lit a town flame / refilled stamina
//  free. The second press is played as the body it runs after the lock; KL-CLASS holds every definer verb of that shape to a read under
//  its lock or a named check that refuses the second press. KL-TIME holds hr_time_buy (the hunting block that replaced the refill,
//  1058-hunting-blocks.sql) to the same; KL-AGAIN re-applies the file at its own place. --mutate restores each old body (and drops a safe
//  verb's check): 8 mutants, KL-BANK's two among them (each Storage verb without its read under the lock, 1129). 1130 adds eight: the
//  helper without its claim (KL-KEYED and KL-RACE each), the helper waiting on the key instead of trying it, a held verb that goes on
//  past the helper's answer (KL-KEYED and KL-RACE each), a held verb reading player_intents itself before its lock, a NEW keyed verb
//  planted without the rule, and the member apply's internal prize probe made callable by clients.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';

const MUTATE = process.argv.includes('--mutate');
const CENSUS = process.argv.includes('--census');
/* `--only=KL-RACE,KL-KEYED`: those arms alone (a quick look; the guard is the whole run) */
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice('--only='.length).split(',').filter(Boolean);
const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
const { one, q, inTx, UIDS } = H;
const UID = UIDS[0];
const HOUR = 3600000;
const FILE = '2027-04-19-key-under-lock.sql';
const ARMS = ['KL-HEARTH', 'KL-TIME', 'KL-CLASS', 'KL-AGAIN', 'KL-BANK', 'KL-KEYED', 'KL-RACE'];

/* ── THE KEYED-VERB CENSUS (KL-KEYED; 1130-keys-under-lock.sql) ─────────────────────────────────────────────────────────────────────
   Pure: it reads function bodies (prosrc), never runs one, so the same reading judges the chain end and a planted mutant. */
/* The helper's claim: the key's own lock, TRIED after its null guard and before its read, a held key answered at once (1130's §4(b)
   reads the same text). The lock's key is hr_hunt_restock's ('hr:intent:<user>:<key>', 2027-02-21-hunt-carry-in.sql). */
export const HOLD = "  if not pg_try_advisory_xact_lock(hashtextextended('hr:intent:' || p_uid::text || ':' || p_idem::text, 0)) then\n"
  + "    return jsonb_build_object('ok', false, 'error', 'intent_in_flight');\n  end if;\n";
const LOCK_KEY = String.raw`hashtextextended\(\s*'hr:intent:'\s*\|\|\s*p_uid::text\s*\|\|\s*':'\s*\|\|\s*p_idem::text\s*,\s*0\s*\)`;
const TRY_RE = new RegExp(String.raw`if\s+not\s+pg_try_advisory_xact_lock\(\s*` + LOCK_KEY + String.raw`\s*\)\s+then\s+return\s+(jsonb_build_object\([^;]*\))\s*;\s*end\s+if\s*;`, 'i');
const WAIT_RE = new RegExp(String.raw`\bpg_advisory_xact_lock\(\s*` + LOCK_KEY + String.raw`\s*\)`, 'i');
const NULL_GUARD = 'if p_uid is null or p_idem is null then return null; end if;';
/* A lock statement (a try-lock counts: it holds what it gets), as KL-CLASS reads one, plus share locks and LOCK TABLE. */
const LOCK_SRC = String.raw`\bpg_(?:try_)?advisory_xact_lock\s*\(|\bhr_hunt_lock\(|\bfor\s+(?:no\s+key\s+)?update\b|\bfor\s+(?:key\s+)?share\b|\block\s+table\b`;
const READ_SRC = String.raw`\bfrom\s+public\.player_intents\b`;
const CLAIM_SRC = String.raw`insert\s+into\s+public\.player_intents\b[^;]*?on\s+conflict[^;]*?do\s+nothing\s*;\s*if\s+not\s+found\b`;
const CALL_SRC = String.raw`public\.([a-z_][a-z0-9_]*)\s*\(`;
const WRITES = /\binsert\s+into\s+public\.|\bupdate\s+public\.|\bdelete\s+from\s+public\./i;
const stripSql = (s) => String(s).replace(/\r/g, '').replace(/--[^\n]*/g, '');
const blankSql = (s) => String(s).replace(/\r/g, '').replace(/--[^\n]*/g, (m) => ' '.repeat(m.length));
const normSql = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const isDelete = (s, at) => /delete\s*$/i.test(s.slice(Math.max(0, at - 12), at));

/** The balanced contents of the paren group opening at `open` (quoted text opaque). */
function parenBody(src, open) {
  let depth = 0, quote = false;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) { if (c === "'") { if (src[i + 1] === "'") i++; else quote = false; } continue; }
    if (c === "'") { quote = true; continue; }
    if (c === '(') depth++;
    else if (c === ')') { depth--; if (depth === 0) return src.slice(open + 1, i); }
  }
  return '';
}
/** Top-level comma split (parens and quoted text opaque), each part whitespace-folded. */
function splitArgs(s) {
  const out = []; let depth = 0, quote = false, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) { cur += c; if (c === "'") { if (s[i + 1] === "'") cur += s[++i]; else quote = false; } continue; }
    if (c === "'") { quote = true; cur += c; continue; }
    if (c === '(') depth++; else if (c === ')') depth--;
    if (c === ',' && depth === 0) { out.push(normSql(cur)); cur = ''; continue; }
    cur += c;
  }
  if (normSql(cur)) out.push(normSql(cur));
  return out;
}

/** How this hr_intent_replay body holds the key before it reads: { mode: 'try', refusal } (1130: a held key answers `refusal`, the
    SQL expression it returns), { mode: 'wait' } (it waits on the key), or { mode: null } (it reads with nothing held). */
export function helperHolds(src) {
  const s = stripSql(src), read = s.search(new RegExp(READ_SRC, 'i')), guard = s.indexOf(NULL_GUARD);
  const before = (at) => at >= 0 && read > at && guard >= 0 && guard < at;
  const t = TRY_RE.exec(s);
  if (t && before(t.index)) return { mode: 'try', refusal: t[1] };
  const w = WAIT_RE.exec(s);
  if (w && before(w.index) && !/pg_try_advisory_xact_lock\(\s*$/i.test(s.slice(0, w.index))) return { mode: 'wait' };
  return { mode: null };
}

/** Does the body stop on its FIRST helper read's answer (return or raise when it is not null)? The in-flight refusal must end a press:
    a body that only stops on intent_mismatch and goes on would run while another press holds the key. */
function stopsOnFirstRead(s) {
  const k = s.indexOf('hr_intent_replay(');
  if (k < 0) return false;
  const open = s.indexOf('(', k), body = parenBody(s, open), after = open + body.length + 2;
  /* `if public.hr_intent_replay(...) is not null then return|raise` */
  if (/if\s+(?:public\.)?$/i.test(s.slice(Math.max(0, k - 20), k))) return /^\s*is\s+not\s+null\s+then\s+(?:return|raise)\b/i.test(s.slice(after));
  /* `v := public.hr_intent_replay(...)` or `select public.hr_intent_replay(...) into v` */
  const assign = /([a-z_][a-z0-9_]*)\s*:=\s*(?:public\.)?$/i.exec(s.slice(Math.max(0, k - 60), k));
  const into = /^\s*into\s+([a-z_][a-z0-9_]*)/i.exec(s.slice(after));
  const v = assign ? assign[1] : into ? into[1] : null;
  if (!v) return false;
  const tail = s.slice(after, after + 900);
  const stop = new RegExp(String.raw`if\s+` + v + String.raw`\s+is\s+not\s+null\s+then\s+(?:(?:return|raise)\b|if\b[\s\S]{0,400}?\breturn\b[\s\S]{0,400}?end\s+if\s*;\s*(?:return|raise)\b)`, 'i');
  return stop.test(tail);
}

/** The overload of `name` a call with `n` arguments reaches, never the calling body itself (`self`, its signature): the one with exactly
    n parameters, else one with more (defaults fill the rest). (sec-fix-b's 1130-unlock-shown-price.sql: the six-argument hr_unlock_buy
    hands its key to the five-argument one, which claims it.) */
function overloadOf(byName, name, n, self) {
  const arity = (sig) => { const a = sig.slice(sig.indexOf('(') + 1, sig.lastIndexOf(')')).trim(); return a ? a.split(',').length : 0; };
  const fs = (byName.get(name) || []).filter((f) => f.sig !== self);
  return fs.find((f) => arity(f.sig) === n) || fs.find((f) => arity(f.sig) > n) || null;
}

/** Every function that takes a lock, or calls one that does (the helper aside: its lock is the hold, judged on its own). */
function lockerSet(byName) {
  const lockers = new Set();
  for (const [n, fs] of byName) if (n !== 'hr_intent_replay' && fs.some((f) => new RegExp(LOCK_SRC, 'i').test(f.s))) lockers.add(n);
  for (let grew = true; grew;) {
    grew = false;
    for (const [n, fs] of byName) {
      if (lockers.has(n) || n === 'hr_intent_replay') continue;
      if (fs.some((f) => [...f.s.matchAll(new RegExp(CALL_SRC, 'gi'))].some((m) => lockers.has(m[1].toLowerCase())))) { lockers.add(n); grew = true; }
    }
  }
  return lockers;
}

/** THE CENSUS. rows: { name, sig, src, ret, callable } of every public function. `held` overrides the helper's own answer (the class
    before the hold is the census with held: false). Returns { held, rows: [{ name, sig, verdict, why, events }] }. */
export function keyCensus(rows, { held: forced } = {}) {
  const byName = new Map();
  for (const r of rows) { if (!byName.has(r.name)) byName.set(r.name, []); byName.get(r.name).push({ ...r, s: stripSql(r.src) }); }
  const helper = (byName.get('hr_intent_replay') || [])[0];
  const hold = helper ? helperHolds(helper.src) : { mode: null };
  const held = forced !== undefined ? forced : hold.mode !== null;
  const lockers = lockerSet(byName);
  const keyed = new Set([...byName].filter(([n, fs]) => n !== 'hr_intent_replay'
    && fs.some((f) => /hr_intent_replay\(|public\.player_intents\b|public\.hr_apply\(/i.test(f.s))).map(([n]) => n));
  const memo = new Map();
  /* the ordered key events of one body: LOCK, RH (a read through the helper), RD (a select from player_intents), CLAIM (an atomic
     claim, or hr_apply, which claims under its lock). A call of a locker is a LOCK where it is called; a keyed function handed this
     body's key brings its own events there. */
  function events(f, depth, stack) {
    if (memo.has(f.sig)) return memo.get(f.sig);
    if (stack.has(f.sig) || depth > 4) return [];
    stack.add(f.sig);
    const s = f.s, ev = [];
    let m;
    for (const x of s.matchAll(new RegExp(LOCK_SRC, 'gi'))) ev.push({ at: x.index, k: 'LOCK' });
    for (let k = s.indexOf('hr_intent_replay('); k >= 0; k = s.indexOf('hr_intent_replay(', k + 1)) {
      ev.push({ at: k, k: 'RH', key: splitArgs(parenBody(s, s.indexOf('(', k)))[2] || '' });
    }
    for (const x of s.matchAll(new RegExp(READ_SRC, 'gi'))) {
      if (isDelete(s, x.index)) continue;
      const km = /intent_id\s*=\s*([^\s;)]+)/i.exec(s.slice(x.index, x.index + 400));
      ev.push({ at: x.index, k: 'RD', key: km ? normSql(km[1]) : '' });
    }
    for (const x of s.matchAll(new RegExp(CLAIM_SRC, 'gi'))) ev.push({ at: x.index, k: 'CLAIM' });
    for (let a = s.indexOf('public.hr_apply('); a >= 0; a = s.indexOf('public.hr_apply(', a + 1)) ev.push({ at: a, k: 'CLAIM', via: 'hr_apply' });
    const keys = new Set(ev.filter((e) => e.key).map((e) => e.key));
    const re = new RegExp(CALL_SRC, 'gi');
    while ((m = re.exec(s))) {
      const g = m[1].toLowerCase();
      if (g === 'hr_intent_replay' || g === 'hr_apply' || g === 'hr_hunt_lock') continue;
      const isLock = lockers.has(g), isKeyed = keyed.has(g);
      if (!isLock && !isKeyed) continue;
      const args = splitArgs(parenBody(s, s.indexOf('(', m.index)));
      const callee = overloadOf(byName, g, args.length, f.sig);
      if (!callee) continue;   // the body calling itself (no other overload of its name)
      const passes = isKeyed && args.some((x) => keys.has(x));
      if (passes) for (const e of events(callee, depth + 1, stack)) ev.push({ at: m.index + (e.at + 1) / 1e7, k: e.k, via: g });
      else if (isLock) ev.push({ at: m.index, k: 'LOCK', via: g });
    }
    ev.sort((a, b) => a.at - b.at);
    stack.delete(f.sig);
    memo.set(f.sig, ev);
    return ev;
  }
  /* who calls whom, and where that caller's own first lock is (IN_CALLER) */
  const callers = new Map();
  for (const [, fs] of byName) for (const f of fs) {
    for (const x of f.s.matchAll(new RegExp(CALL_SRC, 'gi'))) {
      const g = x[1].toLowerCase();
      if (g === f.name) continue;
      if (!callers.has(g)) callers.set(g, []);
      callers.get(g).push({ f, at: x.index });
    }
  }
  const out = [];
  for (const [n, fs] of byName) {
    if (n === 'hr_intent_replay') continue;
    for (const f of fs) {
      if (f.ret === 'trigger') continue;
      const own = f.s.includes('hr_intent_replay(') || [...f.s.matchAll(new RegExp(READ_SRC, 'gi'))].some((x) => !isDelete(f.s, x.index));
      if (!own) continue;
      const ev = events(f, 0, new Set());
      const i0 = ev.findIndex((e) => e.k === 'RH' || e.k === 'RD');
      const l0 = ev.findIndex((e) => e.k === 'LOCK');
      const writes = WRITES.test(f.s) || ev.some((e) => e.k === 'CLAIM')
        || [...f.s.matchAll(new RegExp(CALL_SRC, 'gi'))].some((x) => keyed.has(x[1].toLowerCase()));
      const inCaller = !f.callable && (callers.get(n) || []).length > 0 && (callers.get(n) || []).every(({ f: c, at }) => {
        const cl = events(c, 0, new Set()).find((e) => e.k === 'LOCK');
        return cl && cl.at < at;
      });
      let verdict, why;
      if (i0 >= 0 && ev[i0].k === 'RH' && held) {
        [verdict, why] = stopsOnFirstRead(f.s) ? ['HELD', 'its first key read is the helper\'s, made with the key claimed']
          : ['RED', 'reads its key through the helper but goes on past a non-null answer (the in-flight refusal must end the press)'];
      }
      else if (i0 >= 0 && ev.slice(i0 + 1).some((e) => e.k === 'CLAIM')) [verdict, why] = ['CLAIMS', 'claims its key atomically after its first read'];
      else if (l0 >= 0 && ev.slice(l0 + 1).some((e) => e.k === 'RH' || e.k === 'RD')) [verdict, why] = ['UNDER_LOCK', 'reads its key again after its first lock'];
      else if (!writes) [verdict, why] = ['READ_ONLY', 'writes nothing'];
      else if (inCaller) [verdict, why] = ['IN_CALLER', 'callable by no client or engine role, and called only under its callers\' locks'];
      else [verdict, why] = ['RED', l0 < 0 ? 'reads its key and takes no lock, and claims nothing' : 'reads its key only before its first lock, and claims nothing'];
      out.push({ name: n, sig: f.sig, verdict, why, events: ev.map((e) => e.k + (e.via ? '<' + e.via + '>' : '')).join(' ') });
    }
  }
  return { held, hold, rows: out.sort((a, b) => a.sig.localeCompare(b.sig)) };
}
const censusRows = (db) => q(db, `select p.oid::regprocedure::text as sig, p.proname as name, p.prosrc as src, p.prorettype::regtype::text as ret,
    has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute')
    or coalesce((select has_function_privilege('hr_engine', p.oid, 'execute') where exists (select 1 from pg_roles where rolname = 'hr_engine')), false) as callable
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'`);
/* The verbs KL-RACE plays (each must be in the class the hold closes, or the race proves nothing about it). */
const RACE_SIGS = Object.freeze({
  upgrade: 'public.hr_farm_upgrade_plot(integer,uuid,integer)',
  harvest: 'public.hr_farm_harvest(integer,integer,uuid)',
  plant: 'public.hr_farm_plant(integer,integer,text,uuid)',
  login: 'public.hr_login_claim(integer,uuid)',
});

/* THE PRESS THAT RACED A FIRST PRESS STILL OPEN, AS THE HELPER LETS IT RUN (KL-RACE; afterLock generalised, derived from the helper's
   own text). PGlite is one backend, so a key this session holds is never refused to it: the race is played by installing the body the
   racing press runs, as public.<as>, after the first press. Returns { mode, n }:
     'try'   (1130) its FIRST key read is refused: that read answers what the helper answers for a held key (the expression read from
             the helper's body, public.hr__kl_held), and the body must stop there
     'wait'  it waited on the key at its first read until the first press committed: it runs whole
     'whole' the re-ask after the first press committed (`again`): the body as it is
     null    no claim: the first lock it meets is the verb's own (a lock statement or a call of a function that takes one), and each of
             its n key reads before it ran before the first press committed and saw nothing (public.hr__kl_unread) */
async function raced(db, sig, as, again = false) {
  const fns = await censusRows(db);
  const byName = new Map();
  for (const r of fns) { if (!byName.has(r.name)) byName.set(r.name, []); byName.get(r.name).push({ ...r, s: stripSql(r.src) }); }
  const helper = (byName.get('hr_intent_replay') || [])[0];
  const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [sig])).replace(/\r/g, '');
  const head = 'FUNCTION public.' + sig.slice('public.'.length, sig.indexOf('(')) + '(';
  if (def.split(head).length !== 2) throw new Error('harness: the header of ' + sig + ' is not found once');
  const body = def.replace(head, () => 'FUNCTION public.' + as + '(');
  const hold = helper ? helperHolds(helper.src) : { mode: null };
  if (again) { await db.exec(body); return { mode: 'whole', n: 0 }; }
  if (hold.mode === 'wait') { await db.exec(body); return { mode: 'wait', n: 0 }; }
  if (hold.mode === 'try') {
    const k = blankSql(body).indexOf('public.hr_intent_replay(');
    if (k < 0) throw new Error('harness: ' + sig + ' reads no key through the helper');
    await db.exec(`create or replace function public.hr__kl_held(uuid, integer, uuid, text) returns jsonb language sql as $h$ select ${hold.refusal} $h$`);
    await db.exec(body.slice(0, k) + 'public.hr__kl_held(' + body.slice(k + 'public.hr_intent_replay('.length));
    return { mode: 'try', n: 1, refusal: await one(db, `select ${hold.refusal} as v`) };
  }
  const lockers = lockerSet(byName), blank = blankSql(body);
  let first = Infinity;
  const lm = new RegExp(LOCK_SRC, 'i').exec(blank);
  if (lm) first = lm.index;
  for (const x of blank.matchAll(new RegExp(CALL_SRC, 'gi'))) if (lockers.has(x[1].toLowerCase()) && x.index < first) first = x.index;
  if (first === Infinity) first = body.length;
  let out = '', from = 0, n = 0;
  for (let k = blank.indexOf('public.hr_intent_replay(', 0); k >= 0 && k < first; k = blank.indexOf('public.hr_intent_replay(', k + 1)) {
    out += body.slice(from, k) + 'public.hr__kl_unread(';
    from = k + 'public.hr_intent_replay('.length;
    n++;
  }
  if (!n) throw new Error('harness: ' + sig + ' has no key read before its first lock');
  await db.exec("create or replace function public.hr__kl_unread(uuid, integer, uuid, text) returns jsonb language sql as 'select null::jsonb'");
  await db.exec(out + body.slice(from));
  return { mode: null, n };
}
const keyHeld = async (db, uid, key) => (await one(db, `select exists (select 1 from pg_locks l, (select hashtextextended('hr:intent:' || $1 || ':' || $2, 0) as h) k
    where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.granted and l.objsubid = 1
      and l.classid = ((k.h >> 32) & 4294967295)::oid and l.objid = (k.h & 4294967295)::oid) as v`, [uid, key])) === true;
const SIG = Object.freeze({
  /* (FILE restates it; 1072-retire-tier-chain.sql drops it later in the chain: KL-AGAIN's alone) */
  scaled: 'public.hr_scaled_hunt_buy(integer,text,integer,bigint,uuid)',
  hearth: 'public.hr_hearth_burn(integer,text,uuid)',
  time: 'public.hr_time_buy(text,integer,bigint,uuid)',
  /* KL-BANK's (1129-press-keys-hold.sql) */
  bank: 'public.hr_bank_move(integer,text,bigint,text,uuid,text)',
  many: 'public.hr_bank_move_many(integer,jsonb,uuid)',
});
/* Their first key reads and first locks (the texts afterLock cuts and orders by), and the reads 1129 put under the lock (their mutants). */
const BANK = Object.freeze({
  read: "select public.hr_intent_replay(v_uid, p_slot, p_idem, 'bank_' || p_dir) into v_cached;",
  lock: 'where user_id = v_uid and slot = p_slot for update;',
  under: "  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, 'bank_' || p_dir);\n  if v_cached is not null then\n"
    + "    return case when v_cached ->> 'error' = 'intent_mismatch' then public.hr_note_rejection('bank_move', p_slot, v_cached) else v_cached end; end if;\n",
});
const MANY = Object.freeze({
  read: 'v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);',
  lock: 'v_s := public.hr_hunt_lock(v_uid, p_slot);',
  under: '  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);\n  if v_cached is not null then\n'
    + "    return case when v_cached ->> 'error' = 'intent_mismatch' then public.hr_note_rejection(c_verb, p_slot, v_cached) else v_cached end; end if;\n",
});
/* The one key read (1130-keys-under-lock.sql restates it with the hold). */
const HELPER = 'public.hr_intent_replay(uuid,integer,uuid,text)';
/* The three bodies FILE restates, read by KL-AGAIN at its own place in the chain. */
const FILE_SIGS = Object.freeze([SIG.scaled, SIG.hearth, 'public.hr_stamina_refill(integer,bigint,uuid)']);
const READ = 'v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);';
const LOCK = 'perform public.hr_hunt_lock(v_uid, p_slot);';

/* THE VERBS WITH THE SHAPE THAT ARE SAFE WITHOUT A SECOND READ: the first press's own committed row (or open hunt) refuses the second
   under the lock, before hr_apply. `check` must stay in the body after the lock; drop the entry the day the verb reads under its lock. */
const SAFE_BY_STATE = Object.freeze({
  hr_title_buy: { check: "'title_owned'", why: 'the title row the first press wrote refuses the second' },
  hr_house_dummy_unlock: { check: "'already_owned'", why: 'the account_house_dummy row the first press wrote refuses the second' },
  hr_store_buyback: { check: "'buyback_gone'", why: 'the sale the first press bought back is off the list the second reads under the account\'s sale key' },
  hr_hero_rename: { check: "'same_name'", why: 'the name the first press wrote is the name the second asks for' },
  hr_hero_colors_set: { check: "'colors_same'", why: 'the colours the first press wrote are the colours the second asks for' },
  hr_training_start: { check: 'public.hr_hunt_enter_for(', why: 'the session the first press opened refuses the second (busy / hunt_open)' },
  hr_boss_call: { check: "v_r := jsonb_build_object('ok', false, 'error', 'party_hunting', 'hunt', v_c.hunt_id);", why: 'the hunt the first press opened refuses the second, a party\'s before its Start (2130-party-start-rules.sql party_hunting)' },
  hr_hunt_preset_apply: { check: "if v_delta <> '{}'::jsonb then", why: 'equips the hero\'s own items; the second press finds them worn and calls no hr_apply' },
});

const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
const purseOf = async (db) => Number(await one(db, 'select public.hr_purse_of($1::uuid)::text', [UID]));
const rowsOf = async (db, like) => Number(await one(db, 'select count(*)::text from public.player_ledger where user_id = $1 and intent like $2', [UID, like]));
async function press(db, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await asUser(db, UID);
  /* a press that throws is reported as itself: the reset below would only add "transaction is aborted" */
  let v;
  try { v = await one(db, sql, params); } catch (e) { throw new Error('the press threw: ' + String(e && e.message).split('\n')[0].slice(0, 300)); }
  await asUser(db, '');
  return v;
}
async function hero(db, M, o) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [UID]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'key-under-lock') on conflict (user_id) do nothing`, [UID]);
  await H.character(db, M, UID, o);
}

/* THE SECOND PRESS AFTER THE LOCK: the live body, its FIRST key read (the one before the lock) cut out, installed as public.<as>.
   `read` and `lock` are the texts of that read and of the first lock (the hr_apply verbs' READ and LOCK unless named). */
async function afterLock(db, sig, as, read = READ, lockText = LOCK) {
  const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [sig])).replace(/\r/g, '');
  const head = 'FUNCTION public.' + sig.slice('public.'.length, sig.indexOf('(')) + '(';
  if (def.split(head).length !== 2) throw new Error('harness: the header of ' + sig + ' is not found once');
  const body = def.replace(head, () => 'FUNCTION public.' + as + '(');
  const at = body.indexOf(read), lock = body.indexOf(lockText);
  if (at < 0 || lock < 0 || at > lock) throw new Error('harness: ' + sig + ' has no key read before its lock');
  const end = body.indexOf('end if;', at) + 'end if;'.length;
  await db.exec(body.slice(0, at) + body.slice(end));
}

const DB_ARMS = {
  'KL-HEARTH': async (db, M) => {
    const bad = [];
    /* a named fuel asks no Level (1155); its old skill and the catalogue's req_lv left with it (1162) */
    const [fuel] = await q(db, 'select item_id from public.hr_hearth_named order by item_id limit 1');
    if (!fuel) return ['harness: hr_hearth_named is empty'];
    await hero(db, M, { inv: { [fuel.item_id]: 2 } });
    const k = crypto.randomUUID();
    const snap = async () => JSON.stringify((await q(db, `select
        (select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2)::int as fuel,
        (select count(*) from public.hearth_flames where user_id = $1)::int as flames,
        (select count(*) from public.chat_messages where from_id = $1 and channel = 'system')::int as lines,
        (select coalesce(sum(xp), 0) from public.player_skills where user_id = $1 and slot = 0)::text as xp,
        (select count(*) from public.player_ledger where user_id = $1 and intent like 'hearth\\_burn:%')::int as rows`, [UID, fuel.item_id]))[0]);
    const a = await press(db, 'select public.hr_hearth_burn(0, $1, $2::uuid) as r', [fuel.item_id, k]);
    const s1 = await snap(), o1 = JSON.parse(s1);
    if (!a || a.ok !== true || o1.fuel !== 1 || o1.flames !== 1 || o1.rows !== 1) return ['harness: press A answered ' + JSON.stringify(a).slice(0, 160) + ' to ' + s1];
    await afterLock(db, SIG.hearth, 'hr__kl_hearth');
    const b = await press(db, 'select public.hr__kl_hearth(0, $1, $2::uuid) as r', [fuel.item_id, k]);
    const s2 = await snap();
    if (s2 !== s1) bad.push('the second press of one key, run after the lock it waited on, moved ' + s1 + ' to ' + s2 + ' (a flame for the town with no fuel spent)');
    else if (!b || b.ok !== true) bad.push('the second press after the lock answered ' + JSON.stringify(b).slice(0, 160) + ', want the first press\'s decision (ok)');
    return bad;
  },

  'KL-TIME': async (db, M) => {
    const bad = [];
    await hero(db, M, { gold: 1000000, inv: {} });
    /* A FLAT TABLE (the server accepts growth_num = growth_den): the second press quotes the first's price, so only the key stops it. */
    await db.query("update public.hr_time_blocks set growth_num = growth_den where kind = 'hunt'");
    await db.query('update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1 and slot = 0', [UID]);
    const quote = await one(db, "select public.hr_time_quote($1::uuid, 0, 'hunt') as v", [UID]);
    if (!quote || quote.available !== true) return ['harness: no block on an empty pool: ' + JSON.stringify(quote)];
    const k = crypto.randomUUID();
    const snap = async () => JSON.stringify({ purse: await purseOf(db), ms: Number(await one(db, 'select stamina_ms::text from public.player_state where user_id = $1 and slot = 0', [UID])),
      rows: await rowsOf(db, 'time\\_buy:%') });
    const a = await press(db, "select public.hr_time_buy('hunt', 0, $1, $2::uuid) as r", [quote.price, k]);
    const s1 = await snap(), next = await one(db, "select public.hr_time_quote($1::uuid, 0, 'hunt') as v", [UID]);
    if (!a || a.ok !== true || JSON.parse(s1).rows !== 1 || !next || next.price !== quote.price) {
      return ['harness: press A answered ' + JSON.stringify(a).slice(0, 120) + ' to ' + s1 + '; the next quote ' + JSON.stringify(next)];
    }
    await afterLock(db, SIG.time, 'hr__kl_time');
    const b = await press(db, "select public.hr__kl_time('hunt', 0, $1, $2::uuid) as r", [quote.price, k]);
    const s2 = await snap();
    if (s2 !== s1) bad.push('the second press of one key, run after the lock it waited on, moved ' + s1 + ' to ' + s2 + ' (a block with no gold)');
    else if (!b || b.ok !== true) bad.push('the second press after the lock answered ' + JSON.stringify(b).slice(0, 160) + ', want the first press\'s decision (ok)');
    return bad;
  },

  'KL-CLASS': async (db) => {
    const bad = [];
    const rows = await q(db, `select p.proname as name, p.prosrc as src from pg_proc p
                               where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.prosecdef
                                 and p.prosrc ~ 'hr_intent_replay[(]' and p.prosrc ~ 'public[.]hr_apply[(]' order by 1`);
    const LOCKS = /public\.hr_hunt_lock\(|pg_advisory_xact_lock\(|\bfor\s+update\b/i;
    const shaped = new Map();
    for (const r of rows) {
      const src = r.src.replace(/\r/g, '').replace(/--[^\n]*/g, '');
      const m = LOCKS.exec(src);
      const lock = m ? m.index : -1, read = src.indexOf('hr_intent_replay('), apply = src.indexOf('public.hr_apply(');
      if (read < 0 || apply < read || (lock >= 0 && lock < read)) continue;   // the key is read only under a lock already held: right
      /* THE SHAPE: the key read before any lock. With a lock before hr_apply, the cure is a second read between them; with none, hr_apply
         itself is the only serialisation, so its `replayed` answer must end the call. */
      const locked = lock >= 0 && lock < apply;
      const under = locked && src.indexOf('hr_intent_replay(', lock) > 0 && src.indexOf('hr_intent_replay(', lock) < apply;
      const ends = !locked && /'replayed'/.test(src.slice(apply));
      shaped.set(r.name, { src, lock: locked ? lock : apply, ok: under || ends, cure: locked ? 'read it again right after the lock' : 'end the call on hr_apply\'s replayed answer' });
    }
    if (!shaped.size) return ['CONTROL: no function on the chain reads its key before its lock and pays through hr_apply: the census reads nothing'];
    for (const [name, s] of shaped) {
      const safe = SAFE_BY_STATE[name];
      if (s.ok && safe) bad.push(name + ' answers a second press itself now: drop it from SAFE_BY_STATE (a stale entry is a standing permission)');
      else if (!s.ok && !safe) bad.push(name + ' reads its key before its lock and pays through hr_apply: ' + s.cure + ' (2027-04-19-key-under-lock.sql), or name the check that refuses its second press in SAFE_BY_STATE');
      else if (!s.ok && s.src.indexOf(safe.check, s.lock) < 0) bad.push(name + ' is safe by state only through ' + safe.check + ' after its lock, and its body no longer has it');
    }
    for (const name of Object.keys(SAFE_BY_STATE)) if (!shaped.has(name)) bad.push('SAFE_BY_STATE names ' + name + ', which no longer has the shape (or is gone): drop the entry');
    /* (the scaled purchase is KL-AGAIN's alone: 1072-retire-tier-chain.sql drops it before the chain's end, where this census reads) */
    for (const sig of [SIG.hearth, SIG.time]) if (!shaped.get(sig.slice('public.'.length, sig.indexOf('(')))) bad.push('CONTROL: ' + sig + ' is not in the census');
    return bad;
  },

  /* THE STORAGE VERBS (no hr_apply: they move the stack and write their decision themselves, after the hero's row and the depot's key) */
  'KL-BANK': async (db, M) => {
    const bad = [];
    const item = 'copper_ore';
    await hero(db, M, { inv: { [item]: 300 } });
    const snap = async () => JSON.stringify((await q(db, `select
        (select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2)::int as bag,
        (select qty from public.account_bank where user_id = $1 and item_id = $2)::int as storage,
        (select count(*) from public.player_ledger where user_id = $1 and intent like 'bank\\_%')::int as rows`, [UID, item]))[0]);
    for (const [sig, as, how, call] of [
      [SIG.bank, 'hr__kl_bank', BANK, (fn, k) => press(db, `select public.${fn}(0, $1, 100::bigint, 'deposit', $2::uuid) as r`, [item, k])],
      [SIG.many, 'hr__kl_bank_many', MANY, (fn, k) => press(db, `select public.${fn}(0, $1::jsonb, $2::uuid) as r`, [JSON.stringify([{ item, dir: 'deposit' }]), k])],
    ]) {
      const name = sig.slice('public.'.length, sig.indexOf('('));
      const k = crypto.randomUUID();
      const a = await call(name, k);
      const s1 = await snap();
      if (!a || a.ok !== true) return ['harness: ' + name + '\'s first press answered ' + JSON.stringify(a).slice(0, 160) + ' to ' + s1];
      await afterLock(db, sig, as, how.read, how.lock);
      const b = await call(as, k);
      const s2 = await snap();
      if (s2 !== s1) bad.push(name + ': the second press of one key, run after the lock it waited on, moved ' + s1 + ' to ' + s2 + ' (the stack moved twice)');
      else if (JSON.stringify(b) !== JSON.stringify(a)) bad.push(name + ': the second press after the lock answered ' + JSON.stringify(b).slice(0, 160) + ', want the first press\'s decision ' + JSON.stringify(a).slice(0, 120));
    }
    return bad;
  },

  /* THE CLASS, DERIVED FROM THE CHAIN END (1130-keys-under-lock.sql): every function that reads a key reads it under a lock that holds
     the key, or claims it, or writes nothing, or runs only under its callers' locks. */
  'KL-KEYED': async (db) => {
    const bad = [];
    const rows = await censusRows(db);
    if (!rows.some((r) => r.name === 'hr_intent_replay')) return ['hr_intent_replay is gone: every keyed verb reads its key through it'];
    const live = keyCensus(rows), before = keyCensus(rows, { held: false });
    const exposed = before.rows.filter((r) => r.verdict === 'RED');
    const tally = (c) => Object.entries(c.rows.reduce((a, r) => ({ ...a, [r.verdict]: (a[r.verdict] || 0) + 1 }), {})).map(([k, v]) => k + ' ' + v).join(', ');
    if (CENSUS) for (const r of live.rows) console.log('  ' + r.verdict.padEnd(10) + ' ' + r.sig + '  [' + r.events.slice(0, 140) + ']');
    if (!live.held) {
      bad.push('hr_intent_replay no longer claims the key\'s lock after its null guard and before its read (' + normSql(HOLD) + '): ' + exposed.length
        + ' keyed verbs read their key only before their first lock with nothing under it, e.g. ' + exposed.slice(0, 8).map((r) => r.name).join(', '));
    } else {
      if (live.hold.mode === 'wait') {
        bad.push('hr_intent_replay WAITS on the key before it reads: a key a client holds (any press under the auto-buy key it can compute) would '
          + 'stall the server\'s never-wait sweeps and every hero they hold; claim it with a try and answer intent_in_flight (1130-keys-under-lock.sql)');
      }
      for (const r of live.rows) if (r.verdict === 'RED') {
        bad.push(r.sig + ' ' + r.why + ' [' + r.events.slice(0, 120) + ']: read it through hr_intent_replay (which holds the key), claim it atomically, '
          + 'or read it again under the lock (1130-keys-under-lock.sql)');
      }
    }
    if (live.rows.length < 50) bad.push('CONTROL: the census reads ' + live.rows.length + ' keyed functions, want 50 or more (a pattern stopped matching)');
    for (const sig of Object.values(RACE_SIGS)) {
      if (!exposed.some((r) => r.sig === sig.slice('public.'.length))) bad.push('CONTROL: ' + sig + ' (a KL-RACE verb) is not in the class the hold closes, so its race proves nothing about the class');
    }
    if (!bad.length) console.log('  KL-KEYED: ' + live.rows.length + ' functions read a key (' + tally(live) + '); without the claim ' + exposed.length + ' of them read it only before their first lock');
    return bad;
  },

  /* THE RACED PRESS on verbs of the class that move gold or goods (raced(): the body as the helper lets a press run while another holds
     its key), then its re-ask after the first press committed. */
  'KL-RACE': async (db, M) => {
    const bad = [];
    const [tier] = await q(db, `select plot_level, req_farm_level from public.hr_plot_tier where plot_level > 1 and gold_cost > 0 order by plot_level limit 1`);
    const [crop] = await q(db, `select c.crop_id, c.seed_item from public.hr_crops c where c.seed_item is not null order by c.base_hours, c.crop_id limit 1`);
    if (!tier || !crop) return ['harness: no priced plot tier or no seeded crop in the catalogue'];
    await hero(db, M, { gold: 50000000, premium: true, inv: { [crop.seed_item]: 4 } });
    /* the company's Farming at the tier's level, the account one tier below it, a ripe crop on plot 0 and plot 1 empty */
    await db.query(`insert into public.company_trade_xp as x (user_id, trade_id, xp) select $1, 'farming', l.xp from public.hr_trade_xp l where l.level = $2
                     on conflict (user_id, trade_id) do update set xp = excluded.xp`, [UID, Math.max(1, Number(tier.req_farm_level) || 1)]);
    await db.query(`insert into public.account_farm (user_id, plot_level, updated_at) values ($1, $2, now())
                     on conflict (user_id) do update set plot_level = excluded.plot_level`, [UID, Number(tier.plot_level) - 1]);
    await db.query(`insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by)
                     values ($1, 0, $2, now() - interval '1000 hours', '{}', 0, 0) on conflict (user_id, plot_idx) do update set crop_id = excluded.crop_id,
                     planted_at = excluded.planted_at, waterings = '{}', regrow_count = 0`, [UID, crop.crop_id]);
    await db.query('delete from public.account_farm_plots where user_id = $1 and plot_idx = 1', [UID]);
    const snap = async () => JSON.stringify((await q(db, `select
        (select jsonb_agg(jsonb_build_array(f.plot_idx, f.crop_id, f.planted_at, f.waterings, f.regrow_count) order by f.plot_idx) from public.account_farm_plots f where f.user_id = $1) as plots,
        (select a.plot_level from public.account_farm a where a.user_id = $1) as tier,
        (select jsonb_agg(jsonb_build_array(i.slot, i.item_id, i.qty) order by i.slot, i.item_id) from public.player_inventory i where i.user_id = $1) as bag,
        (select jsonb_agg(jsonb_build_array(b.item_id, b.qty) order by b.item_id) from public.account_bank b where b.user_id = $1) as storage,
        (select jsonb_agg(jsonb_build_array(x.trade_id, x.xp) order by x.trade_id) from public.company_trade_xp x where x.user_id = $1) as trades,
        (select jsonb_agg(jsonb_build_array(p.slot, p.kind, p.key, p.period_key, p.value, p.state) order by p.slot, p.kind, p.key, p.period_key) from public.player_progress p where p.user_id = $1) as progress,
        (select jsonb_agg(jsonb_build_array(s.slot, s.version, s.login_days) order by s.slot) from public.player_state s where s.user_id = $1) as heroes,
        public.hr_purse_of($1)::text as purse,
        (select count(*) from public.player_ledger l where l.user_id = $1)::int as journal,
        (select count(*) from public.player_intents i where i.user_id = $1)::int as keys`, [UID]))[0]);
    const stored = async (k) => one(db, 'select result as v from public.player_intents where user_id = $1 and intent_id = $2', [UID, k]);
    for (const [what, sig, sql, args] of [
      ['a plot tier for gold', RACE_SIGS.upgrade, (fn) => `select public.${fn}(0, $1::uuid, $2) as r`, (k) => [k, Number(tier.plot_level)]],
      ['a ripe crop to the bag', RACE_SIGS.harvest, (fn) => `select public.${fn}(0, 0, $1::uuid) as r`, (k) => [k]],
      ['a seed into the ground', RACE_SIGS.plant, (fn) => `select public.${fn}(0, 1, $2, $1::uuid) as r`, (k) => [k, crop.crop_id]],
      ['the login reward', RACE_SIGS.login, (fn) => `select public.${fn}(0, $1::uuid) as r`, (k) => [k]],
    ]) {
      const name = sig.slice('public.'.length, sig.indexOf('('));
      const k = crypto.randomUUID();
      const a = await press(db, sql(name), args(k));
      const s1 = await snap();
      if (!a || a.ok !== true) return ['harness: ' + name + ' (' + what + ') answered ' + JSON.stringify(a).slice(0, 200)];
      const as = 'hr__kl_race_' + name.slice(3);   // one throwaway a verb (an overload with a default would make the name ambiguous)
      const how = await raced(db, sig, as);
      if (how.mode && !(await keyHeld(db, UID, k))) bad.push(name + ': the first press does not hold its key to its commit, so a press of the key while it is open is not refused');
      const b = await press(db, sql(as), args(k));
      const s2 = await snap(), said = await stored(k);
      const played = how.mode === 'try' ? 'its first key read refused (the key held)' : how.mode === 'wait' ? 'after waiting on the key' : how.n + ' key read(s) before its lock answering nothing';
      if (s2 !== s1) { bad.push(name + ' (' + what + '): the press that raced the first (' + played + ') moved ' + s1.slice(0, 400) + ' to ' + s2.slice(0, 400)); continue; }
      const want = how.mode === 'try' ? how.refusal : said;
      if (!b || b.ok !== want.ok || b.error !== want.error || (how.mode !== 'try' && JSON.stringify(b) !== JSON.stringify(said))) {
        bad.push(name + ' (' + what + '): the press that raced the first (' + played + ') answered ' + JSON.stringify(b).slice(0, 200) + ', want ' + JSON.stringify(want).slice(0, 160));
        continue;
      }
      /* THE RE-ASK (src/session/press-keys.js: intent_in_flight says nothing, so the same key is sent again): after the first press, whole */
      if (how.mode === 'try') {
        await raced(db, sig, as, true);
        const c = await press(db, sql(as), args(k));
        if ((await snap()) !== s1) bad.push(name + ' (' + what + '): the re-ask of the raced key moved something');
        else if (JSON.stringify(c) !== JSON.stringify(said)) bad.push(name + ' (' + what + '): the re-ask of the raced key answered ' + JSON.stringify(c).slice(0, 200) + ', want its stored decision ' + JSON.stringify(said).slice(0, 160));
      }
    }
    return bad;
  },

  /* A SECOND APPLY of the file AT ITS OWN PLACE (`db` here is the boot up to FILE, againDb below): byte-identical (the schema, the
     three bodies and their grants, the companion grant's ACL, the client baseline), and its §0 pins still accept their own image. */
  'KL-AGAIN': async (db) => {
    const { inventory } = await import('./schema-replay.mjs');
    const read = async () => JSON.stringify({ inv: await inventory(db),
      fns: await q(db, `select p.oid::regprocedure::text as f, md5(pg_get_functiondef(p.oid)) as m, p.proacl::text as acl from pg_proc p
                         where p.oid in (select to_regprocedure(s) from unnest($1::text[]) s) order by 1`,
                   [[...FILE_SIGS, 'public.hr_companion_grant(integer,text,text,uuid)']]),
      baseline: await q(db, 'select proname, identity_args, grantee, note from public.hr_client_rpc_baseline order by 1, 2, 3') });
    const before = await read();
    try { await db.exec(readFileSync(join(H.ROOT, 'supabase', 'migrations', FILE), 'utf8')); }
    catch (e) { return [FILE + ' refused a second apply: ' + String(e.message).split('\n')[0].slice(0, 200)]; }
    return (await read()) === before ? [] : ['a second apply of ' + FILE + ' moved something'];
  },
};

/* THE CHAIN UP TO FILE, booted once (KL-AGAIN's database; its mutant is planted there). */
let AGAIN = null;
async function againDb() {
  if (!AGAIN) AGAIN = (await (await import('./schema-replay.mjs')).bootReplay({ upTo: FILE })).db;
  return AGAIN;
}

async function runArms(db, M, only) {
  const out = {};
  for (const name of ARMS) {
    if (only && !only.includes(name)) continue;
    const at = name === 'KL-AGAIN' ? await againDb() : db;
    try { out[name] = await inTx(at, () => DB_ARMS[name](at, M)); } catch (e) { out[name] = ['threw: ' + String(e && e.message).slice(0, 400)]; }
  }
  return out;
}

/* DB mutants: anchored edits of a live body (each anchor found exactly once), and the arm that must go red. `old` is the image before
   2027-04-19-key-under-lock.sql: the read under the lock and the replayed line both gone. */
const REREAD = (verb) => `  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision (2027-04-19-key-under-lock.sql): the read above
  -- ran before the first press committed, and past this point hr_apply answers a decided key ok and replayed, charging nothing.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(${verb}, p_slot, v_r); end if;
`;
const REPLAYED = (indent) => `${indent}-- A KEY THIS CALL DID NOT DECIDE moves nothing more (never reached while the read above holds under the lock).
${indent}if coalesce(v_a->>'replayed', 'false') = 'true' then return jsonb_build_object('ok', true, 'replayed', true); end if;
`;
const old = (verb, indent) => [{ find: REREAD(verb), replace: '' }, { find: REPLAYED(indent), replace: '' }];
const DB_MUTANTS = [
  { arm: 'KL-HEARTH', name: 'the Hearth burn as it was: the key read only before the lock', fn: SIG.hearth, edits: old("'hearth_burn'", '    ') },
  { arm: 'KL-TIME', name: 'the hunting block with the key read only before the lock', fn: SIG.time, edits: old("'time_buy'", '  ') },
  /* (re-aimed from the scaled purchase, which left with the scaled hunts: the Hearth burn has the same shape) */
  { arm: 'KL-CLASS', name: 'the Hearth burn reads its key only before the lock (its replayed line kept)', fn: SIG.hearth, edits: [{ find: REREAD("'hearth_burn'"), replace: '' }] },
  /* lane/c-tower-paydown: the Burning Tower's door read its key only before its lock (the climb's staged image); the read under its own door
     lock is the fix, and its loss must read red here. */
  { arm: 'KL-CLASS', name: 'the Tower\'s door reads its key only before its lock (its replayed line kept)', fn: 'public.hr_run_start(uuid,integer,text,integer,uuid,text,text,text)',
    edits: [{ find: "  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);\n  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;\n  v_party := public.hr_hunt_party_of(v_uid, p_slot);",
      replace: '  v_party := public.hr_hunt_party_of(v_uid, p_slot);' }] },
  { arm: 'KL-CLASS', name: 'a safe-by-state verb loses the row check that refuses its second press', fn: 'public.hr_title_buy(integer,text,bigint,uuid)',
    edits: [{ find: "  if exists (select 1 from public.player_titles h where h.user_id = v_uid and h.slot = p_slot and h.title_id = p_title) then\n    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'title_owned', 'title', p_title)); end if;\n", replace: '' }] },
  { arm: 'KL-AGAIN', name: 'another file moved a restated body (the §0 pin must refuse to overwrite it)', fn: SIG.hearth,
    edits: [{ find: "  c_per_min constant int := 10;\n", replace: "  c_per_min constant int := 10;   -- moved by another lane\n" }] },
  /* the pre-EA Security review 2026-12-04 Part A F3: each Storage verb as it was before 1129-press-keys-hold.sql */
  { arm: 'KL-BANK', name: 'the Storage move reads its key only before the hero\'s row (F3: the stack moves twice)', fn: SIG.bank, edits: [{ find: BANK.under, replace: '' }] },
  { arm: 'KL-BANK', name: 'the bulk Storage move reads its key only before the hero\'s lock (a landed press answered insufficient_item)', fn: SIG.many, edits: [{ find: MANY.under, replace: '' }] },
  /* 1130-keys-under-lock.sql: the class */
  { arm: 'KL-KEYED', name: 'the helper reads without claiming the key (1130 undone: the class reads its keys before its locks again)', fn: HELPER,
    edits: [{ find: HOLD, replace: '' }] },
  { arm: 'KL-RACE', name: 'the helper reads without claiming the key (a raced upgrade, harvest, planting or login reward runs again)', fn: HELPER,
    edits: [{ find: HOLD, replace: '' }] },
  { arm: 'KL-KEYED', name: 'the helper WAITS on the key instead of trying it (a client could stall the never-wait sweeps)', fn: HELPER,
    edits: [{ find: HOLD, replace: "  perform pg_advisory_xact_lock(hashtextextended('hr:intent:' || p_uid::text || ':' || p_idem::text, 0));\n" }] },
  /* (anchored on the plot upgrade, not the harvest: set-reds-1205a restates hr_farm_harvest whole, and no anchor here may sit in a body
     another lane is rewriting) */
  { arm: 'KL-KEYED', name: 'a held verb (the plot upgrade, gold) goes on past the helper\'s answer unless it is intent_mismatch', fn: RACE_SIGS.upgrade,
    edits: [{ find: '  if v_cached is not null then return v_cached; end if;\n', replace: '' }] },
  { arm: 'KL-RACE', name: 'a held verb (the plot upgrade, gold) goes on past the helper\'s answer unless it is intent_mismatch (the raced upgrade runs)', fn: RACE_SIGS.upgrade,
    edits: [{ find: '  if v_cached is not null then return v_cached; end if;\n', replace: '' }] },
  { arm: 'KL-KEYED', name: 'a held verb (the Farm\'s tend, gold and goods) reads player_intents itself before its lock', fn: 'public.hr_farm_tend(integer,text,bigint,uuid)',
    edits: [{ find: '  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);\n',
      replace: '  select i.result into v_cached from public.player_intents i where i.user_id = v_uid and i.intent_id = p_idem;\n' }] },
  { arm: 'KL-KEYED', name: 'a NEW keyed verb reads its key itself before its lock and writes its decision after acting', fn: null,
    plant: `create function public.hr__kl_planted(p_slot integer, p_idem uuid) returns jsonb language plpgsql security definer set search_path = public as $p$
declare v_uid uuid := auth.uid(); v_r jsonb;
begin
  select i.result into v_r from public.player_intents i where i.user_id = v_uid and i.intent_id = p_idem;
  if v_r is not null then return v_r; end if;
  perform 1 from public.player_state where user_id = v_uid and slot = p_slot for update;
  update public.player_state set version = version + 1 where user_id = v_uid and slot = p_slot;
  v_r := jsonb_build_object('ok', true);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (v_uid, p_idem, p_slot, 'planted', v_r, now())
    on conflict (user_id, intent_id) do nothing;
  return v_r;
end $p$`,
    undo: 'drop function public.hr__kl_planted(integer, uuid)' },
  { arm: 'KL-KEYED', name: 'the member apply\'s prize probe (reads its key with no lock of its own) made callable by clients', fn: null,
    plant: 'grant execute on function public.hr_boss_prize_take(uuid,integer,uuid,uuid,text,jsonb) to authenticated',
    undo: 'revoke execute on function public.hr_boss_prize_take(uuid,integer,uuid,uuid,text,jsonb) from authenticated' },
];

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(1); }
  const M = await H.loadEdge(H.ROOT);
  if (MUTATE) {
    let bad = 0;
    const clean = await runArms(db, M);
    for (const [name, p] of Object.entries(clean)) if (p.length) { console.error('✗ harness: ' + name + ' is red on the clean chain, so no mutant can be judged: ' + p[0]); bad++; }
    for (const m of DB_MUTANTS) {
      /* planted where its arm runs: KL-AGAIN's at FILE's own place, every other at the chain's end. A `plant` mutant is SQL of its own
         (a new function, a grant), taken back by its `undo`. */
      const at = m.arm === 'KL-AGAIN' ? await againDb() : db;
      let def, next;
      if (m.plant) { def = m.undo; next = m.plant; }
      else {
        def = String(await one(at, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
        let miss = false;
        next = def;
        for (const e of m.edits) {
          if (next.split(e.find).length !== 2) { miss = true; break; }
          next = next.replace(e.find, () => e.replace);
        }
        if (miss) { console.error('✗ db mutant "' + m.name + '": an anchor is not found exactly once'); bad++; continue; }
      }
      await at.exec(next);
      try {
        const p = ((await runArms(db, M, [m.arm]))[m.arm] || [])[0];
        if (!p) { console.error('✗ ' + m.arm + ' stayed GREEN on: ' + m.name); bad++; }
        else if (/^threw|^harness/.test(p)) { console.error('✗ harness: ' + m.arm + ' broke on: ' + m.name + ' (' + p.slice(0, 160) + ')'); bad++; }
        else console.log('✓ ' + m.arm + ' goes red on: ' + m.name + '  (' + p.slice(0, 110) + ')');
      } finally { await at.exec(def); }
    }
    console.log(bad ? 'key-under-lock --mutate: ' + bad + ' failure(s)' : 'key-under-lock --mutate: all ' + DB_MUTANTS.length + ' mutants killed');
    process.exit(bad ? 1 : 0);
  }
  const res = await runArms(db, M, ONLY.length ? ONLY : undefined);
  let red = 0;
  for (const [name, problems] of Object.entries(res)) {
    if (problems.length) { red++; for (const p of problems) console.error('✗ ' + name + ': ' + p); }
    else console.log('✓ ' + name);
  }
  console.log(red ? 'key-under-lock: ' + red + ' arm(s) red' : 'key-under-lock: all ' + Object.keys(res).length + ' arms green');
  process.exit(red ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
