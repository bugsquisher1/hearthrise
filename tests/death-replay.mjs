#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/death-replay.mjs — THE DEATH REPLAY AS THE PLAYER GETS IT (Tyler 2026-12-24): what a clip holds, how it plays, when its press shows.
//   src/core/hunt/death-clip.js, src/hunt-view/death-playback.js, src/shell/death-replay.js
//
//   node tests/death-replay.mjs             the guard (pure Node; the answer is a real one, death-replay.fixture.json, from death-replay-db.mjs --fixture)
//   node tests/death-replay.mjs --mutate    every planted defect must turn its arm red
//
//   RP-HOLDS   a clip holds the fight and nothing a stranger should learn: no gold, loot, XP, rule or stock; each death has its own, which ends two seconds after it
//   RP-PLAYS   the replay opens standing, ends with the hero that fell at 0 HP and the rest as they were, and draws no monster before it came
//   RP-CLOCK   it pauses, slows and stops at its end, a page that slept skips nothing, and moved back it shows what it showed there the first time
//   RP-PRESS   the press stands on a report with a replay, off the Danger scale too; one ask a report; none for a hunt nobody died in, a death with no
//              replay or a server without one
//
// The database half (kept open and closed, told to its own player, never early) is tests/death-replay-db.mjs.
// Exit: 0 green · 1 red · 2 harness.
// ci-step: client-guards | Death replay - a clip holds the fight and no more, plays to the death it is of, and its press shows only where there is one
// ci-run: node tests/death-replay.mjs
// ci-run: node tools/mutant-gate.mjs node tests/death-replay.mjs --mutate
// mutant-anchors: supabase/functions/hr-accrue/death-replay.js src/core/hunt/death-clip.js src/hunt-view/death-playback.js src/shell/death-replay.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const ANSWER = JSON.parse(readFileSync(join(ROOT, 'tests/death-replay.fixture.json'), 'utf8'));
const js = JSON.stringify;

/* a save of the engine's own shape: two heroes, two monsters, seat 0 dead at 40 s and again (seat 1) at `second` */
const saved = (second) => ({
  settledTo: 90000, world: null, units: { 1: ['hero', 100, 90], 2: ['hero', 80, 80], 9: ['wolf', 50, 50], 10: ['wolf', 50, 50] },
  track: [{ u: 1, x: 1, y: 1, atMs: 0 }, { u: 2, x: 2, y: 1, atMs: 0 }, { u: 9, x: 5, y: 1, atMs: 0 }, { u: 9, x: 4, y: 1, atMs: 20000 }, { u: 10, x: 8, y: 1, atMs: 30000 }],
  events: [{ type: 'dmg', u: 9, t: 1, amount: 40, atMs: 5000 }, { type: 'loot', u: 1, item: 'rune_scythe', qty: 1, atMs: 21000 }, { type: 'dmg', u: 1, t: 9, amount: 7, atMs: 22000, gold: 5, bag: 3, rule: 2 },
    { type: 'xp', u: 1, amount: 900, atMs: 23000 }, { type: 'dmg', u: 9, t: 1, amount: 50, atMs: 40000 }, { type: 'kill', u: 9, t: 1, atMs: 40000 }, { type: 'kill', u: 9, t: 2, atMs: second }],
  members: [{ key: 'a', summary: { unitIdEver: 1 }, hunt: { hints: { death: [40000] } } }, { key: 'b', summary: { unitIdEver: 2 }, hunt: { hints: { death: [second] } } }],
});
const MEMBERS = [{ key: 'a', seat: 0, _weaponType: 'sword', hero: { role: 'tank' } }, { key: 'b', seat: 1, _weaponType: 'staff', hero: { role: 'healer' } }];

/* an element as src/render/paint.js writes to it */
const el = () => ({ hidden: true, disabled: false, textContent: '', dataset: {} });

