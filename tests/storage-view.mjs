#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/storage-view.mjs — THE STORAGE WINDOW SORTS AND FILTERS (Tyler 10-22:
// "storage doesn't have a way to sort or filter"), IN NODE
//
//   node tests/storage-view.mjs             the tests, on the real modules
//   node tests/storage-view.mjs --selftest  every planted defect must turn a test red
//
// The pure model under the Storage window's toolbar (src/shell/windows/storage.js)
// and the Inventory's: src/shell/bag-model.js (kindOf, view), src/shell/storage-
// model.js (storePrefsOf, markStored) and the two residue fields they keep
// (src/session/residue.js storeView, storeSeen). The window itself is played in
// tests/alpha-windows.mjs AW-21.
//   V1  every kind chip the player asked for exists, and the rows file themselves
//       into it from the catalogue (bars, planks, blanks, seeds are Materials;
//       trophies and relics are Rare)
//   V2  a chip and the search filter; both together narrow
//   V3  the sorts: Type, Name, Value (the server's bids), Count, Newest
//   V4  "recently added": the first look marks all as old, a new or grown stack
//       is the newest, a shrunk one keeps its place, one taken out loses its mark,
//       nothing changed writes nothing, a depot over the cap writes nothing
//   V5  the remembered chip and sort fall back on junk; both residue fields are
//       on the allowlist and bounded (storeSeen by the fullest depot the data allows)
//   V6  JUNK OR MATERIALS (Tyler 2026-11-08: "if its a monster drop that is only good for
//       selling, the category should just be Junk"): Big Bones, Bat Wing and Silk Thread are
//       Materials, Rat Tail is Junk, a boss trophy is Rare; an imbuement's ingredient (a ward
//       item: its row's `imbue`) is a Material and Sell all junk never takes it; across every
//       monster drop, Junk is never something a recipe, the House or a Temper rank spends or an
//       imbuement will, and a recipe row added before the bag files anything makes its drop a
//       Material by itself
//   V7  A RARE IS NEVER JUNK (audit 2026-11-18 A16): a drop that is a Rare somewhere (the away card's Best find test) files under
//       Rare, and Sell all junk never takes it
//   V8  DEPOSIT ALL MATERIALS AND THE QUEUE (audit 2026-11-18 A8): the unlocked Material stacks that fit Storage's room; a press
//       made while another is out merges with one on the same stack; whole stacks of one direction go as one ask
//
// The selftest copies src/ to a temp tree, plants one defect per arm and
// requires the named test to fail. No ?v= on imports here (tests/**).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-2, step "Storage sort and filter - mutation proof"):
//  The Storage window's sort and filter (Tyler 10-22): the kind chips, the
//  search, the five sorts and the "recently added" residue marks, on the
//  pure models; --selftest plants 11 defects into a temp copy.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BAG = 'src/shell/bag-model.js';
const STORE = 'src/shell/storage-model.js';
const RES = 'src/session/residue.js';

async function load(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  /* the recipe rows bag-model.js reads, at the same URL it imports them by (sourceQuery), so V6 can add one */
  const v = sourceQuery(base);
  return { B: await import(u(BAG)), S: await import(u(STORE)), R: await import(u(RES)), H: await import(u('src/data/homestead-tiers.js')),
    IF: await import(u('src/data/inner-flame.js') + v), DRK: await import(u('src/data/drinks.js') + v), HTH: await import(u('src/data/hearth.js') + v), MON: await import(u('src/data/monsters.js') + v), T: await import(u('src/core/trades.js') + v), ITM: await import(u('src/data/items.js') + v) };
}

