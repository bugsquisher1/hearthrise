#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/talent-roads.mjs — THE TALENTS ON THE SERVER (supabase/migrations/1946-talent-roads.sql), on the replayed chain, against the rules the
// engine and the browser read (src/core/roads.js, src/data/roads.js).
//
//   node tests/talent-roads.mjs              the guard
//   node tests/talent-roads.mjs --selftest [words]   every planted defect (whose name holds the words) must turn it red
//
// ci-step: db-replay | The Talents on the server - its points, builds and auto-spend are the game's own, and every press costs and refuses what the approved table says (1810)
// ci-run: node tests/talent-roads.mjs
// ci-run: node tools/mutant-gate.mjs node tests/talent-roads.mjs --selftest
//
// mutant-anchors: none — --selftest plants each defect as a function body restated inside a rolled-back transaction on the replay.
//
//   TR-POINTS   Levels 1 to 1,000: the Road Points, Hearth Points and picks that keep both Talents are src/core/roads.js's
//   TR-WALK     auto-spend, Level by Level from 1 to 330, on all 24 Roads, from nothing and from three starts a player made by hand: the server
//               places what the engine plays at every Level (a Level credited in a hunt would else play one build and write another)
//   TR-JUDGE    2,400 builds, fair and unfair, at eight Levels: the server takes exactly the ones the rules call legal, and reads no build the
//               rows do not know
//   TR-PRESS    a hero played through its presses: every refusal by name with nothing written, every price of the approved table (new points, a
//               switched pick, a build used before, the first three new ones, a reset under 40, the first after, the next two of a day), the purse
//               moved by exactly the price, a retry never paid twice, the 32 saved builds, another account's hero out of reach
//   TR-EXPERT   Armor Expertise (3195-armor-expertise.sql): the ids the server takes are the engine's, a choice stands for every reader, and a
//               learned point or a reset leaves it alone
//   TR-HEALTH   a hero's maximum Health in town (hr_vitals_of, 2260-town-health-talents.sql) is the one the engine gives it alone in a hunt: every
//               Road to its Vow, both picks, every rank of Health to 400, auto-spend on a weapon type it never learned, a weapon with no Roads
//   TR-READS    town Health reads the weapon in hand once, and walks no Road for a hero whose Talents are placed (2570-weapon-read-once.sql)
//   TR-REFUND   the old map's points came back: a hero that had spent some holds none, keeps auto-spend where it had it, and its journal says so
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { ROAD_RULES, ROADS, EXPERTISE, HEARTH, FAVORED, roadsOf } from '../src/data/roads.js';
import { pointsAt, bothAt, cleanBuild, buildOn, buildProblems, autoSpend, spentRoad, spentHearth } from '../src/core/roads.js';
import { partyRoads, roadGrants, talentHp } from '../src/core/hunt/road-rows.js';
import * as VIT from '../src/core/vitals.js';

const FILE = '1946-talent-roads.sql';
const WEAPONS = [...new Set(ROADS.map((r) => r.weapon))];
const one = async (db, sql, args) => { const r = (await db.query(sql, args)).rows[0]; return r ? Object.values(r)[0] : undefined; };
const sorted = (o) => Object.fromEntries(Object.entries(o || {}).sort(([a], [b]) => (a < b ? -1 : 1)));
/* a build as text, whatever order its keys and its list of both-Talents picks stand in */
const same = (b, hearth) => JSON.stringify([sorted(b.steps), sorted(b.picks), [...(b.both || [])].sort(), sorted(b.bonus), sorted(hearth)]);
const row = (b) => ({ steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus });
/* mulberry32: the guard's own dice */
const dice = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

async function points(db) {
  const rows = (await db.query('select l, public.hr_talent_road_points(l) r, public.hr_talent_hearth_points(l) h, public.hr_talent_both_points(l) b from generate_series(1, 1000) l order by l')).rows;
  const off = rows.filter((x) => { const p = pointsAt(x.l); return x.r !== p.road || x.h !== p.hearth || x.b !== bothAt(x.l); });
  return off.length ? [`TR-POINTS ${off.length} Levels differ, the first Level ${off[0].l}: the server gives ${off[0].r} / ${off[0].h} / ${off[0].b}, the rules ${JSON.stringify(pointsAt(off[0].l))} / ${bothAt(off[0].l)}`] : [];
}

/* the starts a player made by hand: other picks than the Road's own, another Road begun, a Hearth of other attributes; a Vow taken */
function starts(r) {
  const [a, b] = roadsOf(r.weapon).filter((x) => x.id !== r.id), away = HEARTH.map((h) => h.id).filter((id) => !r.hearth.includes(id));
  return [
    { from: 1, mine: { follow: r.id }, hearth: {} },
    { from: 24, mine: { follow: r.id, steps: { [r.id]: 4, [a.id]: 3 }, picks: { [r.id + '.c1']: r.c1[1 - r.picks[0]].id } }, hearth: { [away[0]]: 5 } },
    { from: 60, mine: { follow: r.id, steps: { [r.id]: 12, [b.id]: 7 }, picks: { [r.id + '.c1']: r.c1[1].id, [r.id + '.c2']: r.c2[1].id, [b.id + '.c1']: b.c1[1].id } }, hearth: { [away[0]]: 10, [away[1]]: 10 } },
    /* points on two other Roads first, then this one followed: past the seventh step it waits for Level 100 */
    { from: 30, mine: { follow: r.id, steps: { [a.id]: 9 }, picks: { [a.id + '.c1']: a.c1[0].id, [a.id + '.c2']: a.c2[1].id } }, hearth: {} },
  ];
}
async function walks(db) {
  const bad = [];
  await db.exec(`create or replace function pg_temp.walked(w text, mine jsonb, h jsonb, a int, z int) returns jsonb language plpgsql as $f$
    declare r jsonb; o jsonb[] := '{}'; begin
      for l in a..z loop r := public.hr_talent_walk(w, mine, h, l, true); mine := r->'mine'; h := r->'hearth'; o := o || jsonb_build_object('b', mine - 'follow', 'h', h); end loop;
      return to_jsonb(o); end $f$`);
  for (const r of ROADS) for (const [n, s] of starts(r).entries()) {
    const got = await one(db, 'select pg_temp.walked($1, $2::jsonb, $3::jsonb, $4, 330)', [r.weapon, JSON.stringify(s.mine), JSON.stringify(s.hearth), s.from]);
    let b = buildOn({ auto: true, weapons: { [r.weapon]: s.mine }, hearth: s.hearth }, r.weapon);
    for (let l = s.from; l <= 330; l++) {
      b = autoSpend(b, l);
      const g = got[l - s.from];
      if (same(g.b, g.h) === same(b, b.hearth)) continue;
      bad.push(`TR-WALK ${r.id}, start ${n}, Level ${l}: the server holds ${same(g.b, g.h)}, the engine plays ${same(b, b.hearth)}`);
      break;
    }
  }
  /* the Road an account that chose none walks: the one walked furthest, else the first offered */
  for (const w of WEAPONS) for (const steps of [{}, { [roadsOf(w)[2].id]: 2 }, { [roadsOf(w)[1].id]: 3, [roadsOf(w)[2].id]: 3 }]) {
    const sql = await one(db, 'select public.hr_talent_follow($1, $2::jsonb)', [w, JSON.stringify({ steps })]), js = buildOn({ auto: true, weapons: { [w]: { steps } } }, w).follow;
    if (sql !== js) bad.push(`TR-WALK ${w} with ${JSON.stringify(steps)} and no Road chosen: the server follows ${sql}, the engine ${js}`);
  }
  return bad;
}

