// tests/hunt-core/fixtures/ultimates.js — a hero facing monsters, for the tests of the last trees' Ultimate Abilities (last-ultimates.mjs, late-ultimates.mjs).
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hero } from './h1.js';
import { oneHero, supplySession } from './h4.js';
import { sourceQuery } from '../../../tools/lib/version-stamp.mjs';

export const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
export const HP = 50000;
export const KINDS = Object.freeze({ swarm: { role: 'swarm', xp: 10 }, brute: { role: 'brute', xp: 10 }, caster: { role: 'caster', xp: 10 }, boss: { role: 'swarm', boss: true } });
export const holds = (u, id) => (u.statuses || []).some((st) => st.s === id && st.left > 0);
export const lost = (m) => HP - m.hp, cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/* a hero at (12, 3) with `mons` in its fight, every roll the highest it can be */
export const facing = async (M, mons, over = {}, range = 1) => {
  const x = oneHero(M, { maxHit: 1000, hp: 5000, maxHp: 5000, mana: 100, maxMana: 100, ...over }, { range, hs: supplySession(M, {}) }, mons.map((m) => ({ hp: HP, maxHp: HP, kind: 'swarm', ...m })));
  x.inst.monsters = KINDS; x.sc.rng = { int: (lo, hi) => hi, chance: () => true }; const [RR, R] = [await of(M, 'src/core/hunt/road-rows.js'), await of(M, 'src/core/roads.js')];
  RR.syncRoads(x.h, RR.partyRoads([R.grantsOf(R.cleanBuild({ weapon: 'club', steps: { anvil: 1 } }))])[0], x.h.maxHp);
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.step = (ms, each) => { for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; M.status.tickStatuses(x.inst, x.sc); if (each) each(); } };
  x.mate = (id, px, o = {}) => { const u = hero(M, id, px, 4, { hp: 5000, maxHp: 5000, mana: 100, maxMana: 100, maxHit: 1000, role: 'mage', ...o }); x.w.units.push(u); x.inst.heroes[id] = { hs: supplySession(M), actionSet: 'hunt', range: 6, slots: [] }; return u; };
  x.fire = (id, target) => { const n = x.sc.events.length; x.h.mana = 100; M.abilities.fire(x.inst, x.h, { row: M.AD.ABILITIES[id], target, lines: [] }, x.sc); return x.sc.events.slice(n); };
  /* (a monster has a role on the scale alone: read there, every blow is off it) */
  x.aim = (id) => { const was = x.inst.ground; x.inst.ground = { ...(was || {}), tower: true }; const t = M.abilities.targetFor(x.inst, x.h, x.inst.heroes[1], M.AD.ABILITIES[id], x.sc, null); x.inst.ground = was; return t; };
  x.counts = (id) => Math.floor((((x.inst.heroes[1].hs.tally || {}).imb || {})[id] || 0) / 1000);
  x.hit = (m, n = 1000) => { const was = m.hp; M.damage.landHit(x.inst, x.sc, x.h, m, n, null, { id: 'basic' }); return was - m.hp; };
  return x;
};
export const casts = (M, x) => () => M.abilities.castAbilities(x.inst, x.sc);
