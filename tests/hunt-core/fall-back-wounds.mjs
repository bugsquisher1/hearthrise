// tests/hunt-core/fall-back-wounds.mjs — A FALL BACK KEEPS THE PACK'S WOUNDS (the game designer's NK-1, 2026-11-30; docs/design/redesign/
// 12-targets.md section 10: "you back off to rest, the pack you hurt stays hurt for a while, you come back and finish it"). Run by run-all.mjs.
// src/core/hunt/pull-cycle.js breakOff turns the pack home holding its HP until DANGER.woundsMs after the fall back (leash.js resetPack
// `until`, the pack's persisted `woundsUntil`); a pull inside the window fights it where it stood (fitPull: never re-formed, each share kept);
// a pack nobody pulled heals whole at the window's end (respawnPacks, leash.js healPack). The leash and a leader's death heal at once.
// The viewed half (the browser's engine holds and heals the same wounds, every commit matching) is tests/hunt-live.mjs LV-WOUNDS.
//
//   hold     a Careful hero under its line breaks the pull off: the pack's monsters keep their HP and a boss's add stays, they turn home,
//            the pack holds `woundsUntil` = the fall back + DANGER.woundsMs (named on its pack_reset), and the world carries it through
//            its stored form (a settle cut inside the window keeps it).
//   resume   a pull inside the window fights the pack as it stood: not re-formed at the step's size (a whole pack is: the control), the
//            wounded monster's share of its bar kept, the window over; and nothing heals it mid-fight, however long the fight runs.
//   heal     a pack nobody pulls holds its wounds to the last sub-step of the window and heals whole at its end, its add gone.
//   emptied  a held pack whose last monster falls outside the pull (a bleed as it walks home) is cleared by the route when it comes back
//            (alive false, its respawn set) and stands up again: never left alive with nobody in it, passed by forever.
//   reset    the leash's reset and a leader's death heal at once and hold nothing (no `until`).
//   sewer    THE no-kills REPRO (CONFLICTS 2026-11-29 FINDING 1): the matrix's Level 5 hammer alone on Careful at the Sewer's floor, in the
//            band's floor kit and played bar (tools/balance-program/redesign/kill-gaps.mjs's cell, the real settle, the browser closed),
//            kills at least SEWER_MIN in an hour. Before NK-1 it fell back every few seconds onto a pack made whole: 2 to 4 kills an hour.
//   hask     FINDING 2's Barrows half: a lone Level 55 tank on Steady from the start a company that held the floor gets, three hours on the
//            real settle: every Captain Hask fight (his first blow taken to his fall) is under HASK_MAX_MIN, at least one of them broke
//            off and came back (a fall back while he stood hurt), and two settle cuts read the same fights. Before
//            NK-1 a fall back healed him whole: 20.7 and 22.9 min fights in the same hunt.
//   mutants  each half of the rule planted back, each caught by its own case.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadCore, plant, makeReport, groundRow, instOf, hero, world, subStep, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
const imp = (root, p) => import(pathToFileURL(join(root, p)).href + V);
const impBare = (root, p) => import(pathToFileURL(join(root, p)).href);
const { PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);

/* the designer's acceptance lines (12-targets.md section 10 NK-1) */
const SEWER_MIN = 80;   // (60 -> 80, 2026-12-25: with the Sewer's lighter monsters a healed-at-once pack still gave 44 to 67 kills, the shipped rule 109)
const HASK_MAX_MIN = 20;

const load = async (root) => {
  const M = await loadCore(root);
  M.danger = await imp(root, 'src/core/hunt/danger.js');
  M.dangerData = await imp(root, 'src/data/danger.js');
  return M;
};

