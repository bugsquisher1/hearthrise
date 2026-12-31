// tests/hunt-core/signature-ultimates.mjs — A SIGNATURE BESIDE THE ULTIMATE THAT TOOK ITS ABILITY'S PLACE (Tyler 2026-12-31; a player's Pikeman's Gauntlets did
// nothing beside Give It Back: src/core/hunt/signature-ultimates.js, src/data/signatures.js `ultimate`). Run by run-all.mjs.
//
//   covered      every Signature that drops works with every Ultimate of its weapon, or stands in LEFT with the reason: an Ultimate or a Signature added later
//                can't bring a dead pair back unseen; each row is one the engine reads and names an Ultimate that really takes the place
//   set-off      each pair on its row: one use does what the sentence says, once, never without the Signature, and never shortens the Ultimate's own wait
//   low-health   Ferry Pennies' line holds with an Ultimate too, and Not Yet sets it off when it starts by itself
//   all-worn     a hero that plays three Signatures has all three set off by one use
//   everyday     the everyday ability still does the everyday thing
//   both-paths   the real settle in one three-minute window (the browser closed) and in 0.7-second ones (viewed) plays one hunt, and the Ultimates set the rules off
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { reactProblems } from './fixtures/react-check.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const KINDS = Object.freeze({ swarm: { role: 'swarm', xp: 10 } });
const slot = (id) => ({ action: { type: 'ability', id }, conditions: [], join: 'and' });
const stack = (u, id) => (u.statuses || []).find((s) => s.s === id && s.left > 0) || null;
const holds = (u, id) => !!stack(u, id);
const lost = (m) => m.maxHp - m.hp;
/* pairs this change does not reach, each with the reason the item itself then gives the player (src/shell/item-lore.js lostTo) */
const LEFT = Object.freeze({
  'pikemans_gauntlets|battering_ram': 'the Ultimate blocks Power Strike, the ability the gloves ready',
  'stokers_ring|give_it_back': 'the Ultimate blocks Flame Strike, the only Fire rune ability',
  'stokers_ring|one_for_each': 'Spirit Blades play one of its two abilities at a time, with an Ultimate or without',
});
const worn = async (M, id, over = {}) => {
  const SR = await of(M, 'src/core/hunt/signature-rules.js'), RX = await of(M, 'src/core/hunt/reactions.js'), TR = await of(M, 'src/core/hunt/talent-rows.js');
  const x = oneHero(M, { maxHit: 1000, hp: 5000, maxHp: 10000, role: 'melee_dps', ...over }, { range: 1, hs: supplySession(M, { runes: true }), bar: [] },
    [{ x: 13, y: 3 }, { x: 13, y: 4 }, { x: 16, y: 3 }].map((m) => ({ hp: 90000, maxHp: 90000, kind: 'swarm', ...m })));
  x.inst.monsters = KINDS;
  x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
  if (id) SR.syncSignature(x.h, { wornSignature: id });
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.settle = () => { x.inst.atMs = x.sc.atMs; RX.drainReactions(x.inst, x.sc); };
  x.cast = (move, t = x.mons[0]) => { x.h.mana = x.h.maxMana; x.inst.atMs = x.sc.atMs; M.abilities.fire(x.inst, x.h, { row: TR.shapeNow(x.h, TR.rowFor(x.h, move), x.sc.atMs), target: t, lines: [] }, x.sc); x.settle(); };
  x.run = (ms) => { for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; x.inst.atMs = x.sc.atMs; M.status.tickStatuses(x.inst, x.sc); x.settle(); } };
  return x;
};
/* each pair's effect, read off the fight: what to look at, and what it must be with the Signature (`null`: not there without it) */
const SEES = Object.freeze({
  pikemans_gauntlets: [(x) => x.h.cds.power_strike <= x.sc.atMs, true, false],
  kobold_idol: [(x) => (stack(x.h, 'emboldened') || {}).left, 20000, undefined],
  charred_sabre: [(x) => x.mons.map((m) => holds(m, 'blunted')).join(), 'true,true,false', 'false,false,false'],
  barrow_knights_blade: [(x) => x.h.shield || 0, 3000, 0],
  grave_guards_mail: [(x) => (stack(x.h, 'guarded') || {}).left, 8000, undefined],
  ferry_pennies: [(x) => x.mons.map((m) => holds(m, 'blunted')).join(), 'true,true,false', 'false,false,false'],
  greened_bracers: [(x) => holds(x.h, 'steeped'), true, false],
  klappas_club: [(x) => holds(x.h, 'grand_slam'), true, false],
});

