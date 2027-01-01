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
// mutant-anchors: src/shell/windows/shop.js src/shell/party-outfit.js src/shell/next-buy.js src/shell/back-in-town.js src/session/item-sections.js src/shell/intent-words.js src/session/refusal.js src/shell/windows/inventory/state.js src/shell/windows/inventory/menu.js src/shell/time-offer-card.js src/shell/stat-names.js src/shell/windows/shop-iron/compare.js src/shell/windows/shop-iron/shelves.js src/shell/piece-words.js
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
//   SH-9  THE NEW INTERFACE'S SHELVES (critic 2026-12-21 P2-5): the gear stands as weapons, armor and jewelry; a Rare's line never says "Item Level 0";
//         a Rare's Sell asks first (the confirmation names it) and sends nothing on the press
//   SH-11 THE TOWN'S TIP on Extra Hunting Time says it in Services' own words under the new interface (town review T75)
//   SH-12 WHAT IS PAID FOR GOES ON, a tie with a piece of the bag's or not (v0.3.40 calls it SH-9)
//   SH-8  ONE PRESS OUTFITS THE PARTY (src/shell/party-outfit.js): each hero's own next pieces, weapons first, inside the purse and the server's
//         30 calls a minute, each bought by its own hero at the price shown; the first refusal stops it and is the answer
//   SH-13 the end card names the party's gear before the House, never its small change
//   SH-14 a Signature's row says what it does
//   SH-15 the coach's Shop tip weighs the party apart from the answer that is being drawn, one hero at a time, and answers in a row once (the freeze of 2026-12-31:
//         every answer held a slow page for up to 9 seconds)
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
  const { buyFacts, sellFacts, renderShop, scratchOf, pieceLine } = await imp('src/shell/windows/shop.js');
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
    const limit = (n) => (n ? 'Town goods limit: ' + n + ' gp left today' : 'Daily limit on town goods reached'), got = [says(100), says(5), says(0)];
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
  if (!many || many.buys.length !== 28) fails.push('SH-8 one press sends ' + (many && many.buys.length) + ' buys: a full Shop set for four is 28, and the server takes 30 a minute');
  /* ...the picks are the plan every Equip press uses, at the server's price and offer, never one the bag holds */
  const kit = { purse: 1000, level: 5, skills: {}, equipment: {}, prefer: 'medium', chosen: null, pieces: null, bag: [],
    shop: { offers: [{ offer: 'equip.leather_gloves', item: 'leather_gloves', kind: 'gear', price: 120 }, { offer: 'equip.copper_studs', item: 'copper_studs', kind: 'gear', price: 90 }, CARROT] } };
  const two = NB.gearPicks(kit), held = NB.gearPicks(Object.assign({}, kit, { bag: [{ id: 'leather_gloves', qty: 1 }] }));
  if (two.map((p) => p.offer + ':' + p.gold).sort().join() !== 'equip.copper_studs:90,equip.leather_gloves:120' || held.some((p) => p.id === 'leather_gloves')) fails.push('SH-8 the picks read ' + JSON.stringify([two, held].map((l) => l.map((p) => p.id))));
  /* ...nor one that lies in Storage or another hero's bag (tutorial reviews 2026-12-28: four weapons bought for 84,000 gp while four free ones lay in
     Storage): the owned one goes on, a better one in the Shop is still bought */
  let teamOf = null;
  {
    const skills = Object.fromEntries(['defense', 'melee', 'ranged', 'magic'].map((k) => [k, { level: 20, xp: 0 }]));
    const offers = [['iron_sword', 21000], ['leather_gloves', 120], ['copper_studs', 90]].map(([item, price]) => ({ offer: 'equip.' + item, item, kind: 'gear', price }));
    const fine = [{ offer: 'equip.leather_gloves_fine', item: 'leather_gloves_fine', kind: 'gear', price: 300 }], team = (bank, mate = {}, rows = offers) => [0, 1].map((slot) => { const env = { name: 'H' + slot, skills, level: { xp: 1, level: 12, into: 0, need: 100 }, equipment: { weapon: 'bronze_sword' }, inventory: Object.assign({}, slot ? mate : {}), bank,
      shop: { offers: rows, bids: {} }, wallet: { gold: 90000 }, gold: 90000, bag_rules: { locked: [], loot: {} }, state: { bank_cap: 40, gold: 90000 } }; return { slot, status: 'ready', record: { residue: {} }, read: (k) => env[k] }; });
    teamOf = team;
    const buys = (l) => O.outfitHeroes(l[0], l).map((h) => h.picks.map((p) => p.id).sort().join('+')).join('|');
    const bare = buys(team({})), stored = buys(team({ iron_sword: 2 })), one = buys(team({ iron_sword: 1 })), bag = buys(team({}, { iron_sword: 2 })), worse = buys(team({ leather_gloves: 2 }, {}, fine));
    /* a piece First Steps are about to give is not sold first: gloves with the first step, the rest of the Shop's set as before */
    const learning = (claimed) => { const l = team({}); for (const h of l) { const read = h.read; h.read = (k) => (k === 'quests' ? { led: true, claimed, open: [] } : read(k)); } return buys(l); };
    const first = learning([]), later = learning(['mill_cellar']);
    if (first.includes('leather_gloves') || !first.includes('copper_studs') || !later.includes('leather_gloves')) fails.push('SH-8 the party buy sells what First Steps are about to give: ' + JSON.stringify([first, later]));
    const none = 'copper_studs+leather_gloves', full = 'copper_studs+iron_sword+leather_gloves';
    if (bare !== full + '|' + full) fails.push('SH-8 CONTROL: two bare heroes are offered ' + bare);
    if (stored !== none + '|' + none || one.split('iron_sword').length !== 2 || bag !== none + '|' + none) fails.push('SH-8 a sword the account owns is bought again: ' + JSON.stringify({ stored, one, bag }));
    if (worse !== 'leather_gloves_fine|leather_gloves_fine') fails.push('SH-8 worse gloves in Storage keep the Shop\'s from the party: ' + worse);
    /* ...and the press puts the owned one on before it buys */
    const list = team({ iron_sword: 1 }), acts = [], said = { pending: false, msg: '' };
    for (const h of list) {
      h.moveStorage = async (item, n, way) => { acts.push(way + ' ' + item); const bank = h.read('bank'), bag = h.read('inventory'); bank[item] -= n; if (!bank[item]) delete bank[item]; bag[item] = (bag[item] || 0) + n; return { ok: true }; };
      h.edgeIntent = async (verb, a) => { acts.push(verb + ' ' + (a.offer || Object.values(a.equip || {}).join())); for (const [at, id] of Object.entries(a.equip || {})) { h.read('equipment')[at] = id; delete h.read('inventory')[id]; } return { ok: true }; };
    }
    const plan = O.outfitPlan(O.outfitHeroes(list[0], list).map((h) => Object.assign(h, { picks: h.picks.filter((p) => p.id !== 'iron_sword') })), 90000);
    await O.outfitPress({ account: null, character: list[0], peers: () => list }, list[0], said, () => {}, plan);
    if (acts.slice(0, 2).join('|') !== 'withdraw iron_sword|equip iron_sword' || acts.some((x) => x === 'shop_buy equip.iron_sword') || !/\nOwned Gear Equipped: 1$/.test(said.msg)) fails.push('SH-8 the press leaves the owned sword in Storage: ' + JSON.stringify([acts, said.msg]));
  }
  /* SH-15 */
  {
    const { outfitFact } = await imp('src/shell/coach-outfit.js'), list = teamOf({}), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let reads = 0, came = 0;
    const moved = [];   // whether the coach is asked to draw again: only when what the tip says is another
    for (const h of list) { const real = h.read; h.read = (k) => { if (k === 'inventory') { reads++; } return real(k); }; }
    const ask = () => outfitFact(list[0], list, (m) => { came++; moved.push(m); }), fresh = () => { for (const h of list) h.record = { residue: {} }; };
    ask();
    for (let i = 0; i < 60 && !came; i++) await wait(50);
    /* the page's idle moments, given one at a time: the bags each of them reads */
    const line = [], turns = [], idle = globalThis.requestIdleCallback;
    globalThis.requestIdleCallback = /** @type {any} */ ((fn) => line.push(fn));
    const give = (n) => { for (; n > 0 && line.length; n--) { const was = reads; line.shift()(); turns.push(reads - was); } };
    reads = 0; came = 0;
    for (let i = 0; i < 4; i++) { fresh(); ask(); }
    const drawn = reads;
    give(99);
    const got = ask(), want = O.outfitPlan(O.outfitHeroes(list[0], list), 90000);
    if (drawn !== 0) fails.push('SH-15 four answers read the bags ' + drawn + ' times while they are drawn');
    if (came !== 1) fails.push('SH-15 four answers in a row were weighed ' + came + ' times');
    if (turns.length < 7) fails.push('SH-15 two heroes were weighed in ' + turns.length + ' moment(s): ' + JSON.stringify(turns));
    if (!got || !want || got.pieces !== want.buys.length || got.total !== want.total) fails.push('SH-15 the tip says ' + JSON.stringify(got) + ', the press ' + JSON.stringify(want && [want.buys.length, want.total]));
    if (moved.pop() !== true) fails.push('SH-15 the first weighing did not draw the coach again');
    fresh(); ask(); give(99);
    if (moved.pop() !== false) fails.push('SH-15 an answer that changes nothing in the tip draws the coach again');
    /* an answer that lands half way is the one told */
    list[0].read('equipment').weapon = 'iron_sword'; fresh(); ask(); give(3);
    list[1].read('equipment').weapon = 'iron_sword'; fresh(); ask(); give(99);
    const later = ask(), now = O.outfitPlan(O.outfitHeroes(list[0], list), 90000);
    if (moved.pop() !== true) fails.push('SH-15 a tip with fewer pieces does not draw the coach again');
    if (line.length || !later || later.pieces !== now.buys.length || now.buys.length !== want.buys.length - 2) fails.push('SH-15 after an answer half way the tip says ' + JSON.stringify(later) + ', the press ' + now.buys.length);
    /* the player turns to another hero before it is weighed: both are told, so neither keeps the tip of an older purse (the checker, 2026-12-31) */
    const told = [], as = (i) => outfitFact(list[i], list, () => { told.push(i); });
    fresh(); as(0); as(1); give(99);
    if (told.sort().join() !== '0,1') fails.push('SH-15 two heroes asked and ' + JSON.stringify(told) + ' were told');
    as(0); give(99);
    const back = as(0), press = O.outfitPlan(O.outfitHeroes(list[0], list), 90000);
    if (!back || back.total !== press.total) fails.push('SH-15 back on the first hero the tip says ' + JSON.stringify(back) + ', the press ' + press.total);
    globalThis.requestIdleCallback = idle;
  }
  /* SH-15 */
  {
    const { outfitFact } = await imp('src/shell/coach-outfit.js'), list = teamOf({}), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let reads = 0, came = 0;
    const moved = [];   // whether the coach is asked to draw again: only when what the tip says is another
    for (const h of list) { const real = h.read; h.read = (k) => { if (k === 'inventory') { reads++; } return real(k); }; }
    const ask = () => outfitFact(list[0], list, (m) => { came++; moved.push(m); }), fresh = () => { for (const h of list) h.record = { residue: {} }; };
    ask();
    for (let i = 0; i < 60 && !came; i++) await wait(50);
    /* the page's idle moments, given one at a time: the bags each of them reads */
    const line = [], turns = [], idle = globalThis.requestIdleCallback;
    globalThis.requestIdleCallback = /** @type {any} */ ((fn) => line.push(fn));
    const give = (n) => { for (; n > 0 && line.length; n--) { const was = reads; line.shift()(); turns.push(reads - was); } };
    reads = 0; came = 0;
    for (let i = 0; i < 4; i++) { fresh(); ask(); }
    const drawn = reads;
    give(99);
    const got = ask(), want = O.outfitPlan(O.outfitHeroes(list[0], list), 90000);
    if (drawn !== 0) fails.push('SH-15 four answers read the bags ' + drawn + ' times while they are drawn');
    if (came !== 1) fails.push('SH-15 four answers in a row were weighed ' + came + ' times');
    if (turns.length < 7) fails.push('SH-15 two heroes were weighed in ' + turns.length + ' moment(s): ' + JSON.stringify(turns));
    if (!got || !want || got.pieces !== want.buys.length || got.total !== want.total) fails.push('SH-15 the tip says ' + JSON.stringify(got) + ', the press ' + JSON.stringify(want && [want.buys.length, want.total]));
    if (moved.pop() !== true) fails.push('SH-15 the first weighing did not draw the coach again');
    fresh(); ask(); give(99);
    if (moved.pop() !== false) fails.push('SH-15 an answer that changes nothing in the tip draws the coach again');
    /* an answer that lands half way is the one told */
    list[0].read('equipment').weapon = 'iron_sword'; fresh(); ask(); give(3);
    list[1].read('equipment').weapon = 'iron_sword'; fresh(); ask(); give(99);
    const later = ask(), now = O.outfitPlan(O.outfitHeroes(list[0], list), 90000);
    if (moved.pop() !== true) fails.push('SH-15 a tip with fewer pieces does not draw the coach again');
    if (line.length || !later || later.pieces !== now.buys.length || now.buys.length !== want.buys.length - 2) fails.push('SH-15 after an answer half way the tip says ' + JSON.stringify(later) + ', the press ' + now.buys.length);
    /* the player turns to another hero before it is weighed: both are told, so neither keeps the tip of an older purse (the checker, 2026-12-31) */
    const told = [], as = (i) => outfitFact(list[i], list, () => { told.push(i); });
    fresh(); as(0); as(1); give(99);
    if (told.sort().join() !== '0,1') fails.push('SH-15 two heroes asked and ' + JSON.stringify(told) + ' were told');
    as(0); give(99);
    const back = as(0), press = O.outfitPlan(O.outfitHeroes(list[0], list), 90000);
    if (!back || back.total !== press.total) fails.push('SH-15 back on the first hero the tip says ' + JSON.stringify(back) + ', the press ' + press.total);
    globalThis.requestIdleCallback = idle;
  }
  /* ...both hands' rings in one press (playtest loop 17: a second "Buy 4" followed every party buy) */
  const rings = NB.gearPicks({ purse: 5000, level: 12, skills: {}, equipment: {}, prefer: 'medium', chosen: null, pieces: null, bag: [], shop: { offers: [{ offer: 'equip.banded_signet', item: 'banded_signet', kind: 'gear', price: 390 }] } });
  if (rings.map((p) => p.slot + ':' + p.id).sort().join() !== 'ring1:banded_signet,ring2:banded_signet') fails.push('SH-8 an empty pair of hands gets rings ' + JSON.stringify(rings.map((p) => p.slot)));
  /* ...the press: each hero's own shop_buy at the price shown, one at a time; a refusal stops the buying and is the answer */
  const sent = [], hero = (slot, no) => ({ slot, read: () => undefined, edgeIntent: async (verb, a) => { sent.push(slot + ' ' + verb + ' ' + a.offer + ' ' + a.qty + ' ' + a.shown); return no && a.offer === no ? { ok: false, error: 'not_enough_gold' } : { ok: true }; } });
  const press = async (no, phone = false) => { sent.length = 0; const me = hero(2, no), sc = { pending: false, msg: '' }; const r = await O.outfitPress({ account: null, isPhone: () => phone, peers: () => [me, hero(0, no)] }, me, sc, () => {}, all); return { r, msg: sc.msg, sent: sent.filter((x) => / shop_buy /.test(x)) }; };
  const good = await press(null), cut = await press('gear.iron_sword');
  if (good.sent.join('|') !== all.buys.map((b) => b.slot + ' shop_buy ' + b.offer + ' 1 ' + b.gold).join('|') || !good.r.ok || !/Gear bought and equipped: 5, for 42,375 gp/.test(good.msg)) fails.push('SH-8 the press sent ' + JSON.stringify(good));
  /* the receipt names each hero's pieces (playtest loop 14: a 45,900 gp buy never said what it got) */
  if (!/42,375 gp\nWrenna: [^\n]+\nPiet: [^\n]+$/.test(good.msg || '')) fails.push('SH-8 the receipt reads ' + JSON.stringify(good.msg));
  /* ...and on a phone only the count and total: 24 pieces covered the whole Shop (the 50-party audit, 2026-12-26) */
  const small = (await press(null, true)).msg;
  if (small !== 'Gear bought and equipped: 5, for 42,375 gp') fails.push('SH-8 a phone\'s receipt reads ' + JSON.stringify(small));
  if (cut.r.ok || cut.sent.length !== 3 || !cut.msg || /bought/.test(cut.msg)) fails.push('SH-8 a refused piece: ' + JSON.stringify(cut));
  /* ...a hero whose bag fills up buys no more: a piece bought to be worn never goes to Storage (2346-shop-to-storage.sql); one the bag holds still sells */
  {
    const inv = { oak_log: 1, longbow: 1 }, me = hero(2), cramped = Object.assign(hero(0), { read: (k) => (k === 'inventory' ? inv : k === 'state' ? { bank_cap: 2 } : undefined) }), sc = { pending: false, msg: '' };
    sent.length = 0;
    const r = await O.outfitPress({ account: null, peers: () => [me, cramped] }, me, sc, () => {}, all), bought = sent.filter((x) => / shop_buy /.test(x)).length;
    if (r.ok || r.error !== 'bag_full' || bought !== 2 || !/^Bag full · Bought 2 of 5$/.test(sc.msg)) fails.push('SH-8 a full bag: ' + JSON.stringify([r, bought, sc.msg]));
  }
  /* ...and never stops the others (the 50-party audit, 2026-12-26: 15 of 50 parties bought nothing for anyone while one bag was full): the full hero is left
     out of the plan by name, and one space in a bag is used again for each piece as the last goes on */
  {
    const live = (slot, name, cap, inv) => { const eq = {}, env = { name, inventory: inv, equipment: eq, state: { bank_cap: cap } }; return { slot, status: 'ready', record: { residue: {} }, read: (k) => env[k], edgeIntent: async (verb, a) => {
      sent.push(slot + ' ' + verb);
      if (verb === 'shop_buy') { const id = all.buys.find((b) => b.offer === a.offer).id; inv[id] = (inv[id] || 0) + 1; } else for (const [at, id] of Object.entries(a.equip)) { eq[at] = id; delete inv[id]; }
      return { ok: true }; } }; };
    const first = all.buys[0].slot, second = all.buys.find((b) => b.slot !== first).slot, own = (s) => all.buys.filter((b) => b.slot === s).length;
    const shut = live(first, 'Tansy', 1, { oak_log: 1 }), roomy = live(second, 'Corin', 2, { oak_log: 1 }), sc = { pending: false, msg: '' };
    sent.length = 0;
    await O.outfitPress({ account: null, peers: () => [shut, roomy] }, shut, sc, () => {}, all);
    const bought = [first, second].map((s) => sent.filter((x) => x === s + ' shop_buy').length);
    if (bought.join() !== '0,' + own(second) || own(second) < 2 || sc.msg !== 'Tansy: Bag full · Bought ' + own(second) + ' of 5') fails.push('SH-8 beside a full bag the others get ' + JSON.stringify([bought, own(second), sc.msg]));
    const named = O.outfitPlan([{ slot: 1, name: 'Tansy', picks: [], full: true }, ...party], 60000);
    if (!named || named.full.join() !== 'Tansy' || !/ · Tansy: Bag full$/.test(O.outfitWords(named)) || / Bag full/.test(O.outfitWords(all))) fails.push('SH-8 a full bag is not named before the press: ' + JSON.stringify(named && O.outfitWords(named)));
  }
  /* ...and a batch that stops says how far it got (final walkthrough 2026-12-22 #11) */
  if (!/ · Bought 2 of 5$/.test(cut.msg) || / of /.test(good.msg)) fails.push('SH-8 a stopped batch does not say what was bought: ' + JSON.stringify([cut.msg, good.msg]));

  /* SH-12 WHAT IS PAID FOR GOES ON (played 2026-12-23: 15,000 gp of gloves stayed in the bag beside a rival pair): two capes that trade off leave
     the slot to the player on a plain Equip upgrades, never after the press that bought one of them */
  {
    const { upgradeOf } = await imp('src/shell/widgets/upgrade-line.js');
    const skills = { defense: { level: 20, xp: 0 }, melee: { level: 20, xp: 0 }, magic: { level: 20, xp: 0 }, ranged: { level: 20, xp: 0 } }, env = { name: 'Piet', skills, level: { xp: 1, level: 20, into: 0, need: 100 },
      equipment: { weapon: 'iron_sword', cape: 'woolen_cloak' }, inventory: { grayjaws_ruff: 1, mossback_cloak_focus_1: 1 } };
    const verbs = [], h = { slot: 0, status: 'ready', record: { residue: {} }, read: (k) => env[k], edgeIntent: async (v, a) => { verbs.push([v, a]); return { ok: true }; } };
    if (upgradeOf(h).ops.cape || !upgradeOf(h).choices.some((c) => c.slot === 'cape')) fails.push('SH-12 CONTROL: the two capes are no tie: ' + JSON.stringify(upgradeOf(h)));
    const buy = { slot: 0, at: 'cape', offer: 'equip.mossback', id: 'mossback_cloak_focus_1', gold: 15000 };
    await O.outfitPress({ account: null, peers: () => [h] }, h, { pending: false, msg: '' }, () => {}, { buys: [buy], total: 15000, title: 'Brask: Mossback Cloak' });
    const on = (verbs.find((v) => v[0] === 'equip') || [])[1];
    if (!on || on.equip.cape !== 'mossback_cloak_focus_1') fails.push('SH-12 the piece paid for was not put on: ' + JSON.stringify(verbs));
    /* ...and the Shop sells nothing for a slot a free Rare is about to take */
    env.state = { gold: 1000 }; env.inventory = {}; env.equipment = {}; env.shop = { offers: [{ offer: 'equip.leather_gloves', item: 'leather_gloves', kind: 'gear', price: 120 }], bids: {} };
    const free = NB.gearPicksOf(h, { ops: {}, wear: [] }).map((p) => p.id).join(), rare = NB.gearPicksOf(h, { ops: {}, wear: [{ slot: 'gloves', piece: 'r1' }] }).length;
    if (free !== 'leather_gloves' || rare !== 0) fails.push('SH-12 beside a free Rare for the slot the Shop still sells one: ' + JSON.stringify([free, rare]));
    /* ...but what beats that Rare is sold: a free Rare Practice Scythe hid the Iron Scythe (play review 2026-12-29), and a Very Rare one it doesn't beat keeps it shut */
    const scythe = (rarity) => {
      env.pieces = { pieces: [{ id: '00000000-0000-4000-8000-000000000002', base: 'practice_scythe', slot: 'weapon', rarity, traits: [], il: 7 }], sell_left: 0 };
      const was = [env.equipment, env.shop, env.state]; env.equipment = { weapon: 'practice_scythe' }; env.state = { gold: 90000 };
      env.shop = { offers: [{ offer: 'supply.iron_scythe', item: 'iron_scythe', kind: 'gear', price: 21000 }], bids: {} };
      const got = NB.gearPicksOf(h, { ops: {}, wear: [{ slot: 'weapon', piece: '00000000-0000-4000-8000-000000000002' }] }).map((p) => p.id).join();
      [env.equipment, env.shop, env.state] = was; delete env.pieces;
      return got;
    }, over = [scythe('rare'), scythe('very_rare')];
    if (over.join('|') !== 'iron_scythe|') fails.push('SH-12 over a free Rare and a free Very Rare Practice Scythe the Shop sells ' + JSON.stringify(over));
    /* ...nor for one on its way to the slot in a hunt, whose plain base is worse than what the Shop sells: 60,000 gp went on belts and gauntlets it had on */
    const id = '00000000-0000-4000-8000-000000000001', way = (piece) => { env.hunt_equip = { pending: [{ equip_slot: 'gloves', item: 'practice_gloves', piece, lands_at_ms: 5 }] }; return NB.gearPicksOf(h, { ops: {}, wear: [] }).length; };
    env.pieces = { pieces: [{ id, base: 'practice_gloves', slot: 'gloves', rarity: 'rare', traits: [], il: 12 }], sell_left: 0 };
    const going = way(id);
    if (going !== 0) fails.push('SH-12 the Shop sells gloves for the slot a Rare is on its way to in a hunt');
    delete env.hunt_equip; delete env.pieces;
  }

  /* SH-9 the new interface's shelves group the gear by what it is; a Rare's line says no "Item Level 0"; a Rare's Sell asks before it sells */
  const { catOf, shelvesOf } = await imp('src/shell/windows/shop-iron/shelves.js');
  const wares = ['iron_sword', 'bronze_rimmed_shield', 'leather_gloves', 'copper_ring'].map((item) => ({ kind: 'gear', item })).concat(CARROT), rows = shelvesOf(wares);
  const shelves = wares.map(catOf).concat(rows.map((r) => r.head + ':' + r.offers.map((o) => o.item).join('+')));
  if (shelves.join() !== 'weapon,armor,armor,jewelry,seed,Level 1 Gear:bronze_rimmed_shield+leather_gloves+copper_ring,Level 10 Gear:iron_sword,Seeds:' + CARROT.item) fails.push('SH-9 the shelves read ' + shelves.join());
  const rare = { id: 'p1', base: 'leather_body', rarity: 'rare', traits: [], il: 0 };
  if (/Item Level/.test(pieceLine(rare)) || !/Item Level 73/.test(pieceLine({ ...rare, il: 60 }))) fails.push('SH-9 a Rare\'s line reads ' + JSON.stringify([pieceLine(rare), pieceLine({ ...rare, il: 60 })]));
  const PID = '22222222-2222-4222-8222-222222222222';
  const sold = [], rareCs = { slot: 0, read: (k) => (k === 'pieces' ? { pieces: [{ id: PID, base: 'leather_body', slot: 'body', rarity: 'rare', traits: [], il: 0, worn: null, escrow: null, sell: 6465 }], sell_left: 5 } : undefined),
    edgeIntent: async (verb) => { sold.push(verb); return { ok: true }; } };
  const nobody = { querySelector: () => null, querySelectorAll: () => [] };
  try { renderShop.act({ character: rareCs, doc: null, account: { rpc: async (n) => { sold.push(n); return { data: null, error: null }; } } }, nobody, 'sell-piece', { type: 'click' }, { getAttribute: (n) => (n === 'data-piece' ? PID : null) }); } catch { /* the repaint has no window here */ }
  const asked = scratchOf(rareCs).confirm;
  if (!asked || asked.piece !== PID || asked.total !== 6465 || sold.length) fails.push('SH-9 a Rare\'s Sell press: asked ' + JSON.stringify(asked) + ', sent ' + JSON.stringify(sold));

  /* SH-10 what a piece is to a hero at the new counter: an upgrade, worn, over its Level, a trade (a sword for a two-handed club frees the off-hand), another
     role, a step down */
  const { fitOf } = await imp('src/shell/windows/shop-iron/compare.js');
  const wearer = (weapon, level) => ({ slot: 0, status: 'ready', record: { residue: {} }, read: (k) => ({ equipment: { weapon }, inventory: {}, skills: {}, level: { xp: 1, level, into: 0, need: 100 }, state: { gold: 5, name: 'Hollis' } })[k] });
  const said = (weapon, id, level = 31) => fitOf(wearer(weapon, level), id).verdict;
  const fits = [said('bronze_sword', 'iron_sword'), said('iron_sword', 'iron_sword'), said('bronze_sword', 'iron_sword', 3), said('practice_club', 'iron_sword'), said('practice_bow', 'iron_sword'), said('iron_sword', 'bronze_sword')];
  if (fits.join() !== 'up,worn,no,side,role,down') fails.push('SH-10 the verdicts read ' + fits.join());
  /* the Shop and Item Details call one piece the same (town review T62: a robe over plate was a Trade-off at the counter, a Downgrade in the bag), Health and all */
  const V = await imp('src/shell/item-verdicts.js'), { ITEMS } = await imp('src/data/items.js');
  const dressed = (eq) => ({ slot: 0, status: 'ready', record: { residue: {} }, read: (k) => ({ equipment: eq, inventory: {}, skills: {}, level: { xp: 1, level: 31, into: 0, need: 100 }, state: { gold: 5, name: 'Hollis' } })[k] });
  const SETS = [{ weapon: 'iron_sword', body: 'banded_platebody', pants: 'banded_platelegs' }, { weapon: 'oak_staff', body: 'banded_robe_body' }, { weapon: 'longbow', body: 'leather_body', helmet: 'banded_helm' }];
  const NAMED = { best: 'best', up: 'upgrade', side: 'tradeoff', down: 'downgrade', role: 'build', no: 'cannot', worn: 'worn', same: 'same' }, parted = [];
  const { fitsOf } = await imp('src/shell/windows/shop-iron/compare.js'), WAND = { weapon: 'maple_wand', body: 'banded_robe_body' };
  const FOUR = [...SETS, WAND].map((eq, slot) => ({ ...dressed(eq), slot }));
  let pairs = 0;
  for (const id of Object.keys(ITEMS).filter((k) => ITEMS[k].slot)) {
    const own = V.rowsFor(id, FOUR), shop = fitsOf(FOUR, id);
    shop.forEach((s, i) => { pairs += 1; if (NAMED[s.verdict] !== (own[i].copy ? 'worn' : own[i].verdict)) parted.push(id + ' ' + s.verdict + '/' + own[i].verdict);
      if (s.verdict !== 'worn' && s.diffs.length && s.diffs.filter((d) => / [+\u2212]\d/.test(d.text)).length !== own[i].changes.filter((c) => c.main).length + (own[i].levels ? 1 : 0)) parted.push(id + ' shows ' + s.diffs.map((d) => d.text).join()); });
    if (shop.filter((s) => s.verdict === 'best').length > 1) parted.push(id + ' twice Recommended');
  }
  const free = fitOf({ ...dressed(WAND), slot: 3 }, 'bronze_rimmed_shield');
  if (free.verdict !== 'up' || free.why) fails.push('SH-10 a shield for the hand a wand leaves free reads ' + JSON.stringify([free.verdict, free.why]));
  /* the Recommended row says its reason only where no other hero gains as much */
  const said1 = fitsOf(FOUR, 'bronze_boots').find((s) => s.verdict === 'best'), twins = fitsOf([dressed(SETS[0]), { ...dressed(SETS[0]), slot: 1 }], 'bronze_boots');
  if (said1.say !== 'Largest Max Health gain in the party.' || twins.map((s) => s.verdict + s.say).join() !== 'best,up') fails.push('SH-10 the Recommended row says ' + JSON.stringify([said1.say, twins.map((s) => s.verdict + s.say)]));
  /* a one-handed weapon for a two-handed one names the hand it leaves empty (gear check G13) */
  const over = fitOf(dressed({ weapon: 'stone_maul', body: 'leather_body' }), 'iron_sword');
  if (over.verdict !== 'side' || !over.diffs.some((d) => d.text === 'Offhand Empty' && !d.up)) fails.push('SH-10 a sword for a maul reads ' + JSON.stringify([over.verdict, over.diffs]));
  if (pairs < 2000 || parted.length) fails.push('SH-10 of ' + pairs + ' pieces the Shop and Item Details part on ' + parted.length + ': ' + parted.slice(0, 5).join(', '));
  /* a Trade-off names what is gained and what is lost, however few numbers its row has room for (three losses read as a mistake) */
  const { rowHtml } = await imp('src/shell/windows/inventory/iron-item.js'), oneWay = [];
  let trades = 0;
  for (const eq of [...SETS, { weapon: 'stone_maul' }, { weapon: 'steel_warhammer' }, { weapon: 'longbow', body: 'leather_body' }]) for (const id of Object.keys(ITEMS)) {
    const r = ITEMS[id].slot ? V.verdictFor(V.itemOf(id), V.heroFacts(dressed(eq))) : null;
    if (!r || r.verdict !== 'tradeoff') continue;
    trades += 1;
    for (const most of [2, 3]) if (!/is-gain/.test(rowHtml(r, most)) || !/is-loss/.test(rowHtml(r, most))) oneWay.push(id + ' at ' + most);
  }
  if (trades < 10 || oneWay.length) fails.push('SH-10 of ' + trades + ' Trade-offs ' + oneWay.length + ' rows name one way only: ' + oneWay.slice(0, 5).join(', '));
  /* a Rare of another role's weight that only gains is a Trade-off with no loss to name: its row threw, and Item Details lost Equip, Sell and every other press (2026-12-30) */
  const chaps = { id: 'p8', base: 'boarhide_pants', rarity: 'rare', traits: [{ id: 'goaded', rank: 2 }], il: 53 }, bare = V.heroFacts(dressed({ weapon: 'iron_sword' }));
  const odd = { ...bare, bag: [{ id: 'banded_platelegs' }] }, gains = V.verdictFor(V.itemOf(chaps), odd);
  let gained = ''; try { gained = [1, 2, 3].map((most) => rowHtml(gains, most)).join(' '); } catch (e) { gained = e.message; }
  if (gains.verdict !== 'tradeoff' || !gains.offRole || gains.changes.some((c) => c.main && c.delta < 0) || !/is-gain/.test(gained)) fails.push('SH-10 a Rare of another weight that only gains reads ' + JSON.stringify([gains.verdict, gains.offRole, gains.changes, gained]));
  /* a rarity's item Levels stand in no attribute (played 2026-12-23: a Very Rare of the worn piece's own kind read "+2 Traits" and no other gain) */
  const body = { id: 'p9', base: 'banded_platebody', rarity: 'very_rare', traits: [], il: 0 }, rarer = V.verdictFor(V.itemOf(body), V.heroFacts(dressed({ weapon: 'iron_sword', body: 'banded_platebody' })));
  if (rarer.verdict !== 'upgrade' || !/<b class="is-gain">Item Level \+23<\/b>/.test(rowHtml(rarer, 3))) fails.push('SH-10 a Very Rare of the worn piece reads ' + JSON.stringify([rarer.verdict, rowHtml(rarer, 3)]));
  /* a worn piece is owned (it read "Owned 0" beside the hero wearing it) */
  const { ownedOf } = await imp('src/shell/windows/shop-iron/shelves.js'), me = dressed(SETS[0]);
  if (ownedOf({ character: me, peers: () => [me], account: { characters: () => [me] } }).get('banded_platebody') !== 1) fails.push('SH-10 the platebody a hero wears is not owned');
  /* the shelves' arrow and Party Upgrades keep one limit: a ring for a bare finger is an upgrade at Level 10 and not worth a mark at 64 */
  const { upFor } = await imp('src/shell/windows/shop-iron/shelves.js'), at = (level) => ({ ...me, read: (k) => (k === 'level' ? { xp: 1, level, into: 0, need: 100 } : me.read(k)) });
  if (!upFor([at(10)], 'copper_ring') || upFor([at(64)], 'copper_ring')) fails.push('SH-10 the arrow on a Copper Ring: ' + JSON.stringify([10, 64].map((n) => upFor([at(n)], 'copper_ring'))));
  /* the counter's line on the upgrades for sale and its first Savings Goal count one purse: the gold over the reserve (T123) */
  const { restHtml } = await imp('src/shell/windows/shop-iron/counter.js'), ring = [{ offer: 'shop.copper_ring', item: 'copper_ring', kind: 'gear', price: 180 }];
  /* Extra Hunting Time was the one goal of a new player's first Shop, with 5,000 gp in hand (played 2026-12-30) */
  const extraAt = (level) => { const h = at(level), cs = { ...h, read: (k) => (k === 'time_blocks' ? { hunt: { available: true, price: 4600, bought: 0, per_day: 2, block_ms: 7200000 } } : k === 'shop' ? { offers: [] } : k === 'state' ? { gold: 5803 } : k === 'name' ? 'Hollis' : h.read(k)) }; return /data-svc="stam"/.test(restHtml({ character: cs, peers: () => [cs], account: { characters: () => [cs] }, glyphs: {} }, { gold: 5803, shop: { offers: [] } }, {}).pan); };
  if (extraAt(9) || !extraAt(10)) fails.push('SH-10 Extra Hunting Time as a Savings Goal at Levels 9 and 10: ' + [extraAt(9), extraAt(10)]);
  const counted = [659, 690].map((purse) => {
    const h = at(10), cs = { ...h, read: (k) => (k === 'shop' ? { offers: ring } : k === 'state' ? { gold: purse } : k === 'name' ? 'Hollis' : h.read(k)) };
    const said = restHtml({ character: cs, peers: () => [cs], account: { characters: () => [cs] }, glyphs: {} }, { gold: purse, shop: { offers: ring } }, {}).pan.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const word = (rx) => (rx.exec(said) || [])[1] || 'nothing';
    return word(/Upgrades for Sale (None affordable|None|\d+) /) + ', ' + word(/Copper Ring for Hollis (180 gp|Affordable)/);
  }).join(' | ');
  if (counted !== 'None affordable, 180 gp | 1, Affordable') fails.push('SH-10 a ring of 180 gp with 159 and 190 to spend reads ' + counted);
  /* pieces that trade one stat for another are the player's to choose, so no press names them: the line counts the arrows on the shelves, never
     "None" beside them (T145); a ring for each finger is in one round of Buy and Equip All, not in two */
  {
    const { markedOf } = await imp('src/shell/windows/shop-iron/shelves.js'), { gearPicksOf } = await imp('src/shell/next-buy.js'), { upgradeOf } = await imp('src/shell/widgets/upgrade-line.js');
    const offersOf = (ids, price) => ids.map((item) => ({ offer: 'shop.' + item, item, kind: 'gear', price }));
    const heroWith = (offers, equipment) => { const h = at(15); return { ...h, read: (k) => (k === 'shop' ? { offers } : k === 'state' ? { gold: 90000 } : k === 'name' ? 'Hollis' : k === 'equipment' ? { ...h.read(k), ...equipment } : k === 'inventory' ? {} : h.read(k)) }; };
    const perks = offersOf(Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'earrings' && ITEMS[id].jewelPerks && ITEMS[id].reqLv === 15), 500);
    const cs = heroWith(perks, { earrings: 'copper_studs' }), ctx = { character: cs, peers: () => [cs], account: { characters: () => [cs] }, glyphs: {} };
    const line = /Upgrades for Sale (\S+)/.exec(restHtml(ctx, { gold: 90000, shop: { offers: perks } }, {}).pan.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')), marked = markedOf(ctx, perks).length;
    if (marked < 2 || gearPicksOf(cs, upgradeOf(cs)).length || !line || line[1] !== String(marked)) fails.push('SH-10 ' + marked + ' of ' + perks.length + ' earrings to choose from carry the arrow and the counter says ' + (line && line[1]));
    /* and the pieces it counts stand under it, in the row of the hero each is for, each a press (played through 2026-12-24: "9" and no word of which) */
    const taken = { ...cs, slot: 1, read: (k) => (k === 'name' ? 'Bram' : k === 'equipment' ? { ...cs.read(k), earrings: perks[0].item } : cs.read(k)) }, two = { ...ctx, peers: () => [cs, taken], account: { characters: () => [cs, taken] } };
    const rowsOf = restHtml(two, { gold: 90000, shop: { offers: perks } }, {}).pan.split('sp-pu is-choice').slice(1).map((r) => (/<b>([^<]*)</.exec(r) || [])[1] + ' ' + (r.match(/data-hs-act="ware"/g) || []).length + (/sp-more/.test(r) ? '+' : ''));
    const want = [cs, taken].map((h) => { const n = markedOf(two, perks, [h]).length; return n ? h.read('name') + ' ' + (n > 5 ? '4+' : n) : ''; }).filter(Boolean);
    if (!rowsOf.length || rowsOf.join() !== want.join()) fails.push('SH-10 the pieces for sale are listed ' + JSON.stringify(rowsOf) + ', wanted ' + JSON.stringify(want));
    const bare = heroWith(ring, { ring1: null, ring2: null }), fingers = gearPicksOf(bare, upgradeOf(bare)).map((p) => p.slot + ':' + p.id).sort().join();
    if (fingers !== 'ring1:copper_ring,ring2:copper_ring') fails.push('SH-10 two bare fingers are offered ' + (fingers || 'nothing'));
  }
  /* and a ring already in the bag answers first, as it does at the counter: no arrow on the same ring, nor on a weaker one for the one bare finger */
  const holds = (id, ring1) => { const h = at(10); return { ...h, read: (k) => (k === 'inventory' ? { [id]: 1 } : k === 'equipment' ? { ...h.read(k), ...(ring1 ? { ring1 } : {}) } : h.read(k)) }; };
  if (upFor([holds('copper_ring')], 'copper_ring')) fails.push('SH-10 the arrow stands on a Copper Ring with one in the bag');
  if (upFor([holds('banded_signet', 'banded_signet')], 'copper_ring')) fails.push('SH-10 the arrow stands on a Copper Ring with a Banded Signet in the bag for the last bare finger');
  /* the counter says what a piece is in Item Details' words, its Item Level too */
  const K = await imp('src/shell/windows/shop-iron/kinds.js'), kinds = ['iron_warhammer', 'banded_platebody', 'bronze_rimmed_shield', 'copper_ring'].map((id) => K.typeWords(id) + ' ' + K.levelOfItem(id));
  if (kinds.join() !== 'Two-Handed Hammer 20,Heavy Body Armor 30,Shield 1,Ring 1' || K.levelOfItem('bronze_arrow') !== null) fails.push('SH-10 the counter names pieces ' + JSON.stringify(kinds));
  const { statsHtml } = await imp('src/shell/windows/shop-iron/counter.js');
  if (!/title="Raises damage with melee weapons\."/.test(statsHtml('banded_sword'))) fails.push('SH-10 the counter\'s Strength does not say what it does (G9; everywhere since 2026-12-25): ' + statsHtml('banded_sword'));
  const robe = fitOf(dressed(SETS[0]), 'banded_robe_body');
  if (robe.verdict !== 'down' || !robe.diffs.some((d) => /^Max Health \u2212\d/.test(d.text))) fails.push('SH-10 a robe over plate reads ' + JSON.stringify([robe.verdict, robe.diffs]));

  /* SH-11 the town's tip on Extra Hunting Time says it in the words of Services: +2h for its price, and what the House costs, never a "block" */
  const { offerCardHtml } = await imp('src/shell/time-offer-card.js'), had = globalThis.document, skin = (ui) => ({ documentElement: { getAttribute: (k) => (k === 'data-ui' ? ui : null) } });
  const four = { party: true, heroes: [0, 1, 2, 3].map((slot) => ({ slot, name: 'Hero ' + slot, level: 30, price: 54500, n: 0 })) };
  const offered = (kind, more) => ({ read: (k) => ({ state: { gold: 900000, gold_v: 1 }, time_blocks: { offer: { kind, choices: [1, 2], threshold: 1000 }, hunt: { available: true, price: 218000, block_ms: 7200000, bought: 0, per_day: 2, ...more } },
    home: { tier: 0, rooms: [], tiers: [{ offer: 'home.house', name: 'House', tier: 1, need: 0, gold: 26000, items: {}, owned: false }] } })[k] });
  const words = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  try {
    globalThis.document = skin('iron');
    const tip = words(offerCardHtml(offered('hunt')));
    if (tip !== 'Extra Hunting Time +2h for 218,000 gp Gold buys extra hunting time each day. There is also enough gold for the House (26,000 gp). Open Services Not Now') fails.push('SH-11 the tip reads "' + tip + '"');
    const party = words(offerCardHtml(offered('hunt', four)));
    if (!party.startsWith('Extra Hunting Time +2h per Hero, 218,000 gp Total Gold buys')) fails.push('SH-11 a party\'s tip reads "' + party + '"');
    /* the House waits on materials too, and the Hall Works' next is dearer: the tip names the House (T137) */
    const cs = offered('hunt'), home = cs.read('home'), waits = { read: (k) => (k === 'home' ? { ...home, tiers: [{ ...home.tiers[0], gold: 270000, items: { normal_log: 400 } }] } : k === 'hall_works' ? { open: true, next: { price: 573800 } } : cs.read(k)) };
    const house = words(offerCardHtml(waits));
    if (!house.includes('enough gold for the House (270,000 gp).')) fails.push('SH-11 with a dearer Hall Work the tip reads "' + house + '"');
    globalThis.document = skin(null);
    const live = words(offerCardHtml(offered('hunt')));
    if (!/Hunting block: \+2h for 218,000 gp Enough gold for the House\./.test(live)) fails.push('SH-11 with the switch off the tip reads "' + live + '"');
    /* SH-15 A PARTY OUT OF STAMINA IS SENT TO WORK BEFORE THE PURSE (third party audit 67: its one tip was "238,032 gp" with 10h of Work Time unsaid);
       Open Work answers nothing, Not Now answers the offer and reads the tip that says the same; a job running, or no Work Time, is the offer again */
    globalThis.document = skin('iron');
    const { actTimeOffer } = await imp('src/shell/time-offer-card.js'), H = 3600000;
    const spent = (ms, leftH, more) => { const o = offered('hunt', four); return { read: (k) => ({ stamina: { ms, max_ms: 12 * H, hunting: false }, work_day: { cap_ms: 10 * H, today_ms: 0, left_ms: leftH * H }, ...more })[k] ?? o.read(k) }; };
    const rest = 'Work Time: 10h Stamina refills in town, one hour for every hour of rest. Town jobs use Work Time instead. Gold can buy extra hunting time each day. Open Work Not Now';
    const reads = [spent(180000, 10), spent(H, 10)].map((x) => words(offerCardHtml(x)));
    if (reads[0] !== 'Out of Stamina ' + rest || reads[1] !== 'Low Stamina ' + rest) fails.push('SH-15 a party out of Stamina reads ' + JSON.stringify(reads));
    const job = { trade_jobs: { trades: {}, job: { id: 'j', recipe: 'cook_shrimp', count: 1, started_at: '2026-12-27T00:00:00Z', ends_at: '2026-12-27T01:00:00Z' } } };
    if (![spent(180000, 0), spent(180000, 10, job)].every((x) => words(offerCardHtml(x)).startsWith('Extra Hunting Time'))) fails.push('SH-15 (CONTROL) with no Work Time, or a job running, the extra time is not offered');
    const did = [], rpc = async (n) => { did.push(n); return { ok: true, body: { ok: true } }; };
    const press = (go) => { const cs = Object.assign(spent(180000, 10), { slot: 0, status: 'ready', load: async () => true, resync: async () => true }), b = { hasAttribute: (k) => k === go };
      did.length = 0; actTimeOffer({ character: cs, account: { server: { rpc } }, wm: { goTo: (win, at) => { did.push(win + ':' + at.tab); return true; } } }, null, 'time-offer', { type: 'click', target: { closest: () => b } }, (id) => did.push('read:' + id)); return did.join(); };
    const work = press('data-work'), no = press(null);
    if (work !== 'skills-trade:jobs' || no !== 'read:stamina_out,hr_time_offer_answer') fails.push('SH-15 Open Work, then Not Now, did ' + JSON.stringify([work, no]));
  } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }

  /* SH-13 THE PARTY'S GEAR BEFORE THE HOUSE (played 2026-12-23: "Next buy: House (26,000 gp)" at 755,952 gp with 24 upgrades on the shelf, each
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
    if (rich.kind !== 'outfit' || rich.title !== 'Next Purchase: Party Upgrades (72,000 gp)' || !rich.place || rich.place.kind !== 'shop') fails.push('SH-13 the card names ' + JSON.stringify(rich));
    if (vast.kind === 'outfit') fails.push('SH-13 small change holds the line at 40,000,000 gp: ' + JSON.stringify(vast));
  }

  /* SH-14 A SIGNATURE SAYS WHAT IT DOES wherever a find or a fit is listed (played 2026-12-23: Quarry Chain's row named no effect) */
  {
    const { ruleWords } = await imp('src/shell/item-lore.js'), chain = { id: 'p1', base: 'iron_belt', traits: [], signature: 'quarry_chain' };
    if (!/take 10% less damage/.test(ruleWords(chain)) || ruleWords({ id: 'p2', base: 'iron_belt', traits: [] }) !== '') fails.push('SH-14 the rule reads ' + JSON.stringify(ruleWords(chain)));
    const says = [['src/shell/windows/hunt-summary-lines.js', 'ruleWords(x.p, ctx.character)'], ['src/shell/windows/away.js', 'ruleWords(p, own(a))'], ['src/shell/windows/inventory/doll.js', 'traitWords(p) || ruleWords(p, st.cs)']];
    for (const [f, call] of says) if (!readFileSync(join(base, f), 'utf8').includes(call)) fails.push('SH-14 ' + f + ' lists a Signature with no effect');
  }

  return fails;
}

