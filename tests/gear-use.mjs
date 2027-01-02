#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gear-use.mjs — WHAT A SQUARE OF GEAR SAYS IT IS (src/shell/gear-use.js; Tyler 2026-12-25: "we need to better show what is what with all this gear").
//
//   node tests/gear-use.mjs             the guard
//   node tests/gear-use.mjs --selftest  every planted fault must be caught
//
//   GU-UP     the Upgrades group holds Equip Upgrades' own picks, no more and no fewer
//   GU-WHO    a piece is For Other Heroes when it is another hero's best upgrade of its slot; a locked one never is
//   GU-SPARE  Spare Gear is what Sell Spare Gear would sell less what another hero is marked for, and Sell All sells exactly the squares it shows
//   GU-WHOLE  every copy in the bag stands in one group, none lost and none twice
//   GU-SHUT   with a hero not opened yet nothing in Storage is called spare (played 2026-12-25: a mage's upgrade read as spare)
//   GU-SHARE a free Rare is on one hero's plan alone (played 2026-12-28: Equip All said 8 and put on 7), the hero of its Trait's seat where that one wants it
//   GU-FULL   Equip Upgrades with 99 of 100 places taken: every piece goes on, what came off is in Storage and the bag never passes its cap
//   GU-ACROSS Equip All in All Heroes also hands over what lies with another hero or in Storage: each copy once, never one that is locked, that a saved
//             loadout wears or whose holder is hunting (played 2026-12-28 by four: the tank's helm stayed in the healer's bag), and the number it says is what goes on
//   GU-RARE   the Hunt Report's Equip All puts a waiting Rare on before the plain piece for the same place (played 2026-12-28: a plain hood on, the Rare hood left)
//   GU-LATE   free-rares.js comes after the town's first paint: no free Rare is offered before it is here, and the first read brings it
//   GU-IDLE   a Rare whose Traits nothing this hero or its party does can set off, or that a piece staying on leaves nothing to do, is no upgrade: no arrow, no face, and
//             Item Details says Downgrade (a player's report, 2027-01-01: gloves for bleeds and pulls marked for a hammer hero). A party that does set it off keeps it
//   GU-FRESH  a changed bag is read again on the next paint
// ci-step: client-guards | Gear groups - each piece is an upgrade, another hero's, a choice or spare, and Sell All sells what it shows
// ci-run: node tests/gear-use.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gear-use.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// Exit: 0 green · 1 red · 2 harness error.
// ════════════════════════════════════════════════════════════════════════
import * as Use from '../src/shell/gear-use.js';
import { spareSaleOf } from '../src/shell/windows/all-heroes/sell.js';
import { spareOf } from '../src/shell/loot-for.js';
import { plusOf } from '../src/shell/iron-stats.js';
import { bestHero, rowsFor } from '../src/shell/item-verdicts.js';
import { traitPlays } from '../src/shell/trait-plays.js';
import { traitCovered } from '../src/render/source-names.js';
import { pieceById } from '../src/session/piece-sections.js';
import { equipUpgrades, withBagRoom } from '../src/shell/widgets/upgrade-line.js';
import { withStored } from '../src/shell/intent-words.js';
import { stepsOf } from '../src/shell/wear-room.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { acrossCount, acrossOf, equipAcross } from '../src/shell/equip-across.js';
import { companyPress } from '../src/shell/company-chores.js';
import { rarePlans, wearAll, wearPress } from '../src/shell/windows/report-wear.js';
import { bagOf, rulesOf, shopOf } from '../src/session/item-sections.js';

const J = JSON.stringify, SKILLS = Object.fromEntries(['defense', 'melee', 'ranged', 'magic'].map((k) => [k, { level: 45, xp: 0 }]));
const KIT = { weapon: 'steel_sword', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'iron_boots', gloves: 'steel_gauntlets' };
const HELD = { steel_boots: 3, steel_boots_fine: 1, steel_platelegs_reinforced: 4, iron_helm: 2, iron_platebody: 5, steel_sword_true: 2, bronze_helm: 1 };
const PRICES = Object.fromEntries(Object.keys(HELD).map((id) => [id, 10]));

function hero(slot, equipment, inventory, o = {}) {
  const s = { name: 'H' + slot, equipment, inventory, level: { xp: 1, level: 45, into: 0, need: 100 }, skills: SKILLS, bag_rules: { locked: o.locked || [], loot: {} }, shop: { offers: [], bids: PRICES }, bank: o.bank || {} };
  return { slot, status: 'ready', read: (k) => s[k], record: { residue: {} }, s };
}
const world = (heroes, shut = []) => ({ character: heroes[0], peers: () => heroes, account: { notOpen: () => shut } });
const tick = () => new Promise((r) => setTimeout(r, 0));
const ids = (l) => l.map((r) => r.id).sort().join();

