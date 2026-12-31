// tests/hunt-core/consumables.mjs — src/core/hunt/consumables.js + src/data/consumables.js
// (spec §3.4; parity CO-01..CO-08; the one resolver src/core/action-rules.js resolveLine). Run by run-all.mjs.
import { suiteH4, oneHero, steps, supplySession, STORE_FOOD, STORE_DRINK } from './fixtures/h4.js';
import { spanFixture, runSpan, member, groundRow, T0 } from './fixtures/h1.js';

const consume = (M) => (inst, sc) => M.consumables.consume(inst, sc);
const eats = (sc) => sc.events.filter((e) => e.type === 'eat');
const drinks = (sc) => sc.events.filter((e) => e.type === 'drink');

const cases = {
  /* CO-04: every row restores exactly one pool — food HP, drink mana; no potion kind exists. */
  'rows-validate': (M) => {
    const bad = M.CD.validate();
    if (bad.length) return bad.join('; ');
    const rows = Object.values(M.CD.CONSUMABLES);
    if (!rows.some((r) => r.kind === 'food' && r.source === 'own') || !rows.some((r) => r.kind === 'drink' && r.source === 'store')) return 'the table lost a kind or a source';
    return JSON.stringify(Object.keys(M.CD.CONSUMABLE_KINDS)) === '["food","drink"]' ? null : 'a kind other than food and drink exists';
  },
  'food-hp-drink-mana': (M) => {
    const { h, inst, sc } = oneHero(M, { hp: 40, mana: 100 }, { hs: supplySession(M, { bag: { cooked_trout: { loaded: 3 } } }) });
    M.consumables.consume(inst, sc);
    if (eats(sc).length !== 1 || h.hp <= 40 || h.mana !== 100) return 'food did not raise HP alone (hp ' + h.hp + ', mana ' + h.mana + ')';
    const b = oneHero(M, { hp: 100, mana: 10 });
    M.consumables.consume(b.inst, b.sc);
    if (drinks(b.sc).length !== 1 || b.h.mana <= 10 || b.h.hp !== 100) return 'drink did not raise mana alone (hp ' + b.h.hp + ', mana ' + b.h.mana + ')';
    return null;
  },
  /* a hero carrying a drink none of its slots names goes without (a player handed 1,200 Tomato Juice to each of four heroes set to Turnip Juice, 2026-12-30) */
  'only-what-a-slot-names': (M) => {
    const slot = (id) => ({ action: { type: 'consume', id }, conditions: M.conditions.suggestedConditions({ type: 'consume', id }), join: 'and' });
    const play = (id) => { const x = oneHero(M, { hp: 100, mana: 10 }, { hs: supplySession(M, { bag: { tomato_juice: { loaded: 1200 } } }), bar: [slot(id)] }); steps(x.inst, x.sc, consume(M), 100, 0); return drinks(x.sc).length; };
    const off = play('turnip_juice'), on = play('tomato_juice');
    return off === 0 && on > 0 ? null : 'set to Turnip Juice it drank ' + off + ' times, set to Tomato Juice ' + on;
  },
  /* CO-05 / CO-01: half at once, the other half over 6 s in 1 s ticks, exactly the amount. */
  'half-now-half-over-6s': (M) => {
    const { h, inst, sc } = oneHero(M, { hp: 40, maxHp: 210 }, { hs: supplySession(M, { bag: { cooked_trout: { loaded: 1 } } }) });
    const heals = M.ITEMS.cooked_trout.heals;
    const now = Math.floor(heals / 2);
    M.consumables.consume(inst, sc);
    if (h.hp !== 40 + now) return 'instant half: hp ' + h.hp + ', want ' + (40 + now);
    steps(inst, sc, consume(M), 70, 100);
    if (h.hp !== 40 + heals) return 'after 6 s the trout restored ' + (h.hp - 40) + ' of ' + heals;
    if (h.otHp !== null) return 'the over-time half is still ticking after 6 s';
    /* At 5.9 s one tick is still to come. */
    const b = oneHero(M, { hp: 40, maxHp: 210 }, { hs: supplySession(M, { bag: { cooked_trout: { loaded: 1 } } }) });
    M.consumables.consume(b.inst, b.sc);
    steps(b.inst, b.sc, consume(M), 59, 100);
    return b.h.hp < 40 + heals ? null : 'the whole trout landed before 6 s';
  },
  /* CO-07 / §3.4 #5-6: own stack first and free; then the store, at store price. */
  'own-first-then-store': (M) => {
    const hs = supplySession(M, { bag: { cooked_shrimp: { loaded: 1 } }, purse: 1000 });
    const { h, inst, sc } = oneHero(M, { hp: 10 }, { hs });
    M.consumables.consume(inst, sc);
    const first = eats(sc)[0];
    if (!first || first.source !== 'own' || first.gold !== 0 || first.item !== 'cooked_shrimp' || hs.purse !== 1000) return 'the own stack was not eaten first, free: ' + JSON.stringify(first);
    h.otHp = null; h.hp = 10;
    sc.atMs = 5000;
    M.consumables.consume(inst, sc);
    const second = eats(sc)[1];
    if (!second || second.source !== 'store' || second.gold !== 15 || second.item !== STORE_FOOD) return 'an empty own stack did not fall to the store: ' + JSON.stringify(second);
    if (hs.purse !== 1000 - 15 || hs.tally.bought[STORE_FOOD] !== 1 || hs.tally.supplies.cooked_shrimp !== 1) return 'the ledger split is wrong: purse ' + hs.purse + ' ' + JSON.stringify(hs.tally);
    return null;
  },
  /* THE SLOT ORDER IS THE FALLBACK (Tyler 2026-10-21, designer-confirmed): slot 1 names the own Cooked Shrimp,
     slot 2 the store's food, both "My HP % at or below 80". Slot 1 eats the own stack, free; once it is gone
     slot 1 is out of stock and slot 2 buys the store food at the catalogue's price; above 80% nothing fires. */
  'configured-store-slot': (M) => {
    const hs = supplySession(M, { bag: { cooked_shrimp: { loaded: 1 } }, purse: 1000 });
    const at80 = [{ metric: 'self_hp_pct', op: 'lte', value: 80 }];
    const slots = M.conditions.heroSlots([{ action: { type: 'consume', id: 'cooked_shrimp' }, conditions: at80, join: 'and' },
      { action: { type: 'consume', id: STORE_FOOD }, conditions: at80, join: 'and' }], null);
    const { h, inst, sc } = oneHero(M, { hp: 85 }, { hs, slots });
    M.consumables.consume(inst, sc);
    if (eats(sc).length) return 'the slot fired above its condition (85% HP, condition at or below 80%)';
    h.hp = 75;
    M.consumables.consume(inst, sc);
    const first = eats(sc)[0];
    if (!first || first.source !== 'own' || first.item !== 'cooked_shrimp' || hs.purse !== 1000) return 'the own stack was not eaten first, free, at 75% HP: ' + JSON.stringify(first);
    h.otHp = null; h.hp = 75;
    sc.atMs = 5000;
    M.consumables.consume(inst, sc);
    const second = eats(sc)[1];
    const price = hs.basics[STORE_FOOD].price;
    if (!second || second.source !== 'store' || second.item !== STORE_FOOD || second.gold !== price) return 'out of own stock, the slot did not buy the store food at its price: ' + JSON.stringify(second);
    if (hs.purse !== 1000 - price || hs.tally.bought[STORE_FOOD] !== 1) return 'the purse or the tally is wrong: purse ' + hs.purse + ' ' + JSON.stringify(hs.tally);
    return null;
  },
  /* A FOOD THE PURSE CANNOT BUY ENDS THE HUNT ONLY WHEN NO SLOT CAN FEED (lane b-supplies-bury): slot 1 names
     the store's food, the purse is short of it, slot 2 names the own Cooked Trout (no version of slot 1's food, so
     slot 1 can't eat it). Slot 2 eats and the hunt goes on; with the trout gone and still no gold, the hunt ends gold_out. */
  'short-store-slot-falls-through': (M) => {
    const hs = supplySession(M, { bag: { cooked_trout: { loaded: 1 } }, purse: 1 });
    const below = [{ metric: 'self_hp_pct', op: 'lt', value: 80 }];
    const slots = M.conditions.heroSlots([{ action: { type: 'consume', id: STORE_FOOD }, conditions: below, join: 'and' },
      { action: { type: 'consume', id: 'cooked_trout' }, conditions: below, join: 'and' }], null);
    const { h, inst, sc } = oneHero(M, { hp: 50 }, { hs, slots });
    M.consumables.consume(inst, sc);
    const first = eats(sc)[0];
    if (!first || first.item !== 'cooked_trout' || first.source !== 'own') return 'slot 2 did not feed the hero past the unaffordable slot 1: ' + JSON.stringify(first);
    if (hs.goldOut) return 'an unaffordable slot ended the hunt while slot 2 could still feed';
    h.otHp = null; h.hp = 50; sc.atMs = 5000;
    M.consumables.consume(inst, sc);
    return hs.goldOut === true ? null : 'with no slot able to feed and no gold, the hunt did not end gold_out';
  },
  /* OWN GOODS FIRST (the owner, 2026-12-23): a slot naming the store's food or drink spends the hero's own version of it first, free, and
     buys only when that is gone; the run-out line names the same slot. Only its own version: Cooked Trout is never eaten for Salted Shrimp. */
  'store-slot-spends-own-first': (M) => {
    for (const [want, own, uses, low] of [[STORE_FOOD, 'cooked_shrimp', eats, 'hp'], [STORE_DRINK, 'turnip_juice', drinks, 'mana']]) {
      const hs = supplySession(M, { bag: { [own]: { loaded: 2 }, cooked_trout: { loaded: 5 } }, purse: 1000 });
      const x = oneHero(M, { hp: 100, mana: 100, [low]: 10 }, { hs, slots: M.conditions.heroSlots([{ action: { type: 'consume', id: want }, conditions: [], join: 'and' }], null) });
      for (let k = 0; k < 3; k++) { x.h.otHp = null; x.h.otMana = null; x.h[low] = 10; x.sc.atMs = k * 5000; M.consumables.consume(x.inst, x.sc); }
      const got = uses(x.sc).map((e) => e.item + ':' + e.source + ':' + e.gold).join(), price = hs.basics[want].price;
      if (got !== [own + ':own:0', own + ':own:0', want + ':store:' + price].join()) return 'a ' + want + ' slot over 2 ' + own + ' used ' + got;
      if (hs.purse !== 1000 - price) return 'the purse paid ' + (1000 - hs.purse) + ', want ' + price + ' (the hero\'s own is free)';
      const dry = x.sc.events.filter((e) => e.type === 'slot_dry');
      if (dry.length !== 1 || dry[0].item !== own || dry[0].next !== want || dry[0].slot !== 1) return 'the run-out line read ' + JSON.stringify(dry);
    }
    return null;
  },
  /* ...and the store being off for the hero never stops it eating its own through that slot; with none left the slot is struck. */
  'store-off-still-eats-own': (M) => {
    const hs = supplySession(M, { bag: { cooked_shrimp: { loaded: 1 } }, purse: 1000, supplySource: 'mine', onEmpty: 'end' });
    const x = oneHero(M, { hp: 10 }, { hs, slots: M.conditions.heroSlots([{ action: { type: 'consume', id: STORE_FOOD }, conditions: [], join: 'and' }], null) });
    M.consumables.consume(x.inst, x.sc);
    x.h.otHp = null; x.h.hp = 10; x.sc.atMs = 5000;
    M.consumables.consume(x.inst, x.sc);
    const got = eats(x.sc).map((e) => e.item + ':' + e.source).join();
    return got === 'cooked_shrimp:own' && hs.purse === 1000 ? null : 'with the store off the slot ate ' + (got || 'nothing') + ', purse ' + hs.purse;
  },
  /* SLOT 1 FIRST (Tyler 10-18): two slots whose conditions both pass and that both can act — the
     earlier slot fires and the later one does not; swap their places and the other one fires. */
  'slot-one-first': (M) => {
    const run = (order) => {
      const hs = supplySession(M, { bag: { cooked_shrimp: { loaded: 3 }, cooked_trout: { loaded: 3 } }, purse: 0 });
      const slots = M.conditions.heroSlots(order.map((id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 90 }], join: 'and' })), null);
      const { inst, sc } = oneHero(M, { hp: 50 }, { hs, slots });
      M.consumables.consume(inst, sc);
      return eats(sc).map((e) => e.item);
    };
    const a = run(['cooked_shrimp', 'cooked_trout']), b = run(['cooked_trout', 'cooked_shrimp']);
    if (a.join() !== 'cooked_shrimp') return 'with shrimp in slot 1 the hero ate ' + JSON.stringify(a);
    return b.join() === 'cooked_trout' ? null : 'with trout in slot 1 the hero ate ' + JSON.stringify(b);
  },
  /* §3.4 #7: a hunt never stops for lack of stock; only gold ends it (gold_out). */
  'never-stops-when-out': (M) => {
    const hs = supplySession(M, { bag: { cooked_shrimp: { loaded: 1, essential: true } }, purse: 100 });
    const { h, inst, sc } = oneHero(M, { hp: 10 }, { hs });
    for (let t = 0; t < 60000; t += 100) {
      sc.atMs = t;
      if (t % 1000 === 0) h.hp = Math.min(h.hp, 10);
      M.consumables.consume(inst, sc);
    }
    if (M.AR.endReasonAt(hs, 60000) === 'heals_out') return 'the empty own stack ended the hunt heals_out';
    const store = eats(sc).filter((e) => e.source === 'store').length;
    if (store !== Math.floor(100 / 15)) return store + ' store meals on 100 gold at 15, want ' + Math.floor(100 / 15);
    if (M.AR.endReasonAt(hs, 60000) !== 'gold_out') return 'an empty purse did not end the hunt gold_out (' + M.AR.endReasonAt(hs, 60000) + ')';
    return null;
  },
  /* CO-06 (Tyler 2026-10-19): food and drink share ONE 2 s cooldown; nothing else fires inside it, and under
     both thresholds the default bar eats first (eat-at stands before drink-at). */
  'one-shared-lane': (M) => {
    const lane = M.CD.CONSUMABLE_RULES.laneMs;
    if (lane !== 2000) return 'the shared food-and-drink cooldown is ' + lane + ' ms, Tyler ruled 2 s';
    const { h, inst, sc } = oneHero(M, { hp: 10, mana: 5 }, { hs: supplySession(M, { bag: { cooked_shrimp: { loaded: 5 } } }) });
    steps(inst, sc, consume(M), lane / 100, 0);
    const uses = sc.events.filter((e) => e.type === 'eat' || e.type === 'drink');
    if (uses.length !== 1) return uses.length + ' uses inside one ' + lane + ' ms cooldown';
    if (uses[0].type !== 'eat') return 'under both thresholds the hero ' + uses[0].type + ' first; the default bar eats first';
    sc.atMs = lane;
    M.consumables.consume(inst, sc);
    const after = sc.events.filter((e) => e.type === 'eat' || e.type === 'drink');
    return after.length === 2 && h.laneAt === 2 * lane ? null : 'the shared cooldown did not reopen at ' + lane + ' ms (' + after.length + ' uses)';
  },
  /* NO STARVING (Tyler 2026-10-19): drinks always fire too, yet a hero below eat-at AND drink-at on the default
     bar, with plenty of both, eats at least once every 2 s cooldown for 20 s; above eat-at it drinks, and a
     drink fires while its own over-time half still runs (replacing it). */
  'drink-never-starves-food': (M) => {
    const lane = M.CD.CONSUMABLE_RULES.laneMs;
    const { h, inst, sc } = oneHero(M, { hp: 10, maxHp: 10000, mana: 5, maxMana: 10000 }, { hs: supplySession(M, { purse: 1e6 }) });
    for (let t = 0; t < 20000; t += 100) { sc.atMs = t; M.consumables.consume(inst, sc); }
    const e = eats(sc).map((x) => x.atMs);
    if (e.length < 20000 / lane) return 'a hungry, thirsty hero ate ' + e.length + ' times in 20 s (want one every ' + lane + ' ms)';
    if (e.some((at, i) => i && at - e[i - 1] > lane)) return 'a gap between meals passed one cooldown: ' + JSON.stringify(e);
    const b = oneHero(M, { hp: 100, mana: 5, maxMana: 10000 }, { hs: supplySession(M, { purse: 1e6 }) });
    for (let t = 0; t <= lane; t += 100) { b.sc.atMs = t; M.consumables.consume(b.inst, b.sc); }
    const d = drinks(b.sc);
    if (d.length !== 2 || d[1].atMs !== lane) return 'a thirsty hero drank at ' + JSON.stringify(d.map((x) => x.atMs)) + '; the second drink must fire at ' + lane + ' while the first still ticks';
    return Array.isArray(b.h.otMana) && b.h.otMana[2] === 6 ? null : 'the second drink did not replace the over-time half: ' + JSON.stringify(b.h.otMana);
  },
  /* LIVE 10-21 (Andy: "make sure foods are usable while the regen potion is ticking"): a player's own bar
     with the DRINK slot first. A drink re-fired every cooldown while mana stays low held the ONE shared
     cooldown, so a hungry hero never ate. While the drink's over-time half lands, food goes first. */
  'food-while-a-drink-ticks': (M) => {
    const lane = M.CD.CONSUMABLE_RULES.laneMs;
    const slots = M.conditions.heroSlots([
      { action: { type: 'consume', id: STORE_DRINK }, conditions: [{ metric: 'self_mana_pct', op: 'lt', value: 90 }], join: 'and' },
      { action: { type: 'consume', id: STORE_FOOD }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 90 }], join: 'and' }], null);
    const { inst, sc } = oneHero(M, { hp: 10, maxHp: 100000, mana: 5, maxMana: 100000 }, { hs: supplySession(M, { purse: 1e6 }), slots });
    for (let t = 0; t < 20000; t += 100) { sc.atMs = t; M.consumables.consume(inst, sc); }
    const e = eats(sc).map((x) => x.atMs);
    if (!drinks(sc).length || drinks(sc)[0].atMs !== 0) return 'the bar\'s first slot (the drink) did not fire first: ' + JSON.stringify(drinks(sc).map((x) => x.atMs));
    if (e.length < 6) return 'a hungry hero ate ' + e.length + ' times in 20 s while its drink ticked (meals at ' + JSON.stringify(e) + ')';
    return e.some((at, i) => i && at - e[i - 1] > 2 * lane) ? 'a gap between meals passed two cooldowns: ' + JSON.stringify(e) : null;
  },
  /* ONE ITEM A SLOT (Tyler 2026-10-21, designer-confirmed): a crafted item comes from the hero's own stack ONLY —
     none left, the slot is out of stock and the NEXT slot fires (no hidden store fallback); a store item is
     bought per use, exactly that row; "Any food" is refused in plain words, never resolved. */
  'one-item-a-slot': (M) => {
    const hs = supplySession(M, { purse: 1e6 });
    hs.basics.salted_trout = { kind: 'heal', price: 40, heals: 60, mana: 0, partner: 'cooked_trout' };
    const eat = (bar) => {
      const x = oneHero(M, { hp: 45, maxHp: 100 }, { hs, slots: M.conditions.heroSlots(bar.map((id) => ({ action: { type: 'consume', id }, conditions: [], join: 'and' })), null) });
      M.consumables.consume(x.inst, x.sc);
      return eats(x.sc).map((e) => e.item + ':' + e.source).join();
    };
    if (eat(['salted_trout']) !== 'salted_trout:store') return 'a slot naming Salted Trout ate ' + eat(['salted_trout']);
    if (eat(['cooked_trout']) !== '') return 'a Cooked Trout slot with none left ate ' + eat(['cooked_trout']) + ' (a hidden fallback)';
    if (eat(['cooked_trout', STORE_FOOD]) !== STORE_FOOD + ':store') return 'slot 1 out of stock, slot 2 did not fire: ' + eat(['cooked_trout', STORE_FOOD]);
    for (const id of ['food', 'drink']) {
      const p = M.conditions.slotProblem({ action: { type: 'consume', id }, conditions: [], join: 'and' });
      if (!p || p.error !== 'choose_item') return 'the retired "' + id + '" slot answered ' + JSON.stringify(p) + ', not choose_item';
    }
    return null;
  },
  /* THE RUN-OUT LINE (Tyler 2026-10-21): the use that empties the hero's own stack says so, with the slot that
     takes over (the first slot of the same kind, in bar order, that can still supply) — an engine event the
     server's commit carries ("Cooked Shrimp ran out: slot 2 (Salted Shrimp) takes over"); with no such slot,
     next is null (the hunt plays on unhealed). */
  'run-out-names-the-takeover': (M) => {
    const run = (bar) => {
      const hs = supplySession(M, { bag: { cooked_shrimp: { loaded: 1 } }, purse: 1e6 });
      const x = oneHero(M, { hp: 10 }, { hs, slots: M.conditions.heroSlots(bar.map((id) => id && ({ action: { type: 'consume', id }, conditions: [], join: 'and' })), null) });
      M.consumables.consume(x.inst, x.sc);
      return x.sc.events.filter((e) => e.type === 'slot_dry');
    };
    const a = run(['cooked_shrimp', STORE_DRINK, STORE_FOOD]);
    if (a.length !== 1 || a[0].item !== 'cooked_shrimp' || a[0].next !== STORE_FOOD || a[0].slot !== 3 || a[0].u !== 1) return 'the run-out event read ' + JSON.stringify(a);
    const b = run(['cooked_shrimp']);
    return b.length === 1 && b[0].next === null && b[0].slot === null ? null : 'with no slot to take over the event read ' + JSON.stringify(b);
  },
  /* THE STARTER BAR (Tyler 2026-10-21): a NEW hero (nothing stored) runs slot 1 Cooked Shrimp (own, the kit's 20),
     slot 2 Salted Shrimp (store), both "My HP % below 60", slot 3 its own Turnip Juice and slot 4 the store's Thin Turnip
     Juice, both "My mana % below 30" (QA pass 14: own stock first, the store behind it, for drink as for food;
     1125-drink-own-first.sql); a hero with anything stored runs only what it stored (the game never adds a food). */
  'starter-bar': (M) => {
    const bar = M.conditions.heroSlots([], 'tank').filter((r) => r.slot.action.type === 'consume')
      .map((r) => [r.slot.action.id, r.slot.conditions.map((c) => c.metric + ' ' + c.op + ' ' + c.value).join()].join(' '));
    const want = ['cooked_shrimp self_hp_pct lt 60', 'salted_shrimp self_hp_pct lt 60', 'turnip_juice self_mana_pct lt 30', 'thin_turnip_juice self_mana_pct lt 30'];
    if (JSON.stringify(bar) !== JSON.stringify(want)) return 'a new hero\'s food and drink are ' + JSON.stringify(bar);
    if (M.kit.START_INVENTORY.cooked_shrimp !== M.kit.HERO_KIT.cooked_shrimp || !(M.kit.HERO_KIT.cooked_shrimp >= 60)) return 'the kit carries ' + M.kit.START_INVENTORY.cooked_shrimp + ' Cooked Shrimp, not the 60 slot 1 eats (lane/a29-econ, the audit R-11)';
    const stored = M.conditions.heroSlots([{ action: { type: 'ability', id: 'power_strike' }, conditions: [], join: 'and' }], 'tank');
    return stored.some((r) => r.slot.action.type === 'consume') ? 'a hero with a stored bar was given a food it never chose' : null;
  },
  /* §3.4 #4, spec §5 #10: default thresholds drink < 30%, food < 60% (12-targets 22.8); per-hero settings override. */
  'thresholds': (M) => {
    const R = M.CD.CONSUMABLE_RULES;
    if (R.drinkBelowPct !== 30 || R.foodBelowPct !== 60) return 'defaults are ' + R.drinkBelowPct + '/' + R.foodBelowPct + ', the spec says 30/60';
    const at = (hp, ctx) => { const x = oneHero(M, { hp, mana: 100 }, ctx); M.consumables.consume(x.inst, x.sc); return eats(x.sc).length; };
    if (at(60) !== 0 || at(59) !== 1) return 'food fires at 60% HP or not under it';
    /* The per-hero eat-at is RETIRED (Tyler 2026-10-23, c24): only the slot's own condition decides. */
    if (at(60, { foodBelowPct: 61 }) !== 0 || at(50, { foodBelowPct: 39 }) !== 1) return 'a retired per-hero food threshold still moves the slot';
    const dr = (mana) => { const x = oneHero(M, { mana }); M.consumables.consume(x.inst, x.sc); return drinks(x.sc).length; };
    return dr(30) === 0 && dr(29) === 1 ? null : 'drink fires at 30% mana or not under it';
  },
  /* CO-03 (rev. 2026-10-19, ALWAYS FIRES): an ability heal that just landed does not hold food back. */
  'eat-right-after-a-heal': (M) => {
    const { h, inst, sc } = oneHero(M, { hp: 10 });
    h.healedAt = 0;
    sc.atMs = 100;
    M.consumables.consume(inst, sc);
    return eats(sc).length === 1 ? null : 'the hero did not eat 100 ms after an ability heal';
  },
  /* P0 2026-10-19 (prod: every hunt since the core rebuild ate food, store and own, and healed.total read 0):
     the analyzer's healed total is the HP food restored — half at once, half over 6 s, the catalogue amount. */
  'tally-healed-is-hp-restored': (M) => {
    const run = (bag, basicsHeals) => {
      /* Own: a purse of 0, so the one trout is all there is; store: 40 of 126 HP, so one meal lifts it past eat-at. */
      const hs = supplySession(M, { bag, purse: basicsHeals === undefined ? 0 : 1000 });
      if (basicsHeals !== undefined) hs.basics[STORE_FOOD] = Object.assign({}, hs.basics[STORE_FOOD], { heals: basicsHeals });
      const x = oneHero(M, { hp: 40, maxHp: basicsHeals === undefined ? 400 : 126 }, { hs });
      steps(x.inst, x.sc, consume(M), 1, 0);
      const instant = x.h.hp - 40;
      steps(x.inst, x.sc, consume(M), 69, 100);
      const t = M.tally.tallyEvents(x.sc.events, M.tally.rosterOf(x.w)).heroes[1];
      return { instant, restored: x.h.hp - 40, healed: t ? t.healed : null, eats: eats(x.sc) };
    };
    const heals = M.ITEMS.cooked_trout.heals;
    const own = run({ cooked_trout: { loaded: 1 } });
    if (own.eats.length !== 1) return 'the trout was eaten ' + own.eats.length + ' times (one in the bag, no gold)';
    if (own.instant !== Math.floor(heals / 2)) return 'the instant half raised HP ' + own.instant + ', want ' + Math.floor(heals / 2);
    if (own.restored !== heals) return 'over 7 s the trout restored ' + own.restored + ' of ' + heals;
    if (!own.healed || own.healed.total !== heals || own.healed.bySource.cooked_trout !== heals) return 'tally.healed ' + JSON.stringify(own.healed) + ' is not the ' + heals + ' HP the trout restored';
    /* A store row heals by the SERVER's catalogue amount (hs.basics), and the tally says so. */
    const store = run({}, 72);
    if (store.eats.length !== 1 || store.eats[0].source !== 'store') return 'the store food was not bought: ' + JSON.stringify(store.eats);
    if (store.restored !== 72 || !store.healed || store.healed.total !== 72 || store.healed.bySource[STORE_FOOD] !== 72) return 'store food restored ' + store.restored + ', tally ' + JSON.stringify(store.healed) + ', want 72 and 72';
    return null;
  },
  /* ALWAYS FIRES (Coordinator 2026-10-19): a second food while the first's over-time half runs fires as soon as
     the lane reopens; its instant half lands and its over-time half REPLACES the running one (no stacking).
     A purse of 0: the two trout are all there is (with gold, store food would replace the second's half in turn). */
  'food-during-over-time': (M) => {
    const { h, w, inst, sc } = oneHero(M, { hp: 40, maxHp: 1000 }, { hs: supplySession(M, { bag: { cooked_trout: { loaded: 2 } }, purse: 0 }) });
    const heals = M.ITEMS.cooked_trout.heals; const half = Math.floor(heals / 2);
    const lane = M.CD.CONSUMABLE_RULES.laneMs;
    M.consumables.consume(inst, sc);
    sc.atMs = lane - 100;
    M.consumables.consume(inst, sc);
    if (eats(sc).length !== 1) return 'a second food fired inside the shared lane';
    const before = h.hp;
    /* The first trout's ticks that landed by the reopen (one a second, the first at 1 s). */
    const later = heals - half; const n = 6; const landedTicks = lane / M.CD.CONSUMABLE_RULES.overTimeTickMs;
    const firstTicks = Array.from({ length: landedTicks }, (_, i) => Math.floor((later - Math.floor(later / n) * i) / (n - i))).reduce((a, b) => a + b, 0);
    const tickedBefore = before - 40 - half;
    sc.atMs = lane;
    M.consumables.consume(inst, sc);
    if (eats(sc).length !== 2) return 'the second food did not fire while the first over-time half ran (' + eats(sc).length + ' eaten)';
    if (h.hp !== 40 + half + firstTicks + half) return 'at the reopen HP went ' + before + ' -> ' + h.hp + ', want the first trout\'s ' + landedTicks + ' ticks (' + firstTicks + ', ' + tickedBefore + ' before) and the instant ' + half;
    if (!Array.isArray(h.otHp) || h.otHp[0] !== heals - half || h.otHp[2] !== 6) return 'the second over-time half did not replace the first: ' + JSON.stringify(h.otHp);
    steps(inst, sc, consume(M), 80, lane + 100);
    const want = 40 + half + firstTicks + heals;
    if (h.hp !== want) return 'after both trout HP is ' + h.hp + ', want ' + want + ' (the first over-time half is replaced, never stacked)';
    const t = M.tally.tallyEvents(sc.events, M.tally.rosterOf(w)).heroes[1];
    return t && t.healed.total === h.hp - 40 ? null : 'tally.healed ' + JSON.stringify(t && t.healed) + ' is not the ' + (h.hp - 40) + ' HP restored';
  },
  /* BOTH PATHS (CLAUDE.md §4, AWAY-1): a solo hunt span that starts hurt eats its own shrimp, and the analyzer
     credits the HP food restored ATTENDED (cut into 2 s windows, the world decoded at every cut) and AWAY (one
     window, ctx.away) alike: more than 0, from the food eaten, at least every instant half that landed and at
     most what the meals hold, and the same number both ways. */
  'span-healed-attended-and-away': (M) => {
    const run = (away) => {
      const fx = spanFixture(M, 11, { spanMs: 60000, members: [member(M, 'a', { unitId: 1, hp: 30, maxHp: 300 })] });
      fx.inst.world.units.find((u) => u.side === 'hero').hp = 30;
      if (away) fx.ctx.away = true;
      const out = JSON.parse(runSpan(M, fx, away ? [] : Array.from({ length: 29 }, (_, i) => T0 + (i + 1) * 2000)));
      const meals = out.events.filter((e) => e.type === 'eat' && e.u === 1);
      const t = M.tally.tallyEvents(out.events, { heroes: [1], kinds: {} }).heroes[1];
      return { meals, healed: t ? t.healed : null };
    };
    const a = run(false); const b = run(true);
    for (const [path, r] of [['attended', a], ['away', b]]) {
      if (!r.meals.length) return path + ': the hurt hero ate nothing';
      const lo = r.meals.reduce((n, e) => n + e.landed, 0); const hi = r.meals.reduce((n, e) => n + e.amount, 0);
      if (!r.healed || !(r.healed.total > 0)) return path + ': ' + r.meals.length + ' meals and tally.healed ' + JSON.stringify(r.healed);
      if (r.healed.total < lo || r.healed.total > hi) return path + ': tally.healed ' + r.healed.total + ' is outside [' + lo + ', ' + hi + '] (instant halves landed .. meals held)';
      if (Object.keys(r.healed.bySource).some((k) => !r.meals.some((e) => e.item === k))) return path + ': healed from a food never eaten ' + JSON.stringify(r.healed.bySource);
    }
    return JSON.stringify(a.healed) === JSON.stringify(b.healed) ? null : 'attended healed ' + JSON.stringify(a.healed) + ', away ' + JSON.stringify(b.healed);
  },
  /* OFF MEANS OFF: the hero's own version on a slot switched Off is kept (goods saved to sell), so the store's slot buys and its item_qty reads
     none of it; the run-out line of another food names what the slot buys. A slot of some other food switched Off keeps nothing. */
  'store-slot-keeps-what-is-off': (M) => {
    for (const [offId, want] of [['cooked_shrimp', STORE_FOOD + ':store'], ['cooked_trout', 'cooked_shrimp:own']]) {
      const bar = [{ action: { type: 'consume', id: STORE_FOOD }, conditions: [], join: 'and' }, { action: { type: 'consume', id: offId }, conditions: [], join: 'and', enabled: false }];
      const hs = supplySession(M, { bag: { cooked_shrimp: { loaded: 5 }, cooked_trout: { loaded: 5 } }, purse: 1000 });
      const x = oneHero(M, { hp: 10 }, { hs, slots: M.conditions.heroSlots(bar, null) });
      M.consumables.consume(x.inst, x.sc);
      const got = eats(x.sc).map((e) => e.item + ':' + e.source).join();
      if (got !== want) return offId + ' switched Off and 5 Cooked Shrimp carried: the ' + STORE_FOOD + ' slot used ' + got + ', want ' + want;
    }
    const hs = supplySession(M, { bag: { cooked_trout: { loaded: 1 }, cooked_shrimp: { loaded: 5 } }, purse: 1000 });
    const bar = [['cooked_trout', true], [STORE_FOOD, true], ['cooked_shrimp', false]].map(([id, enabled]) => ({ action: { type: 'consume', id }, conditions: [], join: 'and', enabled }));
    const x = oneHero(M, { hp: 10 }, { hs, slots: M.conditions.heroSlots(bar, null) });
    M.consumables.consume(x.inst, x.sc);
    const dry = x.sc.events.filter((e) => e.type === 'slot_dry');
    return dry.length === 1 && dry[0].next === STORE_FOOD && dry[0].slot === 2 ? null : 'the last Cooked Trout eaten, its run-out line read ' + JSON.stringify(dry);
  },
  /* BOTH PATHS for own goods first: a bar naming only the store's food, viewed (2 s windows) and with the browser closed (one window), eats
     the same own Cooked Shrimp first and buys the same meals after. */
  'span-own-first-attended-and-away': (M) => {
    const run = (away) => {
      const a = member(M, 'a', { unitId: 1, hp: 30, maxHp: 300, bag: { cooked_shrimp: { loaded: 2 } } });
      a.hs.basics = supplySession(M).basics; a.hs.purse = 1000;
      a.hero.slots = M.conditions.heroSlots([{ action: { type: 'consume', id: STORE_FOOD }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 90 }], join: 'and' }], null);
      const fx = spanFixture(M, 11, { spanMs: 60000, members: [a] });
      fx.inst.world.units.find((u) => u.side === 'hero').hp = 30;
      if (away) fx.ctx.away = true;
      const out = JSON.parse(runSpan(M, fx, away ? [] : Array.from({ length: 29 }, (_, i) => T0 + (i + 1) * 2000)));
      return out.events.filter((e) => e.type === 'eat' && e.u === 1).map((e) => e.atMs + ' ' + e.item + ' ' + e.source);
    };
    const a = run(false), b = run(true);
    for (const [path, r] of [['attended', a], ['away', b]]) {
      const src = r.map((x) => x.split(' ').slice(1).join(' '));
      if (src.length < 3 || src[0] !== 'cooked_shrimp own' || src[1] !== 'cooked_shrimp own' || src.slice(2).some((x) => x !== STORE_FOOD + ' store')) return path + ': the meals were ' + JSON.stringify(r);
    }
    return JSON.stringify(a) === JSON.stringify(b) ? null : 'attended ate ' + JSON.stringify(a) + ', away ' + JSON.stringify(b);
  },
  /* A ROOM WHOSE SUPPLIES ARE FREE (the ground's `freeSupplies`, Mossback's: src/data/world-boss.js): a hero with two shrimps and one with none, neither with
     a coin, both set to End the Hunt, eat as they would anywhere; nothing leaves the bag, the purse or the tally and neither is sent home, a minute of
     watched or of closed play. The same minute on the same ground without it spends the shrimps and ends the other for want of food. */
  'free-room-takes-nothing': (M) => {
    const run = (free, away) => {
      const slots = () => M.conditions.heroSlots([{ action: { type: 'consume', id: STORE_FOOD }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 90 }], join: 'and' }], null);
      const own = member(M, 'a', { unitId: 1, seat: 0, hp: 30, maxHp: 300, bag: { cooked_shrimp: { loaded: 2 } } }), none = member(M, 'b', { unitId: 2, seat: 1, hp: 30, maxHp: 300, bag: {} });
      for (const m of [own, none]) { m.hs.basics = supplySession(M).basics; m.hs.purse = 0; m.hs.goldFloor = 1000; m.hs.supplySource = 'mine'; m.hs.onEmpty = 'end'; m.hero.slots = slots(); }
      const fx = spanFixture(M, 11, { spanMs: 60000, members: [own, none], ground: groundRow(free ? { freeSupplies: true } : {}) });
      for (const u of fx.inst.world.units) if (u.side === 'hero') u.hp = 30;
      if (away) fx.ctx.away = true;
      const out = JSON.parse(runSpan(M, fx, away ? [] : Array.from({ length: 29 }, (_, i) => T0 + (i + 1) * 2000)));
      const ate = (u) => out.events.filter((e) => e.type === 'eat' && e.u === u);
      return { a: ate(1).length, b: ate(2).length, gold: out.events.reduce((n, e) => n + (e.type === 'eat' ? e.gold : 0), 0), left: own.hs.bag.cooked_shrimp.left, purse: own.hs.purse + none.hs.purse,
        tally: out.members.map((m) => [m.tally.supplies, m.tally.bought]), ended: out.members.map((m) => m.ended) };
    };
    for (const away of [false, true]) {
      const r = run(true, away), at = away ? 'closed: ' : 'watched: ';
      if (r.a < 3 || r.b < 3) return at + 'they ate ' + r.a + ' and ' + r.b + ' times';
      if (r.gold !== 0 || r.purse !== 0 || r.left !== 2 || JSON.stringify(r.tally) !== '[[{},{}],[{},{}]]') return at + 'the room took something: ' + JSON.stringify(r);
      if (r.ended.some(Boolean)) return at + 'a hero was sent home: ' + JSON.stringify(r.ended);
      const c = run(false, away);
      if (c.a !== 2 || c.left !== 0 || c.b !== 0 || !c.ended.some(Boolean)) return at + 'any other room gave its supplies away: ' + JSON.stringify(c);
    }
    /* a shot and a cast's volley cost what a meal does, and a store buy there opens no sheaf to carry out */
    const hs = supplySession(M, { purse: 0, supplySource: 'mine', onEmpty: 'end' });
    const shot = M.SB.BASIC_SUPPLIES.find((b) => b.kind === 'ammo' && !/_rune$/.test(b.id));
    hs.basics = { [shot.id]: { kind: 'ammo', price: 2, heals: 0, mana: 0, partner: shot.partner } };
    if (M.AR.resolveLine(hs, shot.partner, undefined).id) return 'an empty purse shot a store arrow';
    hs.free = true;
    const l = M.AR.resolveLine(hs, shot.partner, undefined);
    if (l.id !== shot.id || l.price !== 0 || !M.AR.takeLine(hs, l, 0) || M.AR.usePrices(hs, shot.id, 3).join() !== '0,0,0' || hs.purse !== 0 || JSON.stringify([hs.carry, hs.tally.bought]) !== '[{},{}]') return 'a free shot: ' + JSON.stringify([l, hs.carry, hs.tally.bought]);
    return null;
  },
  /* Persisted: an over-time half survives a settle cut (encode/decode between sub-steps). */
  'over-time-survives-a-cut': (M) => {
    const run = (cut) => {
      const x = oneHero(M, { hp: 40, maxHp: 1000, mana: 10 }, { hs: supplySession(M, { bag: { cooked_trout: { loaded: 2 } } }) });
      let w = x.w;
      for (let t = 0; t < 8000; t += 100) {
        if (cut && t % 700 === 0) { w = M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(w)))); x.inst.world = w; }
        x.sc.atMs = t;
        M.consumables.consume(x.inst, x.sc);
      }
      return JSON.stringify([M.worldstate.encode(w), x.sc.events]);
    };
    return run(false) === run(true) ? null : 'a cut changed the hunt: an over-time field is not persisted';
  },
};

