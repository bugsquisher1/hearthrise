// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/loot-fall.js — THE LOOT A CREATURE DROPS, SEEN FALLING (the approved Hunting HUD, owner 2026-12-21; ?ui=iron). Each item of a
// kill pops out of the body on its own beat, lands beside the others, lies, then lifts away as it is collected. A Rare's sparks turn round it.
//
//   createLootFall   WHICH ITEMS FALL FROM WHICH BODY. The server never says what a kill dropped (nothing the browser holds may tell a drop
//              before it is paid: live-engine.js), only what the hero's loot now counts, once a save. So what a save adds waits here and falls
//              from the next creature to die that carries it: always an item already paid, never a guess. A hunt first seen, and one coming
//              back to the screen, owes nothing for what it had found before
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
  return {
    /** The hero's loot as the server counts it now ({ item: n }) in session `id`; `watched`: the screen was drawing this hunt until now. */
    see(id, loot, now, watched) {
      if (loot === counts && id === hunt) return;
      if (id === hunt && counts && loot) for (const [item, n] of Object.entries(loot)) if (n > (counts[item] || 0)) waiting.push({ item, at: now });
      if (id !== hunt || !watched) waiting = [];
      hunt = id; counts = loot;
    },
    /** What falls from a `kind` dying at `now`: at most `most`, each gone from the wait. */
    take(kind, now) {
      waiting = waiting.filter((w) => now - w.at < LOOT_FALL.keepMs);
      const could = waiting.filter((w) => carries(kind, w.item) || now - w.at > LOOT_FALL.strayMs);
      const out = could.filter((w) => isRareItem(w.item)).concat(could.filter((w) => !isRareItem(w.item))).slice(0, LOOT_FALL.most);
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
