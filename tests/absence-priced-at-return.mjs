#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/absence-priced-at-return.mjs — SETTLE BEFORE MUTATE (Security F1).
//
//   node tests/absence-priced-at-return.mjs                 clean run
//   node tests/absence-priced-at-return.mjs --list          the mutation catalogue
//   node tests/absence-priced-at-return.mjs --mutate=<id>   one planted defect
//   node tests/absence-priced-at-return.mjs --mutate        every mutation must be CAUGHT
//   node tests/absence-priced-at-return.mjs --selftest      (same as --mutate)
//
// docs/planning/SEC_ABSENCE_PRICED_AT_RETURN_2026-09-28.md. The return settle
// prices the whole open window `[accrued_to, now)` with the character as it is
// AT THE REQUEST, and nothing forced it to run before a verb that adds a
// priceable input. Production (2026-09-27): a pickaxe claimed at 00:58 paid
// +13.5 % ore over a 7.25 h mithril night mined at 12.80 s without it.
//
// ── WHAT IT DRIVES ──────────────────────────────────────────────────────────
// The REAL edge modules (shop-buy.js, eat.js, set-activity.js)
// behind the same one-statement `exec` seam index.ts hands them, as `hr_engine`,
// against the REAL migration chain in PGlite.
//
// ⚠ THE HARNESS `accrue` IS NOT index.ts's accrue. index.ts is Deno TypeScript,
//   so the harness calls `collectCurrentWindow` WITHOUT `pointerSurvives`: the
//   privileged SWITCH-collect (set-activity.js ~L1035, `callerAuthority:
//   CALLER_AUTHORITY`). It has no ACCRUE_MIN_MS floor, stamps `accrued_to` at
//   now() and DROPS the leftover partial action. index.ts's accrue keeps the
//   floor, defers that remainder and owns the degrade ladder. What the two
//   share is the computeAccrual literal (A14 proves both call sites hand the
//   engine the same input set) and the seed/key derivation. So every "accrue"
//   below ends its order in the privileged collect: R2 proves the ORDER
//   of two gestures moves no value under that collect, not that index.ts's
//   accrue pays the same bytes.
//
// ⚠ ONE HARNESS PRIVILEGE, STATED. The seed of a window is
//   hr_seed(user, slot, 'accrue:<watermark>') — a per-character secret. R1 and
//   R2 compare two ORDERS OF THE SAME GESTURES, which needs two characters with
//   the same dice; the exec seam replaces the `seed` column of the seed read
//   with one constant. Nothing else is touched, and the salt (the key half) is
//   the real one.
//
// ── THE CLAIMS ─────────────────────────────────────────────────────────────
//   R1   RETIRED 2026-10-19 with the market's edge verbs (a pickaxe bought from another player at
//        return): no verb puts a tool in the bag at return now. R2 and S2/S3 keep the order proven.
//   R2   eat an all-XP meal then settle a Hearth night == settle then eat
//        (fuel burnt, XP), and the live buff keeps its full duration. (A gather-speed
//        roast over a mining night until the one-town-work cut retired gathering;
//        the town night the settle prices now is the Hearth's fuel run.) (A combat night
//        outside a hunt session no longer exists, lane C2: the hunt prices its
//        own buffs from each segment's `from`, tests/buff-queue.mjs R6.)
//        THE CLOCK RULE: each order runs in ONE transaction, so now() is one
//        instant and the time between the eat and the settle is pinned to ZERO
//        in both orders. A sub-minute settle→eat gap (a boot settle, then a tap
//        seconds later) is therefore OUT OF R2's REACH. That case is owned by
//        tests/buff-queue.mjs R6 (`--mutate=noFrom`: a segment pays nothing
//        before its `from`) plus F2's 180 s `settle_first` refusal
//        (2026-09-28-settle-before-mutate.sql). The equality itself is proven
//        to bite by `--mutate=eatSettlesBuffed`; `flipCollectEat` is caught
//        earlier, by R2-CONTROL (F2 refuses the stale eat), not by the equality.
//   R3   RETIRED 2026-10-19 with the market (the self-market loop).
//   R4   (world-tick P5 fold) — not in this file; tests/world-tick-parity.mjs.
//   R5   a client-direct RPC on a stale row — F2 (lane C), NOT this lane. Noted.
//   S1   a window under the floor writes nothing: no apply, no version bump
//        beyond the verb's own, accrued_to untouched. The floor of a town
//        pointer is accrual.js TOWN_SETTLE_MIN_MS (15 s, lane c-live-town-work),
//        so the window is 10 s; it was 30 s under the old 60 s floor.
//   S2   the settle DEFERS its sub-action remainder (the pointer survives):
//        after a paid settle, now − accrued_to is in (0, one action).
//   S3   the receipt reaches the client: `collected` on the body equals what
//        the database moved, the envelope is the post-settle+commit state, and
//        a commit refused AFTER a paid settle still carries `collected`.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job economy-selftests-2, step "Settle before mutate — the absence is priced at the state it was earned in"):
//  SETTLE BEFORE MUTATE (Security F1, 2026-09-28). Every edge verb that adds
//  or changes a priceable input settles the open window at the OLD state
//  first. Measured orders, not markers: a pickaxe bought at return vs
//  accrue-first at production shape (R1), a claim that settles (R1c), a
//  feast eaten at return (R2), the cross-slot self-market loop (R3), the
//  sub-minute no-write, the deferred remainder, the receipt on success and
//  refusal, and the party fence's second class. --mutate plants five.
// ════════════════════════════════════════════════════════════════════════

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { lendBuffs } from './_lent-buffs.mjs';
/* The fuel runs left with the old skill (lane/cloud-retire-flame-skill); the town path this guard prices is inert machinery
   until its own retirement, driven here by the fixture rows, planted in the replayed catalogue and the loaded edge. */
