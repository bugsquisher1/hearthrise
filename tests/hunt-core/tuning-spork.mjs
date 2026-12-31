// tests/hunt-core/tuning-spork.mjs — THE TUNING SPORK ON THE REAL SETTLE (src/data/tuning-spork.js). Run by run-all.mjs.
//
// The sample is HIDDEN (TUNING_SPORK.live false), so every case but `hidden` plays a planted copy with the switch on. What a tripled meal does,
// effect by effect: supply-perks.mjs `three-times`. What the card says of it: tests/perk-rows.mjs.
//
// hidden        the repo as shipped holds no Spork: no item, no line, no drop
// row           with the switch on it is an Iron Warhammer by the numbers, and the Goblin Sluicer drops it
// feeds         on the Shop's food its hunt is the Iron Warhammer's to the blow; on a meal of its own cooking it kills more than that hammer does on the same
//               meal, and what the snapshot adds is the gear part of a Mithril Warhammer
// both-paths    a watched hunt (10 s settles) and a closed browser (10 min) land every blow, meal and coin alike with it in hand
//
// mutant-anchors: src/core/member.js src/core/combat-sim.js src/core/hunt/amount.js src/data/items.js
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeReport, ROOT, plant } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
const { PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
const GLADE = 'mosslight_glade', L = 24, TWO = ['melee_dps', 'healer'], MEAL = 'cooked_shrimp';
const LIVE = ['src/data/tuning-spork.js', 'live: false', 'live: true'];
const TREES = [...PLAY_TREES, 'tests/hunt-core/fixtures'];

const slot = (type, id, conditions = []) => ({ id: 'd_' + id, action: { type, id }, conditions, join: 'and' });
/* a quarter hour at the Glade with no tank, so every blow is on the Melee hero: it holds `weapon` and eats its own Cooked Shrimp at the first scratch, a meal that adds no damage itself (`meal` null: the Shop's food) */
function hunt(X, weapon, meal, windowMs = 600000) {
  const P = X.P, events = [], melee = (r) => r === 'melee_dps';
  const r = P.run(GLADE, L, TWO, { spanMs: 900000, windowMs, xpFrac: true, plan: { risk: 'steady', danger: 100 },
    equipment: (role) => ({ ...P.kitFor(L, role, true), ...(melee(role) ? { weapon } : {}) }),
    bag: (role) => (role === 'ranger' ? { bronze_arrows: { loaded: 1 } } : melee(role) && meal ? { [MEAL]: { loaded: 500 } } : {}),
    bar: (role) => (melee(role) && meal ? [slot('consume', MEAL, [{ metric: 'self_hp_pct', op: 'lt', value: 97 }]), slot('ability', 'turning_cut'), slot('ability', 'power_strike')] : P.refBar(GLADE)),
    onWindow: (out) => events.push(...(out.events || [])) });
  return { kills: r.totals.kills, whole: JSON.stringify([r.totals, Object.entries(r.items).sort(), r.heroXp]), fed: events.filter((e) => e.type === 'status_on' && e.status === 'well_fed').length };
}

const cases = {
  hidden: (X) => {
    const S = X.shipped, leaks = [];
    if (S.TS.TUNING_SPORK.live !== false) leaks.push('the switch is on');
    if (S.ITEMS.tuning_spork) leaks.push('ITEMS.tuning_spork');
    if (S.DESC.tuning_spork) leaks.push('its line');
    if (Object.values(S.MONSTERS).some((m) => (m.drops || []).some((d) => d.id === 'tuning_spork'))) leaks.push('a drop');
    return leaks.length ? 'the Tuning Spork is out: ' + leaks.join(', ') : null;
  },
  row: (X) => {
    const s = X.ITEMS.tuning_spork, iron = X.ITEMS.iron_warhammer;
    const odd = ['iL', 'atkB', 'strB', 'weaponType', 'twoHanded', 'reqLv'].filter((k) => s[k] !== iron[k]);
    if (odd.length) return 'it differs from an Iron Warhammer in ' + odd.map((k) => k + ' ' + s[k] + ' / ' + iron[k]).join(', ');
    if (s.fed.iL !== X.ITEMS.mithril_warhammer.iL) return 'fed it hits at item Level ' + s.fed.iL + ', a Mithril Warhammer has ' + X.ITEMS.mithril_warhammer.iL;
    const from = Object.entries(X.MONSTERS).filter(([, m]) => (m.drops || []).some((d) => d.id === 'tuning_spork')).map(([id]) => id).join();
    return from === 'goblin_sluicer' && X.DESC.tuning_spork ? null : 'it drops from ' + (from || 'nobody') + ', its line is ' + X.DESC.tuning_spork;
  },
  feeds: (X) => {
    const plain = hunt(X, 'iron_warhammer', null), shop = hunt(X, 'tuning_spork', null);
    if (plain.whole !== shop.whole) return 'on the Shop\'s food it is no Iron Warhammer: ' + shop.kills + ' kills, the hammer ' + plain.kills;
    const iron = hunt(X, 'iron_warhammer', 'own'), spork = hunt(X, 'tuning_spork', 'own');
    if (!(iron.fed > 5 && spork.fed > 5)) return 'CONTROL: the meals were hardly eaten (' + iron.fed + ', ' + spork.fed + ')';
    if (!(spork.kills > iron.kills * 1.03)) return 'on the same meal it killed ' + spork.kills + ', the Iron Warhammer ' + iron.kills;
    const part = (weapon) => X.ME.heroSnapshot({ skills: {}, levelXp: 0 }, X.ME.loadoutOf ? { ...X.ME.loadoutOf({ weapon }, X.ITEMS), equipment: { weapon }, items: X.ITEMS, bonus: () => 0 } : null);
    const s = part('tuning_spork'), m = part('mithril_warhammer');
    return s.gearPm + s.fedGearPm === m.gearPm ? null : 'fed its gear part is ' + (s.gearPm + s.fedGearPm) + ', a Mithril Warhammer\'s ' + m.gearPm;
  },
  'both-paths': (X) => {
    const viewed = hunt(X, 'tuning_spork', 'own', 10000), closed = hunt(X, 'tuning_spork', 'own');
    if (!(closed.fed > 5)) return 'CONTROL: ' + closed.fed + ' meals';
    return viewed.whole === closed.whole ? null : 'the watched hunt killed ' + viewed.kills + ', the closed one ' + closed.kills;
  },
};

const mutants = [
  { name: 'a meal at work never reaches the gear part', case: 'feeds', edits: [['src/core/hunt/amount.js', '(u.fedGearPm > 0 && isFed(u) ? u.fedGearPm : 0)', '0']] },
  { name: 'it is fed by nothing at all', case: 'feeds', edits: [['src/core/hunt/amount.js', 'u.fedGearPm > 0 && isFed(u)', 'u.fedGearPm > 0']] },
  { name: 'the boundary never writes it on the unit', case: 'feeds', edits: [['src/core/combat-sim.js', 'if (snap.fedTimes) {', 'if (false) {']] },
  { name: 'fed it is a Steel Warhammer', case: 'feeds', edits: [['src/core/member.js', 'iL: held.fed.iL', 'iL: held.fed.iL - 20']] },
  { name: 'the sample leaks into the shipped catalogue', case: 'hidden', edits: [['src/data/items.js', '...(TUNING_SPORK.live ? SPORK_ITEMS : {}),', '...SPORK_ITEMS,']] },
];

const R = makeReport('hunt-core/tuning-spork');
const imp = (r, p) => import(pathToFileURL(join(r, p)).href + V);
const tables = async (r) => ({ TS: await imp(r, 'src/data/tuning-spork.js'), ITEMS: (await imp(r, 'src/data/items.js')).ITEMS, MONSTERS: (await imp(r, 'src/data/monsters.js')).MONSTERS, DESC: (await imp(r, 'src/data/item-descriptions.js')).ITEM_DESC });
async function load(root, shipped = ROOT) {
  const { loadPlay } = await import(pathToFileURL(join(root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
  return { P: await loadPlay(root), ME: await imp(root, 'src/core/member.js'), ...await tables(root), shipped: await tables(shipped) };
}
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
const home = plant([LIVE], TREES);
try {
  const X = await load(home.root);
  for (const [cn, fn] of Object.entries(cases).filter(([k]) => !ONLY || ONLY.includes(k))) {
    let why = null;
    try { why = await fn(X); } catch (e) { why = 'threw ' + (e && e.stack || e); }
    R.ok(!why, cn + ': ' + why);
  }
} finally { home.done(); }
casesDone(R);
const PICKED = mutants.filter((m) => !ONLY || ONLY.includes(m.case));
for (const mu of PICKED) {
  const out = mu.case === 'hidden', p = plant(out ? mu.edits : [LIVE, ...mu.edits], TREES);   // (`hidden` reads the shipped tables, so its mutant is read as them)
  try {
    let why = null;
    try { why = await cases[mu.case](await load(p.root, out ? p.root : ROOT)); } catch (e) { why = 'threw ' + e.message; }
    R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + (ONLY ? ONLY.length : Object.keys(cases).length) + ' cases, ' + PICKED.length + ' mutants caught');
R.finish();
