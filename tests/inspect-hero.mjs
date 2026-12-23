#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/inspect-hero.mjs — INSPECT SHOWS ANOTHER PLAYER'S HERO, AND NOTHING THAT IS NOT ON THE LIST (Tyler 2026-12-17; 1305-inspect-hero.sql).
//
//   node tests/inspect-hero.mjs            the guard (the real chain in PGlite, real client roles; the real client reader)
//   node tests/inspect-hero.mjs --mutate   every planted defect must turn its rule red
//
//   IH-1 THE WHOLE ANSWER, FIELD BY FIELD: a stranger reads exactly the listed fields at every depth. Gold, a bag stack, an unworn or an
//        escrowed piece, a piece's id, ground or finder, the account's other hero and the health it has now never appear in it.
//   IH-2 THE HERO AS IT STANDS: the outfit and colors the town draws, the maximums, the skill Levels, each worn piece on its own slot (read
//        only while the slot holds its base) and the Temper rank that counts. With trait_pieces off no piece shows.
//   IH-3 WHO MAY LOOK: a block either way and a player not admitted both read `unavailable`, signed out reads nothing, the 31st look in a
//        minute is rate_limited, a slot with no hero opens none, and a hero's name (a Leaderboards row) opens THAT hero, not the account's current one.
//   IH-4 THE READER: an older server's answer (no look, stats or skills) still draws; junk in any new field is dropped, never shown; an
//        answer to an older press never replaces the newer hero's.
//   IH-5 THE WORDS: a hidden hero reads "Player unavailable" by id and by name, never as a hero that is gone (1652-board-profile-looks.sql)
// The press in town, the card and its Actions are tests/town-walk.mjs TW-35. The Leaderboards' names are tests/honor-window.mjs.
//
// mutant-anchors: supabase/migrations/1305-inspect-hero.sql src/social/inspect.js src/social/social-session.js
// ci-step: db-replay-17 | Inspect a hero - only the listed fields, the worn pieces, who may look (1305)
// ci-run: node tests/inspect-hero.mjs
// ci-run: node tools/mutant-gate.mjs node tests/inspect-hero.mjs --mutate
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays, ROOT } from './schema-replay.mjs';

const MIG = '1305-inspect-hero.sql';
const A = '0000000a-0000-4000-a000-000000001305', B = '0000000b-0000-4000-a000-000000001305';
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : null; };
async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid || '', uid ? JSON.stringify({ sub: uid, role: 'authenticated' }) : '']);
  await db.exec('set role authenticated');
  try { return Object.values((await db.query(sql, params)).rows[0])[0]; }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)"); }
}
const look = (db, target = B, slot = 0, uid = A) => asClient(db, uid, 'select public.hr_inspect($1, $2)', [target, slot]);
const flag = (db, key, on) => db.query('update public.hr_flags set enabled = $2 where key = $1', [key, on]);
const fresh = (db) => db.query("delete from public.hr_rate_counters where user_id = $1", [A]);

/* every key path of an answer, array places folded: the list a stranger can read */
function paths(v, at = '') {
  if (Array.isArray(v)) return v.flatMap((x) => paths(x, at + '[]'));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => paths(x, at ? at + '.' + k : k));
  return [at];
}
const LISTED = ['ok', 'id', 'name', 'slot', 'player', 'clan', 'clan.name', 'clan.tag', 'title', 'level', 'weapon', 'role', 'look.outfit', 'look.role', 'look.colors', 'look.colors.head', 'look.colors.body', 'look.colors.legs', 'look.colors.feet',
  'look.glow', 'stats.max_hp', 'stats.max_mana', 'skills.melee', 'skills.ranged', 'skills.magic', 'skills.defense', 'gear[].slot', 'gear[].item', 'gear[].temper',
  'gear[].piece.rarity', 'gear[].piece.traits[].id', 'gear[].piece.traits[].rank', 'gear[].piece.signature', 'gear[].piece.il'];

