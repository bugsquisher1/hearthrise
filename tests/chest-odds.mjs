#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/chest-odds.mjs — WHAT THE HEARTH CHEST TAB FORETELLS IS WHAT THE SERVER DOES: src/core/chest-odds.js held to the newest SQL functions on the
// replayed chain (hr_chest_chance_ppm, hr_chest_roll, hr_chest_open), run on real Postgres. No table is copied: the prices, the contents and the odds
// are the chain's rows.
//
//   node tests/chest-odds.mjs              the guard
//   node tests/chest-odds.mjs --mutate     every planted defect must turn its rule red
//
//   CO-1  the chance of one chest: every key, 0 to 40 dry chests, every boost (656 cells) equal to the server's, to the part per million
//   CO-2  the Cinders a press needs before it: real presses at exactly `upfront` keep the boost on every chest; one Cinder fewer does not (the server
//         lowers it, or refuses short_cinders), so the tab turns Open off exactly where the boost would not hold; the Cinders after are the tab's sum
//   CO-3  several chests together: the spread of finds equals the sum over every path at the server's own chances, Warmth built and reset inside the press
//   CO-4  which find: each kind's share against 20,000 of the server's rolls, one worn and none worn, within 4.5 standard deviations
//   CO-5  the cheapest sure boost, the most chests the Cinders cover, the next boost down: each against a count of every choice
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: db-replay-8 | Hearth Chest's forecast equals the server's own chances, prices and rolls
// ci-run: node tests/chest-odds.mjs
// ci-run: node tools/mutant-gate.mjs node tests/chest-odds.mjs --mutate
// mutant-anchors: src/core/chest-odds.js, src/data/chests.js, supabase/migrations/1163-chest-signatures.sql, supabase/migrations/2027-04-27-tower-chest.sql
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const C = (await import('./tower-climb.mjs')).HARNESS;
const { one, q, ROOT } = H, UID = C.UID, N = 20000, Z = 4.5;
const load = async (root) => ({ ...(await C.load(ROOT)), O: await import(pathToFileURL(join(root, 'src/core/chest-odds.js')).href) });

/* the keys as the server's section sends them, from the chain's own rows */
async function keysOf(db) {
  const stokes = (await q(db, 'select stokes as n, pm, keys from public.hr_chest_stokes order by stokes'));
  const own = Number(await one(db, 'select own_pm from public.hr_chest_luck where id'));
  const rows = await q(db, 'select to_jsonb(k) as k from public.hr_chest_keys k order by k.key_family, k.from_landing, k.key_id');
  return { own, keys: rows.map(({ k }) => { const cinders = Number(k.cinders); return { key: k.key_id, family: k.key_family, item: k.item_id, basePm: k.weapon_pm, inside: { tower_cinders: cinders }, stokes: stokes.map((s) => ({ n: s.n, pm: s.pm, cost: s.keys * cinders })) }; }) };
}

async function chances(db, M, { keys }) {
  const O = M.O, cells = [], bases = new Map(keys.map((k) => [k.basePm, k]));
  for (const k of bases.values()) for (let d = 0; d <= 40; d++) for (const b of O.boostsOf(k)) cells.push({ b: k.basePm, d, s: b.n, mine: O.chancePpm(k, d, b) });
  const sql = await q(db, 'select public.hr_chest_chance_ppm(b, d, s) as c from jsonb_to_recordset($1::jsonb) as t(b int, d int, s int)', [JSON.stringify(cells)]);
  const off = cells.filter((c, i) => Number(sql[i].c) !== c.mine);
  return [cells.length === 656 ? '' : 'CO-1 CONTROL: ' + cells.length + ' cells, not 656', off.length ? 'CO-1 ' + off.length + ' chance(s) differ from the server\'s, first ' + JSON.stringify(off[0]) : ''].filter(Boolean);
}

/* one real press on a fresh hero holding `cinders`, rolled back */
const press = (db, M, k, boost, n, cinders) => H.inTx(db, async () => {
  await db.query('update public.hr_chest_key_families set opens_per_week = 1000, held_max = greatest(held_max, 1000)');
  await H.character(db, M, UID, { level: 12, inv: Object.assign({ [k.item]: n }, cinders ? { tower_cinders: cinders } : {}), gold: 0 });
  await db.query("update public.hr_feature_switches set scope = 'everyone' where switch_id in ('burning_tower', 'unmarked_catacombs')");
  await db.query('update public.player_state set bank_cap = 200 where user_id = $1 and slot = 0', [UID]);
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [UID]);
  const r = await one(db, "select public.hr_chest_open(0, 'great_hearth', $1, $2, $3, gen_random_uuid())", [k.key, n, boost.n]);
  await db.query("select set_config('request.jwt.claim.sub', '', true)");
  return { r, left: Number(await one(db, "select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'tower_cinders'), 0)", [UID])) };
});

