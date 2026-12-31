#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/boss-attacks-early.mjs — BOSS ATTACKS WITH A COUNTER, ON FOR ONE ACCOUNT (supabase/migrations/3410-boss-attacks-early.sql), on the replayed chain with
// the shipped engine.
// ci-step: db-replay-4 | Boss attacks for one account - its hunts have them watched and closed, nobody else's do, off means none
// ci-run: node tests/boss-attacks-early.mjs
// ci-run: node tools/mutant-gate.mjs node tests/boss-attacks-early.mjs --mutate
//
//   node tests/boss-attacks-early.mjs            the guard
//   node tests/boss-attacks-early.mjs --mutate   every planted defect must turn it red
//
// mutant-anchors: supabase/migrations/3410-boss-attacks-early.sql
//
//   BE-OFF    as it lands: no hunt says the word, `features` names it to nobody, and the Rat King uses none of his attacks
//   BE-ONE    on for one account: its four meets his attacks with the browser closed and with it open, and the page is told; the other account, on the same
//             ground and the same engine, is told nothing and meets none
//   BE-BACK   off again under a running hunt: the next saves land, and he uses none of them
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { H, as, bossFour, idem, num } from './_boss-four.mjs';
import { FOE_ATTACKS } from '../src/data/foe-attacks.js';

const { one } = H;
const ROOM = 'millrace_sewer', FILE = '3410-boss-attacks-early.sql';
const [A, B] = ['0a', '0b'].map((n) => '00000000-0000-4000-8000-0000003350' + n);
const { four, backdate, inRoom, hunt, makeExec } = bossFour({ room: ROOM, names: { [A]: 'Aldor', [B]: 'Brena' } });
const HIS = FOE_ATTACKS.rat_king.map((a) => a.id);
/* his attacks the account's hunts met, on the engine's own report */
const met = (db, uid) => num(db, "select coalesce(sum(e.value::numeric), 0) from public.hunt_session_tally t cross join lateral jsonb_each_text(coalesce(t.report->'attacks', '{}'::jsonb)) e where t.user_id = $1 and e.key = any($2::text[])", [uid, HIS]);
const kings = (db, uid) => num(db, "select coalesce(sum(value), 0) from public.player_progress where user_id = $1 and key = 'ev:kill_monster:rat_king'", [uid]);
const word = async (db, uid) => (await makeExec(db)('select public.hr_hunt_instance_read($1::uuid, 0) as r', [uid]))[0].r.instance.boss_attacks;
const told = async (db, uid) => ((await as(db, uid, 'select public.hr_state_of($1::uuid, 0)', [uid])).features || []).includes('boss_attacks');