/* Pocket 0 of the h1 ground with a boss's wave on it (leash.js isAdd reads a pocket's `adds`), the rest as built. */
const GROUND = groundRow({ pockets: [
  { room: [10, 1, 18, 6], spawns: [{ monster: 'rat', x: 14, y: 3 }, { monster: 'rat', x: 15, y: 4 }], adds: [{ monster: 'rat', x: 17, y: 5 }] },
  { room: [1, 1, 8, 6], spawns: [{ monster: 'slime', x: 4, y: 3 }] },
  { room: [1, 8, 18, 8], spawns: [{ monster: 'rat', x: 9, y: 8 }] },
] });
const T = 5000;
const monsOf = (w, p) => w.units.filter((u) => u.side === 'mon' && u.alive && u.pocket === p);
const addsOf = (w) => w.units.filter((u) => u.side === 'mon' && u.alive && u.pocket === 0 && !u.home);

/* A Careful hero beside pocket 0's pack, pulled at T - 4000 ms, one rat hurt to 40% and an add of the wave standing (`add`). */
function fight(M, { add = true, risk = 'careful' } = {}) {
  const h = hero(M, 1, 14, 4, { hp: 30, maxHp: 30 });
  const w = world(M, [h], { leader: 1, phase: 'travel', routeIdx: 0, nextId: 10,
    packs: [{ aggro: false, holder: null, alive: false }, { aggro: false, holder: null, alive: false }, { aggro: false, holder: null, alive: false }] });
  M.danger.openDanger(w, risk, 0);
  const inst = { ...instOf(M, w, GROUND), makeUnit: M.worldstate.makeUnit };
  M.pullcycle.spawnPack(inst, 0, subStep(0));
  M.pullcycle.runPhase(inst, subStep(T - 4000));
  const [hurt, whole] = monsOf(w, 0);
  if (hurt) hurt.hp = Math.round(hurt.maxHp * 0.4);
  if (add) {
    w.units.push(M.worldstate.makeUnit({ id: w.nextId, side: 'mon', kind: 'rat', pocket: 0, alive: true, hp: 3, maxHp: 10, target: 1, home: null,
      x: 17, y: 5, fx: 17, fy: 5, speed: 2400 }));
    w.nextId += 1;
  }
  return { w, inst, h, hurt, whole };
}

/* The fall back: a hero under the stance's line at the next sub-step (danger.js breaksOff, pull-cycle.js breakOff). */
function fallBack(M, f) {
  f.w.low = 100;
  const sc = subStep(T);
  M.pullcycle.runPhase(f.inst, sc);
  return sc;
}

