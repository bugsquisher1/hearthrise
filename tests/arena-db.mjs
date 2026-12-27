#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/arena-db.mjs — A PRACTICE FIGHT IN THE ARENA, ON THE REPLAYED CHAIN WITH THE SHIPPED EDGE (supabase/functions/hr-accrue/arena.js,
// 3200-arena.sql, src/session/arena.js, src/hunt-view/arena-film.js).
//
//   node tests/arena-db.mjs            the guard
//   node tests/arena-db.mjs --mutate   every planted defect must turn it red
//
// mutant-anchors: supabase/functions/hr-accrue/arena.js supabase/functions/hr-accrue/request.js src/hunt-view/arena-film.js supabase/
//
//   AD-FIGHT    a duel, a four-party fight and a deathmatch answer whole, the browser reads them, and the browser's own replay is the server's fight
//   AD-SAVED    the party that fought is the account's own party on the next look, meets another account by an opaque id, and that account fights it;
//               only the newest ten fights are kept
//   AD-NOTHING  a fight moves no row of the database but the arena's two tables and the rate counter: no gold, item, XP, Health or stamina
//   AD-PRIVATE  an account is told no user id, slot or account of the parties it meets, in the list, the fight and the kept fights
//   AD-REFUSE   off: feature_off, and the section is null; a slot with no hero; its own party's id; a party that is gone; the seventh press in a minute
//   AD-RANK     a ranked duel (3201): the caller names nobody and no rating; the first meets a house party, another account near it is met by the next
//               with both ratings moved once, never the same one again, ten a day, and no reader is told an account; the log follows every rating
//   AD-WIRE     the body carries a mode, a party and an opponent; unknown modes, weapons, slots and shapes are no fight
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
// ci-step: db-replay-4 | Arena practice fights - the browser plays the server's fight, and nothing of a hero moves (3200)
// ci-run: node tests/arena-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/arena-db.mjs --mutate
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q, makeExec, ROOT } = H;
const imp = (root, p) => import(pathToFileURL(join(root, p)).href);
const A = '00000000-0000-4000-8000-0000007a3200', B = '00000000-0000-4000-8000-0000007a3201';
const NAMES = { [A]: ['Arn', 'Bet', 'Cyr', 'Dov'], [B]: ['Eld', 'Fay', 'Gus', 'Hew'] };

async function load(root) {
  return { E: await imp(root, 'supabase/functions/hr-accrue/arena.js'), RQ: await imp(root, 'supabase/functions/hr-accrue/request.js'), S: await imp(root, 'src/session/arena.js'), FILM: await imp(root, 'src/hunt-view/arena-film.js') };
}

const party = (weapons = ['shield', 'sword', 'ranged', 'restoration']) => ({ after: 'nearest', heroes: weapons.map((weapon, slot) => ({ slot, weapon, target: 'leader' })) });
const openTo = (db, uids) => db.query("update public.hr_feature_switches set scope = 'accounts', accounts = $1::uuid[] where switch_id = 'arena'", [uids]);
const fresh = (db) => db.query('delete from public.hr_rate_counters');

async function four(db, edge, uid) {
  await db.query('begin');
  await H.character(db, edge, uid, { level: 20, gold: 5000 });
  for (const s of [1, 2, 3]) for (const t of ['player_state', 'player_skills']) {
    await db.query(`insert into public.${t} select (jsonb_populate_record(null::public.${t}, to_jsonb(x) || jsonb_build_object('slot', $2::int))).* from public.${t} x where x.user_id = $1 and x.slot = 0 on conflict do nothing`, [uid, s]);
  }
  await db.query('delete from public.character_names where user_id = $1', [uid]);
  for (const [s, name] of NAMES[uid].entries()) await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3::text, lower($3::text))', [uid, s, name]);
  await db.query('commit');
}

