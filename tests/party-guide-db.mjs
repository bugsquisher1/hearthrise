#!/usr/bin/env node
// tests/party-guide-db.mjs — THE PARTY'S GUIDE ON THE REPLAYED CHAIN: HIRED SHARE BY SHARE, EVERY REFUSAL, BOTH PATHS (1369-party-guide.sql,
// lane/trait-reroll, 2026-12-19; CLAUDE.md §1, §4 both paths, §6).
//
//   node tests/party-guide-db.mjs            the guard
//   node tests/party-guide-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//   --case=<name> one case (hire, served, hunts); --mutant=<part of a name> those mutants only
//
// THE MEASURE: the replayed chain (PGlite), four accounts in one party through the real party verbs, every press as the CLIENT ROLE; the hunts
// are the shipped world tick (browser closed, the `fire` door) and the viewed hello (`viewed`) through tools/settle-cost.mjs, one anchor.
//   PG-1 HIRED: a hero reads the quote (none hired, the fee the core's own: src/core/group-sinks.js guideFee at the party's highest Level),
//        buys the first share, a friend the second at its own dearer price; each purse pays its own share, one ledger row each, the answer is the envelope
//        with the fresh quote; both read the same guide and who paid; a replayed key moves nothing.
//   PG-2 EVERY REFUSAL MOVES NOTHING: quote_changed (with the fresh quote), guide_locked, bad_guide, bad_quote, bad_idem, insufficient_gold, guide_full, no_party,
//        and party_hunting once a hero is out.
//   PG-3 THE DRILLMASTER, BOTH PATHS: four shares of him, the same party with none: no window refused, the closed and the viewed hunt store
//        the same world and the same Level XP, each hero's Level XP gain is the guideless hunt's times 1 + his permille (the last kill's rounding aside).
//   PG-4 THE TRACKER, BOTH PATHS: the read hands every hero the flame's luck and his; the two doors store one pity, no window is refused, and that
//        pity differs from the same hunt without him (the luck reached the roll).
//   PG-5 PRICED FOR THE HEROES HE SERVES (2123-guide-hire.sql): a hero who comes back to the party at a higher Level than a share was priced at goes with the
//        shares bought since; the heroes seated at the press keep every share, also after gaining Levels.
//   PG-6 THE HUNT HE WAS HIRED FOR: a hero home and back 9.5 hours after he set out has him, with every share; 13 hours after, a hero joins without him.
//
// mutant-anchors: supabase/migrations/1369-party-guide.sql supabase/migrations/2123-guide-hire.sql
// ci-step: in-page-6 | The party guide - hired share by share, every refusal, his luck and Level XP on both paths (1369)
// ci-run: node tools/gen-group-sinks.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/gen-group-sinks.mjs --selftest
// ci-run: node tests/party-guide-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/party-guide-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { guideFee } from '../src/core/group-sinks.js';
import { GUIDES, GUIDE_TERMS } from '../src/data/group-sinks.js';

const MUSTER = 'muster_barrows';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
const LEVEL = 60, MAX = GUIDE_TERMS.shares;
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const brief = (x) => String(JSON.stringify(x)).slice(0, 220);

/* ONE PRESS AS THE CLIENT; `local`: inside the fixture's open transaction */
async function asClient(db, uid, sql, params) {
  const was = await one(db, "select coalesce(current_setting('request.jwt.claim.sub', true), '')");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [was]); }
}
const quote = (db, uid) => asClient(db, uid, 'select public.hr_guide_quote(0)');
const hire = (db, uid, guide, fee, key = idem()) => asClient(db, uid, 'select public.hr_guide_hire(0, $1, $2::bigint, $3::uuid)', [guide, fee, key]);
const purse = async (db, uid) => Number(await one(db, 'select public.hr_purse_of($1)', [uid]));
const snapshot = async (db, uids) => JSON.stringify({ purses: await Promise.all(uids.map((u) => purse(db, u))),
  guide: (await db.query('select guide, shares, started_at from public.party_guides')).rows, paid: (await db.query('select user_id, slot, n from public.party_guide_shares order by 1, 2')).rows,
  ledger: Number(await one(db, "select count(*) from public.player_ledger where intent like 'party_guide:%'")) });

