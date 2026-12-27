// tests/hunt-core/seat-order.mjs — NO SEAT ORDER IS PUNISHED (the outside combat review, 2026-12-23, section 3.4). Run by run-all.mjs.
//
// Two hunts where the order of the same four mattered, each at the roles' own Distances and with the back row farther out, played on the real settle (fixtures/play-ground.mjs):
//   the Glade, Level 22      a healer between the other two behind the tank, the order the game seats a hammer hero and the three recruits in,
//                            stopped to shoot where a wall hid the tank; Greater Mend waited half the fight and the party earned a quarter less
//                            Level XP (src/core/hunt/roles.js leaderInReach; the tiles are roles.mjs no-ground-hides-the-leader-from-the-healer's)
//   the Sewer, Level 7       with a Mage: a ranged hero walked through the ring round the tank to a better tile, was boxed in on his own tile and
//                            took the brutes' splash (roles.js rangedPos; the tiles are roles.mjs ranged-keeps-out-of-the-ring's)
// Every order plays the same span twice:
//   watched   cut into the 10 s windows a viewed hunt settles in
//   closed    cut into 10 min windows, the browser shut
// and holds: a watched hunt and a closed one play the same hunt, the slowest order earns at least `xpFloorPm` of the fastest, and (at the Glade,
// where the tank is never whole) the healer that casts Greater Mend least casts at least `mendFloorPm` of the most. Before the fixes, these
// spans: the Glade 870 of the XP and 600 of the casts, the Sewer 911 of the XP.
//
// mutant-anchors: src/core/hunt/roles.js src/data/hunt-roles.js
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeReport, ROOT, plant } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);

const CUTS = Object.freeze({ watched: 10000, closed: 600000 });
/* (each hunt's found order first or second, so a mutant fails early) */
/* (the back row at the Distances it was found on, a player's own setting since the defaults came in to 3 and 4 on 2026-12-23: at those the ring
   is rarely in the way, so the mutant is planted on these, and the floor is closer: 985 with the way round, 960 without. The Glade the same:
   from 3 the plants move neither floor; from 5 the orders play 953 and 896, and 840 and 491 when it never asks) */
const FAR = Object.freeze({ healer: 5, mage: 6 });
const HUNTS = Object.freeze([
  /* (three hunts an order, summed: one 20 minute hunt is a die. The slowest order over the fastest plays 868 to 969 by the hunt's secret, 954 over
     eight of them before gear counted twice and 965 after, 2026-12-25) */
  { ground: 'mosslight_glade', level: 22, fromStep: 100, spanMs: 20 * 60000, secrets: [null, '303', '505'], xpFloorPm: 930, mendFloorPm: 850, orders: [
    ['tank', 'melee_dps', 'healer', 'ranger'], ['tank', 'healer', 'melee_dps', 'ranger'], ['tank', 'ranger', 'healer', 'melee_dps'],
    ['tank', 'melee_dps', 'ranger', 'healer'], ['tank', 'healer', 'ranger', 'melee_dps'], ['tank', 'ranger', 'melee_dps', 'healer'],
  ] },
  { ground: 'millrace_sewer', level: 7, fromStep: 135, spanMs: 30 * 60000, xpFloorPm: 940, mendFloorPm: 0, orders: [
    ['tank', 'mage', 'healer', 'ranger'], ['tank', 'healer', 'ranger', 'mage'], ['tank', 'ranger', 'healer', 'mage'],
  ] },
  { ground: 'millrace_sewer', level: 7, fromStep: 135, spanMs: 30 * 60000, xpFloorPm: 970, mendFloorPm: 0, far: true, orders: [
    ['tank', 'mage', 'healer', 'ranger'], ['tank', 'healer', 'ranger', 'mage'], ['tank', 'ranger', 'healer', 'mage'],
  ] },
  { ground: 'mosslight_glade', level: 22, fromStep: 100, spanMs: 20 * 60000, xpFloorPm: 930, mendFloorPm: 850, far: true, orders: [
    ['tank', 'melee_dps', 'healer', 'ranger'], ['tank', 'healer', 'melee_dps', 'ranger'], ['tank', 'ranger', 'healer', 'melee_dps'],
    ['tank', 'melee_dps', 'ranger', 'healer'], ['tank', 'healer', 'ranger', 'melee_dps'], ['tank', 'ranger', 'melee_dps', 'healer'],
  ] },
]);