/** The whole path a press takes: the browser's body through the server's reader, the verb, and the browser's reader. */
async function press(db, L, user, arena, o = {}) {
  if (!o.keepRate) await fresh(db);
  const r = await L.E.runArenaFight({ exec: makeExec(db), user, slot: 0, arena: L.RQ.readArena(JSON.parse(JSON.stringify({ arena }))), seed: o.seed });
  return { ...r, match: r.body.ok ? L.S.matchOf(JSON.parse(JSON.stringify(r.body.fight))) : null };
}
async function look(db, L, uid) {
  await fresh(db);
  let raw = null;
  const r = await L.S.readArena({ server: { rpc: async () => {
    await db.query('begin');
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    raw = await one(db, 'select public.hr_arena()');
    await db.query('commit');
    return { ok: true, status: 200, body: raw };
  } } });
  return { ...r, raw };
}
async function shot(db) {
  const skip = ['hr_rate_counters', 'arena_parties', 'arena_fights'];
  const tabs = (await q(db, "select tablename as t from pg_tables where schemaname = 'public' order by 1")).map((r) => r.t).filter((t) => !skip.includes(t)), out = {};
  for (const t of tabs) out[t] = await one(db, `select count(*) || ':' || coalesce(md5(string_agg(md5(x::text), '' order by md5(x::text))), '') from public."${t}" x`);
  return out;
}

async function boot(root = ROOT) {
  const b = await bootReplay({});
  await H.pinDice(b.db);
  const edge = await H.loadEdge(ROOT);
  for (const u of [A, B]) await four(b.db, edge, u);
  return { db: b.db, L: await load(root) };
}

