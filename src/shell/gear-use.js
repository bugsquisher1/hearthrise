// ════════════════════════════════════════════════════════════════════════
// src/shell/gear-use.js — WHAT EACH PIECE OF GEAR IS TO THE ACCOUNT: an upgrade here, one for another hero, one to compare, or spare.
//
// Tyler 2026-12-25: "we need to better show what is what with all this gear". Four bags held rows of gray boots, and nothing on a square said which
// were an upgrade, whose, or which could go. The game knew: this file asks the rules that already press the buttons and never makes one of its own.
//   up      Equip Upgrades would put it on this hero (upgrade-line.js upgradeOf), so the group and the button count the same pieces
//   who     the best upgrade of a slot for ANOTHER hero, over all that hero's own Equip Upgrades finds (loot-for.js judgeFor)
//   spare   Sell Spare Gear would sell it (loot-for.js spareOf), so many of the stack
//   keep    the rest: a trade, a tie, a Level not met, a locked stack, another armor's piece worth its place
//   betterOwned(cs, id)          the hero's own bag already holds one as good for that place (the Cache window's rewards)
//   upgradesFor(cs)              Equip Upgrades' plan          gearRead(ctx)   one read of the account, kept while its sections stand
//   gearGroups(ctx, cs, list)    a bag's stacks in those four, then what is no gear
//   useOfSquare(read, cs, x)     one square's use and the hero it is for, for the marks (widgets/gear-marks.js)
//   storedSpare(ctx, list) · bagHasSpare(ctx, cs)   Storage's spare stacks; has this hero's bag any (the way out of full bags: make-room.js, all-heroes/shelf.js)
//   upgradesWaiting(ctx)         how many squares are an upgrade for someone: View Upgrades shows while there is one
//   askUpgrades() / takeUpgradesAsked()   View Upgrades was pressed, so All Heroes opens on its Gear tab, once
// Display only: every press is judged by the server.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { baseOfCut } from '../data/gear-cuts.js';
import { expandItemSlot } from '../data/gathering.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { bagOf, bankOf, equipmentOf, presetsOf, roleOf, rulesOf, shopOf, skillsOf } from '../session/item-sections.js';
import { freePiecesOf, pieceById, storedPiecesOf, wornPieceOf, wornPiecesOf } from '../session/piece-sections.js';
import { levelOf } from '../session/character-sections.js';
import { huntOf, settingsOf } from '../session/hunt-sections.js';
import { huntGear } from './gear-gate.js';
import './free-rares.js';
import { partyOf } from './trait-plays.js';
import { upgradeOf } from './widgets/upgrade-line.js';
import { bestHero, itemOf, rowsFor } from './item-verdicts.js';
import { plusOf, shownLevel } from './iron-stats.js';
import { judgeFor, spareOf } from './loot-for.js';
import { isRareOnly } from './bag-model.js';
import { loadoutNeeds } from '../core/upgrade-pick.js';

/** The worn slots in the order a hero is read. */
const SLOTS = Object.freeze(['weapon', 'shield', 'helmet', 'cape', 'body', 'gloves', 'belt', 'pants', 'boots', 'necklace', 'earrings', 'ring1']);

/** Is it a piece a hero wears (ammunition is a supply)? */
export const isGear = (id) => { const it = ITEMS[id]; return !!it && !!it.slot && it.slot !== 'ammo'; };
/** The Item Level a square says: a Rare's with its bonus. */
/** A count's words on an iron square: beside an Item Level it says it is a count (×3). In the text, not the stylesheet, so a copy or a screen reader has it too. */
export const countWords = (gear, words) => (gear && words ? '×' + words : words);
export const gearLevel = (id, piece = null) => (piece ? itemOf(piece).il : isGear(id) ? (itemLevelOf(ITEMS[id]) || 0) + plusOf(id) : 0);
/** ...and as a square says it, the number its Item Details open with: a tier of 0 reads 1, and what the piece adds stands on that (a fresh player, 2026-12-31: legs 13 on the
    square and 14 in the details, a Tower scythe 20 and 43). */
export const saidLevel = (id, piece = null) => { const plus = plusOf(piece ? piece.base : id, piece); return shownLevel(gearLevel(id, piece) - plus) + plus; };
const slotRank = (id) => { const all = expandItemSlot(ITEMS[id].slot), i = SLOTS.findIndex((k) => all.includes(k)); return i < 0 ? SLOTS.length : i; };
/** Gear slot by slot, the highest Item Level first and the plain piece before its cuts; what is no gear keeps its order, last. */
export function bySlot(list) {
  const gear = list.filter((r) => isGear(r.id)), cut = (id) => Number(baseOfCut(id) !== id);
  return gear.sort((a, b) => slotRank(a.id) - slotRank(b.id) || gearLevel(b.id) - gearLevel(a.id) || cut(a.id) - cut(b.id)).concat(list.filter((r) => !isGear(r.id)));
}

