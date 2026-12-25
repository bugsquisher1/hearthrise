#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-scrolls.mjs — THE SCROLL OF WRONGFUL DEATH (supabase/migrations/2380-death-scrolls.sql): one recorded death makes one scroll, and using it gives
// back exactly what that death took, once, to the hero that died.
//
//   node tests/gm-scrolls.mjs [--only=DS-DOOR,…]   the guard, on the replayed chain
//   node tests/gm-scrolls.mjs --mutate             every planted defect must turn its arm red
//
//   DS-DOOR    ★ everyone but the unlocked Game Master is refused by each of the three calls, nothing moves, no table or helper is open; a give and a take
//              back need a new code
//   DS-LIST    the deaths of a stretch, newest first, with what each cost and its scroll; one that cost nothing, an older one and any other event are left out
//   DS-GIVE    ★ a scroll for each death named and no other; a second press, a second key and a lost answer give nothing; its key answers for no other list
//   DS-RECORD  ★ what a scroll holds is the server's record: nothing for an event that is no death, a death that cost nothing or one past 30 days
//   DS-USE     ★ Level XP, skill XP and the Blessing back as they were before the death; a second press moves nothing; one ledger row says it
//   DS-MINE    ★ another player, another hero of the same player and a scroll taken back use nothing
//   DS-BUSY    ★ not while the hero hunts or trains, and the scroll is still there after
//   DS-BLESSED a hero that holds a Blessing gets the XP alone and the scroll keeps its own, until the hero has none; no gold moves
//   DS-MANY    with 520 deaths, pressing again reaches the ones the first page left out; taking back lists the given ones first
//   DS-TAKE    taken back while unused; a used one stays used; one taken back can be given again
//   DS-OWN     ★ never to the Game Master's own accounts: the walled one, nor one of the same mailbox
//   DS-DAY     twenty presses a day
//   DS-TOLD    the owner reads its scrolls until they are used, another never does; closing the line leaves them; the other notices stay before them
//   DS-REAL    ★ a death priced by the shipped settle's own Blessing rule is given back to the same totals
//
// Exit: 0 green · 1 red · 2 harness.
// mutant-anchors: supabase/migrations/2730-training-in-town.sql supabase/migrations/2380-death-scrolls.sql
// ci-step: db-replay-11 | Scroll of Wrongful Death - Game Master only, from a recorded death, used once by the hero that died
// ci-run: node tests/gm-scrolls.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-scrolls.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { GM, P, Q, call, js, key, one, play, reach, strangers } from './_gm-arms.mjs';

let S1, S2;   // two combat skills a death can cost
const GROUND = 'mosslight_glade';
const give = (db, ids, o = {}) => call(db, 'hr_gm_scroll_give', [['bigint[]', ids], ['text', o.why === undefined ? 'a fault in the game' : o.why], ['uuid', o.idem === undefined ? key() : o.idem]], o);
const take = (db, ids, o = {}) => call(db, 'hr_gm_scroll_take', [['bigint[]', ids], ['text', 'given by mistake'], ['uuid', o.idem || key()]], o);
const deaths = (db, hours, o = {}) => call(db, 'hr_gm_deaths', [['int', hours], ['boolean', o.taking === true]], o);
const use = (db, id, o = {}) => call(db, 'hr_scroll_use', [['int', o.slot || 0], ['bigint', id]], { uid: o.uid || P });
const seen = (db, uid) => call(db, 'hr_scroll_seen', [['int', 0]], { uid });
const view = (db, u) => one(db, 'select public.hr_notices_view($1::uuid, 0)', [u]);
const mine = async (db, u = P) => ((await view(db, u)) || []).filter((n) => n.kind === 'scroll');
/* what a hero has: Level XP, its skills, its Blessing; and its account's gold */
const hero = async (db, u = P, slot = 0) => [Number(await one(db, 'select level_xp from public.player_state where user_id = $1 and slot = $2', [u, slot])),
  (await db.query('select skill_id, xp::int from public.player_skills where user_id = $1 and slot = $2 order by 1', [u, slot])).rows.map((r) => r.skill_id + ' ' + r.xp),
  (await db.query('select tier::int, paid::int from public.player_blessings where user_id = $1 and slot = $2', [u, slot])).rows, Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [u]))];
