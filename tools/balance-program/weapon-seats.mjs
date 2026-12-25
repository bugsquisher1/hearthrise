#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/weapon-seats.mjs — EVERY WEAPON TYPE IN THE SAME SEAT, ON THE REAL ENGINE (2026-12-25: "strengthen dual axes").
//
//   node tools/balance-program/weapon-seats.mjs --out /tmp/seats.jsonl [--ways axes,sword] [--comps solo,mage4,bow4] [--bars basic,all]
//        [--roads first,none] [--gear mid] [--dice 0,1] [--hours 3] [--grounds muster_barrows:62,...] [--risk bold] [--depth 25] [--workers <cpus>]
//   node tools/balance-program/weapon-seats.mjs --report /tmp/seats.jsonl [--against /tmp/changed.jsonl] [--by ground|comp]
//
// A CELL is one ground at a Level in the middle of its band and one party with one seat to fill: the seat's hero alone, or beside a Sword &
// Shield, a Healer and a Mage or a Bow. Only the seat's weapon changes, on the same dice, so a weapon reads against the others and not against
// its luck. The hunt is tools/balance-sim/cell.mjs's (the settle the world runs); every hero wears grid-kit.mjs's kit for its Level.
//   bars    basic (what the Basic Setup button writes) · all (every ability the weapon holds at that skill, each on the trigger a new slot
//           starts with) · basic+<ability> (one ability added) · basic-<ability> (one left out)
//   roads   first (auto-spend along the weapon's first Road, no Vow) · none · <road id> (that Road) · <road id>! (its Vow sworn too)
//   risk    steady unless asked · depth: the Depth the hunt starts at, which is its Depth Limit too past 20 (none: where a hunt opens). Only Bold
//           stands past Depth 20, and a party that can't hold a Depth falls back from it: the report shows the Depth held
//   --out is resumed: a line already in it is not played again. To try another number, copy src, tools, tests, docs and supabase to another folder
//           (never a link: node then reads the first tree), edit it there, run that copy's file, and hand its lines to --report as --against.
// PAY is Level XP an hour over the hours table at the hero's Level (1.00: the pace the game is built on), read after the first 35% of the hunt
// (the climb to the Depth the party holds). A weapon's score is its pay over the mean pay of the nine damage weapons in the same cell.
// Exit 0 ran · 1 a hunt threw · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { fork } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '..', '..'), H = 3600000, SETTLED = 0.35;
const argv = process.argv.slice(2);
const arg = (k, d = null) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

/** each way (tools/balance-sim/styles.mjs) and the ability list its weapon plays (src/data/abilities.js DISCIPLINES) */
export const DISCIPLINE_OF = Object.freeze({ tank: 'shield', sword: 'sword', hammer: 'club', axes: 'dual_axe', scythe: 'scythe', bow: 'ranged', crossbow: 'crossbow',
  javelin: 'javelin', mage: 'destruction', grimoire: 'grimoire', healer: 'restoration' });
export const DAMAGE_WAYS = Object.freeze(['sword', 'hammer', 'axes', 'scythe', 'bow', 'crossbow', 'javelin', 'mage', 'grimoire']);
/** the party round the seat (null) */
const COMPS = Object.freeze({ solo: [null], mage4: ['tank', null, 'mage', 'healer'], bow4: ['tank', null, 'bow', 'healer'] });
const GROUNDS = 'millrace_sewer:8,wickstead:15,quickthorn_maze:22,bellstone_cut:30,greenfire_smelter:41,hasks_ford:46,muster_barrows:62,hobbs_fell:66,pyre_field:80,krells_hold:95,lime_kilns:108,sallow_moss:122';