const cases = {
  covered: async (M) => {
    const { SIGNATURES: S, SIGNATURE_DROPS: D } = await of(M, 'src/data/signatures.js'), A = await of(M, 'src/data/abilities.js'), { ITEMS } = await of(M, 'src/data/items.js');
    const L = await of(M, 'src/shell/item-lore.js'), R = await of(M, 'src/data/hunt-roles.js');
    const moves = Object.keys(A.ABILITIES), ults = moves.filter(A.isUltimate), bad = [], dead = [];
    for (const s of Object.values(S)) for (const e of s.ultimate || []) {
      if (!e.of.length || typeof e.tip !== 'string') bad.push(s.id + ' has a row with no Ultimate or no words');
      /* (a second hit may be over the whole of the first: an Ultimate's, once in 40 s) */
      const row = e.react && { id: s.id, on: 'cast', ...e.react }, sized = row && row.do === 'echo' ? { ...row, pm: Math.min(row.pm, 1000) } : row;
      if (row) bad.push(...reactProblems(sized, moves).map((p) => s.id + ': ' + p)); else if (!s.reacts.some((r) => (r.while || []).some((st) => e.of.some((u) => A.ABILITIES[u].selfStatus === st)))) bad.push(s.id + ': no row, and its own rule does not answer');
      for (const u of e.of) if (!A.isUltimate(u) || L.lostTo(s.id, u).length) bad.push(s.id + ' names ' + u + ', and it is no Ultimate or still reads as inactive');
    }
    const bare = Object.fromEntries(Object.keys(D).map((id) => [id, S[id]]));
    for (const [id, s] of Object.entries(bare)) for (const u of ults) {
      const d = A.ABILITIES[u].disciplines[0], base = ITEMS[D[id].base], k = s.slot === 'weapon' ? R.roleWeaponOf(base) : null;
      if (k && ![k, R.SHIELD_ARM[k]].filter(Boolean).map(R.disciplineOf).includes(d)) continue;
      if (L.lostTo(id, u).length) dead.push(id + '|' + u);
    }
    const want = Object.keys(LEFT).sort().join(' '), got = dead.sort().join(' ');
    if (got !== want) bad.push('the pairs with nothing to do are [' + got + '], want [' + want + ']');
    const n = Object.values(bare).flatMap((s) => (s.ultimate || []).flatMap((e) => e.of)).length;
    if (n < 18) bad.push('CONTROL: only ' + n + ' pairs have a row');
    return bad.length ? bad.join('; ') : null;
  },
  'set-off': async (M) => {
    const { SIGNATURES: S } = await of(M, 'src/data/signatures.js'), { ABILITIES: A } = await of(M, 'src/data/abilities.js');
    for (const [id, [see, on, off]] of Object.entries(SEES)) for (const e of S[id].ultimate) for (const u of e.of) for (const sig of [id, null]) {
      const x = await worn(M, sig), t = A[u].target === 'self' || A[u].rescues || A[u].party && !A[u].hitPm ? x.h : x.mons[0];
      x.h.cds = { power_strike: x.sc.atMs + 6000 };
      x.cast(u, id === 'grave_guards_mail' ? x.h : t);
      const got = see(x), want = sig ? on : off;
      if (got !== want) return id + ' beside ' + u + (sig ? '' : ' (not worn)') + ' reads ' + got + ', want ' + want;
      if (x.h.cds[u] !== x.sc.atMs + A[u].cdMs) return id + ' moved the wait of ' + u + ' to ' + (x.h.cds[u] - x.sc.atMs);
    }
    /* the healing ones, against the same use without the piece */
    for (const u of S.sallows_wreath.ultimate[0].of) {
      const heal = async (sig) => { const x = await worn(M, sig); x.h.hp = 1000; x.cast(u); return x.h.hp; };
      const more = (await heal('sallows_wreath')) - (await heal(null));
      if (more !== 350) return 'Sallow\'s Wreath beside ' + u + ' heals ' + more + ', want 350';
    }
    const strike = async (sig) => { const x = await worn(M, sig, { role: 'mage' }); x.cast('crossed_out'); const first = lost(x.mons[0]); x.run(1000); return [first, lost(x.mons[0])]; };
    const [first, all] = await strike('fleshers_strop'), [plain, none] = await strike(null);
    const again = (all - first) - (none - plain);
    if (first !== plain || Math.abs(again - Math.floor(first * 1.4)) > 1) return 'Flesher\'s Strop hits again for ' + again + ' after ' + first;
    /* The Gatekeeper's Answer throws while Thrown Back runs */
    const y = await worn(M, 'gatekeepers_answer', { role: 'skirmisher' });
    const hit = () => { const was = lost(y.mons[0]); y.inst.atMs = y.sc.atMs; M.damage.landHit(y.inst, y.sc, y.mons[0], y.h, 50, null, { id: 'basic', exact: true }); y.settle(); return lost(y.mons[0]) - was; };
    if (hit() !== 0) return 'the Answer throws with nothing up';
    y.cast('thrown_back', y.h);
    return hit() > 0 ? null : 'the Answer throws nothing back while Thrown Back runs';
  },
  'low-health': async (M) => {
    const x = await worn(M, 'ferry_pennies', { hp: 9000 }); x.cast('harvest_supper');
    if (x.mons.some((m) => holds(m, 'blunted'))) return 'Ferry Pennies answered at 90% health';
    const LU = await of(M, 'src/core/hunt/last-ultimates.js');
    for (const sig of ['ferry_pennies', null]) {
      const y = await worn(M, sig); y.h.roads = {}; y.h.hp = 0; y.inst.heroes[y.h.id].slots = [{ slot: slot('not_yet') }]; y.inst.atMs = y.sc.atMs;
      if (!LU.notYet(y.inst, y.sc, y.h, { dmg: 100, killed: true })) return 'CONTROL: Not Yet did not start by itself';
      y.settle();
      if (holds(y.mons[0], 'blunted') !== !!sig) return 'Not Yet by itself ' + (sig ? 'set nothing off' : 'does it with nothing worn');
    }
    return null;
  },
  'all-worn': async (M) => {
    const x = await worn(M, ['charred_sabre', 'kobold_idol', 'pikemans_gauntlets']);
    x.h.cds = { power_strike: x.sc.atMs + 6000 }; x.cast('give_it_back', x.h);
    const got = [holds(x.mons[0], 'blunted'), holds(x.h, 'emboldened'), x.h.cds.power_strike <= x.sc.atMs].join();
    return got === 'true,true,true' ? null : 'the three set off read ' + got;
  },
  everyday: async (M) => {
    const x = await worn(M, 'kobold_idol'); x.cast('flame_strike');
    if ((stack(x.h, 'emboldened') || {}).left !== 4000) return 'Flame Strike gives the Idol\'s bonus for ' + (stack(x.h, 'emboldened') || {}).left;
    const y = await worn(M, 'kobold_idol'); y.cast('battering_ram');
    return holds(y.h, 'emboldened') ? 'an Ultimate that blocks nothing of the Idol\'s sets it off' : null;
  },
  'both-paths': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), ground = 'muster_barrows', SPAN = 180000, { ABILITIES: A } = await of(M, 'src/data/abilities.js');
    const mine = [['klappas_club', 'topple', 'melee_dps', { weapon: 'mithril_warhammer', shield: null }], ['kobold_idol', 'give_it_back', 'tank', {}]];
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const go = (windowMs, bare) => {
      const ev = [];
      const r = P.run(ground, 62, ['tank', 'melee_dps', 'healer'], { spanMs: SPAN, windowMs, secret: '-4611686018427387904',
        bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((k) => ['chalked_' + k + '_rune', { loaded: 900 }])),
        equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...((mine.find((m) => m[2] === role) || [])[3] || {}) }),
        learned: (role) => { const m = mine.find((q) => q[2] === role); if (!m) return null; const a = A[m[1]]; return { weapons: { [a.disciplines[0]]: { steps: { [a.tree]: 8 }, picks: {}, both: [] } }, hearth: {} }; },
        signature: (role) => (bare ? null : (mine.find((m) => m[2] === role) || [])[0] || null), bar: (role) => { const m = mine.find((q) => q[2] === role); return m ? [slot(m[1]), ...P.refBar(ground)] : P.refBar(ground); }, onWindow: (out) => { ev.push(...(out.events || [])); } });
      return { r: canon({ t: r.totals, x: r.heroXp }), ev };
    };
    const shut = go(SPAN), seen = go(700), bare = go(SPAN, true), on = (g, s) => g.ev.filter((e) => e.type === 'status_on' && e.status === s).length, used = (g, u) => g.ev.filter((e) => e.type === 'cast' && e.ability === u).length;
    if (shut.r !== seen.r || canon(shut.ev) !== canon(seen.ev)) return 'settled at once and every 0.7 seconds it played two hunts';
    for (const [id, u, , ] of mine) {
      const s = id === 'klappas_club' ? 'grand_slam' : 'emboldened';
      if (!used(shut, u)) return 'CONTROL: nobody used ' + u;
      if (!on(shut, s) || on(bare, s)) return id + ' beside ' + u + ' was set off ' + on(shut, s) + ' times, and ' + on(bare, s) + ' without it';
    }
    return null;
  },
};

