#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/clan-map-db.mjs — THE TORN MAP AND THE CLAN'S DOORS ON THE REPLAYED CHAIN WITH THE SHIPPED ENGINE (3900-clan-doors.sql, 3901, 3902-clan-map.sql).
// ci-step: db-replay-4 | The Torn Map - found by a hunt, solved by two members' scraps, dug with real defeats, one chest each, off means nothing
// ci-run: node tests/clan-map-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/clan-map-db.mjs --mutate
//
//   node tests/clan-map-db.mjs            the guard
//   node tests/clan-map-db.mjs --mutate   every planted defect must turn it red
//
// mutant-anchors: supabase/migrations/3900-clan-doors.sql supabase/migrations/3902-clan-map.sql src/data/clan-map.js tools/gen-clan-map.mjs
//
//   CP-DATA   the server's rule and creatures are the data's, number for number
//   CP-OFF    the switch as it ships: no page in the roster, both presses refused (a chest already owed is still paid), the cron writes nothing
//   CP-FAIR   200 maps at several Levels: the scraps leave one creature, no two do, and one alone leaves at least the rule's three
//   CP-KEPT   a member reads its own scraps and who holds the rest; the creature is nowhere in the answer; shared, every member reads them, the page's own reader too
//   CP-DIG    a dig counts the engine's own defeats from the press on, hunted with the browser closed and with it open, and nothing from before
//   CP-CHEST  the right creature pays each member who took part once, to Storage, journalled; a repeat replays, a second key gets nothing; a member who did nothing gets none;
//             a member who left still collects; a disbanded clan's chests stay on record; no second chest inside the hours the rule names, whatever the clan
//   CP-DOORS  a clan card counts who hunted lately, the active clan is first, an account in none is told how many are open, a new member is said in the chat
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { CLAN_MAP } from '../src/data/clan-map.js';
import { catalogueOf } from '../tools/gen-clan-map.mjs';
import { mapOf } from '../src/session/clan-map.js';
import { H, as, bossFour, idem, num } from './_boss-four.mjs';

const { one, q } = H;
const [A, B, C, D] = ['0a', '0b', '0c', '0d'].map((n) => '00000000-0000-4000-8000-0000003902' + n);
const NAMES = { [A]: 'Aldor', [B]: 'Brena', [C]: 'Corin', [D]: 'Dagny' };
const HOUR = 3600000;
const rosterOf = (db, u) => as(db, u, 'select public.hr_clan_roster()');
const share = (db, u) => as(db, u, 'select public.hr_clan_map_share()'), dig = (db, u, m) => as(db, u, 'select public.hr_clan_map_dig($1)', [m]);
const collect = (db, u, key) => as(db, u, 'select public.hr_clan_map_collect(0, $1::uuid)', [key || idem()]);
const tick = (db) => one(db, 'select public.hr_clan_map_tick()');
const scope = (db, to) => db.query('update public.hr_feature_switches set scope = $2 where switch_id = $1', [CLAN_MAP.switch, to]);
const lines = (db, body) => num(db, "select count(*) from public.chat_messages where channel like 'clan:%' and body = $1", [body]);
const mapNow = async (db) => (await q(db, 'select * from public.hr_clan_maps where closed_at is null'))[0];

async function booted(boot) {
  const { db } = await boot();
  await H.pinDice(db);
  const M = await H.loadEdge(H.ROOT);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('update public.hr_tick_config set enabled = true where id');
  return { db, M };
}
async function clanOf(db, name, ...uids) {
  const id = await one(db, "insert into public.clans (name, join_policy, created_by) values ($1, 'open', $2) returning id", [name, uids[0]]);
  for (const [i, u] of uids.entries()) await db.query("insert into public.clan_members (clan_id, user_id, role, joined_at) values ($1, $2, $3, now() - interval '3 days')", [id, u, i ? 'member' : 'leader']);
  return id;
}
/* an ended hunt yesterday: "hunted lately" */
const hunted = (db, u) => db.query(`insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
  values ($1, 0, 'millrace_sewer', now() - interval '1 day', now() - interval '1 day', now() - interval '1 day', now() - interval '1 day', now() - interval '20 hours', 'left')`, [u]);