async function arm(boot) {
  const bad = [], { db } = await boot();
  await H.pinDice(db);
  const M = await H.loadEdge(H.ROOT);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('update public.hr_tick_config set enabled = true where id');
  const from = Math.floor(Date.now() / 1000) * 1000 - 100 * 60000, at = (min) => from + min * 60000;
  for (const u of [A, B]) {
    await four(db, M, u);
    const v = await as(db, u, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [ROOM, idem()]);
    if (!v || v.ok !== true || await inRoom(db, u) !== 4) return ['HARNESS: the four did not start: ' + JSON.stringify(v).slice(0, 300)];
    await backdate(db, u, from);
  }
  /* one stretch: how many of his attacks `uid` met in it, and whether the Rat King fell */
  const stretch = async (uid, door, min, long) => {
    const [w, k] = [await met(db, uid), await kings(db, uid)];
    await hunt(db, M, uid, door, at(min), long);
    if (!(await kings(db, uid) > k)) bad.push('CONTROL: the Rat King did not fall for ' + uid.slice(-2) + ', ' + door + ' from minute ' + min);
    return await met(db, uid) - w;
  };

  if (await one(db, "select scope from public.hr_feature_switches where switch_id = 'boss_attacks'") !== 'off') bad.push('BE-OFF the switch does not land off');
  if (await word(db, A) !== null || await told(db, A)) bad.push('BE-OFF a hunt or a player is told while it is off');
  if (await stretch(A, 'closed', 0, 12)) bad.push('BE-OFF he used an attack while it is off');

  await db.query("update public.hr_feature_switches set scope = 'accounts', accounts = array[$1::uuid] where switch_id = 'boss_attacks'", [A]);
  if (await word(db, A) !== true || !await told(db, A)) bad.push('BE-ONE the account\'s hunt or its page is not told');
  if (await word(db, B) !== null || await told(db, B)) bad.push('BE-ONE another account\'s hunt or page is told');
  if (!await stretch(A, 'closed', 12, 12)) bad.push('BE-ONE with the browser closed he used none of his attacks');
  if (await stretch(B, 'closed', 0, 12)) bad.push('BE-ONE he used an attack on another account, browser closed');
  if (!await stretch(A, 'viewed', 24, 12)) bad.push('BE-ONE watched, he used none of his attacks');
  if (await stretch(B, 'viewed', 12, 12)) bad.push('BE-ONE he used an attack on another account, watched');
  /* the start point a page is handed (hunt-settle.js huntLive), off the engine's own read */
  const page = async (uid, min) => { const r = await M.HS.readHuntSettle({ exec: makeExec(db), user: uid, slot: 0, mode: 'settle', bucket: null, project: true, live: true, atMs: at(min), minWindowMs: 0 });
    return M.HS.huntLive(r.inst, r.members, uid, 0).instance.boss_attacks === true; };
  const seen = [await page(A, 37), await page(B, 25)];
  if (seen[0] !== true || seen[1] !== false) bad.push('BE-ONE the page\'s fight is told ' + JSON.stringify(seen));

  await db.query("update public.hr_feature_switches set scope = 'off' where switch_id = 'boss_attacks'");
  if (await stretch(A, 'closed', 36, 12)) bad.push('BE-BACK he used an attack after it went off');
  return bad;
}

const MUTANTS = [
  { name: "the word follows nobody's switch", find: 'and public.hr_feature_on(f.switch_id, b.user_id)', repl: '', want: /BE-ONE another/ },
  { name: 'the word is said while it is off', find: "and f.scope <> 'off'", repl: '', also: { find: 'public.hr_feature_on(f.switch_id, b.user_id)', repl: 'true' }, want: /BE-(OFF|BACK)/ },
  { name: 'the word is never said', find: "f.switch_id = 'boss_attacks' and", repl: 'false and', want: /BE-ONE/ },
];

async function main() {
  if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
    if (process.env.HR_MUTANT_CONTROL) {
      const bad = await arm(() => bootReplay());
      console.log('boss-attacks-early --mutate: control ran the clean tree: ' + (bad.length ? bad.join('; ') : 'green'));
      process.exit(0);
    }
    let escaped = 0;
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9), list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        let def = String(await one(b.db, "select pg_get_functiondef('public.hr_hunt_instance_read(uuid,integer)'::regprocedure)")).replace(/\r/g, '');
        for (const e of [m, m.also].filter(Boolean)) {
          if (!def.includes(e.find)) throw new Error('HARNESS: the hunt read has no ' + JSON.stringify(e.find));
          def = def.replace(e.find, () => e.repl);
        }
        await b.db.exec(def);
        return b;
      };
      let got = [];
      try { got = await arm(boot); } catch (e) { if (/HARNESS/.test(String(e.message))) throw e; got = ['BE-THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + String(got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? `boss-attacks-early --mutate: ${escaped} ESCAPED` : `boss-attacks-early --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = await arm(() => bootReplay());
  await closeReplays();
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? 'boss-attacks-early: ' + bad.length + ' FAILED' : 'boss-attacks-early: green (off as it lands, one account\'s hunts have them watched and closed, nobody else\'s, off again)');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
