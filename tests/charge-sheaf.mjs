#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/charge-sheaf.mjs — A STORE CHARGE SELLS A SHEAF OF 2, IN THE ONE ENGINE, WATCHED OR CLOSED (lane/charge-sheaf, systems-engineer,
// 2026-11-30; the game designer's ruling, CONFLICTS 2026-11-29 lane/lone-ranged, 12-targets 8.9.1; lever econ.charge-sheaf).
//
// THE RULE (src/core/action-rules.js THE SHEAF; src/data/supply-basics.js CHARGE_SHEAF): one whole-gold buy of a store arrow or rune row
// gives the row's `sheaf` uses at its price; the uses not yet spent ride the hunt (hs.carry, the server's hunt_session_tally.carry) and
// are spent before the next buy, free; a meal or a drink sells one a use. The server's half (the proof, the stored carry, both doors on
// the replayed chain) is tests/charge-sheaf-db.mjs.
//
//   CS-RULE  on a bare session: a buy takes the price once and leaves the sheaf's rest in hand; the next use is that one, free, even with
//            the purse at its floor (no gold_short, no gold_out); the buy after it pays again; the tally's `bought` counts buys; a meal is a
//            buy a use; a carry the server hands past today's sheaf (a lever lowered mid-hunt) is spent down before any buy; a cast's
//            shots are priced through the carry (usePrices); the settle's proposal says `carry` exactly while one is held
//   CS-HUNT  BOTH PATHS (CLAUDE.md section 6): a lone Ranger on store arrows and store Fire Runes (the Glade at Level 20, the played bar:
//            Flame Volley's three shots and a rune, Precision Shot, a shot a swing), 30 minutes, the hunt watched (10 s settles) and the
//            browser closed (10 min settles), the carry handed window to window as the server stores it (play-ground.mjs). The two paths
//            buy the same and end holding the same; no window's proposal holds a sheaf or more of a row. And against the same hunt sold
//            one a use (every row's sheaf 1: gold never binds, so the fight is the same and every use is a buy), each charge row buys
//            ceil(uses / sheaf), on both paths: the sheaf counted across every settle cut, never restarted at one. CONTROL: arrows and
//            runes were bought, and the sheaf saved gold
//
//   node tests/charge-sheaf.mjs            the guard (about half a minute)
//   node tests/charge-sheaf.mjs --mutate   each planted engine fault (a temp copy of src and the settle) turns its own arm red
//
// mutant-anchors: src/core/action-rules.js supabase/functions/hr-accrue/accrue-hunt.js
// ci-step: economy-selftests | Store charge sheaf - one buy gives two shots, the rest carried across every settle cut, watched or closed
// ci-run: node tests/charge-sheaf.mjs
// ci-run: node tools/mutant-gate.mjs node tests/charge-sheaf.mjs --mutate
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { plant } from './hunt-core/fixtures/h1.js';
import { loadPlay, PLAY_TREES } from './hunt-core/fixtures/play-ground.mjs';
import { playedBar, PLAYED_OPTIONS } from '../tools/balance-sim/played.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const imp = (root, p) => import(pathToFileURL(join(root, p)).href);
export const CUTS = Object.freeze({ watched: 10000, closed: 600000 });
const SPAN_MS = 30 * 60000;
const GROUND = 'mosslight_glade', LEVEL = 20, ARROWS = 'iron_arrows';

