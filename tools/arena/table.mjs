// tools/arena/table.mjs — WHO BEATS WHOM IN THE ARENA, AND WHETHER BOTH SIDES OF THE FIELD ARE FAIR.
//
//   node tools/arena/table.mjs                  every party of PARTIES against every other, both ways round
//   node tools/arena/table.mjs --mirror         each party against itself: the left side must win 45 to 55% of the fights
//   node tools/arena/table.mjs --weapons        every pair of damage weapons beside a shield and a healer, against every other pair: what each weapon wins
//   node tools/arena/table.mjs --best           the best of a wide sample in the mode (the audit of 2026-12-27), against each other
//   node tools/arena/table.mjs --house          the house parties against each other: what their ratings follow (src/data/arena.js)
//   node tools/arena/table.mjs --trees          a shield, two damage weapons and a healer, each on a Talent Tree drawn by lot: what each tree and weapon wins
//   options: --mode duel|deathmatch|flag  --n 20 (fights a pairing, half from each side)  --jobs 4  --fights 1200 --from 0 (--trees)  --only a,b (parties by name)
//
// Plays src/core/arena/fight.js itself, the fight the server judges.
import { createHash } from 'node:crypto';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { ARENA_HOUSE } from '../../src/data/arena.js';
import { ROADS } from '../../src/data/roads.js';
import { arenaFight } from '../../src/core/arena/fight.js';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const P = (s) => s.split(' ').map((x) => { const [weapon, target] = x.split(':'); return { weapon, target: target || 'leader' }; });
/** The parties: one a way to play, and the ones that must not win (four of a kind, no front, no healer). */
export const PARTIES = Object.freeze({
  classic: P('shield spirit_blades ranged restoration'),
  casters: P('shield destruction grimoire restoration'),
  bows: P('shield ranged crossbow restoration'),
  brawl: P('shield club dual_axe restoration'),
  reapers: P('shield scythe spirit_blades restoration'),
  javelin: P('javelin club destruction restoration'),
  throwers: P('javelin ranged crossbow restoration'),
  divers: P('shield:healer spirit_blades:healer dual_axe:healer restoration'),
  no_healer: P('shield club ranged destruction'),
  no_front: P('spirit_blades ranged destruction restoration'),
  two_healers: P('shield spirit_blades restoration restoration'),
  four_healers: P('restoration restoration restoration restoration'),
  three_mages: P('destruction destruction grimoire restoration'),
  four_melee: P('spirit_blades club dual_axe scythe'),
  four_bows: P('ranged ranged crossbow crossbow'),
  two_tanks: P('shield shield destruction restoration'),
});

