#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/intent-mismatch.mjs — ONE IDEMPOTENCY KEY, ONE INTENT.
//                             GRADED AGAINST REAL POSTGRESQL.
//
//   node tests/intent-mismatch.mjs             # the guard
//   node tests/intent-mismatch.mjs --list      # the mutation catalogue
//   node tests/intent-mismatch.mjs --selftest  # every mutation must be CAUGHT
//   node tests/intent-mismatch.mjs --mutate=<id>
//
// Ships with: supabase/migrations/2026-09-03-intent-mismatch-class.sql
//
// ── THE DEFECT (b493/b494 security pass, finding #7, P3) ────────────────
// `player_intents` is ONE namespace keyed on (user_id, intent_id). hr_apply has
// compared the stored `intent` and `slot` before serving a cached envelope since
// apply-engine §S6; TWELVE other SECURITY DEFINER RPCs read the same cache and
// compare neither, so a uuid claimed by ANY verb answers for EVERY verb. The
// headline probe here is the money case: burn a key on `client_state_put` (a
// trivially callable, free verb), then present it to `hr_claim_goal` with a
// COMPLETE daily. Unpatched, the claim answers `ok:true` with the client-state
// verb's envelope, pays nothing, and the player's completed goal is spent.
//
// Self-only (user_id is auth.uid()) and unreachable by accident (every client
// site mints a fresh uuid), which is why it is a P3 and not a P0 — but it is
// exactly the shape that stops being self-only the day someone adds a
// server-derived key to the same namespace, which is the thing the accrual
// engine already does (`hr_seed(user, slot, 'intent:accrue:<watermark>')`).
//
// ── WHAT THIS FILE DRIVES ───────────────────────────────────────────────
// The REAL migration chain from tests/schema-apply-order.json, applied verbatim
// into PGlite (real PostgreSQL, in process), then a real player through the REAL
// rate-gated RPCs as `authenticated` with a JWT subject set.
//
// ⚠ P6 REPLAYS THE **WHOLE** CHAIN — no `upTo` — ON PURPOSE (the probes stop at
//   PRE_RETIRE, where hr_claim_goal still exists; see below). The migration is a
//   PATCHER: it rewrites twelve bodies it does not own. A later migration that
//   restates any of them from a template silently deletes the hardening, and
//   that is not a hypothetical (it is the b484–b487 wave). CHAIN-END is the only
//   position from which the property can be asserted, so P6 asserts it there.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
//   · TRUE CONCURRENCY. PGlite is one backend; two simultaneous retries of one
//     gesture are not reachable. What makes that race safe is the advisory lock
//     each body already takes plus `on conflict do nothing` on the intents row,
//     neither of which this change touches.
//   · PostgREST, the pooler, the JWT.
//   · PRODUCTION's ACL for the twelve — the migration asserts proacl is
//     byte-identical across each replace, at apply time, on the real database.
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { goldOf as heroGold } from './_gold.mjs';
import { walletFixture } from './wallet-fixture.mjs';
import { isMain } from './_is-main.mjs';
/* A mutant replays UP TO the newest file this guard stands on, never past it, so a
   newer migration's lock or self-check cannot refuse first: the newest file it names;
   its arms drive bodies that file restated. (tests/schema-replay.mjs
   replayScopeError). The plain run is the whole chain. */
const REPLAY_UPTO = '2026-10-04-bounty-abandon-server-fee.sql';

const MIG = '2026-09-03-intent-mismatch-class.sql';

/* THE GOALS BOARD IS RETIRED (2026-10-16-goal-board-retire.sql), and with it
   hr_claim_goal — the verb this file's finding was named for. The behavioural
   probes (P1-P5) still drive that verb, on a replay that stops just BEFORE the
   retirement; P6's sweep runs at the TRUE chain end over the guarded bodies
   that still exist there, and asserts the board's body is GONE rather than
   left unguarded. */
const PRE_RETIRE = '2026-10-16-login-reward.sql';
const GOAL_BODY = 'public.hr_claim_goal__ungated(text,boolean,int,uuid)';

/* THE TWELVE — now THIRTEEN. Named here as well as in the migration on purpose:
   this list is what a chain-end sweep checks, so a body quietly dropped from the
   migration's own values list still fails here.

   ⚠ hr_buy_hero_slot__ungated is NOT one of the twelve this migration PATCHES.
   It was written after the class was closed and calls hr_intent_replay from
   BIRTH (2026-09-08-hero-slot-buy.sql §4(3)), so the migration's own
   `v_patched + v_already <> 12` accounting is untouched and stays at twelve. It
   belongs HERE because P6 is not about the patch — it is about the PROPERTY:
   every direct-client RPC that reads the shared player_intents namespace under a
   client-supplied key must compare the stored intent AND slot, and must keep
   doing so after some future migration restates its body from a template (the
   b484–b487 wave). A verb that carries a premium-currency debit and is left out
   of this sweep is precisely the hole the sweep exists to see. */
