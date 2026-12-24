// Matrix U: support weapons, one seat swapped at a time with the same companions (tank and healer always). Lab tree /home/user/s38sup.
// node cellsU.mjs -> U.json.  Weapons are the support thread's final strengths; "scytheF" is the Scythe at the Grimoire's curse strength, no silence.
import { writeFileSync } from 'node:fs';
const G = [['mosslight_glade', 23], ['bellstone_cut', 29], ['coppercap_warrens', 41], ['muster_barrows', 60], ['the_tanyards', 100]];
const W = {
  banner: { style: 'bell', base: 'hammer', n: { bellBlow: 800, bHaste: 0, bPace: 0, bDealt: 230 } },
  scythe: { style: 'wraps', base: 'hammer', n: { wrapsBlow: 800, wDealt: 0, wExposed: 340, wWeak: -120 } },
  scytheF: { style: 'wraps', base: 'hammer', n: { wrapsBlow: 800, wDealt: 0, wExposed: 230, wWeak: -120, wSilence: 0 } },
  grim: { style: 'lantern', base: 'healer', as: 'mage', n: { lanternBlow: 700, lStatus: 'exposed', bmStatus: 'weakened', wExposed: 230, wWeak: -120, lTaken: 0, lRegen: 0, lHeal: 0, lDealt: 0, ward: 0 } },
};
const PARTIES = [['hammer', 'bow'], ['mage', 'bow'], ['hammer', 'mage'],
  ['banner', 'bow'], ['hammer', 'banner'], ['mage', 'banner'],
  ['scytheF', 'bow'], ['hammer', 'scytheF'], ['mage', 'scytheF'], ['scythe', 'bow'],
  ['grim', 'bow'], ['hammer', 'grim'], ['mage', 'grim'],
  ['banner', 'scytheF'], ['banner', 'grim']];
const U = [];
const cell = (g, L, pair, extra = {}, tag = '') => {
  const seats = [], lab = {}, skillAs = {}; let n = {};
  [pair[0], 'tank', 'healer', pair[1]].forEach((s, i) => {
    const w = W[s];
    if (w) { seats.push(w.base); lab[i] = w.style; if (w.as) skillAs[i] = w.as; n = { ...n, ...w.n }; } else seats.push(s);
  });
  U.push({ key: `${g}|${pair.join('+')}${tag}`, g, L, seats, ...(Object.keys(lab).length ? { lab, skillAs, n } : {}), h: 2, warm: 0.5, bar: 'untouched', tree: '/home/user/s38sup', ...extra });
};
for (const [g, L] of G) {
  for (const p of PARTIES) cell(g, L, p);
  cell(g, L, ['hammer', 'bow'], { tal: 'none' }, '|notal'); cell(g, L, ['banner', 'bow'], { tal: 'none' }, '|notal');
}
writeFileSync('U.json', JSON.stringify(U)); console.log(U.length);