const SU = 'src/core/hunt/signature-ultimates.js', AB = 'src/core/hunt/abilities.js', SD = 'src/data/signatures.js', RQ = 'src/core/hunt/react-queue.js';
const mutants = [
  { name: 'an Ultimate sets nothing off', case: 'set-off', edits: [[AB, '  if (sets) setOffBy(', '  if (false) setOffBy(']] },
  { name: 'only the first Signature is asked', case: 'all-worn', edits: [[SU, 'signaturesOf(u).flatMap(', 'signaturesOf(u).slice(0, 1).flatMap(']] },
  { name: 'any Ultimate sets it off', case: 'everyday', edits: [[SU, 'e.react && e.of.includes(id)', 'e.react']] },
  { name: 'the health line is not read', case: 'low-health', edits: [[RQ, 'if (holdsNow(u, row, ctx, inst.atMs) && holdsToo(inst, u, row, ctx)) (inst.reactQ || (inst.reactQ = [])).push({ u, row, ctx });\n}\n\n/** QUEUE every', '(inst.reactQ || (inst.reactQ = [])).push({ u, row, ctx });\n}\n\n/** QUEUE every']] },
  { name: 'Not Yet by itself is not heard', case: 'low-health', edits: [['src/core/hunt/last-ultimates.js', "  setOffBy(inst, t, NOT_YET.id, { t, ability: NOT_YET.id, dmg: 0, healed: [], was: int(t.hp) });\n", '']] },
  { name: 'a pair loses its row', case: 'covered', also: ['src'], edits: [[SD, "of: ['give_it_back', 'one_for_each']", "of: ['give_it_back']"]] },
  { name: 'Thrown Back is no stance of the Answer\'s', case: 'set-off', edits: [[SD, "'ground_held', 'thrown_back'", "'ground_held'"]] },
];

await suiteH4('hunt-core/signature-ultimates', cases, mutants);
