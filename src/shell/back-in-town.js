// ════════════════════════════════════════════════════════════════════════
// src/shell/back-in-town.js — "BACK IN TOWN": THE TRIP HOME AS A LIST OF PRESSES.
//
// Tyler 2026-11-11: the whole UX must flow, and coming back from a hunt had no
// guided flow (after 4 h the summary's gold button was still the first tutorial
// card, selling had four routes, depositing was one press per stack). The hunt
// summary (windows/hunt-summary.js) shows these steps under the hunt's numbers,
// each ONE press with its real count and value, in the order a player does them:
//   equip     what Equip upgrades would put on (upgrade-plan.js): ONE `equip`
//   sell      every stack the LOOT PLAN marks Sell (Dispatch loot's own rule) AND the junk no plan
//             holds (balance program L03, 2026-11-20: "Sell junk for N gp" on the end card; the
//             junk is the Shop's own "Sell all junk" set, bag-model.js lootToSell, never a second
//             rule): ONE `vendor_sell_many`, N at the shop's bids. All junk, it reads "Sell junk for N"
//   spare     SELL SPARE GEAR (loot-for.js spareOf, the Shop's button): the outgrown pieces no hero has a use for (never an upgrade, a
//             sidegrade of a cut, a piece the hero grows into or a Rare): ONE `vendor_sell_many` at the shop's bids, sold on like Sell
//   always    after that sale, the junk it sold that had no plan: "Always sell these", ONE
//             hr_loot_rule_set a stack (the existing per-item plan, Sell), so the next card's
//             sale is the plan's; done once the server's plan says Sell for each
//   deposit   every stack the loot plan marks Deposit: ONE hr_bank_move_many, all
//             or nothing (depositPlanned below, session/storage-intents.js)
//   materials         any the bag holds with no loot rule: Deposit all materials (bag-relief.js)
//   room              at the bag's near-full line: the bag's next rung at its price (bag-relief.js)
//   bless     every Blessing not on, while the purse covers the next one: the
//             Services tab's own Bless all (bless-all.js); never after a hunt whose death costs nothing (the Tower).
//             Its line says what a Blessing does (L03, retention R6), from the server's tier rows
//   ground    THE NEXT GROUND (hunt-list.js nextGroundFrom; audit 2026-11-18 A12: on a phone Hunt again kept a hero in the Mill Cellar all night
//             after Level 5 and nothing said there was a better ground): the Hunts list's Recommended ground when it is a step up from the one
//             just hunted, by the server's Levels, its Show opening that ground in Hunts. Never the gold press (it points, Hunt again stays),
//             EXCEPT after a ground outgrown (audit 2026-11-19 L2: the card opened on a greyed Hunt again and this row sat under the sticky
//             foot): Hunt again can't go, so the next ground is the press over every chore, the summary's foot carrying it as Go to <ground>
//   work      OUT OF STAMINA, A JOB (Tyler 2026-12-21: "if they come back with zero stamina they can go gather/craft"; playtest loops 8 to 10
//             quit on a return with nothing to do): a hunt that ended `stamina` while its hero stands idle in town without the stamina for a
//             hunt (away-party.js rested). Town work uses none, so its press opens Work's Jobs list, the first row and the gold press ahead of the
//             chores: Hunt again would stop within minutes (under 30 min back), or be refused with none. The away card's own press says the same
//             (away-party.js nextOf `work`)
//   tower     THE BURNING TOWER'S FIRST CLIMB (session/tower-sections.js towerWaits): from its Level until the hero has cleared a floor, after the chores,
//             its press opening the Tower's Climb tab. Never for a seat its leader moves, nor a hero with no stamina for it
//   again     Hunt again, the summary's own press
//   buy       THE NEXT BUY (next-buy.js, lane/a-next-steps; audit 2026-11-15 F12/F20: gold piled up and this card went silent): the one most
//             useful thing the purse covers, last, its Show opening where it is bought. Never the gold press: it points, it buys nothing
// PURE except depositPlanned (the one intent helper). Every count and value is the
// server's: the bag, the worn set, the loot plan, the shop's bids, the depot and the
// Blessings all come from the envelope's sections; nothing here is a gate the server
// trusts. A step with nothing to do is not listed; a step the player pressed on this
// card that now has nothing left is listed as done, so the player sees what happened;
// the first open step is the card's ONE gold press, else Hunt again is (after a ground outgrown, the next ground is).
// ════════════════════════════════════════════════════════════════════════
import { sellPlan, saleTerms, sellQty, isStartKit, lootToSell, kindOf, upgradeNeeds } from './bag-model.js';
import { reliefSteps } from './bag-relief.js';
import { upgradeWords } from './upgrade-plan.js';
import { upgradeOf } from './widgets/upgrade-line.js';
import { storeWords } from './intent-words.js';
import { spareOf } from './loot-for.js';
import { nextBuyOf, worthIt } from './next-buy.js';
import { outfitHeroes, outfitPlan, outfitWords } from './party-outfit.js';
import { bagOf, bagRoomOf, bankOf, depotOf, bagExpandOf, rulesOf, shopOf, blessingsOf, goldOf, nameOf } from '../session/item-sections.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { coachWindow } from '../data/hunt-tutorial.js';
import { moveStorageMany } from '../session/storage-intents.js';
import { huntOf, goldFloorOf, sessionModeOfHunt, huntBestsOf, serverNowOf } from '../session/hunt-sections.js';
import { homeOf, chestsOf } from '../session/home-sections.js';
import { levelOf } from '../session/character-sections.js';
import { partyMembershipOf, assignmentOf } from '../session/party-sections.js';
import { towerWaits } from '../session/tower-sections.js';
import { rewardsReady } from '../session/quest-sections.js';
import { rested } from './away-party.js';
import { recruitsOf } from '../session/recruit-sections.js';
import { nextGroundFrom, adviceOf, huntRows } from './hunt-list.js';
import { itemName } from './widgets/bits.js';
import { gold, listWords } from '../render/format.js';
import { EQUIP_SLOT_META } from '../data/gathering.js';
import { t } from '../render/player-text.js';

