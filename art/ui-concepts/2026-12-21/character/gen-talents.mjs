/* Writes the talent roads into index.html (the TALENTS line) from the game's own rows, so the prototype never retypes a number.
   node art/ui-concepts/2026-12-21/character/gen-talents.mjs   Read only on src/. Tips are sized at the scenes' Levels and at 200. */
import { readFileSync, writeFileSync } from 'node:fs';
const src = new URL('../../../../src/', import.meta.url).href, page = new URL('./index.html', import.meta.url);
const D = await import(src + 'data/talents.js'), C = await import(src + 'core/talents.js'), T = await import(src + 'shell/talent-tips.js'), A_ = await import(src + 'data/abilities.js'), A = A_.ABILITIES;
const W = await import('./talent-words.mjs');
const LV = [6, 22, 64, 200], tips = (n, o) => LV.map((L) => { const x = T.tipAt(n, o, L); return x.from ? [x.tip, x.from] : [x.tip]; });
/* the sentences the panel shows, a Level each; a vow opens at 30, so it never reads lower */
const say = (n, o) => LV.map((L) => { const q = W.words(n, o, n.kind === 'vow' ? Math.max(30, L) : L); return [q.b.join(' '), q.c.join(' ')]; });
/* the first Level a talent's benefit is more than nothing (a small mana cut rounds to 0 at low Levels) */
const dead = (t) => /starting at Level|by 0%|by 0 seconds?|for 0%| 0% of/.test(t);
const from = (n, o) => { for (let L = 1; L <= 200; L++) { const q = W.words(n, o, L).b; if (q.length && q.some((t) => !dead(t))) return L > 1 ? { b: L } : {}; } return {}; };
const rec = (o) => (o.suggested === true || o.suggested === 'party' ? 1 : 0);
/* the raw numbers a talent moves, at full size: [ability or group, { outPm, cdMs, cdPm, mana, manaPm }]; the page sizes them as core/talents.js does */
const NUM = ['outPm', 'cdMs', 'cdPm', 'mana', 'manaPm'];
const mv = (o) => { const m = (o.effects || []).filter((e) => e.kind === 'mod' && NUM.some((f) => e[f])).map((e) => [e.move, Object.fromEntries(NUM.filter((f) => e[f]).map((f) => [f, e[f]]))]); return m.length ? { m } : {}; };
const ITEMS = (await import(src + 'data/items.js')).ITEMS;
const out = { roads: {}, vows: {}, order: {} };
for (const [c, moves] of Object.entries(D.COUNTRY_ROADS)) {
  out.roads[c] = moves.map((m) => {
    const N = (s) => D.NODE_INDEX[m + '.' + s], a = A[m], x = (s) => { const n = N(s), best = C.suggestedPick(n, 'party'); return n.options.map((o) => ({ id: o.id, n: o.n, r: o.id === best ? 1 : 0, t: tips(n, o), w: say(n, o), ...mv(o), ...from(n, o) })); };
    return { id: m, n: a.n, cd: a.cdMs / 1000, mp: a.mana, ds: a.disciplines, ...(A_.abilitySkill(a) === 'magic' && a.mana > 0 && { sp: 1 }), ...(a.base !== undefined && { base: a.base }), ...(a.rune && { rune: ITEMS[a.rune].n || ITEMS[a.rune].name }), ...(a.ammo && { ammo: a.ammo }), ...(a.hitPm && { hit: a.hitPm }), ...(a.hits && { hits: a.hits }), ...(a.healPm && { heal: a.healPm }), ...(a.healHpPm && { hp: a.healHpPm }), ...(a.shieldPm && { shield: a.shieldPm }), x1: x('x1'), x2: x('x2'), w1: { n: N('w1').n, t: tips(N('w1')), w: say(N('w1')), ...mv(N('w1')), ...from(N('w1')) }, w2: { n: N('w2').n, t: tips(N('w2')), w: say(N('w2')), ...mv(N('w2')), ...from(N('w2')) } };
  });
  out.vows[c] = D.TALENT_NODES.filter((n) => n.kind === 'vow' && n.country === c).map((n) => ({ id: n.id, n: n.n, t: tips(n), w: say(n), ...mv(n) }));
  if (c !== 'hearth') out.order[c] = C.suggestedOrder(c, 'party').map(([id, p]) => (p === true ? id : id + '=' + p));
}
/* the Traits the prototype's gear carries, at the rank each rolled */
const RANK = { clear_head: 1, first_rank: 2, scorched_grip: 2, packed_ice: 1, early_start: 2, slate_hand: 2, ledge_footing: 2, keepers_carry: 2, pyre_tender: 2, empty_wagon: 2, barred_door: 2, snuffed: 1, soft_scale: 2 };
const traits = Object.fromEntries(Object.entries(RANK).map(([id, r]) => [id, [W.TRAITS[id].name.replace("'", '\u2019'), W.trait(id, r)]]));
out.f = W.facts;
const html = readFileSync(page, 'utf8'), line = 'const TALENTS=' + JSON.stringify(out) + ';';
writeFileSync(page, html.replace(/^const TALENTS=.*$/m, () => line).replace(/^const TRAITS=.*(\n .*)*$/m, () => 'const TRAITS=' + JSON.stringify(traits) + ';'));
console.log(line.length, 'bytes');
