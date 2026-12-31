#!/usr/bin/env node
// tests/signature-active-db.mjs — THE SECTION SAYS WHICH WORN SIGNATURE WORKS (3632-signature-active.sql; a player with five on, 2026-12-29).
//
//   node tests/signature-active-db.mjs            the guard
//   node tests/signature-active-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite).
//   SA-1 ONE A HERO: of three worn, the first put on carries `active` true and the others false, the one hr_worn_signature_of hands the fight.
//   SA-2 IT MOVES: the first taken off, the next one put on works; another hero of the account has its own.
//   SA-3 ONLY WHERE IT MEANS SOMETHING: a free Signature and a worn Rare carry no `active`; with the switch off none is true.
//
// mutant-anchors: supabase/migrations/3632-signature-active.sql
// ci-step: db-replay-17 | Signature that works - the pieces section marks the one worn Signature the fight plays (3632)
// ci-run: node tests/signature-active-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/signature-active-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { fixture, UID } from './market-pieces-db.mjs';

const S = UID.S, VIEW = 'public.hr_trait_pieces_view(uuid,integer)';
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : null; };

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
  const blade = await put('barrow_knights_blade', 0, 'weapon', 'mithril_sword', 20), boots = await put('slake_waders', 0, 'boots', 'steel_boots', 60), gloves = await put('pikemans_gauntlets', 0, 'gloves', 'mithril_gauntlets', 5);
  const mate = await put('cairn_belt', 1, 'belt', 'steel_belt', 1), free = await put('drowned_signet', null, 'ring', 'seam_jasper_band', 0), rare = await put(null, 0, 'cape', 'warband_bulwark', 90, '[{"id":"captains_due","rank":1}]');

  let s = await said();
  if (await plays(0) !== 'slake_waders') throw new Error('HARNESS: the fight plays ' + await plays(0));
  if (s[boots] !== true || s[blade] !== false || s[gloves] !== false) problems.push('SA-1 of three worn the section says ' + JSON.stringify([s[boots], s[blade], s[gloves]]));
  if (s[mate] !== true || await plays(1) !== 'cairn_belt') problems.push('SA-2 the other hero\'s own reads ' + s[mate]);
  if (s[free] !== null || s[rare] !== null) problems.push('SA-3 a free Signature or a worn Rare is marked: ' + JSON.stringify([s[free], s[rare]]));
  await db.query('update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = $1', [boots]);
  s = await said();
  if (await plays(0) !== 'barrow_knights_blade' || s[blade] !== true || s[gloves] !== false || s[boots] !== null) problems.push('SA-2 the first taken off, the section says ' + JSON.stringify([s[blade], s[gloves], s[boots]]));
  await db.query("update public.hr_flags set enabled = false where key = 'signatures'");
  if (Object.values(await said()).includes(true)) problems.push('SA-3 one works with the switch off');
  return problems;
}

const MUTANTS = [
  { name: 'the last put on is marked', find: 'order by q.worn_at, q.id limit 1', repl: 'order by q.worn_at desc, q.id limit 1', want: /^SA-1/ },
  { name: 'one an account, not one a hero', find: 'and q.worn_slot = p.worn_slot and q.escrow', repl: 'and q.escrow', want: /^SA-2 the other/ },
  { name: 'a Rare is marked too', find: "case when p.signature is null then '{}'::jsonb else jsonb_build_object('active'", repl: "case when false then '{}'::jsonb else jsonb_build_object('active'", want: /^SA-3 a free/ },
  { name: 'the switch is not asked', find: "public.hr_flag_on('signatures') and p.id", repl: 'true and p.id', want: /^SA-3 one works/ },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const boot = async () => {
        const b = await bootReplay(), def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [VIEW])).replace(/\r/g, '');
        if (!def.includes(m.find)) throw new Error('HARNESS: the view has no ' + JSON.stringify(m.find));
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
  console.log(problems.length ? 'signature-active-db: ' + problems.length + ' problem(s)' : '✓ signature-active-db: the section marks the one worn Signature the fight plays, hero by hero, and moves with it');
  process.exitCode = problems.length ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
