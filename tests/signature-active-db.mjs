#!/usr/bin/env node
// tests/signature-active-db.mjs — ONE WORKING SIGNATURE A GROUP OF SLOTS, AND NO SECOND ONE GOES ON (3693-signature-groups.sql, Tyler 2026-12-30;
// 3632-signature-active.sql marks which works).
//
//   node tests/signature-active-db.mjs            the guard
//   node tests/signature-active-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite).
//   SA-1 ONE A GROUP: of five worn, the first put on in each group carries `active` true, the others false, and those are the ones hr_worn_signature_of
//        hands the fight, in the order they went on. The groups are the data's own (SIGNATURE_RULES.groups), slot by slot.
//   SA-2 IT MOVES: the first of a group taken off, the next one put on works; another hero of the account has its own.
//   SA-3 ONLY WHERE IT MEANS SOMETHING: a free Signature and a worn Rare carry no `active`; with the switch off none is true and nothing is refused.
//   SA-4 REFUSED IN TOWN (hr_piece_wear): a second one of a group is refused as `signature_group`, names the one in the way, and moves nothing; one of a
//        free group, one over the group's own slot, and a plain item go on.
//   SA-5 REFUSED IN A HUNT (hr_hunt_equip): the same, against what is worn, what is on its way, and the press itself.
//
// mutant-anchors: supabase/migrations/3693-signature-groups.sql
// ci-step: db-replay-17 | Signature groups - one works a group of slots, the section marks it and no second one goes on (3693)
// ci-run: node tests/signature-active-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/signature-active-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { fixture, UID } from './market-pieces-db.mjs';
import { SIGNATURES, SIGNATURE_RULES, signatureGroup } from '../src/data/signatures.js';