export const GUARDED = [
  'public.hr_bank_move(int,text,bigint,text,uuid)',
  /* hr_bounty_spend__ungated left the chain end with the bounty board
     (2026-10-23-demolition-bounty-gems-close.sql, K4): a dropped body has no
     replay to guard; tests/bounty-gems-close.mjs proves it does not resolve. */
  /* hr_buy_hero_slot__ungated left the chain end with the purchase (1036-four-starter-slots.sql: all four slots free from the start):
     a dropped body has no replay to guard; tests/hero-slot-buy.mjs HS-GONE proves it does not resolve. */
  'public.hr_farm_harvest(int,int,uuid)',
  'public.hr_farm_plant(int,int,text,uuid)',
  /* (int,uuid,int) since 2026-10-04-expected-level-idempotency.sql, which RESTATES
     the body with the guard carried forward — the chain-end property is the same. */
  'public.hr_farm_upgrade_plot(int,uuid,int)',
  'public.hr_farm_water(int,int,uuid)',
  'public.hr_put_client_state__ungated(int,jsonb,uuid)',
  /* hr_set_style__ungated left the chain end with the combat styles (2026-10-27-core-schema.sql, the
     core rebuild): a dropped body has no replay to guard; that file's §4 proves it does not resolve. */
  'public.hr_trait_buy__ungated(text,int,uuid)',
  /* hr_worker_assign and hr_worker_hire left the chain end with the crew doors
     (2027-01-18-dead-surfaces-cut.sql §1): a dropped body has no replay to guard;
     that file's §4(a) and tests/old-rewards-gone.mjs OR-4 prove they stay gone. */
];

const problems = [];
const ok = (cond, msg) => { if (!cond) problems.push(msg); };

/* ── THE MUTATION CATALOGUE ─────────────────────────────────────────────────
   A guard that only catches the defect it was written for is a guard shaped
   around its own test. Each entry breaks ONE property of the fix; `--selftest`
   requires every one of them to be caught. `pairs` states several anchored
   replacements at once, which the two "the migration would refuse to apply"
   mutations need: without softening the migration's OWN assertion the run
   throws, which counts as caught but proves nothing about the guard. */