import { plantFuelRuns, plantEdgeDir } from './_fuel-runs.mjs';
import { xpForLevel } from '../src/core/xp.js';
import { setGold } from './_gold.mjs';

const FN = (f) => join(ROOT, 'supabase', 'functions', 'hr-accrue', f);

const ROW = (verb, bucket, v) =>
  `  ${verb}: Object.freeze({ bucket: '${bucket}', needsKey: true, collectsFirst: ${v} }),`;

/* R2's equality failure opens with this text. A mutation with `by` counts as
   CAUGHT only when a failure starting with `by` is in the run, so the claim it
   was planted against has to be the one that bites. */
const R2_EQ = 'R2: a roast eaten at return re-priced the mining night before it';

/* ── THE MUTATION CATALOGUE ─────────────────────────────────────────────────
   Each entry plants a REAL defect in the edge half. `--mutate` demands every
   one turns the run RED; an anchor that does not match exactly once is a
   HARNESS failure, never a pass. */
const MUTATIONS = {
  flipCollectEat: {
    file: FN('intents.js'),
    why: 'eat goes back to collectsFirst:false — a feast eaten at return is paid over the whole '
       + 'absence and then runs its full duration anyway (R2)',
    find: ROW('eat', 'activity', 'true'),
    repl: ROW('eat', 'activity', 'false'),
  },
  /* The settle still runs FIRST, but the envelope it prices carries the feast's
     segment running from the window's start — the pre-F1/F3 pricing. Only the
     R2 equality can see it: the eat is not refused, so R2-CONTROL stays green. */
  eatSettlesBuffed: {
    file: FN('eat.js'),
    why: 'the eat\'s settle prices the night with the feast\'s buff already applied — +5 % drops '
       + 'over the whole absence, then the buff runs its full duration anyway (R2 equality)',
    by: R2_EQ,
    claim: 'THE R2 EQUALITY',
    find: 'env: read.env,',
    repl: 'env: food.hasBuff ? { ...read.env, buffs: [...(read.env.buffs || []), { '
       + 'type: ITEMS[food.item].buff.type, magnitude: ITEMS[food.item].buff.magnitude, '
       + 'from: read.env.state.accrued_to, '
       + 'until: new Date(read.nowMs + ITEMS[food.item].buff.durationMs).toISOString() }] } : read.env,',
  },
  settleStampsNow: {
    file: FN('set-activity.js'),
    why: 'the settle takes the switch\'s \'collect\' privilege — it stamps now() and forfeits the '
       + 'sub-action remainder on every purchase (S2)',
    find: '    callerAuthority: pointerSurvives ? null : CALLER_AUTHORITY,',
    repl: '    callerAuthority: CALLER_AUTHORITY,',
  },
};

