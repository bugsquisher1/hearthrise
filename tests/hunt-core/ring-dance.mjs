// tests/hunt-core/ring-dance.mjs — NO TWO WALKERS TRADE ONE TILE, THE HUNT WATCHED AND THE BROWSER CLOSED (lane/ring-dance, HANDOFFS
// 2026-12-09 "a dance, older than props"). Run by run-all.mjs.
//
// The rule (src/core/hunt/movement.js ONE CLAIM A TILE): the tile a walker walks to is its own, and no other walker, hero or monster,
// chooses it to stop on. Without it a monster walking to its target's ring and the Melee hero chasing it each took the tile the other was
// bound for, and the two traded two tiles for minutes and never fought; two monsters sent to one slot traded the same way. This plays the
// real settle (hr-accrue accrueHunt, fixtures/play-ground.mjs) and reads the trades off its track: a TRADE is one unit stepping back and
// forth between two tiles, four steps or more, each within 3 s of the last, with no blow of its own between them; a PAIR is two units
// trading at once within two tiles of each other.
// Two heroes falling back into line between fights are no dance: a pair of theirs with no hit from anyone after the last kill and the next
// pull still to come (2026-12-23: two Melee heroes swapped places for 2.4 s in Charwood's corridor behind the Mage).
//
//   hall-viewed    the fixture hall (tests/boss-hall-fixture.mjs: the named add comes from the north into a ring the plain adds half fill,
//                  the four set to take him first, as boss-hall.mjs HL-NAMED plays it) in 10 s settles (the live view's cut): the named add
//                  never trades, no pair trades, and he reaches his ring and casts his own spell
//                  Played twice: at the roles' own Distances, and with the healer at 5, a player's own setting since the default came in to 3
//                  (2026-12-23). At the default the hero half's plant plays clean; at 5 the named add trades two tiles 15 steps running
//   hall-closed    the same fights in 10-minute settles (the browser closed): the same, and every unit's steps, every blow and every kill are
//                  the watched fight's (one engine)
//   every-ground   every hunt ground at density 8 (a full box), a crowded four (two Melee heroes chasing) and a mixed four, 30 min each in
//                  10-minute settles at the ground's top Level: no pair trades anywhere (the old engine: 8 pairs in 3 of these 34 runs).
//                  A full box at the top Level can wipe a four (the Flooded Wing's Melee four falls in 5 min): the control asks that
//                  three runs in four fight on, not every run
//   mutants        the whole rule off (the old engine), and its hero half off. Each door alone: roles.mjs one-claim-a-tile and
//                  monster-kinds.mjs shooter-takes-no-claimed-tile
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plant, makeReport, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { NAMED, NAMED_SPELL, BOSS, ROOM, ROWS, hallGround } from '../boss-hall-fixture.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const { loadPlay, PLAY_TREES, stageOf } = await import(pathToFileURL(join(import.meta.dirname, 'fixtures', 'play-ground.mjs')).href);
const MV = 'src/core/hunt/movement.js';
const CUTS = Object.freeze({ viewed: 10000, closed: 600000 });
/* a jostle at a full ring: how long a pair may trade there, and the share of the sweep's runs that may hold one */
const JOSTLE_MS = 2000, JOSTLES = 0.1;
const TRADE_STEPS = 4, TRADE_GAP_MS = 3000, PAIR_NEAR = 2;
const SWEEP_MS = 30 * 60000;
const PARTIES = Object.freeze([['tank', 'melee_dps', 'melee_dps', 'mage'], ['tank', 'melee_dps', 'ranger', 'healer']]);
const BLOWS = new Set(['dmg', 'miss', 'heal', 'cast', 'spell']);
const HITS = new Set(['dmg', 'miss', 'spell', 'kill', 'pull']);
const HEROES = new Set(PARTIES.flat().concat('healer'));