const MUTANTS = [
  ['SH-10 the pieces for sale are counted and not listed', 'src/shell/windows/shop-iron/counter.js', "+ choicesHtml(ctx, open);", ';'],
  ['SH-15 every answer weighs the party while it is drawn', 'src/shell/coach-outfit.js', '  if (!wants) soon(weigh);\n  wants = { cs, heroes: heroes.slice(), of };', '  wants = { cs, heroes: heroes.slice(), of };\n  while (wants) { globalThis.requestIdleCallback = (fn) => fn(); weigh(); }'],
  ['SH-15 the whole party in one moment', 'src/shell/party-outfit.js', 'gearSteps(partyOf(cs, peers))', '[]'],
  ['SH-15 a party that stands is weighed again', 'src/shell/coach-outfit.js', '  if (same(of, kept.of)) return kept.plan;\n', ''],
  ['SH-15 the hero turned away from keeps an old tip', 'src/shell/coach-outfit.js', '  waiting.set(cs, came);\n  return', '  waiting.clear(); waiting.set(cs, came);\n  return'],
  ['SH-15 a tip that changed waits for the next answer to be drawn', 'src/shell/coach-outfit.js', 'if (kept.of === of) tell(moved);', 'if (kept.of === of) tell(false);'],
  ['SH-15 every weighing draws the coach', 'src/shell/coach-outfit.js', 'if (kept.of === of) tell(moved);', 'if (kept.of === of) tell(true);'],
  ['SH-15 an answer half way is not seen', 'src/shell/coach-outfit.js', '    if (!same(of, wants.of)) { weigh(); return; }\n', ''],
  ['SH-8 a full bag\'s upgrades are bought into Storage', 'src/shell/party-outfit.js', "if (!bagTakes(h, b.id)) continue;", ""],
  ['SH-8 a piece the account owns is bought again', 'src/shell/equip-across.js', 'picks.filter((p) => !free.some(', 'picks.filter((p) => !free.slice(0, 0).some('],
  ['SH-8 the press leaves what the account owns where it lies', 'src/shell/party-outfit.js', '() => equipAcross(ctx).then(', '() => Promise.resolve({ on: 0, stop: null }).then('],
  ['SH-8 a worse piece in Storage keeps the Shop\'s back', 'src/shell/equip-across.js', ' && gearLevel(x.item) >= gearLevel(p.id)));', '));'],
  ['SH-8 one full bag stops the whole party\'s buy', 'src/shell/party-outfit.js', "if (r.full) stuck.push(nameOf(h) || '');", "if (r.full) { stuck.push(nameOf(h) || ''); break; }"],
  ['a party buy\'s receipt names no piece', 'src/shell/party-outfit.js', ", ...(short ? [] : plan.title.split('\\n'))]", ']'],
  ['SH-8 a phone\'s receipt lists every piece', 'src/shell/party-outfit.js', '!!(ctx.isPhone && ctx.isPhone())', 'false'],
  ['a party buy fills one hand', 'src/shell/next-buy.js', "qty: ITEMS[x.item].slot === 'ring' ? 2 : 1 })), equipment: o.equipment, skills: o.skills, level: o.level", 'qty: 1 })), equipment: o.equipment, skills: o.skills, level: o.level'],
  ['the counter says None beside the shelves\' arrows', 'src/shell/windows/shop-iron/counter.js', "n ? whole(n) : t(marked.length || next ?", "t(next ?"],
  ['the second bare finger waits for another round', 'src/shell/next-buy.js', "qty: ITEMS[x.item].slot === 'ring' ? 2 : 1", 'qty: 1'],
  /* SH-11 */
  ['a party out of Stamina is asked for gold with Work Time left', 'src/shell/time-offer-card.js', 'st && day && day.leftMs >= WORK_MS ?', 'st && day && false ?'],
  ['Open Work turns the offer down', 'src/shell/time-offer-card.js', "b.hasAttribute('data-work')", "b.hasAttribute('data-x')"],
  ['the tip names a dearer Hall Work over the House', 'src/shell/time-offer-card.js', 'if (inIron() && deed && deed.need <= home.tier && deed.gold <= purse && wp && deed.gold <= wp)', 'if (false)'],
  ['the tip says "Hunting block" under the new interface', 'src/shell/time-offer-card.js', "(iron ? t(!priced", "(false ? t(!priced"],
  ['the tip never says what the House costs', 'src/shell/time-offer-card.js', "inIron() ? t('coach.io_goal', { name: deed.name, price: gold(deed.gold) })", "false ? ''"],
  /* SH-10 */
  ['a Trade-off names its losses only', 'src/shell/stat-names.js', 'return other ? out.slice(0, -1).concat(other) : out;', 'return out;'],
  ['a Trade-off beside an empty off-hand names two losses', 'src/shell/windows/inventory/iron-item.js', "if (r.verdict === 'tradeoff' && shown.length === 1", "if (false && shown.length === 1"],
  ['Extra Hunting Time is a new hero\'s goal', 'src/shell/windows/shop-iron/counter.js', 'const EXTRA_FROM = 10', 'const EXTRA_FROM = 0'],
  ['the counter shows Strength as if it counted everywhere', 'src/shell/windows/shop-iron/counter.js', 'statTip(l.key) ? {', 'false ? {'],
  ['a worn piece reads Owned 0', 'src/shell/windows/shop-iron/shelves.js', '=> worn[k] && !rares[k]', '=> false && !rares[k]'],
  ['an upgrade the reserve holds back reads Affordable', 'src/shell/windows/shop-iron/counter.js', 'marked.filter((o) => o.price <= free)', 'marked.filter((o) => o.price <= purse)'],
  ['the arrow marks a piece far behind the hero', 'src/shell/windows/shop-iron/shelves.js', 'wantsIt(h, id, worn[i]) && fitsLevel(ITEMS[id], (levelOf(h) || {}).level)', 'wantsIt(h, id, worn[i])'],
  ['the arrow does not see the bag\'s own pieces', 'src/shell/windows/shop-iron/shelves.js', '...upgradeOf(h).ops }', '}'],
  ['the arrow stands on a ring the bag holds', 'src/shell/windows/shop-iron/shelves.js', '=> r.id === id && r.qty > 0)', '=> false)'],
  ['a starter piece shows no Item Level', 'src/shell/windows/shop-iron/kinds.js', '? shownLevel(itemLevelOf(ITEMS[id])) + plusOf(id) : null', '? itemLevelOf(ITEMS[id]) || null : null'],
  ['the counter says where a piece is worn, not what it is', 'src/shell/windows/shop-iron/kinds.js', 'if (it.slot) return gearWords(id);', 'if (it.slot) return it.slot;'],
  ['a number the role does not fight with makes a trade', 'src/shell/windows/shop-iron/compare.js', '.filter((c) => c.main).map(', '.map('],
  ['the counter calls a trade another build', 'src/shell/windows/shop-iron/compare.js', "tradeoff: 'side'", "tradeoff: 'role'"],
  ['the counter hides the empty off-hand', 'src/shell/windows/shop-iron/compare.js', 'if (r.freed) fit', 'if (false) fit'],
  ['two heroes gain the same and one is said to gain most', 'src/shell/windows/shop-iron/compare.js', 'x.delta >= c.delta', 'x.delta > c.delta'],
  /* SH-9 */
  ['the gear stands on one shelf', 'src/shell/windows/shop-iron/shelves.js', 'levelNeeded(o.item) === level), suits', 'true), suits'],
  ['a Rare reads Item Level 0', 'src/shell/windows/shop.js', "[traitWords(p), levelWords(p)].filter(Boolean)", "[traitWords(p), Number.isInteger(p.il) ? t('item.piece_item_level', { level: whole(p.il) }) : ''].filter(Boolean)"],
  ['a Rare sells on one press', 'src/shell/windows/shop.js', "sc.confirm = s && !s.why ? { piece: s.piece.id, total: s.price } : null;", "sc.confirm = null; if (s && !s.why) sellPiece(ctx.account, cs, s.piece);"],
  /* SH-12 to SH-14 (v0.3.40's SH-9 to SH-11) */
  ['a piece paid for stays in the bag beside a rival', 'src/shell/party-outfit.js', '    ops[b.at] = b.id;\n', ''],
  ['the Shop sells a piece for a slot a free Rare takes', 'src/shell/next-buy.js', '.filter((p) => !taken.has(p.slot))', ''],
  ['a free Rare hides the better piece the Shop has', 'src/shell/next-buy.js', "if (rare) { o.equipment[w.slot]", "if (false) { o.equipment[w.slot]"],
  ['the Shop sells a piece a free Very Rare beats', 'src/shell/next-buy.js', 'o.equipment[w.slot] = rare.base; o.pieces[w.slot] = rare;', ''],
  ['the House is named before the party\'s gear', 'src/shell/back-in-town.js', 'if (!all || !worthIt(purse)({ gold: all.total })) return buy;', 'if (buy) return buy;'],
  ['the party\'s small change holds the line', 'src/shell/back-in-town.js', 'if (!all || !worthIt(purse)({ gold: all.total })) return buy;', 'if (!all) return buy;'],
  ['a Signature names no effect', 'src/shell/item-lore.js', "=> signatureRuleOf('', p, playOf(cs)) || traitRules(p)", "=> traitRules(p)"],
  /* SH-8 */
  ['the party buy spends past the purse', 'src/shell/party-outfit.js', 'if (x.p.gold <= left && took.length', 'if (took.length'],
  ['a full Shop set for four waits for a second press', 'src/shell/party-outfit.js', 'BUYS_PER_PRESS = 28', 'BUYS_PER_PRESS = 24'],
  ['one press sends more buys than the server takes', 'src/shell/party-outfit.js', 'BUYS_PER_PRESS = 28', 'BUYS_PER_PRESS = 99'],
  ['every piece is bought by the viewed hero', 'src/shell/party-outfit.js', 'const h = heroAt(slot);', 'const h = cs;'],
  ['a refusal does not stop the party buy', 'src/shell/party-outfit.js', "    if (r.no) return Object.assign({}, r.no, { bought });\n", ''],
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
  ['the bag\'s menu leaves Sell Now on', 'src/shell/windows/inventory/menu.js', "storeSpent(st.shop, id) ? storeWords(st.shop.store) : ''", "''"],
  ['the reader drops the store\'s day', 'src/session/item-sections.js', 'return { offers, bids: priced(s.bids), stored: priced(s.stored), store: storeOf(cs, isObj(s.store) ? s.store.goods : null) };', 'return { offers, bids: priced(s.bids), stored: priced(s.stored), store: null };'],
  /* SH-4 */
  ['offer_locked reads the fallback', 'src/shell/intent-words.js', "  if (r && r.error === 'offer_locked') return offerNeedWords(r.needs) || t('shop.offer_locked');\n", ''],
  ['the refusal drops the server\'s needs', 'src/session/refusal.js', '    needs: needsOf(b.needs),\n', ''],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/shop-window-pure.mjs', pure, mutants: MUTANTS,
  green: 'the Shop\'s Buy rows say the server\'s gates, a refused press clears Paid, a Buy pressed while another is out goes after it, a Sell stays inside the store\'s day, and a Rare\'s Sell asks first (SH-1 to SH-15)' })
  .then((code) => process.exit(code));
