// tests/hunt-core/ground-danger.mjs — WHAT A GROUND'S MONSTERS DO PAST DEPTH 25 (src/data/ground-danger.js, src/core/hunt/ground-danger.js; Tyler,
// 2026-12-28). Run by run-all.mjs.
//
//   deep-only    a hunt at Depth 25 or less, one off the Danger scale, and a ground with no row are as they were
//   curve        nothing at Depth 25, half at 30, the row's number at 35, twice it at 45 and on with no end; a protector never spares more than GUARDS_MAX
//   rows         every row names a ground on the Danger scale and a kind the fight knows, and its monsters can do it (archers, a protector, stalkers)
//   harder       a blow by a role the row names lands that much harder on a hero, one by any other role as it did, a hero's own blow never
//   protector    the others take that much less while the warder (else the first brute) stands, it takes the whole blow, and nobody is spared once it falls
//   once         an exact amount taken from a blow already moved (Get Behind Me's share, a second hit) lands as it is, on a hero and on a protected monster
//   archers      they pick the hero the most of them are on, then the most wounded; a brute's pick is its own; the hunt view is told who
//   walks-in     a fight past the row's seconds draws that many of the next pack, once: its own monsters, on foot, that pack short of them; none before
//   both-paths   the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt, with packs walking in
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { hero, mon } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const load = async (M) => ({ G: await of(M, 'src/core/hunt/ground-danger.js'), R: await of(M, 'src/data/ground-danger.js'), D: await of(M, 'src/data/danger.js') });
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const KINDS = Object.freeze(Object.fromEntries(['swarm', 'brute', 'warder', 'shooter', 'caster', 'stalker'].map((r) => [r, { role: r, xp: 10 }])));
const near = (a, b) => Math.abs(a - b) < 1e-9;
/* one hero at (12, 3), `mates` more beside it, and a pack of `kinds`, on ground `id` at Depth `depth` */
const scene = async (M, id, depth, kinds, { risk = 'bold', mates = 0 } = {}) => {
  const L = await load(M), row = L.D.DANGER_GROUNDS[id] || { topStep: 0 };
  const x = oneHero(M, { ...BIG, maxHit: 100, role: 'tank' }, { range: 1, hs: supplySession(M, { bag: {} }) }, kinds.map((kind, i) => ({ ...BIG, x: 13 + (i % 4), y: 2 + Math.floor(i / 4), kind })));
  x.h.heroLv = 200;   /* past every entry Level, so no blow is moved for that */
  x.inst.monsters = KINDS; x.inst.ground = { ...x.inst.ground, id };
  x.w.low = 1000; x.w.lowHero = null; x.w.lowBy = ''; x.w.risk = risk; x.w.danger = row.topStep + (depth - L.D.DEPTHS) * L.D.DEEP.stepsPerDepth;
  for (let i = 0; i < mates; i++) x.w.units.push(hero(M, 90 + i, 10, 3 + i, { ...BIG, role: 'mage' }));
  x.mons = x.w.units.filter((u) => u.side === 'mon'); x.sc.rng = { int: (lo, hi) => hi, chance: () => false };
  return { ...x, ...L };
};

