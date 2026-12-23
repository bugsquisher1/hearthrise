#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/shop-window-pure.mjs — THE SHOP'S BUY ROWS SAY THE SERVER'S GATES, ITS SELL ROWS THE STORE'S DAY, AND A REFUSED PRESS NEVER LEAVES "PAID" STANDING (NODE).
//
//   node tests/shop-window-pure.mjs                    the rules
//   node tests/shop-window-pure.mjs --mutate           every planted defect must turn a rule RED
//   node tests/shop-window-pure.mjs --mutate --only <words>   only the mutants whose name holds <words>
//
// ci-step: client-guards | Shop window rules that need no browser (the server's seed gates on a Buy row, a refused press clears Paid)
// ci-run: node tests/shop-window-pure.mjs
// ci-run: node tools/mutant-gate.mjs node tests/shop-window-pure.mjs --mutate
//
// mutant-anchors: src/shell/windows/shop.js src/shell/party-outfit.js src/shell/next-buy.js src/shell/back-in-town.js src/session/item-sections.js src/shell/intent-words.js src/session/refusal.js src/shell/windows/inventory/state.js src/shell/windows/inventory/menu.js src/shell/piece-words.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// THE AUDIT (2026-11-29, tools/qa/audit-2026-11-29/RANKED.md R-14). Breaker BR1: a Farming 1 hero's Carrot Seed row said "Requires
// Farming 11 and plot tier 2" and its Buy was ON; the server sold it. The row's words were the client's own sum over src/data. Breaker
// BR3: after a press that bought nothing (Buy off, gold short) the last "Paid 1,500 gp." still stood on the Shop's line. The server half
// (1089-shop-seed-gate.sql, the edge's offer_locked) is tests/shop-seed-gate.mjs; here, the client's half, which mirrors it:
//   SH-1  THE READER KEEPS THE SERVER'S NEEDS: shopOf carries a row's `needs` as the server sent them ({ need, have } a gate); a row
//         with none (or an empty object) needs nothing; a malformed one reads SHUT (the server refuses it whatever the screen says)
//   SH-2  A ROW THE SERVER HOLDS SHUT IS OFF, WITH ITS WORDS: "Requires Farming 11 and plot tier 2" (each gate alone too) on the row and
//         as its Buy's why, whatever the purse holds; a row it sends no need for is judged by the purse alone ("Need 40 gp more"); the
//         window computes no gate of its own (it reads no crop or plot-tier table)
//   SH-3  A PRESS ON AN OFF BUY REPLACES THE ANSWER (BR3): its why takes the Shop's line where "Paid 1,500 gp." stood; a press on a Buy
//         that is on, or while a press is out, leaves the line to the click; the Shop listens for the press a disabled button still gets
//   SH-4  THE SERVER'S REFUSAL SAYS THE SAME LABEL AND CLEARS THE SUCCESS: offer_locked reads the row's words from its `needs`,
//         offer_not_served its own label, through refusalOf and runIntent, in place of "Paid"
//   SH-5  A BUY PRESSED WHILE ANOTHER IS OUT GOES AFTER IT (QA pass 16 B): another row's press (its button off for that press only) is held
//         and sent once the first is answered; the same row's second press (a double-click's rest) buys nothing
//   SH-6  A SELL NEVER PROMISES MORE THAN THE STORE'S DAY PAYS (N-17, 1288-store-day-budget.sql; the server's half is tests/store-day-budget.mjs):
//         a town good's press names the count and gold the day still buys ("Sell 16 for 96 gp" of 40) and is off with its why once it buys not one;
//         a good no town job makes sells whole; the question is that same count, and a day another hero spent meanwhile drops it unsent; the
//         bag's question and its menu's Sell now say the same. The why names the gold left while there is some: a dear stack is cut first
//   SH-8  ONE PRESS OUTFITS THE PARTY (src/shell/party-outfit.js): each hero's own next pieces, weapons first, inside the purse and the server's
//         30 calls a minute, each bought by its own hero at the price shown; the first refusal stops it and is the answer
//   SH-9  WHAT IS PAID FOR GOES ON, a tie with a piece of the bag's or not
//   SH-10 the end card names the party's gear before the House, never its small change
//   SH-11 a Signature's row says what it does
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

const CARROT = { offer: 'supply.carrot_seed', item: 'carrot_seed', kind: 'seed', price: 15 };
const BOTH = { farming: { need: 11, have: 1 }, plot_tier: { need: 2, have: 1 } };

