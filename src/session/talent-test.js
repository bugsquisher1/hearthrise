// ════════════════════════════════════════════════════════════════════════
// src/session/talent-test.js — A TALENT BUILD TRIED BEFORE ITS POINTS ARE SPENT (hr-accrue talent-test.js; 1565-talent-test.sql, 1946-talent-roads.sql).
//
// The server plays the account's own four against a pack of its hunting ground twice over with the same dice, on the learned build and on the one sent,
// and answers what each comes to in a minute with the spread it carries (a number that is 0 with both is left out). A read: nothing is spent, saved or paid. Behind the switch `talent_test`.
// ════════════════════════════════════════════════════════════════════════
import { featureOn } from './feature-switches.js';

/** What a test measures, in the order it is told: [the server's key, whether more of it is better]. */
export const TESTED = /** @type {ReadonlyArray<[string, boolean]>} */ (Object.freeze([['damage', true], ['healing', true], ['taken', false], ['mana', false], ['party_damage', true], ['party_taken', false]]));

export const canTest = (cs) => featureOn(cs, 'talent_test');

const num = (n) => (Number.isFinite(n) ? Math.round(n) : null);
function resultOf(b) {
  const m = b && b.metrics;
  if (!m || typeof m !== 'object' || typeof b.hunt !== 'string') return null;
  const rows = TESTED.map(([id, more]) => {
    const x = m[id], from = x && x.current ? num(x.current.value) : null, to = x && x.preview ? num(x.preview.value) : null;
    return from === null || to === null || !(from || to) ? null : { id, from, to, clear: x.clear === true && from !== to, good: (to > from) === more };
  });
  return { hunt: b.hunt, fights: num(b.fights) || 0, rows: rows.filter(Boolean) };
}

/** Build `b` (core/roads.js's shape) on weapon type `b.weapon`, against the learned one: { ok, result: { hunt, fights, rows: [{ id, from, to, clear, good }] } }
 *  or a refusal. `favored`: the hero's own Favored Enemy, so both fight with it. */
export async function testBuild(cs, b, favored) {
  const r = await cs.edgeIntent('talent_test', { draft: { weapon: b.weapon, build: { steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus }, hearth: b.hearth, favored: favored || null } }, true);
  if (!r || !r.ok) return Object.assign({ ok: false, error: 'network' }, r, { verb: 'talent_test' });
  const result = resultOf(r.body);
  return result ? { ok: true, result } : { ok: false, error: 'network', verb: 'talent_test' };
}