async function runTests({ B, S, R, H, IF, MON, ITM, T, DRK, HTH }) {
  const fails = [];
  const ok = (test, cond, msg) => { if (!cond) fails.push(test + ' ' + msg); };
  const ids = (rows) => rows.map((r) => r.id).join(',');

  /* V6 a spender's input files itself, off the rows and no id list (the rows are frozen, so none is planted): EVERY good the company flame
     (src/data/inner-flame.js REMAINS, the stoke rule's; the Hearth's fuel runs left with the old Inner Flame skill, 2026-12-05) or a job
     takes, dropped or made, is a Material, but for what its own catalogue row is (never read back off kindOf): a food, a drink, a shot, a piece
     worn, a trophy or a named fuel files under that */
  const own = (id) => { const it = ITM.ITEMS[id] || {}; return !!DRK.DRINK_ITEMS[id] || Number(it.heals) > 0 || !!it.slot || it.type === 'ammo' || it.type === 'trophy' || /_(arrows|rune)$/.test(id) || !!HTH.NAMED_FUELS[id] || /rare|epic|legendary/.test(it.rarity || ''); };
  const dropIds = new Set(Object.values(MON.MONSTERS).flatMap((m) => ((m && m.drops) || []).map((d) => d && d.id).filter(Boolean)));
  const spent = [...new Set(IF.REMAINS.concat(T.jobRecipes().flatMap((j) => Object.keys(j.inputs))))].filter((id) => ITM.ITEMS[id] && !own(id));
  ok('V6', spent.length >= 40 && spent.filter((id) => dropIds.has(id)).length >= 5 && spent.every((id) => B.kindOf(id) === 'material'), 'a drop the flame or a job spends files under ' + spent.filter((id) => B.kindOf(id) !== 'material').join(',') + ' (' + spent.length + ' spent drops)');
  /* every input a job or the company flame takes is a spent material by isSpentMaterial itself (each is raw today, so kindOf alone never shows a row lost) */
  const takes = [...new Set(IF.REMAINS.concat(T.jobRecipes().flatMap((j) => Object.keys(j.inputs))))];
  ok('V6', takes.length >= 40 && takes.every((id) => B.isSpentMaterial(id)), 'an input no spend reads: ' + takes.filter((id) => !B.isSpentMaterial(id)).join(','));
  for (const [id, k] of Object.entries({ big_bones: 'material', bone_chips: 'material', bat_wing: 'junk', silk_thread: 'material', raw_wolf_meat: 'material', raw_bear_meat: 'material', gold_bar: 'junk', rat_tail: 'junk', rat_kings_crown: 'rare' }))
    ok('V6', B.kindOf(id) === k, id + ' files under ' + B.kindOf(id) + ', not ' + k);
  /* a quest keepsake nothing drops (the boss's crown is a Rare drop too, so it alone no longer proves the tag's rule) */
  ITM.ITEMS.v6_keepsake = { n: 'Keepsake', tag: 'quest', v: 1 };
  ok('V6', B.kindOf('v6_keepsake') === 'rare', 'a quest keepsake files under ' + B.kindOf('v6_keepsake') + ', not rare');
  /* an imbuement's part (src/data/imbue-rules.js names it) is kept for the bench; a body's part
     no imbuement row names is Junk and sells (lane/tp-im-steps), unless Carry over spends it (Briar Burr, a
     Thicket part: hr_carry_parts, lane/playtest-fixes, fast-forward playtest 2026-12-06: Sell all junk sold them). Briar Burr and Rat
     Incisor are carry parts since lane loot-choices (2026-12-12, 1230: the early grounds' uncommon drops pay a carry), and since the
     Hearth Molds and the nine imbuements (v0.3.49) every part has a use: a part that has none is found here, and Junk's own row is the Rat Tail */
  const wards = ['pike_ferrule', 'maze_ticket'], loose = Object.keys(ITM.ITEMS).filter((id) => ITM.ITEMS[id].part === true && !B.carrySpends(id) && !B.plannedUse(id) && !B.isSpentMaterial(id) && !B.KEPT_PARTS.includes(id));
  ok('V6', !loose.includes('buckers_wedge') && B.kindOf('buckers_wedge') === 'material' && B.kindOf('rat_tail') === 'junk', 'Bucker\'s Wedge, which a mold takes, files under ' + B.kindOf('buckers_wedge') + ', and a Rat Tail under ' + B.kindOf('rat_tail'));
  ok('V6', ITM.ITEMS.briar_burr && ITM.ITEMS.briar_burr.part === true && !B.plannedUse('briar_burr') && B.kindOf('briar_burr') === 'material', 'a part Carry over spends files under ' + B.kindOf('briar_burr') + ', not material');
  ok('V6', wards.every((id) => ITM.ITEMS[id] && ITM.ITEMS[id].part === true && B.kindOf(id) === 'material'), 'an imbuement\'s part files under ' + wards.map((id) => B.kindOf(id)).join(',') + ', not material');
  ok('V6', loose.every((id) => ITM.ITEMS[id] && ITM.ITEMS[id].part === true && B.kindOf(id) === 'junk'), 'a part no imbuement names files under ' + loose.map((id) => B.kindOf(id)).join(',') + ', not junk');
  const planned = Object.keys(ITM.ITEMS).filter((id) => B.plannedUse(id));
  ok('V6', planned.length >= 2 && planned.every((id) => B.isSpentMaterial(id)), 'a planned part no job spends (put the plannedUse mutant back): ' + planned.filter((id) => !B.isSpentMaterial(id)).join(','));
  /* the drops kept for recipes not built yet: no bulk sale takes one, and none stays listed once a real row spends it */
  const kept = B.KEPT_PARTS.map((id) => ({ id, qty: 3 }));
  ok('V6', kept.length >= 1 && B.lootToSell(kept.concat([{ id: 'rat_tail', qty: 3 }])).join() === 'rat_tail', 'Sell all junk takes a kept part: ' + B.lootToSell(kept).join());
  const built = B.KEPT_PARTS.filter((id) => !ITM.ITEMS[id] || B.isSpentMaterial(id) || B.plannedUse(id));
  ok('V6', built.length === 0, 'KEPT_PARTS still lists a part with its own use now, or no item at all; take it off: ' + built.join(','));
  ok('V6', B.lootToSell(wards.concat(['rat_tail']).map((id) => ({ id, qty: 3 }))).join() === 'rat_tail', 'Sell all junk takes ' + B.lootToSell(wards.concat(['rat_tail']).map((id) => ({ id, qty: 3 }))).join());
  const drops = new Set(Object.values(MON.MONSTERS).flatMap((m) => ((m && m.drops) || []).map((d) => d && d.id).filter(Boolean)));
  const wrong = [...drops].filter((id) => B.kindOf(id) === 'junk' && (B.isSpentMaterial(id) || B.plannedUse(id)));
  ok('V6', wrong.length === 0, 'Junk that a recipe, the House or a Temper rank spends: ' + wrong.join(','));
  ok('V6', [...drops].some((id) => B.kindOf(id) === 'junk') && [...drops].some((id) => B.kindOf(id) === 'material' && B.isSpentMaterial(id)), 'the drops hold no Junk or no spent Material: the sweep proves nothing');

  /* V7 A RARE IS NEVER JUNK (audit 2026-11-18 A16: "Sell all junk" sold the Alpha Fang the away card had just called the Best find). The Alpha Fang
     files under Rare and Sell All junk never takes it; across every monster drop, nothing Junk is a Rare somewhere (the Best find's own test) */
  ok('V7', B.isRareItem('alpha_fang') && B.kindOf('alpha_fang') === 'rare', 'the Alpha Fang files under ' + B.kindOf('alpha_fang') + ', not rare');
  const sold = B.lootToSell([{ id: 'alpha_fang', qty: 2 }, { id: 'rat_tail', qty: 9 }]);
  ok('V7', sold.join() === 'rat_tail', 'Sell All junk takes ' + sold.join());
  const junkRares = [...drops].filter((id) => B.kindOf(id) === 'junk' && B.isRareItem(id));
  ok('V7', junkRares.length === 0, 'Junk that is a Rare somewhere: ' + junkRares.join(','));
  ok('V7', [...drops].some((id) => B.isRareItem(id) && B.kindOf(id) === 'rare' && !B.isSpentMaterial(id)), 'no drop is a Rare kept for itself: the sweep proves nothing');

  /* V8 DEPOSIT ALL MATERIALS AND THE QUEUE (audit 2026-11-18 A8): the bag's unlocked Material stacks, a kind Storage holds always (it merges), new kinds
     only while Storage has room; a press while another is out merges with one on the same stack; whole stacks of one direction go together */
  const bag8 = [{ id: 'copper_ore', qty: 5 }, { id: 'shrimp', qty: 3 }, { id: 'oak_plank', qty: 2 }, { id: 'rune_blank', qty: 7 }, { id: 'turnip_seed', qty: 4 }, { id: 'bronze_helm', qty: 1 }];
  const plan = (bank, depot, locked) => S.materialsToStore(bag8, bank, depot, locked ? new Set(locked) : null);
  ok('V8', JSON.stringify(plan([], null, null)) === '{"ids":["copper_ore","oak_plank","rune_blank","turnip_seed"],"left":0}', 'every material, no room said: ' + JSON.stringify(plan([], null, null)));
  ok('V8', plan([], null, ['oak_plank']).ids.join() === 'copper_ore,rune_blank,turnip_seed', 'a locked material is named: ' + plan([], null, ['oak_plank']).ids.join());
  const room1 = plan([{ id: 'rune_blank', qty: 1 }], { used: 9, cap: 11, reserved: 1 }, null);
  ok('V8', room1.ids.join() === 'copper_ore,rune_blank' && room1.left === 2, 'one free stack and rune blanks already stored: ' + JSON.stringify(room1));
  let q = S.queuePress([], { id: 'rat_tail', dir: 'deposit', qty: 1 });
  q = S.queuePress(q, { id: 'rat_tail', dir: 'deposit', qty: 1 });
  q = S.queuePress(q, { id: 'oak_plank', dir: 'deposit', qty: 'all' });
  q = S.queuePress(q, { id: 'copper_ore', dir: 'withdraw', qty: 'all' });
  q = S.queuePress(q, { id: 'shrimp', dir: 'deposit', qty: 'all' });
  q = S.queuePress(q, { id: 'oak_plank', dir: 'deposit', qty: 3 });
  ok('V8', JSON.stringify(q) === JSON.stringify([{ id: 'rat_tail', dir: 'deposit', qty: 2 }, { id: 'oak_plank', dir: 'deposit', qty: 'all' }, { id: 'copper_ore', dir: 'withdraw', qty: 'all' }, { id: 'shrimp', dir: 'deposit', qty: 'all' }]),
    'the queue merges to ' + JSON.stringify(q));
  const b1 = S.nextBatch(q), b2 = S.nextBatch(b1.rest);
  ok('V8', b1.take.map((p) => p.id).join() === 'rat_tail' && b2.take.map((p) => p.id).join() === 'oak_plank,shrimp' && S.nextBatch(b2.rest).take.map((p) => p.id).join() === 'copper_ore',
    'the batches go ' + JSON.stringify([b1.take, b2.take, S.nextBatch(b2.rest).take]));

  /* V1 — the chips, and the rows that file into them */
  const cats = new Set(B.BAG_CATS.map(([id]) => id));
  for (const c of ['all', 'food', 'drink', 'ammo', 'gear', 'material', 'junk', 'rare']) ok('V1', cats.has(c), 'no "' + c + '" chip in BAG_CATS');
  ok('V1', !cats.has('loot') && (B.BAG_CATS.find(([id]) => id === 'junk') || [])[1] === 'Junk', 'the bag still has a Loot chip, or Junk is not named Junk');
  const want = { shrimp: 'food', carrot_juice: 'drink', bronze_arrows: 'ammo', bronze_helm: 'gear', rat_tail: 'junk',
    copper_ore: 'material', oak_plank: 'material', rune_blank: 'material', turnip_seed: 'material', emberheart: 'rare', dragon_relic: 'rare' };
  for (const [id, k] of Object.entries(want)) ok('V1', B.kindOf(id) === k, id + ' files under ' + B.kindOf(id) + ', not ' + k);
  /* a non-gear row at an epic rung that nothing drops, makes or spends (no shipped row is one today): Rare by its rung alone */
  ITM.ITEMS.v1_star_shard = { name: 'Star Shard', rarity: 'epic', v: 10 };
  ok('V1', B.kindOf('v1_star_shard') === 'rare', 'an epic keepsake files under ' + B.kindOf('v1_star_shard') + ', not rare');

  const items = [
    { id: 'shrimp', qty: 5 }, { id: 'copper_ore', qty: 40 }, { id: 'bronze_helm', qty: 1 },
    { id: 'emberheart', qty: 1 }, { id: 'oak_plank', qty: 12 }, { id: 'rat_tail', qty: 11 },
  ];
  const v = (o) => B.view(items.map((r) => ({ ...r })), o);

  /* V2 — filter */
  ok('V2', ids(v({ cat: 'material', sort: 'name' })) === 'copper_ore,oak_plank', 'the Materials chip shows ' + ids(v({ cat: 'material', sort: 'name' })));
  ok('V2', ids(v({ cat: 'rare' })) === 'emberheart', 'the Rare chip shows ' + ids(v({ cat: 'rare' })));
  ok('V2', ids(v({ query: 'shr' })) === 'shrimp', 'the search "shr" finds ' + ids(v({ query: 'shr' })));
  ok('V2', ids(v({ cat: 'material', query: 'oak' })) === 'oak_plank', 'Materials + "oak" shows ' + ids(v({ cat: 'material', query: 'oak' })));
  ok('V2', v({ cat: 'food', query: 'oak' }).length === 0, 'Food + "oak" is not empty');
  ok('V2', v({}).length === items.length, 'All with no search hides a stack');

  /* V3 — sorts */
  const count = ids(v({ sort: 'count' }));
  ok('V3', count === 'copper_ore,oak_plank,rat_tail,shrimp,bronze_helm,emberheart', 'Count (most first, then by name) reads ' + count);
  const byName = v({ sort: 'name' }).map((r) => r.id);
  ok('V3', byName[0] === 'bronze_helm' && byName[byName.length - 1] === 'shrimp', 'Name reads ' + byName.join(','));
  const bids = new Map([['shrimp', 100], ['copper_ore', 1], ['bronze_helm', 30]]);
  const val = ids(v({ sort: 'value', bids }));
  ok('V3', val.startsWith('shrimp,copper_ore,bronze_helm'), 'Value (the stack at the server\'s bid, most first; no bid last) reads ' + val);
  const type = v({ sort: 'type' }).map((r) => B.kindOf(r.id));
  ok('V3', type.join() === 'gear,food,junk,material,material,rare', 'Type groups by the chip order: ' + type.join());
  const seen = { shrimp: [5, 3], copper_ore: [40, 1], bronze_helm: [1, 0], emberheart: [1, 0], oak_plank: [12, 2] };
  const newest = ids(v({ sort: 'newest', seen }));
  ok('V3', newest.startsWith('rat_tail,shrimp,oak_plank,copper_ore'), 'Newest (unmarked first, then the latest mark) reads ' + newest);

  /* V4 — the "recently added" marks */
  const MAX = 10;
  const a = S.markStored(null, [{ id: 'shrimp', qty: 5 }, { id: 'copper_ore', qty: 40 }], MAX);
  ok('V4', a && a.shrimp[1] === 0 && a.copper_ore[1] === 0, 'the first look does not mark everything as new: ' + JSON.stringify(a));
  ok('V4', S.markStored(a, [{ id: 'shrimp', qty: 5 }, { id: 'copper_ore', qty: 40 }], MAX) === null, 'an unchanged storage writes the marks again');
  const b = S.markStored(a, [{ id: 'shrimp', qty: 5 }, { id: 'copper_ore', qty: 40 }, { id: 'oak_plank', qty: 3 }], MAX);
  ok('V4', b && b.oak_plank[1] === 1 && b.shrimp[1] === 0, 'a stack put in is not the newest: ' + JSON.stringify(b));
  const c = S.markStored(b, [{ id: 'shrimp', qty: 9 }, { id: 'copper_ore', qty: 20 }, { id: 'oak_plank', qty: 3 }], MAX);
  ok('V4', c && c.shrimp[1] === 2 && c.copper_ore[1] === 0 && c.copper_ore[0] === 20, 'a grown stack is not the newest, or a shrunk one moved: ' + JSON.stringify(c));
  const d = S.markStored(c, [{ id: 'shrimp', qty: 9 }, { id: 'oak_plank', qty: 3 }], MAX);
  ok('V4', d && !('copper_ore' in d), 'a stack taken out keeps its mark: ' + JSON.stringify(d));
  const e = S.markStored(d, [{ id: 'shrimp', qty: 9 }, { id: 'oak_plank', qty: 3 }, { id: 'copper_ore', qty: 1 }], MAX);
  ok('V4', e && e.copper_ore[1] === 3, 'a stack stored again after it was taken out is not the newest: ' + JSON.stringify(e));
  const many = Array.from({ length: MAX + 1 }, (_, i) => ({ id: 'x' + i, qty: 1 }));
  ok('V4', S.markStored(null, many, MAX) === null, 'a storage over the cap writes marks it would lose (a write on every paint)');

  /* V5 — the remembered view and the residue bounds */
  const p0 = S.storePrefsOf({ storeView: { cat: 'nonsense', sort: 'nope' } });
  ok('V5', p0.cat === 'all' && p0.sort === 'type', 'junk prefs do not fall back to All / Type: ' + JSON.stringify(p0));
  const p1 = S.storePrefsOf({ storeView: { cat: 'rare', sort: 'count' } });
  ok('V5', p1.cat === 'rare' && p1.sort === 'count', 'a remembered chip and sort are lost: ' + JSON.stringify(p1));
  ok('V5', R.RESIDUE_FIELDS.includes('storeView') && R.RESIDUE_FIELDS.includes('storeSeen'), 'storeView / storeSeen are not on the residue allowlist');
  const sv = R.sanitizeResidueField('storeView', { cat: 'rare', sort: 'count', advanced: true, evil: 'x'.repeat(99), extra: 1 });
  ok('V5', JSON.stringify(sv) === '{"cat":"rare","sort":"count"}', 'storeView keeps more than the chip and sort: ' + JSON.stringify(sv));
  const press = [{ press: 'all' }, { press: 'one' }, { press: 'nope' }, {}].map((v) => S.storePrefsOf({ storeView: R.sanitizeResidueField('storeView', v) }).press).join();
  ok('V5', press === 'all,one,one,one', 'what a press moves is not remembered, or junk is: ' + press);
  const full = H.STORAGE_CHESTS.reduce((n, ch) => n + ch.stacks, H.DEPOT_BASE_STACKS);
  ok('V5', R.STORE_SEEN_MAX === full, 'STORE_SEEN_MAX ' + R.STORE_SEEN_MAX + ' is not the fullest depot the data allows (' + full + ')');
  const forged = Object.fromEntries(Array.from({ length: full + 50 }, (_, i) => ['it' + i, [1, i]]));
  forged['BAD ID'] = [1, 1]; forged.neg = [-1, 2];
  const ss = R.sanitizeResidueField('storeSeen', forged);
  ok('V5', Object.keys(ss).length === full && !('BAD ID' in ss) && !('neg' in ss) && ss['it' + (full + 49)], 'a forged storeSeen is not bounded to the newest ' + full + ' good marks (' + Object.keys(ss).length + ')');
  return fails;
}

