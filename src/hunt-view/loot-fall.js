// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/loot-fall.js — THE LOOT A CREATURE DROPS, SEEN FALLING (the approved Hunting HUD, owner 2026-12-21; ?ui=iron). Each item of a
// kill pops out of the body on its own beat, lands beside the others, lies, then lifts away as it is collected. A Rare's sparks turn round it.
//
//   createLootFall   WHICH ITEMS FALL FROM WHICH BODY. The server never says what a kill dropped (nothing the browser holds may tell a drop
//              before it is paid: live-engine.js), only what the party's loot now counts, once a save. So what a save adds waits here and falls
//              from the next creatures to die that carry it, three bones as three bones, spread over as many bodies as the last save's: always
//              an item already paid, never a guess. A hunt first seen, and one coming back to the screen, owes nothing for what it had found before
//              Gold needs no wait: a creature that carries coins always pays them, so a heap falls from each until a save says none were paid; none at all
//              where the hunt's mode pays no coin (`pay`: the Burning Tower, the Catacombs)
//   A SEAL     a Rare, Very Rare or Signature the hunt found (`seals`, piece-sections.js findsIn) falls as its wax seal from the next creature to die,
//              whatever the pace, ahead of the rest: it takes no place of theirs. Its id is sealId(rarity), a picture of its own (drop-paint.js)
//   boss()     a boss's loot falls from his own body, moments after him: his kill is saved at once (live-link.js _noteBoss)
//   told()     what is still to fall and what fell since the last call, by find-hold.js's keys: the alert, the chat and the feed speak as it falls
//   dropsOf    those items as the scene's own effect records (scene.js keeps them with its others and drops them when their life is over)
//   fallPose   where one stands `age` ms in: the hop and lift in screen px, how opaque it is, its sparks' turn (the canvas backend draws it)
//
// Display only: the items are the server's kill event, already in the hero's loot. Which of them show is the player's pick (ground-loot.js). Pure.
// ════════════════════════════════════════════════════════════════════════
import { isRareItem } from '../core/rare-items.js';
import { LOOT_FALL, SEAL_FALL } from '../data/hunt-vfx.js';
import { ITEMS } from '../data/items.js';
import { MONSTERS } from '../data/monsters.js';
import { itemKey } from '../session/find-hold.js';
import { lootLook, worthOf } from '../session/find-worth.js';

const LIFE = LOOT_FALL.liesMs + LOOT_FALL.goneMs;

/** A seal's id among the drops: 'seal:very_rare'. sealOf reads its rarity back, null for an item. */
export const sealId = (rarity) => 'seal:' + rarity;
export const sealOf = (drop) => (typeof drop === 'string' && drop.startsWith('seal:') ? drop.slice(5) : null);

const carries = (kind, item) => ((MONSTERS[kind] || {}).drops || []).some((d) => d.id === item);