/** Every pair of damage weapons beside the same shield and healer (--weapons), by name `spirit_blades+club`. */
const DAMAGE = ['spirit_blades', 'club', 'dual_axe', 'scythe', 'javelin', 'ranged', 'crossbow', 'destruction', 'grimoire'];
const PAIRS = Object.fromEntries(DAMAGE.flatMap((a, i) => DAMAGE.slice(i).map((b) => [a + '+' + b, P('shield ' + a + ' ' + b + ' restoration')])));
/* what won in each mode when a wide sample of parties was played (the audit of 2026-12-27), and the ways a new player starts */
const BEST = Object.freeze({
  duel: [
    'shield:weakest destruction:weakest grimoire:weakest restoration', 'shield sword grimoire restoration', 'shield shield crossbow grimoire', 'shield crossbow grimoire restoration',
    'shield javelin javelin restoration', 'shield destruction grimoire restoration', 'shield shield destruction grimoire', 'shield shield ranged destruction',
    'shield scythe destruction destruction', 'shield dual_axe javelin restoration', 'shield shield javelin destruction', 'shield club javelin restoration',
    'shield shield crossbow crossbow', 'shield:healer destruction:healer grimoire:healer restoration', 'shield dual_axe javelin ranged', 'shield scythe crossbow crossbow',
    'shield ranged ranged ranged', 'shield sword javelin grimoire', 'shield shield destruction:healer grimoire:healer', 'shield dual_axe ranged crossbow',
    'shield club destruction restoration', 'ranged destruction destruction restoration', 'ranged crossbow crossbow destruction', 'shield:healer sword:healer ranged:healer restoration',
    'shield sword ranged restoration', 'shield club crossbow crossbow', 'shield club ranged destruction', 'shield club dual_axe restoration',
    'javelin club destruction restoration',],
  deathmatch: [
    'shield:weakest destruction:weakest grimoire:weakest restoration', 'ranged ranged ranged ranged', 'shield:healer destruction:healer grimoire:healer restoration', 'shield destruction grimoire restoration',
    'shield shield destruction:healer grimoire:healer', 'ranged crossbow destruction restoration', 'shield javelin ranged destruction', 'shield scythe destruction destruction',
    'shield javelin destruction destruction', 'crossbow destruction grimoire restoration', 'shield dual_axe destruction destruction', 'shield javelin javelin ranged',
    'crossbow crossbow crossbow crossbow', 'shield ranged ranged crossbow', 'shield crossbow crossbow crossbow', 'shield scythe ranged destruction',
    'shield dual_axe ranged destruction', 'shield club ranged destruction', 'shield club ranged grimoire', 'shield ranged crossbow restoration',
    'javelin ranged ranged ranged', 'shield scythe javelin ranged', 'shield crossbow grimoire grimoire', 'shield shield crossbow crossbow',
    'shield:healer sword:healer ranged:healer restoration', 'club ranged ranged crossbow', 'shield sword ranged restoration', 'javelin club destruction restoration',
    'shield club dual_axe restoration',],
  flag: [
    'scythe javelin javelin javelin', 'shield shield club club', 'shield shield dual_axe destruction', 'shield shield sword scythe',
    'shield club ranged grimoire', 'scythe scythe javelin javelin', 'shield dual_axe scythe javelin', 'shield club scythe ranged',
    'shield sword club dual_axe', 'shield sword dual_axe grimoire', 'shield dual_axe dual_axe javelin', 'shield sword sword javelin',
    'shield sword scythe grimoire', 'shield club club crossbow', 'shield club destruction grimoire', 'shield scythe scythe javelin',
    'shield club dual_axe restoration', 'shield sword club restoration', 'shield scythe ranged destruction', 'shield club ranged destruction',
    'shield sword ranged restoration', 'shield:healer sword:healer ranged:healer restoration', 'shield shield destruction:healer grimoire:healer', 'shield shield crossbow crossbow',
    'shield shield shield crossbow', 'shield:healer destruction:healer grimoire:healer restoration', 'shield destruction grimoire restoration', 'shield:weakest destruction:weakest grimoire:weakest restoration',
    'javelin club destruction restoration',],
});
const MODE = arg('mode', 'duel');
const HOUSE = Object.fromEntries(ARENA_HOUSE.map((h) => [h.id, h.heroes])), AFTER = Object.fromEntries(ARENA_HOUSE.map((h) => [h.id, h.after]));
const FIELD = process.argv.includes('--house') ? HOUSE : process.argv.includes('--weapons') ? PAIRS : process.argv.includes('--best') ? Object.fromEntries(BEST[MODE].map((k) => [k, P(k)])) : PARTIES;

function pairing(a, b, n) {
  const out = { a, b, n, a_won: 0, left: 0, ms: 0, time: 0 };
  for (let i = 0; i < n; i++) {
    const flip = a !== b && i % 2 === 1, r = arenaFight({ mode: MODE, parties: (flip ? [b, a] : [a, b]).map((k) => ({ heroes: FIELD[k], after: AFTER[k] })), seed: a + '|' + b + '|' + i });
    if (r.winner === 0) out.left++;
    if (r.winner === (flip ? 1 : 0)) out.a_won++;
    out.ms += r.ms / n; if (r.why === 'time') out.time++;
  }
  return out;
}

/* parties by lot (--trees), the same ones for the same number */
const TREES = Object.fromEntries(['shield', 'restoration', ...DAMAGE].map((w) => [w, ROADS.filter((r) => r.weapon === w).map((r) => r.id)]));
function drawn(k) {
  const any = (list, n) => list[createHash('sha256').update('trees|' + k + '|' + n).digest().readUInt32LE(0) % list.length];
  const four = (s) => ['shield', any(DAMAGE, s), any(DAMAGE, s + 1), 'restoration'].map((weapon, i) => ({ weapon, road: any(TREES[weapon], s + 2 + i), target: 'leader' }));
  const heroes = [four(0), four(10)], r = arenaFight({ mode: MODE, parties: heroes.map((h) => ({ heroes: h })), seed: 'trees|' + k });
  return { a: k, b: '', n: 1, left: r.winner === 0 ? 1 : 0, ms: r.ms, time: r.why === 'time' ? 1 : 0, a_won: 0, winner: r.winner, picks: heroes.map((h) => h.map((x) => [x.weapon, x.road])) };
}