// ── args ────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const has = (n) => argv.includes(`--${n}`);
const argOf = (n) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`));
  return hit === undefined ? null : hit.slice(n.length + 3);
};

const SEED = 0x5eed1e55;                         // the one harness privilege
const HOURS = 7.25;
/* The Hearth's Bones run: the town pointer since the one-town-work cut (a mithril miner before it). */
const NODE = 'fuel_bones';
const ORE = 'bones';                 // the fuel the night burns (named ORE since the mining night)
const STOCK = 1000000;
const FEAST = 'cooked_trout';       // all_xp, 3 min: a buff the Hearth night's XP reads
const FEAST_BUFF = 'all_xp';
const FEAST_MS = 180000;
/* A Shop row that survives the cut (the gathering tools left with it): any buy settles first. */
const OFFER = 'supply.leather_gloves';

const U = {
  e: '00000000-0000-4000-bf1a-00000000000e',      // R2 order A: eat, then settle
  f: '00000000-0000-4000-bf1a-00000000000f',      // R2 order B: settle, then eat
  s: '00000000-0000-4000-bf1a-000000000051',      // S1: sub-minute window
  g: '00000000-0000-4000-bf1a-000000000052',      // S2: the deferred remainder
};

const uuid = () => crypto.randomUUID();

/* Mutated modules are imported FROM DISK and import their siblings by relative
   path, so the function directory and src/ are copied to a temp root at the same
   depth, the patched file is overwritten there, and the copy is imported. */
async function loadModules(mutate) {
  const { pathToFileURL } = await import('node:url');
  let dir = FN('');
  if (mutate) {
    const m = MUTATIONS[mutate];
    if (!m) { const e = new Error(`unknown mutation "${mutate}"`); e.harness = true; throw e; }
    const src = (await readFile(m.file, 'utf8')).replace(/\r\n/g, '\n');
    const n = src.split(m.find).length - 1;
    if (n !== 1) {
      const e = new Error(`mutation "${mutate}" anchor matched ${n} times (need exactly 1)`);
      e.harness = true; throw e;
    }
    const { writeFile, mkdtemp, cp } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const base = await mkdtemp(join(tmpdir(), 'hr-f1-'));
    dir = join(base, 'supabase', 'functions', 'hr-accrue');
    await cp(FN(''), dir, { recursive: true });
    await cp(join(ROOT, 'src'), join(base, 'src'), { recursive: true });
    await writeFile(join(dir, m.file.split(/[\\/]/).pop()), src.replace(m.find, m.repl), 'utf8');
  }
  await plantEdgeDir(dir);
  const bust = `?t=${Date.now()}${Math.random()}`;
  const imp = async (f) => import(pathToFileURL(join(dir, f)).href + bust);
  const mods = {
    sa: await imp('set-activity.js'),
    eat: await imp('eat.js'),
    sb: await imp('shop-buy.js'),
    it: await imp('intents.js'),
  };
  /* The helper this lane adds. Absent on the base build — the arms that need
     it then report RED rather than the harness crashing. */
  try { mods.sf = await imp('settle-first.js'); } catch { mods.sf = null; }
  /* the rows these modules read, for the feast lent below */
  mods.ITEMS = (await import(pathToFileURL(join(dir, '..', '..', '..', 'src', 'data', 'items.js')).href)).ITEMS;
  return mods;
}

/** THE SEAM, as `hr_engine` (zero table privileges). The one harness privilege:
    the `seed` column of the seed read is replaced — see the header. */
function makeExec(db) {
  return async (text, params) => {
    await db.exec('set role hr_engine');
    let rows;
    try { rows = (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
    if (/hr_seed\(/.test(text) && rows[0] && 'seed' in rows[0]) rows[0] = { ...rows[0], seed: SEED };
    return rows;
  };
}

async function run(mutate) {
  const fails = [];
  const notes = [];
  const ok = (c, m) => { if (!c) fails.push(m); return !!c; };
  const mods = await loadModules(mutate);
  const { sa, eat, it } = mods;

  let db;
  try { ({ db } = await bootReplay()); } catch (e) {
    if (e.harness) throw e;
    return { fails: [`the migration chain would not apply: ${e.message}`], notes };
  }
  await plantFuelRuns(db);
  await lendBuffs(mods.ITEMS, { [FEAST]: [FEAST_BUFF, 2, FEAST_MS] }, (sql, p) => db.query(sql, p));
  const exec = makeExec(db);
  const q = async (t, p) => (await db.query(t, p)).rows;
  const clearGate = () => db.query('delete from public.hr_rate_counters');

  const create = async (uid, slot = 0) => {
    await db.query('insert into auth.users(id) values ($1) on conflict (id) do nothing', [uid]);
    await db.query('insert into profiles(id, display_name) values ($1,$2) '
      + 'on conflict (id) do update set display_name = excluded.display_name', [uid, 'F1' + uid.slice(-4)]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
    await db.query('select public.hr_create_character($1::int)', [slot]);
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  };
  const qty = async (uid, item, slot = 0) => Number((await q(
    'select qty::text q from public.player_inventory where user_id=$1 and slot=$2 and item_id=$3',
    [uid, slot, item]))[0]?.q ?? 0);
  const give = (uid, item, n, slot = 0) => q(
    `insert into public.player_inventory (user_id, slot, item_id, qty) values ($1,$2,$3,$4)
     on conflict (user_id, slot, item_id) do update set qty = excluded.qty`, [uid, slot, item, n]);
  const xpOf = async (uid, skill, slot = 0) => Number((await q(
    'select xp::text x from public.player_skills where user_id=$1 and slot=$2 and skill_id=$3',
    [uid, slot, skill]))[0]?.x ?? 0);
  const row = async (uid, slot = 0) => (await q(
    `select version::text v, extract(epoch from accrued_to)*1000 as at_ms,
            extract(epoch from now())*1000 as now_ms,
            coalesce((select w.gold from public.account_wallet w where w.user_id = $1), 0)::text g, buffs
       from public.player_state where user_id=$1 and slot=$2`, [uid, slot]))[0];

  /** A Hearth hero at the production shape: Inner Flame 61, a bag of Bones far past what a night burns, on
      fuel_bones, with the window open for 7.25 h. */
  const miner = async (uid, slot = 0) => {
    await q(
      `insert into public.player_skills (user_id, slot, skill_id, xp) values ($1,$2,'inner_flame',$3)
       on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`,
      [uid, slot, xpForLevel(61)]);
    await give(uid, ORE, STOCK, slot);
    await setGold(q, uid, slot, 100000);   // the ACCOUNT purse (2026-12-15-account-gold.sql)
    /* A FRESH ABSENCE, so a FRESH WORK DAY (1059-company-trades.sql): the fixture rewinds the watermarks for each arm on one real
       day, and the work an earlier arm's absence spent would otherwise count against this one's (8 h a day: the second absence
       would pay nothing). */
    await q(`update public.player_state set buffs = '[]'::jsonb,
               active_kind = 'artisan', active_id = $3,
               active_since = now() - make_interval(secs => $4),
               accrued_to   = now() - make_interval(secs => $4),
               work_day = null, work_ms = 0
             where user_id=$1 and slot=$2`, [uid, slot, NODE, HOURS * 3600]);
  };

  /** A privileged SWITCH-collect standing in for index.ts's accrue — see the
      header: no floor, stamps now(), drops the partial action. Reads with the
      `accrue` bucket, the gate index.ts spends. */
  const accrue = async (uid, slot = 0) => {
    await clearGate();
    const [read] = await exec(sa.READ_SQL, [uid, slot, 'accrue']);
    const env = read.state;
    const c = await sa.collectCurrentWindow({
      exec, user: uid, slot, env, st: env.state,
      nowMs: new Date(read.now).getTime(), capMs: Number(read.cap_ms) || 0,
    });
    if (!ok(c.outcome === 'paid' || c.outcome === 'nothing',
      `HARNESS: the accrue settle for ${uid.slice(-4)} was refused: ${JSON.stringify(c).slice(0, 240)}`)) return null;
    return c;
  };

  try {
    for (const k of Object.keys(U)) await create(U[k]);

    // ══ R1 / R3 RETIRED 2026-10-19: both bought the pickaxe from ANOTHER PLAYER (market_buy), and the
    //    market's edge verbs left with the old market (Security, reopen review). No other verb puts a tool in
    //    the bag at return (the shop sells none); the settle-before-mutate ORDER is still proven by R2 (a
    //    feast eaten at return) and S2/S3 (a shop purchase settles first and reports what it paid).

    // ══ S2 — THE SETTLE DEFERS ITS REMAINDER ═════════════════════════════
    //    A Dragon Bones run (2,000 ms authored, 3,200 ms an action): a window of 1 h + 2.4 s leaves 1,125 actions and a
    //    2.4 s remainder, far past the edge's read-to-apply latency, so a stamped now() cannot pass for it. The pointer
    //    survives a purchase, so that remainder stays OPEN (accrued_to lands ~2.4 s before the settle's own now); a
    //    switch's collect would stamp now() and forfeit it.
    {
      await miner(U.g);
      await give(U.g, 'dragon_bones', STOCK);
      await q(`update public.player_state
                  set active_id = 'fuel_dragon_bones',
                      accrued_to = now() - interval '3602.4 seconds', active_since = now() - interval '3602.4 seconds'
                where user_id=$1 and slot=0`, [U.g]);
      await clearGate();
      const r = await mods.sb.runShopBuy({ exec, user: U.g, slot: 0, intentId: uuid(), offer: OFFER, qty: 1 });
      ok(r.status === 200 && r.body.ok === true, `S2-CONTROL: the shop buy refused ${JSON.stringify(r.body).slice(0, 240)}`);
      /* The settle's OWN clock, not the commit's: the settle's ledger row is stamped by its apply's now(), so the gap
         between it and the watermark is the deferred remainder plus the edge's read-to-apply latency, never the commit's
         wall time. */
      const settledAt = Number((await q(
        "select extract(epoch from at)*1000 as ms from public.player_ledger where user_id=$1 and slot=0 and kind = 'craft' order by at desc limit 1",
        [U.g]))[0]?.ms);
      const lag = settledAt - Number((await row(U.g)).at_ms);
      ok(lag > 1500 && lag < 4200,
        `S2: after the buy's settle, settle-now − accrued_to = ${lag.toFixed(0)} ms (expected ~2,400 plus the read-to-apply latency). `
        + 'A settle whose pointer survives must DEFER the sub-action remainder; ~0 means it stamped '
        + 'now() and forfeited the partial action on every purchase, > one action means it did not settle.');
    }

    // ══ S3 — THE RECEIPT REACHES THE CLIENT (a shop purchase at return, since the market left) ══
    {
      await miner(U.g);
      const ore0 = await qty(U.g, ORE);
      await clearGate();
      const r = await mods.sb.runShopBuy({ exec, user: U.g, slot: 0, intentId: uuid(), offer: OFFER, qty: 1 });
      const moved = (await qty(U.g, ORE)) - ore0;
      ok(r.status === 200 && r.body.ok === true, `S3-CONTROL: the shop buy refused ${JSON.stringify(r.body).slice(0, 240)}`);
      const c = r.body.collected;
      ok(moved < 0 && c && c.items && Number(c.items[ORE]) === moved,
        `S3: the buy's body reports collected=${JSON.stringify(c && c.items)} but the database moved `
        + `${moved} ${ORE}. Render it, do not recompute it — and it must be the server's number.`);
      const envOre = r.body.inventory && Number(r.body.inventory[ORE]);
      ok(envOre === await qty(U.g, ORE),
        `S3: the buy's envelope says ${envOre} ${ORE}, the database ${await qty(U.g, ORE)} — the `
        + 'envelope is not the post-settle, post-commit state');

      /* A commit refused AFTER a paid settle still carries the settle's receipt (a purse that cannot pay). */
      await miner(U.g);
      await setGold(q, U.g, 0, 0);
      const ore1 = await qty(U.g, ORE);
      await clearGate();
      const poor = await mods.sb.runShopBuy({ exec, user: U.g, slot: 0, intentId: uuid(), offer: OFFER, qty: 1 });
      const moved1 = (await qty(U.g, ORE)) - ore1;
      ok(poor.status === 409 && poor.body.ok === false,
        `S3-CONTROL: a buy with an empty purse answered ${poor.status}`);
      ok(poor.body.collected && Number(poor.body.collected.items[ORE]) === moved1 && moved1 < 0,
        `S3: the settle burnt ${-moved1} ${ORE} and the refused buy reported `
        + `collected=${JSON.stringify(poor.body.collected)}. The settle is its own apply and stays `
        + 'paid — the body has to be able to say so (set_activity\'s C5).');
    }

    // ══ R2 — A FEAST EATEN AT RETURN ═════════════════════════════════════
    {
      /* A Hearth hero on a two-hour night with an all-XP meal in the bag. */
      const fighter = async (uid) => {
        await miner(uid);
        await give(uid, FEAST, 1);
        await q(`update public.player_state
                    set active_since = now() - interval '2 hours', accrued_to = now() - interval '2 hours'
                  where user_id=$1 and slot=0`, [uid]);
      };
      const snap = async (uid) => {
        const inv = Object.fromEntries((await q(
          'select item_id, qty::text q from public.player_inventory where user_id=$1 and slot=0', [uid]))
          .map((r) => [r.item_id, Number(r.q)]));
        const sk = Object.fromEntries((await q(
          'select skill_id, xp::text x from public.player_skills where user_id=$1 and slot=0', [uid]))
          .map((r) => [r.skill_id, Number(r.x)]));
        const r = await row(uid);
        return { inv, sk, gold: Number(r.g) };
      };
      const diff = (a, b) => {
        const out = {};
        for (const part of ['inv', 'sk']) {
          const keys = new Set([...Object.keys(a[part]), ...Object.keys(b[part])]);
          for (const k of keys) {
            const d = (b[part][k] || 0) - (a[part][k] || 0);
            if (d) out[`${part}.${k}`] = d;
          }
        }
        if (b.gold !== a.gold) out.gold = b.gold - a.gold;
        return out;
      };
      const eatFeast = async (uid) => {
        await clearGate();
        return eat.runEat({ exec, user: U[uid], slot: 0, intentId: uuid(), item: FEAST, auto: false });
      };

      /* ONE CLOCK PER ORDER. Each order runs in one transaction, so now() is the
         same instant for fighter() and for the first settling verb and both
         orders price exactly two hours. Unpinned, the window is two hours PLUS
         the wall time from fighter() to the first settle, which differs between
         the orders: on a loaded machine (2026-10-03, six suites in parallel) it
         crossed a goblin kill and R2 went red with no defect (bones 752 vs 750;
         reproduced by sleeping 12 s inside order A). */
      const oneClock = async (fn) => {
        await db.exec('begin');
        try { const r = await fn(); await db.exec('commit'); return r; }
        catch (e) { await db.exec('rollback'); throw e; }
      };

      const { dE, eatAt } = await oneClock(async () => {
        await fighter(U.e);
        const e0 = await snap(U.e);
        const ea = await eatFeast('e');
        ok(ea.status === 200 && ea.body.ok === true, `R2-CONTROL: order A's eat refused ${JSON.stringify(ea.body).slice(0, 240)}`);
        const at = Number((await row(U.e)).now_ms);
        await accrue(U.e);
        return { dE: diff(e0, await snap(U.e)), eatAt: at };
      });

      const dF = await oneClock(async () => {
        await fighter(U.f);
        const f0 = await snap(U.f);
        await accrue(U.f);
        const fb = await eatFeast('f');
        ok(fb.status === 200 && fb.body.ok === true, `R2-CONTROL: order B's eat refused ${JSON.stringify(fb.body).slice(0, 240)}`);
        return diff(f0, await snap(U.f));
      });

      notes.push(`R2: eat→settle ${JSON.stringify(dE)}`);
      notes.push(`R2: settle→eat ${JSON.stringify(dF)}`);
      ok(Object.keys(dF).length > 2 && (dF['inv.' + FEAST] === -1),
        `R2-CONTROL: the settle-first night moved ${JSON.stringify(dF)} — no fuel was burnt, or the `
        + 'feast was not eaten, so an equality would be vacuous');
      const differ = [...new Set([...Object.keys(dE), ...Object.keys(dF)])]
        .filter((k) => dE[k] !== dF[k]).map((k) => `${k} ${dE[k] ?? 0} vs ${dF[k] ?? 0}`).join(', ');
      ok(JSON.stringify(Object.entries(dE).sort()) === JSON.stringify(Object.entries(dF).sort()),
        `${R2_EQ} — eat→settle vs settle→eat differ on ${differ}. eat→settle `
        + `moved ${JSON.stringify(dE)}, settle→eat moved ${JSON.stringify(dF)}. A three-minute food `
        + 'must never buy a night of extra XP.');
      const buffs = (await row(U.e)).buffs || [];
      const drop = buffs.find((b) => b && b.type === FEAST_BUFF);
      const left = drop ? Date.parse(drop.until) - eatAt : -1;
      ok(drop && left >= FEAST_MS - 5000,
        `R2: after eat→settle the ${FEAST_BUFF} buff has ${left} ms left of its ${FEAST_MS} — the live `
        + `buff must keep its full duration (${JSON.stringify(buffs)})`);
    }

    // ══ S1 — A WINDOW UNDER THE (15 s TOWN) FLOOR WRITES NOTHING ════════════
    {
      await miner(U.s);
      await q(`update public.player_state set accrued_to = now() - interval '10 seconds'
                where user_id=$1 and slot=0`, [U.s]);
      const before = await row(U.s);
      /* Rows a SETTLE writes (a window's pay), never rows a buy writes. */
      const settleRows = async () => Number((await q(
        `select count(*)::text n from public.player_ledger
          where user_id=$1 and kind in ('accrue','gather','combat','craft')`, [U.s]))[0].n);
      const ledger0 = await settleRows();
      await clearGate();
      const r = await mods.sb.runShopBuy({ exec, user: U.s, slot: 0, intentId: uuid(), offer: OFFER, qty: 1 });
      const after = await row(U.s);
      const ledger1 = await settleRows();
      ok(r.status === 200 && r.body.ok === true, `S1-CONTROL: the shop buy refused ${JSON.stringify(r.body).slice(0, 240)}`);
      ok(Number(after.v) === Number(before.v) + 1,
        `S1: a buy over a 10 s window bumped version ${before.v} → ${after.v}; only the buy may write`);
      ok(Math.abs(Number(after.at_ms) - Number(before.at_ms)) < 1,
        'S1: a sub-floor window moved accrued_to — the settle wrote a window shorter than the floor');
      ok(ledger1 === ledger0, `S1: ${ledger1 - ledger0} settle ledger row(s) for a buy over a 10 s window`);
      ok(r.body.collected === null, `S1: collected=${JSON.stringify(r.body.collected)} for a window that paid nothing`);
    }

    // ══ R5 — NOT THIS LANE ═══════════════════════════════════════════════
    notes.push('R5: client-direct RPCs on a stale row (hr_claim_quest/goal/daily/milestone/rank, '
      + 'and the rest) are F2 (lane C, hr_require_settled). The literal '
      + 'production path — road_forge claimed via hr_claim_quest — stays open until F2 applies.');
  } catch (e) {
    if (e && e.harness) throw e;
    fails.push(`unexpected: ${e && e.stack || e}`);
  } finally {
    await db.close();
  }
  return { fails, notes };
}

