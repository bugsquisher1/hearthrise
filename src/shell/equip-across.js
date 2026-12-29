// ════════════════════════════════════════════════════════════════════════
// src/shell/equip-across.js — EQUIP ALL, PAST EACH HERO'S OWN BAG: the pieces that lie with another hero or in Storage.
//
// Played 2026-12-28 by four reviewers: All Heroes marked a Bronze Helm as the tank's upgrade, Equip All left it in the healer's bag and the tank
// bareheaded, and a quest's armor stayed in Storage one press a piece. Equip Upgrades is one hero's bag; this is the rest of gear-use.js's marks.
//
//   acrossOf(ctx)              [{ hero, slot, item, ops, from }] what the press would hand over and put on, each copy once; `from` null: Storage. Pure
//   acrossCount(ctx)           how many of them fill a slot no hero's own plan fills, for the button's number
//   lessOwned(free, h, picks) a hero's Shop picks without what this press would give it for nothing. Pure
//   equipAcross(ctx)           the press: one after another, each read again as the heroes are now. { on, full, stop }: pieces on, the heroes with
//                              no room, and the first other refusal, which ends it
// Left alone: a hero in a hunt (its pieces can't move), a locked stack, a copy a saved loadout wears, one its holder puts on itself, and a two-handed
// weapon that takes a shield off (asked about in the Inventory).
// ════════════════════════════════════════════════════════════════════════
import { loadoutNeeds } from '../core/upgrade-pick.js';
import { bagOf, bankOf, equipmentOf, nameOf, presetsOf, rulesOf } from '../session/item-sections.js';
import { huntOf, settingsOf } from '../session/hunt-sections.js';
import { wearStored } from '../session/storage-intents.js';
import { bestFirst, gearLevel, gearRead, isGear, wantedBy } from './gear-use.js';
import { judgeFor } from './loot-for.js';
import { hasRoom } from './windows/all-heroes/state.js';
import { tidyBarAfterSwap } from './bar-assign.js';
import { fitsOn, wearFind } from './windows/report-wear.js';

const home = (cs) => { const h = huntOf(cs); return !h || h.ended; };
const locked = (cs, id) => { const r = rulesOf(cs); return !!r && r.locked.has(id); };

/* the copies of `id` a hero can spare: not locked, not in its own plan, not in a saved loadout */
function sparedBy(cs, id, picks) {
  const r = (bagOf(cs) || []).find((x) => x.id === id);
  if (!r || !home(cs) || locked(cs, id)) return 0;
  return r.qty - (picks.has(id) ? 1 : 0) - (loadoutNeeds(presetsOf(cs), (settingsOf(cs) || { discipline: null }).discipline, equipmentOf(cs) || {})[id] || 0);
}

const LISTS = new WeakMap();   // gear-use.js keeps one read while the account stands: its list with it, for every paint in between
/** @returns {{ hero: any, slot: string, item: string, ops: Record<string, string|null>, from: any }[]} */
export function acrossOf(ctx) {
  const read = gearRead(ctx), was = LISTS.get(read);
  if (was && was.cs === ctx.character) return was.out;
  const out = [], bank = (bankOf(ctx.character) || []).filter((r) => isGear(r.id) && !locked(ctx.character, r.id)).map((r) => ({ id: r.id, from: null, n: r.qty }));
  const bags = read.heroes.flatMap((cs) => (bagOf(cs) || []).filter((r) => isGear(r.id)).map((r) => ({ id: r.id, from: cs, n: sparedBy(cs, r.id, read.picks.get(cs)) })));
  const filled = new Map(read.heroes.map((h) => [h, new Set()])), goers = read.heroes.filter(home);
  /* a hero whose first choice went to another is asked again about what is left */
  for (let more = true; more;) {
    more = false;
    const left = bags.concat(bank).filter((x) => x.n > 0), ids = bestFirst([...new Set(left.map((x) => x.id))]);
    const asks = goers.flatMap((h) => wantedBy(h, read.plans.get(h), ids, new Set(filled.get(h))).map((item) => ({ h, item })));
    asks.sort((a, b) => Number(read.who.get(b.item) === b.h) - Number(read.who.get(a.item) === a.h));
    for (const { h, item } of asks) {
      const x = left.find((y) => y.id === item && y.n > 0 && y.from !== h), p = x ? fitsOn(h, item) : null;
      if (!x) continue;
      const slot = p ? p.slot : (judgeFor(h, item) || { slot: '' }).slot;
      filled.get(h).add(slot);
      if (!p) continue;
      x.n--; more = true;
      out.push({ ...p, item, from: x.from });
    }
  }
  LISTS.set(read, { cs: ctx.character, out });
  return out;
}

export function acrossCount(ctx) {
  const { plans } = gearRead(ctx), own = (h, slot) => ((plans.get(h) || { picks: [] }).picks || []).some((p) => p.slot === slot);
  return acrossOf(ctx).filter((p) => !own(p.hero, p.slot)).length;
}

/* out of Storage and on; with no space to pass through, one piece for one in one ask (hr_bank_wear, as all-heroes/moves.js) */
async function fromStorage(ctx, p) {
  if (!hasRoom(p.hero, p.item) && Object.keys(p.ops).length === 1) {
    const w = await wearStored(ctx.account, p.hero, p.item, p.slot);
    if (!w || !w.ok) return w;
  } else {
    const out = await p.hero.moveStorage(p.item, 1, 'withdraw');
    if (!out || !out.ok) return out;
    const on = await p.hero.edgeIntent('equip', { equip: p.ops });
    if (!on || !on.ok) return on;
  }
  const bar = await tidyBarAfterSwap(p.hero, p.ops);
  return bar && !bar.ok ? bar : { ok: true };
}

async function putOn(ctx, p) {
  if (p.from) return wearFind(ctx, p, () => {});
  return fromStorage(ctx, p);
}

/** `picks` of hero `h` (Shop pieces, each with its `slot`) less those a piece the account already owns does as well for: `free` is acrossOf's list.
    A tutorial reviewer paid 84,000 gp for four weapons that lay in Storage (2026-12-28). */
export const lessOwned = (free, h, picks) => picks.filter((p) => !free.some((x) => x.hero === h && x.slot === p.slot && gearLevel(x.item) >= gearLevel(p.id)));

export async function equipAcross(ctx) {
  const done = new Set(), full = new Set(), key = (p) => p.hero.slot + ':' + p.slot + ':' + p.item;
  let on = 0;
  for (;;) {
    /* the best piece first, so none is put on to come straight off again */
    const p = acrossOf(ctx).filter((x) => !done.has(key(x))).sort((a, b) => gearLevel(b.item) - gearLevel(a.item))[0];
    if (!p) return { on, full: [...full], stop: null };
    done.add(key(p));
    const r = await putOn(ctx, p);
    if (r && r.ok) { on++; continue; }
    if (r && (r.error === 'bag_full' || r.error === 'bank_full')) { full.add(nameOf(p.hero) || ''); continue; }
    return { on, full: [...full], stop: r || { ok: false, error: 'bad_intent' } };
  }
}