const S = UID.S, VIEW = 'public.hr_trait_pieces_view(uuid,integer)';
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : null; };
const idem = () => crypto.randomUUID();
/* ONE PRESS AS THE CLIENT (tests/rare-storage-db.mjs) */
async function press(db, sql, params) {
  await db.query('delete from public.hr_rate_counters');
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [S, JSON.stringify({ sub: S, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { return await one(db, sql, params); }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)"); }
}
/* a refusal that names the one in the way: `by` its piece and slot */
const refuses = (r, slot, by, at) => !!r && r.ok === false && r.error === 'signature_group' && r.equip_slot === slot && !!r.by && r.by.piece === by && r.by.equip_slot === at && !!SIGNATURES[r.by.signature];
const said1 = (r) => JSON.stringify(r && r.ok === true ? { ok: true } : r).slice(0, 220);

async function theCase(boot) {
  const problems = [];
  const { db } = await boot();
  await fixture(db);
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'signatures')");
  await db.query("update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where user_id = $1", [S]);
  /* [signature, hero, slot, base, minutes ago it was put on]; the row order is not the order they went on */
  const put = async (sig, hero, slot, base, ago, traits = '[]') => {
    if (hero !== null) await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [S, hero, slot, base]);
    return one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, worn_slot, worn_equip_slot, worn_at)
      select $1::uuid, 0, $2::text, $3::text, 60, case when $4::text is null then 'rare' else 'signature' end, $5::jsonb, $4::text, 'muster_barrows', 1, 1, gen_random_uuid(), 1, 1, $6::int, case when $6::int is null then null else $3::text end,
        case when $6::int is null then null else now() - make_interval(mins => $7::int) end returning id`, [S, base, slot, sig, traits, hero, ago]);
  };
  const said = async () => Object.fromEntries((await one(db, 'select public.hr_trait_pieces_view($1::uuid, 0)', [S])).pieces.map((p) => [p.id, p.worn && 'active' in p.worn ? p.worn.active : null]));
  const plays = (hero) => one(db, 'select public.hr_worn_signature_of($1::uuid, $2)', [S, hero]);
  const plain = async () => { await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null, escrow = null where user_id = $1', [S]); await db.query('delete from public.player_equipment where user_id = $1 and slot in (0, 1)', [S]); };
  const wear = (id, slot) => press(db, 'select public.hr_piece_wear(0, $1::uuid, $2, $3::uuid)', [id, slot, idem()]);
  const on = async () => JSON.stringify(((await db.query('select equip_slot, item_id from public.player_equipment where user_id = $1 and slot = 0 order by 1', [S])).rows).concat((await db.query('select id, worn_slot, escrow from public.trait_pieces where user_id = $1 order by 1', [S])).rows));
  await plain();

  const blade = await put('barrow_knights_blade', 0, 'weapon', 'mithril_sword', 20), boots = await put('slake_waders', 0, 'boots', 'steel_boots', 60), gloves = await put('pikemans_gauntlets', 0, 'gloves', 'mithril_gauntlets', 5);
  const pavise = await put('bannermans_pavise', 0, 'shield', 'bronze_shield', 90), belt = await put('cairn_belt', 0, 'belt', 'steel_belt', 10);
  const mate = await put('sergeants_cape', 1, 'cape', 'warband_bulwark', 1), free = await put('drowned_signet', null, 'ring', 'seam_jasper_band', 0), rare = await put(null, 0, 'cape', 'warband_bulwark', 90, '[{"id":"captains_due","rank":1}]');
  const played = async (h) => JSON.stringify(await plays(h));

  let s = await said();
  if (await played(0) !== '["bannermans_pavise","slake_waders","cairn_belt"]') problems.push('SA-1 the fight plays ' + await played(0));
  if (s[pavise] !== true || s[boots] !== true || s[belt] !== true || s[blade] !== false || s[gloves] !== false) problems.push('SA-1 of five worn the section says ' + JSON.stringify([s[pavise], s[boots], s[belt], s[blade], s[gloves]]));
  for (const [k, g] of [...Object.entries(SIGNATURE_RULES.groups).flatMap(([g, l]) => l.flatMap((k) => (k === 'ring' ? ['ring1', 'ring2'] : [k]).map((x) => [x, g]))), ['ammo', null]]) if (await one(db, 'select public.hr_signature_group($1)', [k]) !== g) problems.push('SA-1 the server puts ' + k + ' in another group');
  const lone = Object.keys(SIGNATURES).filter((id) => !signatureGroup(id));
  if (lone.length) problems.push('SA-1 no group holds ' + lone.join(', '));
  if (s[mate] !== true || await played(1) !== '"sergeants_cape"') problems.push('SA-2 the other hero\'s own reads ' + s[mate] + ', ' + await played(1));
  if (s[free] !== null || s[rare] !== null) problems.push('SA-3 a free Signature or a worn Rare is marked: ' + JSON.stringify([s[free], s[rare]]));
  await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1', [boots]);
  s = await said();
  if (await played(0) !== '["bannermans_pavise","cairn_belt","pikemans_gauntlets"]' || s[gloves] !== true || s[boots] !== null) problems.push('SA-2 the first taken off, the section says ' + JSON.stringify([s[gloves], s[boots]]) + ', the fight ' + await played(0));

  /* SA-4: the gloves' and the belt's fill two groups */
  let was = await on();
  let r = await wear(boots, 'boots');
  if (!refuses(r, 'boots', gloves, 'gloves') || await on() !== was) problems.push('SA-4 a second one of the armor: ' + said1(r) + (await on() !== was ? ', and it moved' : ''));
  r = await wear(free, 'ring2');
  if (!refuses(r, 'ring2', belt, 'belt')) problems.push('SA-4 a ring beside the belt\'s: ' + said1(r));
  const other = await put('pikemans_gauntlets', null, 'gloves', 'mithril_gauntlets', 0), spare = await put(null, null, 'boots', 'steel_boots', 0, '[{"id":"first_rank","rank":1}]');
  for (const [id, k] of [[other, 'gloves'], [spare, 'boots']]) { r = await wear(id, k); if (!r || r.ok !== true) problems.push('SA-4 ' + (id === other ? 'one over the group\'s own slot' : 'a Rare in the group') + ' was refused: ' + said1(r)); }
  await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1', [belt]);
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'belt'", [S]);
  r = await wear(free, 'ring2');
  if (!r || r.ok !== true) problems.push('SA-4 one of a free group was refused: ' + said1(r));

  /* SA-5: a hunt with a helmet's on; its bases are a new hero's */
  await plain();
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('update public.player_state set level_xp = 0, bank_cap = 40 where user_id = $1 and slot = 0', [S]);
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'practice_sword'), ($1, 0, 'boots', 'bronze_boots')", [S]);
  await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'cooked_shrimp', 20) on conflict (user_id, slot, item_id) do update set qty = 20", [S]);
  const helm = await put('gatekeepers_plate', 0, 'helmet', 'bronze_helm', 30), feet = await put('slake_waders', null, 'boots', 'bronze_boots', 0), helm2 = await put('gatekeepers_plate', null, 'helmet', 'bronze_helm', 0);
  const enter = await press(db, "select public.hr_hunt_enter(0, 'mill_cellar', jsonb_build_array(jsonb_build_object('item', 'cooked_shrimp', 'qty', 20)), 0, null, $1::uuid)", [idem()]);
  if (!enter || enter.ok !== true) throw new Error('HARNESS: the hunt was refused: ' + said1(enter));
  const equip = (ops) => press(db, 'select public.hr_hunt_equip(0, $1::jsonb, $2::uuid)', [JSON.stringify(ops), idem()]);
  was = await on();
  r = await equip({ boots: { piece: feet } });
  if (!refuses(r, 'boots', helm, 'helmet') || await on() !== was) problems.push('SA-5 a second one in a hunt: ' + said1(r) + (await on() !== was ? ', and it moved' : ''));
  await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1', [helm]);
  r = await equip({ boots: { piece: feet }, helmet: { piece: helm2 } });
  if (!r || r.error !== 'signature_group') problems.push('SA-5 two of a group in one press: ' + said1(r));
  r = await equip({ helmet: { piece: helm2 } });
  if (!r || r.ok !== true) problems.push('SA-5 the first of a group in a hunt was refused: ' + said1(r));
  r = await equip({ boots: { piece: feet } });
  if (!refuses(r, 'boots', helm2, 'helmet')) problems.push('SA-5 beside one on its way: ' + said1(r));

  await put('cairn_belt', 0, 'belt', 'steel_belt', 1);
  await db.query("update public.hr_flags set enabled = false where key = 'signatures'");
  if (Object.values(await said()).includes(true) || await plays(0) !== null) problems.push('SA-3 one works with the switch off');
  r = await equip({ boots: { piece: feet } });
  if (!r || r.ok !== true) problems.push('SA-3 refused with the switch off: ' + said1(r));
  return problems;
}

const PIECES = 'public.hr_worn_signature_pieces(uuid,integer)', CLASH = 'public.hr_signature_clash(jsonb,jsonb)', APPLY = 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)', HUNT = 'public.hr_hunt_equip(integer,jsonb,uuid)';
const MUTANTS = [
  { name: 'the last put on works', fn: PIECES, find: 'order by p.worn_at, p.id) = 1', repl: 'order by p.worn_at desc, p.id) = 1', want: /^SA-1 the fight/ },
  { name: 'one a hero again', fn: PIECES, find: 'partition by public.hr_signature_group(p.worn_equip_slot) ', repl: '', want: /^SA-1 the fight/ },
  { name: 'the off-hand is a group of its own', fn: 'public.hr_signature_group(text)', find: "in ('weapon', 'shield') then 'weapons'", repl: "in ('weapon') then 'weapons'", want: /^SA-1/ },
  { name: 'every worn one is marked', fn: VIEW, find: 'where w.id = p.id and w.works', repl: 'where w.id = p.id', want: /^SA-1 of five/ },
  { name: 'the marks do not ask the switch', fn: VIEW, find: "jsonb_build_object('active', public.hr_flag_on('signatures')", repl: "jsonb_build_object('active', true", want: /^SA-3 one works/ },
  { name: 'the town refuses nothing', fn: APPLY, find: "if v_clash is not null then perform public.hr_reject('signature_group', v_clash); end if;", repl: '', want: /^SA-4 a second/ },
  { name: 'a group is one slot', fn: CLASH, find: 'public.hr_signature_group(w.key) = public.hr_signature_group(n.key)', repl: 'false', want: /^SA-4 a second/ },
  { name: 'a hunt refuses nothing', fn: HUNT, find: 'if v_v is not null then', repl: 'if false then', want: /^SA-5 a second/ },
  { name: 'a hunt forgets what is on its way', fn: HUNT, find: 'p.session_id = v_s.id and p.piece_id is not null)', repl: 'false)', want: /^SA-5 beside/ },
  { name: 'the switch is not asked at a refusal', fn: CLASH, find: "where public.hr_flag_on('signatures')", repl: 'where true', want: /^SA-3 refused/ },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const boot = async () => {
        const b = await bootReplay(), def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
        if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find));
        await b.db.exec(def.replace(m.find, () => m.repl));
        return b;
      };
      let got = [];
      try { got = await theCase(boot); } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.find((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 160));
    }
    console.log('signature-active-db --mutate: ' + (escaped ? escaped + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await theCase(() => bootReplay());
  await closeReplays();
  for (const p of problems) console.log('  ✗ ' + p);
  console.log(problems.length ? 'signature-active-db: ' + problems.length + ' problem(s)' : '✓ signature-active-db: each group of slots has one working Signature, the section marks it, and a second one is refused in town and in a hunt');
  process.exitCode = problems.length ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
