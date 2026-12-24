#!/usr/bin/env node
// tools/balance-program/party-sweep/report.mjs — WHAT A PARTY SWEEP SAYS (sweep.mjs writes the lines; nothing is played here).
//
//   node tools/balance-program/party-sweep/report.mjs sweep.jsonl [more.jsonl ...] [--json out.json]
//   node tools/balance-program/party-sweep/report.mjs --pairs base.jsonl changed.jsonl      the paired readings: each hunt against the same party, same dice, unchanged
//
// PAY is Level XP an hour over the hours table at the hero's Level (1.00: the pace the game is built on), read after the climb. An EFFECT is read
// two ways, and only the second is proof. The sweep's own: the residual of log pay (a party) or log damage (a hero) once the Level, ground,
// size, stance, gear and weapon types are taken out, for those with the thing against those without; 500 random parties find what is far off,
// not a few percent. The paired one: the same party on the same dice with that one thing changed.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const read = (f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);
const sd = (v) => { const m = mean(v); return v.length > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)) : NaN; };
const q = (v, p) => { const s = v.slice().sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const f = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '-');
const group = (xs, by) => { const m = new Map(); for (const x of xs) { const k = by(x); if (k === null || k === undefined) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
export const bandOf = (L) => { const lo = Math.min(141, Math.floor((L - 1) / 10) * 10 + 1); return String(lo).padStart(3) + '-' + (lo + 9); };
/** A party's pay, deaths taken back: every hero's net pace over the hours the hunt offered, averaged. */
export const netOf = (l) => mean(l.out.heroes.map((h) => h.net).filter(Number.isFinite));
export const payOf = (l) => mean(l.out.heroes.map((h) => h.pay).filter(Number.isFinite));

/* residuals of y on dummy columns (ridge, normal equations: a few dozen columns) */
function residuals(rows, y, cols) {
  const names = [...new Set(rows.flatMap((r) => Object.keys(cols(r))))], X = rows.map((r) => { const c = cols(r); return [1, ...names.map((n) => c[n] || 0)]; }), k = names.length + 1;
  const A = Array.from({ length: k }, (_, i) => Array.from({ length: k + 1 }, (_, j) => (j === k ? X.reduce((s, x, n) => s + x[i] * y[n], 0) : X.reduce((s, x) => s + x[i] * x[j], 0) + (i === j && i ? 0.5 : 0))));
  for (let i = 0; i < k; i++) { const p = A[i][i] || 1e-9; for (let j = i; j <= k; j++) A[i][j] /= p; for (let r = 0; r < k; r++) if (r !== i && A[r][i]) { const m = A[r][i]; for (let j = i; j <= k; j++) A[r][j] -= m * A[i][j]; } }
  return X.map((x, n) => y[n] - x.reduce((s, v, i) => s + v * A[i][k], 0));
}
function effect(withIt, without) {
  const a = mean(withIt), b = mean(without), se = Math.sqrt(sd(withIt) ** 2 / withIt.length + sd(without) ** 2 / without.length);
  return { pct: 100 * (Math.exp(a - b) - 1), t: (a - b) / se, n: withIt.length };
}

function sweep(files, json) {
  const all = files.flatMap(read), threw = all.filter((l) => l.error), lines = all.filter((l) => l.out), out = { hunts: lines.length, threw: threw.length };
  console.log(lines.length + ' hunts, ' + lines.reduce((a, l) => a + l.party.size, 0) + ' heroes, ' + f(lines.reduce((a, l) => a + l.out.heroes.reduce((x, h) => x + h.hours, 0), 0), 0) + ' hero-hours; ' + threw.length + ' threw');
  for (const l of threw) console.log('  THREW ' + l.key + ' ' + l.error);
  const broken = lines.filter((l) => l.out.bad.length);
  for (const l of broken) console.log('  NOT A NUMBER ' + l.key + ' ' + l.out.bad.slice(0, 4).join(', '));

  const table = (title, by, xs = lines) => {
    console.log('\n' + title.padEnd(16) + 'hunts  pay p10  p50  p90   net p50  Depth p50  a death %  deaths/100 hero-h  gold/h p50 (after the store)');
    const rows = [];
    for (const [k, v] of [...group(xs, by)].sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1))) {
      const pays = v.map(payOf).filter(Number.isFinite), hh = v.reduce((a, l) => a + l.out.heroes.reduce((x, h) => x + h.hours, 0), 0), dead = v.reduce((a, l) => a + l.out.heroes.reduce((x, h) => x + h.deaths, 0), 0);
      const row = { group: String(k), n: v.length, p10: q(pays, 0.1), p50: q(pays, 0.5), p90: q(pays, 0.9), net: q(v.map(netOf), 0.5), depth: q(v.map((l) => l.out.depth), 0.5), died: 100 * mean(v.map((l) => (l.out.heroes.some((h) => h.deaths) ? 1 : 0))), rate: (100 * dead) / hh,
        gold: q(v.map((l) => mean(l.out.heroes.map((h) => h.gold - h.store))), 0.5) };
      rows.push(row);
      console.log(String(k).padEnd(16) + String(v.length).padStart(5) + f(row.p10).padStart(9) + f(row.p50).padStart(6) + f(row.p90).padStart(6) + f(row.net).padStart(9) + f(row.depth, 0).padStart(10) + f(row.died, 0).padStart(11) + f(row.rate, 1).padStart(15) + f(row.gold, 0).padStart(14));
    }
    out[title] = rows;
  };
  table('Level', (l) => bandOf(l.party.level));
  table('ground', (l) => l.party.ground);
  table('stance', (l) => l.party.risk);
  table('size', (l) => l.party.size);
  table('gear', (l) => l.party.gear);
  const tank = (l) => l.party.heroes.some((h) => h.style === 'tank'), heal = (l) => l.party.heroes.some((h) => h.style === 'healer');
  table('4: tank, healer', (l) => (l.party.size === 4 ? (tank(l) ? 'tank' : 'no tank') + (heal(l) ? '+heal' : '') : null));
  table('alone', (l) => (l.party.size === 1 ? l.party.heroes[0].style : null));
  table('stance x tank', (l) => (l.party.size > 1 ? l.party.risk + (tank(l) ? ' tank' : ' none') : null));

  /* ── what a player would call broken ── */
  const odd = [];
  for (const l of lines) {
    const pay = payOf(l), why = [];
    if (!(pay > 0.4)) why.push('pay ' + f(pay));
    if (l.out.heroes.some((h) => h.deaths)) why.push('died ' + l.out.heroes.reduce((a, h) => a + h.deaths, 0) + ' of ' + l.party.size + ' at h ' + l.out.firstDeath);
    const gap = l.out.gaps && l.out.gaps.top[0] ? l.out.gaps.top[0][0] : 0;
    if (gap > 300 || (l.out.gaps && l.out.gaps.tailS > 300 && !l.out.heroes.some((h) => h.deaths))) why.push('no kill for ' + Math.max(gap, l.out.gaps.tailS) + ' s');
    l.out.heroes.forEach((h, i) => { if (h.dps < 0.05 && h.hours > 0.5) why.push(l.party.heroes[i].style + ' dealt no damage'); });
    if (mean(l.out.heroes.map((h) => h.gold - h.store)) < 0) why.push('loses gold');
    if (l.out.heroes.some((h) => Object.keys(h.ended).some((k) => k !== 'died'))) why.push('ended: ' + [...new Set(l.out.heroes.flatMap((h) => Object.keys(h.ended)))].join(','));
    if (why.length) odd.push({ i: l.i, dice: l.dice, why, pay, line: l });
  }
  console.log('\nODD HUNTS (' + odd.length + ')');
  for (const o of odd.sort((a, b) => a.pay - b.pay)) { const p = o.line.party; console.log('  ' + p.id.padEnd(8) + ' L' + String(p.level).padEnd(4) + p.ground.padEnd(20) + p.risk.padEnd(8) + p.gear.padEnd(4) + p.heroes.map((h) => h.style).join('+').padEnd(34) + ' ' + o.why.join('; ')); }
  out.odd = odd.map(({ line, ...o }) => o);

  /* ── effects over the sweep ── */
  const base = (l) => ({ ['g:' + l.party.ground]: 1, ['r:' + l.party.risk]: 1, ['n:' + l.party.size]: 1, L: l.party.level / 150, ['b:' + bandOf(l.party.level)]: 1 });
  const ok = lines.filter((l) => payOf(l) > 0);
  const heroes = ok.flatMap((l) => l.party.heroes.map((h, i) => ({ l, h, o: l.out.heroes[i] }))).filter((x) => x.o.dps > 0.05);
  const partyRes = residuals(ok, ok.map((l) => Math.log(payOf(l))), (l) => { const c = base(l); for (const h of l.party.heroes) { c['s:' + h.style] = (c['s:' + h.style] || 0) + 1 / l.party.size; c['w:' + h.gear] = (c['w:' + h.gear] || 0) + 1 / l.party.size; } return c; });
  const resOf = new Map(ok.map((l, i) => [l, partyRes[i]]));
  const dpsRes = residuals(heroes, heroes.map((x) => Math.log(x.o.dps)), (x) => ({ ...base(x.l), ['s:' + x.h.style]: 1, ['sl:' + x.h.style]: x.h.level / 150, ['w:' + x.h.gear]: 1 }));
  heroes.forEach((x, i) => { x.res = dpsRes[i]; });
  const things = new Map(), has = (x) => [...x.h.moves.map((m) => 'ability ' + m), 'road ' + x.h.road, 'bar ' + x.h.bar, ...(x.h.signature ? ['signature ' + x.h.signature] : []), ...x.h.traits.map((t) => 'trait ' + t.id),
    ...(x.h.learned ? Object.values(x.h.learned.weapons).flatMap((w) => [...Object.values(w.picks).map((t) => 'talent ' + t), ...Object.entries(w.steps).filter(([, n]) => n === 12).map(([r]) => 'vow of ' + r)]) : []), ...(x.h.learned && x.h.learned.favored ? ['favored ' + x.h.learned.favored] : [])];
  for (const x of heroes) for (const t of new Set(has(x))) { if (!things.has(t)) things.set(t, new Set()); things.get(t).add(x); }
  out.effects = [];
  for (const [t, xs] of things) {
    /* against the heroes of the same weapon types without it */
    const styles = new Set([...xs].map((x) => x.h.style)), rest = heroes.filter((x) => styles.has(x.h.style) && !xs.has(x));
    if (xs.size < 12 || rest.length < 12) continue;
    const d = effect([...xs].map((x) => x.res), rest.map((x) => x.res)), p = effect([...xs].map((x) => resOf.get(x.l)), rest.map((x) => resOf.get(x.l)));
    out.effects.push({ thing: t, n: xs.size, damage: d.pct, damageT: d.t, pay: p.pct, payT: p.t });
  }
  console.log('\nTHE LOUDEST EFFECTS (own damage and party pay against the same weapon types without it; t past 3 is worth a paired reading)');
  for (const e of out.effects.filter((x) => Math.abs(x.damageT) > 3 || Math.abs(x.payT) > 3).sort((a, b) => b.damage - a.damage)) console.log('  ' + e.thing.padEnd(34) + String(e.n).padStart(4) + '   damage ' + f(e.damage, 0).padStart(4) + '% (t ' + f(e.damageT, 1) + ')   pay ' + f(e.pay, 0).padStart(4) + '% (t ' + f(e.payT, 1) + ')');

  /* ── what is worn or barred and does nothing ── */
  const casts = [...group(heroes.flatMap((x) => x.h.moves.map((m) => ({ m, n: x.o.casts[m] || 0, size: x.l.party.size }))), (c) => c.m)].map(([m, v]) => ({ m, n: v.length, p50: q(v.map((c) => c.n), 0.5), idle: 100 * mean(v.map((c) => (c.n < 5 ? 1 : 0))) })).sort((a, b) => b.idle - a.idle);
  console.log('\nABILITIES, casts an hour (median) and the share of heroes who cast it under 5 times an hour');
  for (const c of casts) console.log('  ' + c.m.padEnd(20) + String(c.n).padStart(4) + f(c.p50, 0).padStart(6) + f(c.idle, 0).padStart(6) + '%');
  out.casts = casts;
  const CH = ['offense', 'defense', 'heal'], holds = new Map();
  for (const x of heroes) for (const t of x.h.traits) { let held = 0, ev = 0; for (const c of CH) { const n = (x.o.held || {})[c + ':' + t.id]; if (n) { held += n; ev += x.o.events[c]; } } const m = holds.get(t.id) || holds.set(t.id, { id: t.id, n: 0, shares: [] }).get(t.id); m.n++; m.shares.push({ style: x.h.style, share: ev ? held / ev : 0 }); }
  console.log('\nTRAITS, the share of hits (blows, blows taken, heals) each held on, and the share of its wearers it held under 2% for');
  out.traits = [...holds.values()].map((m) => ({ id: m.id, n: m.n, mean: mean(m.shares.map((s) => s.share)), dead: 100 * mean(m.shares.map((s) => (s.share < 0.02 ? 1 : 0))), best: [...group(m.shares, (s) => s.style)].filter(([, v]) => v.length >= 3).map(([s, v]) => [s, mean(v.map((y) => y.share))]).sort((a, b) => b[1] - a[1])[0] || null })).sort((a, b) => a.mean - b.mean);
  for (const t of out.traits) console.log('  ' + t.id.padEnd(24) + String(t.n).padStart(4) + f(100 * t.mean, 0).padStart(6) + '%' + f(t.dead, 0).padStart(6) + '%' + (t.best ? '   best on ' + t.best[0] + ' ' + f(100 * t.best[1], 0) + '%' : ''));
  if (json) writeFileSync(json, JSON.stringify(out, null, 1) + '\n');
}

