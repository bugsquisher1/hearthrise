#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/talent-test.mjs — TESTING A TALENT BUILD BEFORE SPENDING POINTS (supabase/functions/hr-accrue/talent-test.js, src/core/practice-run.js,
// src/core/hunt/practice.js, 1565-talent-test.sql, 1946-talent-roads.sql), on the replayed chain with the shipped edge.
//
//   node tests/talent-test.mjs            the guard
//   node tests/talent-test.mjs --mutate [k/n]   every planted defect must turn it red (k/n: that share of them)
//   node tests/talent-test.mjs --cost     what one press costs, cold and warm, and twenty presses at once (no verdict on the clock)
//
// mutant-anchors: supabase/functions/hr-accrue/talent-test.js src/core/practice-run.js src/core/hunt/practice.js src/core/hunt/pull-cycle.js src/core/hunt/damage.js src/core/hunt-rewards.js supabase/migrations/1946-talent-roads.sql
//
//   TT-ANSWER   a four's press answers damage, healing, damage taken and mana a minute for both builds, each with a spread; the hero's own build as
//               the draft reads no difference at all; a build that gives up its damage talents reads a clear loss on the Mage
//   TT-SAME     the same draft twice is the same answer to the digit, in town, on a hunt and after the hunt's world moved; other dice land
//               inside the two answers' spreads together (mana: and one cast, since five fights of as many casts carry no spread at all)
//   TT-NOTHING  a press moves no row of the database but the rate counter (every table of public counted and hashed), in town and on a hunt
//   TT-PRACTICE no monster falls and no hero dies or falls back in a practice fight, on every stance, and a ground with no practice rules
//               plays the hunt it always played: the rules answer nothing there
//   TT-REAL     a build's loss in the test is the loss a hunt shows: Axes with no Talents against a crowd's (the Thresher Road), no less than the
//               same two builds hunting Bellstone Cut and within 10 points of it
//   TT-REFUSE   off: feature_off; a draft past the points, off the rows, for another weapon type, unreadable: refused by name; another account's hero is never
//               read; the seventh press in a minute is rate_limited; a machine too slow says so and never guesses
//   TT-WORKER   a test's engine time goes on the worker's meter, a worker with no room answers test_busy before anything is read, and one with little
//               left plays no longer than that
//   TT-WIRE     the body carries a draft and nothing else; shapes past the bounds are refused
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
// ci-step: db-replay-4 | Testing a talent build - the same draft gives the same answer, as a hunt would, and nothing moves (1565)
// ci-run: node tests/talent-test.mjs
// ci-run: node tools/mutant-gate.mjs node tests/talent-test.mjs --mutate
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q, makeExec, ROOT } = H;
const imp = (root, p) => import(pathToFileURL(join(root, p)).href);
const A = '00000000-0000-4000-8000-0000007a1565', B = '00000000-0000-4000-8000-0000007a1566';
const LEVEL = 40;
const GEAR = [
  { weapon: 'steel_sword', shield: 'coppercap_shield', helmet: 'steel_helm', body: 'steel_platebody' },
  { weapon: 'willow_staff', helmet: 'scholar_helmet', body: 'scholar_body' },
  { weapon: 'willow_wand', shield: 'willow_spellbook', helmet: 'scholar_helmet', body: 'scholar_body' },
  { weapon: 'maple_bow', helmet: 'boarhide_helmet', body: 'boarhide_body', ammo: 'bronze_arrows' }];
const DISC = ['shield', 'restoration', 'destruction', 'ranged'];

export async function load(root) {
  return { TT: await imp(root, 'supabase/functions/hr-accrue/talent-test.js'), P: await imp(root, 'src/core/practice-run.js'), HP: await imp(root, 'src/core/hunt/practice.js'),
    DM: await imp(root, 'src/core/hunt/damage.js'), RW: await imp(root, 'src/core/hunt-rewards.js'),
    RQ: await imp(root, 'supabase/functions/hr-accrue/request.js'), T: await imp(root, 'src/core/roads.js'), G: await imp(root, 'src/data/hunt-grounds.js'),
    HG: await imp(root, 'src/core/hunt-ground.js'), M: await imp(root, 'src/data/monsters.js'), AB: await imp(root, 'src/data/abilities.js'), I: await imp(root, 'src/data/items.js'), SIM: await imp(root, 'src/core/combat-sim.js'),
    HS: await imp(root, 'supabase/functions/hr-accrue/hunt-settle.js'), SEED: await imp(root, 'supabase/functions/hr-accrue/hunt-seed.js'), ITT: await imp(root, 'supabase/functions/hr-accrue/intents.js') };
}

