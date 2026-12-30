#!/usr/bin/env node
// tests/first-rat-king-db.mjs — AN ACCOUNT'S FIRST RAT KING IN THE SEWER DROPS A RARE (3641-first-rat-king-rare.sql; Tyler, 2026-12-30: "shouldn't we just make
// that the first Rare drop and make it always happen?").
//
//   node tests/first-rat-king-db.mjs            the guard
//   node tests/first-rat-king-db.mjs --mutate   the proof: each planted SQL defect turns its case red
//
// THE MEASURE: the file's own nine cases (its $chk$ block, every row rolled back), run again at the END of the replayed chain, so a later server file that breaks
// the drop is red here and not on a player's first boss. The kill is the counter the settle writes, the same with the browser open or closed.
//   party bow none covered   one Rare, open, in its hero's own armor weight, for bare legs first and a damage dealer before a tank or healer; journalled and told
//                            once, not to be given away, pity as it was, and nothing for a second fall or another hero's first
//   elsewhere off marked     nothing on another ground, with the switch off, or for an account already paid
//   old fault                an older account that never found one is paid at its next win; a fault pays nothing, marks nothing and stops nothing
//
// mutant-anchors: supabase/migrations/3641-first-rat-king-rare.sql
// ci-step: db-replay-17 | First Rat King - an account's first win in The Sewer always drops one Rare a hero of it can wear (3641)
// ci-run: node tests/first-rat-king-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/first-rat-king-db.mjs --mutate
import { readFile } from 'node:fs/promises';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';

const FILE = new URL('../supabase/migrations/3641-first-rat-king-rare.sql', import.meta.url), FN = 'public.hr_first_rat_king_rare()';
const CASES = (await readFile(FILE, 'utf8')).replace(/\r/g, '').match(/^do \$chk\$[\s\S]*?^end \$chk\$;/m);

const MUTANTS = [
  { name: 'it is paid again and again', find: 'if not found then return null; end if;', repl: '', also: "k.grant_key = 'first_rat_king') then return null; end if;", want: /more than one|marked/ },
  { name: 'every ground pays it', find: "s.id is null or s.hunt_id is distinct from c_ground", repl: 's.id is null', want: /elsewhere/ },
  { name: 'the switch does nothing', find: "public.hr_flag_on('first_rat_king_rare') and", repl: '', want: /off/ },
  { name: 'covered legs come first', find: 'case when e.item_id is null then -1 else coalesce(l.item_level, 0) end', repl: 'case when e.item_id is null then 99 else 0 end', want: /covered/ },
  { name: 'a tank before a damage dealer', find: "array['melee_dps', 'ranger', 'skirmisher', 'mage', 'tank', 'healer']", repl: "array['tank', 'healer', 'mage', 'melee_dps']", want: /party|bow/ },
  { name: 'any armor weight', find: "order by e.equip_slot = 'body' desc, e.equip_slot limit 1) desc, b.item_id limit 1", repl: "order by e.equip_slot = 'body' desc, e.equip_slot limit 1) asc, b.item_id limit 1", want: /the piece is/ },
  { name: 'it lands sealed', find: 'update public.trait_pieces set unopened = false where id = v_id and unopened;', repl: 'update public.trait_pieces set unopened = true where id = v_id;', want: /the piece is/ },
  { name: 'it can be given to a friend in the hunt', find: 'delete from public.trait_piece_seats x where x.piece_id = v_id;', repl: '', want: /it can be given/ },
  { name: 'nobody is told', find: "jsonb_build_object('item', v_base, 'piece', v_id, 'rarity', 'rare'));\n  exception", repl: "jsonb_build_object('item', v_base, 'rarity', 'rare'));\n  exception", want: /told once/ },
];

async function run(m) {
  if (!CASES) throw new Error('HARNESS: 3641 has no $chk$ block');
  const { db } = await bootReplay();
  if (m) {
    let def = (await db.query('select pg_get_functiondef($1::regprocedure) as d', [FN])).rows[0].d.replace(/\r/g, '');
    for (const [find, repl] of [[m.find, m.repl], ...(m.also ? [[m.also, 'false) then return null; end if;']] : [])]) {
      if (!def.includes(find)) throw new Error('HARNESS: the drop has no ' + JSON.stringify(find.slice(0, 60)));
      def = def.replace(find, () => repl);
    }
    await db.exec(def);
  } else if (!(await db.query("select enabled from public.hr_flags where key = 'first_rat_king_rare'")).rows[0]?.enabled) return 'the switch is off at the end of the chain';
  return db.exec(CASES[0]).then(() => '', (e) => String(e && e.message).slice(0, 300));
}

async function main() {
  if (!process.argv.includes('--mutate')) {
    const red = await run(null);
    await closeReplays();
    console.log(red ? '  ✗ ' + red + '\nfirst-rat-king-db: 1 problem(s)' : '✓ first-rat-king-db: an account\'s first Rat King in The Sewer drops one Rare a hero of it can wear, once');
    process.exitCode = red ? 1 : 0;
    return;
  }
  let escaped = 0;
  for (const m of MUTANTS) {
    let got = '';
    try { got = await run(m); } catch (e) { got = String(e && e.message); }
    await closeReplays();
    if (/HARNESS/.test(got)) { console.log('  HARNESS ' + m.name + ': ' + got); process.exitCode = 2; return; }
    const hit = m.want.test(got);
    if (!hit) escaped++;
    console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got || 'every case held').slice(0, 150));
  }
  console.log('first-rat-king-db --mutate: ' + (escaped ? escaped + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
  process.exitCode = escaped ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
