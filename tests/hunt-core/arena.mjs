// tests/hunt-core/arena.mjs — THE ARENA'S FIGHT (src/core/arena/fight.js on the one engine; Tyler 2026-12-26). Run by run-all.mjs.
//
//   AF-SAME       the same parties and seed are the same fight to the last event, and the page's kept film is that fight; another seed is not
//   AF-EVEN       two identical parties each win about half: neither the seat in the list nor the side of the sand decides it (it was 77 to 97% before
//                 arena-step.js drew who acts first and grid.js mirrored a tie)
//   AF-ENDS       every fight ends inside its mode's time; places are whole, the winner holds the first alone, and the tally says what the events say
//   AF-FOUR       four parties: all four end with a place, and which door a party comes in by does not decide it
//   AF-FADE       healing fades: nothing before ARENA_FIGHT.fadeFromMs, never past fadeMostPm
//   AF-FREE       a fight reads no hero: a pick naming a Level, gear or gold is the same fight without them
//   AF-PARTY      readParty takes four different heroes with a known weapon and target, and nothing else a request carries
//
// The mutants break each rule where it is written and the case must say so.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plant, makeReport, ROOT } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + sourceQuery(root));
  return { D: await imp('src/data/arena.js'), F: await imp('src/core/arena/fight.js'), P: await imp('src/core/arena/party.js'), S: await imp('src/core/hunt/arena-step.js') };
}

const four = (weapons, target = 'leader', after = 'nearest') => ({ after, heroes: weapons.map((weapon) => ({ weapon, target })) });
const EVEN = four(['shield', 'sword', 'ranged', 'restoration']);
const RED = four(['shield', 'destruction', 'dual_axe', 'restoration'], 'healer');
const said = (f) => JSON.stringify([f.winner, f.places, f.ms, f.why, f.heroes, f.events]);

/* a fixed set of seeds, so a run is the same run every time */
const N = 60;
const cases = {
  'AF-SAME'({ F }) {
    const a = F.arenaFight({ mode: 'duel', parties: [EVEN, RED], seed: 'same' }), b = F.arenaFight({ mode: 'duel', parties: [EVEN, RED], seed: 'same', keep: true });
    if (said(a) !== said(b)) return 'one seed played two fights';
    if (!b.track.length || a.track) return 'the film is not kept when asked, or kept when not';
    return said(a) === said(F.arenaFight({ mode: 'duel', parties: [EVEN, RED], seed: 'other' })) ? 'two seeds played one fight' : null;
  },
  'AF-EVEN'({ F }) {
    let won = 0, drawn = 0;
    for (let i = 0; i < N; i++) { const f = F.arenaFight({ mode: 'duel', parties: [EVEN, EVEN], seed: 'even' + i }); if (f.winner === 0) won++; else if (f.winner === null) drawn++; }
    const pct = Math.round((100 * (won + drawn / 2)) / N);
    return pct < 30 || pct > 70 ? 'the first of two identical parties won ' + pct + '% of ' + N : null;
  },
  'AF-ENDS'({ F, D, P }) {
    for (const [mode, parties] of [['duel', [EVEN, RED]], ['last_party', [EVEN, RED, EVEN, RED]], ['duel', [four(['shield', 'shield', 'restoration', 'restoration']), four(['shield', 'shield', 'restoration', 'restoration'])]]]) {
      const f = F.arenaFight({ mode, parties, seed: 'ends' });
      if (f.ms > D.ARENA_MODES[mode].limitMs || f.ms <= 0) return mode + ' lasted ' + f.ms + ' ms';
      const first = f.places.filter((p) => p === 1).length;
      if (f.places.length !== parties.length || f.places.some((p) => !(p >= 1 && p <= parties.length)) || (f.winner === null) !== (first > 1) || (f.winner !== null && f.places[f.winner] !== 1)) return mode + ' places ' + f.places + ' with winner ' + f.winner;
      const t = P.arenaTally(f), fell = f.heroes.filter((h) => !h.alive).length, sum = (k) => t.reduce((n, r) => n + r[k], 0);
      if (t.length !== parties.length * 4 || sum('kills') !== fell) return mode + ' counts ' + sum('kills') + ' kills for ' + fell + ' fallen';
      if (sum('damage') !== sum('taken')) return mode + ' deals ' + sum('damage') + ' and takes ' + sum('taken');
    }
    return null;
  },
  'AF-FOUR'({ F }) {
    const won = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) { const f = F.arenaFight({ mode: 'last_party', parties: [EVEN, EVEN, EVEN, EVEN], seed: 'four' + i }); if (f.winner !== null) won[f.winner]++; if (f.places.length !== 4) return 'no four places'; }
    return won.some((w) => w < N * 0.08 || w > N * 0.45) ? 'of ' + N + ' fights of four identical parties each door won ' + won : null;
  },
  'AF-FADE'({ S, D }) {
    const A = D.ARENA_FIGHT;
    if (S.fadeAt(A.fadeFromMs) !== 0 || S.fadeAt(0) !== 0) return 'healing fades before its time';
    if (!(S.fadeAt(A.fadeFromMs + 10000) > 0)) return 'healing never fades';
    return S.fadeAt(10 ** 9) > A.fadeMostPm ? 'healing fades past its most' : null;
  },
  'AF-FREE'({ F }) {
    const rich = { ...EVEN, heroes: EVEN.heroes.map((h) => ({ ...h, level: 99, gold: 1e9, equipment: { weapon: 'steel_sword' }, skills: { melee: 1e9 }, hp: 1e6 })) };
    return said(F.arenaFight({ mode: 'duel', parties: [rich, RED], seed: 'free' })) === said(F.arenaFight({ mode: 'duel', parties: [EVEN, RED], seed: 'free' })) ? null : 'what a pick claims of its hero moved the fight';
  },
  'AF-PARTY'({ P }) {
    const h = (slot, o) => ({ slot, weapon: 'sword', target: 'leader', ...o }), ok = { after: 'nearest', heroes: [h(0), h(1), h(2), h(5)] };
    const r = P.readParty({ ...ok, gold: 5, heroes: ok.heroes.map((x) => ({ ...x, level: 99 })) });
    if (JSON.stringify(r) !== JSON.stringify({ heroes: ok.heroes, after: 'nearest' })) return 'a good party reads ' + JSON.stringify(r);
    const bad = [null, [], 'x', {}, { ...ok, after: 'constructor' }, { ...ok, heroes: ok.heroes.slice(1) }, { ...ok, heroes: [...ok.heroes, h(4)] }, ...[h(0), h(6), h(-1), h(1.5), h('3'), h(3, { weapon: 'toString' }), h(3, { weapon: 'fist' }), h(3, { target: '__proto__' }), null]
      .map((x) => ({ ...ok, heroes: [h(0), h(1), h(2), x] }))];
    const took = bad.findIndex((b) => P.readParty(b) !== null);
    return took >= 0 ? 'took ' + JSON.stringify(bad[took]) : null;
  },
};

