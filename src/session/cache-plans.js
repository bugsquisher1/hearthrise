// src/session/cache-plans.js — THE CACHES A BAG HOLDS UNDER AN OPEN PLAN (lane/hunt-drops-3, 2026-12-20; 1438-ground-caches.sql).
//
//   plannedCaches(cs)   the bag's caches whose loot plan opens them (src/data/ground-caches.js CACHE_PLANS), unlocked, in the bag's order
//
// Pure on the server's sections. Apart from ./ground-caches.js (its verbs, loaded on need) so Dispatch loot's count rides the boot path light.

import { bagOf, rulesOf } from './item-sections.js';
import { CACHE_PLANS, cacheGroundOf } from '../data/ground-caches.js';

/** The caches the bag holds under an open plan, in the bag's order. Pure on the server's sections. */
export function plannedCaches(cs) {
  const rules = rulesOf(cs), bag = bagOf(cs);
  if (!rules || !bag) return [];
  return bag.filter((r) => cacheGroundOf(r.id) && Object.hasOwn(CACHE_PLANS, rules.loot[r.id] || '') && !rules.locked.has(r.id)).map((r) => r.id);
}