export async function builder() {
  const [{ loadGridData, MAIN }, { loadKits }, R, RD, AB, DG, PL, BS, XP, SUP, SB, DH, DS] = await Promise.all(['tools/balance-program/progression-grid.mjs',
    'tools/balance-program/grid-kit.mjs', 'src/core/roads.js', 'src/data/roads.js', 'src/data/abilities.js', 'src/data/danger.js', 'tools/balance-sim/played.mjs',
    'src/shell/basic-setup.js', 'src/core/xp.js', 'src/data/supplies.js', 'src/data/supply-basics.js', 'src/core/hunt/danger.js', 'src/session/danger-sections.js'].map(imp));
  const D = await loadGridData(ROOT), K = await loadKits(ROOT);
  const storeOf = (kind, cooked) => (SB.BASIC_SUPPLIES.find((b) => b.kind === kind && b.partner === cooked) || {}).id;
  const learnedOf = (weapon, road, L) => {
    if (road === 'none') return null;
    const id = road === 'first' || !RD.roadsOf(weapon).some((r) => r.id === road.replace('!', '')) ? RD.FIRST_ROAD[weapon] : road.replace('!', '');
    let b = R.autoSpend(R.cleanBuild({ weapon, follow: id }), L);
    if (road.endsWith('!') && id === road.replace('!', '') && L >= RD.ROAD_RULES.vowLevel && !R.stepBlock(b, id, L)) b = { ...b, steps: { ...b.steps, [id]: b.steps[id] + 1 } };
    return { auto: false, weapons: { [weapon]: { steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus, follow: id } }, hearth: b.hearth, favored: null };
  };
  const movesOf = (weapon, bar, lv) => {
    const basic = BS.basicMoves(weapon, lv), ready = (id) => BS.moveReady(id, weapon, lv), [rest, ...more] = bar.split('+'), [base, ...less] = rest.split('-');
    if (base === 'all') return AB.disciplineAbilities(weapon).map((a) => (typeof a === 'string' ? a : a.id)).filter(ready);
    return [...basic.filter((id) => !less.includes(id)), ...more.filter((id) => ready(id) && !basic.includes(id))];
  };
  /* the seat's bar and Road are the cell's; every other hero plays the Basic Setup on its first Road */
  function heroOf(style, seat, c, own) {
    const role = K.STYLES[style].role, weapon = DISCIPLINE_OF[style], L = c.level, party = COMPS[c.comp].length > 1;
    const sk = { ...D.skillsAt(D.lines, party ? 'party' : 'alone', style, L) }, d = K.skillDeltaOf(c.gear, L);
    for (const k of [MAIN[style], 'defense']) sk[k] = Math.max(1, (sk[k] || 1) + d);
    const plan = K.kitFor(L, c.gear, style, { ground: c.ground, mainSkill: sk[MAIN[style]] }), kit = { ...plan.kit };
    if (style === 'crossbow' && kit.ammo === 'bronze_arrows') kit.ammo = 'bronze_bolts';
    const g = SUP.BAG_GUIDE_BY_HUNT[c.ground], magic = sk.magic || 1, use = (id, metric, value) => ({ id: 'p_' + id, join: 'and', action: { id, type: 'consume' }, conditions: [{ op: 'lt', value, metric }] });
    const bar = movesOf(weapon, own ? c.bar : 'basic', Object.fromEntries(Object.entries(sk).map(([k, n]) => [k, { level: n }])))
      .map((id) => PL.playedSlot(id, { magic, tierOf: (family) => PL.shoppingTier(role, family, magic, c.gear === 'bis' ? 'allowed' : 'real'), trigger: true }));
    bar.push(use((g && storeOf('heal', g.melee.heal.id)) || 'salted_shrimp', 'self_hp_pct', 50), use((g && g.magic.mana && storeOf('mana', g.magic.mana.id)) || 'thin_turnip_juice', 'self_mana_pct', 30));
    if (role === 'ranger' && kit.ammo) bar.push({ id: 'p_arrows', join: 'and', conditions: [], action: { id: kit.ammo, type: 'attack_with_item' } });
    return { temper: plan.temperSteps, learned: learnedOf(weapon, own ? c.road : 'first', L), seat: { style, role, levelXp: XP.charXpForLevel(L), equipment: kit, bar, options: { ...PL.PLAYED_OPTIONS[role] },
      skills: Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, XP.skillXpForLevel(k, sk[k] || 1)])), bag: /^bronze_(arrows|bolts)$/.test(kit.ammo || '') ? { [kit.ammo]: { loaded: 1 } } : {} } };
  }
  /* the first step the game's screen reads as Depth `d` on ground `g` (src/session/danger-sections.js depthOf); none asked for: where a hunt opens there */
  const startOf = (c) => {
    const g = DG.DANGER_GROUNDS[c.ground];
    if (!c.depth) return DG.openStepOf(g);
    for (let s = g.floorStep; s <= DG.DANGER.stepMax; s++) if (DS.depthOf(c.ground, s).depth >= c.depth) return s;
    return g.topStep;
  };
  const cellOf = (c) => {
    const at = COMPS[c.comp].indexOf(null), hs = COMPS[c.comp].map((s, i) => heroOf(s || c.way, i, c, i === at));
    return { id: c.key, ground: c.ground, seats: hs.map((h) => h.seat), profile: 'played', supply: 'store', deathRule: 'real', blessings: 1, holdLevel: true, personalLoot: true, trace: true,
      options: { risk: c.risk || 'steady', danger: startOf(c), ...(c.depth ? { depthLimit: Math.max(DG.DEPTHS, c.depth) } : {}) }, hours: c.hours, seeds: 1, seedBase: 9000 + c.dice, learnedBySeat: hs.map((h) => h.learned), ...(hs[0].temper ? { temperSteps: hs[0].temper } : {}) };
  };
  const pace = (L) => (XP.charXpForLevel(L + 1) - XP.charXpForLevel(L)) / DH.hoursForLevel(L);
  const read = (c, res) => {
    const at = COMPS[c.comp].indexOf(null), from = c.hours * H * SETTLED;
    const pay = res.heroes.map((h) => { const t = h.xpTrace || [], a = t.filter((e) => e[0] <= from).pop() || [0, 0, 0], b = t[t.length - 1] || a; return b[2] - a[2] > 0.05 ? (b[1] - a[1]) / (b[2] - a[2]) / pace(h.level) : 0; });
    const held = (res.party.danger || []).filter((e) => e[1] > from).map((e) => DS.depthOf(c.ground, e[2]).depth);   // each pull's Depth, as the screen shows it
    const h = res.heroes[at], dps = res.heroes.map((x) => x.dps);
    return { pay: pay.reduce((a, b) => a + b, 0) / pay.length, own: pay[at], dps: h.dps, partyDps: dps.reduce((a, b) => a + b, 0), taken: h.takenPerH, deaths: res.heroes.reduce((a, x) => a + x.deaths, 0), store: h.storePerH,
      kills: res.party.killsPerH, by: h.dealtBy, casts: h.castsPerH, step: (res.party.danger || []).slice(-1).map((e) => e[3])[0], depth: held.length ? held.reduce((a, d) => a + d, 0) / held.length : null };
  };
  return { cellOf, read, heroOf };
}

