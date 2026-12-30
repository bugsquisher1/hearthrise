#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/start-kits.mjs — THE KIT ONCE AN ACCOUNT, ONCE A SLOT, THE PICK, AND THE TUTORIAL TAUGHT ONCE AN ACCOUNT, ON REAL POSTGRESQL.
//   (FB-5 lane/c-first-hour, 2026-11-21; CE-10, GR-24, chapter 08 sections 2.1 and 2.6; supabase/migrations/1038-start-kits.sql and
//   1039-account-coach.sql; the kit rows are src/data/start-kit.js through 1037-first-hour-kit-lines.generated.sql.)
//
// The REAL chain into PGlite with a LIVE-SHAPED account planted before 1038 (two heroes made the old way, each with coach reads in its
// residue), then real players through hr_create_hero and hr_create_character.
//   K-ONCE    a new account: the first hero gets the account kit (the kit's gold to the purse, ACCOUNT_KIT to its bag) and the hero kit;
//             the second gets the hero kit and no gold; one ledger row each saying which kits it paid
//   K-PICK    every STARTER_SETS row: the hero wears that set (its first item a slot), every other practice weapon is in its bag; a set
//             whose worn weapon shoots also wears one of the hero kit's shots in its ammo slot (a bow never goes on empty,
//             lane/recruits-ammo-talents 2026-11-23), and a set that shoots nothing wears no ammo
//   K-REMADE  a hero made in a slot already paid gets the practice weapons and nothing else
//   K-BODY    the designer's NK-1 (2026-11-30, 1097-start-body.sql): every set's first hero in a slot also wears the set's body piece
//             (START_BODY), none of it in the bag; a hero remade in a paid slot wears none
//   K-SPEND   QA pass 13 (lane/qa13-orphans: a Club hero's kit held 50 Bronze Arrows): every set's first hero holds the hero kit's
//             food, the free arrows and bolts (2026-12-24: every hero holds the practice bow and crossbow, and nothing else gives their first ammo) and
//             only the whetstones its worn weapon spends (reqSkill is the skill of that weapon's role, hunt-tutorial.js ROLE_SKILL), bag and ammo
//             slot together: whetstones for the sword, axes and club, none for a caster
//   K-SEED    L-02: the live account and each of its heroes is marked paid; its next hero in a new slot gets the hero kit, no account kit
//   K-COACH   L-03: the live account is taught every card any of its heroes read; the heroes' rows are not written
//
//   node tests/start-kits.mjs            the guard
//   node tests/start-kits.mjs --mutate   every planted defect must turn its own arm red
//
// mutant-anchors: supabase/migrations/1038-start-kits.sql supabase/migrations/1039-account-coach.sql supabase/migrations/1097-start-body.sql
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-4, step "First hour - start kits, the pick, the account coach"):
//  THE FIRST HOUR (FB-5, lane/c-first-hour, 2026-11-21): the kit once an account and once a slot, the weapon picked at creation,
//  every live account and hero marked paid (L-02) and taught once (L-03); the Path names a next thing at every Level to 30.
// ════════════════════════════════════════════════════════════════════════
import { bootReplay, closeReplays, chainFiles } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { ACCOUNT_KIT, HERO_KIT, STARTER_SETS, START_CURRENCY, START_BODY } from '../src/data/start-kit.js';
import { ITEMS } from '../src/data/items.js';
import { FREE_RUNGS } from '../src/data/supply-basics.js';
import { roleForWeapon, shootsItem, wornRoleKey } from '../src/data/hunt-roles.js';
import { ROLE_SKILL } from './_role-wear.mjs';
import { pressMade } from './_slots.mjs';

const KITS = '1038-start-kits.sql';
/* the creation's last statement in the chain (1097 restates 1038's hr_create_character__as whole, with the body) */
const BODY = '1097-start-body.sql';
const COACH = '1039-account-coach.sql';
const LIVE = '00000000-0000-4000-8000-0000000fb501';
const NEW = '00000000-0000-4000-8000-0000000fb502';
const PRACTICE = new Set(Object.values(STARTER_SETS).flat());
/* The live heroes' rows as FB-5's last file (the coach, 1039) left them: a later lane's own change to player_state (1040-rested-bank-cut.sql
   drops columns) is never read as the coach seed writing a hero (the set after run 44959863591, 2026-11-21) */