/* four accounts of Level 60 in one party, `before` played in town, then the hunt */
async function party(db, which, before, windows = 4) {
  const problems = [];
  const run = await prepare({ heroes: 4, windows, windowMs: 90000, hunt: MUSTER, door: which, still: true, db, level: LEVEL, anchorMs: ANCHOR, gear: GEAR,
    beforeEnter: async (x) => {
      await db.query("update public.hr_flags set enabled = true where key in ('party_guide', 'trait_drops', 'trait_pieces')");
      await db.query('update public.account_wallet set gold = 5000000');
      for (const uid of x.uids) await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, 20) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER]);
      await x.asUser(x.uids[0]);
      const r = await x.one(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', idem()]);
      if (!r || r.ok !== true) throw new Error('HARNESS: the stance was refused ' + brief(r));
      if (before) problems.push(...await before(db, x.uids));
    } });
  return { run, problems, db, users: run.users };
}
/* buy `n` shares of `guide`, turn about */
const shares = (guide, n) => async (db, uids) => {
  for (let i = 0; i < n; i++) {
    const u = uids[i % 2], q = await quote(db, u), r = await hire(db, u, guide, q && q.fee);
    if (!r || r.ok !== true) return ['HARNESS: share ' + (i + 1) + ' of the ' + guide + ' refused ' + brief(r)];
  }
  return [];
};

async function inTown(db, uids) {
  const problems = [], [a, b, c] = uids;
  const lv = Number(await one(db, 'select max(public.hr_level_of(u, 0)) from unnest($1::uuid[]) u', [uids]));
  const fee = (n) => guideFee({ level: lv, n }, GUIDE_TERMS);
  /* PG-1 */
  const q = await quote(db, a);
  if (!q || q.ok !== true || q.why !== null || q.state !== 'none' || q.fee !== fee(1) || q.share_max !== MAX || JSON.stringify(q.guides.map((g) => [g.guide, g.luck_pm, g.xp_pm]))
      !== JSON.stringify(Object.entries(GUIDES).sort((x, y) => x[1].n - y[1].n).map(([k, g]) => [k, g.luckPm, g.xpPm]))) problems.push('PG-1 the quote reads ' + brief(q) + ', the core\'s fee ' + fee(1));
  const pa = await purse(db, a), pb = await purse(db, b), key = idem();
  const r1 = await hire(db, a, 'tracker', fee(1), key);
  if (!r1 || r1.ok !== true || !r1.state || !r1.guide || r1.guide.shares !== 1 || r1.guide.state !== 'waiting') return [...problems, 'PG-1 the first share answered ' + brief(r1)];
  const s1 = await snapshot(db, uids), again = await hire(db, a, 'tracker', fee(1), key);
  if (!again || again.replayed !== true || await snapshot(db, uids) !== s1) problems.push('PG-1 a replayed key moved something: ' + brief(again));
  const r2 = await hire(db, b, 'tracker', fee(2));
  if (!r2 || r2.ok !== true) problems.push('PG-1 a friend\'s share answered ' + brief(r2));
  if (await purse(db, a) !== pa - fee(1) || await purse(db, b) !== pb - fee(2) || fee(2) <= fee(1)) problems.push('PG-1 the purses moved ' + (await purse(db, a) - pa) + ' and ' + (await purse(db, b) - pb) + ', the fees are ' + fee(1) + ' and ' + fee(2));
  const led = (await db.query("select user_id, gold::text as g, kind, meta from public.player_ledger where intent like 'party_guide:%' order by id")).rows;
  if (led.length !== 2 || led.some((l) => l.kind !== 'shop') || Number(led[0].g) !== -fee(1) || Number(led[1].g) !== -fee(2) || led[1].meta.share !== 2) problems.push('PG-1 the journal holds ' + brief(led));
  const qc = await quote(db, c);
  if (!qc || qc.guide !== 'tracker' || qc.shares !== 2 || qc.paid.length !== 2 || qc.fee !== fee(3)) problems.push('PG-1 the third hero reads ' + brief(qc));
  /* PG-2 */
  const cases = [
    ['quote_changed', () => hire(db, c, 'tracker', fee(2)), (x) => x.quote && x.quote.fee === fee(3)],
    ['guide_locked', () => hire(db, c, 'drillmaster', fee(3))],
    ['bad_guide', () => hire(db, c, 'cook', fee(3))],
    ['bad_quote', () => hire(db, c, 'tracker', -1)],
    ['bad_idem', () => hire(db, c, 'tracker', fee(3), null)],
    ['insufficient_gold', async () => { const g = await purse(db, c); await db.query('update public.account_wallet set gold = $2 where user_id = $1', [c, fee(3) - 1]);
      const r = await hire(db, c, 'tracker', fee(3)); await db.query('update public.account_wallet set gold = $2 where user_id = $1', [c, g]); return r; }],
    ['guide_full', async () => { await db.query('update public.party_guides set shares = $1', [MAX]); const r = await hire(db, c, 'tracker', fee(3)); await db.query('update public.party_guides set shares = 2'); return r; }],
  ];
  for (const [want, press, more] of cases) {
    const before = await snapshot(db, uids), r = await press();
    if (!r || r.error !== want || (more && !more(r))) problems.push('PG-2 want ' + want + ', got ' + brief(r));
    if (await snapshot(db, uids) !== before) problems.push('PG-2 a refused ' + want + ' moved something');
  }
  return problems;
}

