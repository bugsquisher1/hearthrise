// ════════════════════════════════════════════════════════════════════════
// src/shell/first-rare-door.js — WHEN A NEW ACCOUNT'S FIRST RARE HAS ITS WINDOW (./windows/your-first-rare.js; Tyler 2026-12-30: "Make the first Rare feel like a
// genuinely exciting discovery"). Whenever it really comes: from the Rat King, or a Seal broken after a night away. No chance is changed for it.
//
//   firstFind(ctx)            the Rare that waits for its first wearer, or null: an account led by quests, a Rare open and free, none worn or on its way, none ever worn. Pure
//   withFirstRare(ctx, card)  the coach's card, or null while the window stands. Never for a Rare no hero is better with, over another window, a boss's own card or First Steps Complete; Later leaves it to
//                             the quest's own card for the rest of this page
// ════════════════════════════════════════════════════════════════════════
import { bossEnding } from '../session/boss-hold.js';
import { freePiecesOf, piecesOf } from '../session/piece-sections.js';
import { questsOf } from '../session/quest-sections.js';
import { uiIron } from '../render/ui-skin.js';
import { heroesOf } from './boss-reports.js';
import { bodyLoader } from './body-loader.js';
import { wearBlock } from './gear-gate.js';
import { lazySheet } from './lazy-sheet.js';
import { topOf } from './step-cards.js';

const STAMP = new URL(import.meta.url).search;
const WINDOW = bodyLoader(new URL('./windows/your-first-rare.js', import.meta.url).href + STAMP, 'controls.loading', lazySheet(new URL('../styles/your-first-rare.css', import.meta.url).href + STAMP, 'your-first-rare'), false);
const FINDS = new Set(['rare', 'very_rare']), put = new Set();   // put away, by the piece: this page's only

export function firstFind(ctx) {
  const quests = /** @type {any} */ (questsOf(ctx.character, ctx.peers())), sec = quests && quests.led !== false && !quests.claimed.has('rare') && !(quests.open.find((q) => q.id === 'rare') || {}).done ? piecesOf(ctx.character) : null;
  if (!sec || sec.pieces.some((p) => p.worn || p.escrow === 'hunt_equip')) return null;
  /* the list is newest first: the first one found is the one shown */
  return freePiecesOf(ctx.character).filter((p) => FINDS.has(p.rarity) && !p.signature && p.traits.length && heroesOf(ctx).some((cs) => !wearBlock(cs, p.base, p.slot, p.id))).pop() || null;
}

export function withFirstRare(ctx, card) {
  const p = uiIron(ctx.doc) ? firstFind(ctx) : null, on = !!p && !put.has(p.id);
  if (on && !WINDOW.body) WINDOW.load();
  if (!WINDOW.body) return card;
  if (!on || topOf(ctx.wm) || bossEnding(ctx.character, Date.now()) || ctx.doc.querySelector('.fsd')) { WINDOW.body.closeRare(); return card; }
  return WINDOW.body.openRare(ctx, { piece: p, later() { put.add(p.id); } }) ? null : card;
}