/* ── CP-DATA, CP-OFF, CP-FAIR, CP-DOORS ── */
async function doorArm(boot) {
  const bad = [], { db, M } = await booted(boot), { hero0 } = bossFour({ room: 'hasks_ford', names: NAMES });
  const r = (await q(db, 'select * from public.hr_clan_map_rule where id'))[0], c = CLAN_MAP;
  const want = { switch_id: c.switch, scraps_min: c.scrapsMin, scraps_max: c.scrapsMax, members: c.members, active_days: c.activeDays, share_hours: c.shareHours, days: c.days, gap_hours: c.gapHours, dig_hours: c.digHours, grounds: c.grounds, alone: c.alone, caches: c.caches, chest_hours: c.chestHours };
  for (const [k, v] of Object.entries(want)) if ((typeof v === 'number' ? Number(r[k]) : r[k]) !== v) bad.push('CP-DATA the rule\'s ' + k + ' is ' + r[k] + ', the data says ' + v);
  const foes = await q(db, 'select monster_id, hunt_id, level, kills, foe_level, health from public.hr_clan_map_foes order by monster_id'), data = catalogueOf().sort((x, y) => (x.id < y.id ? -1 : 1));
  if (JSON.stringify(foes.map((f) => [f.monster_id, f.hunt_id, f.level, f.kills, f.foe_level, Number(f.health)])) !== JSON.stringify(data.map((f) => [f.id, f.hunt, f.level, f.kills, f.foe, f.health]))) bad.push('CP-DATA the creatures are not the data\'s');

  for (const [u, level] of [[A, 40], [B, 40], [C, 14], [D, 14]]) await hero0(db, M, u, { level, inv: { cooked_shrimp: 50 }, gold: 1000 });
  const clan = await clanOf(db, 'Quillhall', A, B);
  await clanOf(db, 'Asleep', D);
  for (const u of [A, B]) await hunted(db, u);
  /* as shipped */
  const shipped = await one(db, 'select scope from public.hr_feature_switches where switch_id = $1', [c.switch]);
  if (shipped !== 'off') bad.push('CP-OFF the switch ships ' + shipped);
  await db.query("insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at) values ($1, 0, 'hasks_ford', now(), now(), now(), now())", [A]);
  await tick(db);
  if ('map' in await rosterOf(db, A) || await num(db, 'select count(*) from public.hr_clan_maps')) bad.push('CP-OFF a map stands with the switch off');
  for (const [n, f] of Object.entries({ share, dig: (d, u) => dig(d, u, foes[0].monster_id), collect })) { const v = await f(db, A); if (v.error !== (n === 'collect' ? 'nothing_to_claim' : 'clan_map_closed')) bad.push('CP-OFF ' + n + ' answered ' + JSON.stringify(v.error || v.ok)); }

  /* doors */
  const lone = await rosterOf(db, C), list = (await as(db, C, 'select public.hr_clan_browser(null, 50)')).clans;
  if (lone.open_clans !== 1) bad.push('CP-DOORS an account in no clan reads ' + lone.open_clans + ' open clans with members playing, wanted 1');
  if (list[0].name !== 'Quillhall' || list[0].active !== 2 || list.find((x) => x.name === 'Asleep').active !== 0) bad.push('CP-DOORS the browser reads ' + JSON.stringify(list.map((x) => [x.name, x.active])));
  const said = await lines(db, 'joined the clan.'), j = await as(db, C, 'select public.clan_join($1::uuid)', [clan]);
  if (!j || j.ok === false || await lines(db, 'joined the clan.') !== said + 1) bad.push('CP-DOORS a join said ' + (await lines(db, 'joined the clan.') - said) + ' lines: ' + JSON.stringify(j).slice(0, 120));
  if ('open_clans' in await rosterOf(db, C)) bad.push('CP-DOORS a member is told of open clans');

  /* the puzzle */
  await scope(db, 'everyone');
  for (const lv of [12, 22, 31, 40, 55]) {
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = any ($1::uuid[])', [[A, B], lv]);
    for (let i = 0; i < 40; i++) {
      await db.query('delete from public.hr_clan_maps');
      const id = await one(db, 'select public.hr_clan_map_make($1::uuid, $2::uuid)', [clan, A]);
      if (!id) { bad.push('CP-FAIR no map at Level ' + lv); break; }
      const m = await mapNow(db), rows = await q(db, `select s.n, array_agg(x.monster_id) as who from public.hr_clan_map_scraps s join public.hr_clan_map_says() x on x.fact = s.fact and x.value = s.value and x.monster_id = any ($2::text[]) where s.map_id = $1 group by s.n`, [id, m.foes]);
      const all = m.foes.filter((f) => rows.every((s) => s.who.includes(f))), pair = rows.some((a) => rows.some((b) => a.n < b.n && a.who.filter((f) => b.who.includes(f)).length < 2)), lone1 = Math.min(...rows.map((s) => s.who.length));
      if (rows.length !== c.scrapsMin || all.length !== 1 || all[0] !== m.monster_id || pair || lone1 < c.alone) { bad.push('CP-FAIR a map at Level ' + lv + ': ' + JSON.stringify({ scraps: rows.length, left: all, pair, lone1 })); break; }
    }
  }
  return bad;
}

