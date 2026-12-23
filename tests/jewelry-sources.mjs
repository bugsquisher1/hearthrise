#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/jewelry-sources.mjs — PLAIN JEWELRY HAS ITS DOORS, AND NO MONSTER IS ONE (the designer's spec, PRIORITY_BOARD "2026-11-04 Crafted
//   jewelry": "The cut is one guard, jewelry-sources"). The jewelry bench left with every bench (09-crafting.md 4.13 and 4.17, 2026-11-28):
//   a plain jewel is the Shop's, and none is crafted. Since 2026-12-23 (the owner: "they drop from monsters like other blues") a jewel is
//   found as a Rare or a Very Rare, which is no drop row: tests/drop-formula.mjs DF-8 holds it. Re-aimed at the cut (lane/bench-cut-data-guards): JS2
//   and JS4 looped over JEWEL_PIECES, empty since the cut, and passed on nothing. Each claim below names its subjects and their floor.
//
//   JS1  NO REACHABLE MONSTER DROPS A PLAIN RING, NECKLACE OR EARRINGS: a monster met on an open ground (its pockets, packs and spawns)
//        names none in its drop rows, except the pieces PENDING still holds, each for the batch that converts it. A named Rare with a Trait
//        of its own (rarity 'rare' and traits.js fixedOn: the Smelter's Ring, docs/design/redesign/28-named-pieces.md 12) is not plain.
//   JS2  A SHOP JEWEL DROPS NOWHERE, ON OR OFF THE ROSTER (src/data/jewelry.js JEWEL_SHOP_PRICE: the four plain pieces the bench made).
//   JS3  PENDING ONLY SHRINKS: every row in it still drops from a monster met on an open ground (a converted piece leaves the list the
//        day its reachable drop does), and none is a Shop jewel.
//   JS4  EACH JEWEL'S DOOR AND EACH GEM'S HOME: the Shop sells each Shop jewel once, at its price; it sells no cloak of a tier (a cloak is
//        not jewelry); and each tier's gem (JEWEL_TIERS) drops from exactly one monster on an open ground (one home a player can learn).
//   JS5  THE SHOP'S JEWELRY HELPS ALL THREE STYLES (itemization plan §4, designer 2026-11-18; was jewelry-rolls J18): every ring, necklace
//        and earrings the Shop lists carries Melee, Ranged and Magic attack, and none a crit chance.
//   JS6  A JEWEL'S GEM IS NAMED APART (designer 2026-11-05; was jewelry-rolls J8): the Road Garnet beside the mined Heartgarnet, both red,
//        read as one gem. No other item's name holds a tier gem's own word (a worn piece is never mistaken for a gem, so it may).
//   JS7  NOTHING IS CRAFTED HERE: JEWEL_PIECES and JEWELRY_ITEMS stay empty. The bench, roll, grade and gem-job claims retired with the
//        bench (jewelry-rolls J1 to J7, J9 to J17 and this file's old JS2 and JS4): the day a crafted piece comes back this is red until
//        its claims do.
//
//   node tests/jewelry-sources.mjs            the guard
//   node tests/jewelry-sources.mjs --mutate   each claim driven red by a defect planted on the live data
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { ITEMS, MONSTERS, SHOP_OFFERS, SHOP_LISTED_OFFER_IDS } from '../src/data/catalogue-coherence.js';
import { OPEN_GROUNDS } from '../src/data/hunt-grounds.js';
import { HUNT_INDEX } from '../src/data/hunts.js';
import { fixedTraitsOf } from '../src/data/gear-steps.js';
import { JEWEL_PIECES, JEWEL_SHOP_PRICE, JEWEL_SHOP_SLOTS, JEWEL_TIERS, JEWELRY_ITEMS } from '../src/data/jewelry.js';

/** The jewelry rows still dropped until the batch that crafts them, each with why. A row leaves the day its drop does (JS3). Empty since
    lane/d-jewelry-sample (2026-11-18). */
export const PENDING = Object.freeze({});

/* THE FLOORS: what each claim must have in front of it before it may pass. A count that falls below one is red, never a pass on nothing. */
const FLOOR = Object.freeze({ met: 20, jewels: 4, gems: 2, shopJewelry: 7 });
/* the Shop's first jewelry: the three pieces the Shop listed before any jewel had a price of its own (JEWEL_SHOP_PRICE) */
const FIRST_JEWELRY = Object.freeze(['copper_studs', 'copper_ring', 'hunter_necklace']);