/* AN ACCOUNT WITH A FOUR at LEVEL, geared by role, each on auto-spend's build */
async function four(db, edge, L, uid) {
  await db.query('begin');
  await H.character(db, edge, uid, { level: LEVEL, gold: 50000 });
  for (const s of [1, 2, 3]) {
    for (const t of ['player_state', 'player_skills']) {
      await db.query(`insert into public.${t} select (jsonb_populate_record(null::public.${t}, to_jsonb(x) || jsonb_build_object('slot', $2::int))).* from public.${t} x
                       where x.user_id = $1 and x.slot = 0 on conflict do nothing`, [uid, s]);
    }
  }
  await db.query('delete from public.player_equipment where user_id = $1', [uid]);
  for (const [s, set] of GEAR.entries()) {
    for (const [e, item] of Object.entries(set)) await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [uid, s, e, item]);
    const d = builds(L, s);
    await db.query(`insert into public.hero_talents (user_id, slot, weapons, hearth) values ($1, $2, $3::text::jsonb, $4::text::jsonb) on conflict (user_id, slot) do update set weapons = excluded.weapons, hearth = excluded.hearth`,
      [uid, s, JSON.stringify({ [d.weapon]: d.build }), JSON.stringify(d.hearth)]);
  }
  await db.query('commit');
}
/* auto-spend's build of a weapon type at a Level, as the browser sends a draft (request.js readDraft); and the draft with nothing learned */
const roadAt = (L, weapon, level) => { const b = L.T.standingBuild(L.T.buildOn({ auto: true }, weapon), level); return { weapon, build: { steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus }, hearth: b.hearth, favored: null }; };
const builds = (L, s) => roadAt(L, DISC[s], LEVEL);
const bare = (weapon) => ({ weapon, build: { steps: {}, picks: {}, both: [], bonus: {} }, hearth: {}, favored: null });
const BARE = bare('destruction');
const openTo = (db, uids) => db.query("update public.hr_feature_switches set scope = 'accounts', accounts = $1::uuid[] where switch_id = 'talent_test'", [uids]);
const fresh = (db) => db.query('delete from public.hr_rate_counters');
/* a clock that never runs out, so every press plays all its fights whatever the machine */
const still = () => 0;
async function press(db, L, slot, draft, o = {}) {
  if (!o.keepRate) await fresh(db);
  const ex = makeExec(db), exec = o.after ? async (...a) => { const rows = await ex(...a); o.after(); return rows; } : ex;
  const r = await L.TT.runTalentTest({ exec, user: o.user || A, slot, draft, clock: o.clock || still, worker: o.worker || L.HS.workerMeter() });
  return r;
}
async function shot(db) {
  const tabs = (await q(db, "select tablename as t from pg_tables where schemaname = 'public' and tablename <> 'hr_rate_counters' order by 1")).map((r) => r.t);
  const out = {};
  for (const t of tabs) out[t] = await one(db, `select count(*) || ':' || coalesce(md5(string_agg(md5(x::text), '' order by md5(x::text))), '') from public."${t}" x`);
  return out;
}
const moved = (a, b) => Object.keys(b).filter((t) => a[t] !== b[t]);

export async function boot(o) {
  const b = await bootReplay(o);
  await H.pinDice(b.db);
  await b.db.query('update public.hr_hunt_config set enabled = true where id');
  await b.db.query('update public.hr_talent_config set live = true where id');
  const edge = await H.loadEdge(ROOT), L = await load((o && o.root) || ROOT);
  await four(b.db, edge, L, A);
  await openTo(b.db, [A]);
  return { db: b.db, edge, L };
}

const KEYS = ['damage', 'healing', 'taken', 'mana', 'party_damage', 'party_taken'];
const apart = (x, y, step = 0) => Math.abs(x.value - y.value) > x.spread + y.spread + step;

