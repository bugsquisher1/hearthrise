#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hero-rename-free.mjs — EACH HERO'S FIRST RENAME IS FREE, ONCE (owner, 2026-12-22; 1648-first-rename-free.sql, S-214).
//
//   node tests/hero-rename-free.mjs            the rules, on the whole replayed chain
//   node tests/hero-rename-free.mjs --mutate   every planted defect must turn a rule RED
//
//   HF-FREE    a hero that never changed its name quotes 0 (free, with the full price beside it); the rename takes no gold, writes one
//              journal row (gold 0, meta.free) and spends it; a price the server did not quote is refused both ways
//   HF-DAY     free or paid, one a day and never in a hunt; the next day the full price is quoted and charged, and 0 is refused
//   HF-KEEP    a refused rename (a taken name, a hunt) spends nothing; a replayed key answers without a second row
//   HF-HERO    each hero of the account has its own; a hero made again in the slot has its own
//   HF-GM      a name a Game Master took back is chosen again at its own door, never at the free rename's, and does not spend it
//   HF-PAID    §1 on heroes of before: one that paid has spent its free rename, one that never did has not, and a rename by an earlier hero
//              of the slot does not count; the file applied again changes nothing
// The paid rename's own rules (names, money, grants) are tests/hero-rename.mjs.
// ci-step: db-replay-17 | First rename free - one a hero, spent once, no gold, then the full price (1648)
// ci-run: node tests/hero-rename-free.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hero-rename-free.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bootReplay, closeReplays, ROOT } from './schema-replay.mjs';
import { renamePrice } from '../src/data/hero-rename.js';
import { pressMade } from './_slots.mjs';

const FILE = '1648-first-rename-free.sql';
const MUTATE = process.argv.includes('--mutate') || process.argv.includes('--selftest');

/* §4 is blinded so the arms below, not the file's own self-check, judge each mutant. */
const SELFCHECK_BLIND = ["v_try text; v_full bigint; v_gold bigint;\nbegin\n", "v_try text; v_full bigint; v_gold bigint;\nbegin\n  if true then return; end if;   -- mutant: §4 short-circuited\n"];
const MUTANTS = {
  never_spent: { why: 'the free rename is never spent: every rename is free',
    find: 'free_rename_at = coalesce(free_rename_at, now())', repl: 'free_rename_at = free_rename_at' },
  never_free: { why: 'the quote never offers the free rename',
    find: 'v_free := v_name.user_id is not null and v_name.free_rename_at is null;', repl: 'v_free := false;' },
  zero_accepted: { why: 'the client\'s 0 is not held to the quote: every rename is free to a forged press',
    find: '  if v_price <> p_price then', repl: '  if v_price <> p_price and p_price > 0 then' },
  gm_door: { why: 'a hero on a Game Master\'s placeholder renames at the free price here, and its account stays flagged',
    find: "  if (v_q->>'moderated')::boolean then", repl: '  if false then' },
  day_ignored: { why: 'the free rename skips the day\'s limit and the hunt',
    find: "    'available', not v_hunt and v_n < r.per_day,", repl: "    'available', v_free or (not v_hunt and v_n < r.per_day)," },
  paid_again: { why: 'a hero that already paid for a rename is given a free one',
    find: "where l.kind = 'shop' and l.intent like", repl: "where false and l.intent like" },
  old_hero_counts: { why: 'a rename by an earlier hero of the slot spends the new hero\'s',
    find: ' and l.at >= ps.created_at', repl: '' },
};

const COLORS = '{"head":2,"body":3,"legs":0,"feet":1}';
const harness = (m) => Object.assign(new Error(m), { harness: true });