const MUTATIONS = {
  no_intent_compare: {
    why: 'THE DEFECT ITSELF, restored: the helper stops comparing `intent`, so a key claimed by '
       + 'client_state_put answers a goal claim with the client-state envelope and the completed '
       + 'daily is spent for nothing. P1 must catch it.',
    find: '  if (v_row.intent is not null and v_row.intent is distinct from p_intent)\n'
        + '     or (p_slot is not null and v_row.slot is distinct from p_slot) then',
    repl: '  if (false and v_row.intent is distinct from p_intent)\n'
        + '     or (p_slot is not null and v_row.slot is distinct from p_slot) then',
  },
  no_slot_compare: {
    why: 'the slot half is dropped — the hr_apply §S6 defect (one key applied on slot 0 and then '
       + 'presented on slot 1 answers ok:true and applies NOTHING, on the character the player is '
       + 'looking at). P3 must catch it.',
    find: '     or (p_slot is not null and v_row.slot is distinct from p_slot) then',
    repl: '     or (false and v_row.slot is distinct from p_slot) then',
  },
  mismatch_returns_null: {
    why: 'a mismatch answers NULL instead of refusing, so the caller falls through and DOES THE '
       + 'WORK AGAIN under a key that already belongs to another intent — the result is then '
       + 'silently not cached (`on conflict do nothing`). Worse than the bug it replaces.',
    find: "    return jsonb_build_object('ok', false, 'outcome', 'refused', 'error', 'intent_mismatch');",
    repl: '    return null;',
  },
  null_intent_mismatches: {
    why: 'a stored NULL intent (a row written before the column was populated) is treated as a '
       + 'MISMATCH, so a legitimate retry of a real gesture is refused. Fabricating a refusal out '
       + 'of missing data is the fail-OPEN-into-a-refusal direction. P4 must catch it.',
    find: '  if (v_row.intent is not null and v_row.intent is distinct from p_intent)',
    repl: '  if (v_row.intent is distinct from p_intent)',
  },
  helper_client_reachable: {
    why: 'a hand adds `grant execute … to authenticated` — and the helper takes a uuid ARGUMENT, so '
       + 'that is "read any player\'s intent cache" as any signed-in client. P5 must catch it '
       + 'WITHOUT leaning on the migration\'s own §3, which is why §3\'s reachability assertion is '
       + 'neutered here too.',
    pairs: [
      ['revoke execute on function public.hr_intent_replay(uuid, int, uuid, text) from anon, authenticated, service_role;',
        'grant execute on function public.hr_intent_replay(uuid, int, uuid, text) to authenticated;'],
      ["  if has_function_privilege('anon', 'public.hr_intent_replay(uuid,int,uuid,text)', 'execute')\n"
        + "     or has_function_privilege('authenticated', 'public.hr_intent_replay(uuid,int,uuid,text)', 'execute')\n"
        + "     or has_function_privilege('service_role', 'public.hr_intent_replay(uuid,int,uuid,text)', 'execute') then",
        '  if false then'],
    ],
  },
  service_role_revoke_dropped: {
    why: 'the four-role revoke is narrowed to three, leaving service_role. MEASURED ON PRODUCTION '
       + '2026-08-30: pg_default_acl for FUNCTIONS owned by `postgres` in public is '
       + '{postgres=X, service_role=X}, so a new function IS born service_role-executable there — '
       + 'while the PGlite fixture\'s default ACL is narrower and cannot show it. P7 (a static read '
       + 'of the migration text) is the only thing that can catch this class, which is exactly why '
       + 'P7 exists beside the behavioural probes.',
    find: 'revoke execute on function public.hr_intent_replay(uuid, int, uuid, text) from anon, authenticated, service_role;',
    repl: 'revoke execute on function public.hr_intent_replay(uuid, int, uuid, text) from anon, authenticated;',
  },
  written_label_drifts: {
    /* THE ONLY MUTATION HERE THAT PATCHES A FILE THIS CHANGE DOES NOT OWN, and
       that is the point: it is a stand-in for the FUTURE migration that restates
       hr_claim_goal__ungated from a template and gives its written label a
       discriminator (`'goal_claim'` → `'goal_claim:' || p_goal_id`) without
       touching the guard argument. The body still compiles, the migration still
       applies, presence-only P6 stays green — and every honest retry of a goal
       claim answers intent_mismatch in production. P6b is what sees it (P2 sees
       it too, from the other side: the replay probe stops replaying). */
    why: 'a later migration changes hr_claim_goal__ungated\'s WRITTEN label to '
       + "`'goal_claim:' || p_goal_id` and leaves the guard asking for `'goal_claim'`. The body "
       + 'compiles, the migration applies, presence-only P6 passes — and every legitimate retry of '
       + 'a goal claim is refused in production. P6b (correspondence) must catch it.',
    file: '2026-08-23-modal-goal-claims.sql',
    find: "      values (v_uid, p_idem, v_slot, 'goal_claim', v_result, now())",
    repl: "      values (v_uid, p_idem, v_slot, 'goal_claim:' || p_goal_id, v_result, now())",
  },
  one_body_left_unguarded: {
    why: 'hr_claim_goal — the verb the finding actually named — is dropped from the patch list. '
       + 'P1 and P6 must both catch it; P6 is the one that also catches a FUTURE migration '
       + 'restating a patched body from a template.',
    pairs: [
      ["      ('public.hr_claim_goal__ungated(text,boolean,int,uuid)',   'v_cached', '    ', 'v_slot', $lbl$'goal_claim'$lbl$),",
        ''],
      ['  if v_patched + v_already <> 12 then', '  if v_patched + v_already <> 11 then'],
      ["    'public.hr_claim_goal__ungated(text,boolean,int,uuid)',\n    'public.hr_farm_harvest(int,int,uuid)',\n    'public.hr_farm_plant(int,int,text,uuid)',\n    'public.hr_farm_upgrade_plot(int,uuid)',\n    'public.hr_farm_water(int,int,uuid)',\n    'public.hr_put_client_state__ungated(int,jsonb,uuid)',\n    'public.hr_set_style__ungated(text,text,int,uuid)',\n    'public.hr_trait_buy__ungated(text,int,uuid)',\n    'public.hr_worker_assign(int,text,text,text,uuid)',\n    'public.hr_worker_hire(int,uuid)']\n  loop\n    v_src := replace(pg_get_functiondef(s::regprocedure), chr(13), '');\n    -- (a) THE GUARD IS THERE, exactly once.",
        "    'public.hr_farm_harvest(int,int,uuid)',\n    'public.hr_farm_plant(int,int,text,uuid)',\n    'public.hr_farm_upgrade_plot(int,uuid)',\n    'public.hr_farm_water(int,int,uuid)',\n    'public.hr_put_client_state__ungated(int,jsonb,uuid)',\n    'public.hr_set_style__ungated(text,text,int,uuid)',\n    'public.hr_trait_buy__ungated(text,int,uuid)',\n    'public.hr_worker_assign(int,text,text,text,uuid)',\n    'public.hr_worker_hire(int,uuid)']\n  loop\n    v_src := replace(pg_get_functiondef(s::regprocedure), chr(13), '');\n    -- (a) THE GUARD IS THERE, exactly once."],
    ],
  },
  second_read_drifts: {
    /* lane/sec-fix-a (1129-press-keys-hold.sql): P6 now admits a SECOND read (the key read again under the verb's lock, the house
       pattern), so P6b must hold every call to the write, not the first alone. This plants a second call asking about a label the body
       never files, after the first: no probe can see it (the first read decides every answer), only P6b's per-call correspondence. On
       hr_trait_buy__ungated alone: no file before REPLAY_UPTO pins its body (a pinned one, hr_put_client_state__ungated, refuses the
       chain, a catch that proves nothing). */
    why: 'hr_trait_buy__ungated gains a second hr_intent_replay call asking about a label it never files (`<label> || \':again\'`), '
       + 'the first call left as it was. Behaviour is unchanged, so only P6b holding EACH call to the write can catch it: a '
       + 'check of the first call alone (or a presence count) lets a drifted read-under-the-lock through.',
    pairs: [
      ["      || r.ind || 'if ' || r.var || ' ->> ''error'' = ''intent_mismatch'' then return ' || r.var || '; end if;';",
        "      || r.ind || 'if ' || r.var || ' ->> ''error'' = ''intent_mismatch'' then return ' || r.var || '; end if;'\n"
        + "      || case when r.sig = 'public.hr_trait_buy__ungated(text,int,uuid)' then chr(10) || r.ind || 'perform public.hr_intent_replay(v_uid, ' || r.slot || ', p_idem, ' || r.label || ' || '':again'');' else '' end;"],
      ["    if (length(v_src) - length(replace(v_src, 'hr_intent_replay(', ''))) / length('hr_intent_replay(') <> 1 then",
        '    if false then'],
    ],
  },
};

const UUID = () => crypto.randomUUID();