async function arms({ db, L }) {
  const bad = [];
  const mage = builds(L, 2), healer = builds(L, 1);
  /* TT-ANSWER */
  const same = await press(db, L, 2, mage);
  if (same.status !== 200) return ['TT-ANSWER a press answered ' + JSON.stringify(same)];
  const b = same.body;
  if (b.heroes !== 4 || b.fights !== L.P.PRACTICE.pairs || JSON.stringify(Object.keys(b.metrics)) !== JSON.stringify(KEYS)) bad.push('TT-ANSWER the answer is ' + JSON.stringify(b).slice(0, 500));
  if (!(b.metrics.damage.current.value > 0) || !(b.metrics.damage.current.spread > 0) || !(b.metrics.mana.current.value > 0)) bad.push('TT-ANSWER the Mage reads ' + JSON.stringify(b.metrics));
  for (const k of KEYS) if (b.metrics[k].change.value !== 0 || b.metrics[k].change.spread !== 0 || b.metrics[k].clear) bad.push(`TT-ANSWER the hero's own build reads a change in ${k}: ${JSON.stringify(b.metrics[k])}`);
  const none = (await press(db, L, 2, BARE)).body;
  if (!none.ok || !none.metrics.damage.clear || !(none.metrics.damage.change.value < 0)) bad.push('TT-ANSWER a Mage with no talents reads ' + JSON.stringify(none.metrics || none));
  const heals = (await press(db, L, 1, bare('restoration'))).body;
  if (!heals.ok || !(heals.metrics.healing.current.value > 0)) bad.push('TT-ANSWER the healer reads ' + JSON.stringify(heals.metrics || heals));
  /* TT-SAME, TT-NOTHING: in town */
  const town = await shot(db);
  const again = (await press(db, L, 2, BARE)).body;
  if (JSON.stringify(again) !== JSON.stringify(none)) bad.push('TT-SAME the same draft answered differently in town');
  let m = moved(town, await shot(db));
  if (m.length) bad.push('TT-NOTHING in town a press moved ' + m.join(', '));
  /* other dice: every number inside the two spreads together */
  const [row] = await makeExec(db)(L.TT.TEST_READ_SQL, [A, 2, JSON.stringify(BARE)]);
  const where = L.HG.huntGroundOf(row.r.hunt), ground = L.P.practiceGround(where.ground, row.r.risk, L.M.MONSTERS);
  const testOn = (from) => L.P.practiceTest({ lineup: (w) => L.TT.practiceLineup(row.r, 2, w ? BARE : mage), key: A + ':2', ground, grid: where.grid, items: L.I.ITEMS, monsters: L.M.MONSTERS,
    seedOf: (i) => L.SEED.seederFor('99', 'other:' + (from + i)), clock: still, budgetMs: 1, mostMs: 1 });
  /* mana is spent a whole cast at a time: the dearest one the Mage knows */
  const cast = Math.max(...Object.values(L.AB.ABILITIES).filter((a) => a.disciplines && a.disciplines.includes('destruction')).map((a) => a.mana || 0));
  for (const from of [0, 100]) {
    const o = testOn(from);
    for (const k of ['damage', 'mana', 'party_damage']) for (const w of ['current', 'preview', 'change']) {
      if (apart(o.metrics[k][w], none.metrics[k][w], k === 'mana' ? cast : 0)) bad.push(`TT-SAME other dice read ${k} ${w} ${JSON.stringify(o.metrics[k][w])} against ${JSON.stringify(none.metrics[k][w])}`);
    }
  }
  /* TT-PRACTICE: nobody falls, on every stance; the rules are no hunt's */
  for (const risk of ['careful', 'steady', 'bold']) {
    const read = { ...row.r, risk }, g = L.P.practiceGround(where.ground, risk, L.M.MONSTERS);
    const seen = [];
    const spy = { ...g };
    const r = L.P.practiceFight({ members: L.TT.practiceLineup(read, 2, mage), key: A + ':2', ground: spy, grid: where.grid, items: L.I.ITEMS, monsters: L.M.MONSTERS,
      seed: L.SEED.seederFor('7', 'p'), onEvents: (e) => seen.push(...e) });
    const wrong = seen.filter((e) => ['kill', 'wipe', 'danger', 'xp'].includes(e.type)).map((e) => e.type);
    if (!r || !seen.length || wrong.length) bad.push(`TT-PRACTICE on ${risk}: ${r ? 'events ' + [...new Set(wrong)] + ' of ' + seen.length : 'no fight'}`);
  }
  /* the engine's own blow (damage.js hurt), far past any hero's HP: a practice fight stops it at the floor, a hunt does not */
  for (const [ground2, left] of [[ground, Math.ceil(ground.practice.floorPm)], [where.ground, 0]]) {
    const hero = { id: 9, side: 'hero', alive: true, hp: 1000, maxHp: 1000 };
    L.DM.hurt({ ground: ground2 }, hero, 1e6, null, null, { exact: true });
    if (hero.hp !== left) bad.push(`TT-PRACTICE a blow past a hero's HP leaves ${hero.hp} of 1000, not ${left}`);
  }
  /* the swing's one payer (hunt-rewards.js rewardSwing), handed a landed blow: on a hunt it reads the members to pay them, in practice it never does */
  const paysOn = (on) => {
    let read = false;
    const members = new Proxy({}, { get() { read = true; throw new Error('read'); }, ownKeys() { read = true; throw new Error('read'); }, has() { read = true; throw new Error('read'); } });
    try { L.RW.rewardSwing(members, [{ type: 'dmg', atMs: 0, u: 1, t: 2, amount: 5, ability: 'basic' }], { units: [{ id: 1, side: 'hero', alive: true }, { id: 2, side: 'mon', kind: 'goblin', alive: true }] },
      { ground: on, monsters: L.M.MONSTERS, rng: () => 0.5, emit: () => {} }); } catch (e) { if (!read) throw e; }
    return read;
  };
  if (paysOn(ground)) bad.push('TT-PRACTICE a practice fight pays its heroes');
  if (!paysOn(where.ground)) bad.push('TT-PRACTICE CONTROL: a hunt pays nobody, so the practice check proves nothing');
  const hunt = { ground: where.ground }, t = { id: 1, kind: 'goblin', hp: 0, maxHp: 10 };
  if (L.HP.practiceOf(hunt) !== null || L.HP.heldBlow(hunt, t, 7) !== 7 || L.HP.standsAgain(hunt, t) !== false || t.hp !== 0) bad.push('TT-PRACTICE a hunt reads practice rules');
  if (Object.values(L.G.HUNT_GROUNDS).some((g) => g.practice)) bad.push('TT-PRACTICE a hunting ground carries practice rules');
  /* TT-REFUSE */
  const want = async (name, slot, draft, error, status, o) => { const r = await press(db, L, slot, draft, o); if (r.status !== status || r.body.error !== error || r.body.metrics) bad.push(`TT-REFUSE ${name}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`); };
  await want('a draft past its points', 2, roadAt(L, 'destruction', 100), 'no_points', 409);
  await want('a Road nobody knows', 2, { ...BARE, build: { steps: { nowhere: 1 } } }, 'bad_intent', 409);
  await want('a build for a weapon the hero does not hold', 2, roadAt(L, 'sword', LEVEL), 'bad_draft', 409);
  await want('no draft', 2, null, 'bad_draft', 400);
  await want('no hero', 5, BARE, 'no_character', 409);
  await want('another account, off for it', 2, BARE, 'feature_off', 409, { user: B });
  let c = 0;
  await want('a machine too slow', 2, BARE, 'test_busy', 503, { clock: () => (c += 900) });
  /* TT-WORKER: the fights go on the worker's meter; a full worker reads nothing; one with little room left plays no more than that */
  const { workerMeter, WORKER_SAFE_MS, WORKER_RUN_MS, HUNT_RUN_MIN_MS } = L.HS, meter = workerMeter(), at0 = meter.cpuMs;
  await press(db, L, 2, BARE, { worker: meter });
  if (!(meter.cpuMs > at0 + WORKER_RUN_MS)) bad.push('TT-WORKER a test left the worker\'s meter at ' + meter.cpuMs);
  meter.cpuMs = WORKER_SAFE_MS;
  const full = await press(db, L, 2, BARE, { worker: meter });
  if (full.status !== 503 || full.body.error !== 'test_busy' || await one(db, 'select count(*)::int from public.hr_rate_counters') !== 0) bad.push('TT-WORKER a full worker answered ' + JSON.stringify(full).slice(0, 200));
  const filling = workerMeter(), late = await press(db, L, 2, BARE, { worker: filling, after: () => { filling.cpuMs = WORKER_SAFE_MS; } }).catch((e) => ({ status: 0, body: { error: 'threw ' + e.message } }));
  if (late.status !== 503 || late.body.error !== 'test_busy' || filling.cpuMs !== WORKER_SAFE_MS) bad.push('TT-WORKER a worker that filled up during the read answered ' + JSON.stringify(late).slice(0, 200));
  const tight = { ...workerMeter(), cpuMs: WORKER_SAFE_MS - WORKER_RUN_MS - HUNT_RUN_MIN_MS };
  let s = 0;
  const little = await press(db, L, 2, BARE, { worker: tight, clock: () => (s += 200) });
  if (little.body.error !== 'test_busy') bad.push('TT-WORKER a worker with ' + HUNT_RUN_MIN_MS + ' ms left played on: ' + JSON.stringify(little).slice(0, 160));
  if ((await one(db, 'select count(*)::int from jsonb_array_elements(public.hr_talent_test_read($1::uuid, 0, $2::text::jsonb)->$3) e where e->>$4 <> $1::text', [A, JSON.stringify(bare('shield')), 'members', 'user'])) !== 0) bad.push("TT-REFUSE the read answers another account's hero");
  await fresh(db);
  for (let i = 0; i < 6; i++) await makeExec(db)(L.TT.TEST_READ_SQL, [A, 0, JSON.stringify(bare('shield'))]);
  await want('the seventh in a minute', 2, BARE, 'rate_limited', 429, { keepRate: true });
  if ((await one(db, "select count(*)::int from public.hr_rejections where user_id = $1 and intent = 'talent_test' and code = 'rate_limited'", [A])) < 1) bad.push('TT-REFUSE a rate-limited press left no refusal row');
  await db.query("update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = 'talent_test'");
  await want('off', 2, BARE, 'feature_off', 409);
  await openTo(db, [A]);
  /* TT-WIRE */
  const parse = (d) => L.RQ.parseIntent({ slot: 2, verb: 'talent_test', draft: d }).draft;
  const okd = parse({ ...mage, extra: 1 }), rows = (o) => ({ ...BARE, build: { ...BARE.build, ...o } });
  if (!okd || JSON.stringify({ ...okd }) !== JSON.stringify(mage)) bad.push('TT-WIRE a draft reads ' + JSON.stringify(okd));
  const over = Object.fromEntries(Array.from({ length: 13 }, (_, i) => ['road_' + 'abcdefghijklm'[i], 1]));
  for (const d of [undefined, null, [], 'x', {}, { weapon: 'destruction' }, { ...BARE, weapon: "x'; drop" }, { ...BARE, favored: 4 }, { ...BARE, hearth: { crit: 1.5 } }, rows({ steps: { a: -1 } }), rows({ steps: { a: true } }),
    rows({ steps: over }), rows({ picks: { 'a.c1': 3 } }), rows({ both: ['A B'] }), rows({ both: Array(13).fill('a.c1') }), rows({ bonus: { a: { b: 1 } } })]) if (parse(d) !== null) bad.push('TT-WIRE took ' + JSON.stringify(d).slice(0, 90));
  if (L.ITT.requiresKey('talent_test') || L.ITT.collectsFirst('talent_test')) bad.push('TT-WIRE the verb asks for a key or a settle');
  /* ON A HUNT: the same promises while the four hunts */
  const hunting = row.r.hunt;
  await db.query('begin');
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [A]);
  await fresh(db);
  const e = await one(db, `select public.hr_hunt_enter(2, $1, '[]'::jsonb, 0, null, $2::uuid)`, [hunting, crypto.randomUUID()]);
  await db.query('commit');
  if (e.ok !== true) return [...bad, 'HARNESS: the Mage could not enter ' + hunting + ': ' + JSON.stringify(e).slice(0, 200)];
  const on = await shot(db);
  const a1 = (await press(db, L, 2, BARE)).body, a2 = (await press(db, L, 2, BARE)).body;
  m = moved(on, await shot(db));
  if (m.length) bad.push('TT-NOTHING on a hunt a press moved ' + m.join(', '));
  if (!a1.ok || JSON.stringify(a1) !== JSON.stringify(a2)) bad.push('TT-SAME the same draft answered differently on a hunt');
  if (a1.ok && (a1.hunt !== none.hunt || JSON.stringify(a1.metrics) !== JSON.stringify(none.metrics))) bad.push('TT-SAME the hunt itself moved the answer: ' + JSON.stringify(a1.metrics.damage) + ' against ' + JSON.stringify(none.metrics.damage));
  return bad;
}

