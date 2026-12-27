// tools/arena/table.mjs — WHO BEATS WHOM IN THE ARENA, AND WHETHER BOTH SIDES OF THE FIELD ARE FAIR.
//
//   node tools/arena/table.mjs                  every party of PARTIES against every other, both ways round
//   node tools/arena/table.mjs --mirror         each party against itself: the left side must win 45 to 55% of the fights
//   node tools/arena/table.mjs --weapons        every pair of damage weapons beside a shield and a healer, against every other pair: what each weapon wins
//   options: --n 20 (fights a pairing, half from each side)  --jobs 4  --only a,b (parties by name)
//
// Plays src/core/arena/fight.js itself, the fight the server judges.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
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
const FIELD = process.argv.includes('--weapons') ? PAIRS : PARTIES;

function pairing(a, b, n) {
  const out = { a, b, n, a_won: 0, left: 0, ms: 0, time: 0 };
  for (let i = 0; i < n; i++) {
    const flip = a !== b && i % 2 === 1, r = arenaFight({ parties: [{ heroes: FIELD[flip ? b : a] }, { heroes: FIELD[flip ? a : b] }], seed: a + '|' + b + '|' + i });
    if (r.winner === 0) out.left++;
    if (r.winner === (flip ? 1 : 0)) out.a_won++;
    out.ms += r.ms / n; if (r.why === 'time') out.time++;
  }
  return out;
}

async function main() {
  const names = Object.keys(FIELD).filter((k) => !arg('only', null) || arg('only').split(',').includes(k)), n = Number(arg('n', 20)), mirror = process.argv.includes('--mirror');
  const jobs = mirror ? names.map((a) => [a, a]) : names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b])), done = [];
  await Promise.all(Array.from({ length: Number(arg('jobs', 4)) }, () => new Promise((ok, bad) => {
    const w = fork(fileURLToPath(import.meta.url), ['--worker', ...(FIELD === PAIRS ? ['--weapons'] : [])]), feed = () => { const j = jobs.shift(); if (j) w.send([...j, n]); else w.disconnect(); };
    w.on('message', (m) => { done.push(m); feed(); });
    w.on('exit', (c) => (c ? bad(new Error('a worker stopped with ' + c)) : ok(null)));
    feed();
  })));
  const pct = (x) => (100 * x).toFixed(0).padStart(4) + '%';
  if (mirror) { for (const r of done) console.log(r.a.padEnd(14), 'left wins', pct(r.left / r.n), ' ', Math.round(r.ms / 1000) + ' s', r.time ? r.time + ' to the limit' : ''); }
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
    for (const [a, v] of all) console.log(a.padEnd(14), pct(v), ' ', all.map(([b]) => (a === b ? '   .' : (100 * rate(a, b)).toFixed(0).padStart(4))).join(''));
  }
  const total = done.reduce((s, r) => s + r.n, 0);
  console.log('left side', pct(done.reduce((s, r) => s + r.left, 0) / total), 'of', total, 'fights, mean', Math.round(done.reduce((s, r) => s + r.ms * r.n, 0) / total / 1000) + ' s');
}

if (process.argv.includes('--worker')) process.on('message', ([a, b, n]) => process.send(pairing(a, b, n)));
else if (isMain(import.meta.url)) await main();