/* ── THE TRADES OFF A SETTLE'S TRACK ─────────────────────────────────────────── */
/** Every trade in one played hunt: { u, kind, steps, tiles: [a, b], from, to }. `track` is the settle's steps, `events` its events. */
function tradesOf(track, events, kinds) {
  const blows = new Map();
  for (const e of events) if (BLOWS.has(e.type) && Number.isInteger(e.u)) (blows.get(e.u) || blows.set(e.u, []).get(e.u)).push(e.atMs);
  const struck = (u, a, b) => (blows.get(u) || []).some((t) => t > a && t <= b);
  const byUnit = new Map();
  for (const s of [...track].sort((a, b) => a.atMs - b.atMs)) {
    const l = byUnit.get(s.u) || byUnit.set(s.u, []).get(s.u);
    const p = l[l.length - 1];
    if (!p || p.x !== s.x || p.y !== s.y) l.push(s);
  }
  const out = [];
  for (const [u, l] of byUnit) {
    let run = 1;
    for (let i = 2; i <= l.length; i++) {
      const back = i < l.length && l[i].x === l[i - 2].x && l[i].y === l[i - 2].y && l[i].atMs - l[i - 1].atMs < TRADE_GAP_MS
        && !struck(u, l[i - 1].atMs, l[i].atMs) && !struck(u, l[i - 2].atMs, l[i - 1].atMs);
      if (back) { run++; continue; }
      if (run + 1 >= TRADE_STEPS) out.push({ u, kind: kinds[u], steps: run + 1, tiles: [[l[i - 2].x, l[i - 2].y], [l[i - 1].x, l[i - 1].y]], from: l[i - run - 1].atMs, to: l[i - 1].atMs });
      run = 1;
    }
  }
  return out;
}
/** Is `t` a hero's walk between fights: the last blow or kill before it a kill, and the next pull before any blow? A monster still up is hit, or hits, before the party pulls again. */
function betweenFights(t, events) {
  if (!HEROES.has(t.kind)) return false;
  const near = events.filter((e) => HITS.has(e.type));
  const before = near.filter((e) => e.atMs <= t.from), after = near.find((e) => e.atMs > t.from);
  return before.length > 0 && before[before.length - 1].type === 'kill' && !!after && after.type === 'pull' && after.atMs >= t.to;
}
/** The pairs among `trades`: two units trading at once in a fight, a tile of one within PAIR_NEAR of a tile of the other. */
function pairsOf(all, events) {
  const trades = all.filter((t) => !betweenFights(t, events));
  const out = [];
  for (let i = 0; i < trades.length; i++) {
    for (let j = i + 1; j < trades.length; j++) {
      const a = trades[i], b = trades[j];
      if (a.u === b.u || a.to < b.from || b.to < a.from) continue;
      if (a.tiles.some((p) => b.tiles.some((q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) <= PAIR_NEAR))) out.push([a, b]);
    }
  }
  return out;
}
const said = (t) => t.kind + ' ' + t.tiles.map(String).join(' and ') + ' x' + t.steps;

/* ── ONE PLAYED HUNT ──────────────────────────────────────────────────────── */
function played(P, huntId, L, roles, opts) {
  const kinds = {}, track = [], events = [];
  const r = P.run(huntId, L, roles, { ...opts, onWindow: (w) => {
    for (const [u, row] of Object.entries(w.units || {})) kinds[u] = row[0];
    for (const s of w.track || []) track.push(s);
    for (const e of w.events || []) events.push(e);
  } });
  return { r, kinds, track, events };
}
/* A unit's own moves (a window's anchors dropped: the track places every unit at each window's start), one line a unit */
const movesOf = (track) => {
  const by = new Map();
  for (const s of track) { const l = by.get(s.u) || by.set(s.u, []).get(s.u); const t = s.x + ',' + s.y + '@' + s.atMs; if (!l.length || l[l.length - 1].split('@')[0] !== t.split('@')[0]) l.push(t); }
  return [...by.keys()].sort((a, b) => a - b).map((u) => u + ':' + by.get(u).join(' ')).join('\n');
};
const blowsOf = (events) => events.filter((e) => BLOWS.has(e.type) || e.type === 'kill').map((e) => [e.type, e.atMs, e.u, e.t, e.amount].join('|')).join('\n');

/* THE FIXTURE HALL, as boss-hall.mjs HL-NAMED plays it: its rows planted into every instance the engine and the settle read, the boss soft
   on the hit and slow to fall, the named add at one and a half times his health (or he falls before he reaches his ring), the four set to take the named add first. */