async function prices(db, M, { keys }) {
  const bad = [], O = M.O;
  for (const id of ['bronze', 'gold', 'waterlogged_silver']) {
    const k = keys.find((x) => x.key === id);
    for (const boost of k.stokes) for (const n of [1, 2, 4, 6]) {
      const sum = O.cindersOf(k, boost, n), at = `${id} ×${boost.pm / 1000} on ${n} chest(s), ${sum.upfront} Cinders`;
      const full = await press(db, M, k, boost, n, sum.upfront), less = await press(db, M, k, boost, n, sum.upfront - 1);
      if (!full.r || full.r.ok !== true || full.r.opens.length !== n || full.r.opens.some((o) => o.stokes !== boost.n)) bad.push('CO-2 ' + at + ': the server answered ' + JSON.stringify(full.r).slice(0, 220));
      else {
        if (full.left !== sum.upfront + sum.net || Number(full.r.cinders_spent) !== sum.spent) bad.push('CO-2 ' + at + ': ' + full.left + ' left and ' + full.r.cinders_spent + ' spent, not ' + (sum.upfront + sum.net) + ' and ' + sum.spent);
        if (O.mostPaid(k, boost, sum.upfront, 20) < n || O.mostPaid(k, boost, sum.upfront - 1, 20) >= n) bad.push('CO-2 ' + at + ': the tab counts another number of chests covered');
      }
      if (less.r && less.r.ok === true ? !less.r.opens.some((o) => o.stokes < boost.n) : !(less.r && less.r.error === 'short_cinders')) bad.push('CO-2 ' + at + ' less one: the boost held on every chest, or another refusal: ' + JSON.stringify(less.r).slice(0, 220));
    }
  }
  return bad;
}

async function spreads(db, M, { keys }) {
  const bad = [], O = M.O;
  for (const id of ['bronze', 'silver', 'platinum']) for (const dry of [0, 1, 5]) {
    const k = keys.find((x) => x.key === id);
    for (const boost of O.boostsOf(k).filter((b) => b.n !== 2)) {
      const c = (await q(db, 'select public.hr_chest_chance_ppm($1, d, $2) as c from generate_series(0, 12) d', [k.basePm, boost.n])).map((r) => Number(r.c) / 1e6);
      for (const n of [1, 3, 6]) {
        const want = Array(n + 1).fill(0);
        for (let path = 0; path < 2 ** n; path++) {
          let p = 1, d = dry, finds = 0;
          for (let i = 0; i < n; i++) { if (path >> i & 1) { p *= c[d]; d = 0; finds++; } else { p *= 1 - c[d]; d++; } }
          want[finds] += p;
        }
        const got = O.findSpread(k, dry, boost, n);
        if (got.length !== n + 1 || got.some((p, i) => Math.abs(p - want[i]) > 1e-9)) bad.push(`CO-3 ${id}, ${dry} dry, boost ${boost.n}, ${n} chests: ${got.map((p) => p.toFixed(4))}, the paths ${want.map((p) => p.toFixed(4))}`);
        const run = O.untilFind(k, dry, boost, n), miss = c.slice(dry, dry + n), sure = miss.indexOf(1);
        if (run.map((x) => x / 1e6).join() !== (sure < 0 ? miss : miss.slice(0, sure + 1)).join()) bad.push(`CO-3 ${id}, ${dry} dry, boost ${boost.n}: until a find reads ${run}`);
      }
    }
  }
  return bad;
}

async function finds(db, M, { own }) {
  const bad = [], fams = (await q(db, "select family from public.hr_chest_weapons where key_id = 'bronze' order by family")).map((r) => r.family);
  if (fams.length !== 10) return ['CO-4 CONTROL: a Bronze Key has ' + fams.length + ' weapon types, not 10'];
  for (const [list, worn] of [[fams, 'sword'], [fams, null], [['heavy', 'medium', 'light'], 'medium'], [['heavy', 'medium', 'light'], null]]) {
    const n = Object.fromEntries((await q(db, "select public.hr_chest_roll($1, 0, n, 1000000, $2, $3::text[])->>'family' as f, count(*)::int as c from generate_series(1, $4) n group by 1", [UID, worn, list, N])).map((r) => [r.f, r.c]));
    for (const s of M.O.sharesOf(list, worn, own)) {
      const z = ((n[s.id] || 0) - N * s.share) / Math.sqrt(N * s.share * (1 - s.share));
      if (!(Math.abs(z) < Z) || s.own !== (s.id === worn)) bad.push(`CO-4 ${s.id} with ${worn || 'nothing'} worn: the tab says ${(s.share * 100).toFixed(1)}%, the server's rolls ${((n[s.id] || 0) / N * 100).toFixed(1)}% (z ${z.toFixed(1)})`);
    }
  }
  return bad;
}

