#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gear-cuts.mjs — A PLAIN PIECE DROPS AS ITSELF, AN OWNED CUT IS STILL A CHOICE, AND THE END CARD SAYS WHOSE (thread "Add real sell-or-use loot
// choices", 2026-12-13; docs/design/redesign/30-gear-cuts.md, src/data/gear-cuts.js, src/core/drops.js, src/core/upgrade-pick.js judgePiece,
// src/shell/loot-for.js, src/shell/back-in-town.js, src/shell/company-chores.js). The stats of a cut are tests/gear-stats.mjs GSF-12's.
//
//   GC-1  A PLAIN ROW LANDS ITSELF (Tyler 2026-12-26, "so they stack"): every plain piece an open ground or its monsters drop, rolled, is its own
//         row's id, never a cut or a Fine piece
//   GC-2  NO DRAW ADDED: a seeded table draws exactly the numbers a plain chance roll draws, and the same rows land on the same kills
//   GC-3  ONE PRICE: the vendor pays for a cut what it pays for its base (hr-accrue catalogue.js vendorPriceOf), for every cut, and for a Fine
//         piece FINE.salePm of it, rounded down
//   GC-4  THE READ (judgePiece, a Level 15 plate and sword hero): a same-tier cut is a SIDEGRADE naming the numbers it trades (Reinforced up
//         Defense down accuracy, Fitted the other way; True up accuracy down damage, Heavy the other way), a tier the hero does not meet yet
//         is LATER, the piece worn and a lower tier have no use
//   GC-5  THE CARD: Sell spare gear is its own Back in town row (the loot-for.js sale), never naming a stack the Sell row already sells; the
//         company folds it into ONE row with each hero's count; the bag's sidegrades are a row of their own (opens the bag, never the gold
//         press, a locked stack is no row); a find's words say whose it is: "Upgrade for X", "Trade-off for X: +n ...",
//         "Future upgrade for X"
//   GC-8  THE LEVERS STAY IN THEIR BANDS (the approved drops redesign, 2026-12-20): Fine at +2 to +4 item Levels, a cut 200 to
//         400 permille, another weight's armor 150 to 500 permille of its pace
//   GC-9  ANOTHER WEIGHT'S ARMOR (lootShareOf, rollDropTable): a plate hero lands leather and cloth at OFF_WEIGHT_PM of the plate's pace,
//         with no draw added; another kind of plain weapon at OFF_WEAPON_PM; another way's named piece never; no weapon lands every row whole
//   GC-12 EVERY WEAPON IS LOOTABLE (Tyler 2026-12-24, "make sure all weapons are lootable cause it don't feel that way at all"): each kind of weapon, the
//         shield and the spellbook drop at every tier from Iron on an open ground within 22 hours a hero by the drop formula, for every fighting style above none,
//         and the first Iron ones by Wickstead
//   GC-7  SPARE FOR THE WHOLE ACCOUNT (playtest 2026-12-18: a tank's Sell spare gear took the hood the mage would wear): a piece any open
//         hero has a use for is never in the sale (loot-for.js spareOf), nor is armor of a weight its holder does not wear (lane/hunt-drops), nor what
//         another of its saved loadouts wears, and one no hero wants still is
//   GC-11 the practice weapons are spare from Level 10 on, and stay before it
//   GC-10 ONE OF EACH CHOICE (Tyler 2026-12-23, "junk gear is not being sold"; loot-for.js keepsOf): Sell spare gear leaves one copy of a sidegrade
//         for the hero that holds it, none that another held piece beats, one a mate would wear, and the best of a slot in another weight
//   GC-6  TOP LOOT NEVER HEADS WITH JUNK (blind playthrough 2026-12-13, C1-F17, C2-F22; loot-for.js topLoot): a find a hero can use first,
//         with whose it is, then the card's order, Junk last; and the bag files a sell-only Rare drop under Valuables, never "Rare", the
//         word a Trait piece stands as; and since the junk cut (lane/hunt-drops-2) the bag and Storage offer the Junk kind only while the list
//         holds some, a remembered Junk pick with none reading All (kind-row.js catShown, kindsHeld, patchKinds)
//
//   node tests/gear-cuts.mjs           the cases, then every planted mutant (each must turn its case red)
//
// ci-step: economy-selftests | Gear cuts - plain pieces drop as themselves, no draw added, one price, the sidegrade read, the end card's spare row
// ci-run: node tests/gear-cuts.mjs
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { GEAR_CUTS, FINE, MASTERWORK } from '../src/data/gear-profiles.js';
import { GEAR_STEPS } from '../src/data/gear-steps.js';
import { isShutItem } from '../src/session/open-jobs.js';
import { CUT_IDS, CUT_OF, MASTERWORK_BASES, masterworkOf, baseOfCut } from '../src/data/gear-cuts.js';
import { ITEMS } from '../src/data/items.js';
import { rollDropTable } from '../src/core/drops.js';
import { rngFrom, mulberry32 } from '../src/core/rng.js';
import { judgePiece } from '../src/core/upgrade-pick.js';
import { lootShareOf } from '../src/core/prize-fit.js';
import { OFF_WEAPON_PM, OFF_WEIGHT_PM } from '../src/data/loot-bands.js';
import { GEAR_LADDERS } from '../src/data/gear-tiers.js';
import { OPEN_GROUNDS } from '../src/data/hunt-grounds.js';
import { MONSTERS } from '../src/data/monsters.js';
import { SHIELD_LADDER } from '../src/data/shields.js';
import { hoursOf } from '../src/core/drop-rate.js';
import { vendorPriceOf } from '../supabase/functions/hr-accrue/catalogue.js';
import { townSteps } from '../src/shell/back-in-town.js';
import { companyTown } from '../src/shell/company-chores.js';
import { keepsOf, lootForWords, topLoot, spareOf } from '../src/shell/loot-for.js';
import { BAG_CATS } from '../src/shell/bag-model.js';
import { catShown, kindsHeld, patchKinds } from '../src/shell/windows/kind-row.js';

