#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/party-sweep/sweep.mjs — HUNDREDS OF RANDOM PARTIES, LEVEL 1 TO 150, PLAYED ON THE REAL ENGINE (Tyler, 2026-12-24:
// "speedy playthroughs done on like 500 different lvl 1-150 parties ... random traits etc").
//
//   node tools/balance-program/party-sweep/sweep.mjs --n 500 --out /tmp/sweep.jsonl              the whole sweep (seed 1, 4 hours a party)
//        [--seed 1] [--hours 4] [--workers <cpus>] [--shard 2/4] [--only 3,17,42] [--dice 0,1]
//   ... --with '{"without":"traits"}'     the same parties with one thing changed, on the same dice (plan.mjs partyOf `over`)
//   ... --jobs jobs.json                  a list [{ i, dice?, over?, tag? }] in place of 0..n-1: the paired readings
//   node tools/balance-program/party-sweep/report.mjs /tmp/sweep.jsonl                           what the sweep says
//   node tools/balance-program/party-sweep/sweep.mjs --selftest                                  the generator's rules, no hunt played
//
// The party is plan.mjs's; the hunt is tools/balance-sim/cell.mjs's: the settle the world runs, the real death rule, each hero held at its Level so
// a line reads one Level. --out is resumed: a line already in it is not played again. One line a hunt, the party and its numbers.
// mutant-anchors: none — --selftest plants its illegal heroes into parties in memory; no tracked file is patched
// Exit 0 ran · 1 a hunt threw, or a rule of the generator broke · 2 harness.
// ════════════════════════════════════════════════════════════════════════
// ci-step: economy-selftests | Party sweep - every random party is one the game allows, and a planted illegal hero is caught
// ci-run: node tools/mutant-gate.mjs node tools/balance-program/party-sweep/sweep.mjs --selftest
import { fork } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadPlan, WEAPON_OF, MAX_LEVEL } from './plan.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '..', '..', '..'), H = 3600000;
const argv = process.argv.slice(2);
const arg = (k, d = null) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

/* ── one hunt's line ── */
export const SETTLE = 0.35;   // the share of the hunt the pay and the step are not read in: the climb to where the party holds
async function reader() {
  const { hoursForLevel } = await imp('src/core/hunt/danger.js'), { charXpForLevel } = await imp('src/core/xp.js'), { depthAt } = await imp('src/core/bands.js');
  const table = (L) => (charXpForLevel(L + 1) - charXpForLevel(L)) / hoursForLevel(L);
  const r = (x, d = 3) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
  return (p, res, hours, ms) => {
    const log = (res.party.danger || []).map(([, at, step, to, low, why]) => ({ at, step, to, low, why })), end = hours * H, from = end * SETTLE;
    let s = 0, t = 0, at = 0, cur = p.start;
    const span = (a, b, x) => { const lo = Math.max(a, from), hi = Math.min(b, end); if (hi > lo) { s += x * (hi - lo); t += hi - lo; } };
    for (const e of log) { span(at, e.at, cur); at = e.at; cur = e.to; }
    span(at, Math.max(at, res.party.hours * H), cur);
    const held = t ? s / t : cur, whys = {};
    for (const e of log) whys[e.why] = (whys[e.why] || 0) + 1;
    const heroes = res.heroes.map((h) => {
      const tr = h.xpTrace || [], a = tr.filter((e) => e[0] <= from).pop() || [0, 0, 0], b = tr[tr.length - 1] || a, hrs = b[2] - a[2];
      return { pay: hrs > 0.05 ? r((b[1] - a[1]) / hrs / table(h.level)) : null, net: h.raw.wallHours > 0 ? r((h.raw.levelXp - h.raw.xpLostLevel) / h.raw.wallHours / table(h.level)) : null, hours: h.hours, dps: h.dps, taken: h.takenPerH, hp: h.maxHp,
        heal: h.healOutPerH, gold: h.incomePerH, coin: h.coinPerH, rares: h.raresPerH, store: h.storePerH, deaths: h.deaths, ended: h.ended, killers: h.killers, casts: h.castsPerH, under30: h.hpUnder.p30, landed: h.landedPct,
        held: h.traits ? h.traits.held : null, events: h.traits ? h.traits.events : null };
    });
    const bad = [];
    const walk = (x, path) => { if (typeof x === 'number' && !Number.isFinite(x)) bad.push(path); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, path + '.' + k); };
    walk(res.party, 'party'); walk(res.heroes.map((h) => h.raw), 'raw');
    return { held: r(held, 1), depth: depthAt(p.ground, Math.round(held)), max: Math.max(p.start, ...log.map((e) => e.to)), pulls: log.length, whys, hours: r(res.party.hours, 2), kills: res.party.killsPerH, ttk: res.party.ttkS,
      gaps: res.party.killGaps, firstDeath: (() => { const e = log.find((x) => x.low <= 0); return e ? r(e.at / H, 2) : null; })(), heroes, bad, ms };
  };
}

