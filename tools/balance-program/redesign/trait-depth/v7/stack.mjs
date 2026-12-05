#!/usr/bin/env node
// tools/balance-program/redesign/trait-depth/v7/stack.mjs — THE STACKING CAP ON A KIT OF RARES (lane/cloud-balance-checks, 2026-12-05;
// 12-targets.md 8.1 dominance-check plan step 5: the best whole kit against conditionalStepsMax). COMPUTED from the tree's own rows: the
// Traits a v0.3.0 hero can wear (trait-kits.mjs openPool: the rollable cells of the open grounds, each at its home's top rank, and a named
// piece's fixed Trait), one a piece (a ring Trait on either ring), one a key, summed by channel at face size (every `when` holding at once).
//   node tools/balance-program/redesign/trait-depth/v7/stack.mjs
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { openPool } = await imp('tools/balance-program/trait-kits.mjs');
const { GEAR_STEPS, TRAITS } = await imp('src/data/gear-steps.js');
const O = await openPool(ROOT);
const rankOf = {};
for (const [g, x] of Object.entries(O.byGround)) for (const id of x.ids) rankOf[id] = Math.max(rankOf[id] || 0, x.maxRank);
for (const [id, on] of Object.entries(O.fixed)) rankOf[id] = Math.max(rankOf[id] || 0, ...Object.values(on));
console.log('open grounds and the top rank each rolls: ' + Object.entries(O.byGround).map(([g, x]) => `${g} ${'I'.repeat(x.maxRank)} (${x.ids.join(', ')})`).join(' · '));
const stepsOf = (id) => GEAR_STEPS.traitSteps[rankOf[id] - 1];
const CAP = GEAR_STEPS.conditionalStepsMax;
for (const ch of ['offense', 'defense', 'heal']) {
  const ids = O.ids.filter((id) => TRAITS[id].raises === ch).sort((a, b) => stepsOf(b) - stepsOf(a));
  /* the largest sum: best Trait per key, then per slot within its room */
  const room = (slot) => GEAR_STEPS.traitSlots[slot].length;
  let best = { sum: -1, kit: [] };
  const walk = (i, kit, used, keys, sum) => {
    if (sum > best.sum) best = { sum, kit: [...kit] };
    for (let j = i; j < ids.length; j++) {
      const t = TRAITS[ids[j]];
      if (keys.has(t.key) || (used[t.slot] || 0) >= room(t.slot)) continue;
      keys.add(t.key); used[t.slot] = (used[t.slot] || 0) + 1; kit.push(ids[j]);
      walk(j + 1, kit, used, keys, sum + stepsOf(ids[j]));
      kit.pop(); used[t.slot]--; keys.delete(t.key);
    }
  };
  walk(0, [], {}, new Set(), 0);
  const party = ids.filter((id) => TRAITS[id].scope === 'party');
  console.log(`${ch}: ${ids.length} Traits (${ids.map((id) => id + ' ' + 'I'.repeat(rankOf[id]) + ' ' + TRAITS[id].slot + '/' + TRAITS[id].key).join(', ')})`);
  console.log(`  the largest kit at face size: ${best.sum} steps (${best.kit.map((id) => id + ' ' + stepsOf(id)).join(' + ')}) against the cap ${CAP}: ${best.sum > CAP ? 'the cap holds it to ' + CAP : 'under the cap'}`);
  console.log(`  an ally's party-wide Trait reaches the hero outside its own cap (power-ledger.js): ${party.map((id) => id + ' ' + stepsOf(id)).join(', ') || 'none in this pool'}`);
}