const all = async (db) => [await hero(db), await hero(db, P, 1), await hero(db, Q), await one(db, 'select count(*)::int from public.hr_death_scrolls where taken_at is null and used_at is null'),
  await one(db, 'select count(*)::int from public.player_ledger where user_id in ($1, $2)', [P, Q])];

const hunt = (db, o = {}) => one(db, `insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason) values ($1, $2, $3, now() - interval '40 days', now() - interval '40 days', now(), now(), $4, $5) returning id`,
  [o.user || P, o.slot || 0, GROUND, o.open ? null : new Date(), o.open ? null : 'died']);
/** One death as the settle writes it. `cost` null: it took nothing. */
async function died(db, cost, o = {}) {
  const h = await hunt(db, o), id = Number(await one(db, `insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values ($1, $2, $3, $4, now() - $5::interval, $6::jsonb) returning id`,
    [h, o.user || P, o.slot || 0, o.type || 'death', o.ago || '1 hour', js({ monster: 'wolf', ...(cost ? { xp_lost: cost, xp: 1, level_from: 9, level_to: 8 } : {}) })]));
  if (o.blessed) await db.query(`insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id, at) values ($1, $2, 'hunt', 'blessing_used', '{"tiers":[1]}', $3, now() - $4::interval)`, [o.user || P, o.slot || 0, h, o.ago || '1 hour']);
  return id;
}

async function setup(db) {
  [S1, S2] = (await db.query("select skill_id from public.hr_skills where skill_id in ('melee', 'defense', 'ranged', 'magic', 'attack', 'strength') order by 1 limit 2")).rows.map((r) => r.skill_id);
  await db.query('insert into public.player_state (user_id, slot, level_xp) values ($1, 0, 9000), ($2, 0, 9000), ($2, 1, 9000), ($3, 0, 9000)', [GM, P, Q]);
  for (const [u, s] of [[P, 0], [P, 1], [Q, 0], [GM, 0]]) for (const k of [S1, S2]) await db.query('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, $2, $3, 500) on conflict (user_id, slot, skill_id) do update set xp = 500', [u, s, k]);
  await db.query('insert into public.account_wallet (user_id, gold) values ($1, 1000), ($2, 1000) on conflict (user_id) do update set gold = 1000', [P, Q]);
}