const cases = {
  once: async (M) => {
    const D = await of(M, 'src/core/hunt/damage.js'), exact = { id: 'x', dot: true, exact: true };
    const x = await scene(M, 'the_icehouse', 35, ['shooter']), h0 = x.h.hp;
    D.landHit(x.inst, x.sc, x.mons[0], x.h, 1000, 'physical', exact);
    if (h0 - x.h.hp !== 1000) return 'an exact 1000 at a hero lands as ' + (h0 - x.h.hp);
    const y = await scene(M, 'krells_hold', 35, ['swarm', 'warder']), m0 = y.mons[0].hp;
    if (!(y.G.guardedBy(y.inst, y.mons[0]) < 1)) return 'CONTROL: the swarm is not protected';
    D.landHit(y.inst, y.sc, y.h, y.mons[0], 1000, 'physical', exact);
    return m0 - y.mons[0].hp === 1000 ? null : 'an exact 1000 at a protected monster lands as ' + (m0 - y.mons[0].hp);
  },
  'deep-only': async (M) => {
    for (const [id, depth, risk, on] of [['the_slake', 26, 'bold', true], ['the_slake', 25, 'bold', false], ['the_slake', 10, 'bold', false], ['the_slake', 30, '', false],
      ['the_slake', 100, 'bold', true], ['bellstone_cut', 30, 'bold', false], ['hobbs_fell', 30, 'bold', false]]) {
      const x = await scene(M, id, depth, ['shooter', 'warder'], { risk }), now = x.G.dangerNow(x.inst);
      if (!!now !== on) return id + ' at Depth ' + depth + ' on ' + risk + (now ? ' has' : ' has no') + ' danger of its own';
      if (!on && (x.G.harderBy(x.inst, x.mons[0]) !== 1 || x.G.guardedBy(x.inst, x.mons[0]) !== 1)) return id + ' on ' + risk + ' at Depth ' + depth + ' moves a blow';
    }
    return null;
  },
  curve: async (M) => {
    const harder = async (d) => { const x = await scene(M, 'the_icehouse', d, ['shooter']); return x.G.harderBy(x.inst, x.mons[0]); };
    const { R } = await load(M), end = R.GROUND_DANGER.the_icehouse.hits.shooter / 1000;
    for (const [d, want] of [[17, 1], [25, 1], [30, 1 + end / 2], [35, 1 + end], [45, 1 + 2 * end], [100, 1 + 7.5 * end]]) if (!near(await harder(d), want)) return 'at Depth ' + d + ' an archer hits x' + await harder(d) + ', not x' + want;
    for (const [id, row] of Object.entries(R.GROUND_DANGER)) for (const n of [...Object.values(row.hits), row.joins ?? 1, row.guards ?? 1]) if (!(n > 0)) return id + ' has ' + JSON.stringify(row);
    const deep = await scene(M, 'krells_hold', 100, ['swarm', 'warder']);
    if (deep.G.sparedPm(deep.inst) !== R.GUARDS_MAX) return 'a protector at Depth 100 spares ' + deep.G.sparedPm(deep.inst) + ' permille';
    return null;
  },
  rows: async (M) => {
    const { R, D } = await load(M), { GROUND_DANGER } = R;
    const NEEDS = { archers: (r) => r.has('shooter') || r.has('caster'), protector: (r) => r.has('warder') || r.has('brute'), hunters: (r) => r.has('stalker'), next_pack: () => true };
    for (const [id, row] of Object.entries(GROUND_DANGER)) {
      const g = M.grounds.HUNT_GROUNDS[id];
      if (!g || !D.DANGER_GROUNDS[id]) return id + ' is no ground on the Danger scale';
      if (!Object.hasOwn(NEEDS, row.kind)) return id + ' has a ' + row.kind + ', which the fight doesn\'t know';
      const packs = g.pockets.map((p) => new Set(p.spawns.map((s) => M.MONSTERS[s.monster].role))), able = packs.filter(NEEDS[row.kind]).length;
      if (able * 3 < packs.length) return id + ': only ' + able + ' of ' + packs.length + ' packs hold a monster for its ' + row.kind;
      if (row.kind === 'next_pack' && !(row.afterS > 20 && row.joins)) return id + ' has no time or number for its next pack';
      if (row.kind === 'protector' && !(row.guards > 0 && row.guards < 500)) return id + ' spares its pack half a blow or more';
    }
    return Object.keys(GROUND_DANGER).length === 8 ? null : 'there are ' + Object.keys(GROUND_DANGER).length + ' rows, not the eight Tyler said yes to';
  },
  harder: async (M) => {
    const dealt = async (id, depth, kind) => { const x = await scene(M, id, depth, [kind]), D = await of(M, 'src/core/hunt/damage.js'), was = x.h.hp; D.landHit(x.inst, x.sc, x.mons[0], x.h, 1000, 'physical', null); return was - x.h.hp; };
    const took = async (id, depth) => { const x = await scene(M, id, depth, ['shooter']), D = await of(M, 'src/core/hunt/damage.js'), was = x.mons[0].hp; D.landHit(x.inst, x.sc, x.h, x.mons[0], 1000, 'physical', null); return was - x.mons[0].hp; };
    const { R } = await load(M), up = (id, role) => 1 + (R.GROUND_DANGER[id].hits[role] || R.GROUND_DANGER[id].hits.all || 0) / 1000;
    for (const [id, kind] of [['mosslight_glade', 'shooter'], ['mosslight_glade', 'brute'], ['the_icehouse', 'brute'], ['muster_barrows', 'stalker'], ['muster_barrows', 'swarm'], ['krells_hold', 'swarm'], ['the_slake', 'brute']]) {
      const base = await dealt(id, 25, kind), deep = await dealt(id, 35, kind);
      if (!(base > 0)) return 'CONTROL: a ' + kind + ' of ' + id + ' dealt nothing';
      if (Math.abs(deep / base - up(id, kind)) > 0.01) return 'a ' + kind + ' of ' + id + ' at Depth 35 hits x' + deep / base + ' of its blow at 25, not x' + up(id, kind);
    }
    return Math.abs(await took('the_icehouse', 35) - await took('the_icehouse', 25)) <= 1 ? null : 'a hero\'s own blow moved';
  },
  protector: async (M) => {
    const D = await of(M, 'src/core/hunt/damage.js'), cut = 1 - (await load(M)).R.GROUND_DANGER.coppercap_warrens.guards / 1000;
    const x = await scene(M, 'coppercap_warrens', 35, ['swarm', 'brute', 'warder', 'brute']), took = (m) => { const was = m.hp; D.landHit(x.inst, x.sc, x.h, m, 10000, 'physical', null); return was - m.hp; };
    const [swarm, brute, warder] = x.mons;
    if (x.G.protectorOf(x.inst, 0) !== warder) return 'the warder isn\'t the one that protects';
    const spared = took(swarm), whole = took(warder);
    if (Math.abs(spared / whole - cut) > 0.01) return 'one it protects took x' + spared / whole + ' of what the protector takes, not x' + cut;
    warder.alive = false;
    if (x.G.protectorOf(x.inst, 0) !== brute) return 'with the warder down the first brute doesn\'t protect';
    brute.alive = false; x.mons[3].alive = false;
    if (x.G.protectorOf(x.inst, 0) || Math.abs(took(swarm) - whole) > 1) return 'with every protector down one is still spared';
    const elsewhere = await scene(M, 'the_slake', 35, ['warder', 'swarm']);
    return elsewhere.G.protectorOf(elsewhere.inst, 0) ? 'a warder protects on a ground with another danger' : null;
  },
  archers: async (M) => {
    const S = await of(M, 'src/core/hunt/shooters.js'), aim = (x, i) => S.aimOf(x.inst, x.mons[i], null);
    const x = await scene(M, 'the_tanyards', 35, ['shooter', 'shooter', 'caster', 'brute'], { mates: 2 });
    for (const pick of [90, 91]) {
      for (const m of x.mons) m.target = null;
      x.mons[0].target = pick;
      if (aim(x, 1) !== pick || aim(x, 2) !== pick) return 'the archers aim at ' + aim(x, 1) + ' and ' + aim(x, 2) + ', not all at hero ' + pick;
      if (x.G.focusOf(x.inst)) return 'a hero with one archer on it is called their pick';
      x.mons[1].target = pick;
      if (x.G.focusOf(x.inst)?.id !== pick) return 'the hunt view isn\'t told whom two archers are on';
      for (const m of x.mons) m.target = null;
      x.w.units.find((u) => u.id === pick).hp = 20000;
      if (aim(x, 0) !== pick) return 'with none aiming yet, the first archer takes ' + aim(x, 0) + ', not the most wounded';
      x.w.units.find((u) => u.id === pick).hp = BIG.hp;
    }
    x.mons[0].target = x.mons[1].target = 91; x.w.units.find((u) => u.id === 91).hp = 20000;
    /* (two in the front row, one of them hurt: a brute goes for whom it would anywhere) */
    const front = (y) => y.w.units.push(hero(M, 95, 12, 2, { ...BIG, role: 'melee_dps' }), hero(M, 96, 12, 4, { ...BIG, role: 'melee_dps', hp: 9000 }));
    const plain = await scene(M, 'the_tanyards', 17, ['shooter', 'shooter', 'caster', 'brute'], { mates: 2 });
    plain.mons[0].target = plain.mons[1].target = 91; plain.w.units.find((u) => u.id === 91).hp = 20000;
    front(x); front(plain);
    return aim(x, 3) === aim(plain, 3) ? null : 'a brute picks with the archers';
  },
  'walks-in': async (M) => {
    /* one long fight in the east room, the next pack asleep in the west one with a boss in it: the fight's own clock, on the phase hook alone */
    const PC = M.hunt['pull-cycle'], L = await load(M), after = L.R.GROUND_DANGER.the_slake.afterS * 1000;
    const fight = async (depth, risk) => {
      const x = await scene(M, 'the_slake', depth, ['swarm', 'brute'], { risk });
      const at = [[2, 2], [3, 2], [4, 2], [2, 4], [3, 4], [4, 4], [6, 4]];
      x.inst.monsters = { ...KINDS, big: { role: 'brute', xp: 10, boss: true } };
      x.next = at.map(([a, b], i) => mon(M, 50 + i, 1, a, b, { ...BIG, kind: i ? 'swarm' : 'big' })); x.w.units.push(...x.next);
      x.w.packs = [{ aggro: true, holder: 1, alive: true }, { aggro: false, holder: null, alive: true }, { aggro: false, holder: null, alive: false }];
      x.w.phase = PC.PHASE.FIGHT; x.w.phaseMs = 0; x.w.routeIdx = 0;
      x.run = (ms, walk) => { for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; if (walk) M.movement.moveAll(x.inst, x.sc); PC.runPhase(x.inst, x.sc); } return x.sc.events.filter((e) => e.type === 'pack_joins'); };
      x.with = () => x.next.filter((m) => m.pocket === 0);
      return x;
    };
    const x = await fight(35, 'bold');
    if (x.run(after - 100).length || x.with().length) return 'they walked in before ' + after + ' ms of fighting';
    const was = x.next.map((m) => [m.x, m.y].join()), joins = x.run(200), n = L.R.GROUND_DANGER.the_slake.joins;
    if (joins.length !== 1 || joins[0].n !== n || joins[0].pocket !== 0 || joins[0].next !== 1) return 'at Depth 35 the next pack answered ' + JSON.stringify(joins) + ', not ' + n + ' of it';
    if (x.with().length !== n || x.w.packs[1].down !== n) return x.with().length + ' joined and their own pack is ' + x.w.packs[1].down + ' short, not ' + n;
    if (x.with().includes(x.next[0])) return 'the boss of the next pack walked in';
    if (!x.with().every((m) => m.target === 1)) return 'one walked in with nobody to fight';
    if (x.next.map((m) => [m.x, m.y].join()).join(' ') !== was.join(' ')) return 'they were set down in the fight, not walking';
    if (x.run(after * 2).length !== 1) return 'they walked in twice on one pull';
    /* a pull that ends with nothing dead (the pack went home) leaves its clock behind; the next pull counts from nothing */
    const again = await fight(35, 'bold'); again.w.phaseMs = -1; again.w.packs[0].aggro = false; again.w.packs[0].holder = null; again.w.phase = PC.PHASE.TRAVEL;
    if (!again.run(5000, true) || again.w.phase !== PC.PHASE.FIGHT) return 'CONTROL: no pull began again';
    if (again.run(after).length !== 1) return 'the second long pull drew nobody: the fight\'s clock was left where the last one stopped';
    /* on foot: the leash lets them out of the west room, and each stands by the hero in a while */
    const O = await of(M, 'src/core/hunt/leash.js');
    if (!x.with().every((m) => O.leashAllows(x.inst, m, m.x + 1, m.y))) return 'one that was called is held in its old room';
    const early = await fight(25, 'bold'); return early.run(after * 2).length ? 'the next pack walked in at Depth 25' : null;
  },
  'both-paths': async (M) => {
    const { DANGER_GROUNDS, DEEP } = await of(M, 'src/data/danger.js'), { R } = await load(M), ground = 'the_slake';
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href), P = await loadPlay(M.root);
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const go = (windowMs, seen) => P.run(ground, 57, ['tank', 'melee_dps', 'mage', 'healer'], { plan: { risk: 'bold', danger: DANGER_GROUNDS[ground].topStep + 15 * DEEP.stepsPerDepth, depthLimit: 35 }, spanMs: 600000, windowMs, secret: '-4611686018427387904',
      bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => ['chalked_' + r + '_rune', { loaded: 900 }])),
      equipment: (role, i, L) => P.kitFor(L, role), bar: () => P.refBar(ground), onWindow: (out) => { for (const e of out.events || []) seen.push(e); } });
    const shut = [], seen = [], closed = go(600000, shut), viewed = go(100000, seen), sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
    if (sig(closed) !== sig(viewed)) return 'settled in 10-minute and 100-second windows it played two hunts';
    if (canon(shut) !== canon(seen)) return 'the closed and the viewed windows told two stories (' + shut.length + ' and ' + seen.length + ' events)';
    const joins = shut.filter((e) => e.type === 'pack_joins'), pulls = shut.filter((e) => e.type === 'pull');
    if (!joins.length) return 'CONTROL: ten minutes at The Slake at Depth 35 drew no pack';
    for (const j of joins) { const own = pulls.filter((e) => e.atMs <= j.atMs).at(-1); if (!own || own.pocket !== j.pocket || Math.abs(j.atMs - own.atMs - R.GROUND_DANGER[ground].afterS * 1000) > 200) return 'a pack walked in ' + (own && j.atMs - own.atMs) + ' ms into its fight'; }
    /* THE FIGHT'S OWN CLOCK (the report's average fight): a won fight says how long it took from its pull, joined or not; a lost one says nothing */
    const ends = shut.filter((e) => e.type === 'danger'), won = ends.filter((e) => e.ms !== undefined), startOf = (e) => pulls.filter((p) => p.atMs <= e.atMs).at(-1).atMs;
    if (!won.some((e) => joins.some((j) => j.atMs > startOf(e) && j.atMs < e.atMs)) || !won.some((e) => !joins.some((j) => j.atMs > startOf(e) && j.atMs < e.atMs))) return 'CONTROL: no fight was won with a second pack in it, or none without';
    for (const e of won) if (e.ms !== e.atMs - startOf(e)) return 'a fight of ' + (e.atMs - startOf(e)) + ' ms says ' + e.ms;
    const again = (e) => { const next = pulls.find((p) => p.atMs > e.atMs); return !!next && next.pocket === pulls.filter((p) => p.atMs <= e.atMs).at(-1).pocket; };
    if (!ends.some(again)) return 'CONTROL: no pull ended in a retreat';
    return ends.some((e) => again(e) && e.ms !== undefined) ? 'a fight the party retreated from says how long it took' : null;
  },
};