/* TT-REAL: a build of a crowd's Talents against none, hunted (play-ground.mjs, the settle's own engine) and tested, on one ground. The Thresher
   Road is Area Damage, more of it against four or more enemies: a test that stood fewer monsters than a hunt does would read less of it. */
/* (step 90, where fights last: at step 45 a four clears so fast that the monsters' Health caps what one hero can deal) */
async function realArm(root, L) {
  const { loadPlay } = await import('./hunt-core/fixtures/play-ground.mjs');
  const { run } = await loadPlay(root), TL = await imp(root, 'src/core/hunt/tally.js');
  const roles = ['tank', 'healer', 'melee_dps', 'ranger'], lv = LEVEL, step = 90, id = 'bellstone_cut', AT = L.P.PRACTICE.startMs;
  const AXES = { weapon: 'steel_hatchets', helmet: 'steel_helm', body: 'steel_platebody' };
  const crowd = (() => { const b = L.T.autoSpend(L.T.buildOn({ auto: true, weapons: { dual_axe: { follow: 'thresher', steps: { thresher: 12 }, picks: { 'thresher.c1': 'wide_swing', 'thresher.c2': 'in_the_thick' } } } }, 'dual_axe'), lv);
    return { weapon: 'dual_axe', build: { steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus }, hearth: {}, favored: null }; })();
  const all = (d) => ({ auto: false, weapons: { [d.weapon]: d.build }, hearth: d.hearth, favored: null });
  const learned = (none) => (role, i) => all(i !== 2 ? roadAt(L, DISC[i], lv) : none ? bare('dual_axe') : crowd);
  const opts = { equipment: (role, i) => (i === 2 ? AXES : GEAR[i]), plan: { risk: 'steady', danger: step } };
  const hunted = (none) => {
    let sum = 0;
    for (let s = 0; s < 8; s++) run(L.G.HUNT_GROUNDS[id].hunt, lv, roles, { ...opts, spanMs: 180000, windowMs: 180000, secret: String(7919 * (s + 1)), learned: learned(none), onWindow: (out) => {
      const kinds = Object.fromEntries(Object.entries(out.units).map(([k, v]) => [k, v[0]])), heroes = Object.keys(kinds).filter((k) => roles.includes(kinds[k])).map(Number);
      const t = TL.tallyEvents(out.events, { heroes, kinds }).heroes; sum += t[heroes.find((h) => kinds[h] === 'melee_dps')].dealt.total; } });
    return sum;
  };
  const grab = (none) => { let ms; run(L.G.HUNT_GROUNDS[id].hunt, lv, roles, { ...opts, spanMs: 100, windowMs: 100, learned: learned(none), onWindow: (o, m) => { ms = m; } }); return ms; };
  const both = [grab(false), grab(true)], where = L.HG.huntGroundOf(id);
  const lineup = (w) => both[w].map((m) => ({ ...m, unitId: null, hp: 1e9, gold: 1e12, huntSession: { ...m.huntSession, bag: { bronze_arrows: { loaded: 1e6 } }, huntFromMs: AT, nextSwingAtMs: AT, swingIndex: 0, staminaMs: null, carry: {} } }));
  const r = L.P.practiceTest({ lineup, key: both[0][2].key, ground: L.P.practiceGround(where.ground, 'steady', L.M.MONSTERS), grid: where.grid, items: L.I.ITEMS, monsters: L.M.MONSTERS,
    seedOf: (i) => L.SEED.seederFor('1565', 'practice:' + i), clock: still, budgetMs: 1, mostMs: 1 });
  const hunt = 100 * (hunted(true) / hunted(false) - 1), test = 100 * r.metrics.damage.change.value / r.metrics.damage.current.value;
  /* a practice pack never thins, so the test reads a crowd's Talents at least as well as a hunt, whose every pull ends with one monster */
  return hunt < -10 && test - hunt <= 1 && hunt - test <= 10 ? [] : [`TT-REAL Axes with no Talents lose ${hunt.toFixed(1)}% hunting and ${test.toFixed(1)}% in the test`];
}

