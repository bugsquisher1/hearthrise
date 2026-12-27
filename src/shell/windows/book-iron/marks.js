// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/marks.js — THE BOOK'S SMALL DRAWINGS (?ui=iron): rank medals, the MASTERED stamp, the kill bar, the marks beside a
// stat, the swash under a name, tracks across an empty foot, the gold initial. Each is drawn once and kept.
// ════════════════════════════════════════════════════════════════════════
import { sheet, dots, rng, rgbOf, show } from './inks.js';
import { readsTrue, urlOf } from '../../../render/true-pixels.js';

const KEPT = new Map();
/** Drawing `key`, made by `make` the first time it is asked for. */
const once = (key, make) => { if (!KEPT.has(key)) KEPT.set(key, make()); return KEPT.get(key); };

/* ── RANK MEDALS: iron, bronze, silver, gold; each rank adds a part ── */
const CREST = [
  ['.....#.....', '..#######..', '.#...#...#.', '#..#####..#', '#.#..#..#.#', '###.###.###', '#.#..#..#.#', '#..#####..#', '.#...#...#.', '..#######..', '.....#.....'],
  ['..##...##..', '.###...###.', '.###...###.', '##.#...#.##', '###..#..###', '##..###..##', '...#####...', '..#######..', '..#######..', '..###.###..', '...........'],
  ['#.........#', '##.......##', '.##.....##.', '..##...##..', '...##.##...', '....###....', '...##.##...', '#.##...##.#', '.##.....##.', '#.#.....#.#', '#.........#'],
  ['..#######..', '.#########.', '###########', '##..###..##', '##..###..##', '####.#.####', '.#########.', '..#######..', '..#.#.#.#..', '..#.#.#.#..', '...........'],
];
const METAL = [['k-mk-shade-2', 'k-mk-iron-3', 'k-mk-iron-5'], ['m-bronze-0', 'm-bronze-1', 'm-bronze-3'], ['k-mk-iron-2', 'k-mk-iron-5', 'k-dp-day'], ['goldInk', 'gold2', 'gold3']];

/** Rank `i`'s medal (0 to 3), struck once `got`, else its outline. */
export const medal = (doc, i, got) => once('medal' + i + got, () => {
  const { cv, P } = sheet(doc, 32, 34), cx = 16, cy = 16;
  const [lo, mid, hi] = got ? METAL[i] : ['shade', 'paper', 'paper'], line = got ? 'dark' : 'shade';
  const disc = (R, c) => { for (let y = -R; y <= R; y++) { const q = Math.floor(Math.sqrt(R * R - y * y + R * 0.8)); P(c, cx - q, cy + y, q * 2, 1); } };
  if (i >= 1) for (const s of [-1, 1]) {
    for (let y = 0; y < 9; y++) { const x = cx + s * (4 + (y >> 1)) - 2; P(line, x - 1, cy + 8 + y, 6, 1); P(got ? (y % 3 ? 'wax' : 'waxHi') : 'paper', x, cy + 8 + y, 4, 1); }
    P(got ? 'dark' : 'paper', cx + s * 8 - 1, cy + 16, 2, 1);
  }
  if (i >= 2) for (const s of [-1, 1]) for (const [a, b] of [[11, 8], [13, 4], [14, -1], [13, -6]]) {
    const x = cx + s * a - (s < 0 ? 2 : 1);
    P(line, x - 1, cy + b - 1, 5, 4); P(mid, x, cy + b, 3, 2); P(hi, x + (s < 0 ? 0 : 2), cy + b);
  }
  if (i >= 3) {
    P(line, cx - 8, cy - 15, 16, 6);
    for (const a of [-7, -1, 5]) { P(line, cx + a - 1, cy - 16, 4, 3); P(hi, cx + a, cy - 15, 2, 3); }
    P(mid, cx - 7, cy - 12, 14, 3); P(hi, cx - 7, cy - 12, 14, 1);
    if (got) for (const a of [-5, -1, 3]) P('wax', cx + a, cy - 11, 2, 1);
  }
  disc(11, line); disc(10, mid);
  if (got) {
    for (let y = -10; y < 0; y++) P(hi, cx - Math.floor(Math.sqrt(108 - y * y)), cy + y, 2, 1);
    P(hi, cx - 5, cy - 10, 10, 1); P(lo, cx - 5, cy + 10, 10, 1);
  }
  disc(8, line); disc(7, got ? (i === 3 ? 'waxLo' : 'dark') : 'paper');
  CREST[i].forEach((row, y) => dots(P, [row], { '#': got ? (y < 5 ? hi : mid) : 'shade' }, cx - 5, cy - 5 + y));
  return cv;
});