async function pure(base) {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const { shopOf } = await imp('src/session/item-sections.js');
  const { buyFacts, sellFacts, renderShop, scratchOf } = await imp('src/shell/windows/shop.js');
  const { confirmFor, confirmWords } = await imp('src/shell/windows/inventory/state.js'), { menuHtml } = await imp('src/shell/windows/inventory/menu.js');
  const { runIntent, refusalText } = await imp('src/shell/intent-words.js');
  const { refusalOf } = await imp('src/session/refusal.js');
  const csOf = (shop) => ({ read: (k) => (k === 'shop' ? shop : undefined) });

  /* SH-1 the section reader */
  const read = shopOf(csOf({ offers: [{ ...CARROT, needs: BOTH }, { ...CARROT, offer: 'supply.turnip_seed', item: 'turnip_seed', price: 8 },
    { ...CARROT, offer: 'supply.wheat_seed', item: 'wheat_seed', needs: {} }, { ...CARROT, offer: 'supply.potato_seed', item: 'potato_seed', needs: 'farming' }], bids: {} }));
  const row = (id) => (read ? read.offers.find((o) => o.item === id) : null) || {};
  const carrot = row('carrot_seed').needs;
  if (!carrot || !carrot.farming || carrot.farming.need !== 11 || carrot.farming.have !== 1 || !carrot.plot_tier || carrot.plot_tier.need !== 2)
    fails.push('SH-1 the carrot\'s server needs read ' + JSON.stringify(carrot));
  if (row('turnip_seed').needs !== null || row('wheat_seed').needs !== null) fails.push('SH-1 a row with no needs reads ' + JSON.stringify([row('turnip_seed').needs, row('wheat_seed').needs]));
  if (!row('potato_seed').needs) fails.push('SH-1 a malformed needs reads as open: ' + JSON.stringify(row('potato_seed').needs));

  /* SH-2 the row's facts */
  const rich = buyFacts({ ...CARROT, needs: BOTH }, 1, 1000000);
  if (rich.need !== 'Requires Farming 11 and plot tier 2' || rich.off !== true || rich.why !== rich.need)
    fails.push('SH-2 a row the server holds shut, purse full, reads ' + JSON.stringify(rich));
  const tierOnly = buyFacts({ ...CARROT, needs: { plot_tier: { need: 2, have: 1 } } }, 1, 1000000);
  const farmOnly = buyFacts({ ...CARROT, needs: { farming: { need: 11, have: 4 } } }, 1, 1000000);
  if (tierOnly.why !== 'Requires plot tier 2' || farmOnly.why !== 'Requires Farming 11' || !tierOnly.off || !farmOnly.off)
    fails.push('SH-2 one gate alone reads ' + JSON.stringify([tierOnly, farmOnly]));
  const poor = buyFacts({ ...CARROT, needs: null }, 2, 10);
  const open = buyFacts({ ...CARROT, needs: null }, 2, 30);
  if (poor.need !== '' || poor.off !== true || poor.why !== 'Need 20 gp more' || open.off !== false || open.why !== null || open.need !== '')
    fails.push('SH-2 a row the server sells reads ' + JSON.stringify({ poor, open }));
  const shopSrc = readFileSync(join(base, 'src/shell/windows/shop.js'), 'utf8');
  if (/data\/gathering\.js|core\/farm\.js|farm-sections\.js|requiredPlotLevel|tradeLevelOf/.test(shopSrc))
    fails.push('SH-2 the Shop window works out a planting gate of its own (it reads the crop or plot-tier tables)');

  /* SH-3 a press on an off Buy (renderShop.act with the paint stubbed: the line is the scratch's) */
  const realPatch = renderShop.patch;
  let painted = 0;
  renderShop.patch = () => { painted++; };
  try {
    const cs = csOf(null);
    const ctx = { character: cs, doc: null };
    const sc = scratchOf(cs);
    const press = (el) => renderShop.act(ctx, {}, 'buy', { type: 'pointerdown' }, el);
    const button = (disabled, why) => ({ disabled, getAttribute: (k) => (k === 'data-off-why' ? why : null) });
    if (!Array.isArray(renderShop.events) || !renderShop.events.includes('pointerdown'))
      fails.push('SH-3 the Shop does not listen for the press a disabled button still gets: ' + JSON.stringify(renderShop.events));
    sc.msg = 'Paid 1,500 gp.';
    press(button(true, 'Need 187 gp more'));
    if (sc.msg !== 'Need 187 gp more' || !painted) fails.push('SH-3 a press on an off Buy leaves the line ' + JSON.stringify(sc.msg) + ' (painted ' + painted + ')');
    sc.msg = 'Paid 1,500 gp.';
    press(button(false, null));
    if (sc.msg !== 'Paid 1,500 gp.') fails.push('SH-3 a press on a Buy that is on wrote the line ' + JSON.stringify(sc.msg));
    sc.pending = true; sc.msg = 'Buying…';
    press(button(true, null));
    if (sc.msg !== 'Buying…') fails.push('SH-3 a press while one is out wrote the line ' + JSON.stringify(sc.msg));
    sc.pending = false; sc.msg = '';
  } finally { renderShop.patch = realPatch; }

  /* SH-5 (QA pass 16 B: a second Buy a second after the first bought nothing and said nothing) another row's Buy, pressed while one is out
     (its button off for that press only), goes once the first is answered; the same row's second press (a double-click's rest) buys nothing */
  /* (the paint stays stubbed: an answer's line ages on a timer that repaints after this returns, and this copy of the module draws nothing) */
  renderShop.patch = () => {};
  {
    const offers = ['a', 'b'].map((k) => ({ ...CARROT, offer: 'supply.' + k, item: k + '_seed', needs: null }));
    const sent = [];
    const cs = Object.assign(csOf({ offers, bids: {} }), { edgeIntent: (verb, f) => { sent.push(f.offer); return new Promise((ok) => setTimeout(() => ok({ ok: true }), 40)); } });
    const ctx = { character: cs, doc: null };
    const sc = scratchOf(cs);
    const el = (offer, disabled) => ({ disabled, getAttribute: (k) => (k === 'data-offer' ? offer : null) });
    const settled = async (n) => { for (let i = 0; i < 60 && (sent.length < n || sc.pending); i++) await new Promise((ok) => setTimeout(ok, 10)); };
    /* a double-click on one Buy: its second press lands on the button the first turned off */
    renderShop.act(ctx, {}, 'buy', { type: 'click' }, el('supply.a', false));
    renderShop.act(ctx, {}, 'buy', { type: 'pointerdown' }, el('supply.a', true));
    await settled(2);
    if (sent.join() !== 'supply.a') fails.push('SH-5 a double-click on one Buy sent ' + JSON.stringify(sent));
    /* a Buy, then another row's a moment later */
    sent.length = 0;
    renderShop.act(ctx, {}, 'buy', { type: 'click' }, el('supply.a', false));
    renderShop.act(ctx, {}, 'buy', { type: 'pointerdown' }, el('supply.b', true));
    await settled(2);
    if (sent.join() !== 'supply.a,supply.b' || sc.pending || sc.msg !== 'Bought.') fails.push('SH-5 a Buy, then another row\'s a moment later, sent ' + JSON.stringify(sent) + ' and the line reads ' + JSON.stringify(sc.msg));
  }

  /* SH-6 the store's day for town goods, as the Sell tab's rows and its question say it */
  {
    const bids = { iron_bar: 6, copper_ore: 1, rat_tail: 1 }, inventory = { iron_bar: 40, copper_ore: 1200, rat_tail: 3 };
    const at = (left) => ({ read: (k) => (k === 'now' ? '2026-12-17T10:00:00.000Z' : k === 'shop' ? { offers: [], bids, store: { limit: 12931, left, goods: ['copper_ore', 'iron_bar'] } } : undefined) });
    const says = (left) => { const shop = shopOf(at(left)); return Object.entries(inventory).map(([id, qty]) => { const f = sellFacts({ id, qty }, false, shop); return [f.words, f.off, f.why]; }); };
    const limit = (n) => (n ? 'Town goods limit: ' + n + ' gp left today' : 'Town goods limit reached today'), got = [says(100), says(5), says(0)];
    const want = [[['Sell 16 for 96 gp', false, null], ['Sell 100 for 100 gp', false, null], ['Sell for 3 gp', false, null]],
      [[limit(5), true, limit(5)], ['Sell 5 for 5 gp', false, null], ['Sell for 3 gp', false, null]],
      [[limit(0), true, limit(0)], [limit(0), true, limit(0)], ['Sell for 3 gp', false, null]]];
    if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('SH-6 with 100, 5 and 0 gold of the day left the Sells read ' + JSON.stringify(got));
    const lock = sellFacts({ id: 'iron_bar', qty: 40 }, true, shopOf(at(0)));
    if (lock.words !== 'Locked' || lock.off !== true) fails.push('SH-6 a locked stack reads ' + JSON.stringify(lock));
    /* the bag's own question, and its menu's Sell now */
    const bag = (left) => ({ cs: at(left), items: Object.entries(inventory).map(([id, qty]) => ({ id, qty })), shop: shopOf(at(left)), rules: { locked: new Set(), loot: {} }, eq: {}, bar: null, sc: { sel: new Set(), pending: false } });
    const ask = (left, ids) => confirmWords(bag(left), confirmFor(bag(left), ids, 'Sell')), menu = (left) => /data-hs-act="m-sell" disabled>[^<]*<\/button><small[^>]*>([^<]*)</.exec(menuHtml({}, bag(left), 'iron_bar'));
    const asks = [ask(100, ['iron_bar']), ask(5, ['iron_bar']), ask(0, ['iron_bar']), ask(5, ['iron_bar', 'rat_tail']), menu(100), (menu(5) || [])[1], (menu(0) || [])[1]];
    if (JSON.stringify(asks) !== JSON.stringify([['Sell Iron Bar ×16?', limit(100)], [limit(5)], [limit(0)], ['Sell Rat Tail ×3?', limit(5)], null, limit(5), limit(0)])) fails.push('SH-6 the bag asks and its menu says ' + JSON.stringify(asks));
    const sent = [];
    let left = 100;
    const cs = { read: (k) => (k === 'inventory' ? inventory : at(left).read(k)), edgeIntent: (verb, f) => { sent.push([verb, f.lines]); return Promise.resolve({ ok: true, receipt: {} }); } };
    const ctx = { character: cs, doc: null }, sc = scratchOf(cs), el = (id) => ({ disabled: false, getAttribute: (k) => (k === 'data-item' ? id : null) });
    renderShop.act(ctx, {}, 'sell', { type: 'click' }, el('iron_bar'));
    const asked = sc.confirm && JSON.stringify([sc.confirm.lines, sc.confirm.total]);
    left = 60;
    renderShop.act(ctx, {}, 'confirm-yes', { type: 'click' }, el(null));
    if (asked !== '[[{"item":"iron_bar","qty":16}],96]' || sent.length || sc.confirm) fails.push('SH-6 a Sell asks ' + asked + '; with another hero\'s sale since, its yes sent ' + JSON.stringify(sent) + ' and the question is ' + JSON.stringify(sc.confirm));
    renderShop.act(ctx, {}, 'sell', { type: 'click' }, el('iron_bar'));
    renderShop.act(ctx, {}, 'confirm-yes', { type: 'click' }, el(null));
    await new Promise((ok) => setTimeout(ok, 20));
    if (JSON.stringify(sent) !== '[["vendor_sell_many",[{"item":"iron_bar","qty":10}]]]') fails.push('SH-6 asked again, the yes sent ' + JSON.stringify(sent));
  }

  /* SH-7 SPARE FOR THE WHOLE ACCOUNT (playtest 2026-12-18): the Shop's press and the end card's row read every open hero, so a helmet another hero
     would wear is never in the tank's sale (loot-for.js spareOf, its rule tests/gear-cuts.mjs GC-7) */
  {
    const { townStepsOf } = await imp('src/shell/back-in-town.js');
    const skills = { defense: { level: 15, xp: 0 }, melee: { level: 15, xp: 0 }, magic: { level: 15, xp: 0 } }, level = { xp: 1, level: 15, into: 0, need: 100 };
    const hero = (slot, env) => ({ slot, status: 'ready', record: { residue: {} }, read: (k) => ({ skills, level, state: { gold: 5 }, bag_rules: { locked: [], loot: {} }, ...env })[k] });
    const tank = hero(0, { name: 'Hollis', equipment: { weapon: 'iron_sword', helmet: 'iron_helm' }, inventory: { apprentice_helmet: 1, bronze_helm: 1 }, shop: { offers: [], bids: { apprentice_helmet: 9, bronze_helm: 10 } } });
    const bram = hero(1, { name: 'Bram', equipment: { weapon: 'bronze_sword', body: 'bronze_platebody' }, inventory: {} });
    const press = (peers) => { renderShop.act({ character: tank, doc: null, peers: () => peers }, {}, 'sell-spare', { type: 'click' }, { getAttribute: () => null }); const c = scratchOf(tank).confirm; return c ? c.lines.map((l) => l.item).join() : ''; };
    /* ...and the hood, another weight's of an older tier, goes with it (lane/hunt-drops, 2026-12-20) */
    if (press([tank]) !== 'apprentice_helmet,bronze_helm') fails.push('SH-7 the tank alone sells ' + press([tank]));
    scratchOf(tank).confirm = null;
    if (press([tank, bram]) !== 'apprentice_helmet') fails.push('SH-7 with a bare-headed plate hero open the Shop sells ' + press([tank, bram]));
    const { spareNames } = await imp('src/shell/windows/shop.js');
    const asked = [spareNames(['bronze_helm', 'leather_boots'].map((item) => ({ item }))), spareNames(['bronze_helm', 'leather_boots', 'bronze_boots', 'iron_helm', 'iron_boots', 'iron_sword'].map((item) => ({ item })))].join(' | ');
    if (asked !== 'Bronze Helm and Leather Boots. | Bronze Helm, Leather Boots, Bronze Boots, Iron Helm and 2 more.') fails.push('SH-7 the spare question names ' + asked);
    const { rulesOf } = await imp('src/session/item-sections.js');
    const row = (townStepsOf(tank, new Map(), [], null, undefined, [tank, bram]).steps.find((x) => x.id === 'spare') || {}).lines || [];
    if (rulesOf(tank) && row.map((l) => l.item).join() !== 'apprentice_helmet') fails.push('SH-7 the end card sells ' + JSON.stringify(row));
    if (!rulesOf(tank)) fails.push('SH-7 CONTROL: the tank\'s item rules are not read');
  }

  /* SH-4 the server's refusal of the same press */
  const locked = refusalText(refusalOf({ ok: false, status: 409, body: { ok: false, verb: 'shop_buy', error: 'offer_locked', offer: CARROT.offer, needs: BOTH } }));
  const unserved = refusalText(refusalOf({ ok: false, status: 409, body: { ok: false, verb: 'shop_buy', error: 'offer_not_served', offer: CARROT.offer } }));
  if (locked !== 'Requires Farming 11 and plot tier 2' || unserved !== 'Not sold here') fails.push('SH-4 the server\'s refusals read ' + JSON.stringify({ locked, unserved }));
  const sc4 = { pending: false, msg: 'Paid 15 gp.' };
  await runIntent(sc4, () => {}, async () => refusalOf({ ok: false, status: 409, body: { ok: false, verb: 'shop_buy', error: 'offer_locked', needs: { plot_tier: { need: 2, have: 1 } } } }), 'Buying…', () => 'Paid 15 gp.');
  if (sc4.msg !== 'Requires plot tier 2') fails.push('SH-4 a refused buy leaves the line ' + JSON.stringify(sc4.msg));

  /* SH-8 ONE PRESS OUTFITS THE PARTY (playtest loop 4: 24 buys for four heroes, and the wrong weapon among five like buttons) */
  const O = await imp('src/shell/party-outfit.js'), NB = await imp('src/shell/next-buy.js');
  const piece = (id, slot, gold, replaces) => ({ id, slot, gold, offer: 'gear.' + id, replaces: replaces || null });
  const party = [{ slot: 2, name: 'Wrenna', picks: [piece('longbow', 'weapon', 21000, 'short_bow'), piece('copper_studs', 'earrings', 90)] },
    { slot: 0, name: 'Piet', picks: [piece('iron_sword', 'weapon', 21000, 'bronze_sword'), piece('leather_gloves', 'gloves', 120), piece('bronze_belt', 'belt', 165, 'rope_belt')] }];
  const all = O.outfitPlan(party, 60000), tight = O.outfitPlan(party, 21700);
  if (!all || all.total !== 42375 || all.left !== 17625 || all.buys.length !== 5 || all.names.join() !== 'Wrenna,Piet') fails.push('SH-8 the party\'s five pieces read ' + JSON.stringify(all));
  if (all && all.buys.map((b) => b.slot + ':' + b.id).join() !== '2:longbow,2:copper_studs,0:iron_sword,0:leather_gloves,0:bronze_belt') fails.push('SH-8 each hero\'s buys go to that hero: ' + JSON.stringify(all.buys));
  if (!tight || tight.buys.map((b) => b.id).join() !== 'longbow,copper_studs' || tight.left !== 610) fails.push('SH-8 a purse for one weapon buys ' + JSON.stringify(tight));
  if (O.outfitPlan(party, 600) !== null || O.outfitPlan(party, null) !== null) fails.push('SH-8 one piece, or an unread purse, still offers a party buy');
  const many = O.outfitPlan([{ slot: 0, name: 'A', picks: Array.from({ length: 40 }, (_, k) => piece('p' + k, 's' + k, 1)) }], 2000);
  if (!many || many.buys.length > 24) fails.push('SH-8 one press sends ' + (many && many.buys.length) + ' buys, past the server\'s 30 a minute');
  /* ...the picks are the plan every Equip press uses, at the server's price and offer, never one the bag holds */
  const kit = { purse: 1000, level: 5, skills: {}, equipment: {}, prefer: 'medium', chosen: null, pieces: null, bag: [],
    shop: { offers: [{ offer: 'equip.leather_gloves', item: 'leather_gloves', kind: 'gear', price: 120 }, { offer: 'equip.copper_studs', item: 'copper_studs', kind: 'gear', price: 90 }, CARROT] } };
  const two = NB.gearPicks(kit), held = NB.gearPicks(Object.assign({}, kit, { bag: [{ id: 'leather_gloves', qty: 1 }] }));
  if (two.map((p) => p.offer + ':' + p.gold).sort().join() !== 'equip.copper_studs:90,equip.leather_gloves:120' || held.some((p) => p.id === 'leather_gloves')) fails.push('SH-8 the picks read ' + JSON.stringify([two, held].map((l) => l.map((p) => p.id))));
  /* ...the press: each hero's own shop_buy at the price shown, one at a time; a refusal stops the buying and is the answer */
  const sent = [], hero = (slot, no) => ({ slot, read: () => undefined, edgeIntent: async (verb, a) => { sent.push(slot + ' ' + verb + ' ' + a.offer + ' ' + a.qty + ' ' + a.shown); return no && a.offer === no ? { ok: false, error: 'not_enough_gold' } : { ok: true }; } });
  const press = async (no) => { sent.length = 0; const me = hero(2, no), sc = { pending: false, msg: '' }; const r = await O.outfitPress({ account: null, peers: () => [me, hero(0, no)] }, me, sc, () => {}, all); return { r, msg: sc.msg, sent: sent.filter((x) => / shop_buy /.test(x)) }; };
  const good = await press(null), cut = await press('gear.iron_sword');
  if (good.sent.join('|') !== all.buys.map((b) => b.slot + ' shop_buy ' + b.offer + ' 1 ' + b.gold).join('|') || !good.r.ok || !/Gear bought and equipped: 5, for 42,375 gp/.test(good.msg)) fails.push('SH-8 the press sent ' + JSON.stringify(good));
  if (cut.r.ok || cut.sent.length !== 3 || !cut.msg || /bought/.test(cut.msg)) fails.push('SH-8 a refused piece: ' + JSON.stringify(cut));

  /* SH-9 WHAT IS PAID FOR GOES ON (played 2026-12-23: 15,000 gp of gloves stayed in the bag beside a rival pair): two capes that trade off leave
     the slot to the player on a plain Equip upgrades, never after the press that bought one of them */
  {
    const { upgradeOf } = await imp('src/shell/widgets/upgrade-line.js');
    const skills = { defense: { level: 20, xp: 0 }, melee: { level: 20, xp: 0 }, magic: { level: 20, xp: 0 }, ranged: { level: 20, xp: 0 } }, env = { name: 'Piet', skills, level: { xp: 1, level: 20, into: 0, need: 100 },
      equipment: { weapon: 'iron_sword', cape: 'woolen_cloak' }, inventory: { grayjaws_ruff: 1, mossback_cloak_focus_1: 1 } };
    const verbs = [], h = { slot: 0, status: 'ready', record: { residue: {} }, read: (k) => env[k], edgeIntent: async (v, a) => { verbs.push([v, a]); return { ok: true }; } };
    if (upgradeOf(h).ops.cape || !upgradeOf(h).choices.some((c) => c.slot === 'cape')) fails.push('SH-9 CONTROL: the two capes are no tie: ' + JSON.stringify(upgradeOf(h)));
    const buy = { slot: 0, at: 'cape', offer: 'equip.mossback', id: 'mossback_cloak_focus_1', gold: 15000 };
    await O.outfitPress({ account: null, peers: () => [h] }, h, { pending: false, msg: '' }, () => {}, { buys: [buy], total: 15000 });
    const on = (verbs.find((v) => v[0] === 'equip') || [])[1];
    if (!on || on.equip.cape !== 'mossback_cloak_focus_1') fails.push('SH-9 the piece paid for was not put on: ' + JSON.stringify(verbs));
    /* ...and the Shop sells nothing for a slot a free Rare is about to take */
    env.state = { gold: 1000 }; env.inventory = {}; env.equipment = {}; env.shop = { offers: [{ offer: 'equip.leather_gloves', item: 'leather_gloves', kind: 'gear', price: 120 }], bids: {} };
    const free = NB.gearPicksOf(h, { ops: {}, wear: [] }).map((p) => p.id).join(), rare = NB.gearPicksOf(h, { ops: {}, wear: [{ slot: 'gloves', piece: 'r1' }] }).length;
    if (free !== 'leather_gloves' || rare !== 0) fails.push('SH-9 beside a free Rare for the slot the Shop still sells one: ' + JSON.stringify([free, rare]));
  }

  /* SH-10 THE PARTY'S GEAR BEFORE THE HOUSE (played 2026-12-23: "Next buy: House (26,000 gp)" at 755,952 gp with 24 upgrades on the shelf, each
     too cheap beside the purse to be named alone) */
  {
    const { buyOf } = await imp('src/shell/back-in-town.js');
    const offers = [['bronze_helm', 9000], ['bronze_platebody', 9000], ['bronze_boots', 9000], ['bronze_belt', 9000]].map(([item, price]) => ({ offer: 'equip.' + item, item, kind: 'gear', price }));
    const skills = { defense: { level: 10, xp: 0 }, melee: { level: 10, xp: 0 } };
    const four = (gold) => [0, 1].map((slot) => ({ slot, status: 'ready', record: { residue: {} }, read: (k) => ({ name: ['Piet', 'Orla'][slot], skills, level: { xp: 1, level: 10, into: 0, need: 100 },
      equipment: { weapon: 'practice_sword' }, inventory: {}, state: { gold }, shop: { offers, bids: {} },
      home: { tier: 0, tiers: [{ offer: 'property.house', tier: 1, name: 'House', need: 0, gold: 26000, items: {}, owned: false }], rooms: [] }, hall_works: { owned: 0, count: 5, open: false, next: null } })[k] }));
    const at = (gold) => { const p = four(gold); return buyOf(p[0], { ops: {}, wear: [] }, p) || {}; };
    const rich = at(400000), vast = at(40000000);
    if (rich.kind !== 'outfit' || rich.title !== 'Next buy: Upgrades for your party (72,000 gp)' || !rich.place || rich.place.kind !== 'shop') fails.push('SH-10 the card names ' + JSON.stringify(rich));
    if (vast.kind === 'outfit') fails.push('SH-10 small change holds the line at 40,000,000 gp: ' + JSON.stringify(vast));
  }

  /* SH-11 A SIGNATURE SAYS WHAT IT DOES wherever a find or a fit is listed (played 2026-12-23: Quarry Chain's row named no effect) */
  {
    const { ruleWords } = await imp('src/shell/piece-words.js'), chain = { id: 'p1', base: 'iron_belt', traits: [], signature: 'quarry_chain' };
    if (!/take 10% less damage/.test(ruleWords(chain)) || ruleWords({ id: 'p2', base: 'iron_belt', traits: [] }) !== '') fails.push('SH-11 the rule reads ' + JSON.stringify(ruleWords(chain)));
    const says = [['src/shell/windows/hunt-summary-lines.js', 'ruleWords(x.p)'], ['src/shell/windows/away.js', 'ruleWords(p)'], ['src/shell/windows/inventory/doll.js', 'traitWords(p) || ruleWords(p)']];
    for (const [f, call] of says) if (!readFileSync(join(base, f), 'utf8').includes(call)) fails.push('SH-11 ' + f + ' lists a Signature with no effect');
  }

  return fails;
}