const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']);
/** How many sales one press of Sell makes (company-chores.js sellOut): a stack of more than this many thousands takes another press. */
export const SALES_PER_PRESS = 8;
const names = (ids) => listWords(ids.map(itemName));
/* The most plans one "Always sell these" press sets: each is one hr_loot_rule_set, and they share the server's `hunt` rate bucket (30 a minute,
   hr_rpc_gate) with Hunt again and every bag write, so one press never spends it; a longer list takes the next press. */
const ALWAYS_PER_PRESS = 12;

/* What the loot plan marks `rule` for, in the bag's order: never a locked stack (the server's Dispatch loot skips them too),
   never the starting kit for a sale (hr_loot_plan_refusal start_kit). [{ id, qty }] */
function planned(bag, rules, rule) {
  if (!bag || !rules) return [];
  return bag.filter((r) => rules.loot[r.id] === rule && !rules.locked.has(r.id) && !(rule === 'sell' && isStartKit(r.id)));
}
/* WHAT ONE SELL PRESS PAYS (company-chores.js sellOut), `town` the town goods' part of it: sale after sale of the stacks `first` named, each
   planned on the bag and the store's day the last one left, SALES_PER_PRESS at most. `cut`: the day leaves some of a stack unsold. */
function pressPays(bag, first, terms) {
  const named = first.lines.map((l) => l.item), paid = { gold: 0, town: 0, cut: first.short.length > 0 };
  let items = bag, sale = first;
  for (let i = 0; i < SALES_PER_PRESS && sale.lines.length; i++) {
    const sold = new Map(sale.lines.map((l) => [l.item, l.qty]));
    paid.gold += sale.total;
    paid.town += sale.town;
    items = items.map((r) => ({ id: r.id, qty: r.qty - (sold.get(r.id) || 0) })).filter((r) => r.qty > 0);
    sale = sellPlan(items, named, { ...terms, store: lessSpent(terms.store, paid.town) });
    paid.cut = paid.cut || sale.short.length > 0;
  }
  return paid;
}
/* The store's day with `spent` gold of it gone. */
const lessSpent = (store, spent) => (store && spent > 0 ? { ...store, left: Math.max(0, store.left - spent) } : store);
/** @typedef {Map<string, number>} Bids  item id to the shop's bid (gold per unit) */

/* THE RECRUIT ROW says the recruits' Level as a fact (critic iron-play P1-4: the Path's two sentences stood under it); the Path's line stays the coach's. */

/* THE RECRUITS this account's one hero has earned (Tyler RD-Q6 a; the server's `recruits` section, recruit-sections.js), with the outgrown
   ground's name: { name, ground, count, level, first }, or null when the server offers no press ready now. */
function partyToMake(cs, h) {
  const o = recruitsOf(cs);
  const ground = h && h.huntId ? (HUNT_INDEX[h.huntId] || {}).name : null;
  if (!o || !o.ready || !ground) return null;
  /* the first Level 5 of the account: the Mill Cellar outgrown */
  return { name: nameOf(cs) || '', ground, count: o.slots.length, level: o.level, first: h.huntId === 'mill_cellar' };
}