/* ── CP-KEPT, CP-DIG, CP-CHEST: two accounts' fours and a third who does nothing, on the real engine ── */
async function huntArm(boot) {
  const bad = [], { db, M } = await booted(boot);
  const pool = await one(db, 'select public.hr_clan_map_pool(40)'), rooms = await q(db, 'select hunt_id, array_agg(monster_id order by monster_id) as foes from public.hr_clan_map_foes where monster_id = any ($1::text[]) group by 1 order by min(level), 1', [pool]);
  const ROOM = rooms[0].hunt_id, { hero0, four, backdate, hunt } = bossFour({ room: ROOM, names: NAMES });
  await four(db, M, A); await four(db, M, B);
  await hero0(db, M, C, { level: 40, inv: { cooked_shrimp: 50 }, gold: 1000 });
  const clan = await clanOf(db, 'Quillhall', A, B, C);
  await hunted(db, C); await hunted(db, B);
  await scope(db, 'everyone');
  await tick(db);
  if (await mapNow(db)) bad.push('CP-DIG a map was found with nobody hunting');
  const start = async (u) => { const v = await as(db, u, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [ROOM, idem()]); if (!v || v.ok !== true) throw new Error('harness: no start: ' + JSON.stringify(v).slice(0, 200)); };
  await start(A); await start(B);
  await tick(db); await tick(db);
  let m = await mapNow(db);
  if (!m || await num(db, 'select count(*) from public.hr_clan_maps') !== 1 || await lines(db, 'found a torn map.') !== 1) { bad.push('CP-DIG a hunt found no map, or two'); return bad; }

  /* the finder's own data download */
  const find = (v) => (v && typeof v === 'object' ? v.hr_clan_maps || Object.values(v).map(find).find(Boolean) : null), rows = find(await as(db, m.found_by, 'select public.hr_account_export()')) || [];
  if (rows.length !== 1 || rows[0].found_hunt !== m.found_hunt || rows[0].monster_id) bad.push('CP-KEPT the finder\'s data download reads ' + JSON.stringify(rows).slice(0, 200));

  /* kept until shared */
  const sees = async (u) => { const raw = (await rosterOf(db, u)).map; return { raw, page: mapOf(raw) }; };
  const a0 = await sees(A), held = await q(db, 'select n, user_id from public.hr_clan_map_scraps where map_id = $1 order by n', [m.id]);
  if (!a0.page || !a0.page.map) { bad.push('CP-KEPT the page has no map: ' + JSON.stringify(a0.raw).slice(0, 200)); return bad; }
  if (a0.page.map.scraps.some((s, i) => (s.fact !== null) !== (held[i].user_id === A) || s.me !== (held[i].user_id === A) || !s.name)) bad.push('CP-KEPT a member reads ' + JSON.stringify(a0.page.map.scraps));
  if ('answer' in a0.raw.map || a0.page.map.foes.length !== m.foes.length) bad.push('CP-KEPT the open map gives its creature away');
  for (const u of [A, B]) { const v = await share(db, u); if (!v.ok) bad.push('CP-KEPT a share was refused: ' + v.error); }
  if ((await sees(C)).page.map.scraps.some((s) => (held[s.n - 1].user_id !== C) !== (s.fact !== null) && held[s.n - 1].user_id !== C)) bad.push('CP-KEPT a scrap shared is still kept');

  /* the map's creature is put on the ground hunted, where its commonest creature is the wrong one */
  const base = Date.now() - 3 * HOUR;
  await backdate(db, A, base); await backdate(db, B, base);
  await hunt(db, M, A, 'closed', base, 9);
  const kills = (u, k) => num(db, "select coalesce(max(value), 0) from public.player_progress where user_id = $1 and key = 'ev:kill_monster:' || $2", [u, k]);
  const met = [];
  for (const f of rooms[0].foes) met.push([f, await kills(A, f)]);
  met.sort((x, y) => y[1] - x[1]);
  const [wrong, right] = [met[0][0], met[1][0]];
  if (!met[1][1]) throw new Error('harness: one creature only was met on ' + ROOM + ': ' + JSON.stringify(met));
  await db.query('update public.hr_clan_maps set monster_id = $2 where id = $1', [m.id, right]);
  await db.query('update public.hr_clan_map_foes set kills = 6 where monster_id = any ($1::text[])', [[wrong, right]]);
  for (const [u, f] of [[A, wrong], [B, right]]) { const v = await dig(db, u, f); if (!v.ok) bad.push('CP-DIG a dig was refused: ' + v.error); }
  await tick(db);
  const digOf = (u) => q(db, 'select * from public.hr_clan_map_digs where user_id = $1', [u]).then((x) => x[0]);
  if ((await digOf(A)).done_at) bad.push('CP-DIG defeats from before the press finished a dig');
  const was = await kills(A, wrong);
  await hunt(db, M, A, 'closed', base + 9 * 60000, 12);
  const mine = (await sees(A)).page.map.digs.find((d) => d.me), gone = await kills(A, wrong) - was;
  if (gone < 6 || mine.have !== Math.min(6, gone)) bad.push('CP-DIG ' + gone + ' defeated since the press, the dig reads ' + mine.have);
  await tick(db);
  if ((await digOf(A)).verdict !== 'ground' || await lines(db, 'dug in the wrong place.') !== 1) bad.push('CP-DIG a wrong creature on the right ground reads ' + (await digOf(A)).verdict);
  if ((await dig(db, A, right)).error !== 'clan_map_dig_wait') bad.push('CP-DIG a second dig the same hour');
  await hunt(db, M, B, 'viewed', base, 24);
  await tick(db);
  m = (await q(db, 'select * from public.hr_clan_maps where id = $1', [m.id]))[0];
  if (!m.won || m.won_by !== B || await lines(db, "dug up the clan's treasure.") !== 1) { bad.push('CP-DIG the right creature hunted with the page open ended the map as ' + JSON.stringify({ won: m.won, by: m.won_by, had: await kills(B, right) })); return bad; }

  /* the chest */
  const stored = async (u, item) => num(db, 'select coalesce(max(qty), 0) from public.account_bank where user_id = $1 and item_id = $2', [u, item]);
  if ((await collect(db, C)).error !== 'nothing_to_claim') bad.push('CP-CHEST a member who shared nothing and dug nothing collects');
  await db.query('delete from public.clan_members where user_id = $1', [A]);
  const left = await sees(A);
  if (!left.page || !left.page.owed || left.page.map) bad.push('CP-CHEST a member who left reads ' + JSON.stringify(left.raw));
  for (const u of [A, B]) {
    const owed = (await sees(u)).page.owed, key = idem(), n0 = owed && await stored(u, owed.item), v = await collect(db, u, key), again = await collect(db, u, key), more = await collect(db, u);
    if (!owed || owed.qty !== CLAN_MAP.caches || !v.ok || !v.paid || v.paid.qty !== CLAN_MAP.caches || !v.state) { bad.push('CP-CHEST ' + NAMES[u] + ' collected ' + JSON.stringify({ owed, e: v.error, paid: v.paid })); continue; }
    if (again.replayed !== true || more.error !== 'nothing_to_claim' || await stored(u, owed.item) !== n0 + CLAN_MAP.caches) bad.push('CP-CHEST ' + NAMES[u] + ' was paid ' + (await stored(u, owed.item) - n0));
    if (await num(db, "select count(*) from public.player_ledger where user_id = $1 and intent = 'clan_map_collect'", [u]) !== 1) bad.push('CP-CHEST the journal has not one row for ' + NAMES[u]);
  }
  /* the clan disbanded: who was paid, and when, outlives it (security read, 2026-12-31) */
  await db.query('delete from public.clan_members where clan_id = $1', [clan]);
  await db.query('delete from public.clans where id = $1', [clan]);
  if (await num(db, 'select count(*) from public.hr_clan_map_chests where user_id = any ($1::uuid[])', [[A, B]]) !== 2) bad.push('CP-CHEST the clan disbanded took its chests\' record with it');
  /* a second clan the same day */
  const second = await clanOf(db, 'Otherhall', A, D).catch(() => null) || await one(db, "select id from public.clans where name = 'Otherhall'");
  const id = await one(db, `insert into public.hr_clan_maps (clan_id, monster_id, foes, found_hunt, ends) values ($1, $2, $3::text[], $4, now() + interval '1 day') returning id`, [second, right, pool, ROOM]);
  await db.query("insert into public.hr_clan_map_scraps (map_id, n, fact, value, user_id, name, shared_at, by_holder) values ($1, 1, 'ability', 'yes', $2, 'x', now(), true)", [id, A]);
  await db.query('select public.hr_clan_map_close($1::uuid, $2::uuid)', [id, A]);
  if (await num(db, 'select count(*) from public.hr_clan_map_chests where user_id = $1', [A]) !== 1) bad.push('CP-CHEST a second clan the same day is a second chest');
  return bad;
}