let cold_ = 0;
async function check(o) {
  const out = [], ok = (c, m) => { if (!c) out.push(m); };
  const one = hero(0, KIT, HELD), two = hero(1, { ...KIT, boots: 'steel_boots_fine', helmet: 'bronze_helm' }, {}), ctx = world([one, two]);
  const read = o.read(ctx), g = o.groups(ctx, one, bagOf(one));
  const picks = [...read.picks.get(one)].sort().join();
  ok(picks && ids(g.up) === picks, 'GU-UP the group shows ' + ids(g.up) + ', the button puts on ' + picks);
  ok(ids(g.who) === 'iron_helm', 'GU-WHO the bare-headed mate: For Other Heroes shows "' + ids(g.who) + '", want the Iron Helm');
  ok(o.use(read, one, { id: 'iron_helm' }).hero === two, 'GU-WHO the Iron Helm is not marked for the mate');
  const sale = spareOf(one, bagOf(one), rulesOf(one), shopOf(one), [one, two]).lines.filter((l) => !picks.split(',').includes(l.item) && l.item !== 'iron_helm').map((l) => l.item + '*' + l.qty).sort().join();
  const shown = g.spare.map((r) => r.id + '*' + r.qty).sort().join(), sold = spareSaleOf(one, g.spare).lines.map((l) => l.item + '*' + l.qty).sort().join();
  ok(sale.includes('iron_platebody*5'), 'GU-SPARE (CONTROL) Sell Spare Gear sells "' + sale + '"');
  ok(shown === sale && sold === shown, 'GU-SPARE the group shows "' + shown + '", Sell All sells "' + sold + '", Sell Spare Gear "' + sale + '"');
  /* a Rare of the same tier put on for its Trait leaves the stronger plain weapon out of Spare Gear (play review, 2026-12-28) */
  const swap = hero(0, { ...KIT, weapon: 'iron_hatchets' }, { banded_hatchets: 1, iron_platebody: 1 }), sells = spareOf(swap, bagOf(swap), rulesOf(swap), shopOf(swap), [swap]).lines.map((l) => l.item).join();
  ok(sells === 'iron_platebody', 'GU-SPARE beside worn Iron Hatchets, Sell Spare Gear sells "' + sells + '", want the Platebody and never the Banded Hatchets');
  const sum = {};
  for (const r of [...g.up, ...g.who, ...g.keep, ...g.spare, ...g.rest]) sum[r.id] = (sum[r.id] || 0) + r.qty;
  ok(Object.keys(HELD).every((id) => sum[id] === HELD[id]), 'GU-WHOLE the groups hold ' + J(sum) + ' of ' + J(HELD));

  const lockedOne = hero(0, KIT, HELD, { locked: ['iron_helm', 'iron_platebody'] }), lg = o.groups(world([lockedOne, two]), lockedOne, bagOf(lockedOne));
  ok(!/iron_helm|iron_platebody/.test(ids(lg.who) + ids(lg.spare)), 'GU-WHO a locked piece is offered: ' + ids(lg.who) + ' / ' + ids(lg.spare));

  const bank = { iron_platebody: 1 }, host = hero(0, KIT, {}, { bank });
  const open = world([host]), shut = world([host], [{ slot: 1 }]);
  ok(o.use(o.read(open), null, { id: 'iron_platebody' }).use === 'spare', 'GU-SHUT (CONTROL) an outgrown body in Storage is not spare');
  await tick();
  ok(o.use(o.read(shut), null, { id: 'iron_platebody' }).use === 'keep', 'GU-SHUT a hero is not opened, and a piece in Storage is called spare');

  one.s.inventory = { ...HELD, iron_platebody: 1 };
  await tick();
  ok(o.groups(ctx, one, bagOf(one)).spare.some((r) => r.id === 'iron_platebody' && r.qty === 1), 'GU-FRESH four sold, and the group still shows them');

  /* one Rare ring, four hands bare */
  const F = '4b1c0000-0000-4000-8000-0000000000f1', ring = { id: F, base: 'banded_signet', slot: 'ring', rarity: 'rare', traits: [{ id: 'pike_wall', rank: 1 }], signature: null, il: 33, ground: 'hasks_ford', depth: 3, found_by: 0, session: 's1', at_ms: 1, worn: null, escrow: null, sell: 100 };
  const pair = (roles) => { const l = roles.map((r, i) => hero(i, { ...KIT }, {})); l.forEach((h, i) => { h.s.role = { id: roles[i], weapon: 'sword' }; h.s.pieces = { pieces: [ring], sell_left: 20 }; }); return l; };
  const takers = async (roles) => { await tick(); const l = pair(roles), r = o.read(world(l)); return l.filter((h) => r.picks.get(h).has(F)).map((h) => h.slot).join(); };
  const two1 = await takers(['tank', 'melee_dps']), seat = await takers(['tank', 'mage']);
  ok(two1 === '0', 'GU-SHARE one Rare ring is on the plans of heroes ' + two1);
  ok(seat === '1', 'GU-SHARE the ring with the mage\'s Trait is planned for hero ' + seat);
  await tick();

  /* the server's own rule: a step that would leave the bag past its cap is refused whole */
  const fill = Object.fromEntries(Array.from({ length: 95 }, (_, i) => ['stack_' + i, 1])), full = hero(2, { ...KIT }, { ...fill, steel_boots: 2, steel_platelegs_true: 2, steel_helm_true: 2, steel_gauntlets_true: 2 }), s = full.s, store = {}, plan = { ops: { boots: 'steel_boots', pants: 'steel_platelegs_true', helmet: 'steel_helm_true', gloves: 'steel_gauntlets_true' }, picks: [1] };
  s.state = { bank_cap: 100 };
  Object.assign(full, { load: async () => ({ ok: true }), resync: async () => ({ ok: true }), edgeIntent: async (verb, b) => {
    const bag = { ...s.inventory }, eq = { ...s.equipment };
    for (const [k, id] of Object.entries(b.equip)) { if (eq[k]) bag[eq[k]] = (bag[eq[k]] || 0) + 1; if (id && !--bag[id]) delete bag[id]; eq[k] = id; }
    if (Object.keys(bag).length > 100) return { ok: false, error: 'bank_full', verb };
    Object.assign(s, { inventory: bag, equipment: eq });
    return { ok: true, verb };
  } });
  const account = { server: { rpc: async (fn, b) => { for (const { item } of b.p_items) { store[item] = s.inventory[item]; const bag = { ...s.inventory }; delete bag[item]; s.inventory = bag; } return { ok: true, body: { ok: true, count: b.p_items.length } }; } } }, refused = [], ask = full.edgeIntent;
  full.edgeIntent = async (...a) => { const x = await ask(...a); if (!x.ok) refused.push(x.error); return x; };
  const r = await o.equip(full, {}, () => {}, plan, account);
  ok(r.ok && Object.entries(plan.ops).every(([k, id]) => s.equipment[k] === id), 'GU-FULL with 99 of 100 places the pieces stay off: ' + J(r));
  ok(ids(Object.keys(store).map((id) => ({ id }))) === ids(['boots', 'pants', 'helmet', 'gloves'].map((k) => ({ id: KIT[k] }))) && r.stored === 4, 'GU-FULL Storage holds ' + J(store));
  ok(!refused.length, 'GU-FULL the server was asked for what it refuses: ' + refused.join());
  ok(/^Done\. \D*4/.test(withStored('Done.', r)) && withStored('Done', r) === withStored('Done.', r) && withStored('Done', { ok: true }) === 'Done', 'GU-FULL the answer does not say what went to Storage: ' + withStored('Done.', r));
  ok(J(stepsOf({ boots: 'a', weapon: 'b', shield: null, belt: 'c' }, 1)) === '[["weapon","shield"],["boots"],["belt"]]', 'GU-FULL a weapon and the off hand are parted');

  /* one Rare with not one place free (week audit 106): a stack goes to Storage and the press goes through; a locked one never does */
  const piece = async (bag, locked) => {
    const h = hero(3, { ...KIT }, { ...bag }, { locked }), went = [];
    h.s.state = { bank_cap: 2 };
    Object.assign(h, { load: async () => ({ ok: true }), resync: async () => ({ ok: true }) });
    const acc = { server: { rpc: async (fn, b) => { for (const { item } of b.p_items) { went.push(item); const x = { ...h.s.inventory }; delete x[item]; h.s.inventory = x; } return { ok: true, body: { ok: true, count: b.p_items.length } }; } } };
    const a = await o.room(acc, h, async () => (Object.keys(h.s.inventory).length < 2 ? { ok: true } : { ok: false, error: 'bank_full' }));
    return { a, went };
  };
  const one1 = await piece({ steel_helm_true: 1, iron_platebody: 1 }, []), held = await piece({ steel_helm_true: 1, iron_platebody: 1 }, ['iron_platebody', 'steel_helm_true']);
  ok(one1.a.ok && J(one1.went) === '["iron_platebody"]' && /Iron Platebody/.test(withStored('', one1.a)), 'GU-ONE a full bag keeps a Rare off, or sends the wrong stack: ' + J(one1));
  ok(!held.a.ok && !held.went.length, 'GU-ONE a locked stack left the bag: ' + J(held));
  /* GU-ACROSS: a helm in a hunting bag, in a mate's and in Storage, one bare head after another */
  await tick();
  const BARE = { ...KIT }; delete BARE.helmet;
  const party = (o2 = {}) => {
    const giver = hero(0, KIT, { steel_helm: o2.qty || 1, iron_helm: 1 }, { locked: o2.locked }), tank = hero(1, { ...BARE }, {}), heal = hero(2, { ...BARE }, {}), l = [giver, tank, heal], bank = { ...o2.bank };
    if (o2.saved) giver.s.equipment = { ...KIT, helmet: 'steel_helm_true' };
    if (o2.saved) giver.s.hunt_presets = [{ preset: 1, name: 'Bow', discipline: 'ranged', gear: { helmet: 'steel_helm' } }];
    if (o2.out) giver.s.hunt = { session_id: 'h1', hunt_id: 'the_sewer', ended: false };
    for (const h of l) {
      h.s.bank = bank; h.s.state = { bank_cap: 40 };
      const move = (bag, id, n) => { bag[id] = (bag[id] || 0) + n; if (!bag[id]) delete bag[id]; };
      Object.assign(h, { load: async () => ({ ok: true }), resync: async () => ({ ok: true }), move,
        moveStorage: async (id, n) => { move(bank, id, -n); move(h.s.inventory, id, n); return { ok: true }; },
        edgeIntent: async (verb, b) => { for (const [k, id] of Object.entries(b.equip)) { if (h.s.equipment[k]) move(h.s.inventory, h.s.equipment[k], 1); if (id) move(h.s.inventory, id, -1); h.s.equipment[k] = id; } h.record = { residue: {} }; return { ok: true }; } });
    }
    const c = { ...world(l), character: o2.locked ? tank : giver };   // Storage's stacks take the viewed hero's locks
    /* hr_item_wear (4030-item-wear.sql): one unit out of `p_from_slot`'s bag onto `p_slot`, what came off into its bag */
    const wear = (b) => { l[b.p_from_slot].move(l[b.p_from_slot].s.inventory, b.p_item, -1); const h = l[b.p_slot];
      for (const [k, id] of Object.entries(b.p_ops)) { if (h.s.equipment[k]) h.move(h.s.inventory, h.s.equipment[k], 1); h.s.equipment[k] = id; } h.record = { residue: {} }; return { ok: true, body: { ok: true, stored: [] } }; };
    c.account.server = { rpc: async (fn, b) => { if (fn === 'hr_item_wear') return wear(b); l[b.p_slot].move(l[b.p_slot].s.inventory, b.p_item, -b.p_qty); l[b.p_to_slot].move(l[b.p_to_slot].s.inventory, b.p_item, b.p_qty); return { ok: true, body: { ok: true, qty: b.p_qty } }; } };
    return { c, l, bank, heads: () => l.map((h) => h.s.equipment.helmet || '-').join() };
  };
  const two2 = party({ qty: 2 }), says = acrossCount(two2.c), did = await o.across(two2.c);
  ok(says === 2 && did.on === 2 && two2.heads() === 'steel_helm,steel_helm,steel_helm', 'GU-ACROSS two helms in one bag: said ' + says + ', put on ' + J([did.on, did.stop, did.full]) + ', heads ' + two2.heads());
  await tick();
  const lone = party(), n1 = await o.across(lone.c);
  ok(n1.on === 2 && /steel_helm/.test(lone.heads().slice(10)) && /iron_helm/.test(lone.heads()) && !lone.heads().includes('-'), 'GU-ACROSS one Steel and one Iron Helm: heads ' + lone.heads());
  await tick();
  /* the square and its Item Details say one Item Level: a tier of 0 reads 1 before what the piece adds, a Tower piece's own Levels are on its square */
  ok(Use.saidLevel('bronze_platelegs') === 1 && Use.saidLevel('bronze_platelegs', { id: 'x', base: 'bronze_platelegs', rarity: 'rare', il: 0, traits: [], signature: null }) === 1 + plusOf('bronze_platelegs', { rarity: 'rare' })
    && Use.saidLevel('thatchers_scythe') === 43, 'GU-ACROSS the squares say Item Level ' + J([Use.saidLevel('bronze_platelegs'), Use.saidLevel('thatchers_scythe')]) + ', want 1 and 43');
  /* a hood in the bare tank's own bag, Recommended for the bare ranger: Equip All gives it to the ranger (a fresh player, 2026-12-31: the tank kept it on) */
  {
    const day = party(), [front, bow, far] = day.l, at5 = Object.fromEntries(Object.keys(SKILLS).map((k) => [k, { level: 3, xp: 0 }]));
    const starts = [[front, 'tank', { weapon: 'bronze_sword', shield: 'practice_shield', body: 'bronze_platebody' }], [bow, 'ranged_dps', { weapon: 'shortbow', body: 'leather_body' }], [far, 'healer', { weapon: 'apprentice_staff', body: 'apprentice_body' }]];
    for (const [h, id, kit] of starts) Object.assign(h.s, { equipment: { ...kit }, inventory: {}, skills: at5, level: { xp: 1, level: 5, into: 0, need: 100 }, role: { id, weapon: 'x' } });
    front.s.inventory.leather_helmet = 1;
    const best = o.best('leather_helmet', day.l, front), r = await o.across(day.c);
    ok(best && best.cs === bow && r.on === 1 && day.heads() === '-,leather_helmet,-', 'GU-ACROSS the hood Recommended for ' + (best && best.name) + ' went on: heads ' + day.heads());
    await tick();
  }
  const vault = party({ qty: 1, locked: ['steel_helm', 'iron_helm'], bank: { steel_helm: 1 } }), n2 = await o.across(vault.c);
  ok(n2.on === 1 && !vault.bank.steel_helm && vault.l[0].s.inventory.steel_helm === 1, 'GU-ACROSS a locked helm moved, or the one in Storage stayed: ' + J([n2, vault.bank, vault.heads()]));
  await tick();
  /* the Hunt Report's Equip hands the rest over too (review 2026-12-29: it read Done over "Upgrade for Bren") */
  const end = party(), said = { pending: false, msg: '' };
  const ended = await o.company(end.c, end.l[0], said, () => {}, { id: 'equip', per: [] }, () => []);
  ok(ended.worn === 2 && !end.heads().includes('-') && /2/.test(said.msg), 'GU-ACROSS the Hunt Report\'s Equip: ' + J([ended, said.msg, end.heads()]));
  await tick();
  const kept = o.list(party({ saved: true }).c).map((p) => p.item).join();
  await tick();
  const away = o.list(party({ out: true }).c).length;
  ok(kept === 'iron_helm' && away === 0, 'GU-ACROSS a saved loadout\'s helm or a hunting hero\'s is on the list: ' + J([kept, away]));
  await tick();

  /* GU-IDLE: the reported party, a hammer, a sword and shield, a wand and a staff, and the two Rares from its Rares tab */
  const idle = async (weapons, { add = [], ask = null, by = 0, friend = -1, part = false } = {}) => {
    const P = (n, base, slot, rarity, il, traits, worn = null) => ({ id: '4b1c0000-0000-4000-8000-0000000001' + n, base, slot, rarity, traits: traits.map(([id, rank]) => ({ id, rank })), signature: null, il, worn: worn === null ? null : { slot: worn, equip_slot: slot }, escrow: null, sell: 100 });
    const gloves = P('01', 'steel_gauntlets', 'gloves', 'very_rare', 40, [['red_vein', 1], ['haul_in', 1]]), shield = P('02', 'coppercap_shield', 'shield', 'very_rare', 40, [['barred_door', 1], ['walled_in', 1]]);
    const pieces = [gloves, shield, P('03', 'mithril_gauntlets', 'gloves', 'rare', 60, [['burial_detail', 2]], 0), P('04', 'mithril_gauntlets', 'gloves', 'rare', 60, [['haul_in', 2]], 1),
      P('05', 'seam_jasper_band', 'ring1', 'rare', 40, [['banded_oath', 2]], 1), P('06', 'seam_jasper_band', 'ring2', 'rare', 40, [['strike_hot', 1]], 1)];
    for (const a of add) pieces.push({ ...P(a.n, a.base, a.slot, a.signature ? 'signature' : 'very_rare', a.il || 40, a.traits || [], a.worn), signature: a.signature || null });
    const KITS = { hammer: ['melee_dps', { weapon: 'rune_warhammer', gloves: 'mithril_gauntlets' }], shield: ['tank', { weapon: 'rune_sword', shield: 'runebound_shield', gloves: 'mithril_gauntlets', ring1: 'seam_jasper_band', ring2: 'seam_jasper_band' }], wand: ['mage', { weapon: 'yew_wand', shield: 'yew_spellbook', gloves: 'sorcerer_gloves' }], bow: ['ranger', { weapon: 'longbow', gloves: 'wyvernhide_gloves' }], staff: ['healer', { weapon: 'yew_staff', gloves: 'sorcerer_gloves' }], axe: ['melee_dps', { weapon: 'mithril_hatchets', gloves: 'mithril_gauntlets' }] };
    const l = weapons.map((w, i) => { const h = hero(i, { ...KITS[w][1], ...Object.fromEntries(add.filter((a) => a.worn === i).map((a) => [a.slot, a.base])) }, {}); Object.assign(h.s, { level: { xp: 1, level: 85, into: 0, need: 100 }, skills: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, { level: 85, xp: 0 }])), role: { id: KITS[w][0] }, pieces: { pieces, sell_left: 20 },
      party_people: weapons.map((x, seat) => ({ seat, slot: seat, name: 'H' + seat, user: '4b1c0000-0000-4000-8000-00000000000' + (seat === friend ? 2 : 1) })), party: { id: '4b1c0000-0000-4000-8000-00000000aaaa', self_seat: i, leader_seat: 0, members: weapons.map((x, seat) => ({ seat, name: 'H' + seat, weapon: x })) } }); return h; });
    await tick();
    const r = o.read(world(l)), says = (p) => { const u = o.use(r, l[0], { id: p.base, piece: p }); return u.hero ? u.use + u.hero.slot : u.use; }, word = (p, i) => o.rows(pieceById(l[0], p.id), l)[i].verdict;
    const q = ask && pieces.find((p) => p.id.endsWith(ask));
    if (part) {
      const was = says(q);
      l.forEach((h, i) => { h.s.party = { ...h.s.party, self_seat: 0, members: [{ ...h.s.party.members[i], seat: 0 }] }; h.s.party_people = [{ ...h.s.party_people[i], seat: 0 }]; });
      await tick();
      const r2 = o.read(world(l)), u = o.use(r2, l[0], { id: q.base, piece: q });
      return [was, u.hero ? u.use + u.hero.slot : u.use, word(q, by)].join();
    }
    return q ? [says(q), word(q, by)].join() : [says(gloves), word(gloves, 0), says(shield), word(shield, 1)].join();
  };
  const nobody = await idle(['hammer', 'shield', 'wand', 'staff']), bleeds = await idle(['hammer', 'shield', 'axe', 'staff']);
  ok(/^keep,downgrade,/.test(nobody), 'GU-IDLE nobody bleeds and the hammer pulls nothing: the gloves read ' + nobody);
  /* the shield's Barred Door still works beside the ring's Banded Oath, which waits on a lower Health: a Trade-off, never a Downgrade, and a trade has no mark (Tyler 2027-01-01) */
  ok(/,keep,tradeoff$/.test(nobody), 'GU-IDLE a shield that is only a trade is marked, or a party-wide Trait on a ring silences its own: ' + nobody);
  /* an ally's Signature that bleeds sets the gloves off; an ally of another account is never read as bare */
  const FOUR = ['hammer', 'shield', 'bow', 'staff'], bare = await idle(FOUR), collar = await idle(FOUR, { add: [{ n: '11', base: 'spidersilk_choker', slot: 'necklace', signature: 'lurchers_collar', worn: 2 }] }), friend = await idle(FOUR, { friend: 2 });
  ok(/^keep,downgrade/.test(bare) && /^keep,tradeoff/.test(collar) && /^keep,tradeoff/.test(friend), 'GU-IDLE the gloves for bleeds read ' + J([bare, collar, friend]) + ' beside a bow, one in Lurcher\'s Collar, a friend\'s');
  /* a hero that leaves the party takes what set the Trait off along: the arrow goes to the axe hero at the next paint, not at a reload (the outside reader, 2027-01-01) */
  const parted = await idle(['hammer', 'axe'], { ask: '19', part: true, add: [{ n: '19', base: 'spidersilk_choker', slot: 'necklace', traits: [['red_vein', 3]], worn: null }, { n: '20', base: 'spidersilk_choker', slot: 'necklace', worn: 0 }, { n: '21', base: 'spidersilk_choker', slot: 'necklace', il: 60, worn: 1 }] });
  ok(parted === 'up0,who1,same', 'GU-IDLE a Rare for bleeds beside an axe hero, then once they part, reads ' + parted);
  /* a party-wide Trait offered beside the hero's own of one key reaches the allies: a gain */
  const oath = await idle(FOUR, { ask: '12', by: 1, add: [{ n: '12', base: 'seam_jasper_band', slot: 'ring1', il: 60, traits: [['banded_oath', 1]], worn: null }, { n: '13', base: 'runebound_shield', slot: 'shield', traits: [['barred_door', 1]], worn: 1 },
    { n: '14', base: 'seam_jasper_band', slot: 'ring1', il: 60, worn: 1 }, { n: '15', base: 'seam_jasper_band', slot: 'ring2', il: 60, worn: 1 }] });
  ok(/^who1,(upgrade|best)/.test(oath), 'GU-IDLE a party-wide ring for a tank whose shield has its own of that key reads ' + oath);
  /* a shield a Trait grows is no cast one: Pike Wall never sees it */
  const pike = await idle(FOUR, { ask: '16', add: [{ n: '16', base: 'spidersilk_choker', slot: 'necklace', traits: [['pike_wall', 3]], worn: null }, { n: '17', base: 'spidersilk_choker', slot: 'necklace', il: 60, worn: 0 }, { n: '18', base: 'mithril_boots', slot: 'boots', il: 60, traits: [['crust_of_ice', 3]], worn: 0 }] });
  ok(/^(keep|who[123]),(same|downgrade)$/.test(pike), 'GU-IDLE Pike Wall beside Crust of Ice reads ' + pike + ' for a hammer hero');
  const COVER = [['barred_door', 1, 'banded_oath', 2, false], ['hangmans_knot', 1, 'banded_oath', 2, true], ['banded_oath', 1, 'barred_door', 3, false], ['quench', 2, 'snuffed', 1, false], ['quench', 1, 'snuffed', 1, true], ['walled_in', 1, 'strike_hot', 1, true]];
  for (const [id, rank, w, n, want] of COVER) ok(o.covers({ id, rank }, { id: w, rank: n }) === want, 'GU-IDLE ' + w + ' ' + n + (want ? ' leaves work to ' : ' silences ') + id + ' ' + rank);
  /* the axe hero in plain gloves gains by every number: a clear upgrade, its face on */
  ok(/^who2,tradeoff,/.test(bleeds), 'GU-IDLE with axes in the party the gloves for bleeds read ' + bleeds);
  /* what each weapon sets off alone: a weapon's new ability belongs in this table */
  const ONLY = { red_vein: 'axe javelin scythe', snuffed: 'shield bow javelin wand spirit_blades', cracked_ore: 'hammer', spore_dust: 'crossbow staff', hayloft: 'bow', haul_in: 'shield scythe', liquor_soak: 'shield', pike_wall: 'shield crossbow wand staff' };
  const ARMS = { shield: { weapon: 'rune_sword', shield: 'runebound_shield' }, axe: { weapon: 'mithril_hatchets' }, hammer: { weapon: 'rune_warhammer' }, bow: { weapon: 'longbow' }, crossbow: { weapon: 'maple_crossbow' }, javelin: { weapon: 'mithril_javelin' }, scythe: { weapon: 'mithril_scythe' }, wand: { weapon: 'yew_wand' }, staff: { weapon: 'yew_staff' }, grimoire: { weapon: 'maple_grimoire' }, spirit_blades: { weapon: 'mithril_spirit_blades' } };
  for (const [id, want] of Object.entries(ONLY)) { const got = Object.keys(ARMS).filter((a) => o.plays(id, ARMS[a], { arms: [], allied: [] })).join(' '); ok(got === want, 'GU-IDLE ' + id + ' is set off by ' + got + ', want ' + want); }
  ok(o.plays('red_vein', ARMS.hammer) && o.plays('captains_due', ARMS.hammer, { arms: [], allied: [] }), 'GU-IDLE a party not said, or a rule no weapon sets off, refuses a Trait');
  await tick();

  /* GU-LATE: a page that has just opened: nothing is offered before the Rares' rules are here, and the first read brings them */
  { const cold = await import('../src/shell/widgets/upgrade-line.js?cold=' + (cold_ += 1)), lone = hero(0, { ...BARE }, {});
    lone.s.role = { id: 'tank', weapon: 'sword' }; lone.s.pieces = { pieces: [{ ...ring, id: '4b1c0000-0000-4000-8000-0000000000f3', base: 'steel_helm', slot: 'helmet', traits: [], il: 40 }], sell_left: 20 };
    const n = () => o.cold(cold, lone), first = n();
    for (let i = 0; i < 100 && !n(); i++) await new Promise((r) => { setTimeout(r, 10); });
    ok(first === 0 && n() === 1, 'GU-LATE the free Rares offered as the page opens, then a moment later: ' + J([first, n()])); }

  /* GU-RARE */
  const G = '4b1c0000-0000-4000-8000-0000000000f2', hood = { ...ring, id: G, base: 'steel_helm', slot: 'helmet', traits: [], il: 40 }, bareOne = hero(0, { ...BARE }, { iron_helm: 1 });
  bareOne.s.role = { id: 'tank', weapon: 'sword' }; bareOne.s.pieces = { pieces: [hood], sell_left: 20 };
  const rc = world([bareOne]), wore = [];
  bareOne.edgeIntent = async (v, b) => { wore.push(b.equip.helmet); bareOne.s.equipment = { ...bareOne.s.equipment, ...b.equip }; return { ok: true }; };
  Object.assign(bareOne, { load: async () => ({ ok: true }), resync: async () => ({ ok: true }) });
  rc.account.server = { rpc: async () => { wore.push(G); bareOne.record = { residue: {} }; bareOne.s.equipment = { ...bareOne.s.equipment, helmet: 'steel_helm' }; bareOne.s.pieces = { pieces: [{ ...hood, worn: { slot: 0, equip_slot: 'helmet' } }], sell_left: 20 }; return { ok: true, body: { ok: true } }; } };
  await o.all(rc, () => [wearPress([bareOne], [bareOne], 'iron_helm')].filter(Boolean), () => {}, rarePlans(rc, [G]));
  ok(J(wore) === J([G]), 'GU-RARE the plain helm went on where a Rare one waits: ' + J(wore));
  ok(rarePlans(rc, []).length === 0, 'GU-RARE a Rare of another hunt is put on by this report');
  return out;
}