export async function arms({ db, L }) {
  const bad = [], duel = { mode: 'duel', party: party(), foe: 'weighhouse' };
  const say = (r) => JSON.stringify(r.body).slice(0, 160);
  /* AD-REFUSE: off */
  let r = await press(db, L, A, duel);
  if (r.body.error !== 'feature_off') bad.push('AD-REFUSE switched off, a fight answered ' + say(r));
  if (await one(db, 'select public.hr_arena_view($1::uuid, 0)', [A]) !== null) bad.push('AD-REFUSE switched off, the section is sent');
  await openTo(db, [A, B]);
  /* AD-FIGHT, AD-NOTHING */
  const before = await shot(db);
  r = await press(db, L, A, duel);
  if (r.status !== 200 || !r.match) return [...bad, 'AD-FIGHT a duel answered ' + r.status + ' ' + say(r)];
  const film = (m) => L.FILM.filmOf(m, { clock: () => 0 });
  if (!L.FILM.sameFight(r.match, film(r.match).fight)) bad.push('AD-FIGHT the browser’s duel ended otherwise than the server’s');
  if (r.match.parties[0].people.map((p) => p.name).join() !== NAMES[A].join() || r.match.parties[1].house !== 'weighhouse') bad.push('AD-FIGHT the duel is between ' + JSON.stringify(r.match.parties.map((p) => p.people.map((x) => x.name))));
  const all = await press(db, L, A, { mode: 'last_party', party: party(['shield', 'javelin', 'destruction', 'restoration']), foe: null });
  if (!all.match || all.match.parties.length !== 4) bad.push('AD-FIGHT four parties answered ' + say(all));
  else if (!L.FILM.sameFight(all.match, film(all.match).fight)) bad.push('AD-FIGHT the browser’s four-party fight ended otherwise than the server’s');
  const tdm = await press(db, L, A, { mode: 'deathmatch', party: party(['shield', 'javelin', 'destruction', 'restoration']), foe: 'tollkeepers' });
  if (!tdm.match || !tdm.match.score) bad.push('AD-FIGHT a deathmatch answered ' + say(tdm));
  else { const f = film(tdm.match); if (!L.FILM.sameFight(tdm.match, f.fight) || String(L.FILM.scoreAt(f.fight, f.film.length)) !== String(tdm.match.score)) bad.push('AD-FIGHT the browser’s deathmatch ended ' + f.fight.score + ', the server’s ' + tdm.match.score); }
  const after = await shot(db), moved = Object.keys(after).filter((t) => after[t] !== before[t]);
  if (moved.length) bad.push('AD-NOTHING three fights moved ' + moved.join(', '));
  /* AD-SAVED, AD-PRIVATE */
  const mine = await look(db, L, A), theirs = await look(db, L, B);
  if (!mine.ok || !mine.party || mine.party.heroes.map((h) => h.weapon).join() !== 'shield,javelin,destruction,restoration') bad.push('AD-SAVED the party kept is ' + JSON.stringify(mine.party));
  if (!mine.ok || mine.fights.length !== 3 || mine.fights[0].mode !== 'deathmatch' || mine.opponents.length) bad.push('AD-SAVED the account reads ' + JSON.stringify(mine.raw).slice(0, 200));
  const foe = theirs.ok && theirs.opponents[0];
  if (!foe || foe.people.map((p) => p.name).join() !== NAMES[A].join()) return [...bad, 'AD-SAVED another account meets ' + JSON.stringify(theirs.raw).slice(0, 200)];
  const met = await press(db, L, B, { mode: 'duel', party: party(['sword', 'dual_axe', 'crossbow', 'restoration']), foe: foe.id });
  if (!met.match || met.match.parties[1].people[0].name !== 'Arn' || met.match.parties[1].heroes[1].weapon !== 'javelin') bad.push('AD-SAVED the saved party fought as ' + say(met));
  const told = JSON.stringify([theirs.raw, met.body, (await look(db, L, B)).raw]);
  if (told.includes(A) || /user_id|"uid"|"slot":[^}]*"name"/.test(told) || (met.body.fight && met.body.fight.parties[1].heroes.some((h) => 'slot' in h)) || (met.body.fight && 'id' in met.body.fight.parties[1])) bad.push('AD-PRIVATE an account is told more of a party than its names, looks and weapons');
  for (let i = 0; i < 10; i++) await one(db, 'select public.hr_arena_put($1::uuid, $2::text::jsonb, $3::text::jsonb)', [A, JSON.stringify(party()), JSON.stringify({ mode: 'duel', n: i })]);
  const kept = await q(db, 'select fight from public.arena_fights where user_id = $1 order by at', [A]);
  if (kept.length !== 10 || kept[0].fight.n !== 0) bad.push('AD-SAVED ' + kept.length + ' fights are kept, the oldest ' + JSON.stringify(kept[0].fight).slice(0, 60));
  /* AD-REFUSE */
  const own = await one(db, 'select id from public.arena_parties where user_id = $1', [A]);
  for (const [want, body] of [['arena_four', { ...duel, party: { after: 'nearest', heroes: [0, 1, 2, 5].map((slot) => ({ slot, weapon: 'sword', target: 'leader' })) } }], ['no_opponent', { ...duel, foe: own }], ['no_opponent', { ...duel, foe: B }], ['bad_arena', { ...duel, foe: null }]]) {
    r = await press(db, L, A, body);
    if (r.body.error !== want) bad.push('AD-REFUSE ' + want + ' answered ' + say(r));
  }
  await fresh(db);
  for (let i = 0; i < 7; i++) r = await press(db, L, A, { ...duel, foe: own }, { keepRate: true });
  if (r.status !== 429 || r.body.error !== 'rate_limited') bad.push('AD-REFUSE the seventh press in a minute answered ' + say(r));
  /* AD-RANK */
  const go = (u, o) => press(db, L, u, { mode: 'ranked', party: party(), foe: null, ...o }), rate = (u) => one(db, 'select rating from public.arena_ranks where user_id = $1', [u]);
  const first = await go(A, { foe: 'tollkeepers', ranked: { house: 'tollkeepers', rating: 1300 } });
  if (!first.match || !first.match.ranked || first.match.ranked.was !== 1000 || first.match.parties[1].house === 'tollkeepers' || !['weighhouse', 'fletchers', 'ferrymen'].includes(first.match.parties[1].house)) bad.push('AD-RANK the first ranked fight answered ' + say(first));
  else if (first.match.ranked.now !== await rate(A) || !L.FILM.sameFight(first.match, film(first.match).fight)) bad.push('AD-RANK the fight says ' + JSON.stringify(first.match.ranked) + ', the server holds ' + await rate(A));
  const was = await rate(A), second = await go(B, { foe: 'tollkeepers' }), log = await q(db, 'select * from public.arena_rank_log order by id');
  if (!second.match || second.match.parties[1].people[0].name !== 'Arn' || log.length !== 2 || log[1].foe_id !== A || log[1].foe_was !== was || log[1].foe_now !== await rate(A) || log[1].now_at !== await rate(B)) bad.push('AD-RANK the near account was not met: ' + say(second) + JSON.stringify(log[1] || null));
  else if (Math.sign(log[1].now_at - log[1].was) !== { won: 1, lost: -1, drawn: Math.sign(log[1].now_at - log[1].was) }[log[1].result] || Math.abs(log[1].foe_now - was) > 8) bad.push('AD-RANK the ratings moved the wrong way: ' + JSON.stringify(log[1]));
  const third = await go(B);
  if (!third.match || !third.match.parties[1].house) bad.push('AD-RANK the last opponent was met again: ' + say(third));
  await db.query('update public.arena_ranks set fights = 9 where user_id = $1', [B]);
  const tenth = await go(B), over = await go(B);
  if (tenth.status !== 200 || over.body.error !== 'arena_day' || over.status !== 409) bad.push('AD-RANK the eleventh fight of a day answered ' + say(over));
  await fresh(db);
  let board = null;
  const ranks = await L.S.readRanks({ server: { rpc: async () => {
    await db.query('begin'); await db.query("select set_config('request.jwt.claim.sub', $1, true)", [B]);
    board = await one(db, 'select public.hr_arena_ranked()'); await db.query('commit');
    return { ok: true, status: 200, body: board };
  } } });
  if (!ranks.ok || ranks.me.left !== 0 || ranks.me.rating !== await rate(B) || ranks.top.length !== 2 || ranks.top.filter((x) => x.mine).length !== 1 || !(ranks.top[0].rating >= ranks.top[1].rating) || !(ranks.endsAt > Date.now())) bad.push('AD-RANK the board reads ' + JSON.stringify(board).slice(0, 300));
  if (JSON.stringify([board, second.body]).includes(A) || JSON.stringify(second.body).includes('foe_id')) bad.push('AD-PRIVATE the ladder tells an account');
  /* AD-WIRE */
  const p = party();
  for (const a of [undefined, null, [], 'x', {}, { ...duel, mode: 'constructor' }, { ...duel, mode: 'duels' }, { ...duel, foe: "x'; drop" }, { ...duel, foe: 7 }, { ...duel, party: null }, { ...duel, party: { ...p, heroes: p.heroes.slice(1) } }, { ...duel, party: { ...p, heroes: p.heroes.map((h) => ({ ...h, slot: 0 })) } }]) {
    if (L.RQ.readArena({ arena: a }) !== null) bad.push('AD-WIRE took ' + JSON.stringify(a));
  }
  return bad;
}

