// Joins the rough Mill Cellar into one file: node build.mjs <art dir from pack.py> <out.html>. Throwaway, never part of a release.
import { readFileSync as R, writeFileSync, existsSync } from 'node:fs';
const [art, out] = process.argv.slice(2), A = '../../assets/';
const uri = (p) => 'data:' + (p.endsWith('woff2') ? 'font/woff2' : p.endsWith('webp') ? 'image/webp' : 'image/png') + ';base64,' + R(p).toString('base64');
const item = (n) => A + 'icons-bundle/pixel/items/' + n + '.png';
let h = R('index.src.html', 'utf8');
h = h.replace(/@(kit|hud|map)\/([\w.-]+)@/g, (_, d, f) => uri(A + 'ui/iron/' + d + '/' + f)).replace(/@item\/(\w+)@/g, (_, n) => uri(item(n))).replace('@heads/knight@', uri(A + 'icons-bundle/pixel/abilities/stand_fast.png'));
const f = (fam, file, w) => `@font-face{font-family:${fam};font-weight:${w};src:url(${uri(A + 'fonts/' + file)})}`;
h = h.replace('/*FONTS*/', f('Aleg', 'alegreya-sans-latin-500-normal.woff2', 500) + f('Aleg', 'alegreya-sans-latin-700-normal.woff2', 700) + f('AlegSC', 'alegreya-sans-sc-latin-700-normal.woff2', 700) + f('Cinz', 'cinzel-latin-700-normal.woff2', 700));
const a = { sheet: art + '/sheet.png', floor: art + '/floor.png', hearth: 'hearth.png', salted: A + 'icons-bundle/pixel/supplies/salted_shrimp.png', panel: A + 'ui/iron/kit/panel.png', sel: A + 'ui/iron/kit/panel-sel.png' };
for (const k of ['power_strike', 'stand_fast', 'challenge', 'flame_strike']) a[k] = A + 'icons-bundle/pixel/abilities/' + k + '.png';
for (const k of ['raw_wolf_meat', 'bronze_sword', 'bronze_helm']) a[k] = item(k);
const W = JSON.parse(R('weapons.json', 'utf8')); for (const k in W) a[k] = item(W[k]);
for (const k in a) { if (!existsSync(a[k])) { console.error('missing', k, a[k]); process.exitCode = 1; a[k] = item('bronze_sword'); } a[k] = uri(a[k]); }
h = h.replace('/*JSON*/', () => R(art + '/sheet.json', 'utf8')).replace('/*ART*/', () => JSON.stringify(a));
writeFileSync(out, h); console.log(out, (h.length / 1e6).toFixed(2) + ' MB');