/* ── READING A BODY'S OWN SQL ────────────────────────────────────────────────
   P6 used to assert PRESENCE — "this body calls the guard". That is necessary
   and NOT sufficient, and the hole is the one Security named on the sign-off: a
   future template-restatement that changes a body's WRITTEN label
   (`'goal_claim'` → `'goal_claim:' || p_goal_id`) while leaving the guard's
   argument alone passes a presence check, keeps the migration's own assertions
   green — and refuses EVERY legitimate retry of that verb in production, because
   the row now stores a label the read no longer sends.

   So the assertion is CORRESPONDENCE: pull the `slot` and `intent` expressions
   out of the body's own `insert into player_intents … values (…)` and out of its
   `hr_intent_replay(…)` call, and require them to be the same expression. The
   two are a matched pair by construction — the guard's argument is copied from
   the write site — and nothing but a comparison keeps them that way.

   Parsed rather than regexed at the top level: a label like
   `'set_style:' || p_family || ':' || p_key` is fine for a naive split today and
   stops being fine the first time one contains a function call or a comma. */

/** Split on TOP-LEVEL commas — parens and single-quoted literals are opaque. */
function splitArgs(s) {
  const out = [];
  let depth = 0; let quote = false; let cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      cur += c;
      if (c === "'") { if (s[i + 1] === "'") cur += s[++i]; else quote = false; }
      continue;
    }
    if (c === "'") { quote = true; cur += c; continue; }
    if (c === '(') depth++;
    else if (c === ')') depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** The balanced contents of the paren group opening at `open`. */
function parenBody(src, open) {
  let depth = 0; let quote = false;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) { if (c === "'") { if (src[i + 1] === "'") i++; else quote = false; } continue; }
    if (c === "'") { quote = true; continue; }
    if (c === '(') depth++;
    else if (c === ')') { depth--; if (depth === 0) return src.slice(open + 1, i); }
  }
  return null;
}

/* SQL is whitespace-insensitive inside an expression, so a reformat is not a
   drift and must not read as one. Everything else is compared character for
   character. */
const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

/** `hr_intent_replay(v_uid, <slot>, p_idem, <label>)` — the READ side. */
/** EVERY `hr_intent_replay(…)` call of the body, in order: a verb that reads its key again under its lock (the house pattern,
 *  2027-04-19-key-under-lock.sql; hr_bank_move since 1129-press-keys-hold.sql) calls it twice, and each call must ask about
 *  exactly what the body files (P6b), so a drifted second read cannot hide behind a matched first one. */
function guardArgs(src) {
  const out = [];
  for (let k = src.indexOf('hr_intent_replay('); k !== -1; k = src.indexOf('hr_intent_replay(', k + 1)) {
    const body = parenBody(src, src.indexOf('(', k));
    if (body === null) { out.push(null); continue; }
    const a = splitArgs(body);
    out.push(a.length !== 4 ? { argc: a.length, args: a.map(norm) } : { uid: norm(a[0]), slot: norm(a[1]), idem: norm(a[2]), label: norm(a[3]) });
  }
  return out;
}

/** Every `insert into public.player_intents (cols) values (vals)` — the WRITE
 *  side. All of them: a body with two write sites (hr_worker_assign) must have
 *  both agree, or one of its paths files a key the read cannot match. */
function writeArgs(src) {
  const needle = 'insert into public.player_intents';
  const out = [];
  let i = src.indexOf(needle);
  while (i !== -1) {
    const colOpen = src.indexOf('(', i);
    const cols = colOpen === -1 ? null : parenBody(src, colOpen);
    const vIdx = colOpen === -1 ? -1 : src.indexOf('values', colOpen);
    const valOpen = vIdx === -1 ? -1 : src.indexOf('(', vIdx);
    const vals = valOpen === -1 ? null : parenBody(src, valOpen);
    out.push({
      cols: cols === null ? null : splitArgs(cols).map(norm).join(','),
      vals: vals === null ? null : splitArgs(vals).map(norm),
    });
    i = src.indexOf(needle, i + needle.length);
  }
  return out;
}

/** The anchored replacements a mutation makes, and the file it makes them in.
 *  `file` defaults to this change's own migration; `written_label_drifts` names
 *  another one on purpose — the defect it stands in for lives in a body this
 *  change does not own. */
const mutationPairs = (id) => MUTATIONS[id].pairs
  || [[MUTATIONS[id].find, MUTATIONS[id].repl]];
const mutationFile = (id) => MUTATIONS[id].file || MIG;