async function worker() {
  const { loadCellRunner } = await imp('tools/balance-sim/cell.mjs'), R = await loadCellRunner(ROOT), P = await loadPlan(ROOT), read = await reader();
  process.on('message', (j) => {
    const t = Date.now();
    try {
      const p = P.partyOf(j.seed, j.i, j.n, j.over || {}), cell = P.cellOf(p, { hours: j.hours, seedBase: 7000 + j.dice }), res = R.runCell(cell);
      const kept = { ...p, heroes: p.heroes.map(({ skills, ...h }) => ({ ...h, main: Math.max(skills.melee, skills.ranged, skills.magic) })) };
      process.send({ key: j.key, i: j.i, dice: j.dice, ...(j.tag ? { tag: j.tag } : {}), ...(j.over ? { over: j.over } : {}), party: kept, out: read(p, res, j.hours, Date.now() - t) });
    } catch (e) { process.send({ key: j.key, i: j.i, dice: j.dice, ...(j.over ? { over: j.over } : {}), error: String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ') }); }
  });
  process.send({ ready: true });
}

async function main() {
  const n = Number(arg('n', 500)), seed = Number(arg('seed', 1)), hours = Number(arg('hours', 4)), workers = Number(arg('workers', availableParallelism())), out = arg('out');
  if (!out) { console.error('sweep: --out <file.jsonl> is where the lines go'); process.exit(2); }
  const [k, of] = arg('shard', '1/1').split('/').map(Number), over = arg('with') ? JSON.parse(arg('with')) : null, dice = arg('dice', '0').split(',').map(Number);
  const list = arg('jobs') ? JSON.parse(readFileSync(arg('jobs'), 'utf8')) : (arg('only') ? arg('only').split(',').map(Number) : Array.from({ length: n }, (_, i) => i)).flatMap((i) => dice.map((d) => ({ i, dice: d, ...(over ? { over } : {}) })));
  const jobs = list.map((j) => ({ seed, n, hours, dice: 0, ...j })).map((j) => ({ ...j, key: [seed, n, hours, j.i, j.dice, j.over ? JSON.stringify(j.over) : ''].join('|') })).filter((_, x) => x % of === k - 1);
  const done = new Set(existsSync(out) ? readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => !l.error).map((l) => l.key) : []);
  const queue = jobs.filter((j) => !done.has(j.key)), total = queue.length, t0 = Date.now();
  let played = 0, threw = 0;
  await Promise.all(Array.from({ length: Math.min(workers, total) }, () => new Promise((finish) => {
    const w = fork(fileURLToPath(import.meta.url), ['--worker'], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    let cur = null;
    const feed = () => { cur = queue.shift() || null; if (cur) w.send(cur); else w.kill(); };
    w.on('message', (m) => {
      if (m.ready) { feed(); return; }
      appendFileSync(out, JSON.stringify(m) + '\n');
      played++; if (m.error) { threw++; console.error('THREW ' + m.key + ' ' + m.error); }
      if (played % 20 === 0 || played === total) { const s = (Date.now() - t0) / 1000; console.error('[' + played + '/' + total + '] ' + Math.round(s) + ' s, about ' + Math.round((s / played) * (total - played)) + ' s left'); }
      feed();
    });
    w.on('exit', () => { if (cur) { threw++; appendFileSync(out, JSON.stringify({ key: cur.key, i: cur.i, dice: cur.dice, error: 'the worker exited in this hunt' }) + '\n'); } finish(); });
  })));
  console.log('party sweep: ' + played + ' hunts played (' + done.size + ' were in the file), ' + threw + ' threw, ' + Math.round((Date.now() - t0) / 1000) + ' s');
  process.exit(threw ? 1 : 0);
}

async function selftest() {
  const P = await loadPlan(ROOT), R = await imp('src/core/roads.js'), AB = await imp('src/data/abilities.js'), N = 150, bad = [], seen = { styles: new Set(), sizes: new Set(), grounds: new Set() };
  /* the rules a party must keep; answers what it breaks */
  const faults = (p) => p.heroes.flatMap((h) => {
    const w = WEAPON_OF[h.style], out = [], b = R.cleanBuild({ ...h.learned.weapons[w], weapon: w, hearth: h.learned.hearth, favored: h.learned.favored });
    if (!(h.level >= 1 && h.level <= MAX_LEVEL)) out.push('Level ' + h.level);
    for (const why of R.buildProblems(b, h.level)) out.push('Talents: ' + why);
    for (const m of h.moves) if (!AB.ABILITIES[m].disciplines.includes(w)) out.push(m + ' is not a ' + w + ' ability');
    if (new Set(h.moves).size !== h.moves.length) out.push('an ability twice');
    const keys = h.traits.map((t) => P.TRAITS[t.id].key);
    if (new Set(keys).size !== keys.length) out.push('two Traits of one key');
    for (const [slot, id] of Object.entries(h.kit)) if (!P.K.ITEMS[id]) out.push('no item ' + id + ' in ' + slot);
    return out;
  });
  const parties = Array.from({ length: N }, (_, i) => P.partyOf(3, i, N));
  parties.forEach((p) => { for (const f of faults(p)) bad.push(p.id + ': ' + f); seen.sizes.add(p.size); seen.grounds.add(p.ground); for (const h of p.heroes) seen.styles.add(h.style); });
  if (JSON.stringify(P.partyOf(3, 7, N)) !== JSON.stringify(parties[7])) bad.push('the same seed made another party');
  if (JSON.stringify(P.partyOf(4, 7, N)) === JSON.stringify(parties[7])) bad.push('another seed made the same party');
  if (seen.styles.size !== Object.keys(WEAPON_OF).length) bad.push('a weapon type no party holds');
  if (seen.sizes.size !== 4) bad.push('a party size never drawn');
  for (const g of P.grounds) if (g.from <= MAX_LEVEL && !seen.grounds.has(g.id)) bad.push('no party hunts ' + g.id);
  /* the check bites: a party broken on purpose is refused */
  const plant = (f) => { const p = structuredClone(parties.find((x) => x.level > 60)); f(p.heroes[0]); return faults(p).length > 0; };
  if (!plant((h) => { h.moves.push(h.style === 'mage' ? 'challenge' : 'fireball'); })) bad.push('a stranger\'s ability passed');
  if (!plant((h) => { h.level = 5; })) bad.push('a Level 5 hero with a Level 60 build passed');
  if (!plant((h) => { h.moves.push(h.moves[0]); })) bad.push('a doubled ability passed');
  for (const b of bad.slice(0, 20)) console.error('RED ' + b);
  console.log(bad.length ? 'party sweep: ' + bad.length + ' faults' : 'party sweep: ' + N + ' parties, every one legal, every weapon type, size and open ground met');
  process.exit(bad.length ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await (argv.includes('--worker') ? worker() : argv.includes('--selftest') ? selftest() : main());