/* ── the mutants: a core or edge file with one line planted, in a scratch tree; the SQL one in the replayed database ── */
const MUTANTS = [
  { name: 'both builds fight on different dice', file: 'src/core/practice-run.js', find: 'members: o.lineup(which), seed }));', put: 'members: o.lineup(which), seed: o.seedOf(got.length * 2 + which) }));', want: 'TT-ANSWER' },
  { name: 'the draft is not played', file: 'supabase/functions/hr-accrue/talent-test.js', find: '...(mine && draft ? withDraft(talents, draft) : {})', put: '', want: 'TT-ANSWER' },
  { name: 'a pack that falls', file: 'src/core/hunt/practice.js', find: '  target.hp = target.maxHp;\n', put: '', want: 'TT-PRACTICE' },
  { name: 'half a pull stands', real: true, file: 'src/core/hunt/pull-cycle.js', find: ': pullRows(inst.ground, p, w.density)))', put: ': pullRows(inst.ground, p, w.density).slice(0, inst.ground.practice ? 2 : 99)))', want: 'TT-REAL' },
  { name: 'heroes that fall', file: 'src/core/hunt/practice.js', find: '  if (!p || !isHero(target)) return dmg;', put: '  return dmg;', want: 'TT-PRACTICE' },
  { name: 'a blow that skips the floor', file: 'src/core/hunt/damage.js', find: 'const dmg = heldBlow(inst, target, ', put: 'const dmg = ((a, b, n) => n)(inst, target, ', want: 'TT-PRACTICE' },
  { name: 'a practice fight pays', file: 'src/core/hunt-rewards.js', find: '  if (practiceOf(ctx)) return [];\n', put: '', want: 'TT-PRACTICE' },
  { name: 'the dice move with the clock', file: 'supabase/functions/hr-accrue/talent-test.js', find: "seederFor(PRACTICE_SECRET, 'practice:' + i)", put: "seederFor(PRACTICE_SECRET, 'practice:' + i + ':' + process.hrtime.bigint())", want: 'TT-SAME' },
  { name: 'a spread that says less than it is', file: 'src/core/practice-run.js', find: 'spread: (T95[', put: 'spread: 0.02 * (T95[', want: 'TT-SAME' },
  { name: 'too few fights still answer', file: 'src/core/practice-run.js', find: "  if (got.length < PRACTICE.minPairs) return { ok: false, why: 'too_slow' };\n", put: '', want: 'TT-REFUSE' },
  { name: 'a test is not on the meter', file: 'supabase/functions/hr-accrue/talent-test.js', find: 'TEST_MOST_MS, worker);', put: 'TEST_MOST_MS, null);', want: 'TT-WORKER' },
  { name: 'a full worker plays on', file: 'supabase/functions/hr-accrue/talent-test.js', find: '  if (!workerReady(o.worker)) return no(503, INTENT_ERRORS.TEST_BUSY);\n', put: '', want: 'TT-WORKER' },
  { name: 'a worker filled during the read fails the press', file: 'supabase/functions/hr-accrue/talent-test.js', find: '  if (!r) return no(503, INTENT_ERRORS.TEST_BUSY);', put: '', want: 'TT-WORKER' },
  { name: 'the room left is not heard', file: 'supabase/functions/hr-accrue/talent-test.js', find: 'mostMs: ms })', put: 'mostMs: TEST_MOST_MS })', want: 'TT-WORKER' },
  { name: 'the read heals the hero', sql: ["  v_party := public.hr_hunt_party_of(p_user, p_slot);\n", "  v_party := public.hr_hunt_party_of(p_user, p_slot);\n  update public.player_state set hp = hp - 1 where user_id = p_user and slot = p_slot;\n"], want: 'TT-NOTHING' },
  { name: 'no points check', sql: ["else public.hr_talent_problem(v_draft, public.hr_talent_hearth_of(p_draft->'hearth'), v_lv) end", 'else null end'], want: 'TT-REFUSE' },
  { name: 'no rate limit', sql: ["if not public.hr_rate_ok(p_user, 'talent_test', c_min, interval '1 minute')", 'if false'], want: 'TT-REFUSE' },
];
async function mutate(part) {
  const { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync, symlinkSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  let miss = 0;
  const [k, of] = (part || '1/1').split('/').map(Number);
  for (const mu of MUTANTS.filter((_, i) => i % of === k - 1)) {
    let root = ROOT, dir = null, out;
    if (mu.file) {
      dir = mkdtempSync(join(tmpdir(), 'talent-test-'));
      for (const d of ['src/core', 'src/data', 'src/build-info.js', 'supabase/functions/hr-accrue', 'package.json']) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
      symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
      const p = join(dir, mu.file), s = readFileSync(p, 'utf8');
      if (s.split(mu.find).length !== 2) { console.error('✗ HARNESS: anchor of "' + mu.name + '"'); process.exit(2); }
      writeFileSync(p, s.replace(mu.find, () => mu.put)); root = dir;
    }
    const w = await boot({ root });
    if (mu.sql) {
      const d = await one(w.db, "select pg_get_functiondef('public.hr_talent_test_read(uuid,integer,jsonb)'::regprocedure)");
      if (d.split(mu.sql[0]).length !== 2) { console.error('✗ HARNESS: anchor of "' + mu.name + '"'); process.exit(2); }
      await w.db.query(d.replace(mu.sql[0], () => mu.sql[1]));
    }
    try { out = mu.real ? await realArm(root, w.L) : await arms(w); } catch (e) { out = [mu.want + ' threw: ' + String(e.message).slice(0, 160)]; }
    await w.db.close(); if (dir) rmSync(dir, { recursive: true, force: true });
    const hit = out.some((x) => x.startsWith(mu.want));
    if (!hit) miss++;
    console.log((hit ? '✓ caught  ' : '✗ MISSED  ') + mu.name + ' → ' + (out[0] || 'green').slice(0, 170));
  }
  return miss;
}

async function cost() {
  const { db, L } = await boot();
  const times = [], n = [];
  for (let i = 0; i < 9; i++) {
    await fresh(db);
    const t0 = performance.now(); const d = bare(DISC[i % 4]), [row] = await makeExec(db)(L.TT.TEST_READ_SQL, [A, i % 4, JSON.stringify(d)]); const t1 = performance.now();
    const r = L.TT.testFrom(row.r, i % 4, d, () => performance.now()); const t2 = performance.now();
    times.push(`${i ? 'warm' : 'cold'} hero ${i % 4}: read ${(t1 - t0).toFixed(0)} ms, engine ${(t2 - t1).toFixed(0)} ms, ${r.body.fights || r.body.error} fights`); n.push(t2 - t1);
  }
  console.log(times.join('\n'));
  /* THE LOAD: twenty presses back to back on one instance, the fuse's own clock */
  await fresh(db);
  const [row] = await makeExec(db)(L.TT.TEST_READ_SQL, [A, 2, JSON.stringify(BARE)]);
  const t0 = performance.now(); const ms = []; let ok = 0;
  for (let i = 0; i < 20; i++) { const a = performance.now(); if (L.TT.testFrom(row.r, 2, BARE, () => performance.now()).status === 200) ok++; ms.push(performance.now() - a); }
  ms.sort((a, b) => a - b);
  console.log(`load: 20 presses in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${ok} answered, middle ${ms[10].toFixed(0)} ms, slowest ${ms[19].toFixed(0)} ms`);
  await db.close();
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--cost')) { await cost(); process.exit(0); }
  if (process.argv.includes('--mutate')) { const n = await mutate(process.argv.find((a) => /^\d+\/\d+$/.test(a))); console.log(n ? `✗ ${n} mutants missed` : '✓ every mutant played was caught'); process.exit(n ? 1 : 0); }
  const w = await boot();
  const bad = [...await arms(w), ...await realArm(ROOT, w.L)];
  await w.db.close();
  for (const x of bad) console.error('✗ ' + x);
  if (!bad.length) console.log('✓ testing a talent build: the same draft gives the same answer, and nothing moves');
  process.exit(bad.some((x) => x.startsWith('HARNESS')) ? 2 : bad.length ? 1 : 0);
}