const mutants = [
  { name: 'a potion restores HP and mana', case: 'rows-validate',
    edits: [['src/data/consumables.js', "  drink: Object.freeze({ stat: 'mana', supply: 'mana' }),", "  drink: Object.freeze({ stat: 'mana', supply: 'mana' }),\n  potion: Object.freeze({ stat: 'hp', supply: 'heal' }),"]] },
  { name: 'a drink restores HP', case: 'food-hp-drink-mana',
    edits: [['src/data/consumables.js', "  drink: Object.freeze({ stat: 'mana', supply: 'mana' }),", "  drink: Object.freeze({ stat: 'hp', supply: 'mana' }),"]] },
  { name: 'the whole amount lands at once', case: 'half-now-half-over-6s',
    edits: [['src/data/consumables.js', '  instantPct: 50,', '  instantPct: 100,']] },
  { name: 'the over-time half is dropped', case: 'half-now-half-over-6s',
    edits: [['src/core/hunt/consumables.js', '      const landed = raise(u, stat, part);', '      const landed = raise(u, stat, 0);']] },
  { name: 'a crafted slot buys its store partner when empty (the hidden fallback)', case: 'one-item-a-slot',
    edits: [['src/core/action-rules.js', "  if (c && c.source === 'own') return leftOf(hs, want) > 0 ? { id: want, source: 'own', price: 0 } : { why: 'none' };",
      "  if (c && c.source === 'own' && !(leftOf(hs, want) > 0) && shopShotFor(hs, want)) return { id: shopShotFor(hs, want).id, source: 'store', price: shopShotFor(hs, want).price };\n  if (c && c.source === 'own') return leftOf(hs, want) > 0 ? { id: want, source: 'own', price: 0 } : { why: 'none' };"]] },
  { name: 'the retired Any food resolves again', case: 'one-item-a-slot',
    edits: [['src/core/hunt/conditions.js', "  if (s.action.type === 'consume' && (s.action.id === 'food' || s.action.id === 'drink')) return { error: 'choose_item' };\n", '']] },
  { name: 'the run-out line names no takeover', case: 'run-out-names-the-takeover',
    edits: [['src/core/hunt/consumables.js', '    const next = takeover(hero, kind, line.id);', '    const next = null;']] },
  { name: 'the takeover is counted among the stored rows, not the bar', case: 'run-out-names-the-takeover',
    edits: [['src/core/hunt/consumables.js', "slot: Number.isInteger(r.at) ? r.at + 1 : null };", "slot: 1 };"]] },
  { name: 'the starter bar forgets the store shrimp', case: 'starter-bar',
    edits: [['src/data/start-kit.js', "  startSlot('d_food_store', 'salted_shrimp', 'self_hp_pct', 60),\n", '']] },
  { name: 'the starter bar forgets its own drink (the store\'s juice only)', case: 'starter-bar',
    edits: [['src/data/start-kit.js', "  startSlot('d_drink_own', 'turnip_juice', 'self_mana_pct', 30),\n", '']] },
  { name: 'every hero gets the starter food, not only a new one', case: 'starter-bar',
    edits: [['src/core/hunt/conditions.js', '  const fresh = !list.some((s) => s && !slotProblem(s));', '  const fresh = !has(\'consume\');']] },
  { name: 'an empty stack stops eating (the store never takes over)', case: 'never-stops-when-out',
    edits: [['src/core/action-rules.js', "    if (!storeAllowed(hs)) return { why: 'store_off' };", "    if (hs) return { why: 'store_off' };"]] },
  { name: 'a store use the purse cannot pay ends nothing', case: 'never-stops-when-out',
    edits: [['src/core/hunt/consumables.js', "      if (w.why === 'gold_short') { if (w.kind === 'food') starved = true; return { why: 'gold_short' }; }", "      if (w.why === 'gold_short') return { why: 'gold_short' };"]] },
  { name: 'the first unaffordable food ends the hunt (slot 2 never asked)', case: 'short-store-slot-falls-through',
    edits: [['src/core/hunt/consumables.js', "      if (w.why === 'gold_short') { if (w.kind === 'food') starved = true; return { why: 'gold_short' }; }",
      "      if (w.why === 'gold_short') { if (w.kind === 'food') hero.hs.goldOut = true; return { why: 'gold_short' }; }"]] },
  { name: 'a store slot buys while the hero carries its own version', case: 'store-slot-spends-own-first',
    edits: [['src/core/action-rules.js', "    if (!buys && leftOf(hs, b.partner) > 0) return { id: b.partner, source: 'own', price: 0 };\n", '']] },
  { name: 'a store slot eats any own food, not its own version only', case: 'store-slot-spends-own-first',
    edits: [['src/core/action-rules.js', "    if (!buys && leftOf(hs, b.partner) > 0) return { id: b.partner, source: 'own', price: 0 };\n",
      "    const any = Object.keys(hs.bag).find((k) => leftOf(hs, k) > 0 && CONSUMABLES[k]);\n    if (any) return { id: any, source: 'own', price: 0 };\n"]] },
  { name: 'the run-out line names the crafted item it just ran out of', case: 'store-slot-spends-own-first',
    edits: [['src/core/hunt/consumables.js', '    const w = resolveLine(hero.hs, id, null, r.slot.buys);\n    if (w.id && !w.why) return { item: w.id,', '    const w = resolveLine(hero.hs, id, null, r.slot.buys);\n    if (w.id && !w.why) return { item,']] },
  { name: 'a store slot eats the own version a slot switched Off keeps', case: 'store-slot-keeps-what-is-off',
    edits: [['src/core/hunt/conditions.js', "slot: buys(s) ? { ...s, buys: true } : s, at", 'slot: s, at']] },
  { name: 'any food switched Off keeps every own food', case: 'store-slot-keeps-what-is-off',
    edits: [['src/data/consumables.js', 's.enabled === false && s.action.id === twin)', "s.enabled === false && s.action.type === 'consume')"]] },
  { name: 'the run-out line promises the food a slot switched Off keeps', case: 'store-slot-keeps-what-is-off',
    edits: [['src/core/hunt/consumables.js', 'resolveLine(hero.hs, id, null, r.slot.buys)', 'resolveLine(hero.hs, id)']] },
  { name: 'the store off strikes the slot over the hero\'s own stock', case: 'store-off-still-eats-own',
    edits: [['src/core/action-rules.js', "    if (!buys && leftOf(hs, b.partner) > 0) return { id: b.partner, source: 'own', price: 0 };\n    if (!storeAllowed(hs)) return { why: 'store_off' };",
      "    if (!storeAllowed(hs)) return { why: 'store_off' };\n    if (!buys && leftOf(hs, b.partner) > 0) return { id: b.partner, source: 'own', price: 0 };"]] },
  { name: 'span: a store slot buys while the hero carries its own version', case: 'span-own-first-attended-and-away',
    edits: [['src/core/action-rules.js', "    if (!buys && leftOf(hs, b.partner) > 0) return { id: b.partner, source: 'own', price: 0 };\n", '']] },
  { name: 'the free room charges like any other', case: 'free-room-takes-nothing',
    edits: [['src/core/combat-sim.js', 'm.hs.free = !!ctx.ground && ctx.ground.freeSupplies === true;', 'm.hs.free = false;']] },
  { name: 'every room is free', case: 'free-room-takes-nothing',
    edits: [['src/core/combat-sim.js', 'm.hs.free = !!ctx.ground && ctx.ground.freeSupplies === true;', 'm.hs.free = true;']] },
  { name: 'the free room takes the hero\'s own food', case: 'free-room-takes-nothing',
    edits: [['src/core/action-rules.js', "  if (hs.free === true) return true;\n  l.left", '  l.left']] },
  { name: 'the free room buys from the purse', case: 'free-room-takes-nothing',
    edits: [['src/core/action-rules.js', '  if (hs.free === true) return want;\n', '']] },
  { name: 'the free room keeps the hero\'s own-stock-only setting', case: 'free-room-takes-nothing',
    edits: [['src/core/action-rules.js', "(hs.free === true || hs.supplySource === 'store'", "(hs.supplySource === 'store'"]] },
  { name: 'the free room still names a price', case: 'free-room-takes-nothing',
    edits: [['src/core/action-rules.js', 'price: hs.free === true ? 0 : b.price } :', 'price: b.price } :']] },
  { name: 'the free room asks what the purse can pay', case: 'free-room-takes-nothing',
    edits: [['src/core/action-rules.js', '  return hs.free === true || Math.max(0, int(hs.purse, 0))', '  return Math.max(0, int(hs.purse, 0))']] },
  { name: 'the last slot is tried first', case: 'slot-one-first',
    edits: [['src/core/hunt/conditions.js', '  for (const row of rows) {\n    const t = testSlot(inst, u, h, row.slot, atMs, true);', '  for (const row of rows.slice().reverse()) {\n    const t = testSlot(inst, u, h, row.slot, atMs, true);']] },
  { name: 'a store use is free', case: 'configured-store-slot',
    edits: [['src/core/action-rules.js', '    hs.purse = Math.max(0, int(hs.purse, 0)) - b.price;', '    hs.purse = Math.max(0, int(hs.purse, 0));']] },
  { name: 'the starter bar drinks first (a drink starves food)', case: 'starter-bar',
    edits: [['src/data/start-kit.js', "  startSlot('d_food', 'cooked_shrimp', 'self_hp_pct', 60),\n", ''],
      ['src/data/start-kit.js', "  startSlot('d_drink', 'thin_turnip_juice', 'self_mana_pct', 30),\n", "  startSlot('d_drink', 'thin_turnip_juice', 'self_mana_pct', 30),\n  startSlot('d_food', 'cooked_shrimp', 'self_hp_pct', 60),\n"]] },
  { name: 'a drink waits for its running over-time half', case: 'drink-never-starves-food',
    edits: [['src/core/hunt/consumables.js', "  if (int(u[stat]) >= int(u[MAX_OF[stat]])) return null;\n  const line = resolveLine(hero.hs, action.id, null, slot.buys);", "  if (int(u[stat]) >= int(u[MAX_OF[stat]])) return null;\n  if (kind === 'drink' && u.otMana) return { kind, why: 'ticking' };\n  const line = resolveLine(hero.hs, action.id, null, slot.buys);"]] },
  { name: 'a ticking drink keeps its bar place (food starves)', case: 'food-while-a-drink-ticks',
    edits: [['src/core/hunt/consumables.js', '  if (!Array.isArray(u.otMana)) return rows;', '  return rows;']] },
  { name: 'the shared cooldown back at 1 s', case: 'one-shared-lane',
    edits: [['src/data/consumables.js', '  laneMs: 2000,', '  laneMs: 1000,']] },
  { name: 'food and drink each keep their own lane', case: 'one-shared-lane',
    edits: [['src/core/hunt/consumables.js', '    if (int(u.laneAt) > sc.atMs) continue;\n    const hero = heroes', '    const hero = heroes']] },
  { name: 'food eats at its threshold, not under it', case: 'thresholds',
    edits: [['src/core/hunt/conditions.js', "    case 'lt': return a < b;", "    case 'lt': return a <= b;"]] },
  { name: 'food restores HP but credits no heal (the prod P0: healed.total 0)', case: 'tally-healed-is-hp-restored',
    edits: [['src/core/hunt/consumables.js', "  if (landed > 0) sc.emit(makeEvent('heal'", "  if (landed < 0) sc.emit(makeEvent('heal'"]] },
  { name: 'span: food credits no heal, attended or away', case: 'span-healed-attended-and-away',
    edits: [['src/core/hunt/consumables.js', "  if (landed > 0) sc.emit(makeEvent('heal'", "  if (landed < 0) sc.emit(makeEvent('heal'"]] },
  { name: 'span: the instant half is not credited', case: 'span-healed-attended-and-away',
    edits: [['src/core/hunt/consumables.js', "  if (stat === 'hp') healed(u, landed, line.id, sc);\n  /* The hero's own stack", "  /* The hero's own stack"]] },
  { name: 'a food heals 0', case: 'tally-healed-is-hp-restored',
    edits: [['src/core/hunt/consumables.js', '  const amount = supplyOn(inst, u, stat, lineAmount(hero.hs, line));', '  const amount = 0 * supplyOn(inst, u, stat, lineAmount(hero.hs, line));']] },
  { name: 'the over-time ticks are not credited', case: 'tally-healed-is-hp-restored',
    edits: [['src/core/hunt/consumables.js', "      if (stat === 'hp') healed(u, landed, item, sc);\n", '']] },
  { name: 'food waits for the running over-time half', case: 'food-during-over-time',
    edits: [['src/core/hunt/consumables.js', "  if (int(u[stat]) >= int(u[MAX_OF[stat]])) return null;\n  const line = resolveLine(hero.hs, action.id, null, slot.buys);", "  if (int(u[stat]) >= int(u[MAX_OF[stat]])) return null;\n  if (kind === 'food' && u.otHp) return { kind, why: 'ticking' };\n  const line = resolveLine(hero.hs, action.id, null, slot.buys);"]] },
  { name: 'a second over-time half stacks on the first', case: 'food-during-over-time',
    edits: [['src/core/hunt/consumables.js', '  u[OT_KEY[stat]] = later > 0 ? [later,', '  u[OT_KEY[stat]] = later > 0 ? [later + (Array.isArray(u[OT_KEY[stat]]) ? u[OT_KEY[stat]][0] : 0),']] },
  { name: 'food waits after an ability heal', case: 'eat-right-after-a-heal',
    edits: [['src/core/hunt/consumables.js', "  if (int(u[stat]) >= int(u[MAX_OF[stat]])) return null;\n  const line = resolveLine(hero.hs, action.id, null, slot.buys);", "  if (int(u[stat]) >= int(u[MAX_OF[stat]])) return null;\n  if (kind === 'food' && Number.isInteger(u.healedAt)) return { kind, why: 'healed' };\n  const line = resolveLine(hero.hs, action.id, null, slot.buys);"]] },
  { name: 'the over-time half is not persisted', case: 'over-time-survives-a-cut',
    edits: [['src/core/hunt/consumables.js', "  unit: Object.freeze([['laneAt', 'int'], ['otHp', 'json'], ['otMana', 'json']]),",
      "  unit: Object.freeze([['laneAt', 'int'], ['otMana', 'json']]),"]] },
];

await suiteH4('hunt-core/consumables', cases, mutants);