/* The seats of the hero's party as the server holds it, 1 when it is in none. */
function crewOf(cs) {
  const p = partyMembershipOf(cs);
  return p ? p.seats.length : 1;
}

/**
 * The Back in town steps from the server's sections, and which press is the gold one.
 * @param {{ name?: string, plan: object|null, bag: {id:string,qty:number}[]|null, rules: {locked:Set<string>, loot:object}|null, bids: Bids|null,
 *           store?: {limit:number, left:number, goods:Set<string>}|null, spent?: number,
 *           blessings: {tiers:{tier:number,price:number,held:boolean,permille?:number}[], freeUntil:number|null}|null, purse: number|null, did: Map<string,string>,
 *           buy?: {kind?:string, title:string, what?:string|null, words:string, icon:string|null, glyph?:string|null, place:object}|null, free?: boolean,
 *           ground?: {row:{hunt:string,name:string,band:number[]}, levels:number[], past?:boolean}|null, outgrown?: boolean, needs?: Set<string>|null, sold?: string[], quests?: string[], questName?: (id: string) => string, tower?: boolean, work?: boolean,
 *           party?: {name:string, ground:string, count:number, level?:number, first?:boolean}|null, crew?: number, led?: boolean, blessQuiet?: boolean,
 *           near?: {used:number,cap:number,near:boolean}|null, bank?: {id:string}[]|null, depot?: {used:number, cap:number, reserved?:number}|null, grow?: {next:{offer:string,gold:number,adds:number}|null}|null,
 *           spare?: {lines:{item:string,qty:number}[]}|null, side?: {id:string, words:string}[]|null }} o
 *        near, bank, depot, grow: the bag's room, Storage and the bag's next rung (bag-relief.js);
 *        spare: Sell spare gear's sale (loot-for.js spareOf);
 *        spent: what the Sells of the company's heroes before this one take from the store's day, which is the account's;
 *        plan: upgradePlan's answer (upgrade-line.js upgradeOf); bids, store: the shop's (shopOf); purse: goldOf; did: the steps pressed on this
 *        card, each with its title as it was pressed (a done row keeps saying what it did: "Sell 17 stacks for 5,407 gp · Done"); buy: next-buy.js nextBuy's answer;
 *        needs: what the House's next steps name (bag-model.js upgradeNeeds), which no junk sale takes; sold: the junk this card's sale took with no plan;
 *        free: the hunt's mode takes nothing for a death (the Tower), so no Bless step; ground: the next ground (nextGroundFrom) and the Levels it was read for;
 *        outgrown: the hunt ended `outgrown` (hunt-grounds.js endsAtLevel), so it has no Hunt again and the next ground is the press;
 *        work: the hunt ended `stamina` and the hero stands idle without the stamina for a hunt, so a job in town is the press;
 *        party: the account still has heroes to make when a ground is outgrown (the Path's first_level_5, designer D-1): Build your party is
 *        the press, and the next ground stays as the second, "Go on alone";
 *        led: the hero sits in a party it does not lead (its leader picks the hunt);
 *        crew: the seats of the hero's party as the server holds it (party-sections.js partyMembershipOf), 1 alone. A hero already in a party
 *        of two or more is offered no recruits and never told to go on alone (audit 2026-11-29 R-12: four one-hero accounts in one party
 *        each read "Recruit your party" and "Go on alone to The Sewer")
 * @returns {{ steps: {id:string, title:string, words:string, verb:string, icon:string|null, done:boolean, count:number,
 *             ops?:object, lines?:{item:string,qty:number}[], tiers?:number[], cost?:number, place?:object, name?:string, glyph?:string|null, fresh?:string[], items?:string[], town?:boolean}[], primary: string }}
 */