/* ── CS-RULE ── */
async function rule(root) {
  const AR = await imp(root, 'src/core/action-rules.js');
  const AC = await imp(root, 'supabase/functions/hr-accrue/accrue-hunt.js');
  const SB = await imp(root, 'src/data/supply-basics.js');
  const problems = [];
  const bad = (m) => problems.push('CS-RULE ' + m);
  const arrow = SB.BASIC_SUPPLIES.find((b) => b.kind === 'ammo' && b.partner === ARROWS);
  const meal = SB.BASIC_SUPPLIES.find((b) => b.kind === 'heal');
  const S = SB.sheafOf(arrow);
  if (!(S >= 2) || SB.sheafOf(meal) !== 1) { bad(`CONTROL: the catalogue sells a charge in a sheaf of ${S} and a meal in ${SB.sheafOf(meal)} (want 2+ and 1)`); return problems; }
  const basics = Object.fromEntries([arrow, meal].map((b) => [b.id, { kind: b.kind, price: b.price, heals: b.heals || 0, mana: 0, partner: b.partner, sheaf: SB.sheafOf(b) }]));
  const hs = (o) => AR.newHuntSession(Object.assign({ id: 'cs', basics, purse: 1000, goldFloor: 0 }, o || {}));
  /* a buy, then the sheaf's rest, then a buy again */
  const a = hs();
  const walk = [];
  for (let i = 0; i < 2 * S + 1; i++) {
    const got = AR.takeLine(a, AR.storeLine(a, ARROWS, undefined), 0);
    walk.push([got, 1000 - a.purse, AR.carriedOf(a, arrow.id)]);
  }
  const want = Array.from({ length: 2 * S + 1 }, (_, i) => [true, arrow.price * (Math.floor(i / S) + 1), (S - 1) - (i % S)]);
  if (JSON.stringify(walk) !== JSON.stringify(want)) bad(`${2 * S + 1} store shots walked [taken, gold spent, carried] ${JSON.stringify(walk)}, want ${JSON.stringify(want)}`);
  if ((a.tally.bought || {})[arrow.id] !== 3) bad(`the tally counted ${JSON.stringify(a.tally.bought)} buys of ${2 * S + 1} shots, want 3`);
  /* a carried use is free at the purse's floor; with none in hand the same purse is short */
  const b = hs({ purse: 0, carry: { [arrow.id]: 1 } });
  const line = AR.storeLine(b, ARROWS, undefined);
  if (line.why || line.price !== 0 || !AR.takeLine(b, line, 0) || b.goldOut || AR.carriedOf(b, arrow.id) !== 0 || b.purse !== 0) {
    bad(`a carried shot with an empty purse resolved ${JSON.stringify(line)} (carry left ${AR.carriedOf(b, arrow.id)}, gold out ${b.goldOut})`);
  }
  if (AR.storeLine(b, ARROWS, undefined).why !== 'gold_short') bad('with none carried, an empty purse still shot from the store');
  /* a meal: a buy a use */
  const c = hs();
  for (let i = 0; i < 3; i++) AR.takeLine(c, AR.resolveLine(c, meal.id), 0);
  if ((c.tally.bought || {})[meal.id] !== 3 || 1000 - c.purse !== 3 * meal.price || AR.carriedOf(c, meal.id) !== 0) bad(`three store meals bought ${JSON.stringify(c.tally.bought)} for ${1000 - c.purse} gold, carrying ${AR.carriedOf(c, meal.id)}`);
  /* the server's carry stands past today's sheaf, and is spent down first */
  const d = hs({ carry: { [arrow.id]: S + 3, no_such_row: 4 } });
  if (AR.carriedOf(d, arrow.id) !== S + 3 || AR.carriedOf(d, 'no_such_row') !== 0) bad(`the session kept the server's carry as ${JSON.stringify(d.carry)} (want ${arrow.id} ${S + 3}, no row of no catalogue)`);
  if (JSON.stringify(AR.usePrices(d, arrow.id, S + 4)) !== JSON.stringify([...Array(S + 3).fill(0), arrow.price])) bad(`a carry of ${S + 3} prices the next ${S + 4} shots ${JSON.stringify(AR.usePrices(d, arrow.id, S + 4))}`);
  /* a cast of three shots with one in hand: free, a buy, and the buy's rest */
  const e = hs({ carry: { [arrow.id]: 1 } });
  const three = AR.usePrices(e, arrow.id, 3);
  const wantThree = [0, arrow.price, 0];
  if (JSON.stringify(three) !== JSON.stringify(wantThree) || AR.carriedOf(e, arrow.id) !== 1) bad(`a three-shot cast with one in hand prices ${JSON.stringify(three)} (want ${JSON.stringify(wantThree)}), and must not move the carry`);
  /* the proposal says the carry exactly while one is held */
  const said = (x) => AC.huntProposal(x, 0, 0, {}, 1000).carry;
  if (JSON.stringify(said(a)) !== JSON.stringify({ [arrow.id]: S - 1 }) || said(b) !== undefined) bad(`the settle proposes carry ${JSON.stringify(said(a))} while holding ${S - 1} and ${JSON.stringify(said(b))} holding none`);
  return problems;
}