async function health(db) {
  const bad = [];
  await db.query('begin');
  try {
    await db.query('update public.hr_talent_config set live = true where id');
    await hero(db, H, 60, 0);
    const worn = (await db.query("select count(*) filter (where i.armour_weight = 'heavy')::int n from public.player_equipment e join public.hr_items i on i.item_id = e.item_id where e.user_id = $1", [H])).rows[0].n;
    const base = VIT.maxHpFor(60, worn), hand = await one(db, 'select public.hr_hunt_weapon_of($1, 0)', [H]);
    /* the discipline a build stands on is the test's to choose: the weapon in hand reads as each in turn */
    const holds = (w) => db.query("insert into public.hr_talent_disciplines (role_key, discipline) values ($1, $2) on conflict (role_key) do update set discipline = excluded.discipline", [hand, w]);
    const ask = async (name, all) => {
      const w = all.hand;
      await db.query('delete from public.hero_talents where user_id = $1', [H]);
      await db.query('update public.player_state set talent_auto = $2 where user_id = $1 and slot = 0', [H, all.auto === true]);
      await db.query('insert into public.hero_talents (user_id, slot, weapons, hearth) values ($1, 0, $2::jsonb, $3::jsonb)', [H, JSON.stringify(all.weapons), JSON.stringify(all.hearth)]);
      const s = (await one(db, 'select public.hr_state_of($1, 0)', [H])), r = partyRoads([roadGrants({ roads: buildOn(all, w) }, 60)])[0];
      const want = talentHp(base, r.hp);
      if (s.state.max_hp !== want || s.state.hp !== want || (s.vitals.hp_bp || 0) !== r.hp) bad.push(`TR-HEALTH ${name}: town says ${s.state.hp} / ${s.state.max_hp} (${s.vitals.hp_bp}), the hunt ${want} (${r.hp})`);
      return r.hp;
    };
    let moved = 0;
    for (const r of ROADS) {
      await holds(r.weapon);
      for (const n of [3, 7, 8, 11, 12]) for (const p of [0, 1]) {
        const at = (both) => ({ hand: r.weapon, weapons: { [r.weapon]: { steps: { [r.id]: n }, picks: { ...(n >= 4 ? { [r.id + '.c1']: r.c1[p].id } : {}), ...(n >= 8 ? { [r.id + '.c2']: r.c2[p].id } : {}) }, both, bonus: {} } }, hearth: { health: 4 } });
        if (await ask(`${r.id} at step ${n}, pick ${p}`, at([])) !== 600) moved++;
        if (n === 12) await ask(`${r.id}, both picks`, at([r.id + '.c1', r.id + '.c2']));
      }
      await ask(`auto-spend on ${r.weapon}, never learned`, { hand: r.weapon, auto: true, weapons: {}, hearth: {} });
    }
    /* Thick Oak twice and Thick Skull at steps 8, 11 and 12; Light Harness at 12 with either pick; Strong Back at 7, 8, 11 and 12; Hard Cover at 8, 11 and 12, Open Vein at 12 */
    if (moved !== 19) bad.push(`TR-HEALTH CONTROL: ${moved} Road builds move Health, not 19`);
    for (let n = 1; n <= 400; n++) await ask(`Health at ${n}`, { hand: ROADS[0].weapon, weapons: {}, hearth: { health: n } });
    await holds('fist');
    await ask('a weapon type with no Roads', { hand: 'fist', weapons: {}, hearth: { health: 10 } });
  } finally { await db.query('rollback'); }
  return bad.slice(0, 6);
}

async function judged(db) {
  const rnd = dice(1810), pick = (l) => l[Math.floor(rnd() * l.length)], LEVELS = [1, 7, 19, 20, 60, 100, 200, 420], asks = [];
  for (let i = 0; i < 2400; i++) {
    const w = pick(WEAPONS), mine = roadsOf(w), level = pick(LEVELS), P = pointsAt(level), raw = { steps: {}, picks: {}, both: [], bonus: {} }, hearth = {};
    let left = P.road + (rnd() < 0.15 ? 3 : 0);
    for (const r of [...mine].sort(() => rnd() - 0.5)) {
      const n = Math.min(left, Math.floor(rnd() * 14)); if (n < 1) continue;
      raw.steps[r.id] = Math.min(12, n); left -= raw.steps[r.id];
      if (n >= 4) raw.picks[r.id + '.c1'] = pick(r.c1).id;
      if (n >= 8) raw.picks[r.id + '.c2'] = pick(r.c2).id;
      if (n >= 4 && level >= 300 && rnd() < 0.5) raw.both.push(r.id + '.c1');
      if (n >= 11 && left > 0 && rnd() < 0.5) { raw.bonus[r.id] = left; left = 0; }
    }
    let warm = P.hearth + (rnd() < 0.1 ? 1 : 0);
    for (const h of [...HEARTH].sort(() => rnd() - 0.5)) { const n = Math.min(warm, Math.floor(rnd() * (level > 60 ? 20 : 11))); if (n > 0) { hearth[h.id] = n; warm -= n; } }
    /* one in five is no build the rows know */
    const b = JSON.parse(JSON.stringify(raw)), r = mine[0], twist = rnd() < 0.2 ? Math.floor(rnd() * 9) : -1;
    if (twist === 0) b.steps[r.id] = 13; if (twist === 1) b.steps.nowhere = 1; if (twist === 2) b.steps[r.id] = -1; if (twist === 3) b.extra = 1;
    if (twist === 4) b.picks[r.id + '.c1'] = 'nothing'; if (twist === 5) b.bonus[r.id] = 1.5; if (twist === 6) b.both.push(r.id + '.c9'); if (twist === 7) b.steps = [1];
    if (twist === 8) { b.steps[r.id] = 3; delete b.picks[r.id + '.c1']; delete b.picks[r.id + '.c2']; b.both = b.both.filter((k) => !k.startsWith(r.id + '.')); b.bonus[r.id] = 2; }
    asks.push({ w, level, b, hearth, twist });
  }
  const got = (await db.query(`select e.n, public.hr_talent_build_of(e.v->>'w', e.v->'b') b, public.hr_talent_hearth_of(e.v->'hearth') h, (e.v->>'level')::int l
      from jsonb_array_elements($1::jsonb) with ordinality e(v, n) order by e.n`, [JSON.stringify(asks)])).rows;
  const why = (await db.query(`select e.n, public.hr_talent_problem(e.v->'b', e.v->'h', (e.v->>'l')::int) w from jsonb_array_elements($1::jsonb) with ordinality e(v, n) order by e.n`,
    [JSON.stringify(got.map((g) => ({ b: g.b || { steps: {}, picks: {}, both: [], bonus: {} }, h: g.h || {}, l: g.l })))])).rows;
  const bad = [];
  let legal = 0, refused = 0, unknown = 0;
  for (const [i, a] of asks.entries()) {
    const c = a.twist === 7 ? null : cleanBuild({ ...a.b, weapon: a.w, hearth: a.hearth });
    const known = a.twist < 0 && same(c, c.hearth) === same(a.b, a.hearth);
    if (known !== (got[i].b !== null && got[i].h !== null)) bad.push(`TR-JUDGE build ${i} (${JSON.stringify(a)}): the rows ${known ? 'know' : 'do not know'} it, the server ${got[i].b ? 'took' : 'refused'} it`);
    if (!known) { unknown++; continue; }
    const mine = buildProblems(c, a.level);
    if ((mine.length === 0) !== (why[i].w === null)) bad.push(`TR-JUDGE build ${i} at Level ${a.level} (${same(a.b, a.hearth)}): the rules say ${JSON.stringify(mine)}, the server ${why[i].w}`);
    if (mine.length) refused++; else legal++;
  }
  if (legal < 400 || refused < 200 || unknown < 200) bad.push(`TR-JUDGE CONTROL: ${legal} legal, ${refused} refused and ${unknown} unknown builds are too few to judge by`);
  return bad.slice(0, 5);
}

