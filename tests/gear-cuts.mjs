#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gear-cuts.mjs — A PLAIN PIECE DROPS IN A CUT, THE CUT IS A CHOICE, AND THE END CARD SAYS WHOSE (thread "Add real sell-or-use loot
// choices", 2026-12-13; docs/design/redesign/30-gear-cuts.md, src/data/gear-cuts.js, src/core/drops.js, src/core/upgrade-pick.js judgePiece,
// src/shell/loot-for.js, src/shell/back-in-town.js, src/shell/company-chores.js). The stats of a cut are tests/gear-stats.mjs GSF-12's.
//
//   GC-1  THE SHARES: where the landing die fell inside a row's chance picks the cut (cutOfDrop): the standard piece 1000 less every cut's
//         dropPm, each cut its own dropPm; a row with no cut (a junk drop, the practice kit, a Rare base) lands itself
//   GC-2  NO DRAW ADDED: a seeded table rolled with cuts draws exactly the numbers it drew before (the same rows land on the same kills, and
//         the stream after a roll is the same), each landed piece is its row's base or one of its cuts
//   GC-3  ONE PRICE: the vendor pays for a cut what it pays for its base (hr-accrue catalogue.js vendorPriceOf), for every cut
//   GC-4  THE READ (judgePiece, a Level 15 plate and sword hero): a same-tier cut is a SIDEGRADE naming the numbers it trades (Reinforced up
//         Defense down accuracy, Fitted the other way; True up accuracy down damage, Heavy the other way), a tier the hero does not meet yet
//         is LATER, the piece worn and a lower tier have no use
//   GC-5  THE CARD: Sell spare gear is its own Back in town row (the loot-for.js sale), never naming a stack the Sell row already sells; the
//         company folds it into ONE row with each hero's count; a find's words say whose it is: "Upgrade for X", "Sidegrade for X · +n ...",
//         "X grows into it"
//   GC-6  TOP LOOT NEVER HEADS WITH JUNK (blind playthrough 2026-12-13, C1-F17, C2-F22; loot-for.js topLoot): a find a hero can use first,
//         with whose it is, then the card's order, Junk last; and the bag files a sell-only Rare drop under Valuables, never "Rare", the
//         word a Trait piece stands as
//
//   GC-7  THE CHOICES HAVE PRESSES (live playthrough 2026-12-15 #1 and #2): the bag's sidegrades are a Compare row (counted from the hero's own
//         read, loot-for.js sidegradesIn; its press opens the bag, Done once pressed, never the gold press) and Sell spare gear never takes
//         one; a tie of pieces that each beat the worn one says to choose ("Choose your weapon: Heavy Steel Sword or Verdite Blade", never
//         "No clear upgrade") and its Choose row is one press a piece, the hero's own in the company's row; Hunt prep's weapon line
//         names a better weapon in the bag and the hero is short "better weapon in bag" (readiness.js)
//
//   node tests/gear-cuts.mjs           the cases, then every planted mutant (each must turn its case red)
//
// ci-step: economy-selftests | Gear cuts - drop shares, no draw added, one price, the sidegrade read, the end card's spare row
// ci-run: node tests/gear-cuts.mjs
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { GEAR_CUTS } from '../src/data/gear-profiles.js';
import { CUT_IDS, CUT_OF, cutOfDrop, baseOfCut } from '../src/data/gear-cuts.js';
import { ITEMS } from '../src/data/items.js';
import { rollDropTable } from '../src/core/drops.js';
import { rngFrom, mulberry32 } from '../src/core/rng.js';
import { judgePiece } from '../src/core/upgrade-pick.js';
import { vendorPriceOf } from '../supabase/functions/hr-accrue/catalogue.js';
import { townSteps } from '../src/shell/back-in-town.js';
import { companyTown } from '../src/shell/company-chores.js';
import { lootForWords, topLoot, sidegradesIn, spareOf } from '../src/shell/loot-for.js';
import { upgradePlan, upgradeWords, choicePress } from '../src/shell/upgrade-plan.js';
import { BAG_CATS } from '../src/shell/bag-model.js';
import { readinessOf } from '../src/shell/readiness.js';
import { charXpForLevel } from '../src/core/xp.js';
import { withServerLevel } from './_server-level.mjs';

const HERO = { bag: [], equipment: { weapon: 'iron_sword', helmet: 'iron_helm' }, skills: { defense: { level: 15, xp: 0 }, melee: { level: 15, xp: 0 } }, level: 15, pieces: [], chosen: 'heavy', prefer: 'heavy' };

