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
//   AD-FIGHT    a duel, a four-party fight, a deathmatch and a fight for the flags answer whole, the browser reads them, and the browser's own replay is the server's fight
//   AD-SAVED    the party that fought is the account's own party on the next look, meets another account by an opaque id, and that account fights it;
//               only the newest ten fights are kept
//   AD-NOTHING  a fight moves no row of the database but the arena's two tables and the rate counter: no gold, item, XP, Health or stamina
//   AD-OLD      a party saved with a weapon the game no longer has (the sword alone) is met by nobody: a duel with it answers no_opponent, the rest a house party
//   AD-PRIVATE  an account is told no user id, slot or account of the parties it meets, in the list, the fight and the kept fights
//   AD-REFUSE   off: feature_off, and the section is null; a slot with no hero; its own party's id; a party that is gone; the seventh press in a minute
//   AD-RANK     a ranked duel (3201): the caller names nobody and no rating; the first meets a house party, another account near it is met by the next
//               with both ratings moved once, never the same one again, ten a day, and no reader is told an account; the log follows every rating
//   AD-MET      the one a ranked fight met reads it too (3300): from its own side, with its own rating, no account of the challenger; it outlives ten more fights of
//               the challenger's, is never copied, and goes unsaid once the challenger is hidden; the browser's film has that party for the viewer's
//   AD-TITLE    a won ranked fight at a title's rating gives it once to the four that fought (3693), a loss gives none, and the page reads each with its rating
//   AD-ONCE     one press is one fight: the same key again is answered with that fight, and a ranked one is rated once, also when both were matched at once
//   AD-HIDDEN   a hidden hero and a blocked name are 'Name hidden', a hidden account's party is offered to nobody, and neither it nor a Game Master
//               moves another account's rating
//   AD-WORKER   a fight's engine time goes on the worker's meter, and a worker with no room answers busy before anything is read
//   AD-ONLY     open to one account, the server answers every other one feature_off at each door (the fight in every mode, both reads, the write), sends it
//               no section, and offers its party to nobody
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
import { ARENA_HOUSE, ARENA_TITLES } from '../src/data/arena.js';
import { bootReplay } from './schema-replay.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q, makeExec, ROOT } = H;
const imp = (root, p) => import(pathToFileURL(join(root, p)).href);
const A = '00000000-0000-4000-8000-0000007a3200', B = '00000000-0000-4000-8000-0000007a3201';
const C = '00000000-0000-4000-8000-0000007a3202';   // plays no fight
const NAMES = { [A]: ['Arn', 'Bet', 'Cyr', 'Dov'], [B]: ['Eld', 'Fay', 'Gus', 'Hew'] };

async function load(root) {
  return { E: await imp(root, 'supabase/functions/hr-accrue/arena.js'), RQ: await imp(root, 'supabase/functions/hr-accrue/request.js'), S: await imp(root, 'src/session/arena.js'), FILM: await imp(root, 'src/hunt-view/arena-film.js'), I: await imp(root, 'src/session/edge-intents.js'), HS: await imp(root, 'supabase/functions/hr-accrue/hunt-settle.js') };
}

const party = (weapons = ['shield', 'spirit_blades', 'ranged', 'restoration']) => ({ after: 'nearest', heroes: weapons.map((weapon, slot) => ({ slot, weapon, target: 'leader', ...(weapon === 'shield' ? { road: 'vanguard' } : {}) })) });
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
  const id = o.key || crypto.randomUUID(), body = L.I.edgeBody(0, 'arena_fight', { arena }, id);
  /* on a worker of its own, and asked again when a slow machine ran out of the fight's time: only AD-WORKER is about a full one */
  const ask = () => L.E.runArenaFight({ exec: makeExec(db), user, slot: 0, intentId: id, arena: L.RQ.readArena(JSON.parse(JSON.stringify(body || { arena }))), seed: o.seed, worker: o.worker || L.HS.workerMeter() });
  let r = await ask();
  for (let i = 0; i < 4 && !o.worker && r.body.error === 'busy'; i++) r = await ask();
  /* five in a row, beside three other jobs' tests (52673167539): once more by a clock at a tenth of the speed */
  if (!o.worker && r.body.error === 'busy') { const real = performance.now; performance.now = () => real.call(performance) / 10; try { r = await ask(); } finally { performance.now = real; } }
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
  await b.db.query("insert into auth.users (id) values ($1) on conflict (id) do nothing", [C]);
  await b.db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'arena-db') on conflict (user_id) do nothing", [C]);
  return { db: b.db, L: await load(root) };
}