/* ── CS-HUNT ── */
async function hunt(root) {
  const P = await loadPlay(root);
  const SB = await imp(root, 'src/data/supply-basics.js');
  const sheafOne = {};
  for (const b of SB.BASIC_SUPPLIES) sheafOne[b.id] = { kind: b.kind, price: b.price, heals: b.heals || 0, mana: b.mana || 0, partner: b.partner, sheaf: 1 };
  const kit = { ...P.kitFor(LEVEL, 'ranger'), ammo: ARROWS };
  const bar = playedBar('ranger', { magic: LEVEL, storeFood: 'salted_trout', storeDrink: 'thin_carrot_juice', arrows: ARROWS });
  const play = (windowMs, one) => {
    const said = [];
    const r = P.run(GROUND, LEVEL, ['ranger'], { spanMs: SPAN_MS, windowMs, equipment: () => ({ ...kit }), bag: () => ({}),
      bar: () => JSON.parse(JSON.stringify(bar)), options: () => ({ ...PLAYED_OPTIONS.ranger }), ...(one ? { session: { basics: sheafOne } } : {}),
      onWindow: (out) => { for (const m of out.members) said.push(m.hunt.carry || {}); } });
    return { buys: (Object.values(r.totals.buys)[0]) || {}, carry: said.length ? said[said.length - 1] : {}, said, ended: r.ended };
  };
  const problems = [];
  const bad = (m) => problems.push('CS-HUNT ' + m);
  const sheaf = (id) => SB.sheafOf(SB.BASIC_INDEX[id]);
  const charges = (o) => Object.keys(o).filter((id) => SB.BASIC_INDEX[id] && SB.BASIC_INDEX[id].kind === 'ammo').sort();
  const got = {};
  for (const [cut, ms] of Object.entries(CUTS)) got[cut] = { two: play(ms, false), one: play(ms, true) };
  const [first, ...rest] = Object.keys(CUTS);
  for (const cut of rest) {
    if (JSON.stringify(got[cut].two.buys) !== JSON.stringify(got[first].two.buys) || JSON.stringify(got[cut].two.carry) !== JSON.stringify(got[first].two.carry)) {
      bad(`the ${first} hunt bought ${JSON.stringify(got[first].two.buys)} ending with ${JSON.stringify(got[first].two.carry)} in hand, the ${cut} one ${JSON.stringify(got[cut].two.buys)} with ${JSON.stringify(got[cut].two.carry)} (one engine, any cut)`);
    }
  }
  for (const [cut, g] of Object.entries(got)) {
    for (const c of g.two.said) for (const [id, n] of Object.entries(c)) if (!(n >= 1 && n < sheaf(id))) bad(`${cut}: a window proposed carrying ${n} of ${id} (sheaf ${sheaf(id)})`);
    const ids = charges(g.one.buys);
    if (!ids.length || !(g.one.buys[SB.BASIC_SUPPLIES.find((b) => b.partner === ARROWS).id] > 100)) bad(`${cut}: CONTROL: the hunt sold one a use bought ${JSON.stringify(g.one.buys)} (no store arrows: the arm cannot see a sheaf)`);
    for (const id of new Set([...ids, ...charges(g.two.buys)])) {
      const uses = g.one.buys[id] || 0, buys = g.two.buys[id] || 0, held = g.two.carry[id] || 0;
      if (buys !== Math.ceil(uses / sheaf(id)) || buys * sheaf(id) - uses !== held) {
        bad(`${cut}: ${uses} store uses of ${id} took ${buys} buys ending with ${held} in hand, want ${Math.ceil(uses / sheaf(id))} buys and ${Math.ceil(uses / sheaf(id)) * sheaf(id) - uses} (sheaf ${sheaf(id)})`);
      }
    }
    for (const id of Object.keys(g.one.buys).filter((x) => !charges(g.one.buys).includes(x))) {
      if ((g.two.buys[id] || 0) !== g.one.buys[id]) bad(`${cut}: the meal ${id} was bought ${g.two.buys[id] || 0} times beside a sheaf, ${g.one.buys[id]} without (a meal is a buy a use)`);
    }
  }
  return { problems, got };
}