async function run(m) {
  const problems = [];
  const ok = (cond, msg) => { if (!cond) problems.push(msg); };
  const patch = m ? [[m.find, m.repl], SELFCHECK_BLIND] : [];
  let file = readFileSync(join(ROOT, 'supabase', 'migrations', FILE), 'utf8').replace(/\r/g, '');
  for (const [a, b] of patch) { if (file.split(a).length !== 2) throw harness('the anchor is not there once: ' + a); file = file.replace(a, () => b); }
  const { db } = await bootReplay(m ? { patches: new Map([[FILE, patch]]), upTo: FILE } : {});
  try {
    const q = async (sql, p) => (await db.query(sql, p)).rows;
    const one = async (sql, p) => (await q(sql, p))[0];
    const call = async (uid, sql, p) => {
      await q("select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false), set_config('hr.hunt_session','',false)",
        [uid, uid ? JSON.stringify({ sub: uid, role: 'authenticated' }) : '']);
      await q('delete from public.hr_rate_counters');
      return (await one(sql, p)).v;
    };
    const mk = async () => {
      const u = (await one('select gen_random_uuid() as i')).i;
      await q('insert into auth.users (id) values ($1)', [u]);
      await q('insert into public.profiles (id) values ($1) on conflict do nothing', [u]);
      return u;
    };
    const fresh = async (stem) => {
      for (;;) {
        const n = stem + Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 6);
        const v = await one("select coalesce(public.hr_validate_display_name($1)->>'ok','') = 'true' and not exists (select 1 from public.character_names where canonical = public.hr_canon_display_name($1)) ok", [n]);
        if (n.length >= 7 && v.ok) return n;
      }
    };
    const hero = async (u, slot, name, set) => {
      if (slot > 0) await pressMade((sql) => db.query(sql), u);
      const v = await call(u, 'select public.hr_create_hero($1,$2,$3::jsonb,gen_random_uuid(),$4) v', [slot, name, COLORS, set]);
      if (!v || v.ok !== true) throw harness(`hr_create_hero(${slot}) answered ${JSON.stringify(v)}`);
    };
    const rename = (u, s, name, price, key) => call(u, 'select public.hr_hero_rename($1,$2,$3,coalesce($4::uuid, gen_random_uuid())) v', [s, name, price, key || null]);
    const quote = (u, s) => call(u, "select public.hr_state_of($1,$2)->'rename' v", [u, s]);
    const nameOf = async (u, s) => (await one('select name from public.character_names where user_id=$1 and slot=$2', [u, s])).name;
    const goldOf = async (u) => Number((await one('select gold::text g from public.account_wallet where user_id = $1', [u])).g);
    const rowsOf = (u, s) => q("select gold::text g, meta from public.player_ledger where user_id=$1 and slot=$2 and kind='shop' and intent like 'hero\\_rename:%' order by at, id", [u, s]);
    const fullOf = async (u, s) => renamePrice(Number((await one('select public.hr_level_of($1,$2) l', [u, s])).l));
    /* the next day, as far as the limit goes: this hero's rename rows are yesterday's (the journal takes no edit, so the triggers stand aside) */
    const nextDay = async (u) => { await q("set session_replication_role = 'replica'"); await q("update public.player_ledger set at = at - interval '1 day' where user_id = $1 and intent like 'hero\\_rename:%'", [u]); await q("set session_replication_role = 'origin'"); };
    const says = JSON.stringify;

    const A = await mk(), B = await mk();
    const a0 = await fresh('Wren'), a1 = await fresh('Moss'), b0 = await fresh('Kell');
    await hero(A, 0, a0, 'club'); await hero(A, 1, a1, 'healer'); await hero(B, 0, b0, 'club');
    await q('update public.account_wallet set gold = 5000000 where user_id = $1', [A]);
    const full = await fullOf(A, 0), purse = await goldOf(A);

    // HF-FREE, HF-KEEP (a refusal spends nothing)
    let v = await quote(A, 0);
    ok(v && v.free === true && v.price === 0 && v.full_price === full && v.available === true && !v.moderated, `HF-FREE: a hero that never renamed quotes ${says(v)}`);
    v = await rename(A, 0, b0, 0);
    ok(v && v.error === 'name_taken' && (await quote(A, 0)).free === true, `HF-KEEP: a taken name answered ${says(v)}, or spent the free rename`);
    await q("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at) values ($1, 0, 'mill_cellar', now(), now(), now())", [A]);
    v = await rename(A, 0, await fresh('Hunt'), 0);
    ok(v && v.error === 'hunt_open' && (await nameOf(A, 0)) === a0 && (await quote(A, 0)).free === true, `HF-DAY: a free rename in a hunt answered ${says(v)}`);
    await q('delete from public.hunt_sessions where user_id = $1', [A]);
    v = await rename(A, 0, await fresh('Full'), full);
    ok(v && v.error === 'quote_changed', `HF-FREE: the full price on a free rename answered ${says(v)}`);
    const a2 = await fresh('Briar'), key = (await one('select gen_random_uuid() i')).i;
    v = await rename(A, 0, a2, 0, key);
    ok(v && v.ok === true && (await nameOf(A, 0)) === a2 && (await goldOf(A)) === purse, `HF-FREE: the free rename answered ${says(v)}, purse ${await goldOf(A)} of ${purse}`);
    ok(v && v.rename && v.rename.free === false && v.rename.price === full, `HF-FREE: the answer's own quote reads ${says(v && v.rename)}`);
    let led = await rowsOf(A, 0);
    ok(led.length === 1 && Number(led[0].g) === 0 && led[0].meta.free === true && led[0].meta.to === a2, `HF-FREE: the journal holds ${says(led)}`);
    await rename(A, 0, a2, 0, key);
    ok((await rowsOf(A, 0)).length === 1, 'HF-KEEP: a replayed key wrote again');

    // HF-DAY
    v = await rename(A, 0, await fresh('Again'), full);
    ok(v && v.error === 'renamed_today' && (await nameOf(A, 0)) === a2, `HF-DAY: a second rename the same day answered ${says(v)}`);
    await nextDay(A);
    v = await quote(A, 0);
    ok(v && v.free === false && v.price === full && v.available === true, `HF-DAY: the next day it quotes ${says(v)}`);
    v = await rename(A, 0, await fresh('Zero'), 0);
    ok(v && v.error === 'quote_changed' && (await nameOf(A, 0)) === a2, `HF-DAY: a second free rename answered ${says(v)}`);
    const a3 = await fresh('Ashby');
    v = await rename(A, 0, a3, full);
    led = await rowsOf(A, 0);
    ok(v && v.ok === true && (await nameOf(A, 0)) === a3 && (await goldOf(A)) === purse - full && led.length === 2 && Number(led[1].g) === -full && led[1].meta.free === false,
      `HF-DAY: the paid rename answered ${says(v)}, purse ${await goldOf(A)}, journal ${says(led)}`);

    // HF-HERO
    ok((await quote(A, 1)).free === true, 'HF-HERO: one hero\'s rename spent another\'s');

    // HF-GM
    await call('', "select public.hr_mod_force_rename($1,'offensive name',0) v", [B]);
    const held = await nameOf(B, 0);
    v = await rename(B, 0, await fresh('Door'), 0);
    ok(v && v.ok !== true && (await nameOf(B, 0)) === held, `HF-GM: a name taken back was chosen again at the free rename: ${says(v)}`);
    v = await call(B, 'select public.hr_character_name_set(0,$1,gen_random_uuid()) v', [await fresh('Clean')]);
    ok(v && v.ok === true && (await quote(B, 0)).free === true, `HF-GM: the Game Master's door answered ${says(v)}, or spent the free rename`);

    // HF-PAID: heroes as they stood before the file (no mark), then the file again
    await q('update public.character_names set free_rename_at = null where user_id = $1', [A]);
    await q("insert into public.player_ledger (user_id, slot, kind, intent, gold, meta, at) select $1, 1, 'shop', 'hero_rename:an earlier hero', -20500, '{}'::jsonb, ps.created_at - interval '1 hour' from public.player_state ps where ps.user_id = $1 and ps.slot = 1", [A]);
    await q("set session_replication_role = 'replica'");
    await q("update public.player_state set created_at = created_at - interval '3 days' where user_id = $1 and slot = 0", [A]);   // its renames were moved a day back above
    await q("set session_replication_role = 'origin'");
    await call('', "select '1' v");
    await db.exec(file);
    ok((await quote(A, 0)).free === false, 'HF-PAID: a hero that already paid for a rename is offered a free one');
    ok((await quote(A, 1)).free === true, 'HF-PAID: a rename by an earlier hero of the slot spent this one\'s');
    const mark = (await one('select free_rename_at::text f from public.character_names where user_id = $1 and slot = 0', [A])).f;
    await db.exec(file);
    ok((await one('select free_rename_at::text f from public.character_names where user_id = $1 and slot = 0', [A])).f === mark, 'HF-PAID: applied again, the file moved the mark');

    // HF-HERO: a hero made again in the slot
    await q("set session_replication_role = 'origin'");
    await q('delete from public.player_state where user_id = $1 and slot = 0', [B]).catch(() => {});
    if (!(await one('select 1 x from public.character_names where user_id = $1 and slot = 0', [B]))) {
      await hero(B, 0, await fresh('Newer'), 'club');
      ok((await quote(B, 0)).free === true, 'HF-HERO: a hero made again in the slot has no free rename');
    } else throw harness('the probe hero could not be removed');
  } finally {
    await closeReplays();
  }
  return problems;
}