const MUTANTS = [
  /* SH-9 to SH-11 */
  ['a piece paid for stays in the bag beside a rival', 'src/shell/party-outfit.js', '    ops[b.at] = b.id;\n', ''],
  ['the Shop sells a piece for a slot a free Rare takes', 'src/shell/next-buy.js', '.filter((p) => !taken.has(p.slot))', ''],
  ['the House is named before the party\'s gear', 'src/shell/back-in-town.js', 'if (!all || !worthIt(purse)({ gold: all.total })) return buy;', 'if (buy) return buy;'],
  ['the party\'s small change holds the line', 'src/shell/back-in-town.js', 'if (!all || !worthIt(purse)({ gold: all.total })) return buy;', 'if (!all) return buy;'],
  ['a Signature names no effect', 'src/shell/piece-words.js', "SIGNATURES[p.signature].tip || ''", "''"],
  /* SH-8 */
  ['the party buy spends past the purse', 'src/shell/party-outfit.js', 'if (x.p.gold <= left && took.length', 'if (took.length'],
  ['one press sends more buys than the server takes', 'src/shell/party-outfit.js', 'BUYS_PER_PRESS = 24', 'BUYS_PER_PRESS = 99'],
  ['every piece is bought by the viewed hero', 'src/shell/party-outfit.js', 'const h = heroAt(b.slot);', 'const h = cs;'],
  ['a refusal does not stop the party buy', 'src/shell/party-outfit.js', "if (!r || !r.ok) return r || { ok: false, error: 'network' };\n    got.set(", "got.set("],
  ['a piece in the bag is bought again', 'src/shell/next-buy.js', 'fitsLevel(ITEMS[p.id], o.level) && !inBag(o, p.id));\n  /* POWER', 'fitsLevel(ITEMS[p.id], o.level));\n  /* POWER'],
  /* SH-7 */
  ['the Shop\'s spare reads the viewed hero alone', 'src/shell/windows/shop.js', "shop, ctx.peers && ctx.peers())", 'shop)'],
  ['the spare question names no piece', 'src/shell/windows/shop.js', "listWords(lines.map((l) => itemName(l.item)), 4) + '.'", "''"],
  ['the end card\'s spare reads its own hero alone', 'src/shell/back-in-town.js', 'spareOf(cs, bag || [], rules, shop, heroes)', 'spareOf(cs, bag || [], rules, shop)'],
  /* SH-1 */
  ['the reader drops the server\'s needs', 'src/session/item-sections.js', 'price: o.price, needs: needsOf(o.needs) });', 'price: o.price, needs: null });'],
  ['a malformed need reads as open', 'src/session/item-sections.js', '  if (!isObj(n)) return Object.freeze({ unread: Object.freeze({ need: null, have: null }) });', '  if (!isObj(n)) return null;'],
  /* SH-2 */
  ['a row the server holds shut keeps Buy on (BR1)', 'src/shell/windows/shop.js', 'off: !!need || short > 0,', 'off: short > 0,'],
  ['the why says only the gold', 'src/shell/windows/shop.js', "why: need || (short ? t('town.need_more', { short: gold(short) }) : null)", "why: (short ? t('town.need_more', { short: gold(short) }) : null)"],
  ['two gates read as one', 'src/shell/intent-words.js', "  if (level !== null && tier !== null) return t('shop.seed_needs_both', { level, tier });\n", ''],
  /* SH-3 */
  ['a press on an off Buy says nothing (BR3)', 'src/shell/windows/shop.js', '    if (why) { sc.msgAt = null; sayOff(sc, repaint, why); }', '    if (false) { sc.msgAt = null; sayOff(sc, repaint, why); }'],
  ['the Shop hears no press on a disabled button', 'src/shell/windows/shop.js', "renderShop.events = Object.freeze(['mouseover', 'mouseout', 'pointerdown']);", "renderShop.events = Object.freeze(['mouseover', 'mouseout']);"],
  ['the off press keeps the success line', 'src/shell/intent-words.js', '  if (sc.pending || !words) return false;\n  sc.msg = words;\n', '  if (sc.pending || !words) return false;\n'],
  ['a press on a Buy that is on writes the line', 'src/shell/windows/shop.js', "const why = (action === 'buy' || action === 'sell-piece') && el.disabled && !sc.pending ? el.getAttribute('data-off-why') : null;",
    "const why = (action === 'buy' || action === 'sell-piece') && !sc.pending ? el.getAttribute('data-off-why') || 'off' : null;"],
  /* SH-5 */
  ['another row\'s Buy while one is out is dropped', 'src/shell/windows/shop.js', "el.getAttribute('data-offer') !== sc.buying) sc.nextBuy = el.getAttribute('data-offer');", "el.getAttribute('data-offer') !== sc.buying) sc.nextBuy = null;"],
  ['a held Buy is never sent', 'src/shell/windows/shop.js', '      if (next) buyOffer(cs, sc, repaint, next);', '      void next;'],
  ['a double-click buys twice', 'src/shell/windows/shop.js', " && el.getAttribute('data-offer') !== sc.buying) sc.nextBuy", ') sc.nextBuy'],
  /* SH-6 */
  ['a Sell names the whole stack past the day', 'src/shell/windows/shop.js', 'const one = sellPlan([r], [r.id], saleTerms(null, shop)),', 'const one = sellPlan([r], [r.id], { ...saleTerms(null, shop), store: null }),'],
  ['a spent day leaves the Sell on', 'src/shell/windows/shop.js', '  if (!take) return { words: day, off: true, why: day };\n', ''],
  ['the line says the limit is reached with gold left', 'src/shell/intent-words.js', "(day && day.left > 0 ? t('shop.store_left', { gold: gold(day.left) }) : t('shop.store_spent'))", "t('shop.store_spent')"],
  ['the question asks the whole stack', 'src/shell/windows/shop.js', "sellPlan(items, [el.getAttribute('data-item')], saleTerms(rules, shop))", "sellPlan(items, [el.getAttribute('data-item')], { ...saleTerms(rules, shop), store: null })"],
  ['the yes sends a question the day no longer holds', 'src/shell/windows/shop.js', "saleMoved(sc.confirm, bagOf(cs) || [], shop ? shop.bids : null, shop ? shop.store : null)", "saleMoved(sc.confirm, bagOf(cs) || [], shop ? shop.bids : null, null)"],
  ['the bag\'s question hides what the day cut', 'src/shell/windows/inventory/state.js', "  if (!c.empty && p.short.length) lines.push(storeWords(day));\n", ''],
  ['the bag\'s menu leaves Sell now on', 'src/shell/windows/inventory/menu.js', "storeSpent(st.shop, id) ? storeWords(st.shop.store) : ''", "''"],
  ['the reader drops the store\'s day', 'src/session/item-sections.js', 'return { offers, bids, store: storeOf(cs, isObj(s.store) ? s.store.goods : null) };', 'return { offers, bids, store: null };'],
  /* SH-4 */
  ['offer_locked reads the fallback', 'src/shell/intent-words.js', "  if (r && r.error === 'offer_locked') return offerNeedWords(r.needs) || t('shop.offer_locked');\n", ''],
  ['the refusal drops the server\'s needs', 'src/session/refusal.js', '    needs: needsOf(b.needs),\n', ''],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/shop-window-pure.mjs', pure, mutants: MUTANTS,
  green: 'the Shop\'s Buy rows say the server\'s gates, a refused press clears Paid, a Buy pressed while another is out goes after it, and a Sell stays inside the store\'s day (SH-1 to SH-11)' })
  .then((code) => process.exit(code));