/* the paired readings: `changed` lines against `base` lines of the same party and dice; one row a change (its tag, else its `over`) */
export function pairs(base, changed) {
  const at = new Map(base.filter((l) => l.out && !l.over).map((l) => [l.i + '|' + l.dice, l])), rows = [];
  for (const [k, v] of group(changed.filter((l) => l.out && l.over), (l) => l.tag || JSON.stringify(l.over))) {
    const d = v.map((l) => ({ a: at.get(l.i + '|' + l.dice), b: l })).filter((x) => x.a), deaths = (l) => l.out.heroes.reduce((s, h) => s + h.deaths, 0);
    if (!d.length) continue;
    const by = group(d, (x) => x.b.i), log = [...by.values()].map((xs) => mean(xs.map((x) => Math.log(payOf(x.b) / payOf(x.a))).filter(Number.isFinite))).filter(Number.isFinite);
    rows.push({ change: k, parties: by.size, hunts: d.length, pay: 100 * (Math.exp(mean(log)) - 1), se: (100 * sd(log)) / Math.sqrt(log.length), net: 100 * (d.reduce((s, x) => s + netOf(x.b), 0) / d.reduce((s, x) => s + netOf(x.a), 0) - 1), depth: mean(d.map((x) => x.b.out.depth - x.a.out.depth)), step: mean([...by.values()].map((xs) => mean(xs.map((x) => x.b.out.held - x.a.out.held)))), stepSe: sd([...by.values()].map((xs) => mean(xs.map((x) => x.b.out.held - x.a.out.held)))) / Math.sqrt(by.size), deathsBase: d.reduce((s, x) => s + deaths(x.a), 0), deaths: d.reduce((s, x) => s + deaths(x.b), 0) });
  }
  return rows.sort((a, b) => b.pay - a.pay);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2), j = argv.indexOf('--json'), json = j >= 0 ? argv.splice(j, 2)[1] : null;
  if (argv[0] === '--pairs') {
    const rows = pairs(read(argv[1]), argv.slice(2).flatMap(read));
    console.log('change'.padEnd(52) + 'parties hunts   pay %   +-   net %   step    +-  Depth   deaths (as built -> changed)');
    for (const r of rows) console.log(r.change.slice(0, 50).padEnd(52) + String(r.parties).padStart(5) + String(r.hunts).padStart(7) + f(r.pay, 1).padStart(9) + f(r.se, 1).padStart(6) + f(r.net, 1).padStart(8) + f(r.step, 1).padStart(7) + f(r.stepSe, 1).padStart(6) + f(r.depth, 1).padStart(7) + '   ' + r.deathsBase + ' -> ' + r.deaths);
    if (json) writeFileSync(json, JSON.stringify(rows, null, 1) + '\n');
  } else if (argv.length) sweep(argv, json);
  else { console.error('report: a sweep file (sweep.mjs --out)'); process.exit(2); }
}