async function pure(base) {
  const from = (p) => import(pathToFileURL(join(base, p)).href);
  const fails = [], say = (ok, what) => { if (!ok) fails.push(what); };
  const C = await from('src/core/hunt/death-clip.js'), P = await from('src/hunt-view/death-playback.js');

  /* ── RP-HOLDS ── */
  const one = C.clipsOf(saved(60000), MEMBERS), two = C.clipsOf(saved(80000), MEMBERS);
  const lastOf = (c) => Math.max(...c.data.events.map((e) => c.from + e[1]), ...c.data.steps.filter((_, i) => i % 4 === 3).map((at) => c.from + at));
  say(js(one.map((c) => [c.from, c.at, c.to, c.data.deaths.length])) === js([[10000, 40000, 42000, 1], [30000, 60000, 62000, 1]]) && one.every((c) => lastOf(c) <= c.to),
    'RP-HOLDS: deaths 20 s apart have a clip each, none past two seconds after its own, got ' + js(one.map((c) => [c.from, c.at, c.to, lastOf(c)])));
  const both = C.clipsOf(saved(40000), MEMBERS);
  say(both.length === 1 && both[0].data.deaths.length === 2, 'RP-HOLDS: two heroes that fall in one instant share one clip, got ' + js(both.map((c) => [c.at, c.data.deaths])));
  const text = js(one[0].data);
  say(!/loot|xp|gold|bag|rule|scythe/.test(text) && text.includes('"amount":7'), 'RP-HOLDS: a clip holds the blows and no loot, XP, gold, stock or rule: ' + text.slice(0, 300));
  say(one[0].data.units[1][2] === 50, 'RP-HOLDS: a hero wounded before the clip opens at the HP it had, 50, got ' + js(one[0].data.units[1]));
  say(js(one[0].data.heroes) === js({ 1: [0, 'sword', 'tank'], 2: [1, 'staff', 'healer'] }), 'RP-HOLDS: each hero with its seat, weapon and role, got ' + js(one[0].data.heroes));
  say(C.clipsOf({ ...saved(60000), members: [{ key: 'a', summary: { unitIdEver: 1 }, hunt: { hints: {} } }] }, MEMBERS).length === 0, 'RP-HOLDS: a save nobody died in has no clip');
  say(C.openClip({ ...one[0].data, v: 99 }, 0, 1) === null, 'RP-HOLDS: a clip of another version is not read');

  const { keepDeaths } = await from('supabase/functions/hr-accrue/death-replay.js'), puts = [];
  for (const tower_floor of [null, 7]) await keepDeaths(async (_, [id]) => { puts.push(id); }, { inst: { id: tower_floor ? 'climb' : 'hunt', tower_floor }, members: MEMBERS }, saved(60000));
  say(js(puts) === '["hunt"]', 'RP-HOLDS: a hunt\'s death is kept and a climb\'s knockout is not, kept ' + js(puts));

  /* ── RP-PLAYS and RP-CLOCK ── */
  let t = 5000;
  const clips = await P.readClips(ANSWER), film = P.createPlayback(ANSWER, clips, { clock: () => t }), cs = film.character;
  const frame = () => { const n = cs.now(); cs.liveAdvance(n); cs.timeline.advance(n); return n; };
  const units = () => cs.timeline.units().sort((a, b) => a - b), hp = (u) => (cs.timeline.hpAt(u, film.at()) || {}).hp;
  const heroes = Object.entries(clips[0].heroes), dead = Number(heroes.find(([, [seat]]) => seat === ANSWER.seats.find((s) => s.died).seat)[0]);
  const came = new Map(); for (const s of clips[0].track) if (!came.has(s.u)) came.set(s.u, s.atMs - clips[0].fromMs);
  frame();
  say(heroes.every(([u]) => hp(Number(u)) > 0), 'RP-PLAYS: every hero stands as it opens: ' + heroes.map(([u]) => hp(Number(u))));
  const early = units().filter((u) => came.get(u) > 0);
  say([...came.values()].some((v) => v > 5000) && !early.length, 'RP-PLAYS: a monster still to come is drawn at the start: ' + js(early));
  const falls = []; cs.timeline.subscribe((ev) => { if (ev.type === 'kill' && ev.t === dead) falls.push(film.at()); });
  let mid = null;
  while (film.playing()) { t += 100; const n = frame(); if (n >= 15000 && mid === null) mid = js([n, units().map((u) => [u, hp(u), cs.timeline.positionAt(u, n)])]); if (t > 90000) break; }
  say(film.at() === film.length && hp(dead) === 0 && heroes.every(([u]) => Number(u) === dead || hp(Number(u)) > 0), 'RP-PLAYS: it ends with the hero that fell at 0 HP and the rest standing: ' + js([film.at(), film.length, hp(dead)]));
  say(falls.length === 1 && Math.abs(falls[0] - film.diedAt) <= 100, 'RP-PLAYS: the hero falls once, at the death on the line: ' + js([falls, film.diedAt]));
  const session = cs.read('hunt').session_id;
  film.seek(15000); film.pause(); frame();
  say(js([15000, units().map((u) => [u, hp(u), cs.timeline.positionAt(u, 15000)])]) === mid && cs.read('hunt').session_id !== session, 'RP-CLOCK: moved back it shows what it showed there the first time, as a new run');
  t += 5000; say(frame() === 15000, 'RP-CLOCK: a paused replay moved to ' + film.at());
  film.play(); film.setRate(0.5); t += 200; say(frame() === 15100, 'RP-CLOCK: 200 ms at half speed is 100, got ' + (film.at() - 15000));
  film.setRate(1); t += 60000; say(frame() - 15100 <= 250, 'RP-CLOCK: a page asleep for a minute skipped ' + (film.at() - 15100) + ' ms');

  /* ── RP-PRESS ── */
  const W = await from('src/shell/death-replay.js');
  let wrote = 0;
  const attrs = { getAttribute(k) { return this.dataset[k.slice(5)] ?? null; }, setAttribute(k, v) { wrote++; this.dataset[k.slice(5)] = v; } };
  const button = Object.assign(el(), { dataset: {} }, attrs), box = Object.assign(el(), { querySelector: () => button }), root = { querySelector: (s) => (s === '.hsum-why' ? box : null) };
  const asked = []; let reply = {};
  const ctx = { account: { server: { rpc: async (fn, a) => { asked.push([fn, a.p_session]); return reply; } } }, refresh() {} };
  const shows = async (id, died, ans, hunt = 'krells_hold') => {
    const cur = { id, hunt, report: { died: died ? [1] : [], deaths: [] } };
    reply = ans;
    /* the report's own order: "Why did we die?" (./why-died.mjs) shows its block when it has something to say or the replay stands in it */
    const paint = () => { box.hidden = !W.watchStands(cur, [cur]); W.patchWatch(ctx, root, cur, [cur]); };
    paint(); await null; await null; await null; await null; paint();
    wrote = 0; paint(); if (wrote) say(false, 'RP-PRESS: a repaint that changes nothing wrote ' + wrote + ' attributes');
    return !button.hidden && !box.hidden;
  };
  const yes = { ok: true, status: 200, body: { ...ANSWER, ok: true } }, no = { ok: true, status: 200, body: { ok: false, error: 'rate_limited' } };
  say(await shows('s1', true, yes) && asked.length === 1 && asked[0][0] === 'hr_death_replay' && asked[0][1] === 's1', 'RP-PRESS: a death with a replay shows the press after one ask, got ' + js(asked));
  say(await shows('s1', true, yes) && asked.length === 1, 'RP-PRESS: the same report asks once');
  say(await shows('s2', true, yes, 'the_burning_tower'), "RP-PRESS: the Tower's death shows it, where \"Why did we die?\" does not stand");
  say(!(await shows('s3', false, yes)) && asked.length === 2, 'RP-PRESS: a hunt nobody died in asks nothing and shows none');
  say(!(await shows('s4', true, no)), 'RP-PRESS: a death with no replay shows none');
  say(!(await shows('s5', true, { ok: false, status: 404, body: null })) && !(await shows('s6', true, yes)) && asked.length === 4, 'RP-PRESS: a server without replays is asked no more');
  say(/patchWhy\(root, cur, parts, watchStands\(cur, parts\)\)/.test(readFileSync(join(base, 'src/shell/windows/hunt-summary.js'), 'utf8')), "RP-PRESS: the report does not keep the block open for a replay that stands in it alone");
  return fails;
}

