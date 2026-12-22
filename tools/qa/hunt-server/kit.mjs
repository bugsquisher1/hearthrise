// Shared pieces of the hunt server benchmarks: the shipped engine, unmodified, driven three ways.
//   batch   accrueHunt(window): decode the stored world, simulate, encode (what every save does today)
//   live    the world object stays in memory; the window is played in `stepMs` pieces and the save is built at its end
// Nothing here changes src/ or supabase/: two generated copies (accrue-hunt with its private helpers exported, the
// play-ground fixture as a generator so many parties interleave in one process) are written beside the originals' imports.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const ROOT = process.env.BENCH_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const put = (f, t) => { if (!existsSync(f) || readFileSync(f, 'utf8') !== t) writeFileSync(f, t); };
const must = (t, a, b) => { if (!t.includes(a)) throw new Error('kit: source moved, no ' + a.slice(0, 60)); return t.replace(a, b); };
{
  const d = join(ROOT, 'supabase/functions/hr-accrue');
  put(join(d, 'accrue-hunt.bench.js'), readFileSync(join(d, 'accrue-hunt.js'), 'utf8') + '\nexport { memberDelta, analyzerOf, displayOnly, decodeWorld, utf8Bytes };\n');
  const p = join(ROOT, 'tests/hunt-core/fixtures');
  let t = readFileSync(join(p, 'play-ground.mjs'), 'utf8');
  t = must(t, 'const run = (huntId, L, roles, opts = {}) => {', 'const run = function* (huntId, L, roles, opts = {}) {');
  t = must(t, 'const out = AC.accrueHunt({', 'const out = yield ({');
  put(join(p, 'play-ground.bench.mjs'), t);
}
const u = (p) => pathToFileURL(join(ROOT, p)).href;
const A = await import(u('supabase/functions/hr-accrue/accrue-hunt.bench.js'));
const SIM = await import(u('src/core/combat-sim.js'));
const MEM = await import(u('src/core/member.js'));
const DNG = await import(u('src/core/hunt/danger.js'));
const SEED = await import(u('supabase/functions/hr-accrue/hunt-seed.js'));
export const { accrueHunt } = A;
export const PLAY = await (await import(u('tests/hunt-core/fixtures/play-ground.bench.mjs'))).loadPlay(ROOT);
const TICK = (await import(u('src/core/combat.js'))).COMBAT_BALANCE.tickMs;
export const TOWER = (await import(u('src/data/hunt-grounds.js'))).TOWER_GROUNDS.the_burning_tower;
const PPC = await import(u('tests/per-player-cost.mjs'));
const PB = await import(u('tools/balance-sim/played.mjs'));
export const HEAVY = PPC.HEAVY_FOUR, OWN = PPC.OWN_FOUR;