/** The kill bar over the four totals `marks`, `w` screen px wide, filled to `kills`. */
export function killBar(doc, kills, w, marks) {
  const n = w >> 1, { cv, P } = sheet(doc, n, 9, 'bk-bar'), steps = [0, ...marks], last = marks.length;
  P('ink', 0, 3, n, 5); P('light', 1, 4, n - 2, 3);
  let full = 0;
  for (let i = 1; i <= last; i++) {
    if (kills >= steps[i]) { full = i; continue; }
    full = i - 1 + (kills - steps[i - 1]) / (steps[i] - steps[i - 1]);
    break;
  }
  const long = Math.round((n - 2) * full / last), done = full === last;
  P(done ? 'gold1' : 'wax', 1, 4, long, 3); P(done ? 'gold4' : 'waxHi', 1, 4, long, 1);
  for (let i = 1; i <= last; i++) P('ink', Math.round(n * i / last) - 2, kills >= steps[i] ? 0 : 1, 2, 9);
  return show(cv);
}

/* ── THE MARK BESIDE A STAT: 9 px a side ── */
const SIGN = {
  hp: ['k-hp-0', '.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....', '.........'],
  hit: ['ink', '......###', '.....###.', '....###..', '...###...', '#.###....', '####.....', '.###.....', '#.##.....', '##.......'],
  speed: ['ink', '.#######.', '.#.....#.', '..#...#..', '...#.#...', '....#....', '...###...', '..#.#.#..', '.#.###.#.', '.#######.'],
  physical: ['edge', '..#.#.#..', '.#######.', '.#.#.#.##', '.#.#.#.##', '.########', '.########', '..######.', '..#####..', '..#####..'],
  ember: ['m-coal-1', '....#....', '...##....', '...###.#.', '..####.#.', '.#######.', '.##.#####', '.#...####', '.##..###.', '..#####..'],
  frost: ['k-dp-ice-lo', '....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....'],
  poison: ['m-leaf-4', '....#....', '....#....', '...###...', '..#####..', '.#######.', '.#.#####.', '.#.#####.', '..#####..', '...###...'],
  xp: ['gold1', '....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.##...##.', '.#.....#.'],
  gold: ['gold1', '..#####..', '.#.....#.', '#...#...#', '#..###..#', '#..#....#', '#..###..#', '#...#...#', '.#.....#.', '..#####..'],
  sword: ['k-mk-iron-2', '......###', '.....###.', '....###..', '...###...', '#.###....', '####.....', '.###.....', '#.##.....', '##.......'],
  hammer: ['k-mk-iron-2', '..#####..', '.#######.', '.#######.', '..#####..', '....#....', '....#....', '....#....', '....#....', '....#....'],
  axe: ['k-mk-iron-2', '...##.##.', '..######.', '.#######.', '.#######.', '..######.', '...##.##.', '....##...', '....##...', '....##...'],
  ranged: ['m-bronze-1', '..####...', '..#...#..', '..#....#.', '..#.....#', '#########', '..#.....#', '..#....#.', '..#...#..', '..####...'],
  magic: ['k-mk-very', '......#..', '.....###.', '......#..', '.#...#...', '....#....', '...#...#.', '..#......', '.#.......', '#........'],
};
export const sign = (doc, id) => once('sign' + id, () => {
  const [ink, ...rows] = SIGN[id] || SIGN.physical, { cv, P } = sheet(doc, 9, 9, 'bk-sign');
  dots(P, rows, { '#': ink });
  return cv;
});

/** The flourish under a name, gold on a mastered page. */
export function swash(doc, gold) {
  const { cv, P } = sheet(doc, 92, 7, 'bk-swash'), ink = gold ? 'gold1' : 'wax';
  for (const [x, y, w, h] of [[0, 3, 34, 1], [34, 2, 6, 1], [40, 1, 5, 1], [45, 2, 2, 1], [46, 3, 1, 2], [43, 5, 3, 1], [41, 4, 2, 1], [50, 3, 3, 1], [51, 2, 1, 3], [56, 3, 22, 1], [78, 4, 6, 1], [84, 3, 3, 1], [87, 2, 1, 1]]) P(ink, x, y, w, h);
  if (gold) { P('gold3', 0, 4, 34, 1); P('gold3', 56, 4, 22, 1); }
  return show(cv);
}