const CASES = {
  hold(M) {
    const f = fight(M);
    if (f.w.phase !== 'fight' || !f.w.packs[0].aggro || !f.hurt || !f.whole) return 'CONTROL: the hero beside the pack did not pull it (' + f.w.phase + ')';
    const hurtHp = f.hurt.hp, wholeHp = f.whole.hp;
    const sc = fallBack(M, f);
    const pk = f.w.packs[0], until = T + M.dangerData.DANGER.woundsMs;
    if (f.w.phase !== 'regroup' || pk.aggro) return 'CONTROL: the hero under the Careful line did not fall back (' + f.w.phase + ', aggro ' + pk.aggro + ')';
    if (!(M.dangerData.DANGER.woundsMs > 0)) return 'the data holds no window: DANGER.woundsMs ' + M.dangerData.DANGER.woundsMs;
    if (f.hurt.hp !== hurtHp || f.whole.hp !== wholeHp) return 'the fall back healed the pack: ' + hurtHp + ' -> ' + f.hurt.hp + ' and ' + wholeHp + ' -> ' + f.whole.hp;
    if (addsOf(f.w).length !== 1) return 'the wave left with the fall back (' + addsOf(f.w).length + ' adds standing): the boss keeps his wounds and his file';
    if (pk.woundsUntil !== until) return 'the pack holds its wounds until ' + pk.woundsUntil + ', not the fall back + DANGER.woundsMs (' + until + ')';
    if (monsOf(f.w, 0).some((m) => m.target !== null)) return 'a monster of the broken-off pack still holds a target';
    if (!f.hurt.goal || f.hurt.goal[0] !== f.hurt.home[0] || f.hurt.goal[1] !== f.hurt.home[1]) return 'the hurt rat does not walk home: goal ' + JSON.stringify(f.hurt.goal);
    const ev = sc.events.find((e) => e.type === 'pack_reset' && e.pocket === 0);
    if (!ev || ev.until !== until) return 'the pack_reset does not name the window: ' + JSON.stringify(ev);
    /* through the stored form, as a settle cut inside the window carries it */
    const back = M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(f.w))));
    if (back.packs[0].woundsUntil !== until) return 'the stored world dropped the window: ' + back.packs[0].woundsUntil;
    if (back.units.find((u) => u.id === f.hurt.id).hp !== hurtHp) return 'the stored world dropped the wound';
    return null;
  },
  resume(M) {
    /* the control: a whole pack (no wounds, nothing down) at another step's size is re-formed at it */
    const c = fight(M, { add: false });
    c.w.packs[0].aggro = false; c.w.phase = 'travel'; c.w.density = 3;
    for (const m of monsOf(c.w, 0)) m.hp = m.maxHp;
    M.pullcycle.runPhase(c.inst, subStep(T + 30000));
    if (c.w.phase !== 'fight' || monsOf(c.w, 0).length !== 3) return 'CONTROL: a whole pack at another size was not re-formed (' + monsOf(c.w, 0).length + ' of 3)';
    const f = fight(M, { add: false });
    fallBack(M, f);
    const share = Math.round((f.hurt.hp * 1000) / f.hurt.maxHp);
    f.w.phase = 'travel'; f.w.density = 3;
    M.pullcycle.runPhase(f.inst, subStep(T + 30000));
    const pk = f.w.packs[0];
    if (f.w.phase !== 'fight' || !pk.aggro) return 'CONTROL: the party did not pull the pack again inside the window (' + f.w.phase + ')';
    const mons = monsOf(f.w, 0);
    if (mons.length !== 2 || !mons.includes(f.hurt)) return 'the wounded pack was re-formed: ' + mons.length + ' monsters stand, the hurt rat ' + (mons.includes(f.hurt) ? 'among them' : 'gone');
    if (Math.abs(Math.round((f.hurt.hp * 1000) / f.hurt.maxHp) - share) > 1) return 'the hurt rat came back at ' + f.hurt.hp + ' of ' + f.hurt.maxHp + ', not its share ' + share;
    if (pk.woundsUntil !== 0) return 'the pull left the heal pending (' + pk.woundsUntil + '): its wounds are the pull\'s now';
    const hp = f.hurt.hp;
    for (const at of [T + 60000, T + 60100, T + 120000]) M.pullcycle.respawnPacks(f.inst, subStep(at));
    return f.hurt.hp === hp ? null : 'the pack healed in the middle of its pull: ' + hp + ' -> ' + f.hurt.hp;
  },
  heal(M) {
    const f = fight(M);
    fallBack(M, f);
    const pk = f.w.packs[0], hp = f.hurt.hp;
    M.pullcycle.respawnPacks(f.inst, subStep(pk.woundsUntil - 100));
    if (f.hurt.hp !== hp || pk.woundsUntil === 0) return 'the pack healed before its window ended (' + hp + ' -> ' + f.hurt.hp + ')';
    if (addsOf(f.w).length !== 1) return 'the wave left before the window ended';
    M.pullcycle.respawnPacks(f.inst, subStep(pk.woundsUntil));
    if (f.hurt.hp !== f.hurt.maxHp || f.whole.hp !== f.whole.maxHp) return 'the window ended and the pack stayed hurt: ' + f.hurt.hp + ' of ' + f.hurt.maxHp;
    if (addsOf(f.w).length) return 'the window ended and the wave still stands';
    return pk.woundsUntil === 0 ? null : 'the healed pack still holds a window: ' + pk.woundsUntil;
  },
  emptied(M) {
    /* the hurt pack walks home and dies of a bleed before the party is back (fallen outside a pull, as a status tick lands it): the route
       finds it empty, clears it as a pull's last kill does, and it stands up again after its respawn, never passed by forever */
    const f = fight(M, { add: false });
    fallBack(M, f);
    for (const m of monsOf(f.w, 0)) M.pullcycle.fallen(f.inst, m, subStep(T + 2000));
    const pk = f.w.packs[0];
    if (!pk.alive || monsOf(f.w, 0).length) return 'CONTROL: the pack did not stand empty after its last monster fell outside the pull';
    f.w.phase = 'travel';
    M.pullcycle.runPhase(f.inst, subStep(T + 3000));
    if (pk.alive || pk.woundsUntil !== 0) return 'the route passed an empty pack by and left it standing (alive ' + pk.alive + ', held until ' + pk.woundsUntil + ')';
    const back = pk.respawnAtMs;
    if (!(back > T + 3000)) return 'the emptied pack was given no respawn: ' + back;
    M.pullcycle.respawnPacks(f.inst, subStep(back));
    return pk.alive && monsOf(f.w, 0).length ? null : 'the emptied pack never stood up again at its respawn (' + monsOf(f.w, 0).length + ' monsters)';
  },
  reset(M) {
    const f = fight(M);
    const sc = subStep(T);
    M.leash.resetPack(f.inst, 0, sc);
    if (f.hurt.hp !== f.hurt.maxHp || addsOf(f.w).length || f.w.packs[0].woundsUntil !== 0) return 'the leash\'s reset held the wounds (' + f.hurt.hp + ' of ' + f.hurt.maxHp + ')';
    if (sc.events.some((e) => e.type === 'pack_reset' && e.until !== undefined)) return 'the leash\'s reset named a window';
    const d = fight(M);
    M.pullcycle.fallen(d.inst, d.h, subStep(T));
    if (d.hurt.hp !== d.hurt.maxHp || d.w.packs[0].woundsUntil !== 0) return 'a leader\'s death held the wounds (' + d.hurt.hp + ' of ' + d.hurt.maxHp + ')';
    return null;
  },
};