export function townSteps(o) {
  const did = (o && o.did) || new Map();
  /** @type {any[]} */
  const out = [];
  const add = (step) => {
    if (step.count > 0) out.push(Object.assign(step, { done: false }));
    else if (did.has(step.id)) out.push(Object.assign(step, { done: true, title: did.get(step.id) || step.title, words: '' }));
  };
  /* work: out of stamina and idle, a job in town, FIRST and the gold press, ahead of the chores (an outgrown ground's rule, audit 2026-11-19 L2:
     with Hunt again spent, the chores' gold row lay under the sticky foot; the local world at 1440x900, 2026-12-21: a fourth row is under the fold) */
  if (o && o.work) out.push({ id: 'work', count: 1, done: false, title: t('summary.job_title'), words: t('summary.job_words'), verb: t('summary.job_go'), icon: null, glyph: 'uiPickaxe', place: { kind: 'job' } });
  /* equip: the plan's picks, ONE delta */
  const plan = o && o.plan;
  const picks = plan && Array.isArray(plan.picks) ? plan.picks : [];
  add({ id: 'equip', count: picks.length, title: t('summary.equip_n', { count: picks.length }), words: picks.length ? upgradeWords(plan) : '',
    verb: t('controls.equip'), icon: picks.length ? picks[0].id : null, ops: plan && plan.ops ? Object.assign({}, plan.ops) : {},
    /* a free Rare its seat suits goes on by its own verb (upgrade-line.js wearPlan) */
    wear: plan && Array.isArray(plan.wear) ? plan.wear.slice() : [] });
  /* choose: the slots Equip upgrades leaves to the player (upgrade-plan.js `choices`); opens the bag, never the gold press */
  const ties = (plan && plan.choices) || [];
  if (ties.length) {
    out.push({ id: 'choose', count: ties.length, done: false, title: t('summary.choose_n', { count: ties.length }),
      words: ties.slice(0, 2).map((c) => ((EQUIP_SLOT_META[c.slot] || {}).label || c.slot) + ': ' + listWords(c.ids.map(itemName), 3, 'or')).join(' · '),
      verb: t('summary.choose'), icon: ties[0].ids[0], place: { kind: 'bag', slot: ties[0].slot } });
  }
  /* sell: the plan's Sell stacks, and the junk no other plan holds (the Shop's Sell all junk set, lootToSell: never a Material, a Rare or what the
     House's next step names, `needs`), at the shop's bids (a stack with no bid is not sold: nothing could show what it brings), one sale's worth
     of lines. No junk is named before the server's plans are read: a locked stack is the plan section's to say. */
  const bag = (o && o.bag) || [], rules = (o && o.rules) || null, bids = (o && o.bids) || null, store = (o && o.store) || null;
  const marked = new Set(planned(bag, rules, 'sell').map((r) => r.id));
  const junk = new Set(rules ? lootToSell(bag, (o && o.needs) || null).filter((id) => !rules.loot[id] && !isStartKit(id)) : []);
  const terms = saleTerms(rules, { bids, store: lessSpent(store, o && o.spent) });
  const sale = sellPlan(bag, bag.filter((r) => marked.has(r.id) || junk.has(r.id)).map((r) => r.id), terms);
  const lines = sale.lines;   // one sale's worth: sellPlan stops at SELL_LINES_MAX
  /* ...and the press sells on until these stacks are gone (company-chores.js sellOut), so the title says what they all bring */
  const held = new Map(bag.map((r) => [r.id, r.qty]));
  const pays = pressPays(bag, sale, terms), total = pays.gold;
  const allJunk = lines.length > 0 && lines.every((l) => kindOf(l.item) === 'junk');
  const allMarked = lines.every((l) => marked.has(l.item));
  /* town goods the store's day leaves in the bag: the gold it has left, as the server says it */
  const day = lines.length && pays.cut ? storeWords(store) : '';
  add({ id: 'sell', count: lines.length, title: allJunk ? t('summary.sell_junk', { total: gold(total) }) : t('summary.sell_n', { count: lines.length, total: gold(total) }),
    words: !lines.length ? '' : [allMarked ? t('summary.sell_words', { names: names(lines.map((l) => l.item)) }) : names(lines.map((l) => l.item)), day].filter(Boolean).join(' · '),
    verb: t('controls.sell'), icon: lines.length ? lines[0].item : null, lines, gold: pays.gold, storeGold: pays.town, day, junk: allJunk,
    /* the junk this sale takes that no plan holds yet: what "Always sell these" offers once it is sold */
    fresh: lines.filter((l) => !marked.has(l.item)).map((l) => l.item) });
  /* spare: SELL SPARE GEAR (loot-for.js spareOf, the Shop's own button): outgrown pieces no use is read for, never a stack the Sell row
     already names; one sale's worth, the press sells on like Sell */
  const spare = (o && o.spare && Array.isArray(o.spare.lines) ? o.spare.lines : []).filter((l) => !marked.has(l.item) && bids && bids.has(l.item));
  /* the line's own count: the sale leaves the copies a hero has a use for (loot-for.js keepsOf). A stack over one sale's limit sells on */
  const sold = (l) => (l.qty < sellQty(Infinity) ? l.qty : Math.min(held.get(l.item) || 0, SALES_PER_PRESS * sellQty(Infinity)));
  const spareWorth = spare.reduce((n, l) => n + bids.get(l.item) * sold(l), 0), spareCount = spare.reduce((n, l) => n + sold(l), 0);   // two helms are two pieces (2026-12-23)
  add({ id: 'spare', count: spareCount, title: t('summary.spare_n', { count: spareCount, total: gold(spareWorth) }),
    words: spare.length ? t('summary.spare_words', { names: names(spare.map((l) => l.item)) }) : '', verb: t('controls.sell'), icon: spare.length ? spare[0].item : null,
    lines: spare, gold: spareWorth, pieces: spare.map((l) => ({ id: l.item, bid: bids.get(l.item) })) });
  /* always: the junk this card sold with no plan (`sold`, the window's scratch), while the server's plan does not say Sell for it; one press sets
     the plan for up to ALWAYS_PER_PRESS of them. Never before the plans are read. */
  const want = rules ? ((o && o.sold) || []).filter((id) => rules.loot[id] !== 'sell' && !isStartKit(id)) : [];
  add({ id: 'always', count: want.length, title: t('summary.always'), words: want.length ? t('summary.always_words', { names: names(want) }) : '',
    verb: t('summary.always_verb'), icon: want.length ? want[0] : null, items: want.slice(0, ALWAYS_PER_PRESS) });
  /* deposit: the plan's Deposit stacks, whole, with their worth when the shop bids on any */
  const dep = planned(bag, rules, 'deposit');
  const worth = dep.reduce((n, r) => n + (bids && bids.has(r.id) ? bids.get(r.id) * r.qty : 0), 0);
  add({ id: 'deposit', count: dep.length, title: t(worth > 0 ? 'summary.deposit_worth' : 'summary.deposit_n', worth > 0 ? { count: dep.length, worth: gold(worth) } : { count: dep.length }),
    words: dep.length ? t('summary.deposit_words', { count: dep.length, names: names(dep.map((r) => r.id)) }) : '', verb: t('controls.deposit'), icon: dep.length ? dep[0].id : null, gold: worth,
    lines: dep.map((r) => ({ item: r.id, qty: r.qty })) });
  /* materials, room: what Storage takes, and a nearly full bag's next rung (bag-relief.js) */
  for (const s of reliefSteps({ bag, rules, near: (o && o.near) || null, bank: o && o.bank, depot: o && o.depot, grow: o && o.grow, purse: o && Number.isFinite(o.purse) ? o.purse : null, did })) add(s);
  /* bless: the tiers not on, while the purse covers the next (the server prices each as it is bought); a purse not read yet reads as enough */
  const b = o && o.blessings;
  const missing = b ? b.tiers.filter((x) => !x.held) : [];
  const purse = o && Number.isFinite(o.purse) ? o.purse : null;
  const can = missing.length > 0 && (purse === null || purse >= missing[0].price);
  /* ...never after a hunt whose mode takes nothing for a death (`free`: the Tower), where a Blessing has nothing to cut (QA gate 2026-11-17) */
  const cost = missing.reduce((n, x) => n + x.price, 0);
  /* ...and a FREE one is said on one card a day, not on every card (critic 1 F20, 2026-12-13: "Not blessed · Free until Level 30 · Bless" sat on
     all 15 return cards): `blessQuiet` is townStepsOf's blessDay; a press on this card keeps its row (did) */
  const offer = can && !(o && o.free) && !(cost === 0 && o && o.blessQuiet && !(o.did && o.did.has('bless')));
  /* WHAT A BLESSING DOES, one line (retention dive R6: "Bless I, II and III. Free until Level 30" and nothing said what one is): the cut a death
     takes with every tier on (the server's top tier's permille, each tier's row counts the ones under it), and that a death uses them up */
  const top = b && b.tiers.length ? b.tiers[b.tiers.length - 1].permille : null;
  const does = Number.isSafeInteger(top) && top > 0 ? t('summary.bless_does', { pct: Math.round(top / 10) + '%' }) : '';
  const price = cost > 0 ? t('summary.bless_cost', { total: gold(cost) }) : t('summary.bless_free', { level: b && b.freeUntil !== null ? b.freeUntil : '' });
  add({ id: 'bless', count: offer ? missing.length : 0, title: b && b.tiers.length === 1 ? t('summary.bless_none') : t('summary.bless_n', { names: listWords(missing.map((x) => ROMAN[x.tier] || String(x.tier))) }),
    /* the price is the row's fact; what a Blessing does is its hover (critic iron-play P1-4: three sentences under one row) */
    words: !offer ? '' : price, tip: offer ? does : '',
    verb: t('summary.bless'), icon: null, tiers: missing.map((x) => x.tier), cost, name: (o && o.name) || '' });
  /* RECRUIT YOUR PARTY (designer D-1, the Path's first_level_5; Tyler RD-Q6 a): a ground outgrown while the server offers the recruit press.
     The press opens All characters, where ONE press makes the recruits (windows/recruits-pane.js); the next ground stays, "Go on alone" */
  const crew = o && Number.isInteger(o.crew) ? o.crew : 1;
  const party = o && o.outgrown && o.party && o.party.count > 0 && crew < 2 ? o.party : null;
  if (party) {
    /* a short title and the line as its words, so the gold press never squeezes a two-sentence title (art review 2026-11-21 #5); the
       Characters press's own glyph, never the Bless shield a step without one borrows (#6) */
    out.push({ id: 'party', count: party.count, done: false, title: t('summary.party_title', { count: party.count }),
      words: t('summary.party_line', { level: party.level }),
      verb: t('summary.party_go'), icon: null, glyph: 'navProfile', place: { kind: 'recruits' } });
  }
  /* ground: the step up the Hunts list recommends, after the chores and before the buy; it points, so never the gold press */
  const g = o && o.ground;
  const lv = g && g.row && Array.isArray(g.levels) ? g.levels.filter(Number.isInteger) : [];
  if (lv.length) {
    /* GO ON ALONE PASSES THROUGH TOWN (the designer's 2026-12-10 re-read: its Show opened Hunts and Enter, so a lone hero never stood in town
       and Tamsin's wolves, selling and Bless were passed by): `town`, its press stands the hero in town under the coach, whose last town card
       is this ground's Enter (windows/hunt-summary.js aloneThroughTown); `place` stays the ground, its way when the coach has nothing to say */
    /* "Next Hunting Ground" over "The Sewer · Levels 5–19" (owner 2026-12-22): a ground's Levels are advice, so its row names the band, never
       "recommended for" the heroes' own Levels; a lone hero offered recruits reads the same row, its press "Go" the way on alone */
    out.push({ id: 'ground', count: 1, done: false, title: t('summary.ground_up'), name: g.row.name, band: g.row.band, past: g.past === true && !(o && o.led),
      verb: t(party ? 'summary.alone_go' : 'controls.show'), icon: null, glyph: 'uiMap', town: !!party,
      words: t('summary.ground_up_words', { ground: g.row.name, band: t('hunts.levels_range', { lo: g.row.band[0], hi: g.row.band[1] }) }), place: { kind: 'hunt', hunt: g.row.hunt } });
  }
  /* quests: finished ones wait for town, and a phone's report covers their Claim (reviewed 2026-12-29: four rewards lay unclaimed through two returns) */
  if (o && o.quests && o.quests.length) out.push({ id: 'quests', count: o.quests.length, done: false, title: t('summary.quests_n', { count: o.quests.length }), words: o.questName ? listWords(o.quests.map(o.questName), 4) : '', verb: t('controls.show'), icon: null, glyph: 'navBounty', place: { kind: 'quests' } });
  /* tower: the first climb, the press once the chores are done */
  if (o && o.tower && !o.led) out.push({ id: 'tower', count: 1, done: false, title: t('summary.tower_title'), words: t('summary.tower_words'), verb: t('summary.tower_go'), icon: null, glyph: 'uiFlame', place: { kind: 'tower' } });
  /* buy: one line, last, never the gold press (its press only opens the window where it is bought) */
  /* ...and never the bag space the card already sells (room) */
  const buy = o && o.buy && !(o.buy.kind === 'bag' && out.some((s) => s.id === 'room' && !s.done)) ? o.buy : null;
  if (buy) out.push({ id: 'buy', count: 1, done: false, title: buy.title, what: buy.what || null, words: buy.words, verb: t('controls.show'), icon: buy.icon || null, glyph: buy.glyph || null, place: buy.place });
  const first = out.find((s) => !s.done && !s.later && s.id !== 'buy' && s.id !== 'room' && s.id !== 'ground' && s.id !== 'choose');
  /* A GROUND OUTGROWN (`outgrown`: the hunt ended at its endsAtLevel, src/data/hunt-grounds.js) has no Hunt again (the server refuses it), so
     the card's press is the next ground, where the hero goes now, ahead of the chores (audit 2026-11-19 L2: the chores' gold row lay under the
     sticky foot, which led with a greyed Hunt again); each chore keeps its own press */
  if (party) return { steps: out, primary: 'party' };
  /* ...but a seat its leader moves (`led`) cannot go there itself (friends playthrough 2026-12-13 F6: a gold "Go to Meadowbrook Thicket" over "Party:
     Bramwell picks the hunt"): the next ground stays a row, never the press */
  if (o && o.outgrown && o.led) return { steps: out, primary: first ? first.id : 'again' };
  if (o && o.outgrown && out.some((s) => s.id === 'ground')) return { steps: out, primary: 'ground' };
  return { steps: out, primary: first ? first.id : 'again' };
}