const AFTER_COACH = `create temp table zz_sk_after as select md5(string_agg(to_jsonb(ps)::text, '|' order by ps.slot)) as heroes from public.player_state ps where ps.user_id = '${LIVE}' and ps.slot < 2;`;
const PLANT = `
insert into auth.users (id) values ('${LIVE}') on conflict do nothing;
insert into public.profiles (id) values ('${LIVE}') on conflict do nothing;
insert into public.hr_access_allowlist (user_id, note) values ('${LIVE}', 'start-kits live') on conflict do nothing;
select set_config('request.jwt.claim.sub', '${LIVE}', false);
select public.hr_create_character(0);
select public.hr_create_character(1);
select set_config('request.jwt.claim.sub', '', false);
update public.player_state set client_state = '{"coach": {"read": ["bar_intro", "styles"], "min": true}}'::jsonb where user_id = '${LIVE}' and slot = 0;
update public.player_state set client_state = '{"coach": {"read": ["styles", "first_eat"]}}'::jsonb where user_id = '${LIVE}' and slot = 1;
create temp table zz_sk_live as select md5(string_agg(to_jsonb(ps)::text, '|' order by ps.slot)) as heroes from public.player_state ps where ps.user_id = '${LIVE}';
`;

const one = async (db, sql, params = []) => { const r = await db.query(sql, params); return r.rows[0] ? Object.values(r.rows[0])[0] : null; };
async function as(db, uid, sql, params = []) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
  try { return await one(db, sql, params); } finally { await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
const bagOf = async (db, uid, slot) => Object.fromEntries((await db.query('select item_id, qty from public.player_inventory where user_id = $1 and slot = $2', [uid, slot])).rows.map((r) => [r.item_id, Number(r.qty)]));
const wornOf = async (db, uid, slot) => Object.fromEntries((await db.query('select equip_slot, item_id from public.player_equipment where user_id = $1 and slot = $2', [uid, slot])).rows.map((r) => [r.equip_slot, r.item_id]));
const purse = async (db, uid) => Number(await one(db, 'select coalesce(gold, 0) from public.account_wallet where user_id = $1', [uid]) || 0);
const same = (a, b) => JSON.stringify(Object.keys(a).sort().map((k) => [k, a[k]])) === JSON.stringify(Object.keys(b).sort().map((k) => [k, b[k]]));
/* what a set wears: its first item a slot (items.js slot), the same rule the generator writes */
const wearsOf = (set) => { const w = {}; for (const id of STARTER_SETS[set]) if (!w[ITEMS[id].slot]) w[ITEMS[id].slot] = id; return w; };
const practiceBag = (set) => { const worn = new Set(Object.values(wearsOf(set))); return Object.fromEntries([...PRACTICE].filter((id) => !worn.has(id)).map((id) => [id, 1])); };
/* K-SPEND: the hero kit a set is paid, judged from the data here, never read back from the catalogue: every line that is no ammo, the free
   arrows and bolts (every hero holds the practice bow and crossbow), and any other ammo line only where its reqSkill is the combat skill of the role the set's worn weapon plays */
const heroKit = (set) => {
  const skill = ROLE_SKILL[roleForWeapon(wornRoleKey(wearsOf(set), ITEMS))];
  return Object.fromEntries(Object.entries(HERO_KIT).filter(([id]) => ITEMS[id].slot !== 'ammo' || FREE_RUNGS.includes(id) || ITEMS[id].reqSkill === skill));
};

export async function rules(db) {
  const fails = [];
  const arm = (id, cond, msg) => { if (!cond) fails.push(id + ' ' + msg); };
  await db.query(`insert into auth.users (id) values ('${NEW}') on conflict do nothing`);
  await db.query(`insert into public.profiles (id) values ('${NEW}') on conflict do nothing`);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ('${NEW}', 'start-kits new') on conflict do nothing`);
  const make = (uid, slot, set, name) => as(db, uid, "select public.hr_create_hero($1, $2, '{\"head\":0,\"body\":0,\"legs\":0,\"feet\":0}'::jsonb, gen_random_uuid(), $3)", [slot, name, set]);
  /* K-ONCE */
  const sets = Object.keys(STARTER_SETS);
  const r0 = await make(NEW, 0, 'mage', 'Kitguard Mab');
  arm('K-ONCE', r0 && r0.ok === true, 'the first hero answered ' + JSON.stringify(r0));
  /* the account's seeds start in Storage, where every hero plants from (3691-seeds-to-storage.sql) */
  const { turnip_seed: seeds, ...kitBag } = ACCOUNT_KIT;
  arm('K-ONCE', same(await bagOf(db, NEW, 0), { ...kitBag, ...heroKit('mage'), ...practiceBag('mage') }), 'the first hero\'s bag is ' + JSON.stringify(await bagOf(db, NEW, 0)));
  const stored = Object.fromEntries((await db.query('select item_id, qty from public.account_bank where user_id = $1', [NEW])).rows.map((r) => [r.item_id, Number(r.qty)]));
  arm('K-ONCE', seeds > 0 && same(stored, { turnip_seed: seeds }), 'a new account\'s Storage is ' + JSON.stringify(stored));
  arm('K-ONCE', await purse(db, NEW) === START_CURRENCY.gold, 'the purse holds ' + await purse(db, NEW) + ', the kit pays ' + START_CURRENCY.gold);
  await pressMade((sql) => db.query(sql), NEW);   // a hero past slot 0 needs the recruit press (1345)
  const r1 = await make(NEW, 1, 'tank', 'Kitguard Odo');
  arm('K-ONCE', r1 && r1.ok === true && same(await bagOf(db, NEW, 1), { ...heroKit('tank'), ...practiceBag('tank') }), 'the second hero\'s bag is ' + JSON.stringify(await bagOf(db, NEW, 1)));
  arm('K-ONCE', await purse(db, NEW) === START_CURRENCY.gold, 'the second hero paid gold: the purse holds ' + await purse(db, NEW));
  const led = (await db.query("select slot, meta->>'account_kit' a, meta->>'hero_kit' h, gold from public.player_ledger where user_id = $1 and intent = 'create_character' order by slot", [NEW])).rows;
  arm('K-ONCE', JSON.stringify(led.map((r) => [r.slot, r.a, r.h, Number(r.gold)])) === JSON.stringify([[0, 'true', 'true', START_CURRENCY.gold], [1, 'false', 'true', 0]]), 'the journal reads ' + JSON.stringify(led));
  /* K-PICK: every set, each on its own account so every kit is a first */
  for (const set of sets) {
    const uid = '00000000-0000-4000-8000-0000000fb6' + String(sets.indexOf(set)).padStart(2, '0');
    await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [uid]);
    await db.query('insert into public.profiles (id) values ($1) on conflict do nothing', [uid]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'start-kits pick') on conflict do nothing", [uid]);
    const r = await make(uid, 0, set, 'Kitpick ' + set.replace('_', ' ').slice(0, 10));
    /* the set's own pieces, and (a weapon that shoots) one of the hero kit's shots in the ammo slot, the rest of that stack in the bag */
    const role = roleForWeapon(wornRoleKey(wearsOf(set), ITEMS));
    const shots = Object.keys(heroKit(set)).filter((id) => shootsItem(role, ITEMS[id]));
    const worn = await wornOf(db, uid, 0);
    const own = { ...wearsOf(set), ...(shots.length ? { ammo: worn.ammo } : {}) };
    const { body, ...picked } = worn;
    arm('K-PICK', r && r.ok === true && same(picked, own) && (!shots.length || shots.includes(worn.ammo)), set + ' wears ' + JSON.stringify(worn) + ' (' + JSON.stringify(r) + ')');
    /* K-BODY: the set's body piece, worn (its first hero in the slot: the hero kit's branch), and never in the bag beside it */
    arm('K-BODY', !!START_BODY[set] && body === START_BODY[set] && !(await bagOf(db, uid, 0))[START_BODY[set]], set + '\'s first hero wears ' + JSON.stringify(body) + ', its body piece is ' + START_BODY[set]);
    if (shots.length && shots.includes(worn.ammo)) {
      const left = (await bagOf(db, uid, 0))[worn.ammo] || 0;
      arm('K-PICK', left === HERO_KIT[worn.ammo] - 1, set + ' holds ' + left + ' of the kit\'s ' + HERO_KIT[worn.ammo] + ' ' + worn.ammo + ' beside the one loaded');
    }
    /* K-SPEND: the hero kit's lines this hero holds, bag and ammo slot together, are exactly the ones its weapon spends */
    const bag = await bagOf(db, uid, 0);
    const held = Object.fromEntries(Object.keys(HERO_KIT).map((id) => [id, (bag[id] || 0) + (worn.ammo === id ? 1 : 0)]).filter(([, n]) => n > 0));
    arm('K-SPEND', same(held, heroKit(set)), set + '\'s first hero holds ' + JSON.stringify(held) + ' of the hero kit, its weapon spends ' + JSON.stringify(heroKit(set)));
  }
  arm('K-SPEND', sets.every((s) => heroKit(s).bronze_arrows > 0 && heroKit(s).bronze_bolts > 0) && heroKit('club').coarse_whetstone > 0 && !heroKit('mage').coarse_whetstone,
    'CONTROL: the rule this arm judges no longer reads the free ammo to every hero and whetstones to the club: ' + JSON.stringify({ club: heroKit('club'), ranger: heroKit('ranger'), mage: heroKit('mage') }));
  /* K-REMADE: slot 2's kit marked paid as a hero once made there was; the hero made there now gets the practice weapons alone */
  await db.query("insert into public.account_kits (user_id, grant_key, slot) values ($1, 'hero:2', 2)", [NEW]);
  await as(db, NEW, 'select public.hr_create_character(2)');
  const remade = await bagOf(db, NEW, 2);
  arm('K-REMADE', Object.keys(remade).length > 0 && Object.keys(remade).every((id) => PRACTICE.has(id)), 'a hero remade in a paid slot holds ' + JSON.stringify(remade));
  arm('K-BODY', !(await wornOf(db, NEW, 2)).body, 'a hero remade in a paid slot wears ' + JSON.stringify((await wornOf(db, NEW, 2)).body) + ': the body is paid once a slot');
  /* K-SEED (L-02) */
  const marks = (await db.query('select grant_key from public.account_kits where user_id = $1 order by grant_key', [LIVE])).rows.map((r) => r.grant_key).join();
  arm('K-SEED', marks === 'account,hero:0,hero:1', 'the live account is marked ' + JSON.stringify(marks));
  const goldBefore = await purse(db, LIVE);
  await as(db, LIVE, 'select public.hr_create_character(2)');
  const third = await bagOf(db, LIVE, 2);
  arm('K-SEED', await purse(db, LIVE) === goldBefore && Object.keys(ACCOUNT_KIT).every((id) => !third[id]) && Object.entries(heroKit('tank')).every(([id, n]) => third[id] === n)
    && Object.keys(HERO_KIT).every((id) => id in heroKit('tank') || !third[id]),
    'the live account\'s next hero got ' + JSON.stringify(third) + ' and the purse moved ' + (await purse(db, LIVE) - goldBefore));
  /* K-COACH (L-03) */
  const coach = (await db.query('select read, taught from public.account_coach where user_id = $1', [LIVE])).rows[0];
  const want = ['bar_intro', 'first_eat', 'styles'];
  arm('K-COACH', coach && [...coach.read].sort().join() === want.join() && [...coach.taught].sort().join() === want.join(), 'the live account is taught ' + JSON.stringify(coach));
  arm('K-COACH', await one(db, 'select heroes from zz_sk_after') === await one(db, 'select heroes from zz_sk_live'), 'the seed wrote the live heroes\' rows');
  return fails;
}

const BLIND_KITS = ["    -- (a) the FIRST hero of a new account, made in slot 2 as a Mage: the account kit and the hero kit, the wand and the spellbook in\n", "    return;\n    -- (a) the FIRST hero of a new account, made in slot 2 as a Mage: the account kit and the hero kit, the wand and the spellbook in\n"];
const BLIND_COACH = ["    -- (a) an account with nothing reads empty at version 0 and writes nothing for it\n", "    return;\n"];
const MUTANTS = [
  /* (planted live at the chain end: a later file's own self-check refuses a chain replayed with either, run 51590994229) */
  ['the account kit pays every hero (K-ONCE)', null, { fn: 'public.hr_create_character__as(integer,text)',
    find: '  v_acct := v_n = 1;', repl: '  v_acct := true;' }, 'K-ONCE'],
  ['the hero kit pays a remade hero (K-REMADE)', null, { fn: 'public.hr_create_character__as(integer,text)',
    find: '  v_hero := v_n = 1;', repl: '  v_hero := true;' }, 'K-REMADE'],
  ['a new hero wears no body piece (K-BODY)', null, { fn: 'public.hr_create_character__as(integer,text)',
    find: '    if v_body is not null then\n', repl: '    if false then\n' }, 'K-BODY'],
  ['the body piece is paid to a remade hero (K-BODY)', null, { fn: 'public.hr_create_character__as(integer,text)',
    find: "  -- THE ACCOUNT KIT, once an account,", repl: "  if not v_hero then insert into public.player_equipment (user_id, slot, equip_slot, item_id) select v_uid, v_slot, b.equip_slot, b.item_id from public.hr_start_body b where b.set_id = v_set; end if;\n  -- THE ACCOUNT KIT, once an account," }, 'K-BODY'],
  /* PLANTED LIVE at the chain end, not in 1038's text: on a replayed chain 1053-recruits.sql's own VERIFY(b) refuses a hero that wears
     the default set over its pick (a Club first hero is offered the wrong recruits), so the patched replay died before this arm ran. */
  ['the pick is ignored, every hero wears the default set (K-PICK)', null, { fn: 'public.hr_create_character__as(integer,text)',
    find: "     where l.kit = 'practice' and l.worn and (l.set_id = v_set or v_set = any(coalesce(l.sets, '{}'::text[])));", repl: "     where l.kit = 'practice' and l.default_set and l.worn;" }, 'K-PICK'],
  ['every set is paid every hero kit line, whetstones for a wand (K-SPEND)', null, { fn: 'public.hr_create_character__as(integer,text)',
    find: "       where l.kit = 'hero' and (l.sets is null or v_set = any(l.sets));", repl: "       where l.kit = 'hero';" }, 'K-SPEND'],
  ['the live accounts are not marked paid (K-SEED)', KITS, [BLIND_KITS, [' group by ps.user_id\n', ' group by ps.user_id having false\n'],
    ['  if v_bad > 0 then\n    raise exception \'start-kits §2:', '  if false then\n    raise exception \'start-kits §2:']], 'K-SEED'],
  ['the coach seed reads one hero only (K-COACH)', COACH, [BLIND_COACH, ['               where p2.user_id = ps.user_id and r.id', '               where p2.user_id = ps.user_id and p2.slot = 0 and r.id'],
    ['  if v_bad > 0 then\n    raise exception \'account-coach §2:', '  if false then\n    raise exception \'account-coach §2:']], 'K-COACH'],
];

async function boot(file, patch) {
  const order = (await chainFiles()).map(([n]) => n);
  if (order.indexOf(COACH) < 0) throw Object.assign(new Error('start-kits: ' + COACH + ' is not in the chain'), { harness: true });
  const next = order[order.indexOf(COACH) + 1];
  const seeds = new Map([[KITS, PLANT]]);
  if (next) seeds.set(next, AFTER_COACH);
  const r = await bootReplay(Object.assign({ seedBefore: seeds },
    patch ? { patches: new Map([[file, patch]]), fullChain: 'the kits (1038) and the coach (1039) both read the planted live account; the guard reads the chain end' } : {}));
  const db = r.db || r;
  if (!next) await db.exec(AFTER_COACH);   // the coach is the chain's last file
  return db;
}

async function main() {
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [name, file, patch, expect] of MUTANTS) {
      let fails;
      try {
        let db;
        if (patch && patch.fn) {
          /* a live plant: the clean chain, then the one body re-created with its one change (anchor held exactly once) */
          db = await boot();
          const def = String((await db.query("select replace(pg_get_functiondef($1::regprocedure), chr(13), '') d", [patch.fn])).rows[0].d);
          if (def.split(patch.find).length !== 2) throw Object.assign(new Error('start-kits: ' + patch.fn + ' does not hold the ' + expect + ' anchor once'), { harness: true });
          await db.exec(def.replace(patch.find, () => patch.repl));
        } else db = await boot(file, patch);
        fails = await rules(db);
      } catch (e) { if (e && e.harness) throw e; fails = ['replay: ' + String(e && e.message).split('\n')[0]]; }
      await closeReplays();
      const caught = fails.some((f) => f.startsWith(expect));
      console.log((caught ? '  ✓ ' : '  ✗ MISSED ') + name + (caught ? '' : ' (' + fails.join(' | ') + ')'));
      if (!caught) missed++;
    }
    console.log(missed ? 'start-kits --mutate: ' + missed + ' MISSED' : 'start-kits --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught, each by its own arm');
    process.exit(missed ? 1 : 0);
  }
  const fails = await rules(await boot());
  await closeReplays();
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'start-kits: RED, ' + fails.length + ' finding(s)' : 'start-kits: the kit once an account and once a slot, the pick worn, live accounts marked and taught once');
  process.exit(fails.length ? 1 : 0);
}
if (isMain(import.meta.url)) await main();
