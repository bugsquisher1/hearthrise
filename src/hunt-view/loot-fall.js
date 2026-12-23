// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/loot-fall.js — THE LOOT A CREATURE DROPS, SEEN FALLING (the approved Hunting HUD, owner 2026-12-21; ?ui=iron). Each item of a
// kill pops out of the body on its own beat, lands beside the others, lies, then lifts away as it is collected. A Rare's sparks turn round it.
//
//   createLootFall   WHICH ITEMS FALL FROM WHICH BODY. The server never says what a kill dropped (nothing the browser holds may tell a drop
//              before it is paid: live-engine.js), only what the party's loot now counts, once a save. So what a save adds waits here and falls
//              from the next creatures to die that carry it, three bones as three bones, spread over as many bodies as the last save's: always
//              an item already paid, never a guess. A hunt first seen, and one coming back to the screen, owes nothing for what it had found before
//              Gold needs no wait: a creature that carries coins always pays them, so a heap falls from each until a save says none were paid
//   dropsOf    those items as the scene's own effect records (scene.js keeps them with its others and drops them when their life is over)
//   fallPose   where one stands `age` ms in: the hop and lift in screen px, how opaque it is, its sparks' turn (the canvas backend draws it)
//
// Display only: the items are the server's kill event, already in the hero's loot. Which of them show is the player's pick (ground-loot.js). Pure.
// ════════════════════════════════════════════════════════════════════════
import { isRareItem } from '../core/rare-items.js';
import { LOOT_FALL } from '../data/hunt-vfx.js';
import { MONSTERS } from '../data/monsters.js';

const LIFE = LOOT_FALL.liesMs + LOOT_FALL.goneMs;

const carries = (kind, item) => ((MONSTERS[kind] || {}).drops || []).some((d) => d.id === item);

export function createLootFall() {
  let hunt = null, counts = null, waiting = [];   // waiting: { item, at }, the oldest first
  let bodies = 0, pace = /** @type {number} */ (LOOT_FALL.most), due = 0, gold = null, pays = true;   // the bodies since the last save, what one shows until the next, what is owed the next one
  return {
    /** The loot as the server counts it now ({ item: n }) in session `id`, and its `coins`; `watched`: the screen was drawing this hunt until now. */
    see(id, loot, now, watched, coins = null) {
      if (loot === counts && id === hunt) return;
      if (id === hunt && counts && loot) for (const [item, n] of Object.entries(loot)) for (let i = Math.min(LOOT_FALL.each, n - (counts[item] || 0)); i > 0; i--) waiting.push({ item, at: now });
      if (id !== hunt || !watched) waiting = [];
      pace = bodies ? waiting.length / bodies : LOOT_FALL.most;
      due = Math.max(0, 1 - pace);
      if (id !== hunt) pays = true; else if (bodies && gold !== null) pays = coins > gold;
      bodies = 0; gold = coins;
      hunt = id; counts = loot;
    },
    /** The coins that fall from a `kind`: the heap, or none. */
    coins: (kind) => (pays && ((MONSTERS[kind] || {}).gp || [0])[0] > 0 ? [LOOT_FALL.coins] : []),
    /** What falls from a `kind` dying at `now`: at most `most`, each gone from the wait. */
    take(kind, now) {
      bodies += 1; due = Math.min(LOOT_FALL.most, due + pace);
      waiting = waiting.filter((w) => now - w.at < LOOT_FALL.keepMs);
      const could = waiting.filter((w) => carries(kind, w.item) || now - w.at > LOOT_FALL.strayMs);
      const out = could.filter((w) => isRareItem(w.item)).concat(could.filter((w) => !isRareItem(w.item))).slice(0, Math.max(0, Math.floor(due + 1e-9)));
      due -= out.length;
      waiting = waiting.filter((w) => !out.includes(w));
      return out.map((w) => w.item);
    },
  };
}

/** @param {string[]} items  @param {number} start  @param {{ x: number, y: number }} spot  the body's tile */
export function dropsOf(items, start, spot) {
  return items.map((drop, i) => ({ drop, rare: isRareItem(drop), x: spot.x + (i - (items.length - 1) / 2) * LOOT_FALL.gapTiles, y: spot.y + LOOT_FALL.frontTiles, start: start + i * LOOT_FALL.gapMs, life: LIFE }));
}

/** @param {number} age  ms since it popped @returns {{ up: number, alpha: number, turn: number }} */
export function fallPose(age) {
  const { hopMs, hopPx, liesMs, goneMs, risePx, turnMs } = LOOT_FALL, left = Math.max(0, Math.min(1, (age - liesMs) / goneMs));
  return { up: Math.round(Math.sin(Math.max(0, Math.min(1, age / hopMs)) * Math.PI) * hopPx + left * risePx), alpha: 1 - left, turn: (age % turnMs) / turnMs };
}