const H = '000000c1-0000-4000-a000-00001810a003', U = '000000c1-0000-4000-a000-00001810a001', V = '000000c1-0000-4000-a000-00001810a002';
/* a signed-in account with a hero of Level `level`, no Premium, `gold` in its purse */
async function hero(db, uid, level, gold) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'talent-roads') on conflict (user_id) do nothing`, [uid]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  const c = await one(db, 'select public.hr_create_character(0)');
  if (!c || !(c.ok === true || c.created === true)) throw new Error('HARNESS: hr_create_character answered ' + JSON.stringify(c));
  await db.query('update public.player_state set premium_until = null, talent_auto = false, level_xp = public.hr_char_xp_for_level($2) where user_id = $1 and slot = 0', [uid, level]);
  await db.query('insert into public.account_wallet as w (user_id, gold) values ($1, $2) on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1', [uid, gold]);
}
async function presses(db) {
  const bad = [], say = (name, r) => bad.push(`TR-PRESS ${name}: ${JSON.stringify(r && { ...r, envelope: undefined, talents: undefined, builds: undefined }).slice(0, 260)}`);
  await db.query('begin');
  try {
    await db.query('update public.hr_talent_config set live = true where id');
    await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
    await hero(db, V, 60, 0);
    await hero(db, U, 61, 0);
    const purse = () => one(db, 'select gold::float8 from public.account_wallet where user_id = $1', [U]), give = (n) => db.query('update public.account_wallet set gold = $2, version = version + 1 where user_id = $1', [U, n]);
    const image = () => one(db, `select md5(concat_ws('|', (select jsonb_agg(t) from public.hero_talents t where user_id = $1), (select jsonb_agg(b order by b.id) from public.hero_talent_builds b where user_id = $1),
      (select count(*) from public.hero_talent_log where user_id = $1), (select gold from public.account_wallet where user_id = $1), (select count(*) from public.player_ledger where user_id = $1), (select jsonb_agg(r) from public.player_talent_resets r where user_id = $1)))`, [U]);
    const level = (n) => db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = $1 and slot = 0', [U, n]);
    const press = async (sql, args) => { await db.query('delete from public.hr_rate_counters'); return one(db, sql, args); };
    const id = () => crypto.randomUUID();
    const DO = {
      learn: (w, b, h, f, k) => press('select public.hr_talent_learn(0, $1, $2::jsonb, $3::jsonb, $4, $5::uuid)', [w, JSON.stringify(b), JSON.stringify(h || {}), f || null, k || id()]),
      auto: (w, r) => press('select public.hr_talent_auto_set(0, $1, $2, $3::uuid)', [w, r, id()]),
      reset: (p, k) => press('select public.hr_talent_reset(0, $1, $2::uuid)', [p, k || id()]),
      save: (w, b, h, name, at) => press('select public.hr_talent_build_save(0, $1, $2, $3, $4::jsonb, $5::jsonb, $6::uuid)', [at || null, name || null, w || null, b ? JSON.stringify(b) : null, b ? JSON.stringify(h || {}) : null, id()]),
      use: (n, p, k) => press('select public.hr_talent_build_use(0, $1, $2, $3::uuid)', [n, p, k || id()]),
      drop: (n) => press('select public.hr_talent_build_delete(0, $1, $2::uuid)', [n, id()]),
    };
    const hand = (await one(db, 'select public.hr_talents_view($1::uuid, 0)', [U])).hand, [r1, r2, r3] = roadsOf(hand), other = WEAPONS.find((w) => w !== hand), o1 = roadsOf(other)[0];
    const walked = (r, n, ...picks) => ({ steps: { [r.id]: n }, picks: Object.fromEntries([['c1', 4], ['c2', 8]].filter(([, at]) => n >= at).map(([c], i) => [r.id + '.' + c, r[c][picks[i] || 0].id])) });
    const no = async (name, want, ask) => { const was = await image(), r = await ask(); if (!r || r.ok !== false || r.error !== want) say(`${name} should answer ${want}`, r); if (await image() !== was) bad.push(`TR-PRESS ${name}: a refused press wrote something`); };
    const yes = async (name, ask, gold, free) => {
      const was = await purse(), r = await ask();
      if (!r || r.ok !== true || !r.envelope || !r.envelope.talents) { say(name + ' should be taken, with the hero as it left it', r); return r || {}; }
      if (await purse() !== was - gold) bad.push(`TR-PRESS ${name}: the purse moved ${await purse() - was}, not ${-gold}`);
      if (free !== undefined && (r.free || null) !== free) say(`${name} should be free as ${free}`, r);
      if (JSON.stringify(r.envelope.talents) !== JSON.stringify(r.talents)) bad.push(`TR-PRESS ${name}: its envelope shows other Talents than its answer`);
      return r;
    };
    /* LEARN at Level 61: 26 + 1 Road Points a weapon type and 30 Hearth Points, both free */
    const full = { ...walked(r1, 12), hearth: { [r1.hearth[0]]: 10, [r1.hearth[1]]: 10, [r1.hearth[2]]: 10 } };
    await yes('a whole Road, its Vow and the Hearth', () => DO.learn(hand, { steps: full.steps, picks: full.picks }, full.hearth), 0);
    await yes('another weapon type has its own Road Points', () => DO.learn(other, walked(o1, 11), full.hearth), 0);
    await no('a second Road past seven', 'one_road', () => DO.learn(hand, { steps: { ...full.steps, [r2.id]: 8 }, picks: { ...full.picks, ...walked(r2, 8).picks } }, full.hearth));
    await no('a rank above the thirty', 'no_points', () => DO.learn(hand, { steps: full.steps, picks: full.picks }, { ...full.hearth, [HEARTH.find((h) => !r1.hearth.includes(h.id)).id]: 1 }));
    await level(65);
    await no('a seventh attribute rank past thirty', 'hearth_full', () => DO.learn(hand, { steps: full.steps, picks: full.picks }, { ...full.hearth, [HEARTH.find((h) => !r1.hearth.includes(h.id)).id]: 1 }));
    await yes('a Bonus Rank in the Hearth', () => DO.learn(hand, { steps: full.steps, picks: full.picks }, { ...full.hearth, [r1.hearth[0]]: 11 }), 0);
    full.hearth = { ...full.hearth, [r1.hearth[0]]: 11 };
    const twenty = await yes('the Favored Enemy', () => DO.learn(hand, { steps: full.steps, picks: full.picks }, full.hearth, FAVORED[0].id), 0);
    if (twenty.talents && twenty.talents.favored !== FAVORED[0].id) say('the Favored Enemy is kept', twenty.talents);
    const c1 = r1.id + '.c1', switched = { steps: full.steps, picks: { ...full.picks, [c1]: r1.c1.find((t) => t.id !== full.picks[c1]).id } };
    await yes('a pick switched in town', () => DO.learn(hand, switched, full.hearth, FAVORED[0].id), 0);
    await no('fewer steps than learned', 'needs_reset', () => DO.learn(hand, walked(r1, 11), full.hearth, FAVORED[0].id));
    await no('a Favored Enemy nobody knows', 'bad_intent', () => DO.learn(hand, switched, full.hearth, 'dragons'));
    await no('a weapon type nobody knows', 'bad_intent', () => DO.learn('spoon', {}, {}));
    await no('no key', 'bad_idem', () => press('select public.hr_talent_learn(0, $1, $2::jsonb, $3::jsonb, null, null)', [hand, '{}', '{}']));
    await no('a hero that is not there', 'no_character', () => press('select public.hr_talent_learn(4, $1, $2::jsonb, $3::jsonb, null, $4::uuid)', [hand, '{}', '{}', id()]));
    await no('a slot past the last', 'bad_slot', () => press('select public.hr_talent_reset(9, 0, $1::uuid)', [id()]));
    await level(25);
    await no('a Vow under Level 30, on another weapon type', 'vow_level', () => DO.learn(other, walked(o1, 12), full.hearth, FAVORED[0].id));
    /* a death that took Levels leaves what is learned: the pick still switches, no new point comes */
    await yes('a pick switched after a lost Level', () => DO.learn(hand, { steps: full.steps, picks: full.picks }, full.hearth, FAVORED[0].id), 0);
    await level(65);
    /* AUTO-SPEND */
    await no('auto-spend on another Road past the first', 'one_road', () => DO.auto(hand, r2.id));
    await no('auto-spend on a Road of another weapon', 'bad_intent', () => DO.auto(hand, o1.id));
    const on = await yes('auto-spend on', () => DO.auto(hand, r1.id), 0);
    if (on.talents && (on.talents.auto !== true || spentRoad(cleanBuild({ ...on.talents.weapons[hand], weapon: hand })) !== pointsAt(65).road)) say('auto-spend should have placed every Road Point', on.talents);
    const offed = await yes('auto-spend off', () => DO.auto(hand, null), 0);
    if (offed.talents && (offed.talents.auto !== false || same(offed.talents.weapons[hand], offed.talents.hearth) !== same(on.talents.weapons[hand], on.talents.hearth))) say('auto-spend off keeps what it placed', offed.talents);
    /* THE TABLE'S PRICES, in order, at Level 65 */
    const price = await Promise.all([0, 1, 2].map((n) => one(db, 'select public.hr_talent_reset_price(65, $1)::float8', [n])));
    if (!(price[0] > 0 && Math.abs(price[1] - 2 * price[0]) <= 1 && Math.abs(price[2] - 2 * price[1]) <= 1)) bad.push(`TR-PRESS the reset price should double with each paid one of the day: ${price}`);
    /* five finished builds (every point but the one kept for the Vow): the third Road and the second in turn, each with other picks */
    const whole65 = (n) => { const m = n % 2 ? r2 : r3, own = walked(m, 12, n === 2 || n === 3 ? 1 : 0, n === 4 ? 1 : 0), rest = [r1, r2, r3].filter((r) => r !== m).map((r) => walked(r, 7)), left = pointsAt(65).road - 1 - 26;
      return { steps: Object.assign({}, own.steps, ...rest.map((x) => x.steps)), picks: Object.assign({}, own.picks, ...rest.map((x) => x.picks)), ...(left > 0 ? { bonus: { [m.id]: left } } : {}) }; };
    const hearth65 = { [r1.hearth[0]]: pointsAt(65).hearth - 20, [r1.hearth[1]]: 10, [r1.hearth[2]]: 10 };
    for (let n = 0; n < 5; n++) await yes('a planned build kept', () => DO.save(hand, whole65(n), hearth65), 0);
    const again = await yes('the same planned build once more', () => DO.save(hand, whole65(0), hearth65), 0);
    if (again.id !== 1 || (again.builds || []).length !== 5) say('a planned build already saved should not be saved twice', again);
    await no('a planned build with nothing in it', 'build_empty', () => DO.save(hand, { steps: {} }, {}));
    await no('a planned build no Level could learn', 'one_road', () => DO.save(hand, { steps: { [r1.id]: 9, [r2.id]: 9, [r3.id]: 9 }, picks: { ...walked(r1, 9).picks, ...walked(r2, 9).picks, ...walked(r3, 9).picks } }, {}));
    await no('a build that is not there', 'no_build', () => DO.use(9, 0));
    for (let n = 1; n <= 3; n++) await yes(`new build ${n} of three`, () => DO.use(n, 0), 0, 'new');
    await no('the build it wears', 'build_active', () => DO.use(3, 0));
    /* what is learned on a saved build stays with it: build 3 is a third Road with its Vow */
    const more = { ...whole65(2), bonus: { [r3.id]: ((whole65(2).bonus || {})[r3.id] || 0) + 1 } };
    await yes('a point more on the build it wears', () => DO.learn(hand, more, hearth65, FAVORED[0].id), 0);
    await yes('a build used before', () => DO.use(1, 0), 0, 'used');
    const kept = await yes('back to the build that grew', () => DO.use(3, 0), 0, 'used');
    if (kept.talents && (kept.talents.weapons[hand].bonus || {})[r3.id] !== more.bonus[r3.id]) say('a build left behind should keep what was learned on it', kept.talents.weapons[hand]);
    await yes('the fourth new build takes the one free reset', () => DO.use(4, 0), 0, 'first');
    await no('a free price once that is gone', 'quote_changed', () => DO.use(5, 0));
    await no('no gold for it', 'insufficient_gold', () => DO.use(5, price[0]));
    await give(price[0] + price[1] + price[2]);
    const key = id();
    await yes('the fifth new build at the price', () => DO.use(5, price[0], key), price[0], null);
    const once = await purse(); await DO.use(5, price[0], key);
    if (await purse() !== once) bad.push('TR-PRESS a retry of a paid build was charged again');
    await no('a reset at the price just paid', 'quote_changed', () => DO.reset(price[0]));
    const k2 = id(), cleared = await yes('a reset, the second paid of the day', () => DO.reset(price[1], k2), price[1], null);
    if (cleared.talents && (Object.keys(cleared.talents.weapons).length || Object.keys(cleared.talents.hearth).length || cleared.talents.auto || cleared.talents.favored !== FAVORED[0].id)) say('a reset gives every point back and keeps the Favored Enemy', cleared.talents);
    const twice = await purse(); await DO.reset(price[1], k2);
    if (await purse() !== twice) bad.push('TR-PRESS a retry of a paid reset was charged again');
    await no('a reset with nothing learned', 'build_empty', () => DO.reset(price[2]));
    await yes('back to a build used before, free after the reset', () => DO.use(5, 0), 0, 'used');
    const rows = (await db.query("select intent, gold::float8 g from public.player_ledger where user_id = $1 and intent like 'talent\\_reset%' and gold <> 0 order by gold desc", [U])).rows;
    if (JSON.stringify(rows.map((x) => x.g)) !== JSON.stringify([-price[0], -price[1]])) bad.push('TR-PRESS the ledger holds ' + JSON.stringify(rows) + ' for the two paid presses');
    /* names, the cap, a delete */
    await no('a name of nothing but 25 letters', 'bad_name', () => DO.save(null, null, null, 'x'.repeat(25), 5));
    const named = await yes('a name', () => DO.save(null, null, null, 'Long Night', 5), 0);
    if (!(named.builds || []).some((b) => b.id === 5 && b.name === 'Long Night' && b.active)) say('the build worn should carry its name', named.builds);
    const held = (named.builds || []).length;
    for (let n = held; n < ROAD_RULES.savedBuildsMax; n++) await DO.save(hand, walked(r1, 1 + (n % 9)), { [r1.hearth[2]]: 1 + n });
    await no('a build past the last place', 'too_many_builds', () => DO.save(hand, walked(r2, 2), {}));
    await yes('a delete', () => DO.drop(7), 0);
    await no('the same delete again', 'no_build', () => DO.drop(7));
    /* under Level 40: a reset and any new build are free, and use up nothing */
    await level(39);
    const spent = async () => one(db, 'select coalesce(max(resets), 0)::int from public.player_talent_resets where user_id = $1', [U]), before = await spent();
    await yes('a new build under Level 40', () => DO.use(9, 0), 0, 'level');
    await yes('a reset under Level 40', () => DO.reset(0), 0, 'level');
    if (await spent() !== before) bad.push('TR-PRESS a free press under Level 40 used up the free reset after it');
    /* ANOTHER PICK IS ANOTHER SAVED BUILD, and so is another name: nothing saved is written over by another choice, in a save, in a switch to
       another build or in a pick switched in town */
    await db.query('delete from public.hero_talent_builds where user_id = $1 and id > 9', [U]);
    const four = walked(r1, 4), mine = four.picks[c1], theirPick = r1.c1.find((x) => x.id !== mine).id, fourOther = { ...four, picks: { ...four.picks, [c1]: theirPick } }, h4 = { [r1.hearth[1]]: 2 };
    const list = (r) => Object.fromEntries((r.builds || []).filter((b) => b.name).map((b) => [b.name, (b.build.picks || {})[c1]])), activeOf = (r) => (r.talents || {}).active;
    const want = (name, r, w) => { const got = list(r); for (const [k, x] of Object.entries(w)) if (got[k] !== x) say(`${name}: ${k} should hold ${x}`, r.builds); };
    await yes('four steps', () => DO.learn(hand, four, h4, FAVORED[0].id), 0);
    const tank = (await yes('saved as Tank', () => DO.save(hand, null, null, 'Tank'), 0)).id;
    await yes('a reset', () => DO.reset(0), 0, 'level');
    await yes('the same four steps with the other pick', () => DO.learn(hand, fourOther, h4, FAVORED[0].id), 0);
    const healer = await yes('saved as Healer', () => DO.save(hand, null, null, 'Healer'), 0);
    want('the same points with another pick saved', healer, { Tank: mine, Healer: theirPick });
    const back = await yes('the pick switched back in town', () => DO.learn(hand, four, h4, FAVORED[0].id), 0);
    if (activeOf(back) !== tank) say('the hero should wear Tank again, the saved build with that pick', { active: activeOf(back) });
    await yes('a step more on Tank', () => DO.learn(hand, walked(r1, 5), h4, FAVORED[0].id), 0);
    const off5 = await yes('the other pick at five steps', () => DO.learn(hand, { ...walked(r1, 5), picks: { ...walked(r1, 5).picks, [c1]: theirPick } }, h4, FAVORED[0].id), 0);
    if (activeOf(off5) !== healer.id) say('with the other pick the hero should wear Healer, which it grew out of', { active: activeOf(off5) });
    const left5 = await yes('to another build', () => DO.use(1, 0), 0, 'used');
    want('two builds left behind', left5, { Tank: mine, Healer: theirPick });
    for (const name of ['Tank', 'Healer']) { const b = (left5.builds || []).find((x) => x.name === name); if (!b || b.build.steps[r1.id] !== 5) say(`${name} should keep the fifth step learned on it`, b); }
    await yes('Healer deleted', () => DO.drop(healer.id), 0);
    await yes('a reset again', () => DO.reset(0), 0, 'level');
    await yes('six steps with the other pick, never saved', () => DO.learn(hand, { ...walked(r1, 6), picks: { ...walked(r1, 6).picks, [c1]: theirPick } }, h4, FAVORED[0].id), 0);
    const unsaid = await yes('to another build with nothing saved', () => DO.use(1, 0), 0, 'used');
    want('a switch after a reset', unsaid, { Tank: mine });
    if (!(unsaid.builds || []).some((b) => !b.name && b.build.steps[r1.id] === 6 && b.build.picks[c1] === theirPick)) say('what the hero wore should be kept as a build of its own', unsaid.builds);
    await yes('Tank worn, saved with points left', () => DO.use(tank, 0), 0, 'level');
    const twin = await yes('Tank saved under a second name', () => DO.save(hand, null, null, 'Second'), 0);
    want('another name', twin, { Tank: mine, Second: mine });
    /* a copy saved with points left is no build the hero has used: past the free Levels, going back to one after a full build costs what a Reset does */
    await level(65);
    await give(1e9);
    const costs = () => one(db, "select (public.hr_talent_reset_quote($1::uuid, 0)->>'price')::float8", [U]);
    const first = await costs();
    await yes('a paid reset at Level 65', () => DO.reset(first), first);
    await yes('one step learned', () => DO.learn(hand, walked(r1, 1), {}, FAVORED[0].id), 0);
    const one1 = (await yes('one step saved', () => DO.save(hand, null, null, 'One'), 0)).id;
    await yes('one step saved again', () => DO.save(hand, null, null, 'Two'), 0);
    await yes('every point learned', () => DO.learn(hand, whole65(0), hearth65, FAVORED[0].id), 0);
    const whole = (await yes('every point saved', () => DO.save(hand, null, null, 'Whole'), 0)).id;
    if (!(await costs() > 0)) bad.push('TR-PRESS CONTROL: a reset at Level 65 is free here, so nothing below is judged');
    await no('a one-step copy worn for nothing', 'quote_changed', () => DO.use(one1, 0));
    const fee = await costs();
    await yes('the one-step copy paid for', () => DO.use(one1, fee), fee);
    await yes('back to the full build', () => DO.use(whole, 0), 0, 'used');
    await no('the one-step copy again: paid for, never finished', 'quote_changed', () => DO.use(one1, 0));
    /* WAY A (the review, 2026-12-24): a planned one-step build worn once under the free Levels. WAY B: a build that was whole at Level 2, under two names */
    await level(39);
    const plan = (await yes('a one-step plan kept', () => DO.save(hand, walked(r2, 1), {}, 'Plan'), 0)).id;
    await yes('the plan worn under Level 40', () => DO.use(plan, 0), 0, 'level');
    await level(2);
    await yes('a reset at Level 2', () => DO.reset(0), 0, 'level');
    const p2 = pointsAt(2);
    await yes('every point at Level 2', () => DO.learn(hand, walked(r1, p2.road), { [r1.hearth[0]]: p2.hearth }), 0);
    const a2 = (await yes('whole at Level 2', () => DO.save(hand, null, null, 'a'), 0)).id, b2 = (await yes('whole at Level 2 again', () => DO.save(hand, null, null, 'b'), 0)).id;
    /* AN HONEST BUILD FALLS BEHIND: whole at Level 50, some points short at 56 */
    await yes('a reset at Level 2 again', () => DO.reset(0), 0, 'level');
    await level(50);
    await yes('every point at Level 50', () => DO.auto(hand, r1.id), 0);
    await yes('by hand from here', () => DO.auto(hand, null), 0);
    const fifty = (await yes('whole at Level 50', () => DO.save(hand, null, null, 'Fifty'), 0)).id, fiftyB = (await yes('and under a second name', () => DO.save(hand, null, null, 'Fifty B'), 0)).id;
    await level(56);
    const behind = pointsAt(56).road + pointsAt(56).hearth - pointsAt(50).road - pointsAt(50).hearth;
    if (!(behind > 1 && behind <= ROAD_RULES.returnUnspent)) bad.push('TR-PRESS CONTROL: a build of Level 50 is ' + behind + ' points behind at 56, so the free return below judges nothing');
    await yes('to the full build at 56', () => DO.use(whole, 0), 0, 'used');
    await no('way A: the plan again', 'quote_changed', () => DO.use(plan, 0));
    for (const [n, x] of [['a', a2], ['b', b2]]) await no('way B: ' + n + ', whole at Level 2', 'quote_changed', () => DO.use(x, 0));
    await yes('back to a build a few points behind', () => DO.use(fifty, 0), 0, 'used');
    const third = (await yes('kept under a third name, unfinished', () => DO.save(hand, null, null, 'c'), 0)).id;
    await yes('and away, its points unspent', () => DO.use(whole, 0), 0, 'used');
    await no('the unfinished copy', 'quote_changed', () => DO.use(third, 0));
    await no('the same build a second time, still unfinished', 'quote_changed', () => DO.use(fifty, 0));
    /* one build under two names has one free return; each is free while it is whole, with nothing to choose again */
    await no('its copy of Level 50', 'quote_changed', () => DO.use(fiftyB, 0));
    const paid = await costs();
    await yes('the copy at the price', () => DO.use(fiftyB, paid), paid);
    await yes('its new points spent', () => DO.auto(hand, r1.id), 0);
    await yes('by hand again', () => DO.auto(hand, null), 0);
    const seen = (await yes('away from the finished twin', () => DO.use(whole, 0), 0, 'used')).builds || [], row = (n) => seen.find((b) => b.id === n) || {};
    if (!row(fiftyB).used || row(fifty).used || !row(fifty).learned || !(row(fifty).unspent > 0) || row(a2).used) say('the list says which builds are free to go back to', seen.map(({ id, used, learned, unspent }) => ({ id, used, learned, unspent })));
    await yes('back to the twin, finished', () => DO.use(fiftyB, 0), 0, 'used');
    const copy = (await yes('whole at 56 under one more name', () => DO.save(hand, null, null, 'Copy'), 0)).id;
    await yes('away from the copy', () => DO.use(whole, 0), 0, 'used');
    /* the Road auto-spend follows is no Talent: a copy that differs in it alone is still a copy */
    await db.query("update public.hero_talent_builds set build = build || jsonb_build_object('follow', $3::text) where user_id = $1 and id = $2", [U, copy, r2.id]);
    await yes('the copy while it is whole', () => DO.use(copy, 0), 0, 'used');
    await yes('away from the copy again', () => DO.use(whole, 0), 0, 'used');
    await level(58);
    await no('the copy once it is behind', 'quote_changed', () => DO.use(copy, 0));
    await yes('the build it copies, as far behind', () => DO.use(fiftyB, 0), 0, 'used');
    /* another account */
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [V]);
    const theirs = await press('select public.hr_talent_builds(0)', []);
    if (!theirs || theirs.ok !== true || theirs.builds.length) say("another account reads this hero's saved builds", theirs);
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
    await no('nobody signed in', 'not_signed_in', () => DO.reset(0));
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U]);
    await db.query('update public.hr_talent_config set live = false where id');
    for (const [name, ask] of [['learn', () => DO.learn(hand, {}, {})], ['auto-spend', () => DO.auto(hand, r1.id)], ['a reset', () => DO.reset(0)], ['a save', () => DO.save(hand)], ['a saved build', () => DO.use(1, 0)]]) await no(name + ' with the switch off', 'talents_closed', ask);
    await db.query('update public.hr_talent_config set live = true where id');
    let last = null;
    await db.query('delete from public.hr_rate_counters');
    for (let i = 0; i < 40 && !(last && last.error === 'rate_limited'); i++) last = await one(db, 'select public.hr_talent_auto_set(0, $1, null, $2::uuid)', [hand, id()]);
    if (!last || last.error !== 'rate_limited') say('forty presses in a minute should meet the limit', last);
  } finally { await db.query('rollback'); }
  return bad;
}

/* TR-SWITCH: two saved builds of two weapon types, worn there and back, stay two (1998-saved-builds-once.sql); a step learned that the build lacks is still kept */
async function switches(db) {
  const bad = [];
  await db.query('begin');
  try {
    await db.query('update public.hr_talent_config set live = true where id');
    await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
    await hero(db, U, 30, 0);
    const press = async (sql, args) => { await db.query('delete from public.hr_rate_counters'); const x = await one(db, sql, args); if (!x || x.ok !== true) throw new Error('HARNESS: ' + sql.slice(14, 45) + ' answered ' + JSON.stringify(x).slice(0, 200)); return x; };
    const id = () => crypto.randomUUID(), rowsOf = async () => (await db.query('select id, weapon, build, hearth from public.hero_talent_builds where user_id = $1 order by id', [U])).rows;
    const hand = (await one(db, 'select public.hr_talents_view($1::uuid, 0)', [U])).hand, other = WEAPONS.find((x) => x !== hand), a = roadsOf(hand)[0], b = roadsOf(other)[0];
    const at = (x, n) => ({ steps: { [x.id]: n }, picks: n >= 4 ? { [x.id + '.c1']: x.c1[0].id } : {} });
    const learn = (w, x, h) => press('select public.hr_talent_learn(0, $1, $2::jsonb, $3::jsonb, null, $4::uuid)', [w, JSON.stringify(x), JSON.stringify(h), id()]);
    const save = (w, x, h) => press('select public.hr_talent_build_save(0, null, null, $1, $2::jsonb, $3::jsonb, $4::uuid)', [w, x ? JSON.stringify(x) : null, x ? JSON.stringify(h) : null, id()]);
    const use = (n) => press('select public.hr_talent_build_use(0, $1, 0, $2::uuid)', [n, id()]);
    const h1 = { [a.hearth[0]]: 3 }, h2 = { [b.hearth[1]]: 3 };
    await learn(hand, at(a, 5), h1);
    await press('select public.hr_talent_build_save(0, null, null, $1, null, null, $2::uuid)', [hand, id()]);
    await save(other, at(b, 6), h2);
    const [one1, two] = (await rowsOf()).map((x) => x.id);
    for (const n of [two, one1, two, one1]) await use(n);
    const now = await rowsOf();
    if (now.length !== 2) bad.push('TR-SWITCH four switches between two builds left ' + now.length + ' saved builds: ' + JSON.stringify(now.map((x) => [x.weapon, x.build.steps, x.hearth])));
    const [x1, x2] = now;
    if (JSON.stringify(x1 && [x1.build.steps, x1.hearth]) !== JSON.stringify([at(a, 5).steps, h1]) || JSON.stringify(x2 && [x2.build.steps, x2.hearth]) !== JSON.stringify([at(b, 6).steps, h2])) bad.push('TR-SWITCH a build changed on the way: ' + JSON.stringify(now));
    /* on the second build, a step more on the first one's Roads: the first build lacks it, so it is kept */
    await use(two);
    await learn(hand, at(a, 6), h2);
    await press('select public.hr_talent_build_save(0, $1, null, $2, $3::jsonb, $4::jsonb, $5::uuid)', [one1, hand, JSON.stringify(at(a, 5)), JSON.stringify(h1), id()]).catch(() => null);
    const worn = await one(db, 'select active::int from public.hero_talents where user_id = $1 and slot = 0', [U]);
    if (worn !== two) await use(two);
    await use(one1);
    if (!(await rowsOf()).some((x) => x.weapon === hand && x.build.steps[a.id] === 6)) bad.push('TR-SWITCH the sixth step, learned beside the other build, is in no saved build: ' + JSON.stringify((await rowsOf()).map((x) => [x.id, x.weapon, x.build.steps])));
  } finally { await db.query('rollback'); }
  return bad;
}

async function expertise(db) {
  const bad = [], ids = await one(db, 'select expertise from public.hr_talent_config where id', []);
  if (JSON.stringify(ids) !== JSON.stringify(EXPERTISE.map((x) => x.id))) bad.push('TR-EXPERT the server takes ' + JSON.stringify(ids) + ', the engine reads ' + JSON.stringify(EXPERTISE.map((x) => x.id)));
  await db.query('begin');
  try {
    await db.query('update public.hr_talent_config set live = true where id');
    await hero(db, U, 30, 0);
    const press = async (sql, args) => { await db.query('delete from public.hr_rate_counters'); return one(db, sql, args); }, id = () => crypto.randomUUID();
    const held = async () => [(await one(db, 'select public.hr_talents_live_of($1::uuid, 0)', [U])).expertise, (await one(db, 'select public.hr_talents_view($1::uuid, 0)', [U])).expertise].join();
    if (await held() !== ',') bad.push('TR-EXPERT a hero that never chose reads ' + await held());
    for (const x of EXPERTISE) {
      const r = await press('select public.hr_talent_expertise_set(0, $1, $2::uuid)', [x.id, id()]);
      if (!r || r.ok !== true || await held() !== x.id + ',' + x.id) bad.push('TR-EXPERT ' + x.id + ' answered ' + JSON.stringify(r && r.error) + ' and reads ' + await held());
    }
    const last = EXPERTISE[EXPERTISE.length - 1].id, hand = (await one(db, 'select public.hr_talents_view($1::uuid, 0)', [U])).hand;
    const l = await press('select public.hr_talent_learn(0, $1, $2::jsonb, $3::jsonb, null, $4::uuid)', [hand, JSON.stringify({ steps: { [roadsOf(hand)[0].id]: 2 } }), '{}', id()]);
    if (!l || l.ok !== true || await held() !== last + ',' + last) bad.push('TR-EXPERT two points learned (' + JSON.stringify(l && l.error) + ') leave the bonus at ' + await held());
    const z = await press('select public.hr_talent_reset(0, 0, $1::uuid)', [id()]);
    if (!z || z.ok !== true || await held() !== last + ',' + last) bad.push('TR-EXPERT a reset (' + JSON.stringify(z && z.error) + ') leaves the bonus at ' + await held());
  } finally { await db.query('rollback'); }
  return bad;
}

/* TR-READS: hr_talent_hp_bp's own calls, counted by a sequence each of the two functions steps before it answers as it did. Every combat read of
   every hero asks it several times over, so a lookup for each row or a walk with nothing to place is most of a save's database time (2570). */
async function reads(db) {
  const bad = [];
  await db.query('begin');
  try {
    await db.query('update public.hr_talent_config set live = true where id');
    await db.exec('create sequence public.tr_weapon; create sequence public.tr_walk;');
    for (const [fn, seq] of [['hr_hunt_weapon_of', 'tr_weapon'], ['hr_talent_now', 'tr_walk']]) {
      const args = (await db.query('select oid::regprocedure::text sig, prorettype::regtype::text ret from pg_proc where proname = $1 and pronamespace = $2::regnamespace', [fn, 'public'])).rows;
      if (args.length !== 1) throw new Error('HARNESS: ' + fn + ' stands ' + args.length + ' times');
      await db.exec(`alter function ${args[0].sig} rename to ${fn}_as_it_was;
        create function public.${fn}(p_user uuid, p_slot integer) returns ${args[0].ret} language plpgsql stable as $f$ begin perform nextval('public.${seq}'); return public.${fn}_as_it_was(p_user, p_slot); end $f$;`);
    }
    /* the role table read row by row, as the live database reads one so short (an index there would hide a lookup for each row) */
    await db.exec('discard plans; set local enable_indexscan = off; set local enable_bitmapscan = off; set local enable_indexonlyscan = off;');
    /* ...and the hero's own row last in it: the read stops at the first match, so a hero whose weapon stands first would show one lookup either way */
    await hero(db, U, 1, 0);
    await db.query('update public.hr_talent_disciplines set role_key = role_key where role_key = public.hr_hunt_weapon_of_as_it_was($1::uuid, 0)', [U]);
    const count = async (level) => {
      await db.query("select setval('public.tr_weapon', 1, false), setval('public.tr_walk', 1, false)");
      await one(db, 'select public.hr_talent_hp_bp($1::uuid, 0, $2)', [U, level]);
      return (await db.query('select case when a.is_called then a.last_value else 0 end::int weapon, case when b.is_called then b.last_value else 0 end::int walk from public.tr_weapon a, public.tr_walk b')).rows[0];
    };
    for (const level of [1, 12, 30, 45, 80, 200]) {
      await hero(db, U, level, 0);
      await db.query('delete from public.hero_talents where user_id = $1', [U]);
      await db.query('update public.player_state set talent_auto = true where user_id = $1 and slot = 0', [U]);
      if (level === 80 && (await count(level)).walk !== 1) bad.push('TR-READS CONTROL: a hero with every point waiting is not walked');
      const s = await one(db, 'select public.hr_talent_now($1::uuid, 0)', [U]);
      await db.query('insert into public.hero_talents (user_id, slot, weapons, hearth) values ($1, 0, $2::jsonb, $3::jsonb)', [U, JSON.stringify(s.weapons), JSON.stringify(s.hearth)]);
      const n = await count(level);
      if (n.weapon !== 1 || n.walk !== 0) bad.push(`TR-READS Level ${level}: the weapon is looked up ${n.weapon} times and the Roads walked ${n.walk}, for a hero with every Talent placed`);
    }
    /* a Vow left to the player (hr_talent_config.vow_by_hand): its one point stays free, and is not one that waits for a walk */
    const byHand = (await db.query('select r.id, r.weapon from public.hr_talent_roads r cross join public.hr_talent_config c where c.id and r.id = any (c.vow_by_hand) order by r.id limit 1')).rows[0];
    if (!byHand) throw new Error('HARNESS: no Road leaves its Vow to the player');
    await db.query('update public.hr_talent_disciplines set discipline = $2 where role_key = public.hr_hunt_weapon_of_as_it_was($1::uuid, 0)', [U, byHand.weapon]);
    await db.query('update public.hero_talents set weapons = $2::jsonb where user_id = $1', [U, JSON.stringify({ [byHand.weapon]: { steps: { [byHand.id]: 1 } } })]);
    const vow = await one(db, 'select public.hr_talent_now($1::uuid, 0)', [U]);
    await db.query('update public.hero_talents set weapons = $2::jsonb, hearth = $3::jsonb where user_id = $1', [U, JSON.stringify(vow.weapons), JSON.stringify(vow.hearth)]);
    if (vow.weapons[byHand.weapon].steps[byHand.id] !== 11) bad.push(`TR-READS CONTROL: ${byHand.id} stands at ${vow.weapons[byHand.weapon].steps[byHand.id]} steps, not one short of its Vow`);
    const left = await count(200);
    if (left.walk !== 0) bad.push(`TR-READS: the point left for ${byHand.id}'s Vow sends every read of the hero on a walk`);
  } finally { await db.query('rollback'); }
  return bad;
}

