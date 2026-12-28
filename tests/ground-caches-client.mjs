#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/ground-caches-client.mjs — A GROUND'S CACHE IN THE BROWSER: THE SERVER'S QUOTE READ, OPEN OFF UNTIL THE SERVER SAYS IT MAY GO, ONLY
// THE ITEM, THE SERVER'S OFFER AND ITS FEE SENT, THE OPEN PLANS A CACHE'S ALONE (lane/hunt-drops-3, 2026-12-20; 1438-ground-caches.sql, CLAUDE.md §6).
//
//   node tests/ground-caches-client.mjs            the rules
//   node tests/ground-caches-client.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Ground caches in the browser - the read, Open off until the server confirms, the open plans a cache's alone
// ci-run: node tests/ground-caches-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/ground-caches-client.mjs --mutate
//
// mutant-anchors: src/session/ground-caches.js src/shell/windows/inventory/cache.js src/shell/loot-dispatch.js src/shell/windows/inventory/slot-doors.js src/shell/item-lore.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   CC-1  THE READ AND THE PRESSES: one ask names the slot; the quote reads as the server sent it; Open sends the item, the quoted fee and a fresh
//         key; an ok answer IS the character and its quote the held one; a refusal's quote takes its place; Keep sends the server's own offer id
//         and a place inside it, never one past it
//   CC-2  OFF UNTIL THE SERVER CONFIRMS: cacheOffWhy for the ask out, a refused read, a cache the server does not list, an offer standing, the
//         day, the purse; the offer's rows name each thing and a Trait piece's slot and who it is for
//   CC-3  THE PLANS: the open plans stand for a cache alone (choicesFor, planBlock); Dispatch loot opens the planned caches at a fresh quote's fee;
//         a cache is never bulk-sold junk (bag-model kindOf)
//   CC-4  WHO A PIECE IS FOR: a gear offer says who of the company it is an upgrade for (loot-for.js); coin and a Trait piece name none.
//   CC-5  LIVE PLAY v0.3.36: Open is off during the hunt the server's section names; the panel stays to say a Keep's answer; a sealed cache's
//         tooltip names opening it.
//   CC-8  A PILE OPENED IN ONE PRESS (3190): the item and the held fee sent once; why it stopped, what was kept and what went to Storage come back.
//   CC-6  AN OPENED CACHE'S PICK SURVIVES A RELOAD (blind player 2026-12-22): a session that never asked asks once from the bag's door and finds the
//         offer the server holds; a refused read is not asked again at once by the bag's repaints.
// ════════════════════════════════════════════════════════════════════════
import { runPureGuard } from './_pure-guard.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const OID = '22222222-2222-4222-8222-222222222222';
const C = 'cache_mosslight_glade';
const QUOTE = { ok: true, caches: { [C]: { fee: 2060, coin: 6864 } }, offer: null, day: { done: 0, max: 60 }, press: 15 };
const OFFERS = [{ kind: 'gear', item: 'adept_belt_fine', qty: 1 }, { kind: 'coin', qty: 6864 },
  { kind: 'trait', trait: 'last_light', rank: 1, slot: 'boots', base: 'iron_boots' }];
const OPEN = { ...QUOTE, caches: { [C]: { fee: 2060, coin: 6864 } }, offer: { id: OID, item: C, offers: OFFERS }, day: { done: 1, max: 60 } };