const heroesIn = (ctx) => (typeof ctx.peers === 'function' ? ctx.peers() : [ctx.character]).filter((c) => c && c.status !== 'closed' && c.record).sort((a, b) => a.slot - b.slot);
const lockedOn = (cs, id) => { const r = rulesOf(cs); return !!r && r.locked.has(id); };

const home = (cs) => { const h = huntOf(cs); return !h || h.ended; };

/** Equip Upgrades' plan for a hero, or null before the server has said what it wears. */
export const upgradesFor = (cs) => (equipmentOf(cs) ? upgradeOf(cs) : null);

/** Does Equip Upgrades already have a piece as good as `id` waiting for that place? Then one more is no upgrade. */
export function betterOwned(cs, id) {
  const j = judgeFor(cs, id), plan = j ? upgradesFor(cs) : null, p = plan && plan.picks.find((x) => x.slot === j.slot);
  return !!p && gearLevel(p.id, p.piece ? pieceById(cs, p.piece) : null) >= gearLevel(id);
}

/* the best piece of the account for each slot of `cs` that lies in another hero's bag or in Storage: [{ id }], each over what it wears and what its own
   Equip Upgrades would put there. Read from the top Item Level down and stopped at the first that is an upgrade, so a bag of spares costs nothing.
   `done`: slots not asked about (equip-across.js: one it already gives a piece to) */
export function wantedBy(cs, plan, loose, done = new Set()) {
  const eq = equipmentOf(cs) || {}, own = new Set((bagOf(cs) || []).map((r) => r.id)), out = [];
  const worn = (k) => (eq[k] ? gearLevel(eq[k], wornPieceOf(cs, k) || null) : 0);
  const planned = new Map(plan ? plan.picks.map((p) => [p.slot, gearLevel(p.id)]) : []);
  for (const id of loose) {
    if (own.has(id)) continue;
    const il = gearLevel(id), open = expandItemSlot(ITEMS[id].slot).filter((k) => !done.has(k) && !planned.has(k) && il >= worn(k));
    const better = expandItemSlot(ITEMS[id].slot).filter((k) => !done.has(k) && planned.has(k) && il > planned.get(k));
    if (!open.length && !better.length) continue;
    const j = judgeFor(cs, id);
    if (!j || j.verdict !== 'upgrade' || !open.concat(better).includes(j.slot)) continue;
    done.add(j.slot);
    out.push(id);
  }
  return out;
}

/** Item ids as wantedBy reads them: the highest Item Level first. */
export const bestFirst = (ids) => bySlot(ids.map((id) => ({ id }))).map((r) => r.id).sort((a, b) => gearLevel(b) - gearLevel(a));

let kept = { key: '', read: null }, now = null;
/**
 * ONE READ OF THE ACCOUNT, kept while its bags, worn sets and their Traits, parties, Levels, locks, Storage and Rares stand. A window paints some 200 squares in one go and nothing
 * lands in between, so one paint asks once whether they still stand.
 * @returns {{ heroes: any[], all: boolean, plans: Map<any, any>, picks: Map<any, Set<string>>, who: Map<string, any>, spare: Map<any, Map<string, number>> }}
 *   `picks`: each hero's own picks (item ids, and a Rare's own id); `who`: item id or Rare id -> the hero it is the best upgrade for; `spare`: per hero, item -> copies
 */
export function gearRead(ctx) {
  if (now && now.ctx === ctx && now.cs === ctx.character) return now.read;
  const read = readAll(ctx);
  now = { ctx, cs: ctx.character, read };
  queueMicrotask(() => { now = null; });
  return read;
}
const idsOf = (plan) => new Set((plan ? plan.picks : []).map((p) => p.piece || p.id));
/* A PIECE OF ARMOR RECOMMENDED FOR ANOTHER HERO is not this one's to put on, its only copy in this bag, while that hero has nothing as good for the place (a fresh player, 2026-12-31:
   a Leather Hood said Recommended for the ranger, and Equip All left it on the Scythe). Equip All then hands it over (equip-across.js) */