const EDGE = 'supabase/functions/hr-accrue/arena.js', RPUT = 'hr_arena_ranked_put(uuid,jsonb,jsonb,jsonb)', RFOE = 'hr_arena_ranked_foe(uuid)';
export const MUTANTS = [
  { name: 'a ranked fight takes the opponent the press names', file: EDGE, find: 'foe = ranked ? null : o.arena.foe', put: 'foe = o.arena.foe', want: 'AD-RANK' },
  { name: 'a winner loses rating', sql: [RPUT, 'c_step * (v_score - v_expect)', 'c_step * (v_expect - v_score)'], want: 'AD-RANK' },
  { name: 'the one met loses as much as the one who came', sql: [RPUT, 'c_foe_step constant int := 8', 'c_foe_step constant int := 32'], want: 'AD-RANK' },
  { name: 'a day has no end', sql: [RPUT, 'v_mine.fights >= c_day', 'v_mine.fights >= c_day + 90'], sql2: [RFOE, 'a.fights >= c_day', 'a.fights >= c_day + 90'], want: 'AD-RANK' },
  { name: 'the same account is met again at once', sql: [RFOE, 'c_again constant int := 3', 'c_again constant int := 0'], want: 'AD-RANK' },
  { name: 'the score is not sent', file: EDGE, find: '...(f.score ? { score: f.score } : {}), ', put: '', want: 'AD-FIGHT' },
  { name: 'the server keeps another seed than it played', file: EDGE, find: ' : {}), seed, parties, winner:', put: " : {}), seed: seed + '.', parties, winner:", want: 'AD-FIGHT' },
  { name: 'the film plays the parties turned about', file: 'src/hunt-view/arena-film.js', find: 'parties: match.parties, seed: match.seed, keep: true', put: 'parties: match.parties.slice().reverse(), seed: match.seed, keep: true', want: 'AD-FIGHT' },
  { name: 'a saved party goes out as it is stored', file: EDGE, find: 'heroes: f.heroes.map((x) => ({ weapon: x.weapon, target: x.target })), people: f.people })', put: 'heroes: f.heroes, people: f.people, id: f.id })', want: 'AD-PRIVATE' },
  { name: 'an opponent’s id is any words', file: 'supabase/functions/hr-accrue/request.js', find: "(typeof foe !== 'string' || !(UUID_RE.test(foe) || ARENA_HOUSE.some((h) => h.id === foe)))", put: "typeof foe !== 'string'", want: 'AD-WIRE' },
  { name: 'every fight is kept', sql: ['hr_arena_put(uuid,jsonb,jsonb)', 'offset c_keep', 'offset c_keep + 100'], want: 'AD-SAVED' },
  { name: 'an account may fight its own party', sql: ['hr_arena_read(uuid,integer,text,uuid,jsonb,integer)', 'a.id = p_foe and a.user_id <> p_user', 'a.id = p_foe'], want: 'AD-REFUSE' },
  { name: 'the rate is not held', sql: ['hr_arena_read(uuid,integer,text,uuid,jsonb,integer)', 'c_min constant int := 6', 'c_min constant int := 600'], want: 'AD-REFUSE' },
  { name: 'a fight pays gold', sql: ['hr_arena_put(uuid,jsonb,jsonb)', "  insert into public.arena_parties", "  update public.account_wallet set gold = gold + 1 where user_id = p_user;\n  insert into public.arena_parties"], want: 'AD-NOTHING' },
];