async function worker() {
  const { loadCellRunner } = await imp('tools/balance-sim/cell.mjs'), R = await loadCellRunner(ROOT), B = await builder();
  process.on('message', (c) => {
    try { process.send({ ...c, out: B.read(c, R.runCell(B.cellOf(c))) }); }
    catch (e) { process.send({ ...c, error: String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ') }); }
  });
  process.send({ ready: true });
}

async function main() {
  const out = arg('out');
  if (!out) { console.error('weapon-seats: --out <file.jsonl> is where the lines go'); process.exit(2); }
  const list = (k, d) => arg(k, d).split(',').filter(Boolean), hours = Number(arg('hours', 2)), jobs = [];
  for (const dice of list('dice', '0,1')) for (const g of list('grounds', GROUNDS)) for (const comp of list('comps', 'mage4,bow4,solo')) for (const gear of list('gear', 'mid')) for (const bar of list('bars', 'basic')) for (const road of list('roads', 'first')) for (const way of list('ways', DAMAGE_WAYS.join(','))) {
    const [ground, level] = g.split(':'), c = { way, ground, level: Number(level), comp, gear, bar, road, dice: Number(dice), hours };
    if (arg('risk')) c.risk = arg('risk');
    if (arg('depth')) c.depth = Number(arg('depth'));
    jobs.push({ ...c, key: Object.values(c).join('|') });
  }
  const done = new Set(existsSync(out) ? readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => l.out).map((l) => l.key) : []);
  const queue = jobs.filter((j) => !done.has(j.key)), total = queue.length, t0 = Date.now();
  let played = 0, threw = 0;
  await Promise.all(Array.from({ length: Math.min(Number(arg('workers', availableParallelism())), total) }, () => new Promise((finish) => {
    const w = fork(fileURLToPath(import.meta.url), ['--worker'], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    let cur = null;
    const feed = () => { cur = queue.shift() || null; if (cur) w.send(cur); else w.kill(); };
    w.on('message', (m) => {
      if (m.ready) { feed(); return; }
      appendFileSync(out, JSON.stringify(m) + '\n');
      played++; if (m.error) { threw++; console.error('THREW ' + m.key + ' ' + m.error); }
      if (played % 40 === 0 || played === total) { const s = (Date.now() - t0) / 1000; console.error('[' + played + '/' + total + '] ' + Math.round(s) + ' s, about ' + Math.round((s / played) * (total - played)) + ' s left'); }
      feed();
    });
    w.on('exit', () => { if (cur) { threw++; console.error('a worker ended in ' + cur.key); } finish(); });
  })));
  console.log('weapon-seats: ' + played + ' hunts played, ' + done.size + ' were in the file, ' + threw + ' threw');
  process.exit(threw ? 1 : 0);
}

/* ── the report ── */
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const se = (v) => { const m = mean(v); return v.length > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1) / v.length) : NaN; };
const pct = (x) => (x >= 0 ? '+' : '') + (100 * x).toFixed(1) + '%';
const load = (f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => l.out);
const cellKey = (l) => [l.ground, l.level, l.comp, l.gear, l.dice, l.hours, l.risk, l.depth].join('|');
function report(file, against) {
  const lines = load(file), base = new Map(), by = arg('by');
  /* the yardstick of a cell: the mean of every weapon on its Basic Setup and first Road there */
  for (const l of lines) if (l.bar === 'basic' && l.road === 'first') (base.get(cellKey(l)) || base.set(cellKey(l), []).get(cellKey(l))).push(l);
  const whole = new Map([...base].filter(([, v]) => v.length === DAMAGE_WAYS.length).map(([k, v]) => [k, { pay: mean(v.map((l) => l.out.pay)), dps: mean(v.map((l) => l.out.dps)) }]));
  const show = (xs, title) => {
    const rows = new Map();
    for (const l of xs) { const b = whole.get(cellKey(l)); if (!b) continue; const k = [l.way, l.bar, l.road, l.changed ? 'changed' : '', by ? l[by] : l.comp === 'solo' ? 'solo' : 'party'].join(' | '); (rows.get(k) || rows.set(k, []).get(k)).push({ pay: l.out.pay / b.pay - 1, dps: l.out.dps / b.dps - 1, d: l.out.deaths, at: l.out.depth }); }
    console.log('\n' + title + '\nweapon | bar | road | | where'.padEnd(66) + 'hunts   XP against the mean      own damage   deaths   Depth');
    for (const [k, v] of [...rows].sort((a, b) => a[0].split(' | ').pop().localeCompare(b[0].split(' | ').pop()) || mean(b[1].map((x) => x.pay)) - mean(a[1].map((x) => x.pay)))) console.log(k.padEnd(65) + String(v.length).padStart(5) + pct(mean(v.map((x) => x.pay))).padStart(10) + (' ±' + (200 * se(v.map((x) => x.pay))).toFixed(1)).padEnd(9) + pct(mean(v.map((x) => x.dps))).padStart(12) + String(v.reduce((a, x) => a + x.d, 0)).padStart(8) + (v.every((x) => x.at) ? mean(v.map((x) => x.at)).toFixed(1) : '').padStart(8));
  };
  show([...lines, ...(against ? load(against).map((l) => ({ ...l, changed: true })) : [])], whole.size + ' cells with every weapon played');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (argv.includes('--worker')) await worker(); else if (arg('report')) report(arg('report'), arg('against')); else await main();
}