const ARMS = { door: doorArm, hunt: huntArm };
const F = (n, a) => 'public.hr_clan_map_' + n + '(' + a + ')';
const MUTANTS = [
  { name: 'the switch is not asked by a press', arm: 'door', fn: F('begin', ''), find: 'if not public.hr_feature_on(', repl: 'if false and not public.hr_feature_on(', want: /CP-OFF/ },
  { name: 'two scraps can solve it', arm: 'door', fn: F('make', 'uuid,uuid'), find: '< 2);', repl: '< 0);', want: /CP-FAIR/ },
  { name: 'the scraps leave more than one creature', arm: 'door', fn: F('make', 'uuid,uuid'), find: 'where not v_sets->k ? f)) = 1', repl: 'where not v_sets->k ? f)) >= 1', want: /CP-FAIR/ },
  { name: 'a join is not said', arm: 'door', fn: 'public.hr_clan_joined_trg()', find: 'perform public.hr_clan_notice(', repl: 'perform length(', cut: true, want: /CP-DOORS a join/ },
  { name: 'a held scrap is read by all', arm: 'hunt', fn: F('view', 'uuid,uuid'), find: 'when s.shared_at is not null or s.user_id', repl: 'when true or s.user_id', want: /CP-KEPT a member reads/ },
  { name: 'the open map names its creature', arm: 'hunt', fn: F('view', 'uuid,uuid'), find: 'case when m.closed_at is not null then m.monster_id end', repl: 'm.monster_id', want: /CP-KEPT the open map/ },
  { name: 'defeats from before the press count', arm: 'hunt', fn: F('have', 'uuid,text,jsonb'), find: '- coalesce((p_base', repl: '- 0 * coalesce((p_base', want: /CP-DIG defeats from before/ },
  { name: 'the data download names the creature', arm: 'hunt', sql: "update public.hr_account_data_map set redact = '{}' where tbl = 'hr_clan_maps' and col = 'found_by'", want: /CP-KEPT the finder/ },
  { name: 'a disbanded clan forgets its chests', arm: 'hunt', sql: 'alter table public.hr_clan_maps drop constraint hr_clan_maps_clan_id_fkey, add constraint hr_clan_maps_clan_id_fkey foreign key (clan_id) references public.clans (id) on delete cascade', want: /CP-CHEST the clan disbanded/ },
  { name: 'who did nothing is paid', arm: 'hunt', fn: F('close', 'uuid,uuid'), find: 'and s.by_holder and', repl: 'and', want: /CP-CHEST a member who shared nothing/ },
  { name: 'a second clan is a second chest', arm: 'hunt', fn: F('close', 'uuid,uuid'), find: 'and not exists (select 1 from public.hr_clan_map_chests h where', repl: 'and not exists (select 1 from public.hr_clan_map_chests h where false and', want: /CP-CHEST a second clan/ },
  { name: 'a chest is paid on every press', arm: 'hunt', fn: F('collect', 'integer,uuid'), find: 'set paid_at = now()', repl: 'set paid_at = null', want: /CP-CHEST/ },
];