async function choices(db, M, { keys }) {
  const bad = [], O = M.O;
  for (const k of keys) {
    const all = O.boostsOf(k);
    for (let d = 0; d <= 30; d++) {
      const sure = O.sureBoost(k, d), want = all.filter((b) => O.chancePpm(k, d, b) === 1000000).sort((a, b) => a.cost - b.cost)[0] || null;
      if ((sure && sure.n) !== (want && want.n)) bad.push(`CO-5 ${k.key} at ${d} dry: the cheapest sure boost reads ${sure && sure.n}, not ${want && want.n}`);
    }
    for (const b of k.stokes) for (const n of [1, 3, 6]) for (const held of [0, 1, k.stokes[0].cost, k.stokes[1].cost * 2, b.cost * n - 1]) {
      const low = O.lowerBoost(k, b, held, n), want = all.filter((x) => x.cost < b.cost && (x.n === 0 || held >= n * x.cost - (n - 1) * k.inside.tower_cinders)).sort((x, y) => y.cost - x.cost)[0];
      if (low.n !== want.n) bad.push(`CO-5 ${k.key} boost ${b.n} on ${n} with ${held} Cinders: the next boost down reads ${low.n}, not ${want.n}`);
    }
  }
  return bad.slice(0, 5);
}

const RULES = { 'CO-1': chances, 'CO-2': prices, 'CO-3': spreads, 'CO-4': finds, 'CO-5': choices };
const FILE = 'src/core/chest-odds.js';
const MUTANTS = [
  ['CO-1', 'the chance rounds up', 'Math.floor((k.basePm', 'Math.ceil(1 + (k.basePm'],
  ['CO-2', 'a press needs every boost\'s full price first', '(n - 1) * (boost.cost - pays)', '(n - 1) * boost.cost'],
  ['CO-2', 'the last chest\'s Cinders pay for itself', 'upfront: boost.cost + Math.max', 'upfront: boost.cost - pays + Math.max'],
  ['CO-3', 'a find keeps the Warmth', "add('0|' + (finds + 1), p * c)", "add((d + 1) + '|' + (finds + 1), p * c)"],
  ['CO-3', 'a miss builds none', "add((d + 1) + '|' + finds, p * (1 - c))", "add(d + '|' + finds, p * (1 - c))"],
  ['CO-4', 'the worn type has no weight', 'share: has && id === own ? ownPm / 1000 : rest', 'share: 1 / kinds.length'],
  ['CO-5', 'the dearest sure boost is named', 'boostsOf(k).find((b) => chancePpm(k, dry, b, luck) >= SURE)', 'boostsOf(k).slice().reverse().find((b) => chancePpm(k, dry, b, luck) >= SURE)'],
  ['CO-5', 'the lowest boost is offered, not the next down', '<= held).pop()', '<= held).shift()'],
];

async function run(db, M, only) {
  const facts = await keysOf(db), bad = [];
  for (const [id, rule] of Object.entries(RULES)) if (!only || only === id) { const got = await rule(db, M, facts); if (!only) console.log((got.length ? '✗ ' : '✓ ') + id); bad.push(...got); }
  return bad;
}

async function main() {
  let db;
  try { db = await C.boot(); } catch (e) { console.error('chest-odds: the chain would not replay: ' + String(e.message).slice(0, 600)); return 2; }
  const M = await load(ROOT);
  if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
    let escaped = 0;
    for (const [rule, name, from, to] of MUTANTS) {
      const dir = mkdtempSync(join(tmpdir(), 'hr-co-'));
      try {
        for (const d of ['src/core', 'src/data']) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
        const src = readFileSync(join(ROOT, FILE), 'utf8');
        if (src.split(from).length !== 2) { console.error('HARNESS: ' + FILE + ' has no single ' + JSON.stringify(from)); return 2; }
        writeFileSync(join(dir, FILE), src.replace(from, () => to));
        const hit = (await run(db, await load(dir), rule)).find((x) => x.startsWith(rule + ' ') && !/CONTROL/.test(x));
        if (!hit) escaped++;
        console.log('  ' + (hit ? 'caught  ' : 'ESCAPED ') + rule + ' ' + name + ': ' + String(hit || 'every check held').slice(0, 160));
      } finally { rmSync(dir, { recursive: true, force: true }); }
    }
    console.log(escaped ? 'chest-odds --mutate: ' + escaped + ' ESCAPED' : 'chest-odds --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    return escaped ? 1 : 0;
  }
  const bad = await run(db, M);
  for (const p of bad.slice(0, 20)) console.log('FAIL  ' + p);
  console.log(bad.length ? 'chest-odds: ' + bad.length + ' FAILED' : 'chest-odds: green (656 chances, the Cinders of 36 real presses each side of the line, the spread, the shares, the choices)');
  return bad.length ? 1 : 0;
}

main().then((code) => process.exit(code), (e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
