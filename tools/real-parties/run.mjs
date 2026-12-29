// tools/real-parties/run.mjs — THE ONE BALANCE TEST: REAL PLAYERS' PARTIES, IN THE SERVER'S OWN SETTLE.
//
//   node tools/real-parties/run.mjs                                      every party, Bold at Depth 25, then Steady at Depth 20
//   node tools/real-parties/run.mjs --out base.json                      ...and keep the reading
//   node tools/real-parties/run.mjs --change my.mjs --against base.json  the same with one change, beside the kept reading
//   node tools/real-parties/run.mjs --root /path/to/other/copy --against base.json      another copy of the code
//   node tools/real-parties/run.mjs --quick                              one hour, four seeds, about a minute a stance on four cores
//   node tools/real-parties/run.mjs --hold                               Levels and skills stay as copied, for long hunts
//   node tools/real-parties/run.mjs --limit 35 --root COPY                a deeper Depth Limit on Bold, on a copy whose danger.js DEEP rows allow it
//   options: --only P3,P7  --stance bold|steady  --start deep|one  --hours 4  --seeds 6  --jobs 4
//
// THE PARTIES (parties.json) are the server's own reads of hunts real players had open (hr_hunt_instance_read and hr_perks_of, SELECT only): what each
// hero wears down to the rarity and the Trait, its Talents, skills, Action Bar, food, runes and ammo. Account ids, session ids and the hunt's secret
// are taken out (copy.mjs). They go through the edge's own readHuntSettle and accrueHunt, so nothing about a hero is worked out twice.
//
// WHAT IT HOLDS STILL, and why: stamina never runs out and a load of supplies never empties (each window opens on the load the player packed), so a
// reading is what the party does an hour, not how long its bag lasts. Nobody stops at an hour, a Level or a full bag. A hero that dies goes home
// and the rest hunt on, one stance safer, as the game has it; only a party with nobody left starts again. Levels and skills grow as they do on live.
//
// A CHANGE is a module: `export default { member(m, { ITEMS, seat, party }) {}, setup({ root, load }) {} }`. `setup` runs once and may alter a data
// row (`await load('src/data/items.js')`); `member` may alter one hero's engine input before it is built (m.equipment, m.skills, m._wornTraits,
// m._wornSignature, m._roads, m._bar, m.huntSession.bag...). A change in the code itself is another --root.
//
// THE MARGIN is a 95% interval over the seeds, the same seeds on both sides. A difference inside it is printed as "no difference".
import { isMain } from '../../tests/_is-main.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const H = 3600000, WINDOW = 180000;
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
export const MEASURES = ['kills', 'levelXp', 'skillXp', 'gold', 'supplies', 'rares', 'deaths', 'falls', 'depth', 'atLimit'];

/** The game copy at `root`: the edge's settle and the data it reads. */
export async function loadGame(root) {
  const load = (p) => import(pathToFileURL(join(root, p)).href);
  const [S, AC, XP, D, I, M] = await Promise.all(['supabase/functions/hr-accrue/hunt-settle.js', 'supabase/functions/hr-accrue/accrual.js', 'src/core/xp.js',
    'src/data/danger.js', 'src/data/items.js', 'src/data/monsters.js'].map(load));
  return { root, load, S, AC, XP, D, ITEMS: I.ITEMS, MONSTERS: M.MONSTERS };
}

/** Danger step `s` of a ground as the Depth a player reads. */
export function depthOf(row, s) {
  const per = (row.topStep - row.floorStep) / 19;
  return s <= row.topStep ? 1 + Math.max(0, s - row.floorStep) / per : 20 + (s - row.topStep) / 8;
}

/** ONE HUNT: `party` (a parties.json row) for `hours` from a fresh walk in. `exact` { from }: the world, secret and supplies of the read itself, for the
    check against the live journal (copy.mjs --check). Answers totals an hour and the journal of its windows. */