/* a file the page brings late, off the disk (late-import.js reads it first) */
globalThis.fetch = /** @type {any} */ (async (u) => ({ ok: true, status: 200, text: async () => readFileSync(fileURLToPath(String(u).split('?')[0]), 'utf8') }));
const live = () => ({ cold: (m, cs) => m.wearInput(cs).free.length, plays: traitPlays, covers: traitCovered, rows: rowsFor, company: companyPress, across: equipAcross, list: acrossOf, best: bestHero, all: wearAll, read: Use.gearRead, use: Use.useOfSquare, groups: Use.gearGroups, equip: equipUpgrades, room: withBagRoom });
const MUTANTS = [
  ['GU-LATE', 'the rules never asked for', (o) => { o.cold = () => 0; }],
  ['GU-SHARE', 'every hero counts the same Rare', (o) => { o.read = (ctx) => { const r = Use.gearRead(ctx); return { ...r, picks: new Map(r.heroes.map((h) => [h, new Set((Use.upgradesFor(h) || { picks: [] }).picks.map((p) => p.piece || p.id))])) }; }; }],
  ['GU-ONE', 'a full bag refuses one piece', (o) => { o.room = (account, cs, send) => send(); }],
  ['GU-UP', 'an upgrade left among the choices', (o) => { o.groups = (...a) => { const g = Use.gearGroups(...a); return { ...g, up: g.up.slice(1), keep: g.keep.concat(g.up.slice(0, 1)) }; }; }],
  ['GU-WHO', 'a mate\'s upgrade sold as spare', (o) => { o.groups = (...a) => { const g = Use.gearGroups(...a); return { ...g, who: [], spare: g.spare.concat(g.who) }; }; }],
  ['GU-WHO', 'a lock not read', (o) => { o.groups = (ctx, cs, list) => Use.gearGroups(world(ctx.peers().map((h) => (h === cs ? Object.assign(h, { read: (k) => (k === 'bag_rules' ? { locked: [], loot: {} } : h.s[k]) }) : h))), cs, list); }],
  ['GU-SPARE', 'the whole stack under Spare Gear', (o) => { o.groups = (ctx, cs, list) => { const g = Use.gearGroups(ctx, cs, list); return { ...g, spare: g.spare.concat(g.keep.slice(0, 1)) }; }; }],
  ['GU-WHOLE', 'the kept copies of a split stack lost', (o) => { o.groups = (...a) => { const g = Use.gearGroups(...a); return { ...g, keep: g.keep.filter((r) => !g.spare.some((s) => s.id === r.id)) }; }; }],
  ['GU-SHUT', 'a hero not opened is passed over', (o) => { o.read = (ctx) => ({ ...Use.gearRead(ctx), all: true }); }],
  ['GU-ACROSS', 'only the hero\'s own bag', (o) => { o.across = async () => ({ on: 0, full: [], stop: null }); }],
  ['GU-ACROSS', 'the Hunt Report stops at each own bag', (o) => { o.company = (ctx, cs, sc, paint, s, left) => companyPress({ ...ctx, peers: () => [cs] }, cs, sc, paint, s, left); }],
  ['GU-ACROSS', 'a loadout\'s copy and a hunting bag read', (o) => { o.list = (ctx) => { const l = Use.gearRead(ctx); return [...l.who.keys()].map((item) => ({ item })); }; }],
  ['GU-RARE', 'the plain pieces alone', (o) => { o.all = (ctx, left, given) => wearAll(ctx, left, given); }],
  ['GU-IDLE', 'one of a key silences the other, whoever it reaches', (o) => { o.covers = (a, w) => w.rank >= a.rank; }],
  ['GU-IDLE', 'every Trait counted', (o) => { o.plays = () => true; }],
  ['GU-IDLE', 'a trade given its face back', (o) => { o.use = (r, cs, x) => (x.piece && x.piece.base === 'coppercap_shield' ? { use: 'who', hero: r.heroes[1] } : Use.useOfSquare(r, cs, x)); }],
  ['GU-IDLE', 'an idle Rare given its arrow back', (o) => { o.use = (r, cs, x) => (x.piece && x.piece.base === 'steel_gauntlets' ? { use: 'up', hero: cs } : Use.useOfSquare(r, cs, x)); }],
  ['GU-FULL', 'the refusal is the answer', (o) => { o.equip = (cs, sc, paint, plan) => cs.edgeIntent('equip', { equip: plan.ops }); }],
  ['GU-FRESH', 'the first read kept for good', (o) => { const had = new Map(); o.groups = (ctx, cs, list) => { if (!had.has(cs)) had.set(cs, Use.gearGroups(ctx, cs, list)); return had.get(cs); }; }],
];

const red = await check(live());
if (red.length) { console.error('gear-use: RED\n  ' + red.join('\n  ')); process.exit(1); }
let missed = 0;
if (process.argv.includes('--selftest')) for (const [rule, name, plant] of MUTANTS) {
  await tick();
  const o = live();
  plant(o);
  if (!(await check(o)).some((l) => l.startsWith(rule + ' '))) { console.error('MISSED  ' + rule + ' ' + name); missed++; }
}
if (missed) process.exit(1);
console.log('gear-use: the groups are Equip Upgrades\' and Sell Spare Gear\'s own answers, whole and fresh' + (process.argv.includes('--selftest') ? '; ' + MUTANTS.length + ' of ' + MUTANTS.length + ' planted faults caught' : ''));