function leftFor(h, plan, heroes, own) {
  if (!plan || !home(h)) return plan;
  const lone = (id) => (bagOf(h) || []).reduce((n, r) => n + (r.id === id ? r.qty : 0), 0) === 1;
  const goes = (p) => {
    if (p.piece || (ITEMS[p.id] || {}).type !== 'armor' || !lone(p.id)) return false;
    const best = bestHero(p.id, heroes, h), o = best && !best.mine && home(best.cs) ? best.cs : null;
    return !!o && !((own.get(o) || { picks: [] }).picks.some((x) => x.slot === p.slot && gearLevel(x.id, x.piece ? pieceById(o, x.piece) : null) >= gearLevel(p.id)));
  };
  const gone = new Set(plan.picks.filter(goes).map((p) => p.slot));
  return gone.size ? { ...plan, picks: plan.picks.filter((p) => !gone.has(p.slot)), ops: Object.fromEntries(Object.entries(plan.ops).filter(([slot]) => !gone.has(slot))) } : plan;
}

/* THE PARTY'S PLANS: a free Rare goes to one hero (played 2026-12-28: Equip All said 8 and put on 7, two heroes counting one ring), the one its Trait is
   sized on where that hero would wear it, else the first it is an upgrade for */
function sharedPlans(heroes) {
  const own = new Map(heroes.map((h) => [h, upgradesFor(h)])), taken = new Set(), out = new Map();
  for (const h of heroes) {
    const mine = (p) => !taken.has(p.id) && !(p.suits && heroes.some((o) => o !== h && p.suits.includes((roleOf(o) || {}).id) && idsOf(own.get(o)).has(p.id)));
    const plan = own.get(h), said = plan && plan.picks.some((p) => p.piece) ? upgradeOf(h, undefined, mine) : plan;
    for (const p of said ? said.picks : []) if (p.piece) taken.add(p.piece);
    out.set(h, leftFor(h, said, heroes, own));
  }
  return out;
}
/* what the read stands on, and the account's parts it is made of */
function accountOf(ctx) {
  const heroes = heroesIn(ctx), bank = bankOf(ctx.character) || [], rares = freePiecesOf(ctx.character).concat(storedPiecesOf(ctx.character));
  const shop = (cs) => { const s = shopOf(cs); return s ? [...s.bids] : null; };
  /* a hero this page has not opened is not judged, so nothing in Storage is called spare or out of reach before all are */
  const all = !(ctx.account && typeof ctx.account.notOpen === 'function' && ctx.account.notOpen().length);
  const key = JSON.stringify([all, bank, rares, heroes.map((h) => { const r = rulesOf(h); return [h.slot, equipmentOf(h), wornPiecesOf(h), partyOf(h), bagOf(h), (levelOf(h) || {}).level, skillsOf(h), roleOf(h), presetsOf(h), !!huntGear(h), r && [[...r.locked], r.loot], shop(h)]; })]);
  return { heroes, bank, rares, all, key, stands: kept.key === key && kept.read.heroes.every((h, i) => h === heroes[i]) };
}
const looseOf = (heroes, bank) => [...new Set(heroes.flatMap((h) => (bagOf(h) || []).filter((r) => !lockedOn(h, r.id)).map((r) => r.id)).concat(bank.map((r) => r.id)))].filter(isGear);
/** The read's own long parts, one hero at a time, for a caller that can wait between them (coach-outfit.js): each keeps its answer (upgradeOf, judgeFor),
    so the read after them is short. [] while the last read stands. */
export function gearSteps(ctx) {
  const { heroes, bank, stands } = accountOf(ctx);
  if (stands) return [];
  let top = null;
  return heroes.map((h) => () => { upgradesFor(h); }).concat(heroes.map((h) => () => { wantedBy(h, upgradesFor(h), top || (top = bestFirst(looseOf(heroes, bank)))); }), heroes.map((h) => () => { spareOf(h, bagOf(h) || [], rulesOf(h), shopOf(h), heroes); }), () => { gearRead(ctx); });
}
function readAll(ctx) {
  const { heroes, bank, rares, all, key, stands } = accountOf(ctx);
  if (stands) return kept.read;
  const plans = sharedPlans(heroes), picks = new Map(heroes.map((h) => [h, idsOf(plans.get(h))]));
  const loose = looseOf(heroes, bank);
  const top = bestFirst(loose), who = new Map();
  const want = new Map();
  for (const h of heroes) for (const id of wantedBy(h, plans.get(h), top)) want.set(id, [...(want.get(id) || []), h]);
  /* several could use it: the one Item Details recommends it for (a hood wore one hero's face and was recommended for another, 2026-12-26) */
  for (const [id, l] of want) { const best = l.length > 1 ? rowsFor(id, heroes).find((r) => r.verdict === 'best') : null; who.set(id, best && l.includes(best.hero.cs) ? best.hero.cs : l[0]); }
  /* a free Rare: the hero whose Equip Upgrades takes it, else the one Item Details recommends it for */
  for (const p of rares) {
    const taker = heroes.find((h) => picks.get(h).has(p.id)), best = taker ? null : rowsFor(p, heroes).find((r) => r.verdict === 'best');
    if (taker || best) who.set(p.id, taker || best.hero.cs);
  }
  const spare = new Map(heroes.map((h) => {
    const lines = spareOf(h, bagOf(h) || [], rulesOf(h), shopOf(h), heroes).lines.filter((l) => !picks.get(h).has(l.item) && !(who.has(l.item) && who.get(l.item) !== h));
    return [h, new Map(lines.map((l) => [l.item, l.qty]))];
  }));
  kept = { key, read: { heroes, all, plans, picks, who, spare } };
  return kept.read;
}