/* ── THE PROOF: planted engine faults, each in a temp copy of src/core, src/data and the settle ── */
const MUTANTS = [
  { name: 'a carried shot is never spent: every use a buy', want: /^CS-(RULE|HUNT) /, file: 'src/core/action-rules.js',
    from: '    if (held > 0) { setCarried(hs, id, held - 1); continue; }\n', to: '' },
  { name: 'a buy gives one shot (no sheaf)', want: /^CS-(RULE|HUNT) /, file: 'src/core/action-rules.js',
    from: '    setCarried(hs, id, sheafLeft(b));\n', to: '    setCarried(hs, id, 0);\n' },
  { name: 'the engine reads every row as one a use', want: /^CS-(RULE|HUNT) /, file: 'src/core/action-rules.js',
    from: '      sheaf: Math.min(SHEAF_MAX, Math.max(1, int(b.sheaf, 1))) };', to: '      sheaf: 1 };' },
  { name: 'a carried shot needs gold like a buy', want: /^CS-RULE /, file: 'src/core/action-rules.js',
    from: "  if (carriedOf(hs, shot.id) > 0) return { id: shot.id, source: 'store', price: 0 };\n", to: '' },
  { name: 'the engine starts each window holding nothing (the server\'s carry ignored)', want: /^CS-HUNT /, file: 'src/core/action-rules.js',
    from: '    carry: carryTable(s.carry, basics),\n', to: '    carry: {},\n' },
  { name: 'the settle never proposes the carry (the next window starts with none)', want: /^CS-HUNT /, file: 'supabase/functions/hr-accrue/accrue-hunt.js',
    from: '    ...(Object.keys(pos(hs.carry)).length ? { carry: pos(hs.carry) } : {}),\n', to: '' },
];

async function guard(root) {
  const problems = [...await rule(root)];
  const h = await hunt(root);
  problems.push(...h.problems);
  return { problems, got: h.got };
}

async function main() {
  if (process.argv.includes('--mutate')) {
    const clean = await guard(ROOT);
    if (clean.problems.length) { console.error('charge-sheaf --mutate: the shipped engine is already red (run the guard):\n  ' + clean.problems.join('\n  ')); process.exit(1); }
    let escaped = 0;
    for (const m of MUTANTS) {
      const p = plant([[m.file, m.from, m.to]], PLAY_TREES);
      let got;
      try { got = (await guard(p.root)).problems; } catch (e) { got = ['THREW ' + String(e && e.message).split('\n')[0]]; } finally { p.done(); }
      const hit = got.find((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${(hit || got[0] || 'every arm held').slice(0, 180)}`);
    }
    console.log(escaped ? `charge-sheaf --mutate: ${escaped} ESCAPED` : `charge-sheaf --mutate: ${MUTANTS.length}/${MUTANTS.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const { problems, got } = await guard(ROOT);
  for (const [cut, g] of Object.entries(got)) console.log(`  ${cut.padEnd(8)} sold one a use ${JSON.stringify(g.one.buys)} · in sheaves ${JSON.stringify(g.two.buys)}, ending with ${JSON.stringify(g.two.carry)} in hand`);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? `charge-sheaf: ${problems.length} FAILED` : 'charge-sheaf: green (CS-RULE the sheaf on a session, CS-HUNT a lone bow\'s buys = ceil(uses / sheaf), watched and closed alike)');
  process.exit(problems.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error('charge-sheaf: ' + (e && e.stack || e)); process.exit(2); });