const ARMS = {
  'DS-DOOR': async (db) => {
    const a = await died(db, { level: 300 }), b = await died(db, { level: 200 }, { user: Q }), k = key(), s = await give(db, [a], { idem: k });
    if (!s || s.ok !== true) return ['CONTROL: the Game Master was answered ' + js(s)];
    const bad = await strangers(db, [['deaths', (o) => deaths(db, 24, o)], ['give', (o) => give(db, [b], o)], ['give again', (o) => give(db, [a], { ...o, idem: k })], ['take', (o) => take(db, [a], o)]], () => all(db));
    bad.push(...await reach(db, '^(hr_gm_(scroll|death)|hr_death_cost|hr_notices_)', '^hr_death_scrolls', ['hr_gm_deaths', 'hr_gm_scroll_give', 'hr_gm_scroll_take']));
    for (const [what, r] of [['a give', await give(db, [b], { same: true })], ['a take back', await take(db, [a], { same: true })]]) if (r.error !== 'gm_code') bad.push(what + ' on a spent code was answered ' + js(r));
    return bad;
  },
  'DS-LIST': async (db) => {
    const bad = [], old = await died(db, { level: 5 }, { ago: '26 hours' }), a = await died(db, { level: 300, [S1]: 40 }, { ago: '3 hours', blessed: true }), b = await died(db, { level: 200 }, { user: Q, ago: '2 hours' });
    await died(db, null); await died(db, { level: 9 }, { type: 'cover' });
    await give(db, [b]);
    const r = await deaths(db, 24), rows = r.rows || [];
    if (js(rows.map((x) => [x.id, x.state, x.blessing])) !== js([[a, 'new', true], [b, 'given', false]]) || r.rest !== 0) bad.push('the last day reads ' + js(r));
    const d = rows[0];
    if (d && (js(d.xp) !== js({ level: 300, [S1]: 40 }) && js(d.xp) !== js({ [S1]: 40, level: 300 }) || d.hunt !== GROUND || d.monster !== 'wolf' || d.level_from !== 9 || d.level_to !== 8)) bad.push('a death reads ' + js(d));
    const two = (await deaths(db, 48)).rows.map((x) => x.id);
    if (js(two) !== js([a, old, b])) bad.push('the last two days read ' + js(two));
    for (const h of [0, 721, null]) if ((await deaths(db, h)).error !== 'bad_time') bad.push(h + ' hours were answered');
    await use(db, (await mine(db, Q))[0].id, { uid: Q });
    if ((await deaths(db, 24)).rows[1].state !== 'used') bad.push('a used scroll is not said');
    return bad;
  },
  'DS-GIVE': async (db) => {
    const bad = [], a = await died(db, { level: 300 }), b = await died(db, { level: 200 }, { user: Q }), c = await died(db, { level: 100 }), k = key();
    const s = await give(db, [a, b, a], { idem: k });
    if (!s.ok || s.given !== 2 || s.players !== 2 || s.left !== 0 || (await mine(db)).length !== 1 || (await mine(db, Q)).length !== 1) return ['two deaths were answered ' + js(s) + ': ' + js([await view(db, P), await view(db, Q)])];
    const was = js(await all(db)), lost = await give(db, [b, a], { idem: k }), again = await give(db, [a, b]), other = await give(db, [c], { idem: k });
    if (lost.ok !== true || lost.given !== 2 || again.error !== 'no_deaths' || other.error !== 'bad_idem') bad.push('the same press was answered ' + js(lost) + ', another ' + js(again) + ', its key for another death ' + js(other));
    if (js(await all(db)) !== was) bad.push('a repeat gave something');
    const more = await give(db, [a, c]);
    if (more.given !== 1 || more.left !== 1 || (await mine(db)).length !== 2) bad.push('one new of two was answered ' + js(more));
    for (const [what, r, want] of [['no reason', await give(db, [a], { why: 'x' }), 'needs_reason'], ['no key', await give(db, [a], { idem: null }), 'bad_idem'], ['an empty list', await give(db, []), 'no_deaths'],
      ['501 deaths', await give(db, Array.from({ length: 501 }, (_, i) => i + 1)), 'no_deaths']]) if (r.error !== want) bad.push(what + ' was answered ' + js(r));
    return bad;
  },
  'DS-RECORD': async (db) => {
    const bad = [], none = await died(db, null), fall = await died(db, { level: 9 }, { type: 'cover' }), old = await died(db, { level: 9 }, { ago: '31 days' }), odd = await died(db, { level: '9e9', 'x"; --': 5, [S1]: -4 });
    for (const [what, id] of [['a death that cost nothing', none], ['an event that is no death', fall], ['a death from 31 days ago', old], ['a death whose cost is no number', odd], ['no death at all', 2147483000]]) {
      const r = await give(db, [id]);
      if (r.error !== 'no_deaths') bad.push(what + ' was answered ' + js(r));
    }
    const kept = await died(db, null, { blessed: true });
    await give(db, [kept]);
    const n = (await mine(db))[0];
    if (!n || n.blessing !== true || js(n.xp) !== '{}') bad.push('a death that took a Blessing alone reads ' + js(n));
    // the event is pruned: the scroll holds its own copy
    const a = await died(db, { level: 300 }); await give(db, [a]);
    await db.query('delete from public.hunt_session_events where id = $1', [a]);
    const before = await hero(db), last = (await mine(db)).find((x) => x.xp.level === 300);
    if (!last || (await use(db, last.id)).ok !== true || (await hero(db))[0] !== before[0] + 300) bad.push('a scroll whose death was pruned gave ' + js(await hero(db)));
    return bad;
  },
  'DS-USE': async (db) => {
    const bad = [], a = await died(db, { level: 300, [S1]: 40, [S2]: 7 }, { blessed: true });
    await give(db, [a]);
    const id = (await mine(db))[0].id, v = Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = 0', [P])), r = await use(db, id);
    const want = js([9300, [S1 + ' 540', S2 + ' 507'], [{ tier: 1, paid: 0 }], 1000]);
    if (r.ok !== true || !r.state || js(await hero(db)) !== want) return ['a use was answered ' + js(r).slice(0, 300) + ' and left ' + js(await hero(db))];
    if (Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = 0', [P])) <= v) bad.push('the hero kept its version');
    const again = await use(db, id);
    if (again.ok !== true || js(await hero(db)) !== want) bad.push('a second press was answered ' + js(again).slice(0, 200) + ' and left ' + js(await hero(db)));
    const l = (await db.query("select kind, gold::int, meta from public.player_ledger where user_id = $1 and intent = $2", [P, 'death_scroll:' + id])).rows;
    if (l.length !== 1 || l[0].kind !== 'admin' || l[0].gold !== 0 || l[0].meta.xp.level !== 300 || l[0].meta.death !== a || l[0].meta.blessing !== 'given') bad.push('the journal reads ' + js(l));
    if ((await mine(db)).length) bad.push('a used scroll is still held');
    return bad;
  },
  'DS-MINE': async (db) => {
    const bad = [], a = await died(db, { level: 300 }), was0 = await hero(db);
    await give(db, [a]);
    const id = (await mine(db))[0].id;
    for (const [what, r] of [['another player', await use(db, id, { uid: Q })], ['another hero of the player', await use(db, id, { slot: 1 })], ['no scroll', await use(db, 2147483000)]]) if (r.error !== 'no_scroll') bad.push(what + ' was answered ' + js(r).slice(0, 200));
    const anon = await call(db, 'hr_scroll_use', [['int', 0], ['bigint', id]], { uid: null });
    if (anon.error !== 'not_signed_in') bad.push('nobody was answered ' + js(anon));
    if (js(await hero(db)) !== js(was0) || (await hero(db, P, 1))[0] !== 9000 || (await hero(db, Q))[0] !== 9000) bad.push('a refused use moved something: ' + js(await all(db)));
    await take(db, [a]);
    if ((await use(db, id)).error !== 'no_scroll' || js(await hero(db)) !== js(was0)) bad.push('a scroll taken back was used');
    return bad;
  },
  'DS-BUSY': async (db) => {
    const bad = [], a = await died(db, { level: 300 }), was = js(await hero(db));
    await give(db, [a]);
    const id = (await mine(db))[0].id, h = await hunt(db, { open: true });
    if ((await use(db, id)).error !== 'hunt_open' || js(await hero(db)) !== was) bad.push('a hunting hero used it');
    await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = $1", [h]);
    await db.query("update public.player_state set active_kind = 'gather', active_id = 'oak_log' where user_id = $1 and slot = 0", [P]);
    if ((await use(db, id)).error !== 'hero_busy' || js(await hero(db)) !== was) bad.push('a hero at an activity used it');
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0", [P]);
    if ((await use(db, id)).ok !== true || (await hero(db))[0] !== 9300) bad.push('back in town it was answered no');
    return bad;
  },
  'DS-BLESSED': async (db) => {
    const bad = [], a = await died(db, { level: 300 }, { blessed: true }), b = await died(db, { level: 10 }, { blessed: true });
    await give(db, [a, b]);
    const [x, y] = (await mine(db)).map((n) => n.id).sort((m, n) => m - n), gone = () => db.query('delete from public.player_blessings where user_id = $1', [P]);
    await use(db, x); await use(db, y);
    let h = await hero(db), left = await mine(db);
    if (h[0] !== 9310 || js(h[2]) !== js([{ tier: 1, paid: 0 }]) || h[3] !== 1000) bad.push('two scrolls left ' + js(h));
    if (left.length !== 1 || left[0].id !== y || left[0].blessing !== true || js(left[0].xp) !== '{}') bad.push('the second Blessing is not kept: ' + js(left));
    const lines = () => one(db, "select count(*)::int from public.player_ledger where user_id = $1 and intent like 'death_scroll:%'", [P]);
    const n = await lines(), r = await use(db, y);
    if (r.ok !== true || js(await hero(db)) !== js(h) || (await mine(db)).length !== 1 || await lines() !== n) bad.push('pressed while Blessed it moved something: ' + js(await hero(db)));
    // taken back and given again it still holds the Blessing alone
    await take(db, [b]); await give(db, [b]);
    if (js((await mine(db)).map((m) => m.xp)) !== '[{}]') bad.push('given again it holds ' + js(await mine(db)));
    await gone(); await use(db, y); h = await hero(db);
    if (h[0] !== 9310 || js(h[2]) !== js([{ tier: 1, paid: 0 }]) || h[3] !== 1000 || (await mine(db)).length) bad.push('the kept Blessing was not given: ' + js(h));
    await gone(); await use(db, y);
    if ((await hero(db))[2].length) bad.push('one Blessing was given twice');
    return bad;
  },
  'DS-MANY': async (db) => {
    const bad = [], h = await hunt(db);
    await db.query(`insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) select $1, $2, 0, 'death', now() - make_interval(secs => g), '{"monster":"wolf","xp_lost":{"level":5}}' from generate_series(1, 520) g`, [h, P]);
    const one1 = await deaths(db, 24), page = one1.rows.map((d) => d.id);
    if (page.length !== 500 || one1.rest !== 20) return ['the first page reads ' + page.length + ' with ' + one1.rest + ' left'];
    if ((await give(db, page)).given !== 500) bad.push('the first press did not give 500');
    const two = await deaths(db, 24), next = two.rows.filter((d) => d.state === 'new').map((d) => d.id);
    if (next.length !== 20 || two.rest !== 0 || js(two.rows.slice(0, 20).map((d) => d.id)) !== js(next)) return bad.concat('pressed again the list offers ' + next.length + ' with ' + two.rest + ' left');
    if ((await give(db, next)).given !== 20 || await one(db, 'select count(*)::int from public.hr_death_scrolls') !== 520) bad.push('the rest were not given');
    const back = await deaths(db, 24, { taking: true });
    if (back.rows.some((d) => d.state !== 'given') || back.rest !== 20) bad.push('taking back lists ' + js([back.rows.length, back.rest]));
    return bad;
  },
  'DS-TAKE': async (db) => {
    const bad = [], a = await died(db, { level: 300 }), b = await died(db, { level: 100 }), k = key();
    await give(db, [a, b]);
    await use(db, (await mine(db)).find((n) => n.xp.level === 100).id);
    const t = await take(db, [a, b], { idem: k });
    if (t.ok !== true || t.taken !== 1 || (await mine(db)).length || (await hero(db))[0] !== 9100) bad.push('a take back was answered ' + js(t) + ': ' + js(await hero(db)));
    if ((await take(db, [b, a], { idem: k })).taken !== 1 || (await take(db, [b], { idem: k })).error !== 'bad_idem' || (await take(db, [a, b])).error !== 'no_scrolls') bad.push('a repeat of it was not told from another');
    const g = await give(db, [a, b]);
    if (g.given !== 1 || (await mine(db)).length !== 1) bad.push('given again it was answered ' + js(g));
    return bad;
  },
  'DS-OWN': async (db) => {
    const bad = [], has = await one(db, "select exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'email')");
    if (!has) await db.exec('alter table auth.users add column email text');
    for (const [u, e] of [[GM, 'Some.One+gm1@example.test'], [P, 'some.one@example.test'], [Q, 'another@example.test']]) await db.query('update auth.users set email = $2 where id = $1', [u, e]);
    const g = await died(db, { level: 1 }, { user: GM }), p = await died(db, { level: 2 }), q = await died(db, { level: 3 }, { user: Q });
    const list = (await deaths(db, 24)).rows.map((x) => [x.id, x.state]).sort((m, n) => m[0] - n[0]);
    if (js(list) !== js([[g, 'own'], [p, 'own'], [q, 'new']])) bad.push('the list reads ' + js(list));
    const s = await give(db, [g, p, q]);
    if (s.given !== 1 || s.left !== 2 || (await mine(db)).length || (await mine(db, GM)).length || (await mine(db, Q)).length !== 1) bad.push('the three were answered ' + js(s));
    return bad;
  },
  'DS-DAY': async (db) => {
    const bad = [];
    await db.query("insert into public.hr_gm_log (actor, verb, outcome, at, idem) select $1, 'scroll_give', 'ok', now(), gen_random_uuid() from generate_series(1, 19)", [GM]);
    const a = await died(db, { level: 1 }), b = await died(db, { level: 2 });
    if ((await give(db, [a])).ok !== true) bad.push('the twentieth was refused');
    const r = await give(db, [b]);
    if (r.error !== 'day_limit' || r.per_day !== 20 || (await mine(db)).length !== 1) bad.push('the next was answered ' + js(r));
    if ((await take(db, [a])).ok !== true) bad.push('a take back on a full day was refused');
    return bad;
  },
  'DS-TOLD': async (db) => {
    const bad = [], a = await died(db, { level: 300 }), b = await died(db, { level: 100 }, { slot: 1 });
    await db.query("insert into public.hr_gm_returns (user_id, slot, ledger_id, item_id, qty) values ($1, 0, 1, 'probe', 1)", [P]);
    await give(db, [a, b]);
    const v = await view(db, P);
    if (js((v || []).map((n) => n.kind)) !== js(['returned', 'scroll', 'scroll'])) bad.push('the owner reads ' + js(v));
    const s = (v || []).filter((n) => n.kind === 'scroll');
    if (s.some((n) => n.seen !== false) || js(s.map((n) => n.slot).sort()) !== '[0,1]' || s.some((n) => n.hunt !== GROUND || n.monster !== 'wolf' || !n.name || !n.died)) bad.push('a scroll reads ' + js(s));
    if ((await mine(db, Q)).length) bad.push('another player reads ' + js(await view(db, Q)));
    await seen(db, Q);
    if ((await mine(db)).some((n) => n.seen)) bad.push('another player closed the line');
    const c = await seen(db, P);
    if (c.ok !== true || !c.state || js((await mine(db)).map((n) => n.seen)) !== '[true,true]') bad.push('closing it was answered ' + js(c).slice(0, 200));
    return bad;
  },
  /* the shipped Blessing rule prices a death (hr_blessing_take), the event and the debit as hr_hunt_apply_member writes them: used, the hero is where it stood */
  'DS-REAL': async (db) => {
    await db.query("insert into public.player_blessings (user_id, slot, tier, paid, bought_at) values ($1, 0, 1, 0, now() - interval '3 hours')", [P]);
    const was = js(await hero(db)), h = await hunt(db);
    const b = await one(db, "select public.hr_blessing_take($1, 0, $2, $3::jsonb, now() - interval '1 hour')", [P, h, js([{ level: 270, [S1]: 30 }])]);
    if (!b || !b.lost || !(b.lost.level > 0) || b.lost.level >= 270) return ['CONTROL: the Blessing priced it ' + js(b)];
    await db.query('update public.player_state set level_xp = level_xp - $2 where user_id = $1 and slot = 0', [P, b.lost.level]);
    await db.query('update public.player_skills set xp = xp - $2 where user_id = $1 and slot = 0 and skill_id = $3', [P, b.lost[S1], S1]);
    const id = Number(await one(db, "insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values ($1, $2, 0, 'death', now() - interval '1 minute', $3::jsonb) returning id", [h, P, js({ monster: 'wolf', xp_lost: b.lost })]));
    if (js(await hero(db)) === was) return ['CONTROL: the death cost nothing'];
    await give(db, [id]); await use(db, (await mine(db))[0].id);
    return js(await hero(db)) === was ? [] : ['the hero stood at ' + was + ' and stands at ' + js(await hero(db))];
  },
};

const G = 'public.hr_gm_scroll_give(bigint[],text,uuid)', T = 'public.hr_gm_scroll_take(bigint[],text,uuid)', U = 'public.hr_scroll_use(integer,bigint)', C = 'public.hr_death_cost(bigint)', V = 'public.hr_notices_view(uuid,integer)';
const MUTANTS = [
  ['DS-DOOR', 'the give asks nobody who they are', G, 'if v_no is not null then return v_no; end if;', ''],
  ['DS-DOOR', 'the take back asks nobody who they are', T, 'if v_no is not null then return v_no; end if;', ''],
  ['DS-DOOR', 'the list asks nobody who they are', 'public.hr_gm_deaths(integer,boolean)', 'if v_no is not null then return v_no; end if;', ''],
  ['DS-LIST', 'the stretch is not kept', 'public.hr_gm_deaths(integer,boolean)', "and e.at > now() - make_interval(hours => p_hours)", ''],
  ['DS-GIVE', 'a death makes a scroll each time it is asked', G, 'where s.taken_at is not null and s.used_at is null', ''],
  ['DS-GIVE', 'a key answers for another list', G, "if v_no->>'ok' = 'true' and v_no->>'for' is distinct from v_for then", 'if false then'],
  ['DS-RECORD', 'any event is a death', C, "and e.type = 'death'", ''],
  ['DS-RECORD', 'the 30 days are not kept', C, "and e.at > now() - interval '30 days'", ''],
  ['DS-RECORD', 'a death that cost nothing makes a scroll', C, "where d.xp <> '{}'::jsonb or d.blessing", ''],
  ['DS-BLESSED', 'a used scroll gives its Blessing again', U, 'if s.used_at is not null then return public.hr_state_of(v_uid, p_slot); end if;', ''],
  ['DS-USE', 'the skills stay down', U, 'set xp = p.xp + k.n', 'set xp = p.xp'],
  ['DS-USE', 'the Blessing stays gone', U, 'if s.blessing then', 'if false then'],
  ['DS-MINE', "any player's scroll will do", U, 'and d.user_id = v_uid and d.slot = p_slot', ''],
  ['DS-MINE', "any of the player's heroes will do", U, 'and d.slot = p_slot', ''],
  ['DS-MINE', 'a scroll taken back still works', U, 'or s.taken_at is not null', ''],
  ['DS-BUSY', 'a hunting hero uses it', U, 'if v_no is not null then return v_no; end if;', ''],
  ['DS-BUSY', 'a hero at an activity uses it', U, 'if public.hr_playing(v_uid, p_slot) and not public.hr_trains(v_uid, p_slot) then', 'if false then'],
  ['DS-BLESSED', 'the second Blessing is lost', U, 'used_at = case when v_blessed or not d.blessing then clock_timestamp() end', 'used_at = clock_timestamp()'],
  ['DS-BLESSED', 'a kept scroll gives its XP again', U, 'if s.xp_at is null then\n    update', 'if true then\n    update'],
  ['DS-MANY', 'the newest stand first, given or not', 'public.hr_gm_deaths(integer,boolean)', '(t.state = c_want) desc, ', ''],
  ['DS-TAKE', 'a used scroll is taken back', T, 'and s.used_at is null and s.taken_at is null', 'and s.taken_at is null'],
  ['DS-OWN', 'the Game Master gives to itself', G, 'where not public.hr_gm_own_account(u.user_id)', ''],
  ['DS-DAY', 'no bound a day', G, '>= c_day then', '>= 1000 then'],
  ['DS-TOLD', 'everyone reads it', V, 's.user_id = p_user and', ''],
  ['DS-TOLD', 'any player closes it', 'public.hr_scroll_seen(integer)', 'd.user_id = v_uid and', ''],
  ['DS-REAL', 'the Level XP stays down', U, "h.level_xp + coalesce((s.xp->>'level')::bigint, 0)", 'h.level_xp'],
];
play('gm-scrolls', ARMS, MUTANTS, setup, process.argv.includes('--mutate')).catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