/**
 * THE CARD'S NEXT BUY: this hero's own (next-buy.js), but the party's gear before a House, a room or a look while the Shop's one press covers
 * two pieces or more (party-outfit.js) and together they are no small change (played 2026-12-23: "Next buy: House (26,000 gp)" while the
 * Shop held 24 upgrades for the party, each too cheap beside the purse to be named alone).
 */
export function buyOf(cs, plan, heroes) {
  const buy = nextBuyOf(cs, plan), purse = goldOf(cs);
  if (buy && ['gear', 'weapon', 'perk'].includes(buy.kind) && !buy.short) return buy;
  const all = outfitPlan(outfitHeroes(cs, heroes), purse, goldFloorOf(cs));
  if (!all || !worthIt(purse)({ gold: all.total })) return buy;
  const name = t(all.names.length > 1 ? 'shop.outfit_party' : 'shop.outfit_one');
  return { kind: 'outfit', title: t('summary.buy_next', { what: t('summary.what_price', { name, price: gold(all.total) }) }), words: outfitWords(all),
    icon: all.buys[0].id, place: { kind: 'shop', item: all.buys[0].id } };
}

/** This character's steps, from what the server sent. `did`: the steps pressed on this card, `sold`: the junk its sale took with no plan (the window's scratch), `spent`: townSteps', `questName`: a quest's title, from a caller that holds the quests' words. `heroes`: the account's open heroes (Sell spare gear keeps what any of them would wear). */
export function townStepsOf(cs, did, sold, card, spent, heroes, questName) {
  const shop = shopOf(cs), plan = upgradeOf(cs), bag = bagOf(cs), rules = rulesOf(cs);
  /* the steps follow the hunt the server holds ended (the summary shows them on that hunt's card only) */
  const h = huntOf(cs);
  const free = !!h && h.ended && sessionModeOfHunt(h.huntId).deathLossPm === 0;
  const blessQuiet = card != null && !blessDay(BLESS_DAY, cs, card, serverNowOf(cs) ?? Date.now());
  return townSteps({ name: nameOf(cs), plan, bag, near: bagRoomOf(cs), bank: bankOf(cs), depot: depotOf(cs), grow: bagExpandOf(cs), rules, bids: shop ? shop.bids : null, store: shop ? shop.store : null, spent, spare: rules ? spareOf(cs, bag || [], rules, shop, heroes) : null, blessings: blessingsOf(cs), purse: goldOf(cs), did, buy: buyOf(cs, plan, heroes), free, ground: groundOf(cs, h), blessQuiet,
    outgrown: !!h && h.ended && h.endReason === 'outgrown', tower: towerWaits(cs) && rested(cs), quests: rewardsReady(cs), questName,
    work: !!h && h.ended && h.endReason === 'stamina' && !rested(cs) && assignmentOf(cs).kind === 'idle', needs: upgradeNeeds(homeOf(cs), chestsOf(cs)), sold: sold || [], party: partyToMake(cs, h), crew: crewOf(cs), led: !!(partyMembershipOf(cs) && !partyMembershipOf(cs).isLeader) });
}

