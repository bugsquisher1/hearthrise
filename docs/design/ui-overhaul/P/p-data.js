/* One table of example numbers for every prototype screen, so no two screens disagree (both reviews, Dec 21).
   A screen reads P.D[stage]; it never writes its own copy of a number that another screen shows. */
window.P = { screens: {}, D: {} };
P.HEROES = ['aldric', 'brannoc', 'maela', 'tamsin'];
P.NAME = { aldric: 'Aldric', brannoc: 'Brannoc', maela: 'Maela', tamsin: 'Tamsin' };
P.ROLE = { aldric: 'Melee', brannoc: 'Tank', maela: 'Healer', tamsin: 'Ranger' };
P.SPRITE = { aldric: '../img/r-work-hero-aldric.png', brannoc: '../img/r-work-hero-brannoc.png', maela: '../img/r-work-hero-maela.png', tamsin: '../img/r-work-hero-tamsin.png' };
P.IT = (id) => '../../../../assets/icons-bundle/pixel/items/' + id + '.png';
P.HEAD = (id) => '../../../../assets/icons-bundle/pixel/heads/' + id + '.png';
P.AB = (id) => '../../../../assets/icons-bundle/pixel/abilities/' + id + '.png';
P.fmt = (n) => Math.round(n).toLocaleString('en-US');
P.dur = (sec) => { const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return h ? h + ' h ' + String(m).padStart(2, '0') + ' m' : m + ' m'; };

P.D.early = {
  gold: 5200, ground: 'Meadowbrook Thicket', world: 'thicket', risk: 'Steady', depth: [4, 4], huntLeft: '9 h 54 m', dayLeft: '10 h', huntClock: '6 m',
  hero: {
    aldric: { lv: 6, hp: [171, 218], mp: [96, 150], per: 41, st: 'Targeted', sup: '131 Cooked Shrimp', xph: 112600 },
    brannoc: { lv: 6, hp: [152, 236], mp: [120, 150], per: 22, st: 'Holds the pack', sup: '', xph: 110900 },
    maela: { lv: 6, hp: [198, 198], mp: [61, 162], per: 34, unit: 'heal', st: 'Drinking', sup: '23 Turnip Juice', xph: 108400 },
    tamsin: { lv: 6, hp: [190, 190], mp: [130, 150], per: 47, st: 'Shooting', sup: 'Bronze Arrows \u221e', xph: 111300 },
  },
  /* the party's supplies: minutes each hero lasts on what they carry; the smallest is the party's limit when "If out" is Come home */
  lasts: { aldric: 5 * 60, brannoc: 5 * 60 + 40, maela: 3 * 60, tamsin: null },
};
P.D.advanced = {
  gold: 1284300, ground: 'The Muster Barrows', world: 'barrows', risk: 'Steady', depth: [14, 15], huntLeft: '7 h 19 m', dayLeft: '11 h 40 m', huntClock: '2 h 41 m',
  hero: {
    aldric: { lv: 61, hp: [604, 808], mp: [520, 690], per: 312, st: 'Targeted', sup: '38 Cooked Swordfish', xph: 236100, profit: 14210, loot: 16900 },
    brannoc: { lv: 60, hp: [498, 774], mp: [610, 690], per: 141, st: 'Holds the pack', sup: '', xph: 229800, profit: 12480, loot: 16200 },
    maela: { lv: 60, hp: [702, 740], mp: [455, 730], per: 268, unit: 'heal', st: 'Healing', sup: '112 Goldenroot Tea', xph: 231400, profit: 16360, loot: 16800 },
    tamsin: { lv: 60, hp: [740, 740], mp: [690, 690], per: 356, st: 'Shooting', sup: '1,840 Mithril Arrows', xph: 233700, profit: 15870, loot: 17300 },
  },
  lasts: { aldric: 4 * 60 + 10, brannoc: 4 * 60 + 50, maela: 2 * 60 + 50, tamsin: 3 * 60 + 30 },
};
/* derived, so a headline can never drift from its rows */
for (const k of ['early', 'advanced']) {
  const d = P.D[k], hs = P.HEROES.map((h) => d.hero[h]);
  d.xphAvg = Math.round(hs.reduce((a, h) => a + h.xph, 0) / 4 / 100) * 100;
  d.profitParty = hs.reduce((a, h) => a + (h.profit || 0), 0);
  const ls = P.HEROES.filter((h) => d.lasts[h] != null).sort((a, b) => d.lasts[a] - d.lasts[b]);
  d.firstOut = ls[0]; d.partyLasts = d.lasts[ls[0]];
}