// ════════════════════════════════════════════════════════════════════════
async function main() {
  if (has('list')) {
    for (const [k, m] of Object.entries(MUTATIONS)) console.log(`${k.padEnd(20)} ${m.why}`);
    return 0;
  }
  const one = argOf('mutate');
  if (has('mutate') || has('selftest') || one) {
    const ids = one ? [one] : Object.keys(MUTATIONS);
    let slipped = 0;
    for (const id of ids) {
      const m = MUTATIONS[id];
      if (!m) { const e = new Error(`unknown mutation "${id}"`); e.harness = true; throw e; }
      const { fails } = await run(id);
      const hit = m.by ? fails.find((f) => f.startsWith(m.by)) : fails[0];
      if (hit) {
        console.log(m.by
          ? `  CAUGHT   ${id} BY ${m.claim} — ${hit.slice(m.by.length + 3, m.by.length + 3 + 320)}`
          : `  CAUGHT   ${id} — ${hit.slice(0, 160)}`);
      } else if (fails.length) {
        slipped++;
        console.log(`  SLIPPED  ${id} — ${m.claim} did not bite; red only by: ${fails[0].slice(0, 160)}`);
      } else { slipped++; console.log(`  SLIPPED  ${id} — ${m.why}`); }
    }
    console.log(slipped ? `absence-priced-at-return --mutate: ${slipped} SLIPPED` : `absence-priced-at-return --mutate: all ${ids.length} caught`);
    return slipped ? 1 : 0;
  }
  const { fails, notes } = await run(null);
  if (has('verbose') || fails.length) for (const n of notes) console.log(`  · ${n}`);
  if (fails.length) {
    console.log(`absence-priced-at-return: RED — ${fails.length} failure(s)`);
    for (const f of fails) console.log(`  ✗ ${f}`);
    return 1;
  }
  console.log('absence-priced-at-return: OK — settle-before-mutate: '
    + 'R2 feast-at-return, S1 sub-minute no-write, S2 remainder deferred, '
    + 'S3 receipt on body+refusal, S4 party second class (real PG + the deployed edge modules)');
  return 0;
}

main().then((c) => process.exit(c), (e) => {
  console.error(e && e.harness ? `harness: ${e.message}` : (e && e.stack || e));
  process.exit(2);
});