/* ── THE REPROS ON THE REAL SETTLE (the browser closed) ── */

/** sewer: the cell kill-gaps.mjs plays (progression-grid.mjs buildCell, LOW kit, played bar), on `root`'s engine, one hour. */
async function sewer(root) {
  const { loadGridData, buildCell } = await impBare(ROOT, 'tools/balance-program/progression-grid.mjs');
  const { loadKits } = await impBare(ROOT, 'tools/balance-program/grid-kit.mjs');
  const { loadCellRunner } = await impBare(ROOT, 'tools/balance-sim/cell.mjs');
  const H = await imp(ROOT, 'src/data/hunts.js'), DG = await imp(ROOT, 'src/data/danger.js');
  const id = 'millrace_sewer', L = H.HUNT_INDEX[id].band[0];
  const start = Math.max(0, ((DG.DANGER_GROUNDS[id] && DG.DANGER_GROUNDS[id].floorStep) || 0) - DG.DANGER.startMargin);
  const b = buildCell(await loadGridData(ROOT), await loadKits(ROOT), { L, gear: 'low', styles: ['hammer'], tier: 'normal', ground: id });
  const R = await loadCellRunner(root);
  const r = R.runCell({ ...b.cell, options: { risk: 'careful', danger: start }, hours: 1, seeds: 1, segmentH: 1, id: 'NK1:sewer', seedBase: 1000 });
  const kills = Math.round(r.party.killsPerH * r.party.hours);
  console.log('  sewer: a Level ' + L + ' hammer alone on Careful at the Sewer\'s floor (LOW kit, played bar) killed ' + kills + ' in an hour');
  return kills >= SEWER_MIN ? null : 'the Sewer\'s floor hammer on Careful killed ' + kills + ' in an hour, under ' + SEWER_MIN + ' (a fall back erases its progress)';
}