/* THE CARD A HERO'S FREE BLESSING IS SAID ON TODAY (critic 1 F20): hero -> { day, card }, this page's memory (display only; a reload says it once more). */
const BLESS_DAY = new WeakMap();
/** May card `card` say a free Blessing? The first card a hero shows on a UTC day (the server's day) takes it, and keeps it on every repaint;
    any other card that day is quiet. `memo` is a WeakMap of hero -> { day, card }. Pure but for `memo`. */
export function blessDay(memo, cs, card, nowMs) {
  const day = Number.isFinite(nowMs) ? new Date(nowMs).toISOString().slice(0, 10) : '';
  const had = memo.get(cs);
  if (had && had.day === day) return had.card === card;
  memo.set(cs, { day, card });
  return true;
}

/**
 * "ALWAYS SELL THESE" (L03): the existing per-item loot plan, Sell, for each item named, ONE hr_loot_rule_set an item (CharacterSession.setLootRule;
 * the server refuses a start-kit item or one the shop won't buy, hr_loot_plan_refusal), sent together so their re-reads ride as one. `set` counts the
 * plans the server took; the first refusal's answer stands for the rest. What the card shows after is the re-read plan section, never this count.
 * @returns {Promise<{ok:boolean, error?:string, set:number}>}
 */
export async function alwaysSell(cs, items) {
  const answers = await Promise.all(items.map((id) => cs.setLootRule(id, 'sell')));
  const set = answers.filter((r) => r && r.ok).length;
  const no = answers.find((r) => !(r && r.ok));
  return Object.assign({ set }, no ? no : { ok: true });
}