async function main() {
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  if (process.argv.includes('--mutate')) {
    if (process.env.HR_MUTANT_CONTROL) {
      const bad = await ARMS.door(() => bootReplay());
      console.log('clan-map-db --mutate: control ran the clean tree: ' + (bad.length ? bad.join('; ') : 'green'));
      process.exit(0);
    }
    let escaped = 0;
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9), list = MUTANTS.filter((m) => (!pick || m.name.includes(pick)) && (!only || m.arm === only));
    for (const m of list) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.sql) { await b.db.exec(m.sql); return b; }
        const def = String(await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, ''), at = [m.find, m.alt].find((f) => f && def.includes(f));
        if (!at) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 70)));
        await b.db.exec(m.cut ? def.replace(/perform public\.hr_clan_notice\([^;]*;/, 'null;') : def.replace(at, () => m.repl));
        return b;
      };
      let got = [];
      try { got = await ARMS[m.arm](boot); } catch (e) { if (/HARNESS/.test(String(e.message))) throw e; got = ['CP-THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + String(got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? `clan-map-db --mutate: ${escaped} ESCAPED` : `clan-map-db --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = [];
  for (const arm of Object.keys(ARMS)) if (!only || arm === only) { bad.push(...await ARMS[arm](() => bootReplay())); await closeReplays(); }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? 'clan-map-db: ' + bad.length + ' FAILED' : 'clan-map-db: green (the data, the switch off, a fair puzzle, scraps kept until shared, real defeats dig, one chest a member once, the clan doors)');
  process.exit(bad.length ? 1 : 0);
}
if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