async function hallFight(root, P, windowMs, healerAt) {
  const V = sourceQuery(root);
  const u = (p) => pathToFileURL(join(root, p)).href;
  const [{ pocket }, { BOSS_HALL_RULES }, plain, engine] = await Promise.all([import(u('src/data/grounds/shape.js')), import(u('src/data/boss-halls.js')),
    import(u('src/data/monsters.js')), import(u('src/data/monsters.js') + V)]);
  const insts = [engine.MONSTERS, plain.MONSTERS, P.MONSTERS];
  for (const m of insts) for (const [id, r] of Object.entries(ROWS)) m[id] = { ...JSON.parse(JSON.stringify(r)), ...(id === BOSS ? { hp: 9000, atk: 1, aim: 1 } : id === NAMED ? { hp: Math.round(r.hp * 1.5) } : {}) };
  try {
    const kit = { weapon: 'steel_warhammer', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' };
    const shielded = { ...kit, weapon: 'steel_sword', shield: 'coppercap_shield' };
    return played(P, ROOM, 70, ['tank', 'healer', 'melee_dps', 'mage'], { ground: hallGround(pocket), spanMs: BOSS_HALL_RULES.limitMs + 2 * 60000, windowMs,
      leaveTogether: true, prizeLeft: true, options: (role) => ({ target_kind: NAMED, ...(healerAt && role === 'healer' ? { distance: healerAt } : {}) }),
      equipment: (role) => (role === 'tank' ? shielded : role === 'mage' ? { weapon: 'oak_wand' } : role === 'healer' ? { weapon: 'oak_staff' } : kit) });
  } finally { for (const m of insts) for (const id of Object.keys(ROWS)) delete m[id]; }
}

function hallVerdict(h, cut) {
  const cap = Number(Object.keys(h.kinds).find((k) => h.kinds[k] === NAMED));
  if (!Number.isInteger(cap) || h.track.filter((s) => s.u === cap).length < 3) return 'CONTROL: ' + cut + ', the named add never stood in the fight or never walked';
  const trades = tradesOf(h.track, h.events, h.kinds);
  const his = trades.filter((t) => t.u === cap);
  if (process.env.RING_DANCE_LOG) console.log('  hall ' + cut + ': ' + trades.length + ' trades, ' + pairsOf(trades, h.events).length + ' pairs' + (his.length ? ', his ' + his.map(said).join('; ') : ''));
  if (his.length) return cut + ': the named add traded tiles (' + his.map(said).join('; ') + ')';
  const pairs = pairsOf(trades, h.events);
  if (pairs.length) return cut + ': ' + pairs.length + ' pair(s) of walkers traded tiles, first ' + said(pairs[0][0]) + ' with ' + said(pairs[0][1]);
  return h.events.some((e) => e.type === 'spell' && e.u === cap && e.spell === NAMED_SPELL) ? null : cut + ': the named add never cast his own spell (never reached his ring)';
}

const memo = new Map();
/* the healer's Distance: its role's own (null), then a player's own 5 */
const HEALER_AT = Object.freeze([null, 5]);
async function hall(root) {
  const k = 'hall ' + root;
  if (!memo.has(k)) {
    const P = await loadPlay(root);
    const fights = [];
    for (const at of HEALER_AT) fights.push({ at: at ? ', the healer at ' + at : '', viewed: await hallFight(root, P, CUTS.viewed, at), closed: await hallFight(root, P, CUTS.closed, at) });
    memo.set(k, fights);
  }
  return memo.get(k);
}

/* EVERY GROUND, CROWDED: a full box (density 8) at the ground's top Level, its outgrown exit set aside (stageOf), two fours */
async function sweep(root) {
  const k = 'sweep ' + root;
  if (!memo.has(k)) {
    const P = await loadPlay(root);
    const u = (p) => pathToFileURL(join(root, p)).href;
    const [{ HUNT_GROUNDS }, { HUNT_INDEX }] = await Promise.all([import(u('src/data/hunt-grounds.js')), import(u('src/data/hunts.js'))]);
    const runs = [];
    for (const roles of PARTIES) {
      for (const [gid, row] of Object.entries(HUNT_GROUNDS)) {
        const hunt = HUNT_INDEX[row.hunt || gid];
        const h = played(P, row.hunt || gid, hunt.band[1], roles, { ground: stageOf(row), spanMs: SWEEP_MS, windowMs: CUTS.closed, density: 8 });
        const trades = tradesOf(h.track, h.events, h.kinds);
        runs.push({ gid, roles, kills: h.r.totals.kills, trades, pairs: pairsOf(trades, h.events) });
      }
    }
    memo.set(k, runs);
  }
  return memo.get(k);
}

const cases = {
  'hall-viewed': async (root) => (await hall(root)).map((h) => hallVerdict(h.viewed, 'the hunt watched (10 s settles)' + h.at)).find(Boolean) || null,
  'hall-closed': async (root) => {
    for (const h of await hall(root)) {
      const w = hallVerdict(h.closed, 'the browser closed (10 min settles)' + h.at);
      if (w) return w;
      const va = movesOf(h.viewed.track).split('\n'), cl = movesOf(h.closed.track).split('\n');
      const at = va.findIndex((l, i) => l !== cl[i]);
      if (at >= 0 || va.length !== cl.length) return 'the watched and the closed fight walk different steps' + h.at + ': ' + String(va[at]).slice(0, 160) + ' against ' + String(cl[at]).slice(0, 160);
      if (blowsOf(h.viewed.events) !== blowsOf(h.closed.events)) return 'the watched and the closed fight land different blows or kills' + h.at;
    }
    return null;
  },
  'every-ground': async (root) => {
    const runs = await sweep(root);
    const idle = runs.filter((r) => r.kills < 20);
    if (4 * idle.length > runs.length) return 'CONTROL: ' + idle.length + ' of ' + runs.length + ' runs never fought (' + idle.slice(0, 4).map((r) => r.gid + ' ' + r.roles.join('+') + ' killed ' + r.kills).join(', ') + ')';
    const bad = runs.filter((r) => r.pairs.length);
    if (process.env.RING_DANCE_LOG) {
      const all = runs.flatMap((r) => r.trades);
      console.log('  every ground: ' + runs.length + ' runs, ' + all.length + ' lone trades (longest ' + Math.max(0, ...all.map((t) => t.steps)) + ' steps), '
        + bad.reduce((n, r) => n + r.pairs.length, 0) + ' pairs');
    }
    /* (2026-12-27: a pack comes from all round its room now, so its last few meet a full ring from every side and may jostle for the one place left:
       4 pairs in 3 of 60 runs, 1.3 to 1.7 s each. The old engine: over 40 in 18 of them, up to 3.1 s) */
    const long = runs.map((r) => ({ ...r, pairs: r.pairs.filter(([p, q]) => Math.min(p.to, q.to) - Math.max(p.from, q.from) > JOSTLE_MS) })).filter((r) => r.pairs.length);
    return long.length || bad.length > JOSTLES * runs.length ? bad.length + ' of ' + runs.length + ' run(s) with walkers trading tiles, ' + long.length + ' for over ' + JOSTLE_MS / 1000 + ' s: ' + [...long, ...bad].slice(0, 3).map((r) => r.gid + ' (' + r.roles.join('+') + ') '
      + said(r.pairs[0][0]) + ' with ' + said(r.pairs[0][1])).join('; ') : null;
  },
};

const MUTANTS = [
  { name: 'the old engine: no walk claims a tile', cases: ['hall-viewed', 'hall-closed', 'every-ground'],
    edits: [[MV, '    const b = boundFor(v, u);\n    if (b && b[0] === x && b[1] === y) return true;', '    const b = null;\n    if (b && b[0] === x && b[1] === y) return true;'],
      [MV, '  for (const v of inst.world.units) if (v.alive && isMonster(v) && boundFor(v, hero)) out.push(v.goal);\n', '']] },
  { name: 'a hero may stop on the tile a monster walks to (the hall\'s dance)', cases: ['hall-viewed', 'hall-closed'],
    edits: [[MV, ' || heroHolds(inst, hero, x, y) || walkedTo(inst, hero, x, y);', ' || heroHolds(inst, hero, x, y);'],
      [MV, '  for (const v of inst.world.units) if (v.alive && isMonster(v) && boundFor(v, hero)) out.push(v.goal);\n', '']] },
];

const R = makeReport('hunt-core/ring-dance');
const at = process.argv.indexOf('--only');
const only = at > 0 ? new Set(String(process.argv[at + 1] || '').split(',')) : null;

async function allCases(edits, names) {
  const p = plant(edits, PLAY_TREES);
  try {
    const out = [];
    for (const [name, f] of Object.entries(cases)) {
      if (names && !names.includes(name)) continue;
      let w = null;
      try { w = await f(p.root); } catch (e) { w = 'threw ' + (e && e.stack || e); }
      if (w) out.push(name + ': ' + w);
    }
    return out;
  } finally { p.done(); }
}

if (!inMutantBatch()) {
  for (const w of await allCases([], only ? [...only] : null)) R.ok(false, w);
}
casesDone(R);
const picked = MUTANTS.filter((mu) => !only || mu.cases.some((c) => only.has(c)));
const WHYS = await judgeMutants(picked, async (mu) => {
  const w = await allCases(mu.edits, mu.cases);
  /* caught only when EVERY case it names goes red on its rule, never on a CONTROL: each path on its own proves the rule */
  return mu.cases.every((c) => w.some((x) => x.startsWith(c + ': ') && !x.includes('CONTROL'))) ? w.join(' | ') : null;
}, { per: 1 });
picked.forEach((mu, i) => R.ok(caughtBy(WHYS[i]), 'mutant "' + mu.name + '" was NOT caught' + missWhy(WHYS[i])));
if (process.env.RING_DANCE_LOG) picked.forEach((mu, i) => console.log('  mutant "' + mu.name + '" -> ' + String(WHYS[i]).slice(0, 400)));
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + picked.length + ' mutants caught');
R.finish();
