// tools/lib/monster-copies.mjs — EVERY ROW A FIGHT MAY READ FOR A MONSTER, for a what-if that rewrites monster rows.
//
// src/core/hunt/play-rows.js huntPlayOf plays a ground's own copy of the catalogue when the ground carries drop rows of its own, built once a
// ground and kept. Since every open ground carries its sealed cache (1438-ground-caches.sql) that is every open ground, so an edit of the
// catalogue's row alone never reaches the fight (run 50818132047: balance-calibration's monster drifts and ground-boss's pinned rows read as
// nothing). monsterRowsOf builds every ground's copy first (an edit made before a copy existed would be baked into it and outlive its undo),
// then answers each id's rows: the tables handed in, then every ground copy, each row once.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

/**
 * @param {string} root      the tree whose engine runs
 * @param {string[]} queries the module-instance suffixes the engine and the runner load src with ('' and the ?v= stamp)
 * @param {object[]} tables  the MONSTERS tables already held (each instance's catalogue)
 * @returns {Promise<(id: string) => object[]>}
 */
export async function monsterRowsOf(root, queries, tables) {
  const copies = new Map();
  for (const q of new Set(queries)) {
    const P = await import(pathToFileURL(join(root, 'src/core/hunt/play-rows.js')).href + q);
    const G = await import(pathToFileURL(join(root, 'src/data/hunt-grounds.js')).href + q);
    for (const g of Object.keys(G.HUNT_GROUNDS)) {
      const t = P.huntPlayOf(g).monsters;
      if (t) for (const [id, r] of Object.entries(t)) { if (!copies.has(id)) copies.set(id, new Set()); copies.get(id).add(r); }
    }
  }
  return (id) => [...new Set([...tables.map((T) => T && T[id]).filter(Boolean), ...(copies.get(id) || [])])];
}