async function main() {
  if (MUTATE) {
    let slipped = 0;
    for (const [id, m] of Object.entries(MUTANTS)) {
      let p;
      try { p = await run(m); }
      catch (e) { if (e.harness) throw e; p = ['the chain refused: ' + String(e.message).slice(0, 160)]; }
      if (p.length) console.log(`  CAUGHT  ${id}: ${p[0]}`); else { slipped++; console.log(`  SLIPPED ${id}: ${m.why}`); }
    }
    console.log(slipped ? `hero-rename-free --mutate: ${slipped} of ${Object.keys(MUTANTS).length} SLIPPED` : `hero-rename-free --mutate: all ${Object.keys(MUTANTS).length} caught`);
    return slipped ? 1 : 0;
  }
  const p = await run(null);
  if (p.length) { console.log('hero-rename-free: RED\n  ' + p.join('\n  ')); return 1; }
  console.log('hero-rename-free: HF-FREE HF-DAY HF-KEEP HF-HERO HF-GM HF-PAID green (one free rename a hero, spent once, then the full price)');
  return 0;
}

main().then((c) => process.exit(c), (e) => { console.error((e && e.harness ? 'hero-rename-free: harness: ' : 'hero-rename-free: ') + (e && e.stack || e)); process.exit(e && e.harness ? 2 : 1); });