const STEP = 'src/core/hunt/arena-step.js', PARTY = 'src/core/arena/party.js', FIGHT = 'src/core/arena/fight.js';
const mutants = [
  { name: 'the first party always acts first, whole', case: 'AF-EVEN', edits: [[STEP, '  w.units = units; staleIndex(inst);', '  w.units = all.flat(); staleIndex(inst);']] },
  { name: 'a kept fight draws other dice', case: 'AF-SAME', edits: [[FIGHT, "hashSeed('arena', seed)", "hashSeed('arena', seed + keep)"]] },
  { name: 'the winner is the first of the best', case: 'AF-ENDS', edits: [[FIGHT, 'winner: best.length === 1 ? best[0] : null', 'winner: 0']] },
  { name: 'a kill is nobody’s', case: 'AF-ENDS', edits: [[PARTY, "else if (e.type === 'kill' && from) from.kills++;", '']] },
  { name: 'healing fades from the first blow', case: 'AF-FADE', edits: [[STEP, '(ms - f.fadeFromMs)', 'ms']] },
  { name: 'healing fades without end', case: 'AF-FADE', edits: [[STEP, 'Math.min(f.fadeMostPm, ', 'Math.max(0, ']] },
  { name: 'a pick brings its own gear', case: 'AF-FREE', edits: [[FIGHT, "roads: pick.roads || SUGGESTED, level: ARENA_LEVEL });", "roads: pick.roads || SUGGESTED, level: ARENA_LEVEL });\n  if (pick.skills) Object.assign(skills, pick.skills);"]] },
  { name: 'one hero four times', case: 'AF-PARTY', edits: [[PARTY, ' || heroes.some((o) => o.slot === h.slot)', '']] },
];

const R = makeReport('hunt-core/arena');
const M0 = await load(ROOT);
for (const [cn, fn] of Object.entries(cases)) {
  let why = null;
  try { why = fn(M0); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);
for (const mu of process.argv.includes('--no-mutate') ? [] : mutants) {
  const p = plant(mu.edits);
  try {
    let why = null;
    try { why = cases[mu.case](await load(p.root)); } catch (e) { why = 'threw ' + e.message; }
    R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + (process.argv.includes('--no-mutate') ? 'no mutant run' : mutants.length + ' mutants caught'));
R.finish();