async function hire_(boot) {
  const { db } = await boot();
  const p = await party(db, 'fire', inTown, 1);
  const out = [...p.problems], before = await snapshot(db, p.users);
  const r = await hire(db, p.users[2], 'tracker', 1);
  if (!r || r.error !== 'party_hunting' || await snapshot(db, p.users) !== before) out.push('PG-2 want party_hunting, got ' + brief(r));
  return out;
}

/* PG-5, PG-6: the party changes after the first share, and a hero comes home and walks back in */
async function served(boot) {
  const { db } = await boot(), problems = [];
  const buy = async (u, n) => { const q = await quote(db, u), r = await hire(db, u, 'drillmaster', q && q.fee); if (!r || r.ok !== true) throw new Error('HARNESS: share ' + n + ' refused ' + brief(r)); return q.fee; };
  const press = async (u, sql, params) => { const r = await asClient(db, u, sql, params); if (!r || r.ok !== true) throw new Error('HARNESS: ' + sql.slice(14, 60) + ' refused ' + brief(r)); return r; };
  const entries = async () => Number(await one(db, 'select jsonb_array_length(priced) from public.party_guides'));
  const p = await party(db, 'fire', async (_db, [a, b, c, d]) => {
    await db.query("update public.hunt_party_members set joined_at = joined_at - interval '1 hour'");   // the fixture is one transaction: one now() for every seat
    const first = await buy(a, 1);
    await press(d, 'select public.hr_hunt_party_leave(0, $1::uuid)', [idem()]);
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where slot = 0 and user_id = $1', [d, LEVEL + 20]);
    await press(a, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [d, idem()]);
    await press(d, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [await one(db, 'select id from public.hunt_party_invites where to_user = $1 and to_slot = 0', [d]), idem()]);
    const second = await buy(b, 2), lv = Number(await one(db, 'select public.hr_level_of($1, 0)', [d]));
    if (second !== guideFee({ level: lv, n: 2 }, GUIDE_TERMS) || second <= first) return ['PG-5 the second share cost ' + second + ', the first ' + first];
    if (await entries() !== 2) return ['PG-5 two shares are kept as ' + await entries() + ' entries'];
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where slot = 0 and user_id = $1', [c, LEVEL + 5]);
    return [];
  }, 1);
  problems.push(...p.problems);
  const [a, , , d] = p.users;
  const of = (u) => one(db, 'select coalesce((select g.shares from public.hunt_guides g join public.hunt_sessions s on s.id = g.session_id where s.user_id = $1 and s.ended_at is null), 0)', [u]);
  const got = []; for (const u of p.users) got.push(await of(u));
  if (JSON.stringify(got) !== '[2,2,2,1]') problems.push('PG-5 the four go with ' + brief(got) + ' shares, want 2, 2, 2 and 1');
  for (const [since, want] of [['9 hours 30 minutes', 2], ['13 hours', 0]]) {
    await db.query("select public.hr_hunt_close(id, 'left', now(), true) from public.hunt_sessions where user_id = $1 and ended_at is null", [a]);
    await db.query('update public.party_guides set started_at = now() - $1::interval', [since]);
    await press(a, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [MUSTER, '[]', idem()]);
    if (await of(a) !== want) problems.push('PG-6 a hero back ' + since + ' after he set out has ' + await of(a) + ' shares, want ' + want);
  }
  if (await of(d) < 1) problems.push('PG-6 a hunt under way lost its guide');
  /* everyone home: past the grace nobody has him, and the next hire starts its own count */
  await db.query("select public.hr_hunt_close(id, 'left', now(), true) from public.hunt_sessions where user_id = any ($1::uuid[]) and ended_at is null", [p.users]);
  await db.query("update public.party_guides set started_at = now() - interval '70 minutes'");
  await press(a, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [MUSTER, '[]', idem()]);
  if (await of(a) !== 0) problems.push('PG-6 a new hunt 70 minutes after he set out has ' + await of(a) + ' shares, want 0');
  await db.query("select public.hr_hunt_close(id, 'left', now(), true) from public.hunt_sessions where user_id = $1 and ended_at is null", [a]);
  await buy(a, 1);
  if (await entries() !== 1) problems.push('PG-6 a fresh hire keeps ' + await entries() + ' entries, want 1');
  return problems;
}