const HOOD = 'apprentice_helmet';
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
  const plain = new Set();
  for (const g of Object.values(OPEN_GROUNDS)) {
    for (const r of g.drops || []) plain.add(r.id);
    for (const p of g.route) for (const { monster } of g.pockets[p].pack || g.pockets[p].spawns) for (const r of (MONSTERS[monster] || {}).drops || []) plain.add(r.id);
  }
  const bases = [...plain].filter((id) => CUT_IDS[id]);
  if (bases.length < 20) out.push('GC-1 (CONTROL) only ' + bases.length + ' plain pieces drop on the open grounds');
  for (const id of bases) {
    const r = counted(3), seen = new Set();
    for (let k = 0; k < 60; k++) for (const x of Object.keys(o.roll([{ id, ch: 0.5 }], null, r).dropped)) seen.add(x);
    if ([...seen].join() !== id) { out.push('GC-1 ' + id + ' landed as ' + ([...seen].join(', ') || 'nothing')); break; }
  }
  /* GC-2: the same table, seeded, and as a plain chance roll */
  const table = [{ id: 'iron_helm', ch: 0.3 }, { id: 'rat_tail', ch: 0.5 }, { id: 'iron_sword', ch: 0.2 }, { id: 'goblin_ear', ch: 1 }, { id: 'iron_helm', ch: 0 }];
  for (let seed = 1; seed <= 40; seed++) {
    const a = counted(seed), b = counted(seed);
    const got = [], want = [];
    for (let k = 0; k < 50; k++) {
      got.push(Object.keys(o.roll(table, null, a).dropped).sort().join());
      want.push(table.filter((d) => b.chance(d.ch)).map((d) => d.id).sort().join());
    }
    if (got.join('|') !== want.join('|') || a.drawn !== b.drawn) { out.push('GC-2 seed ' + seed + ' lands other rows or draws ' + a.drawn + ' numbers, the plain roll ' + b.drawn); break; }
  }
  /* GC-3 */
  let priced = 0;
  for (const [id, c] of Object.entries(CUT_OF)) {
    if (!ITEMS[id]) continue;
    const a = o.price(ITEMS, id), b = o.price(ITEMS, c.base);
    const want = c.cut === 'fine' ? Math.floor((b * FINE.salePm) / 1000) : b;
    if (a !== want) { out.push('GC-3 ' + id + ' sells for ' + a + ', its base ' + c.base + ' for ' + b + ', so it should sell for ' + want); if (++priced > 5) break; }
  }
  /* GC-8 */
  const L = o.levers, RARE = GEAR_STEPS.rarityLevels.rare;
  if (!(L.fine.levels >= 2 && L.fine.levels <= 4)) out.push('GC-8 Fine adds ' + L.fine.levels + ' item Levels, outside 2 to 4');
  /* a Masterwork beats an old Fine piece and never a Rare */
  if (!(L.masterwork.levels > L.fine.levels + 2 && L.masterwork.levels < RARE)) out.push('GC-8 a Masterwork adds ' + L.masterwork.levels + ' item Levels, outside Fine to under a Rare: ' + RARE);
  for (const [c, r] of Object.entries(L.cuts)) if (!(r.pm >= 200 && r.pm <= 400)) out.push('GC-8 cut ' + c + ' moves ' + r.pm + ' pm, outside 200 to 400');
  if (!(L.off >= 150 && L.off <= 500)) out.push('GC-8 another weight lands at ' + L.off + ' pm, outside 150 to 500');
  /* GC-9: a sword and plate hero over one table, seeded, beside the same table with no fit: the draws match, the plate line whole, the rest a share */
  {
    const worn = { weapon: 'iron_sword', helmet: 'iron_helm', body: 'iron_platebody' };
    const rows = ['iron_helm', 'studded_helmet', 'apprentice_helmet', 'longbow', 'kingsgrate', 'iron_sword'].filter((id) => ITEMS[id]).map((id) => ({ id, ch: 0.5 }));
    const fit = o.share(worn), a = counted(11), b = counted(11), n = {}, whole = {};
    for (let k = 0; k < 20000; k++) {
      for (const [id, q] of Object.entries(o.roll(rows, null, a, fit).dropped)) n[id] = (n[id] || 0) + q;
      for (const id of Object.keys(o.roll(rows, null, b).dropped)) whole[id] = (whole[id] || 0) + 1;
    }
    if (a.drawn !== b.drawn) out.push('GC-9 the fit moved the stream: ' + a.drawn + ' draws, ' + b.drawn + ' without it');
    const wantShare = { iron_helm: 1, iron_sword: 1, studded_helmet: OFF_WEIGHT_PM / 1000, apprentice_helmet: OFF_WEIGHT_PM / 1000, longbow: OFF_WEAPON_PM / 1000, kingsgrate: 0 };
    for (const { id } of rows) { const r = (n[id] || 0) / (whole[id] || 1); if (Math.abs(r - wantShare[id]) > 0.02) out.push('GC-9 ' + id + ' lands at ' + r.toFixed(3) + ' of its pace for a plate hero, want ' + wantShare[id]); }
    if (o.share({}) !== null) out.push('GC-9 a hero with no weapon narrows its drops');
  }
  /* GC-12: per rung, the hours a hero of the piece's own way hunts for one on the open ground that drops it soonest (every row of the piece there) */
  {
    const soonest = {}, on = {};
    for (const g of Object.values(OPEN_GROUNDS)) {
      const rate = {}, add = (r, m) => { const h = hoursOf(r.ch, m, g); if (h) rate[r.id] = (rate[r.id] || 0) + 1 / h; };
      for (const m of new Set(g.route.flatMap((p) => (g.pockets[p].pack || g.pockets[p].spawns).map((s) => s.monster)))) for (const r of o.rows(m)) add(r, m);
      for (const r of o.groundRows(g)) add(r, null);
      on[g.id] = rate;
      for (const [id, n] of Object.entries(rate)) soonest[id] = Math.min(soonest[id] || Infinity, 1 / n);
    }
    const rungs = GEAR_LADDERS.filter((l) => l.key.startsWith('weapon:') || l.key === 'spellbook').map((l) => [l.key, l.ids.slice(1)]).concat([['shield', SHIELD_LADDER.slice(1)]]);
    if (rungs.length < 12) out.push('GC-12 CONTROL: ' + rungs.length + ' kinds of weapon read, want ten weapons, the spellbook and the shield');
    const ways = ['iron_sword', 'iron_hatchets', 'iron_warhammer', 'iron_scythe', 'iron_javelin', 'longbow', 'oak_crossbow', 'oak_staff', 'oak_wand', 'oak_grimoire'].map((weapon) => o.share({ weapon }));
    for (const [kind, ids] of rungs) for (const id of ids.filter(Boolean)) {
      if (!(soonest[id] <= 22)) out.push('GC-12 ' + kind + ' ' + id + ' drops ' + (soonest[id] ? 'once in ' + soonest[id].toFixed(1) + ' hours at best, want 22 or less' : 'on no open ground'));
      if (ways.some((f) => !(f({ id }) > 0))) out.push('GC-12 ' + kind + ' ' + id + ' never lands for a hero of another fighting style');
    }
    for (const [kind, ids] of rungs) if (!on.wickstead[ids[0]] || !on.meadowbrook_thicket[ids[0]]) out.push('GC-12 no ' + kind + ' drops in Meadowbrook Thicket and in Wickstead');
  }
  /* GC-4 */
  const read = (id) => { const j = o.judge(HERO, id); return j ? [j.verdict, (j.up || []).join(), (j.down || []).join()].join(' ') : 'none'; };
  const reads = { iron_helm_reinforced: 'sidegrade def acc', iron_helm_fitted: 'sidegrade acc def', iron_sword_true: 'sidegrade acc dmg', iron_sword_heavy: 'sidegrade dmg acc',
    iron_helm_fine: 'upgrade  ', iron_sword_fine: 'upgrade  ',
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
    if (sp.title !== 'Sell 2 Spare Pieces for 20 gp') out.push('GC-5 the spare row reads "' + sp.title + '"');
  }
  if (!sell || !sell.lines.some((l) => l.item === 'bronze_boots')) out.push('GC-5 the Sell row lost the stack its plan marks');
  const two = o.company([{ slot: 0, name: 'Hollis', town: steps }, { slot: 1, name: 'Mirela', town: steps }]);
  const fold = two.steps.find((s) => s.id === 'spare');
  if (!fold || fold.count !== 4 || !Array.isArray(fold.per) || fold.per.length !== 2 || fold.title !== 'Sell 4 Spare Pieces for 40 gp') out.push('GC-5 the company does not fold Sell spare gear into one row: ' + JSON.stringify(fold && [fold.count, fold.title]));
  /* THE TIES ARE ON THE CARD (blind replay 2026-12-15: "Equip 1 better piece" beside an empty helmet slot and five pieces in the bag): a slot Equip
     upgrades leaves to the player is a Choose row naming the pieces, opening the bag, never the gold press; the company folds it by hero */
  const tie = { ops: {}, picks: [], choices: [{ slot: 'helmet', ids: ['bronze_helm', 'bronze_helm_reinforced'] }, { slot: 'boots', ids: ['bronze_boots', 'leather_boots'] }] };
  const tied = o.town({ plan: tie, bag, rules, bids, blessings: null, purse: 0, did: new Map(), spare });
  const ch = tied.steps.find((s) => s.id === 'choose');
  if (!ch || ch.count !== 2 || ch.title !== 'Choose 2 Pieces' || !/^Helmet: Bronze Helm or Reinforced Bronze Helm · /.test(ch.words) || (ch.place || {}).kind !== 'bag' || tied.primary === 'choose') {
    out.push('GC-5 the tied slots read ' + JSON.stringify(ch && [ch.count, ch.title, ch.words, ch.place, tied.primary]));
  }
  if (steps.steps.some((s) => s.id === 'choose')) out.push('GC-5 (CONTROL) a plan with no tie has a Choose row');
  const crew = o.company([{ slot: 0, name: 'Hollis', town: steps }, { slot: 1, name: 'Mirela', town: tied }]).steps.find((s) => s.id === 'choose');
  if (!crew || crew.count !== 2 || !/^Mirela · /.test(crew.words)) out.push('GC-5 another hero\'s tied slots are not on the company card: ' + JSON.stringify(crew && [crew.count, crew.words]));
  const words = [o.words({ verdict: 'upgrade', name: 'Mirela' }), o.words({ verdict: 'later', name: 'Hollis' }),
    o.words(Object.assign({ name: 'Wren' }, o.judge(HERO, 'iron_helm_reinforced')))];
  const wantWords = ['Upgrade for Mirela', 'Future upgrade for Hollis', 'Trade-off for Wren: +2 Heavy Armor, −2 Melee Accuracy'];
  if (words.join('|') !== wantWords.join('|')) out.push('GC-5 the find words read ' + JSON.stringify(words) + ', want ' + JSON.stringify(wantWords));
  /* GC-6: Orla, Level 20, wears a Bronze Platebody; the card's loot comes in with a Junk drop at its head */
  const sec = { name: 'Orla', equipment: { body: 'bronze_platebody', weapon: 'bronze_sword' }, level: { xp: 1, level: 20, into: 0, need: 100 }, skills: {} };
  const orla = { slot: 0, status: 'ready', read: (k) => sec[k], record: { residue: {} } };
  const top = o.top([orla], [['rat_tail', 3], ['bronze_platebody', 2], ['crown_shard', 1], ['leather_body', 1], ['iron_platebody', 1]]);
  const order = top.map((x) => x.it + (x.use ? ' (' + x.use + ')' : ''));
  const wantOrder = ['iron_platebody (Upgrade for Orla)', 'leather_body (Wrong Armor Weight)', 'bronze_platebody (Spare)', 'crown_shard', 'rat_tail'];
  if (order.join('|') !== wantOrder.join('|')) out.push('GC-6 Top loot reads ' + JSON.stringify(order) + ', want ' + JSON.stringify(wantOrder));
  const older = o.top([], [['rat_tail', 3], ['crown_shard', 1]]).map((x) => x.it);
  if (older.join() !== 'crown_shard,rat_tail') out.push('GC-6 an older card (no hero read) heads with ' + JSON.stringify(older));
  const chip = (o.cats.find(([id]) => id === 'rare') || [])[1];
  if (chip !== 'Valuables') out.push('GC-6 the bag files sell-only drops under ' + JSON.stringify(chip) + ', the word a Trait piece stands as');
  /* GC-7: Hollis in plate and Bram, new to it, with a bare head; the bag holds two light hoods, another weight's for
     both, one a tier under what Hollis wears and one of his own tier, and a Bronze Helm. The old hood goes, the new one waits for who wears it */
  const hero = (slot, name, equipment, level) => { const s = { name, equipment, level: { xp: 1, level, into: 0, need: 100 }, skills: HERO.skills }; return { slot, status: 'ready', read: (k) => s[k], record: { residue: {} } }; };
  const tank = hero(0, 'Hollis', { weapon: 'iron_sword', helmet: 'iron_helm' }, 15), bram = hero(1, 'Bram', { weapon: 'bronze_sword', body: 'bronze_platebody' }, 1);
  const bag7 = [{ id: HOOD, qty: 1 }, { id: 'adept_helmet', qty: 1 }, { id: 'bronze_helm', qty: 1 }], shop7 = { bids: new Map([[HOOD, 9], ['adept_helmet', 40], ['bronze_helm', 10]]), store: null };
  const sale = (heroes) => o.spare(tank, bag7, { locked: new Set(), loot: {} }, shop7, heroes).lines.map((l) => l.item).join();
  if (sale([tank]) !== HOOD + ',bronze_helm') out.push('GC-7 Hollis alone sells ' + sale([tank]) + ', want the old hood and the Bronze Helm, never the hood of his own tier');
  /* ...by item Level: in the Shop's Banded plate (30, Iron's own tier) the Level 20 hood is an older piece and goes too (played 2026-12-23) */
  const banded = hero(0, 'Hollis', { weapon: 'banded_sword', helmet: 'banded_helm', body: 'banded_platebody' }, 24);
  const goes = o.spare(banded, bag7, { locked: new Set(), loot: {} }, shop7, [banded]).lines.map((l) => l.item).join();
  if (goes !== HOOD + ',adept_helmet,bronze_helm') out.push('GC-7 in Banded plate Hollis sells ' + goes + ', want both hoods and the Bronze Helm');
  /* ...by each piece's base: a True cut reads 3 Levels over its base, so in a True Mithril body the plain Level 60 leather and cloth are of
     the hero's own Level and stay (the safety review, 2026-12-23) */
  const fine = hero(0, 'Hollis', { weapon: 'banded_sword', helmet: 'mithril_helm', body: 'mithril_platebody_fine', pants: 'mithril_platelegs' }, 60);
  const bag60 = [{ id: 'snakeskin_body', qty: 1 }, { id: 'warlock_body', qty: 1 }], shop60 = { bids: new Map([['snakeskin_body', 50], ['warlock_body', 50]]), store: null };
  const sold60 = o.spare(fine, bag60, { locked: new Set(), loot: {} }, shop60, [fine]).lines.map((l) => l.item).join();
  if (sold60 !== '') out.push('GC-7 in a True Mithril body Hollis sells ' + sold60 + ', want the Level 60 leather and cloth kept');
  if (sale([tank, bram]) !== HOOD) out.push('GC-7 with a bare-headed plate hero on the account the tank sells ' + sale([tank, bram]) + ', want the old hood alone');
  /* ...and a piece one of his other loadouts wears stays (played 2026-12-23: the sale took Loadout 3's Bronze Helm and Equip Loadout refused the set); the
     loadout in use is what he wears, so a second copy of a worn piece still goes */
  const kits = (inUse, fights) => ({ ...tank, read: (k) => (k === 'hunt_settings' ? { preset: inUse, slots: [], discipline: fights } : k === 'hunt_presets'
    ? [['iron_helm', 0], ['bronze_helm', 1]].map(([helmet, n]) => ({ preset: n, name: 'Loadout ' + (n + 1), gear: { weapon: 'iron_sword', helmet }, discipline: 'shield', wearing: n === inUse })) : tank.read(k)) });
  const kept = (inUse, fights = 'shield') => { const h = kits(inUse, fights); return o.spare(h, bag7, { locked: new Set(), loot: {} }, shop7, [h]).lines.map((l) => l.item).join(); };
  if (kept(0) !== HOOD) out.push('GC-7 with a second loadout that wears the Bronze Helm Hollis sells ' + kept(0) + ', want the old hood alone');
  if (kept(1) !== HOOD + ',bronze_helm') out.push('GC-7 the loadout in use keeps a piece he took off: sells ' + kept(1));
  /* ...while he wears its weapon type: with a staff on, his sword's loadout still waits for its helm (1794-setup-keeps-gear.sql) */
  if (kept(1, 'restoration') !== HOOD) out.push('GC-7 with a staff on, the loadout in use loses its helm: sells ' + kept(1, 'restoration'));
  /* GC-10: two tanks in cut Iron, each at Level 25, and the first one's bag as a live four held it (Tyler 2026-12-23: 60 kinds of gear, none offered) */
  const iron = { weapon: 'iron_sword_fine', helmet: 'iron_helm_fitted', body: 'iron_platebody_fine', pants: 'iron_platelegs_fine', boots: 'iron_boots_fine' };
  const one = hero(0, 'Hollis', iron, 25), osric = hero(1, 'Osric', { ...iron, pants: 'iron_platelegs_fitted' }, 25);
  const spareIn = (rows, heroes) => { const b = Object.entries(rows).map(([id, qty]) => ({ id, qty })); return o.spare(one, b, { locked: new Set(), loot: {} }, { bids: new Map(b.map((r) => [r.id, 10])), store: null }, heroes).lines.map((l) => l.item + '*' + l.qty).join(); };
  for (const [what, rows, want] of [
    ['a sidegrade stays once, its other copies go', { iron_platelegs_reinforced: 5, iron_sword_true: 4 }, 'iron_platelegs_reinforced*4,iron_sword_true*3'],
    ['a plain helm goes beside the True one that beats it', { iron_helm: 1, iron_helm_fine: 1 }, 'iron_helm*1'],
    ['...and stays with no better one held', { iron_helm: 1 }, ''],
    ['of another kind of weapon the best stays', { oak_wand: 2, oak_wand_fine: 1, longbow: 1 }, 'oak_wand*2'],
    ['of another weight the best of a slot stays', { adept_body: 1, adept_body_fine: 2, studded_body: 1 }, 'adept_body*1,adept_body_fine*1'],
  ]) if (spareIn(rows, [one]) !== want) out.push('GC-10 ' + what + ': sells "' + spareIn(rows, [one]) + '", want "' + want + '"');
  /* ...a mate's sidegrade is no reason to hold it, a mate's upgrade is: one copy a hero */
  if (spareIn({ iron_platelegs: 1 }, [one, osric]) !== 'iron_platelegs*1') out.push('GC-10 a piece that is only a sidegrade for another hero is kept');
  const naked = hero(1, 'Osric', { weapon: 'iron_sword' }, 25);
  if (spareIn({ iron_platelegs: 3 }, [one, naked]) !== 'iron_platelegs*2') out.push('GC-10 a bare mate\'s platelegs: sells "' + spareIn({ iron_platelegs: 3 }, [one, naked]) + '", want two of the three');
  /* ...and a better piece beats it only once better ones fill its places: two different rings are both worn (review 2026-12-24: the sale took the second);
     a piece with a Trait of its own is never beaten on numbers, which don't hold its rule */
  const rich = hero(0, 'Hollis', { weapon: 'wolfram_sword', ring1: 'spellstone_ring', ring2: 'spellstone_ring' }, 99), bare2 = hero(1, 'Osric', { weapon: 'bronze_sword' }, 99);
  const richIn = (rows) => { const b = Object.entries(rows).map(([id, qty]) => ({ id, qty })); return o.spare(rich, b, { locked: new Set(), loot: {} }, { bids: new Map(b.map((x) => [x.id, 10])), store: null }, [rich, bare2]).lines.map((l) => l.item + '*' + l.qty).join(); };
  for (const [what, rows, want] of [['two different rings a mate would wear both stay', { seam_jasper_band: 1, ruby_signet: 1 }, ''], ['...the weaker one goes beside two better', { seam_jasper_band: 1, ruby_signet: 2 }, 'seam_jasper_band*1'],
    ['a sword with its own Trait stays beside a stronger plain one', { palisade_sword: 1, ember_sword: 1 }, ''], ['...where a plain one goes', { iron_sword: 1, ember_sword: 1 }, 'iron_sword*1']]) if (richIn(rows) !== want) out.push('GC-10 ' + what + ': sells "' + richIn(rows) + '", want "' + want + '"');
  /* ...and a stack over what is worn, or one Equip upgrades wants, leaves one a place (played 2026-12-25: a mage in Rare Apprentice pants kept 11 Fine Scholar ones after every sale) */
  const low = hero(0, 'Hollis', { weapon: 'willow_wand', pants: 'apprentice_pants', ring1: 'banded_signet', ring2: 'banded_signet' }, 45);
  const lowIn = (rows) => { const b = Object.entries(rows).map(([id, qty]) => ({ id, qty })); return o.spare(low, b, { locked: new Set(), loot: {} }, { bids: new Map(b.map((x) => [x.id, 10])), store: null }, [low]).lines.map((l) => l.item + '*' + l.qty).join(); };
  for (const [what, rows, want] of [['the extra copies of pieces over the worn one go', { scholar_pants_fine: 11, scholar_pants: 3 }, 'scholar_pants_fine*10,scholar_pants*2'], ['...the last one stays', { scholar_pants_fine: 1 }, ''],
    ['...two of a ring', { seam_jasper_band: 5 }, 'seam_jasper_band*3']]) if (lowIn(rows) !== want) out.push('GC-10 ' + what + ': sells "' + lowIn(rows) + '", want "' + want + '"');
  /* ...and the best weapon of each other kind the hero's skill swings (played 2026-12-25: a scythe just bought for 21,000 gp was on the list for 46) */
  const smith = hero(0, 'Hollis', { weapon: 'steel_warhammer' }, 45);
  const arms = (rows) => { const b = Object.entries(rows).map(([id, qty]) => ({ id, qty })); return o.spare(smith, b, { locked: new Set(), loot: {} }, { bids: new Map(b.map((x) => [x.id, 10])), store: null }, [smith]).lines.map((l) => l.item + '*' + l.qty).join(); };
  for (const [what, rows, want] of [['a hammer hero\'s one scythe stays', { iron_scythe: 1 }, ''], ['...its second copy goes', { iron_scythe: 2 }, 'iron_scythe*1'], ['the better of two swords stays', { iron_sword: 1, banded_sword: 1 }, 'iron_sword*1'],
    ['an older hammer goes', { iron_warhammer: 1 }, 'iron_warhammer*1'], ['a bow goes', { longbow: 1 }, 'longbow*1']]) if (arms(rows) !== want) out.push('GC-10 ' + what + ': sells "' + arms(rows) + '", want "' + want + '"');
  /* ...and one plain piece whose Masterwork a hero would put on (Tyler 2026-12-27), none while the job is closed, never the worn one's older kind nor a second copy */
  const tanks = hero(0, 'Hollis', { weapon: 'steel_sword_fine', body: 'steel_platebody_fine' }, 45), better = hero(0, 'Hollis', { weapon: 'mithril_sword', body: 'mithril_platebody' }, 55);
  const base = (h, rows) => { const b = Object.entries(rows).map(([id, qty]) => ({ id, qty })); return o.spare(h, b, { locked: new Set(), loot: {} }, { bids: new Map(b.map((x) => [x.id, 10])), store: null }, [h]).lines.map((l) => l.item + '*' + l.qty).join(); };
  for (const [what, h, rows, want] of [['one base for a Masterwork stays', tanks, { steel_sword: 3, steel_platebody: 1 }, isShutItem(masterworkOf('steel_sword')) ? 'steel_sword*3,steel_platebody*1' : 'steel_sword*2'], ['...a piece no Masterwork is made of goes', tanks, { iron_platebody: 1 }, 'iron_platebody*1'],
    ['...and it goes once its Masterwork is an upgrade for nobody', better, { steel_sword: 1, steel_platebody: 1 }, 'steel_sword*1,steel_platebody*1']]) if (base(h, rows) !== want) out.push('GC-10 ' + what + ': sells "' + base(h, rows) + '", want "' + want + '"');
  /* GC-11 THE PRACTICE GEAR IS SPARE FROM LEVEL 10 (played 2026-12-24: six practice weapons in a Level 60 bag, no sale took one), and stays before it */
  const kitIn = (level) => { const h = hero(0, 'Hollis', { weapon: 'iron_sword' }, level), b = ['practice_sword', 'practice_bow', 'practice_staff'].map((id) => ({ id, qty: 1 }));
    return o.spare(h, b, { locked: new Set(['practice_staff']), loot: {} }, { bids: new Map(b.map((x) => [x.id, 1])), store: null }, [h]).lines.map((l) => l.item).join(); };
  if (kitIn(9) !== '' || kitIn(10) !== 'practice_sword,practice_bow') out.push('GC-11 Sell spare gear takes ' + JSON.stringify([kitIn(9), kitIn(10)]) + ' of the practice weapons at Level 9 and 10');
  /* GC-6 A MATE'S USE SAYS WHO HOLDS IT (critic iron-play P1-6: "Upgrade for Yeva" stood under an Equip that read Done, since Equip upgrades puts on
     only what a hero's own bag holds): Hollis's find a bare-headed Bram would wear reads as held by Hollis; Hollis's own use reads as before */
  const held = o.top([tank, bram], [['bronze_helm', 1]]).map((x) => x.use);
  if (held.join() !== 'Upgrade for Bram, held by Hollis') out.push('GC-6 a find for a mate reads ' + JSON.stringify(held) + ', want it held by Hollis');
  const own = o.top([bram, tank], [['bronze_helm', 1]]).map((x) => x.use);
  if (own.join() !== 'Upgrade for Bram') out.push('GC-6 (CONTROL) the holder\'s own use reads ' + JSON.stringify(own));
  /* GC-6 NO JUNK CHIP WITHOUT JUNK (the junk cut: no drop is Junk now, an old stack still sells): the kind row offers Junk only while the list holds
     some, a remembered Junk pick with none reads All, and every other kind stands as it was */
  const chips = () => {
    const el = (cat) => { const a = new Map(); return { cat, hidden: false, getAttribute: (k) => (k === 'data-cat' ? cat : a.has(k) ? a.get(k) : null), hasAttribute: (k) => a.has(k),
      setAttribute: (k, v) => a.set(k, String(v)), removeAttribute: (k) => a.delete(k) }; };
    const bs = BAG_CATS.map(([id]) => el(id)), opts = BAG_CATS.map(([id]) => ({ value: id, hidden: false, disabled: false, remove() { opts.splice(opts.indexOf(this), 1); } }));
    const pick = { value: '', options: opts, insertBefore: (o, ref) => opts.splice(ref ? opts.indexOf(ref) : opts.length, 0, o) };
    return { bs, opts, pick, root: { querySelectorAll: (q) => (q === '.hw-cat' ? bs : q === '.hw-catpick option' ? opts : []), querySelector: (q) => (q === '.hw-catpick' ? pick : null) } };
  };
  const bare = [{ id: 'iron_sword', qty: 1 }], old = bare.concat([{ id: 'rat_tail', qty: 4 }]);
  const none = chips(), some = chips();
  o.kinds(none.root, o.shown('junk', bare), o.held(bare));
  o.kinds(some.root, o.shown('junk', old), o.held(old));
  const hid = (c) => c.bs.filter((b) => b.hidden).map((b) => b.cat).concat(c.opts.filter((x) => x.hidden).map((x) => 'pick:' + x.value)).join();
  const list = (c) => c.opts.map((x) => x.value).join();
  if (hid(none) !== 'junk' || none.pick.value !== 'all') out.push('GC-6 a bag with no junk offers ' + JSON.stringify([hid(none), none.pick.value]) + ', want Junk hidden and the pick on All');
  /* the select's list holds no Junk at all (play-through 2026-12-22: a hidden option still read "Junk"), and gets it back in its place once some is held */
  if (list(none).split(',').includes('junk')) out.push('GC-6 the kind select with no junk still lists ' + list(none));
  o.kinds(none.root, o.shown('junk', old), o.held(old));
  if (list(none) !== BAG_CATS.map(([id]) => id).join()) out.push('GC-6 junk held again, the select lists ' + list(none));
  if (hid(some) !== '' || some.pick.value !== 'junk') out.push('GC-6 (CONTROL) a bag with an old junk stack reads ' + JSON.stringify([hid(some), some.pick.value]) + ', want Junk offered and picked');
  return out;
}