const MUTANTS = [
  { test: 'V6', file: BAG, from: '  for (const j of jobRecipes()) for (const id of Object.keys(j.inputs)) INPUTS.add(id);\n', to: '' },
  /* (lane/sig-flame) the fuel rows' inputs left with the fuel runs; the company flame's Remains file as inputs now */
  { test: 'V6', file: BAG, from: '  for (const id of REMAINS) INPUTS.add(id);\n', to: '' },
  { test: 'V1', file: BAG, from: "if (it.raw || it.tag === 'crafting-mat' || it.seed || inputSet().has(id)) return 'material';", to: "if (it.raw || it.tag === 'crafting-mat') return 'material';" },
  { test: 'V1', file: BAG, from: "  if (RARE_RUNGS.has(it.rarity)) return 'rare';\n", to: '' },
  { test: 'V6', file: BAG, from: "  if (it.type === 'trophy' || it.type === 'cache' || RARE_TAGS.has(it.tag)) return 'rare';   // a cache (1438) is opened or sold by its own plan\n", to: '' },
  { test: 'V6', file: BAG, from: "return isSpentMaterial(id) || plannedUse(id) || KEPT_PARTS.includes(id) ? 'material' : isRareItem(id) ? 'rare' : 'junk';", to: "return isRareItem(id) ? 'rare' : 'junk';" },
  { test: 'V6', file: BAG, from: "return isSpentMaterial(id) || plannedUse(id) || KEPT_PARTS.includes(id) ? 'material' : isRareItem(id) ? 'rare' : 'junk';", to: "return 'material';" },
  /* `|| plannedUse` dropped from the drop line is not planted: every imbuement row's part is its own Artificing job's input (src/core/trades.js
     jobRecipes, `face = j.part`), so that mutant is equivalent; V6 pins the equivalence instead (every planned part is a spent input) */
  { test: 'V7', file: BAG, from: "return isSpentMaterial(id) || plannedUse(id) || KEPT_PARTS.includes(id) ? 'material' : isRareItem(id) ? 'rare' : 'junk';", to: "return isSpentMaterial(id) || plannedUse(id) || KEPT_PARTS.includes(id) ? 'material' : 'junk';" },
  { test: 'V8', file: STORE, from: "if (kindOf(r.id) !== 'material' || (locked && locked.has(r.id))) continue;", to: "if (kindOf(r.id) !== 'material') continue;" },
  { test: 'V8', file: STORE, from: '    else if (room > 0) { ids.push(r.id); room--; } else left++;', to: '    else ids.push(r.id);' },
  { test: 'V8', file: STORE, from: '    if (held.has(r.id)) ids.push(r.id);\n', to: '' },
  { test: 'V8', file: STORE, from: "  q[same] = { ...had, qty: had.qty === 'all' || press.qty === 'all' ? 'all' : had.qty + press.qty };", to: '  q[same] = { ...had };' },
  { test: 'V8', file: STORE, from: "  const take = head.qty === 'all' ? q.filter((p) => p.qty === 'all' && p.dir === head.dir) : [head];", to: '  const take = [head];' },
  { test: 'V8', file: STORE, from: "  const take = head.qty === 'all' ? q.filter((p) => p.qty === 'all' && p.dir === head.dir) : [head];", to: "  const take = head.qty === 'all' ? q.filter((p) => p.qty === 'all') : [head];" },
  { test: 'V6', file: BAG, from: "export const isSpentMaterial = (id) => inputSet().has(id) || homeSpends().has(id) || TEMPER_SPENDS.has(id) || carryParts().has(id) || benchSpends(id);", to: "export const isSpentMaterial = (id) => homeSpends().has(id) || TEMPER_SPENDS.has(id) || carryParts().has(id) || benchSpends(id);" },
  { test: 'V2', file: BAG, from: "(cat === 'all' || kindOf(r.id) === cat)", to: 'true' },
  { test: 'V3', file: BAG, from: '    count: (a, b) => b.qty - a.qty || byName(a, b),\n', to: '' },
  { test: 'V4', file: STORE, from: 'out[id] = [qty, !prev ? 0 : s && qty <= s[0] ? s[1] : next++];', to: 'out[id] = [qty, !prev ? 0 : s ? s[1] : next++];' },
  { test: 'V4', file: STORE, from: 'out[id] = [qty, !prev ? 0 : s && qty <= s[0] ? s[1] : next++];', to: 'out[id] = [qty, s && qty <= s[0] ? s[1] : next++];' },
  { test: 'V4', file: STORE, from: '  if (list.length > max) return null;\n', to: '' },
  { test: 'V4', file: STORE, from: "keys.every((id) => out[id] && out[id][0] === prev[id][0] && out[id][1] === prev[id][1])) return null;", to: 'false) return null;' },
  { test: 'V5', file: STORE, from: "sort: v && SORT_IDS.has(v.sort) ? v.sort : 'type'", to: "sort: v && v.sort ? v.sort : 'type'" },
  { test: 'V5', file: RES, from: '  storeView: sanitizeStoreView,', to: '  storeView: sanitizeBagView,' },
  { test: 'V5', file: RES, from: 'export const STORE_SEEN_MAX = STORAGE_CHESTS.reduce((n, c) => n + c.stacks, DEPOT_BASE_STACKS);', to: 'export const STORE_SEEN_MAX = 512;' },
];

