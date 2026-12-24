// LAB ONLY (scratch tree): War Banner, Grimoire, Javelin and Shield. Numbers from NW (JSON) over the defaults.
const over = typeof process !== 'undefined' && process.env && process.env.NW ? JSON.parse(process.env.NW) : {};
export const N = Object.assign({
  bannerBlow: 850, grimBlow: 850, javBlow: 900,
  std: 'ember', ember: 80, iron: -80, harvest: 300,
  pole: 900, sweep: 450, rcMs: 2000, heart: 500, rally: 2500,
  ink: 620, unwriteHit: 500, unwriteMs: 8000, unwritePlain: 0, rot: 150, page: 2, last: 80, ledger: 40,
  impale: 780, barbed: 620, barbedTick: 90, volley: 420, pin: 560, brace: -200, resolve: 500, finish: 800, finPm: 1600,
  radius: 8,
}, over);
const lt = (metric, value, x) => [{ metric, op: 'lt', value, ...(x || {}) }], fight = { metric: 'in_fight', op: 'eq', value: true };
export const NEW_ROWS = [
  { id: 'nb_std', n: 'Standard', type: 'mark', disciplines: ['banner'], lane: 'support', cdMs: 60000, mana: 0, target: 'aura' },
  { id: 'nb_pole', n: 'Long Pole', type: 'primary', disciplines: ['banner'], lane: 'offense', cdMs: 6000, mana: 6, target: 'line', len: 2, hitPm: N.pole, base: [7, 13] },
  { id: 'nb_sweep', n: 'Wide Sweep', type: 'area', disciplines: ['banner'], lane: 'offense', cdMs: 8000, mana: 8, target: 'ring', maxHits: 8, hitPm: N.sweep },
  { id: 'nb_roll', n: 'Roll Call', type: 'mark', disciplines: ['banner'], lane: 'support', cdMs: 12000, mana: 12, target: 'rollcall', trigger: [fight] },
  { id: 'nb_heart', n: 'Take Heart', type: 'recovery', disciplines: ['banner'], lane: 'heal', cdMs: 12000, mana: 12, target: 'party', healPm: N.heart, base: 5, whenBelowPct: 70, radius: 8 },
  { id: 'nb_rally', n: 'Rally to Me', type: 'emergency', disciplines: ['banner'], lane: 'support', cdMs: 60000, mana: 30, target: 'party', shieldPm: N.rally, base: 30, radius: 8, whenBelowPct: 55 },
  { id: 'ng_ink', n: 'Ink Lash', type: 'primary', disciplines: ['grimoire'], lane: 'offense', cdMs: 6000, mana: 20, target: 'enemy', hitPm: N.ink, base: [12, 18], magicXpMult: 1600 },
  { id: 'ng_unwrite', n: 'Unwrite', type: 'control', disciplines: ['grimoire'], lane: 'offense', cdMs: 8000, mana: 20, target: 'enemy', hitPm: N.unwriteHit, base: [5, 9], status: 'nw_bared', magicXpMult: 1600 },
  { id: 'ng_rot', n: 'Slow Rot', type: 'rune', disciplines: ['grimoire'], lane: 'offense', cdMs: 6000, mana: 15, target: 'enemy', hitPm: 150, base: [2, 3], status: 'nw_rot', magicXpMult: 1600 },
  { id: 'ng_page', n: 'Turn the Page', type: 'area', disciplines: ['grimoire'], lane: 'offense', cdMs: 10000, mana: 22, target: 'enemy', hitPm: 150, base: [2, 3], nw: 'page', magicXpMult: 1600 },
  { id: 'ng_last', n: 'Last Page', type: 'primary', disciplines: ['grimoire'], lane: 'offense', cdMs: 12000, mana: 22, target: 'enemy', hitPm: 200, base: [2, 3], status: 'nw_last', magicXpMult: 1600 },
  { id: 'nj_impale', n: 'Impale', type: 'primary', disciplines: ['javelin'], lane: 'offense', cdMs: 6000, mana: 6, target: 'line', len: 3, maxHits: 2, hitPm: N.impale, base: [7, 13], status: 'bleed' },
  { id: 'nj_barbed', n: 'Barbed Spear', type: 'primary', disciplines: ['javelin'], lane: 'offense', cdMs: 6000, mana: 6, target: 'enemy', hitPm: N.barbed, base: [7, 13], status: 'nw_barb' },
  { id: 'nj_volley', n: 'Volley of Spears', type: 'area', disciplines: ['javelin'], lane: 'offense', cdMs: 9000, mana: 10, target: 'area', hitPm: N.volley, base: [3, 6] },
  { id: 'nj_pin', n: 'Pinning Throw', type: 'control', disciplines: ['javelin'], lane: 'offense', cdMs: 8000, mana: 8, target: 'enemy', hitPm: N.pin, base: [5, 9], status: 'chill' },
  { id: 'nj_brace', n: 'Shield Brace', type: 'protection', disciplines: ['javelin'], lane: 'support', cdMs: 14000, mana: 10, target: 'self', healHpPm: 20, selfStatus: 'nw_brace', whenBelowPct: 70 },
  { id: 'nj_hold', n: 'Hold Ground', type: 'protection', disciplines: ['javelin'], lane: 'support', cdMs: 14000, mana: 10, target: 'self', healHpPm: 20, selfStatus: 'nw_hold', whenBelowPct: 80 },
  { id: 'nj_resolve', n: "Hunter's Resolve", type: 'recovery', disciplines: ['javelin'], lane: 'offense', cdMs: 12000, mana: 10, target: 'enemy', hitPm: N.resolve, base: [5, 9], leechPm: 500, trigger: lt('self_hp_pct', 70) },
  { id: 'nj_finish', n: 'Finishing Throw', type: 'primary', disciplines: ['javelin'], lane: 'offense', cdMs: 8000, mana: 10, target: 'enemy', hitPm: N.finish, base: [7, 13], low: { pct: 35, pm: N.finPm }, trigger: lt('target_hp_pct', 35) },
];
export const NEW_KEYS = { banner: ['hammer', 'bannerBlow'], grimoire: ['wand', 'grimBlow'], javelin: ['crossbow', 'javBlow'] };
