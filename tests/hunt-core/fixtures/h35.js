// tests/hunt-core/fixtures/h35.js — lane H3+H5's fixtures (status, XP share, tally; spec §1.6).
//
// `suite35` is fixtures/h1.js `suite` with ASYNC cases and this lane's data
// modules on M (M.statuses, M.huntxp), loaded from the same root as the core,
// so a mutant planted in src/data reaches the case. Builders: a roomy unit
// (HP high enough that no tick ever kills it, whatever damage.js hurt() does),
// a recording sub-step context with a real seeded rng, and a sub-step driver.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadCore, plant, makeReport, judgeMutants, inMutantBatch, casesDone } from './h1.js';
import { sourceQuery } from '../../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../../_mutant-verdict.mjs';

const V = sourceQuery(ROOT);

async function loadAll(root) {
  const M = await loadCore(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.statuses = { ...await imp('src/data/statuses.js'), ...await imp('src/data/checks/statuses.js') };
  M.huntxp = await imp('src/data/hunt-xp.js');
  M.xpcurve = await imp('src/core/xp.js');
  M.cm = await imp('src/data/core-model.js');
  M.monLevelOf = (await imp('src/data/monsters.js')).monsterLevelOf;
  M.V = V;
  return M;
}

/** fixtures/h1.js suite, awaiting each case. Each mutant's case MUST fail on its planted copy. */
export async function suite35(name, cases, mutants) {
  const R = makeReport(name);
  if (!inMutantBatch()) {
    const M = await loadAll(ROOT);
    for (const [cn, fn] of Object.entries(cases)) {
      let why = null;
      try { why = await fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
      R.ok(!why, cn + ': ' + why);
    }
  }
  casesDone(R);
  for (const mu of mutants || []) if (!cases[mu.case]) R.ok(false, 'mutant "' + mu.name + '" names no case ' + mu.case);
  const named = (mutants || []).filter((mu) => cases[mu.case]);
  /* a batch of them a process (tests/_mutant-batch.mjs): tally held 606 MB in one process on GitHub's Node 20 */
  const whys = await judgeMutants(named, async (mu) => {
    const p = plant(mu.edits);
    try { return await cases[mu.case](await loadAll(p.root)); } finally { p.done(); }
  });
  named.forEach((mu, i) => R.ok(caughtBy(whys[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[i])));
  if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + (mutants || []).length + ' mutants caught');
  R.finish();
}

export const unit = (M, id, side, o) => M.worldstate.makeUnit(Object.assign(
  { id, side, kind: side === 'hero' ? 'hero' : 'rat', pocket: side === 'hero' ? null : 0, alive: true,
    hp: 100000, maxHp: 100000, x: 2 + id, y: 3 }, o || {}));

export const worldOf = (M, units, o) => {
  const w = M.worldstate.makeWorld(Object.assign({ ground: 'h35_fixture', swing: 0, leader: null }, o || {}));
  w.units = units;
  return w;
};

/** A recording sub-step context on a seeded rng. */
export function ctx35(M, seed, o) {
  const events = [];
  return Object.assign({ atMs: 0, dtMs: 100, swing: 0, rng: M.rng.createRng(M.rng.hashSeed('h35', seed)), events,
    emit: (e) => events.push(e), track() {} }, o || {});
}

/** Run `hook(inst, sc)` for sub-steps [from, from + n), each `each(i)` first; sc.atMs = i x 100. */
export function steps(inst, sc, from, n, hook, each) {
  for (let i = from; i < from + n; i++) {
    sc.atMs = i * 100;
    if (each) each(i);
    hook(inst, sc);
  }
}

/** A JSON round trip of the world through world-state, the settle cut. */
export const cut = (M, w) => M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(w))));