async function main() {
  const names = Object.keys(FIELD).filter((k) => !arg('only', null) || arg('only').split(',').includes(k)), n = Number(arg('n', 20)), mirror = process.argv.includes('--mirror');
  const trees = process.argv.includes('--trees'), jobs = trees ? Array.from({ length: Number(arg('fights', 1200)) }, (_, k) => [k + Number(arg('from', 0)), null]) : mirror ? names.map((a) => [a, a]) : names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b])), done = [];
  await Promise.all(Array.from({ length: Number(arg('jobs', 4)) }, () => new Promise((ok, bad) => {
    const w = fork(fileURLToPath(import.meta.url), ['--worker', ...process.argv.slice(2)]), feed = () => { const j = jobs.shift(); if (j) w.send([...j, n]); else w.disconnect(); };
    w.on('message', (m) => { done.push(m); feed(); });
    w.on('exit', (c) => (c ? bad(new Error('a worker stopped with ' + c)) : ok(null)));
    feed();
  })));
  const pct = (x) => (100 * x).toFixed(0).padStart(4) + '%';
  if (trees) {
    const won = new Map(), add = (k, x) => { const row = won.get(k) || won.set(k, [0, 0]).get(k); row[0] += x; row[1]++; };
    for (const r of done) r.picks.forEach((four, side) => four.forEach(([w, road]) => { const x = r.winner === null ? 0.5 : r.winner === side ? 1 : 0; add(w, x); add(w + ' ' + road, x); }));
    for (const [k, [x, n2]] of [...won].sort((x, y) => (x[0] < y[0] ? -1 : 1))) console.log(k.padEnd(30), pct(x / n2), ' of ' + n2);
  } else if (mirror) { for (const r of done) console.log(r.a.padEnd(14), 'left wins', pct(r.left / r.n), ' ', Math.round(r.ms / 1000) + ' s', r.time ? r.time + ' to the limit' : ''); }
  else if (FIELD === PAIRS) {
    const won = new Map(DAMAGE.map((w) => [w, [0, 0]])), party = new Map(names.map((k) => [k, [0, 0]]));
    const add = (row, x, m) => { row[0] += x; row[1] += m; };
    for (const r of done) for (const [k, x] of [[r.a, r.a_won], [r.b, r.n - r.a_won]]) { add(party.get(k), x, r.n); for (const w of k.split('+')) add(won.get(w), x, r.n); }
    const top = (m) => [...m].map(([k, [x, y]]) => [k, x / y]).sort((x, y) => y[1] - x[1]);
    for (const [w, v] of top(won)) console.log(w.padEnd(14), pct(v));
    const list = top(party);
    console.log('best', list.slice(0, 5).map(([k, v]) => k + pct(v)).join(', '), ' worst', list.slice(-5).map(([k, v]) => k + pct(v)).join(', '));
  } else {
    const rate = (a, b) => { const r = done.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); return r.a === a ? r.a_won / r.n : 1 - r.a_won / r.n; };
    const all = names.map((a) => [a, names.filter((b) => b !== a).map((b) => rate(a, b)).reduce((x, y) => x + y, 0) / (names.length - 1)]).sort((x, y) => y[1] - x[1]);
    for (const [a, v] of all) console.log(a.padEnd(FIELD === PARTIES || FIELD === HOUSE ? 14 : 78), pct(v), ' ', FIELD !== PARTIES && FIELD !== HOUSE ? '' : all.map(([b]) => (a === b ? '   .' : (100 * rate(a, b)).toFixed(0).padStart(4))).join(''));
  }
  const total = done.reduce((s, r) => s + r.n, 0);
  console.log('left side', pct(done.reduce((s, r) => s + r.left, 0) / total), 'of', total, 'fights, mean', Math.round(done.reduce((s, r) => s + r.ms * r.n, 0) / total / 1000) + ' s');
}

if (process.argv.includes('--worker')) process.on('message', ([a, b, n]) => process.send(b === null ? drawn(a) : pairing(a, b, n)));
else if (isMain(import.meta.url)) await main();
