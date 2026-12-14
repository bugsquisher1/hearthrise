// ward3-parade.mjs (0 gens): two preview GIFs from the finished prestige clips, sources read from import-list.json rows.
// parade: the 8 looks facing east on grass, walk ~2 s then one attack, in step; idle-south: the shipped knight + the 8 idling south.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { decodePNG } from './plx.mjs'; import { encodeGIF } from './gif.mjs'; import { lift } from './ward3-fx-lib.mjs'; import { withFx } from './ward3-fx-preview.mjs'; import { anchors as wAnchors, wardenFrame } from './ward3-fx-compose.mjs';
const FXON = process.argv.includes('--fx'), SUF = FXON ? '' : '-plain';
const fxf = (k, c, f, i, im, t) => !FXON ? im : k === 'hearth_flamewarden' ? wardenFrame(im, wAnchors(c, f)[i], t) : (c === 'idle' || c === 'walk') ? withFx(k, im, t, f) : im;
const L = JSON.parse(readFileSync('import-list.json', 'utf8')); const ROOT = '../../../';
const KEYS = ['hold_captain', 'roost_drakehide', 'barrow_graveknight', 'hearth_flamewarden', 'glade_staghunter', 'slake_corsair', 'muster_warlord', 'bellstone_champion'];
const clip = (k, c, f) => { const r = L.rows.find((r) => r.id === 'outfit_' + k && r.clip === c && r.facing === f); const d = ROOT + r.source;
  return readdirSync(d).filter((n) => /^\d+\.png$/.test(n)).sort((a, b) => parseInt(a) - parseInt(b)).map((n) => lift(decodePNG(readFileSync(d + '/' + n)))); };
const G = decodePNG(readFileSync('../../world/forest-floor/meadowbrook_ground.png')), CW = 48, H = 64, BAND = 12;
const foot = (im) => { let x0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [Math.round((x0 + x1) / 2), y1]; };
const DIG = { 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'] };
function canvas(n, skip) { const W = n * CW, c = { width: W, height: H + BAND, data: new Uint8Array(W * (H + BAND) * 4) };
  for (let y = 0; y < H + BAND; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; if (y < H) { const i = (((y % 32)) * G.width + (x % 32)) * 4; c.data.set(G.data.subarray(i, i + 3), o); } else c.data.set([23, 20, 26], o); c.data[o + 3] = 255; }
  for (let i = skip; i < n; i++) DIG[i - skip + 1].forEach((row, y) => [...row].forEach((b, x) => { if (b === '1') { const o = ((H + 3 + y) * W + i * CW + CW / 2 - 1 + x) * 4; c.data.set([230, 200, 120], o); } }));
  return c; }
function blit(c, im, cx, base, off) { for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4; if (im.data[s + 3] < 128) continue;
  const X = x - off[0] + cx, Y = y - off[1] + base; if (X < 0 || Y < 0 || X >= c.width || Y >= H) continue; const o = (Y * c.width + X) * 4; c.data.set(im.data.subarray(s, s + 3), o); } }
// parade
const walk = KEYS.map((k) => clip(k, 'walk', 'e')), atk = KEYS.map((k) => clip(k, 'attack', 'e')), offs = walk.map((w) => foot(w[0]));
const WN = Math.max(...walk.map((w) => w.length)), loops = Math.ceil(20 / WN), AN = Math.max(...atk.map((a) => a.length)), frames = [];
for (let t = 0; t < loops * WN + AN + 4; t++) { const c = canvas(8, 0); KEYS.forEach((k, i) => { const w = walk[i], a = atk[i]; let im;
  if (t < loops * WN) im = fxf(k, 'walk', 'e', t % w.length, w[t % w.length], t); else { const u = t - loops * WN; im = u < a.length ? fxf(k, 'attack', 'e', u, a[u], t) : fxf(k, 'walk', 'e', 0, walk[i][0], t); } blit(c, im, i * CW + CW / 2, 58, offs[i]); }); frames.push(c); }
writeFileSync('../../review/gen-2026-12-14/ward3-parade' + SUF + '-x3.gif', encodeGIF(frames, 10, 3)); console.log('parade', frames.length, 'frames', loops, 'walk loops');
// idle south, shipped knight first
const A = JSON.parse(readFileSync(ROOT + 'assets/world/atlas-heroes.json', 'utf8')), AI = decodePNG(readFileSync(ROOT + 'assets/world/atlas-heroes.png'));
const kn = A.sprites.outfit_knight.anims.idle.dirs.s.map(([x, y]) => { const im = { width: 64, height: 64, data: new Uint8Array(64 * 64 * 4) }; for (let j = 0; j < 64; j++) im.data.set(AI.data.subarray(((y + j) * AI.width + x) * 4, ((y + j) * AI.width + x + 64) * 4), j * 64 * 4); return im; });
const idle = [kn, ...KEYS.map((k) => clip(k, 'idle', 's'))], io = idle.map((s) => foot(s[0])), N = 24, f2 = [];
for (let t = 0; t < N; t++) { const c = canvas(9, 1); idle.forEach((s, i) => blit(c, i === 0 ? s[(t >> 1) % s.length] : fxf(KEYS[i - 1], "idle", "s", t % s.length, s[t % s.length], t), i * CW + CW / 2, 58, io[i])); f2.push(c); }
writeFileSync('../../review/gen-2026-12-14/ward3-idle-south' + SUF + '-x3.gif', encodeGIF(f2, 10, 3)); console.log('idle', f2.length);