/** WHERE GO ON ALONE GOES (the `town` ground step): 'town' while the coach holds `card` for this hero and it is not the ground's own Enter
    (a card whose window is Hunts), else 'hunts', the ground's page as before (tips off, or nothing left in town to say). Pure. */
export function aloneWay(card) {
  return card && coachWindow(card) !== 'hunts' ? 'town' : 'hunts';
}

/**
 * THE WAY ON FROM A GROUND OUTGROWN, for the away card (windows/away.js): the next ground's { hunt, name } when the hunt the server holds
 * ended `outgrown` and the Hunts list recommends a step up, else null. The ground the summary's foot presses.
 */
export function outgrownGroundOf(cs) {
  const h = huntOf(cs);
  const g = h && h.ended && h.endReason === 'outgrown' ? groundOf(cs, h) : null;
  return g ? { hunt: g.row.hunt, name: g.row.name } : null;
}

/* The next ground off the hunt the server holds ended (hunt-list.js nextGroundFrom: the Hunts window's own advice) and the Levels it was read for, or null.
   No step up: the ground never hunted the advice names (`fresh`), except off a ground outgrown, where the server's Keep going walks the road alone. */
function groundOf(cs, h, open = false) {
  const advice = h && (h.ended || open) ? adviceOf(cs) : null;
  /* a huntRows() row (recommendation types it a bare object) */
  const row = /** @type {{hunt: string, name: string, band: number[]}|null} */ (advice && (nextGroundFrom(h.huntId, advice) || (h.endReason === 'outgrown' ? null : advice.fresh)));
  if (!row || !advice) return null;
  /* `past`: every hero is above the hunted ground's Levels, so the way on leads the new interface's report (hunt-summary-iron.js ironTown) */
  const was = huntRows().find((r) => r.hunt === h.huntId);
  return { row, levels: advice.levels, past: !!was && !!advice.said && row.band[0] > was.band[0] && Math.min(...advice.levels) > was.band[1], was };
}
/** THE HUNT STILL ON HAS BEEN OUTGROWN: every hero is above its ground's Levels and the advice names a higher one, { band, name }, else null (play reviews 2026-12-29: three
    parties came back at Level 16 to the Sewer, Levels 5 to 9, and nothing on the report said to move on). */