export async function arms({ db, L }) {
  const bad = [], duel = { mode: 'duel', party: party(), foe: 'weighhouse' };
  const say = (r) => JSON.stringify(r.body).slice(0, 160);
  /* AD-REFUSE: off */
  let r = await press(db, L, A, duel);
  if (r.body.error !== 'feature_off') bad.push('AD-REFUSE switched off, a fight answered ' + say(r));
  if (!(await one(db, "select count(*)::int from public.hr_rate_counters where user_id = $1 and bucket = 'arena_fight'", [A]))) bad.push('AD-REFUSE switched off, a press is not counted');
  if (await one(db, 'select public.hr_arena_view($1::uuid, 0)', [A]) !== null) bad.push('AD-REFUSE switched off, the section is sent');
  /* AD-ONLY: open to A alone, as when its owner tries it on live before anyone else */
  await openTo(db, [A]);
  await fresh(db);
  const doors = {}, as = async (u, sql) => { await db.query('begin'); await db.query("select set_config('request.jwt.claim.sub', $1, true)", [u]); const v = await one(db, sql); await db.query('commit'); return v && v.error; };
  for (const [mode, foe] of [['duel', 'weighhouse'], ['ranked', null], ['deathmatch', 'weighhouse'], ['flag', 'weighhouse'], ['last_party', null]]) doors[mode] = (await press(db, L, B, { mode, party: party(), foe })).body.error;
  doors.read = await as(B, 'select public.hr_arena()'); doors.board = await as(B, 'select public.hr_arena_ranked()');
  doors.look = (await one(db, 'select public.hr_arena_read($1::uuid, 0, $$last_party$$, null, $2::text::jsonb, 3)', [B, JSON.stringify(party().heroes)])).error;   // the engine's own first read: a refusal later would already have told names
  doors.put = (await one(db, 'select public.hr_arena_put($1::uuid, $2::text::jsonb, $3::text::jsonb)', [B, JSON.stringify(party()), JSON.stringify({ mode: 'duel' })])).error;
  if (Object.values(doors).some((x) => x !== 'feature_off')) bad.push('AD-ONLY another account got ' + JSON.stringify(doors));
  if (await one(db, 'select public.hr_arena_view($1::uuid, 0)', [B]) !== null || await one(db, 'select public.hr_arena_view($1::uuid, 0)', [A]) === null) bad.push('AD-ONLY the section is sent to the wrong account');
  if (await as(A, 'select public.hr_arena()') || await one(db, 'select ((select count(*) from public.arena_parties) + (select count(*) from public.arena_fights) + (select count(*) from public.arena_ranks))::int') !== 0) bad.push('AD-ONLY the one account is refused, or another left something behind');
  await openTo(db, [A, B]);
  /* AD-FIGHT, AD-NOTHING */
  const before = await shot(db);
  r = await press(db, L, A, duel);
  if (r.status !== 200 || !r.match) return [...bad, 'AD-FIGHT a duel answered ' + r.status + ' ' + say(r)];
  const film = (m) => L.FILM.filmOf(m, { clock: () => 0 });
  if (!L.FILM.sameFight(r.match, film(r.match).fight)) bad.push('AD-FIGHT the browser’s duel ended otherwise than the server’s');
  if (r.match.parties[0].people.map((p) => p.name).join() !== NAMES[A].join() || r.match.parties[1].house !== 'weighhouse' || r.match.parties[0].heroes[0].road !== 'vanguard') bad.push('AD-FIGHT the duel is between ' + JSON.stringify(r.match.parties.map((p) => p.people.map((x) => x.name))));
  const all = await press(db, L, A, { mode: 'last_party', party: party(['shield', 'javelin', 'destruction', 'restoration']), foe: null });
  if (!all.match || all.match.parties.length !== 4) bad.push('AD-FIGHT four parties answered ' + say(all));
  else if (!L.FILM.sameFight(all.match, film(all.match).fight)) bad.push('AD-FIGHT the browser’s four-party fight ended otherwise than the server’s');
  const four = party(['shield', 'javelin', 'destruction', 'restoration']);
  four.heroes[1].job = 'guard';
  const tdm = await press(db, L, A, { mode: 'deathmatch', party: four, foe: 'tollkeepers' });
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
  const met = await press(db, L, B, { mode: 'duel', party: party(['spirit_blades', 'dual_axe', 'crossbow', 'restoration']), foe: foe.id });
  if (!met.match || met.match.parties[1].people[0].name !== 'Arn' || met.match.parties[1].heroes[1].weapon !== 'javelin') bad.push('AD-SAVED the saved party fought as ' + say(met));
  const told = JSON.stringify([theirs.raw, met.body, (await look(db, L, B)).raw]);
  if (told.includes(A) || /user_id|"uid"|"slot":[^}]*"name"/.test(told) || (met.body.fight && met.body.fight.parties[1].heroes.some((h) => 'slot' in h)) || (met.body.fight && 'id' in met.body.fight.parties[1])) bad.push('AD-PRIVATE an account is told more of a party than its names, looks and weapons');
  /* ...and for the flags, against the saved party with the jobs its account gave it */
  const flags = await press(db, L, B, { mode: 'flag', party: party(), foe: foe.id });
  if (!flags.match || flags.match.parties[1].heroes.map((h) => h.job).join() !== 'run,guard,fight,fight') bad.push('AD-SAVED the saved party went for the flags as ' + say(flags));
  else { const f = film(flags.match); if (!L.FILM.sameFight(flags.match, f.fight) || String(L.FILM.scoreAt(f.fight, f.film.length)) !== String(flags.match.score) || flags.match.tally.reduce((n, x) => n + x.flags, 0) !== flags.match.score[0] + flags.match.score[1]) bad.push('AD-FIGHT the browser’s fight for the flags ended ' + f.fight.score + ', the server’s ' + flags.match.score); }
  for (let i = 0; i < 10; i++) await one(db, 'select public.hr_arena_put($1::uuid, $2::text::jsonb, $3::text::jsonb)', [A, JSON.stringify(party()), JSON.stringify({ mode: 'duel', n: i })]);
  const kept = await q(db, 'select fight from public.arena_fights where user_id = $1 order by at', [A]);
  if (kept.length !== 10 || kept[0].fight.n !== 0) bad.push('AD-SAVED ' + kept.length + ' fights are kept, the oldest ' + JSON.stringify(kept[0].fight).slice(0, 60));
  /* AD-REFUSE */
  const own = await one(db, 'select id from public.arena_parties where user_id = $1', [A]);
  /* AD-OLD: that party as it was saved while a sword alone was a weapon */
  const saved = await one(db, 'select heroes from public.arena_parties where user_id = $1', [A]);
  await db.query(`update public.arena_parties set heroes = jsonb_set(heroes, '{1,weapon}', '"sword"') where user_id = $1`, [A]);
  for (const mode of ['duel', 'last_party', 'ranked']) {
    let o; try { o = await press(db, L, B, { mode, party: party(), foe: mode === 'duel' ? own : null }); } catch (e) { bad.push(`AD-OLD a ${mode} fight that meets a party with a retired weapon threw ${e.message}`); continue; }
    if (mode === 'duel' ? o.status !== 409 || o.body.error !== 'no_opponent' : !o.match || o.match.parties.slice(1).some((x) => !x.house)) bad.push(`AD-OLD a ${mode} fight that meets a party with a retired weapon answered ${say(o)}`);
  }
  await db.query('update public.arena_parties set heroes = $2::jsonb where user_id = $1', [A, JSON.stringify(saved)]);
  await db.query('delete from public.arena_ranks'); await db.query('delete from public.arena_rank_log');
  for (const [want, body] of [['arena_four', { ...duel, party: { after: 'nearest', heroes: [0, 1, 2, 5].map((slot) => ({ slot, weapon: 'spirit_blades', target: 'leader' })) } }], ['no_opponent', { ...duel, foe: own }], ['no_opponent', { ...duel, foe: B }], ['bad_arena', { ...duel, foe: null }]]) {
    r = await press(db, L, A, body);
    if (r.body.error !== want) bad.push('AD-REFUSE ' + want + ' answered ' + say(r));
  }
  await fresh(db);
  for (let i = 0; i < 7; i++) r = await press(db, L, A, { ...duel, foe: own }, { keepRate: true });
  if (r.status !== 429 || r.body.error !== 'rate_limited') bad.push('AD-REFUSE the seventh press in a minute answered ' + say(r));
  /* AD-RANK */
  const go = (u, o) => press(db, L, u, { mode: 'ranked', party: party(), foe: null, ...o }), rate = (u) => one(db, 'select rating from public.arena_ranks where user_id = $1', [u]);
  const first = await go(A, { foe: 'tollkeepers', ranked: { house: 'tollkeepers', rating: 1300 } });
  if (!first.match || !first.match.ranked || first.match.ranked.was !== 1000 || first.match.parties[1].house === 'tollkeepers' || ![...ARENA_HOUSE].sort((x, y) => Math.abs(x.rating - 1000) - Math.abs(y.rating - 1000)).slice(0, 2).some((h) => h.id === first.match.parties[1].house)) bad.push('AD-RANK the first ranked fight answered ' + say(first));
  else if (first.match.ranked.now !== await rate(A) || !L.FILM.sameFight(first.match, film(first.match).fight)) bad.push('AD-RANK the fight says ' + JSON.stringify(first.match.ranked) + ', the server holds ' + await rate(A));
  const was = await rate(A), second = await go(B, { foe: 'tollkeepers' }), log = await q(db, 'select * from public.arena_rank_log order by id');
  if (!second.match || second.match.parties[1].people[0].name !== 'Arn' || second.match.parties[1].heroes[0].road !== 'vanguard' || log.length !== 2 || log[1].foe_id !== A || log[1].foe_was !== was || log[1].foe_now !== await rate(A) || log[1].now_at !== await rate(B)) bad.push('AD-RANK the near account was not met: ' + say(second) + JSON.stringify(log[1] || null));
  else if (Math.sign(log[1].now_at - log[1].was) !== { won: 1, lost: -1, drawn: Math.sign(log[1].now_at - log[1].was) }[log[1].result] || Math.abs(log[1].foe_now - was) > 8) bad.push('AD-RANK the ratings moved the wrong way: ' + JSON.stringify(log[1]));
  const guard = await one(db, 'select guard from public.arena_ranks where user_id = $1', [A]);
  if (log[1] && (log[1].foe_guard !== was || Math.abs(guard - was) <= Math.abs(log[1].foe_now - was) || JSON.stringify(log[1].foe_heroes || '').indexOf('weapon') < 0)) bad.push('AD-RANK the party that was met is rated ' + guard + ' from ' + was + ', and the log holds ' + JSON.stringify(log[1]).slice(0, 200));
  /* AD-MET */
  const defended = async () => { const l = await look(db, L, A); return { raw: l.raw, all: l.fights || [], mine: (l.fights || []).filter((m) => m.side === 1) }; };
  let d = await defended();
  const hit = d.mine[0], played = hit && film(hit);
  if (d.mine.length !== 1 || hit.seed !== second.match.seed || hit.parties[1].people[0].name !== 'Arn' || hit.ranked.was !== was || hit.ranked.now !== await rate(A) || d.all[0] !== hit) bad.push('AD-MET the one that was met reads ' + JSON.stringify((d.raw || {}).met).slice(0, 200));
  else if (!L.FILM.sameFight(hit, played.fight) || played.film.character.read('party').foes.some(([u]) => played.fight.heroes.find((h) => h.id === u).party !== 0)) bad.push('AD-MET the film gives the viewer the challenger’s party');
  if (JSON.stringify(d.raw).includes(B) || 'foe' in ((((d.raw || {}).met || [])[0] || {}).ranked || {})) bad.push('AD-MET the one that was met is told an account, or a rating not its own');
  await openTo(db, [A, B, C]);
  const aside = (await look(db, L, C)).raw;
  if (!aside || aside.ok !== true || aside.met.length || aside.fights.length) bad.push('AD-MET an account in neither party reads ' + JSON.stringify(aside).slice(0, 200));
  await openTo(db, [A, B]);
  if ((await look(db, L, B)).fights.some((m) => m.side === 1) || JSON.stringify(second.body).includes('met')) bad.push('AD-MET the challenger is told it was challenged');
  for (let i = 0; i < 12; i++) await one(db, 'select public.hr_arena_put($1::uuid, $2::text::jsonb, $3::text::jsonb)', [B, JSON.stringify(party()), JSON.stringify({ mode: 'duel', n: i })]);
  d = await defended();
  if (d.mine.length !== 1 || await one(db, 'select count(*)::int from public.arena_fights where user_id = $1', [B]) !== 11) bad.push('AD-MET ten more fights of the challenger’s took it away, or left more than it');
  const back = (await look(db, L, B)).raw.fights;
  if (back.length !== 10 || back[0].n !== 11) bad.push('AD-MET a challenger with eleven kept fights is sent ' + back.length);
  await db.query("insert into public.hr_lb_hidden (user_id, slot, reason, note) values ($1, null, 'banned', 'arena-db')", [B]);
  if ((await defended()).mine.length) bad.push('AD-MET a hidden challenger is told of');
  await db.query('delete from public.hr_lb_hidden where user_id = $1', [B]);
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
  /* AD-TITLE: judged here with the winner said, since a real fight may be lost */
  const won = (n, winner) => one(db, 'select public.hr_arena_put($1::uuid, $2::text::jsonb, $3::text::jsonb)', [B, JSON.stringify(party()), JSON.stringify({ mode: 'ranked', seed: 't' + n, winner, ranked: { house: 'weighhouse', rating: 1300 } })]);
  const titles = () => one(db, "select count(*) || ' ' || count(distinct slot) from public.player_titles where user_id = $1 and title_id like 'arena%'", [B]), had = await rate(B);
  await db.query('update public.arena_ranks set fights = 0, rating = 1190 where user_id = $1', [B]);
  const lost = await won(0, 1), after0 = await titles();
  await db.query('update public.arena_ranks set rating = 1090 where user_id = $1', [B]);
  const got = await won(1, 0), after1 = await titles(), twice1 = await won(2, 0), after2 = await titles();
  if (lost.ranked.title || after0 !== '0 0' || got.ranked.title !== 'the Sand-Scarred' || after1 !== '4 4' || twice1.ranked.title || after2 !== '4 4') bad.push('AD-TITLE a loss, a win at 1,100 and the next one gave ' + JSON.stringify([after0, got.ranked, after1, twice1.ranked, after2]));
  await db.query('update public.arena_ranks set fights = 0, rating = 1290 where user_id = $1', [B]);
  await fresh(db);
  const shown = await L.S.readRanks({ server: { rpc: async () => { await db.query('begin'); await db.query("select set_config('request.jwt.claim.sub', $1, true)", [B]); const v = await one(db, 'select public.hr_arena_ranked()'); await db.query('commit'); return { ok: true, status: 200, body: v }; } } });
  if (JSON.stringify(shown.titles) !== JSON.stringify(ARENA_TITLES.map(({ words, rating }) => ({ words, rating, held: rating === 1100 })))) bad.push('AD-TITLE the page reads ' + JSON.stringify(shown.titles));
  if (L.S.matchOf({ ...got, ...second.body.fight, ranked: got.ranked }).ranked.title !== 'the Sand-Scarred') bad.push('AD-TITLE the results name no title');
  await db.query('update public.arena_ranks set rating = $2 where user_id = $1', [B, had]);
  /* AD-ONCE */
  const rated = () => one(db, 'select sum(fights) || $$ $$ || count(*) || $$ $$ || (select count(*) from public.arena_rank_log) || $$ $$ || sum(rating) from public.arena_ranks'), KEY = crypto.randomUUID();
  await db.exec('update public.arena_ranks set fights = 0; delete from public.arena_rank_log');
  const once = await go(B, { }), kept1 = await press(db, L, B, { mode: 'ranked', party: party(), foe: null }, { key: KEY }), then = await rated(), twice = await press(db, L, B, { mode: 'ranked', party: party(), foe: null }, { key: KEY });
  if (once.status !== 200 || !kept1.match || JSON.stringify(twice.match) !== JSON.stringify(kept1.match) || await rated() !== then) bad.push('AD-ONCE the same press again answered ' + say(twice) + ' and the ladder went from ' + then + ' to ' + await rated());
  const again = await one(db, 'select public.hr_arena_put($1::uuid, $2::text::jsonb, $3::text::jsonb, $4::uuid)', [B, JSON.stringify(party()), JSON.stringify({ mode: 'ranked', seed: 'late', winner: 0, ranked: { house: 'weighhouse', rating: 1000 } }), KEY]);
  if (!again.again || again.again.seed !== kept1.match.seed || await rated() !== then) bad.push('AD-ONCE the same press judged a second time answered ' + JSON.stringify(again).slice(0, 120));
  await db.query('delete from public.arena_rank_log');
  const idA = await one(db, 'select id from public.arena_ranks where user_id = $1', [A]), late = [];
  for (let i = 0; i < 2; i++) late.push(await one(db, 'select public.hr_arena_put($1::uuid, $2::text::jsonb, $3::text::jsonb, $4::uuid)', [B, JSON.stringify(party()), JSON.stringify({ mode: 'ranked', seed: 'l' + i, winner: 0, ranked: { foe: idA } }), crypto.randomUUID()]));
  if (late[0].ok !== true || late[1].error !== 'no_opponent') bad.push('AD-ONCE two presses matched at once were judged ' + JSON.stringify(late).slice(0, 200));
  if ((await L.E.runArenaFight({ exec: makeExec(db), user: A, slot: 0, arena: L.RQ.readArena({ arena: duel }) })).status !== 400) bad.push('AD-ONCE a press with no key was played');
  /* AD-WORKER */
  const meter = L.HS.workerMeter(), at0 = meter.cpuMs, read0 = await one(db, 'select count(*)::int from public.arena_fights');
  await press(db, L, A, duel, { worker: meter });
  if (!(meter.cpuMs > at0 + L.HS.WORKER_RUN_MS)) bad.push('AD-WORKER a fight left the worker’s meter at ' + meter.cpuMs);
  meter.cpuMs = L.HS.WORKER_SAFE_MS; await fresh(db);
  const busy = await press(db, L, A, duel, { worker: meter });
  if (busy.status !== 503 || busy.body.error !== 'busy' || await one(db, 'select count(*)::int from public.hr_rate_counters') !== 0) bad.push('AD-WORKER a full worker answered ' + say(busy));
  /* AD-HIDDEN */
  const hide = (slot, reason) => db.query('insert into public.hr_lb_hidden (user_id, slot, reason, note) values ($1, $2, $3, $$arena-db$$)', [A, slot, reason]);
  const readBoard = async (u) => { await fresh(db); await db.query('begin'); await db.query("select set_config('request.jwt.claim.sub', $1, true)", [u]); const v = await one(db, 'select public.hr_arena_ranked()'); await db.query('commit'); return v; };
  await db.exec('delete from public.arena_rank_log; update public.arena_ranks set fights = 0');
  await hide(0, 'name');
  await db.query("update public.character_names set name = (select stem from public.hr_name_blocklist where match = 'substring' order by stem limit 1) where user_id = $1 and slot = 1", [A]);
  const veiled = (await look(db, L, B)).raw.opponents[0], boardB = await readBoard(B);
  if (!veiled || veiled.people.map((x) => x.name).join() !== 'Name hidden,Name hidden,Cyr,Dov' || !boardB.top.some((x) => x.name === 'Name hidden') || JSON.stringify(boardB).includes('Arn')) bad.push('AD-HIDDEN a hidden hero and a blocked name are shown as ' + JSON.stringify([veiled && veiled.people.map((x) => x.name), boardB.top.map((x) => x.name)]));
  await db.query('delete from public.hr_lb_hidden where user_id = $1', [A]);
  await hide(null, 'banned');
  const partyA = await one(db, 'select id from public.arena_parties where user_id = $1', [A]);
  const pool = (await look(db, L, B)).raw.opponents, any = await press(db, L, B, { mode: 'last_party', party: party(), foe: null }), named = await press(db, L, B, { ...duel, foe: partyA }), hidden = await go(A), sum = await rate(B);
  if (pool.length || !any.match || any.match.parties.slice(1).some((x) => !x.house) || named.body.error !== 'no_opponent') bad.push('AD-HIDDEN a hidden account’s party was offered: ' + JSON.stringify(pool).slice(0, 80) + say(any) + say(named));
  if (!hidden.match || !hidden.match.parties[1].house || await rate(B) !== sum) bad.push('AD-HIDDEN a hidden account met ' + say(hidden));
  await db.query('delete from public.hr_lb_hidden where user_id = $1', [A]);
  /* (a Game Master's account is made before its heroes; here they stand already) */
  await db.exec('alter table public.hr_gm_accounts disable trigger hr_gm_account_guard');
  await db.query('insert into public.hr_gm_accounts (user_id, note) values ($1, $$arena-db$$)', [A]);
  await db.exec('alter table public.hr_gm_accounts enable trigger hr_gm_account_guard');
  const master = await go(A), direct = await one(db, 'select public.hr_arena_put($1::uuid, $2::text::jsonb, $3::text::jsonb)', [A, JSON.stringify(party()), JSON.stringify({ mode: 'ranked', seed: 'gm', winner: 0, ranked: { house: 'weighhouse', rating: 1000 } })]).catch((e) => String(e.message));
  if (master.body.error !== 'gm_walled' || !/gm_walled/.test(JSON.stringify(direct)) || (await press(db, L, A, duel)).status !== 200) bad.push('AD-HIDDEN a Game Master’s ranked fight answered ' + say(master) + JSON.stringify(direct).slice(0, 80));
  /* AD-WIRE */
  const p = party();
  for (const a of [undefined, null, [], 'x', {}, { ...duel, mode: 'constructor' }, { ...duel, mode: 'duels' }, { ...duel, foe: "x'; drop" }, { ...duel, foe: 7 }, { ...duel, party: null }, { ...duel, party: { ...p, heroes: p.heroes.slice(1) } }, { ...duel, party: { ...p, heroes: p.heroes.map((h) => ({ ...h, slot: 0 })) } }]) {
    if (L.RQ.readArena({ arena: a }) !== null) bad.push('AD-WIRE took ' + JSON.stringify(a));
  }
  return bad;
}