async function mutate() {
  let miss = 0;
  for (const mu of MUTANTS) {
    let root = ROOT, dir = null, out;
    if (mu.file) {
      dir = mkdtempSync(join(tmpdir(), 'arena-db-'));
      for (const d of ['src', 'supabase/functions/hr-accrue', 'package.json']) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
      symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
      const p = join(dir, mu.file), s = readFileSync(p, 'utf8');
      if (s.split(mu.find).length !== 2) { console.error('✗ HARNESS: anchor of "' + mu.name + '"'); process.exit(2); }
      writeFileSync(p, s.replace(mu.find, () => mu.put)); root = dir;
    }
    const w = await boot(root);
    for (const [fn, find, put] of [mu.sql, mu.sql2].filter(Boolean)) {
      const d = await one(w.db, "select pg_get_functiondef(('public.' || $1)::regprocedure)", [fn]);
      if (d.split(find).length !== 2) { console.error('✗ HARNESS: anchor of "' + mu.name + '"'); process.exit(2); }
      await w.db.query(d.replace(find, () => put));
    }
    try { out = await arms(w); } catch (e) { out = [mu.want + ' threw: ' + String(e.message).slice(0, 160)]; }
    await w.db.close(); if (dir) rmSync(dir, { recursive: true, force: true });
    const hit = out.some((x) => x.startsWith(mu.want));
    if (!hit) miss++;
    console.log((hit ? '✓ caught  ' : '✗ MISSED  ') + mu.name + ' → ' + (out[0] || 'green').slice(0, 170));
  }
  return miss;
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) { const n = await mutate(); console.log(n ? `✗ ${n} mutants missed` : '✓ every mutant was caught'); process.exit(n ? 1 : 0); }
  const w = await boot(), bad = await arms(w);
  await w.db.close();
  for (const x of bad) console.error('✗ ' + x);
  if (!bad.length) console.log('✓ the arena: the browser plays the server’s fight, and nothing of a hero moves');
  process.exit(bad.some((x) => x.startsWith('HARNESS')) ? 2 : bad.length ? 1 : 0);
}