export async function play(G, party, { stance = 'bold', start = 'deep', hours = 4, seed = 1, change = null, exact = false, hold = false, limit = 25 } = {}) {
  const { S, AC, XP, D, ITEMS, MONSTERS } = G;
  const read = structuredClone(party.read), inst = read.instance, row = D.DANGER_GROUNDS[inst.hunt];
  const deepest = stance === 'bold' ? row.topStep + (limit - D.DEPTHS) * D.DEEP.stepsPerDepth : row.topStep;
  /* past Depth 25 a party climbs to its limit, as it would on live: it opens where it stands today (start 'limit': at its limit, for a test of a death) */
  const opens = Math.min(deepest, row.topStep + (25 - D.DEPTHS) * D.DEEP.stepsPerDepth);
  const t0 = Number(inst.settled_to_ms);
  if (!exact) {
    inst.world = null; inst.secret = String(BigInt('0x' + createHash('sha256').update('real-parties-' + seed).digest('hex').slice(0, 15)));
    for (const m of read.members) {
      m.unit_id = null;
      Object.assign(m.session, { stamina_ms: 1000 * H, stamina_max_ms: 1000 * H, hours_limit: null, stop_level: null, leave_at_ms: null, change_at_ms: null, carry: {}, hunt_from_ms: t0, swing_index: 0 });
      m.session.options = { ...m.session.options, risk: stance, danger: start === 'limit' ? deepest : start === 'deep' ? opens : row.floorStep, depth_limit: limit, stop_rules: [] };
      for (const l of Object.values(m.session.bag)) l.left = l.loaded;
      m.state.state.gold = Math.max(Number(m.state.state.gold) || 0, 50000000);
    }
  }
  const lead = read.members[0];
  const plan = await S.readHuntSettle({ exec: async () => [{ allowed: true, inst: read, perks: party.perks, now: new Date(t0 + H).toISOString() }], user: lead.user, slot: lead.slot, atMs: t0 + H }, 'tick');
  if (plan.answer) throw new Error(party.id + ': the settle refused the read: ' + JSON.stringify(plan.answer.reason || plan.answer.body));
  const members = plan.members, where = plan.where, packed = new Map();
  members.forEach((m, i) => {
    if (!exact) m.bagCap = null;
    if (change && change.member) change.member(m, { ITEMS, seat: i, party });
    packed.set(m.key, structuredClone(m.huntSession.bag));
    m.packedHp = m.hp;
  });
  const T = Object.fromEntries(MEASURES.map((k) => [k, 0])), log = [];
  const fresh = () => { for (const m of members) { m.unitId = null; m.gone = false; m.why = null; m.hp = m.packedHp; } return null; };
  let world = exact ? inst.world : null, worldSwing = exact ? Number(inst.world_swing) || 0 : 0, next = Number(inst.next_swing_at_ms), step = null, weighed = 0, watched = 0, first = null;
  for (let at = t0; at < t0 + hours * H;) {
    const playing = members.filter((m) => !m.gone);
    for (const m of playing) { m._readAtMs = at; m.hero = S.heroOf(m); if (!exact) for (const [id, l] of Object.entries(packed.get(m.key))) if (m.huntSession.bag[id]) m.huntSession.bag[id].left = l.left; }
    const drops = S.traitDropsOf(inst, playing);
    const out = AC.accrueHunt({ instance: { id: String(inst.id), nextSwingAtMs: next, world, worldSwing }, window: { fromMs: at, toMs: Math.min(t0 + hours * H, at + WINDOW) }, secret: String(inst.secret),
      ground: where.ground, grid: where.grid, items: ITEMS, monsters: MONSTERS, members: playing, sessionMode: inst.session_mode, ...(drops ? { traitDrops: drops } : {}), ...(inst.personal_loot === true ? { personalLoot: true } : {}) });
    if (!out.accrued) { at += WINDOW; continue; }
    const kills = Math.max(...out.members.map((p) => p.delta.journal.meta.kills || 0));
    T.kills += kills; let lx = 0;
    for (const e of out.events) if (e.type === 'danger') {
      const d = depthOf(row, e.step), ms = Math.max(0, e.atMs - (weighed || at)); T.depth += d * ms; watched += ms; if (e.step >= deepest) T.atLimit += ms; weighed = e.atMs; step = e.to;
      if (e.why === 'fall') T.falls++;
    }
    for (const p of out.members) {
      const m = members.find((x) => x.key === p.key), h = p.hunt, d = p.delta;
      let bill = 0;
      for (const [id, n] of Object.entries(h.buys || {})) bill += n * ((m.huntSession.basics[id] || {}).price || 0);
      T.gold += d.gold || 0; T.supplies += bill; T.levelXp += d.level_xp || 0; lx += d.level_xp || 0;
      for (const v of Object.values(d.xp || {})) T.skillXp += v;
      T.deaths += (p.summary.deathLog || []).length;
      m.huntSession = { ...m.huntSession, swingIndex: h.swing_to, nextSwingAtMs: Date.parse(h.next_swing_at), staminaMs: h.stamina, carry: h.carry || {},
        bag: Object.fromEntries(Object.entries(m.huntSession.bag).map(([id, l]) => [id, { ...l, left: Math.max(0, (l.left ?? l.loaded) - ((h.uses || {})[id] || 0)) }])) };
      m.unitId = h.unit_id; m.hp = d.hp; m.gold += (d.gold || 0) - bill;
      const skills = { ...m.skills }; for (const [k, v] of Object.entries(d.xp || {})) skills[k] = (skills[k] || 0) + v; if (!hold) m.skills = skills;
      if (d.xp_frac) m.xpFrac = { ...m.xpFrac, ...d.xp_frac };
      if (!hold) m.levelXp = Math.max(0, m.levelXp + (d.level_xp || 0));
      if (h.ended) { m.gone = true; m.why = h.ended.reason; }
    }
    if (drops) { T.rares += drops.found.length; for (const m of playing) m._drops = { ...m._drops, pity: drops.pity[m.key] }; }
    log.push({ to: out.settledTo, kills, lx });
    world = out.world; worldSwing = out.worldSwingTo; at = out.settledTo; next = at;
    if (members.some((m) => m.gone)) {
      if (exact) break;
      if (!members.some((m) => m.why === 'died')) throw new Error(party.id + ': the hunt ended by itself: ' + members.map((m) => m.why).filter(Boolean));
      if (first === null) first = (at - t0) / H;
      /* the heroes left hunt on, on the safer stance, as the game has it (danger.js afterDeath); with nobody left the party starts again */
      if (members.every((m) => m.gone)) {
        world = fresh(); worldSwing = 0; weighed = 0;
        for (const m of members) m.huntSession = { ...m.huntSession, carry: {}, huntFromMs: at, swingIndex: 0 };
      }
    }
  }
  const span = Math.max(1, watched);
  T.depth = T.depth / span; T.atLimit = T.atLimit / span;
  for (const k of ['kills', 'levelXp', 'skillXp', 'gold', 'supplies', 'rares', 'deaths', 'falls']) T[k] /= hours;
  return { ...T, first, end: step === null ? null : depthOf(row, step), log };
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
/* Student's t at 95%, by degrees of freedom */
const T95 = [0, 12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.2, 2.18, 2.16, 2.14, 2.13, 2.12, 2.11, 2.1, 2.09];
/** [mean, half width of the 95% interval] of `a`. */
export function interval(a) {
  if (a.length < 2) return [a[0], Infinity];
  const m = mean(a), sd = Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
  return [m, ((T95[a.length - 1] || 2) * sd) / Math.sqrt(a.length)];
}
/** What `b` is beside `a`, seed by seed: { pct, margin, clear } (clear: the interval of the differences leaves zero out). */
export function beside(a, b) {
  const base = mean(a), [d, w] = interval(b.map((x, i) => x - a[i]));
  return { pct: base ? (100 * d) / base : 0, margin: base ? (100 * w) / base : 0, clear: Math.abs(d) > w };
}

const n0 = (x) => Math.round(x).toLocaleString('en-US');
function print(all, was) {
  const label = { kills: 'kills', levelXp: 'Level XP', skillXp: 'skill XP', gold: 'gold found', supplies: 'supply gold', rares: 'Rares', deaths: 'deaths', falls: 'fall backs' };
  for (const [key, runs] of Object.entries(all)) {
    const col = (k) => runs.map((r) => r[k]);
    console.log('\n' + key + '  (' + runs.length + ' hunts)  Depth held ' + mean(col('depth')).toFixed(1) + ', ' + Math.round(100 * mean(col('atLimit'))) + '% of the time at the limit, ' + runs.filter((r) => r.first !== null).length + ' of ' + runs.length + ' hunts had a death');
    for (const k of Object.keys(label)) {
      const [m, w] = interval(col(k)), small = ['rares', 'deaths', 'falls'].includes(k);
      let line = '  ' + (label[k] + ' an hour').padEnd(22) + (small ? m.toFixed(2) : n0(m)).padStart(12) + '  +-' + (small ? w.toFixed(2) : n0(w));
      if (was && was[key] && was[key].length === runs.length) {
        const b = beside(was[key].map((r) => r[k]), col(k));
        line = line.padEnd(48) + (b.clear ? (b.pct > 0 ? '+' : '') + b.pct.toFixed(1) + '% +-' + b.margin.toFixed(1) : 'no difference (+-' + b.margin.toFixed(1) + '%)');
      }
      console.log(line);
    }
  }
}

async function worker() {
  const root = resolve(arg('root', join(HERE, '..', '..'))), G = await loadGame(root);
  const change = arg('change', null) ? (await import(pathToFileURL(resolve(arg('change'))).href)).default : null;
  if (change && change.setup) await change.setup({ root, load: G.load });
  const parties = JSON.parse(readFileSync(arg('parties', join(HERE, 'parties.json')), 'utf8'));
  process.on('message', async (j) => {
    try { const r = await play(G, parties.find((p) => p.id === j.id), { ...j, change }); delete r.log; process.send({ j, r }); }
    catch (e) { process.send({ j, error: String((e && e.stack) || e) }); }
  });
  process.send({ ready: true });
}

async function main() {
  const file = arg('parties', join(HERE, 'parties.json')), only = arg('only', null), quick = process.argv.includes('--quick'), hours = Number(arg('hours', quick ? 1 : 4)), seeds = Number(arg('seeds', quick ? 4 : 6)), start = arg('start', 'deep');
  const parties = JSON.parse(readFileSync(file, 'utf8')).filter((p) => !only || only.split(',').includes(p.id));
  const stances = arg('stance', null) ? [arg('stance')] : ['bold', 'steady'];
  const jobs = [], all = {};
  for (const stance of stances) for (const p of parties) {
    const key = p.id + ' ' + p.hunt + ' (Levels ' + p.levels.join(', ') + ') ' + stance;
    all[key] = [];
    for (let seed = 1; seed <= seeds; seed++) jobs.push({ limit: Number(arg('limit', 25)), hold: process.argv.includes('--hold'), id: p.id, stance, start, hours, seed, key });
  }
  await new Promise((done, fail) => {
    let left = jobs.length;
    for (let i = 0; i < Math.min(Number(arg('jobs', availableParallelism())), jobs.length); i++) {
      const w = fork(fileURLToPath(import.meta.url), ['--worker', ...process.argv.slice(2)]);
      w.on('error', () => {});
      const feed = () => { const j = jobs.shift(); if (j) w.send(j); else w.disconnect(); };
      w.on('message', (m) => {
        if (m.error) return fail(new Error(m.error));
        if (m.r) { all[m.j.key][m.j.seed - 1] = m.r; if (--left === 0) done(); }
        feed();
      });
      w.on('exit', (c) => { if (c) fail(new Error('a worker stopped with ' + c)); });
    }
  });
  if (arg('out', null)) writeFileSync(arg('out'), JSON.stringify(all));
  print(all, arg('against', null) ? JSON.parse(readFileSync(arg('against'), 'utf8')) : null);
}

if (isMain(import.meta.url)) await (process.argv.includes('--worker') ? worker() : main());