/* A counting rng over a seeded stream: how many numbers a roll drew */
function counted(seed) {
  const src = mulberry32(seed);
  const r = rngFrom(() => { r.drawn++; return src(); });
  r.drawn = 0;
  return r;
}

export function check(o) {
  const out = [];
  /* GC-1 */
  const base = 'iron_helm';
  if (!CUT_IDS[base]) out.push('GC-1 iron_helm has no cuts');
  else {
    const n = 100000, seen = {};
    for (let i = 0; i < n; i++) { const id = o.cutOfDrop(base, (i + 0.5) / n); seen[id] = (seen[id] || 0) + 1; }
    const cutsPm = Object.keys(CUT_IDS[base]).reduce((s, c) => s + GEAR_CUTS[c].dropPm, 0);
    const want = { [base]: 1000 - cutsPm, ...Object.fromEntries(Object.entries(CUT_IDS[base]).map(([c, id]) => [id, GEAR_CUTS[c].dropPm])) };
    for (const [id, pm] of Object.entries(want)) if (Math.abs(((seen[id] || 0) * 1000) / n - pm) > 1) out.push('GC-1 ' + id + ' lands ' + (((seen[id] || 0) * 1000) / n) + ' pm, its share ' + pm);
    for (const id of Object.keys(seen)) if (!(id in want)) out.push('GC-1 ' + base + ' landed as ' + id);
  }
  for (const id of ['rat_tail', 'practice_sword']) if (o.cutOfDrop(id, 0.9) !== id) out.push('GC-1 ' + id + ' (no cut) landed as ' + o.cutOfDrop(id, 0.9));
  /* GC-2: the same table, seeded, with cuts and as a plain chance roll */
  const table = [{ id: 'iron_helm', ch: 0.3 }, { id: 'rat_tail', ch: 0.5 }, { id: 'iron_sword', ch: 0.2 }, { id: 'goblin_ear', ch: 1 }, { id: 'iron_helm', ch: 0 }];
  for (let seed = 1; seed <= 40; seed++) {
    const a = counted(seed), b = counted(seed);
    const got = [], want = [];
    for (let k = 0; k < 50; k++) {
      got.push(Object.keys(o.roll(table, null, a).dropped).map(o.baseOf).sort().join());
      want.push(table.filter((d) => b.chance(d.ch)).map((d) => d.id).sort().join());
    }
    if (got.join('|') !== want.join('|') || a.drawn !== b.drawn) { out.push('GC-2 seed ' + seed + ' lands other rows or draws ' + a.drawn + ' numbers, the plain roll ' + b.drawn); break; }
  }
  const many = counted(7), landed = new Set();
  for (let k = 0; k < 3000; k++) for (const id of Object.keys(o.roll([{ id: 'iron_sword', ch: 0.5 }], null, many).dropped)) landed.add(id);
  for (const id of ['iron_sword', ...Object.values(CUT_IDS.iron_sword || {})]) if (!landed.has(id)) out.push('GC-2 iron_sword never landed as ' + id + ' in 3,000 kills');
  /* GC-3 */
  let priced = 0;
  for (const [id, c] of Object.entries(CUT_OF)) {
    if (!ITEMS[id]) continue;
    const a = o.price(ITEMS, id), b = o.price(ITEMS, c.base);
    if (a !== b) { out.push('GC-3 ' + id + ' sells for ' + a + ', its base ' + c.base + ' for ' + b); if (++priced > 5) break; }
  }
  /* GC-4 */
  const read = (id) => { const j = o.judge(HERO, id); return j ? [j.verdict, (j.up || []).join(), (j.down || []).join()].join(' ') : 'none'; };
  const reads = { iron_helm_reinforced: 'sidegrade def acc', iron_helm_fitted: 'sidegrade acc def', iron_sword_true: 'sidegrade acc dmg', iron_sword_heavy: 'sidegrade dmg acc',
    steel_helm: 'later  ', iron_helm: 'none', bronze_helm: 'none', bronze_helm_reinforced: 'none' };
  for (const [id, want] of Object.entries(reads)) if (read(id) !== want) out.push('GC-4 ' + id + ' reads "' + read(id) + '", wants "' + want + '"');
  /* GC-5 */
  const bag = [{ id: 'rat_tail', qty: 9 }, { id: 'bronze_helm', qty: 2 }, { id: 'bronze_boots', qty: 1 }];
  const bids = new Map([['rat_tail', 6], ['bronze_helm', 10], ['bronze_boots', 8]]);
  const rules = { locked: new Set(), loot: { bronze_boots: 'sell' } };
  const spare = { lines: [{ item: 'bronze_helm', qty: 2 }, { item: 'bronze_boots', qty: 1 }] };
  const steps = o.town({ plan: null, bag, rules, bids, blessings: null, purse: 0, did: new Map(), spare });
  const sp = steps.steps.find((s) => s.id === 'spare'), sell = steps.steps.find((s) => s.id === 'sell');
  if (!sp) out.push('GC-5 no Sell spare gear row');
  else {
    if (JSON.stringify(sp.lines) !== JSON.stringify([{ item: 'bronze_helm', qty: 2 }])) out.push('GC-5 the spare row sells ' + JSON.stringify(sp.lines) + ', not the outgrown helm alone (the boots are the Sell row\'s)');
    if (sp.title !== 'Sell 1 spare piece for 20 gp') out.push('GC-5 the spare row reads "' + sp.title + '"');
  }
  if (!sell || !sell.lines.some((l) => l.item === 'bronze_boots')) out.push('GC-5 the Sell row lost the stack its plan marks');
  const two = o.company([{ slot: 0, name: 'Hollis', town: steps }, { slot: 1, name: 'Mirela', town: steps }]);
  const fold = two.steps.find((s) => s.id === 'spare');
  if (!fold || fold.count !== 2 || !Array.isArray(fold.per) || fold.per.length !== 2 || fold.title !== 'Sell 2 spare pieces for 40 gp') out.push('GC-5 the company does not fold Sell spare gear into one row: ' + JSON.stringify(fold && [fold.count, fold.title]));
  /* THE TIES ARE ON THE CARD (blind replay 2026-12-15: "Equip 1 better piece" beside an empty helmet slot and five pieces in the bag): a slot Equip
     upgrades leaves to the player is a Choose row naming the pieces, opening the bag, never the gold press; the company folds it by hero */
  const tie = { ops: {}, picks: [], choices: [{ slot: 'helmet', ids: ['bronze_helm', 'bronze_helm_reinforced'] }, { slot: 'boots', ids: ['bronze_boots', 'leather_boots'] }] };
  const tied = o.town({ plan: tie, bag, rules, bids, blessings: null, purse: 0, did: new Map(), spare });
  const ch = tied.steps.find((s) => s.id === 'choose');
  if (!ch || ch.count !== 2 || ch.title !== 'Choose 2 pieces' || !/^Helmet: Bronze Helm or Reinforced Bronze Helm · /.test(ch.words) || (ch.place || {}).kind !== 'bag' || tied.primary === 'choose') {
    out.push('GC-5 the tied slots read ' + JSON.stringify(ch && [ch.count, ch.title, ch.words, ch.place, tied.primary]));
  }
  if (steps.steps.some((s) => s.id === 'choose')) out.push('GC-5 (CONTROL) a plan with no tie has a Choose row');
  const crew = o.company([{ slot: 0, name: 'Hollis', town: steps }, { slot: 1, name: 'Mirela', town: tied }]).steps.find((s) => s.id === 'choose');
  if (!crew || crew.count !== 2 || !/^Mirela: /.test(crew.words)) out.push('GC-5 another hero\'s tied slots are not on the company card: ' + JSON.stringify(crew && [crew.count, crew.words]));
  const words = [o.words({ verdict: 'upgrade', name: 'Mirela' }), o.words({ verdict: 'later', name: 'Hollis' }),
    o.words(Object.assign({ name: 'Wren' }, o.judge(HERO, 'iron_helm_reinforced')))];
  const wantWords = ['Upgrade for Mirela', 'Hollis grows into it', 'Sidegrade for Wren · +1 Absorb armor, -1 Melee accuracy'];
  if (words.join('|') !== wantWords.join('|')) out.push('GC-5 the find words read ' + JSON.stringify(words) + ', want ' + JSON.stringify(wantWords));
  /* GC-6: Orla, Level 20, wears a Bronze Platebody; the card's loot comes in with a Junk drop at its head */
  const sec = { name: 'Orla', equipment: { body: 'bronze_platebody', weapon: 'bronze_sword' }, level: { xp: 1, level: 20, into: 0, need: 100 }, skills: {} };
  const orla = { slot: 0, status: 'ready', read: (k) => sec[k], record: { residue: {} } };
  const top = o.top([orla], [['rooks_moss_charm', 3], ['bronze_platebody', 2], ['crown_shard', 1], ['iron_platebody', 1]]);
  const order = top.map((x) => x.it + (x.use ? ' (' + x.use + ')' : ''));
  const wantOrder = ['iron_platebody (Upgrade for Orla)', 'bronze_platebody', 'crown_shard', 'rooks_moss_charm'];
  if (order.join('|') !== wantOrder.join('|')) out.push('GC-6 Top loot reads ' + JSON.stringify(order) + ', want ' + JSON.stringify(wantOrder));
  const older = o.top([], [['rooks_moss_charm', 3], ['crown_shard', 1]]).map((x) => x.it);
  if (older.join() !== 'crown_shard,rooks_moss_charm') out.push('GC-6 an older card (no hero read) heads with ' + JSON.stringify(older));
  const chip = (o.cats.find(([id]) => id === 'rare') || [])[1];
  if (chip !== 'Valuables') out.push('GC-6 the bag files sell-only drops under ' + JSON.stringify(chip) + ', the word a Trait piece stands as');
  /* GC-7: Hollis, Level 15, in an Iron Helm and an Iron Sword, home with two cuts of his own tier, an outgrown Bronze Helm and a Steel Helm */
  const hs = { name: 'Hollis', equipment: HERO.equipment, level: { xp: 1, level: 15, into: 0, need: 100 }, skills: HERO.skills, tally: { weight: 'heavy' } };
  const hollis = { slot: 0, status: 'ready', read: (k) => hs[k], record: { residue: {} } };
  const hbag = [{ id: 'iron_helm_reinforced', qty: 1 }, { id: 'iron_sword_heavy', qty: 1 }, { id: 'bronze_helm', qty: 2 }, { id: 'steel_helm', qty: 1 }];
  const sides = o.sides(hollis, hbag);
  if (sides.join() !== 'iron_helm_reinforced,iron_sword_heavy') out.push('GC-7 the bag\'s sidegrades read ' + JSON.stringify(sides));
  const sold = o.spare(hollis, hbag, { locked: new Set(), loot: {} }, { bids: new Map(hbag.map((r) => [r.id, 10])) }).lines.map((l) => l.item);
  if (sold.join() !== 'bronze_helm') out.push('GC-7 Sell spare gear sells ' + JSON.stringify(sold) + ', a sidegrade with it or not the outgrown helm');
  const cmp = o.town({ plan: null, bag, rules, bids, blessings: null, purse: 0, did: new Map(), spare, sides });
  const row = cmp.steps.find((s) => s.id === 'compare');
  if (!row || row.done || row.count !== 2 || row.title !== 'Compare 2 sidegrades' || row.words !== 'Reinforced Iron Helm and Heavy Iron Sword' || (row.place || {}).kind !== 'bag' || cmp.primary === 'compare') {
    out.push('GC-7 the sidegrades read ' + JSON.stringify(row && [row.count, row.title, row.words, row.place, row.done, cmp.primary]));
  }
  const seenRow = o.town({ plan: null, bag, rules, bids, blessings: null, purse: 0, did: new Map([['compare', 'Compare 2 sidegrades']]), spare, sides }).steps.find((s) => s.id === 'compare');
  if (!seenRow || !seenRow.done || seenRow.title !== 'Compare 2 sidegrades') out.push('GC-7 a pressed Compare row is not done: ' + JSON.stringify(seenRow && [seenRow.done, seenRow.title]));
  const crewCmp = o.company([{ slot: 0, name: 'Hollis', town: steps }, { slot: 1, name: 'Mirela', town: cmp }]).steps.find((s) => s.id === 'compare');
  if (!crewCmp || crewCmp.count !== 2 || !/^Mirela: /.test(crewCmp.words)) out.push('GC-7 another hero\'s sidegrades are not on the company card: ' + JSON.stringify(crewCmp && [crewCmp.count, crewCmp.words]));
  /* Ana, Level 40, on the Practice Sword with a Heavy Steel Sword and a Verdite Blade in the bag: each beats the worn one, neither the other */
  const ana = o.plan({ equipment: { weapon: 'practice_sword', shield: 'practice_shield' }, bag: [{ id: 'steel_sword_heavy', qty: 1 }, { id: 'verdite_blade', qty: 1 }],
    skills: { melee: { xp: 1e9, level: 99 }, defense: { xp: 1e9, level: 99 } }, level: 40 });
  const anaWords = upgradeWords(ana), anaPick = o.press(ana);
  if (anaWords !== 'Choose your weapon: Heavy Steel Sword or Verdite Blade' || JSON.stringify(anaPick) !== '{"slot":"weapon","ids":["steel_sword_heavy","verdite_blade"]}') {
    out.push('GC-7 a hero on the Practice Sword over two better swords reads ' + JSON.stringify([anaWords, anaPick]));
  }
  const chose = o.town({ plan: ana, bag: [], rules, bids, blessings: null, purse: 0, did: new Map(), spare });
  const pickRow = chose.steps.find((s) => s.id === 'choose');
  if (!pickRow || JSON.stringify(pickRow.opts) !== '[{"equip":"weapon","id":"steel_sword_heavy"},{"equip":"weapon","id":"verdite_blade"}]' || chose.primary === 'choose') {
    out.push('GC-7 the tie\'s row offers ' + JSON.stringify(pickRow && [pickRow.opts, chose.primary]));
  }
  if (((tied.steps.find((s) => s.id === 'choose') || {}).opts || []).length) out.push('GC-7 (CONTROL) a tie the bag does not hold offers presses');
  const crewPick = o.company([{ slot: 0, name: 'Hollis', town: steps }, { slot: 2, name: 'Ana', town: chose }]).steps.find((s) => s.id === 'choose');
  if (!crewPick || JSON.stringify((crewPick.opts || []).map((x) => x.hero + ':' + x.id)) !== '["2:steel_sword_heavy","2:verdite_blade"]') {
    out.push('GC-7 the company\'s Choose row presses ' + JSON.stringify(crewPick && crewPick.opts) + ', not Ana\'s own');
  }
  const settled = o.town({ plan: { ops: {}, picks: [], choices: [] }, bag: [], rules, bids, blessings: null, purse: 0, did: new Map([['choose', 'Choose 1 piece']]), spare })
    .steps.find((s) => s.id === 'choose');
  if (!settled || !settled.done) out.push('GC-7 a tie settled on the card leaves no Done row');
  /* Hunt prep: Ana as the server projects her, the two swords in the bag, then one, then none (the CONTROL reads ready) */
  const anaCs = (inventory) => { const e = withServerLevel({ state: { level_xp: charXpForLevel(40), gold: 500 }, inventory, equipment: { weapon: 'practice_sword', shield: 'practice_shield' },
    skills: { melee: { xp: 1e9, level: 99 }, defense: { xp: 1e9, level: 99 } } }); return { slot: 2, read: (k) => e[k] }; };
  const prep = [{ steel_sword_heavy: 1, verdite_blade: 1 }, { steel_sword_heavy: 1 }, {}].map((inv) => { const r = o.ready(anaCs(inv)); return [r.checks.find((c) => c.id === 'weapon').text, r.short.join()]; });
  if (JSON.stringify(prep) !== JSON.stringify([['Weapon: Practice Sword · Better in bag: Heavy Steel Sword or Verdite Blade', 'better weapon in bag'],
    ['Weapon: Practice Sword · Better in bag: Heavy Steel Sword', 'better weapon in bag'], ['Weapon: Practice Sword', '']])) out.push('GC-7 Hunt prep reads a hero on the Practice Sword over better swords ' + JSON.stringify(prep));
  return out;
}