function play(P, hunt, roles, windowMs) {
  const all = (hunt.secrets || [null]).map((secret) => playOne(P, hunt, roles, windowMs, secret));
  return { xp: all.reduce((n, x) => n + x.xp, 0), kills: all.reduce((n, x) => n + x.kills, 0), mends: all.reduce((n, x) => n + x.mends, 0) };
}
function playOne(P, hunt, roles, windowMs, secret) {
  let mends = 0;
  const r = P.run(hunt.ground, hunt.level, roles, { spanMs: hunt.spanMs, windowMs, fullSet: true, xpFrac: true, dropEnded: true, gold: 5e6, plan: { risk: 'steady', danger: hunt.fromStep }, ...(secret ? { secret } : {}),
    ...(hunt.far ? { options: (role) => (FAR[role] ? { distance: FAR[role] } : {}) } : {}),
    onWindow: (o) => { for (const e of o.events || []) if (e.type === 'cast' && e.ability === 'greater_mend') mends++; } });
  return { xp: r.levelXp, kills: r.kills, mends };
}

/** The first way an order of `hunt` is punished, or null. Orders are judged as they are played, so a broken tree answers early. */
function judge(P, hunt, say) {
  const seen = [];
  for (const roles of hunt.orders) {
    const name = hunt.ground + (hunt.far ? ' at the far Distances ' : ' ') + roles.join('/');
    const w = play(P, hunt, roles, CUTS.watched);
    const c = play(P, hunt, roles, CUTS.closed);
    if (!(w.kills > 0 && w.mends > 0)) return name + ': killed ' + w.kills + ' and mended ' + w.mends + ' times (a hunt that plays nothing proves nothing)';
    if (JSON.stringify(w) !== JSON.stringify(c)) return name + ': watched it played ' + JSON.stringify(w) + ', with the browser closed ' + JSON.stringify(c);
    for (const secret of hunt.more || []) { const again = play(P, hunt, roles, CUTS.closed, secret); for (const k of ['xp', 'kills', 'mends']) w[k] += again[k]; }
    seen.push({ name, ...w });
    for (const [key, floor, what] of [['xp', hunt.xpFloorPm, 'Level XP'], ['mends', hunt.mendFloorPm, 'casts of Greater Mend']]) {
      const by = seen.slice().sort((a, b) => a[key] - b[key]);
      const lo = by[0]; const hi = by[by.length - 1];
      if (lo[key] * 1000 < hi[key] * floor) return `${lo.name} is punished: ${lo[key]} ${what}, ${hi.name} ${hi[key]} (${Math.round((lo[key] * 1000) / hi[key])} permille, floor ${floor})`;
    }
  }
  if (say) console.log('    ' + seen.map((s) => s.name.replace('tank/', '') + ' ' + s.xp + ' XP, ' + s.mends + ' mends').join(' | '));
  return null;
}
const [, , SEWER, GLADE] = HUNTS;

const R = 'src/core/hunt/roles.js';
const MUTANTS = [
  { name: 'a healer never asks if it reaches the tank', hunt: GLADE, edits: [[R, '  const k = row.tends && fronted(inst, h) ? leaderFor(inst, h) : null;', '  const k = null;']] },
  { name: 'the healer row does not tend', hunt: GLADE, edits: [['src/data/hunt-roles.js', ' tends: true,', '']] },
  { name: 'a ranged hero walks through the ring to its tile', hunt: SEWER, edits: [[R, '  if (!h.path.some(([x, y]) => off(x, y))) return;', '  return;']] },
];

const rep = makeReport('hunt-core/seat-order');
const P = await loadPlay(ROOT);
for (const hunt of HUNTS) {
  const why = judge(P, hunt, true);
  rep.ok(!why, 'no-seat-order-is-punished: ' + why);
}
casesDone(rep);
for (const mu of MUTANTS) {
  let got;
  const p = plant(mu.edits, [...PLAY_TREES, 'tests/hunt-core/fixtures']);
  try { got = judge(await loadPlay(p.root), mu.hunt, false); } catch (e) { got = 'threw ' + (e && e.stack || e); } finally { p.done(); }
  rep.ok(caughtBy(got), 'mutant "' + mu.name + '" was NOT caught' + missWhy(got));
}
if (!rep.fails.length) console.log('  ' + HUNTS.length + ' hunts, ' + MUTANTS.length + ' mutants caught');
rep.finish();