/** One end-to-end run against a freshly replayed database. */
async function run(mutate) {
  const patches = mutate
    ? new Map([[mutationFile(mutate), mutationPairs(mutate)]])
    : undefined;
  /* The probes stop before the board's retirement (see PRE_RETIRE); P6 below
     replays to the END of the chain on the plain run — see the header. */
  const { db } = await bootReplay(patches ? { patches, upTo: REPLAY_UPTO } : { upTo: PRE_RETIRE });

  const q = async (sql, p) => (await db.query(sql, p)).rows;
  /* SESSION-SCOPED (`is_local = false`): PGlite runs each query in its own
     implicit transaction, so a `set local` GUC is gone by the next statement and
     auth.uid() would read NULL. (The idiom tests/modal-goal-claim.mjs proved.) */
  const asUser = async (uid, sql, p) => {
    await q("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
    await q('set role authenticated');
    try { return (await db.query(sql, p)).rows[0]?.r; }
    finally { await db.query('reset role').catch(() => {}); }
  };
  const gate = () => q('delete from public.hr_rate_counters');

  // ── FIXTURE: one real player, two real characters ─────────────────────
  const uid = (await q('select gen_random_uuid() as i'))[0].i;
  await q('insert into auth.users (id, instance_id, aud, role, email) '
    + "values ($1,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',$2)",
  [uid, 'imm@probe.invalid']);
  await q('insert into public.profiles (id) values ($1) on conflict do nothing', [uid]);
  await gate();
  await asUser(uid, 'select public.claim_display_name($1) as r', ['ImmProbe']);
  await gate();
  {
    const cr = await asUser(uid, 'select public.hr_create_character(0) as r');
    ok(cr?.ok === true, `FIXTURE: hr_create_character(0) refused: ${JSON.stringify(cr)}`);
  }
  /* SLOT 1 HAS TO BE BOUGHT NOW (2026-09-08-hero-slot-buy.sql §8). It used to be
     free: hr_create_character validated p_slot for SHAPE ONLY, so {"p_slot":1}
     minted a second character with a full starting kit — which was the whole
     3,100-gem hero-slot ladder bypassed by one fetch. The fixture therefore does
     what a real player does: fund the account and buy the slot through the REAL
     verb, with the price READ FROM THE CATALOGUE rather than typed (the fixture
     rule — a hard-coded 200 would turn this guard red on a Designer retune with
     a message about the intent cache). P3 needs two characters to prove the SLOT
     half of the (intent, slot) comparison, so this is load-bearing, not scenery. */
  await (await walletFixture(db)).setGems(uid, 0,
    Number((await q('select max(cost_gems)::text as c from public.hr_hero_slots'))[0].c));
  await gate();
  {
    const bs = await asUser(uid, 'select public.hr_buy_hero_slot(1, 0, $1) as r',
      [crypto.randomUUID()]);
    ok(bs?.ok === true, `FIXTURE: hr_buy_hero_slot(1) refused: ${JSON.stringify(bs)}`);
    await gate();
    const cr = await asUser(uid, 'select public.hr_create_character(1) as r');
    ok(cr?.ok === true, `FIXTURE: hr_create_character(1) refused: ${JSON.stringify(cr)}`);
  }

  /* the gold the hero spends: its ACCOUNT's purse (2026-12-15-account-gold.sql), or its own on an older chain */
  const goldOf = async (slot = 0) => Number(await heroGold(q, uid, slot));
  const dayKey = (await q('select public.hr_utc_day_key(now()) as r'))[0].r;
  /* The counter a daily is graded on, stamped the way the ENGINE writes it
     (kind='daily', key='ev:<counter>', period=<utc day>).
     TWO GOALS, because a daily is claimable ONCE per period: P1 spends
     `gather_logs` proving the refusal did not consume it, so P2's
     replay-still-replays probe needs its own (`mine_ore`, same shape, same
     price, a different counter). */
  const complete = (key, n) => q(
    `insert into public.player_progress (user_id, slot, kind, key, value, period_key, state)
     values ($1, 0, 'daily', $2, $3, $4, 'active')
     on conflict (user_id, slot, kind, key, period_key)
       do update set value = public.player_progress.value + excluded.value`,
    [uid, key, n, dayKey]);
  /* ⚠ READ THE TARGET FROM THE SERVER'S OWN CATALOGUE, never a literal (b497).
     This fixture used to stamp a hard-coded 25, because that is what
     `gather_logs` and `mine_ore` happened to ask for. The Designer's balance
     retune moved both to 60 and every probe below silently became "an INCOMPLETE
     goal is refused" — which is true, and is not the property this file exists to
     test. A fixture that hard-codes a BALANCE number turns a legitimate content
     change into a false failure in an unrelated guard, and the failure message
     then points at the intent cache instead of at the number. */
  const targetOf = async (goal) => Number((await q(
    'select target::text t from public.hr_goal_rewards where goal_id = $1', [goal]))[0].t);

  const putState = async (slot, idem) => {
    await gate();
    return asUser(uid, 'select public.hr_put_client_state($1,$2::jsonb,$3) as r',
      [slot, JSON.stringify({ ui: { tab: 'home' } }), idem]);
  };
  const claimGoal = async (idem, goal = 'gather_logs', slot = 0) => {
    await gate();
    return asUser(uid, 'select public.hr_claim_goal($1,$2,$3,$4) as r',
      [goal, false, slot, idem]);
  };

  const obs = { dayKey };

  // ── P1. THE HEADLINE: A KEY BURNED ON A FREE VERB CANNOT ANSWER A CLAIM ──
  await complete('ev:chopped', await targetOf('gather_logs'));
  const k1 = UUID();
  obs.p1_state = await putState(0, k1);
  const goldBefore = await goldOf();
  obs.p1_claim = await claimGoal(k1);
  obs.p1_gold_delta = (await goldOf()) - goldBefore;
  /* …AND THE GOAL SURVIVES THE REFUSAL. A refusal that consumed the claim would
     be the same defect wearing a different error code. */
  obs.p1_after = await claimGoal(UUID());
  obs.p1_after_gold = (await goldOf()) - goldBefore;
  /* Nothing was journalled for the refused call: exactly ONE goal_claim ledger
     row exists, from the honest claim above. */
  obs.p1_ledger = Number((await q(
    "select count(*)::text c from player_ledger where user_id=$1 and intent like 'goal_claim%'",
    [uid]))[0].c);

  // ── P2. A GENUINE REPLAY STILL REPLAYS (the property being hardened, not removed)
  await complete('ev:mined', await targetOf('mine_ore'));
  const k2 = UUID();
  const g2 = await goldOf();
  obs.p2_first = await claimGoal(k2, 'mine_ore');
  obs.p2_first_gold = (await goldOf()) - g2;
  const g2b = await goldOf();
  obs.p2_replay = await claimGoal(k2, 'mine_ore');
  obs.p2_replay_gold = (await goldOf()) - g2b;

  // ── P3. THE SLOT HALF (hr_apply §S6's own live example) ──────────────
  const k3 = UUID();
  obs.p3_slot0 = await putState(0, k3);
  obs.p3_slot1 = await putState(1, k3);

  // ── P4. A ROW WITH NO STORED INTENT IS A MATCH, NOT A MISMATCH ────────
  // Rows written before the column was populated must still replay. Inserted
  // directly because no live writer can produce one any more.
  const k4 = UUID();
  await q("insert into public.player_intents (user_id, intent_id, slot, intent, result, at) "
    + "values ($1,$2,0,null,$3::jsonb,now())",
  [uid, k4, JSON.stringify({ ok: true, legacy: true })]);
  obs.p4 = await putState(0, k4);

  // ── P5. THE HELPER REACHES NO CLIENT ──────────────────────────────────
  obs.p5 = (await q(
    `select has_function_privilege('anon','public.hr_intent_replay(uuid,int,uuid,text)','execute') as anon,
            has_function_privilege('authenticated','public.hr_intent_replay(uuid,int,uuid,text)','execute') as auth,
            has_function_privilege('service_role','public.hr_intent_replay(uuid,int,uuid,text)','execute') as svc,
            (select p.proacl is null from pg_proc p
              where p.oid='public.hr_intent_replay(uuid,int,uuid,text)'::regprocedure) as default_acl,
            (select p.prosecdef from pg_proc p
              where p.oid='public.hr_intent_replay(uuid,int,uuid,text)'::regprocedure) as secdef,
            exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                     where p.oid='public.hr_intent_replay(uuid,int,uuid,text)'::regprocedure
                       and a.grantee = 0) as public_exec`))[0];

  // ── P6. CHAIN-END: EVERY GUARDED BODY IS STILL GUARDED, AND THE GUARD
  //        STILL DESCRIBES WHAT THAT BODY WRITES ────────────────────────────
  obs.p6 = [];
  const chainEnd = patches ? null : (await bootReplay({})).db;
  const p6q = chainEnd ? async (sql, p) => (await chainEnd.query(sql, p)).rows : q;
  obs.p6_goal_gone = chainEnd
    ? (await p6q('select to_regprocedure($1) is null as gone', [GOAL_BODY]))[0].gone : true;
  /* a body a later file RENAMED carries its guard under its new name at the chain end (the probes above run before it) */
  const RENAMED = { 'public.hr_put_client_state__ungated(int,jsonb,uuid)': 'public.hr_put_client_states__ungated(jsonb,uuid)',   // 1183-presence-batch.sql
    'public.hr_bank_move(int,text,bigint,text,uuid)': 'public.hr_bank_move(int,text,bigint,text,uuid,text)' };                         // 1520-storage-chests-apart.sql added p_chest
  for (const sig of (chainEnd ? GUARDED.map((s) => RENAMED[s] || s) : [...GUARDED, GOAL_BODY])) {
    let row = null;
    try {
      row = (await p6q(
        `select (length(src) - length(replace(src,'hr_intent_replay(','')))
                  / length('hr_intent_replay(')          as guards,
                position('from public.player_intents' in src) as raw,
                src
           from (select replace(pg_get_functiondef($1::regprocedure), chr(13),'') as src) s`,
        [sig]))[0];
      row = { ...row, guard: guardArgs(row.src), writes: writeArgs(row.src) };
      delete row.src;                       // the bodies are large; keep the observation small
    } catch (e) { row = { guards: -1, raw: -1, err: String(e.message).split('\n')[0] }; }
    obs.p6.push({ sig, ...row });
  }

  /* ── P7. THE REVOKE, READ FROM THE FILE ──────────────────────────────────
     PGlite's fixture and production do NOT have the same default ACL for
     functions. Measured on nezapsylztqbbwuwembx 2026-08-30: pg_default_acl for
     FUNCTIONS owned by `postgres` in `public` is {postgres=X, service_role=X},
     so a new function there is born SERVICE_ROLE-executable; the replay's
     fixture is narrower and a missing service_role revoke is invisible to every
     behavioural probe above. The migration's own §3 asserts it at apply time on
     the real database — this is the half that fails the BUILD. */
  // LF in memory: the migrations are checked in with CRLF on Windows and the
  // mutation anchors are written with LF (the same normalisation bootReplay does).
  obs.p7 = (await readFile(join(ROOT, 'supabase', 'migrations', MIG), 'utf8')).replace(/\r\n/g, '\n');
  // A mutation aimed at another file leaves this text alone, exactly as the
  // replay does — otherwise P7 would grade a mutation it never saw.
  if (mutate && mutationFile(mutate) === MIG) {
    for (const [find, repl] of mutationPairs(mutate)) obs.p7 = obs.p7.split(find).join(repl);
  }

  return obs;
}

function grade(o) {
  // ── P1 ────────────────────────────────────────────────────────────────
  ok(o.p1_state && o.p1_state.ok === true,
    `P1 fixture: hr_put_client_state refused: ${JSON.stringify(o.p1_state)}`);
  ok(o.p1_claim && o.p1_claim.ok === false && o.p1_claim.error === 'intent_mismatch',
    'P1 THE DEFECT: a key already claimed by `client_state_put` was accepted by hr_claim_goal, '
    + `which answered ${JSON.stringify(o.p1_claim)} instead of intent_mismatch. One namespace, `
    + 'one key, any verb — the completed daily is spent and nothing is paid.');
  ok(o.p1_gold_delta === 0,
    `P1: the refused claim moved gold by ${o.p1_gold_delta} — a refusal must change nothing.`);
  ok(o.p1_after && o.p1_after.ok === true,
    `P1: after the refusal the goal was no longer claimable with a FRESH key `
    + `(${JSON.stringify(o.p1_after)}). A refusal that consumes the claim is the same bug.`);
  ok(o.p1_after_gold > 0,
    `P1: the honest claim with a fresh key paid ${o.p1_after_gold} gold — expected the catalogue `
    + 'reward. If this is 0 the fixture is degenerate and every other assertion here is vacuous.');
  ok(o.p1_ledger === 1,
    `P1: ${o.p1_ledger} goal_claim ledger row(s) — expected exactly 1 (the honest claim). `
    + 'A refused call must journal nothing.');

  // ── P2 ────────────────────────────────────────────────────────────────
  ok(o.p2_first && o.p2_first.ok === true && o.p2_first_gold > 0,
    `P2 fixture: the first claim did not pay (${JSON.stringify(o.p2_first)}, `
    + `+${o.p2_first_gold} gold)`);
  ok(o.p2_replay && o.p2_replay.ok === true,
    `P2 REGRESSION: a genuine retry of the SAME intent with the SAME key was refused `
    + `(${JSON.stringify(o.p2_replay)}). Hardening the cache must not break the cache — a client `
    + 'whose success response was lost on the wire retries with the same key by design.');
  ok(o.p2_replay_gold === 0,
    `P2: the replay paid ${o.p2_replay_gold} gold a second time — idempotency is gone.`);

  // ── P3 ────────────────────────────────────────────────────────────────
  ok(o.p3_slot0 && o.p3_slot0.ok === true,
    `P3 fixture: the slot-0 call failed: ${JSON.stringify(o.p3_slot0)}`);
  ok(o.p3_slot1 && o.p3_slot1.ok === false && o.p3_slot1.error === 'intent_mismatch',
    'P3: one key applied on slot 0 and then presented on slot 1 answered '
    + `${JSON.stringify(o.p3_slot1)} instead of intent_mismatch — the exact live shape hr_apply `
    + '§S6 records (ok:true, replayed, APPLIED NOTHING, on the character in front of the player).');

  // ── P4 ────────────────────────────────────────────────────────────────
  ok(o.p4 && o.p4.legacy === true,
    'P4: a cached row with a NULL `intent` (written before the column was populated) must still '
    + `replay its envelope; got ${JSON.stringify(o.p4)}. Fabricating a mismatch out of missing `
    + 'data refuses a legitimate retry.');

  // ── P5 ────────────────────────────────────────────────────────────────
  ok(o.p5 && o.p5.anon === false && o.p5.auth === false && o.p5.svc === false,
    `P5: hr_intent_replay is executable by a client role (${JSON.stringify(o.p5)}). It takes a uuid `
    + 'ARGUMENT, so a grant is "read any player\'s intent cache".');
  ok(o.p5 && o.p5.default_acl === false && o.p5.public_exec === false,
    `P5: hr_intent_replay still carries a PUBLIC execute grant (${JSON.stringify(o.p5)}). A NULL `
    + 'proacl is the DEFAULT acl, which grants EXECUTE to PUBLIC — "no acl" is the failure.');
  ok(o.p5 && o.p5.secdef === false,
    'P5: hr_intent_replay must be SECURITY INVOKER — as a DEFINER function taking a uuid argument '
    + 'it is an intent-cache read oracle for anyone who ever gets a grant on it.');

  // ── P6 ────────────────────────────────────────────────────────────────
  ok(o.p6_goal_gone === true,
    'P6 CHAIN-END: hr_claim_goal__ungated still exists after 2026-10-16-goal-board-retire.sql — the '
    + 'goals board must be retired, not left in place outside this sweep');
  for (const r of o.p6) {
    /* AT LEAST ONE: a verb that reads its key again under its lock (2027-04-19-key-under-lock.sql's house pattern; hr_bank_move since
       1129-press-keys-hold.sql) carries two, and P6b holds EACH to the body's own write (a drifted second read is red there). */
    ok(Number(r.guards) >= 1,
      `P6 CHAIN-END: ${r.sig} carries ${r.guards} hr_intent_replay call(s), expected at least 1`
      + `${r.err ? ' (' + r.err + ')' : ''}. Either the migration stopped patching it, or a LATER `
      + 'migration restated the body from a template and deleted the hardening — which is the '
      + 'b484–b487 class. Re-applying 2026-09-03-intent-mismatch-class.sql is the fix.');
    ok(Number(r.raw) === 0,
      `P6: ${r.sig} still reads player_intents directly (position ${r.raw}) — a body that reads the `
      + 'cache twice, once through the guard and once around it, is unguarded.');

    /* ── P6b. CORRESPONDENCE (Security condition C1) ────────────────────────
       Presence is not enough. The guard's arguments and the body's own write
       must be the SAME expression, because they are a matched pair: the read
       compares against exactly what the write filed. Drift between them is
       invisible to every other check here and is not theoretical — it is one
       careless template-restatement away, and it does not fail loudly, it
       refuses every legitimate retry of that verb in production. EVERY call is held to it (guardArgs reads them all). */
    ok(Array.isArray(r.writes) && r.writes.length >= 1,
      `P6b: ${r.sig} calls the guard but has NO player_intents write site. A verb that reads the `
      + 'cache and never claims it re-executes on every retry.');
    for (const g of (Array.isArray(r.guard) && r.guard.length ? r.guard : [null])) {
      ok(g && !g.argc,
        `P6b: ${r.sig}'s hr_intent_replay call does not take four arguments `
        + `(${JSON.stringify(g)}). The signature is (uid, slot, idem, intent).`);
      if (!g || g.argc) continue;
      ok(g.uid === 'v_uid' && g.idem === 'p_idem',
        `P6b: ${r.sig} passes ${g.uid}/${g.idem} where v_uid/p_idem are expected — the guard must be `
        + "asked about the caller's own key, not one the body computed.");
      for (const w of (r.writes || [])) {
        const cols = w.cols === 'user_id,intent_id,slot,intent,result,at';
        ok(cols,
          `P6b: ${r.sig} writes player_intents with the column list "${w.cols}". The comparison below `
          + 'is positional, so a reordered or extended insert makes it compare the wrong things — fix '
          + 'the extraction before trusting the rest of this check.');
        if (!cols) continue;
        ok(w.vals[2] === g.slot,
          `P6b SLOT DRIFT in ${r.sig}: it FILES the key under slot \`${w.vals[2]}\` and asks the guard `
          + `about \`${g.slot}\`. Those must be one expression.`);
        ok(w.vals[3] === g.label,
          `P6b LABEL DRIFT in ${r.sig}: it FILES the key under intent \`${w.vals[3]}\` and asks the `
          + `guard about \`${g.label}\`. Every genuine retry of this verb now answers `
          + 'intent_mismatch — a refusal for a call that already succeeded. This is exactly what a '
          + 'template restatement that changed the WRITTEN label and left the guard argument alone '
          + 'looks like; correct the table in §2 of 2026-09-03-intent-mismatch-class.sql and '
          + 're-apply it.');
      }
    }
  }

  // ── P7 ────────────────────────────────────────────────────────────────
  const sql = String(o.p7 || '');
  for (const role of ['public', 'anon', 'authenticated', 'service_role']) {
    const re = new RegExp(
      String.raw`revoke\s+execute\s+on\s+function\s+public\.hr_intent_replay\s*\([^)]*\)\s*from[^;]*\b`
      + role + String.raw`\b`, 'i');
    ok(re.test(sql),
      `P7: ${MIG} does not revoke EXECUTE on hr_intent_replay from \`${role}\`. All four, every `
      + "time: production's default ACL for FUNCTIONS owned by postgres in public is "
      + '{postgres=X, service_role=X} (measured 2026-08-30), and the supabase_admin default ACL — '
      + 'which applies to anything not owned by postgres — additionally carries anon and '
      + 'authenticated. Revoking three of the four leaves the privilege intact via the fourth.');
  }
  ok(!/grant\s+execute\s+on\s+function\s+public\.hr_intent_replay/i.test(sql),
    `P7: ${MIG} GRANTS execute on hr_intent_replay to someone. It takes a uuid ARGUMENT; the `
    + 'correct ACL is the empty one, and the twelve SECURITY DEFINER callers reach it without a '
    + 'grant because a definer function runs as its owner.');
}

/** The guard, as a function, so tests/run-smoke.mjs can call it. */
export async function intentMismatchGuard() {
  problems.length = 0;
  grade(await run());
  return [...problems];
}

// ── main (only when run directly; run-smoke imports the guard above) ─────
const argv = process.argv.slice(2);
const RUN_DIRECTLY = isMain(import.meta.url);
if (RUN_DIRECTLY) {
  if (argv.includes('--list')) {
    for (const [id, m] of Object.entries(MUTATIONS)) console.log(`${id.padEnd(26)} ${m.why}`);
    process.exit(0);
  }

  const mutateArg = argv.find((a) => a.startsWith('--mutate='));
  const selftest = argv.includes('--selftest');

  if (selftest) {
    let bad = 0;
    for (const id of Object.keys(MUTATIONS)) {
      problems.length = 0;
      let caught = false;
      try { grade(await run(id)); caught = problems.length > 0; }
      catch (e) { caught = true; }   // a mutation that makes the run throw is also caught
      console.log(`${caught ? 'CAUGHT ' : 'MISSED '} ${id}`);
      if (!caught) { bad++; console.log(`         ${MUTATIONS[id].why}`); }
    }
    console.log(bad ? `\n${bad} mutation(s) NOT caught — the guard is blind to them.`
      : `\nall ${Object.keys(MUTATIONS).length} mutations caught.`);
    process.exit(bad ? 1 : 0);
  }

  grade(await run(mutateArg ? mutateArg.split('=')[1] : undefined));
  if (problems.length) {
    console.error(`intent-mismatch: ${problems.length} problem(s)\n`);
    for (const p of problems) console.error(`  ✗ ${p}`);
    process.exit(mutateArg ? 0 : 1);
  }
  /* DERIVED, not typed (the b339 lesson: "DO NOT WRITE A COUNT HERE"). This line
     said "twelve" while the list was thirteen, which is exactly how a number in
     prose starts lying about the assertion beside it. */
  console.log(`intent-mismatch: green — one key answers one intent on one slot, a genuine replay `
    + `still replays, ${GUARDED.length} bodies guarded at chain end, the helper reaches nobody.`);
  if (mutateArg) { console.error('the mutation was NOT caught'); process.exit(1); }
}
