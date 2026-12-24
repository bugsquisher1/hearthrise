// Matrix V: one Vow on one hero (a Vow costs a Talent point and a named drawback), against the same party with none. Candidate bar, best runes.
import { writeFileSync } from 'node:fs';
const T = await import('/home/user/s38/src/data/talents.js');
const vows = T.TALENT_NODES.filter((n) => n.kind === 'vow' && n.country);
const SEAT = { destruction: 0, shield: 1, restoration: 2, ranged: 3 };
const V = [];
for (const [g, L, risk] of [['coppercap_warrens', 41, 'steady'], ['coppercap_warrens', 41, 'bold']]) {
  const o = { g, L, seats: ['mage', 'tank', 'healer', 'bow'], h: 2, warm: 0.5, bar: 'prop', rune: 'best', ...(risk === 'bold' ? { risk } : {}) };
  V.push({ key: `${g}|${risk}|none`, ...o });
  for (const v of vows) if (v.country in SEAT) V.push({ key: `${g}|${risk}|${v.n}`, ...o, vow: { [SEAT[v.country]]: v.id } });
}
{ const o = { g: 'coppercap_warrens', L: 41, seats: ['hammer', 'tank', 'healer', 'bow'], h: 2, warm: 0.5, bar: 'prop', rune: 'best' };
  V.push({ key: 'coppercap_warrens|hammer|none', ...o });
  for (const v of vows) if (v.country === 'club') V.push({ key: `coppercap_warrens|hammer|${v.n}`, ...o, vow: { 0: v.id } }); }
writeFileSync('V.json', JSON.stringify(V)); console.log(V.length, vows.map((v) => v.n + ': ' + v.tip).join('\n'));