async function play(boot, which, guide) {
  const { db } = await boot();
  const p = await party(db, which, guide ? shares(guide, MAX) : null);
  if (p.problems.length) throw new Error(p.problems[0]);
  const xp = async () => (await db.query('select user_id, level_xp::text as x from public.player_state where slot = 0 and user_id = any ($1::uuid[]) order by user_id', [p.users])).rows.map((r) => Number(r.x));
  const at = await xp(), luck = [];
  for (const u of p.users) luck.push([(await one(db, 'select public.hr_trait_drops_of($1::uuid, 0)', [u]) || {}).luck_pm || 0, Number(await one(db, 'select coalesce((select f.luck_pm from public.hunt_flame f join public.hunt_sessions s on s.id = f.session_id where s.user_id = $1), 0)', [u]))]);
  await p.run.warm();
  for (let w = 2; w <= 5; w++) await p.run.step(w);
  const inst = (await db.query('select world::text as world, refusals from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
  const pity = JSON.stringify((await db.query('select user_id, rarity, misses::text as m from public.hero_pity where user_id = any ($1::uuid[]) order by user_id, rarity', [p.users])).rows);
  return { gain: (await xp()).map((x, i) => x - at[i]), luck, refusals: Number(inst.refusals), world: inst.world, pity };
}

async function hunts(boot) {
  const problems = [], got = {};
  for (const [name, which, guide] of [['none', 'fire', null], ['drill closed', 'fire', 'drillmaster'], ['drill viewed', 'viewed', 'drillmaster'], ['track closed', 'fire', 'tracker'], ['track viewed', 'viewed', 'tracker']]) {
    const r = await play(boot, which, guide);
    got[name] = r;
    if (r.refusals) problems.push((guide === 'tracker' ? 'PG-4 ' : 'PG-3 ') + name + ': ' + r.refusals + ' window(s) refused');
    if (!r.gain.every((x) => x > 0)) problems.push('PG-3 CONTROL: ' + name + ' gained no Level XP: ' + r.gain);
    await closeReplays();
  }
  const n = got.none, dc = got['drill closed'], dv = got['drill viewed'], tc = got['track closed'], tv = got['track viewed'];
  /* PG-3 */
  const rate = 1 + GUIDES.drillmaster.xpPm * MAX / 1000;
  if (JSON.stringify(dc.gain) !== JSON.stringify(dv.gain) || dc.world !== dv.world) problems.push('PG-3 the two doors differ: Level XP ' + dc.gain + ' and ' + dv.gain);
  if (dc.gain.some((x, i) => Math.abs(x / n.gain[i] - rate) > 0.01)) problems.push('PG-3 the Drillmaster\'s hunt gained ' + dc.gain + ', the same hunt without him ' + n.gain + ' (want x' + rate + ')');
  /* PG-4 */
  const want = GUIDES.tracker.luckPm * MAX;
  if (tc.luck.some(([all, flame]) => all !== Math.min(flame + want, Math.max(flame, 600)))) problems.push('PG-4 the read hands luck ' + JSON.stringify(tc.luck) + ', want the flame\'s and ' + want);
  if (tc.pity !== tv.pity || tc.world !== tv.world) problems.push('PG-4 the two doors differ: ' + tc.pity.slice(0, 160) + ' and ' + tv.pity.slice(0, 160));
  if (tc.pity === n.pity || tc.pity === '[]') problems.push('PG-4 the Tracker\'s luck never reached the roll: ' + tc.pity.slice(0, 160));
  console.log('  PG-3 Level XP ' + n.gain + ' alone, ' + dc.gain + ' with the Drillmaster · PG-4 luck ' + JSON.stringify(tc.luck[0]));
  return problems;
}

const FREEZE = 'public.hr_guide_freeze()', HIRE = 'public.hr_guide_hire(integer,text,bigint,uuid)', QUOTE = 'public.hr_guide_quote_of(uuid,integer)';
const MUTANTS = [
  { name: 'the fee is never compared', fn: HIRE, find: 'if v_fee is distinct from p_fee then', repl: 'if false then', want: /^PG-2 want quote_changed/, test: hire_ },
  { name: 'a second guide joins', fn: HIRE, find: "if v_q->>'state' = 'waiting' and v_q->>'guide' <> p_guide then", repl: 'if false then', want: /^PG-2 .*guide_locked/, test: hire_ },
  { name: 'a share sold mid-hunt', fn: QUOTE, find: "when v_out then 'party_hunting' ", repl: '', want: /^PG-2 want party_hunting/, test: hire_ },
  { name: 'shares never end', fn: QUOTE, find: "when v_n >= t.shares then 'guide_full' ", repl: '', want: /^PG-2 .*guide_full/, test: hire_ },
  { name: 'every share costs the first\'s', fn: QUOTE, find: 'public.hr_guide_fee(v_lv, v_n + 1)', repl: 'public.hr_guide_fee(v_lv, 1)', want: /^PG-1/, test: hire_ },
  { name: 'a share serves a hero of any Level', fn: FREEZE, find: 'if v_n < 1 then return null; end if;', repl: 'select p.shares into v_n from public.party_guides p where p.party_id = new.instance_id;', want: /^PG-5 the four go with \[2,2,2,2\]/, test: served },
  { name: 'a hero who gained Levels loses the share', fn: HIRE, find: "'seats', coalesce(", repl: "'seats', '{}'::jsonb, 'was', coalesce(", want: /^PG-5 the four go with \[2,2,1,1\]/, test: served },
  { name: 'the second share keeps no Level', fn: HIRE, find: ', priced = g.priced || v_priced', repl: ", priced = g.priced || (v_priced || '{\"level\": 1, \"seats\": {}}'::jsonb)", want: /^PG-5 the four go with \[1,1,/, test: served },
  { name: 'he joins at any hour', fn: FREEZE, find: ' and new.entered_at <= p.started_at + c_serves', repl: '', want: /^PG-6 a hero back 13 hours/, test: served },
  { name: 'he never waits for a hero come home', fn: FREEZE, find: "interval := interval '12 hours'", repl: "interval := interval '1 hour'", want: /^PG-6 a hero back 9 hours/, test: served },
  { name: 'a new hunt has the last hunt\'s guide', fn: FREEZE, find: 's.instance_id = new.instance_id and s.ended_at is null and s.id <> new.id', repl: 's.instance_id = new.instance_id and s.id <> new.id', want: /^PG-6 a new hunt 70 minutes/, test: served },
  { name: 'a fresh hire adds to the old count', fn: HIRE, find: ', priced = excluded.priced', repl: ', priced = g.priced || excluded.priced', want: /^PG-6 a fresh hire keeps/, test: served },
  { name: 'the settle\'s bound forgets the Drillmaster', fn: 'public.hr_live_xp_max_pm(uuid,text,timestamp with time zone,timestamp with time zone)', find: 'select max(g.xp_pm)', repl: 'select max(0 * g.xp_pm)', want: /PG-3 .*refused|bad_xp_event/, test: hunts },
  { name: 'the engine is never told of the Drillmaster', fn: 'public.hr_hunt_xp_windows(uuid,uuid,text,timestamp with time zone,timestamp with time zone)', find: 'if coalesce(v_x, 0) = 0 or', repl: 'if true or', want: /^PG-3 the Drillmaster/, test: hunts },
  { name: 'the Tracker\'s luck is dropped', fn: 'public.hr_trait_drops_of(uuid,integer)', find: 'if coalesce(v_g, 0) > 0 then', repl: 'if false then', want: /^PG-4 the (read|Tracker)/, test: hunts },
];

async function main() {
  const arg = (k) => (process.argv.find((x) => x.startsWith(k)) || '').slice(k.length);
  if (process.argv.includes('--mutate')) {
    const list = MUTANTS.filter((m) => m.name.includes(arg('--mutant=')));
    let escaped = 0;
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
        if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
        await b.db.exec(def.replace(m.find, () => m.repl));
        return b;
      };
      let got = [];
      try { got = await m.test(boot); } catch (e) { got = [String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.find((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'party-guide-db --mutate: ' + escaped + ' ESCAPED' : 'party-guide-db --mutate: ' + list.length + '/' + list.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = [], only = arg('--case=');
  for (const [name, c] of [['hire', hire_], ['served', served], ['hunts', hunts]]) { if (only && only !== name) continue; problems.push(...await c(() => bootReplay())); await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'party-guide-db: ' + problems.length + ' FAILED' : 'party-guide-db: green (hired share by share, every refusal moves nothing, each hero served by the shares priced for them within 12 hours, the Drillmaster\'s XP and the Tracker\'s luck on both paths)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