const GD = 'src/core/hunt/ground-danger.js', DM = 'src/core/hunt/damage.js', PCJ = 'src/core/hunt/pull-cycle.js';
const mutants = [
  { name: 'it starts at Depth 1', case: 'deep-only', edits: [[GD, 'return d > from ?', 'return d > 0 ?']] },
  { name: 'it stops growing at 35', case: 'curve', edits: [[GD, '(n * (d - from))', '(n * (Math.min(d, full) - from))']] },
  { name: 'a protector spares everything', case: 'curve', edits: [[GD, 'Math.min(GUARDS_MAX, at(now.row.guards, now.d))', 'at(now.row.guards, now.d)']] },
  { name: 'it is full from the start', case: 'curve', edits: [[GD, '(n * (d - from)) / (full - from)', 'n']] },
  { name: 'a danger its monsters can\'t do', case: 'rows', edits: [['src/data/ground-danger.js', "muster_barrows: row({ kind: 'hunters'", "muster_barrows: row({ kind: 'protector'"]] },
  { name: 'every monster hits as hard as the archers', case: 'harder', edits: [[GD, '(now.row.hits[role] || now.row.hits.all)', '(now.row.hits[role] || now.row.hits.all || now.row.hits.shooter)']] },
  { name: 'no blow lands harder', case: 'harder', edits: [[DM, 'amount *= harderBy(inst, source);', ';']] },
  { name: 'a hero\'s blow lands harder', case: 'harder', edits: [[DM, 'if (isMonster(target)) amount *= guardedBy(inst, target);', 'if (isMonster(target)) amount *= guardedBy(inst, target) * harderBy(inst, target);']] },
  { name: 'an exact amount is moved again', case: 'once', edits: [[DM, 'if (!(ability && ability.exact === true)) {', '{']] },
  { name: 'nobody is spared', case: 'protector', edits: [[DM, 'if (isMonster(target)) amount *= guardedBy(inst, target);', 'if (isMonster(target)) ;']] },
  { name: 'the protector spares itself', case: 'protector', edits: [[GD, 'return g && g !== m ?', 'return g ?']] },
  { name: 'a dead warder still protects', case: 'protector', edits: [[GD, 'if (!u.alive || !isMonster(u) || u.pocket !== p) continue;', 'if (!isMonster(u) || u.pocket !== p) continue;']] },
  { name: 'each archer picks its own', case: 'archers', edits: [[GD, "archersAt(inst, b, m) - archersAt(inst, a, m) || ", '']] },
  { name: 'the wounded are left alone', case: 'archers', edits: [[GD, 'a.hp * b.maxHp - b.hp * a.maxHp || ', '']] },
  { name: 'one archer is a pick', case: 'archers', edits: [[GD, 'let best = null, most = 1;', 'let best = null, most = 0;']] },
  { name: 'the brutes pick with them', case: 'archers', edits: [[GD, "now.row.kind !== 'archers' || !aimsBack(inst, m)) return own;", "now.row.kind !== 'archers') return own;"]] },
  { name: 'they come at once', case: 'walks-in', edits: [[GD, ' && ms >= now.row.afterS * 1000', '']] },
  { name: 'they keep coming', case: 'walks-in', edits: [[PCJ, '  w.phaseMs = -w.phaseMs;\n', '  w.phaseMs = 0;\n']] },
  { name: 'their own pack is counted whole', case: 'walks-in', edits: [[PCJ, '    packDown(w, q);\n    const home', '    const home']] },
  { name: 'a boss walks in', case: 'walks-in', edits: [[PCJ, '.filter((m) => !(inst.monsters || MONSTERS)[m.kind].boss).slice(0, n)', '.slice(0, n)']] },
  { name: 'the leash holds them in their room', case: 'walks-in', edits: [['src/core/hunt/leash.js', ' || !inArea(inst, unit.pocket, unit.x, unit.y);', ';']] },
  { name: 'the fight\'s clock starts at the last one\'s', case: 'walks-in', edits: [[PCJ, '  inst.world.phaseMs = 0;\n  sc.emit', '  sc.emit']] },
  { name: 'a retreat says its length too', case: 'both-paths', also: ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'], edits: [['src/core/hunt/danger.js', '...(cleared ? { ms:', '...(true ? { ms:']] },
  { name: 'the clock stops when the next pack walks in', case: 'both-paths', also: ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'], edits: [[PCJ, 'w.phaseMs < 0 ? -sc.dtMs : sc.dtMs', 'w.phaseMs < 0 ? 0 : sc.dtMs']] },
];

await suiteH4('hunt-core/ground-danger', cases, mutants);