/** hask: his fights for a lone Level 55 tank on Steady, three hours, cut in `windowMs` windows: [{ ms, broke }]. */
function haskFights(P, G, DG, windowMs) {
  const id = 'muster_barrows';
  const pocket = G.HUNT_GROUNDS[id].pockets.findIndex((p) => p.spawns.some((s) => s.monster === 'captain_hask'));
  const start = DG.DANGER_GROUNDS[id].floorStep - DG.DANGER.startMargin;
  const fights = []; let open = null;
  /* (Balanced: on a tank's default, Defensive since 2026-12-22, he holds every fight and nothing breaks off) */
  /* (the fixture's Level 55 tank with legs and boots on, item Level 0: an empty slot costs its blows, data/amount.js bareBp) */
  const equipment = { weapon: 'mithril_sword', shield: 'coppercap_shield', body: 'mithril_platebody', helmet: 'steel_helm', pants: 'apprentice_pants', boots: 'apprentice_boots' };
  P.run(id, 55, ['tank'], { spanMs: 3 * 3600000, windowMs, equipment, options: () => ({ stance: 'balanced' }), plan: { risk: 'steady', danger: start }, bag: () => ({ cooked_shrimp: { loaded: 5000 } }),
    onWindow: (out) => { for (const e of out.events || []) {
      const b = out.units && out.units[e.t];
      /* a fall back while he stands hurt (danger.js: a pull's end read under the stance's line), whatever it does to his barrow */
      if (e.type === 'danger' && (e.why === 'fall' || e.why === 'death') && open) open.broke = true;
      if (!b || b[0] !== 'captain_hask') continue;
      if (e.type === 'dmg' && !open) open = { from: e.atMs, broke: false };
      if (e.type === 'kill' && open) { fights.push({ ms: e.atMs - open.from, broke: open.broke }); open = null; }
    } } });
  return { fights, pocket };
}
async function hask(root) {
  const { loadPlay } = await impBare(root, 'tests/hunt-core/fixtures/play-ground.mjs');
  const P = await loadPlay(root);
  const G = await imp(root, 'src/data/hunt-grounds.js'), DG = await imp(root, 'src/data/danger.js');
  const a = haskFights(P, G, DG, 600000), b = haskFights(P, G, DG, 90000);
  const min = (ms) => Math.round(ms / 6000) / 10;
  console.log('  hask: a lone Level 55 tank on Steady, Captain Hask\'s fights (min): ' + a.fights.map((f) => min(f.ms) + (f.broke ? ' (broke off)' : '')).join(', '));
  if (a.pocket < 0) return 'CONTROL: no barrow of the Muster Barrows holds Captain Hask';
  if (a.fights.length < 3) return 'CONTROL: the tank felled Captain Hask ' + a.fights.length + ' times in three hours';
  if (!a.fights.some((f) => f.broke)) return 'CONTROL: no Hask fight broke off and came back (the case reads no fall back)';
  const slow = a.fights.filter((f) => f.ms >= HASK_MAX_MIN * 60000);
  if (slow.length) return 'Captain Hask took ' + slow.map((f) => min(f.ms)).join(', ') + ' min to fall, at or over ' + HASK_MAX_MIN + ' (a fall back healed him)';
  return JSON.stringify(a.fights) === JSON.stringify(b.fights) ? null : 'the 90 s cut read other fights: ' + JSON.stringify(b.fights.map((f) => min(f.ms)));
}

const R = makeReport('hunt-core/fall-back-wounds');
const runCases = (M, only) => {
  const out = [];
  for (const [n, fn] of Object.entries(CASES)) {
    if (only && !only.includes(n)) continue;
    let w = null;
    try { w = fn(M); } catch (e) { w = 'threw ' + (e && e.stack || e); }
    if (w) out.push(n + ': ' + w);
  }
  return out;
};
async function playCases(root, only) {
  const out = [];
  for (const [n, fn] of [['sewer', sewer], ['hask', hask]]) {
    if (only && !only.includes(n)) continue;
    let w = null;
    try { w = await fn(root); } catch (e) { w = 'threw ' + (e && e.stack || e); }
    if (w) out.push(n + ': ' + w);
  }
  return out;
}

if (!inMutantBatch()) {
  for (const w of runCases(await load(ROOT))) R.ok(false, w);
  for (const w of await playCases(ROOT)) R.ok(false, w);
}