/** What a square is: { use: 'up' | 'who' | 'keep' | 'spare' | '', hero } — `cs` the hero whose bag holds it, or null for Storage and the Rares.
    x: { id, piece?, eq? }. A worn piece is none of them. */
export function useOfSquare(read, cs, x) {
  if (x.eq || (!x.piece && !isGear(x.id))) return { use: '', hero: null };
  const k = x.piece ? x.piece.id : x.id;
  if (cs && read.picks.has(cs) && read.picks.get(cs).has(k)) return { use: 'up', hero: cs };
  const hero = read.who.get(k) || null;
  if (hero && hero !== cs && !(cs && lockedOn(cs, x.id))) return { use: 'who', hero };
  if (x.piece) return { use: 'keep', hero: null };
  if (cs) return { use: (read.spare.get(cs) || new Map()).has(x.id) ? 'spare' : 'keep', hero: null };
  return { use: !read.all || read.heroes.some((h) => judgeFor(h, x.id)) ? 'keep' : 'spare', hero: null };
}

/**
 * A bag's stacks as the Gear tab groups them: { up, who, keep, spare, rest }. `up` leads with the free Rares this hero's Equip Upgrades would put on
 * ({ id, piece }), so its count is the button's. A stack with one to keep and more to sell stands in both, each with its own count.
 */
export function gearGroups(ctx, cs, list) {
  const read = gearRead(ctx), out = { up: [], who: [], keep: [], spare: [], rest: [] };
  const rares = new Map(freePiecesOf(ctx.character).map((p) => [p.id, p])), plan = read.plans.get(cs);
  for (const p of plan ? plan.picks : []) if (p.piece && rares.has(p.piece)) out.up.push({ id: rares.get(p.piece).base, qty: 1, piece: rares.get(p.piece) });
  for (const r of list) {
    const use = useOfSquare(read, cs, r).use, sells = use === 'spare' ? Math.min(r.qty, read.spare.get(cs).get(r.id)) : 0;
    if (!use) out.rest.push(r);
    else if (use !== 'spare') out[use].push(r);
    else { out.spare.push({ ...r, qty: sells }); if (sells < r.qty) out.keep.push({ ...r, qty: r.qty - sells }); }
  }
  /* what this hero itself has a choice over comes first, then what waits for another */
  const own = (r) => Number(!judgeFor(cs, r.id));
  out.keep.sort((a, b) => own(a) - own(b));
  return out;
}

/** The squares that are an upgrade for someone, over every bag, Storage and the Rares. */
export function upgradesWaiting(ctx) {
  const read = gearRead(ctx), held = new Set(freePiecesOf(ctx.character).concat(storedPiecesOf(ctx.character)).map((p) => p.id));
  let n = 0;
  for (const h of read.heroes) for (const r of bagOf(h) || []) if (['up', 'who'].includes(useOfSquare(read, h, r).use)) n++;
  for (const r of bankOf(ctx.character) || []) if (useOfSquare(read, null, r).use === 'who') n++;
  for (const id of held) if (read.who.has(id)) n++;
  return n;
}

/** Storage's stacks nobody needs: no hero can use one, no loadout names it and no hero locked it. A party of Level 55 stood two days with Storage and its bags full, its spare
    gear 19 and 20 of a kind in Storage, where only a piece at a time could be sold (week audit 132). */
export function storedSpare(ctx, list = bankOf(ctx.character) || []) {
  const read = gearRead(ctx), saved = new Set(read.heroes.flatMap((h) => Object.keys(loadoutNeeds(presetsOf(h), (settingsOf(h) || { discipline: null }).discipline, {}))));
  return list.filter((r) => isGear(r.id) && !isRareOnly(ITEMS[r.id]) && !saved.has(r.id) && !read.heroes.some((h) => lockedOn(h, r.id)) && useOfSquare(read, null, r).use === 'spare');
}
/** Has this hero's bag gear that Sell Spare Gear would sell? */
export const bagHasSpare = (ctx, cs) => { const s = gearRead(ctx).spare.get(cs); return !!s && s.size > 0; };

let asked = false;
export const askUpgrades = () => { asked = true; };
export const takeUpgradesAsked = () => { const was = asked; asked = false; return was; };