async function pure(base) {
  const out = [];
  const u = async (p) => import(pathToFileURL(join(base, p)).href);
  const GC = await u('src/session/ground-caches.js'), CW = await u('src/shell/windows/inventory/cache.js');
  const LD = await u('src/shell/loot-dispatch.js'), BM = await u('src/shell/bag-model.js');
  const SD = await u('src/shell/windows/inventory/slot-doors.js'), IL = await u('src/shell/item-lore.js'), RW = await u('src/data/refusal-words.js');
  let now = 1_000_000, gold = 1_000_000, loaded = null, heldAtLoad = null;
  const sent = [], answers = [], record = { version: 7 };
  const ok = (body) => ({ ok: true, body });
  const account = { server: { rpc: async (name, args) => { sent.push([name, args]); const a = answers.shift(); return a || ok(QUOTE); } } };
  let inv = { [C]: 4, bones: 3 }, rules = { loot: {}, locked: [] }, hunt;
  const cs = { slot: 0, status: 'ready', record, now: () => now,
    read: (k) => (k === 'state' ? { gold, gold_v: 1 } : k === 'inventory' ? inv : k === 'bag_rules' ? rules : k === 'hunt' ? hunt : undefined),
    load: async (b) => { loaded = b; heldAtLoad = GC.cachesOf(cs).q; return true; }, resync: async () => true };
  const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0)); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const st = { cs, account, sc: {} };

  /* CC-1 */
  if (!GC.askCaches(account, cs, true, null) || !GC.cachesOf(cs).loading) out.push('CC-1 before its answer the quote reads ' + JSON.stringify(GC.cachesOf(cs)));
  if (!/…/.test(CW.cacheOffWhy(st, GC.cachesOf(cs), C))) out.push('CC-2 Open does not say it is asking while the ask is out');
  await settle();
  if (!same(sent[0], ['hr_cache_quote', { p_slot: 0 }])) out.push('CC-1 the read sent ' + JSON.stringify(sent[0]));
  const q = GC.cachesOf(cs).q;
  if (!q || q.caches[C].fee !== 2060 || q.offer !== null || q.day.max !== 60) out.push('CC-1 the answer reads ' + JSON.stringify(q));
  if (CW.cacheOffWhy(st, GC.cachesOf(cs), C) !== '') out.push('CC-2 Open is off with nothing in its way: ' + CW.cacheOffWhy(st, GC.cachesOf(cs), C));
  sent.length = 0;
  const env = { ok: true, version: 9, cache: OPEN };
  answers.push(ok(env));
  const r = await GC.openCache(account, cs, C), a1 = (sent[0] || [])[1] || {};
  if (!r.ok || sent[0][0] !== 'hr_cache_open' || !same(Object.keys(a1).sort(), ['p_fee', 'p_idem', 'p_item', 'p_slot']) || a1.p_fee !== 2060 || a1.p_item !== C
    || !/^[0-9a-f-]{36}$/.test(String(a1.p_idem))) out.push('CC-1 Open sent ' + JSON.stringify(sent[0]));
  if (loaded !== env) out.push('CC-1 an ok press did not take its answer as the character');
  /* the offer is held BEFORE the load repaints a bag the opened cache has left (blind player 2026-12-20: the last barrel paid, its pick never showed) */
  if (!heldAtLoad || !heldAtLoad.offer || heldAtLoad.offer.id !== OID) out.push('CC-1 the load repainted before the offer was held: ' + JSON.stringify(heldAtLoad));
  const held = GC.cachesOf(cs).q;
  if (!held || !held.offer || held.offer.id !== OID || held.offer.offers.length !== 3) out.push('CC-1 the press\'s own quote is not held: ' + JSON.stringify(held));
  sent.length = 0;
  const past = await GC.pickOffer(account, cs, 3);
  if (past.ok || sent.length) out.push('CC-1 a place past the offer was sent: ' + JSON.stringify(sent));
  answers.push(ok({ ok: true, version: 10, cache: QUOTE, took: OFFERS[1] }));
  const k = await GC.pickOffer(account, cs, 1), a2 = (sent[0] || [])[1] || {};
  if (!k.ok || sent[0][0] !== 'hr_cache_pick' || a2.p_offer !== OID || a2.p_n !== 1 || !same(Object.keys(a2).sort(), ['p_idem', 'p_n', 'p_offer', 'p_slot'])) out.push('CC-1 Keep sent ' + JSON.stringify(sent[0]));
  /* CC-7 a bag with no room (2345): the thing kept is said to be in Storage, by name, and only when the server says so */
  if (!same(k.stored, [])) out.push('CC-7 a pick the bag took says Storage: ' + JSON.stringify(k.stored));
  {
    answers.push(ok(env));
    await GC.openCache(account, cs, C);
    answers.push(ok({ ok: true, version: 10, cache: QUOTE, took: OFFERS[0], stored: { [OFFERS[0].item]: 1 } }));
    let line = null;
    const sc7 = { cache: { id: C }, pending: false };
    const el = { disabled: false, getAttribute: () => '0' };
    let done7 = null;
    CW.actCache({ cs, account, sc: sc7 }, 'cache-keep', el, () => {}, (fn, busy, done) => { done7 = fn().then((x) => { line = done(x); }); });
    await done7;
    if (!/^You kept .+\. Sent to Storage: .+\.$/.test(String(line))) out.push('CC-7 a pick sent to Storage reads ' + JSON.stringify(line));
  }
  /* CC-8 A PILE (3190): one press sends the item and the held fee, and answers what was opened, why it stopped and what went to Storage */
  sent.length = 0;
  answers.push(ok({ ok: true, version: 10, cache: OPEN, opened: { item: C, n: 7, fee: 7 * 2060, items: { sluice_crust: 4 }, coin: 12360, left: 3, stop: 'upgrade', stored: { sluice_crust: 4 } } }));
  const pile = await GC.openBest(account, cs, C, 7), a8 = (sent[0] || [])[1] || {};
  if (!pile.ok || sent[0][0] !== 'hr_cache_open_best' || a8.p_item !== C || a8.p_fee !== 2060 || a8.p_most !== 7 || !same(Object.keys(a8).sort(), ['p_fee', 'p_idem', 'p_item', 'p_most', 'p_slot'])) out.push('CC-8 the pile sent ' + JSON.stringify(sent[0]));
  if (!pile.opened || pile.opened.stop !== 'upgrade' || pile.opened.n !== 7 || !same(pile.stored, ['sluice_crust']) || GC.cachesOf(cs).q.offer?.id !== OID) out.push('CC-8 the pile reads ' + JSON.stringify(pile));
  sent.length = 0;
  answers.push(ok({ ok: false, error: 'quote_changed', fee: 2100, quote: { ...QUOTE, caches: { [C]: { fee: 2100, coin: 7000 } } } }));
  const no = await GC.openCache(account, cs, C);
  if (no.ok || no.error !== 'quote_changed' || GC.cachesOf(cs).q.caches[C].fee !== 2100) out.push('CC-1 a refusal\'s quote was not taken: ' + JSON.stringify(GC.cachesOf(cs).q));

  /* CC-2 */
  const why = (x) => { try { return CW.cacheOffWhy(st, x, C); } catch (e) { return ''; } };
  const c = (q2, extra) => ({ loading: false, off: false, why: null, q: { ...GC.cachesOf(cs).q, ...q2 }, ...extra });
  if (!why({ loading: false, off: true, why: 'rate_limited', q: null })) out.push('CC-2 Open is on after a refused read');
  if (!why(c({ caches: {} }))) out.push('CC-2 Open is on for a cache the server does not list');
  if (!why(c({ offer: { id: OID, item: C, offers: OFFERS } }))) out.push('CC-2 Open is on over a standing offer');
  if (!why(c({ day: { done: 60, max: 60 } }))) out.push('CC-2 Open is on past the day');
  gold = 2099;
  if (!why(c({}))) out.push('CC-2 Open is on with the purse short');
  gold = 1_000_000;
  /* CC-5 (live play v0.3.36): during a hunt Open offered its fee and asked "Confirm" before the server's hunt_open; off from the first look, on
     the server's hunt section, and on again once that hunt has ended */
  hunt = { session_id: OID, hunt_id: 'mosslight_glade', ended: false };
  if (why(c({})) !== RW.REFUSAL_VERB_WORDS.cache_open.hunt_open) out.push('CC-5 Open during a hunt reads ' + JSON.stringify(why(c({}))));
  hunt = { ...hunt, ended: true };
  if (why(c({})) !== '') out.push('CC-5 Open after the hunt ended is off: ' + why(c({})));
  hunt = undefined;
  const rows = CW.offerRows({ id: OID, item: C, offers: OFFERS });
  if (rows.length !== 3 || rows.some((x) => !x.head || /\{|undefined/.test(x.head + x.rule)) || !rows[2].trait || !/\./.test(rows[2].rule)) out.push('CC-2 the offer reads ' + JSON.stringify(rows));

  /* CC-3 */
  const open = (id) => LD.choicesFor(id).filter((x) => x[0].startsWith('open_')).length;
  if (open(C) !== 3 || open('bones') !== 0) out.push('CC-3 the open plans stand for ' + open(C) + ' on a cache and ' + open('bones') + ' on Bones');
  if (!LD.planBlock('bones', 'open_coin', null) || LD.planBlock(C, 'open_coin', null)) out.push('CC-3 planBlock reads the open plan wrong');
  if (BM.kindOf(C) !== 'rare') out.push('CC-3 a cache files as ' + BM.kindOf(C));
  rules = { loot: { [C]: 'open_coin' }, locked: [] };
  sent.length = 0;
  answers.push(ok(QUOTE), ok({ ok: true, version: 11, cache: QUOTE, opened: { item: C, n: 4, fee: 8240, coin: 6864, items: {}, pieces: [], left: 0, stored: { [OFFERS[0].item]: 2 } } }));
  const sc = { msg: '' };
  await LD.runDispatch(account, cs, sc, () => {});
  await settle();
  const many = sent.find((x) => x[0] === 'hr_cache_open_many');
  if ((sent[0] || [])[0] !== 'hr_cache_quote' || !many || many[1].p_item !== C || many[1].p_fee !== 2060 || sent.some((x) => x[0] === 'hr_loot_dispatch'))
    out.push('CC-3 Dispatch loot with a planned cache alone sent ' + JSON.stringify(sent.map((x) => x[0])));
  if (!/4.*Sent to Storage: /.test(sc.msg)) out.push('CC-7 a planned stack sent to Storage reads ' + JSON.stringify(sc.msg));
  if (!/4/.test(LD.openedWords([{ n: 4, coin: 6864 }]))) out.push('CC-3 the planned line reads ' + LD.openedWords([{ n: 4, coin: 6864 }]));
  /* CC-4 WHO A PIECE IS FOR (lane/cache-picks): a gear offer reads who it is an upgrade for, in the end card's words; coin and the Trait piece
     say none; with no company the rule is the offer's own */
  const sec = { name: 'Wren', equipment: { weapon: 'oak_staff' }, level: { xp: 1, level: 20, into: 0, need: 100 }, skills: {} };
  const wren = { slot: 1, status: 'ready', read: (k) => sec[k], record: { residue: {} } };
  const rowsFor = CW.offerRows({ id: OID, item: C, offers: OFFERS }, null, [wren]);
  if (!/^Upgrade for Wren · /.test(rowsFor[0].rule)) out.push('CC-4 the adept belt reads ' + JSON.stringify(rowsFor[0].rule) + ', not who it is for');
  if (rowsFor.slice(1).some((r) => /Wren/.test(r.rule))) out.push('CC-4 coin or the Trait piece names a hero: ' + JSON.stringify(rowsFor.slice(1).map((r) => r.rule)));
  if (/Wren/.test(CW.offerRows({ id: OID, item: C, offers: OFFERS }, null)[0].rule)) out.push('CC-4 a hero is named with no company');
  /* CC-5 (live play v0.3.36): a Keep that took the last of a cache left "Saving…" in a panel that closed under it. The panel stays while its own
     press is out or its answer stands, and closes with neither; a sealed cache's tooltip names opening it, not only the shop */
  const stays = (sc2, qty, standing) => SD.cacheStays({ cache: { id: C }, msgAt: 'cache', pending: false, msg: '', ...sc2 }, new Map(qty), standing);
  if (!stays({ pending: true, msg: 'Saving…' }, [], null) || !stays({ msg: 'You kept 2,060 gp.' }, [], null)) out.push('CC-5 the panel closes under its own press\'s words');
  if (stays({}, [], null) || stays({ msgAt: 'pick:' + C, msg: 'x' }, [], null)) out.push('CC-5 the panel stays with the cache gone and nothing of its own to say');
  if (!stays({}, [[C, 1]], null) || !stays({}, [], C)) out.push('CC-5 the panel closes on a cache still held or an offer standing');
  const uses = IL.usesOf(C);
  if (!uses.some((x) => /\b3\b/.test(x)) || uses.includes('Sell it at the shop')) out.push('CC-5 a sealed cache is used for ' + JSON.stringify(uses));
  /* CC-6: a fresh session (a reload) over the server's standing offer */
  {
    const door = async (answer) => {
      const cs6 = { slot: 0, status: 'ready', record: { version: 7 }, now: () => now, read: () => undefined };
      let n = 0, paints = 0;
      const st6 = { cs: cs6, account: { server: { rpc: async () => { n++; return answer; } } }, sc: {} }, ctx6 = { refresh: () => { paints++; } };
      const first = CW.standingOffer(st6, ctx6);
      await settle();
      const then = CW.standingOffer(st6, ctx6);
      await settle();
      return { first, then, n, paints };
    };
    const back = await door(ok(OPEN));
    if (back.first !== null || back.then !== C || back.n !== 1 || !back.paints) out.push('CC-6 after a reload the bag reads the standing offer as ' + JSON.stringify(back));
    const none = await door({ ok: false, error: 'rate_limited' });
    if (none.then !== null || none.n !== 1) out.push('CC-6 a refused read is asked again at once by the bag: ' + JSON.stringify(none));
  }
  return out;
}