/* The whole src for the cell (it reads the client's hunt list), the settle and the fixtures for the play-ground cases. */
const TREES = ['src', 'tests/hunt-core/fixtures', ...PLAY_TREES];
const BREAK = ['src/core/hunt/pull-cycle.js', '  for (let p = 0; p < w.packs.length; p++) if (w.packs[p].aggro) resetPack(inst, p, sc, sc.atMs + DANGER.woundsMs);',
  '  for (let p = 0; p < w.packs.length; p++) if (w.packs[p].aggro) resetPack(inst, p, sc);'];
casesDone(R);
const MUTANTS = [
  { name: 'a fall back heals the pack at once', edits: [BREAK], cases: ['hold'] },
  { name: 'a fall back heals the pack at once (the Sewer\'s hammer)', edits: [BREAK], cases: ['sewer'] },
  { name: 'a fall back heals the pack at once (Captain Hask)', edits: [BREAK], cases: ['hask'] },
  { name: 'the wave leaves with the fall back', edits: [['src/core/hunt/leash.js', '    u.goal = u.home ? [u.home[0], u.home[1]] : null;\n  }\n',
    '    u.goal = u.home ? [u.home[0], u.home[1]] : null;\n    if (isAdd(inst, u)) { u.alive = false; u.hp = 0; }\n  }\n']], cases: ['hold'] },
  { name: 'the window does not survive a settle cut', edits: [['src/core/hunt/pull-cycle.js', "['respawnAtMs', 'int'], ['woundsUntil', 'int']]", "['respawnAtMs', 'int']]"]], cases: ['hold'] },
  { name: 'a wounded pack is re-formed whole', edits: [['src/core/hunt/danger.js', ' || pk.woundsUntil > 0);', ');']], cases: ['resume'] },
  { name: 'a pull leaves the heal pending (the pack heals mid-fight)', edits: [['src/core/hunt/pull-cycle.js', '  pack.woundsUntil = 0;\n  pack.aggro = true;', '  pack.aggro = true;']], cases: ['resume'] },
  { name: 'the held wounds never heal', edits: [['src/core/hunt/pull-cycle.js', '    if (pack.woundsUntil > 0 && sc.atMs >= pack.woundsUntil) healPack(inst, p);\n', '']], cases: ['heal'] },
  { name: 'the window heals a sub-step early', edits: [['src/core/hunt/pull-cycle.js', 'sc.atMs >= pack.woundsUntil) healPack', 'sc.atMs >= pack.woundsUntil - 100) healPack']], cases: ['heal'] },
  { name: 'the window\'s heal keeps the wave', edits: [['src/core/hunt/leash.js', "    if (isAdd(inst, u)) { u.alive = false; u.hp = 0; u.goal = null; gone.add(u.id); continue; }\n", '']], cases: ['heal'] },
  { name: 'the route passes an emptied pack by', edits: [['src/core/hunt/pull-cycle.js', '    if (w.packs[p].alive && !w.packs[p].aggro) { w.packs[p].alive = false; w.packs[p].woundsUntil = 0; w.packs[p].respawnAtMs = sc.atMs + respawnMsOf(inst); }\n', '']], cases: ['emptied'] },
  { name: 'every reset holds the wounds', edits: [['src/core/hunt/leash.js', '  const held = until > sc.atMs;', '  const held = true; until = until || sc.atMs + 60000;']], cases: ['reset'] },
];
const unit = (mu) => mu.cases.some((c) => CASES[c]);
const WHYS = await judgeMutants(MUTANTS, async (mu) => {
  const p = plant(mu.edits, unit(mu) ? [] : TREES);
  try {
    const w = unit(mu) ? runCases(await load(p.root), mu.cases) : await playCases(p.root, mu.cases);
    return w.find((x) => mu.cases.some((c) => x.startsWith(c + ': '))) || null;
  } finally { p.done(); }
}, { per: 4 });
MUTANTS.forEach((mu, i) => R.ok(caughtBy(WHYS[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.cases.join(', ') + missWhy(WHYS[i])));
if (!R.fails.length) console.log('  ' + (Object.keys(CASES).length + 2) + ' cases, ' + MUTANTS.length + ' mutants caught');
R.finish();