async function selftest() {
  const tmp = mkdtempSync(join(tmpdir(), 'storage-view-'));
  let caught = 0;
  try {
    for (const m of MUTANTS) {
      const base = join(tmp, String(caught) + '-' + m.test);
      const skip = new Set(['styles', 'vendor'].map((n) => join(ROOT, 'src', n)));
      mkdirSync(join(base, 'src'), { recursive: true });
      cpSync(join(ROOT, 'src'), join(base, 'src'), { recursive: true, filter: (s) => !skip.has(s) });
      const p = join(base, m.file);
      const src = readFileSync(p, 'utf8');
      if (!src.includes(m.from)) throw new Error('selftest: anchor for ' + m.test + ' not found in ' + m.file);
      writeFileSync(p, src.replace(m.from, m.to));
      const fails = await runTests(await load(base));
      if (!fails.some((f) => f.startsWith(m.test + ' '))) { console.error('  MISSED: ' + m.test + ' stayed green with its defect planted (' + m.file + ')'); process.exit(1); }
      caught++;
      console.log('  caught  ' + m.test + '  (' + m.file + ')');
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log('storage-view selftest: ' + caught + '/' + MUTANTS.length + ' planted defects caught');
}

if (process.argv.includes('--selftest')) {
  const clean = await runTests(await load(ROOT));
  if (clean.length) { console.error('storage-view selftest: the CLEAN arm is red\n  ' + clean.join('\n  ')); process.exit(1); }
  await selftest();
} else {
  const fails = await runTests(await load(ROOT));
  if (fails.length) { console.error('storage-view: ' + fails.length + ' failing\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log('storage-view: the chips, the search, the five sorts and the "recently added" marks hold');
}