const EDGE = 'supabase/functions/hr-accrue/arena.js', RPUT = 'hr_arena_ranked_put(uuid,jsonb,jsonb,jsonb,uuid)', RFOE = 'hr_arena_ranked_foe(uuid)';
export const MUTANTS = [
  { name: 'the challenger’s next ten fights take it from the one that was met', sql: ['hr_arena_put(uuid,jsonb,jsonb,uuid)', '(x.met is null or', '(true or'], want: 'AD-MET' },
  { name: 'everybody reads every challenge', sql: ['hr_arena()', 'x.met = v_uid and', 'x.met is not null and'], want: 'AD-MET' },
  { name: 'a challenger is sent every fight that is kept', sql: ['hr_arena()', 'x.user_id = v_uid order by x.at desc limit c_met', 'x.user_id = v_uid order by x.at desc'], want: 'AD-MET' },
  { name: 'nobody is written down as met', sql: ['hr_arena_put(uuid,jsonb,jsonb,uuid)', 'v_at, p_idem, v_met,', 'v_at, p_idem, null,'], want: 'AD-MET' },
  { name: 'a hidden challenger is told of', sql: ['hr_arena()', "x.met = v_uid and x.mode = 'ranked' and public.hr_arena_shown(x.user_id)", 'x.met = v_uid'], want: 'AD-MET' },
  { name: 'the page drops the fights it was met in', file: 'src/session/arena.js', find: '.concat(list(b.met, 10))', put: '', want: 'AD-MET' },
  { name: 'the film shows the challenger’s party as the viewer’s', file: 'src/hunt-view/arena-film.js', find: 'const side = match.side || 0,', put: 'const side = 0,', want: 'AD-MET' },
  { name: 'a ranked fight takes the opponent the press names', file: EDGE, find: 'foe = ranked ? null : o.arena.foe', put: 'foe = o.arena.foe', want: 'AD-RANK' },
  { name: 'a winner loses rating', sql: [RPUT, 'v_mine.rating + round(c_step * (v_score - v_expect))', 'v_mine.rating + round(c_step * (v_expect - v_score))'], want: 'AD-RANK' },
  { name: 'the one met loses as much as the one who came', sql: [RPUT, 'c_foe_step constant int := 8', 'c_foe_step constant int := 32'], want: 'AD-RANK' },
  { name: 'a day has no end', sql: [RPUT, 'v_mine.fights >= c_day', 'v_mine.fights >= c_day + 90'], sql2: [RFOE, 'a.fights >= c_day', 'a.fights >= c_day + 90'], want: 'AD-RANK' },
  { name: 'the same account is met again at once', sql: [RFOE, 'c_again constant int := 3', 'c_again constant int := 0'], want: 'AD-RANK' },
  { name: 'the score is not sent', file: EDGE, find: '...(f.score ? { score: f.score } : {}), ', put: '', want: 'AD-FIGHT' },
  { name: 'the server keeps another seed than it played', file: EDGE, find: ' : {}), seed, parties, winner:', put: " : {}), seed: seed + '.', parties, winner:", want: 'AD-FIGHT' },
  { name: 'the film plays the parties turned about', file: 'src/hunt-view/arena-film.js', find: 'parties: match.parties, seed: match.seed, keep: true', put: 'parties: match.parties.slice().reverse(), seed: match.seed, keep: true', want: 'AD-FIGHT' },
  { name: 'a saved party goes out as it is stored', file: EDGE, find: 'heroes: f.heroes.map((x) => ({ weapon: x.weapon, target: x.target, ...(x.job ? { job: x.job } : {}), ...(treeOf(x) ? { road: x.road } : {}) })), people: f.people })', put: 'heroes: f.heroes, people: f.people, id: f.id })', want: 'AD-PRIVATE' },
  { name: 'a saved party’s jobs are lost', file: EDGE, find: ', ...(x.job ? { job: x.job } : {}), ...(treeOf(x) ? { road: x.road } : {}) })), people: f.people })', put: ', ...(treeOf(x) ? { road: x.road } : {}) })), people: f.people })', want: 'AD-SAVED' },
  { name: 'an opponent’s id is any words', file: 'supabase/functions/hr-accrue/request.js', find: "(typeof foe !== 'string' || !(UUID_RE.test(foe) || ARENA_HOUSE.some((h) => h.id === foe)))", put: "typeof foe !== 'string'", want: 'AD-WIRE' },
  { name: 'every fight is kept', sql: ['hr_arena_put(uuid,jsonb,jsonb,uuid)', 'o.user_id = x.user_id order by o.at desc limit c_keep', 'o.user_id = x.user_id order by o.at desc limit c_keep + 100'], want: 'AD-SAVED' },
  { name: 'an account may fight its own party', sql: ['hr_arena_read(uuid,integer,text,uuid,jsonb,integer,uuid)', 'a.id = p_foe and a.user_id <> p_user', 'a.id = p_foe'], want: 'AD-REFUSE' },
  { name: 'the rate is not held', sql: ['hr_arena_read(uuid,integer,text,uuid,jsonb,integer,uuid)', 'c_min constant int := 6', 'c_min constant int := 600'], want: 'AD-REFUSE' },
  { name: 'the page leaves out what each hero is to do', file: 'src/session/edge-intents.js', find: ', ...(h.job ? { job: h.job } : {}), ...(h.road', put: ', ...(h.road', want: 'AD-SAVED' },
  { name: 'a key is not looked for', sql: ['hr_arena_read(uuid,integer,text,uuid,jsonb,integer,uuid)', 'if p_idem is not null then', 'if false then'], sql2: ['hr_arena_put(uuid,jsonb,jsonb,uuid)', 'if p_idem is not null then', 'if false then'], want: 'AD-ONCE' },
  { name: 'presses matched at once all count', sql: [RPUT, 'where l.foe_id = v_other.user_id', 'where false'], want: 'AD-ONCE' },
  { name: 'the party that is met keeps its rating', sql: [RPUT, 'guard = greatest(0, v_met - round(c_step', 'guard = greatest(0, v_met - 0 * round(c_step'], want: 'AD-RANK' },
  { name: 'a hidden name is told', sql: ['hr_arena_name(uuid,integer)', "then 'Name hidden' else", 'then n.name else'], want: 'AD-HIDDEN' },
  { name: 'a hidden account is met', sql: ['hr_arena_shown(uuid)', 'select not public.hr_gm_walled(p_user)', 'select true or not public.hr_gm_walled(p_user)'], want: 'AD-HIDDEN' },
  { name: 'a Game Master is rated', sql: [RFOE, 'if public.hr_gm_walled(p_user) then', 'if false then'], want: 'AD-HIDDEN' },
  { name: 'a party with a retired weapon is fought', file: EDGE, find: 'read.foes = read.foes.filter((f) => f.heroes.every((h) => Object.hasOwn(ARENA_KITS, h.weapon)));', put: '', want: 'AD-OLD' },
  { name: 'a fight is not on the meter', file: EDGE, find: '{ mode, parties, seed, cut }), ARENA_MOST_MS, o.worker)', put: '{ mode, parties, seed, cut }), ARENA_MOST_MS, null)', want: 'AD-WORKER' },
  { name: 'a full worker plays on', file: EDGE, find: "if (!workerReady(o.worker)) return no(503, 'busy');", put: '', want: 'AD-WORKER' },
  { name: 'a press while it is off is free', sql: ['hr_arena_read(uuid,integer,text,uuid,jsonb,integer,uuid)', "if p_user is null or p_slot is null or not public.hr_admitted(p_user)", "if p_user is null or p_slot is null or not public.hr_feature_on('arena', p_user) or not public.hr_admitted(p_user)"], want: 'AD-REFUSE' },
  { name: 'a fight is open to everyone', sql: ['hr_arena_read(uuid,integer,text,uuid,jsonb,integer,uuid)', "if not public.hr_feature_on('arena', p_user) then", 'if false then'], want: 'AD-ONLY' },
  { name: 'a fight is kept for everyone', sql: ['hr_arena_put(uuid,jsonb,jsonb,uuid)', "or not public.hr_feature_on('arena', p_user) then", 'then'], want: 'AD-ONLY' },
  { name: 'the board is open to everyone', sql: ['hr_arena_ranked()', "if not public.hr_feature_on('arena', v_uid) then", 'if false then'], want: 'AD-ONLY' },
  { name: 'the arena is read by everyone', sql: ['hr_arena()', "if not public.hr_feature_on('arena', v_uid) then", 'if false then'], want: 'AD-ONLY' },
  { name: 'the section goes to everyone', sql: ['hr_arena_view(uuid,integer)', "when public.hr_feature_on('arena', p_user) then", 'when true then'], want: 'AD-ONLY' },
  { name: 'a title for a lost fight', sql: ['hr_arena_ranked_put(uuid,jsonb,jsonb,jsonb,uuid)', 'where v_score = 1 and t.rating', 'where t.rating'], want: 'AD-TITLE' },
  { name: 'every title at once', sql: ['hr_arena_ranked_put(uuid,jsonb,jsonb,jsonb,uuid)', ' and t.rating <= v_now', ''], want: 'AD-TITLE' },
  { name: 'the server drops the tree', file: EDGE, find: 'weapon: h.weapon, road: h.road,', put: 'weapon: h.weapon,', want: 'AD-FIGHT' },
  { name: 'a saved party forgets its tree', file: EDGE, find: '...(treeOf(x) ? { road: x.road } : {})', put: '', want: 'AD-RANK' },
  { name: 'a fight pays gold', sql: ['hr_arena_put(uuid,jsonb,jsonb,uuid)', "  insert into public.arena_parties", "  update public.account_wallet set gold = gold + 1 where user_id = p_user;\n  insert into public.arena_parties"], want: 'AD-NOTHING' },
];

async function mutate() {
  let miss = 0;
  const only = process.argv.find((x) => x.startsWith('--only='));
  for (const mu of MUTANTS.filter((m) => !only || m.want === only.slice(7))) {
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