/** Open a window on a live world: the member inputs are the save's, the world is the object the last window left. */
export function openLive(inp, liveWorld) {
  const ctx = { items: SIM.fightItems(inp.items, inp.ground, inp.members), monsters: inp.monsters };
  const sides = inp.members.slice().sort((a, b) => (a.key < b.key ? -1 : 1)).map((m) => MEM.memberSide(m, ctx));
  MEM.sharePurses(sides);
  const world = liveWorld || (inp.instance.world ? A.decodeWorld(inp.instance.world) : null);
  return { inp, ctx, sides, world, swing0: world ? world.swing : 0, at: Math.floor(inp.instance.nextSwingAtMs), from0: Math.floor(inp.instance.nextSwingAtMs),
    seed: SEED.seederFor(String(inp.secret), String(inp.instance.id)), swingFrom: new Map(sides.map((s) => [s.mi.key, s.hs.swingIndex])),
    events: [], units: {}, kinds: {}, sum: {} };
}
/** Play to `toMs`. Answers the step's own events (what a watcher would be sent). */
export function stepLive(s, toMs) {
  if (!(toMs > s.at)) return [];
  const { inp } = s;
  const sim = SIM.simulateHuntInstance({ world: s.world, worldSwing: 0, nextSwingAtMs: s.at, members: s.sides.map((x) => x.member) },
    { toMs, tickMs: TICK, seed: s.seed, ground: inp.ground, grid: inp.grid, monsters: s.ctx.monsters, items: s.ctx.items, sessionMode: inp.sessionMode,
      ...(Number.isInteger(inp.towerFloor) ? { towerFloor: inp.towerFloor } : {}), ...(inp.personalLoot === true ? { personalLoot: true } : {}) });
  s.world = sim.world; s.at = sim.nextSwingAtMs;
  for (const e of sim.events) s.events.push(e);
  Object.assign(s.kinds, sim.kinds);
  for (const k in sim.units) if (!s.units[k]) s.units[k] = sim.units[k];
  for (const [k, m] of Object.entries(sim.members)) {
    const o = s.sum[k];
    if (!o) { s.sum[k] = m; continue; }
    o.ticks += m.ticks; o.kills += m.kills; o.deaths += m.deaths; o.died = o.deaths > 0;
    if (m.deathLog.length) o.deathLog = o.deathLog.concat(m.deathLog);
    for (const x in m.xpLost) o.xpLost[x] = (o.xpLost[x] || 0) + m.xpLost[x];
    if (m.huntEvents.length) o.huntEvents = o.huntEvents.concat(m.huntEvents);
    o.huntEnded = m.huntEnded; o.unitId = m.unitId; if (m.unitIdEver !== null) o.unitIdEver = m.unitIdEver;
    if (m.tower) o.tower = { floors: (o.tower ? o.tower.floors : []).concat(m.tower.floors) };
  }
  return sim;
}
/** Build the save: the same object accrueHunt answers (its own private builders). */
export function closeLive(s) {
  const { inp } = s, fromMs = Math.floor(inp.window.fromMs), toMs = Math.floor(inp.window.toMs);
  const unitIds = [...new Set(Object.values(s.sum).map((m) => m.unitIdEver).filter(Number.isInteger))];
  const sim = { world: s.world, members: s.sum, events: s.events, kinds: s.kinds, units: s.units, nextSwingAtMs: s.at };
  const ledger = s.world && DNG.dangerOn(s.world) ? { step: s.world.danger, fromMs: s.from0, toMs: s.at,
    seats: Object.fromEntries(s.sides.filter((x) => s.sum[x.mi.key] && Number.isInteger(s.sum[x.mi.key].unitIdEver) && Number.isSafeInteger(x.mi.seat)).map((x) => [s.sum[x.mi.key].unitIdEver, x.mi.seat])) } : null;
  const out = [], faults = [];
  for (const x of s.sides) {
    if (x.hs.swingIndex === s.swingFrom.get(x.mi.key) && !x.hs.endedReason) continue;
    const m = s.sum[x.mi.key];
    out.push({ key: x.mi.key, user: x.mi.user, slot: x.mi.slot, ...A.memberDelta(x, m, fromMs, toMs, TICK),
      analyzer: A.displayOnly(faults, x.mi.key, 'analyzer', () => A.analyzerOf(sim, unitIds, m.unitIdEver, x, ledger)) });
  }
  if (!out.length) return { accrued: false, reason: 'nothing' };
  const world = s.world && s.sides.some((x) => !x.hs.endedReason) ? A.encodeWorld(s.world) : null;
  return { accrued: true, world, worldSwingFrom: s.swing0, worldSwingTo: s.world ? s.world.swing : s.swing0, settledTo: s.at, tickMs: TICK,
    events: s.events, units: s.units, members: out };
}
/** One window on a live world, in pieces of stepMs. */
export function liveWindow(inp, state, stepMs) {
  const s = openLive(inp, state.world);
  for (let t = inp.window.fromMs + stepMs; ; t += stepMs) {
    const to = Math.min(t, inp.window.toMs);
    stepLive(s, to);
    if (to >= inp.window.toMs) break;
  }
  const out = closeLive(s);
  state.world = out.accrued && out.world !== null ? s.world : null;
  return out;
}

