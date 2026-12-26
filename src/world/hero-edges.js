// ════════════════════════════════════════════════════════════════════════
// src/world/hero-edges.js — WHICH HERO'S EDGE STANDS OUT NOW (owner, 2026-12-25: "Hovered or selected characters: A").
//
// Every hero wears a thin edge in its own colors (core/compose.js names whose, render/hero-rim.js draws it). The one under the pointer, and the
// one last pressed until the next press, wears the gold or gray one instead. Display only: nothing is sent and nothing gates on it.
//
//   const edges = createHeroEdges({ character, peers })
//   edges.over(pick) / edges.chose(pick)   what is under the pointer, what was pressed (canvas-backend.js pick; null: nothing)
//   edges.now()                            the frame's { over, chosen, strong }, for the draw list's state (`edges`)
// ════════════════════════════════════════════════════════════════════════
import { HERO_EDGE } from '../data/play-switches.js';
import { switchOn } from '../session/player-switch.js';
import { edgeKey } from './core/compose.js';

/** @param {{character?: object|null, peers?: () => object[]}} o  peers: the account's open heroes (one pick for every hero) */
export function createHeroEdges(o) {
  const state = { over: null, chosen: null, strong: false };
  const heroOf = (pick) => { for (const h of (pick && pick.hits) || []) { const k = h.self ? 'self' : edgeKey(h.ref); if (k) return k; } return null; };
  const heroes = () => { const all = typeof o.peers === 'function' ? o.peers() || [] : []; return !o.character || all.includes(o.character) ? all : all.concat(o.character); };
  return {
    over(pick) { state.over = heroOf(pick); },
    chose(pick) { state.chosen = heroOf(pick); },
    now() { state.strong = switchOn(heroes(), HERO_EDGE); return state; },
  };
}