export function outgrownNow(cs) {
  const h = huntOf(cs), g = h && !h.ended ? groundOf(cs, h, true) : null;
  return g && g.past ? { hunt: g.row.hunt, band: g.was.band, name: g.row.name } : null;
}

/**
 * Put the plan's Deposit stacks away: ONE hr_bank_move_many naming the stacks (whole, at the server's own counts), all of them or none
 * (lane/c-bank-move-many, storage-intents.js). A refusal names the stack it stopped on, and its words are the answer. `moved` counts the
 * stacks that went: the server's count, or none.
 * @returns {Promise<{ok:boolean, error?:string, moved:number}>}
 */
export async function depositPlanned(account, cs, lines) {
  const r = await moveStorageMany(account, cs, lines.map((l) => l.item), 'deposit');
  return Object.assign({ moved: r && r.ok ? r.count : 0 }, r || { ok: false, error: 'network' });
}

/** "Outgrown: {names}": the pieces a spare sale takes, the shop's best price first, `max` named before "and N more" (none: every one). Pure. */
export function spareWords(s, max = Infinity) {
  const best = (s.pieces || []).slice().sort((a, b) => b.bid - a.bid);
  return t('summary.spare_words', { names: listWords(best.map((p) => itemName(p.id)), max) });
}

/** A TOWN TASK THAT ASKS FIRST, { key, words }, or null: a paid Blessing and a bag's next size by the price (QA pass 11 F4: 14,635 gp on one press, while Services asks),
    and Sell Spare Gear with the pieces it sells (final walkthrough 2026-12-22: it sold with no list to review). The key is the question's while it
    stands; the press after the question goes. The sale names its dearest pieces first (town review 2026-12-23 T147: the wand it sold was the "1 more");
    the press's tip names them all (windows/report-foot.js). Pure. */
export function townAsk(s) {
  if (s && s.id === 'bless' && s.cost > 0) return { key: 'bless:' + s.cost, words: t('summary.bless_ask', { name: s.name, price: gold(s.cost) }) };
  if (s && s.id === 'room' && s.cost > 0) return { key: 'room:' + s.cost, words: t('summary.room_ask', { price: gold(s.cost) }) };
  if (s && s.id === 'spare' && s.count > 0) return { key: 'spare:' + s.count + ':' + s.gold, words: s.title + '?' + (s.pieces || s.words ? '\n' + (s.pieces ? spareWords(s, Array.isArray(s.per) && s.per.length > 1 ? 2 : 3) : s.words) : '') };
  return null;
}