/* ── THE SCENARIOS ── */
const four = ['tank', 'healer', 'mage', 'ranger'], aoe = ['tank', 'healer', 'mage', 'mage'];
const seatOf = (shape, role) => shape.seats.find((x) => x.role === role) || shape.seats[0];
const worn = (shape) => (role) => ({ ...seatOf(shape, role).gear });
const bars = (shape) => (role) => { const st = seatOf(shape, role); return PB.playedBar(role, st.bar); };
const opts = (role) => PB.PLAYED_OPTIONS[role] || {};
const plan = { risk: 'steady', danger: 0 };
const heavy = { equipment: worn(HEAVY), bar: bars(HEAVY), options: opts, gold: 1e9, plan };
export const SCENARIOS = {
  solo_L10_thicket: { hunt: 'meadowbrook_thicket', L: 10, roles: ['tank'], opts: { plan } },
  solo_L26_glade: { hunt: 'mosslight_glade', L: 26, roles: ['ranger'], opts: { fullSet: true, plan } },
  solo_L90_krell: { hunt: 'krells_hold', L: 90, roles: ['tank'], opts: { ...heavy } },
  four_L12_thicket: { hunt: 'meadowbrook_thicket', L: 12, roles: four, opts: { fullSet: true, plan } },
  four_L24_glade: { hunt: 'mosslight_glade', L: 24, roles: four, opts: { fullSet: true, plan } },
  four_L30_bellstone: { hunt: 'bellstone_cut', L: 30, roles: four, opts: { fullSet: true, plan } },
  four_L40_warrens: { hunt: 'coppercap_warrens', L: 40, roles: four, opts: { fullSet: true, plan } },
  four_L50_ford: { hunt: 'hasks_ford', L: 50, roles: four, opts: { equipment: worn(OWN), bar: bars(OWN), options: opts, gold: 1e9, plan } },
  four_L90_krell: { hunt: 'krells_hold', L: 90, roles: four, opts: { ...heavy } },
  four_L110_kilns: { hunt: 'lime_kilns', L: 110, roles: four, opts: { ...heavy } },
  four_L168_gallowgate: { hunt: 'gallowgate', L: 168, roles: four, opts: { ...heavy } },
  aoe_L95_muster_full: { hunt: 'muster_barrows', L: 95, roles: aoe, opts: { ...heavy, plan: undefined, density: 8 } },
  aoe_L95_sewer_full: { hunt: 'millrace_sewer', L: 95, roles: aoe, opts: { ...heavy, plan: undefined, density: 12 } },
  tower_L30_f10: { hunt: 'the_burning_tower', L: 30, roles: four, opts: { fullSet: true, ground: TOWER, sessionMode: 'tower', tower: { floor: 11 }, gold: 1e9 } },
  tower_L90_f60: { hunt: 'the_burning_tower', L: 90, roles: four, opts: { ...heavy, plan: undefined, ground: TOWER, sessionMode: 'tower', tower: { floor: 61 } } },
};
/** A party: next() answers the window it asks for, done(out) hands the result back. `secret` makes it its own hunt. */
export function party(name, { secret = '-4611686018427387904', windowMs = 90000, spanMs, onWindow } = {}) {
  const sc = SCENARIOS[name];
  const g = PLAY.run(sc.hunt, sc.L, sc.roles, { ...sc.opts, spanMs, windowMs, secret, dropEnded: false, ...(onWindow ? { onWindow } : {}) });
  let cur = g.next();
  return { name, get inp() { return cur.done ? null : cur.value; }, give(out) { cur = g.next(out); return cur; }, get result() { return cur.done ? cur.value : null; } };
}
export const q = (xs, p) => { const s = xs.slice().sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))] : NaN; };
export const cpuMs = () => { const x = process.cpuUsage(); return (x.user + x.system) / 1000; };