const MUTANTS = [
  ['a climb keeps its knockout', 'supabase/functions/hr-accrue/death-replay.js', 'if (Number.isInteger(plan.inst.tower_floor)) return;', ''],
  ['every field of a blow is kept', 'src/core/hunt/death-clip.js', 'Object.fromEntries(keep.filter((k) => e[k] !== undefined && e[k] !== null).map((k) => [k, e[k]]))', '{ ...e }'],
  ['a clip runs to the end of the save', 'src/core/hunt/death-clip.js', 'Math.min(out.settledTo, at + CLIP_TAIL_MS)', 'out.settledTo'],
  ['a wounded hero opens whole', 'src/core/hunt/death-clip.js', 'if (t < at) hp += d;', ''],
  ['every monster stands from the start', 'src/hunt-view/death-playback.js', 'steps[si].atMs <= t)', 'true)'],
  ['moving back keeps the last run', 'src/hunt-view/death-playback.js', 'if (ms < at) begin(ms); else {', '{'],
  ['a page asleep plays on', 'src/hunt-view/death-playback.js', 'Math.min(STALL_MS, Math.max(0, t - last))', 'Math.max(0, t - last)'],
  ['the press stands with no replay', 'src/shell/death-replay.js', "!!ASKED.get(session) && typeof ASKED.get(session) === 'object'", 'ASKED.has(session)'],
  ['every paint asks', 'src/shell/death-replay.js', 'if (session && !ASKED.has(session)) ask', 'if (session) ask'],
  ["the Tower's block stays shut", 'src/shell/windows/hunt-summary.js', 'patchWhy(root, cur, parts, watchStands(cur, parts))', 'patchWhy(root, cur, parts)'],
  ['every paint writes its session again', 'src/shell/death-replay.js', "attr(button, 'data-session', has ? session : '');", "button.setAttribute('data-session', has ? session : '');"],
];

process.exitCode = await runPureGuard({ guard: 'tests/death-replay.mjs', green: 'a real death plays from its clip to the fall, and its press shows only where there is one',
  pure, mutants: MUTANTS, copy: ['supabase/functions'], mutate: process.argv.includes('--mutate') });