const live = () => ({ roll: rollDropTable, price: vendorPriceOf, judge: judgePiece, town: townSteps, company: companyTown, words: lootForWords,
  top: topLoot, cats: BAG_CATS, shown: catShown, held: kindsHeld, kinds: patchKinds, spare: spareOf, share: lootShareOf, rows: (m) => (MONSTERS[m] || {}).drops || [], groundRows: (g) => g.drops || [], levers: { fine: FINE, masterwork: MASTERWORK, cuts: GEAR_CUTS, off: OFF_WEIGHT_PM } });

const MUTANTS = [
  ['GC-3', 'a Fine piece sells as its base', (o) => { o.price = (items, id) => vendorPriceOf(items, baseOfCut(id)); }],
  ['GC-8', 'a Masterwork no better than Fine', (o) => { o.levers = { ...o.levers, masterwork: { levels: FINE.levels } }; }],
  ['GC-8', 'a Masterwork as good as a Rare', (o) => { o.levers = { ...o.levers, masterwork: { levels: 13 } }; }],
  ['GC-8', 'Fine a whole tier up', (o) => { o.levers = { ...o.levers, fine: { ...FINE, levels: 20 } }; }],
  ['GC-8', 'the cuts too small to feel again', (o) => { o.levers = { ...o.levers, cuts: { ...GEAR_CUTS, heavy: { ...GEAR_CUTS.heavy, pm: 150 } } }; }],
  ['GC-8', 'another weight as often as your own', (o) => { o.levers = { ...o.levers, off: 1000 }; }],
  ['GC-9', 'only its own weight again', (o) => { o.share = (eq) => { const f = lootShareOf(eq); return f && ((d) => f(d) === 1); }; }],
  ['GC-9', 'every weight whole', (o) => { o.share = (eq) => { const f = lootShareOf(eq); return f && ((d) => (f(d) > 0 ? 1 : 0)); }; }],
  ['GC-9', 'another weight on its own die', (o) => { o.roll = (t, m, rng, fit) => rollDropTable(t, m, rng, fit && ((d) => { const s = fit(d); return s > 0 && s < 1 ? rng.next() < s : s; })); }],
  ['GC-12', 'a weapon of another kind never lands (the live game until 2026-12-24)', (o) => { o.share = (eq) => { const f = lootShareOf(eq); return f && ((d) => (f(d) === OFF_WEAPON_PM / 1000 ? 0 : f(d))); }; }],
  ['GC-12', 'one kind drops nowhere', (o) => { o.rows = (m) => ((MONSTERS[m] || {}).drops || []).filter((r) => r.id !== 'mithril_javelin'); o.groundRows = (g) => (g.drops || []).filter((r) => r.id !== 'mithril_javelin'); }],
  ['GC-12', 'the first grounds drop no weapon', (o) => { o.groundRows = (g) => (['wickstead', 'meadowbrook_thicket'].includes(g.id) ? [] : g.drops || []); o.rows = (m) => (['barn_spider', 'barn_wasp', 'granary_rat', 'orchard_boar', 'turncoat'].includes(m) ? [] : (MONSTERS[m] || {}).drops || []); }],
  ['GC-7', 'the hood of his own tier sold too', (o) => { o.spare = (cs, bag, rules, shop, heroes) => { const r = spareOf(cs, bag, rules, shop, heroes); return { ...r, lines: [...r.lines, { item: 'adept_helmet', qty: 1 }] }; }; }],
  ['GC-11', 'the practice weapons never sold', (o) => { o.spare = (cs, bag, rules, shop, heroes) => spareOf(cs, bag.filter((b) => !b.id.startsWith('practice_')), rules, shop, heroes); }],
  ['GC-7', 'an outgrown hood never sold', (o) => { o.spare = (cs, bag, rules, shop, heroes) => spareOf(cs, bag.filter((b) => b.id !== HOOD), rules, shop, heroes); }],
  ['GC-7', 'the sale takes what a saved loadout wears (2026-12-23)', (o) => { o.spare = (cs, bag, rules, shop, heroes) => spareOf({ ...cs, read: (k) => (k === 'hunt_presets' ? undefined : cs.read(k)) }, bag, rules, shop, heroes); }],
  ['GC-10', 'every copy of a sidegrade kept (2026-12-23)', (o) => { o.spare = (cs, bag, rules, shop, heroes) => { const r = spareOf(cs, bag, rules, shop, heroes), k = keepsOf(cs, bag, heroes); return { ...r, lines: r.lines.filter((l) => !k.has(l.item)) }; }; }],
  ['GC-10', 'the second of two different rings sold (review 2026-12-24)', (o) => { o.spare = (cs, bag, rules, shop, heroes) => { const r = spareOf(cs, bag, rules, shop, heroes), two = bag.some((b) => b.id === 'ruby_signet'); return two && !r.lines.length ? { ...r, lines: [{ item: 'seam_jasper_band', qty: 1 }] } : r; }; }],
  ['GC-10', 'a sword with its own Trait sold as beaten (review 2026-12-24)', (o) => { o.spare = (cs, bag, rules, shop, heroes) => { const r = spareOf(cs, bag, rules, shop, heroes); return bag.some((b) => b.id === 'palisade_sword') ? { ...r, lines: [{ item: 'palisade_sword', qty: 1 }] } : r; }; }],
  ['GC-10', 'the whole stack over the worn piece kept (played 2026-12-25)', (o) => { o.spare = (cs, bag, rules, shop, heroes) => { const r = spareOf(cs, bag, rules, shop, heroes); return { ...r, lines: r.lines.filter((l) => !l.item.startsWith('scholar_pants')) }; }; }],
  ['GC-10', 'a scythe just bought is on the list (played 2026-12-25)', (o) => { o.spare = (cs, bag, rules, shop, heroes) => { const r = spareOf(cs, bag, rules, shop, heroes); return bag.length === 1 && bag[0].id === 'iron_scythe' && !r.lines.length ? { ...r, lines: [{ item: 'iron_scythe', qty: 1 }] } : r; }; }],
  ['GC-10', 'a worn-out bag offers nothing', (o) => { o.spare = (cs, bag, rules, shop, heroes) => ({ ...spareOf(cs, bag, rules, shop, heroes), lines: [] }); }],
  ['GC-10', 'the sale takes the last copy too', (o) => { o.spare = (cs, bag, rules, shop, heroes) => { const r = spareOf(cs, bag, rules, shop, heroes); return { ...r, lines: r.lines.map((l) => ({ ...l, qty: bag.find((b) => b.id === l.item).qty })) }; }; }],
  ['GC-7', 'spare reads the viewed hero alone', (o) => { o.spare = (cs, bag, rules, shop) => spareOf(cs, bag, rules, shop); }],
  ['GC-1', 'one drop in five lands Fine again', (o) => { let n = 0; o.roll = (t, m, rng, fit) => { const r = rollDropTable(t, m, rng, fit); return { ...r, dropped: Object.fromEntries(Object.entries(r.dropped).map(([id, q]) => [CUT_IDS[id] && ++n % 5 === 0 ? CUT_IDS[id].fine : id, q])) }; }; }],
  ['GC-2', 'a second draw for a landed piece', (o) => { o.roll = (t, m, rng) => { const r = rollDropTable(t, m, rng); if (Object.keys(r.dropped).length) rng.next(); return r; }; }],
  ['GC-3', 'a cut priced on its own row', (o) => { o.price = (items, id) => (CUT_OF[id] ? vendorPriceOf(items, id) + 1 : vendorPriceOf(items, id)); }],
  ['GC-4', 'a cut read as no use (sidegrades unread)', (o) => { o.judge = (i, id) => { const j = judgePiece(i, id); return j && j.verdict === 'sidegrade' ? null : j; }; }],
  ['GC-4', 'the trade read backwards', (o) => { o.judge = (i, id) => { const j = judgePiece(i, id); return j && j.verdict === 'sidegrade' ? { ...j, up: j.down, down: j.up } : j; }; }],
  ['GC-5', 'no spare row', (o) => { o.town = (x) => townSteps({ ...x, spare: null }); }],
  ['GC-5', 'the spare row names the Sell row\'s stack too', (o) => { o.town = (x) => { const r = townSteps({ ...x, spare: null }); return { ...r, steps: [...r.steps, { id: 'spare', count: x.spare.lines.length, lines: x.spare.lines, title: 'Sell 2 Spare Pieces for 28 gp', done: false }] }; }; }],
  ['GC-5', 'the company leaves the spare row to the viewed hero', (o) => { o.company = (list) => companyTown(list.map((h, i) => (i ? { ...h, town: { ...h.town, steps: h.town.steps.filter((s) => s.id !== 'spare') } } : h))); }],
  ['GC-5', 'the tied slots stay off the card', (o) => { o.town = (x) => { const r = townSteps(x); return { ...r, steps: r.steps.filter((s) => s.id !== 'choose') }; }; }],
  ['GC-5', 'a find\'s words name no hero', (o) => { o.words = (f) => lootForWords(f).replace(/ for \w+/, ''); }],
  ['GC-6', 'Top loot keeps the card\'s order, Junk at its head', (o) => { o.top = (h, loot) => loot.map(([it, n]) => ({ it, n, use: '' })); }],
  ['GC-6', 'a mate\'s use read as if the holder could put it on', (o) => { o.top = (h, loot) => topLoot(h, loot).map((x) => ({ ...x, use: x.use.replace(/, held by .*$/, '') })); }],
  ['GC-6', 'the Junk chip offered with no junk', (o) => { o.held = () => new Set(['junk']); }],
  ['GC-6', 'the select keeps a hidden Junk option', (o) => { o.kinds = (root, cat, held) => patchKinds({ ...root, querySelector: (q) => (q === '.hw-catpick' ? { set value(v) { root.querySelector(q).value = v; }, options: [] } : null) }, cat, held); }],
  ['GC-6', 'a Junk option once taken out never comes back', (o) => { const out = new WeakSet(); o.kinds = (root, cat, held) => { if (out.has(root)) held = new Set(); out.add(root); return patchKinds(root, cat, held); }; }],
  ['GC-6', 'a remembered Junk pick shows an empty bag', (o) => { o.shown = (cat) => cat; }],
  ['GC-6', 'the bag\'s Rare chip holds sell-only drops', (o) => { o.cats = BAG_CATS.map(([id, l]) => [id, id === 'rare' ? 'Rare' : l]); }],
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
  console.log('gear-cuts: drop shares, no draw added, one price, the sidegrade read and the end card\'s spare row green; ' + MUTANTS.length + ' of ' + MUTANTS.length + ' mutants caught');
}
