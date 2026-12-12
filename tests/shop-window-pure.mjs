#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/shop-window-pure.mjs — THE SHOP'S BUY ROWS SAY THE SERVER'S GATES, AND A REFUSED PRESS NEVER LEAVES "PAID" STANDING (NODE).
//
//   node tests/shop-window-pure.mjs                    the rules
//   node tests/shop-window-pure.mjs --mutate           every planted defect must turn a rule RED
//   node tests/shop-window-pure.mjs --mutate --only <words>   only the mutants whose name holds <words>
//
// ci-step: client-guards | Shop window rules that need no browser (the server's seed gates on a Buy row, a refused press clears Paid)
// ci-run: node tests/shop-window-pure.mjs
// ci-run: node tools/mutant-gate.mjs node tests/shop-window-pure.mjs --mutate
//
// mutant-anchors: src/shell/windows/shop.js src/session/item-sections.js src/shell/intent-words.js src/session/refusal.js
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
  const { buyFacts, renderShop, scratchOf } = await imp('src/shell/windows/shop.js');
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

  /* SH-4 the server's refusal of the same press */
  const locked = refusalText(refusalOf({ ok: false, status: 409, body: { ok: false, verb: 'shop_buy', error: 'offer_locked', offer: CARROT.offer, needs: BOTH } }));
  const unserved = refusalText(refusalOf({ ok: false, status: 409, body: { ok: false, verb: 'shop_buy', error: 'offer_not_served', offer: CARROT.offer } }));
  if (locked !== 'Requires Farming 11 and plot tier 2' || unserved !== 'Not sold here') fails.push('SH-4 the server\'s refusals read ' + JSON.stringify({ locked, unserved }));
  const sc4 = { pending: false, msg: 'Paid 15 gp.' };
  await runIntent(sc4, () => {}, async () => refusalOf({ ok: false, status: 409, body: { ok: false, verb: 'shop_buy', error: 'offer_locked', needs: { plot_tier: { need: 2, have: 1 } } } }), 'Buying…', () => 'Paid 15 gp.');
  if (sc4.msg !== 'Requires plot tier 2') fails.push('SH-4 a refused buy leaves the line ' + JSON.stringify(sc4.msg));
  return fails;
}

const MUTANTS = [
  /* SH-1 */
  ['the reader drops the server\'s needs', 'src/session/item-sections.js', 'price: o.price, needs: needsOf(o.needs) });', 'price: o.price, needs: null });'],
  ['a malformed need reads as open', 'src/session/item-sections.js', '  if (!isObj(n)) return Object.freeze({ unread: Object.freeze({ need: null, have: null }) });', '  if (!isObj(n)) return null;'],
  /* SH-2 */
  ['a row the server holds shut keeps Buy on (BR1)', 'src/shell/windows/shop.js', 'off: !!need || short > 0,', 'off: short > 0,'],
  ['the why says only the gold', 'src/shell/windows/shop.js', "why: need || (short ? 'Need ' + gold(short) + ' more' : null)", "why: (short ? 'Need ' + gold(short) + ' more' : null)"],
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
  /* SH-4 */
  ['offer_locked reads the fallback', 'src/shell/intent-words.js', "  if (r && r.error === 'offer_locked') return offerNeedWords(r.needs) || t('shop.offer_locked');\n", ''],
  ['the refusal drops the server\'s needs', 'src/session/refusal.js', '    needs: needsOf(b.needs),\n', ''],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/shop-window-pure.mjs', pure, mutants: MUTANTS,
  green: 'the Shop\'s Buy rows say the server\'s gates, a refused press clears Paid, and a Buy pressed while another is out goes after it (SH-1 to SH-5)' })
  .then((code) => process.exit(code));