const LIVE = Object.freeze({ pending: PENDING, pieces: JEWEL_PIECES, graded: JEWELRY_ITEMS, price: JEWEL_SHOP_PRICE, tiers: JEWEL_TIERS });

const JEWEL_SLOTS = Object.freeze(['ring', 'necklace', 'earrings']);
const isJewel = (id) => !!ITEMS[id] && (ITEMS[id].type === 'jewelry' || JEWEL_SLOTS.includes(ITEMS[id].slot));
const named = (id) => ITEMS[id].rarity === 'rare' && fixedTraitsOf(id).length > 0;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Every monster met on an open ground, the way catalogue-coherence.js reachableSources meets them. */
function metMonsters() {
  const met = new Set();
  for (const g of Object.values(OPEN_GROUNDS)) {
    for (const p of g.pockets || []) for (const s of (p.pack || []).concat(p.spawns || [])) met.add(s.monster);
    for (const s of (HUNT_INDEX[g.hunt] || {}).spawns || []) met.add(s.monster);
  }
  return met;
}

export function check({ pending, pieces, graded, price, tiers } = LIVE) {
  const fails = [];
  const met = metMonsters();
  if (met.size < FLOOR.met) fails.push(`JS1 only ${met.size} monsters met on open grounds (floor ${FLOOR.met}): nothing to judge`);
  const jewels = Object.keys(price);
  if (jewels.length < FLOOR.jewels) fails.push(`JS2 only ${jewels.length} Shop jewels (floor ${FLOOR.jewels}): nothing to judge`);
  const dropping = new Map();
  for (const [mid, m] of Object.entries(MONSTERS)) for (const d of (m && m.drops) || []) {
    if (!d) continue;
    if (!dropping.has(d.id)) dropping.set(d.id, []);
    dropping.get(d.id).push(mid);
    if (!isJewel(d.id)) continue;
    if (met.has(mid) && !pending[d.id] && !named(d.id)) fails.push(`JS1 ${mid} (met on an open ground) drops ${d.id}: no monster drops plain jewelry`);
    if (own(price, d.id)) fails.push(`JS2 ${mid} drops ${d.id}, a Shop jewel`);
  }
  for (const id of Object.keys(pending)) {
    if (!(dropping.get(id) || []).some((mid) => met.has(mid))) fails.push(`JS3 ${id} is PENDING but no monster on an open ground drops it any more: take it off the list`);
    if (own(price, id)) fails.push(`JS3 ${id} is PENDING and a Shop jewel: take it off the list`);
  }
  const listed = SHOP_OFFERS.filter((o) => o && SHOP_LISTED_OFFER_IDS.has(o.id));
  for (const id of jewels) {
    const shop = listed.filter((o) => (o.grant || []).some((g) => g && g.id === id));
    const gold = shop.length ? (((shop[0].cost || []).find((c) => c && c.id === 'gold') || {}).amount) : null;
    if (!JEWEL_SHOP_SLOTS.includes((ITEMS[id] || {}).slot)) fails.push(`JS4 ${id} is priced as a Shop jewel and is ${ITEMS[id] ? 'a ' + ITEMS[id].slot : 'no item'}`);
    if (shop.length !== 1 || !(gold > 0) || gold !== price[id]) fails.push(`JS4 ${id}: the Shop sells it ${shop.length} way(s) at ${gold}, not once at ${price[id]}`);
  }
  const sold = new Set(listed.flatMap((o) => (o.grant || []).map((g) => g && g.id)).filter((id) => id && ITEMS[id]));
  for (const id of sold) if (ITEMS[id].slot === 'cape' && ITEMS[id].tier) fails.push(`JS4 the Shop sells ${id}, a tier ${ITEMS[id].tier} cloak, which is not jewelry`);
  const gems = Object.entries(tiers);
  if (gems.length < FLOOR.gems) fails.push(`JS4 only ${gems.length} jewel tiers (floor ${FLOOR.gems}): no gem to judge`);
  for (const [t, row] of gems) {
    const open = [...new Set(dropping.get(row.gem) || [])].filter((mid) => met.has(mid));
    if (open.length !== 1) fails.push(`JS4 tier ${t}'s gem ${row.gem} has ${open.length} homes on open grounds (${open.join(', ') || 'none'}): one home a player can learn`);
  }
  const worn = [...new Set([...sold].filter((id) => JEWEL_SLOTS.includes(ITEMS[id].slot)).concat(jewels, FIRST_JEWELRY))];
  if (worn.length < FLOOR.shopJewelry) fails.push(`JS5 only ${worn.length} pieces of Shop jewelry (floor ${FLOOR.shopJewelry}): nothing to judge`);
  for (const id of worn) {
    const it = ITEMS[id];
    if (!sold.has(id)) fails.push(`JS5 ${id} is the Shop's jewelry and no listed row sells it`);
    if (!it || !(it.atkB > 0 && it.rangeAtkB > 0 && it.magicAtkB > 0)) fails.push(`JS5 ${id} does not help all three styles: ${JSON.stringify(it && { atkB: it.atkB, rangeAtkB: it.rangeAtkB, magicAtkB: it.magicAtkB })}`);
    if (it && it.critB) fails.push(`JS5 ${id} carries a crit chance (${it.critB})`);
  }
  for (const [t, row] of gems) {
    const gem = ITEMS[row.gem];
    if (!gem) { fails.push(`JS6 tier ${t}'s gem ${row.gem} is no item`); continue; }
    const word = gem.n.split(' ').pop().toLowerCase();
    const twin = Object.entries(ITEMS).find(([id, it]) => id !== row.gem && it && typeof it.n === 'string' && !it.slot && it.n.toLowerCase().includes(word));
    if (twin) fails.push(`JS6 ${row.gem} (${gem.n}) shares "${word}" with ${twin[0]} (${twin[1].n})`);
  }
  const back = Object.keys(pieces).concat(Object.keys(graded), Object.keys(ITEMS).filter((id) => ITEMS[id].jewelGrade));
  if (back.length) fails.push(`JS7 a crafted piece is back (${back.slice(0, 3).join(', ')}): its bench, roll, grade and gem claims come back with it (this header)`);
  return fails;
}