const SG = 'src/session/ground-caches.js', CW = 'src/shell/windows/inventory/cache.js', LD = 'src/shell/loot-dispatch.js';
const SD = 'src/shell/windows/inventory/slot-doors.js', IL = 'src/shell/item-lore.js';
const MUTANTS = [
  ['CC-8 a pile is asked at no fee', 'src/session/ground-caches.js', "rpc('hr_cache_open_best', { p_slot: cs.slot, p_item: item, p_fee: c.fee,", "rpc('hr_cache_open_best', { p_slot: cs.slot, p_item: item, p_fee: 0,"],
  ['a reload never asks for the standing offer', CW, 'if (!c.q && st.account)', 'if (!c.q && !c.loading && !c.off && st.account)'],
  ['Open sends its own fee', SG, "'hr_cache_open', { p_slot: cs.slot, p_item: item, p_fee: c.fee,", "'hr_cache_open', { p_slot: cs.slot, p_item: item, p_fee: c.fee + 1,"],
  ['an ok answer is read again', SG, 'await cs.load(b);', 'await cs.load();'],
  ['the offer held only after the load', SG, [['HOLD.take(cs, KEY, b.cache, heldWords(cs));', ''], ['await cs.load(b);', 'await cs.load(b); HOLD.take(cs, KEY, b.cache, heldWords(cs));']]],
  ['the answer\'s quote is dropped', SG, 'HOLD.take(cs, KEY, b.cache, heldWords(cs));', ''],
  ['a refusal\'s quote is dropped', SG, 'HOLD.take(cs, KEY, b.quote, heldWords(cs));', ''],
  ['a place past the offer', SG, '|| n >= q.offer.offers.length', ''],
  ['on while the ask is out', CW, "if (c.loading) return t('sinks.asking');", ''],
  ['on after a refusal', CW, 'if (c.off || !c.q) return refusalWords(c.why, VERB);', ''],
  ['on for a cache not listed', CW, "if (!c.q.caches[item]) return refusalWords('no_cache', VERB);", ''],
  ['on over a standing offer', CW, "if (c.q.offer) return t('sinks.cache_other', { cache: itemName(c.q.offer.item) });", ''],
  ['on past the day', CW, "if (c.q.day.max !== null && c.q.day.done >= c.q.day.max) return refusalWords('cache_day_cap', VERB);", ''],
  ['on with the purse short', CW, 'if (purseShort(st.cs, c.q.caches[item].fee)) return needGoldWords(c.q.caches[item].fee);', ''],
  ['the open plans on every item', LD, '(c) => !c[3] || !!cacheGroundOf(id)', '(c) => true'],
  ['a gear offer names no hero', CW, "const forWho = o.kind === 'gear' && heroes && heroes.length ? lootForWords(lootFor(heroes, o.item)) : '';", "const forWho = '';"],
  ['on during a hunt', CW, 'if (outHunting(st.cs)) return refusalWords(\'hunt_open\', VERB);', ''],
  ['the panel closes under its own words', SD, " || (sc.msgAt === 'cache' && (sc.pending || !!sc.msg))", ''],
  ['a cache\'s tooltip never names opening', IL, "  if (cacheGroundOf(id)) out.push(t('item.cache_open', { count: CACHE.offers }));\n", ''],
  ['a pick in Storage is not said', CW, ', storedWords(r.stored)].filter', '].filter'],
  ['a planned stack in Storage is not said', LD, ', storedWords(r.stored)].filter', '].filter'],
  ['a planned stack\'s Storage part is read beside the answer', SG, 'isObj(b.opened) ? b.opened.stored : b.stored', 'b.stored'],
  ['the answer\'s Storage part is dropped', SG, '      return { ok: true, took: offerOf(b.took), opened: isObj(b.opened) ? b.opened : null, stored: storedOf(b) };', '      return { ok: true, took: offerOf(b.took), opened: isObj(b.opened) ? b.opened : null, stored: [] };'],
  ['Dispatch never opens', LD, 'const o = await (await cacheVerbs()).openPlanned(account, cs);', 'const o = { refused: null, opened: [] };'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/ground-caches-client.mjs', pure, mutants: MUTANTS,
  green: 'Ground caches in the browser: the server\'s quote read, Open off until it confirms, the item, the offer and the server\'s fee only, the open plans a cache\'s alone' });