async function piece(db, o) {
  return one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, escrow, worn_slot, worn_equip_slot, worn_at)
    values ($1, 0, $2, $3, $4, 'rare', $5::jsonb, 'mill_cellar', 0, 1, gen_random_uuid(), $6::int, ($6::int)::bigint, $7, $8::int, $9, case when $8::int is null then null else now() end) returning id`,
  [B, o.base, o.slot, o.il, JSON.stringify([{ id: 'first_rank', rank: o.rank }]), o.n, o.escrow || null, o.worn ? 0 : null, o.worn || null]);
}

async function dbRules(patches) {
  const out = [], fail = (m) => out.push(m);
  const { db } = await bootReplay(patches ? { patches, upTo: MIG } : {});
  for (const u of [A, B]) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
    for (const s of u === B ? [0, 1] : [0]) {
      const c = await asClient(db, u, 'select public.hr_create_character($1)', [s]);
      if (!c || c.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + JSON.stringify(c).slice(0, 200));
      const n = await asClient(db, u, 'select public.hr_character_name_set($1, $2, gen_random_uuid())', [s, u === A ? 'Lookerq' : s ? 'Secondq' : 'Firstq']);
      if (!n || n.ok !== true) throw new Error('HARNESS: a name was refused ' + JSON.stringify(n).slice(0, 200));
    }
  }
  await flag(db, 'trait_pieces', true); await flag(db, 'temper_steps', true);
  /* B's first hero: a body and a helmet with Traits, a Temper rank seated, its health low, gold 7654321, and things nobody may see */
  const base = async (k) => one(db, 'select min(s.item_id) from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id where s.equip_slot = $1', [k]);
  const body = await base('body'), helm = await base('helmet'), boots = await base('boots');
  for (const [k, i] of [['body', body], ['helmet', helm]]) await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [B, k, i]);
  await piece(db, { base: body, slot: 'body', il: 41, rank: 2, n: 1, worn: 'body' });
  await piece(db, { base: boots, slot: 'helmet', il: 42, rank: 3, n: 2, worn: 'helmet' });   // its slot holds another base: it plays nothing
  const hidden = [await piece(db, { base: body, slot: 'body', il: 43, rank: 1, n: 3 }), await piece(db, { base: body, slot: 'body', il: 44, rank: 1, n: 4, escrow: 'market' })];
  await db.query("insert into public.hero_temper (user_id, slot, equip_slot, rank, seated_tier) values ($1, 0, 'body', 2, 999) on conflict (user_id, slot, equip_slot) do update set rank = 2, seated_tier = 999", [B]);
  await db.query('insert into public.account_wallet (user_id, gold) values ($1, 7654321) on conflict (user_id) do update set gold = excluded.gold', [B]);
  await db.query("insert into public.player_outfits (user_id, slot, outfit_id, base_colors) values ($1, 0, 'knight', '{\"head\":1,\"body\":2,\"legs\":3,\"feet\":4}'::jsonb) on conflict (user_id, slot) do update set outfit_id = excluded.outfit_id, base_colors = excluded.base_colors", [B]);

  const v = await look(db);
  if (!v || v.ok !== true) return out.concat('IH-1 a stranger\'s look answered ' + JSON.stringify(v).slice(0, 200));
  const extra = [...new Set(paths(v))].filter((p) => !LISTED.includes(p));
  if (extra.length) fail('IH-1 the answer carries fields that are not on the list: ' + extra.join(', '));
  const raw = JSON.stringify(v);
  if (/7654321|mill_cellar|Secondq/.test(raw) || hidden.some((h) => raw.includes(h)) || /"il":4[34]/.test(raw)) fail('IH-1 the answer carries something nobody may see: ' + raw.slice(0, 400));
  const gear = Object.fromEntries(v.gear.map((g) => [g.slot, g]));
  if (v.gear.length !== Object.keys(gear).length) fail('IH-1 a slot reads twice: ' + JSON.stringify(v.gear));
  const bp = gear.body && gear.body.piece;
  if (!bp || bp.il !== 41 || bp.rarity !== 'rare' || JSON.stringify(bp.traits) !== '[{"id":"first_rank","rank":2}]') fail('IH-2 the worn body reads ' + JSON.stringify(gear.body));
  if (!gear.helmet || gear.helmet.item !== helm || gear.helmet.piece) fail('IH-2 a piece whose slot holds another item shows: ' + JSON.stringify(gear.helmet));
  if (!gear.body || gear.body.temper !== 2 || (gear.helmet && 'temper' in gear.helmet)) fail('IH-2 the Temper reads ' + JSON.stringify(v.gear));
  const vit = await one(db, 'select public.hr_vitals_of($1::uuid, 0)', [B]);
  if (v.stats.max_hp !== vit.max_hp || v.stats.max_mana !== vit.max_mana || !(v.stats.max_hp > 0)) fail('IH-2 the maximums read ' + JSON.stringify(v.stats));
  const town = await one(db, 'select public.hr_town_look($1::uuid, 0)', [B]);
  if (v.look.outfit !== (town.outfit && town.outfit.id) || v.look.outfit !== 'knight' || v.look.role !== town.role || JSON.stringify(v.look.colors) !== JSON.stringify(town.colors)) fail('IH-2 the look reads ' + JSON.stringify(v.look) + ', the town draws ' + JSON.stringify(town));
  await flag(db, 'trait_pieces', false);
  const dark = await look(db);
  if (dark.gear.some((g) => g.piece)) fail('IH-2 a piece shows while trait_pieces is off');
  await flag(db, 'trait_pieces', true);

  const empty = await look(db, B, 5), shown = await look(db, B, null);
  if (empty.error !== 'no_character' || shown.ok !== true) fail('IH-3 a slot with no hero opened ' + JSON.stringify(empty).slice(0, 160) + ', no slot ' + JSON.stringify(shown).slice(0, 80));
  const named = await look(db, 'Secondq', null);
  if (!named.ok || named.slot !== 1 || named.name !== 'Secondq') fail('IH-3 a name opened ' + JSON.stringify(named).slice(0, 160));
  for (const [from, to] of [[A, B], [B, A]]) {
    await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [from, to]);
    const r = await look(db);
    if (JSON.stringify(r) !== '{"ok":false,"error":"unavailable"}') fail('IH-3 across a block it answered ' + JSON.stringify(r).slice(0, 160));
    await db.query('delete from public.chat_blocks where blocker_id = $1', [from]);
  }
  const out0 = await look(db, B, 0, null);
  if (!out0 || out0.error !== 'not_signed_in') fail('IH-3 signed out it answered ' + JSON.stringify(out0).slice(0, 160));
  await fresh(db);
  let n = 0, last = null;
  for (let i = 0; i < 31; i++) { last = await look(db); if (last.ok) n++; }
  if (n !== 30 || last.error !== 'rate_limited') fail('IH-3 ' + n + ' looks in a minute, then ' + JSON.stringify(last).slice(0, 80));
  return out;
}

async function clientRules(src) {
  const out = [], fail = (m) => out.push(m);
  const { inspectOf } = await import(pathToFileURL(join(src, 'social/inspect.js')).href);
  const { SocialSession } = await import(pathToFileURL(join(src, 'social/social-session.js')).href);
  const read = async (body) => (await inspectOf({ rpc: async () => ({ ok: true, body }) }, B, 0)).view;
  const old = { ok: true, id: B, name: 'Bram', slot: 0, level: 9, weapon: 'sword', role: null, gear: [{ slot: 'weapon', item: 'steel_sword' }] };
  const o = await read(old);
  if (!o || o.look !== null || o.stats.hp !== null || o.skills.length || o.gear[0].piece !== null || o.gear[0].temper !== 0) fail('IH-4 an older server\'s answer reads ' + JSON.stringify(o));
  const junk = await read({ ...old, look: { outfit: '<b>', role: 7, colors: { head: '<i>', body: 1, legs: 1, feet: 1 } }, stats: { max_hp: '<i>', max_mana: -4 }, skills: { melee: '<i>', cheating: 99, magic: 4 },
    gear: [{ slot: 'weapon', item: 'steel_sword', temper: '<i>', piece: { rarity: 'mythic', traits: [] } }, { slot: 'body', item: 'steel_platebody', piece: { rarity: 'rare', traits: [{ id: '<img>', rank: 1 }, { id: 'first_rank', rank: 2 }], signature: '<img>', il: 'x' } }] });
  if (!junk || /[<]|mythic|cheating/.test(JSON.stringify(junk)) || junk.stats.mana !== null || JSON.stringify(junk.skills) !== '[{"id":"magic","level":4}]' || junk.gear[0].piece !== null || junk.gear[1].piece.traits.length !== 1) fail('IH-4 junk reads ' + JSON.stringify(junk));
  /* two presses, the first answered last */
  const held = [];
  const social = new SocialSession({ account: { userId: A, server: { rpc: (name, args) => new Promise((ok) => held.push(() => ok({ ok: true, body: { ...old, name: args.p_target === B ? 'Late' : 'Newer', id: args.p_target } }))) } }, timers: { setTimer: () => 1, clearTimer: () => {} } });
  const p1 = social.inspect({ id: B, name: 'Late', slot: 0 }), p2 = social.inspect({ id: A, name: 'Newer', slot: 0 });
  held[1](); await p2; held[0](); await p1;
  if (!social.inspected || social.inspected.name !== 'Newer') fail('IH-4 an older answer replaced the newer hero: ' + JSON.stringify(social.inspected).slice(0, 120));
  /* a hidden hero answers `no_character` by id and `unavailable` by name (1652): the window says one line for both, never that the hero is gone */
  const { refusalWords } = await import(pathToFileURL(join(src, 'shell/intent-words.js')).href);
  const [byId, byName] = ['no_character', 'unavailable'].map((code) => refusalWords(code, 'inspect'));
  if (byId !== 'Player unavailable' || byName !== byId) fail('IH-5 a hidden hero reads "' + byId + '" by id and "' + byName + '" by name');
  return out;
}

/* [name, rule, 'db' | file, from, to] */
const MUTANTS = [
  ['the whole town look is passed on', 'IH-1', 'db', "'look', jsonb_build_object('outfit',", "'look', v_look || jsonb_build_object('outfit',"],
  ['a piece names where it was found', 'IH-1', 'db', "'il', p.item_level)", "'il', p.item_level, 'ground', p.hunt_id)"],
  ['an unworn or sold piece joins the worn one', 'IH-1', 'db', 'and p.worn_slot = e.slot\n                             and p.worn_equip_slot = e.equip_slot and p.base = e.item_id and p.escrow is null', 'and p.base = e.item_id'],
  ['a piece shows on a slot that holds another item', 'IH-2', 'db', ' and p.base = e.item_id', ''],
  ['the pieces switch is not read', 'IH-2', 'db', 'on v_pieces and', 'on'],
  ['Temper shows on every slot', 'IH-2', 'db', 'case when v_temper ? e.equip_slot then', 'case when true then'],
  ['a block is not read', 'IH-3', 'db', 'public.hr_social_blocked(v_uid, v_t) or ', ''],
  ['no rate limit', 'IH-3', 'db', "'inspect', 30,", "'inspect', 30000,"],
  ['an empty slot opens the hero last on screen', 'IH-3', 'db', 'v_slot := p_slot;', 'v_slot := coalesce((select ps.slot from public.player_state ps where ps.user_id = v_t and ps.slot = p_slot), v_slot);'],
  ['a name opens the current hero', 'IH-3', 'db', 'if v_slot is null or not exists', 'v_slot := 0; if v_slot is null or not exists'],
  ['junk Traits reach the card', 'IH-4', 'social/inspect.js', 'isObj(x) && idOf(x.id) &&', 'isObj(x) &&'],
  ['a hidden hero reads as deleted', 'IH-5', 'data/refusal-words.js', "inspect: Object.freeze({ no_character: 'Player unavailable' })", "inspect: Object.freeze({ no_character: 'That hero is gone' })"],
  ['an older answer wins', 'IH-4', 'social/social-session.js', 'if (this.inspected !== asked) return r;', ''],
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const [name, rule, where, from, to] of MUTANTS) {
      let got;
      try {
        if (where === 'db') {
          /* the migration's own §4 and pins would stop a plant before the rule reads it: they stay off, the rule must see it */
          const sql = readFileSync(join(ROOT, 'supabase/migrations', MIG), 'utf8').replace(/\r\n/g, '\n');
          if (sql.split(from).length !== 2) throw new Error('HARNESS: the plant\'s text is there ' + (sql.split(from).length - 1) + ' times');
          const chk = sql.slice(sql.indexOf('do $chk$'));
          got = await dbRules(new Map([[MIG, [[chk, ''], [from, to]]]]));
        } else {
          const tmp = mkdtempSync(join(tmpdir(), 'hr-inspect-'));
          cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
          writeFileSync(join(tmp, 'package.json'), '{"type":"module"}');
          const f = join(tmp, 'src', where), js = readFileSync(f, 'utf8');
          if (js.split(from).length !== 2) throw new Error('HARNESS: the plant\'s text is there ' + (js.split(from).length - 1) + ' times');
          writeFileSync(f, js.replace(from, () => to));
          got = await clientRules(join(tmp, 'src'));
          rmSync(tmp, { recursive: true, force: true });
        }
      } catch (e) { got = ['HARNESS ' + String(e && e.message).slice(0, 300)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.find((p) => p.startsWith(rule));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + name + ': ' + (hit || got[0] || 'every rule held').slice(0, 150));
    }
    console.log('inspect-hero --mutate: ' + (escaped ? escaped + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const bad = [...await clientRules(join(ROOT, 'src')), ...await dbRules()];
  await closeReplays();
  for (const b of bad) console.log('FAIL  ' + b);
  console.log(bad.length ? 'inspect-hero: ' + bad.length + ' FAILED' : 'inspect-hero: green (only the listed fields, the hero as it stands, who may look, junk dropped)');
  process.exitCode = bad.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