function mutate() {
  const drop = (mid, row) => () => { const d = MONSTERS[mid].drops; d.push(row); return () => d.pop(); };
  const item = (id, patch) => () => { const was = ITEMS[id]; ITEMS[id] = { ...was, ...patch }; return () => { ITEMS[id] = was; }; };
  const offer = (id, gold) => () => {
    SHOP_OFFERS.push({ id: 'supply.__mut', table: 'supply', cost: [{ kind: 'currency', id: 'gold', amount: gold }], grant: [{ kind: 'item', id, amount: 1 }] });
    SHOP_LISTED_OFFER_IDS.add('supply.__mut');
    return () => { SHOP_OFFERS.pop(); SHOP_LISTED_OFFER_IDS.delete('supply.__mut'); };
  };
  const unlist = (id) => () => { SHOP_LISTED_OFFER_IDS.delete(id); return () => SHOP_LISTED_OFFER_IDS.add(id); };
  const with_ = (patch) => () => { planted = { ...LIVE, ...patch }; return () => { planted = LIVE; }; };
  let planted = LIVE;
  const other = Object.keys(MONSTERS).find((k) => k !== 'turncoat' && metMonsters().has(k));
  const cases = [
    ['a reachable monster drops a ring', 'JS1 turncoat', drop('turncoat', { id: 'ruby_signet', ch: 0.001, band: 'rare' })],
    ['a ring called a Rare with no Trait of its own drops', 'JS1 turncoat', () => { const a = item('ruby_signet', { rarity: 'rare' })(), b = drop('turncoat', { id: 'ruby_signet', ch: 0.001, band: 'rare' })(); return () => { b(); a(); }; }],
    ['a named ring loses its rarity and drops as a plain one', 'JS1 turncoat', () => { const a = item('smelters_ring', { rarity: undefined })(), b = drop('turncoat', { id: 'smelters_ring', ch: 0.001, band: 'rare' })(); return () => { b(); a(); }; }],
    ['the Turncoat drops the Banded Signet again', 'JS2 turncoat', drop('turncoat', { id: 'banded_signet', ch: 0.003, band: 'rare' })],
    ['an off-roster monster drops the Seam Jasper Band', 'JS2 kobold', drop('kobold', { id: 'seam_jasper_band', ch: 0.0001 })],
    ['a pending piece that no longer drops stays on the list', 'JS3 spellstone_ring', with_({ pending: { spellstone_ring: 'planted' } })],
    ['a Shop jewel is pending', 'JS3 banded_signet is PENDING and', with_({ pending: { banded_signet: 'planted' } })],
    ['no jewel is priced (the claims judge nothing)', 'JS2 only 0', with_({ price: {} })],
    ['no jewel tier is left (no gem to judge)', 'JS4 only 0', with_({ tiers: {} })],
    ['the Shop takes the Seam Jasper Band off its list', 'JS4 seam_jasper_band: the Shop sells it 0', unlist('supply.seam_jasper_band')],
    ['the Shop sells the Fang Studs a second way', 'JS4 fang_studs: the Shop sells it 2', offer('fang_studs', 90)],
    ['a Shop jewel sold off its price', 'JS4 wolfbone_torc', with_({ price: { ...JEWEL_SHOP_PRICE, wolfbone_torc: 1 } })],
    ['a cloak priced as a Shop jewel', 'JS4 warband_bulwark is priced', with_({ price: { ...JEWEL_SHOP_PRICE, warband_bulwark: 12000 } })],
    ['the Shop sells the Warband Bulwark', 'JS4 the Shop sells warband_bulwark', offer('warband_bulwark', 12000)],
    ['the gem gains a second home', 'JS4 tier 2\'s gem', drop(other, { id: 'road_carnelian', ch: 0.001, band: 'rare' })],
    ['the gem loses its one home', 'JS4 tier 3\'s gem', () => { const m = MONSTERS.goblin_digger, was = m.drops; m.drops = was.filter((d) => d.id !== 'seam_jasper'); return () => { m.drops = was; }; }],
    ['Fang Studs crit again', 'JS5 fang_studs carries a crit', item('fang_studs', { critB: 0.01 })],
    ['the Hunter Necklace helps Melee only', 'JS5 hunter_necklace does not help', item('hunter_necklace', { rangeAtkB: 0, magicAtkB: 0 })],
    ['a new Shop ring helps one style', 'JS5 ruby_signet does not help', () => { const a = item('ruby_signet', { rangeAtkB: 0 })(), b = offer('ruby_signet', 5000)(); return () => { b(); a(); }; }],
    ['the T2 gem named as another gem is (a Ruby)', 'JS6 road_carnelian', item('road_carnelian', { n: 'Road Ruby' })],
    ['a new loot item named for the T3 gem', 'JS6 seam_jasper', () => { ITEMS.__mut_gem = { n: 'Jasper Dust', v: 1 }; return () => { delete ITEMS.__mut_gem; }; }],
    ['a crafted piece comes back with no claims', 'JS7', with_({ pieces: { banded_signet: { skill: 'smithing' } } })],
    ['a Fine grade comes back as an item', 'JS7', () => { ITEMS.__mut_fine = { n: 'Fine', v: 1, jewelGrade: 'fine' }; return () => { delete ITEMS.__mut_fine; }; }],
  ];
  let missed = 0;
  for (const [name, claim, plantIt] of cases) {
    const undo = plantIt();
    let fails;
    try { fails = check(planted); } finally { undo(); }
    if (fails.some((f) => f.startsWith(claim))) console.log('  CAUGHT  ' + name + ' -> ' + fails.find((f) => f.startsWith(claim)));
    else { console.error('  MISSED  ' + name + ' (' + claim + ')'); missed++; }
  }
  const clean = check();
  if (clean.length) { console.error('jewelry-sources --mutate: a plant leaked: ' + clean.join('; ')); process.exit(2); }
  if (missed) { console.error(`jewelry-sources --mutate: ${missed} of ${cases.length} missed`); process.exit(1); }
  console.log(`jewelry-sources --mutate: ${cases.length} mutants, 0 missed`);
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) mutate();
  else {
    const fails = check();
    if (fails.length) { console.error('jewelry-sources: RED\n' + fails.map((f) => '  ✗ ' + f).join('\n')); process.exit(1); }
    console.log(`jewelry-sources: OK — no reachable monster drops jewelry but the ${Object.keys(PENDING).length} pending pieces, ${Object.keys(JEWEL_SHOP_PRICE).length} Shop jewels sold once at their price and dropped nowhere, ${Object.keys(JEWEL_TIERS).length} gems with one home and a name apart, every Shop jewel for all three styles`);
  }
}