export function createLootFall() {
  let hunt = null, counts = null, waiting = [];   // waiting: { item, at }, the oldest first
  let sealed = [], sealHunt = null, seals = [];   // the pieces this hunt had found ({ id, rarity }), and the ones still to fall, the best first
  let fell = [];   // [key, when], since told() last answered
  let bodies = 0, pace = /** @type {number} */ (LOOT_FALL.most), due = 0, gold = null, pays = true;   // the bodies since the last save, what one shows until the next, what is owed the next one
  return {
    /** The loot as the server counts it now ({ item: n }) in session `id`, and its `coins`, `pay` whether its mode pays any; `watched`: the screen was drawing this hunt until now. */
    see(id, loot, now, watched, coins = null, pay = true) {
      if (loot === counts && id === hunt) return;
      if (id === hunt && counts && loot) for (const [item, n] of Object.entries(loot)) for (let i = Math.min(LOOT_FALL.each, n - (counts[item] || 0)); i > 0; i--) waiting.push({ item, at: now });
      if (id !== hunt || !watched) waiting = [];
      pace = bodies ? waiting.length / bodies : LOOT_FALL.most;
      due = Math.max(0, 1 - pace);
      if (id !== hunt) pays = pay; else if (bodies && gold !== null) pays = coins > gold;
      bodies = 0; gold = coins;
      hunt = id; counts = loot;
    },
    /** The Trait pieces hunt `id` has found ([{ id, rarity }]), told every frame: a new one is a seal owed. */
    found(id, finds, watched) {
      const now = finds || [];
      if (id !== sealHunt || !watched) seals = [];
      else if (now !== sealed) for (const r of SEAL_FALL.order) seals.push(...now.filter((p) => p.rarity === r && !sealed.some((q) => q.id === p.id)));
      sealHunt = id; sealed = now;
    },
    /** The seal that falls from a body dying at `now`, one a body: none, or its id. */
    seal: (now) => seals.splice(0, 1).map((p) => { fell.push([p.id, now]); return sealId(p.rarity); }),
    /** The coins that fall from a `kind`: the heap, or none. */
    coins: (kind) => (pays && ((MONSTERS[kind] || {}).gp || [0])[0] > 0 ? [LOOT_FALL.coins] : []),
    /** What falls from a `kind` dying at `now`: at most `most`, each gone from the wait. A Rare waits for no pace, only for a body that carries it. */
    take(kind, now) {
      bodies += 1; due = Math.min(LOOT_FALL.most, due + pace);
      waiting = waiting.filter((w) => now - w.at < LOOT_FALL.keepMs);
      const could = waiting.filter((w) => carries(kind, w.item) || now - w.at > LOOT_FALL.strayMs);
      const rares = could.filter((w) => isRareItem(w.item)), room = Math.max(rares.length, Math.floor(due + 1e-9));
      const out = rares.concat(could.filter((w) => !isRareItem(w.item))).slice(0, Math.min(LOOT_FALL.most, room));
      due = Math.max(0, due - out.length);
      fell.push(...out.map((w) => [itemKey(w.item), now]));
      waiting = waiting.filter((w) => !out.includes(w));
      return out.map((w) => w.item);
    },
    /** A BOSS'S OWN LOOT, from his own body: his kill is saved as he falls, so what that save adds falls where he lies, one of each item he carries, what a
        hero wears first. [] until it comes; the seals he owes with it. */
    boss(kind, now) {
      const his = waiting.filter((w) => carries(kind, w.item)), worn = (w) => Number(!(ITEMS[w.item] || {}).slot);
      const out = his.filter((w, i) => his.findIndex((x) => x.item === w.item) === i).sort((a, b) => worn(a) - worn(b)).slice(0, LOOT_FALL.boss);
      waiting = waiting.filter((w) => !his.includes(w));
      fell.push(...out.map((w) => [itemKey(w.item), now]));
      return out.length ? [...this.seal(now), ...out.map((w) => w.item)] : [];
    },
    /** { owes, fell }: the keys still to fall, and [key, ms ago] of each that fell since this was last asked. */
    told(now) {
      const out = { owes: new Set(seals.map((p) => p.id).concat(waiting.map((w) => itemKey(w.item)))), fell: fell.map(([k, at]) => [k, now - at]) };
      fell = [];
      return out;
    },
  };
}

/** @param {string[]} items  @param {number} start  @param {{ x: number, y: number }} spot  the body's tile */
export function dropsOf(items, start, spot) {
  /* the light is a Seal's alone: a plain Steel Helm stood in a Rare's gold pillar, and a Steel Platebody in none. An upgrade wears green, with no light */
  const now = lootLook() === '', lit = (d) => !!sealOf(d) || (now && isRareItem(d)), toneOf = (d) => (sealOf(d) ? SEAL_FALL.tone[sealOf(d)] : now ? (isRareItem(d) ? 'rare' : '') : worthOf(d)?.kind === 'up' ? 'up' : '');
  return items.map((drop, i) => ({ drop, rare: toneOf(drop), beam: lit(drop), x: spot.x + (i - (items.length - 1) / 2) * LOOT_FALL.gapTiles, y: spot.y + LOOT_FALL.frontTiles, start: start + i * LOOT_FALL.gapMs, life: LIFE + (sealOf(drop) ? SEAL_FALL.longerMs : 0), lies: LOOT_FALL.liesMs + (sealOf(drop) ? SEAL_FALL.longerMs : 0) }));
}

/** @param {number} age  ms since it popped @param {number} [liesMs]  how long it lies @returns {{ up: number, alpha: number, turn: number }} */
export function fallPose(age, liesMs = LOOT_FALL.liesMs) {
  const { hopMs, hopPx, goneMs, risePx, turnMs } = LOOT_FALL, left = Math.max(0, Math.min(1, (age - liesMs) / goneMs));
  return { up: Math.round(Math.sin(Math.max(0, Math.min(1, age / hopMs)) * Math.PI) * hopPx + left * risePx), alpha: 1 - left, turn: (age % turnMs) / turnMs };
}