/* TR-REFUND: the file applied over heroes of the old map (its own replay, up to the file before it) */
async function refund() {
  const { readFile } = await import('node:fs/promises');
  const { db } = await bootReplay({ upTo: '1945-talent-roads-catalogue.generated.sql' }), bad = [];
  const C = ['000000c1-0000-4000-a000-00001810b001', '000000c1-0000-4000-a000-00001810b002', '000000c1-0000-4000-a000-00001810b003'];
  await db.query('begin');
  for (const [i, u] of C.entries()) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'talent-roads') on conflict (user_id) do nothing`, [u]);
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
    await db.query('select public.hr_create_character(0)');
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level(30), talent_auto = $2 where user_id = $1', [u, ['party', 'route', null][i]]);
    if (i < 2) await db.query(`insert into public.hero_talents (user_id, slot, nodes, spent) values ($1, 0, '{"mend.r1": true, "mend.r2": true}', 2) on conflict (user_id, slot) do update set nodes = excluded.nodes, spent = excluded.spent`, [u]);
  }
  await db.query('commit');
  await db.exec('begin;' + (await readFile(new URL('../supabase/migrations/' + FILE, import.meta.url), 'utf8')) + '\ncommit;');
  const rows = (await db.query(`select ps.user_id u, ps.talent_auto a, (select count(*)::int from public.hero_talents t where t.user_id = ps.user_id) held,
      (select jsonb_agg(jsonb_build_object('n', l.n, 'nodes', l.meta->'nodes')) from public.hero_talent_log l where l.user_id = ps.user_id and l.verb = 'refund') log
      from public.player_state ps where ps.user_id = any ($1::uuid[]) order by 1`, [C])).rows;
  const want = [{ a: true, held: 0, log: 2 }, { a: null, held: 0, log: 2 }, { a: null, held: 0, log: null }];
  for (const [i, w] of want.entries()) {
    const r = rows[i], n = r.log && r.log.length === 1 ? r.log[0].n : null;
    if (r.a !== w.a || r.held !== w.held || (w.log === null ? r.log !== null : i === 0 ? !(n >= 2) : n !== w.log)) bad.push(`TR-REFUND hero ${i + 1} reads ${JSON.stringify(r)}, want ${JSON.stringify(w)}`);
  }
  /* the popup's count: only for a hero that still has to choose, and none for one with nothing to give back */
  await db.query('update public.hr_talent_config set live = true where id');
  const shown = (await db.query("select (public.hr_talents_view(u, 0)->>'refunded')::int n from unnest($1::uuid[]) with ordinality x(u, i) order by i", [C])).rows.map((r) => r.n);
  if (JSON.stringify(shown) !== '[0,2,0]') bad.push('TR-REFUND the points given back read ' + JSON.stringify(shown) + ', want [0,2,0]');
  await db.close();
  return bad;
}

const CHECKS = { 'TR-POINTS': points, 'TR-WALK': walks, 'TR-HEALTH': health, 'TR-READS': reads, 'TR-JUDGE': judged, 'TR-PRESS': presses, 'TR-SWITCH': switches, 'TR-EXPERT': expertise };
const MUTANTS = [
  { name: 'the choice never reaches the hunt', want: 'TR-EXPERT', fn: 'hr_talents_live_of(uuid,integer)', find: "'expertise', ", put: "'expertise_x', " },
  { name: 'a Road Point too few past Level 200', want: 'TR-POINTS', fn: 'hr_talent_road_points(integer)', find: '(v_l - 200) / 50', put: '(v_l - 201) / 50' },
  { name: 'the build it puts on is saved again', want: 'TR-SWITCH', fn: 'hr_talent_build_use(integer,integer,bigint,uuid)', find: 'v_lost := array_remove(v_lost, b.weapon);', put: 'null;' },
  { name: 'a step the build lacks is dropped', want: 'TR-SWITCH', fn: 'hr_talent_build_use(integer,integer,bigint,uuid)', find: "and public.hr_talent_grown(s->'weapons'->b.weapon->'steps', b.build->'steps')", put: 'and true' },
  { name: 'auto-spend never takes its Vow', want: 'TR-WALK', fn: 'hr_talent_walk(text,jsonb,jsonb,integer,boolean)', find: 'when r.id = m.id and not v_hand then c.steps else', put: 'when false then c.steps else' },
  { name: 'auto-spend swears the Vow it leaves to the player', want: 'TR-WALK', fn: 'hr_talent_walk(text,jsonb,jsonb,integer,boolean)', find: 'v_hand := m.id = any (c.vow_by_hand);', put: 'v_hand := false;' },
  { name: 'auto-spend changes a pick by hand', want: 'TR-WALK', fn: 'hr_talent_walk(text,jsonb,jsonb,integer,boolean)', find: 'r.c1[1 + r.picks[1]]', put: 'r.c1[1]' },
  { name: 'the first offered Road is not the first', want: 'TR-WALK', fn: 'hr_talent_follow(text,jsonb)', find: 'r.first_offer desc, r.ord', put: 'r.ord desc' },
  { name: 'town Health leaves the Talents out', want: 'TR-HEALTH', fn: 'hr_vitals_of(uuid,integer)', find: '(10000 + b.bp)', put: '10000' },
  { name: 'a Bonus Rank of Health is worth a whole one', want: 'TR-HEALTH', fn: 'hr_talent_hp_bp(uuid,integer,integer)', find: 'h.bp * 5.0 * (r.n - c.hearth_max) / (r.n - c.hearth_max + 4)', put: 'h.bp * (r.n - c.hearth_max)' },
  { name: 'auto-spend on a new weapon type is not read', want: 'TR-HEALTH', fn: 'hr_talent_hp_bp(uuid,integer,integer)', find: 's := public.hr_talent_now(p_user, p_slot);', put: "s := jsonb_build_object('weapons', '{}'::jsonb, 'hearth', v_h);" },
  { name: 'the weapon is looked up for every row', want: 'TR-READS', fn: 'hr_talent_hp_bp(uuid,integer,integer)', find: '(select public.hr_hunt_weapon_of(p_user, p_slot))', put: 'public.hr_hunt_weapon_of(p_user, p_slot)' },
  { name: 'the point left for the Vow counts as waiting', want: 'TR-READS', fn: 'hr_talent_hp_bp(uuid,integer,integer)', find: 'then v_left := 0;', put: 'then null;' },
  { name: 'a second Road past seven at any Level', want: 'TR-JUDGE', fn: 'hr_talent_problem(jsonb,jsonb,integer,jsonb,jsonb)', find: '(v_far = 2 and p_level < c.second_road_level)', put: 'false' },
  { name: 'the points are never counted', want: 'TR-JUDGE', fn: 'hr_talent_problem(jsonb,jsonb,integer,jsonb,jsonb)', find: 'public.hr_talent_spent(p_build) > public.hr_talent_road_points(p_level)', put: 'false' },
  { name: 'a Bonus Rank before the nine ranks', want: 'TR-JUDGE', fn: 'hr_talent_build_of(text,jsonb)', find: '(v_b > 0 and v_n < c.steps - 1)', put: 'false' },
  { name: 'a key the rows do not know is let through', want: 'TR-JUDGE', fn: 'hr_talent_build_of(text,jsonb)', find: "k not in ('steps', 'picks', 'both', 'bonus')", put: 'false' },
  { name: 'learning may take points back', want: 'TR-PRESS', fn: 'hr_talent_learn(integer,text,jsonb,jsonb,text,uuid)', find: "public.hr_talent_grown(v_was->'steps', v_to->'steps')", put: 'true' },
  { name: 'every new build is free', want: 'TR-PRESS', fn: 'hr_talent_use_quote(uuid,integer,text,boolean)', find: '< (select c.new_builds_free', put: '< 99 + (select c.new_builds_free' },
  { name: 'a build used before costs a reset', want: 'TR-PRESS', fn: 'hr_talent_use_quote(uuid,integer,text,boolean)', find: 'if p_used then', put: 'if false then' },
  { name: 'a paid build is no paid reset of the day', want: 'TR-PRESS', fn: 'hr_talent_build_use(integer,integer,bigint,uuid)', find: "'talent_reset:paid:' || p_price || ':build:' || p_id", put: "'talent_use_paid:' || p_price || ':build:' || p_id" },
  { name: 'a reset under Level 40 uses up the free one', want: 'TR-PRESS', fn: 'hr_talent_charge(uuid,integer,uuid,text,jsonb,text)', find: "if p_q->>'free' is distinct from 'level' then", put: 'if true then' },
  { name: 'a build left behind is lost', want: 'TR-PRESS', fn: 'hr_talent_keep(uuid,integer,jsonb,text,text,integer,boolean)', find: "set build = v_mine, hearth", put: "set build = '{}'::jsonb, hearth" },
  { name: 'a copy with points left counts as used', want: 'TR-PRESS', fn: 'hr_talent_keep(uuid,integer,jsonb,text,text,integer,boolean)', find: "p_s->'hearth', v_full and not", put: "p_s->'hearth', true and not" },
  { name: 'a build is judged finished at the Level it was saved', want: 'TR-PRESS', fn: 'hr_talent_use_free(boolean,boolean,jsonb,jsonb,integer)', find: '<= (select c.return_unspent', put: '<= 1000 + (select c.return_unspent' },
  { name: 'a build worn unfinished keeps its free return', want: 'TR-PRESS', fn: 'hr_talent_build_use(integer,integer,bigint,uuid)', find: "set used = public.hr_talent_unspent(x.build, x.hearth, (s->>'level')::int, true) = 0 and not", put: 'set used = true and not' },
  { name: 'every copy of a build has a free return of its own', want: 'TR-PRESS', fn: 'hr_talent_copied(uuid,integer,integer,text,jsonb,jsonb)', find: 'select exists (', put: 'select false and exists (' },
  { name: 'a copy that follows another Road is a build of its own', want: 'TR-PRESS', fn: 'hr_talent_copied(uuid,integer,integer,text,jsonb,jsonb)', find: "b.build - 'follow' @> p_build - 'follow'", put: 'b.build @> p_build' },
  { name: 'a copy that is whole costs to go back to', want: 'TR-PRESS', fn: 'hr_talent_use_free(boolean,boolean,jsonb,jsonb,integer)', find: 'select (p_learned and', put: 'select (false and' },
  { name: 'another pick writes over a saved build', want: 'TR-PRESS', fn: 'hr_talent_keep(uuid,integer,jsonb,text,text,integer,boolean)', /* the pick is asked both ways round, so the fault is both gone */ find: "v_mine->'picks' @> (b.build->'picks') and v_mine->'both' @> (b.build->'both') and (p_name is null or b.name is null or b.name = p_name)\n     and (b.id = (p_s->>'active')::int\n          or (b.learned and b.build->'picks' @> (v_mine->'picks') and b.build->'both' @> (v_mine->'both')", put: "(p_name is null or b.name is null or b.name = p_name)\n     and (b.id = (p_s->>'active')::int\n          or (b.learned" },
  { name: 'another name writes over a saved build', want: 'TR-PRESS', fn: 'hr_talent_keep(uuid,integer,jsonb,text,text,integer,boolean)', find: '(p_name is null or b.name is null or b.name = p_name)', put: 'true' },
  { name: 'a pick switched in town moves the saved build worn', want: 'TR-PRESS', fn: 'hr_talent_learn(integer,text,jsonb,jsonb,text,uuid)', find: 'if v_other and coalesce(v_worn, p_weapon) = p_weapon then', put: 'if false then' },
  { name: 'the build worn loses its last steps when a pick is switched', want: 'TR-PRESS', fn: 'hr_talent_learn(integer,text,jsonb,jsonb,text,uuid)', find: 'if v_worn = p_weapon then', put: 'if false then' },
  { name: 'the switch off refuses nothing', want: 'TR-PRESS', fn: 'hr_talent_learn(integer,text,jsonb,jsonb,text,uuid)', find: 'if not coalesce(c.live, false) then', put: 'if false then' },
  { name: 'no end to saved builds', want: 'TR-PRESS', fn: 'hr_talent_build_save(integer,integer,text,text,jsonb,jsonb,uuid)', find: 'and b.slot = p_slot) >= v_max then', put: 'and b.slot = p_slot) >= 9999 then' },
];

if (isMain(import.meta.url)) {
  const { db } = await bootReplay({});
  if (process.argv.includes('--selftest')) {
    const words = process.argv[process.argv.indexOf('--selftest') + 1], set = MUTANTS.filter((x) => !words || x.name.includes(words));
    let miss = 0;
    for (const m of set) {
      const was = await one(db, 'select pg_get_functiondef($1::regprocedure)', ['public.' + m.fn]);
      if (was.split(m.find).length !== 2) { console.error(`✗ HARNESS: the anchor of "${m.name}" stands ${was.split(m.find).length - 1} times`); process.exit(2); }
      await db.exec(was.replace(m.find, () => m.put));
      let out; try { out = await CHECKS[m.want](db); } catch (e) { out = [m.want + ' threw: ' + String(e.message).slice(0, 160)]; }
      await db.exec(was);
      const hit = out.some((x) => x.startsWith(m.want));
      if (!hit) miss++;
      console.log((hit ? '✓ caught  ' : '✗ MISSED  ') + m.name + ' → ' + String(out[0] || 'green').slice(0, 170));
    }
    console.log(miss ? `✗ ${miss} mutants missed` : `✓ all ${set.length} mutants caught`);
    process.exit(miss || !set.length ? 1 : 0);
  }
  const bad = [];
  for (const [name, f] of Object.entries(CHECKS)) { const b = await f(db); bad.push(...b); if (!b.length) console.log('✓ ' + name); }
  await db.close();
  const back = await refund(); bad.push(...back); if (!back.length) console.log('✓ TR-REFUND');
  for (const x of bad) console.error('✗ ' + x);
  console.log(bad.length ? `✗ talent-roads: ${bad.length} problem(s)` : '✓ talent-roads: the server gives, places, judges and prices Talents as the game does');
  process.exit(bad.some((x) => x.includes('HARNESS')) ? 2 : bad.length ? 1 : 0);
}