/* ── TRACKS: what this kind of creature leaves behind ── */
const TRACK = { paw: ['.#.#.', '#...#', '.###.', '.###.'], bird: ['#.#.#', '.###.', '..#..', '..#..'], boot: ['.##', '.##', '.##', '...', '.##'], legs: ['#..#', '....', '#..#', '....', '#..#'], slime: ['.##..', '####.', '.###.'] };
const trackOf = (id, family) => (/slime/.test(id) ? 'slime' : /crow|jackdaw/.test(id) ? 'bird' : /wasp|spider|beetle/.test(id) ? 'legs' : /^(Mammal|Vermin)$/.test(family) ? 'paw' : 'boot');
export function tracks(doc, id, family, W, H, gold) {
  const w = W >> 1, h = H >> 1, { cv, P } = sheet(doc, w, h, 'bk-tracks'), foot = TRACK[trackOf(id, family)], n = Math.floor(w / 17);
  for (let i = 0; i < n; i++) {
    const x = 6 + i * 17, y = Math.round(h * 0.55 + Math.sin(i * 0.42) * h * 0.24) + (i % 2 ? 4 : -4), end = i < 3 || i > n - 4;
    foot.forEach((row, a) => [...row].forEach((c, b) => { if (c === '#') P(gold ? (end ? 'gold2' : 'gold1') : end ? 'tan' : 'shade', x + foot.length - 1 - a, y + b); }));
  }
  return show(cv);
}

/** The square of gold leaf under a mastered name's first letter, as a picture's address. */
export const goldInitial = (doc) => once('initial', () => {
  const { cv, P } = sheet(doc, 17, 17), rnd = rng(77);
  P('deep', 0, 0, 17, 17); P('gold2', 1, 1, 15, 15); P('gold5', 1, 1, 15, 1); P('gold3', 1, 1, 1, 15); P('goldInk', 1, 15, 15, 1); P('goldInk', 15, 1, 1, 15);
  for (let i = 0; i < 30; i++) P(rnd() < 0.5 ? 'gold3' : 'gold1', 2 + Math.floor(rnd() * 13), 2 + Math.floor(rnd() * 13));
  for (const [x, y] of [[2, 2], [14, 2], [2, 14], [14, 14]]) P('wax', x, y);
  return urlOf(cv);
});

/** The red ink stamp of a mastered creature: `title` over `line`, worn and a little turned. The page's fonts are here by the time it is drawn. */
export const stamp = (doc, title, line) => once('stamp' + title + line, () => {
  const W = 176, H = 104, { cv, g } = sheet(doc, W, H, 'bk-stamp'), face = doc.defaultView.getComputedStyle(doc.documentElement);
  const [r, b, l] = rgbOf(doc, 'wax');
  g.translate(W / 2, H / 2); g.rotate(-0.14);
  g.fillStyle = g.strokeStyle = 'rgb(' + [r, b, l].join(',') + ')';
  g.lineWidth = 3; g.strokeRect(-76, -34, 152, 68); g.lineWidth = 1.3; g.strokeRect(-70, -28, 140, 56);
  g.textAlign = 'center';
  g.font = '700 23px ' + face.getPropertyValue('--f-display'); g.fillText(title, 0, 4, 134);
  g.font = '700 15px ' + face.getPropertyValue('--f-ui'); g.fillText(line, 0, 21, 100);
  if (!readsTrue(doc)) return cv;   // new ink, not worn
  const d = g.getImageData(0, 0, W, H), p = d.data, rnd = rng(52);
  for (let i = 0; i < p.length; i += 4) {
    const x = (i / 4) % W, y = Math.floor(i / 4 / W), wear = Math.sin(x * 0.09 + y * 0.05) + Math.sin(y * 0.17 - x * 0.03);
    p[i] = r; p[i + 1] = b; p[i + 2] = l; p[i + 3] *= rnd() > (wear > 1.2 ? 0.35 : 0.06) ? 0.92 : 0.15;
  }
  g.putImageData(d, 0, 0);
  return cv;
});

/** A press's arrow, a tab's leather or paper, a drawn line: small pictures the stylesheet names (--bk-*), set on the book once. */
export function setPictures(doc, el) {
  if (!readsTrue(doc)) return;   // the stylesheet has a plain look for each
  const url = (w, h, draw) => { const { cv, P } = sheet(doc, w, h); draw(P); return 'url(' + urlOf(cv) + ')'; };
  const tab = (hi, face, lo) => url(8, 12, (P) => { P('void', 1, 0, 6, 12); P('void', 0, 1, 8, 11); P(face, 1, 1, 6, 11); P(hi, 1, 1, 6, 1); P(hi, 1, 2, 1, 10); P(lo, 6, 2, 1, 10); });
  const arrow = (c) => url(7, 7, (P) => { for (let i = 0; i < 4; i++) P(c, 2 + i, i, 1, 7 - 2 * i); });
  for (const [name, v] of [['--bk-leather', tab('hide6', 'hide3', 'hide0')], ['--bk-paper', tab('bright', 'paper', 'shade')], ['--bk-arrow', arrow('ink')], ['--bk-arrow-hot', arrow('wax')]]) el.style.setProperty(name, v);
}