const live = () => ({ cutOfDrop, baseOf: baseOfCut, roll: rollDropTable, price: vendorPriceOf, judge: judgePiece, town: townSteps, company: companyTown, words: lootForWords,
  top: topLoot, cats: BAG_CATS, sides: sidegradesIn, spare: spareOf, plan: upgradePlan, press: choicePress, ready: readinessOf });

const MUTANTS = [
  ['GC-1', 'every drop the standard piece', (o) => { o.cutOfDrop = (id) => id; }],
  ['GC-1', 'the die bent toward the standard piece', (o) => { o.cutOfDrop = (id, u) => cutOfDrop(id, u * u); }],
  ['GC-2', 'a second draw for the cut', (o) => { o.roll = (t, m, rng) => { const r = rollDropTable(t, m, rng); if (Object.keys(r.dropped).length) rng.next(); return r; }; }],
  ['GC-2', 'the cut picked off the kill, never landing one', (o) => { o.roll = (t, m, rng) => { const r = rollDropTable(t, m, rng); const d = {}; for (const [k, v] of Object.entries(r.dropped)) d[baseOfCut(k)] = (d[baseOfCut(k)] || 0) + v; return { ...r, dropped: d }; }; }],
  ['GC-3', 'a cut priced on its own row', (o) => { o.price = (items, id) => (CUT_OF[id] ? vendorPriceOf(items, id) + 1 : vendorPriceOf(items, id)); }],
  ['GC-4', 'a cut read as no use (sidegrades unread)', (o) => { o.judge = (i, id) => { const j = judgePiece(i, id); return j && j.verdict === 'sidegrade' ? null : j; }; }],
  ['GC-4', 'the trade read backwards', (o) => { o.judge = (i, id) => { const j = judgePiece(i, id); return j && j.verdict === 'sidegrade' ? { ...j, up: j.down, down: j.up } : j; }; }],
  ['GC-5', 'no spare row', (o) => { o.town = (x) => townSteps({ ...x, spare: null }); }],
  ['GC-5', 'the spare row names the Sell row\'s stack too', (o) => { o.town = (x) => { const r = townSteps({ ...x, spare: null }); return { ...r, steps: [...r.steps, { id: 'spare', count: x.spare.lines.length, lines: x.spare.lines, title: 'Sell 2 spare pieces for 28 gp', done: false }] }; }; }],
  ['GC-5', 'the company leaves the spare row to the viewed hero', (o) => { o.company = (list) => companyTown(list.map((h, i) => (i ? { ...h, town: { ...h.town, steps: h.town.steps.filter((s) => s.id !== 'spare') } } : h))); }],
  ['GC-5', 'the tied slots stay off the card', (o) => { o.town = (x) => { const r = townSteps(x); return { ...r, steps: r.steps.filter((s) => s.id !== 'choose') }; }; }],
  ['GC-5', 'a find\'s words name no hero', (o) => { o.words = (f) => lootForWords(f).replace(/ for \w+/, ''); }],
  ['GC-6', 'Top loot keeps the card\'s order, Junk at its head', (o) => { o.top = (h, loot) => loot.map(([it, n]) => ({ it, n, use: '' })); }],
  ['GC-6', 'the bag\'s Rare chip holds sell-only drops', (o) => { o.cats = BAG_CATS.map(([id, l]) => [id, id === 'rare' ? 'Rare' : l]); }],
  ['GC-7', 'the sidegrades have no row', (o) => { o.town = (x) => townSteps({ ...x, sides: [] }); }],
  ['GC-7', 'a pressed Compare row stays open', (o) => { o.town = (x) => townSteps({ ...x, did: new Map([...(x.did || new Map())].filter(([k]) => k !== 'compare')) }); }],
  ['GC-7', 'the sidegrades sold as spare gear', (o) => { o.spare = (cs, bag, rules, shop) => ({ lines: [...spareOf(cs, bag, rules, shop).lines, ...sidegradesIn(cs, bag).map((item) => ({ item, qty: 1 }))] }); }],
  ['GC-7', 'the tie read as a trade with no presses', (o) => { o.plan = (x) => { const p = upgradePlan(x); return { ...p, choices: p.choices.map((c) => ({ ...c, held: false })) }; }; }],
  ['GC-7', 'Hunt prep reads ready on the Practice Sword over better swords', (o) => { o.ready = (cs) => { const r = readinessOf(cs); return { ...r, short: r.short.filter((w) => !/better/.test(w)), checks: r.checks.map((c) => (c.id === 'weapon' ? { ...c, text: c.text.replace(/ · .*/, '') } : c)) }; }; }],
  ['GC-7', 'the company presses the viewed hero\'s tie for another', (o) => { o.company = (list) => { const r = companyTown(list); return { ...r, steps: r.steps.map((s) => (s.id === 'choose' && s.opts ? { ...s, opts: s.opts.map((x) => ({ ...x, hero: list[0].slot })) } : s)) }; }; }],
];

if (isMain(import.meta.url)) {
  const red = check(live());
  if (red.length) { console.error('gear-cuts: RED\n  ' + red.slice(0, 30).join('\n  ')); process.exit(1); }
  let bad = 0;
  for (const [rule, name, plant] of MUTANTS) {
    const o = live();
    plant(o);
    const hit = check(o).some((l) => l.startsWith(rule + ' '));
    if (!hit) { console.error('MISSED  ' + rule + ' ' + name); bad++; }
  }
  if (bad) { console.error('gear-cuts: ' + bad + ' planted mutant(s) survived'); process.exit(1); }
  console.log('gear-cuts: drop shares, no draw added, one price, the sidegrade read, the end card\'s spare row and its choices, Hunt prep\'s better weapon green; ' + MUTANTS.length + ' of ' + MUTANTS.length + ' mutants caught');
}
